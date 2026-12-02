/* ===================== BOTÓN "CERRAR SESIÓN" DE LA CABECERA ===================== */
// Se engancha pronto (no espera a que sepamos si hay sesión) porque el botón vive en la
// cabecera estática del HTML; si no hay sesión iniciada, las pantallas de acceso sustituyen
// todo el contenido de .wrap (incluida la cabecera) antes de que esto llegue a importar.
(function initHeaderLogout(){
  const btn = document.getElementById('headerLogoutBtn');
  if(!btn) return;
  btn.onclick = ()=>{
    if(typeof auth === 'undefined' || !auth){ return; }
    auth.signOut().then(()=> location.reload());
  };
})();

/* ===================== TEMA CLARO / OSCURO (automático por hora + manual) ===================== */
(function initTheme(){
  const btn = document.getElementById('themeToggleBtn');
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  const THEME_COLORS = { dark: '#16302a', light: '#f4ecd6' };

  function autoThemeNow(){
    const h = new Date().getHours();
    return (h >= 7 && h < 21) ? 'light' : 'dark';
  }
  function hasManualPref(){
    try { const s = localStorage.getItem('ob-theme'); return s === 'light' || s === 'dark'; }
    catch(e){ return false; }
  }

  function applyThemeUI(theme){
    if (btn) {
      btn.textContent = theme === 'light' ? '☀️' : '🌙';
      btn.title = hasManualPref()
        ? (theme === 'light' ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro')
        : (theme === 'light' ? 'Automático (de día) · pulsa para fijar tema oscuro' : 'Automático (de noche) · pulsa para fijar tema claro');
    }
    if (metaTheme) metaTheme.setAttribute('content', THEME_COLORS[theme] || THEME_COLORS.dark);
  }

  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  applyThemeUI(current);

  if (btn) {
    btn.addEventListener('click', () => {
      const now = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      const next = now === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      applyThemeUI(next);
      // A partir de aquí queda fijado a mano: ya no lo decide la hora hasta que se borre este valor.
      try { localStorage.setItem('ob-theme', next); } catch(e){}
    });
  }

  // Si no hay preferencia manual guardada, revisamos la hora cada minuto y al volver a
  // primer plano, para que el tema cambie solo aunque la app se quede abierta un buen rato.
  function tickAuto(){
    if (hasManualPref()) return;
    const t = autoThemeNow();
    if (document.documentElement.getAttribute('data-theme') !== t){
      document.documentElement.setAttribute('data-theme', t);
      applyThemeUI(t);
    }
  }
  setInterval(tickAuto, 60000);
  document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) tickAuto(); });
})();


/* ===================== ACCESIBILIDAD: pestañas, encabezados y navegación ===================== */
(function initA11ySync(){
  function sync(){
    // Selectores de vista: role="tab" + aria-selected según cuál esté activo.
    document.querySelectorAll('.view-toggle[role="tablist"] .view-toggle-btn').forEach(b=>{
      if(b.getAttribute('role') !== 'tab') b.setAttribute('role','tab');
      const sel = b.classList.contains('active') ? 'true' : 'false';
      if(b.getAttribute('aria-selected') !== sel) b.setAttribute('aria-selected', sel);
    });
    // Menú principal: marca la sección actual.
    document.querySelectorAll('.tab-btn').forEach(b=>{
      if(b.classList.contains('active')) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current');
    });
    // Los títulos de sección son <h3> sin <h2> encima: los anunciamos como nivel 2 sin tocar el estilo.
    document.querySelectorAll('h3:not([aria-level])').forEach(h=>h.setAttribute('aria-level','2'));
  }
  let queued = false;
  function queue(){ if(queued) return; queued = true; requestAnimationFrame(()=>{ queued = false; sync(); }); }
  new MutationObserver(queue).observe(document.body, {subtree:true, childList:true, attributes:true, attributeFilter:['class']});
  sync();
})();


/* ===================== MODALES: foco dentro, Esc para cerrar y devolver el foco ===================== */
(function initModalFocus(){
  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  let current = null, opener = null;
  function focusables(m){ return Array.from(m.querySelectorAll(FOCUSABLE)).filter(el=>el.getClientRects().length>0); }
  function onOpen(backdrop){
    if(current === backdrop) return;
    current = backdrop; opener = document.activeElement;
    const box = backdrop.querySelector('.modal');
    if(box){
      if(!box.hasAttribute('tabindex')) box.setAttribute('tabindex','-1');
      // Foco al propio cuadro (no a un campo): así se anuncia el diálogo sin que salte el teclado en el móvil.
      try{ box.focus({preventScroll:true}); }catch(e){}
    }
  }
  function onClose(backdrop){
    if(current !== backdrop) return;
    current = null;
    const o = opener; opener = null;
    // Al cerrar, el foco vuelve a lo que abrió el modal (si sigue en pantalla; el calendario se repinta y a veces ya no está).
    if(o && o !== document.body && document.contains(o) && typeof o.focus === 'function'){ try{ o.focus({preventScroll:true}); }catch(e){} }
  }
  document.querySelectorAll('.modal-backdrop').forEach(b=>{
    new MutationObserver(()=>{ b.classList.contains('open') ? onOpen(b) : onClose(b); }).observe(b, {attributes:true, attributeFilter:['class']});
  });
  document.addEventListener('keydown', e=>{
    if(!current || e.isComposing) return;
    if(e.key === 'Escape'){
      if(e.target && e.target.tagName === 'SELECT') return; // deja que Esc cierre solo el desplegable
      e.preventDefault(); e.stopPropagation();
      current.classList.remove('open'); // mismo cierre que el botón ✕ y el clic fuera
      return;
    }
    if(e.key === 'Tab'){
      const box = current.querySelector('.modal');
      const list = focusables(current);
      if(!list.length){ e.preventDefault(); if(box) box.focus(); return; }
      const first = list[0], last = list[list.length-1], active = document.activeElement;
      if(!current.contains(active)){ e.preventDefault(); first.focus(); }
      else if(e.shiftKey && (active === first || active === box)){ e.preventDefault(); last.focus(); }
      else if(!e.shiftKey && active === last){ e.preventDefault(); first.focus(); }
    }
  }, true);
})();

/* ===================== FRASE MOTIVACIONAL ===================== */
const FRASES_MOTIVACION = [
  'El que persevera, alcanza.',
  'Todo por la Patria.',
  'Disciplina hoy, tricornio mañana.',
  'Un tema más, un paso más cerca.',
  'La plaza no se regala, se conquista.',
  'El honor es mi divisa.',
  'No cuentes los días, haz que los días cuenten.',
  'Cada repaso te acerca a la meta.',
  'La constancia vence donde el talento duda.',
  'Hoy toca sumar, aunque sea poco.'
];
(function initMotivacion(){
  const el = document.getElementById('motivationText');
  if(!el) return;
  const d = new Date();
  const start = new Date(d.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((d - start) / 86400000);
  el.textContent = FRASES_MOTIVACION[dayOfYear % FRASES_MOTIVACION.length];
})();

/* ===================== DATOS DE REFERENCIA ===================== */
const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const DOW = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
const DOW_SHORT = ['L','M','X','J','V','S','D'];

const BLOCKS = {
  1:{graves:true, temas:[
    {nombre:'ONU + DUDH', clase:'1 (1-2)', color:'morado'},{nombre:'PRE-55', clase:'4.1', color:'azul'},{nombre:'CPI', clase:'1 (11A)', color:'morado'},
    {nombre:'2/86', clase:'15.1', color:'azul'},{nombre:'1ª PARTE', clase:'8 tem procivil', color:'morado'},{nombre:'8-298', clase:'9,1-2', color:'azul'},
  ]},
  2:{graves:true, temas:[
    {nombre:'TEDH + CARTA SOCIAL', clase:'1 (3-4)', color:'morado'},{nombre:'CPI', clase:'1 (11B)', color:'morado'},{nombre:'56-96', clase:'4.2', color:'azul'},
    {nombre:'REG. PERSONAL', clase:'15.2', color:'azul'},{nombre:'2ª PARTE', clase:'8 tem procivil', color:'morado'},{nombre:'299-450', clase:'9,3-4', color:'azul'},
  ]},
  3:{graves:true, temas:[
    {nombre:'LOS PACTOS', clase:'1 (5-6)', color:'morado'},{nombre:'COOP CPI + CON ASE', clase:'1 (12-13)', color:'morado'},{nombre:'97-136', clase:'4.3', color:'azul'},
    {nombre:'DGGC', clase:'15.3', color:'azul'},{nombre:'DELITOS', clase:'8 fichas 1', color:'morado'},{nombre:'451-588', clase:'9 (5-6)', color:'azul'},
  ]},
  4:{graves:true, temas:[
    {nombre:'CON.DH + CCT + PROTOCOLO', clase:'1 (7,8,9)', color:'morado'},{nombre:'137-169', clase:'4.4', color:'azul'},{nombre:'HGC', clase:'15.4', color:'azul'},
    {nombre:'DELITOS', clase:'8 fichas 2', color:'morado'},{nombre:'HC + PJ', clase:'9,(7-10)', color:'azul'},{nombre:'EST. VICT', clase:'9.11', color:'azul'},
  ]},
  5:{graves:true, temas:[
    {nombre:'CDF', clase:'1 (10)', color:'morado'},{nombre:'DFP + HONOR', clase:'4.5', color:'azul'},{nombre:'DERECH. GC', clase:'15.5', color:'azul'},
    {nombre:'PODER JUDICIAL', clase:'9 (8-9)', color:'azul'},{nombre:'DELITOS', clase:'8 fichas 3', color:'morado'},
  ]},
  6:{graves:false, temas:[
    {nombre:'PRL 1-16', clase:'3.1', color:'morado'},{nombre:'TUE 1-19', clase:'5.1', color:'azul'},{nombre:'ONU + CDE', clase:'6,1-2', color:'azul'},
    {nombre:'CC 1-16', clase:'7.1', color:'azul'},{nombre:'LEXT 1-24', clase:'12.1', color:'morado'},{nombre:'SC 1-29', clase:'13.1', color:'morado'},
    {type:'armas_explosivos', armas:'ARMAS (epígrafes 1.1-1.6)', explosivos:'EXPLOSIVOS (epígrafe 1.1)', clase:'22.1/22.2', color:'azul'},
  ]},
  7:{graves:false, temas:[
    {nombre:'PRL 17-54', clase:'3.1', color:'morado'},{nombre:'TUE 20-F', clase:'5.2', color:'azul'},{nombre:'UE + OTAN', clase:'6,3-4', color:'azul'},
    {nombre:'CC 17-89', clase:'7.2', color:'azul'},{nombre:'LEXT 25-35', clase:'12.2', color:'morado'},{nombre:'SC 30-54', clase:'13.2', color:'morado'},
    {nombre:'PRO. CIVIL', clase:'16.1', color:'morado'},
    {type:'armas_explosivos', armas:'ARMAS (epígrafes 1.7-1.11)', explosivos:'EXPLOSIVOS (epígrafes 1.2-2.1)', clase:'22.1/22.2', color:'azul'},
  ]},
  8:{graves:false, temas:[
    {nombre:'AGE', clase:'3.2', color:'morado'},{nombre:'TFUE 1-66', clase:'5.3', color:'azul'},{nombre:'INTERPOL', clase:'6.5', color:'azul'},
    {nombre:'CC 89-141', clase:'7.3', color:'azul'},{nombre:'LEXT 36-49', clase:'12.3', color:'morado'},{nombre:'SPV 1-13', clase:'13.3', color:'morado'},
    {nombre:'BIODIVERSIDAD 1ª PARTE', clase:'16,2.1', color:'morado'},
    {type:'armas_explosivos', armas:'ARMAS (epígrafes 1.12-1.18)', explosivos:'EXPLOSIVOS (epígrafes 2.2-3.2.2)', clase:'22.1/22.2', color:'azul'},
  ]},
  9:{graves:false, temas:[
    {nombre:'GC', clase:'3.3', color:'morado'},{nombre:'TFUE 67-204', clase:'5.4', color:'azul'},{nombre:'EUROPOL', clase:'6.6', color:'azul'},
    {nombre:'CC 142-180', clase:'7.4', color:'azul'},{nombre:'LEXT 50-61', clase:'12.4', color:'morado'},{nombre:'SPV 14-31', clase:'13.4', color:'morado'},
    {nombre:'LO REPRESIÓN CONTRABANDO', clase:'', color:'morado'},
    {type:'armas_explosivos', armas:'ARMAS (epígrafes 1.19-1.20)', explosivos:'EXPLOSIVOS (epígrafes 3.2.3-7)', clase:'22.1/22.2', color:'azul'},
  ]},
  10:{graves:false, temas:[
    {nombre:'TFUE 208-358', clase:'5,5-6', color:'azul'},{nombre:'EUROJUST', clase:'6,8-9-10', color:'azul'},{nombre:'CC 181-238', clase:'7.5', color:'azul'},
    {nombre:'LEXT 62-F', clase:'12.5', color:'morado'},{nombre:'BIODIVERSIDAD 2ª PARTE', clase:'16,2.2', color:'morado'},{nombre:'SPV 32-54', clase:'13.5', color:'morado'},
    {nombre:'REAL DECRETO CONTRABANDO', clase:'', color:'morado'},
    {type:'armas_explosivos', armas:'ARMAS (epígrafes 1.21-1.26)', explosivos:'EXPLOSIVOS (epígrafes 8-9)', clase:'22.1/22.2', color:'azul'},
  ]},
  11:{graves:false, temas:[
    {nombre:'FRONTEX + CEPOL', clase:'6.7', color:'azul'},{nombre:'CC 239-300', clase:'7.6', color:'azul'},{nombre:'RD 40/2007', clase:'12.6', color:'morado'},
    {nombre:'VIOGEN', clase:'21.0', color:'morado'},{nombre:'CAU', clase:'', color:'morado'},
  ]},
  12:{graves:false, temas:[
    {nombre:'IGUALDAD', clase:'2.0', color:'morado'},{nombre:'EFICIENCIA ENERGÉTICA', clase:'16.3', color:'morado'},
    {type:'armas_explosivos', armas:'ARMAS (epígrafes 1.27-1.30)', explosivos:'EXPLOSIVOS (epígrafe 10)', clase:'22.1/22.2', color:'azul'},
    {nombre:'FAO + FMI + OMS', clase:'6.0', color:'azul'},{nombre:'TIC', clase:'17.0', color:'morado'},
  ]},
};

const GRAVES_ORDER = [1,2,3,4,5];
const MGRAVES_ORDER = [6,7,8,9,10,11,12];

const LEVES = [
  {nombre:'PD 1-39', clase:'11.1'},{nombre:'PD 40-69', clase:'11.2'},{nombre:'MI', clase:'14.0'},
  {nombre:'MD', clase:'14.0'},{nombre:'TOPOGRAFÍA (TEORÍA)', clase:'18.1'},{nombre:'TOPOGRAFÍA (PROBLEMAS)', clase:'18.2'},
  {nombre:'DEONTOLOGÍA', clase:'19.1'},{nombre:'COD. CONDUC. GC', clase:'19.2'},{nombre:'MENORES 1-15', clase:'20.1'},
  {nombre:'MENORES 16-37', clase:'20.2'},{nombre:'MENORES 38-64', clase:'20.3'},
  {type:'l39_l40', l39:'(L39) 1-17', l40:'(L40) 1-22', clase:'10.0'},
  {type:'l39_l40', l39:'(L39) 18-33', l40:'(L40) 23-53', clase:'10.0'},
  {type:'l39_l40', l39:'(L39) 34-65', l40:'(L40) 140-158', clase:'10.0'},
  {type:'l39_l40', l39:'(L39) 66-89', l40:'(L40) REPASO', clase:'10.0'},
  {type:'l39_l40', l39:'(L39) 90-FINAL', l40:'(L40) D.FINAL 3', clase:'10.0'},
  {type:'l39_l40', l39:'(L39) PLAZOS', l40:'(L40) PACO CLASE ADM. GOBIERNO', clase:'10.0'},
];
let INGLES_TOTAL = 32;
/* Psicotécnicos: exámenes oficiales por año y modelo, en el orden del índice (Guardias 1-11, luego
   Suboficiales 12-16). El sufijo final (Guardias / Cabos / Suboficiales) lo usa «Temario y notas» para
   agrupar. Antes eran «Prueba 1…23» + «CONTROL 1/2»: migrarPsicoPorExamenes() las archiva una vez. */
const PSICO_ITEMS = [
  '2016 · Modelo A · Guardias', '2016 · Modelo B · Guardias',
  '2017 · Guardias',
  '2018 · Modelo A · Guardias', '2018 · Modelo B · Guardias', '2018 · Cabos',
  '2019 · Guardias',
  '2020 · Modelo A · Guardias', '2020 · Modelo B · Guardias',
  '2021 · Modelo B · Guardias',
  '2022 · Modelo B · Guardias',
  '2023 · Modelo B · Guardias',
  '2024 · Modelo A · Guardias',
  '2025 · Modelo B · Guardias',
  '2026 · Modelo A · Guardias',
  '2014 · Suboficiales', '2015 · Suboficiales', '2016 · Suboficiales', '2017 · Suboficiales', '2019 · Suboficiales'
];
/* Exámenes oficiales de inglés (tarea diaria nueva): Guardias 1-21 del índice y luego Suboficiales 22-33.
   «Jóvenes» = Guardias Jóvenes. Cada día de estudio sale el siguiente de la lista (clave iexam-N). */
const IEXAM_DEFECTO = [
  '2005 · Guardias',
  '2006 · 1A · Guardias',
  '2006 · 2A · Guardias',
  '2007 · 1A · Guardias',
  '2007 · 2A · Guardias',
  '2009 · 1A · Guardias',
  '2009 · 2A · Guardias',
  '2010 · 1A · Guardias',
  '2010 · 2A · Guardias',
  '2008 · Junio · 1A · Guardias',
  '2008 · Junio · 2A · Guardias',
  '2008 · Septiembre · 1A · Guardias',
  '2008 · Septiembre · 2A · Guardias',
  '2011 · Guardias',
  '2012 · Guardias',
  '2013 · Guardias',
  '2014 · Guardias',
  '2015 · Guardias',
  '2016 · 1A · Guardias',
  '2016 · 2A · Guardias',
  '2017 · 1A · Guardias',
  '2017 · 2A · Guardias',
  '2018 · 1A · Guardias',
  '2018 · 2A · Guardias',
  '2019 · 1A · Guardias',
  '2019 · 2A · Guardias',
  '2020 · 1A · Guardias',
  '2020 · 2A · Guardias',
  '2021 · Guardias Jóvenes',
  '2021 · 1A · Guardias',
  '2021 · 2A · Guardias',
  '2022 · Guardias Jóvenes',
  '2022 · 1A · Guardias',
  '2022 · 2A · Guardias',
  '2022 · 3A · Guardias',
  '2023 · Guardias Jóvenes',
  '2023 · 1A · Guardias',
  '2023 · 2A · Guardias',
  '2024 · Guardias Jóvenes',
  '2024 · 1A · Guardias',
  '2024 · 2A · Guardias',
  '2024 · 3A · Guardias',
  '2025 · Guardias Jóvenes',
  '2025 · 1A · Guardias',
  '2026 · Guardias Jóvenes',
  '2026 · 1A · Guardias',
  '2010 · Suboficiales',
  '2011 · Suboficiales',
  '2012 · Suboficiales',
  '2013 · Suboficiales',
  '2014 · Suboficiales',
  '2015 · Suboficiales',
  '2016 · Suboficiales',
  '2017 · Suboficiales',
  '2018 · Suboficiales',
  '2019 · Suboficiales',
  '2020 · Suboficiales',
  '2025 · Suboficiales'
];
const INGLES_EXAMS = IEXAM_DEFECTO.slice();
/* Exámenes oficiales de ortografía (tarea diaria nueva, resultado Apto / No apto, sin nota).
   Cada día de estudio sale el siguiente de la lista (clave oexam-N). */
const OEXAM_DEFECTO = [
  '2003 · 1A',
  '2003 · 2A',
  '2003 · 3A',
  '2004 · 1A',
  '2004 · 2A',
  '2004 · 3A',
  '2004 · 4A',
  '2005 · 1A',
  '2005 · 2A',
  '2006',
  '2007',
  '2008 · Junio · 1A',
  '2008 · Junio · 2A',
  '2008 · Septiembre · 1A',
  '2008 · Septiembre · 2A',
  '2009 · 1A',
  '2009 · 2A',
  '2010 · 1A',
  '2010 · 2A',
  '2011',
  '2012',
  '2013',
  '2014',
  '2015',
  '2016 · 1A',
  '2016 · 2A',
  '2017 · 1A',
  '2017 · 2A',
  '2018 · 1A',
  '2018 · 2A',
  '2019 · 1A',
  '2019 · 2A',
  '2020 · 1A',
  '2020 · 2A',
  '2021 · 1A',
  '2021 · 2A',
  '2022 · Guardias Jóvenes',
  '2022 · 1A',
  '2022 · 2A',
  '2022 · 3A',
  '2023 · Guardias Jóvenes',
  '2023 · 1A',
  '2023 · 2A',
  '2024 · Guardias Jóvenes',
  '2024 · 1A',
  '2024 · 2A',
  '2024 · 3A',
  '2025 · Guardias Jóvenes',
  '2025 · 1A',
  '2026 · Guardias Jóvenes',
  '2026 · 1A'
];
const ORTO_EXAMS = OEXAM_DEFECTO.slice();
function esKeyPsico(key){ return /^psico-\d+$/.test(String(key)); }
function esKeyOexam(key){ return /^oexam-\d+$/.test(String(key)); }
// Lista antigua (solo para migrar datos guardados con ella).
const PSICO_LEGACY = (()=>{ const a = []; for(let i=1;i<=23;i++) a.push('Prueba '+i); a.push('CONTROL 1','CONTROL 2'); return a; })();
/* ===================== TEMARIO EDITABLE (núcleo) =====================
   Hasta ahora el temario (bloques, leves, inglés, psicotécnicos) estaba escrito a mano arriba del
   todo. Ahora se puede editar desde la pestaña «Editar temario»: el resultado se guarda en
   state.temario (se sincroniza y entra en las copias de seguridad como todo lo demás) y, al
   cargar los datos, se vuelca sobre las MISMAS constantes de siempre (BLOCKS, GRAVES_ORDER,
   MGRAVES_ORDER, LEVES, INGLES_TOTAL y PSICO_ITEMS). Así el resto de la app (calendario, clases,
   arrastre, progreso…) sigue funcionando exactamente igual, sin enterarse de que cambió el origen.
   Si una cuenta nunca ha tocado nada, state.temario no existe y se usa el temario de serie. */
function _clonTemario(o){ return JSON.parse(JSON.stringify(o)); }
// Quita los caracteres que podrían romper el HTML (los nombres se pintan con innerHTML en varios sitios).
function _limpiaTxt(v){ return String(v == null ? '' : v).replace(/[<>"`]/g, '').replace(/\s+/g, ' ').trim(); }
function _limpiarTema(t){
  if(t && t.type === 'armas_explosivos'){
    return {type:'armas_explosivos', armas:_limpiaTxt(t.armas), explosivos:_limpiaTxt(t.explosivos), clase:_limpiaTxt(t.clase), color:(t.color === 'morado' ? 'morado' : 'azul')};
  }
  return {nombre:_limpiaTxt(t && t.nombre), clase:_limpiaTxt(t && t.clase), color:(t && t.color === 'morado' ? 'morado' : 'azul')};
}
function _limpiarGeneral(t){
  return {num:_limpiaTxt(t && t.num), titulo:_limpiaTxt(t && t.titulo), subtemas:((t && t.subtemas) || []).map(_limpiaTxt).filter(x=>x)};
}
function _limpiarLeve(t){
  if(t && t.type === 'l39_l40') return {type:'l39_l40', l39:_limpiaTxt(t.l39), l40:_limpiaTxt(t.l40), clase:_limpiaTxt(t.clase)};
  return {nombre:_limpiaTxt(t && t.nombre), clase:_limpiaTxt(t && t.clase)};
}
// Forma «canónica» del temario (sin campos del editor, textos limpios, claves ordenadas): es la que
// se guarda y la que se compara para saber si algo ha cambiado de verdad.
function _canonTemario(raw){
  const bl = {};
  Object.keys(raw.bloques || {}).map(Number).sort((a,b)=>a-b).forEach(k=>{
    bl[k] = {temas:(raw.bloques[k].temas || []).map(_limpiarTema)};
  });
  return {
    bloques: bl,
    gravesOrder: (raw.gravesOrder || []).map(Number),
    mgravesOrder: (raw.mgravesOrder || []).map(Number),
    leves: (raw.leves || []).map(_limpiarLeve),
    inglesTotal: Number(raw.inglesTotal),
    psico: (raw.psico || []).map(_limpiaTxt),
    iexam: ((raw.iexam && raw.iexam.length) ? raw.iexam : IEXAM_DEFECTO).map(_limpiaTxt),
    oexam: ((raw.oexam && raw.oexam.length) ? raw.oexam : OEXAM_DEFECTO).map(_limpiaTxt),
    general: (raw.general || TEMARIO_DEFECTO.general).map(_limpiarGeneral)
  };
}
// Copia del temario «de serie», tal cual viene en el código: sirve para «Restaurar temario original»
// y para las cuentas que nunca han tocado nada.
// (TEMARIO_DEFECTO se define justo después de TEMARIO_GENERAL, porque también lo incluye.)
let _temarioSigAplicado = null;

// [1,2,3,4,5,7] -> «1–5, 7»
function rangoNums(arr){
  const a = (arr || []).map(Number).filter(n=>!isNaN(n)).sort((x,y)=>x-y);
  if(!a.length) return '—';
  const partes = [];
  let ini = a[0], prev = a[0];
  for(let i=1;i<=a.length;i++){
    if(i < a.length && a[i] === prev+1){ prev = a[i]; continue; }
    partes.push(ini === prev ? String(ini) : ini+'–'+prev);
    if(i < a.length){ ini = a[i]; prev = a[i]; }
  }
  return partes.join(', ');
}

// Devuelve {errores:[...], avisos:[...]}. Con errores NO se puede guardar ni aplicar: el calendario
// divide entre el tamaño de cada lista, así que una lista vacía lo rompería todo.
function validarTemario(t){
  const errores = [], avisos = [];
  if(!t || typeof t !== 'object') return {errores:['El temario está vacío.'], avisos};
  const bl = t.bloques || {};
  const G = (t.gravesOrder || []).map(Number), M = (t.mgravesOrder || []).map(Number);
  if(!G.length) errores.push('Tiene que haber al menos un bloque grave.');
  if(!M.length) errores.push('Tiene que haber al menos un bloque menos grave.');
  const vistos = new Set();
  G.concat(M).forEach(n=>{
    if(vistos.has(n)) errores.push('El bloque '+n+' está repetido.');
    vistos.add(n);
    const b = bl[n];
    if(!b || !Array.isArray(b.temas)){ errores.push('Al bloque '+n+' le falta su contenido.'); return; }
    if(!b.temas.length){ errores.push('El bloque '+n+' no tiene ningún tema.'); return; }
    let az = 0, mo = 0;
    b.temas.forEach((x,i)=>{
      if(x && x.type === 'armas_explosivos'){
        if(!_limpiaTxt(x.armas) || !_limpiaTxt(x.explosivos)) errores.push('Bloque '+n+', tema '+(i+1)+': faltan los dos nombres del tema doble.');
      } else if(!x || !_limpiaTxt(x.nombre)){
        errores.push('Bloque '+n+', tema '+(i+1)+': falta el nombre.');
      }
      if(x && x.color === 'morado') mo++; else az++;
    });
    if(!az || !mo) avisos.push('Bloque '+n+': no tiene ningún tema '+(!az ? 'azul' : 'morado')+', así que esa visita saldrá vacía en el calendario.');
  });
  Object.keys(bl).forEach(k=>{ if(!vistos.has(Number(k))) errores.push('El bloque '+k+' no está ni en graves ni en menos graves.'); });
  if(!Array.isArray(t.leves) || !t.leves.length) errores.push('Tiene que haber al menos un leve.');
  else t.leves.forEach((x,i)=>{
    if(x && x.type === 'l39_l40'){ if(!_limpiaTxt(x.l39) || !_limpiaTxt(x.l40)) errores.push('Leve '+(i+1)+': faltan los dos nombres del leve doble.'); }
    else if(!x || !_limpiaTxt(x.nombre)) errores.push('Leve '+(i+1)+': falta el nombre.');
  });
  const ing = Number(t.inglesTotal);
  if(!(Number.isInteger(ing) && ing >= 1 && ing <= 300)) errores.push('El número de temas de inglés tiene que estar entre 1 y 300.');
  if(!Array.isArray(t.psico) || !t.psico.length) errores.push('Tiene que haber al menos un examen de psicotécnicos.');
  else t.psico.forEach((x,i)=>{ if(!_limpiaTxt(x)) errores.push('Psicotécnicos '+(i+1)+': falta el nombre.'); });
  if(t.iexam !== undefined){
    if(!Array.isArray(t.iexam) || !t.iexam.length) errores.push('Tiene que haber al menos un examen de inglés.');
    else t.iexam.forEach((x,i)=>{ if(!_limpiaTxt(x)) errores.push('Examen de inglés '+(i+1)+': falta el nombre.'); });
  }
  if(t.oexam !== undefined){
    if(!Array.isArray(t.oexam) || !t.oexam.length) errores.push('Tiene que haber al menos un examen de ortografía.');
    else t.oexam.forEach((x,i)=>{ if(!_limpiaTxt(x)) errores.push('Examen de ortografía '+(i+1)+': falta el nombre.'); });
  }
  if(t.general !== undefined){
    if(!Array.isArray(t.general)) errores.push('El temario general no es válido.');
    else {
      const nums = new Set();
      t.general.forEach((x,i)=>{
        const n = _limpiaTxt(x && x.num);
        if(!n || !_limpiaTxt(x && x.titulo)) errores.push('Temario general, tema '+(i+1)+': faltan el número o el título.');
        else if(nums.has(n)) errores.push('Temario general: el número «'+n+'» está repetido.');
        nums.add(n);
      });
    }
  }
  return {errores, avisos};
}

// Vuelca un temario (ya validado y en forma canónica) sobre las constantes de siempre. Devuelve true si
// ha cambiado algo. Se muta en el sitio (no se reasignan) porque el resto del código las usa por nombre.
function aplicarTemario(t){
  const src = t || TEMARIO_DEFECTO;
  const sig = JSON.stringify(src);
  if(sig === _temarioSigAplicado) return false;
  const c = JSON.parse(sig);
  const G = c.gravesOrder.map(Number), M = c.mgravesOrder.map(Number);
  Object.keys(BLOCKS).forEach(k=>{ delete BLOCKS[k]; });
  Object.keys(c.bloques).forEach(k=>{
    BLOCKS[Number(k)] = {graves:G.includes(Number(k)), temas:c.bloques[k].temas};
  });
  GRAVES_ORDER.splice(0, GRAVES_ORDER.length, ...G);
  MGRAVES_ORDER.splice(0, MGRAVES_ORDER.length, ...M);
  LEVES.splice(0, LEVES.length, ...c.leves);
  PSICO_ITEMS.splice(0, PSICO_ITEMS.length, ...c.psico);
  INGLES_EXAMS.splice(0, INGLES_EXAMS.length, ...c.iexam);
  ORTO_EXAMS.splice(0, ORTO_EXAMS.length, ...c.oexam);
  INGLES_TOTAL = c.inglesTotal;
  TEMARIO_GENERAL.splice(0, TEMARIO_GENERAL.length, ...c.general);
  _temarioSigAplicado = sig;
  try{ _catRecCache = null; }catch(e){}
  try{ actualizarTextosTemario(); }catch(e){}
  try{ invalidatePlan(); }catch(e){}
  return true;
}
/* Migración única (state.settings.psicoTemarioV = 2): de «Prueba N / CONTROL» a exámenes por año y modelo.
   Las posiciones antiguas no equivalen a ningún examen nuevo, así que NO se remapean: lo antiguo
   (vueltas, notas, tiempos) se guarda en state.psicoLegacy y las clases ya dadas se conservan en el
   calendario de clases como texto («Prueba 5»). El temario propio de la cuenta, si lo había, pasa a la lista nueva. */
function migrarPsicoPorExamenes(){
  if(!state.settings) state.settings = {};
  if(state.settings.psicoTemarioV >= 2) return;
  state.settings.psicoTemarioV = 2;
  const viejos = (state.temario && Array.isArray(state.temario.psico) && state.temario.psico.length)
    ? state.temario.psico.map(_limpiaTxt) : PSICO_LEGACY.slice();
  if(state.temario) state.temario.psico = PSICO_ITEMS.slice();
  const nombre = (i)=> viejos[Number(i)] || ('Prueba '+(Number(i)+1));
  const re = /^psico-\d+$/;
  const arch = {ticks:{}, notes:{}, tiempos:{}, nombres:viejos, archivadoEl:new Date().toISOString().slice(0,10)};
  let hay = false;
  const mueve = (obj, dest)=>{
    Object.keys(obj || {}).forEach(k=>{ if(re.test(k)){ dest[k] = obj[k]; delete obj[k]; hay = true; } });
  };
  mueve(state.ticks, arch.ticks);
  mueve(state.notes, arch.notes);
  if(state.tiempos && state.tiempos.temas) mueve(state.tiempos.temas, arch.tiempos);
  if(state.arrastreManual && Array.isArray(state.arrastreManual.psico) && state.arrastreManual.psico.length){
    arch.arrastreManual = state.arrastreManual.psico; state.arrastreManual.psico = []; hay = true;
  }
  // Clases ya dadas (calendario de clases): pasan a texto libre para no perder el rastro.
  Object.keys(state.claseCal || {}).forEach(mk=>{
    const mo = state.claseCal[mk] || {};
    Object.keys(mo).forEach(d=>{
      const e = mo[d]; if(!e) return;
      if(Array.isArray(e.psico) && e.psico.length){
        const extra = Array.isArray(e.psicoExtra) ? e.psicoExtra : [];
        const sy = Array.isArray(e.psico_synced) ? e.psico_synced : [];
        const syE = Array.isArray(e.psicoExtra_synced) ? e.psicoExtra_synced : extra.map(()=>false);
        e.psico.forEach((idx,i)=>{ extra.push(nombre(idx)); syE.push(!!sy[i]); });
        e.psicoExtra = extra; e.psicoExtra_synced = syE;
        e.psico = []; delete e.psico_synced; hay = true;
      }
      if(Array.isArray(e.parciales)) e.parciales = e.parciales.filter(x=> !/^psico:\d+$/.test(String(x)));
    });
  });
  // Tablón de clases pendientes de psico: pasan a texto libre.
  (state.clasesPendientes || []).forEach(p=>{
    if(p && p.materiaKey === 'psico' && p.temaValue !== null && p.temaValue !== undefined){
      p.temaLabel = nombre(p.temaValue); p.temaValue = null; p.useExtra = true; hay = true;
    }
  });
  if(hay) state.psicoLegacy = arch;
}
// Se llama desde normalizeState(): aplica state.temario si existe y es válido; si no, el de serie.
function aplicarTemarioGuardado(){
  let t = null;
  if(state && state.temario){
    const v = validarTemario(state.temario);
    if(v.errores.length){ try{ console.warn('state.temario no es válido, se usa el temario de serie:', v.errores); }catch(e){} }
    else t = _canonTemario(state.temario);
  }
  const cambio = aplicarTemario(t);
  try{
    if(cambio && _ed){
      // El temario cambió por fuera del editor (otro dispositivo, copia importada…): un borrador a medias
      // ya no se corresponde con lo que hay, así que se descarta para no estropear nada al guardarlo.
      if(_ed.sucio) showToast('El temario se ha actualizado: se han descartado los cambios sin guardar del editor');
      _ed.W = null; _ed.sucio = false;
    }
  }catch(e){}
}
// Textos de la app que mencionaban números fijos («17 leves», «bloques 1 a 5»…).
function actualizarTextosTemario(){
  const G = rangoNums(GRAVES_ORDER), M = rangoNums(MGRAVES_ORDER);
  ARRASTRE_POOL_META.graves.title = 'Bloques graves ('+G+')';
  ARRASTRE_POOL_META.graves.sub = 'Días impares · una vuelta = pasar una vez por los bloques '+G+' (azul y morado)';
  ARRASTRE_POOL_META.mgraves.title = 'Bloques menos graves ('+M+')';
  ARRASTRE_POOL_META.mgraves.sub = 'Días pares · una vuelta = pasar una vez por los bloques '+M+' (azul y morado)';
  ARRASTRE_POOL_META.leves.sub = 'Una vuelta = pasar una vez por los '+LEVES.length+' leves del ciclo';
  ARRASTRE_POOL_META.ingles.sub = 'Una vuelta = pasar una vez por los '+INGLES_TOTAL+' temas del ciclo';
  ARRASTRE_POOL_META.psico.sub = 'Una vuelta = pasar una vez por las '+PSICO_ITEMS.length+' exámenes (por año y modelo)';
}

/* ---- Migración de datos cuando cambian las posiciones ----
   Las notas, vueltas y tiempos de cada tema se guardan con una clave que lleva su POSICIÓN dentro de
   la lista (b3-2 = tema nº 3 del bloque 3, leve-4, psico-7…; inglés lleva su número). Si mueves o
   borras un tema, esa posición cambia; sin este paso, las notas se quedarían en el hueco equivocado.
   El mapa `m` lo construye el editor: para cada posición antigua dice cuál es la nueva (o null si se
   ha borrado). Forma: {bloques:{num:{borrado?:true, temas:{viejo:nuevo|null}}}, leves:{…}, psico:{…}, inglesTotal} */
function _remapClaveTemario(key, m){
  let r;
  if((r = /^b(\d+)-(\d+)(-armas|-explosivos)?$/.exec(key))){
    const info = m.bloques[r[1]];
    if(!info) return key;
    if(info.borrado) return null;
    const nu = info.temas[r[2]];
    return (nu === undefined || nu === null) ? null : 'b'+r[1]+'-'+nu+(r[3] || '');
  }
  if((r = /^leve-(\d+)(-l39|-l40)?$/.exec(key))){
    const nu = m.leves[r[1]];
    return (nu === undefined || nu === null) ? null : 'leve-'+nu+(r[2] || '');
  }
  if((r = /^psico-(\d+)$/.exec(key))){
    const nu = m.psico[r[1]];
    return (nu === undefined || nu === null) ? null : 'psico-'+nu;
  }
  if((r = /^oexam-(\d+)$/.exec(key))){
    if(!m.oexam) return key;
    const nu = m.oexam[r[1]];
    return (nu === undefined || nu === null) ? null : 'oexam-'+nu;
  }
  if((r = /^iexam-(\d+)$/.exec(key))){
    if(!m.iexam) return key;
    const nu = m.iexam[r[1]];
    return (nu === undefined || nu === null) ? null : 'iexam-'+nu;
  }
  if((r = /^ingles-(\d+)$/.exec(key))) return Number(r[1]) <= m.inglesTotal ? key : null;
  return key;
}
function _remapObjetoPorClave(obj, m){
  const nuevo = {};
  Object.keys(obj || {}).forEach(k=>{
    const nk = _remapClaveTemario(k, m);
    if(nk !== null) nuevo[nk] = obj[k];
  });
  return nuevo;
}
function migrarDatosTemario(m){
  state.ticks = _remapObjetoPorClave(state.ticks, m);   // vueltas, notas de test, comentarios, «Recuperar»…
  state.notes = _remapObjetoPorClave(state.notes, m);   // caja de notas de cada tema (las notas de día no encajan en el patrón y no se tocan)
  if(state.tiempos && state.tiempos.temas) state.tiempos.temas = _remapObjetoPorClave(state.tiempos.temas, m);
  // Temas añadidos a mano en Arrastre: solo los de leves/inglés/psico llevan posición.
  if(state.arrastreManual) ['leves','ingles','psico'].forEach(pk=>{
    if(!Array.isArray(state.arrastreManual[pk])) return;
    state.arrastreManual[pk] = state.arrastreManual[pk].filter(it=>{
      if(!it || typeof it.value !== 'string') return true;
      const nk = _remapClaveTemario(it.value, m);
      if(nk === null) return false;
      it.value = nk;
      return true;
    });
  });
  // Calendario de clases: las clases de inglés guardan el número de lesson y las de psico su posición.
  const mapPsico = (v)=>{
    const nu = m.psico[Number(v)];
    if(nu === undefined || nu === null) return undefined;
    return typeof v === 'string' ? String(nu) : nu;
  };
  Object.keys(state.claseCal || {}).forEach(mk=>{
    const mo = state.claseCal[mk] || {};
    Object.keys(mo).forEach(d=>{
      const e = mo[d]; if(!e) return;
      if(Array.isArray(e.psico)) e.psico = e.psico.map(mapPsico).filter(v=> v !== undefined);
      if(Array.isArray(e.ingles)) e.ingles = e.ingles.filter(v=> Number(v) <= m.inglesTotal);
      if(Array.isArray(e.parciales)) e.parciales = e.parciales.map(s=>{
        const r = /^(psico|ingles):(\d+)$/.exec(String(s));
        if(!r) return s;
        if(r[1] === 'ingles') return Number(r[2]) <= m.inglesTotal ? s : null;
        const nu = mapPsico(r[2]);
        return nu === undefined ? null : 'psico:'+nu;
      }).filter(s=> s !== null);
    });
  });
  // Tablón de clases pendientes: si el tema ya no existe, se queda como clase con texto libre.
  (state.clasesPendientes || []).forEach(p=>{
    if(!p || p.temaValue === null || p.temaValue === undefined) return;
    if(p.materiaKey === 'psico'){
      const nu = mapPsico(p.temaValue);
      if(nu === undefined){ p.temaValue = null; p.useExtra = true; } else p.temaValue = nu;
    } else if(p.materiaKey === 'ingles' && Number(p.temaValue) > m.inglesTotal){
      p.temaValue = null; p.useExtra = true;
    }
  });
}


// Temario general "de Teoría" (el mismo que usas para elegir temas en los test), usado
// SOLO como catálogo del desplegable "Añadir tema a mano" de Conocimientos en Arrastre —
// no tiene relación con BLOCKS ni con la automatización del Calendario/Temario y notas.
const TEMARIO_GENERAL = [
  {num:'1', titulo:'Derechos Humanos', subtemas:[
    'Carta de las Naciones Unidas','Órganos','Declaración Universal de Derechos Humanos',
    'Convenio europeo para la protección de los derechos y de las libertades fundamentales',
    'Tribunal Europeo de Derechos Humanos',
    'Pacto Internacional de Derechos Económicos, Sociales y Culturales',
    'Pacto internacional de Derechos Civiles y Políticos',
    'Consejo de Derechos Humanos de la ONU',
    'Convención contra la tortura y otros tratos o penas crueles, inhumanas o degradantes, de la Asamblea General de Naciones Unidas',
    'Protocolo facultativo de la Convención contra la tortura y otros tratos o penas crueles, inhumanas o degradantes, de la Asamblea General de Naciones Unidas',
    'Carta de los Derechos Fundamentales de la UE',
    'Estatuto de Roma de la Corte Penal Internacional',
    'Cooperación con la Corte Penal Internacional',
    'Consejo Asesor del Mecanismo Nacional de Prevención de Tortura',
    'Carta Social Europea (actualizada)'
  ]},
  {num:'2', titulo:'Igualdad', subtemas:[]},
  {num:'3', titulo:'Prevención de Riesgos Laborales', subtemas:[
    'Prevención de Riesgos Laborales','PRL en la Administración General del Estado','PRL en la Guardia Civil'
  ]},
  {num:'4.1', titulo:'Constitución Española de 1978', subtemas:[
    'Preámbulo','Título Preliminar','Título I De los Derechos y Deberes Fundamentales','Título II De la Corona',
    'Título III De las Cortes Generales','Título IV Del Gobierno y de la Administración',
    'Título V De las relaciones entre el Gobierno y las Cortes Generales','Título VI Del Poder Judicial',
    'Título VII Economía y Hacienda','Título VIII De la Organización Territorial del Estado',
    'Título IX Del Tribunal Constitucional','Título X De la Reforma Constitucional','Disposiciones'
  ]},
  {num:'4.2', titulo:'Defensor del Pueblo', subtemas:[]},
  {num:'4.3', titulo:'Protección Civil del Derecho al Honor, a la Intimidad Personal y Familiar y a la propia Imagen', subtemas:[]},
  {num:'5.1', titulo:'Tratado de la Unión Europea', subtemas:[]},
  {num:'5.2', titulo:'Tratado de Funcionamiento de la Unión Europea', subtemas:[]},
  {num:'6', titulo:'Instituciones Internacionales', subtemas:[
    'Organización de las Naciones Unidas (ONU)','El Consejo de Europa','Unión Europea',
    'La Organización del Tratado del Atlántico Norte (OTAN o NATO)','INTERPOL','EUROPOL','EUROJUST','FRONTEX','CEPOL',
    'ONU para la Alimentación y la Agricultura (FAO)','Fondo Monetario Internacional (FMI)','Organización Mundial de la Salud (OMS)'
  ]},
  {num:'7', titulo:'Derecho Civil', subtemas:[
    'Fuentes del ordenamiento español y normas jurídicas','La persona','Circunstancias modificativas de la capacidad',
    '7.1 TÍTULO PRELIMINAR. De las normas jurídicas, su aplicación y eficacia.',
    '7.2 TÍTULO PRIMERO. De los españoles y extranjeros.',
    '7.3 TÍTULO II. Del nacimiento y la extinción de la personalidad civil.',
    '7.4 TÍTULO III. Del domicilio.','7.5 TÍTULO IV. Del matrimonio.','7.6 TÍTULO V. De la paternidad y filiación.',
    '7.7 TÍTULO VI. De los alimentos entre parientes.','7.8 TÍTULO VII. De las relaciones paterno-filiales.',
    '7.9 TÍTULO VIII. De la ausencia.','7.10 TÍTULO IX. De la tutela y de la guarda de los menores.',
    '7.11 TÍTULO X. De la mayor edad y de la emancipación.',
    '7.12 TÍTULO XI. De las medidas de apoyo a las personas con discapacidad para el ejercicio de su capacidad jurídica.',
    '7.13 TÍTULO XII. Disposiciones comunes.'
  ]},
  {num:'8', titulo:'Derecho Penal', subtemas:[
    'La infracción penal','Personas criminalmente responsables','Medidas de seguridad',
    'Delitos contra la Administración Pública','Delitos contra la Constitución',
    'Garantías penales y de la aplicación de la Ley penal','Infracción penal.',
    'Personas criminalmente responsables de los delitos','Penas',
    'Responsabilidad civil derivada de los delitos y de las costas procesales',
    'Extinción de la responsabilidad criminal y sus efectos','Homicidio y sus formas.','Lesiones.',
    'Delitos contra la libertad.','Torturas y otros delitos contra la integridad moral.',
    'Trata de seres humanos.','Delitos contra la libertad e indemnidad sexuales.',
    'Delitos contra las relaciones familiares.','Delitos contra la Comunidad Internacional.'
  ]},
  {num:'9', titulo:'Derecho Procesal', subtemas:[
    'Ley de Enjuiciamiento Criminal','Habeas Corpus','Poder Judicial','Policía Judicial','Estatuto de la Víctima del Delito'
  ]},
  {num:'10.1', titulo:'Ley 39/2015 Procedimiento Administrativo', subtemas:[]},
  {num:'10.2', titulo:'Ley 40/2015 Régimen jurídico del sector público', subtemas:[]},
  {num:'11', titulo:'Protección de Datos', subtemas:[]},
  {num:'12.1', titulo:'Extranjería. Inmigración', subtemas:[
    'Derechos y Libertades Extranjeros','Infracciones'
  ]},
  {num:'12.2', titulo:'Entrada, Libre Circulación y Residencia en España de ciudadanos de la UE y del Espacio Económico Europeo', subtemas:[]},
  {num:'13.1', titulo:'Seguridad Pública', subtemas:[
    'Protección de la Seguridad Ciudadana','Infracciones'
  ]},
  {num:'13.2', titulo:'Seguridad Privada', subtemas:[]},
  {num:'14.1', titulo:'Ministerio del Interior', subtemas:[
    'Estructura Orgánica Básica','Funciones'
  ]},
  {num:'14.2', titulo:'Ministerio de Defensa', subtemas:[
    'Estructura Orgánica Básica','Funciones'
  ]},
  {num:'15', titulo:'Fuerzas y Cuerpos de Seguridad. Guardia Civil', subtemas:[
    'Fuerzas y Cuerpos de Seguridad','Régimen de Personal de la Guardia Civil','Dirección General de la Guardia Civil',
    'Historia de la Guardia Civil','Derechos y Deberes de la Guardia Civil'
  ]},
  {num:'16.1', titulo:'Protección Civil', subtemas:[]},
  {num:'16.2', titulo:'Desarrollo Sostenible', subtemas:[
    'Ley 42/2007, de 13 de diciembre, del Patrimonio Natural y de la Biodiversidad','Definiciones'
  ]},
  {num:'16.3', titulo:'Eficiencia Energética', subtemas:[]},
  {num:'17', titulo:'TIC', subtemas:[
    'Tecnologías de la Información y las Comunicaciones','Firma Electrónica','Ciberseguridad del CCN-CERT',
    'Esquema Nacional de Interoperabilidad','General de Telecomunicaciones'
  ]},
  {num:'18', titulo:'Topografía', subtemas:['Teoría','Definiciones','Ejercicios']},
  {num:'19.1', titulo:'Empleo de la Fuerza y de Armas de Fuego', subtemas:[]},
  {num:'19.2', titulo:'Código de Conducta de la Guardia Civil', subtemas:[
    'Valores Fundamentales','Principios Institucionales','Normas de comportamiento','Decálogo'
  ]},
  {num:'20', titulo:'Responsabilidad Penal de los Menores', subtemas:[]},
  {num:'21', titulo:'Violencia de Género', subtemas:[]},
  {num:'22.1', titulo:'Armas', subtemas:['Reglamento','Definiciones','Categorías','Licencias']},
  {num:'22.2', titulo:'Explosivos', subtemas:['Reglamento','Definiciones','Clasificación']},
  {num:'23.1', titulo:'Contrabando', subtemas:['Represión del Contrabando','Infracciones Administrativas']},
  {num:'23.2', titulo:'Código Aduanero de la Unión Europea', subtemas:['Definiciones']}
];
const TEMARIO_DEFECTO = _canonTemario({bloques:BLOCKS, gravesOrder:GRAVES_ORDER, mgravesOrder:MGRAVES_ORDER, leves:LEVES, inglesTotal:INGLES_TOTAL, psico:PSICO_ITEMS, iexam:INGLES_EXAMS, oexam:ORTO_EXAMS, general:TEMARIO_GENERAL});

/* ===================== CONFIGURACIÓN FIREBASE ===================== */
// 1) Crea un proyecto gratuito en https://console.firebase.google.com
// 2) Añade una app web y activa Firestore (Databases & Storage > Firestore > Crear base de datos)
// 3) Pega aquí los datos de configuración que te da Firebase al crear la app web
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyATxYTz2H3ZnZWpDw4sKb-akDvMJ0FeYJc",
  authDomain: "plan-29e7c.firebaseapp.com",
  projectId: "plan-29e7c",
  storageBucket: "plan-29e7c.firebasestorage.app",
  messagingSenderId: "836366047642",
  appId: "1:836366047642:web:059eb13a850291cdd08223"
};

let db = null;
let firebaseOk = false;
try{
  if(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.apiKey.indexOf('PEGA_AQUI')===-1 && typeof firebase!=='undefined'){
    firebase.initializeApp(FIREBASE_CONFIG);
    db = firebase.firestore();
    firebaseOk = true;
  }
}catch(e){ console.error('Error iniciando Firebase', e); firebaseOk = false; }

// ---- Autenticación (Firebase Auth: correo/contraseña + aprobación por administrador) ----
// Cada persona crea su propia cuenta (correo/contraseña). Hasta que el administrador la
// apruebe desde el panel de administración (dentro de Ajustes), esa cuenta no puede leer ni
// escribir ningún planning: las reglas de Firestore lo exigen a nivel de servidor, no solo
// en esta interfaz. Cada cuenta aprobada tiene su propio planning privado (identificado por
// su uid, ver accessCode más abajo); el PIN opcional de la sección Ajustes sigue existiendo
// como una capa extra por encima de esto, a nivel de dispositivo.
const auth = firebaseOk ? firebase.auth() : null;
let firebaseUser = null;
let userProfile = null; // datos de users/{uid}: {email, aprobado, esAdmin, creadoEn}
let isAdmin = false;
async function fetchOrCreateUserProfile(user){
  const ref = db.collection('users').doc(user.uid);
  let snap;
  try{ snap = await ref.get(); }catch(e){ console.error(e); return null; }
  if(snap.exists) return snap.data();
  // Perfil no existente todavía (primera vez que entra esta cuenta tras instalar esta
  // función). Se crea sin aprobar. Si esta es tu propia cuenta de administrador, ve a la
  // consola de Firebase → Firestore → users/{tu uid} y cambia "aprobado" y "esAdmin" a
  // true a mano (ver README.md).
  try{
    await ref.set({
      email: user.email || '',
      aprobado: false,
      esAdmin: false,
      emailVerificado: !!user.emailVerified,
      creadoEn: firebase.firestore.FieldValue.serverTimestamp()
    });
  }catch(e){ console.error(e); }
  return {email:user.email||'', aprobado:false, esAdmin:false, emailVerificado: !!user.emailVerified};
}
// Resuelve cuando sabemos si hay sesión iniciada, y si está aprobada, antes de tocar el
// resto de Firestore (plannings). Null si no hay firebase, no hay sesión, o no está aprobada.
const firebaseAuthReady = (async ()=>{
  if(!firebaseOk) return null;
  try{
    const user = await new Promise((resolve)=>{
      auth.onAuthStateChanged((u)=> resolve(u));
    });
    if(!user) return null;
    firebaseUser = user;
    userProfile = await fetchOrCreateUserProfile(user);
    isAdmin = !!(userProfile && userProfile.esAdmin);
    const aprobado = !!(userProfile && userProfile.aprobado);
    return (aprobado || isAdmin) ? user : null;
  }catch(e){
    console.error('Error de autenticación', e);
    return null;
  }
})();

// Desde que cada cuenta tiene su propio planning, "accessCode" ya no es un código que la
// persona escribe a mano: es simplemente el uid de su cuenta de Firebase Auth (se asigna en
// init(), en cuanto sabemos qué cuenta ha iniciado sesión). Así, cada correo aprobado ve
// siempre y solo su propio calendario, tanto en la interfaz como a nivel de reglas de Firestore.
let accessCode = null;

/* Bandera para evitar repintados duplicados: mientras renderAll() está en marcha, los
   render individuales no repintan además las vistas derivadas (pestaña Clases, calendario
   «Todo incluido»), porque renderAll ya las repinta él. */
let _renderAllEnCurso = false;

/* ===================== ESTADO ===================== */
let state = { months:{}, notes:{}, ticks:{}, dayTicks:{}, ortoTests:{ortografia:[], gramatica:[]}, entrenosLog:[], marcas:{}, marcasHistory:{}, settings:{unifyFromDate:null}, clases:{conocimientos:{}, ingles:{}, psico:{}, ortoGram:[]}, claseCal:{}, clasesPendientes:[], notasPendientes:[], clasesSyncPendiente:[], simulacros:[], simulacrosPendientes:[], simulacroCal:{}, agenda:{}, agendaSeries:[], arrastreManual:{graves:[], mgraves:[], leves:[], ingles:[], psico:[], conocimientos:[]}, arrastreTestNotas:{} };
let currentMonthKey = null;
let saveTimer = null;
// Última marca de tiempo (campo "updatedAt") que sabemos que hay guardada en Firebase, tal y
// como estaba cuando la cargamos o la guardamos por última vez desde este dispositivo. Sirve
// para detectar si otro dispositivo ha guardado cambios entretanto (ver checkForRemoteChanges).
let lastKnownUpdatedAt = null;

function pad2(n){ return String(n).padStart(2,'0'); }
function monthKey(y,m){ return y+'-'+pad2(m); } // m: 1-12
function dayKey(mKey,d){ return mKey+'-'+pad2(d); } // clave única por día, p.ej. "2026-09-01"
function dayNoteKey(mKey,d){ return 'daynota-'+mKey+'-'+pad2(d); }
function simNoteKey(mKey,d){ return 'simnota-'+mKey+'-'+pad2(d); }
function daysInMonth(y,m){ return new Date(y, m, 0).getDate(); }
function sortedMonthKeys(){ return Object.keys(state.months).sort(); }

// Rellena con valores por defecto cualquier campo que falte en `state` (datos antiguos,
// copias importadas, etc.) y aplica migraciones. La usan tanto loadState() como importBackup().
function normalizeState(){
  if(!state.months) state.months = {};
  if(!state.notes) state.notes = {};
  if(!state.ticks) state.ticks = {};
  if(!state.dayTicks) state.dayTicks = {};
  if(!state.ortoTests || Array.isArray(state.ortoTests) || !('ortografia' in state.ortoTests) || !('gramatica' in state.ortoTests)){
    state.ortoTests = {ortografia:[], gramatica:[]};
  }
  if(!state.entrenosLog) state.entrenosLog = [];
  if(!state.marcas) state.marcas = {};
  if(!state.marcasHistory) state.marcasHistory = {};
  if(!state.settings) state.settings = {unifyFromDate:null};
  if(state.settings.pinHash === undefined) state.settings.pinHash = null;
  // Reinicios por categoría: {graves:['YYYY-MM-DD',…], leves:[…], …}. Ver REINICIO_CATS.
  if(!state.settings.reinicios || typeof state.settings.reinicios !== 'object' || Array.isArray(state.settings.reinicios)) state.settings.reinicios = {};
  Object.keys(state.settings.reinicios).forEach(ck=>{
    const l = state.settings.reinicios[ck];
    state.settings.reinicios[ck] = Array.isArray(l) ? l.filter(x=> /^\d{4}-\d{2}-\d{2}$/.test(String(x))).sort() : [];
  });
  // Notas archivadas al empezar de nuevo una categoría (ver archivarNotasCategorias).
  if(!Array.isArray(state.notasArchivo)) state.notasArchivo = [];
  // Reinicios de la pestaña Clases por materia: {conocimientos:['YYYY-MM-DD',…], ingles:[…], …}. Ver REINICIO_CLASES_CATS.
  if(!state.settings.reiniciosClases || typeof state.settings.reiniciosClases !== 'object' || Array.isArray(state.settings.reiniciosClases)) state.settings.reiniciosClases = {};
  Object.keys(state.settings.reiniciosClases).forEach(ck=>{
    const l = state.settings.reiniciosClases[ck];
    state.settings.reiniciosClases[ck] = Array.isArray(l) ? l.filter(x=> /^\d{4}-\d{2}-\d{2}$/.test(String(x))).sort() : [];
  });
  // Fecha del examen oficial para la cuenta atrás ("YYYY-MM-DD"). null = usa la estimada (10 de julio).
  if(state.settings.examDate === undefined) state.settings.examDate = null;
  // Objetivo de vueltas completas de todo el temario antes del examen (tarjeta «Ritmo hasta el examen»).
  if(!(state.settings.objetivoVueltas >= 1)) state.settings.objetivoVueltas = 6;
  // Repaso de flojos: umbral de nota baja (% del máximo) y días sin repasar a partir de los cuales avisa.
  // Objetivo diario de horas de estudio (en minutos) para el calendario de tiempos.
  if(!(state.settings.objetivoMin > 0)) state.settings.objetivoMin = 360;
  if(typeof state.settings.vistaSimple !== 'boolean') state.settings.vistaSimple = false;
  if(!(state.settings.flojosUmbral > 0)) state.settings.flojosUmbral = 60;
  if(!(state.settings.flojosDias > 0)) state.settings.flojosDias = 30;
  // Recuperar: máximo de temas que «Programar» apila en un mismo día de descanso.
  if(!(state.settings.recuperarMaxDia >= 1)) state.settings.recuperarMaxDia = 3;
  // Psicotécnicos especiales: días de recuperación en los que NO se hizo el que tocaba: {noHecho:{fechaISO:true}}.
  if(!state.psicoEsp || typeof state.psicoEsp !== 'object' || Array.isArray(state.psicoEsp)) state.psicoEsp = {noHecho:{}};
  if(!state.psicoEsp.noHecho || typeof state.psicoEsp.noHecho !== 'object') state.psicoEsp.noHecho = {};
  if(!state.psicoEsp.res || typeof state.psicoEsp.res !== 'object' || Array.isArray(state.psicoEsp.res)) state.psicoEsp.res = {};
  // Días en los que has confirmado que hiciste el test de arrastre: {fechaISO: true}.
  if(!state.arrastreTestHecho || typeof state.arrastreTestHecho !== 'object' || Array.isArray(state.arrastreTestHecho)){
    state.arrastreTestHecho = {};
  }
  if(!state.clases) state.clases = {conocimientos:{}, ingles:{}, psico:{}, ortoGram:[]};
  if(!state.clases.conocimientos) state.clases.conocimientos = {};
  if(!state.clases.ingles) state.clases.ingles = {};
  if(!state.clases.psico) state.clases.psico = {};
  if(!state.clases.ortoGram) state.clases.ortoGram = [];
  ortoSesInit(); // sesión diaria de ortografía y gramática
  // Tiempos: duración predeterminada por tema (minutos) y datos de tiempo por día.
  if(!state.tiempos || typeof state.tiempos!=='object' || Array.isArray(state.tiempos)) state.tiempos = {temas:{}, dias:{}};
  if(!state.tiempos.temas) state.tiempos.temas = {};
  if(!state.tiempos.dias) state.tiempos.dias = {};
  if(!state.claseCal) state.claseCal = {};
  // Calendario personal (agenda de tareas con hora y duración): { 'YYYY-MM-DD': [ {id,t,h,d,ok} ] }.
  normalizarAgenda();
  // Días de baremo: { 'YYYY-MM-DD': [ {id, materia, tema, nota} ] }.
  normalizarBaremo();
  normalizarBaremoExtra(); // avance de temario y repaso extra de los días de baremo
  // Bloque elegido a mano en un día concreto: { 'YYYY-MM-DD': nºBloque }. Ver bqFrente().
  normalizarBloqueElegido();
  // Tablón de clases pendientes: clases que ya sabes que tienes por delante (con o sin fecha
  // de "disponible a partir de") y que aún no has colocado en ningún día del calendario.
  if(!Array.isArray(state.clasesPendientes)) state.clasesPendientes = [];
  state.clasesPendientes.forEach(p=>{
    if(p.disponibleDesde === undefined) p.disponibleDesde = null;
    if(p.useExtra === undefined) p.useExtra = false;
    if(p.temaValue === undefined) p.temaValue = null;
    if(p.nota === undefined) p.nota = '';
    if(p.completaTema === undefined) p.completaTema = null; // true = cierra el tema · false = solo una parte · null = sin decidir (se pregunta al colocarla)
  });
  // Tablón de notas pendientes del calendario principal (apuntes/tareas sueltas, sin materia
  // ni tema asociado): mismo mecanismo que clasesPendientes, pero con solo texto libre.
  if(!Array.isArray(state.notasPendientes)) state.notasPendientes = [];
  state.notasPendientes.forEach(p=>{
    if(p.disponibleDesde === undefined) p.disponibleDesde = null;
    if(p.texto === undefined) p.texto = '';
  });
  // Temas añadidos a mano en Arrastre (desplegable), aparte de los que calcula la
  // automatización a partir del calendario real.
  if(!state.arrastreManual || typeof state.arrastreManual !== 'object' || Array.isArray(state.arrastreManual)){
    state.arrastreManual = {graves:[], mgraves:[], leves:[], ingles:[], psico:[], conocimientos:[]};
  }
  ['graves','mgraves','leves','ingles','psico','conocimientos'].forEach(pk=>{
    if(!Array.isArray(state.arrastreManual[pk])) state.arrastreManual[pk] = [];
  });
  // Notas del test de arrastre diario: {fechaISO: valor}. No sigue el sistema de vueltas,
  // así que basta con un objeto plano guardado por fecha.
  if(!state.arrastreTestNotas || typeof state.arrastreTestNotas !== 'object' || Array.isArray(state.arrastreTestNotas)){
    state.arrastreTestNotas = {};
  }
  // Migración: antes cada día solo admitía UN tema de "Conocimientos" (entry.conocimientos
  // era un número), UNA lesson de inglés y UNA prueba de psicotécnicos, y "ortografía"/
  // "gramática" eran simples sí/no. Ahora las cinco admiten varias veces el mismo día
  // (arrays), para poder registrar más de una clase de la misma materia en el mismo día.
  Object.keys(state.claseCal).forEach(mKey=>{
    const monthObj = state.claseCal[mKey];
    Object.keys(monthObj).forEach(d=>{
      const entry = monthObj[d];
      if(!entry) return;
      if(!Array.isArray(entry.conocimientos)){
        entry.conocimientos = (entry.conocimientos===null || entry.conocimientos===undefined || entry.conocimientos==='')
          ? [] : [Number(entry.conocimientos)];
      }
      if(!Array.isArray(entry.ingles)){
        entry.ingles = (entry.ingles===null || entry.ingles===undefined || entry.ingles==='')
          ? [] : [Number(entry.ingles)];
      }
      if(!Array.isArray(entry.psico)){
        entry.psico = (entry.psico===null || entry.psico===undefined || entry.psico==='')
          ? [] : [Number(entry.psico)];
      }
      if(!Array.isArray(entry.orto)){
        entry.orto = entry.orto ? [''] : [];
      } else {
        entry.orto = entry.orto.map(v=> (v && typeof v==='object') ? (v.nombre||'') : (typeof v==='string' ? v : ''));
      }
      if(!Array.isArray(entry.gram)){
        entry.gram = entry.gram ? [''] : [];
      } else {
        entry.gram = entry.gram.map(v=> (v && typeof v==='object') ? (v.nombre||'') : (typeof v==='string' ? v : ''));
      }
      if(!Array.isArray(entry.psicoExtra)){
        entry.psicoExtra = [];
      } else {
        entry.psicoExtra = entry.psicoExtra.map(v=> typeof v==='string' ? v : '');
      }
      // Ortografía y gramática son ahora una sola materia de clases: las sesiones que ya estaban
      // como «gramática» pasan a la misma lista que las de ortografía (mismos nombres y fechas).
      // Los tests (Apto/No apto) siguen separados y no se tocan.
      if(entry.gram.length){
        const sy = Array.isArray(entry.orto_synced) ? entry.orto_synced : [];
        const gy = Array.isArray(entry.gram_synced) ? entry.gram_synced : [];
        entry.orto_synced = entry.orto.map((_,i)=> !!sy[i]).concat(entry.gram.map((_,i)=> !!gy[i]));
        entry.orto = entry.orto.concat(entry.gram);
        entry.gram = [];
        delete entry.gram_synced;
      }
    });
  });
  // Lo mismo para las clases pendientes del tablón apuntadas como «gramática».
  if(Array.isArray(state.clasesPendientes)) state.clasesPendientes.forEach(p=>{ if(p && p.materiaKey==='gram') p.materiaKey = 'orto'; });
  if(!state.simulacros) state.simulacros = [];
  if(!Array.isArray(state.simulacrosPendientes)) state.simulacrosPendientes = [];
  if(!Array.isArray(state.clasesSyncPendiente)) state.clasesSyncPendiente = [];
  if(!state.simulacroCal) state.simulacroCal = {};
  // Migración: el antiguo calendario de simulacros marcaba los días con un simple true/false
  // (state.simulacroCal) y guardaba la nota del día suelta y aparte (state.notes), sin ninguna
  // conexión con las fichas de la pestaña Simulacros. Ahora cada día marcado es directamente
  // una ficha de state.simulacros (con su propia fecha), así que aquí convertimos, una sola vez,
  // cualquier día antiguo marcado en una ficha nueva (o la dejamos tal cual si ya existe).
  Object.keys(state.simulacroCal).forEach(mKey=>{
    const monthObj = state.simulacroCal[mKey] || {};
    Object.keys(monthObj).forEach(dStr=>{
      if(!monthObj[dStr]) return;
      const d = Number(dStr);
      const fecha = mKey+'-'+pad2(d);
      if(state.simulacros.some(s=> s.fecha===fecha)) return;
      const [my,mm] = mKey.split('-').map(Number);
      const notaAntigua = state.notes && state.notes['simnota-'+mKey+'-'+pad2(d)];
      state.simulacros.push({
        nombre: 'Simulacro '+pad2(d)+'/'+pad2(mm)+'/'+my,
        fecha: fecha,
        conocimientos: null, conAciertos: null, conFallos: null, conBlanco: null, ingles: null, psico: null, orto: null, gram: null, baremo: null,
        nota: notaAntigua || ''
      });
    });
  });
  // Migración: antes el modo repaso final se activaba por mes (unifyFromKey = "YYYY-MM").
  // Ahora se activa desde un día concreto (unifyFromDate = "YYYY-MM-DD").
  if(state.settings.unifyFromKey && !state.settings.unifyFromDate){
    state.settings.unifyFromDate = state.settings.unifyFromKey + '-01';
  }
  delete state.settings.unifyFromKey;
  delete state.orto; // sustituido por los tests APTO/NO APTO de ortoTests
  delete state.testBank; // función "Tests" (banco de preguntas) eliminada
  // Migración: las "vueltas" antes eran un array de booleans (hecho/no hecho).
  // Ahora cada vuelta es un objeto {mode, nota} para poder guardar notas de test.
  Object.keys(state.ticks).forEach(key=>{
    state.ticks[key] = state.ticks[key].map(v=>{
      if(v && typeof v === 'object') return v;
      return v ? {mode:'solo_lectura', nota:null} : {mode:'pendiente', nota:null};
    });
  });
  // Temario editable: si la cuenta tiene un temario propio guardado, se aplica aquí (o se vuelve
  // al de serie si no lo tiene). Va antes de descartar la caché del plan porque lo cambia todo.
  try{ migrarPsicoPorExamenes(); }catch(e){ try{ console.error('No se pudo migrar los psicotécnicos', e); }catch(_){} }
  try{ aplicarTemarioGuardado(); }catch(e){ try{ console.error('No se pudo aplicar el temario guardado', e); }catch(_){} }
  // El estado (posiblemente) ha cambiado por completo: descartamos la caché de computePlan().
  invalidatePlan();
}
function localCacheKey(){ return 'planning_cache_'+accessCode; }
function pendingSyncKey(){ return 'planning_pending_'+accessCode; }
// Hay cambios hechos en este dispositivo que aún no se han confirmado guardados en Firebase
// (por ejemplo, se hicieron sin conexión). Se guarda en localStorage para que sobreviva a
// que cierres la app o recargues la página antes de recuperar la conexión.
function markPendingSync(){ try{ localStorage.setItem(pendingSyncKey(), '1'); }catch(e){} }
function clearPendingSync(){ try{ localStorage.removeItem(pendingSyncKey()); }catch(e){} }
function hasPendingSync(){ try{ return localStorage.getItem(pendingSyncKey()) === '1'; }catch(e){ return false; } }
async function loadState(){
  if(!firebaseOk || !accessCode) return;
  let cargadoDeFirebase = false;
  try{
    const snap = await db.collection('plannings').doc(accessCode).get();
    if(snap.exists && snap.data() && snap.data().state){
      state = JSON.parse(snap.data().state);
      cargadoDeFirebase = true;
      lastKnownUpdatedAt = snap.data().updatedAt || null;
      try{ localStorage.setItem(localCacheKey(), snap.data().state); }catch(e){}
    }
  }catch(e){ console.error(e); }
  if(!cargadoDeFirebase){
    // Sin conexión o falló Firebase: intenta recuperar la última copia sincronizada
    // que se guardó en este mismo dispositivo, para no dejar la app vacía.
    try{
      const cached = localStorage.getItem(localCacheKey());
      if(cached){ state = JSON.parse(cached); showToast('Sin conexión: mostrando la última copia guardada en este dispositivo'); }
      else showToast('Error al cargar datos');
    }catch(e){ showToast('Error al cargar datos'); }
  }
  normalizeState();
}

/* ===================== GUARDADO: indicador + reintento automático ===================== */
let saveRetryTimer = null;
let saveRetryDelay = 4000; // backoff: 4s, 8s, 16s... hasta 60s
function setSaveStatus(status, msg){
  const el = document.getElementById('saveIndicator');
  const textEl = document.getElementById('saveIndicatorText');
  if(!el || !textEl) return;
  el.classList.remove('state-saving','state-saved','state-error');
  if(status==='saving'){ el.classList.add('state-saving'); textEl.textContent = 'Guardando…'; }
  else if(status==='saved'){ el.classList.add('state-saved'); textEl.textContent = 'Guardado'; }
  else if(status==='error'){ el.classList.add('state-error'); textEl.textContent = msg || 'Error al guardar'; }
  else{ textEl.textContent = 'Sin cambios'; }
}
/* ===================== ACTUALIZACIÓN AUTOMÁTICA DE TODA LA APP =====================
   Cada vez que se guarda un dato (scheduleSave), al cabo de un momento se repintan solas todas las
   pestañas que dependen de él, sin tener que recargar la página:
   · La cabecera (cuenta atrás, racha, «Hoy»…) se repinta siempre.
   · Las pestañas que NO estás viendo se repintan en segundo plano (no molesta: están ocultas).
   · La pestaña que SÍ estás viendo se repinta solo cuando no estás escribiendo en un campo ni hay
     una ventana abierta; si no, espera a que termines (así no se pierde el foco ni lo que tecleas).
   Además, si guardas algo desde otro dispositivo (móvil ↔ ordenador), esta app lo recoge sola
   cada minuto y al volver a ella. */
let _vistasTimer = null;
const _tabsSucias = new Set();   // pestañas con datos cambiados que aún no se han repintado
let _refrescandoVistas = false;
const VISTAS_DEBOUNCE_MS = 350;
const VISTAS_REINTENTO_MS = 700;
function pestanaActiva(){
  const b = document.querySelector('.tab-btn.active');
  return b ? b.dataset.tab : 'calendario';
}
// ¿Está la persona escribiendo/eligiendo algo (o tiene una ventana abierta)? Si sí, no tocamos su pestaña.
function usuarioEditando(){
  if(document.querySelector('.modal-backdrop.open')) return true;
  const a = document.activeElement;
  return !!(a && a !== document.body && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
}
function programarActualizacionVistas(){
  if(typeof _appStarted === 'undefined' || !_appStarted || _refrescandoVistas) return;
  Object.keys(RENDER_PESTANA).forEach(t=> _tabsSucias.add(t));
  clearTimeout(_vistasTimer);
  _vistasTimer = setTimeout(actualizarVistasAhora, VISTAS_DEBOUNCE_MS);
}
function scheduleSave(){
  programarActualizacionVistas();
  if(!firebaseOk || !accessCode) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(doSave, 500);
}
let savingInFlight = false;
async function doSave(){
  if(!firebaseOk || !accessCode) return;
  // El cambio se guarda YA en este dispositivo (localStorage), pase lo que pase con la
  // conexión. Lo marcamos como "pendiente de nube" hasta que confirmemos que Firebase lo
  // recibió; así, si se cierra la app sin conexión, al reabrirla sabemos que falta sincronizar.
  const payload = JSON.stringify(state);
  try{ localStorage.setItem(localCacheKey(), payload); }catch(e){}
  markPendingSync();
  // Firestore no admite documentos de más de 1 MiB. Si nos pasamos, el guardado en la nube fallaría siempre
  // (y se reintentaría sin parar), así que no se intenta: los datos siguen a salvo en este dispositivo y se
  // avisa con claridad. En cuanto reduzcas el tamaño (o importes una copia más ligera) vuelve a guardar solo.
  const bytesPayload = bytesUtf8(payload);
  if(bytesPayload > DATOS_LIMITE){
    clearTimeout(saveRetryTimer);
    setSaveStatus('error', 'Datos demasiado grandes para la nube · exporta una copia');
    if(!_avisoTamanoMostrado){ _avisoTamanoMostrado = true; showToast('⛔ Tus datos superan el límite de la nube (1 MiB). Se guardan solo en este dispositivo. Mira Ajustes → Tamaño de tus datos.'); }
    return;
  }
  if(!navigator.onLine){
    // Sin conexión: no lo intentamos siquiera, para no gastar reintentos. En cuanto vuelva
    // la conexión (evento 'online' o el chequeo periódico) se guardará solo.
    setSaveStatus('error', 'Sin conexión · se guardará al reconectar');
    return;
  }
  if(savingInFlight) return; // ya hay un intento en curso; el próximo scheduleSave lo recogerá
  savingInFlight = true;
  setSaveStatus('saving');
  try{
    const nowTs = Date.now();
    await db.collection('plannings').doc(accessCode).set({state: payload, updatedAt: nowTs});
    lastKnownUpdatedAt = nowTs;
    saveRetryDelay = 4000;
    clearTimeout(saveRetryTimer);
    clearPendingSync();
    setSaveStatus('saved');
    showToast('Guardado en la nube');
    setTimeout(()=>{
      const el = document.getElementById('saveIndicator');
      if(el && el.classList.contains('state-saved')) setSaveStatus('idle');
    }, 3000);
    maybeSnapshotHistory(payload);
    avisarSiDatosGrandes(bytesPayload);
  }catch(e){
    console.error(e);
    setSaveStatus('error', 'Error al guardar · reintentando');
    showToast('Error al guardar, reintentando…');
    clearTimeout(saveRetryTimer);
    saveRetryTimer = setTimeout(doSave, saveRetryDelay);
    saveRetryDelay = Math.min(saveRetryDelay*2, 60000);
  }finally{
    savingInFlight = false;
  }
}
// Intenta sincronizar cualquier cambio pendiente si hay conexión. Se usa tanto en el evento
// 'online' como en un chequeo periódico de respaldo (algunos navegadores/móviles no disparan
// 'online' de forma fiable), y también al arrancar la app por si quedó algo sin subir de una
// sesión anterior sin conexión.
function trySyncPending(){
  if(!firebaseOk || !accessCode) return;
  if(!navigator.onLine) return;
  if(!hasPendingSync()) return;
  clearTimeout(saveRetryTimer);
  saveRetryDelay = 4000;
  doSave();
}
/* ===================== COPIAS AUTOMÁTICAS EN LA NUBE (historial) =====================
   Cada vez que se guarda con éxito, y como mucho una vez al día, se guarda además una
   instantánea de ese momento en plannings/{accessCode}/history/{YYYY-MM-DD}. Así, si algún
   día borras o estropeas algo por error y ya has guardado ese error (con lo que la copia de
   seguridad JSON manual tampoco ayuda si no la hiciste a tiempo), puedes recuperar cualquier
   día de los últimos 7. Es una subcolección aparte del documento principal para no hacerlo
   más pesado de leer/escribir en el uso normal. */
function historySnapshotDayKey(){ return 'ob_snapshot_day_'+accessCode; }
async function maybeSnapshotHistory(payload){
  if(!firebaseOk || !accessCode) return;
  try{
    const today = hoyLocalISO();
    let lastDay = null;
    try{ lastDay = localStorage.getItem(historySnapshotDayKey()); }catch(e){}
    if(lastDay === today) return; // ya se guardó una copia hoy desde este dispositivo
    await db.collection('plannings').doc(accessCode).collection('history').doc(today).set({state: payload, at: Date.now()});
    try{ localStorage.setItem(historySnapshotDayKey(), today); }catch(e){}
    // Limpieza: nos quedamos solo con las 7 copias más recientes para no acumular basura.
    const snaps = await db.collection('plannings').doc(accessCode).collection('history').orderBy('at','desc').get();
    const sobran = snaps.docs.slice(7);
    for(const d of sobran){ try{ await d.ref.delete(); }catch(e){ console.error(e); } }
  }catch(e){
    // No es crítico: si falla, simplemente no hay copia de hoy, pero el guardado normal ya
    // se hizo bien.
    console.error('No se pudo guardar la copia automática del día', e);
  }
}
async function listHistorySnapshots(){
  if(!firebaseOk || !accessCode) return [];
  try{
    const snaps = await db.collection('plannings').doc(accessCode).collection('history').orderBy('at','desc').get();
    return snaps.docs.map(d=>({id:d.id, at:d.data().at, state:d.data().state}));
  }catch(e){ console.error(e); return []; }
}
/* ===================== AVISO DE CAMBIOS EN OTRO DISPOSITIVO =====================
   Comprueba si el planning se ha guardado desde otro sitio después de la última vez que lo
   cargamos aquí. Si no tenemos cambios propios sin guardar, simplemente recargamos los datos
   más recientes sin molestar. Si sí los tenemos, avisamos para que la persona decida, en vez
   de arriesgarnos a que el próximo autoguardado sobrescriba en silencio lo que se hizo en el
   otro dispositivo. */
let checkingRemote = false;
async function checkForRemoteChanges(){
  if(!firebaseOk || !accessCode || !unlocked || checkingRemote) return;
  checkingRemote = true;
  try{
    const snap = await db.collection('plannings').doc(accessCode).get();
    if(!snap.exists) return;
    const remoteUpdatedAt = snap.data().updatedAt || null;
    if(lastKnownUpdatedAt !== null && remoteUpdatedAt && remoteUpdatedAt !== lastKnownUpdatedAt){
      if(!hasPendingSync() && !savingInFlight){
        // Si en este momento estás escribiendo o tienes una ventana abierta, lo dejamos para la
        // siguiente comprobación (no se pierde: lastKnownUpdatedAt no cambia) y así no te cortamos.
        if(usuarioEditando()) return;
        // No hay nada propio sin guardar: adoptamos sin más la versión más reciente.
        state = JSON.parse(snap.data().state);
        lastKnownUpdatedAt = remoteUpdatedAt;
        normalizeState();
        renderAll();
        showToast('Actualizado con los cambios guardados desde otro dispositivo');
      } else {
        renderRemoteConflictBanner(remoteUpdatedAt);
      }
    }
  }catch(e){ console.error(e); }
  finally{ checkingRemote = false; }
}
function renderRemoteConflictBanner(remoteUpdatedAt){
  if(document.getElementById('remoteConflictBanner')) return; // ya se está mostrando
  const banner = document.createElement('div');
  banner.id = 'remoteConflictBanner';
  banner.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:9999;background:var(--red,#b23b3b);color:#fff;padding:12px 16px calc(12px + env(safe-area-inset-bottom,0px));font-family:var(--font-mono);font-size:12px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;';
  banner.innerHTML = `
    <span style="flex:1;min-width:220px;">Este planning se ha guardado desde otro dispositivo mientras tenías cambios sin guardar aquí. Si sigues editando aquí, tus cambios podrían sobrescribir los del otro dispositivo.</span>
    <span style="display:flex;gap:8px;">
      <button class="btn ghost small" id="remoteConflictReload" style="border-color:#fff;color:#fff;">Usar la versión más reciente (descartar lo mío)</button>
      <button class="btn ghost small" id="remoteConflictKeep" style="border-color:#fff;color:#fff;">Seguir con lo mío</button>
    </span>`;
  document.body.appendChild(banner);
  document.getElementById('remoteConflictReload').onclick = async ()=>{
    try{
      const snap = await db.collection('plannings').doc(accessCode).get();
      if(snap.exists){
        state = JSON.parse(snap.data().state);
        lastKnownUpdatedAt = snap.data().updatedAt || null;
        normalizeState();
        clearPendingSync();
        clearTimeout(saveTimer);
        renderAll();
        showToast('Se ha cargado la versión más reciente');
      }
    }catch(e){ console.error(e); showToast('No se pudo recargar, inténtalo de nuevo'); }
    banner.remove();
  };
  document.getElementById('remoteConflictKeep').onclick = ()=>{
    lastKnownUpdatedAt = remoteUpdatedAt; // para no volver a avisar por el mismo cambio remoto
    banner.remove();
  };
}
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState === 'visible') checkForRemoteChanges(); });
window.addEventListener('online', ()=> checkForRemoteChanges());
function refreshOfflineBadge(){
  const el = document.getElementById('offlineIndicator');
  if(!el) return;
  el.style.display = navigator.onLine ? 'none' : 'inline-flex';
}
window.addEventListener('online', ()=>{ refreshOfflineBadge(); trySyncPending(); });
window.addEventListener('offline', ()=>{
  refreshOfflineBadge();
  if(hasPendingSync()) setSaveStatus('error', 'Sin conexión · se guardará al reconectar');
});
refreshOfflineBadge();
// Respaldo por si el evento 'online' no llega (frecuente en algunos móviles al volver de segundo plano).
setInterval(trySyncPending, 15000);
document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) trySyncPending(); });

function showToast(msg){
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(()=>t.classList.remove('show'), 1200);
}
/* Micro-animación al completar algo (test de arrastre, vuelta con nota…): un pequeño "pop" en
   el propio elemento y un par de chispas que suben y se desvanecen. Puramente decorativo —
   nunca bloquea nada ni afecta al guardado — y respeta prefers-reduced-motion (ver CSS). */
const OB_SPARKS = ['✨','⭐','🌟'];
function celebrarCompletado(el){
  if(!el) return;
  try{
    el.classList.remove('ob-celebrate-pop');
    void el.offsetWidth; // reinicia la animación si se dispara varias veces seguidas
    el.classList.add('ob-celebrate-pop');
    setTimeout(()=> el.classList.remove('ob-celebrate-pop'), 400);
    const rect = el.getBoundingClientRect();
    if(rect.width === 0 && rect.height === 0) return; // elemento no visible, sin chispas
    for(let i=0;i<3;i++){
      const s = document.createElement('span'); s.className='ob-spark';
      s.textContent = OB_SPARKS[i % OB_SPARKS.length];
      s.style.left = (rect.left + rect.width*(0.2+0.3*i) + window.scrollX)+'px';
      s.style.top = (rect.top + window.scrollY - 4)+'px';
      document.body.appendChild(s);
      setTimeout(()=> s.remove(), 820);
    }
  }catch(e){ /* nunca debe romper el guardado por un fallo puramente visual */ }
}

/* ===================== SEGURIDAD: PIN de acceso ===================== */
// Nota importante: este PIN protege la app frente a alguien que abra el enlace y use la
// interfaz normal. No sustituye a unas reglas de seguridad de Firestore bien configuradas:
// con la configuración de ejemplo (ver FIREBASE_CONFIG más arriba), la base de datos puede
// seguir siendo accesible directamente por la API de Firebase si no restringes las reglas
// en la consola (Firestore Database > Reglas). Para un candado real, añade algo como:
//   allow read, write: if request.resource.data.state == resource.data.state
//                       || <tu propia validación del PIN en las reglas>;
// o, mejor aún, usa Firebase Authentication. El PIN de aquí es una barrera cómoda para el
// día a día, no una garantía criptográfica.
let unlocked = false;
async function sha256Hex(str){
  if(window.crypto && window.crypto.subtle){
    const enc = new TextEncoder().encode(str);
    const buf = await window.crypto.subtle.digest('SHA-256', enc);
    return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
  }
  // Respaldo simple si el navegador no ofrece Web Crypto (p.ej. contexto no seguro).
  let h = 0;
  for(let i=0;i<str.length;i++){ h = ((h<<5)-h+str.charCodeAt(i))|0; }
  return 'fallback-'+Math.abs(h).toString(16);
}
// Cada vez que se entra, refrescamos el estado de verificación del correo (por si se acaba
// de pulsar el enlace del correo) y lo reflejamos en users/{uid} para que el administrador lo
// vea en el Panel de administración. Las reglas de Firestore solo dejan a cada cuenta tocar
// este campo suyo, nada más (ver firestore.rules).
async function syncEmailVerifiedFlag(){
  if(!firebaseUser) return;
  try{ await firebaseUser.reload(); }catch(e){}
  const verificado = !!firebaseUser.emailVerified;
  if(userProfile && userProfile.emailVerificado === verificado) return;
  try{
    await db.collection('users').doc(firebaseUser.uid).update({emailVerificado: verificado});
    if(userProfile) userProfile.emailVerificado = verificado;
  }catch(e){ console.error('No se pudo actualizar el estado de verificación del correo', e); }
}
function unlockKeyName(){ return 'planning_unlock_'+accessCode; }
// El PIN se guarda con una "sal" fija de la app, NO con accessCode: si dependiera de
// accessCode (como ocurría antes), cualquier cambio en cómo se identifica el planning
// (p.ej. al migrar de un código de acceso antiguo al sistema por cuenta) invalidaría el PIN
// ya guardado sin posibilidad de volver a introducirlo correctamente.
function pinHashFor(val){ return sha256Hex('ob-pin-v1:'+val); }
function rememberUnlock(hash){
  try{ localStorage.setItem(unlockKeyName(), hash); }catch(e){}
}
function renderPinGate(){
  document.querySelector('.wrap').innerHTML = `
    <div class="empty-state" style="text-align:left;max-width:480px;margin:40px auto;">
      <h3 style="color:var(--amber-ink);font-family:var(--font-display);margin-top:0;">PIN de acceso</h3>
      <p>Este planning está protegido con PIN. Introdúcelo para ver y editar tus datos en este dispositivo.</p>
      <label for="pinGateInput" style="display:block;font-family:var(--font-mono);font-size:12px;color:var(--cream-dim);text-transform:uppercase;margin-bottom:4px;">PIN</label>
      <input id="pinGateInput" type="password" inputmode="numeric" autocomplete="off" placeholder="PIN" style="width:100%;padding:10px;font-family:var(--font-mono);
        background:var(--bg-panel-2);border:1px solid var(--line);color:var(--cream);border-radius:2px;margin-bottom:10px;">
      <button class="btn" id="pinGateBtn">Entrar</button>
      <div id="pinGateError" role="alert" style="color:var(--red-text);font-family:var(--font-mono);font-size:12px;margin-top:8px;min-height:14px;"></div>
      <p style="font-family:var(--font-mono);font-size:12px;color:var(--muted);margin-top:16px;line-height:1.5;">
        Este PIN evita que cualquiera con el enlace pueda editar tus datos desde esta app. Recuerda que, para una
        protección completa, conviene además restringir las reglas de seguridad de tu proyecto de Firebase.
      </p>
      <button class="btn ghost small" id="pinGateForgotBtn" style="margin-top:8px;">¿Has olvidado el PIN? Quitarlo</button>
    </div>`;
  document.getElementById('pinGateBtn').onclick = attemptPinUnlock;
  document.getElementById('pinGateInput').addEventListener('keydown', e=>{ if(e.key==='Enter') attemptPinUnlock(); });
  document.getElementById('pinGateInput').focus();
  // Vía de emergencia: como ya estamos autenticados y aprobados en este punto (solo falta el
  // PIN de este dispositivo), podemos quitar el PIN directamente contra Firestore sin
  // necesidad de conocerlo. Útil si alguien olvida su PIN. Para reducir el riesgo de que
  // alguien con acceso momentáneo a una sesión ya abierta lo quite sin querer (o sin permiso),
  // pedimos confirmar escribiendo el correo de la cuenta antes de continuar.
  document.getElementById('pinGateForgotBtn').onclick = async ()=>{
    const email = firebaseUser && firebaseUser.email ? firebaseUser.email : '';
    const typed = prompt('Para confirmar que eres tú, escribe el correo de esta cuenta ('+email+') y pulsa aceptar:');
    if(typed === null) return; // canceló
    if(typed.trim().toLowerCase() !== email.toLowerCase()){
      document.getElementById('pinGateError').textContent = 'El correo no coincide. No se ha quitado el PIN.';
      return;
    }
    const btn = document.getElementById('pinGateForgotBtn');
    btn.disabled = true;
    try{
      state.settings.pinHash = null;
      await doSave();
      try{ localStorage.removeItem(unlockKeyName()); }catch(e){}
      location.reload();
    }catch(e){
      console.error(e);
      document.getElementById('pinGateError').textContent = 'No se pudo quitar el PIN. Comprueba tu conexión e inténtalo de nuevo.';
      btn.disabled = false;
    }
  };
}
async function attemptPinUnlock(){
  const val = document.getElementById('pinGateInput').value;
  const hash = await pinHashFor(val);
  if(hash === state.settings.pinHash){
    unlocked = true;
    rememberUnlock(hash);
    // Recargamos para relanzar el init() normal ya desbloqueado (más simple y fiable
    // que reconstruir aquí toda la interfaz).
    location.reload();
  } else {
    document.getElementById('pinGateError').textContent = 'PIN incorrecto.';
  }
}
function renderAccountBox(){
  const host = document.getElementById('accountBox');
  if(!host || !firebaseUser) return;
  const verificado = !!firebaseUser.emailVerified;
  host.innerHTML = `
    <div style="font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px;">Cuenta</div>
    <div style="font-size:13px;margin-bottom:8px;word-break:break-all;">${firebaseUser.email || ''}</div>
    <div style="font-size:12px;margin-bottom:8px;color:${verificado?'var(--green)':'var(--cream-dim)'};">
      ${verificado ? '✓ Correo verificado' : 'Correo sin verificar todavía (revisa tu bandeja de entrada, incluida la de spam)'}
    </div>
    ${verificado ? '' : '<button class="btn ghost small" id="resendVerifyBtn" style="margin-bottom:8px;">Reenviar correo de verificación</button><div id="resendVerifyMsg" style="font-family:var(--font-mono);font-size:12px;color:var(--muted);min-height:14px;margin-bottom:8px;"></div>'}
    <div><button class="btn ghost small" id="accountLogoutBtn">Cerrar sesión</button></div>
  `;
  document.getElementById('accountLogoutBtn').onclick = ()=>{ auth.signOut().then(()=> location.reload()); };
  const resendBtn = document.getElementById('resendVerifyBtn');
  if(resendBtn){
    resendBtn.onclick = async ()=>{
      resendBtn.disabled = true;
      const msg = document.getElementById('resendVerifyMsg');
      try{
        await firebaseUser.sendEmailVerification();
        msg.textContent = 'Correo enviado. Cuando lo confirmes, vuelve a entrar en la app y se actualizará solo.';
      }catch(e){
        console.error(e);
        msg.textContent = 'No se pudo enviar el correo, inténtalo de nuevo en un rato.';
      }
      resendBtn.disabled = false;
    };
  }
}
function renderSecurity(){
  const host = document.getElementById('securityBox');
  if(!host) return;
  const has = !!state.settings.pinHash;
  host.innerHTML = `
    <div style="font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px;">Seguridad</div>
    <div style="font-size:13px;margin-bottom:8px;">${has ? 'PIN activado en este planning.' : 'Sin PIN: cualquiera con el enlace puede ver y editar estos datos.'}</div>
    <label for="newPinInput" style="display:block;font-family:var(--font-mono);font-size:12px;color:var(--cream-dim);text-transform:uppercase;margin-bottom:4px;">${has?'Nuevo PIN':'Crear PIN'}</label>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
      <input id="newPinInput" type="password" inputmode="numeric" autocomplete="off" placeholder="Mín. 4 caracteres" style="flex:1;min-width:160px;padding:8px;font-family:var(--font-mono);background:var(--bg-panel-2);border:1px solid var(--line);color:var(--cream);border-radius:2px;">
      <button class="btn ghost small" id="setPinBtn">${has?'Cambiar PIN':'Activar PIN'}</button>
      ${has ? '<button class="btn danger small" id="removePinBtn">Quitar PIN</button>' : ''}
    </div>
    <div style="font-family:var(--font-mono);font-size:12px;color:var(--muted);line-height:1.5;">
      El PIN se guarda como huella (hash), nunca en texto claro, y se pedirá en cualquier dispositivo nuevo que abra
      este enlace. Para bloquear también el acceso directo a la base de datos, añade reglas de seguridad en la
      consola de tu proyecto de Firebase (ver comentario junto a FIREBASE_CONFIG en el código).
    </div>
  `;
  document.getElementById('setPinBtn').onclick = async ()=>{
    const val = document.getElementById('newPinInput').value;
    if(val.length < 4){ showToast('El PIN debe tener al menos 4 caracteres'); return; }
    state.settings.pinHash = await pinHashFor(val);
    rememberUnlock(state.settings.pinHash);
    scheduleSave();
    renderSecurity();
    showToast('PIN guardado');
  };
  const removeBtn = document.getElementById('removePinBtn');
  if(removeBtn){
    removeBtn.onclick = ()=>{
      if(confirm('¿Quitar el PIN? Cualquiera con el enlace podrá editar los datos.')){
        state.settings.pinHash = null;
        try{ localStorage.removeItem(unlockKeyName()); }catch(e){}
        scheduleSave();
        renderSecurity();
      }
    };
  }
}

/* ===================== TEMA: estado y opción de volver a automático ===================== */
function renderThemeBox(){
  const host = document.getElementById('themeBox');
  if(!host) return;
  let manual = null;
  try { manual = localStorage.getItem('ob-theme'); } catch(e){}
  const isManual = manual === 'light' || manual === 'dark';
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  host.innerHTML = `
    <div style="font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px;">Tema</div>
    <div style="font-size:13px;margin-bottom:8px;">
      ${isManual
        ? 'Tienes fijado el tema '+(current==='light'?'claro':'oscuro')+' a mano. No cambiará solo con la hora.'
        : 'Automático: claro entre las 7:00 y las 21:00, oscuro el resto del día. Usa el botón 🌙/☀️ de arriba para fijar uno a mano.'}
    </div>
    ${isManual ? '<button class="btn ghost small" id="themeAutoBtn">Volver a automático (por hora)</button>' : ''}
  `;
  const autoBtn = document.getElementById('themeAutoBtn');
  if(autoBtn){
    autoBtn.onclick = ()=>{
      try{ localStorage.removeItem('ob-theme'); }catch(e){}
      const h = new Date().getHours();
      const t = (h>=7 && h<21) ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', t);
      const themeBtn = document.getElementById('themeToggleBtn');
      if(themeBtn){ themeBtn.textContent = t==='light' ? '☀️' : '🌙'; }
      renderThemeBox();
      showToast('Tema puesto en automático');
    };
  }
}

/* ===================== RECUPERAR en Ajustes: máximo de temas por día de descanso ===================== */
function renderRecuperarAjBox(){
  const host = document.getElementById('recuperarAjBox');
  if(!host) return;
  host.innerHTML = '';
  const tit = document.createElement('div');
  tit.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px;';
  tit.textContent = 'Recuperar';
  host.appendChild(tit);
  const p = document.createElement('div'); p.style.cssText = 'font-size:13px;margin-bottom:8px;';
  p.textContent = 'Al pulsar «Programar» en la pestaña Recuperar, los temas se reparten entre tus días de descanso sin pasar de este máximo por día.';
  host.appendChild(p);
  const lab = document.createElement('label'); lab.setAttribute('for','recuperarMaxDiaSel'); lab.textContent = 'Máximo de temas por día de descanso: ';
  const sel = document.createElement('select'); sel.id = 'recuperarMaxDiaSel';
  [1,2,3,4,5,6,8,10].forEach(n=>{ const o = document.createElement('option'); o.value = String(n); o.textContent = String(n); if(n === recMaxPorDia()) o.selected = true; sel.appendChild(o); });
  sel.onchange = ()=>{ state.settings.recuperarMaxDia = Number(sel.value); scheduleSave(); showToast('Máximo por día: '+sel.value); };
  lab.appendChild(sel); host.appendChild(lab);
}

/* ===================== COPIA DE SEGURIDAD: exportar / importar JSON ===================== */
/* ===================== TAMAÑO DE TUS DATOS (límite de Firestore) =====================
   Todo tu planning se guarda en UN solo documento de Firestore, y Firestore no admite documentos de más de
   1 MiB (1.048.576 bytes). Si se llegara a superar, la app dejaría de poder guardar en la nube. Esta caja
   mide cuánto ocupan tus datos (en bytes UTF-8, que es lo que cuenta Firestore: la «ñ» o una tilde
   ocupan 2) y avisa con tiempo. doSave() además se niega a intentar un guardado que sabe que va a fallar. */
const FIRESTORE_DOC_LIMIT = 1048576;
const FIRESTORE_DOC_MARGEN = 512;                          // nombre del documento, nombres de campo, updatedAt…
const DATOS_LIMITE = FIRESTORE_DOC_LIMIT - FIRESTORE_DOC_MARGEN;
const DATOS_AVISO = 0.75;                                  // a partir de aquí se avisa
function bytesUtf8(str){ return new TextEncoder().encode(str).length; }
function fmtKB(bytes){ return (bytes/1024).toFixed(bytes < 10*1024 ? 1 : 0).replace('.', ',') + ' KB'; }
const NOMBRES_SECCION = {
  temario:'Temario personalizado',
  months:'Calendario (meses y estados de día)', dayTicks:'Días marcados «NO completado»', notes:'Notas de cada tema',
  ticks:'Vueltas y notas de test', clases:'Clases (Conocimientos, Inglés…)', claseCal:'Calendario de clases',
  ortoSesiones:'Sesiones de ortografía y gramática', clasesPendientes:'Clases pendientes', notasPendientes:'Notas pendientes', simulacros:'Simulacros',
  simulacroCal:'Calendario de simulacros', agenda:'Calendario personal', agendaSeries:'Calendario personal (repeticiones)', marcas:'Marcas de entreno', entrenosLog:'Registro de entrenos',
  arrastreManual:'Arrastre manual', arrastreTestNotas:'Notas del test de arrastre', arrastreTestHecho:'Test de arrastre hecho', psicoEsp:'Psicotécnicos especiales',
  baremo:'Estudio de baremo', baremoAdelanto:'Baremo · temario adelantado', baremoAdelantoNotas:'Baremo · notas de lo adelantado', baremoAdelantoNo:'Baremo · avances no completados', baremoRepaso:'Baremo · repasos extra',
  settings:'Ajustes'
};
function computeDataSize(){
  const payload = JSON.stringify(state);
  const total = bytesUtf8(payload);
  const partes = Object.keys(state).map(k=>({k, bytes: bytesUtf8(JSON.stringify(state[k]))})).sort((a,b)=> b.bytes - a.bytes);
  const pct = total / DATOS_LIMITE;
  const nivel = pct >= 1 ? 'superado' : (pct >= 0.9 ? 'peligro' : (pct >= DATOS_AVISO ? 'aviso' : 'ok'));
  return {total, limite: DATOS_LIMITE, pct, nivel, partes};
}
function renderDataSizeBox(){
  const host = document.getElementById('dataSizeBox');
  if(!host) return;
  const r = computeDataSize();
  const pctTxt = (r.pct*100 < 10 ? (r.pct*100).toFixed(1) : Math.round(r.pct*100)).toString().replace('.', ',');
  const claseBar = r.nivel === 'ok' ? '' : (r.nivel === 'aviso' ? 'aviso' : 'peligro');
  let msg;
  if(r.nivel === 'superado') msg = '⛔ Tus datos superan el límite de Firestore: ya no se pueden guardar en la nube (sí siguen guardándose en este dispositivo). Exporta una copia y reduce lo que más pesa, abajo.';
  else if(r.nivel === 'peligro') msg = '⚠️ Estás muy cerca del límite. Exporta una copia de seguridad y reduce lo que más pesa, abajo.';
  else if(r.nivel === 'aviso') msg = '⚠️ Ya usas más de las tres cuartas partes del límite. Conviene vigilar lo que más pesa, abajo.';
  else msg = '✓ Vas sobrado: tienes mucho margen para seguir apuntando notas.';
  const top = r.partes.slice(0, 5).map(x=>
    '<tr><td>'+(NOMBRES_SECCION[x.k] || x.k)+'</td><td>'+fmtKB(x.bytes)+' · '+Math.round(x.bytes/Math.max(1,r.total)*100)+' %</td></tr>').join('');
  host.innerHTML = `
    <div style="font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px;">Tamaño de tus datos</div>
    <div style="font-size:12px;color:var(--cream-dim);">Todo tu planning se guarda en un único documento de Firestore, que admite como máximo 1 MiB.</div>
    <div class="size-bar ${claseBar}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, Math.round(r.pct*100))}" aria-label="Espacio usado del límite de la nube"><div style="width:${Math.min(100, r.pct*100).toFixed(1)}%"></div></div>
    <div style="font-family:var(--font-mono);font-size:13px;color:var(--cream);"><strong>${fmtKB(r.total)}</strong> de ${fmtKB(r.limite)} · ${pctTxt} %</div>
    <div class="size-msg ${claseBar}">${msg}</div>
    <div style="font-family:var(--font-mono);font-size:12px;color:var(--cream-dim);">Lo que más ocupa:</div>
    <table class="size-parts"><tbody>${top}</tbody></table>`;
}
let _avisoTamanoMostrado = false;
// Se llama al guardar: avisa (una vez por sesión) si te acercas al límite.
function avisarSiDatosGrandes(total){
  if(_avisoTamanoMostrado) return;
  if(total / DATOS_LIMITE >= DATOS_AVISO){
    _avisoTamanoMostrado = true;
    showToast('⚠️ Tus datos ocupan el '+Math.round(total/DATOS_LIMITE*100)+' % del límite de la nube. Mira Ajustes → Tamaño de tus datos.');
  }
}

function renderBackupBox(){
  const host = document.getElementById('backupBox');

  if(!host) return;
  host.innerHTML = `
    <div style="font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px;">Copia de seguridad</div>
    <div style="font-size:12px;color:var(--cream-dim);margin-bottom:10px;">Descarga tus datos en un archivo JSON, o restáuralos si falla Firebase o pierdes el acceso a tu cuenta.</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button class="btn ghost small" id="exportJsonBtn">Exportar copia (JSON)</button>
      <button class="btn ghost small" id="importJsonBtn">Importar copia (JSON)</button>
      <input type="file" id="importJsonFile" accept="application/json,.json" style="display:none;" aria-label="Seleccionar archivo de copia de seguridad">
    </div>
  `;
  document.getElementById('exportJsonBtn').onclick = exportBackup;
  document.getElementById('importJsonBtn').onclick = ()=> document.getElementById('importJsonFile').click();
  document.getElementById('importJsonFile').onchange = importBackup;
}
function exportBackup(){
  const email = firebaseUser && firebaseUser.email ? firebaseUser.email : '';
  const payload = {app:'planning-oposicion', version:3, account: email, exportedAt:new Date().toISOString(), state};
  const blob = new Blob([JSON.stringify(payload, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = hoyLocalISO();
  a.href = url; a.download = 'planning-backup-'+(email||'sin-cuenta')+'-'+today+'.json';
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
  try{ state.settings.ultimaCopia = today; scheduleSave(); }catch(e){}
  showToast('Copia exportada');
  if(typeof renderBackupReminder==='function') renderBackupReminder();
}
/* ===================== EXPORTAR CADA CALENDARIO A .ICS (por separado) ===================== */
/* Cada uno de los tres calendarios "reales" (estudio, clases, simulacros) tiene su propio
   botón "📆 Exportar .ics" junto a Exportar imagen/PDF, para poder importarlo suelto en
   Google Calendar, Apple Calendario, Outlook, etc. Adrede NO hay botón en "Todo incluido":
   es solo una vista conjunta de los otros tres, así que exportarla aparte duplicaría los
   mismos eventos que ya se exportan desde cada calendario. No modifican ningún dato: solo
   leen lo que ya hay guardado y arman el archivo. */
function icsEscapeText(s){
  return String(s).replace(/\\/g,'\\\\').replace(/,/g,'\\,').replace(/;/g,'\\;').replace(/\n/g,'\\n');
}
function icsDateCompact(fechaISO){ return fechaISO.replace(/-/g,''); }
function descargarICS(lines, filename){
  const blob = new Blob([lines.join('\r\n')], {type:'text/calendar;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}
function icsCabecera(){
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Operación Baeza//Planning//ES','CALSCALE:GREGORIAN'];
}
function icsNowStamp(){ return new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'; }

/* ---- 1. Calendario de estudio: un evento por día de estudio/descanso/trabajo ---- */
function exportarCalendarioEstudioICS(){
  const keys = sortedMonthKeys();
  if(!keys.length){ showToast('No hay calendario guardado todavía'); return; }
  const plan = computePlan();
  const lines = icsCabecera();
  const nowStamp = icsNowStamp();
  let n = 0;
  keys.forEach(mk=>{
    const dias = plan[mk] || {};
    Object.keys(dias).forEach(dStr=>{
      const d = Number(dStr);
      const info = dias[d];
      if(!info) return;
      const fecha = mk+'-'+pad2(d);
      let summary, desc = '';
      if(info.status === 'DESCANSO') summary = 'Descanso';
      else if(info.status === 'TRABAJO') summary = 'Trabajo';
      else if(esDiaRecup(info.status)){ summary = statusLabel(info.status); desc = (psicoEspDe(fecha) ? ['Psico especial: '+psicoEspDe(fecha).nombre] : []).concat(recuperarDelDia(fecha).map(x=> x.label)).join('\n'); }
      else if(info.status === 'BAREMO'){ summary = 'Baremo'; desc = baremoDia(fecha).map(e=> [e.materia, e.tema, e.nota].filter(Boolean).join(' · ')).concat(baremoExtraLineas(fecha)).join('\n'); }
      else if(info.status !== 'ESTUDIO') return; // "sin horario": nada que resumir
      else {
        summary = 'Estudio: Bloque '+info.bloque+' ('+info.color+')';
        const partes = [];
        if(Array.isArray(info.temasDelDia) && info.temasDelDia.length){
          partes.push('Temas: '+info.temasDelDia.map(t=> t.clase || t.nombre).join(', '));
        }
        if(info.leveInfo && info.leveInfo.nombre) partes.push('Leve: '+info.leveInfo.nombre);
        if(info.inglesNum) partes.push('Inglés: lección '+info.inglesNum);
        if(info.iexam) partes.push('Examen de inglés: '+info.iexam);
        if(info.oexam) partes.push('Examen de ortografía: '+info.oexam);
        if(info.entreno) partes.push('Entreno');
        if(info.psico && info.psico.nombre) partes.push('Psicotécnico: '+info.psico.nombre);
        desc = partes.join('\n');
      }
      n++;
      lines.push('BEGIN:VEVENT');
      lines.push('UID:ob-estudio-'+fecha+'@operacion-baeza');
      lines.push('DTSTAMP:'+nowStamp);
      lines.push('DTSTART;VALUE=DATE:'+icsDateCompact(fecha));
      lines.push('SUMMARY:'+icsEscapeText(summary));
      if(desc) lines.push('DESCRIPTION:'+icsEscapeText(desc));
      lines.push('END:VEVENT');
    });
  });
  lines.push('END:VCALENDAR');
  descargarICS(lines, 'operacion-baeza-estudio-'+hoyLocalISO()+'.ics');
  showToast(n ? 'Calendario de estudio exportado ('+n+' días)' : 'No había nada que exportar');
}

/* ---- 2. Calendario de clases: un evento por día con clase registrada ---- */
function claseResumenTextoPlano(entry){
  const partes = [];
  if(entry.conocimientos && entry.conocimientos.length) partes.push('Conocimientos: tema'+(entry.conocimientos.length>1?'s ':' ')+entry.conocimientos.slice().sort((a,b)=>a-b).join(', '));
  if(entry.ingles && entry.ingles.length) partes.push('Inglés: lesson'+(entry.ingles.length>1?'s ':' ')+entry.ingles.slice().sort((a,b)=>a-b).join(', '));
  if(entry.psico && entry.psico.length) partes.push('Psicotécnico: '+entry.psico.slice().sort((a,b)=>a-b).map(idx=>PSICO_ITEMS[idx]).filter(Boolean).join(', '));
  if(entry.psicoExtra && entry.psicoExtra.filter(x=>x&&x.trim()).length) partes.push('Psicotécnico: '+entry.psicoExtra.filter(x=>x&&x.trim()).join(', '));
  if(entry.orto && entry.orto.length) partes.push('Ortografía y gramática'+(entry.orto.some(x=>x&&x.trim())?': '+entry.orto.filter(x=>x&&x.trim()).join(', '):(entry.orto.length>1?' ×'+entry.orto.length:'')));
  if(entry.gram && entry.gram.length) partes.push('Gramática'+(entry.gram.some(x=>x&&x.trim())?': '+entry.gram.filter(x=>x&&x.trim()).join(', '):(entry.gram.length>1?' ×'+entry.gram.length:'')));
  if(Array.isArray(entry.seminarios)) entry.seminarios.forEach(sm=>{
    if(sm) partes.push('Seminario'+(sm.titulo&&sm.titulo.trim()?': '+sm.titulo.trim():'')+(sm.notas&&sm.notas.trim()?' ('+sm.notas.trim()+')':''));
  });
  if(entry.nota && entry.nota.trim()) partes.push('Nota: '+entry.nota.trim());
  return partes;
}
function exportarCalendarioClasesICS(){
  const lines = icsCabecera();
  const nowStamp = icsNowStamp();
  let n = 0;
  Object.keys(state.claseCal||{}).sort().forEach(mk=>{
    const mes = state.claseCal[mk] || {};
    Object.keys(mes).sort((a,b)=>Number(a)-Number(b)).forEach(dStr=>{
      const entry = mes[dStr];
      if(!entry) return;
      const partes = claseResumenTextoPlano(entry);
      if(!partes.length) return;
      const fecha = mk+'-'+pad2(Number(dStr));
      n++;
      lines.push('BEGIN:VEVENT');
      lines.push('UID:ob-clase-'+fecha+'@operacion-baeza');
      lines.push('DTSTAMP:'+nowStamp);
      lines.push('DTSTART;VALUE=DATE:'+icsDateCompact(fecha));
      lines.push('SUMMARY:'+icsEscapeText('Clase: '+partes[0]));
      lines.push('DESCRIPTION:'+icsEscapeText(partes.join('\n')));
      lines.push('END:VEVENT');
    });
  });
  lines.push('END:VCALENDAR');
  if(!n){ showToast('No hay clases registradas todavía'); return; }
  descargarICS(lines, 'operacion-baeza-clases-'+hoyLocalISO()+'.ics');
  showToast('Calendario de clases exportado ('+n+' días)');
}

/* ---- 3. Calendario de simulacros: un evento por simulacro con fecha ---- */
function exportarCalendarioSimulacrosICS(){
  const lines = icsCabecera();
  const nowStamp = icsNowStamp();
  let n = 0;
  (state.simulacros||[]).forEach((sim,i)=>{
    if(!sim.fecha) return;
    n++;
    const {total, noApto} = computeSimTotal(sim);
    const desc = [];
    if(sim.conocimientos!=null) desc.push('Conocimientos: '+sim.conocimientos+'/100');
    if(sim.ingles!=null) desc.push('Inglés: '+sim.ingles+'/20');
    if(sim.psico!=null) desc.push('Psicotécnico: '+sim.psico+'/30');
    if(sim.baremo!=null) desc.push('Baremo: '+sim.baremo);
    desc.push(noApto ? 'Total: NO APTO' : ('Total: '+total));
    lines.push('BEGIN:VEVENT');
    lines.push('UID:ob-sim-'+(sim.id||(sim.fecha+'-'+i))+'@operacion-baeza');
    lines.push('DTSTAMP:'+nowStamp);
    lines.push('DTSTART;VALUE=DATE:'+icsDateCompact(sim.fecha));
    lines.push('SUMMARY:'+icsEscapeText('Simulacro'+(sim.nombre ? ': '+sim.nombre : '')));
    lines.push('DESCRIPTION:'+icsEscapeText(desc.join('\n')));
    lines.push('END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  if(!n){ showToast('No hay simulacros con fecha todavía'); return; }
  descargarICS(lines, 'operacion-baeza-simulacros-'+hoyLocalISO()+'.ics');
  showToast('Calendario de simulacros exportado ('+n+')');
}
function importBackup(e){
  const file = e.target.files && e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = ()=>{
    try{
      const parsed = JSON.parse(reader.result);
      const incoming = parsed && parsed.state ? parsed.state : parsed;
      if(!incoming || typeof incoming !== 'object' || !incoming.months){
        showToast('El archivo no parece una copia de seguridad válida');
        return;
      }
      if(!confirm('Esto reemplazará todos los datos actuales por los del archivo importado. ¿Continuar?')) return;
      state = incoming;
      normalizeState();
      scheduleSave();
      currentMonthKey = null;
      const keys = sortedMonthKeys();
      currentMonthKey = keys.length ? keys[keys.length-1] : null;
      renderAll();
      showToast('Copia importada');
    }catch(err){
      console.error(err);
      showToast('No se pudo leer el archivo (¿es un JSON válido?)');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}

/* ===================== COPIAS AUTOMÁTICAS EN LA NUBE: panel para restaurarlas ===================== */
function formatSnapshotDate(id, at){
  try{
    const d = at ? new Date(at) : new Date(id+'T00:00:00');
    return d.toLocaleDateString('es-ES', {weekday:'short', day:'2-digit', month:'short', year:'numeric'}) +
      (at ? ' · ' + d.toLocaleTimeString('es-ES', {hour:'2-digit', minute:'2-digit'}) : '');
  }catch(e){ return id; }
}
async function renderHistoryBox(){
  const host = document.getElementById('historyBox');
  if(!host) return;
  host.innerHTML = `
    <div style="font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px;">Copias automáticas en la nube</div>
    <div style="font-size:12px;color:var(--cream-dim);margin-bottom:10px;">Cada día que se guarda algún cambio se conserva automáticamente una copia de cómo estaban tus
    datos ese día (hasta 7 días atrás). Útil si borras o cambias algo por error y ya se ha guardado. No sustituye a la copia JSON manual.</div>
    <div id="historyList" style="font-size:12px;color:var(--muted);">Cargando…</div>
  `;
  const list = await listHistorySnapshots();
  const listHost = document.getElementById('historyList');
  if(!listHost) return; // la pestaña pudo cambiar mientras cargaba
  if(!list.length){
    listHost.textContent = 'Todavía no hay copias automáticas guardadas (se irán creando a medida que uses la app en distintos días).';
    return;
  }
  listHost.innerHTML = '';
  list.forEach(snap=>{
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:6px 0;border-bottom:1px solid var(--line);';
    const label = document.createElement('span');
    label.textContent = formatSnapshotDate(snap.id, snap.at);
    label.style.cssText = 'font-family:var(--font-mono);color:var(--cream);';
    const btn = document.createElement('button');
    btn.className = 'btn ghost small';
    btn.textContent = 'Restaurar esta copia';
    btn.onclick = ()=>{
      if(!confirm('Esto reemplazará TODOS tus datos actuales por como estaban el '+formatSnapshotDate(snap.id, snap.at)+'. ¿Continuar?')) return;
      try{
        state = JSON.parse(snap.state);
        normalizeState();
        scheduleSave();
        currentMonthKey = null;
        const keys = sortedMonthKeys();
        currentMonthKey = keys.length ? keys[keys.length-1] : null;
        renderAll();
        showToast('Copia restaurada');
      }catch(e){ console.error(e); showToast('No se pudo restaurar esta copia'); }
    };
    row.appendChild(label);
    row.appendChild(btn);
    listHost.appendChild(row);
  });
}

/* ===================== PANTALLAS DE ACCESO ===================== */
function renderConfigNeeded(){
  document.querySelector('.wrap').innerHTML = `
    <div class="empty-state" style="text-align:left;max-width:640px;margin:40px auto;">
      <h3 style="color:var(--amber-ink);font-family:var(--font-display);margin-top:0;">Falta configurar Firebase</h3>
      <p>Para que el planning se guarde en la nube y puedas abrirlo desde cualquier dispositivo, edita este archivo HTML
      y sustituye los valores de <code>FIREBASE_CONFIG</code> (cerca del principio del &lt;script&gt;) por los datos de
      tu proyecto de Firebase (gratis en console.firebase.google.com). Después vuelve a subir el archivo.</p>
    </div>`;
}
function traduceErrorAuth(code){
  const map = {
    'auth/invalid-email':'Correo electrónico no válido.',
    'auth/user-not-found':'No existe ninguna cuenta con ese correo.',
    'auth/wrong-password':'Contraseña incorrecta.',
    'auth/invalid-credential':'Correo o contraseña incorrectos.',
    'auth/email-already-in-use':'Ya existe una cuenta con ese correo.',
    'auth/weak-password':'La contraseña debe tener al menos 6 caracteres.',
    'auth/too-many-requests':'Demasiados intentos. Prueba de nuevo en unos minutos.'
  };
  return map[code] || 'No se pudo completar la operación. Inténtalo de nuevo.';
}
let authMode = 'login'; // 'login' | 'register'
function renderAuthScreen(){
  document.querySelector('.wrap').innerHTML = `
    <div class="empty-state" style="text-align:left;max-width:420px;margin:40px auto;">
      <h3 id="authTitle" style="color:var(--amber-ink);font-family:var(--font-display);margin-top:0;">Iniciar sesión</h3>
      <label for="authEmail" style="display:block;font-family:var(--font-mono);font-size:12px;color:var(--cream-dim);text-transform:uppercase;margin-bottom:4px;">Correo electrónico</label>
      <input id="authEmail" type="email" autocomplete="email" placeholder="tucorreo@ejemplo.com" style="width:100%;padding:10px;font-family:var(--font-mono);
        background:var(--bg-panel-2);border:1px solid var(--line);color:var(--cream);border-radius:2px;margin-bottom:10px;">
      <label for="authPassword" style="display:block;font-family:var(--font-mono);font-size:12px;color:var(--cream-dim);text-transform:uppercase;margin-bottom:4px;">Contraseña</label>
      <input id="authPassword" type="password" autocomplete="current-password" placeholder="Mínimo 6 caracteres" style="width:100%;padding:10px;font-family:var(--font-mono);
        background:var(--bg-panel-2);border:1px solid var(--line);color:var(--cream);border-radius:2px;margin-bottom:10px;">
      <div id="authError" role="alert" style="color:var(--red-text);font-family:var(--font-mono);font-size:12px;margin-bottom:10px;min-height:14px;"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn" id="authSubmitBtn">Entrar</button>
        <button class="btn ghost" id="authToggleModeBtn">Crear cuenta nueva</button>
      </div>
      <div style="margin-top:12px;">
        <button class="btn ghost small" id="authForgotBtn" style="font-size:12px;">¿Olvidaste tu contraseña?</button>
      </div>
    </div>`;
  const authTitleEl = document.getElementById('authTitle');
  const authSubmitBtnEl = document.getElementById('authSubmitBtn');
  const authToggleModeBtnEl = document.getElementById('authToggleModeBtn');
  const authEmailEl = document.getElementById('authEmail');
  const authPasswordEl = document.getElementById('authPassword');
  const authErrorEl = document.getElementById('authError');
  function showAuthError(msg){ authErrorEl.textContent = msg; }
  authToggleModeBtnEl.onclick = ()=>{
    authMode = authMode==='login' ? 'register' : 'login';
    authTitleEl.textContent = authMode==='login' ? 'Iniciar sesión' : 'Crear cuenta';
    authSubmitBtnEl.textContent = authMode==='login' ? 'Entrar' : 'Crear cuenta';
    authToggleModeBtnEl.textContent = authMode==='login' ? 'Crear cuenta nueva' : 'Ya tengo cuenta';
    // El gestor de contraseñas del navegador sugiere mejor una contraseña nueva (o rellena la
    // guardada) según lo que le digamos aquí: "current-password" al iniciar sesión,
    // "new-password" al crear cuenta.
    authPasswordEl.autocomplete = authMode==='login' ? 'current-password' : 'new-password';
    showAuthError('');
    intentosFallidosAuth = 0;
  };
  // Colchón extra ante fallos repetidos de login/registro: Firebase Auth ya frena la fuerza
  // bruta por su cuenta, pero esto añade una espera creciente (3s, 6s, 9s… hasta 15s) tras el
  // 3er fallo seguido, sin tocar la lógica de login en sí. Se reinicia el contador si acierta
  // o si cambia de modo (login/registro).
  let intentosFallidosAuth = 0;
  authSubmitBtnEl.onclick = async ()=>{
    const email = authEmailEl.value.trim();
    const password = authPasswordEl.value;
    if(!email || !password){ showAuthError('Rellena correo y contraseña.'); return; }
    authSubmitBtnEl.disabled = true;
    showAuthError('');
    try{
      if(authMode==='login'){
        await auth.signInWithEmailAndPassword(email, password);
      } else {
        const cred = await auth.createUserWithEmailAndPassword(email, password);
        await db.collection('users').doc(cred.user.uid).set({
          email: email, aprobado:false, esAdmin:false, emailVerificado:false,
          creadoEn: firebase.firestore.FieldValue.serverTimestamp()
        });
        // Enviamos el correo de verificación, pero NO bloqueamos el acceso a la app por esto
        // (eso lo sigue decidiendo el administrador al aprobar la cuenta). Es solo una señal
        // extra: el administrador verá en el Panel si el correo ya se verificó o no.
        try{ await cred.user.sendEmailVerification(); }catch(e){ console.error(e); }
      }
      location.reload();
    }catch(e){
      console.error(e);
      showAuthError(traduceErrorAuth(e.code));
      intentosFallidosAuth++;
      if(intentosFallidosAuth >= 3){
        const espera = Math.min(15, (intentosFallidosAuth-2)*3);
        let restante = espera;
        const textoOriginal = authMode==='login' ? 'Entrar' : 'Crear cuenta';
        authSubmitBtnEl.disabled = true;
        authSubmitBtnEl.textContent = 'Espera '+restante+'s…';
        const intervaloEspera = setInterval(()=>{
          restante--;
          if(restante <= 0){
            clearInterval(intervaloEspera);
            authSubmitBtnEl.disabled = false;
            authSubmitBtnEl.textContent = textoOriginal;
          } else {
            authSubmitBtnEl.textContent = 'Espera '+restante+'s…';
          }
        }, 1000);
        return; // el "finally" de abajo no debe reactivar el botón ya mismo en este caso
      }
    }finally{
      if(intentosFallidosAuth < 3) authSubmitBtnEl.disabled = false;
    }
  };
  document.getElementById('authForgotBtn').onclick = async ()=>{
    const email = authEmailEl.value.trim();
    if(!email){ showAuthError('Escribe tu correo arriba y vuelve a pulsar.'); return; }
    try{
      await auth.sendPasswordResetEmail(email);
      showAuthError('');
      showToast('Te hemos enviado un correo para restablecer la contraseña.');
    }catch(e){
      console.error(e);
      showAuthError(traduceErrorAuth(e.code));
    }
  };
}
function renderPendingScreen(){
  document.querySelector('.wrap').innerHTML = `
    <div class="empty-state" style="text-align:left;max-width:460px;margin:40px auto;">
      <h3 style="color:var(--amber-ink);font-family:var(--font-display);margin-top:0;">Cuenta pendiente de aprobación</h3>
      <p>Tu cuenta (${(firebaseUser&&firebaseUser.email)||''}) se ha creado correctamente, pero el administrador todavía no
      te ha dado acceso. En cuanto lo haga podrás entrar con este mismo correo y contraseña.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
        <button class="btn ghost small" id="pendingRefreshBtn">Comprobar de nuevo</button>
        <button class="btn ghost small" id="pendingLogoutBtn">Cerrar sesión</button>
      </div>
    </div>`;
  document.getElementById('pendingRefreshBtn').onclick = ()=> location.reload();
  document.getElementById('pendingLogoutBtn').onclick = ()=>{ auth.signOut().then(()=> location.reload()); };
}
/* ===================== PANEL DE ADMINISTRACIÓN (aprobar cuentas nuevas) ===================== */
async function renderAdminBox(){
  const host = document.getElementById('adminBox');
  if(!host || !isAdmin) return;
  host.style.display = 'block';
  const titleHtml = '<div style="font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px;">Panel de administración</div>';
  host.innerHTML = titleHtml + '<div style="font-size:12px;color:var(--cream-dim);">Cargando cuentas…</div>';
  let snap;
  try{
    snap = await db.collection('users').get();
  }catch(e){
    console.error(e);
    host.innerHTML = titleHtml + '<div style="font-size:12px;color:var(--red-text);">No se pudieron cargar las cuentas.</div>';
    return;
  }
  const cuentas = [];
  snap.forEach((doc)=> cuentas.push(Object.assign({uid:doc.id}, doc.data())));
  cuentas.sort((a,b)=> (a.email||'').localeCompare(b.email||''));
  const pendientes = cuentas.filter((c)=> !c.aprobado);
  const aprobadas = cuentas.filter((c)=> c.aprobado);
  // Aviso visual en la pestaña Ajustes, para no depender de acordarte de entrar a mirar el
  // Panel de administración cada vez.
  const badge = document.getElementById('ajustesPendBadge');
  if(badge){
    if(pendientes.length){ badge.textContent = pendientes.length; badge.style.display = 'inline-block'; }
    else { badge.style.display = 'none'; }
  }
  host.innerHTML = titleHtml +
    '<div style="font-size:12px;color:var(--cream-dim);margin-bottom:10px;">Aprueba aquí las cuentas nuevas que se registren para darles acceso a la app.</div>' +
    '<div id="adminPendList"></div><div id="adminOkList"></div>';
  function filaCuenta(c, esPendiente){
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid var(--line);';
    const info = document.createElement('div');
    info.style.cssText = 'font-size:12px;word-break:break-all;';
    info.textContent = c.email || '(sin correo)';
    if(c.esAdmin){
      const tag = document.createElement('span');
      tag.textContent = 'ADMIN';
      tag.style.cssText = 'margin-left:6px;font-family:var(--font-mono);font-size:12px;font-weight:700;border-radius:8px;padding:1px 5px;';
      tag.className = 'tag-leve';
      info.appendChild(tag);
    }
    // "emailVerificado" lo escribe cada cuenta sobre sí misma en cuanto inicia sesión (ver
    // syncEmailVerifiedFlag), reflejando si ya pulsó el enlace del correo de verificación.
    // Es solo informativo para ayudarte a decidir si aprobar o no: no bloquea nada por sí solo.
    if(esPendiente){
      const tag = document.createElement('span');
      const verificado = c.emailVerificado === true;
      tag.textContent = verificado ? '✓ correo verificado' : 'correo sin verificar';
      tag.style.cssText = 'margin-left:6px;font-family:var(--font-mono);font-size:12px;font-weight:700;border-radius:8px;padding:1px 5px;' +
        (verificado ? '' : 'background:var(--bg-panel-2);color:var(--cream-dim);border:1px solid var(--line);');
      if(verificado) tag.className = 'tag-leve';
      info.appendChild(tag);
    }
    row.appendChild(info);
    if(c.uid !== firebaseUser.uid){
      const btnGroup = document.createElement('div');
      btnGroup.style.cssText = 'display:flex;gap:6px;flex-shrink:0;';
      const btn = document.createElement('button');
      btn.className = esPendiente ? 'btn small' : 'btn ghost small';
      btn.textContent = esPendiente ? 'Aprobar' : 'Revocar acceso';
      btn.onclick = async ()=>{
        btn.disabled = true;
        try{
          await db.collection('users').doc(c.uid).update({aprobado: esPendiente});
          showToast(esPendiente ? 'Cuenta aprobada ✓' : 'Acceso revocado');
          renderAdminBox();
        }catch(err){
          console.error(err);
          showToast('No se pudo actualizar la cuenta.');
          btn.disabled = false;
        }
      };
      btnGroup.appendChild(btn);
      if(esPendiente){
        // Solo para solicitudes pendientes: borra el perfil (users/{uid}) para que deje de
        // aparecer en esta lista. IMPORTANTE: esto NO borra la cuenta de Firebase Auth en sí
        // (eso solo se puede hacer desde la consola de Firebase o con el SDK de administración,
        // no desde aquí), así que si esa persona vuelve a iniciar sesión con ese correo,
        // aparecerá de nuevo como pendiente. Sirve para limpiar solicitudes que no quieres
        // aprobar (duplicadas, de prueba, o que no reconoces), no para bloquear a alguien de
        // forma permanente.
        const delBtn = document.createElement('button');
        delBtn.className = 'btn ghost small';
        delBtn.textContent = 'Eliminar solicitud';
        delBtn.onclick = async ()=>{
          if(!confirm('Esto borra la solicitud de "'+(c.email||'(sin correo)')+'" de esta lista.\n\nOjo: si esa persona vuelve a entrar con ese correo, se le creará una solicitud pendiente nueva otra vez (esto no bloquea su cuenta de Firebase, solo quita esta entrada). ¿Continuar?')) return;
          delBtn.disabled = true;
          try{
            await db.collection('users').doc(c.uid).delete();
            showToast('Solicitud eliminada');
            renderAdminBox();
          }catch(err){
            console.error(err);
            showToast('No se pudo eliminar la solicitud.');
            delBtn.disabled = false;
          }
        };
        btnGroup.appendChild(delBtn);
      }
      row.appendChild(btnGroup);
    }
    return row;
  }
  const pendHost = document.getElementById('adminPendList');
  if(pendientes.length){
    const label = document.createElement('div');
    label.textContent = 'Pendientes (' + pendientes.length + ')';
    label.style.cssText = 'font-size:12px;color:var(--red-text);text-transform:uppercase;letter-spacing:.06em;margin:10px 0 4px;';
    pendHost.appendChild(label);
    pendientes.forEach((c)=> pendHost.appendChild(filaCuenta(c, true)));
  } else {
    const none = document.createElement('div');
    none.textContent = 'No hay cuentas pendientes.';
    none.style.cssText = 'font-size:12px;color:var(--cream-dim);';
    pendHost.appendChild(none);
  }
  const okHost = document.getElementById('adminOkList');
  if(aprobadas.length){
    const label = document.createElement('div');
    label.textContent = 'Con acceso (' + aprobadas.length + ')';
    label.style.cssText = 'font-size:12px;color:var(--green-ink);text-transform:uppercase;letter-spacing:.06em;margin:14px 0 4px;';
    okHost.appendChild(label);
    aprobadas.forEach((c)=> okHost.appendChild(filaCuenta(c, false)));
  }
}


/* ===================== MOTOR DE CÁLCULO ===================== */
// Recorre TODOS los meses guardados en orden cronológico y genera la asignación
// de cada día de estudio, encadenando los contadores mes a mes.
/* ===================== CACHÉ INCREMENTAL DE computePlan() =====================
   computePlan() es intrínsecamente secuencial: el contenido de cada día depende
   de contadores (gIdx, mgIdx, lIdx, iIdx, pIdx, blockTurn, azulCount, leveAppear)
   que arrastran el histórico completo desde el primer mes guardado. Recalcular
   todos los meses en cada pulsación de un tick es caro cuando hay muchos meses
   guardados.

   Solución: al terminar cada mes guardamos una "foto" (checkpoint) de esos
   contadores. En la siguiente llamada, si sabemos desde qué mes hay cambios
   (planDirtyFromKey), restauramos el checkpoint del mes anterior y solo
   recalculamos desde ahí en adelante, reutilizando (misma referencia de objeto)
   los meses anteriores que no han cambiado. Si no se indica un mes concreto, o
   si la propia lista de meses cambia (añadir/eliminar/renombrar mes), se
   recalcula todo — pero eso es una acción puntual y poco frecuente, a
   diferencia de marcar/desmarcar ticks o cambiar el estado de un día, que es
   la operación habitual y la que de verdad necesita ser barata. */
let _adelStats = null; // temas por delante del calendario al empezar hoy (saltos pendientes)
let _planCache = null; // { keysSig, plan, checkpoints }
let _planDirtyFromKey = ''; // '' = recalcular todo; 'YYYY-MM' = recalcular desde ese mes; null = nada pendiente
function invalidatePlan(fromKey){
  if(fromKey === undefined || fromKey === null){ _planDirtyFromKey = ''; return; }
  if(_planDirtyFromKey === '') return; // ya hay un recálculo total pendiente, no hace falta afinar
  if(_planDirtyFromKey === null || fromKey < _planDirtyFromKey) _planDirtyFromKey = fromKey;
}
/* ===================== ELEGIR OTRO BLOQUE EN UN DÍA =====================
   Cada familia (graves 1-5 / menos graves 6-12) es una cola cíclica. Si en el día D eliges el bloque X en
   vez del que tocaba:
     · X se estudia en D (cuenta como visita de X: azul/morado, vuelta, arrastre…).
     · El bloque que tocaba en D NO se pierde: como la cola de su familia no avanza ese día, le toca al
       siguiente día de esa misma familia (grave o menos grave), y todo lo demás se corre un puesto.
     · El hueco que deja X en su cola se cierra: cuando le llegaba el turno natural a X se salta (gSkip/mgSkip),
       y ese día toca el siguiente bloque.
   Vale con bloques de cualquier familia (p. ej. un grave en un día de menos graves). Se guarda solo
   la elección: state.bloqueElegido = { 'YYYY-MM-DD': nºBloque }. Si ese día marcas «NO completado», la
   elección no consume nada (X sigue esperando su turno). */
function bqFamilia(n){ return GRAVES_ORDER.indexOf(n) >= 0 ? 'g' : (MGRAVES_ORDER.indexOf(n) >= 0 ? 'mg' : null); }
// Bloque que toca ahora en la cola de la familia `f` ('g' o 'mg'), saltando los ya estudiados por adelantado.
function bqFrente(c, f){
  const order = f === 'g' ? GRAVES_ORDER : MGRAVES_ORDER;
  const ik = f + 'Idx', sk = f + 'Skip';
  if(!c[sk]) c[sk] = {};
  for(let g = 0; g < 100000; g++){
    const b = order[c[ik] % order.length];
    if(c[sk][b] > 0){ c[sk][b]--; c[ik]++; continue; }
    return b;
  }
  return order[c[ik] % order.length];
}
// Da por estudiado el bloque `b` de la familia `f` (el que toca, o uno adelantado).
function bqConsumir(c, f, b){
  const ik = f + 'Idx', sk = f + 'Skip';
  if(bqFrente(c, f) === b) c[ik]++;
  else { if(!c[sk]) c[sk] = {}; c[sk][b] = (c[sk][b] || 0) + 1; }
}
// Progreso de la vuelta actual de una familia: cuántos bloques ya estudiados (incluidos los adelantados) de los que tiene.
function bqRonda(c, f){
  const len = (f === 'g' ? GRAVES_ORDER : MGRAVES_ORDER).length;
  const sk = c[f+'Skip'] || {};
  let adel = 0; Object.keys(sk).forEach(k=>{ if(sk[k] > 0) adel += sk[k]; });
  return {h: Math.min(len, (c[f+'Idx'] % len) + adel), t: len, adel, vuelta: Math.floor(c[f+'Idx'] / len) + 1};
}
/* Leves e inglés también admiten «saltos» (igual que los bloques): si en un día de BAREMO adelantas un leve o un
   tema de inglés, ese elemento queda anotado en lSkip/iSkip y, cuando le llegaba el turno natural, se salta y toca
   el siguiente (ver «BAREMO: AVANZAR TEMARIO»). Con la cola sin saltos se comporta exactamente como antes. */
function lFrente(c){
  if(!c.lSkip) c.lSkip = {};
  for(let g = 0; g < 100000; g++){
    const i = c.lIdx % LEVES.length;
    if(c.lSkip[i] > 0){ c.lSkip[i]--; c.lIdx++; continue; }
    return i;
  }
  return c.lIdx % LEVES.length;
}
function lConsumir(c, i){
  if(lFrente(c) === i) c.lIdx++;
  else c.lSkip[i] = (c.lSkip[i] || 0) + 1;
}
function iFrente(c){
  if(!c.iSkip) c.iSkip = {};
  for(let g = 0; g < 100000; g++){
    const i = c.iIdx % INGLES_TOTAL;
    if(c.iSkip[i] > 0){ c.iSkip[i]--; c.iIdx++; continue; }
    return i;
  }
  return c.iIdx % INGLES_TOTAL;
}
function iConsumir(c, i){
  if(iFrente(c) === i) c.iIdx++;
  else c.iSkip[i] = (c.iSkip[i] || 0) + 1;
}
// Cola genérica con saltos (psicotécnicos, exámenes de inglés y de ortografía): igual que lFrente/lConsumir.
function colaFrente(c, ik, sk, total){
  if(!c[sk]) c[sk] = {};
  for(let g = 0; g < 100000; g++){
    const i = c[ik] % total;
    if(c[sk][i] > 0){ c[sk][i]--; c[ik]++; continue; }
    return i;
  }
  return c[ik] % total;
}
function colaConsumir(c, ik, sk, total, i){
  if(colaFrente(c, ik, sk, total) === i) c[ik]++;
  else c[sk][i] = (c[sk][i] || 0) + 1;
}
function bloqueElegidoData(){
  if(!state.bloqueElegido || typeof state.bloqueElegido !== 'object' || Array.isArray(state.bloqueElegido)) state.bloqueElegido = {};
  return state.bloqueElegido;
}
function normalizarBloqueElegido(){
  const m = bloqueElegidoData();
  Object.keys(m).forEach(k=>{
    const n = Number(m[k]);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(k) || !isFinite(n)) delete m[k]; else m[k] = n;
  });
}
// Bloque elegido a mano para ese día (0 si no hay o ya no existe en el temario).
function bloqueElegidoDe(dayKey){
  const n = Number((state.bloqueElegido || {})[dayKey]);
  return (n && BLOCKS[n] && bqFamilia(n)) ? n : 0;
}
function freshPlanCarry(){
  const blockTurn = {}, azulCount = {};
  Object.keys(BLOCKS).forEach(b=>{ blockTurn[b]=0; azulCount[b]=0; });
  const leveAppear = {};
  for(let i=0;i<LEVES.length;i++) leveAppear[i]=0;
  return {gIdx:0, mgIdx:0, gSkip:{}, mgSkip:{}, lSkip:{}, iSkip:{}, pSkip:{}, xSkip:{}, oSkip:{}, lIdx:0, iIdx:0, pIdx:0, xIdx:0, oIdx:0, sV:'', sPos:0, sPas:1, sEv:0, sCola:[], blockTurn, azulCount, leveAppear, rs:{}};
}
function clonePlanCarry(c){
  return {
    gIdx:c.gIdx, mgIdx:c.mgIdx, gSkip:Object.assign({}, c.gSkip || {}), mgSkip:Object.assign({}, c.mgSkip || {}), lSkip:Object.assign({}, c.lSkip || {}), iSkip:Object.assign({}, c.iSkip || {}), pSkip:Object.assign({}, c.pSkip || {}), xSkip:Object.assign({}, c.xSkip || {}), oSkip:Object.assign({}, c.oSkip || {}), lIdx:c.lIdx, iIdx:c.iIdx, pIdx:c.pIdx, xIdx:(c.xIdx || 0), oIdx:(c.oIdx || 0), sV:(c.sV || ''), sPos:(c.sPos || 0), sPas:(c.sPas || 1), sEv:(c.sEv || 0), sCola:(Array.isArray(c.sCola) ? c.sCola.slice() : []),
    blockTurn: Object.assign({}, c.blockTurn),
    azulCount: Object.assign({}, c.azulCount),
    leveAppear: Object.assign({}, c.leveAppear),
    rs: Object.assign({}, c.rs || {})
  };
}

/* ===================== REINICIO POR CATEGORÍAS =====================
   Cada materia lleva su propio contador en computePlan() (y en la copia paralela de
   computeArrastreData()). «Empezar de nuevo» una categoría desde un día X es, por dentro, apuntar X en
   state.settings.reinicios[categoría] (una lista ordenada de fechas «YYYY-MM-DD», por si se reinicia
   varias veces): al llegar a ese día, SOLO el contador de esa categoría vuelve a 0. Las demás siguen
   donde estaban. El resto (archivar notas, limpiar vueltas…) lo hace reiniciarCategorias(). */
const REINICIO_CATS = [
  {key:'graves',  label:'Bloques graves (1-5)',         grupo:'conocimientos'},
  {key:'mgraves', label:'Bloques menos graves (6-12)',  grupo:'conocimientos'},
  {key:'leves',   label:'Leves',                        grupo:'conocimientos'},
  {key:'ingles',  label:'Inglés (temas)',               grupo:'otras'},
  {key:'iexam',   label:'Exámenes de inglés',           grupo:'otras'},
  {key:'oexam',   label:'Exámenes de ortografía',       grupo:'otras'},
  {key:'psico',   label:'Psicotécnicos',                grupo:'otras'}
];
function reiniciosPorCat(){
  const r = state && state.settings && state.settings.reinicios;
  return (r && typeof r === 'object' && !Array.isArray(r)) ? r : {};
}
function resetCarryCat(carry, cat){
  if(cat === 'graves'){ carry.gIdx = 0; carry.gSkip = {}; GRAVES_ORDER.forEach(n=>{ carry.blockTurn[n] = 0; carry.azulCount[n] = 0; }); }
  else if(cat === 'mgraves'){ carry.mgIdx = 0; carry.mgSkip = {}; MGRAVES_ORDER.forEach(n=>{ carry.blockTurn[n] = 0; carry.azulCount[n] = 0; }); }
  else if(cat === 'leves'){ carry.lIdx = 0; carry.lSkip = {}; Object.keys(carry.leveAppear).forEach(k=>{ carry.leveAppear[k] = 0; }); }
  else if(cat === 'ingles'){ carry.iIdx = 0; carry.iSkip = {}; }
  else if(cat === 'iexam'){ carry.xIdx = 0; carry.xSkip = {}; }
  else if(cat === 'oexam'){ carry.oIdx = 0; carry.oSkip = {}; }
  else if(cat === 'psico'){ carry.pIdx = 0; carry.pSkip = {}; }
}
// Aplica a `carry` los reinicios cuya fecha ya ha llegado (dayKey = «YYYY-MM-DD»). Cada fecha se aplica una sola vez.
function aplicarReiniciosCarry(dayKey, carry){
  const r = reiniciosPorCat();
  if(!carry.rs) carry.rs = {};
  REINICIO_CATS.forEach(c=>{
    const lista = r[c.key];
    if(!Array.isArray(lista) || !lista.length) return;
    while((carry.rs[c.key] || 0) < lista.length && dayKey >= lista[carry.rs[c.key] || 0]){
      carry.rs[c.key] = (carry.rs[c.key] || 0) + 1;
      resetCarryCat(carry, c.key);
    }
  });
}

/* ===================== SESIÓN DIARIA DE ORTOGRAFÍA Y GRAMÁTICA =====================
   Cada día de estudio toca UNA sesión de las clases de ortografía y gramática, en orden (1, 2, 3…).
   Al llegar a la última se vuelve a la primera. Las sesiones se añaden desde Clases → Ortografía y
   gramática cada vez que el profesor da una nueva.
   Datos: state.ortoSesiones = { vueltas:[ {vuelta:1, desde:'YYYY-MM-DD', sesiones:[{id, nombre, alta:'YYYY-MM-DD'}]} ] }
   - «vuelta» = vuelta del PROFESOR. Al empezar la siguiente, solo cuenta la nueva (las anteriores se guardan).
   - «alta» = día en que se añadió la sesión. Un día solo ve las sesiones con alta <= ese día, así que
     añadir una sesión nueva NUNCA cambia lo que ya tocó en días pasados: se coloca al final de la cola.
   - El avance se calcula en computePlan() con el mismo criterio que el resto de tareas: si marcas
     «NO completado» en ORT, esa sesión se repite el siguiente día de estudio. */
const ORTO_SES_INICIO = '2026-11-10';
const ORTO_SES_INICIALES = 28;
function ortoSesLimpiaNombre(n){ return String(n==null?'':n).replace(/[<>"`]/g,'').trim().slice(0,80); }
function ortoSesNuevoId(){ return 'os'+Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
function ortoSesInit(){
  const o = state.ortoSesiones;
  if(!o || typeof o !== 'object' || !Array.isArray(o.vueltas) || !o.vueltas.length){
    const ses = [];
    for(let i=1;i<=ORTO_SES_INICIALES;i++) ses.push({id:'os-ini-'+i, nombre:'', alta:ORTO_SES_INICIO});
    state.ortoSesiones = {vueltas:[{vuelta:1, desde:ORTO_SES_INICIO, sesiones:ses}]};
    return;
  }
  o.vueltas = o.vueltas.filter(v=> v && typeof v.desde==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v.desde));
  if(!o.vueltas.length){ state.ortoSesiones = null; ortoSesInit(); return; }
  o.vueltas.sort((a,b)=> a.desde.localeCompare(b.desde));
  o.vueltas.forEach((v,i)=>{
    v.vuelta = i+1;
    if(!Array.isArray(v.sesiones)) v.sesiones = [];
    v.sesiones = v.sesiones.filter(x=> x && typeof x==='object').map(x=>({
      id: x.id || ortoSesNuevoId(),
      nombre: ortoSesLimpiaNombre(x.nombre),
      alta: (typeof x.alta==='string' && /^\d{4}-\d{2}-\d{2}$/.test(x.alta)) ? x.alta : v.desde,
      cre: (typeof x.cre==='string' && /^\d{4}-\d{2}-\d{2}$/.test(x.cre)) ? x.cre : undefined
    }));
    if(!v.sesiones.length) v.sesiones.push({id:ortoSesNuevoId(), nombre:'', alta:v.desde});
    let previa = v.desde; // una sesión nunca puede estar disponible antes que la anterior
    v.sesiones.forEach(x=>{ if(x.alta < previa) x.alta = previa; previa = x.alta; });
  });
}
// Día en que una sesión «llega»: desde su fecha de disponibilidad, pero nunca el mismo día en que se añadió (hoy no, mañana).
function ortoSesLlegada(x){
  if(x.cre && x.cre >= x.alta) return ortoSesSumaDias(x.cre, 1);
  return x.alta;
}
// Devuelve la sesión que toca en `dayKey` (o null) y avanza el contador `carry` si el día se da por hecho.
// Excepción: si al llegar una sesión nueva ya estabas en un repaso (2.ª pasada o más), se ve el primer día de estudio
// tras añadirla, sin perder el sitio: después se sigue por donde ibas (el puntero `sPos` no se mueve ese día).
function ortoSesPaso(vueltas, carry, dayKey, hecho){
  let vi = -1;
  for(let i=0;i<vueltas.length;i++){ if(vueltas[i].desde <= dayKey) vi = i; }
  if(vi < 0) return null;
  const v = vueltas[vi];
  if(carry.sV !== v.desde){ carry.sV = v.desde; carry.sPos = 0; carry.sPas = 1; carry.sEv = 0; carry.sCola = []; } // empieza la vuelta del profesor
  const lista = v.sesiones.filter(x=> !x.alta || x.alta <= dayKey);
  if(!lista.length) return null;
  if(carry.sPos >= lista.length){ carry.sPos = 0; carry.sPas++; }  // se acabaron: otra vez desde la 1
  // ¿Han llegado sesiones nuevas desde el último día de estudio?
  let k = 0;
  while(k < v.sesiones.length && ortoSesLlegada(v.sesiones[k]) <= dayKey) k++;
  if(carry.sEv > k) carry.sEv = k;
  for(let i=carry.sEv; i<k; i++){
    if(carry.sPas > 1 && v.sesiones[i].cre) carry.sCola.push(i);  // añadida a mano durante un repaso → verla ya
  }
  carry.sEv = k;
  if(carry.sCola.length){
    const idx = carry.sCola[0];
    const x = v.sesiones[idx];
    const res = {n:idx+1, nombre:x.nombre||'', vuelta:v.vuelta, pasada:carry.sPas, total:lista.length, extra:true};
    if(hecho) carry.sCola.shift();                                // «NO completado»: se repite mañana
    return res;
  }
  const x = lista[carry.sPos];
  const res = {n:carry.sPos+1, nombre:x.nombre||'', vuelta:v.vuelta, pasada:carry.sPas, total:lista.length};
  if(hecho) carry.sPos++;
  return res;
}
function ortoSesTxt(ses, compact){
  if(!ses) return '';
  if(compact) return 'Sesión '+ses.n+(ses.extra ? ' ★' : '');
  return 'Sesión '+ses.n+' de '+ses.total+(ses.nombre ? ' · '+ses.nombre : '')+' · Vuelta '+ses.vuelta+(ses.extra ? ' · ★ nueva (extra)' : (ses.pasada>1 ? ' · repaso '+ses.pasada : ''));
}
var _ortoSesSel = -1; // sesión abierta en el editor de la tarjeta «Sesión diaria»
function ortoSesSumaDias(iso, n){ const p = iso.split('-').map(Number); return new Date(Date.UTC(p[0], p[1]-1, p[2]+n)).toISOString().slice(0,10); }
function ortoSesDiasEntre(a, b){ const A = a.split('-').map(Number), B = b.split('-').map(Number); return Math.round((Date.UTC(B[0],B[1]-1,B[2]) - Date.UTC(A[0],A[1]-1,A[2]))/86400000); }
function ortoSesEsc(t){ return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;'); }
function ortoSesDeFecha(iso){
  try{ const p = computePlan(); const e = (p[iso.slice(0,7)]||{})[Number(iso.slice(8))]; return (e && e.ortoSes) || null; }catch(err){ return null; }
}
/* ===================== DÍAS CONCRETOS DE LA SEMANA =====================
   Desde PLAN_SEMANAL_DESDE cada tarea de materia sale solo en sus días (antes era a diario):
   · Lunes, miércoles y viernes: bloque + leve + EXAMEN PSICOTÉCNICO + EXAMEN INGLÉS + EXAMEN ORTOGRAFÍA
     (los tres exámenes van juntos en la carpeta «Exámenes oficiales»).
   · Martes, jueves, sábado y domingo: bloque + leve + INGLÉS (temario) + ORTO-GRAMA (sesión + sus tests).
   Los días anteriores a esa fecha se calculan como siempre, para no mover nada del historial. */
const PLAN_SEMANAL_DESDE = '2026-11-16';
function planSemanalActivo(dayKey){ return dayKey >= PLAN_SEMANAL_DESDE; }
function diaExamenes(dayKey, jsDow){ return planSemanalActivo(dayKey) && (jsDow===1 || jsDow===3 || jsDow===5); }
function diaMaterias(dayKey, jsDow){ return planSemanalActivo(dayKey) && !(jsDow===1 || jsDow===3 || jsDow===5); }
function computePlan(){
  const ortoVueltas = (state.ortoSesiones && Array.isArray(state.ortoSesiones.vueltas)) ? state.ortoSesiones.vueltas : [];
  const keys = sortedMonthKeys();
  const keysSig = keys.join('|');
  const cacheReusable = !!(_planCache && _planCache.keysSig === keysSig);

  // Nada pendiente y los meses guardados no han cambiado: devolvemos la caché tal cual.
  if(_planDirtyFromKey === null && cacheReusable) return _planCache.plan;

  // ¿Desde qué índice de `keys` hace falta recalcular?
  let startIdx = 0;
  if(cacheReusable && _planDirtyFromKey !== ''){
    const i = keys.indexOf(_planDirtyFromKey);
    startIdx = i >= 0 ? i : 0;
  }

  const plan = {};
  const checkpoints = {};
  let carry;
  if(startIdx > 0 && cacheReusable){
    // Reutilizamos (misma referencia) los meses anteriores al primero afectado,
    // y partimos de su checkpoint en vez de recalcular desde el mes 1.
    for(let i=0;i<startIdx;i++){ const k = keys[i]; plan[k] = _planCache.plan[k]; checkpoints[k] = _planCache.checkpoints[k]; }
    carry = clonePlanCarry(_planCache.checkpoints[keys[startIdx-1]]);
  } else {
    carry = freshPlanCarry();
  }

  // El "key" que se añade aquí a cada tema/leve resuelto es el mismo identificador que usan
  // renderBlocks/renderLeves para guardar sus vueltas y notas (state.ticks[key]); así el
  // calendario puede escribir directamente en el mismo sitio que lee la pestaña Temario y
  // notas (y, por tanto, la pestaña Progreso), sin duplicar nada.
  function resolveTema(t, bloque, idx){
    if(t.type==='armas_explosivos'){
      const turn = carry.azulCount[bloque];
      const esArmas = (turn%2===0);
      return {nombre:esArmas?t.armas:t.explosivos, clase:t.clase, color:t.color, rotKey:'arm-'+bloque, key:'b'+bloque+'-'+idx+'-'+(esArmas?'armas':'explosivos')};
    }
    return {nombre:t.nombre, clase:t.clase, color:t.color, key:'b'+bloque+'-'+idx};
  }
  function resolveLeve(idx){
    const item = LEVES[idx];
    if(item.type==='l39_l40'){
      const turn = carry.leveAppear[idx];
      const esL39 = (turn%2===0);
      return {nombre:esL39?item.l39:item.l40, clase:item.clase, key:'leve-'+idx+'-'+(esL39?'l39':'l40')};
    }
    return {nombre:item.nombre, clase:item.clase, key:'leve-'+idx};
  }

  if(startIdx === 0) _adelStats = null;
  const _hoyAd = hoyLocalISO();
  for(let ki=startIdx; ki<keys.length; ki++){
    const k = keys[ki];
    const [y,m] = k.split('-').map(Number);
    const nDays = daysInMonth(y,m);
    const days = (state.months[k] && state.months[k].days) || {};
    const monthTicks = (state.dayTicks && state.dayTicks[k]) || {};
    plan[k] = {};
    for(let d=1; d<=nDays; d++){
      const status = days[d] || 'ESTUDIO';
      const dateObj = new Date(y, m-1, d);
      const jsDow = dateObj.getDay(); // 0 sun .. 6 sat
      const isTueThu = (jsDow===2 || jsDow===4);
      const isMonWed = (jsDow===1 || jsDow===3);
      const dayKey = k + '-' + pad2(d);
      aplicarReiniciosCarry(dayKey, carry); // reinicios por categoría que empiezan hoy (o antes)
      if(dayKey === _hoyAd){
        const sm = o=> Object.keys(o || {}).reduce((a,q)=> a + (o[q] > 0 ? o[q] : 0), 0);
        _adelStats = {bloques: sm(carry.gSkip) + sm(carry.mgSkip), leves: sm(carry.lSkip), ingles: sm(carry.iSkip), psico: sm(carry.pSkip), iexam: sm(carry.xSkip), oexam: sm(carry.oSkip)};
      }

      if(status !== 'ESTUDIO'){
        const entNo = {status, dow:jsDow};
        // Día de BAREMO con temario adelantado: cuenta como estudiado ese día (ver «BAREMO: AVANZAR TEMARIO»).
        const selAd = (status === 'BAREMO') ? baremoAdelantoDe(dayKey) : null;
        if(selAd){
          const ad = {}, no = selAd.no || {};
          const unifAd = !!(state.settings.unifyFromDate && dayKey >= state.settings.unifyFromDate);
          if(selAd.bloque){
            const n = selAd.bloque, fam = bqFamilia(n);
            const colorAd = unifAd ? 'unificado' : ((carry.blockTurn[n] % 2 === 0) ? 'azul' : 'morado');
            const temasAd = BLOCKS[n].temas.map((t,idx)=>({t,idx})).filter(o=> unifAd || o.t.color === colorAd).map(o=> resolveTema(o.t, n, o.idx));
            ad.bloque = {n, tipo: fam === 'g' ? 'grave' : 'mgrave', color: colorAd, unify: unifAd, temasDelDia: temasAd, noHecho: !!no.bloque};
            if(!no.bloque){
              bqConsumir(carry, fam, n);
              if(unifAd || colorAd === 'azul') carry.azulCount[n]++;
              carry.blockTurn[n]++;
            }
          }
          if(selAd.leve !== undefined){
            const li = selAd.leve;
            ad.leve = {idx: li, num: li + 1, info: resolveLeve(li), noHecho: !!no.leve};
            if(!no.leve){ carry.leveAppear[li]++; lConsumir(carry, li); }
          }
          if(selAd.ingles){
            ad.ingles = {num: selAd.ingles, noHecho: !!no.ingles};
            if(!no.ingles) iConsumir(carry, selAd.ingles - 1);
          }
          if(selAd.psico !== undefined){
            ad.psico = {idx: selAd.psico, nombre: PSICO_ITEMS[selAd.psico], noHecho: !!no.psico};
            if(!no.psico) colaConsumir(carry, 'pIdx', 'pSkip', PSICO_ITEMS.length, selAd.psico);
          }
          if(selAd.iexam !== undefined){
            ad.iexam = {idx: selAd.iexam, nombre: INGLES_EXAMS[selAd.iexam], noHecho: !!no.iexam};
            if(!no.iexam) colaConsumir(carry, 'xIdx', 'xSkip', INGLES_EXAMS.length, selAd.iexam);
          }
          if(selAd.oexam !== undefined){
            ad.oexam = {idx: selAd.oexam, nombre: ORTO_EXAMS[selAd.oexam], noHecho: !!no.oexam};
            if(!no.oexam) colaConsumir(carry, 'oIdx', 'oSkip', ORTO_EXAMS.length, selAd.oexam);
          }
          entNo.adelanto = ad;
        }
        plan[k][d] = entNo;
        continue;
      }
      const ticks = monthTicks[d] || {};
      const entry = {status:'ESTUDIO', dow:jsDow, ticks};
      const dayOfMonthParity = d % 2; // 1 = impar, 0 = par
      const famDia = dayOfMonthParity === 1 ? 'g' : 'mg';
      const bAuto = bqFrente(carry, famDia);           // el que tocaría por calendario
      const bEleg = bloqueElegidoDe(dayKey);           // el que has elegido tú (0 = ninguno)
      const bDia = (bEleg && bEleg !== bAuto) ? bEleg : bAuto;
      const famBloque = bqFamilia(bDia) || famDia;
      entry.bloqueTipo = famBloque === 'g' ? 'grave' : 'mgrave';
      entry.bloque = bDia;
      entry.bloqueAuto = bAuto;
      entry.bloqueAutoColor = (state.settings.unifyFromDate && dayKey >= state.settings.unifyFromDate) ? 'unificado' : ((carry.blockTurn[bAuto] % 2 === 0) ? 'azul' : 'morado');
      entry.bloqueElegido = (bDia !== bAuto);
      const unifyThisMonth = !!(state.settings.unifyFromDate && dayKey >= state.settings.unifyFromDate);
      entry.unify = unifyThisMonth;
      if(unifyThisMonth){
        entry.color = 'unificado';
        const rawTemas = BLOCKS[entry.bloque].temas;
        entry.temasDelDia = rawTemas.map((t,idx)=>resolveTema(t, entry.bloque, idx));
      } else {
        entry.color = (carry.blockTurn[entry.bloque] % 2 === 0) ? 'azul' : 'morado';
        // Ojo: el índice hay que calcularlo ANTES de filtrar por color, porque el "key" de
        // cada tema (b{bloque}-{idx}) tiene que coincidir con el índice que usa renderBlocks
        // sobre el array completo b.temas, no con la posición dentro del subconjunto filtrado.
        const rawTemas = BLOCKS[entry.bloque].temas
          .map((t,idx)=>({t,idx}))
          .filter(o=>o.t.color===entry.color);
        entry.temasDelDia = rawTemas.map(o=>resolveTema(o.t, entry.bloque, o.idx));
      }
      // El tick de cada categoría marca "NO completado". Por defecto (sin marcar) se
      // asume hecho y la racha avanza con normalidad; solo si marcas que NO se ha
      // completado, el puntero se queda quieto y el día siguiente que toque esa misma
      // categoría repetirá exactamente el mismo contenido, hasta que la desmarques.
      if(!ticks.bloque){
        bqConsumir(carry, famBloque, entry.bloque);
        if(unifyThisMonth || entry.color==='azul') carry.azulCount[entry.bloque]++;
        carry.blockTurn[entry.bloque]++;
      }
      entry.ronda = {g:bqRonda(carry,'g'), mg:bqRonda(carry,'mg')};

      const leveIdx = lFrente(carry);
      entry.leveNum = leveIdx + 1;
      entry.leveInfo = resolveLeve(leveIdx);
      if(!ticks.leve){ carry.leveAppear[leveIdx]++; lConsumir(carry, leveIdx); }

      const nuevoPlan = planSemanalActivo(dayKey);
      const hoyExamenes = diaExamenes(dayKey, jsDow);
      const hoyMaterias = diaMaterias(dayKey, jsDow);
      entry.diaTipo = !nuevoPlan ? 'diario' : (hoyExamenes ? 'examenes' : 'materias');

      // Inglés (temario): a diario antes del cambio; después solo martes, jueves, sábado y domingo.
      if(!nuevoPlan || hoyMaterias){
        const iFr = iFrente(carry);
        entry.inglesNum = iFr + 1;
        if(!ticks.ingles){ iConsumir(carry, iFr); }
      }

      // Exámenes de inglés y de ortografía: a diario antes del cambio; después solo lunes, miércoles y viernes.
      if(!nuevoPlan || hoyExamenes){
        entry.iexamIdx = colaFrente(carry, 'xIdx', 'xSkip', INGLES_EXAMS.length);
        entry.iexam = INGLES_EXAMS[entry.iexamIdx];
        if(!ticks.iexam){ colaConsumir(carry, 'xIdx', 'xSkip', INGLES_EXAMS.length, entry.iexamIdx); }

        entry.oexamIdx = colaFrente(carry, 'oIdx', 'oSkip', ORTO_EXAMS.length);
        entry.oexam = ORTO_EXAMS[entry.oexamIdx];
        if(!ticks.oexam){ colaConsumir(carry, 'oIdx', 'oSkip', ORTO_EXAMS.length, entry.oexamIdx); }
      }

      // Orto-grama (sesión del día + sus tests): a diario antes del cambio; después solo martes, jueves, sábado y domingo.
      if(!nuevoPlan || hoyMaterias){
        entry.orto = true;
        entry.ortoSes = ortoSesPaso(ortoVueltas, carry, dayKey, !ticks.orto);
      }
      if(isTueThu){
        entry.entreno = true;
      }
      // Examen psicotécnico: lunes y miércoles antes del cambio; después lunes, miércoles y viernes.
      if(nuevoPlan ? hoyExamenes : (isMonWed && !isTueThu)){
        const psicoIdx = colaFrente(carry, 'pIdx', 'pSkip', PSICO_ITEMS.length);
        entry.psico = PSICO_ITEMS[psicoIdx];
        entry.psicoIdx = psicoIdx;
        if(!ticks.psico){ colaConsumir(carry, 'pIdx', 'pSkip', PSICO_ITEMS.length, psicoIdx); }
      }
      plan[k][d] = entry;
    }
    checkpoints[k] = clonePlanCarry(carry);
  }

  _planCache = {keysSig, plan, checkpoints};
  _planDirtyFromKey = null;
  return plan;
}
/* Chispas de emoji que suben desde un punto (o desde abajo al centro). Respeta «reducir movimiento». */
function lanzaChispas(emojis, ancla){
  try{
    if(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = ancla && ancla.getBoundingClientRect ? ancla.getBoundingClientRect() : {left:window.innerWidth/2-60, top:window.innerHeight-90, width:120};
    emojis.forEach((emo,i)=>{
      const sp = document.createElement('span'); sp.className='ob-spark ob-spark-meta'; sp.textContent = emo;
      sp.style.left = (r.left + r.width*(0.1+0.8*(i/Math.max(1,emojis.length-1))) + window.scrollX)+'px';
      sp.style.top = (r.top + window.scrollY - 6)+'px';
      sp.style.animationDelay = (i*60)+'ms';
      document.body.appendChild(sp);
      setTimeout(()=> sp.remove(), 1400);
    });
  }catch(e){}
}
var _animaTick = null; // fila que acaba de pasar de «pendiente» a hecha: la siguiente pintada la resalta
function alResolverPendiente(monthKey, day, stream){
  _animaTick = monthKey+'|'+day+'|'+stream;
  vibra(10);
  const info = (computePlan()[monthKey] || {})[day];
  const comp = info ? dayCompletionInfo(info) : null;
  if(comp && comp.pending === 0){
    showToast('✨ ¡Día completo!');
    const t = document.getElementById('toast'); if(t){ clearTimeout(t._h); t._h = setTimeout(()=>t.classList.remove('show'), 2200); }
    lanzaChispas(['✅','✨','⭐','✨','🔥'], t);
    vibra(25);
  }
}
function setDayTick(monthKey, day, stream, val){
  const _antes = !!(state.dayTicks[monthKey] && state.dayTicks[monthKey][day] && state.dayTicks[monthKey][day][stream]);
  if(!state.dayTicks[monthKey]) state.dayTicks[monthKey] = {};
  if(!state.dayTicks[monthKey][day]) state.dayTicks[monthKey][day] = {};
  state.dayTicks[monthKey][day][stream] = val;
  invalidatePlan(monthKey); // solo hace falta recalcular desde este mes en adelante
  scheduleSave();
  if(_antes && !val){ try{ alResolverPendiente(monthKey, day, stream); }catch(e){} }
}

/* ===================== RENDER: NAV MESES ===================== */
function renderMonthBar(){
  const bar = document.getElementById('monthBar');
  const keys = sortedMonthKeys();
  if(!currentMonthKey || !keys.includes(currentMonthKey)){
    currentMonthKey = keys.length ? keys[keys.length-1] : null;
  }
  bar.innerHTML = '';
  const controls = document.createElement('div');
  controls.className = 'month-controls';

  const prevBtn = document.createElement('button');
  prevBtn.className = 'icon-btn'; prevBtn.textContent = '‹'; prevBtn.setAttribute('aria-label','Anterior'); prevBtn.title = 'Anterior';
  prevBtn.onclick = ()=>{ const i = keys.indexOf(currentMonthKey); if(i>0){ currentMonthKey = keys[i-1]; renderAll(); } };
  controls.appendChild(prevBtn);

  const sel = document.createElement('select');
  sel.setAttribute('aria-label','Cambiar de mes');
  keys.forEach(k=>{
    const [y,m] = k.split('-').map(Number);
    const opt = document.createElement('option');
    opt.value = k; opt.textContent = MESES[m-1]+' '+y;
    if(k===currentMonthKey) opt.selected = true;
    sel.appendChild(opt);
  });
  sel.onchange = ()=>{ currentMonthKey = sel.value; renderAll(); };
  controls.appendChild(sel);

  const nextBtn = document.createElement('button');
  nextBtn.className = 'icon-btn'; nextBtn.textContent = '›'; nextBtn.setAttribute('aria-label','Siguiente'); nextBtn.title = 'Siguiente';
  nextBtn.onclick = ()=>{ const i = keys.indexOf(currentMonthKey); if(i<keys.length-1){ currentMonthKey = keys[i+1]; renderAll(); } };
  controls.appendChild(nextBtn);

  bar.appendChild(controls);

  const rightControls = document.createElement('div');
  rightControls.className = 'month-controls';

  if(currentMonthKey){
    const delBtn = document.createElement('button');
    delBtn.className = 'btn danger small';
    delBtn.textContent = 'Eliminar mes';
    delBtn.onclick = ()=>{
      if(confirm('¿Eliminar el mes '+currentMonthKey+' y todos sus datos de días? Esto no borra las notas del temario.')){
        delete state.months[currentMonthKey];
        currentMonthKey = null;
        invalidatePlan();
        scheduleSave();
        renderAll();
      }
    };
    rightControls.appendChild(delBtn);

    const editBtn = document.createElement('button');
    editBtn.className = 'btn ghost small';
    editBtn.textContent = 'Editar mes';
    editBtn.onclick = openEditMonthModal;
    rightControls.appendChild(editBtn);
  }

  const addBtn = document.createElement('button');
  addBtn.className = 'btn';
  addBtn.textContent = '+ Añadir mes';
  addBtn.onclick = openAddMonthModal;
  rightControls.appendChild(addBtn);

  bar.appendChild(rightControls);

  const unifyHost = document.getElementById('unifyBar');
  unifyHost.innerHTML = '';
  if(currentMonthKey){
    const unifyBar = document.createElement('div');
    unifyBar.className = 'month-bar';
    unifyBar.style.marginTop = '8px';
    unifyBar.style.flexWrap = 'wrap';
    unifyBar.style.gap = '8px';

    const uf = state.settings.unifyFromDate; // "YYYY-MM-DD" o null
    const ufMonth = uf ? uf.slice(0,7) : null;
    const ufDay = uf ? parseInt(uf.slice(8,10),10) : null;
    const fullyActiveThisMonth = !!(ufMonth && currentMonthKey > ufMonth);
    const partiallyActiveThisMonth = !!(ufMonth && ufMonth === currentMonthKey);
    const isActiveHere = fullyActiveThisMonth || partiallyActiveThisMonth;

    const info = document.createElement('span');
    info.style.fontFamily = 'var(--font-mono)';
    info.style.fontSize = '11px';
    info.style.color = 'var(--cream-dim)';
    if(uf){
      const [uy,um,ud] = uf.split('-').map(Number);
      let estado;
      if(fullyActiveThisMonth) estado = ' — activo en todo este mes';
      else if(partiallyActiveThisMonth) estado = ' — activo desde el día ' + ud + ' de este mes';
      else estado = ' — aún no llega a este mes';
      info.textContent = 'Modo repaso final (azul+morado juntos) activo desde el ' + ud + ' de ' + MESES[um-1] + ' ' + uy + estado;
    } else {
      info.textContent = 'Modo repaso final desactivado (bloques divididos en azul/morado).';
    }
    unifyBar.appendChild(info);

    // Selector de día dentro del mes visible, para fijar o mover el inicio.
    const [cy, cm] = currentMonthKey.split('-').map(Number);
    const nDaysThisMonth = daysInMonth(cy, cm);
    const daySel = document.createElement('select');
    daySel.className = 'status-select';
    daySel.style.width = 'auto';
    daySel.setAttribute('aria-label','Día para activar el modo repaso final');
    for(let d=1; d<=nDaysThisMonth; d++){
      const opt = document.createElement('option');
      opt.value = String(d);
      opt.textContent = 'Día ' + d;
      daySel.appendChild(opt);
    }
    daySel.value = String(partiallyActiveThisMonth ? ufDay : 1);
    unifyBar.appendChild(daySel);

    const setBtn = document.createElement('button');
    setBtn.className = 'btn ghost small';
    setBtn.textContent = uf ? 'Mover inicio a este día' : 'Activar desde este día';
    setBtn.onclick = ()=>{
      const d = parseInt(daySel.value, 10);
      state.settings.unifyFromDate = currentMonthKey + '-' + pad2(d);
      invalidatePlan(); // afecta potencialmente a cualquier mes, recalculo completo
      scheduleSave();
      renderAll();
    };
    unifyBar.appendChild(setBtn);

    // «Empezar de nuevo»: abre el diálogo por categorías (solo se reinicia lo que marques) a partir del día
    // elegido en este mismo selector y del mes que se está viendo. Las notas se archivan, no se pierden.
    const restartBtn = document.createElement('button');
    restartBtn.className = 'btn danger small';
    restartBtn.textContent = '↺ Empezar de nuevo desde este día';
    restartBtn.title = 'Elige qué categorías (conocimientos, inglés, psicotécnicos…) vuelven a empezar desde el día elegido. Tus notas se archivan.';
    restartBtn.onclick = ()=> abrirReinicioCategorias(currentMonthKey, parseInt(daySel.value, 10));
    unifyBar.appendChild(restartBtn);
    const undoBtn = buildBotonDeshacerReinicio();
    if(undoBtn) unifyBar.appendChild(undoBtn);

    if(uf){
      const deactivateBtn = document.createElement('button');
      deactivateBtn.className = 'btn danger small';
      deactivateBtn.textContent = 'Desactivar modo repaso final';
      deactivateBtn.onclick = ()=>{
        if(confirm('Esto desactivará la unificación de colores en todos los meses. ¿Continuar?')){
          state.settings.unifyFromDate = null;
          invalidatePlan();
          scheduleSave();
          renderAll();
        }
      };
      unifyBar.appendChild(deactivateBtn);
    }

    unifyHost.appendChild(unifyBar);
  }
}

/* ===================== EMPEZAR DE NUEVO EL PLANNING DESDE UN DÍA =====================
   El plan (qué bloque, leve, inglés, psicotécnico… toca cada día) se calcula en cadena desde el
   primer mes guardado, con contadores que arrastran todo el histórico. Para «empezar de nuevo» el
   día X del mes M basta con dejar el calendario así:
     · se quitan los meses anteriores a M (el primer mes guardado pasa a ser M);
     · los días de M anteriores a X pasan a «Sin horario» (DESCONOCIDO), que no avanza ningún contador;
     · se borra todo el progreso (ticks, notas, marcas, vueltas, clases, simulacros, tiempos…).
   Así, el día X cae en el contador 0 de todas las materias. No se toca el resto de la lógica del plan.
   Se conservan: días de descanso/trabajo/recuperación desde X, entrenos, calendario personal,
   fecha del examen, temario editado, PIN y ajustes. Antes se descarga una copia de seguridad. */
function empezarPlanningDeNuevo(mk, d){
  if(!mk || !state.months[mk] || !(d >= 1)){ showToast('Elige primero un mes y un día'); return; }
  const [y,m] = mk.split('-').map(Number);
  const fechaTxt = d+' de '+MESES[m-1]+' de '+y;
  const val = prompt(
    'Vas a EMPEZAR DE NUEVO el planning desde el '+fechaTxt+'.\n\n'+
    'SE REINICIA TODO desde el principio ese día: todas las materias (bloques, leves, inglés, psicotécnicos, '+
    'exámenes de inglés y de ortografía), los «no completado», notas, marcas y vueltas, clases, simulacros, '+
    'repasos pendientes, tiempos y el modo repaso final.\n'+
    'Los meses anteriores se quitan y los días previos de ese mes quedan como «Sin horario».\n\n'+
    'SE CONSERVAN: tus días de descanso/trabajo desde esa fecha, los entrenos, el calendario personal, '+
    'la fecha del examen, el temario editado y los ajustes. Tus NOTAS (notas de test, comentarios de cada '+
    'vuelta, notas de cada tema y notas de los días) se archivan en «Temario y notas → Notas archivadas».\n\n'+
    'Antes se descargará una copia de seguridad por si cambias de idea.\n\n'+
    'Para confirmar, escribe EMPEZAR en mayúsculas:');
  if(val === null) return;
  if(val.trim() !== 'EMPEZAR'){ showToast('No se ha cambiado nada (el texto no coincidía con EMPEZAR)'); return; }
  puntoDeshacerInicio('Reinicio completo del planning desde el '+fechaTxt);
  try{ exportBackup(); }catch(err){ try{ console.error(err); }catch(e2){} }

  // 0) Antes de borrar nada, las notas se archivan (notas de test, comentarios por vuelta, notas de tema y de día).
  try{
    archivarNotasCategorias(REINICIO_CATS.map(c=>c.key).concat(['ortotests']), mk+'-'+pad2(d));
    archivarNotasDeDias(mk+'-'+pad2(d));
  }catch(err){ try{ console.error('No se pudieron archivar las notas', err); }catch(e2){} }

  // 1) Calendario: fuera los meses anteriores; los días previos a X, «Sin horario».
  Object.keys(state.months).forEach(k=>{ if(k < mk) delete state.months[k]; });
  if(!state.months[mk].days) state.months[mk].days = {};
  for(let i=1; i<d; i++) state.months[mk].days[i] = 'DESCONOCIDO';

  // 2) Progreso de TODAS las materias a cero (mismas formas que en normalizeState).
  state.notes = {}; state.ticks = {}; state.dayTicks = {};
  state.ortoTests = {ortografia:[], gramatica:[]};
  state.marcas = {}; state.marcasHistory = {};
  state.psicoEsp = {noHecho:{}};
  state.arrastreTestHecho = {}; state.arrastreTestNotas = {};
  state.arrastreManual = {graves:[], mgraves:[], leves:[], ingles:[], psico:[], conocimientos:[]};
  state.clases = {conocimientos:{}, ingles:{}, psico:{}, ortoGram:[]};
  state.claseCal = {}; state.clasesPendientes = []; state.notasPendientes = []; state.clasesSyncPendiente = [];
  state.simulacros = []; state.simulacrosPendientes = []; state.simulacroCal = {};
  state.tiempos = {temas:{}, dias:{}};
  state.settings.unifyFromDate = null;
  delete state.settings.unifyFromKey;
  state.bloqueElegido = {}; // las elecciones de bloque de días concretos también parten de cero
  state.baremoAdelantoNotas = {}; state.baremoAdelantoNo = {};
  state.baremoAdelanto = {}; // lo adelantado en días de baremo también (los repasos extra, como los apuntes, se conservan)
  state.settings.reinicios = {}; // el reinicio completo ya parte de cero: los reinicios por categoría anteriores sobran
  state.settings.reiniciosClases = {}; // (y el calendario de clases queda vacío, así que sus reinicios también sobran)

  // 3) Repintar todo desde el mes elegido.
  currentMonthKey = mk;
  invalidatePlan();
  scheduleSave();
  renderAll();
  puntoDeshacerFin();
  showToast('Planning reiniciado: todo empieza de nuevo el '+fechaTxt+' (tus notas están en «Notas archivadas»)');
}

/* ===================== EMPEZAR DE NUEVO POR CATEGORÍAS (con las notas archivadas) =====================
   El botón «↺ Empezar de nuevo desde este día» abre un diálogo donde eliges QUÉ categorías reinician
   (bloques graves, bloques menos graves, leves, inglés, exámenes de inglés, exámenes de ortografía,
   psicotécnicos y los tests de ortografía/gramática) y desde qué día. Solo lo marcado empieza de nuevo;
   lo demás sigue exactamente donde estaba.
   Para cada categoría marcada, reiniciarCategorias():
     1) archiva sus notas (nota de test, comentarios de cada vuelta, nota general del tema) en
        state.notasArchivo, que se ve en «Temario y notas → Notas archivadas»;
     2) apunta la fecha en state.settings.reinicios[cat] (el motor, computePlan(), pone a 0 solo el
        contador de esa categoría al llegar a ese día — ver REINICIO_CATS);
     3) borra las vueltas/notas de esos temas y los «no completado» de esa categoría desde ese día. */
/* ===================== DESHACER EL ÚLTIMO «EMPEZAR DE NUEVO» =====================
   Antes de cada reinicio (por categorías, de clases o completo) se guarda una foto de TODOS los datos en este
   dispositivo (localStorage; si no cabe, solo en memoria). El botón «↩ Deshacer» lo devuelve todo a como estaba
   justo antes. Solo se guarda el último reinicio y caduca a los 7 días. Si después del reinicio hiciste otros
   cambios, avisa de que se perderán (se compara una «huella» de los datos justo al terminar el reinicio). */
const UNDO_REINICIO_DIAS = 7;
const UNDO_BARRA_HORAS = 2; // la franja de «Deshacer» solo se ve las primeras horas; el botón del calendario sigue 7 días
let _undoBarTimer = null;
let _undoPend = null, _undoMem = null, _undoBarOculta = false;
function _undoClave(){
  let uid = 'x';
  try{ if(typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser) uid = firebase.auth().currentUser.uid; }catch(e){}
  return 'ob-undo-reinicio-'+uid;
}
function _hashTxt(s){ let h = 5381; for(let i=0;i<s.length;i++) h = ((h<<5)+h+s.charCodeAt(i))|0; return h; }
function puntoDeshacerInicio(titulo){
  try{ _undoPend = {at:Date.now(), titulo, antes:JSON.stringify(state)}; }catch(e){ _undoPend = null; }
}
function puntoDeshacerFin(){
  const p = _undoPend; _undoPend = null;
  if(!p) return;
  let u = null;
  try{ u = {at:p.at, titulo:p.titulo, antes:p.antes, hashDespues:_hashTxt(JSON.stringify(state))}; }catch(e){ return; }
  _undoMem = u; _undoBarOculta = false;
  try{ localStorage.setItem(_undoClave(), JSON.stringify(u)); }catch(e){ /* sin sitio: queda solo en memoria hasta recargar */ }
  renderUndoBar();
}
function leerPuntoDeshacer(){
  let u = _undoMem;
  if(!u){
    try{ const raw = localStorage.getItem(_undoClave()); if(raw) u = JSON.parse(raw); }catch(e){ u = null; }
  }
  if(!u || !u.antes) return null;
  if(Date.now() - u.at > UNDO_REINICIO_DIAS*86400000){ borrarPuntoDeshacer(); return null; }
  return u;
}
function borrarPuntoDeshacer(){
  _undoMem = null;
  try{ localStorage.removeItem(_undoClave()); }catch(e){}
}
function deshacerUltimoReinicio(){
  const u = leerPuntoDeshacer();
  if(!u){ showToast('No hay ningún reinicio que deshacer'); renderUndoBar(); return; }
  let cambiado = false;
  try{ cambiado = _hashTxt(JSON.stringify(state)) !== u.hashDespues; }catch(e){}
  const hora = new Date(u.at).toLocaleString('es-ES', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'});
  const msg = '¿Deshacer «'+u.titulo+'» (hecho el '+hora+')?\n\nTodo vuelve a estar como justo antes de ese reinicio.'+
    (cambiado ? '\n\n⚠ OJO: has cambiado cosas DESPUÉS del reinicio (notas, marcas, días…) y esos cambios se perderán.' : '');
  if(!confirm(msg)) return;
  try{
    const previo = state;
    const restaurado = JSON.parse(u.antes);
    if(!restaurado || typeof restaurado !== 'object' || !restaurado.months) throw new Error('foto no válida');
    state = restaurado;
    normalizeState();
  }catch(err){ console.error(err); showToast('No se pudo deshacer (la copia guardada no es válida)'); return; }
  invalidatePlan();
  invalidarClasesDerivadas();
  borrarPuntoDeshacer();
  const keys = sortedMonthKeys();
  if(!currentMonthKey || !state.months[currentMonthKey]) currentMonthKey = keys.length ? keys[keys.length-1] : null;
  scheduleSave();
  renderAll();
  showToast('Reinicio deshecho: todo vuelve a como estaba');
}
function buildBotonDeshacerReinicio(){
  const u = leerPuntoDeshacer(); if(!u) return null;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost small';
  b.textContent = '↩ Deshacer el último reinicio';
  b.title = 'Deshacer: '+u.titulo;
  b.onclick = deshacerUltimoReinicio;
  return b;
}
// Franja fija abajo con «Deshacer» mientras haya un reinicio reciente que se pueda deshacer.
function renderUndoBar(){
  let bar = document.getElementById('undoReinicioBar');
  let u = _undoBarOculta ? null : leerPuntoDeshacer();
  if(_undoBarTimer){ clearTimeout(_undoBarTimer); _undoBarTimer = null; }
  if(u){
    const restante = u.at + UNDO_BARRA_HORAS*3600000 - Date.now();
    if(restante <= 0) u = null; // ya pasaron las horas: la franja no vuelve a salir (se puede deshacer desde el calendario)
    else _undoBarTimer = setTimeout(renderUndoBar, Math.min(restante + 500, 2147483000));
  }
  if(!u){ if(bar) bar.remove(); return; }
  if(!bar){
    bar = document.createElement('div'); bar.id = 'undoReinicioBar'; bar.setAttribute('role','status');
    bar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--bottomnav-h,0px) + env(safe-area-inset-bottom,0px) + 10px);'+
      'z-index:49;max-width:min(560px,calc(100vw - 20px));display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center;'+
      'background:var(--bg-panel);border:1px solid var(--amber-dim);border-radius:4px;padding:8px 12px;box-shadow:0 6px 20px rgba(0,0,0,.35);'+
      'font-family:var(--font-mono);font-size:12px;color:var(--cream);';
    document.body.appendChild(bar);
  }
  bar.innerHTML = '';
  const t = document.createElement('span'); t.textContent = '↺ '+u.titulo; bar.appendChild(t);
  const undo = document.createElement('button'); undo.type = 'button'; undo.className = 'btn small'; undo.textContent = '↩ Deshacer';
  undo.onclick = deshacerUltimoReinicio; bar.appendChild(undo);
  const x = document.createElement('button'); x.type = 'button'; x.className = 'btn ghost small'; x.textContent = 'Ocultar';
  x.title = 'Ocultar esta franja (podrás deshacer igualmente desde el botón del calendario)';
  x.onclick = ()=>{ _undoBarOculta = true; renderUndoBar(); };
  bar.appendChild(x);
}

function catDeClaveTemario(key){
  key = String(key);
  const mb = key.match(/^b(\d+)-\d+(?:-(?:armas|explosivos))?$/);
  if(mb){
    const n = Number(mb[1]);
    if(GRAVES_ORDER.indexOf(n) >= 0) return 'graves';
    if(MGRAVES_ORDER.indexOf(n) >= 0) return 'mgraves';
    return null;
  }
  if(/^leve-\d+(?:-(?:l39|l40))?$/.test(key)) return 'leves';
  if(/^ingles-\d+$/.test(key)) return 'ingles';
  if(/^iexam-\d+$/.test(key)) return 'iexam';
  if(/^oexam-\d+$/.test(key)) return 'oexam';
  if(/^psico-\d+$/.test(key)) return 'psico';
  return null;
}
function nombreClaveTemario(key){
  key = String(key);
  try{
    let m = key.match(/^b(\d+)-(\d+)(?:-(armas|explosivos))?$/);
    if(m){
      const b = BLOCKS[m[1]]; const t = b && b.temas[Number(m[2])];
      if(t){
        const nom = t.type==='armas_explosivos' ? (m[3]==='explosivos' ? t.explosivos : t.armas) : t.nombre;
        return 'B'+m[1]+' · '+(t.clase ? t.clase+' · ' : '')+nom;
      }
      return 'Bloque '+m[1]+' · tema '+(Number(m[2])+1);
    }
    m = key.match(/^leve-(\d+)(?:-(l39|l40))?$/);
    if(m){
      const t = LEVES[Number(m[1])];
      if(t){
        const nom = t.type==='l39_l40' ? (m[2]==='l40' ? t.l40 : t.l39) : t.nombre;
        return 'Leve '+(Number(m[1])+1)+' · '+nom;
      }
    }
    m = key.match(/^ingles-(\d+)$/); if(m) return 'Inglés · Tema '+m[1];
    m = key.match(/^iexam-(\d+)$/); if(m && INGLES_EXAMS[Number(m[1])]) return 'Examen de inglés · '+INGLES_EXAMS[Number(m[1])];
    m = key.match(/^oexam-(\d+)$/); if(m && ORTO_EXAMS[Number(m[1])]) return 'Examen de ortografía · '+ORTO_EXAMS[Number(m[1])];
    m = key.match(/^psico-(\d+)$/); if(m && PSICO_ITEMS[Number(m[1])]) return 'Psicotécnico · '+PSICO_ITEMS[Number(m[1])];
  }catch(e){}
  return key;
}
// ¿Esta vuelta (o este test de inglés) lleva algo que sea «nota»? (nota de test, comentarios, resultado apto/no apto)
function _entradaConNota(v, key){
  if(!v || typeof v !== 'object') return false;
  const slot = s => !!(s && typeof s === 'object' && (testsDeVuelta(s).length || notasDeVuelta(s).length));
  if(slot(v)) return true;
  if(v.textos && typeof v.textos === 'object' && Object.keys(v.textos).some(t=> slot(v.textos[t]))) return true;
  if(esKeyOexam(key) && (v.mode === 'apto' || v.mode === 'no_apto')) return true;
  return false;
}
// Copia a state.notasArchivo las notas de las categorías indicadas (sin borrar nada de su sitio original).
// Devuelve cuántos temas se han archivado.
function archivarNotasCategorias(cats, fechaISO){
  if(!Array.isArray(state.notasArchivo)) state.notasArchivo = [];
  const hoy = hoyLocalISO();
  const setC = new Set(cats);
  const claves = new Set([].concat(Object.keys(state.ticks || {}), Object.keys(state.notes || {})));
  let n = 0;
  const nuevoId = ()=> 'na'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
  Array.from(claves).sort().forEach(key=>{
    const cat = catDeClaveTemario(key);
    if(!cat || !setC.has(cat)) return;
    const notaGeneral = String((state.notes || {})[key] || '').trim();
    const vueltas = [];
    ((state.ticks || {})[key] || []).forEach((raw, i)=>{
      if(_entradaConNota(raw, key)) vueltas.push(Object.assign({n:i+1}, JSON.parse(JSON.stringify(raw))));
    });
    if(!notaGeneral && !vueltas.length) return;
    state.notasArchivo.push({id:nuevoId(), cat, key, nombre:nombreClaveTemario(key), reinicio:fechaISO, archivado:hoy, notaGeneral, vueltas});
    n++;
  });
  if(setC.has('ortotests') && state.ortoTests){
    [['ortografia','Ortografía'],['gramatica','Gramática']].forEach(([campo, etq])=>{
      const tests = Array.isArray(state.ortoTests[campo]) ? state.ortoTests[campo] : [];
      if(!tests.length) return;
      state.notasArchivo.push({id:nuevoId(), cat:'ortotests', key:campo, nombre:'Tests de '+etq.toLowerCase()+' (Apto / No apto)', reinicio:fechaISO, archivado:hoy, notaGeneral:'', vueltas:[], tests:JSON.parse(JSON.stringify(tests))});
      n++;
    });
  }
  return n;
}
// Notas escritas en los días del calendario («daynota-AAAA-MM-DD» y «simnota-…»): solo para el reinicio completo.
function archivarNotasDeDias(fechaISO){
  if(!Array.isArray(state.notasArchivo)) state.notasArchivo = [];
  const hoy = hoyLocalISO();
  Object.keys(state.notes || {}).sort().forEach(key=>{
    const m = key.match(/^(daynota|simnota)-(\d{4}-\d{2}-\d{2})$/);
    const txt = String(state.notes[key] || '').trim();
    if(!m || !txt) return;
    state.notasArchivo.push({id:'na'+Date.now().toString(36)+Math.random().toString(36).slice(2,7), cat:'dias', key, nombre:(m[1]==='simnota' ? 'Nota del simulacro del ' : 'Nota del día ')+formatFechaEs(m[2]), reinicio:fechaISO, archivado:hoy, notaGeneral:txt, vueltas:[]});
  });
}
// Quita los «NO completado» de una categoría desde una fecha en adelante (el calendario los guarda por día y por tarea).
function limpiarDayTicksCategoria(cat, fechaISO){
  const stream = {graves:'bloque', mgraves:'bloque', leves:'leve', ingles:'ingles', iexam:'iexam', oexam:'oexam', psico:'psico'}[cat];
  if(!stream) return;
  const mkIni = fechaISO.slice(0,7), dIni = Number(fechaISO.slice(8,10));
  Object.keys(state.dayTicks || {}).forEach(mk=>{
    if(mk < mkIni) return;
    const mes = state.dayTicks[mk]; if(!mes) return;
    Object.keys(mes).forEach(ds=>{
      const d = Number(ds);
      if(mk === mkIni && d < dIni) return;
      if(cat === 'graves' && d % 2 !== 1) return; // los graves tocan en días impares
      if(cat === 'mgraves' && d % 2 !== 0) return; // los menos graves, en pares
      if(mes[ds] && mes[ds][stream]) delete mes[ds][stream];
    });
  });
}
function reiniciarCategorias(cats, fechaISO){
  if(!cats.length) return;
  puntoDeshacerInicio('Empezar de nuevo: '+cats.map(c=>{ const f = REINICIO_CATS.find(x=>x.key===c); return f ? f.label : 'Tests de ortografía y gramática'; }).join(', '));
  try{ exportBackup(); }catch(err){ try{ console.error(err); }catch(e2){} } // copia de seguridad por si cambias de idea
  const planCats = cats.filter(c=> c !== 'ortotests');
  const setC = new Set(cats);

  // 1) Las notas se archivan ANTES de borrar nada.
  const nArchivados = archivarNotasCategorias(cats, fechaISO);

  // 2) El motor: ese día, el contador de cada categoría marcada vuelve a 0.
  if(!state.settings.reinicios) state.settings.reinicios = {};
  planCats.forEach(c=>{
    const l = state.settings.reinicios[c] = Array.isArray(state.settings.reinicios[c]) ? state.settings.reinicios[c] : [];
    if(l.indexOf(fechaISO) < 0) l.push(fechaISO);
    l.sort();
  });

  // 3) Vueltas y notas de esos temas a cero, y fuera sus «NO completado» desde ese día.
  Object.keys(state.ticks || {}).forEach(key=>{ const c = catDeClaveTemario(key); if(c && setC.has(c)) delete state.ticks[key]; });
  Object.keys(state.notes || {}).forEach(key=>{ const c = catDeClaveTemario(key); if(c && setC.has(c)) delete state.notes[key]; });
  planCats.forEach(c=> limpiarDayTicksCategoria(c, fechaISO));
  if(state.arrastreManual) ['graves','mgraves','leves','ingles','psico'].forEach(pk=>{ if(setC.has(pk)) state.arrastreManual[pk] = []; });
  if(setC.has('ortotests')) state.ortoTests = {ortografia:[], gramatica:[]};

  invalidatePlan();
  scheduleSave();
  renderAll();
  puntoDeshacerFin();
  const etiquetas = cats.map(c=>{ const f = REINICIO_CATS.find(x=>x.key===c); return f ? f.label : 'Tests de ortografía y gramática'; });
  showToast('Empieza de nuevo el '+formatFechaEs(fechaISO)+': '+etiquetas.join(', ')+(nArchivados ? ' · '+nArchivados+' tema'+(nArchivados!==1?'s':'')+' con notas archivados' : ''));
}
function cerrarReinicioCatModal(){
  const el = document.getElementById('reinicioCatModal');
  if(el) el.remove();
}
function abrirReinicioCategorias(mk, d){
  if(!mk || !state.months[mk] || !(d >= 1)){ showToast('Elige primero un mes y un día'); return; }
  cerrarReinicioCatModal();
  const fechaIni = mk+'-'+pad2(d);

  const back = document.createElement('div'); back.className = 'modal-backdrop open'; back.id = 'reinicioCatModal';
  const modal = document.createElement('div'); modal.className = 'modal';
  modal.setAttribute('role','dialog'); modal.setAttribute('aria-modal','true'); modal.setAttribute('aria-label','Empezar de nuevo por categorías');
  back.appendChild(modal);
  back.addEventListener('click', e=>{ if(e.target === back) cerrarReinicioCatModal(); });

  const close = document.createElement('button'); close.className = 'modal-close'; close.textContent = '✕';
  close.setAttribute('aria-label','Cerrar: Empezar de nuevo'); close.onclick = cerrarReinicioCatModal;
  modal.appendChild(close);
  const h = document.createElement('h3'); h.textContent = '↺ Empezar de nuevo por categorías'; modal.appendChild(h);
  const sub = document.createElement('div'); sub.className = 'sub';
  sub.textContent = 'Marca solo lo que quieres reiniciar. Lo que no marques sigue exactamente donde estaba.';
  modal.appendChild(sub);

  // Fecha de inicio (por defecto, la que tenías elegida en el calendario)
  const fRow = document.createElement('div'); fRow.style.cssText = 'margin:12px 0;display:flex;gap:8px;align-items:center;flex-wrap:wrap;';
  const fLbl = document.createElement('label'); fLbl.textContent = 'Empezar de nuevo desde el día'; fLbl.htmlFor = 'reinicioCatFecha';
  fLbl.style.cssText = 'font-family:var(--font-mono);font-size:12px;text-transform:uppercase;letter-spacing:.04em;';
  const fIn = document.createElement('input'); fIn.type = 'date'; fIn.id = 'reinicioCatFecha'; fIn.value = fechaIni;
  fIn.setAttribute('aria-label','Día desde el que empezar de nuevo');
  fIn.style.cssText = 'padding:8px;font-family:var(--font-mono);background:var(--bg-panel-2);border:1px solid var(--line);color:var(--cream);border-radius:2px;';
  fRow.appendChild(fLbl); fRow.appendChild(fIn); modal.appendChild(fRow);

  // Atajos
  const atajos = document.createElement('div'); atajos.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;';
  const checks = {};
  function marcar(keys){ Object.keys(checks).forEach(k=>{ checks[k].checked = keys.indexOf(k) >= 0; }); }
  [['Conocimientos (graves + menos graves + leves)', REINICIO_CATS.filter(c=>c.grupo==='conocimientos').map(c=>c.key)],
   ['Todo', Object.keys({graves:1,mgraves:1,leves:1,ingles:1,iexam:1,oexam:1,psico:1,ortotests:1})],
   ['Ninguno', []]].forEach(([txt, keys])=>{
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost small'; b.textContent = txt;
    b.onclick = ()=> marcar(keys);
    atajos.appendChild(b);
  });
  modal.appendChild(atajos);

  // Casillas por categoría
  const lista = document.createElement('div'); lista.style.cssText = 'display:grid;gap:6px;margin-bottom:12px;';
  REINICIO_CATS.concat([{key:'ortotests', label:'Tests de ortografía y gramática (Apto / No apto)'}]).forEach(c=>{
    const lab = document.createElement('label');
    lab.style.cssText = 'display:flex;align-items:center;gap:8px;cursor:pointer;font-size:14px;text-transform:none;font-family:var(--font-body);color:var(--cream);';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.style.cssText = 'width:16px;height:16px;';
    checks[c.key] = cb;
    lab.appendChild(cb); lab.appendChild(document.createTextNode(c.label));
    lista.appendChild(lab);
  });
  modal.appendChild(lista);

  const info = document.createElement('div'); info.className = 'sub'; info.style.cssText = 'font-size:12px;line-height:1.5;margin-bottom:12px;';
  info.innerHTML =
    '<strong>Qué pasa con lo que marques:</strong> ese día esa categoría vuelve a empezar desde el principio (vuelta 1, primer tema), '+
    'se borran las vueltas y los «no completado» de esos temas, y <strong>tus notas no se pierden</strong>: las notas de test, los comentarios '+
    'de cada vuelta y la nota de cada tema se guardan en <em>Temario y notas → Notas archivadas</em>.<br>'+
    '<strong>No se toca:</strong> los días anteriores del calendario, las categorías sin marcar, las clases, simulacros, entrenos, calendario personal y ajustes. '+
    'Antes se descarga una copia de seguridad.';
  modal.appendChild(info);

  const conf = document.createElement('div'); conf.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;';
  const txt = document.createElement('input'); txt.type = 'text'; txt.placeholder = 'Escribe EMPEZAR'; txt.autocomplete = 'off';
  txt.setAttribute('aria-label','Escribe EMPEZAR en mayúsculas para confirmar');
  txt.style.cssText = 'padding:8px;font-family:var(--font-mono);background:var(--bg-panel-2);border:1px solid var(--line);color:var(--cream);border-radius:2px;width:160px;';
  const go = document.createElement('button'); go.type = 'button'; go.className = 'btn danger'; go.textContent = 'Empezar de nuevo';
  go.onclick = ()=>{
    const cats = Object.keys(checks).filter(k=> checks[k].checked);
    const fecha = fIn.value;
    if(!cats.length){ showToast('Marca al menos una categoría'); return; }
    if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha)){ showToast('Elige un día válido'); return; }
    if(txt.value.trim() !== 'EMPEZAR'){ showToast('No se ha cambiado nada (escribe EMPEZAR en mayúsculas)'); return; }
    cerrarReinicioCatModal();
    reiniciarCategorias(cats, fecha);
  };
  const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn ghost'; cancel.textContent = 'Cancelar';
  cancel.onclick = cerrarReinicioCatModal;
  conf.appendChild(txt); conf.appendChild(go); conf.appendChild(cancel);
  modal.appendChild(conf);

  // Aviso para quien quiera reiniciar absolutamente TODO (calendario, clases, simulacros…): sigue existiendo.
  const todo = document.createElement('div'); todo.style.cssText = 'margin-top:14px;padding-top:12px;border-top:1px solid var(--line);font-size:12px;';
  const todoBtn = document.createElement('button'); todoBtn.type = 'button'; todoBtn.className = 'btn ghost small';
  todoBtn.textContent = 'Reinicio completo del planning (clases, simulacros, tiempos…)';
  todoBtn.title = 'Es el reinicio de siempre: borra todo el progreso y quita los meses anteriores. Tus notas se archivan igualmente.';
  todoBtn.onclick = ()=>{ const f = fIn.value; cerrarReinicioCatModal(); const [yy,mm,dd] = (/^\d{4}-\d{2}-\d{2}$/.test(f) ? f : fechaIni).split('-'); const k2 = yy+'-'+mm; if(!state.months[k2]){ showToast('Ese día no está en ningún mes creado del calendario'); return; } empezarPlanningDeNuevo(k2, Number(dd)); };
  todo.appendChild(todoBtn);
  modal.appendChild(todo);

  document.body.appendChild(back);
  try{ txt.focus(); }catch(e){}
}

/* ---- Visor de «Notas archivadas» (Temario y notas) ---- */
const ARCHIVO_CAT_ORDEN = ['graves','mgraves','leves','ingles','iexam','oexam','psico','ortotests','dias'];
function archivoCatEtiqueta(cat){
  if(cat === 'ortotests') return 'Tests de ortografía y gramática';
  if(cat === 'dias') return 'Notas de los días del calendario';
  const f = REINICIO_CATS.find(c=> c.key === cat);
  return f ? f.label : cat;
}
function archivoNotaMax(cat){
  return ({graves:GROUP_MAX_NOTA.Bloques, mgraves:GROUP_MAX_NOTA.Bloques, leves:GROUP_MAX_NOTA.Leves, ingles:GROUP_MAX_NOTA['Inglés'], iexam:GROUP_MAX_NOTA['Examen inglés'], psico:GROUP_MAX_NOTA['Psicotécnicos']})[cat] || null;
}
// Texto plano de todo el archivo (para descargarlo).
function archivoComoTexto(){
  const lista = state.notasArchivo || [];
  const out = ['NOTAS ARCHIVADAS — Operación Baeza', 'Generado el '+formatFechaEs(hoyLocalISO()), ''];
  ARCHIVO_CAT_ORDEN.forEach(cat=>{
    const items = lista.filter(x=> x.cat === cat);
    if(!items.length) return;
    out.push('=== '+archivoCatEtiqueta(cat).toUpperCase()+' ===');
    items.forEach(x=>{
      out.push('', x.nombre+'  (reinicio desde el '+formatFechaEs(x.reinicio)+')');
      if(x.notaGeneral) out.push('  Nota del tema: '+x.notaGeneral.replace(/\n/g,'\n    '));
      (x.vueltas || []).forEach(v=> out.push(archivoVueltaTexto(x, v).map(l=>'  '+l).join('\n')));
      if(x.tests) out.push('  '+x.tests.map((t,i)=>'Test '+(i+1)+': '+(t.resultado==='NO_APTO' ? 'No apto' : 'Apto')).join(' · '));
    });
    out.push('');
  });
  return out.join('\n');
}
function archivoVueltaTexto(x, v){
  const max = archivoNotaMax(x.cat);
  const lineas = [];
  let cab = 'Vuelta '+v.n+(v.fecha ? ' ('+formatFechaEs(v.fecha)+')' : '');
  const tests = testsDeVuelta(v);
  if(tests.length) cab += ' — nota: '+tests.join(' / ')+(max ? ' (sobre '+max+')' : '');
  else if(v.mode === 'apto') cab += ' — Apto';
  else if(v.mode === 'no_apto') cab += ' — No apto';
  lineas.push(cab);
  notasDeVuelta(v).forEach(t=> lineas.push('  · '+t));
  if(v.textos && typeof v.textos === 'object'){
    Object.keys(v.textos).forEach(id=>{
      const s = v.textos[id]; const ts = testsDeVuelta(s); const ns = notasDeVuelta(s);
      if(!ts.length && !ns.length) return;
      lineas.push('  '+slotEtiqueta(id)+(ts.length ? ': '+ts.join(' / ') : '')+(ns.length ? ' — '+ns.join(' | ') : ''));
    });
  }
  return lineas;
}
function renderNotasArchivo(){
  const host = document.getElementById('archivoHost');
  if(!host) return;
  const lista = Array.isArray(state.notasArchivo) ? state.notasArchivo : [];
  if(!lista.length){ host.innerHTML = ''; return; }
  renderAccordionSection(host, 'archivo', '🗄️ Notas archivadas ('+lista.length+')', (body)=>{
    const intro = document.createElement('div'); intro.className = 'sub'; intro.style.marginBottom = '12px';
    intro.textContent = 'Aquí quedan guardadas las notas de test, los comentarios de cada vuelta y las notas de cada tema que tenías cuando empezaste de nuevo una categoría. Es solo consulta: no cuentan para el planning.';
    body.appendChild(intro);
    const bar = document.createElement('div'); bar.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;';
    const dl = document.createElement('button'); dl.type = 'button'; dl.className = 'btn ghost small'; dl.textContent = '⬇ Descargar todo (.txt)';
    dl.onclick = ()=>{
      const blob = new Blob([archivoComoTexto()], {type:'text/plain;charset=utf-8'});
      const url = URL.createObjectURL(blob); const a = document.createElement('a');
      a.href = url; a.download = 'notas-archivadas-'+hoyLocalISO()+'.txt';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url), 1000);
    };
    bar.appendChild(dl);
    body.appendChild(bar);

    ARCHIVO_CAT_ORDEN.forEach(cat=>{
      const items = lista.filter(x=> x.cat === cat);
      if(!items.length) return;
      const lab = document.createElement('div'); lab.className = 'tema-group-label';
      const sp = document.createElement('span'); sp.textContent = archivoCatEtiqueta(cat)+' ('+items.length+')'; lab.appendChild(sp);
      body.appendChild(lab);
      items.forEach(x=>{
        const card = document.createElement('div'); card.className = 'flat-item'; card.style.marginBottom = '8px';
        const head = document.createElement('div'); head.className = 'fi-head'; head.style.cssText = 'display:flex;justify-content:space-between;gap:8px;align-items:flex-start;';
        const nm = document.createElement('span'); nm.className = 'fi-name'; nm.textContent = x.nombre; head.appendChild(nm);
        const del = document.createElement('button'); del.type = 'button'; del.className = 'vuelta-del'; del.textContent = '✕';
        del.title = 'Quitar estas notas archivadas'; del.setAttribute('aria-label','Quitar las notas archivadas de '+x.nombre);
        del.onclick = ()=>{
          if(!confirm('¿Quitar para siempre las notas archivadas de «'+x.nombre+'»?')) return;
          const i = state.notasArchivo.findIndex(z=> z.id === x.id);
          if(i > -1) state.notasArchivo.splice(i,1);
          scheduleSave(); renderNotasArchivo();
        };
        head.appendChild(del);
        card.appendChild(head);
        const meta = document.createElement('div'); meta.style.cssText = 'font-family:var(--font-mono);font-size:11px;color:var(--cream-dim);margin:2px 0 6px;';
        meta.textContent = 'Reiniciado desde el '+formatFechaEs(x.reinicio)+' · archivado el '+formatFechaEs(x.archivado);
        card.appendChild(meta);
        if(x.notaGeneral){
          const ng = document.createElement('div'); ng.style.cssText = 'white-space:pre-wrap;font-size:13px;margin-bottom:6px;';
          ng.textContent = (x.cat === 'dias' ? '' : 'Nota del tema: ')+x.notaGeneral; card.appendChild(ng);
        }
        (x.vueltas || []).forEach(v=>{
          const l = archivoVueltaTexto(x, v);
          const bx = document.createElement('div'); bx.style.cssText = 'white-space:pre-wrap;font-size:13px;margin:4px 0;padding-left:8px;border-left:2px solid var(--line);';
          bx.textContent = l.join('\n'); card.appendChild(bx);
        });
        if(x.tests){
          const t = document.createElement('div'); t.style.cssText = 'font-size:13px;';
          t.textContent = x.tests.map((q,i)=>'Test '+(i+1)+': '+(q.resultado==='NO_APTO' ? 'No apto' : 'Apto')).join(' · ');
          card.appendChild(t);
        }
        body.appendChild(card);
      });
    });
  });
}

/* ===================== DÍAS DE BAREMO =====================
   Estado de día «Baremo»: se dedica a materias extra que puntúan en el baremo de la oposición
   (autoescuela, inglés Cambridge…). No avanza ningún contador del plan (igual que descanso/trabajo)
   y no genera tareas: solo apuntas, A MANO, lo que estudias.
   Datos: state.baremo = { 'YYYY-MM-DD': [ {id, materia, tema, nota} ] }  (los tres textos son libres;
   hace falta al menos uno). Se sincroniza y entra en las copias de seguridad. */
const BAREMO_SUGERIDAS = ['Autoescuela', 'Inglés Cambridge'];
function statusLabel(s){
  return s==='ESTUDIO' ? 'Estudio' : s==='DESCANSO' ? 'Descanso' : s==='TRABAJO' ? 'Trabajo'
    : s==='RECUPERACION' ? 'Recuperación' : s==='SIMULACRO' ? 'Día de simulacro' : s==='BAREMO' ? 'Baremo' : 'Sin horario';
}
/* «Día de simulacro» funciona EXACTAMENTE igual que un día de recuperación (no avanza ninguna materia, aquí se
   recuperan temas y toca el psicotécnico especial): el día del simulacro no hay tiempo para más y se recupera. */
function esDiaRecup(st){ return st === 'RECUPERACION' || st === 'SIMULACRO'; }
function baremoData(){
  if(!state.baremo || typeof state.baremo !== 'object' || Array.isArray(state.baremo)) state.baremo = {};
  return state.baremo;
}
function baremoNuevoId(){ return 'b'+Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
function baremoTxt(v, max){ return String(v == null ? '' : v).slice(0, max); }
function normalizarBaremo(){
  const b = baremoData();
  Object.keys(b).forEach(f=>{
    const l = (/^\d{4}-\d{2}-\d{2}$/.test(f) && Array.isArray(b[f])) ? b[f] : [];
    const limpia = l.filter(e=> e && typeof e === 'object').map(e=>({
      id: String(e.id || baremoNuevoId()),
      materia: baremoTxt(e.materia, 80),
      tema: baremoTxt(e.tema, 160),
      nota: baremoTxt(e.nota, 3000)
    })).filter(e=> e.materia.trim() || e.tema.trim() || e.nota.trim());
    if(limpia.length) b[f] = limpia; else delete b[f];
  });
}
function baremoDia(fecha){ const l = baremoData()[fecha]; return Array.isArray(l) ? l : []; }
function baremoMarca(fecha){
  const l = baremoDia(fecha), a = (state.baremoAdelanto || {})[fecha], r = (state.baremoRepaso || {})[fecha];
  return (l.length ? JSON.stringify(l) : '') + (a ? '|a'+JSON.stringify(a) : '') + (r && r.length ? '|r'+JSON.stringify(r) : '') + (((state.baremoAdelantoNotas || {})[fecha]) ? '|n'+JSON.stringify(state.baremoAdelantoNotas[fecha]) : '') + (((state.baremoAdelantoNo || {})[fecha]) ? '|x'+JSON.stringify(state.baremoAdelantoNo[fecha]) : '');
}
function baremoGuardarDia(fecha, lista){
  const b = baremoData();
  if(lista.length) b[fecha] = lista; else delete b[fecha];
}
// Materias ya usadas (las más frecuentes primero) + las sugeridas, para elegirlas con un toque.
function baremoMaterias(){
  const cuenta = {};
  Object.values(baremoData()).forEach(l=> (l||[]).forEach(e=>{
    const m = (e.materia || '').trim(); if(m) cuenta[m] = (cuenta[m]||0) + 1;
  }));
  const usadas = Object.keys(cuenta).sort((a,b)=> cuenta[b]-cuenta[a] || a.localeCompare(b));
  BAREMO_SUGERIDAS.forEach(s=>{ if(!usadas.some(u=> u.toLowerCase()===s.toLowerCase())) usadas.push(s); });
  return usadas.slice(0, 10);
}
function baremoMateriasTxt(fecha){
  const l = baremoDia(fecha);
  if(!l.length) return '';
  const mats = [];
  l.forEach(e=>{ const m = (e.materia||'').trim(); if(m && mats.indexOf(m)===-1) mats.push(m); });
  return mats.length ? mats.join(' · ') : (l.length+(l.length===1?' nota':' notas'));
}
function baremoResumenTxt(fecha){
  return [baremoMateriasTxt(fecha), baremoExtraTxt(fecha)].filter(Boolean).join(' · ');
}
// «Tema 9 · Derechos…» → «Tema 9»; el resto se recorta para que quepa en la celda.
function baremoRefCorto(ref){
  const m = /^(Tema|Bloque|Leve)\s+\d+/.exec(ref || '');
  if(m) return m[0];
  return (ref || '').length > 26 ? ref.slice(0, 25)+'…' : (ref || '');
}
/* Lo que se ve «por fuera» en el calendario de un día con baremo: las materias apuntadas y, debajo, una etiqueta
   por cada cosa adelantada (➕) y por cada repaso extra (🔁), igual que las de CLASES. */
function baremoResumenEl(fecha){
  const base = baremoMateriasTxt(fecha);
  const sel = baremoAdelantoDe(fecha), reps = baremoRepasoDia(fecha);
  if(!base && !sel && !reps.length) return null;
  const el = document.createElement('div'); el.className = 'baremo-resumen';
  if(base){ const b = document.createElement('div'); b.textContent = '🎯 '+base; el.appendChild(b); }
  const chips = [];
  if(sel){
    BAREMO_SLOTS.forEach(sl=>{
      if(sel[sl.campo] === undefined) return;
      const noH = !!(sel.no && sel.no[sl.campo]);
      chips.push({cls:'bm-chip-av', txt:'➕ '+sl.corto(sel[sl.campo])+(noH ? ' ✗' : ''), title:'Adelantado'+(noH ? ' (NO completado)' : '')});
    });
  }
  reps.forEach(e=>{
    const subC = e.sub ? ' › '+(e.sub.length > 22 ? e.sub.slice(0, 21)+'…' : e.sub) : '';
    chips.push({cls:'bm-chip-rep'+(e.hecho === false ? ' bm-chip-pend' : ''), txt:(e.hecho === false ? '⏳ ' : '🔁 ')+(BAREMO_REPASO_TAG[e.tipo] || 'REPASO')+' · '+baremoRefCorto(e.ref)+subC+(e.nota ? ' · '+e.nota : ''),
      title:(e.hecho === false ? 'Repaso pendiente: ' : 'Repaso extra: ')+e.ref+(e.sub ? ' › '+e.sub : '')+(e.nota ? ' · '+e.nota : '')+(e.texto ? ' — '+e.texto : '')});
  });
  const MAX = 5;
  chips.slice(0, MAX).forEach(c=>{
    const x = document.createElement('div'); x.className = 'bm-chip '+c.cls; x.textContent = c.txt; x.title = c.title; el.appendChild(x);
  });
  if(chips.length > MAX){ const m = document.createElement('div'); m.className = 'bm-chip-mas'; m.textContent = '+'+(chips.length-MAX)+' más'; el.appendChild(m); }
  return el;
}
/* ===================== BAREMO: AVANZAR TEMARIO Y REPASO EXTRA =====================
   Dos apartados más dentro del día de baremo:
   · «Avanzar temario»: adelantas bloque, leve, tema de inglés y/o exámenes (psicotécnico, inglés, ortografía) de
     los que vienen. Cuenta como estudiado ese día (vueltas, notas, tiempo y Arrastre) y, cuando le tocaba por
     calendario, se salta y toca el siguiente (computePlan() / computeArrastreData() usan «saltos» en cada cola).
     Antes de confirmar se ve cómo quedan los días siguientes, y cada cosa adelantada tiene su «NO completado»
     (si lo marcas, no consume su turno) y su caja de notas.
     Datos: state.baremoAdelanto = { fecha: {bloque:nº, leve:índice, ingles:nº, psico:índice, iexam:índice, oexam:índice} },
            state.baremoAdelantoNo = { fecha: {campo:true} }, state.baremoAdelantoNotas = { fecha: {campo:texto} }.
   · «Repaso extra»: registro de lo que repasas (no mueve el calendario): tema/bloque/leve, inglés, exámenes,
     psicotécnicos o una nota manual de ortografía y gramática. Cada repaso guarda `keys` (las claves de tema
     de Temario y notas) para contar en «Repaso de flojos» y verse en cada tema.
     Datos: state.baremoRepaso = { fecha: [ {id, tipo, ref, keys, nota, texto} ] }. */
const BAREMO_SLOTS = [
  {campo:'bloque', ph:'＋ Adelantar un bloque…',                 corto:v=>'B'+v},
  {campo:'leve',   ph:'＋ Adelantar un leve…',                   corto:v=>'Leve '+(v+1)},
  {campo:'ingles', ph:'＋ Adelantar un tema de inglés…',         corto:v=>'Ing '+v},
  {campo:'psico',  ph:'＋ Adelantar un examen psicotécnico…',    corto:v=>'Psico '+(v+1)},
  {campo:'iexam',  ph:'＋ Adelantar un examen de inglés…',       corto:v=>'Exa. ing '+(v+1)},
  {campo:'oexam',  ph:'＋ Adelantar un examen de ortografía…',   corto:v=>'Exa. orto '+(v+1)}
];
function baremoMapa(nombre){
  if(!state[nombre] || typeof state[nombre] !== 'object' || Array.isArray(state[nombre])) state[nombre] = {};
  return state[nombre];
}
function baremoAdelantoData(){ return baremoMapa('baremoAdelanto'); }
function baremoAdelantoNoData(){ return baremoMapa('baremoAdelantoNo'); }
function baremoAvanceNotas(){ return baremoMapa('baremoAdelantoNotas'); }
function baremoRepasoData(){ return baremoMapa('baremoRepaso'); }
function baremoRepasoDia(fecha){ const l = baremoRepasoData()[fecha]; return Array.isArray(l) ? l : []; }
function normalizarBaremoExtra(){
  const reFecha = /^\d{4}-\d{2}-\d{2}$/;
  const a = baremoAdelantoData();
  Object.keys(a).forEach(f=>{
    const r = a[f];
    if(!reFecha.test(f) || !r || typeof r !== 'object' || Array.isArray(r)){ delete a[f]; return; }
    const lim = {};
    ['bloque','leve','ingles','psico','iexam','oexam'].forEach(c=>{
      if(r[c] === undefined || r[c] === null || r[c] === '') return;
      const v = Number(r[c]);
      if(Number.isInteger(v) && v >= (c === 'bloque' || c === 'ingles' ? 1 : 0)) lim[c] = v;
    });
    if(Object.keys(lim).length) a[f] = lim; else delete a[f];
  });
  [['baremoAdelantoNo', false], ['baremoAdelantoNotas', true]].forEach(([nom, esTexto])=>{
    const m = baremoMapa(nom);
    Object.keys(m).forEach(f=>{
      const r = m[f]; const lim = {};
      if(reFecha.test(f) && r && typeof r === 'object' && !Array.isArray(r)){
        BAREMO_SLOTS.forEach(sl=>{
          if(esTexto){ const t = baremoTxt(r[sl.campo], 3000); if(t.trim()) lim[sl.campo] = t; }
          else if(r[sl.campo]) lim[sl.campo] = true;
        });
      }
      if(Object.keys(lim).length) m[f] = lim; else delete m[f];
    });
  });
  // Fallos de simulacro por tema: [{id, fecha, nombre, keys:[claves de tema]}]
  if(!Array.isArray(state.simFallos)) state.simFallos = [];
  state.simFallos = state.simFallos.filter(f=> f && typeof f === 'object' && reFecha.test(f.fecha)).map(f=>({
    id: String(f.id || baremoNuevoId()), fecha: f.fecha, nombre: baremoTxt(f.nombre, 80),
    keys: (Array.isArray(f.keys) ? f.keys : []).filter(k=> typeof k === 'string' && k.length <= 40).slice(0, 200)
  })).filter(f=> f.keys.length);
  const rp = baremoRepasoData();
  Object.keys(rp).forEach(f=>{
    const l = (reFecha.test(f) && Array.isArray(rp[f])) ? rp[f] : [];
    const limpia = l.filter(e=> e && typeof e === 'object').map(e=>({
      id: String(e.id || baremoNuevoId()),
      tipo: ['con','ing','iex','psi','pse','orto'].indexOf(e.tipo) >= 0 ? e.tipo : 'con',
      ref: baremoTxt(e.ref, 200),
      sub: baremoTxt(e.sub, 200),
      keys: Array.isArray(e.keys) ? e.keys.filter(k=> typeof k === 'string' && k.length <= 40).slice(0, 80) : [],
      nota: baremoTxt(e.nota, 30),
      hecho: e.hecho === false ? false : true, // false = planificado, aún sin hacer
      texto: baremoTxt(e.texto, 3000)
    })).map(e=>{
      // Antes un repaso de «Tema N» marcaba como repasados todos los temas de bloque de ese tema; ya no.
      if(e.tipo === 'con' && /^Tema \d/.test(e.ref)) e.keys = [];
      return e;
    }).filter(e=> e.ref.trim() || e.sub.trim() || e.texto.trim() || e.nota.trim());
    if(limpia.length) rp[f] = limpia; else delete rp[f];
  });
}
// Avance de ese día validado contra el temario actual (null si no hay). `no` = cosas marcadas «NO completado».
function baremoAdelantoDe(dayKey){
  const r = (state.baremoAdelanto || {})[dayKey];
  if(!r || typeof r !== 'object') return null;
  const out = {};
  const b = Number(r.bloque); if(b && BLOCKS[b] && bqFamilia(b)) out.bloque = b;
  const i = Number(r.ingles); if(Number.isInteger(i) && i >= 1 && i <= INGLES_TOTAL) out.ingles = i;
  [['leve', LEVES.length], ['psico', PSICO_ITEMS.length], ['iexam', INGLES_EXAMS.length], ['oexam', ORTO_EXAMS.length]].forEach(([c, total])=>{
    if(r[c] === undefined || r[c] === null || r[c] === '') return;
    const v = Number(r[c]);
    if(Number.isInteger(v) && v >= 0 && v < total) out[c] = v;
  });
  if(!Object.keys(out).length) return null;
  const nm = (state.baremoAdelantoNo || {})[dayKey], no = {};
  if(nm) Object.keys(out).forEach(c=>{ if(nm[c]) no[c] = true; });
  if(Object.keys(no).length) out.no = no;
  return out;
}
function baremoExtraTxt(fecha){
  const parts = [];
  const sel = baremoAdelantoDe(fecha);
  if(sel){
    const p = [];
    BAREMO_SLOTS.forEach(sl=>{ if(sel[sl.campo] !== undefined) p.push(sl.corto(sel[sl.campo])+(sel.no && sel.no[sl.campo] ? ' ✗' : '')); });
    parts.push('➕ '+p.join(' · '));
  }
  const r = baremoRepasoDia(fecha), hechos = r.filter(e=> e.hecho !== false).length, pend = r.length - hechos;
  if(hechos) parts.push('🔁 '+hechos+(hechos===1 ? ' repaso' : ' repasos'));
  if(pend) parts.push('⏳ '+pend+(pend===1 ? ' pendiente' : ' pendientes'));
  return parts.join(' · ');
}
function baremoExtraLineas(fecha){
  const out = [];
  const sel = baremoAdelantoDe(fecha), an = (state.baremoAdelantoNotas || {})[fecha] || {};
  if(sel){
    const p = [];
    BAREMO_SLOTS.forEach(sl=>{ if(sel[sl.campo] !== undefined) p.push(sl.corto(sel[sl.campo])+(sel.no && sel.no[sl.campo] ? ' (NO completado)' : '')); });
    out.push('Avance de temario: '+p.join(', '));
    BAREMO_SLOTS.forEach(sl=>{ if(an[sl.campo]) out.push('Nota ('+sl.corto(sel[sl.campo] !== undefined ? sel[sl.campo] : 0)+'): '+an[sl.campo]); });
  }
  baremoRepasoDia(fecha).forEach(e=>{ out.push((e.hecho === false ? 'Repaso PENDIENTE: ' : 'Repaso: ')+[e.ref+(e.sub ? ' › '+e.sub : ''), e.nota ? '['+e.nota+']' : '', e.texto].filter(Boolean).join(' — ')); });
  return out;
}
// Ejecuta fn() con el avance `campo` de ese día quitado temporalmente (para listar lo que «queda por delante»).
function baremoSinAdelanto(fechaISO, campo, fn){
  const a = baremoAdelantoData(), mk = fechaISO.slice(0,7);
  const prev = a[fechaISO] ? Object.assign({}, a[fechaISO]) : null;
  if(!prev || prev[campo] === undefined) return fn();
  const c = Object.assign({}, prev); delete c[campo];
  if(Object.keys(c).length) a[fechaISO] = c; else delete a[fechaISO];
  invalidatePlan(mk); computePlan();
  try{ return fn(); }
  finally{ a[fechaISO] = prev; invalidatePlan(mk); computePlan(); }
}
// Elementos de una cola que quedan por delante, en orden de aparición, hasta que la cola da la vuelta.
function baremoColaProxima(fechaISO, getInfo, total, etqFallback){
  const plan = computePlan(), out = [], visto = {};
  let fin = false, ultimo = 0;
  const keys = sortedMonthKeys();
  for(let i=0; i<keys.length && !fin; i++){
    const mk = keys[i];
    if(mk < fechaISO.slice(0,7)) continue;
    const dias = plan[mk] || {};
    const n = daysInMonth(Number(mk.slice(0,4)), Number(mk.slice(5)));
    for(let dd=1; dd<=n; dd++){
      const iso = mk+'-'+pad2(dd);
      if(iso <= fechaISO) continue;
      const e = dias[dd];
      if(!e || e.status !== 'ESTUDIO') continue;
      const inf = getInfo(e);
      if(!inf || !inf.num) continue;
      if(visto[inf.num]){ fin = true; break; }
      visto[inf.num] = true; ultimo = inf.num;
      out.push({num:inf.num, fecha:iso, etq:inf.etq || ''});
    }
  }
  if(!fin && ultimo){
    for(let q = ultimo + 1; q <= total; q++){ if(visto[q]) break; visto[q] = true; out.push({num:q, fecha:null, etq:etqFallback(q)}); }
  }
  return out;
}
function baremoLeveEtq(i){ const it = LEVES[i]; return (it.clase ? it.clase+' · ' : '')+(it.nombre || (it.l39+' / '+it.l40)); }
function baremoOpcionesAvance(fechaISO, campo){
  return baremoSinAdelanto(fechaISO, campo, ()=>{
    const cuando = (f)=> f ? ' · tocaba el '+fechaCortaBq(f) : ' · más adelante';
    if(campo === 'bloque'){
      return bloquesProximos(fechaISO, null).map(o=>({v:o.n, txt:'Bloque '+o.n+(o.color ? ' · '+o.color.toUpperCase() : '')+' ('+(bqFamilia(o.n)==='g' ? 'grave' : 'menos grave')+')'+cuando(o.fecha)}));
    }
    if(campo === 'leve'){
      return baremoColaProxima(fechaISO, e=> e.leveInfo ? {num:e.leveNum, etq:(e.leveInfo.clase ? e.leveInfo.clase+' · ' : '')+e.leveInfo.nombre} : null, LEVES.length, q=> baremoLeveEtq(q-1))
        .map(o=>({v:o.num-1, txt:'Leve '+o.num+' — '+o.etq+cuando(o.fecha)}));
    }
    if(campo === 'ingles'){
      return baremoColaProxima(fechaISO, e=> e.inglesNum ? {num:e.inglesNum} : null, INGLES_TOTAL, ()=>'')
        .map(o=>({v:o.num, txt:'Tema '+o.num+' / '+INGLES_TOTAL+cuando(o.fecha)}));
    }
    const cfg = campo === 'psico' ? {lista:PSICO_ITEMS, idx:'psicoIdx', nom:'psico'}
      : campo === 'iexam' ? {lista:INGLES_EXAMS, idx:'iexamIdx', nom:'iexam'} : {lista:ORTO_EXAMS, idx:'oexamIdx', nom:'oexam'};
    return baremoColaProxima(fechaISO, e=> (e[cfg.nom] && e[cfg.idx] !== undefined) ? {num:e[cfg.idx]+1, etq:e[cfg.nom]} : null, cfg.lista.length, q=> cfg.lista[q-1])
      .map(o=>({v:o.num-1, txt:o.num+'. '+o.etq+cuando(o.fecha)}));
  });
}
// ---- Vista previa: cómo quedan los próximos días de estudio si se adelanta `valor` en `campo` ----
function proximosDiasBaremo(plan, fechaISO){
  const out = [];
  const keys = sortedMonthKeys();
  for(let i=0; i<keys.length && out.length<8; i++){
    const mk = keys[i];
    if(mk < fechaISO.slice(0,7)) continue;
    const n = daysInMonth(Number(mk.slice(0,4)), Number(mk.slice(5)));
    for(let dd=1; dd<=n && out.length<8; dd++){
      const iso = mk+'-'+pad2(dd);
      if(iso <= fechaISO) continue;
      const e = (plan[mk] || {})[dd];
      if(!e || e.status !== 'ESTUDIO' || !e.bloque) continue;
      out.push({iso, dow:e.dow, txt:'B'+e.bloque+(e.color ? ' '+e.color.toUpperCase() : '')+' · L'+e.leveNum+(e.inglesNum ? ' · I'+e.inglesNum : '')
        +(e.psico ? ' · P'+(e.psicoIdx+1) : '')+(e.iexam ? ' · EI'+(e.iexamIdx+1) : '')+(e.oexam ? ' · EO'+(e.oexamIdx+1) : '')});
    }
  }
  return out;
}
function baremoVistaPrevia(fechaISO, campo, valor){
  const a = baremoAdelantoData(), mk = fechaISO.slice(0,7);
  const prev = a[fechaISO] ? Object.assign({}, a[fechaISO]) : null;
  const antes = proximosDiasBaremo(computePlan(), fechaISO);
  const cur = Object.assign({}, prev || {}); cur[campo] = valor; a[fechaISO] = cur;
  invalidatePlan(mk);
  let despues = [];
  try{ despues = proximosDiasBaremo(computePlan(), fechaISO); }
  finally{
    if(prev) a[fechaISO] = prev; else delete a[fechaISO];
    invalidatePlan(mk); computePlan();
  }
  return despues.map((x,i)=>({x, antes:antes[i], cambia: !antes[i] || antes[i].txt !== x.txt}));
}
function mostrarPanelAvance(host, fechaISO, campo, valor, selEl){
  const viejo = host.querySelector('.bloque-preview'); if(viejo) viejo.remove();
  const filas = baremoVistaPrevia(fechaISO, campo, valor);
  const hoyISO = hoyLocalISO();
  const box = document.createElement('div'); box.className = 'bloque-preview';
  box.style.cssText = 'margin-top:8px;padding:8px 10px;border:1px solid var(--line);border-radius:3px;background:var(--bg-panel-2);';
  const t = document.createElement('div');
  t.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);text-transform:uppercase;letter-spacing:.04em;margin-bottom:6px;';
  t.textContent = 'Así quedarían los próximos días';
  box.appendChild(t);
  filas.forEach(f=>{
    const p = f.x.iso.split('-').map(Number);
    const dia = (f.x.iso === hoyISO ? 'Hoy' : DOW[(f.x.dow===0 ? 6 : f.x.dow-1)].slice(0,3)+' '+p[2]+' '+MESES_CORTOS_BQ[p[1]-1]);
    const r = document.createElement('div');
    r.style.cssText = 'font-family:var(--font-mono);font-size:12px;line-height:1.6;'+(f.cambia ? 'color:var(--cream);font-weight:700;' : 'color:var(--muted);');
    r.textContent = (f.cambia ? '✎ ' : '· ')+dia+' · '+f.x.txt+(f.cambia && f.antes ? '  (antes '+f.antes.txt+')' : '');
    box.appendChild(r);
  });
  const btns = document.createElement('div'); btns.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;';
  const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'btn small'; ok.textContent = '✓ Confirmar avance';
  ok.onclick = ()=>{ baremoSetAdelanto(fechaISO, campo, valor); };
  const no = document.createElement('button'); no.type = 'button'; no.className = 'btn ghost small'; no.textContent = 'Cancelar';
  no.onclick = ()=>{ box.remove(); if(selEl) selEl.value = ''; };
  btns.appendChild(ok); btns.appendChild(no); box.appendChild(btns);
  host.appendChild(box);
}
function baremoSetAdelanto(fechaISO, campo, valor){
  const a = baremoAdelantoData(), mk = fechaISO.slice(0,7), d = Number(fechaISO.slice(8));
  const cur = Object.assign({}, a[fechaISO] || {});
  if(valor === null || valor === undefined) delete cur[campo]; else cur[campo] = valor;
  if(Object.keys(cur).length) a[fechaISO] = cur; else delete a[fechaISO];
  // El «NO completado» es de lo elegido: al cambiarlo o quitarlo se limpia; las notas solo al quitar.
  const no = baremoAdelantoNoData();
  if(no[fechaISO]){ delete no[fechaISO][campo]; if(!Object.keys(no[fechaISO]).length) delete no[fechaISO]; }
  if(valor === null || valor === undefined){
    const an = baremoAvanceNotas();
    if(an[fechaISO]){ delete an[fechaISO][campo]; if(!Object.keys(an[fechaISO]).length) delete an[fechaISO]; }
  }
  invalidatePlan(mk);
  scheduleSave();
  renderCalendar();
  currentMonthKey = mk;
  openDayModal(d, (computePlan()[mk] || {})[d]);
  showToast(valor === null || valor === undefined ? 'Avance quitado: vuelve a tocar en su día' : 'Adelantado: cuando le tocaba por calendario se salta y toca el siguiente');
}
function baremoSetNoHecho(fechaISO, campo, val){
  const no = baremoAdelantoNoData(), mk = fechaISO.slice(0,7), d = Number(fechaISO.slice(8));
  if(val){ if(!no[fechaISO]) no[fechaISO] = {}; no[fechaISO][campo] = true; }
  else if(no[fechaISO]){ delete no[fechaISO][campo]; if(!Object.keys(no[fechaISO]).length) delete no[fechaISO]; }
  invalidatePlan(mk);
  scheduleSave();
  renderCalendar();
  currentMonthKey = mk;
  openDayModal(d, (computePlan()[mk] || {})[d]);
}
function buildBaremoAvance(body, fechaISO, status, onCambio){
  const {body:sb, setResumen} = daySection(body, 'Avanzar temario (baremo)');
  const mk = fechaISO.slice(0,7), d = Number(fechaISO.slice(8));
  const info = (computePlan()[mk] || {})[d] || {};
  const ad = info.adelanto || {};
  const sel = (state.baremoAdelanto || {})[fechaISO] || {};
  const noMap = (state.baremoAdelantoNo || {})[fechaISO] || {};
  const tiene = (c)=> sel[c] !== undefined && sel[c] !== null && sel[c] !== '';
  const partes = [];
  BAREMO_SLOTS.forEach(sl=>{ if(tiene(sl.campo)) partes.push(sl.corto(Number(sel[sl.campo]))+(noMap[sl.campo] ? ' ✗' : '')); });
  setResumen(partes.length ? partes.join(' · ') : 'nada adelantado');
  const intro = document.createElement('div'); intro.className = 'tick-help'; intro.style.marginBottom = '10px';
  intro.textContent = 'Adelanta algo de lo que viene. Cuenta como estudiado hoy y, cuando le tocaba por calendario, se salta y toca el siguiente. Antes de confirmar verás cómo quedan los días siguientes.';
  sb.appendChild(intro);
  if(status !== 'BAREMO' && partes.length){
    const w = document.createElement('div'); w.className = 'day-warn';
    w.textContent = 'Este día ya no es de baremo, así que el avance no cuenta para el calendario. Quítalo o vuelve a poner el día como Baremo.';
    sb.appendChild(w);
  }
  const selectorOpciones = (campo, primera)=>{
    const opts = baremoOpcionesAvance(fechaISO, campo);
    const s2 = document.createElement('select'); s2.className = 'status-select'; s2.style.cssText = 'width:auto;max-width:100%;';
    s2.setAttribute('aria-label', primera);
    const o0 = document.createElement('option'); o0.value = ''; o0.textContent = primera; s2.appendChild(o0);
    opts.forEach(o=>{ const op = document.createElement('option'); op.value = String(o.v); op.textContent = o.txt; s2.appendChild(op); });
    return {s2, n:opts.length};
  };
  const hacerControles = (card, campo, etqActual)=>{
    const nota = document.createElement('textarea'); nota.className = 'note-inline baremo-nota'; nota.rows = 2; nota.maxLength = 3000;
    nota.placeholder = 'Notas de lo que has adelantado (dudas, qué te ha costado…)'; nota.setAttribute('aria-label', 'Notas del avance');
    nota.value = ((baremoAvanceNotas()[fechaISO] || {})[campo]) || '';
    const guardaNota = ()=>{
      const an = baremoAvanceNotas(); const t = nota.value;
      if(t.trim()){ if(!an[fechaISO]) an[fechaISO] = {}; an[fechaISO][campo] = t; }
      else if(an[fechaISO]){ delete an[fechaISO][campo]; if(!Object.keys(an[fechaISO]).length) delete an[fechaISO]; }
      scheduleSave();
    };
    nota.oninput = guardaNota; nota.onblur = ()=>{ guardaNota(); if(onCambio) onCambio(); };
    card.appendChild(nota);
    // NO completado: si lo marcas, esto NO consume su turno y volverá a tocar en su día.
    const lab = document.createElement('label'); lab.className = 'bm-no';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.className = 'day-tick'; cb.checked = !!noMap[campo];
    cb.onchange = ()=> baremoSetNoHecho(fechaISO, campo, cb.checked);
    lab.appendChild(cb); lab.appendChild(document.createTextNode(' NO lo he completado (volverá a tocar en su día)'));
    card.appendChild(lab);
    const ctl = document.createElement('div'); ctl.className = 'bm-ctl';
    const {s2, n} = selectorOpciones(campo, etqActual+' ▾ cambiar…');
    s2.onchange = ()=>{ if(s2.value !== '') mostrarPanelAvance(card, fechaISO, campo, Number(s2.value), s2); };
    if(n) ctl.appendChild(s2);
    const del = document.createElement('button'); del.type = 'button'; del.className = 'btn small ghost'; del.textContent = '✕ Quitar avance';
    del.onclick = ()=> baremoSetAdelanto(fechaISO, campo, null);
    ctl.appendChild(del); card.appendChild(ctl);
  };
  const hacerSelector = (campo, ph)=>{
    const wrap = document.createElement('div'); wrap.className = 'bm-slot bm-slot-vacio';
    const {s2, n} = selectorOpciones(campo, ph);
    if(!n){ wrap.textContent = ph.replace('＋ Adelantar', 'No quedan por delante')+' (no hay nada más en el calendario).'; return wrap; }
    s2.onchange = ()=>{ if(s2.value !== '') mostrarPanelAvance(wrap, fechaISO, campo, Number(s2.value), s2); };
    wrap.appendChild(s2);
    return wrap;
  };
  const sinEfecto = (campo, txt)=>{
    const card = document.createElement('div'); card.className = 'bm-slot';
    card.textContent = txt+' (sin efecto) ';
    const del = document.createElement('button'); del.type = 'button'; del.className = 'btn small ghost'; del.textContent = '✕ Quitar';
    del.onclick = ()=> baremoSetAdelanto(fechaISO, campo, null); card.appendChild(del);
    return card;
  };
  BAREMO_SLOTS.forEach(sl=>{
    const campo = sl.campo, res = ad[campo];
    if(campo === 'psico'){
      const h = document.createElement('div'); h.className = 'baremo-form-title'; h.style.marginTop = '12px';
      h.textContent = 'Exámenes oficiales'; sb.appendChild(h);
    }
    if(!tiene(campo)){ sb.appendChild(hacerSelector(campo, sl.ph)); return; }
    if(!res){ sb.appendChild(sinEfecto(campo, sl.corto(Number(sel[campo])))); return; }
    if(campo === 'bloque'){
      const card = document.createElement('div'); card.className = 'bm-slot modal-row '+(res.tipo==='grave' ? 'mr-grave' : 'mr-mgrave')+' bc-'+res.color;
      const head = document.createElement('div');
      head.innerHTML = '<span class="tag '+(res.tipo==='grave' ? 'tag-grave' : 'tag-mgrave')+'">BLOQUE '+res.n+'</span><span class="colorpill '+res.color+'">'+res.color+'</span>';
      card.appendChild(head);
      res.temasDelDia.forEach(t=>{
        const line = document.createElement('div'); line.className = 'modal-tema-line tc-'+(t.color || res.color);
        const txt = document.createElement('span'); txt.className = 'tema-line-txt';
        txt.textContent = '• '+(t.clase ? t.clase : t.nombre)+(t.clase ? ' ('+t.nombre+')' : '');
        line.appendChild(txt);
        line.appendChild(tiempoMini((state.tiempos.temas || {})[t.key], v=>setTiempoTema(t.key, v), t.clase ? t.clase : t.nombre, 'tema|'+t.key));
        line.appendChild(buildQuickVueltaControl(t.key, GROUP_MAX_NOTA.Bloques, fechaISO));
        card.appendChild(line);
      });
      hacerControles(card, 'bloque', 'Bloque '+res.n+' · '+res.color.toUpperCase());
      sb.appendChild(card); return;
    }
    const card = document.createElement('div'); card.className = 'bm-slot';
    if(campo === 'leve'){
      addModalRow(card, 'tag-leve', 'LEVE', 'Leve '+res.num+' — '+(res.info.clase ? res.info.clase : res.info.nombre)+(res.info.clase ? ' ('+res.info.nombre+')' : ''), null, {key:res.info.key, maxNota:GROUP_MAX_NOTA.Leves}, fechaISO, null);
      hacerControles(card, 'leve', 'Leve '+res.num);
    } else if(campo === 'ingles'){
      addModalRow(card, 'tag-ing', 'INGLÉS', 'Tema '+res.num+' / '+INGLES_TOTAL, null, {key:'ingles-'+res.num, maxNota:GROUP_MAX_NOTA['Inglés']}, fechaISO, null);
      hacerControles(card, 'ingles', 'Inglés tema '+res.num);
    } else if(campo === 'psico'){
      addModalRow(card, 'tag-psico', 'EXAMEN PSICOTÉCNICO', res.nombre, null, {key:'psico-'+res.idx, maxNota:GROUP_MAX_NOTA['Psicotécnicos']}, fechaISO, null);
      hacerControles(card, 'psico', 'Psicotécnico '+(res.idx+1));
    } else if(campo === 'iexam'){
      addModalRow(card, 'tag-iexam', 'EXAMEN INGLÉS', res.nombre, null, {key:'iexam-'+res.idx, maxNota:GROUP_MAX_NOTA['Examen inglés']}, fechaISO, null);
      hacerControles(card, 'iexam', 'Examen inglés '+(res.idx+1));
    } else {
      addModalRow(card, 'tag-oexam', 'EXAMEN ORTOGRAFÍA', res.nombre, null, {key:'oexam-'+res.idx}, fechaISO, null);
      hacerControles(card, 'oexam', 'Examen ortografía '+(res.idx+1));
    }
    sb.appendChild(card);
  });
}
// ---- Repaso extra ----
const BAREMO_REPASO_TAG = {con:'CON', ing:'ING', iex:'EXA ING', psi:'PSICO', pse:'PSICO ESP.', orto:'ORTO-GRAMA'};
function baremoKeysBloque(n){
  const out = [];
  ((BLOCKS[n] && BLOCKS[n].temas) || []).forEach((t,i)=>{
    if(t.type==='armas_explosivos') out.push('b'+n+'-'+i+'-armas', 'b'+n+'-'+i+'-explosivos'); else out.push('b'+n+'-'+i);
  });
  return out;
}
function baremoKeysLeve(i){ const t = LEVES[i]; return t.type==='l39_l40' ? ['leve-'+i+'-l39', 'leve-'+i+'-l40'] : ['leve-'+i]; }
function baremoKeysTemaNum(num){
  const tag = 'TEMA '+num, out = [];
  Object.keys(BLOCKS).forEach(n=>{
    (BLOCKS[n].temas || []).forEach((t,i)=>{
      if(temaNumFromClase(t.clase) !== tag) return;
      if(t.type==='armas_explosivos') out.push('b'+n+'-'+i+'-armas', 'b'+n+'-'+i+'-explosivos'); else out.push('b'+n+'-'+i);
    });
  });
  LEVES.forEach((t,i)=>{ if(temaNumFromClase(t.clase) === tag) baremoKeysLeve(i).forEach(k=> out.push(k)); });
  return out;
}
// Subtemas de un bloque = sus temas internos (cada uno con su clave propia, así el repaso cuenta solo para ese tema).
function baremoSubsBloque(n){
  const out = [];
  ((BLOCKS[n] && BLOCKS[n].temas) || []).forEach((t,i)=>{
    const c = t.clase ? t.clase+' — ' : '';
    if(t.type==='armas_explosivos'){
      out.push({txt:c+t.armas, keys:['b'+n+'-'+i+'-armas']}, {txt:c+t.explosivos, keys:['b'+n+'-'+i+'-explosivos']});
    } else out.push({txt:c+t.nombre, keys:['b'+n+'-'+i]});
  });
  return out;
}
function baremoOpcionesSub(it){ return (it && it.subs) ? it.subs : []; }
function baremoRepasoOpciones(){
  const g = [];
  // Temario general: sus subtemas son texto (no tienen clave propia) → el repaso cuenta para todo el tema.
  g.push({grupo:'Conocimientos · Temas', tipo:'con', items:TEMARIO_GENERAL.map(t=>({ref:'Tema '+t.num+' · '+t.titulo, keys:[], todoTxt:'Sin concretar subtema (solo se apunta, no marca temas)', subs:(t.subtemas || []).map(x=>({txt:x}))}))});
  g.push({grupo:'Conocimientos · Bloques', tipo:'con', items:Object.keys(BLOCKS).map(Number).sort((a,b)=>a-b).map(n=>({ref:'Bloque '+n+' ('+(bqFamilia(n)==='g' ? 'grave' : 'menos grave')+')', keys:baremoKeysBloque(n), todoTxt:'Todo el bloque (todos sus temas)', subs:baremoSubsBloque(n)}))});
  g.push({grupo:'Conocimientos · Leves', tipo:'con', items:LEVES.map((it,i)=>({ref:'Leve '+(i+1)+' · '+baremoLeveEtq(i), keys:baremoKeysLeve(i), todoTxt:'Todo el leve (las dos normas)',
    subs: it.type==='l39_l40' ? [{txt:it.l39, keys:['leve-'+i+'-l39']}, {txt:it.l40, keys:['leve-'+i+'-l40']}] : []}))});
  const ing = []; for(let i=1; i<=INGLES_TOTAL; i++) ing.push({ref:'Tema '+i, keys:['ingles-'+i]});
  g.push({grupo:'Inglés · Temas', tipo:'ing', items:ing});
  g.push({grupo:'Inglés · Exámenes', tipo:'iex', items:INGLES_EXAMS.map((n,i)=>({ref:n, keys:['iexam-'+i]}))});
  g.push({grupo:'Psicotécnicos · Exámenes', tipo:'psi', items:PSICO_ITEMS.map((n,i)=>({ref:n, keys:['psico-'+i]}))});
  g.push({grupo:'Psicotécnicos · Especiales', tipo:'pse', items:PSICO_ESPECIALES.map(n=>({ref:n, keys:[]}))});
  return g;
}
// Convierte una clave de tema (b3-2, leve-4-l39, ingles-7, psico-3, iexam-5) en un repaso listo para añadir.
function baremoEntradaDeKey(key){
  let m;
  if((m = /^b(\d+)-(\d+)(?:-(armas|explosivos))?$/.exec(key))){
    const n = Number(m[1]), i = Number(m[2]);
    const t = BLOCKS[n] && BLOCKS[n].temas[i];
    if(!t) return null;
    const nom = m[3] ? t[m[3]] : t.nombre;
    return {tipo:'con', ref:'Bloque '+n+' ('+(bqFamilia(n)==='g' ? 'grave' : 'menos grave')+')', sub:(t.clase ? t.clase+' — ' : '')+nom, keys:[key]};
  }
  if((m = /^leve-(\d+)(?:-(l39|l40))?$/.exec(key))){
    const i = Number(m[1]), it = LEVES[i];
    if(!it) return null;
    return {tipo:'con', ref:'Leve '+(i+1)+' · '+baremoLeveEtq(i), sub:m[2] ? it[m[2]] : '', keys:[key]};
  }
  if((m = /^ingles-(\d+)$/.exec(key))) return {tipo:'ing', ref:'Tema '+m[1], sub:'', keys:[key]};
  if((m = /^psico-(\d+)$/.exec(key))){ const nm = PSICO_ITEMS[Number(m[1])]; return nm ? {tipo:'psi', ref:nm, sub:'', keys:[key]} : null; }
  if((m = /^iexam-(\d+)$/.exec(key))){ const nm = INGLES_EXAMS[Number(m[1])]; return nm ? {tipo:'iex', ref:nm, sub:'', keys:[key]} : null; }
  return null;
}
// «7,5» / «17/20» / «80 %» → fracción 0..1 (un número suelto se lee sobre la nota máxima del tema). null si no se entiende.
function baremoNotaAFraccion(txt, max){
  const t = String(txt || '').trim().toLowerCase().replace(',', '.');
  let m;
  if((m = /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(t))) return Number(m[2]) > 0 ? Math.min(1, Number(m[1]) / Number(m[2])) : null;
  if((m = /^(\d+(?:\.\d+)?)\s*%$/.exec(t))) return Math.min(1, Number(m[1]) / 100);
  if((m = /^(\d+(?:\.\d+)?)$/.exec(t)) && max > 0){ const v = Number(m[1]); return v <= max ? v / max : null; }
  return null;
}
// Última nota de repaso (hecho, hasta hoy) por clave, solo en repasos de UN tema concreto (1 clave).
function baremoNotasRepasoPorKey(){
  const hoy = hoyLocalISO(), out = {};
  Object.keys(state.baremoRepaso || {}).sort().forEach(f=>{
    if(f > hoy) return;
    (state.baremoRepaso[f] || []).forEach(e=>{
      if(e.hecho === false || !e.nota || !Array.isArray(e.keys) || e.keys.length !== 1) return;
      out[e.keys[0]] = {fecha:f, txt:e.nota};
    });
  });
  return out;
}
// Fallos de simulacro todavía vigentes: sin un repaso hecho posterior de ese tema.
function baremoFallosVigentes(){
  const hoy = hoyLocalISO(), ult = {};
  (state.simFallos || []).forEach(f=>{ f.keys.forEach(k=>{ if(!ult[k] || f.fecha > ult[k].fecha) ult[k] = {key:k, fecha:f.fecha, nombre:f.nombre}; }); });
  const rep = baremoRepasoUltimas(hoy);
  return Object.keys(ult).filter(k=> !(rep[k] && rep[k] >= ult[k].fecha)).map(k=> ult[k]);
}
// Todas las claves de tema que se pueden marcar como falladas, agrupadas.
function baremoClavesFallables(){
  const g = [];
  Object.keys(BLOCKS).map(Number).sort((a,b)=>a-b).forEach(n=>{
    const items = [];
    (BLOCKS[n].temas || []).forEach((t,i)=>{
      const ks = t.type==='armas_explosivos' ? ['b'+n+'-'+i+'-armas', 'b'+n+'-'+i+'-explosivos'] : ['b'+n+'-'+i];
      ks.forEach(k=>{ const e = baremoEntradaDeKey(k); if(e) items.push({key:k, txt:e.sub}); });
    });
    g.push({grupo:'Bloque '+n+' ('+(bqFamilia(n)==='g' ? 'grave' : 'menos grave')+')', items});
  });
  const lev = []; LEVES.forEach((it,i)=>{ baremoKeysLeve(i).forEach(k=>{ const e = baremoEntradaDeKey(k); if(e) lev.push({key:k, txt:'Leve '+(i+1)+' · '+(e.sub || baremoLeveEtq(i))}); }); });
  g.push({grupo:'Leves', items:lev});
  const ing = []; for(let i=1; i<=INGLES_TOTAL; i++) ing.push({key:'ingles-'+i, txt:'Tema '+i});
  g.push({grupo:'Inglés', items:ing});
  g.push({grupo:'Psicotécnicos', items:PSICO_ITEMS.map((n,i)=>({key:'psico-'+i, txt:n}))});
  return g;
}
function baremoEtiquetaClave(key){ const e = baremoEntradaDeKey(key); return e ? (e.sub ? e.ref+' › '+e.sub : e.ref) : key; }
// Siguiente día de baremo desde una fecha (incluida).
function siguienteDiaBaremo(desdeISO){
  const plan = computePlan(), keys = sortedMonthKeys();
  for(let i=0; i<keys.length; i++){
    const mk = keys[i];
    if(mk < desdeISO.slice(0,7)) continue;
    const n = daysInMonth(Number(mk.slice(0,4)), Number(mk.slice(5)));
    for(let dd=1; dd<=n; dd++){
      const iso = mk+'-'+pad2(dd);
      if(iso < desdeISO) continue;
      const e = (plan[mk] || {})[dd];
      if(e && e.status === 'BAREMO') return iso;
    }
  }
  return null;
}
// Repasos pendientes (planificados, aún sin hacer) hasta una fecha, de más antiguo a más nuevo.
function baremoPendientes(hastaISO){
  const out = [];
  Object.keys(state.baremoRepaso || {}).sort().forEach(f=>{
    if(f > hastaISO) return;
    (state.baremoRepaso[f] || []).forEach(e=>{ if(e.hecho === false) out.push({fecha:f, e}); });
  });
  return out;
}
function baremoPendientesHomeHtml(){
  const l = baremoPendientes(hoyLocalISO());
  if(!l.length) return '';
  const esc = t=> String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;');
  const filas = l.slice(0, 5).map(x=>'<li>'+esc((BAREMO_REPASO_TAG[x.e.tipo] || 'REPASO')+' · '+x.e.ref+(x.e.sub ? ' › '+x.e.sub : ''))+(x.fecha < hoyLocalISO() ? ' <span style="color:var(--muted)">('+fechaCortaBq(x.fecha)+')</span>' : '')+'</li>').join('');
  return '<div class="home-card-note" style="margin-top:8px;"><b>⏳ Repasos extra pendientes ('+l.length+')</b></div><ul class="home-today-list">'+filas+(l.length > 5 ? '<li>…y '+(l.length-5)+' más</li>' : '')+'</ul>';
}
// Repasos extra de baremo que tocan una clave de tema (para «Temario y notas»).
function baremoRepasosDeKey(key){
  const out = [], hoy = hoyLocalISO();
  Object.keys(state.baremoRepaso || {}).sort().forEach(f=>{
    if(f > hoy) return;
    (state.baremoRepaso[f] || []).forEach(e=>{ if(e.hecho !== false && Array.isArray(e.keys) && e.keys.indexOf(key) >= 0) out.push({fecha:f, nota:e.nota || '', texto:e.texto || ''}); });
  });
  return out;
}
function baremoRepasoLineaEl(key){
  const l = baremoRepasosDeKey(key);
  if(!l.length) return null;
  const ult = l[l.length-1];
  const el = document.createElement('div'); el.className = 'baremo-rep-line';
  el.textContent = '🔁 Repasado en baremo '+l.length+(l.length===1 ? ' vez' : ' veces')+' · último '+fechaCortaBq(ult.fecha)+(ult.nota ? ' · '+ult.nota : '');
  el.title = l.map(x=> fechaCortaBq(x.fecha)+(x.nota ? ' · '+x.nota : '')+(x.texto ? ' — '+x.texto : '')).join('\n');
  return el;
}
// Último día repasado (≤ hoy) por clave: «Repaso de flojos» lo cuenta como visto.
function baremoRepasoUltimas(hoy){
  const ult = {};
  Object.keys(state.baremoRepaso || {}).sort().forEach(f=>{
    if(f > hoy) return;
    (state.baremoRepaso[f] || []).forEach(e=>{ if(e.hecho === false) return; (e.keys || []).forEach(k=>{ if(!ult[k] || f > ult[k]) ult[k] = f; }); });
  });
  return ult;
}
// Sugerencias de qué repasar: fallos de simulacro vigentes, notas bajas y temas sin ver hace tiempo (de «Repaso de flojos»).
function baremoSugerencias(fechaISO, max){
  const r = computeFlojos();
  const out = [], vistos = new Set();
  const yaPuestos = new Set();
  baremoRepasoDia(fechaISO).forEach(e=> (e.keys || []).forEach(k=> yaPuestos.add(k)));
  baremoPendientes('9999-12-31').forEach(x=> (x.e.keys || []).forEach(k=> yaPuestos.add(k)));
  const add = (key, motivo)=>{
    if(vistos.has(key) || yaPuestos.has(key)) return;
    const ent = baremoEntradaDeKey(key);
    if(!ent) return;
    vistos.add(key); out.push(Object.assign({key, motivo}, ent));
  };
  (r.fallos || []).forEach(x=> add(x.key, '❌ fallado en simulacro ('+fechaCortaBq(x.fechaFallo)+')'));
  r.bajas.forEach(x=> add(x.key, '🔻 nota '+x.nota+'/'+x.max));
  r.viejos.forEach(x=> add(x.key, '⏳ '+x.hace+' días sin verlo'));
  return out.slice(0, max);
}
// Formulario: marcar qué temas fallaste en un simulacro (entran en «Repaso de flojos» y en las sugerencias).
function buildFormFallosSimulacro(onDone){
  const box = document.createElement('div'); box.className = 'baremo-form';
  const t = document.createElement('div'); t.className = 'baremo-form-title'; t.textContent = 'Fallos de un simulacro'; box.appendChild(t);
  const nom = document.createElement('input'); nom.type = 'text'; nom.className = 'baremo-in'; nom.maxLength = 80;
  nom.placeholder = 'Nombre del simulacro (opcional)'; nom.setAttribute('aria-label', 'Nombre del simulacro'); box.appendChild(nom);
  const fec = document.createElement('input'); fec.type = 'date'; fec.className = 'baremo-in'; fec.value = hoyLocalISO();
  fec.setAttribute('aria-label', 'Fecha del simulacro'); box.appendChild(fec);
  const sel = document.createElement('select'); sel.multiple = true; sel.size = 8; sel.className = 'status-select'; sel.style.cssText = 'width:100%;margin:6px 0;';
  sel.setAttribute('aria-label', 'Temas fallados (marca varios)');
  baremoClavesFallables().forEach(gr=>{
    if(!gr.items.length) return;
    const og = document.createElement('optgroup'); og.label = gr.grupo;
    gr.items.forEach(it=>{ const op = document.createElement('option'); op.value = it.key; op.textContent = it.txt; og.appendChild(op); });
    sel.appendChild(og);
  });
  box.appendChild(sel);
  const msg = document.createElement('div'); msg.className = 'baremo-msg'; msg.setAttribute('role', 'status');
  const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'btn small'; ok.textContent = '＋ Guardar fallos';
  ok.onclick = ()=>{
    const keys = Array.from(sel.options).filter(o=> o.selected).map(o=> o.value);
    if(!keys.length){ msg.textContent = 'Marca al menos un tema fallado (en el móvil, mantén pulsado para elegir varios).'; return; }
    if(!/^\d{4}-\d{2}-\d{2}$/.test(fec.value)){ msg.textContent = 'Pon la fecha del simulacro.'; return; }
    state.simFallos.push({id: baremoNuevoId(), fecha: fec.value, nombre: nom.value.trim(), keys});
    scheduleSave(); showToast(keys.length+(keys.length===1 ? ' tema fallado guardado' : ' temas fallados guardados'));
    if(onDone) onDone();
  };
  box.appendChild(ok); box.appendChild(msg);
  const reg = (state.simFallos || []).slice().sort((a,b)=> a.fecha < b.fecha ? 1 : -1).slice(0, 6);
  if(reg.length){
    const h = document.createElement('div'); h.className = 'baremo-form-title'; h.style.marginTop = '10px'; h.textContent = 'Registrados'; box.appendChild(h);
    reg.forEach(f=>{
      const row = document.createElement('div'); row.className = 'baremo-item-top'; row.style.marginTop = '4px';
      const tx = document.createElement('span'); tx.style.cssText = 'flex:1;min-width:0;font-size:12px;overflow-wrap:anywhere;';
      tx.textContent = fechaCortaBq(f.fecha)+(f.nombre ? ' · '+f.nombre : '')+' · '+f.keys.length+(f.keys.length===1 ? ' tema' : ' temas');
      tx.title = f.keys.map(baremoEtiquetaClave).join('\n');
      const del = document.createElement('button'); del.type = 'button'; del.className = 'btn small ghost'; del.textContent = '✕';
      del.setAttribute('aria-label', 'Quitar este registro de fallos');
      del.onclick = ()=>{ state.simFallos = state.simFallos.filter(x=> x.id !== f.id); scheduleSave(); if(onDone) onDone(); };
      row.appendChild(tx); row.appendChild(del); box.appendChild(row);
    });
  }
  return box;
}
function buildBaremoRepaso(body, fechaISO, onCambio){
  const {body:sb, setResumen} = daySection(body, 'Repaso extra (baremo)');
  const hoy = hoyLocalISO();
  const intro = document.createElement('div'); intro.className = 'tick-help'; intro.style.marginBottom = '10px';
  intro.textContent = 'Apunta lo que repasas de más (no mueve el calendario). Puedes dejarlo como pendiente y marcarlo «Hecho» cuando lo hagas; lo hecho cuenta en «Repaso de flojos» y se ve en cada tema de «Temario y notas».';
  sb.appendChild(intro);
  const top = document.createElement('div'); sb.appendChild(top);
  const host = document.createElement('div'); sb.appendChild(host);
  let modoVarios = false, verFallos = false;
  const resumen = ()=>{
    const l = baremoRepasoDia(fechaISO), p = l.filter(e=> e.hecho === false).length, h = l.length - p;
    setResumen(l.length ? [h ? h+(h===1 ? ' hecho' : ' hechos') : '', p ? p+(p===1 ? ' pendiente' : ' pendientes') : ''].filter(Boolean).join(' · ') : 'ninguno');
  };
  const guardarLista = (l)=>{ const r = baremoRepasoData(); if(l.length) r[fechaISO] = l; else delete r[fechaISO]; };
  const refrescar = ()=>{ scheduleSave(); pintar(); if(onCambio) onCambio(); };
  const nuevoRep = (o)=> Object.assign({id: baremoNuevoId(), sub:'', keys:[], nota:'', texto:'', hecho:true}, o);
  const borrar = (id)=>{ guardarLista(baremoRepasoDia(fechaISO).filter(e=> e.id !== id)); refrescar(); };
  const ultimoDia = ()=>{ const r = baremoRepasoData(); return Object.keys(r).filter(f=> f < fechaISO && r[f].length).sort().pop() || null; };
  const filaTxt = (e)=> (BAREMO_REPASO_TAG[e.tipo] || 'REPASO')+' · '+e.ref+(e.sub ? ' › '+e.sub : '');
  const bloqueTop = (titulo)=>{
    const d = document.createElement('div'); d.className = 'bm-sug';
    const h = document.createElement('div'); h.className = 'baremo-form-title'; h.textContent = titulo; d.appendChild(h);
    top.appendChild(d); return d;
  };
  const filaAccion = (cont, txt, botones)=>{
    const row = document.createElement('div'); row.className = 'baremo-item-top'; row.style.marginTop = '4px';
    const tx = document.createElement('span'); tx.style.cssText = 'flex:1;min-width:0;font-size:12px;overflow-wrap:anywhere;'; tx.textContent = txt;
    row.appendChild(tx);
    botones.forEach(([lab, fn, ghost, aria])=>{
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small'+(ghost ? ' ghost' : ''); b.textContent = lab;
      if(aria) b.setAttribute('aria-label', aria);
      b.onclick = fn; row.appendChild(b);
    });
    cont.appendChild(row);
  };
  function pintarTop(){
    top.innerHTML = '';
    // 1) Pendientes de días anteriores: pasan solos al siguiente día de baremo.
    if(fechaISO >= hoy && fechaISO === siguienteDiaBaremo(hoy)){
      const previos = baremoPendientes(fechaISO).filter(x=> x.fecha < fechaISO);
      if(previos.length){
        const d = bloqueTop('⏳ Pendientes de días anteriores ('+previos.length+')');
        previos.forEach(x=>{
          filaAccion(d, fechaCortaBq(x.fecha)+' · '+filaTxt(x.e), [
            ['Traer a este día', ()=>{
              const o = baremoRepasoData();
              o[x.fecha] = (o[x.fecha] || []).filter(q=> q.id !== x.e.id); if(!o[x.fecha].length) delete o[x.fecha];
              guardarLista(baremoRepasoDia(fechaISO).concat([x.e])); refrescar();
            }, false],
            ['✓ Ya lo hice', ()=>{ x.e.hecho = true; refrescar(); }, true]
          ]);
        });
      }
    }
    // 2) Qué repasar: sugerencias a partir de flojos y fallos de simulacro.
    if(fechaISO >= hoy){
      const sug = baremoSugerencias(fechaISO, 5);
      const d = bloqueTop('Qué repasar (sugerido)');
      if(!sug.length){
        const v = document.createElement('div'); v.className = 'ag-empty'; v.textContent = 'Nada flojo ahora mismo: sin notas bajas, fallos de simulacro ni temas olvidados.'; d.appendChild(v);
      }
      sug.forEach(x=>{
        filaAccion(d, x.motivo+' · '+filaTxt(x), [['＋ Planificar', ()=>{
          guardarLista(baremoRepasoDia(fechaISO).concat([nuevoRep({tipo:x.tipo, ref:x.ref, sub:x.sub, keys:x.keys.slice(), hecho:false})]));
          refrescar(); showToast('Planificado como pendiente: márcalo «Hecho» cuando lo repases');
        }, false, 'Añadir como repaso pendiente']]);
      });
      const bf = document.createElement('button'); bf.type = 'button'; bf.className = 'day-mini-btn'; bf.style.marginTop = '6px';
      bf.textContent = verFallos ? '▾ Fallos de simulacro' : '＋ Registrar fallos de un simulacro';
      bf.onclick = ()=>{ verFallos = !verFallos; pintarTop(); };
      d.appendChild(bf);
      if(verFallos) d.appendChild(buildFormFallosSimulacro(()=>{ pintar(); }));
    }
  }
  function pintar(){
    host.innerHTML = ''; resumen(); pintarTop();
    const lista = baremoRepasoDia(fechaISO);
    if(!lista.length){ const v = document.createElement('div'); v.className = 'ag-empty'; v.textContent = 'Todavía no has apuntado ningún repaso este día.'; host.appendChild(v); }
    lista.forEach(e=>{
      const card = document.createElement('div'); card.className = 'baremo-item'+(e.hecho === false ? ' baremo-item-pend' : '');
      const top2 = document.createElement('div'); top2.className = 'baremo-item-top';
      const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = (e.hecho === false ? '⏳ ' : '')+(BAREMO_REPASO_TAG[e.tipo] || 'REPASO');
      const tx = document.createElement('span'); tx.style.cssText = 'flex:1;min-width:0;font-size:13px;overflow-wrap:anywhere;'; tx.textContent = e.ref+(e.sub ? ' › '+e.sub : '');
      const del = document.createElement('button'); del.type = 'button'; del.className = 'btn small ghost'; del.textContent = '✕';
      del.title = 'Quitar este repaso'; del.setAttribute('aria-label', 'Quitar repaso extra'); del.onclick = ()=> borrar(e.id);
      top2.appendChild(tag); top2.appendChild(tx); top2.appendChild(del);
      const lab = document.createElement('label'); lab.className = 'bm-no';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.className = 'day-tick'; cb.checked = e.hecho !== false;
      cb.onchange = ()=>{ e.hecho = cb.checked; refrescar(); };
      lab.appendChild(cb); lab.appendChild(document.createTextNode(' Hecho'));
      const res = document.createElement('input'); res.type = 'text'; res.className = 'baremo-in'; res.maxLength = 30;
      res.placeholder = 'Nota / resultado (ej. 7,5 · 17/20 · 80 %)'; res.value = e.nota || ''; res.setAttribute('aria-label', 'Nota o resultado del repaso');
      res.oninput = ()=>{ e.nota = res.value; scheduleSave(); };
      res.onblur = ()=>{ e.nota = res.value; scheduleSave(); if(onCambio) onCambio(); };
      const nota = document.createElement('textarea'); nota.className = 'note-inline baremo-nota'; nota.rows = 2; nota.maxLength = 3000;
      nota.placeholder = 'Comentario (opcional)…'; nota.value = e.texto || ''; nota.setAttribute('aria-label', 'Comentario del repaso');
      nota.oninput = ()=>{ e.texto = nota.value; scheduleSave(); };
      nota.onblur = ()=>{ e.texto = nota.value; scheduleSave(); if(onCambio) onCambio(); };
      card.appendChild(top2); card.appendChild(lab); card.appendChild(res); card.appendChild(nota); host.appendChild(card);
    });
    const form = document.createElement('div'); form.className = 'baremo-form';
    const ft = document.createElement('div'); ft.className = 'baremo-form-title'; ft.textContent = 'Añadir repaso'; form.appendChild(ft);
    // Atajos: repetir los del último día con repasos y elegir varios a la vez.
    const atajos = document.createElement('div'); atajos.className = 'baremo-chips';
    const uf = ultimoDia();
    if(uf){
      const rep = document.createElement('button'); rep.type = 'button'; rep.className = 'day-mini-btn';
      rep.textContent = '↻ Repetir los del '+fechaCortaBq(uf)+' ('+baremoRepasoDia(uf).length+')';
      rep.onclick = ()=>{
        const ya = baremoRepasoDia(fechaISO).map(e=> e.tipo+'|'+e.ref+'|'+(e.sub || ''));
        const nuevos = baremoRepasoDia(uf).filter(e=> ya.indexOf(e.tipo+'|'+e.ref+'|'+(e.sub || '')) < 0).map(e=> nuevoRep({tipo:e.tipo, ref:e.ref, sub:e.sub || '', keys:(e.keys || []).slice(), hecho:false}));
        if(!nuevos.length){ showToast('Ya tienes esos repasos apuntados hoy'); return; }
        guardarLista(baremoRepasoDia(fechaISO).concat(nuevos));
        refrescar();
        showToast(nuevos.length+(nuevos.length===1 ? ' repaso copiado' : ' repasos copiados')+' como pendientes: márcalos «Hecho» y ponles la nota de hoy');
      };
      atajos.appendChild(rep);
    }
    const vr = document.createElement('button'); vr.type = 'button'; vr.className = 'day-mini-btn';
    vr.textContent = modoVarios ? '☑ Elegir varios (activado)' : '☰ Elegir varios a la vez';
    vr.onclick = ()=>{ modoVarios = !modoVarios; pintar(); };
    atajos.appendChild(vr);
    form.appendChild(atajos);
    const sel = document.createElement('select'); sel.className = 'status-select'; sel.style.cssText = 'width:100%;margin-bottom:6px;'; sel.setAttribute('aria-label', '¿Qué repasas?');
    if(modoVarios){ sel.multiple = true; sel.size = 8; }
    else { const o0 = document.createElement('option'); o0.value = ''; o0.textContent = 'Elige qué repasar…'; sel.appendChild(o0); }
    const plano = [];
    baremoRepasoOpciones().forEach(gr=>{
      const og = document.createElement('optgroup'); og.label = gr.grupo;
      gr.items.forEach(it=>{ const op = document.createElement('option'); op.value = String(plano.length); op.textContent = it.ref; og.appendChild(op); plano.push({tipo:gr.tipo, ref:it.ref, keys:it.keys, todoTxt:it.todoTxt, subs:baremoOpcionesSub(it)}); });
      sel.appendChild(og);
    });
    const oOrto = document.createElement('option'); oOrto.value = 'orto'; oOrto.textContent = '✍️ Ortografía y gramática (lo escribo yo)'; sel.appendChild(oOrto);
    form.appendChild(sel);
    // Segundo desplegable: subtema del tema/bloque/leve elegido (solo con una elección; en «varios» se añade el tema entero).
    const selSub = document.createElement('select'); selSub.className = 'status-select'; selSub.style.cssText = 'width:100%;margin-bottom:6px;display:none;';
    selSub.setAttribute('aria-label', 'Subtema (opcional)');
    form.appendChild(selSub);
    const pintarSubs = ()=>{
      selSub.innerHTML = '';
      const it = (!modoVarios && sel.value !== '' && sel.value !== 'orto') ? plano[Number(sel.value)] : null;
      const subs = it ? it.subs : [];
      if(!subs || !subs.length){ selSub.style.display = 'none'; return; }
      const o0 = document.createElement('option'); o0.value = ''; o0.textContent = (it && it.todoTxt) || 'Todo el tema'; selSub.appendChild(o0);
      subs.forEach((x,i)=>{ const op = document.createElement('option'); op.value = String(i); op.textContent = x.txt; selSub.appendChild(op); });
      selSub.style.display = '';
    };
    const valores = ()=> Array.from(sel.options).filter(o=> o.selected && o.value !== '').map(o=> o.value);
    const ortoIn = document.createElement('input'); ortoIn.type = 'text'; ortoIn.className = 'baremo-in'; ortoIn.maxLength = 200;
    ortoIn.placeholder = '¿Qué de ortografía o gramática repasas? (ej. tilde diacrítica)'; ortoIn.setAttribute('aria-label', 'Tema de ortografía o gramática');
    ortoIn.style.display = 'none'; form.appendChild(ortoIn);
    const resN = document.createElement('input'); resN.type = 'text'; resN.className = 'baremo-in'; resN.maxLength = 30;
    resN.placeholder = 'Nota / resultado (opcional: 7,5 · 17/20 · 80 %)'; resN.setAttribute('aria-label', 'Nota o resultado del repaso nuevo'); form.appendChild(resN);
    const nota = document.createElement('textarea'); nota.className = 'note-inline baremo-nota'; nota.rows = 2; nota.maxLength = 3000;
    nota.placeholder = 'Comentario (opcional)…'; nota.setAttribute('aria-label', 'Comentario del repaso nuevo'); form.appendChild(nota);
    const labP = document.createElement('label'); labP.className = 'bm-no';
    const cbP = document.createElement('input'); cbP.type = 'checkbox'; cbP.className = 'day-tick'; cbP.checked = fechaISO > hoy;
    labP.appendChild(cbP); labP.appendChild(document.createTextNode(' Todavía no lo he hecho (planificado)'));
    form.appendChild(labP);
    const msg = document.createElement('div'); msg.className = 'baremo-msg'; msg.setAttribute('role', 'status');
    sel.onchange = ()=>{ const o = valores().indexOf('orto') >= 0; ortoIn.style.display = o ? '' : 'none'; if(o) ortoIn.focus(); msg.textContent = ''; pintarSubs(); };
    const add = document.createElement('button'); add.type = 'button'; add.className = 'btn small'; add.textContent = modoVarios ? '＋ Añadir los marcados' : '＋ Añadir';
    add.onclick = ()=>{
      const nuevos = [], vs = valores(), hecho = !cbP.checked;
      if(!vs.length){ msg.textContent = 'Elige qué repasar del desplegable.'; return; }
      for(const v of vs){
        if(v === 'orto'){
          if(!ortoIn.value.trim()){ msg.textContent = 'Escribe qué repasas de ortografía o gramática.'; return; }
          nuevos.push(nuevoRep({tipo:'orto', ref: ortoIn.value.trim(), nota: resN.value.trim(), texto: nota.value.trim(), hecho}));
        } else if(plano[Number(v)]){
          const it = plano[Number(v)];
          const sb2 = (!modoVarios && selSub.value !== '' && it.subs && it.subs[Number(selSub.value)]) ? it.subs[Number(selSub.value)] : null;
          nuevos.push(nuevoRep({tipo: it.tipo, ref: it.ref, sub: sb2 ? sb2.txt : '', keys: ((sb2 && sb2.keys) || it.keys || []).slice(0, 80), nota: resN.value.trim(), texto: nota.value.trim(), hecho}));
        }
      }
      if(!nuevos.length){ msg.textContent = 'Elige qué repasar del desplegable.'; return; }
      guardarLista(baremoRepasoDia(fechaISO).concat(nuevos));
      refrescar();
    };
    form.appendChild(add); form.appendChild(msg); host.appendChild(form);
  }
  pintar();
}

function buildDiaBaremo(body, fechaISO, onCambio){
  const {body:sb, setResumen} = daySection(body, 'Estudio de baremo');
  const intro = document.createElement('div'); intro.className = 'tick-help'; intro.style.marginBottom = '10px';
  intro.textContent = 'Día para materias que puntúan en el baremo. No se estudia temario: apunta aquí la materia, un tema concreto o una nota, lo que quieras. Más abajo puedes adelantar temario o apuntar un repaso extra.';
  sb.appendChild(intro);
  const host = document.createElement('div'); sb.appendChild(host);
  let materiaForm = '';
  const resumen = ()=>{ const n = baremoDia(fechaISO).length; setResumen(n ? n+(n===1?' apunte':' apuntes') : 'vacío'); };

  const borrar = (id)=>{
    baremoGuardarDia(fechaISO, baremoDia(fechaISO).filter(e=> e.id !== id));
    scheduleSave(); pintar(); if(onCambio) onCambio();
  };
  const campoTexto = (valor, ph, max, aria)=>{
    const i = document.createElement('input'); i.type = 'text'; i.className = 'baremo-in';
    i.value = valor || ''; i.placeholder = ph; i.maxLength = max; i.setAttribute('aria-label', aria);
    return i;
  };
  const campoNota = (valor, ph, aria)=>{
    const t = document.createElement('textarea'); t.className = 'note-inline baremo-nota';
    t.value = valor || ''; t.placeholder = ph; t.maxLength = 3000; t.rows = 2; t.setAttribute('aria-label', aria);
    return t;
  };

  function pintar(){
    host.innerHTML = '';
    resumen();
    const dl = document.createElement('datalist'); dl.id = 'baremoMateriasDL';
    baremoMaterias().forEach(m=> dl.appendChild(new Option(m)));
    host.appendChild(dl);

    const lista = baremoDia(fechaISO);
    if(!lista.length){
      const v = document.createElement('div'); v.className = 'ag-empty'; v.textContent = 'Todavía no has apuntado nada este día.';
      host.appendChild(v);
    }
    lista.forEach(e=>{
      const card = document.createElement('div'); card.className = 'baremo-item';
      const top = document.createElement('div'); top.className = 'baremo-item-top';
      const mat = campoTexto(e.materia, 'Materia', 80, 'Materia'); mat.classList.add('baremo-mat'); mat.setAttribute('list', 'baremoMateriasDL');
      const del = document.createElement('button'); del.type = 'button'; del.className = 'btn small ghost'; del.textContent = '✕';
      del.title = 'Quitar este apunte'; del.setAttribute('aria-label', 'Quitar apunte de baremo');
      del.onclick = ()=> borrar(e.id);
      top.appendChild(mat); top.appendChild(del);
      const tema = campoTexto(e.tema, 'Tema concreto (opcional)', 160, 'Tema');
      const nota = campoNota(e.nota, 'Nota (opcional)…', 'Nota');
      const guardar = ()=>{ e.materia = mat.value; e.tema = tema.value; e.nota = nota.value; scheduleSave(); };
      const alSalir = ()=>{
        guardar();
        if(!e.materia.trim() && !e.tema.trim() && !e.nota.trim()){ borrar(e.id); return; }
        resumen(); if(onCambio) onCambio();
      };
      [mat, tema, nota].forEach(c=>{ c.oninput = guardar; c.onblur = alSalir; });
      card.appendChild(top); card.appendChild(tema); card.appendChild(nota);
      host.appendChild(card);
    });

    // Formulario para añadir un apunte nuevo
    const form = document.createElement('div'); form.className = 'baremo-form';
    const ft = document.createElement('div'); ft.className = 'baremo-form-title'; ft.textContent = 'Añadir apunte';
    form.appendChild(ft);
    const mat = campoTexto(materiaForm, 'Materia (la que quieras)', 80, 'Materia nueva'); mat.setAttribute('list', 'baremoMateriasDL');
    const tema = campoTexto('', 'Tema concreto (opcional)', 160, 'Tema nuevo');
    const nota = campoNota('', 'Nota (opcional)…', 'Nota nueva');
    const chips = document.createElement('div'); chips.className = 'baremo-chips';
    baremoMaterias().forEach(m=>{
      const b = document.createElement('button'); b.type = 'button'; b.className = 'day-mini-btn'; b.textContent = m;
      b.onclick = ()=>{ mat.value = m; materiaForm = m; tema.focus(); };
      chips.appendChild(b);
    });
    form.appendChild(chips); form.appendChild(mat); form.appendChild(tema); form.appendChild(nota);
    const msg = document.createElement('div'); msg.className = 'baremo-msg'; msg.setAttribute('role', 'status');
    const add = document.createElement('button'); add.type = 'button'; add.className = 'btn small'; add.textContent = '＋ Añadir';
    const anadir = ()=>{
      const e = {id: baremoNuevoId(), materia: mat.value.trim(), tema: tema.value.trim(), nota: nota.value.trim()};
      if(!e.materia && !e.tema && !e.nota){ msg.textContent = 'Escribe al menos la materia, un tema o una nota.'; return; }
      materiaForm = e.materia; // por si vas a apuntar varios temas seguidos de la misma materia
      baremoGuardarDia(fechaISO, baremoDia(fechaISO).concat([e]));
      scheduleSave(); pintar(); if(onCambio) onCambio();
    };
    add.onclick = anadir;
    [mat, tema].forEach(c=> c.onkeydown = (ev)=>{ if(ev.key === 'Enter'){ ev.preventDefault(); anadir(); } });
    mat.oninput = ()=>{ materiaForm = mat.value; msg.textContent = ''; };
    form.appendChild(add); form.appendChild(msg);
    host.appendChild(form);
  }
  pintar();
}

function renderLegend(){
  const el = document.getElementById('legend');
  el.innerHTML = `
    <span><i style="background:var(--red)"></i>Bloque grave</span>
    <span><i style="background:var(--amber)"></i>Bloque menos grave</span>
    <span><i style="background:#D0E0E3"></i>Grupo azul</span>
    <span><i style="background:#EAD1DC"></i>Grupo morado</span>
    <span><i style="background:var(--amber)"></i>Unificado (repaso final)</span>
    <span><i style="background:var(--green)"></i>Leve</span>
    <span><i style="background:var(--blue)"></i>Inglés</span>
    <span><i style="background:#7a5c9c"></i>Examen psicotécnico</span>
    <span><i style="background:#a9531d"></i>Entreno</span>
    <span><i style="background:#6b7368"></i>Orto-grama</span>
  `;
}

// Tablón de notas pendientes del calendario principal: mismo concepto que el tablón de
// "Clases pendientes" de la pestaña Clases, pero para apuntes/cosas sueltas en vez de
// temas concretos. Se cargan aquí de antemano y, al abrir un día del calendario, se pueden
// añadir directamente a las notas de ese día (desapareciendo de este tablón).
function renderNotasPendientes(){
  const host = document.getElementById('notasPendientesHost');
  if(!host) return;
  if(!Array.isArray(state.notasPendientes)) state.notasPendientes = [];
  renderAccordionSection(host, 'notasPendientes', 'Notas pendientes (tablón)', (body)=>{
    const intro = document.createElement('div'); intro.className='sub'; intro.style.marginBottom='12px';
    intro.textContent = 'Apunta aquí cosas sueltas que tengas pendientes (dudas, tareas, recordatorios…) sin saber todavía qué día vas a resolverlas. Al abrir un día del calendario podrás añadir cualquiera de estas notas directamente a ese día, y desaparecerá de aquí.';
    body.appendChild(intro);

    const formHost = document.createElement('div');
    body.appendChild(formHost);

    const listHost = document.createElement('div'); listHost.style.marginTop = '16px';
    body.appendChild(listHost);

    function refreshList(){
      listHost.innerHTML = '';
      const list = state.notasPendientes.slice().sort((a,b)=> (a.disponibleDesde||'').localeCompare(b.disponibleDesde||''));
      if(!list.length){
        const empty = document.createElement('div'); empty.className='clase-multi-empty';
        empty.textContent = 'No tienes ninguna nota pendiente apuntada.';
        listHost.appendChild(empty);
        return;
      }
      const todayISO = hoyLocalISO();
      const chips = document.createElement('div'); chips.className='clase-multi-chips';
      list.forEach(p=>{
        const isFuture = !!(p.disponibleDesde && p.disponibleDesde > todayISO);
        const chip = document.createElement('span'); chip.className='clase-multi-chip'+(isFuture?' future':'');
        let txt = p.texto;
        if(p.disponibleDesde) txt += ' · '+(isFuture ? 'disponible desde ' : 'desde ')+formatFechaEs(p.disponibleDesde);
        chip.appendChild(document.createTextNode(txt));
        const del = document.createElement('button'); del.type='button'; del.textContent='×';
        del.title = 'Quitar de pendientes'; del.setAttribute('aria-label','Quitar de pendientes: '+txt);
        del.onclick = ()=>{
          const i = state.notasPendientes.findIndex(x=>x.id===p.id);
          if(i>-1) state.notasPendientes.splice(i,1);
          scheduleSave();
          refreshList();
        };
        chip.appendChild(del);
        chips.appendChild(chip);
      });
      listHost.appendChild(chips);
    }
    refreshList();

    renderNotaPendienteForm(formHost, refreshList);
  });
}
// Formulario paso a paso (más sencillo que el de las clases, aquí no hay materia ni tema)
// para añadir una nota al tablón de pendientes: "¿Qué quieres apuntar?" → "¿A partir de
// qué fecha estará disponible?" → guardar, con opción de encadenar varias seguidas.
function renderNotaPendienteForm(container, onSaved){
  function clearC(){ container.innerHTML = ''; }
  function addBackBtn(wrap, label, fn){
    const back = document.createElement('button');
    back.type='button'; back.className='clase-quiz-back'; back.textContent = label || '← Atrás';
    back.onclick = fn;
    wrap.appendChild(back);
  }

  function stepTexto(){
    clearC();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const eyebrow = document.createElement('div'); eyebrow.className='clase-quiz-eyebrow'; eyebrow.textContent='Nueva nota pendiente';
    wrap.appendChild(eyebrow);
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿Qué quieres apuntar?';
    wrap.appendChild(q);
    const ta = document.createElement('textarea'); ta.className='note-inline';
    ta.placeholder = 'p. ej. "Preguntar por la revisión del tema 5"';
    wrap.appendChild(ta);
    const nextBtn = document.createElement('button'); nextBtn.type='button'; nextBtn.className='btn'; nextBtn.style.marginTop='10px';
    nextBtn.textContent = 'Continuar';
    nextBtn.onclick = ()=>{
      if(!ta.value.trim()) return;
      stepDisponible(ta.value.trim());
    };
    wrap.appendChild(nextBtn);
    container.appendChild(wrap);
  }

  function stepDisponible(texto){
    clearC();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const eyebrow = document.createElement('div'); eyebrow.className='clase-quiz-eyebrow'; eyebrow.textContent=texto;
    wrap.appendChild(eyebrow);
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿A partir de qué fecha estará disponible?';
    wrap.appendChild(q);
    const hint = document.createElement('div'); hint.className='clase-quiz-or'; hint.textContent='Déjalo en blanco si ya está disponible ahora mismo.';
    wrap.appendChild(hint);
    const dateInp = document.createElement('input'); dateInp.type='date'; dateInp.className='clase-quiz-text-input';
    wrap.appendChild(dateInp);
    const saveBtn = document.createElement('button'); saveBtn.type='button'; saveBtn.className='btn'; saveBtn.style.marginTop='10px';
    saveBtn.textContent = 'Guardar en pendientes';
    saveBtn.onclick = ()=> guardar(texto, dateInp.value || null);
    wrap.appendChild(saveBtn);
    addBackBtn(wrap, '← Atrás', stepTexto);
    container.appendChild(wrap);
  }

  function guardar(texto, disponibleDesde){
    state.notasPendientes.push({
      id: Date.now()+'-'+Math.random(),
      texto,
      disponibleDesde: disponibleDesde || null
    });
    scheduleSave();
    onSaved();
    stepConfirm(texto);
  }

  function stepConfirm(texto){
    clearC();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const confirmBox = document.createElement('div'); confirmBox.className='clase-quiz-confirm';
    const okQ = document.createElement('div'); okQ.className='clase-quiz-question'; okQ.textContent='✓ Añadida a pendientes';
    confirmBox.appendChild(okQ);
    const detail = document.createElement('div'); detail.className='clase-quiz-progress'; detail.textContent = texto;
    confirmBox.appendChild(detail);
    wrap.appendChild(confirmBox);
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿Añadir otra nota pendiente?';
    wrap.appendChild(q);
    const opts = document.createElement('div'); opts.className='clase-quiz-options';
    const yesBtn = document.createElement('button'); yesBtn.type='button'; yesBtn.className='clase-quiz-opt'; yesBtn.textContent='Sí, añadir otra';
    yesBtn.onclick = ()=> stepTexto();
    const noBtn = document.createElement('button'); noBtn.type='button'; noBtn.className='clase-quiz-opt'; noBtn.textContent='No, he terminado';
    noBtn.onclick = ()=> stepTexto();
    opts.appendChild(yesBtn); opts.appendChild(noBtn);
    wrap.appendChild(opts);
    container.appendChild(wrap);
  }

  stepTexto();
}

/* ===================== RENDER: CALENDARIO ===================== */
function renderCalendar(){
  if(typeof calViewMode !== 'undefined' && calViewMode === 'list') renderCalendarList();
  else renderCalendarGrid();
  renderHomeDash();
  renderArrastre();
  // El calendario "todo incluido" es un reflejo de los otros tres: cada vez que cambia
  // alguno, se repinta también (salvo dentro de renderAll, que ya lo pinta él).
  if(!_renderAllEnCurso) renderTodoCalendar();
}
/* Carpeta «Exámenes oficiales» de los días de lunes/miércoles/viernes: agrupa el examen psicotécnico,
   el de inglés y el de ortografía. Devuelve {el, body}: se añade `el` al día y las filas van dentro de `body`.
   En la rejilla del calendario (compact) es una cabecera fija; en lista y modal se puede plegar. */
function carpetaExamenes(compact){
  if(compact){
    const el = document.createElement('div'); el.className = 'exam-folder compact';
    const head = document.createElement('div'); head.className = 'exam-folder-head'; head.textContent = '📁 Exámenes oficiales';
    const body = document.createElement('div'); body.className = 'exam-folder-body';
    el.appendChild(head); el.appendChild(body);
    return {el, body};
  }
  const el = document.createElement('details'); el.className = 'exam-folder'; el.open = true;
  const sm = document.createElement('summary'); sm.className = 'exam-folder-head'; sm.textContent = '📁 Exámenes oficiales';
  const body = document.createElement('div'); body.className = 'exam-folder-body';
  el.appendChild(sm); el.appendChild(body);
  return {el, body};
}
/* Construye el bloque de tareas de un día (bloque, leve, inglés, entreno, psico, orto).
   Se reutiliza tanto en la vista de rejilla como en la vista de lista/agenda. */
function buildTasksBlock(d, info, compact){
  const tasks = document.createElement('div');
  tasks.className = 'cal-tasks';
  const dticks = info.ticks || {};
  const bloqueTxt = 'B'+info.bloque+' · '+info.color.toUpperCase()+(info.bloqueElegido ? ' ✎' : '');
  // En modo compacto (rejilla) solo mostramos el número de tema, sin el articulado,
  // para que la celda no se llene de texto; el detalle completo sigue disponible
  // al pulsar el día (modal) y en la vista de lista.
  const temasTxt = compact
    ? info.temasDelDia.map(t=> t.clase || t.nombre).join('; ')
    : info.temasDelDia.map(t=> t.clase ? (t.clase+' ('+t.nombre+')') : t.nombre ).join(', ');
  const bloqueRow = taskRow(bloqueTxt, temasTxt, info.bloqueTipo==='grave'?'tag-grave':'tag-mgrave', {monthKey:currentMonthKey, day:d, stream:'bloque', checked:dticks.bloque}, 'bc-'+info.color);
  if(!compact){
    try{
      const selB = crearSelectorBloque(currentMonthKey+'-'+pad2(d), info, null);
      selB.style.cssText += 'font-size:12px;padding:3px 4px;margin-left:6px;';
      bloqueRow.insertBefore(selB, bloqueRow.querySelector('.day-tick'));
    }catch(e){ console.error('Selector de bloque', e); }
  }
  tasks.appendChild(bloqueRow);
  tasks.appendChild(taskRow('LEVE', 'Leve '+info.leveNum+' · '+info.leveInfo.nombre, 'tag-leve', {monthKey:currentMonthKey, day:d, stream:'leve', checked:dticks.leve}));
  if(info.inglesNum) tasks.appendChild(taskRow('ING', 'Tema '+info.inglesNum, 'tag-ing', {monthKey:currentMonthKey, day:d, stream:'ingles', checked:dticks.ingles}));
  if(info.diaTipo === 'examenes'){
    // Lunes, miércoles y viernes: los tres exámenes oficiales juntos, dentro de su carpeta.
    const fol = carpetaExamenes(compact);
    if(info.psico) fol.body.appendChild(taskRow(compact ? 'PSI' : 'EXAMEN PSICOTÉCNICO', info.psico, 'tag-psico', {monthKey:currentMonthKey, day:d, stream:'psico', checked:dticks.psico}));
    if(info.iexam) fol.body.appendChild(taskRow(compact ? 'EXA' : 'EXAMEN INGLÉS', info.iexam, 'tag-iexam', {monthKey:currentMonthKey, day:d, stream:'iexam', checked:dticks.iexam}));
    if(info.oexam) fol.body.appendChild(taskRow(compact ? 'EOR' : 'EXAMEN ORTOGRAFÍA', info.oexam, 'tag-oexam', {monthKey:currentMonthKey, day:d, stream:'oexam', checked:dticks.oexam}));
    tasks.appendChild(fol.el);
  } else {
    if(info.iexam) tasks.appendChild(taskRow('EXA', info.iexam, 'tag-iexam', {monthKey:currentMonthKey, day:d, stream:'iexam', checked:dticks.iexam}));
    if(info.oexam) tasks.appendChild(taskRow('EOR', info.oexam, 'tag-oexam', {monthKey:currentMonthKey, day:d, stream:'oexam', checked:dticks.oexam}));
  }
  if(info.entreno) tasks.appendChild(taskRow('FÍS', 'Entreno', 'tag-entreno', {monthKey:currentMonthKey, day:d, stream:'entreno', checked:dticks.entreno}));
  if(info.diaTipo !== 'examenes' && info.psico) tasks.appendChild(taskRow('PSI', info.psico, 'tag-psico', {monthKey:currentMonthKey, day:d, stream:'psico', checked:dticks.psico}));
  if(info.diaTipo !== 'examenes') tasks.appendChild(taskRow('ORT', 'Orto-grama'+(info.ortoSes ? ' · '+ortoSesEsc(ortoSesTxt(info.ortoSes, compact)) : ''), 'tag-orto', {monthKey:currentMonthKey, day:d, stream:'orto', checked:dticks.orto}));
  // Test de arrastre: no tiene "tarea pendiente" (no sigue el sistema de vueltas ni el de
  // "marcar como NO completado"), así que solo se muestra como aviso cuando ya hay una nota
  // guardada ese día — igual que la vista previa de la nota de texto, justo debajo.
  const fechaISOtb = currentMonthKey+'-'+pad2(d);
  const arrastreTestVal = state.arrastreTestNotas ? state.arrastreTestNotas[fechaISOtb] : undefined;
  if(arrastreTestVal !== undefined && arrastreTestVal !== null){
    const arrRow = document.createElement('div');
    arrRow.className = 'task-row day-note-preview';
    arrRow.innerHTML = '<span class="tag tag-nota">TEST ARR.</span><span class="task-txt">Nota: '+arrastreTestVal+'/10</span>';
    tasks.appendChild(arrRow);
  }
  const noteTxt = state.notes[dayNoteKey(currentMonthKey, d)];
  if(noteTxt){
    const noteRow = document.createElement('div');
    noteRow.className = 'task-row day-note-preview';
    const preview = noteTxt.length>34 ? noteTxt.slice(0,34)+'…' : noteTxt;
    noteRow.innerHTML = '<span class="tag tag-nota">NOTA</span><span class="task-txt">'+preview.replace(/</g,'&lt;')+'</span>';
    tasks.appendChild(noteRow);
  }
  return tasks;
}
/* Calcula cuántas tareas del día están pendientes (tick = NO completado).
   Devuelve null en días que no son de estudio. */
function dayCompletionInfo(info){
  if(info.status !== 'ESTUDIO') return null;
  const dticks = info.ticks || {};
  const streams = ['bloque','leve'];
  if(info.diaTipo !== 'examenes'){ streams.push('ingles'); streams.push('orto'); }
  if(info.iexam) streams.push('iexam');
  if(info.oexam) streams.push('oexam');
  if(info.entreno) streams.push('entreno');
  if(info.psico) streams.push('psico');
  const pending = streams.filter(s=> dticks[s]).length;
  return {total:streams.length, pending};
}
/* Racha de días de estudio completados seguidos, a DÍA VENCIDO: se cuenta hacia
   atrás empezando por AYER, así que el día que está corriendo no suma hasta que
   termina (igual que el test de arrastre). Los días de descanso/trabajo/sin
   horario se saltan sin romper la racha. */
function computeRacha(plan){
  const now = new Date();
  let d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate()-1); // empezamos en ayer: hoy todavía no cuenta
  let streak = 0, guard = 0;
  while(guard++ < 3650){
    const mk = d.getFullYear()+'-'+pad2(d.getMonth()+1);
    const monthPlan = plan[mk];
    const info = monthPlan ? monthPlan[d.getDate()] : null;
    if(!info) break;
    if(info.status === 'ESTUDIO'){
      const comp = dayCompletionInfo(info);
      const done = comp && comp.pending === 0;
      if(done) streak++;
      else break;
    }
    d.setDate(d.getDate()-1);
  }
  return streak;
}
/* Fecha del examen y días restantes. Si has fijado una fecha propia (botón «Cambiar fecha» de la
   cuenta atrás, state.settings.examDate = "YYYY-MM-DD") se usa esa; si no, la estimada: el próximo 10 de julio. */
function nextExamInfo(){
  const now = new Date();
  const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let examDate = null, personalizada = false;
  const custom = (typeof state !== 'undefined' && state && state.settings) ? state.settings.examDate : null;
  if(typeof custom === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(custom)){
    const parts = custom.split('-').map(Number);
    const dt = new Date(parts[0], parts[1]-1, parts[2]);
    if(!isNaN(dt.getTime())){ examDate = dt; personalizada = true; }
  }
  if(!examDate){
    let year = now.getFullYear();
    const thisYearExam = new Date(year, 6, 10);
    if(now > thisYearExam) year++;
    examDate = new Date(year, 6, 10);
  }
  const daysLeft = Math.round((examDate - today0) / 86400000);
  const iso = examDate.getFullYear()+'-'+pad2(examDate.getMonth()+1)+'-'+pad2(examDate.getDate());
  return {year:examDate.getFullYear(), daysLeft:daysLeft, iso:iso, personalizada:personalizada,
          etiqueta: examDate.getDate()+' '+MESES[examDate.getMonth()].slice(0,3).toLowerCase()+' '+examDate.getFullYear()};
}
/* Panel superior: cuenta atrás, racha y resumen del día de hoy. */
/* Racha de estudio: días de estudio SEGUIDOS con tiempo apuntado (a mano o con el cronómetro). Los días de descanso,
   trabajo, recuperación, simulacro, baremo o sin horario se saltan sin romperla. Hoy suma en cuanto apuntas tiempo,
   pero si aún no has apuntado nada hoy no la rompe. */
function computeRachaEstudio(plan){
  const now = new Date();
  let streak = 0, hoyCuenta = false;
  for(let i=0; i<3650; i++){
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate()-i);
    const mk = dt.getFullYear()+'-'+pad2(dt.getMonth()+1), dd = dt.getDate();
    const info = plan[mk] && plan[mk][dd];
    if(!info) break;
    if(info.status !== 'ESTUDIO') continue;
    const t = (state.tiempos && state.tiempos.dias && state.tiempos.dias[mk+'-'+pad2(dd)]) || {};
    let min = (Number(t.clase)||0)+(Number(t.estudioClase)||0)+(Number(t.otras)||0)+(Number(t.test)||0)+(Number(t.arrastre)||0);
    if(t.tareas && typeof t.tareas==='object') Object.keys(t.tareas).forEach(k=>{ min += Number(t.tareas[k])||0; });
    if(i === 0){ if(min > 0){ streak++; hoyCuenta = true; } continue; }
    if(min > 0) streak++; else break;
  }
  return {streak, hoyCuenta};
}
function rachaEstudioHtml(plan){
  let r = {streak:0, hoyCuenta:false}, record = 0, prev = 0, bump = false;
  try{ r = computeRachaEstudio(plan); }catch(e){}
  try{
    prev = Number(localStorage.getItem('ob_racha_prev')) || 0;
    record = Number(localStorage.getItem('ob_racha_max')) || 0;
    if(r.streak > record){ record = r.streak; localStorage.setItem('ob_racha_max', String(record)); }
    if(r.streak > prev) bump = true;
    if(r.streak !== prev) localStorage.setItem('ob_racha_prev', String(r.streak));
  }catch(e){}
  const activa = r.streak > 0;
  const tip = activa
    ? 'Racha de estudio: '+r.streak+(r.streak===1?' día':' días')+' seguidos con tiempo apuntado'+(record>r.streak?' · récord '+record:' · ¡es tu récord!')+(!r.hoyCuenta ? ' · Apunta algo hoy para sumar otro día.' : '')
    : 'Racha de estudio: apunta tus minutos (o usa el ▶) y empieza tu racha';
  return '<div class=\"home-chip home-racha'+(activa?' activa':'')+(bump?' bump':'')+'\" title=\"'+tip.replace(/\"/g,'&quot;')+'\">'+
    '<span class=\"llama\" aria-hidden=\"true\">🔥</span>'+
    '<span class=\"home-card-value\" data-countup=\"'+r.streak+'\" data-fmt=\"int\" data-countkey=\"racha-estudio\">'+r.streak+'</span>'+
    '<span class=\"home-chip-sub\">'+(r.streak===1?'día':'días')+'<span class=\"hc-largo\"> de racha</span></span></div>';
}
function renderHomeDash(){
  const el = document.getElementById('homeDash');
  if(!el) return;
  const plan = computePlan();
  const now = new Date();
  const todayKey = now.getFullYear()+'-'+pad2(now.getMonth()+1);
  const todayInfo = (plan[todayKey] && plan[todayKey][now.getDate()]) || null;

  const exam = nextExamInfo();
  const racha = computeRacha(plan);

  let resumenHtml;
  let entrenoHoy = false;
  if(todayInfo && todayInfo.status === 'ESTUDIO'){
    const temasTxt = todayInfo.temasDelDia.map(t=> t.clase ? t.clase : t.nombre).join(', ');
    const parts = [
      'Bloque '+todayInfo.bloque+' ('+todayInfo.color+'): '+temasTxt,
      'Leve '+todayInfo.leveNum+': '+todayInfo.leveInfo.nombre,
    ];
    if(todayInfo.inglesNum) parts.push('Inglés tema '+todayInfo.inglesNum);
    if(todayInfo.psico && todayInfo.diaTipo === 'examenes') parts.push('Examen psicotécnico: '+todayInfo.psico);
    if(todayInfo.iexam) parts.push('Examen de inglés: '+todayInfo.iexam);
    if(todayInfo.oexam) parts.push('Examen de ortografía: '+todayInfo.oexam);
    if(todayInfo.entreno){ parts.push('Entreno físico'); entrenoHoy = true; }
    if(todayInfo.psico && todayInfo.diaTipo !== 'examenes') parts.push('Psicotécnico: '+todayInfo.psico);
    if(todayInfo.diaTipo !== 'examenes') parts.push('Orto-grama'+(todayInfo.ortoSes ? ' · '+ortoSesTxt(todayInfo.ortoSes) : ''));
    const comp = dayCompletionInfo(todayInfo);
    const doneTxt = comp ? (comp.pending===0 ? 'Día completo ✓' : comp.pending+' tarea'+(comp.pending>1?'s':'')+' pendiente'+(comp.pending>1?'s':'')) : '';
    resumenHtml = '<ul class="home-today-list">'+parts.map(p=>'<li>'+p.replace(/</g,'&lt;')+'</li>').join('')+'</ul>'+
      (doneTxt ? '<div class="home-today-status">'+doneTxt+'</div>' : '')+
      (entrenoHoy ? '<button class="btn small ghost" id="homeEntrenoBtn" style="margin-top:8px;">Ver entreno sugerido →</button>' : '');
  } else if(todayInfo){
    const lbl = statusLabel(todayInfo.status);
    const bzHoy = (todayInfo.status === 'BAREMO') ? baremoResumenTxt(hoyLocalISO()) : '';
    resumenHtml = '<div class="home-today-status">Hoy: '+lbl+(bzHoy ? ' · '+bzHoy.replace(/</g,'&lt;') : '')+'</div>';
  } else {
    resumenHtml = '<div class="home-today-status">Sin plan para hoy todavía.</div>';
  }
  try{ resumenHtml += baremoPendientesHomeHtml(); }catch(err){}

  // La racha va a día vencido: hoy no suma hasta que el día termine.
  let rachaNota = '';
  if(todayInfo && todayInfo.status === 'ESTUDIO'){
    const compHoy = dayCompletionInfo(todayInfo);
    rachaNota = (compHoy && compHoy.pending === 0)
      ? '<div class="home-card-note">Hoy ya está completo · sumará mañana.</div>'
      : '<div class="home-card-note">Lo de hoy suma mañana, cuando el día termine.</div>';
  }

  const arrastrePools = computeArrastreData(undefined, true);
  const arrastreDes = arrastreDesglose(arrastrePools, true);
  const arrastreTotal = arrastreDes.total;
  // Aviso: el arrastre cuenta a día vencido, así que lo de hoy todavía no está en la lista.
  const arrastreNota = (todayInfo && todayInfo.status==='ESTUDIO')
    ? '<div class="home-card-note">Lo de hoy se suma mañana, cuando el día termine.</div>'
    : '';
  const arrastreEstado = (todayInfo && todayInfo.status==='ESTUDIO')
    ? (arrastreTestHechoDe(todayISO())
        ? '<div class="home-arrastre-status ok">✓ Test de hoy hecho</div>'
        : '<div class="home-arrastre-status pend">● Test de hoy pendiente</div>')
    : '';
  const _linea = (txt, n)=> '<div class="home-card-sub"><b>'+n+'</b> '+txt+'</div>';
  const arrastreHtml = arrastreEstado + (arrastreTotal
    ? _linea('tema'+(arrastreDes.conocimientos!==1?'s':'')+' de Conocimientos', arrastreDes.conocimientos)+
      _linea('tema'+(arrastreDes.ingles!==1?'s':'')+' de Inglés', arrastreDes.ingles)+
      _linea('Psicotécnico'+(arrastreDes.psico!==1?'s':''), arrastreDes.psico)+
      '<div class="home-card-sub">para meter hoy en tu test de arrastre</div>'+
      arrastreNota+
      '<button class="btn small ghost" id="homeArrastreBtn" style="margin-top:8px;">Ver qué temas son →</button>'
    : '<div class="home-card-sub">Todavía no hay temas acumulados en ninguna vuelta abierta.</div>'+
      arrastreNota+
      '<button class="btn small ghost" id="homeArrastreBtn" style="margin-top:8px;">Abrir Arrastre →</button>');

  // Temas pendientes de recuperar.
  let recuperarHomeHtml;
  {
    const rr = recuperarResumen();
    if(!rr.pend){
      recuperarHomeHtml = '<div class="home-today-status">Nada pendiente de recuperar ✓</div>';
    } else {
      recuperarHomeHtml = '<div class="home-card-value" style="font-size:22px;">'+rr.pend+' tema'+(rr.pend!==1?'s':'')+'</div>'+
        '<div class="home-card-sub">por recuperar'+(rr.masAntiguo!==null ? ' · el más antiguo lleva '+rr.masAntiguo+(rr.masAntiguo===1?' día':' días') : '')+'</div>'+
        (rr.vencidos ? '<div class="home-card-note">⚠ '+rr.vencidos+' vencido'+(rr.vencidos!==1?'s':'')+' (programado'+(rr.vencidos!==1?'s':'')+' para un día que ya pasó).</div>' : '')+
        (rr.hoyN ? '<div class="home-card-note">Hoy tienes '+rr.hoyN+' programado'+(rr.hoyN!==1?'s':'')+' para recuperar.</div>' : '')+
        (rr.sinDia ? '<div class="home-card-note">'+rr.sinDia+' sin día asignado.</div>' : '');
    }
    recuperarHomeHtml += '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">'+
      (rr.hoyN ? '<button class="btn small" id="homeRecuperarHoyBtn">Ver lo de hoy →</button>' : '')+
      (rr.vencidos ? '<button class="btn small ghost" id="homeRecuperarVencBtn">Ver vencidos →</button>' : '')+
      '<button class="btn small ghost" id="homeRecuperarBtn">Ir a Recuperar →</button></div>';
  }

  // Clases (academia) que tocan hoy, según el Calendario de clases.
  const todayMonthKey = now.getFullYear()+'-'+pad2(now.getMonth()+1);
  const todayDay = now.getDate();
  const claseEntry = (state.claseCal[todayMonthKey] && state.claseCal[todayMonthKey][todayDay]) || {};
  const todaySyncPend = (state.clasesSyncPendiente||[]).filter(x=> x.fecha === (todayMonthKey+'-'+pad2(todayDay))).length;
  const clasesHoyHtml = '<div class="home-clases-pills">'+buildClasePillsHTML(claseEntry, 40)+'</div>'+
    (todaySyncPend ? '<div class="home-card-note">Se marcará'+(todaySyncPend!==1?'n':'')+' como vista'+(todaySyncPend!==1?'s':'')+' en la pestaña Clases cuando termine hoy.</div>' : '')+
    '<button class="btn small ghost" id="homeClasesBtn" style="margin-top:8px;">Ir a Clases →</button>';

  // Simulacro (calendario de simulacros) de hoy, si lo hay, más aviso de pendientes por colocar.
  const todayFecha = todayMonthKey+'-'+pad2(todayDay);
  const simHoy = typeof buscarSimulacroPorFecha==='function' ? buscarSimulacroPorFecha(todayFecha) : null;
  const simPendCount = (state.simulacrosPendientes||[]).length;
  let simHoyHtml;
  if(simHoy){
    simHoyHtml = '<div class="home-clases-pills">'+simCalPillsHTML(simHoy)+'</div>'+
      '<button class="btn small ghost" id="homeSimBtn" style="margin-top:8px;">Ir al calendario de simulacros →</button>';
  } else {
    simHoyHtml = '<div class="home-today-status">Hoy no toca simulacro.</div>'+
      (simPendCount ? '<div class="home-card-note">'+simPendCount+' simulacro'+(simPendCount!==1?'s':'')+' pendiente'+(simPendCount!==1?'s':'')+' de colocar en el calendario.</div>' : '')+
      '<button class="btn small ghost" id="homeSimBtn" style="margin-top:8px;">Ir al calendario de simulacros →</button>';
  }

  // Anillo de hoy: estudio apuntado frente al objetivo diario (mismo que el de la ficha del día).
  let anilloHoyHtml = '';
  try{
    const tmHoy = computeTiempoDia(hoyLocalISO(), todayInfo || {status:'ESTUDIO'});
    const objHoy = objetivoMin();
    if(objHoy>0 && (tmHoy.estudio>0 || (todayInfo && todayInfo.status==='ESTUDIO'))){
      const frH = tmHoy.estudio/objHoy, okH = frH>=1, Rh = 26, Ch = 2*Math.PI*Rh;
      anilloHoyHtml = '<div class="dia-anillo home-anillo'+(okH?' completo':'')+'" role="img" aria-label="Objetivo de hoy: '+fmtMin(tmHoy.estudio)+' de '+fmtMin(objHoy)+'">'+
        '<svg viewBox="0 0 64 64" aria-hidden="true"><circle class="an-fondo" cx="32" cy="32" r="'+Rh+'"/>'+
        '<circle class="an-prog" cx="32" cy="32" r="'+Rh+'" transform="rotate(-90 32 32)" stroke-dasharray="'+Ch.toFixed(2)+'" stroke-dashoffset="'+Ch.toFixed(2)+'" data-off="'+(Ch*(1-Math.min(1,frH))).toFixed(2)+'"/></svg>'+
        '<span class="an-pct">'+(okH?'✓':Math.round(frH*100)+'%')+'</span>'+
        '<span class="an-cap">'+(okH?'Completo':fmtMin(tmHoy.estudio)+' / '+fmtMin(objHoy))+'</span></div>';
    }
  }catch(e){ anilloHoyHtml = ''; }

  let resumenAbierto = false;
  try{ resumenAbierto = localStorage.getItem('ob-resumen-abierto') === '1'; }catch(e){}
  const chipCuenta = '<div class=\"home-chip home-cuenta\" title=\"'+(exam.daysLeft >= 0
      ? exam.daysLeft+(exam.daysLeft===1?' día':' días')+' para el examen ('+exam.etiqueta+')'
      : 'La fecha del examen ('+exam.etiqueta+') ya pasó')+'\">'+
    '<span aria-hidden=\"true\">⏳</span>'+
    (exam.daysLeft >= 0
      ? '<span class=\"home-card-value\" data-countup=\"'+exam.daysLeft+'\" data-fmt=\"int\" data-countkey=\"exam-dias\">'+exam.daysLeft+'</span>'+
        '<span class=\"home-chip-sub\">'+(exam.daysLeft===1?'día':'días')+'<span class=\"hc-largo\"> para el examen</span></span>'
      : '<span class=\"home-card-value\">—</span><span class=\"home-chip-sub\">examen pasado</span>')+
    '<button type=\"button\" class=\"home-chip-edit\" id=\"homeExamEditBtn\" title=\"Cambiar la fecha del examen\" aria-label=\"Cambiar la fecha del examen\">✏️</button></div>';
  el.innerHTML =
    '<div class=\"home-bar\">'+chipCuenta+rachaEstudioHtml(plan)+
      '<button type=\"button\" class=\"home-resumen-btn\" id=\"homeResumenBtn\" aria-expanded=\"'+(resumenAbierto?'true':'false')+'\" aria-controls=\"homeResumen\" title=\"Mostrar u ocultar el resumen de hoy\">'+
        '<span aria-hidden=\"true\">📋</span><span class=\"hr-txt\"> Resumen de hoy</span><span class=\"hr-chev\" aria-hidden=\"true\">'+(resumenAbierto?'▴':'▾')+'</span></button></div>'+
    '<div class=\"home-resumen-grid\" id=\"homeResumen\"'+(resumenAbierto?'':' hidden')+'>'+
    '<div class="home-card home-card-wide"><div class="home-card-label">📋 Test de arrastre de hoy</div>'+arrastreHtml+'</div>'+
    '<div class="home-card home-card-wide"><div class="home-card-label">Hoy</div>'+
      (anilloHoyHtml ? '<div class="home-hoy-fila"><div class="home-hoy-main">'+resumenHtml+'</div>'+anilloHoyHtml+'</div>' : resumenHtml)+'</div>'+
    '<div class="home-card home-card-wide"><div class="home-card-label">🏫 Clases de hoy</div>'+clasesHoyHtml+'</div>'+
    '<div class="home-card home-card-wide"><div class="home-card-label">🎯 Simulacro de hoy</div>'+simHoyHtml+'</div>'+
    '<div class="home-card home-card-wide"><div class="home-card-label">🔁 Por recuperar</div>'+recuperarHomeHtml+'</div></div>';

  const examEditBtn = document.getElementById('homeExamEditBtn');
  if(examEditBtn) examEditBtn.onclick = openExamDateModal;
  const resBtn = document.getElementById('homeResumenBtn'), resBox = document.getElementById('homeResumen');
  if(resBtn && resBox) resBtn.onclick = ()=>{
    const abrir = resBox.hasAttribute('hidden');
    if(abrir) resBox.removeAttribute('hidden'); else resBox.setAttribute('hidden','');
    resBtn.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    const ch = resBtn.querySelector('.hr-chev'); if(ch) ch.textContent = abrir ? '▴' : '▾';
    try{ localStorage.setItem('ob-resumen-abierto', abrir ? '1' : '0'); }catch(e){}
  };
  // El anillo de hoy entra llenándose desde vacío.
  { const pg = el.querySelector('.home-anillo .an-prog');
    if(pg) requestAnimationFrame(()=>requestAnimationFrame(()=>{ pg.setAttribute('stroke-dashoffset', pg.getAttribute('data-off')); })); }

  const arrastreBtn = document.getElementById('homeArrastreBtn');
  if(arrastreBtn) arrastreBtn.onclick = ()=>{
    const tabBtn = document.querySelector('.tab-btn[data-tab="arrastre"]');
    if(tabBtn) tabBtn.click();
  };

  const recBtn = document.getElementById('homeRecuperarBtn');
  if(recBtn) recBtn.onclick = ()=> abrirRecuperarConFiltro('todos');
  const recHoyBtn = document.getElementById('homeRecuperarHoyBtn');
  if(recHoyBtn) recHoyBtn.onclick = ()=> abrirRecuperarConFiltro('hoy');
  const recVencBtn = document.getElementById('homeRecuperarVencBtn');
  if(recVencBtn) recVencBtn.onclick = ()=> abrirRecuperarConFiltro('vencidos');

  const clasesBtn = document.getElementById('homeClasesBtn');
  if(clasesBtn) clasesBtn.onclick = ()=>{
    const tabBtn = document.querySelector('.tab-btn[data-tab="clases"]');
    if(tabBtn) tabBtn.click();
  };

  const simBtn = document.getElementById('homeSimBtn');
  if(simBtn) simBtn.onclick = ()=>{
    const tabBtn = document.querySelector('.tab-btn[data-tab="calendario"]');
    if(tabBtn) tabBtn.click();
    if(typeof setCalSelectorMode==='function') setCalSelectorMode('simulacros');
  };

  const entrenoBtn = document.getElementById('homeEntrenoBtn');
  if(entrenoBtn) entrenoBtn.onclick = ()=>{
    const tabBtn = document.querySelector('.tab-btn[data-tab="entrenos"]');
    if(tabBtn) tabBtn.click();
    entrenoAyudaOpen = true;
    renderEntrenos();
  };
}
/* Indicador visual: ✓ verde si el día está 100% completo, o un número en rojo
   con la cantidad de tareas pendientes, para verlo de un vistazo sin abrir el día. */
function dayCompletionBadge(info){
  const comp = dayCompletionInfo(info);
  if(!comp) return null;
  const badge = document.createElement('span');
  if(comp.pending===0){
    badge.className = 'day-status-badge complete';
    badge.textContent = '✓';
    badge.title = 'Día completo: todas las tareas hechas';
  } else {
    badge.className = 'day-status-badge pending';
    badge.textContent = String(comp.pending);
    badge.title = comp.pending+' tarea'+(comp.pending>1?'s':'')+' pendiente'+(comp.pending>1?'s':'');
  }
  badge.setAttribute('aria-label', badge.title);
  return badge;
}
/* Firma corta y barata de calcular que identifica el contenido visible de un día.
   Se usa para saber si hace falta reconstruir su nodo DOM o si podemos dejarlo tal
   cual estaba (evita repintar los ~28-31 días del mes por cada tick que se marca). */
function dayRenderSig(info, dayStatusRaw, isToday, noteTxt, fechaISO){
  return JSON.stringify(info) + '|' + dayStatusRaw + '|' + (isToday?1:0) + '|' + (noteTxt||'').length + ':' + (noteTxt||'').slice(0,20) + '|r' + (fechaISO ? dayRecMarca(fechaISO) : '') + '|pe' + (fechaISO ? dayPsicoEspMarca(fechaISO) : '') + '|bm' + (fechaISO ? baremoMarca(fechaISO) : '');
}
// Qué psicotécnico especial toca ese día (y si está «NO hecho»). Depende de TODOS los días de recuperación
// anteriores, no solo de este, así que tiene que ir en la firma: si no, al marcar un día de recuperación
// anterior las celdas posteriores se reutilizaban sin repintar y seguían mostrando el apartado antiguo.
function dayPsicoEspMarca(fechaISO){
  const e = psicoEspDe(fechaISO);
  if(!e) return '';
  const nh = (state.psicoEsp && state.psicoEsp.noHecho && state.psicoEsp.noHecho[fechaISO]) ? 1 : 0;
  return e.idx + ':' + nh;
}
// Hace que una celda/fila de calendario (una <div> clicable con el ratón) también se pueda
// abrir con teclado (Enter o Espacio) y la anuncia como activable a un lector de pantalla.
// No cambia el comportamiento con ratón: el mismo "onActivar" que antes iba en el onclick.
function hacerCeldaAccesible(el, onActivar){
  el.setAttribute('role', 'button');
  el.setAttribute('tabindex', '0');
  el.onclick = onActivar;
  el.onkeydown = (e)=>{
    // Si el Enter/Espacio viene de un control interno (el <select> de estado, por ejemplo),
    // lo dejamos que ese control lo gestione a su manera, sin abrir el día por encima.
    if(e.target !== el) return;
    if(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar'){
      e.preventDefault();
      onActivar();
    }
  };
}
function buildCalGridCell(y, m, d, info, daysData, isToday){
  const cell = document.createElement('div');
  cell.className = 'cal-cell status-'+info.status;
  if(isToday){ cell.classList.add('today'); cell.id = 'todayCell'; }

  const numRow = document.createElement('div');
  numRow.className = 'cal-daynum';
  const wdName = DOW_SHORT[(info.dow===0?6:info.dow-1)];
  const leftWrap = document.createElement('span'); leftWrap.className='cal-daynum-left';
  const dnSpan = document.createElement('span'); dnSpan.textContent = d;
  leftWrap.appendChild(dnSpan);
  const badge = dayCompletionBadge(info);
  if(badge) leftWrap.appendChild(badge);
  const recB = recBadgeDia(y+'-'+pad2(m)+'-'+pad2(d));
  if(recB) leftWrap.appendChild(recB);
  numRow.appendChild(leftWrap);
  const wdSpan = document.createElement('span'); wdSpan.className='wd'; wdSpan.textContent = wdName;
  numRow.appendChild(wdSpan);
  cell.appendChild(numRow);

  const statusSel = document.createElement('select');
  statusSel.className = 'status-select';
  statusSel.setAttribute('aria-label','Estado del día '+d);
  ['ESTUDIO','DESCANSO','TRABAJO','RECUPERACION','SIMULACRO','BAREMO','DESCONOCIDO'].forEach(opt=>{
    const o = document.createElement('option'); o.value = opt;
    o.textContent = statusLabel(opt);
    if((daysData[d]||'ESTUDIO')===opt) o.selected = true;
    statusSel.appendChild(o);
  });
  // El desplegable de estado no debe abrir el día al tocarlo.
  statusSel.onclick = (e)=> e.stopPropagation();
  statusSel.onchange = ()=>{
    if(statusSel.value==='ESTUDIO') delete daysData[d];
    else daysData[d] = statusSel.value;
    invalidatePlan(currentMonthKey);
    scheduleSave();
    renderCalendar();
  };
  cell.appendChild(statusSel);

  if(info.status === 'ESTUDIO'){
    const tasks = buildTasksBlock(d, info, true);
    cell.appendChild(tasks);
  } else {
    const lbl = document.createElement('div');
    lbl.className = 'off-label';
    lbl.textContent = statusLabel(info.status);
    cell.appendChild(lbl);
    if(esDiaRecup(info.status)) cell.appendChild(recDiaResumenEl(y+'-'+pad2(m)+'-'+pad2(d)));
    { const bz = baremoResumenEl(y+'-'+pad2(m)+'-'+pad2(d)); if(bz) cell.appendChild(bz); }
  }
  // Se abre el día entero, sea del tipo que sea: también en descanso, trabajo o sin
  // horario, para poder ponerles notas, clases o simulacro como a cualquier otro día.
  cell.style.cursor = 'pointer';
  hacerCeldaAccesible(cell, ()=> openDayModal(d, info, 'estudio'));
  return cell;
}
/* Caché del último render de la vista rejilla, para poder diferenciar día a día
   en la siguiente llamada en vez de tirar y reconstruir todo el mes. */
let _calGridCache = null; // { monthKey, nDays, gridEl, cellEls:{d:node}, sigs:{d:sig} }
function renderCalendarGrid(){
  const host = document.getElementById('calendarHost');
  if(!currentMonthKey){
    host.innerHTML = '<div class="empty-state">Todavía no has añadido ningún mes.<br>Pulsa «+ Añadir mes» para crear tu primer planning.</div>';
    _calGridCache = null;
    return;
  }
  const [y,m] = currentMonthKey.split('-').map(Number);
  const nDays = daysInMonth(y,m);
  if(!state.months[currentMonthKey]) state.months[currentMonthKey] = {days:{}};
  const daysData = state.months[currentMonthKey].days;
  const plan = computePlan();
  const monthPlan = plan[currentMonthKey] || {};
  const now = new Date();
  const isCurrentMonth = (y===now.getFullYear() && m===(now.getMonth()+1));

  const reuse = !!(_calGridCache && _calGridCache.monthKey===currentMonthKey && _calGridCache.nDays===nDays && host.firstChild===_calGridCache.gridEl);
  let grid;
  if(reuse){
    grid = _calGridCache.gridEl;
  } else {
    host.innerHTML = '';
    grid = document.createElement('div');
    grid.className = 'cal-grid';
    DOW.forEach(dname=>{
      const dow = document.createElement('div'); dow.className='cal-dow'; dow.textContent = dname.slice(0,3);
      grid.appendChild(dow);
    });
    const firstDow = new Date(y, m-1, 1).getDay(); // 0 sun..6 sat
    const leadingBlanks = (firstDow === 0) ? 6 : firstDow - 1; // convert to Mon-first
    for(let i=0;i<leadingBlanks;i++){
      const b = document.createElement('div'); b.className='cal-cell blank'; grid.appendChild(b);
    }
    host.appendChild(grid);
    _calGridCache = {monthKey:currentMonthKey, nDays, gridEl:grid, cellEls:{}, sigs:{}};
  }

  for(let d=1; d<=nDays; d++){
    const info = monthPlan[d] || {status:'ESTUDIO'};
    const isToday = isCurrentMonth && d===now.getDate();
    const sig = dayRenderSig(info, daysData[d]||'ESTUDIO', isToday, state.notes[dayNoteKey(currentMonthKey,d)], currentMonthKey+'-'+pad2(d));
    if(reuse && _calGridCache.sigs[d]===sig) continue; // sin cambios visibles: no tocamos su nodo DOM
    const cell = buildCalGridCell(y, m, d, info, daysData, isToday);
    const prevEl = _calGridCache.cellEls[d];
    if(prevEl && prevEl.parentNode===grid) grid.replaceChild(cell, prevEl);
    else grid.appendChild(cell);
    _calGridCache.cellEls[d] = cell;
    _calGridCache.sigs[d] = sig;
  }
}
function buildCalListItem(y, m, d, info, daysData, isToday){
  const item = document.createElement('div');
  item.className = 'cal-list-item status-'+info.status;
  if(isToday){ item.classList.add('today'); item.id = 'todayCell'; }

  const head = document.createElement('div'); head.className='cal-list-head';
  const dateWrap = document.createElement('div'); dateWrap.className='cal-list-date';
  const wdName = DOW[(info.dow===0?6:info.dow-1)];
  dateWrap.innerHTML = '<span class="cal-list-daynum">'+d+'</span><span class="cal-list-wd">'+wdName+'</span>';
  head.appendChild(dateWrap);

  const headRight = document.createElement('div'); headRight.className='cal-list-head-right';
  const badge = dayCompletionBadge(info);
  if(badge) headRight.appendChild(badge);
  const recB = recBadgeDia(y+'-'+pad2(m)+'-'+pad2(d));
  if(recB) headRight.appendChild(recB);

  const statusSel = document.createElement('select');
  statusSel.className = 'status-select cal-list-status-select';
  statusSel.setAttribute('aria-label','Estado del día '+d);
  ['ESTUDIO','DESCANSO','TRABAJO','RECUPERACION','SIMULACRO','BAREMO','DESCONOCIDO'].forEach(opt=>{
    const o = document.createElement('option'); o.value = opt;
    o.textContent = statusLabel(opt);
    if((daysData[d]||'ESTUDIO')===opt) o.selected = true;
    statusSel.appendChild(o);
  });
  statusSel.onclick = (e)=> e.stopPropagation();
  statusSel.onchange = ()=>{
    if(statusSel.value==='ESTUDIO') delete daysData[d];
    else daysData[d] = statusSel.value;
    invalidatePlan(currentMonthKey);
    scheduleSave();
    renderCalendar();
  };
  headRight.appendChild(statusSel);
  head.appendChild(headRight);
  item.appendChild(head);

  if(info.status === 'ESTUDIO'){
    const tasks = buildTasksBlock(d, info);
    tasks.classList.add('cal-list-tasks');
    item.appendChild(tasks);
  } else {
    const lbl = document.createElement('div');
    lbl.className = 'off-label';
    lbl.style.margin = '2px 0 0';
    lbl.textContent = statusLabel(info.status);
    item.appendChild(lbl);
    if(esDiaRecup(info.status)) item.appendChild(recDiaResumenEl(y+'-'+pad2(m)+'-'+pad2(d)));
    { const bz = baremoResumenEl(y+'-'+pad2(m)+'-'+pad2(d)); if(bz) item.appendChild(bz); }
  }
  // Igual que en la rejilla: cualquier día se abre, sea de estudio o no.
  item.style.cursor = 'pointer';
  hacerCeldaAccesible(item, ()=> openDayModal(d, info, 'estudio'));
  return item;
}
/* Vista alternativa tipo lista/agenda: una fila por día, apilada verticalmente,
   con más espacio táctil y texto más legible — pensada para móvil.
   Caché del último render, igual que en la vista rejilla, para diferenciar día a día. */
let _calListCache = null; // { monthKey, nDays, listEl, itemEls:{d:node}, sigs:{d:sig} }
function renderCalendarList(){
  const host = document.getElementById('calendarHost');
  if(!currentMonthKey){
    host.innerHTML = '<div class="empty-state">Todavía no has añadido ningún mes.<br>Pulsa «+ Añadir mes» para crear tu primer planning.</div>';
    _calListCache = null;
    return;
  }
  const [y,m] = currentMonthKey.split('-').map(Number);
  const nDays = daysInMonth(y,m);
  if(!state.months[currentMonthKey]) state.months[currentMonthKey] = {days:{}};
  const daysData = state.months[currentMonthKey].days;
  const plan = computePlan();
  const monthPlan = plan[currentMonthKey] || {};
  const now = new Date();
  const isCurrentMonth = (y===now.getFullYear() && m===(now.getMonth()+1));

  const reuse = !!(_calListCache && _calListCache.monthKey===currentMonthKey && _calListCache.nDays===nDays && host.firstChild===_calListCache.listEl);
  let list;
  if(reuse){
    list = _calListCache.listEl;
  } else {
    host.innerHTML = '';
    list = document.createElement('div');
    list.className = 'cal-list';
    host.appendChild(list);
    _calListCache = {monthKey:currentMonthKey, nDays, listEl:list, itemEls:{}, sigs:{}};
  }

  for(let d=1; d<=nDays; d++){
    const info = monthPlan[d] || {status:'ESTUDIO'};
    const isToday = isCurrentMonth && d===now.getDate();
    const sig = dayRenderSig(info, daysData[d]||'ESTUDIO', isToday, state.notes[dayNoteKey(currentMonthKey,d)], currentMonthKey+'-'+pad2(d));
    if(reuse && _calListCache.sigs[d]===sig) continue; // sin cambios visibles: no tocamos su nodo DOM
    const item = buildCalListItem(y, m, d, info, daysData, isToday);
    const prevEl = _calListCache.itemEls[d];
    if(prevEl && prevEl.parentNode===list) list.replaceChild(item, prevEl);
    else list.appendChild(item);
    _calListCache.itemEls[d] = item;
    _calListCache.sigs[d] = sig;
  }
}
function taskRow(tag, txt, tagClass, tickInfo, extraClass){
  const row = document.createElement('div'); row.className='task-row'+(extraClass?' '+extraClass:'');
  row.innerHTML = '<span class="tag '+tagClass+'">'+tag+'</span><span class="task-txt">'+txt+'</span>';
  if(tickInfo && _animaTick && _animaTick === tickInfo.monthKey+'|'+tickInfo.day+'|'+tickInfo.stream){ row.classList.add('tick-resuelto'); _animaTick = null; }
  if(tickInfo){
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.className = 'day-tick';
    cb.checked = !!tickInfo.checked;
    cb.title = 'Marcar como NO completado (se repetirá el próximo día que toque)';
    cb.setAttribute('aria-label', 'Marcar "'+txt+'" como NO completado');
    cb.onclick = (e)=>{ e.stopPropagation(); };
    cb.onchange = ()=>{
      setDayTick(tickInfo.monthKey, tickInfo.day, tickInfo.stream, cb.checked);
      renderCalendar();
    };
    row.appendChild(cb);
    if(cb.checked) row.classList.add('tick-pending');
  }
  return row;
}

/* ===================== MODAL: DÍA ===================== */
/* Modal del día del calendario principal. Desde aquí se puede hacer TODO lo del día sin
   salir del calendario: cambiar el estado del día, escribir las notas, tirar del tablón de
   notas pendientes (o apuntar una nueva), meter y quitar clases, abrir el simulacro y
   marcar las tareas y sus vueltas. Se abre en CUALQUIER día, también en los de descanso,
   trabajo o sin horario (antes solo se abría en los de estudio, y por eso no había manera
   de ponerles una nota). */
// Secciones plegables: cada una se abre y se cierra pulsando su título. TODAS empiezan cerradas
// cada vez que abres un día; si las abres, se mantienen abiertas mientras la ficha se repinta
// (al marcar una casilla, etc.), pero al volver a abrir un día vuelven a estar cerradas.
var _secAbiertas = {};
try{ localStorage.removeItem('diaSecAbiertas'); }catch(e){} // se borra el estado guardado de versiones anteriores
// Color e icono de cada sección de la ficha del día (igual en todos los calendarios).
function _tonoSeccion(titulo){
  if(/baremo/i.test(titulo)) return {k:'baremo', ico:'🎯'};
  if(/tiempo/i.test(titulo)) return {k:'tiempo', ico:''};
  if(/tareas/i.test(titulo)) return {k:'tareas', ico:'📚'};
  if(/clases?/i.test(titulo)) return {k:'clases', ico:'🎓'};
  if(/simulacro/i.test(titulo)) return {k:'sim', ico:'📝'};
  if(/notas?/i.test(titulo)) return {k:'notas', ico:'🗒️'};
  if(/recuperaci/i.test(titulo)) return {k:'recu', ico:'🔁'};
  return {k:'', ico:''};
}
function daySection(body, titulo){
  const sec = document.createElement('div'); sec.className='day-section';
  const t = document.createElement('div'); t.className='day-section-title';
  t.setAttribute('role','button'); t.tabIndex = 0;
  const chev = document.createElement('span'); chev.className='ds-chev'; chev.setAttribute('aria-hidden','true'); chev.textContent='▸';
  t.appendChild(chev);
  if(body.classList && body.classList.contains('dia-color')){
    const tono = _tonoSeccion(titulo);
    if(tono.k) sec.classList.add('ds-tono-'+tono.k);
    if(tono.ico){ const ic = document.createElement('span'); ic.className='ds-icono'; ic.setAttribute('aria-hidden','true'); ic.textContent = tono.ico; t.appendChild(ic); }
  }
  t.appendChild(document.createTextNode(titulo));
  const resumen = document.createElement('span'); resumen.className='ds-resumen'; t.appendChild(resumen);
  sec.appendChild(t);
  const inner = document.createElement('div'); inner.className='ds-body';
  sec.appendChild(inner);
  let abierta = !!_secAbiertas[titulo];
  const aplicar = ()=>{
    sec.classList.toggle('ds-cerrada', !abierta);
    t.setAttribute('aria-expanded', abierta ? 'true' : 'false');
  };
  const alternar = (e)=>{
    if(e && e.target && e.target.closest && e.target.closest('input,textarea,select,button,a')) return;
    abierta = !abierta; _secAbiertas[titulo] = abierta;
    // Modo foco: al abrir una sección se cierran las demás.
    if(abierta && typeof modoFocoDia !== 'undefined' && modoFocoDia){
      Object.keys(_secAbiertas).forEach(k=>{ if(k!==titulo) _secAbiertas[k] = false; });
      document.querySelectorAll('#dayModalBody .day-section').forEach(o=>{
        if(o!==sec){ o.classList.add('ds-cerrada'); const ot = o.querySelector('.day-section-title'); if(ot) ot.setAttribute('aria-expanded','false'); }
      });
    }
    aplicar();
  };
  t.onclick = alternar;
  t.onkeydown = (e)=>{ if(e.key==='Enter' || e.key===' '){ e.preventDefault(); alternar(e); } };
  aplicar();
  body.appendChild(sec);
  return {sec, title:t, body:inner, setResumen:(txt)=>{ resumen.textContent = txt ? '· '+txt : ''; }};
}
// La ficha del día muestra solo lo que corresponde al calendario desde el que se abre:
//  'estudio' → tareas del día (con el test de arrastre), recuperación y notas
//  'tiempos' → solo el tiempo del día
//  'todo'    → todo (tiempo, estudio, clases, simulacro y notas)
// Cuando la ficha se repinta a sí misma (sin indicar calendario) mantiene el último modo.
var diaModalModo = 'todo';
/* ===================== UI: ELEGIR OTRO BLOQUE EN LA FICHA DEL DÍA ===================== */
const MESES_CORTOS_BQ = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
function fechaCortaBq(iso){ const p = iso.split('-').map(Number); return p[2]+' '+MESES_CORTOS_BQ[p[1]-1]; }
// Bloques que quedan por delante, de cada familia, hasta que su cola da la vuelta: los que ya estudiaste en esta
// pasada no salen (no tiene sentido repetir uno anterior). Sale cada bloque una vez, en orden de aparición.
function bloquesProximos(fechaISO, info){
  const plan = computePlan();
  const out = [];
  const visto = {g:{}, mg:{}}, fin = {g:false, mg:false}, ultimo = {g:null, mg:null};
  if(info && info.bloque){ const f0 = bqFamilia(info.bloque); if(f0){ visto[f0][info.bloque] = true; ultimo[f0] = info.bloque; } }
  const keys = sortedMonthKeys();
  for(let i=0; i<keys.length; i++){
    const mk = keys[i];
    if(mk < fechaISO.slice(0,7)) continue;
    const dias = plan[mk] || {};
    const n = daysInMonth(Number(mk.slice(0,4)), Number(mk.slice(5)));
    for(let dd=1; dd<=n; dd++){
      const iso = mk+'-'+pad2(dd);
      if(iso <= fechaISO) continue;
      const e = dias[dd];
      if(!e || e.status !== 'ESTUDIO' || !e.bloque) continue;
      const f = bqFamilia(e.bloque);
      if(!f || fin[f]) continue;
      if(visto[f][e.bloque]){ fin[f] = true; continue; }   // la cola ha dado la vuelta
      visto[f][e.bloque] = true;
      ultimo[f] = e.bloque;
      out.push({n:e.bloque, fecha:iso, color:e.color});
    }
  }
  // Si el calendario creado se acaba antes de que la vuelta termine, se completan los que faltan hasta el final
  // de la lista de esa familia (sin dar la vuelta: lo de antes de este día ya está estudiado).
  ['g','mg'].forEach(f=>{
    if(fin[f] || ultimo[f] == null) return;
    const order = f === 'g' ? GRAVES_ORDER : MGRAVES_ORDER;
    for(let p = order.indexOf(ultimo[f]) + 1; p > 0 && p < order.length; p++){
      const b = order[p];
      if(visto[f][b]) break;
      visto[f][b] = true;
      out.push({n:b, fecha:null});
    }
  });
  return out;
}
function elegirBloqueDia(fechaISO, n, abrirFicha){
  const mk = fechaISO.slice(0,7), d = Number(fechaISO.slice(8));
  const m = bloqueElegidoData();
  if(n) m[fechaISO] = n; else delete m[fechaISO];
  invalidatePlan(mk);   // la elección cambia ese día y los siguientes
  scheduleSave();
  renderCalendar();
  const infoNueva = (computePlan()[mk] || {})[d];
  if(abrirFicha){
    currentMonthKey = mk;
    openDayModal(d, infoNueva);
  }
  const colTxt = (infoNueva && infoNueva.color) ? ' · '+infoNueva.color.toUpperCase() : '';
  showToast(n ? 'Ese día toca el bloque '+n+colTxt+' · el resto se ha reordenado' : 'Vuelto al bloque automático ('+(infoNueva ? infoNueva.bloque : '')+colTxt+')');
}
// Los próximos días de estudio (hasta 8, desde `fechaISO` incluido) tal y como los calcula el plan.
function proximosDiasBloque(plan, fechaISO){
  const out = [];
  const keys = sortedMonthKeys();
  for(let i=0; i<keys.length && out.length<8; i++){
    const mk = keys[i];
    if(mk < fechaISO.slice(0,7)) continue;
    const n = daysInMonth(Number(mk.slice(0,4)), Number(mk.slice(5)));
    for(let dd=1; dd<=n && out.length<8; dd++){
      const iso = mk+'-'+pad2(dd);
      if(iso < fechaISO) continue;
      const e = (plan[mk] || {})[dd];
      if(!e || e.status !== 'ESTUDIO' || !e.bloque) continue;
      out.push({iso, dow:e.dow, b:e.bloque, color:e.color});
    }
  }
  return out;
}
// Calcula cómo quedarían los días siguientes si ese día estudias el bloque n (0 = automático), SIN guardar nada.
function vistaPreviaBloque(fechaISO, n){
  const mk = fechaISO.slice(0,7);
  const m = bloqueElegidoData();
  const tenia = Object.prototype.hasOwnProperty.call(m, fechaISO), prev = m[fechaISO];
  const antes = proximosDiasBloque(computePlan(), fechaISO);
  if(n) m[fechaISO] = n; else delete m[fechaISO];
  invalidatePlan(mk);
  let despues = [];
  try{ despues = proximosDiasBloque(computePlan(), fechaISO); }
  finally{
    if(tenia) m[fechaISO] = prev; else delete m[fechaISO];
    invalidatePlan(mk);
    computePlan(); // deja la caché otra vez como estaba
  }
  return despues.map((x,i)=>{
    const a = antes[i];
    return {iso:x.iso, dow:x.dow, b:x.b, color:x.color, cambia: !a || a.b !== x.b || a.color !== x.color, antes: a};
  });
}
function lineaVistaPrevia(x, hoyISO){
  const p = x.iso.split('-').map(Number);
  const dia = (x.iso === hoyISO ? 'Hoy' : DOW[(x.dow===0?6:x.dow-1)].slice(0,3)+' '+p[2]+' '+MESES_CORTOS_BQ[p[1]-1]);
  return dia+' · B'+x.b+(x.color ? ' '+x.color.toUpperCase() : '')+(x.cambia && x.antes ? '  (antes B'+x.antes.b+(x.antes.color ? ' '+x.antes.color.toUpperCase() : '')+')' : '');
}
// Panel «Así quedaría» con Confirmar / Cancelar, dentro de `host` (la ficha del día).
function mostrarPanelCambioBloque(host, fechaISO, n, sel){
  const viejo = host.querySelector('.bloque-preview'); if(viejo) viejo.remove();
  const filas = vistaPreviaBloque(fechaISO, n);
  const hoyISO = hoyLocalISO();
  const box = document.createElement('div'); box.className = 'bloque-preview';
  box.style.cssText = 'margin-top:8px;padding:8px 10px;border:1px solid var(--line);border-radius:3px;background:var(--bg-panel-2);';
  const t = document.createElement('div');
  t.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);text-transform:uppercase;letter-spacing:.04em;margin-bottom:6px;';
  t.textContent = n ? 'Así quedarían los próximos días' : 'Así quedarían al volver al automático';
  box.appendChild(t);
  filas.forEach(x=>{
    const r = document.createElement('div');
    r.style.cssText = 'font-family:var(--font-mono);font-size:12px;line-height:1.6;'+(x.cambia ? 'color:var(--cream);font-weight:700;' : 'color:var(--muted);');
    r.textContent = (x.cambia ? '✎ ' : '· ')+lineaVistaPrevia(x, hoyISO);
    box.appendChild(r);
  });
  const btns = document.createElement('div'); btns.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;';
  const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'btn small'; ok.textContent = '✓ Confirmar cambio';
  ok.onclick = ()=>{ elegirBloqueDia(fechaISO, n, true); };
  const no = document.createElement('button'); no.type = 'button'; no.className = 'btn ghost small'; no.textContent = 'Cancelar';
  no.onclick = ()=>{ box.remove(); if(sel) sel.value = ''; };
  btns.appendChild(ok); btns.appendChild(no); box.appendChild(btns);
  host.appendChild(box);
}
// Desplegable con los bloques que quedan por delante. Con `host` (ficha del día) enseña la vista previa en un panel;
// sin `host` (vista de lista) pide confirmar con la vista previa en un aviso.
function crearSelectorBloque(fechaISO, info, host){
  const sel = document.createElement('select'); sel.className = 'status-select bloque-select';
  sel.style.cssText = 'width:auto;max-width:100%;';
  sel.setAttribute('aria-label', 'Cambiar el bloque de este día');
  sel.title = 'Cambiar el bloque de este día por uno de los que te quedan';
  const o0 = document.createElement('option'); o0.value = ''; o0.textContent = 'Bloque '+info.bloque+(info.color ? ' · '+info.color.toUpperCase() : '')+(info.bloqueElegido ? ' ✎' : '')+' ▾ cambiar…'; sel.appendChild(o0);
  if(info.bloqueElegido){
    const oa = document.createElement('option'); oa.value = 'auto'; oa.textContent = '↩ Volver al automático (bloque '+info.bloqueAuto+(info.bloqueAutoColor ? ' · '+info.bloqueAutoColor.toUpperCase() : '')+')'; sel.appendChild(oa);
  }
  bloquesProximos(fechaISO, info).forEach(o=>{
    const op = document.createElement('option'); op.value = String(o.n);
    const fam = bqFamilia(o.n) === 'g' ? 'grave' : 'menos grave';
    op.textContent = 'Bloque '+o.n+(o.color ? ' · '+o.color.toUpperCase() : '')+' ('+fam+')'+(o.fecha ? ' · tocaba el '+fechaCortaBq(o.fecha) : ' · más adelante');
    sel.appendChild(op);
  });
  sel.onclick = (e)=>{ e.stopPropagation(); };
  sel.onchange = ()=>{
    if(!sel.value) return;
    const n = sel.value === 'auto' ? 0 : Number(sel.value);
    if(host){ mostrarPanelCambioBloque(host, fechaISO, n, sel); return; }
    const filas = vistaPreviaBloque(fechaISO, n);
    const hoyISO = hoyLocalISO();
    const txt = (n ? 'Así quedarían los próximos días:\n\n' : 'Así quedarían al volver al automático:\n\n')+filas.map(x=> (x.cambia ? '✎ ' : '· ')+lineaVistaPrevia(x, hoyISO)).join('\n')+'\n\n¿Confirmar el cambio?';
    if(confirm(txt)) elegirBloqueDia(fechaISO, n, false); else sel.value = '';
  };
  return sel;
}
function textoRondaBloques(info){
  const r = info && info.ronda; if(!r) return '';
  const f = (nombre, x)=> nombre+' '+x.h+'/'+x.t+(x.adel ? ' (+'+x.adel+' adelantado'+(x.adel>1?'s':'')+')' : '');
  return 'Vuelta actual (contando este día) · '+f('Graves', r.g)+' · '+f('Menos graves', r.mg);
}
function buildElegirBloqueUI(d, info, fechaISO){
  const wrap = document.createElement('div');
  wrap.style.cssText = 'margin-top:8px;';
  const lab = document.createElement('div');
  lab.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--cream-dim);margin-bottom:6px;';
  lab.textContent = info.bloqueElegido
    ? '✎ Elegido por ti. Por calendario tocaba el bloque '+info.bloqueAuto+(info.bloqueAutoColor ? ' ('+info.bloqueAutoColor+')' : '')+'.'
    : 'Estudiar otro de los bloques que te quedan:';
  wrap.appendChild(lab);
  wrap.appendChild(crearSelectorBloque(fechaISO, info, wrap));
  const ronda = textoRondaBloques(info);
  if(ronda){
    const rl = document.createElement('div');
    rl.style.cssText = 'margin-top:6px;font-family:var(--font-mono);font-size:12px;color:var(--cream);';
    rl.textContent = '📊 '+ronda;
    wrap.appendChild(rl);
  }
  const nota = document.createElement('div');
  nota.style.cssText = 'margin-top:6px;font-family:var(--font-mono);font-size:11px;color:var(--muted);line-height:1.5;';
  nota.textContent = 'Solo salen los bloques que aún no has dado en esta vuelta. Al elegir uno verás cómo quedan los días siguientes antes de confirmar.';
  wrap.appendChild(nota);
  return wrap;
}
function openDayModal(d, info, modo){
  if(modo){ diaModalModo = modo; _secAbiertas = {}; if(modo==='tiempos') _secAbiertas['Tareas del día'] = true; } // abrir un día desde el calendario: todo cerrado (salvo las tareas en el calendario de tiempos)
  const verTiempo = (diaModalModo==='todo' || diaModalModo==='tiempos');
  const verEstudio = (diaModalModo==='todo' || diaModalModo==='estudio');
  const verClases = (diaModalModo==='todo' || diaModalModo==='tiempos');
  const verSim = (diaModalModo==='todo' || diaModalModo==='tiempos');
  const [y,m] = currentMonthKey.split('-').map(Number);
  info = info || {};
  const jsDow = (info.dow===undefined || info.dow===null) ? new Date(y, m-1, d).getDay() : info.dow;
  const status = info.status || 'ESTUDIO';
  const fechaISO = currentMonthKey+'-'+pad2(d);
  const esHoy = (fechaISO === hoyLocalISO());

  document.getElementById('dayModalTitle').textContent = d+' de '+MESES[m-1]+' '+y;
  const statusTxt = status==='ESTUDIO' ? 'Día de estudio' : status==='BAREMO' ? 'Día de baremo' : statusLabel(status);
  document.getElementById('dayModalSub').textContent = DOW[(jsDow===0?6:jsDow-1)] + ' · ' + statusTxt + (esHoy ? ' · HOY' : '');
  const body = document.getElementById('dayModalBody');
  body.innerHTML = '';
  body.classList.add('dia-color'); // mismos colores en todos los calendarios

  if(verTiempo){ try{ buildTiempoSection(body, info, fechaISO); }catch(e){ console.error('Tiempo del día', e); } }

  /* ---------- 1. Tareas del día (solo días de estudio) ---------- */
  if((verEstudio || diaModalModo==='tiempos') && status === 'ESTUDIO'){
    try{
      const {body:sb} = daySection(body, 'Tareas del día');
      const dticks = info.ticks || {};
      // El test de arrastre es SIEMPRE lo primero del día: va antes que cualquier otra tarea.
      addArrastreTestRow(sb, fechaISO);
      const helpNote = document.createElement('div');
      helpNote.className = 'tick-help';
      helpNote.style.marginBottom = '12px';
      helpNote.innerHTML = '☑ Marca la casilla solo si <strong>NO</strong> has completado esa tarea (se repetirá el próximo día que toque).';
      sb.appendChild(helpNote);

      if(Array.isArray(info.temasDelDia)){
        const bRow = document.createElement('div'); bRow.className='modal-row '+(info.bloqueTipo==='grave'?'mr-grave':'mr-mgrave')+' bc-'+info.color; bRow.style.flexWrap='wrap';
        const bLeft = document.createElement('div'); bLeft.style.cssText='flex:1;min-width:0;';
        const bHead = document.createElement('div');
        bHead.innerHTML = '<span class="tag '+(info.bloqueTipo==='grave'?'tag-grave':'tag-mgrave')+'">BLOQUE '+info.bloque+'</span>'+
          '<span class="colorpill '+info.color+'">'+info.color+'</span>';
        bLeft.appendChild(bHead);
        try{ bLeft.appendChild(buildElegirBloqueUI(d, info, fechaISO)); }catch(e){ console.error('Elegir bloque', e); }
        // Al lado de cada tema del bloque va su propio control de vuelta (Pendiente / Nota test /
        // No test / No tiempo / Solo lectura), igual que en «Temario y notas» — escribe en el mismo
        // sitio (state.ticks) así que se ve automáticamente en Progreso sin nada más que hacer aquí.
        info.temasDelDia.forEach(t=>{
          const line = document.createElement('div'); line.className='modal-tema-line tc-'+(t.color||info.color);
          const txt = document.createElement('span'); txt.className='tema-line-txt';
          txt.innerHTML = '• '+(t.clase?t.clase:t.nombre)+(t.clase?' <span style="color:var(--muted);font-family:var(--font-mono);font-size:12px;">('+t.nombre+')</span>':'');
          line.appendChild(txt);
          line.appendChild(tiempoMini((state.tiempos.temas||{})[t.key], v=>setTiempoTema(t.key, v), t.clase?t.clase:t.nombre, 'tema|'+t.key));
          line.appendChild(buildQuickVueltaControl(t.key, GROUP_MAX_NOTA.Bloques, fechaISO));
          bLeft.appendChild(line);
        });
        const bFoot = document.createElement('div');
        bFoot.style.cssText = 'margin-top:6px;font-family:var(--font-mono);font-size:12px;color:var(--muted);';
        bFoot.textContent = info.unify
          ? 'Modo repaso final: se estudia el bloque completo (azul + morado) en un solo día.'
          : 'El resto de temas de este bloque tocará la próxima vez que aparezca ('+(info.color==='azul'?'morado':'azul')+'). Si marcas que NO lo has completado, este mismo bloque se repetirá el próximo día que toque en vez de avanzar.';
        bLeft.appendChild(bFoot);
        bRow.appendChild(bLeft);
        const bCb = document.createElement('input'); bCb.type='checkbox'; bCb.className='day-tick';
        bCb.checked = !!dticks.bloque; bCb.title='Marcar bloque como NO completado';
        bCb.setAttribute('aria-label', bCb.title);
        bCb.onchange = ()=>{ setDayTick(currentMonthKey, d, 'bloque', bCb.checked); renderCalendar(); };
        bRow.appendChild(bCb);
        sb.appendChild(bRow);
      }

      if(info.leveInfo){
        addModalRow(sb, 'tag-leve', 'LEVE', 'Leve '+info.leveNum+' — '+(info.leveInfo.clase?info.leveInfo.clase:info.leveInfo.nombre)+(info.leveInfo.clase?' ('+info.leveInfo.nombre+')':''), {monthKey:currentMonthKey, day:d, stream:'leve', checked:dticks.leve}, {key:info.leveInfo.key, maxNota:GROUP_MAX_NOTA.Leves}, fechaISO, 'leve');
      }
      if(info.inglesNum){
        addModalRow(sb, 'tag-ing', 'INGLÉS', 'Tema '+info.inglesNum+' / '+INGLES_TOTAL, {monthKey:currentMonthKey, day:d, stream:'ingles', checked:dticks.ingles}, {key:'ingles-'+info.inglesNum, maxNota:GROUP_MAX_NOTA['Inglés']}, fechaISO, 'ingles');
      }
      if(info.diaTipo === 'examenes'){
        // Lunes, miércoles y viernes: carpeta «Exámenes oficiales» con los tres exámenes.
        const fol = carpetaExamenes(false);
        if(info.psico) addModalRow(fol.body, 'tag-psico', 'EXAMEN PSICOTÉCNICO', info.psico, {monthKey:currentMonthKey, day:d, stream:'psico', checked:dticks.psico}, {key:'psico-'+info.psicoIdx, maxNota:GROUP_MAX_NOTA['Psicotécnicos']}, fechaISO, 'psico');
        if(info.iexam) addModalRow(fol.body, 'tag-iexam', 'EXAMEN INGLÉS', info.iexam, {monthKey:currentMonthKey, day:d, stream:'iexam', checked:dticks.iexam}, {key:'iexam-'+info.iexamIdx, maxNota:GROUP_MAX_NOTA['Examen inglés']}, fechaISO, 'iexam');
        if(info.oexam) addModalRow(fol.body, 'tag-oexam', 'EXAMEN ORTOGRAFÍA', info.oexam, {monthKey:currentMonthKey, day:d, stream:'oexam', checked:dticks.oexam}, {key:'oexam-'+info.oexamIdx}, fechaISO, 'oexam');
        sb.appendChild(fol.el);
        if(info.entreno) addModalRow(sb, 'tag-entreno', 'ENTRENO', 'Día de entreno físico', {monthKey:currentMonthKey, day:d, stream:'entreno', checked:dticks.entreno}, null, fechaISO, 'entreno');
      } else {
        if(info.iexam) addModalRow(sb, 'tag-iexam', 'EXAMEN INGLÉS', info.iexam, {monthKey:currentMonthKey, day:d, stream:'iexam', checked:dticks.iexam}, {key:'iexam-'+info.iexamIdx, maxNota:GROUP_MAX_NOTA['Examen inglés']}, fechaISO, 'iexam');
        if(info.oexam) addModalRow(sb, 'tag-oexam', 'EXAMEN ORTOGRAFÍA', info.oexam, {monthKey:currentMonthKey, day:d, stream:'oexam', checked:dticks.oexam}, {key:'oexam-'+info.oexamIdx}, fechaISO, 'oexam');
        if(info.entreno) addModalRow(sb, 'tag-entreno', 'ENTRENO', 'Día de entreno físico', {monthKey:currentMonthKey, day:d, stream:'entreno', checked:dticks.entreno}, null, fechaISO, 'entreno');
        if(info.psico) addModalRow(sb, 'tag-psico', 'EXAMEN PSICOTÉCNICO', info.psico, {monthKey:currentMonthKey, day:d, stream:'psico', checked:dticks.psico}, {key:'psico-'+info.psicoIdx, maxNota:GROUP_MAX_NOTA['Psicotécnicos']}, fechaISO, 'psico');
      }
      if(info.diaTipo !== 'examenes') addOrtoGramRow(sb, {monthKey:currentMonthKey, day:d, stream:'orto', checked:dticks.orto}, fechaISO, info.ortoSes);
    }catch(err){
      // Pase lo que pase con las tareas del día, las notas siguen funcionando: el aviso es
      // solo para saber que ahí ha fallado algo.
      const warn = document.createElement('div'); warn.className='day-warn';
      warn.textContent = 'No se han podido pintar las tareas de este día ('+(err && err.message ? err.message : 'error desconocido')+'). El resto del día sigue funcionando con normalidad.';
      body.appendChild(warn);
      try{ console.error('Error pintando las tareas del día', err); }catch(e){}
    }
  }

  /* ---------- 1b. Día de recuperación (cualquier tipo de día) ---------- */
  if(verEstudio || diaModalModo==='tiempos') try{
    buildDiaRecuperacion(body, fechaISO, ()=>{ renderCalendar(); renderArrastre(); });
  }catch(err){
    try{ console.error('Error pintando el día de recuperación', err); }catch(e){}
  }

  /* ---------- 1b-bis. Estudio de baremo (materias extra: autoescuela, inglés Cambridge…) ---------- */
  if(verEstudio) try{
    if(status === 'BAREMO' || baremoDia(fechaISO).length){
      if(_secAbiertas['Estudio de baremo'] === undefined) _secAbiertas['Estudio de baremo'] = true;
      buildDiaBaremo(body, fechaISO, ()=>{ renderCalendar(); });
    }
    if(status === 'BAREMO' || (state.baremoAdelanto || {})[fechaISO]){
      if(_secAbiertas['Avanzar temario (baremo)'] === undefined && (state.baremoAdelanto || {})[fechaISO]) _secAbiertas['Avanzar temario (baremo)'] = true;
      buildBaremoAvance(body, fechaISO, status, ()=>{ renderCalendar(); });
    }
    if(status === 'BAREMO' || baremoRepasoDia(fechaISO).length){
      if(_secAbiertas['Repaso extra (baremo)'] === undefined && baremoRepasoDia(fechaISO).length) _secAbiertas['Repaso extra (baremo)'] = true;
      buildBaremoRepaso(body, fechaISO, ()=>{ renderCalendar(); });
    }
  }catch(err){
    try{ console.error('Error pintando el estudio de baremo', err); }catch(e){}
  }

  /* ---------- 1c. Agenda personal (solo desde «Todo incluido»): detalle de las tareas del día ---------- */
  // En la celda del calendario solo sale el aviso 📝 con el nº de tareas; aquí se ven con todo su detalle.
  if(diaModalModo==='todo') try{
    const lista = agendaOrdenar(agendaDia(fechaISO));
    if(lista.length && _secAbiertas['Agenda personal'] === undefined) _secAbiertas['Agenda personal'] = true;
    const {body:sb, setResumen:resAg} = daySection(body, 'Agenda personal');
    const pintarResumen = ()=>{
      const l = agendaDia(fechaISO), pend = l.filter(e=> !e.ok).length;
      resAg(l.length ? (l.length+(l.length===1?' tarea':' tareas')+(pend ? ' · '+pend+' pendiente'+(pend===1?'':'s') : ' · todo hecho')) : 'ninguna');
    };
    pintarResumen();
    if(!lista.length){
      const vacio = document.createElement('div'); vacio.className='ag-empty'; vacio.textContent = 'No hay tareas personales este día.';
      sb.appendChild(vacio);
    } else {
      const wrap = document.createElement('div'); wrap.className='ag-list';
      lista.forEach(ev=>{
        const row = document.createElement('div'); row.className='ag-row'+(ev.ok ? ' done' : '');
        const chk = document.createElement('input'); chk.type='checkbox'; chk.className='ag-check'; chk.checked = !!ev.ok;
        chk.setAttribute('aria-label','Hecha: '+(ev.t||'tarea'));
        chk.onchange = ()=>{
          agendaSetOk(ev, fechaISO, chk.checked);
          row.classList.toggle('done', chk.checked);
          pintarResumen();
          agendaCambiado();
        };
        row.appendChild(chk);
        const rg = agendaRango(ev) || (ev.d>0 ? agendaFmtDur(ev.d) : '');
        const hora = document.createElement('span'); hora.className='ag-row-h'+(rg ? '' : ' none'); hora.textContent = rg || 'Sin hora';
        row.appendChild(hora);
        row.appendChild(agendaTituloNodo(ev));
        if(ev.d>0 && agendaHoraAMin(ev.h)!==null){
          const du = document.createElement('span'); du.className='ag-row-d'; du.textContent = agendaFmtDur(ev.d);
          row.appendChild(du);
        }
        wrap.appendChild(row);
      });
      sb.appendChild(wrap);
    }
    const btn = document.createElement('button'); btn.type='button'; btn.className='btn ghost small'; btn.style.marginTop='10px';
    btn.textContent = lista.length ? '✎ Editar en el Calendario personal' : '＋ Apuntar tarea';
    btn.onclick = ()=>{ document.getElementById('dayModal').classList.remove('open'); openAgendaDayModal(fechaISO); };
    sb.appendChild(btn);
  }catch(err){
    try{ console.error('Error pintando la agenda personal del día', err); }catch(e){}
  }

  /* ---------- 2. Clases de este día ---------- */
  if(verClases){
    const {body:sb, setResumen:resClases} = daySection(body, 'Clases de este día');
    { const ce = (state.claseCal[currentMonthKey]||{})[d] || {}; let nCl = 0;
      ['conocimientos','ingles','psico','psicoExtra','orto','seminarios'].forEach(k=>{ if(Array.isArray(ce[k])) nCl += ce[k].length; });
      resClases(nCl ? String(nCl) : 'ninguna'); }
    sb.appendChild(tiempoFilaDia('Duración de la clase', fechaISO, 'clase'));
    sb.appendChild(tiempoFilaDia('Estudio dedicado a la clase', fechaISO, 'estudioClase'));
    const host = document.createElement('div');
    sb.appendChild(host);
    renderDayClasesEditor(host, d, jsDow);
  }

  /* ---------- 3. Simulacro ---------- */
  if(verSim){
    const {body:sb} = daySection(body, 'Simulacro');
    sb.appendChild(tiempoFilaDia('Tiempo del test', fechaISO, 'test'));
    const refreshSimEverything = ()=>{
      renderSimCalendar();
      renderSimulacrosList();
      renderSimulacrosPendientes();
      renderHomeDash();
    };

    const row = document.createElement('div'); row.className='clase-select-row';
    row.innerHTML = '<label>¿Hubo simulacro este día?</label>';
    const sel = document.createElement('select');
    sel.setAttribute('aria-label','Simulacro este día');
    sel.appendChild(new Option('— Ninguno —',''));
    sel.appendChild(new Option('Sí, hubo simulacro','SIMULACRO'));
    sel.value = buscarSimulacroPorFecha(fechaISO) ? 'SIMULACRO' : '';
    sel.onchange = ()=>{
      if(sel.value==='SIMULACRO'){
        if(!buscarSimulacroPorFecha(fechaISO)) crearSimulacroEnFecha(fechaISO, d, m, y);
        scheduleSave();
        refreshSimEverything();
        openDayModal(d, info); // repinta la ficha ya con los campos de edición del simulacro
      } else {
        const sim = buscarSimulacroPorFecha(fechaISO);
        if(sim){
          const label = sim.nombre || 'este simulacro';
          const tieneAlgo = !!(sim.nota || sim.conocimientos!=null || sim.ingles!=null || sim.psico!=null || sim.orto || sim.gram);
          if(tieneAlgo && !confirm('«'+label+'» se quitará de este día. No se pierde nada: pasa al tablón de «Simulacros pendientes», de donde podrás colocarlo en otro día más adelante. ¿Seguro?')){
            sel.value = 'SIMULACRO';
            return;
          }
          devolverSimulacroAPendientes(sim);
          refreshSimEverything();
          openDayModal(d, info);
        }
      }
    };
    row.appendChild(sel);
    sb.appendChild(row);

    const sim = buscarSimulacroPorFecha(fechaISO);
    if(sim){
      const nameRow = document.createElement('div'); nameRow.className='clase-note-row';
      nameRow.innerHTML = '<label for="dayModalSimNombreInp">Nombre del simulacro</label>';
      const nameInp = document.createElement('input');
      nameInp.type = 'text'; nameInp.id = 'dayModalSimNombreInp'; nameInp.className='sim-name-input';
      nameInp.value = sim.nombre || '';
      nameInp.setAttribute('aria-label','Nombre del simulacro');
      nameInp.oninput = ()=>{ sim.nombre = nameInp.value; scheduleSave(); };
      nameInp.onblur = refreshSimEverything;
      nameRow.appendChild(nameInp);
      sb.appendChild(nameRow);

      sb.appendChild(buildSimScoreFields(sim, {onChange: refreshSimEverything}));

      const notaRow = document.createElement('div'); notaRow.className='clase-note-row';
      notaRow.innerHTML = '<label for="dayModalSimNotaTa">Sensaciones / notas</label>';
      const notaTa = document.createElement('textarea');
      notaTa.id = 'dayModalSimNotaTa'; notaTa.className = 'note-inline';
      notaTa.placeholder = 'Sensaciones, aciertos, fallos a repasar…';
      notaTa.value = sim.nota || '';
      notaTa.oninput = ()=>{ sim.nota = notaTa.value; scheduleSave(); };
      notaTa.onblur = refreshSimEverything;
      notaRow.appendChild(notaTa);
      sb.appendChild(notaRow);

      const goBtn = document.createElement('button');
      goBtn.type = 'button'; goBtn.className = 'btn small ghost';
      goBtn.style.marginTop = '10px';
      goBtn.textContent = 'Ver todos los simulacros en su pestaña →';
      goBtn.onclick = ()=>{
        document.getElementById('dayModal').classList.remove('open');
        const tabBtn = document.querySelector('.tab-btn[data-tab="simulacros"]');
        if(tabBtn) tabBtn.click();
      };
      sb.appendChild(goBtn);
    } else {
      // Sin simulacro todavía en este día: si hay algo en el tablón de pendientes, se puede
      // colocar aquí directamente en vez de crear uno nuevo desde cero.
      const pendWrap = document.createElement('div'); pendWrap.style.marginTop = '10px';
      sb.appendChild(pendWrap);
      const list = ensureSimulacrosPendientes().slice().sort((a,b)=> (a.disponibleDesde||'').localeCompare(b.disponibleDesde||''));
      if(list.length){
        const lbl = document.createElement('div');
        lbl.style.cssText = 'font-family:var(--font-mono);font-size:12px;text-transform:uppercase;color:var(--cream-dim);letter-spacing:.05em;margin-bottom:6px;';
        lbl.textContent = 'O coloca aquí un simulacro pendiente';
        pendWrap.appendChild(lbl);
        const opts = document.createElement('div'); opts.className = 'clase-quiz-options';
        list.forEach(item=>{
          const isBlocked = !!(item.disponibleDesde && item.disponibleDesde > fechaISO);
          const b = document.createElement('button'); b.type='button'; b.className='clase-quiz-opt';
          b.textContent = (item.nombre||'Simulacro') + (isBlocked ? ' (disponible desde '+formatFechaEs(item.disponibleDesde)+')' : '');
          if(isBlocked){
            b.disabled = true;
            b.title = 'Este simulacro estará disponible a partir del '+formatFechaEs(item.disponibleDesde);
          } else {
            b.onclick = ()=>{
              colocarSimulacroPendienteEnFecha(item.id, fechaISO);
              refreshSimEverything();
              openDayModal(d, info);
            };
          }
          opts.appendChild(b);
        });
        pendWrap.appendChild(opts);
      }
    }
  }

  /* ---------- 4. Notas del día ---------- */
  if(verEstudio){
    const {body:sb, title, setResumen:resNotas} = daySection(body, 'Notas del día');
    resNotas((state.notes[dayNoteKey(currentMonthKey, d)] || '').trim() ? 'con notas' : 'vacías');
    const flash = document.createElement('span'); flash.className='day-saved-flash'; flash.textContent='guardado';
    title.appendChild(flash);
    let flashTimer = null;
    const marcarGuardado = ()=>{
      flash.classList.add('on');
      clearTimeout(flashTimer);
      flashTimer = setTimeout(()=> flash.classList.remove('on'), 1200);
    };

    const noteKey = dayNoteKey(currentMonthKey, d);
    const notaTa = document.createElement('textarea');
    notaTa.className = 'note-inline'; notaTa.id = 'dayNotaTa';
    notaTa.placeholder = 'Apuntes, dudas, recordatorios de este día…';
    notaTa.value = state.notes[noteKey] || '';
    notaTa.setAttribute('aria-label','Notas del día '+d);
    notaTa.oninput = ()=>{ state.notes[noteKey] = notaTa.value; scheduleSave(); marcarGuardado(); };
    notaTa.onblur = ()=> renderCalendar();
    sb.appendChild(notaTa);

    // Tablón de notas pendientes: desplegable para traer una nota apuntada a este día, y
    // un formulario plegable para apuntar una nota nueva sin salir del calendario.
    const pendWrap = document.createElement('div');
    sb.appendChild(pendWrap);

    function renderPendingNotes(){
      pendWrap.innerHTML = '';
      if(!Array.isArray(state.notasPendientes)) state.notasPendientes = [];
      const lista = state.notasPendientes.slice().sort((a,b)=> (a.disponibleDesde||'').localeCompare(b.disponibleDesde||''));
      const row = document.createElement('div'); row.className='day-pend-row';

      const sel = document.createElement('select');
      sel.setAttribute('aria-label','Elegir una nota pendiente para añadirla a este día');
      const addBtn = document.createElement('button');
      addBtn.type='button'; addBtn.className='day-mini-btn primary'; addBtn.textContent='➕ Añadir al día';

      if(!lista.length){
        sel.appendChild(new Option('No tienes notas pendientes apuntadas',''));
        sel.disabled = true;
        addBtn.disabled = true;
      } else {
        sel.appendChild(new Option('Traer una nota pendiente…',''));
        lista.forEach(item=>{
          const bloqueada = !!(item.disponibleDesde && item.disponibleDesde > fechaISO);
          const o = new Option(item.texto + (bloqueada ? ' (disponible desde '+formatFechaEs(item.disponibleDesde)+')' : ''), item.id);
          o.disabled = bloqueada;
          sel.appendChild(o);
        });
        addBtn.disabled = true;
        sel.onchange = ()=>{ addBtn.disabled = (sel.value===''); };
        addBtn.onclick = ()=>{
          const item = state.notasPendientes.find(x=>x.id===sel.value);
          if(!item) return;
          const actual = state.notes[noteKey] || '';
          state.notes[noteKey] = (actual && actual.trim()) ? (actual+'\n'+item.texto) : item.texto;
          const i = state.notasPendientes.findIndex(x=>x.id===item.id);
          if(i>-1) state.notasPendientes.splice(i,1);
          notaTa.value = state.notes[noteKey];
          scheduleSave();
          marcarGuardado();
          renderCalendar();
          renderNotasPendientes();
          renderPendingNotes();
        };
      }
      row.appendChild(sel);
      row.appendChild(addBtn);

      const newBtn = document.createElement('button');
      newBtn.type='button'; newBtn.className='day-mini-btn'; newBtn.textContent='✎ Apuntar nota nueva';
      row.appendChild(newBtn);
      pendWrap.appendChild(row);

      // Formulario plegable para crear una nota pendiente desde aquí mismo.
      const nuevo = document.createElement('div'); nuevo.className='day-newnote';
      const txtInp = document.createElement('input');
      txtInp.type='text'; txtInp.placeholder='¿Qué quieres apuntar?';
      txtInp.setAttribute('aria-label','Texto de la nota pendiente');
      const fechaInp = document.createElement('input');
      fechaInp.type='date';
      fechaInp.setAttribute('aria-label','Disponible a partir de (opcional)');
      const acciones = document.createElement('div'); acciones.className='day-pend-row';
      const guardarBtn = document.createElement('button'); guardarBtn.type='button'; guardarBtn.className='day-mini-btn primary';
      guardarBtn.textContent = '💾 Guardar en pendientes';
      const aquiBtn = document.createElement('button'); aquiBtn.type='button'; aquiBtn.className='day-mini-btn';
      aquiBtn.textContent = '⤵ Añadir directamente a este día';
      acciones.appendChild(guardarBtn); acciones.appendChild(aquiBtn);
      nuevo.appendChild(txtInp); nuevo.appendChild(fechaInp); nuevo.appendChild(acciones);
      pendWrap.appendChild(nuevo);

      newBtn.onclick = ()=>{
        nuevo.classList.toggle('open');
        if(nuevo.classList.contains('open')) txtInp.focus();
      };
      guardarBtn.onclick = ()=>{
        const t = txtInp.value.trim();
        if(!t) return;
        state.notasPendientes.push({id: Date.now()+'-'+Math.random(), texto:t, disponibleDesde: fechaInp.value || null});
        txtInp.value=''; fechaInp.value='';
        scheduleSave();
        marcarGuardado();
        renderNotasPendientes();
        renderPendingNotes();
      };
      aquiBtn.onclick = ()=>{
        const t = txtInp.value.trim();
        if(!t) return;
        const actual = state.notes[noteKey] || '';
        state.notes[noteKey] = (actual && actual.trim()) ? (actual+'\n'+t) : t;
        notaTa.value = state.notes[noteKey];
        txtInp.value=''; fechaInp.value='';
        scheduleSave();
        marcarGuardado();
        renderCalendar();
        renderPendingNotes();
      };
    }
    renderPendingNotes();
  }

  aplicarModoFocoDia();
  document.getElementById('dayModal').classList.add('open');
  const modalBox = document.querySelector('#dayModal .modal');
  if(modalBox) modalBox.scrollTop = 0;
}

/* Editor de clases del día, embebido en el modal del calendario principal: enseña las
   clases ya registradas (con "×" para quitarlas) y un formulario corto para añadir otra,
   sin tener que ir al calendario de clases. Escribe exactamente en el mismo sitio
   (state.claseCal), así que se ve igual en los dos calendarios y en la pestaña Clases. */
function renderDayClasesEditor(host, d, jsDow){
  host.innerHTML = '';
  const entry = ensureClaseCalDay(currentMonthKey, d);
  const MATERIAS = getClaseMateriasDef().concat([SEMINARIO_DEF]);
  const fecha = currentMonthKey+'-'+pad2(d);

  const repintar = ()=>{
    scheduleSave();
    renderClaseCalendar();
    renderClasesPendientes();
    renderDayClasesEditor(host, d, jsDow);
  };

  /* --- Clases ya registradas --- */
  const chips = document.createElement('div'); chips.className='cclase-pills';
  const addPill = (cls, text, onRemove, esParcial)=>{
    const pill = document.createElement('span'); pill.className='cclase-pill p-'+cls;
    pill.appendChild(document.createTextNode(text + (esParcial ? ' · parte' : '')));
    const del = document.createElement('button');
    del.type='button'; del.className='cclase-pill-del'; del.textContent='×';
    del.title = 'Quitar esta clase'; del.setAttribute('aria-label','Quitar '+text);
    del.onclick = ()=>{ onRemove(); repintar(); };
    pill.appendChild(del);
    chips.appendChild(pill);
  };
  const esParcial = (cat, v)=> (entry.parciales||[]).indexOf(claseParcialKey(cat, v)) > -1;

  (entry.conocimientos||[]).slice().sort((a,b)=>a-b).forEach(t=>{
    addPill('con', 'CON · Tema '+t, ()=>{
      const i = entry.conocimientos.indexOf(t); if(i>-1) entry.conocimientos.splice(i,1);
      quitarClaseParcial(entry,'conocimientos',t);
      removeClaseNotaTag(entry, 'Conocimientos', 'Tema '+t);
      devolverClaseAPendientes('conocimientos', t, 'Tema '+t, false);
    }, esParcial('conocimientos', t));
  });
  (entry.ingles||[]).slice().sort((a,b)=>a-b).forEach(l=>{
    addPill('ing', 'ING · Lesson '+l, ()=>{
      const i = entry.ingles.indexOf(l); if(i>-1) entry.ingles.splice(i,1);
      quitarClaseParcial(entry,'ingles',l);
      removeClaseNotaTag(entry, 'Inglés', 'Lesson '+l);
      devolverClaseAPendientes('ingles', l, 'Lesson '+l, false);
    }, esParcial('ingles', l));
  });
  (entry.psico||[]).slice().sort((a,b)=>a-b).forEach(idx=>{
    addPill('psi', 'PSI · '+PSICO_ITEMS[idx], ()=>{
      const i = entry.psico.indexOf(idx); if(i>-1) entry.psico.splice(i,1);
      quitarClaseParcial(entry,'psico',idx);
      removeClaseNotaTag(entry, 'Psicotécnicos', PSICO_ITEMS[idx]);
      devolverClaseAPendientes('psico', idx, PSICO_ITEMS[idx], false);
    }, esParcial('psico', idx));
  });
  (entry.psicoExtra||[]).forEach((n,i)=>{
    if(!n || !n.trim()) return;
    addPill('psi', 'PSI · '+n, ()=>{
      entry.psicoExtra.splice(i,1);
      removeClaseNotaTag(entry, 'Psicotécnicos', n);
      devolverClaseAPendientes('psico', null, n, true);
    }, false);
  });
  [['orto','ORT/GRAM','Ortografía y gramática']].forEach(([arrKey, tag, label])=>{
    (entry[arrKey]||[]).forEach((n,i)=>{
      const visible = (n && n.trim()) ? n : 'Clase '+(i+1);
      addPill(arrKey, tag+' · '+visible, ()=>{
        entry[arrKey].splice(i,1);
        removeClaseNotaTag(entry, label, n || '');
        devolverClaseAPendientes(arrKey, n || '', n || '', false);
      }, false);
    });
  });

  if(!chips.children.length && !(entry.seminarios||[]).length){
    const empty = document.createElement('span'); empty.className='cclase-empty';
    empty.textContent = 'Sin clases registradas este día.';
    chips.appendChild(empty);
  }
  host.appendChild(chips);

  // Seminarios ya registrados: título y notas editables aquí mismo.
  (entry.seminarios||[]).forEach((sm,i)=>{
    const box = document.createElement('div'); box.className='clase-sem-item'; box.style.marginTop='8px';
    const top = document.createElement('div'); top.className='clase-named-item';
    const tag = document.createElement('span'); tag.className='cclase-pill p-sem'; tag.textContent='SEM';
    const inp = document.createElement('input'); inp.type='text'; inp.placeholder='¿De qué trata el seminario?'; inp.value = sm.titulo||'';
    inp.setAttribute('aria-label','Título del seminario #'+(i+1));
    inp.oninput = ()=>{ sm.titulo = inp.value; scheduleSave(); };
    inp.onblur = ()=> renderClaseCalendar();
    const rm = document.createElement('button'); rm.type='button'; rm.textContent='×'; rm.setAttribute('aria-label','Quitar este seminario');
    rm.onclick = ()=>{ const q = entry.seminarios.splice(i,1)[0]; devolverSeminarioAPendientes(q); repintar(); };
    top.appendChild(tag); top.appendChild(inp); top.appendChild(rm);
    const ta = document.createElement('textarea'); ta.className='note-inline'; ta.placeholder='Notas del seminario…'; ta.value = sm.notas||'';
    ta.setAttribute('aria-label','Notas del seminario #'+(i+1));
    ta.oninput = ()=>{ sm.notas = ta.value; scheduleSave(); };
    box.appendChild(top); box.appendChild(ta);
    host.appendChild(box);
  });

  /* --- Añadir una clase --- */
  const form = document.createElement('div'); form.style.marginTop='10px';

  const matSel = document.createElement('select'); matSel.className='day-status-select';
  matSel.setAttribute('aria-label','Materia de la clase');
  matSel.appendChild(new Option('➕ Añadir una clase…',''));
  // Del tablón de pendientes también se puede tirar directamente desde aquí.
  const pendientes = (state.clasesPendientes||[]).filter(p=> !(p.disponibleDesde && p.disponibleDesde > fecha));
  if(pendientes.length) matSel.appendChild(new Option('— De las clases pendientes —','__pend__'));
  MATERIAS.forEach(mat=> matSel.appendChild(new Option(mat.label, mat.key)));
  form.appendChild(matSel);

  const detalle = document.createElement('div'); detalle.style.marginTop='8px';
  form.appendChild(detalle);

  matSel.onchange = ()=>{
    detalle.innerHTML = '';
    if(matSel.value === '') return;

    if(matSel.value === '__pend__'){
      const row = document.createElement('div'); row.className='day-pend-row';
      const sel = document.createElement('select');
      sel.setAttribute('aria-label','Elegir una clase pendiente');
      sel.appendChild(new Option('Elegir…',''));
      pendientes.forEach(p=>{
        const mat = MATERIAS.find(mm=>mm.key===p.materiaKey);
        sel.appendChild(new Option((mat?mat.label:p.materiaKey)+' — '+p.temaLabel, p.id));
      });
      const btn = document.createElement('button'); btn.type='button'; btn.className='day-mini-btn primary';
      btn.textContent = 'Añadir'; btn.disabled = true;
      sel.onchange = ()=>{ btn.disabled = (sel.value===''); };
      btn.onclick = ()=>{
        const p = state.clasesPendientes.find(x=>x.id===sel.value);
        if(!p) return;
        const mat = MATERIAS.find(mm=>mm.key===p.materiaKey);
        if(!mat) return;
        if(mat.key==='seminario'){
          if(!Array.isArray(entry.seminarios)) entry.seminarios = [];
          entry.seminarios.push({titulo:p.temaLabel||'', notas:p.nota||''});
        } else if(mat.kind==='text'){
          if(!Array.isArray(entry[mat.arrKey])) entry[mat.arrKey] = [];
          entry[mat.arrKey].push(p.temaLabel || '');
        } else if(p.useExtra){
          if(!Array.isArray(entry[mat.extraArrKey])) entry[mat.extraArrKey] = [];
          entry[mat.extraArrKey].push(p.temaLabel);
        } else {
          if(!Array.isArray(entry[mat.arrKey])) entry[mat.arrKey] = [];
          if(entry[mat.arrKey].indexOf(p.temaValue) === -1) entry[mat.arrKey].push(p.temaValue);
        }
        const i = state.clasesPendientes.findIndex(x=>x.id===p.id);
        if(i>-1) state.clasesPendientes.splice(i,1);
        repintar();
      };
      row.appendChild(sel); row.appendChild(btn);
      detalle.appendChild(row);
      return;
    }

    const mat = MATERIAS.find(mm=>mm.key===matSel.value);
    if(!mat) return;
    const row = document.createElement('div'); row.className='day-pend-row';
    const btn = document.createElement('button'); btn.type='button'; btn.className='day-mini-btn primary';
    btn.textContent = 'Añadir';

    // Checkbox "¿esta clase cierra el tema?" — solo para materias con temas numerados.
    const completaWrap = document.createElement('label');
    completaWrap.className = 'clase-check-row';
    completaWrap.style.marginTop = '8px';
    const completaCb = document.createElement('input'); completaCb.type='checkbox'; completaCb.checked = true;
    completaWrap.appendChild(completaCb);
    completaWrap.appendChild(document.createTextNode('Con esta clase queda completo el tema (si quedan más partes, desmárcalo)'));

    if(mat.key === 'seminario'){
      const col = document.createElement('div'); col.style.cssText='display:flex;flex-direction:column;gap:6px;width:100%;';
      const inp = document.createElement('input'); inp.type='text'; inp.className='clase-quiz-text-input';
      inp.placeholder='¿De qué trata el seminario? (opcional)';
      const nt = document.createElement('textarea'); nt.className='note-inline'; nt.placeholder='Notas del seminario… (opcional)';
      col.appendChild(inp); col.appendChild(nt); col.appendChild(btn);
      detalle.appendChild(col);
      btn.onclick = ()=>{
        if(!Array.isArray(entry.seminarios)) entry.seminarios = [];
        entry.seminarios.push({titulo:inp.value.trim(), notas:nt.value.trim()});
        repintar();
      };
      return;
    }
    if(mat.kind === 'text'){
      const inp = document.createElement('input'); inp.type='text';
      inp.className='clase-quiz-text-input'; inp.placeholder='Nombre de la clase (p. ej. «Acentuación»)';
      row.appendChild(inp); row.appendChild(btn);
      detalle.appendChild(row);
      btn.onclick = ()=>{
        if(!Array.isArray(entry[mat.arrKey])) entry[mat.arrKey] = [];
        entry[mat.arrKey].push(inp.value.trim());
        repintar();
      };
      return;
    }

    const ya = Array.isArray(entry[mat.arrKey]) ? entry[mat.arrKey] : [];
    const disponibles = mat.options.filter(o=> ya.indexOf(o.value) === -1);
    const sel = document.createElement('select');
    sel.setAttribute('aria-label','Elegir tema de '+mat.label);
    sel.appendChild(new Option('Elegir…',''));
    disponibles.forEach(o=> sel.appendChild(new Option(o.label, o.value)));
    btn.disabled = true;
    sel.onchange = ()=>{ btn.disabled = (sel.value===''); };
    btn.onclick = ()=>{
      if(sel.value==='') return;
      const opt = disponibles.find(o=> String(o.value)===String(sel.value));
      if(!opt) return;
      if(!Array.isArray(entry[mat.arrKey])) entry[mat.arrKey] = [];
      entry[mat.arrKey].push(opt.value);
      setClaseParcial(entry, mat.key, opt.value, !completaCb.checked);
      repintar();
    };
    row.appendChild(sel); row.appendChild(btn);
    detalle.appendChild(row);
    detalle.appendChild(completaWrap);

    // Psicotécnicos admite además un nombre libre que no esté en la lista de pruebas.
    if(mat.kind === 'select-or-text'){
      const or = document.createElement('div'); or.className='clase-quiz-or'; or.textContent='O si no está en la lista, escríbelo:';
      detalle.appendChild(or);
      const row2 = document.createElement('div'); row2.className='day-pend-row';
      const inp = document.createElement('input'); inp.type='text'; inp.className='clase-quiz-text-input'; inp.placeholder='Escribe el examen';
      const btn2 = document.createElement('button'); btn2.type='button'; btn2.className='day-mini-btn'; btn2.textContent='Añadir';
      btn2.onclick = ()=>{
        if(!inp.value.trim()) return;
        if(!Array.isArray(entry[mat.extraArrKey])) entry[mat.extraArrKey] = [];
        entry[mat.extraArrKey].push(inp.value.trim());
        repintar();
      };
      row2.appendChild(inp); row2.appendChild(btn2);
      detalle.appendChild(row2);
    }
  };

  host.appendChild(form);

  /* --- Notas de la clase de ese día (las del calendario de clases) --- */
  const notaWrap = document.createElement('div'); notaWrap.className='clase-note-row'; notaWrap.style.marginTop='10px';
  notaWrap.innerHTML = '<label for="dayClaseNotaTa">Notas de las clases de este día</label>';
  const ta = document.createElement('textarea'); ta.className='note-inline'; ta.id='dayClaseNotaTa';
  ta.placeholder = 'Dudas, deberes, lo que te dijeron en clase…';
  ta.value = entry.nota || '';
  ta.oninput = ()=>{ entry.nota = ta.value; scheduleSave(); };
  ta.onblur = ()=> renderClaseCalendar();
  notaWrap.appendChild(ta);
  host.appendChild(notaWrap);
}
function addModalRow(body, tagClass, tag, txt, tickInfo, vueltaInfo, fechaISO, tiempoStream){
  const row = document.createElement('div'); row.className='modal-row';
  { const mt = /tag-(\w+)/.exec(tagClass||''); if(mt) row.classList.add('mr-'+mt[1]); } // color por tipo (grave, mgrave, leve, ing, psico…)
  if(vueltaInfo) row.style.flexWrap = 'wrap';
  const headWrap = document.createElement('div');
  headWrap.style.cssText = 'display:flex;align-items:center;gap:8px;flex:1;min-width:0;';
  const tagEl = document.createElement('span'); tagEl.className='tag '+tagClass; tagEl.style.marginTop='2px'; tagEl.textContent = tag;
  headWrap.appendChild(tagEl);
  const txtEl = document.createElement('span'); txtEl.style.cssText = 'font-size:13px;flex:1;'; txtEl.textContent = txt;
  headWrap.appendChild(txtEl);
  row.appendChild(headWrap);
  if(tiempoStream && fechaISO) row.appendChild(tiempoMiniTarea(fechaISO, tiempoStream, txt));
  if(tickInfo){
    const cb = document.createElement('input'); cb.type='checkbox'; cb.className='day-tick';
    cb.checked = !!tickInfo.checked; cb.title='Marcar como NO completado';
    cb.setAttribute('aria-label', 'Marcar "'+txt+'" como NO completado');
    cb.onchange = ()=>{ setDayTick(tickInfo.monthKey, tickInfo.day, tickInfo.stream, cb.checked); renderCalendar(); };
    row.appendChild(cb);
  }
  // Igual que en el bloque: control de vuelta al lado del tema (Leve, Inglés, Psicotécnico),
  // escribiendo directamente en state.ticks para que Progreso lo recoja sin nada manual.
  // Un desplegable deja elegir directamente qué vuelta quieres ver/editar (Vuelta 1,
  // Vuelta 2...) y muestra al momento su nota/comentario, esté pendiente o ya guardada.
  if(vueltaInfo){
    const quick = buildQuickVueltaControl(vueltaInfo.key, vueltaInfo.maxNota, fechaISO);
    quick.style.width = '100%';
    row.appendChild(quick);
  }
  body.appendChild(row);
}
/* Caja de notas de un tema/leve/inglés/psicotécnico, para usar dentro del modal del día.
   Empieza plegada (mostrando solo un botón) si todavía no hay nada escrito, y abierta si ya
   hay una nota guardada, para no alargar el modal de más en los temas sin comentarios. */
/* Ortografía y gramática no tienen "vueltas" numeradas como el resto del temario — cada
   test es simplemente Apto/No apto (igual que en la pestaña Temario y notas). Aquí se puede
   añadir un test de cada uno directamente desde el día, sin ir a esa pestaña; escribe en el
   mismo sitio (state.ortoTests), así que la cuenta de aptos/no aptos ya sale actualizada
   también en «Ortografía y gramática». */
function addOrtoGramRow(body, tickInfo, fechaISO, ses){
  const row = document.createElement('div'); row.className='modal-row'; row.style.flexWrap='wrap';
  const headWrap = document.createElement('div');
  headWrap.style.cssText = 'display:flex;align-items:center;gap:8px;flex:1;min-width:0;';
  const tagEl = document.createElement('span'); tagEl.className='tag tag-orto'; tagEl.style.marginTop='2px'; tagEl.textContent='ORTO-GRAMA';
  headWrap.appendChild(tagEl);
  const txtEl = document.createElement('span'); txtEl.style.cssText='font-size:13px;flex:1;'; txtEl.textContent='Ortografía y gramática diaria'+(ses ? ' · '+ortoSesTxt(ses) : '');
  headWrap.appendChild(txtEl);
  row.appendChild(headWrap);
  if(fechaISO) row.appendChild(tiempoMiniTarea(fechaISO, 'orto', 'Ortografía y gramática'));
  const cb = document.createElement('input'); cb.type='checkbox'; cb.className='day-tick';
  cb.checked = !!tickInfo.checked; cb.title='Marcar como NO completado';
  cb.setAttribute('aria-label', 'Marcar "Ortografía y gramática diaria" como NO completado');
  cb.onchange = ()=>{ setDayTick(tickInfo.monthKey, tickInfo.day, tickInfo.stream, cb.checked); renderCalendar(); };
  row.appendChild(cb);

  [['ortografia','Ortografía'], ['gramatica','Gramática']].forEach(([field,label])=>{
    const q = document.createElement('div'); q.className='modal-quick-orto'; q.style.width='100%';
    function paint(){
      q.innerHTML = '';
      const lbl = document.createElement('span'); lbl.className='oq-lbl'; lbl.textContent = label+':';
      q.appendChild(lbl);
      const addTest = (resultado)=>{
        if(!state.ortoTests[field]) state.ortoTests[field] = [];
        state.ortoTests[field].push({resultado});
        scheduleSave();
        renderAll();
        paint();
      };
      const aptoBtn = document.createElement('button'); aptoBtn.type='button'; aptoBtn.className='oq-btn oq-apto';
      aptoBtn.textContent = '✅ Apto'; aptoBtn.title = 'Añadir un test de '+label+' como Apto';
      aptoBtn.onclick = ()=> addTest('APTO');
      q.appendChild(aptoBtn);
      const noBtn = document.createElement('button'); noBtn.type='button'; noBtn.className='oq-btn oq-noapto';
      noBtn.textContent = '❌ No apto'; noBtn.title = 'Añadir un test de '+label+' como No apto';
      noBtn.onclick = ()=> addTest('NO_APTO');
      q.appendChild(noBtn);
      const tests = state.ortoTests[field] || [];
      const noAptos = tests.filter(t=>t.resultado==='NO_APTO').length;
      const count = document.createElement('span'); count.className='oq-count';
      count.textContent = tests.length
        ? (tests.length+' test'+(tests.length!==1?'s':'')+(noAptos?' · '+noAptos+' no apto'+(noAptos!==1?'s':''):''))
        : 'Sin tests todavía';
      q.appendChild(count);
    }
    paint();
    row.appendChild(q);
  });

  body.appendChild(row);
}
/* Test de arrastre diario: NO sigue el sistema de vueltas de los demás temas — es un test que
   se hace cada día con lo que se va arrastrando, así que aquí solo hace falta guardar, por
   fecha, la nota que se saque. Se guarda en state.arrastreTestNotas (fechaISO -> nota) y se lee
   tal cual desde Progreso para dibujar su evolución en el tiempo. */
/* ¿Se ha hecho el test de arrastre de esta fecha? Cuenta como hecho si lo has marcado
   («Ya lo he hecho» / «Sí» en el aviso) o si ya has metido una nota para ese día. */
function arrastreTestHechoDe(fechaISO){
  const flag = state.arrastreTestHecho && state.arrastreTestHecho[fechaISO];
  const nota = state.arrastreTestNotas ? state.arrastreTestNotas[fechaISO] : undefined;
  return !!flag || (nota !== undefined && nota !== null && nota !== '');
}
function setArrastreTestHecho(fechaISO, hecho){
  if(!state.arrastreTestHecho || typeof state.arrastreTestHecho !== 'object') state.arrastreTestHecho = {};
  if(hecho) state.arrastreTestHecho[fechaISO] = true;
  else delete state.arrastreTestHecho[fechaISO];
  scheduleSave();
}
/* Tarjeta destacada del test de arrastre: primera tarea del día en la ficha del calendario. */
function addArrastreTestRow(body, fechaISO){
  const card = document.createElement('div'); card.className = 'arrastre-hero';
  card.setAttribute('role','group'); card.setAttribute('aria-label','Test de arrastre del día');

  const head = document.createElement('div'); head.className = 'arrastre-hero-head';
  const title = document.createElement('span'); title.className = 'arrastre-hero-title'; title.innerHTML = '<span class=\"arrastre-hero-kicker\">★ Lo primero del día</span>Test de arrastre';
  const status = document.createElement('span'); status.className = 'arrastre-hero-status';
  head.appendChild(title); head.appendChild(status);
  card.appendChild(head);

  const desc = document.createElement('div'); desc.className = 'arrastre-hero-desc';
  desc.textContent = 'Hazlo antes que nada: test diario con los temas que se van arrastrando.';
  card.appendChild(desc);

  const actions = document.createElement('div'); actions.className = 'arrastre-hero-actions';
  const seg = document.createElement('div'); seg.className = 'arrastre-seg';
  const yesBtn = document.createElement('button'); yesBtn.type='button'; yesBtn.className='seg-yes'; yesBtn.textContent='✓ Ya lo he hecho';
  const noBtn = document.createElement('button'); noBtn.type='button'; noBtn.className='seg-no'; noBtn.textContent='Aún no';
  seg.appendChild(yesBtn); seg.appendChild(noBtn);
  actions.appendChild(seg);

  const notaLbl = document.createElement('label'); notaLbl.className = 'arrastre-nota-lbl';
  notaLbl.appendChild(document.createTextNode('Nota'));
  const inp = document.createElement('input');
  inp.type = 'number'; inp.step = '0.1'; inp.min = '0'; inp.max = '10';
  inp.placeholder = '0-10';
  const actual = state.arrastreTestNotas ? state.arrastreTestNotas[fechaISO] : undefined;
  inp.value = (actual===undefined || actual===null) ? '' : actual;
  inp.setAttribute('aria-label', 'Nota del test de arrastre de este día, sobre 10');
  notaLbl.appendChild(inp);
  notaLbl.appendChild(document.createTextNode('/10'));
  actions.appendChild(notaLbl);
  { const dd = (state.tiempos && state.tiempos.dias && state.tiempos.dias[fechaISO]) || {};
    actions.appendChild(tiempoMini(dd.arrastre, v=>setTiempoDia(fechaISO,'arrastre',v), 'Test de arrastre', 'dia|'+fechaISO+'|arrastre')); }
  card.appendChild(actions);

  const hint = document.createElement('div'); hint.className = 'arrastre-hero-hint';
  hint.textContent = 'Si pones nota, cuenta como hecho. La nota se guarda por fecha: en Progreso verás su evolución día a día.';
  card.appendChild(hint);

  const goBtn = document.createElement('button');
  goBtn.type='button'; goBtn.className='btn small ghost arrastre-hero-go';
  goBtn.textContent = 'Ver qué temas son →';
  goBtn.onclick = ()=>{
    document.getElementById('dayModal').classList.remove('open');
    const tabBtn = document.querySelector('.tab-btn[data-tab="arrastre"]');
    if(tabBtn) tabBtn.click();
  };
  actions.appendChild(goBtn);

  const paintState = ()=>{
    const hecho = arrastreTestHechoDe(fechaISO);
    const tieneNota = inp.value !== '';
    card.classList.toggle('done', hecho);
    status.textContent = hecho ? 'Hecho ✓' : 'Pendiente';
    yesBtn.setAttribute('aria-pressed', hecho ? 'true' : 'false');
    noBtn.setAttribute('aria-pressed', hecho ? 'false' : 'true');
    noBtn.disabled = tieneNota; // con nota puesta ya cuenta como hecho
    noBtn.title = tieneNota ? 'Ya has puesto nota, así que cuenta como hecho. Borra la nota para desmarcarlo.' : '';
  };
  yesBtn.onclick = ()=>{
    const yaEstabaHecho = arrastreTestHechoDe(fechaISO);
    setArrastreTestHecho(fechaISO, true); paintState(); renderCalendar();
    if(!yaEstabaHecho) celebrarCompletado(card);
  };
  noBtn.onclick = ()=>{ setArrastreTestHecho(fechaISO, false); paintState(); renderCalendar(); };
  inp.oninput = ()=>{
    if(!state.arrastreTestNotas) state.arrastreTestNotas = {};
    const yaEstabaHecho = arrastreTestHechoDe(fechaISO);
    if(inp.value === '') delete state.arrastreTestNotas[fechaISO];
    else state.arrastreTestNotas[fechaISO] = Number(inp.value);
    scheduleSave();
    paintState();
    renderCalendar();
    if(!yaEstabaHecho && inp.value !== '') celebrarCompletado(card);
  };
  paintState();
  body.appendChild(card);
}

/* ===================== AVISO: «¿has hecho el test de arrastre de hoy?» ===================== */
/* Solo en días de estudio y solo si el test de hoy no está hecho. «Sí» lo apunta y ya no vuelve a
   preguntar ese día. Para no ser pesado:
     · Se pregunta como mucho una vez cada ARRASTRE_ASK_REPEAT_MS (2 h), aunque recargues la página
       o cierres y abras la app: el momento de la última pregunta se guarda en este dispositivo.
     · «Recuérdamelo dentro de…» aplaza el aviso el tiempo que elijas (minutos u horas); hasta que
       pase ese tiempo no vuelve a salir, ni al recargar.
   Ojo: es un aviso dentro de la app; solo puede salir cuando la app está abierta (o al abrirla). */
const ARRASTRE_ASK_REPEAT_MS = 2*60*60*1000; // sin aplazar: como mucho un aviso cada 2 h
const ARRASTRE_AVISO_KEY = 'ob_arrastre_aviso';
let _appStarted = false;
function _arrastreAvisoKey(){ return ARRASTRE_AVISO_KEY+'_'+(typeof accessCode!=='undefined' && accessCode ? accessCode : ''); }
function leerAvisoArrastre(){
  try{
    const o = JSON.parse(localStorage.getItem(_arrastreAvisoKey()) || 'null');
    if(o && o.fecha === todayISO()) return {fecha:o.fecha, ultimo:Number(o.ultimo)||0, hasta:Number(o.hasta)||0};
  }catch(e){}
  return {fecha: todayISO(), ultimo:0, hasta:0}; // otro día (o sin datos): empieza limpio
}
function guardarAvisoArrastre(o){
  try{ localStorage.setItem(_arrastreAvisoKey(), JSON.stringify(o)); }catch(e){}
}
function hoyEsDiaDeEstudio(){
  try{
    const now = new Date();
    const mk = now.getFullYear()+'-'+pad2(now.getMonth()+1);
    const plan = computePlan();
    const info = plan[mk] && plan[mk][now.getDate()];
    return !!(info && info.status === 'ESTUDIO');
  }catch(e){ return false; }
}
function cerrarAvisoArrastre(){ document.getElementById('arrastreAskModal').classList.remove('open'); }
function maybeAskArrastreTest(esArranque){
  if(!_appStarted || document.hidden) return;
  if(document.querySelector('.modal-backdrop.open')) return; // no apilar sobre otro modal abierto
  if(!hoyEsDiaDeEstudio()) return;                            // solo días de estudio
  if(arrastreTestHechoDe(todayISO())) return;                 // ya hecho → no se repite
  const av = leerAvisoArrastre();
  const ahora = Date.now();
  if(av.hasta){
    if(ahora < av.hasta) return;                              // aplazado por ti: aún no toca
  } else if(av.ultimo && ahora - av.ultimo < ARRASTRE_ASK_REPEAT_MS){
    return;                                                   // preguntado hace poco (p. ej. al recargar)
  }
  guardarAvisoArrastre({fecha: av.fecha, ultimo: ahora, hasta: 0});
  const hint = document.getElementById('arrastreAskHint');
  if(hint) hint.textContent = 'Si dices que no, te lo volveré a preguntar dentro de unas '+Math.round(ARRASTRE_ASK_REPEAT_MS/3600000)+' h.';
  document.getElementById('arrastreAskModal').classList.add('open');
}
function aplazarAvisoArrastre(minutos){
  if(!(minutos >= 1)){ showToast('Pon un tiempo válido'); return; }
  minutos = Math.min(Math.round(minutos), 1440);
  const ahora = Date.now();
  const av = leerAvisoArrastre();
  guardarAvisoArrastre({fecha: av.fecha, ultimo: ahora, hasta: ahora + minutos*60000});
  cerrarAvisoArrastre();
  const d = new Date(ahora + minutos*60000);
  showToast('Te lo recuerdo a las '+pad2(d.getHours())+':'+pad2(d.getMinutes()));
}
document.getElementById('arrastreAskYes').onclick = ()=>{
  setArrastreTestHecho(todayISO(), true);
  cerrarAvisoArrastre();
  renderCalendar();
  showToast('Test de arrastre de hoy hecho ✓');
};
document.getElementById('arrastreAskNo').onclick = cerrarAvisoArrastre; // sin marcar: se volverá a preguntar pasado el intervalo
document.getElementById('arrastreAskGo').onclick = ()=>{
  cerrarAvisoArrastre();
  const tabBtn = document.querySelector('.tab-btn[data-tab="arrastre"]');
  if(tabBtn) tabBtn.click();
};
document.querySelectorAll('#arrastreAskModal [data-snooze-min]').forEach(b=>{
  b.onclick = ()=> aplazarAvisoArrastre(Number(b.getAttribute('data-snooze-min')));
});
document.getElementById('arrastreSnoozeCustom').onclick = ()=>{
  const n = parseFloat(document.getElementById('arrastreSnoozeNum').value);
  const unidad = Number(document.getElementById('arrastreSnoozeUnit').value) || 1;
  aplazarAvisoArrastre(n * unidad);
};
document.getElementById('arrastreAskModal').addEventListener('click', e=>{ if(e.target.id==='arrastreAskModal') cerrarAvisoArrastre(); });
// Si la app se queda abierta (o vuelve a primer plano), se revisa cada minuto / al volver.
setInterval(()=>{ maybeAskArrastreTest(false); }, 60000);
document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) maybeAskArrastreTest(false); });

/* ===================== MODAL: FECHA DEL EXAMEN ===================== */
function openExamDateModal(){
  const exam = nextExamInfo();
  document.getElementById('examDateInput').value = exam.iso;
  document.getElementById('resetExamDate').style.display = exam.personalizada ? '' : 'none';
  document.getElementById('examDateModal').classList.add('open');
}
document.getElementById('closeExamDate').onclick = ()=> document.getElementById('examDateModal').classList.remove('open');
document.getElementById('examDateModal').addEventListener('click', e=>{ if(e.target.id==='examDateModal') e.currentTarget.classList.remove('open'); });
document.getElementById('confirmExamDate').onclick = ()=>{
  const v = document.getElementById('examDateInput').value;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(v)){ showToast('Elige una fecha válida'); return; }
  if(!state.settings) state.settings = {};
  state.settings.examDate = v;
  scheduleSave();
  renderHomeDash();
  document.getElementById('examDateModal').classList.remove('open');
  showToast('Fecha del examen actualizada');
};
document.getElementById('resetExamDate').onclick = ()=>{
  if(!state.settings) state.settings = {};
  state.settings.examDate = null;
  scheduleSave();
  renderHomeDash();
  document.getElementById('examDateModal').classList.remove('open');
  showToast('Vuelve la fecha estimada (10 de julio)');
};
document.getElementById('closeDayModal').onclick = ()=>{ document.getElementById('dayModal').classList.remove('open'); refrescarVistasTiempo(); };
document.getElementById('dayModal').addEventListener('click', e=>{ if(e.target.id==='dayModal'){ e.currentTarget.classList.remove('open'); refrescarVistasTiempo(); } });

/* ===================== MODO FOCO (ficha del día) ===================== */
/* Colapsa todas las secciones de la ficha del día salvo la primera (Tareas del día, donde
   vive el test de arrastre), para poder centrarte en una sola cosa. Cada sección colapsada
   lleva su propio botón "Mostrar" para abrirla sin perder nada de lo ya escrito. Se recuerda
   entre visitas (localStorage), pero es solo una preferencia visual: no toca ningún dato. */
let modoFocoDia = false;
try{ modoFocoDia = localStorage.getItem('ob-foco-dia') === '1'; }catch(e){}
function aplicarModoFocoDia(){
  const btn = document.getElementById('dayFocoBtn');
  if(btn){
    btn.setAttribute('aria-pressed', modoFocoDia ? 'true' : 'false');
    btn.textContent = modoFocoDia ? '🎯 Modo foco (activo)' : '🎯 Modo foco';
  }
  // Las secciones ya son desplegables (ver daySection): con el modo foco solo puede haber una abierta
  // a la vez (si hubiera varias, se queda la primera). Nunca abre nada por su cuenta.
  const secciones = document.querySelectorAll('#dayModalBody .day-section');
  let yaHayUna = false;
  secciones.forEach((sec)=>{
    sec.classList.remove('foco-colapsada');
    const existente = sec.querySelector('.day-section-foco-btn');
    if(existente) existente.remove();
    if(modoFocoDia && !sec.classList.contains('ds-cerrada')){
      if(yaHayUna){
        sec.classList.add('ds-cerrada');
        const t = sec.querySelector('.day-section-title');
        if(t) t.setAttribute('aria-expanded','false');
      } else yaHayUna = true;
    }
  });
}
document.getElementById('dayFocoBtn').onclick = ()=>{
  modoFocoDia = !modoFocoDia;
  try{ localStorage.setItem('ob-foco-dia', modoFocoDia ? '1' : '0'); }catch(e){}
  aplicarModoFocoDia();
};

/* ===================== MODAL: AÑADIR MES ===================== */
function openAddMonthModal(){
  const monthSel = document.getElementById('newMonthSelect');
  const yearSel = document.getElementById('newYearSelect');
  monthSel.innerHTML = '';
  MESES.forEach((name,idx)=>{
    const o = document.createElement('option'); o.value = idx+1; o.textContent = name;
    monthSel.appendChild(o);
  });
  yearSel.innerHTML = '';
  const now = new Date();
  for(let y = now.getFullYear()-1; y <= now.getFullYear()+3; y++){
    const o = document.createElement('option'); o.value = y; o.textContent = y;
    if(y===now.getFullYear()) o.selected = true;
    yearSel.appendChild(o);
  }
  // default: mes siguiente al último guardado
  const keys = sortedMonthKeys();
  if(keys.length){
    const [ly, lm] = keys[keys.length-1].split('-').map(Number);
    let ny = ly, nm = lm+1;
    if(nm>12){ nm=1; ny++; }
    monthSel.value = nm; yearSel.value = ny;
  } else {
    monthSel.value = now.getMonth()+1;
  }
  document.getElementById('addMonthModal').classList.add('open');
}
document.getElementById('closeAddMonth').onclick = ()=> document.getElementById('addMonthModal').classList.remove('open');
document.getElementById('addMonthModal').addEventListener('click', e=>{ if(e.target.id==='addMonthModal') e.currentTarget.classList.remove('open'); });
document.getElementById('confirmAddMonth').onclick = ()=>{
  const m = Number(document.getElementById('newMonthSelect').value);
  const y = Number(document.getElementById('newYearSelect').value);
  const k = monthKey(y,m);
  if(!state.months[k]) state.months[k] = {days:{}};
  invalidatePlan();
  currentMonthKey = k;
  scheduleSave();
  document.getElementById('addMonthModal').classList.remove('open');
  renderAll();
};

/* ===================== MODAL: EDITAR MES ===================== */
function addMonthsToKey(key, delta){
  const [y,m] = key.split('-').map(Number);
  const total = y*12 + (m-1) + delta;
  const ny = Math.floor(total/12);
  const nm = (total%12) + 1;
  return monthKey(ny, nm);
}
function openEditMonthModal(){
  if(!currentMonthKey) return;
  const monthSel = document.getElementById('editMonthSelect');
  const yearSel = document.getElementById('editYearSelect');
  monthSel.innerHTML = '';
  MESES.forEach((name,idx)=>{
    const o = document.createElement('option'); o.value = idx+1; o.textContent = name;
    monthSel.appendChild(o);
  });
  yearSel.innerHTML = '';
  const [cy,cm] = currentMonthKey.split('-').map(Number);
  for(let y = cy-3; y <= cy+3; y++){
    const o = document.createElement('option'); o.value = y; o.textContent = y;
    yearSel.appendChild(o);
  }
  monthSel.value = cm; yearSel.value = cy;
  document.getElementById('editShiftFollowing').checked = true;
  document.getElementById('editMonthModal').classList.add('open');
}
document.getElementById('closeEditMonth').onclick = ()=> document.getElementById('editMonthModal').classList.remove('open');
document.getElementById('editMonthModal').addEventListener('click', e=>{ if(e.target.id==='editMonthModal') e.currentTarget.classList.remove('open'); });
document.getElementById('confirmEditMonth').onclick = ()=>{
  const newM = Number(document.getElementById('editMonthSelect').value);
  const newY = Number(document.getElementById('editYearSelect').value);
  const shiftFollowing = document.getElementById('editShiftFollowing').checked;
  const oldKey = currentMonthKey;
  const newKey = monthKey(newY, newM);
  if(newKey === oldKey){
    document.getElementById('editMonthModal').classList.remove('open');
    return;
  }
  const [oy,om] = oldKey.split('-').map(Number);
  const delta = (newY*12+(newM-1)) - (oy*12+(om-1));
  const keys = sortedMonthKeys();

  if(!shiftFollowing){
    if(state.months[newKey]){
      if(!confirm('Ya existe un mes guardado en '+MESES[newM-1]+' '+newY+'. ¿Sustituir sus datos por los de este mes?')) return;
    }
    state.months[newKey] = state.months[oldKey];
    delete state.months[oldKey];
    currentMonthKey = newKey;
  } else {
    // Desplaza este mes y todos los que van después (en orden cronológico) la misma cantidad de meses
    const idx = keys.indexOf(oldKey);
    const toShift = keys.slice(idx); // oldKey y todos los posteriores
    const untouched = keys.slice(0, idx);
    const newMonths = {};
    untouched.forEach(k=>{ newMonths[k] = state.months[k]; });
    // orden de reasignación seguro: si delta>0 recorrer de atrás hacia delante, si delta<0 de delante hacia atrás
    const ordered = delta > 0 ? [...toShift].reverse() : toShift;
    ordered.forEach(k=>{
      const shiftedKey = addMonthsToKey(k, delta);
      newMonths[shiftedKey] = state.months[k];
    });
    state.months = newMonths;
    currentMonthKey = newKey;
  }
  invalidatePlan();
  scheduleSave();
  document.getElementById('editMonthModal').classList.remove('open');
  renderAll();
};

/* ===================== TICKS (vueltas vistas + notas de test) ===================== */
const VUELTA_MODES = [
  ['pendiente','Pendiente'],
  ['nota','Nota test'],
  ['no_test','No test'],
  ['no_tiempo','No tiempo'],
  ['recuperar','Recuperar'],
  ['solo_lectura','Solo lectura'],
];
// Nota máxima según el grupo de temario: bloques y leves se puntúan sobre 10,
// inglés sobre 20 y psicotécnicos sobre 30.
const GROUP_MAX_NOTA = { Bloques:10, Leves:10, 'Inglés':20, 'Examen inglés':20, 'Psicotécnicos':30 };
// Registro global: key de vuelta -> {grupo, label}. Lo rellenan renderBlocks/renderLeves/
// renderIngles/renderPsico cada vez que se pintan, y lo lee la pestaña «Progreso».
const KEY_LABELS = {};
function migrateTickEntry(v){
  if(v && typeof v === 'object'){
    if(v.mode===undefined || v.mode===null) v.mode = 'pendiente';
    if(v.nota===undefined) v.nota = null;
    if(v.comentario===undefined) v.comentario = '';
    if(v.fecha===undefined) v.fecha = null;
    if(!Array.isArray(v.extras)) v.extras = []; // notas adicionales (2ª, 3ª…) de la vuelta
    if(!Array.isArray(v.notasExtra)) v.notasExtra = []; // calificaciones adicionales (2º test, 3º…) de la vuelta
    // Inglés: cada vuelta puede llevar además el resultado de cada uno de los 4 tests del tema.
    if(v.textos !== undefined){
      if(v.textos && typeof v.textos === 'object' && !Array.isArray(v.textos)){
        Object.keys(v.textos).forEach(k=>{ v.textos[k] = migrateSlot(v.textos[k]); });
      } else { delete v.textos; }
    }
    return v;
  }
  return v ? {mode:'solo_lectura', nota:null, comentario:'', extras:[], notasExtra:[], fecha:null} : {mode:'pendiente', nota:null, comentario:'', extras:[], notasExtra:[], fecha:null};
}
/* ---- Recuperar ----
   «Recuperar» es un estado más de la vuelta (junto a Nota test / No test / No tiempo…) para los
   temas que un día no te da tiempo a hacer y quieres recuperar otro día:
   · Mientras estén pendientes de recuperar NO entran en el Arrastre (computeArrastreData los salta);
     en la pestaña Arrastre solo aparece un aviso «Pendiente de recuperar».
   · Se ven en la pestaña «Recuperar», que se rellena sola leyendo state.ticks (no hay lista aparte).
     También se pueden añadir a mano ahí (desplegable por materia).
   · Al pulsar «Recuperado» se pone la fecha y se elige el resultado (Nota test / No test / …); ese
     resultado se guarda en la propia vuelta, así que Progreso lo recoge como cualquier otra nota.
   · En el calendario, cada día tiene una sección «Día de recuperación»: ahí eliges de lo que hay en Recuperar
     (recDia = ese día), marcas «Recuperado» (la fecha se pone sola = ese día) y pones el resultado/nota.
   Se guarda dentro de la vuelta: recDesde (día que lo marcaste), recDia (día del calendario al que lo asignas)
   y recuperado (día que lo recuperaste). */
let _catRecCache = null;
function catalogoRecuperar(){
  if(_catRecCache) return _catRecCache;
  const items = [];
  Object.keys(BLOCKS).map(Number).sort((x,y)=>x-y).forEach(num=>{
    BLOCKS[num].temas.forEach((t,idx)=>{
      if(t.type==='armas_explosivos'){
        [['armas',t.armas],['explosivos',t.explosivos]].forEach(([sub,label])=>{
          items.push({key:'b'+num+'-'+idx+'-'+sub, grupo:'Bloques', materia:'bloques', bloque:num,
            label:'B'+num+' · '+(t.clase||label), detalle:label, arrKey:'b'+num+'-'+label});
        });
      } else {
        items.push({key:'b'+num+'-'+idx, grupo:'Bloques', materia:'bloques', bloque:num,
          label:'B'+num+' · '+(t.clase||t.nombre), detalle:t.nombre, arrKey:'b'+num+'-'+t.nombre});
      }
    });
  });
  LEVES.forEach((t,idx)=>{
    if(t.type==='l39_l40'){
      [['l39',t.l39],['l40',t.l40]].forEach(([sub,label])=>{
        items.push({key:'leve-'+idx+'-'+sub, grupo:'Leves', materia:'leves',
          label:(idx+1)+'. '+(t.clase||label), detalle:label, arrKey:'leve-'+idx+'-'+label});
      });
    } else {
      items.push({key:'leve-'+idx, grupo:'Leves', materia:'leves',
        label:(idx+1)+'. '+(t.clase||t.nombre), detalle:t.nombre, arrKey:'leve-'+idx+'-'+t.nombre});
    }
  });
  for(let i=1;i<=INGLES_TOTAL;i++){
    items.push({key:'ingles-'+i, grupo:'Inglés', materia:'ingles', label:'Tema '+i, detalle:'', arrKey:'ingles-'+i});
  }
  PSICO_ITEMS.forEach((name,idx)=>{
    items.push({key:'psico-'+idx, grupo:'Psicotécnicos', materia:'psico', label:name, detalle:'', arrKey:'psico-'+idx});
  });
  INGLES_EXAMS.forEach((name,idx)=>{
    items.push({key:'iexam-'+idx, grupo:'Examen inglés', materia:'iexam', label:name, detalle:'', arrKey:'iexam-'+idx});
  });
  const porKey = {};
  items.forEach((it,i)=>{ it.orden = i; porKey[it.key] = it; });
  _catRecCache = {items, porKey};
  return _catRecCache;
}
/* Todo lo que está en estado «Recuperar» (pendiente) o ya recuperado. Devuelve referencias a los
   objetos reales de state.ticks. No depende de que Temario esté pintado. */
function collectRecuperar(){
  const out = [];
  const porKey = catalogoRecuperar().porKey;
  Object.keys(state.ticks || {}).forEach(key=>{
    const meta = porKey[key];
    if(!meta) return; // tema que ya no existe en el temario
    const esIng = esKeyIngles(key);
    (state.ticks[key] || []).forEach((raw, idx)=>{
      if(!raw || typeof raw !== 'object') return;
      const e = migrateTickEntry(raw);
      const slots = esIng ? slotsDeVuelta(e) : [{id:null, s:e}];
      slots.forEach(({id, s})=>{
        if(!s) return;
        // Por si quedó de la versión anterior: recuperado pero todavía en «Recuperar» → pasa a «elige resultado».
        if(s.mode === 'recuperar' && s.recuperado) s.mode = 'pendiente';
        if(s.mode === 'recuperar' || s.recuperado){
          out.push({key, grupo:meta.grupo, materia:meta.materia, bloque:meta.bloque, orden:meta.orden, label:meta.label, detalle:meta.detalle, vuelta:idx+1, slot:id, s});
        }
      });
    });
  });
  return out;
}
// Claves (en el formato del Arrastre) de los temas pendientes de recuperar: no deben entrar en el Arrastre.
function recuperarArrastreKeys(){
  const set = new Set();
  const porKey = catalogoRecuperar().porKey;
  collectRecuperar().forEach(x=>{ if(!x.s.recuperado && porKey[x.key]) set.add(porKey[x.key].arrKey); });
  return set;
}
function aplicarModoRecuperar(target, key, fechaISO){
  if(target.mode === 'recuperar'){
    target.recDesde = fechaISO || target.recDesde || todayISO();
    delete target.recuperado;
  } else if(!target.recuperado){
    delete target.recDesde;
  }
  try{ renderRecuperar(); }catch(err){ try{ console.error(err); }catch(e){} }
}
// Añade un tema a mano a Recuperar: marca como «Recuperar» la primera vuelta libre de ese tema
// (o crea una vuelta nueva si ya no queda ninguna libre).
function anadirRecuperarManual(key, testId){
  const meta = catalogoRecuperar().porKey[key];
  if(!meta) return;
  const esIng = esKeyIngles(key);
  const id = esIng ? (testId || 'general') : 'general';
  if(collectRecuperar().some(x=> x.key===key && !x.s.recuperado && (x.slot||'general')===id)){
    showToast('Ese tema ya está pendiente de recuperar'); return;
  }
  const arr = ensureTicksArray(key);
  const libre = (e)=>{
    const sl = id === 'general' ? e : (e.textos && e.textos[id]);
    return !sl || (sl.mode === 'pendiente' && !sl.recuperado && !sl.recDesde && !testsDeVuelta(sl).length);
  };
  let idx = arr.findIndex(libre);
  if(idx === -1){ arr.push({mode:'pendiente', nota:null, comentario:'', extras:[], notasExtra:[], fecha:null}); idx = arr.length-1; }
  const target = slotDe(arr[idx], id);
  target.mode = 'recuperar'; target.nota = null; target.notasExtra = [];
  target.recDesde = todayISO(); delete target.recuperado;
  if(!KEY_LABELS[key]) KEY_LABELS[key] = {grupo:meta.grupo, label:meta.label, max:GROUP_MAX_NOTA[meta.grupo]};
  scheduleSave();
  renderRecuperar();
  showToast('Añadido a Recuperar (vuelta '+(idx+1)+')');
}
// Mini-resumen (en las celdas del calendario) de los temas de un día marcado como «Recuperación».
/* ===================== NOTA DE PSICOTÉCNICO: aciertos, errores y blancas =====================
   Prueba oficial: 80 preguntas con 4 alternativas, sobre 30 puntos; APTO desde 12 (antes 11).
   Nota = 0,375 × (Aciertos − Errores/3), que es lo mismo que 30 × (Aciertos − Errores/3) / 80.
   Si el test tiene otro número de preguntas se escribe en «Total» y la nota sale equivalente sobre 30:
   30 × (Aciertos − Errores/3) / Total. Las blancas ni suman ni restan. */
const PSICO_PREGUNTAS = 80, PSICO_MAX = 30, PSICO_APTO = 12;
function notaPsico(a, e, total){
  const t = (Number(total) > 0) ? Number(total) : PSICO_PREGUNTAS;
  const n = PSICO_MAX * ((Number(a)||0) - (Number(e)||0)/3) / t;
  return Math.max(0, Math.min(PSICO_MAX, Math.round(n*100)/100));
}
function fmtNotaEs(n){ return Number(n).toLocaleString('es-ES', {maximumFractionDigits:2}); }
/* Campos «Total / Aciertos / Errores / Blancas» que calculan la nota (equivalente sobre 30) y la guardan en
   target.nota (así Progreso y el resto de la app la ven como cualquier otra nota). target.psicoAEB guarda los números.
   opts.manual → añade un campo «Nota manual» (para tests que corriges a mano o que puntúan de otra forma).
   opts.totalDefault / opts.onTotal → total de preguntas por defecto y aviso cuando lo cambias (para recordarlo).
   «anclar» (opcional) se llama justo antes de escribir, por si target todavía no está guardado en ningún sitio. */
function buildCalcPsico(target, onSet, anclar, opts){
  opts = opts || {};
  const box = document.createElement('div'); box.className = 'psico-calc';
  const ttl = document.createElement('span'); ttl.className = 'psico-calc-ttl';
  ttl.textContent = 'Calculadora: total de preguntas, aciertos, errores y blancas (la nota sale equivalente sobre '+PSICO_MAX+')';
  box.appendChild(ttl);
  const d = target.psicoAEB || {};
  const campos = {};
  const mk = (clave, etiqueta, valor, ancho)=>{
    const l = document.createElement('label'); l.className = 'psico-calc-f';
    l.appendChild(document.createTextNode(etiqueta));
    const inp = document.createElement('input'); inp.type = 'number'; inp.min = '0'; inp.step = (clave==='nota' ? '0.1' : '1'); inp.inputMode = 'decimal';
    inp.setAttribute('aria-label', etiqueta+' del psicotécnico');
    if(valor!==undefined && valor!==null && valor!=='') inp.value = valor;
    l.appendChild(inp); box.appendChild(l); campos[clave] = inp;
    return inp;
  };
  const totalIni = (d.n > 0) ? d.n : (opts.totalDefault > 0 ? opts.totalDefault : PSICO_PREGUNTAS);
  mk('n', 'Total', totalIni);
  mk('a', 'Aciertos', d.a); mk('e', 'Errores', d.e); mk('b', 'Blancas', d.b);
  if(opts.manual) mk('nota', 'Nota manual', (target.psicoManual ? target.nota : ''));
  const res = document.createElement('span'); res.className = 'psico-calc-res'; box.appendChild(res);
  const total = ()=> (Number(campos.n.value) > 0 ? Number(campos.n.value) : PSICO_PREGUNTAS);
  const pintar = ()=>{
    const a = campos.a.value, e = campos.e.value, b = campos.b.value, N = total();
    const tieneAE = (a!=='' || e!=='');
    const na = Number(a)||0, ne = Number(e)||0;
    campos.b.placeholder = (a!=='' && e!=='' && b==='') ? String(Math.max(0, N-na-ne)) : '';
    if(!tieneAE){ res.textContent = ''; res.className = 'psico-calc-res'; return; }
    const n = notaPsico(na, ne, N), apto = n >= PSICO_APTO;
    const neto = Math.round((na - ne/3)*100)/100;
    const suma = na+ne+(Number(b)||0);
    res.className = 'psico-calc-res '+(apto ? 'apto' : 'noapto');
    res.textContent = (N!==PSICO_PREGUNTAS ? 'Neto '+fmtNotaEs(neto)+' de '+N+' → ' : '')+'Nota '+fmtNotaEs(n)+' / '+PSICO_MAX+' · '+(apto ? 'APTO' : 'NO APTO')+(suma>N ? ' · ⚠ suman más de '+N : '');
  };
  const guardar = (quien)=>{
    if(anclar) anclar(target);
    const a = campos.a.value, e = campos.e.value, b = campos.b.value, N = total();
    if(a==='' && e==='' && b==='' && N===PSICO_PREGUNTAS) delete target.psicoAEB;
    else target.psicoAEB = {n:N, a: a===''?null:Number(a), e: e===''?null:Number(e), b: b===''?null:Number(b)};
    if(quien==='nota'){
      // nota manual: manda lo que escribas; si la borras, vuelve a mandar la calculada
      if(campos.nota.value===''){ delete target.psicoManual; target.nota = (a!==''||e!=='') ? notaPsico(a,e,N) : null; }
      else { target.psicoManual = true; target.nota = Math.max(0, Math.min(PSICO_MAX, Number(campos.nota.value))); }
    } else if(a!=='' || e!==''){
      target.nota = notaPsico(a, e, N); delete target.psicoManual;
      if(campos.nota) campos.nota.value = '';
    }
    if(quien==='n' && opts.onTotal) opts.onTotal(N);
    scheduleSave(); pintar();
  };
  Object.keys(campos).forEach(k=>{
    campos[k].oninput = ()=> guardar(k);
    // al terminar de escribir se repinta el control para que la casilla «Nota» enseñe el valor calculado
    campos[k].onchange = ()=>{ if(onSet) onSet(); };
  });
  pintar();
  return box;
}
/* ===================== PSICOTÉCNICOS ESPECIALES =====================
   18 apartados fijos que se hacen de uno en uno, EN ORDEN, en los días de recuperación (estado «Recuperación»
   del calendario). Cada día de recuperación toca el siguiente. Si marcas «NO hecho» ese día, el mismo apartado
   pasa al siguiente día de recuperación; si no marcas nada, se da por hecho y el siguiente día toca el siguiente. */
const PSICO_ESPECIALES = [
  'Claves y operaciones matemáticas', 'Desarrollos de cubos (dados numéricos)', 'Desarrollos de cubos (dados transparentes)',
  'Suma de monedas (sacos)', 'Observación de figuras e imágenes', 'Órdenes aplicadas a figuras', 'Encajar pletinas',
  'Completar puzzles al combinar piezas', 'Completar series de figuras', 'Suma de figuras y suma de figuras con rotaciones',
  'Problemas con tablas, gráficas y planos', 'Formación de figuras', 'Giros y volteos de figuras', 'Unir trozos para formar figuras',
  'Figuras iguales a las del recuadro con rotaciones', 'Figuras diferentes al resto', 'Sinónimos y antónimos',
  'Definiciones - palabras que no pertenecen al grupo - comparaciones'
];
function psicoEspFechas(){
  const out = [];
  sortedMonthKeys().forEach(mk=>{
    const dias = (state.months[mk] && state.months[mk].days) || {};
    Object.keys(dias).map(Number).sort((a,b)=>a-b).forEach(d=>{ if(esDiaRecup(dias[d])) out.push(mk+'-'+pad2(d)); });
  });
  return out.sort();
}
/* {porFecha:{fechaISO: idx}, fechas:[…]} — qué apartado toca cada día de recuperación. */
function psicoEspAsignacion(){
  const fechas = psicoEspFechas(), porFecha = {};
  const nh = (state.psicoEsp && state.psicoEsp.noHecho) || {};
  // Una marca «NO hecho» solo tiene sentido mientras ese día sea de recuperación. Si el día dejó de serlo
  // (se cambió a estudio/descanso…) la marca se olvida; si no, al volver a poner ese día como recuperación
  // reaparecía en silencio y el mismo apartado se repetía en el día siguiente.
  Object.keys(nh).forEach(f=>{ if(fechas.indexOf(f) < 0) delete nh[f]; });
  let p = 0;
  for(let i=0; i<fechas.length && p<PSICO_ESPECIALES.length; i++){
    porFecha[fechas[i]] = p;
    if(!nh[fechas[i]]) p++;
  }
  return {porFecha, fechas, hechos: Math.min(p, PSICO_ESPECIALES.length)};
}
function psicoEspDe(fechaISO){
  const a = psicoEspAsignacion();
  return a.porFecha[fechaISO] === undefined ? null : {idx:a.porFecha[fechaISO], nombre:PSICO_ESPECIALES[a.porFecha[fechaISO]], asig:a};
}
/* Fila del apartado especial que toca en un día de recuperación (con «NO hecho» y minutos). */
function psicoEspFila(fechaISO, repintar, onCambio, onTiempo){
  const e = psicoEspDe(fechaISO); if(!e) return null;
  const row = document.createElement('div'); row.className='modal-row mr-psico'; row.style.flexWrap='wrap';
  const head = document.createElement('div'); head.style.cssText='display:flex;align-items:center;gap:8px;flex:1;min-width:0;';
  const tag = document.createElement('span'); tag.className='tag tag-psico'; tag.style.marginTop='2px'; tag.textContent='PSICO ESPECIAL';
  const tx = document.createElement('span'); tx.style.cssText='font-size:13px;flex:1;'; tx.textContent = (e.idx+1)+'/'+PSICO_ESPECIALES.length+' · '+e.nombre;
  head.appendChild(tag); head.appendChild(tx); row.appendChild(head);
  const dd = (state.tiempos && state.tiempos.dias && state.tiempos.dias[fechaISO]) || {};
  row.appendChild(tiempoMini(dd.tareas ? dd.tareas['rec:psicoesp'] : '', v=>{ setTiempoTarea(fechaISO,'rec:psicoesp',v); if(onTiempo) onTiempo(); }, 'Psicotécnico especial', 'tarea|'+fechaISO+'|rec:psicoesp'));
  const cb = document.createElement('input'); cb.type='checkbox'; cb.className='day-tick';
  cb.checked = !!(state.psicoEsp.noHecho[fechaISO]);
  cb.title = 'Marcar como NO hecho (pasa al siguiente día de recuperación)';
  cb.setAttribute('aria-label','Marcar el psicotécnico especial como NO hecho');
  cb.onchange = ()=>{
    if(cb.checked) state.psicoEsp.noHecho[fechaISO] = true; else delete state.psicoEsp.noHecho[fechaISO];
    scheduleSave(); repintar(); if(onCambio) onCambio();
  };
  row.appendChild(cb);
  const cap = document.createElement('div'); cap.className='tiempo-box-hint'; cap.style.cssText='width:100%;margin-top:0;';
  const sig = e.asig.fechas.filter(f=> f > fechaISO)[0];
  const fcorta = (iso)=>{ const [yy,mm,dd2] = iso.split('-').map(Number); return dd2+' '+MESES[mm-1].slice(0,3).toLowerCase(); };
  cap.textContent = state.psicoEsp.noHecho[fechaISO]
    ? (sig ? 'No hecho: este apartado pasa al siguiente día de recuperación ('+fcorta(sig)+').' : 'No hecho: no hay más días de recuperación programados; queda pendiente.')
    : 'Si no lo haces, marca la casilla y pasará al siguiente día de recuperación.';
  row.appendChild(cap);
  const resObj = state.psicoEsp.res[fechaISO] || {};
  if(!state.psicoEsp.totales || typeof state.psicoEsp.totales !== 'object') state.psicoEsp.totales = {};
  const calc = buildCalcPsico(resObj, null, (t)=>{ t.idx = e.idx; t.fecha = fechaISO; state.psicoEsp.res[fechaISO] = t; }, {
    manual: true,
    totalDefault: state.psicoEsp.totales[e.idx],
    onTotal: (N)=>{ if(N===PSICO_PREGUNTAS) delete state.psicoEsp.totales[e.idx]; else state.psicoEsp.totales[e.idx] = N; }
  });
  calc.style.width = '100%';
  row.appendChild(calc);
  return row;
}
function recDiaResumenEl(fechaISO){
  const l = recuperarDelDia(fechaISO);
  const esp = psicoEspDe(fechaISO);
  const box = document.createElement('div'); box.className = 'rec-dia-resumen';
  if(!l.length && !esp){ box.textContent = 'Nada asignado'; return box; }
  if(esp){
    const r = document.createElement('div'); r.className='rec-dia-resumen-it';
    const noHecho = !!(state.psicoEsp && state.psicoEsp.noHecho && state.psicoEsp.noHecho[fechaISO]);
    r.textContent = '★ Psico esp. '+(esp.idx+1)+'/'+PSICO_ESPECIALES.length+(noHecho ? ' · NO hecho (pasa al siguiente día)' : '');
    box.appendChild(r);
  }
  l.slice(0, esp ? 2 : 3).forEach(x=>{
    const r = document.createElement('div'); r.className = 'rec-dia-resumen-it'+(x.s.recuperado ? ' hecho' : '');
    r.textContent = (x.s.recuperado ? '✓ ' : '• ')+x.label;
    box.appendChild(r);
  });
  const mostrados = esp ? 2 : 3;
  if(l.length > mostrados){ const mas = document.createElement('div'); mas.className = 'rec-dia-resumen-it'; mas.textContent = '+'+(l.length-mostrados)+' más'; box.appendChild(mas); }
  return box;
}
// Lo que toca (o se ha hecho) en un día concreto: asignado a ese día o recuperado ese día.
function recuperarDelDia(fechaISO){
  return collectRecuperar().filter(x=> x.s.recDia === fechaISO || x.s.recuperado === fechaISO);
}
function dayRecMarca(fechaISO){
  const l = recuperarDelDia(fechaISO);
  return l.length ? (l.filter(x=> !x.s.recuperado).length+'/'+l.length) : '';
}
function recBadgeDia(fechaISO){
  const l = recuperarDelDia(fechaISO);
  if(!l.length) return null;
  const pend = l.filter(x=> !x.s.recuperado).length;
  const b = document.createElement('span');
  b.className = 'day-rec-badge'+(pend ? '' : ' hecho');
  b.textContent = pend ? '🔁'+pend : '🔁✓';
  b.title = pend ? pend+' tema'+(pend>1?'s':'')+' por recuperar este día' : 'Recuperación de este día hecha';
  b.setAttribute('aria-label', b.title);
  return b;
}
function marcarRecuperado(it, fechaISO){
  it.s.recuperado = fechaISO;
  if(it.s.mode === 'recuperar') it.s.mode = 'pendiente'; // ahora toca elegir el resultado (Nota test / No test…)
}
function deshacerRecuperado(it){
  delete it.s.recuperado; it.s.mode = 'recuperar'; it.s.nota = null; it.s.notasExtra = [];
}
// Resultado del test recuperado: Nota test / No test / No tiempo / Solo lectura (+ la nota). Se usa en la
// pestaña Recuperar y en el «Día de recuperación» del calendario; escribe en la propia vuelta.
function buildRecResultado(it, onRefresh){
  const res = document.createElement('div'); res.className = 'rec-resultado';
  const sel = document.createElement('select'); sel.className = 'vuelta-select';
  sel.setAttribute('aria-label', 'Resultado del test de '+it.label);
  VUELTA_MODES.filter(m=> m[0] !== 'recuperar').forEach(([val,txt])=>{
    const o = document.createElement('option'); o.value = val;
    o.textContent = val === 'pendiente' ? 'Resultado del test…' : txt;
    if(it.s.mode === val) o.selected = true;
    sel.appendChild(o);
  });
  sel.onchange = ()=>{
    it.s.mode = sel.value;
    if(it.s.mode !== 'nota'){ it.s.nota = null; it.s.notasExtra = []; }
    scheduleSave();
    if(onRefresh) onRefresh();
  };
  res.appendChild(sel);
  if(it.s.mode === 'nota'){
    res.appendChild(buildTestsVuelta(it.s, GROUP_MAX_NOTA[it.grupo] || 10, 'Nota del test recuperado de '+it.label));
  }
  return res;
}
// Sección «Día de recuperación» de la ficha de un día del calendario: solo trabaja con lo que hay en Recuperar.
function buildDiaRecuperacion(body, fechaISO, onCambio){
  const {body:sb, setResumen:resRec} = daySection(body, 'Día de recuperación');
  const host = document.createElement('div'); sb.appendChild(host);
  const recKey = (x)=> 'rec:'+x.key+'|'+x.vuelta+'|'+(x.slot||'g');
  const pintarResRec = ()=>{ const m = computeTiempoDia(fechaISO, null).recuperacion; resRec(m ? fmtMin(m) : ''); };
  pintarResRec();
  const fechaCorta = (iso)=>{ const [yy,mm,dd] = iso.split('-').map(Number); return dd+' '+MESES[mm-1].slice(0,3).toLowerCase(); };
  const nombreDe = (x)=> x.label+(x.detalle && x.label.indexOf(x.detalle)===-1 ? ' — '+x.detalle : '')+(x.slot ? ' · '+slotEtiqueta(x.slot) : '');
  const pintar = ()=>{
    host.innerHTML = '';
    const espFila = psicoEspFila(fechaISO, pintar, onCambio, pintarResRec);
    if(espFila) host.appendChild(espFila);
    const hoy = recuperarDelDia(fechaISO).sort((p,q)=> (p.s.recuperado?1:0)-(q.s.recuperado?1:0));
    hoy.forEach(it=>{
      const row = document.createElement('div'); row.className = 'rec-dia-item'+(it.s.recuperado?' hecho':'');
      const top = document.createElement('div'); top.className = 'rec-dia-top';
      const info = document.createElement('div'); info.className = 'rec-info';
      const nm = document.createElement('div'); nm.className = 'rec-nombre'; nm.textContent = nombreDe(it);
      const mt = document.createElement('div'); mt.className = 'rec-meta'; mt.textContent = it.grupo+' · Vuelta '+it.vuelta;
      info.appendChild(nm); info.appendChild(mt); top.appendChild(info);
      { const dd = (state.tiempos && state.tiempos.dias && state.tiempos.dias[fechaISO]) || {};
        const mini = tiempoMini(dd.tareas ? dd.tareas[recKey(it)] : '', v=>{ setTiempoTarea(fechaISO, recKey(it), v); pintarResRec(); }, 'Recuperación: '+it.label, 'tarea|'+fechaISO+'|'+recKey(it));
        mini.title = 'Tiempo estimado (min) para recuperar este tema';
        top.appendChild(mini); }
      const lab = document.createElement('label'); lab.className = 'rec-dia-check';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!it.s.recuperado;
      cb.setAttribute('aria-label', 'Recuperado: '+it.label);
      cb.onchange = ()=>{
        if(cb.checked){ marcarRecuperado(it, fechaISO); it.s.recDia = fechaISO; }
        else deshacerRecuperado(it);
        scheduleSave(); pintar(); if(onCambio) onCambio();
      };
      lab.appendChild(cb); lab.appendChild(document.createTextNode(' Recuperado'));
      top.appendChild(lab);
      if(!it.s.recuperado){
        const q = document.createElement('button'); q.type = 'button'; q.className = 'btn small ghost'; q.textContent = '✕';
        q.title = 'Quitar de este día (sigue pendiente en Recuperar)';
        q.setAttribute('aria-label', 'Quitar de este día: '+it.label);
        q.onclick = ()=>{ delete it.s.recDia; setTiempoTarea(fechaISO, recKey(it), ''); scheduleSave(); pintar(); if(onCambio) onCambio(); };
        top.appendChild(q);
      }
      row.appendChild(top);
      if(it.s.recuperado) row.appendChild(buildRecResultado(it, pintar));
      host.appendChild(row);
    });
    // Desplegable con todo lo pendiente en Recuperar que aún no está en este día.
    const disp = collectRecuperar().filter(x=> !x.s.recuperado && x.s.recDia !== fechaISO);
    if(disp.length){
      const sel = document.createElement('select'); sel.className = 'rec-sel rec-dia-add';
      sel.setAttribute('aria-label', 'Añadir un tema de Recuperar a este día');
      sel.appendChild(new Option('➕ Añadir desde Recuperar…', ''));
      disp.forEach((x,i)=>{
        sel.appendChild(new Option(nombreDe(x)+' · '+x.grupo+(x.s.recDia ? ' (programado el '+fechaCorta(x.s.recDia)+')' : ''), String(i)));
      });
      sel.onchange = ()=>{
        const it = disp[Number(sel.value)]; if(!it) return;
        it.s.recDia = fechaISO;
        scheduleSave(); pintar(); if(onCambio) onCambio();
      };
      host.appendChild(sel);
    } else if(!hoy.length && !espFila){
      const v = document.createElement('div'); v.className = 'rec-meta';
      v.textContent = 'No hay nada pendiente en Recuperar.';
      host.appendChild(v);
    }
  };
  pintar();
}
/* ---- Inglés: cada tema (lección) tiene 4 tests ----
   Dentro de cada vuelta se puede elegir sobre qué se apunta el resultado: «Test general» (lo de
   siempre: los campos de la propia vuelta, entry.mode / entry.nota…) o «Test 1…4» (los 4 tests de cada tema), que se guardan
   en entry.textos = {'1':{mode,nota,notasExtra,comentario,extras}, …}. Cada uno tiene su propio
   estado (Pendiente / Nota test / No test / No tiempo / Solo lectura), sus notas de test y sus
   comentarios. Solo se crean cuando se usan; lo que ya tenías guardado no cambia. */
const INGLES_TEXTOS = ['1','2','3','4'];
function esKeyIngles(key){ return /^ingles-\d+$/.test(String(key)); }
function slotEtiqueta(id, corta){
  if(id === 'general') return corta ? 'G' : 'Test general';
  return (corta ? 'T' : 'Test ') + id;
}
function migrateSlot(v){
  if(!v || typeof v !== 'object') v = {};
  if(v.mode === undefined || v.mode === null) v.mode = 'pendiente';
  if(v.nota === undefined) v.nota = null;
  if(v.comentario === undefined) v.comentario = '';
  if(!Array.isArray(v.extras)) v.extras = [];
  if(!Array.isArray(v.notasExtra)) v.notasExtra = [];
  return v;
}
// Objeto sobre el que se edita: la propia vuelta (test general) o uno de sus 4 tests (se crea al usarlo).
function slotDe(entry, id){
  if(!id || id === 'general') return entry;
  if(!entry.textos || typeof entry.textos !== 'object' || Array.isArray(entry.textos)) entry.textos = {};
  entry.textos[id] = migrateSlot(entry.textos[id]);
  return entry.textos[id];
}
// Lista de lo que hay apuntado en la vuelta: el test general y los textos que existan (solo lectura).
function slotsDeVuelta(entry){
  const out = [{id:'general', s:entry}];
  INGLES_TEXTOS.forEach(id=>{ if(entry.textos && entry.textos[id]) out.push({id, s:entry.textos[id]}); });
  return out;
}
function slotVacio(s){
  return !s || (s.mode === 'pendiente' && !s.recuperado && !s.recDesde && !testsDeVuelta(s).length && !notasDeVuelta(s).length);
}
function podarTextos(entry){
  if(!entry.textos) return;
  Object.keys(entry.textos).forEach(k=>{ if(slotVacio(entry.textos[k])) delete entry.textos[k]; });
  if(!Object.keys(entry.textos).length) delete entry.textos;
}
// Una vuelta de inglés está «cerrada» si el test general ya no está pendiente o si los 4 tests tienen ya algo.
function vueltaInglesCerrada(entry){
  if(entry.mode !== 'pendiente') return true;
  return INGLES_TEXTOS.every(id=> entry.textos && entry.textos[id] && entry.textos[id].mode !== 'pendiente');
}
const _slotSel = {}; // «ingles-3#0» -> 'general' | '1'…'4': qué test/texto se está viendo (solo mientras la app está abierta)
function slotElegido(key, i){ return _slotSel[key+'#'+i] || 'general'; }
function marcaNotasSlotTxt(s){
  const n = notasDeVuelta(s).length;
  return n ? ' 📝'+(n>1 ? n : '') : '';
}
// Desplegable «¿Qué test?»: Test general / Test 1 / … / Test 4, con el resumen de cada uno.
function buildTextoPicker(entry, key, i, alCambiar){
  const sel = document.createElement('select'); sel.className = 'vuelta-select vuelta-texto-select';
  sel.setAttribute('aria-label', 'Elegir el test general o uno de los 4 tests de la vuelta '+(i+1));
  const actual = slotElegido(key, i);
  ['general'].concat(INGLES_TEXTOS).forEach(id=>{
    const sl = id === 'general' ? entry : (entry.textos && entry.textos[id]);
    const o = document.createElement('option'); o.value = id;
    o.textContent = slotEtiqueta(id)+' ('+(sl ? vueltaResumenTxt(sl) : 'pendiente')+')'+(sl ? marcaNotasSlotTxt(sl) : '');
    if(id === actual) o.selected = true;
    sel.appendChild(o);
  });
  sel.onchange = ()=>{
    _slotSel[key+'#'+i] = sel.value;
    podarTextos(entry);   // el test que dejas atrás, si está vacío, no se guarda
    scheduleSave();
    alCambiar();
  };
  return sel;
}
// Vuelve a escribir las etiquetas de los desplegables (vuelta y texto) sin reconstruir el control.
function refrescarEtiquetasIngles(numSel, textoSel, arr, key, idx){
  if(numSel){
    const opt = numSel.options[idx];
    if(opt) opt.textContent = 'Vuelta '+(idx+1)+' ('+vueltaResumenTxt(arr[idx], key)+')'+marcaNotasTxt(arr[idx]);
  }
  if(textoSel){
    const entry = arr[idx];
    Array.from(textoSel.options).forEach(o=>{
      const sl = o.value === 'general' ? entry : (entry.textos && entry.textos[o.value]);
      o.textContent = slotEtiqueta(o.value)+' ('+(sl ? vueltaResumenTxt(sl) : 'pendiente')+')'+(sl ? marcaNotasSlotTxt(sl) : '');
    });
  }
}
/* Calificaciones de los tests de una vuelta. Puede haber varias si haces más de un test en la
   misma vuelta: la primera sigue guardándose en entry.nota, como siempre, y las demás en
   entry.notasExtra. Progreso cuenta cada test como una nota más (media y gráfico). */
function testsDeVuelta(entry){
  const out = [];
  [entry.nota].concat(Array.isArray(entry.notasExtra) ? entry.notasExtra : []).forEach(n=>{
    if(n!=null && n!=='' && !isNaN(n)) out.push(Number(n));
  });
  return out;
}
/* Campos de nota de una vuelta (uno por test) + botón «+ Otro test». Si dejas un test vacío y
   sales de él, se quita solo. callbacks.onChange se llama en cada cambio (para refrescar
   etiquetas) y callbacks.onCommit al terminar de editar (para repintar el resto de la app). */
function buildTestsVuelta(entry, maxNota, ariaBase, callbacks){
  callbacks = callbacks || {};
  const cont = document.createElement('span'); cont.className = 'vuelta-tests';
  const items = testsDeVuelta(entry).map(v=>({v}));
  if(!items.length) items.push({v:null});
  const guardar = ()=>{
    entry.nota = items[0].v;
    entry.notasExtra = items.slice(1).map(x=>x.v);
    scheduleSave();
    if(callbacks.onChange) callbacks.onChange();
  };
  const commit = ()=>{
    if(cont.contains(document.activeElement)) return; // sigue editando otro test de esta vuelta
    const antes = items.length;
    for(let i=items.length-1;i>=0;i--){ if(items[i].v==null && items.length>1) items.splice(i,1); }
    if(items.length !== antes){ pintar(); guardar(); }
    if(callbacks.onCommit) callbacks.onCommit();
  };
  const pintar = (enfocar)=>{
    const act = document.activeElement;
    const activo = enfocar || (act && act._test) || null; // no perder el cursor al repintar
    cont.innerHTML = '';
    items.forEach((it,i)=>{
      const inp = document.createElement('input');
      inp.type = 'number'; inp.className = 'vuelta-nota'; inp.step = '0.1'; inp.min = '0'; inp.max = String(maxNota);
      inp.placeholder = items.length > 1 ? 'Test '+(i+1) : 'Nota';
      inp.setAttribute('aria-label', ariaBase+(items.length>1 ? ' — test '+(i+1) : ''));
      inp.value = it.v==null ? '' : it.v;
      inp._test = it;
      inp.oninput = ()=>{ it.v = inp.value==='' ? null : Number(inp.value); guardar(); };
      inp.onblur = ()=>{ setTimeout(commit, 200); };
      cont.appendChild(inp);
      if(activo === it) inp.focus();
    });
    const maxLbl = document.createElement('span'); maxLbl.className = 'vuelta-nota-max'; maxLbl.textContent = '/ '+maxNota;
    cont.appendChild(maxLbl);
    const addBtn = document.createElement('button'); addBtn.type = 'button'; addBtn.className = 'tick-add tick-add-test';
    addBtn.textContent = '+ Otro test';
    addBtn.setAttribute('aria-label', 'Añadir la nota de otro test en esta vuelta');
    addBtn.onclick = (e)=>{
      e.preventDefault();
      const vacio = items.find(x=>x.v==null);
      if(vacio){ pintar(vacio); return; }
      const it = {v:null};
      items.push(it);
      pintar(it);
    };
    cont.appendChild(addBtn);
  };
  pintar();
  return cont;
}
/* Notas de una vuelta. Puede haber varias (por ejemplo, una por cada test que hagas en esa
   vuelta). La primera sigue guardándose en entry.comentario, como siempre, y las demás en
   entry.extras, así que lo que ya tenías escrito no cambia. Devuelve {boxes, addBtn}: el botón
   va donde quieras (junto a los desplegables) y las cajas debajo. Si dejas una nota vacía y
   sales de ella, se quita sola. */
function notasDeVuelta(entry){
  const out = [];
  if(entry.comentario && entry.comentario.trim()) out.push(entry.comentario);
  (Array.isArray(entry.extras) ? entry.extras : []).forEach(t=>{ if(t && t.trim()) out.push(t); });
  return out;
}
function marcaNotasTxt(entry){
  let n = notasDeVuelta(entry).length;
  if(entry.textos) INGLES_TEXTOS.forEach(id=>{ if(entry.textos[id]) n += notasDeVuelta(entry.textos[id]).length; });
  return n ? ' 📝'+(n>1 ? n : '') : '';
}
function buildNotasVuelta(entry, ariaBase, onChange){
  const boxes = document.createElement('div'); boxes.className = 'vuelta-notas';
  const addBtn = document.createElement('button'); addBtn.type = 'button'; addBtn.className = 'tick-add tick-add-nota';
  const items = notasDeVuelta(entry).map(t=>({t}));
  const guardar = ()=>{
    const vals = items.map(it=>it.t);
    entry.comentario = vals.length ? vals[0] : '';
    entry.extras = vals.slice(1);
    scheduleSave();
    if(onChange) onChange();
  };
  const pintar = (enfocar)=>{
    const act = document.activeElement;
    const activo = enfocar || (act && act._nota) || null; // no perder el cursor al repintar
    boxes.innerHTML = '';
    items.forEach((it,i)=>{
      const box = document.createElement('div'); box.className = 'vuelta-nota-box';
      if(items.length > 1){
        const etq = document.createElement('div'); etq.className = 'vuelta-nota-etq'; etq.textContent = 'Nota '+(i+1);
        box.appendChild(etq);
      }
      const ta = document.createElement('textarea'); ta.className = 'note-inline vuelta-comentario';
      ta.placeholder = i===0 ? 'Notas de esta vuelta / de este test…' : 'Nota '+(i+1)+' (por ejemplo, otro test de esta vuelta)…';
      ta.setAttribute('aria-label', ariaBase+(items.length>1 ? ' — nota '+(i+1) : ''));
      ta.value = it.t;
      ta._nota = it;
      ta.oninput = ()=>{ it.t = ta.value; guardar(); };
      // Si al salir de la caja no hay nada escrito, se quita (con un pequeño margen para no
      // "comerse" el clic si justo pulsabas otro botón).
      ta.onblur = ()=>{
        setTimeout(()=>{
          const pos = items.indexOf(it);
          if(pos !== -1 && !it.t.trim()){ items.splice(pos,1); pintar(); guardar(); }
        }, 180);
      };
      box.appendChild(ta);
      boxes.appendChild(box);
      if(activo === it) ta.focus();
    });
    addBtn.textContent = items.length ? '📝 Otra nota' : '📝 Añadir nota';
    addBtn.setAttribute('aria-label', items.length ? 'Añadir otra nota a esta vuelta' : 'Añadir una nota a esta vuelta');
  };
  addBtn.onclick = (e)=>{
    e.preventDefault();
    const vacia = items.find(x=>!x.t.trim());
    if(vacia){ pintar(vacia); return; }
    const it = {t:''};
    items.push(it);
    pintar(it);
  };
  pintar();
  return {boxes, addBtn};
}
/* Inglés (temas): ya no tienen test. Cada vuelta es solo «Visto» o «No visto» (más notas de texto si quieres).
   Se guarda en la misma vuelta de siempre: mode 'visto' = visto, 'pendiente' = no visto. Lo que ya tenías
   guardado no se borra: cualquier vuelta que tuviera estado o nota cuenta ahora como vista. */
function _vueltaIngVacia(){ return {mode:'pendiente', nota:null, comentario:'', extras:[], notasExtra:[], fecha:null}; }
/* VISTO por defecto: un tema de inglés cuenta como visto salvo que lo marques expresamente como
   «NO visto» (mode 'no_visto'). Los modos antiguos 'pendiente' (sin tocar) y 'visto' cuentan como visto. */
function inglesVisto(e){ return !e || e.mode !== 'no_visto'; }
// Etiqueta «VISTO / NO VISTO» + botón para cambiar el estado.
function buildInglesVistoControl(visto, ariaBase, onToggle){
  const box = document.createElement('div'); box.className = 'visto-check';
  box.style.cssText = 'display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;';
  const badge = document.createElement('strong');
  badge.style.cssText = 'font-size:13px;letter-spacing:.5px;';
  badge.style.color = visto ? 'var(--green-ink)' : 'var(--red-text)';
  badge.textContent = visto ? '✓ VISTO' : '✗ NO VISTO';
  const btn = document.createElement('button'); btn.type = 'button';
  btn.className = 'btn small ' + (visto ? 'danger' : 'ghost');
  btn.textContent = visto ? 'Marcar NO visto' : 'Marcar como visto';
  btn.setAttribute('aria-label', ariaBase + (visto ? ': marcar como NO visto' : ': marcar como visto'));
  btn.onclick = (e)=>{ e.preventDefault(); onToggle(!visto); };
  box.appendChild(badge); box.appendChild(btn);
  return box;
}
function buildTicksRowIngles(key){
  const arr = ensureTicksArray(key);
  const wrap = document.createElement('div'); wrap.className='ticks-row';
  const rehacer = ()=> wrap.replaceWith(buildTicksRowIngles(key));
  arr.forEach((entry,i)=>{
    const visto = inglesVisto(entry);
    const row = document.createElement('div'); row.className='vuelta-row visto-row mode-'+(visto ? 'solo_lectura' : 'pendiente');
    const headline = document.createElement('div'); headline.className='quick-vuelta-headline';
    const lbl = document.createElement('span'); lbl.className='vuelta-lbl'; lbl.textContent = 'Vuelta '+(i+1);
    headline.appendChild(lbl);
    if(entry.fecha){
      const pin = document.createElement('span'); pin.className='vuelta-pin';
      pin.textContent = '📌 '+formatFechaEs(entry.fecha);
      headline.appendChild(pin);
    }
    row.appendChild(headline);
    const lab = buildInglesVistoControl(visto, 'Vuelta '+(i+1), (nuevoVisto)=>{
      entry.mode = nuevoVisto ? 'visto' : 'no_visto';
      entry.nota = null; entry.notasExtra = [];
      if(!nuevoVisto) entry.fecha = null;
      scheduleSave(); rehacer();
    });
    row.appendChild(lab);
    const notas = buildNotasVuelta(entry, 'Notas de la vuelta '+(i+1));
    row.appendChild(notas.addBtn);
    if(arr.length > 1){
      const delBtn = document.createElement('button'); delBtn.type='button'; delBtn.className='vuelta-del';
      delBtn.textContent='✕'; delBtn.title='Eliminar esta vuelta';
      delBtn.onclick = ()=>{ arr.splice(i,1); scheduleSave(); rehacer(); };
      row.appendChild(delBtn);
    }
    row.appendChild(notas.boxes);
    wrap.appendChild(row);
  });
  const addBtn = document.createElement('button'); addBtn.type='button'; addBtn.className='tick-add'; addBtn.textContent='+ Añadir vuelta';
  addBtn.onclick = (e)=>{ e.preventDefault(); arr.push(_vueltaIngVacia()); scheduleSave(); rehacer(); };
  wrap.appendChild(addBtn);
  return wrap;
}
function buildQuickVistoIngles(key, fechaISO, onChanged, selectedIdx){
  const arr = ensureTicksArray(key);
  let idx = (typeof selectedIdx === 'number' && arr[selectedIdx]) ? selectedIdx : arr.findIndex(e=> e.mode === 'no_visto');
  if(idx === -1) idx = 0;
  const entry = arr[idx];
  const wrap = document.createElement('div'); wrap.className = 'vuelta-row quick-vuelta mode-'+(inglesVisto(entry) ? 'solo_lectura' : 'pendiente');
  const refrescar = (nuevoIdx)=>{
    const fresh = buildQuickVistoIngles(key, fechaISO, onChanged, nuevoIdx === undefined ? idx : nuevoIdx);
    wrap.replaceWith(fresh);
    if(onChanged) onChanged(fresh);
    return fresh;
  };
  const headline = document.createElement('div'); headline.className = 'quick-vuelta-headline';
  const numSel = document.createElement('select'); numSel.className = 'vuelta-select vuelta-num-select';
  numSel.setAttribute('aria-label', 'Elegir vuelta de este tema');
  arr.forEach((e,i)=>{
    const o = document.createElement('option'); o.value = String(i);
    o.textContent = 'Vuelta '+(i+1)+' ('+(inglesVisto(e) ? 'visto' : 'no visto')+')'+marcaNotasTxt(e);
    if(i === idx) o.selected = true;
    numSel.appendChild(o);
  });
  numSel.onchange = ()=>{ refrescar(Number(numSel.value)); };
  headline.appendChild(numSel);
  wrap.appendChild(headline);
  const visto = inglesVisto(entry);
  const lab = buildInglesVistoControl(visto, 'Vuelta '+(idx+1)+' de este tema', (nuevoVisto)=>{
    entry.mode = nuevoVisto ? 'visto' : 'no_visto';
    entry.nota = null; entry.notasExtra = [];
    entry.fecha = nuevoVisto ? (entry.fecha || fechaISO || null) : null;
    scheduleSave();
    refrescar();
    try{ renderAll(); }catch(err){ try{ console.error('Error al repintar tras marcar visto', err); }catch(e){} }
  });
  wrap.appendChild(lab);
  const notas = buildNotasVuelta(entry, 'Notas de la vuelta '+(idx+1)+' de este tema', ()=>{
    const opt = numSel.options[idx]; if(opt) opt.textContent = 'Vuelta '+(idx+1)+' ('+(inglesVisto(entry) ? 'visto' : 'no visto')+')'+marcaNotasTxt(entry);
  });
  wrap.appendChild(notas.addBtn);
  const addBtn = document.createElement('button'); addBtn.type = 'button'; addBtn.className = 'tick-add tick-add-vuelta';
  addBtn.textContent = '+ Añadir vuelta';
  addBtn.onclick = (e)=>{ e.preventDefault(); arr.push(_vueltaIngVacia()); scheduleSave(); refrescar(arr.length-1); };
  wrap.appendChild(addBtn);
  wrap.appendChild(notas.boxes);
  return wrap;
}
/* Exámenes de ortografía: no llevan nota, solo Apto / No apto por vuelta (mode 'apto' | 'no_apto' | 'pendiente'). */
const APTO_OPCIONES = [['pendiente','Pendiente'],['apto','Apto'],['no_apto','No apto']];
function _aptoTxt(e){ return e.mode === 'apto' ? 'apto' : (e.mode === 'no_apto' ? 'no apto' : 'pendiente'); }
function buildTicksRowApto(key){
  const arr = ensureTicksArray(key);
  const wrap = document.createElement('div'); wrap.className='ticks-row';
  const rehacer = ()=> wrap.replaceWith(buildTicksRowApto(key));
  arr.forEach((entry,i)=>{
    const row = document.createElement('div'); row.className='vuelta-row mode-'+(entry.mode === 'apto' ? 'solo_lectura' : (entry.mode === 'no_apto' ? 'no_test' : 'pendiente'));
    const headline = document.createElement('div'); headline.className='quick-vuelta-headline';
    const lbl = document.createElement('span'); lbl.className='vuelta-lbl'; lbl.textContent = 'Vuelta '+(i+1);
    headline.appendChild(lbl);
    if(entry.fecha){
      const pin = document.createElement('span'); pin.className='vuelta-pin';
      pin.textContent = '📌 '+formatFechaEs(entry.fecha);
      headline.appendChild(pin);
    }
    row.appendChild(headline);
    const sel = document.createElement('select'); sel.className='vuelta-select';
    sel.setAttribute('aria-label', 'Resultado de la vuelta '+(i+1));
    APTO_OPCIONES.forEach(([val,txt])=>{ const o = document.createElement('option'); o.value = val; o.textContent = txt; if(entry.mode === val) o.selected = true; sel.appendChild(o); });
    sel.onchange = ()=>{
      entry.mode = sel.value; entry.nota = null; entry.notasExtra = [];
      if(entry.mode === 'pendiente') entry.fecha = null;
      scheduleSave(); rehacer();
    };
    row.appendChild(sel);
    const notas = buildNotasVuelta(entry, 'Notas de la vuelta '+(i+1));
    row.appendChild(notas.addBtn);
    if(arr.length > 1){
      const delBtn = document.createElement('button'); delBtn.type='button'; delBtn.className='vuelta-del';
      delBtn.textContent='✕'; delBtn.title='Eliminar esta vuelta';
      delBtn.onclick = ()=>{ arr.splice(i,1); scheduleSave(); rehacer(); };
      row.appendChild(delBtn);
    }
    row.appendChild(notas.boxes);
    wrap.appendChild(row);
  });
  const addBtn = document.createElement('button'); addBtn.type='button'; addBtn.className='tick-add'; addBtn.textContent='+ Añadir vuelta';
  addBtn.onclick = (e)=>{ e.preventDefault(); arr.push(_vueltaIngVacia()); scheduleSave(); rehacer(); };
  wrap.appendChild(addBtn);
  return wrap;
}
function buildQuickApto(key, fechaISO, onChanged, selectedIdx){
  const arr = ensureTicksArray(key);
  let idx = (typeof selectedIdx === 'number' && arr[selectedIdx]) ? selectedIdx : arr.findIndex(e=> e.mode === 'pendiente');
  if(idx === -1) idx = arr.length-1;
  const entry = arr[idx];
  const wrap = document.createElement('div'); wrap.className = 'vuelta-row quick-vuelta mode-'+(entry.mode === 'apto' ? 'solo_lectura' : (entry.mode === 'no_apto' ? 'no_test' : 'pendiente'));
  const refrescar = (nuevoIdx)=>{
    const fresh = buildQuickApto(key, fechaISO, onChanged, nuevoIdx === undefined ? idx : nuevoIdx);
    wrap.replaceWith(fresh);
    if(onChanged) onChanged(fresh);
    return fresh;
  };
  const headline = document.createElement('div'); headline.className = 'quick-vuelta-headline';
  const numSel = document.createElement('select'); numSel.className = 'vuelta-select vuelta-num-select';
  numSel.setAttribute('aria-label', 'Elegir vuelta de este examen');
  arr.forEach((e,i)=>{
    const o = document.createElement('option'); o.value = String(i);
    o.textContent = 'Vuelta '+(i+1)+' ('+_aptoTxt(e)+')'+marcaNotasTxt(e);
    if(i === idx) o.selected = true;
    numSel.appendChild(o);
  });
  numSel.onchange = ()=>{ refrescar(Number(numSel.value)); };
  headline.appendChild(numSel);
  wrap.appendChild(headline);
  const sel = document.createElement('select'); sel.className = 'vuelta-select';
  sel.setAttribute('aria-label', 'Resultado de la vuelta '+(idx+1)+' de este examen');
  APTO_OPCIONES.forEach(([val,txt])=>{ const o = document.createElement('option'); o.value = val; o.textContent = txt; if(entry.mode === val) o.selected = true; sel.appendChild(o); });
  sel.onchange = ()=>{
    entry.mode = sel.value; entry.nota = null; entry.notasExtra = [];
    entry.fecha = entry.mode === 'pendiente' ? null : (entry.fecha || fechaISO || null);
    scheduleSave();
    refrescar();
    try{ renderAll(); }catch(err){ try{ console.error('Error al repintar tras marcar apto', err); }catch(e){} }
  };
  wrap.appendChild(sel);
  const notas = buildNotasVuelta(entry, 'Notas de la vuelta '+(idx+1)+' de este examen', ()=>{
    const opt = numSel.options[idx]; if(opt) opt.textContent = 'Vuelta '+(idx+1)+' ('+_aptoTxt(entry)+')'+marcaNotasTxt(entry);
  });
  wrap.appendChild(notas.addBtn);
  const addBtn = document.createElement('button'); addBtn.type = 'button'; addBtn.className = 'tick-add tick-add-vuelta';
  addBtn.textContent = '+ Añadir vuelta';
  addBtn.onclick = (e)=>{ e.preventDefault(); arr.push(_vueltaIngVacia()); scheduleSave(); refrescar(arr.length-1); };
  wrap.appendChild(addBtn);
  wrap.appendChild(notas.boxes);
  return wrap;
}
function buildTicksRow(key, maxNota){
  if(esKeyOexam(key)) return buildTicksRowApto(key);
  if(esKeyIngles(key)) return buildTicksRowIngles(key);
  maxNota = maxNota || 10;
  if(!state.ticks[key]) state.ticks[key] = new Array(6).fill(null).map(()=>({mode:'pendiente', nota:null, comentario:'', extras:[], notasExtra:[], fecha:null}));
  state.ticks[key] = state.ticks[key].map(migrateTickEntry);
  const arr = state.ticks[key];
  const esIng = esKeyIngles(key);
  const wrap = document.createElement('div'); wrap.className='ticks-row';
  const rehacer = ()=> wrap.replaceWith(buildTicksRow(key, maxNota));
  arr.forEach((entry,i)=>{
    // Inglés: se edita el «Test general» (la propia vuelta) o uno de los 4 tests, según el desplegable.
    const selId = esIng ? slotElegido(key, i) : 'general';
    const target = esIng ? slotDe(entry, selId) : entry;
    const etqTarget = esIng ? ' — '+slotEtiqueta(selId) : '';
    const row = document.createElement('div'); row.className='vuelta-row mode-'+target.mode;
    const headline = document.createElement('div'); headline.className='quick-vuelta-headline';
    const lbl = document.createElement('span'); lbl.className='vuelta-lbl'; lbl.textContent = 'Vuelta '+(i+1);
    headline.appendChild(lbl);
    if(entry.fecha){
      const pin = document.createElement('span'); pin.className='vuelta-pin';
      pin.textContent = '📌 '+formatFechaEs(entry.fecha);
      pin.title = 'Esta vuelta quedó anclada al día '+formatFechaEs(entry.fecha)+' del calendario.';
      headline.appendChild(pin);
    }
    if(esIng) headline.appendChild(buildTextoPicker(entry, key, i, rehacer));
    row.appendChild(headline);

    const sel = document.createElement('select'); sel.className='vuelta-select';
    sel.setAttribute('aria-label', 'Estado de la vuelta '+(i+1)+etqTarget);
    VUELTA_MODES.forEach(([val,txt])=>{
      const o = document.createElement('option'); o.value=val; o.textContent=txt;
      if(target.mode===val) o.selected = true;
      sel.appendChild(o);
    });
    sel.onchange = ()=>{
      target.mode = sel.value;
      if(target.mode !== 'nota'){ target.nota = null; target.notasExtra = []; }
      if(target.mode === 'pendiente' && target === entry) entry.fecha = null; // libera el anclaje si se vuelve a dejar pendiente
      aplicarModoRecuperar(target, key, null);
      scheduleSave();
      rehacer();
    };
    row.appendChild(sel);

    if(target.mode === 'nota'){
      row.appendChild(buildTestsVuelta(target, maxNota, 'Nota del test de la vuelta '+(i+1)+etqTarget));
      if(esKeyPsico(key)) row.appendChild(buildCalcPsico(target, ()=>{ rehacer(); try{ renderAll(); }catch(err){} }));
    }

    // Notas de esta vuelta en concreto (no la general del tema): dudas, fallos del test, lo que
    // quieras recordar de este pase por el tema. Puedes poner varias (una por test, por ejemplo).
    // En inglés van ligadas al test/texto elegido.
    const notas = buildNotasVuelta(target, 'Notas de la vuelta '+(i+1)+etqTarget);
    row.appendChild(notas.addBtn);

    if(arr.length > 1){
      const delBtn = document.createElement('button'); delBtn.type='button'; delBtn.className='vuelta-del';
      delBtn.textContent='✕'; delBtn.title='Eliminar esta vuelta';
      delBtn.onclick = ()=>{ arr.splice(i,1); scheduleSave(); rehacer(); };
      row.appendChild(delBtn);
    }
    row.appendChild(notas.boxes);

    wrap.appendChild(row);
  });
  const addBtn = document.createElement('button'); addBtn.type='button'; addBtn.className='tick-add'; addBtn.textContent='+ Añadir vuelta';
  addBtn.onclick = (e)=>{ e.preventDefault(); arr.push({mode:'pendiente', nota:null, comentario:'', extras:[], notasExtra:[], fecha:null}); scheduleSave(); rehacer(); };
  wrap.appendChild(addBtn);
  return wrap;
}
/* Control compacto para marcar el estado de un tema (nota test / no test / no tiempo /
   solo lectura) desde fuera de la pestaña Temario — se usa en el modal del día del
   calendario, al lado de cada tema concreto que toque ese día. Escribe en el MISMO sitio
   que lee la pestaña Temario y notas (state.ticks[key]), así que todo queda sincronizado
   automáticamente: no hay que "pasarlo" a ningún otro sitio a mano.
   Sencillo y directo: un desplegable arriba deja elegir QUÉ vuelta quieres ver (Vuelta 1,
   Vuelta 2...), y debajo aparece al momento su estado real (Pendiente / Nota test / No
   test / No tiempo / Solo lectura), su nota si la tiene y su comentario — tal cual esté
   guardado. Elegir una vuelta en el desplegable solo la muestra; no guarda ni ancla nada
   por sí sola, ni salta nunca sola a otra vuelta distinta de la que tú elijas. */
function ensureTicksArray(key){
  if(!state.ticks[key]) state.ticks[key] = new Array(6).fill(null).map(()=>({mode:'pendiente', nota:null, comentario:'', extras:[], notasExtra:[], fecha:null}));
  state.ticks[key] = state.ticks[key].map(migrateTickEntry);
  return state.ticks[key];
}
function vueltaResumenTxt(entry, key){
  // Inglés: resumen de todo lo apuntado en la vuelta (test general y textos), p. ej. «G 16 · T1 15 · T3 no tiempo».
  if(key !== undefined && esKeyIngles(key)){
    const partes = slotsDeVuelta(entry).filter(x=> x.s.mode !== 'pendiente').map(x=>{
      let txt;
      if(x.s.mode === 'nota'){ const t = testsDeVuelta(x.s); txt = t.length ? t.join('/') : 'nota test'; }
      else if(x.s.mode === 'recuperar'){ txt = x.s.recuperado ? 'recuperado' : 'recuperar'; }
      else { const f = VUELTA_MODES.find(m=>m[0]===x.s.mode); txt = f ? f[1].toLowerCase() : x.s.mode; }
      return slotEtiqueta(x.id, true)+' '+txt;
    });
    return partes.length ? partes.join(' · ') : 'pendiente';
  }
  if(entry.mode==='pendiente') return 'pendiente';
  if(entry.mode==='nota'){ const t = testsDeVuelta(entry); return t.length ? 'nota test: '+t.join(' · ') : 'nota test'; }
  if(entry.mode==='recuperar') return entry.recuperado ? 'recuperado' : 'recuperar';
  const found = VUELTA_MODES.find(m=>m[0]===entry.mode);
  return found ? found[1].toLowerCase() : entry.mode;
}
function buildQuickVueltaControl(key, maxNota, fechaISO, onChanged, selectedIdx){
  if(esKeyOexam(key)) return buildQuickApto(key, fechaISO, onChanged, selectedIdx);
  if(esKeyIngles(key)) return buildQuickVistoIngles(key, fechaISO, onChanged, selectedIdx);
  maxNota = maxNota || 10;
  const arr = ensureTicksArray(key);
  const esIng = esKeyIngles(key);
  // Vuelta que se muestra por defecto: la primera sin cerrar (en inglés, «cerrada» = test general
  // ya apuntado o los 4 tests ya apuntados).
  let idx = (typeof selectedIdx === 'number' && arr[selectedIdx]) ? selectedIdx
    : arr.findIndex(e=> esIng ? !vueltaInglesCerrada(e) : e.mode==='pendiente');
  if(idx===-1) idx = arr.length-1;
  const entry = arr[idx];
  const selId = esIng ? slotElegido(key, idx) : 'general';
  const target = esIng ? slotDe(entry, selId) : entry;
  const etqTarget = esIng ? ' — '+slotEtiqueta(selId) : '';
  const wrap = document.createElement('div'); wrap.className = 'vuelta-row quick-vuelta mode-'+target.mode;

  const refrescar = (nuevoIdx)=>{
    const fresh = buildQuickVueltaControl(key, maxNota, fechaISO, onChanged, nuevoIdx===undefined?idx:nuevoIdx);
    wrap.replaceWith(fresh);
    if(onChanged) onChanged(fresh);
    return fresh;
  };

  // Desplegable para elegir directamente qué vuelta quieres ver/editar, con un resumen de
  // cada una para no tener que ir cambiando a ciegas.
  const headline = document.createElement('div'); headline.className='quick-vuelta-headline';
  const numSel = document.createElement('select'); numSel.className='vuelta-select vuelta-num-select';
  numSel.setAttribute('aria-label','Elegir vuelta de este tema');
  arr.forEach((e,i)=>{
    const o = document.createElement('option'); o.value=String(i);
    o.textContent = 'Vuelta '+(i+1)+' ('+vueltaResumenTxt(e, key)+')'+marcaNotasTxt(e);
    if(i===idx) o.selected = true;
    numSel.appendChild(o);
  });
  numSel.onchange = ()=>{ podarTextos(entry); refrescar(Number(numSel.value)); };
  headline.appendChild(numSel);
  // Inglés: dentro de la vuelta, qué test has hecho (Test general o Test 1-4).
  let textoSel = null;
  if(esIng){
    textoSel = buildTextoPicker(entry, key, idx, ()=> refrescar());
    headline.appendChild(textoSel);
  }
  wrap.appendChild(headline);

  const sel = document.createElement('select'); sel.className='vuelta-select';
  sel.setAttribute('aria-label', 'Estado de la vuelta '+(idx+1)+' de este tema'+etqTarget);
  VUELTA_MODES.forEach(([val,txt])=>{
    const o = document.createElement('option'); o.value=val; o.textContent=txt;
    if(target.mode===val) o.selected = true;
    sel.appendChild(o);
  });
  sel.onchange = ()=>{
    target.mode = sel.value;
    if(target.mode !== 'nota'){ target.nota = null; target.notasExtra = []; }
    aplicarModoRecuperar(target, key, fechaISO);
    scheduleSave();
    // Primero se actualiza este control (para que el desplegable no se quede "colgado"
    // aunque falle algo más adelante), y solo después se repinta el resto de la app.
    refrescar();
    try{ renderAll(); }catch(err){ try{ console.error('Error al repintar tras cambiar una vuelta', err); }catch(e){} }
  };
  wrap.appendChild(sel);

  if(target.mode === 'nota'){
    const actualizaOpcion = ()=>{ refrescarEtiquetasIngles(numSel, textoSel, arr, key, idx); if(!esIng){ const opt = numSel.options[idx]; if(opt) opt.textContent = 'Vuelta '+(idx+1)+' ('+vueltaResumenTxt(entry)+')'+marcaNotasTxt(entry); } };
    wrap.appendChild(buildTestsVuelta(target, maxNota, 'Nota del test de la vuelta '+(idx+1)+etqTarget, {
      onChange: actualizaOpcion,
      // No repintamos en cada pulsación (perderíamos el foco mientras escribes el número); al
      // terminar de editar sí actualizamos Progreso y demás pestañas con la nota ya puesta.
      onCommit: ()=>{ try{ renderAll(); }catch(err){ try{ console.error('Error al repintar tras guardar una nota', err); }catch(e){} } }
    }));
    if(esKeyPsico(key)) wrap.appendChild(buildCalcPsico(target, ()=>{ refrescar(); try{ renderAll(); }catch(err){} }));
  }

  // Notas de esta vuelta (en inglés, del test/texto elegido). Para no llenar el día de cajas
  // vacías, solo se ven las que ya tienen algo escrito; el botón «Añadir nota» abre una nueva (y
  // con «Otra nota» puedes poner más de una). Se guardan en el mismo sitio que las de la pestaña Temario.
  const notas = buildNotasVuelta(target, 'Notas de la vuelta '+(idx+1)+' de este tema'+etqTarget, ()=>{
    // Pone/quita la marca 📝 de esta vuelta en los desplegables sin reconstruir el control.
    if(esIng) refrescarEtiquetasIngles(numSel, textoSel, arr, key, idx);
    else { const opt = numSel.options[idx]; if(opt) opt.textContent = 'Vuelta '+(idx+1)+' ('+vueltaResumenTxt(entry)+')'+marcaNotasTxt(entry); }
  });
  wrap.appendChild(notas.addBtn);

  // Por si ya has usado todas las vueltas que había y necesitas una más.
  const addBtn = document.createElement('button'); addBtn.type='button'; addBtn.className='tick-add tick-add-vuelta';
  addBtn.textContent = '+ Añadir vuelta';
  addBtn.onclick = (e)=>{
    e.preventDefault();
    podarTextos(entry);
    arr.push({mode:'pendiente', nota:null, comentario:'', extras:[], notasExtra:[], fecha:null});
    scheduleSave();
    refrescar(arr.length-1);
  };
  wrap.appendChild(addBtn);
  wrap.appendChild(notas.boxes);

  return wrap;
}
function buildNoteBox(key, placeholder){
  const ta = document.createElement('textarea');
  ta.className='note-inline'; ta.placeholder = placeholder || 'Notas de este tema…';
  ta.value = state.notes[key] || '';
  ta.oninput = ()=>{ state.notes[key] = ta.value; scheduleSave(); };
  return ta;
}

/* ===================== RENDER: TEMARIO ===================== */
// Recuerda qué secciones están desplegadas entre renderizados (por defecto, todas cerradas).
const temarioOpen = {bloques:false, leves:false, ingles:false, iexam:false, oexam:false, psico:false, orto:false};
function renderAccordionSection(host, key, titleText, buildFn){
  host.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.id = 'temario-section-'+key;
  wrap.className = 'temario-section' + (temarioOpen[key] ? ' open' : '');
  const head = document.createElement('div'); head.className = 'temario-section-head';
  head.innerHTML = `<h3>${titleText}</h3><div class="chev">${temarioOpen[key] ? '▴' : '▾'}</div>`;
  const body = document.createElement('div'); body.className = 'temario-section-body';
  // Accesible por teclado: antes solo se podía abrir/cerrar con el ratón (onclick en un div
  // sin ningún rol ni tabindex). Con role="button" + tabindex, un lector de pantalla lo anuncia
  // como un botón desplegable, y Enter/Espacio funcionan igual que un clic.
  head.setAttribute('role', 'button');
  head.setAttribute('tabindex', '0');
  head.setAttribute('aria-expanded', temarioOpen[key] ? 'true' : 'false');
  const toggleSection = ()=>{
    temarioOpen[key] = !temarioOpen[key];
    wrap.classList.toggle('open', temarioOpen[key]);
    head.querySelector('.chev').textContent = temarioOpen[key] ? '▴' : '▾';
    head.setAttribute('aria-expanded', temarioOpen[key] ? 'true' : 'false');
  };
  head.onclick = toggleSection;
  head.onkeydown = (e)=>{
    if(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar'){
      e.preventDefault();
      toggleSection();
    }
  };
  wrap.appendChild(head); wrap.appendChild(body);
  host.appendChild(wrap);
  buildFn(body);
}
/* ---- Helpers genéricos compartidos por Bloques / Leves / Inglés / Psicotécnicos ----
   Los cuatro apartados repetían el mismo patrón: registrar la entrada en KEY_LABELS
   y montar una caja de notas + una fila de vueltas (buildTicksRow). Estas dos funciones
   concentran esa lógica común; el HTML/CSS resultante es idéntico al de antes. */
function buildTemaControls(key, grupo, label, notePlaceholder){
  KEY_LABELS[key] = {grupo, label, max:GROUP_MAX_NOTA[grupo]};
  const frag = document.createDocumentFragment();
  try{ const rl = baremoRepasoLineaEl(key); if(rl) frag.appendChild(rl); }catch(err){}
  frag.appendChild(buildNoteBox(key, notePlaceholder));
  frag.appendChild(buildTicksRow(key, GROUP_MAX_NOTA[grupo]));
  return frag;
}
function buildFlatItem(key, grupo, label, headHTML, notePlaceholder){
  const item = document.createElement('div'); item.className='flat-item'; item.id='temarow-'+key;
  item.innerHTML = '<div class="fi-head">'+headHTML+'</div>';
  item.appendChild(buildTemaControls(key, grupo, label, notePlaceholder));
  return item;
}
function renderFlatSection(hostId, sectionKey, title, grupo, buildItems){
  const host = document.getElementById(hostId);
  renderAccordionSection(host, sectionKey, title, (body)=>{
    const grid = document.createElement('div'); grid.className='flat-grid';
    buildItems(grid, grupo);
    body.appendChild(grid);
  });
}
const _bloquesAbiertos = new Set(); // bloques desplegados en «Temario y notas»: se recuerdan al repintar
function renderBlocks(){
  const host = document.getElementById('blocksHost');
  renderAccordionSection(host, 'bloques', 'Bloques', (body)=>{
    Object.keys(BLOCKS).map(Number).sort((a,b)=>a-b).forEach(num=>{
      const b = BLOCKS[num];
      const card = document.createElement('div'); card.className='block-card'; card.id='blockcard-'+num;
      const head = document.createElement('div'); head.className='block-head';
      head.innerHTML = `
        <div class="block-title">
          <div class="block-num ${b.graves?'':'mg'}">${num}</div>
          <div><h4>Bloque ${num}</h4><div class="kind">${b.graves?'Grave · días impares':'Menos grave · días pares'}</div></div>
        </div>
        <div class="chev">▾</div>`;
      const bbody = document.createElement('div'); bbody.className='block-body';
      head.setAttribute('role','button'); head.setAttribute('tabindex','0');
      head.setAttribute('aria-expanded', _bloquesAbiertos.has(num) ? 'true' : 'false');
      if(_bloquesAbiertos.has(num)){ bbody.classList.add('open'); head.querySelector('.chev').textContent = '▴'; }
      // Reordenamos visualmente por color (azul primero, morado después) sin tocar el
      // índice original de cada tema: las notas ya guardadas siguen ligadas a su mismo
      // noteKey ('b'+num+'-'+idx), calculado siempre sobre la posición original en b.temas.
      const temasOrdenados = b.temas
        .map((t,idx)=>({t, idx}))
        .sort((a,c)=>{
          const rank = (color)=> color==='azul' ? 0 : (color==='morado' ? 1 : 2);
          return rank(a.t.color) - rank(c.t.color);
        });
      let colorGrupoActual = null;
      temasOrdenados.forEach(({t, idx})=>{
        if(t.color && t.color!==colorGrupoActual){
          colorGrupoActual = t.color;
          const label = document.createElement('div'); label.className='tema-group-label';
          label.innerHTML = '<span class="colorpill '+t.color+'">'+t.color+'</span><span>Grupo '+t.color+'</span>';
          bbody.appendChild(label);
        }
        if(t.type==='armas_explosivos'){
          [['armas', t.armas, 'ARM'], ['explosivos', t.explosivos, 'EXP']].forEach(([sub,label,tag])=>{
            const noteKey = 'b'+num+'-'+idx+'-'+sub;
            const row = document.createElement('div'); row.className='tema-row'; row.id='temarow-'+noteKey;
            row.innerHTML = `<div class="tema-head"><span class="tema-name">${t.clase||label}<span class="rot-pill">${tag} · alterna cada vuelta</span></span><span class="tema-clase">${t.clase?label:''}</span></div>`;
            row.appendChild(buildTemaControls(noteKey, 'Bloques', 'B'+num+' · '+(t.clase||label)));
            bbody.appendChild(row);
          });
          return;
        }
        const noteKey = 'b'+num+'-'+idx;
        const row = document.createElement('div'); row.className='tema-row'; row.id='temarow-'+noteKey;
        row.innerHTML = `<div class="tema-head"><span class="tema-name">${t.clase||t.nombre}<span class="colorpill ${t.color}">${t.color}</span></span><span class="tema-clase">${t.clase?t.nombre:''}</span></div>`;
        row.appendChild(buildTemaControls(noteKey, 'Bloques', 'B'+num+' · '+(t.clase||t.nombre)));
        bbody.appendChild(row);
      });
      head.onclick = ()=>{
        bbody.classList.toggle('open');
        head.querySelector('.chev').textContent = bbody.classList.contains('open')?'▴':'▾';
        head.setAttribute('aria-expanded', bbody.classList.contains('open') ? 'true' : 'false');
        if(bbody.classList.contains('open')) _bloquesAbiertos.add(num); else _bloquesAbiertos.delete(num);
      };
      head.onkeydown = (e)=>{
        if(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar'){ e.preventDefault(); head.onclick(); }
      };
      card.appendChild(head); card.appendChild(bbody);
      body.appendChild(card);
    });
  });
}
function temaNumFromClase(clase){
  if(!clase) return '';
  const m = String(clase).match(/^(\d+)/);
  return m ? 'TEMA '+m[1] : '';
}
function renderLeves(){
  renderFlatSection('levesHost', 'leves', 'Leves (ciclo 1–'+LEVES.length+')', 'Leves', (grid)=>{
    LEVES.forEach((t,idx)=>{
      if(t.type==='l39_l40'){
        [['l39', t.l39], ['l40', t.l40]].forEach(([sub,label])=>{
          const key = 'leve-'+idx+'-'+sub;
          const headHTML = `<span class="fi-name">LEVE Nº${idx+1}: ${label}<span class="rot-pill">alterna cada vuelta</span></span><span class="fi-clase">${temaNumFromClase(t.clase)}</span>`;
          grid.appendChild(buildFlatItem(key, 'Leves', (idx+1)+'. '+(t.clase||label), headHTML));
        });
        return;
      }
      const key = 'leve-'+idx;
      const headHTML = `<span class="fi-name">LEVE Nº${idx+1}: ${t.nombre}</span><span class="fi-clase">${temaNumFromClase(t.clase)}</span>`;
      grid.appendChild(buildFlatItem(key, 'Leves', (idx+1)+'. '+(t.clase||t.nombre), headHTML));
    });
  });
}
function renderIngles(){
  renderFlatSection('inglesHost', 'ingles', 'Inglés (ciclo 1–'+INGLES_TOTAL+') · visto / no visto', 'Inglés', (grid)=>{
    for(let i=1;i<=INGLES_TOTAL;i++){
      const key = 'ingles-'+i;
      grid.appendChild(buildFlatItem(key, 'Inglés', 'Tema '+i, `<span class="fi-name">Tema ${i}</span>`));
    }
  });
}
function renderIexam(){
  renderFlatSection('iexamHost', 'iexam', 'Exámenes de inglés (ciclo de '+INGLES_EXAMS.length+') · notas sobre 20', 'Examen inglés', (grid)=>{
    let grupoPrev = null;
    INGLES_EXAMS.forEach((name,idx)=>{
      const grupoAct = /Suboficiales$/.test(name) ? 'Suboficiales' : 'Guardias';
      if(grupoAct !== grupoPrev){
        const lab = document.createElement('div'); lab.className = 'tema-group-label'; lab.style.gridColumn = '1 / -1';
        lab.innerHTML = '<span>Exámenes de inglés · '+grupoAct+'</span>';
        grid.appendChild(lab); grupoPrev = grupoAct;
      }
      grid.appendChild(buildFlatItem('iexam-'+idx, 'Examen inglés', name, `<span class="fi-name">${name}</span>`));
    });
  });
}
function renderOexam(){
  renderFlatSection('oexamHost', 'oexam', 'Exámenes de ortografía (ciclo de '+ORTO_EXAMS.length+') · apto / no apto', 'Examen ortografía', (grid)=>{
    ORTO_EXAMS.forEach((name,idx)=>{
      grid.appendChild(buildFlatItem('oexam-'+idx, 'Examen ortografía', name, `<span class="fi-name">${name}</span>`));
    });
  });
}
function renderPsico(){
  renderFlatSection('psicoHost', 'psico', 'Psicotécnicos (ciclo de '+PSICO_ITEMS.length+') · notas sobre 30', 'Psicotécnicos', (grid)=>{
    let grupoPrev = null;
    PSICO_ITEMS.forEach((name,idx)=>{
      const key = 'psico-'+idx;
      const gm = /(Guardias|Suboficiales)$/.exec(name);
      const grupoAct = gm ? gm[1] : (/Cabos$/.test(name) ? 'Guardias' : null);
      if(grupoAct && grupoAct !== grupoPrev){
        const lab = document.createElement('div'); lab.className = 'tema-group-label'; lab.style.gridColumn = '1 / -1';
        lab.innerHTML = '<span>Exámenes de '+grupoAct+'</span>';
        grid.appendChild(lab); grupoPrev = grupoAct;
      }
      grid.appendChild(buildFlatItem(key, 'Psicotécnicos', name, `<span class="fi-name">${name}</span>`));
    });
  });
}
function renderOrto(){
  const host = document.getElementById('ortoHost');
  renderAccordionSection(host, 'orto', 'Ortografía y gramática', (body)=>{
  const grid = document.createElement('div'); grid.className='flat-grid orto-grid';

  const mk = (label, field) => {
    if(!state.ortoTests[field]) state.ortoTests[field] = [];
    const tests = state.ortoTests[field];
    const item = document.createElement('div'); item.className='flat-item orto-block';

    const head = document.createElement('div'); head.className='fi-head';
    head.innerHTML = `<span class="fi-name">${label}</span>`;
    item.appendChild(head);

    const countWrap = document.createElement('div'); countWrap.className='orto-count';
    item.appendChild(countWrap);

    const list = document.createElement('div'); list.className='orto-test-list';
    item.appendChild(list);

    const addBtn = document.createElement('button'); addBtn.type='button'; addBtn.className='tick-add'; addBtn.textContent='+ Añadir test';
    addBtn.onclick = ()=>{ tests.push({resultado:'APTO'}); scheduleSave(); paint(); };
    item.appendChild(addBtn);

    function paint(){
      const noAptos = tests.filter(t=>t.resultado==='NO_APTO').length;
      countWrap.innerHTML = tests.length
        ? `<span class="nota-pill ${noAptos?'bad':'good'}">${noAptos} NO APTO${noAptos!==1?'S':''} de ${tests.length}</span>`
        : '<span style="font-family:var(--font-mono);font-size:12px;color:var(--muted);">Sin tests todavía</span>';
      list.innerHTML = '';
      tests.forEach((t,i)=>{
        const row = document.createElement('div'); row.className='orto-test-row';
        const lbl = document.createElement('span'); lbl.textContent = 'Test '+(i+1);
        row.appendChild(lbl);
        const sel = document.createElement('select'); sel.className='vuelta-select';
        sel.setAttribute('aria-label', 'Resultado del test '+(i+1));
        [['APTO','Apto'],['NO_APTO','No apto']].forEach(([val,txt])=>{
          const o = document.createElement('option'); o.value=val; o.textContent=txt;
          if(t.resultado===val) o.selected = true;
          sel.appendChild(o);
        });
        sel.onchange = ()=>{ t.resultado = sel.value; scheduleSave(); paint(); };
        row.appendChild(sel);
        const del = document.createElement('button'); del.type='button'; del.className='vuelta-del'; del.title='Eliminar este test';
        del.textContent='✕';
        del.onclick = ()=>{ tests.splice(i,1); scheduleSave(); paint(); };
        row.appendChild(del);
        list.appendChild(row);
      });
    }
    paint();
    grid.appendChild(item);
  };
  mk('Ortografía','ortografia'); mk('Gramática','gramatica');
  body.appendChild(grid);
  });
}

/* ===================== ARRASTRE (repaso acumulado por vuelta) ===================== */
// Recorre el calendario real, desde el primer día guardado hasta AYER (a día vencido: el día
// de hoy no cuenta todavía, aunque ya hayas marcado sus tareas, hasta que empiece el día
// siguiente), para saber qué temas ya se han estudiado en la vuelta que está abierta ahora
// mismo en cada grupo: bloques graves (1-5), bloques menos graves (6-12), leves, inglés y
// psicotécnicos. Cada grupo tiene su propia "vuelta" independiente (una vuelta = pasar una vez
// por todo el ciclo de ese grupo). Un día cuenta como completado con el mismo criterio que ya
// usa el resto de la app para avanzar el planning: si no lo has marcado como NO completado, se
// da por hecho.
const ARRASTRE_POOL_META = {
  graves:  {shortTitle:'Graves',        title:'Bloques graves',         sub:''},
  mgraves: {shortTitle:'Menos graves',  title:'Bloques menos graves',  sub:''},
  leves:   {shortTitle:'Leves',         title:'Leves',                         sub:''},
  ingles:  {shortTitle:'Inglés',        title:'Inglés',                        sub:''},
  psico:   {shortTitle:'Psicotécnicos', title:'Psicotécnicos',                 sub:''}
}; // title/sub se ponen según el temario actual en actualizarTextosTemario()
// Etiqueta visual (mismos colores que ya usa el Calendario) para distinguir de un vistazo
// grave/menos grave/leve cuando van mezclados dentro de "Conocimientos".
const ARRASTRE_POOL_TAG = {
  graves:'tag-grave', mgraves:'tag-mgrave', leves:'tag-leve', ingles:'tag-ing', psico:'tag-psico'
};
const ARRASTRE_POOL_LABEL = {
  graves:'GRAVE', mgraves:'MENOS GRAVE', leves:'LEVE', ingles:'INGLÉS', psico:'PSICO'
};
// Marcas de "ya repasado hoy" dentro de la pestaña Arrastre: es solo para ir tachando durante
// una sesión de repaso en vivo, NO se guarda en Firebase ni en localStorage — vive únicamente
// en memoria, así que se reinicia sola en cuanto se recarga o se vuelve a abrir la app.
let arrastreChecked = {};

// Agrupación para la pestaña Arrastre: graves + menos graves + leves se enseñan juntos bajo
// "Conocimientos" (aunque cada uno sigue llevando su propia vuelta por dentro), e inglés y
// psicotécnicos se quedan cada uno en su propio bloque. Así el test de arrastre queda en solo
// 3 apartados en vez de 5.
const ARRASTRE_GROUPS = [
  {key:'conocimientos', title:'Conocimientos', pools:['graves','mgraves','leves'], manualPools:['conocimientos']},
  {key:'ingles', title:'Inglés', pools:['ingles'], manualPools:['ingles']},
  {key:'psico', title:'Psicotécnicos', pools:['psico'], manualPools:['psico']}
];
// Catálogo de temas "elegibles" para añadir a mano en Arrastre, por pool: el mismo
// contenido que ya usa la automatización (bloques/leves/inglés/psicotécnicos), para
// poder añadir manualmente un tema concreto sin escribirlo a mano.
function arrastreManualCatalog(poolKey){
  const out = [];
  if(poolKey==='graves' || poolKey==='mgraves'){
    const nums = poolKey==='graves' ? GRAVES_ORDER : MGRAVES_ORDER;
    nums.forEach(num=>{
      const b = BLOCKS[num];
      if(!b) return;
      b.temas.forEach(t=>{
        if(t.type==='armas_explosivos'){
          out.push({value:'b'+num+'-arm-'+(t.clase||t.armas), nombre:t.armas, clase:t.clase, grupo:'B'+num, color:t.color});
          out.push({value:'b'+num+'-exp-'+(t.clase||t.explosivos), nombre:t.explosivos, clase:t.clase, grupo:'B'+num, color:t.color});
        } else {
          out.push({value:'b'+num+'-'+(t.clase||t.nombre), nombre:t.nombre, clase:t.clase, grupo:'B'+num, color:t.color});
        }
      });
    });
  } else if(poolKey==='leves'){
    LEVES.forEach((it,idx)=>{
      if(it.type==='l39_l40'){
        out.push({value:'leve-'+idx+'-l39', nombre:it.l39, clase:it.clase, grupo:'LEVE Nº'+(idx+1)});
        out.push({value:'leve-'+idx+'-l40', nombre:it.l40, clase:it.clase, grupo:'LEVE Nº'+(idx+1)});
      } else {
        out.push({value:'leve-'+idx, nombre:it.nombre, clase:it.clase, grupo:'LEVE Nº'+(idx+1)});
      }
    });
  } else if(poolKey==='ingles'){
    for(let i=1;i<=INGLES_TOTAL;i++) out.push({value:'ingles-'+i, nombre:'Tema '+i, clase:'', grupo:''});
  } else if(poolKey==='psico'){
    PSICO_ITEMS.forEach((name,idx)=> out.push({value:'psico-'+idx, nombre:name, clase:'', grupo:''}));
  } else if(poolKey==='conocimientos'){
    // Temario real de Teoría (el mismo que usas para elegir temas en los test), no los
    // bloques de esta app: es el catálogo que pediste para el desplegable de Conocimientos.
    TEMARIO_GENERAL.forEach(tema=>{
      const grupoLabel = tema.num+'. '+tema.titulo;
      if(tema.subtemas && tema.subtemas.length){
        tema.subtemas.forEach((sub,i)=>{
          out.push({value:'tg-'+tema.num+'-'+i, nombre:sub, clase:tema.num, grupo:grupoLabel});
        });
      } else {
        out.push({value:'tg-'+tema.num, nombre:tema.titulo, clase:tema.num, grupo:grupoLabel});
      }
    });
  }
  return out;
}
function computeArrastreData(asOfDayKey, acumulado){
  const pools = {};
  Object.keys(ARRASTRE_POOL_META).forEach(k=>{ pools[k] = {lap:1, items:{}, seenKeys:{}, pasadas:{}}; });
  const recSkip = recuperarArrastreKeys(); // temas pendientes de recuperar: no entran en el arrastre

  const keys = sortedMonthKeys();
  if(!keys.length) return pools;

  let todayKey = asOfDayKey;
  if(!todayKey){
    const now = new Date();
    todayKey = now.getFullYear()+'-'+pad2(now.getMonth()+1)+'-'+pad2(now.getDate());
  }

  const bq = {gIdx:0, mgIdx:0, gSkip:{}, mgSkip:{}};
  const lq = {lIdx:0, iIdx:0, lSkip:{}, iSkip:{}, pIdx:0, pSkip:{}}; // colas de leves, inglés y psicotécnicos (con saltos)
  let gUnits=0, mgUnits=0; // «medias visitas»: 1 por visita de un solo color, 2 si el día es unificado (azul+morado)
  const azulCount = {}; Object.keys(BLOCKS).forEach(k=>{ azulCount[k]=0; });
  const blockTurn = {}; Object.keys(BLOCKS).forEach(k=>{ blockTurn[k]=0; });
  const leveAppear = {}; LEVES.forEach((_,i)=>{ leveAppear[i]=0; });
  // Reinicios por categoría (ver REINICIO_CATS): al llegar a la fecha, esa materia vuelve a la vuelta 1.
  const reiniciosArr = reiniciosPorCat();
  const reiniciosHechos = {};
  const poolVacio = ()=>({lap:1, items:{}, seenKeys:{}, pasadas:{}});
  // Vuelta de Conocimientos por EVENTOS: una vuelta nueva empieza cuando vuelve a salir el bloque 1 azul
  // (graves), el bloque 6 azul (menos graves) o el leve 1 — o el bloque 1 / 6 unificado si ya es unificado.
  // n = visitas ya contadas en esa categoría (la primera vez no cuenta como «vuelta nueva»).
  const lapInfo = {graves:{lap:1,n:0}, mgraves:{lap:1,n:0}, leves:{lap:1,n:0}};
  function marcaInicio(pk, esInicio, dayKey){
    const li = lapInfo[pk];
    if(esInicio && li.n > 0){ li.lap++; li.desde = dayKey; } // día en que se vació la lista por empezar vuelta nueva
    li.n++;
    return li.lap;
  }
  function aplicarReiniciosArrastre(dayKey){
    REINICIO_CATS.forEach(c=>{
      const lista = reiniciosArr[c.key];
      if(!Array.isArray(lista) || !lista.length) return;
      while((reiniciosHechos[c.key] || 0) < lista.length && dayKey >= lista[reiniciosHechos[c.key] || 0]){
        reiniciosHechos[c.key] = (reiniciosHechos[c.key] || 0) + 1;
        if(c.key === 'graves'){ bq.gIdx = 0; bq.gSkip = {}; gUnits = 0; GRAVES_ORDER.forEach(n=>{ azulCount[n] = 0; blockTurn[n] = 0; }); pools.graves = poolVacio(); lapInfo.graves = {lap:1,n:0}; }
        else if(c.key === 'mgraves'){ bq.mgIdx = 0; bq.mgSkip = {}; mgUnits = 0; MGRAVES_ORDER.forEach(n=>{ azulCount[n] = 0; blockTurn[n] = 0; }); pools.mgraves = poolVacio(); lapInfo.mgraves = {lap:1,n:0}; }
        else if(c.key === 'leves'){ lq.lIdx = 0; lq.lSkip = {}; Object.keys(leveAppear).forEach(q=>{ leveAppear[q] = 0; }); pools.leves = poolVacio(); lapInfo.leves = {lap:1,n:0}; }
        else if(c.key === 'ingles'){ lq.iIdx = 0; lq.iSkip = {}; pools.ingles = poolVacio(); }
        else if(c.key === 'psico'){ lq.pIdx = 0; lq.pSkip = {}; pools.psico = poolVacio(); }
        // iexam / oexam no entran en el Arrastre
      }
    });
  }

  function pushItem(poolKey, lap, item){
    const p = pools[poolKey];
    p.lap = lap;
    if(recSkip.has(item.key)) return;
    if(!p.items[lap]) p.items[lap] = [];
    if(!p.seenKeys[lap]) p.seenKeys[lap] = {};
    if(p.seenKeys[lap][item.key]) return;
    p.seenKeys[lap][item.key] = true;
    // Nº de veces que este tema ha pasado por el calendario (1ª, 2ª, 3ª vuelta…).
    p.pasadas[item.key] = (p.pasadas[item.key] || 0) + 1;
    item.vuelta = p.pasadas[item.key];
    item.lapN = lap; // vuelta de su categoría (la que se enseña en la etiqueta del Arrastre)
    p.items[lap].push(item);
  }

  // Día de BAREMO con temario adelantado: lo que adelantaste entra en el Arrastre y consume su turno (igual que en computePlan).
  function arrastreAdelanto(sel, dayKey){
    const unif = !!(state.settings.unifyFromDate && dayKey >= state.settings.unifyFromDate);
    const no = sel.no || {};
    if(sel.bloque && !no.bloque){
      const n = sel.bloque, fam = bqFamilia(n);
      const pk = fam==='g' ? 'graves' : 'mgraves';
      const ord = fam==='g' ? GRAVES_ORDER : MGRAVES_ORDER;
      const color = unif ? 'unificado' : ((blockTurn[n] % 2 === 0) ? 'azul' : 'morado');
      const lap = marcaInicio(pk, n === ord[0] && (unif || color==='azul'), dayKey);
      const raw = unif ? BLOCKS[n].temas : BLOCKS[n].temas.filter(t=>t.color===color);
      raw.forEach(t=>{
        let nombre = t.nombre;
        if(t.type==='armas_explosivos') nombre = (azulCount[n]%2===0) ? t.armas : t.explosivos;
        pushItem(pk, lap, {key:'b'+n+'-'+nombre, clase:t.clase, nombre, grupo:'B'+n, color, pool:pk, numTema:temaNumFromClase(t.clase)});
      });
      bqConsumir(bq, fam, n);
      if(fam==='g') gUnits += unif ? 2 : 1; else mgUnits += unif ? 2 : 1;
      if(unif || color==='azul') azulCount[n]++;
      blockTurn[n]++;
    }
    if(sel.leve !== undefined && !no.leve){
      const li = sel.leve, it = LEVES[li];
      let nombre = it.nombre;
      if(it.type==='l39_l40') nombre = (leveAppear[li]%2===0) ? it.l39 : it.l40;
      pushItem('leves', marcaInicio('leves', li === 0, dayKey), {key:'leve-'+li+'-'+nombre, clase:it.clase, nombre, grupo:'LEVE Nº'+(li+1), pool:'leves', numTema:temaNumFromClase(it.clase)});
      leveAppear[li]++;
      lConsumir(lq, li);
    }
    if(sel.ingles && !no.ingles){
      pushItem('ingles', Math.floor(lq.iIdx / INGLES_TOTAL) + 1, {key:'ingles-'+sel.ingles, clase:'', nombre:'Tema '+sel.ingles, pool:'ingles', numTema:''});
      iConsumir(lq, sel.ingles - 1);
    }
    if(sel.psico !== undefined && !no.psico){
      pushItem('psico', Math.floor(lq.pIdx / PSICO_ITEMS.length) + 1, {key:'psico-'+sel.psico, clase:'', nombre:PSICO_ITEMS[sel.psico], pool:'psico', numTema:''});
      colaConsumir(lq, 'pIdx', 'pSkip', PSICO_ITEMS.length, sel.psico);
    }
  }

  outer:
  for(let ki=0; ki<keys.length; ki++){
    const k = keys[ki];
    const [y,m] = k.split('-').map(Number);
    const nDays = daysInMonth(y,m);
    const days = (state.months[k] && state.months[k].days) || {};
    const monthTicks = (state.dayTicks && state.dayTicks[k]) || {};
    for(let d=1; d<=nDays; d++){
      const dayKey = k+'-'+pad2(d);
      // A día vencido: hasta que hoy no termina, no cuenta para el arrastre (solo días
      // ya cerrados, es decir, estrictamente anteriores a hoy).
      if(dayKey >= todayKey) break outer;
      aplicarReiniciosArrastre(dayKey);
      const status = days[d] || 'ESTUDIO';
      if(status !== 'ESTUDIO'){
        if(status === 'BAREMO'){ const selA = baremoAdelantoDe(dayKey); if(selA) arrastreAdelanto(selA, dayKey); }
        continue;
      }
      const ticks = monthTicks[d] || {};
      const dateObj = new Date(y, m-1, d);
      const jsDow = dateObj.getDay();
      const isMonWed = (jsDow===1 || jsDow===3);
      const nuevoPlanA = planSemanalActivo(dayKey);
      const hoyExamenesA = diaExamenes(dayKey, jsDow);
      const hoyMateriasA = diaMaterias(dayKey, jsDow);
      const dayOfMonthParity = d % 2;

      // ---- Bloque (grave en días impares, menos grave en días pares) ----
      const famDiaA = dayOfMonthParity===1 ? 'g' : 'mg';
      const bAutoA = bqFrente(bq, famDiaA);
      const bElegA = bloqueElegidoDe(dayKey);
      const bloqueNum = (bElegA && bElegA !== bAutoA) ? bElegA : bAutoA;
      const famA = bqFamilia(bloqueNum) || famDiaA;   // un bloque elegido puede ser de la otra familia
      const poolKey = famA==='g' ? 'graves' : 'mgraves';
      const order = famA==='g' ? GRAVES_ORDER : MGRAVES_ORDER;
      // Una vuelta de bloques = pasar por cada bloque DOS veces (azul y morado), como en el resto de la app.
      // Antes la vuelta cambiaba cada pasada de un solo color y, al pasar de azul a morado, los temas azules
      // (4, 9, 15…) desaparecían del Arrastre.
      const unifyThisMonth = !!(state.settings.unifyFromDate && dayKey >= state.settings.unifyFromDate);
      let rawTemas, colorHoy;
      if(unifyThisMonth){
        rawTemas = BLOCKS[bloqueNum].temas;
        colorHoy = 'unificado';
      } else {
        colorHoy = (blockTurn[bloqueNum] % 2 === 0) ? 'azul' : 'morado';
        rawTemas = BLOCKS[bloqueNum].temas.filter(t=>t.color===colorHoy);
      }
      const resolvedTemas = rawTemas.map(t=>{
        if(t.type==='armas_explosivos'){
          const turn = azulCount[bloqueNum];
          return {nombre:(turn%2===0)?t.armas:t.explosivos, clase:t.clase};
        }
        return {nombre:t.nombre, clase:t.clase};
      });
      if(!ticks.bloque){
        const lap = marcaInicio(poolKey, bloqueNum === order[0] && (unifyThisMonth || colorHoy==='azul'), dayKey);
        resolvedTemas.forEach(t=>{
          pushItem(poolKey, lap, {
            key: 'b'+bloqueNum+'-'+t.nombre,
            clase: t.clase,
            nombre: t.nombre,
            grupo: 'B'+bloqueNum,
            color: colorHoy,
            pool: poolKey,
            numTema: temaNumFromClase(t.clase)
          });
        });
        bqConsumir(bq, famA, bloqueNum);
        if(famA==='g') gUnits += unifyThisMonth ? 2 : 1; else mgUnits += unifyThisMonth ? 2 : 1;
        if(unifyThisMonth || colorHoy==='azul') azulCount[bloqueNum]++;
        blockTurn[bloqueNum]++;
      }

      // ---- Leve ----
      const leveIdx = lFrente(lq);
      const leveItemRaw = LEVES[leveIdx];
      let leveResolved;
      if(leveItemRaw.type==='l39_l40'){
        const turn = leveAppear[leveIdx];
        leveResolved = {nombre:(turn%2===0)?leveItemRaw.l39:leveItemRaw.l40, clase:leveItemRaw.clase};
      } else {
        leveResolved = {nombre:leveItemRaw.nombre, clase:leveItemRaw.clase};
      }
      if(!ticks.leve){
        pushItem('leves', marcaInicio('leves', leveIdx === 0, dayKey), {
          key: 'leve-'+leveIdx+'-'+leveResolved.nombre,
          clase: leveResolved.clase,
          nombre: leveResolved.nombre,
          grupo: 'LEVE Nº'+(leveIdx+1),
          pool: 'leves',
          numTema: temaNumFromClase(leveResolved.clase)
        });
        leveAppear[leveIdx]++;
        lConsumir(lq, leveIdx);
      }

      // ---- Inglés ----
      if(!nuevoPlanA || hoyMateriasA){
        const iFr = iFrente(lq);
        const inglesNum = iFr + 1;
        const inglesLap = Math.floor(lq.iIdx / INGLES_TOTAL) + 1;
        if(!ticks.ingles){
          pushItem('ingles', inglesLap, {
            key: 'ingles-'+inglesNum,
            clase: '',
            nombre: 'Tema '+inglesNum,
            pool: 'ingles',
            numTema: ''
          });
          iConsumir(lq, iFr);
        }
      }

      // ---- Examen psicotécnico (lunes/miércoles; desde el cambio, lunes/miércoles/viernes) ----
      if(nuevoPlanA ? hoyExamenesA : isMonWed){
        const psicoIdx = colaFrente(lq, 'pIdx', 'pSkip', PSICO_ITEMS.length);
        const psicoLap = Math.floor(lq.pIdx / PSICO_ITEMS.length) + 1;
        if(!ticks.psico){
          pushItem('psico', psicoLap, {
            key: 'psico-'+psicoIdx,
            clase: '',
            nombre: PSICO_ITEMS[psicoIdx],
            pool: 'psico',
            numTema: ''
          });
          colaConsumir(lq, 'pIdx', 'pSkip', PSICO_ITEMS.length, psicoIdx);
        }
      }
    }
  }
  // Conocimientos (graves, menos graves, leves): el Arrastre solo enseña lo añadido DESDE EL INICIO de la
  // vuelta actual. Los temas entran a día vencido, pero EL DÍA en que toca bloque 1 azul (graves), bloque 6
  // azul (menos graves) o leve 1 (o bloque 1 / 6 unificado), la lista se vacía ese mismo día; y desde el
  // día siguiente ese tema (ya estudiado) y los que vengan empiezan a sumar en la vuelta nueva.
  ['graves','mgraves','leves'].forEach(pk=>{ pools[pk].lap = lapInfo[pk].lap; pools[pk].lapDesde = lapInfo[pk].desde || null; });
  {
    const [ty,tm,td] = todayKey.split('-').map(Number);
    const mesHoy = state.months[ty+'-'+pad2(tm)];
    const statusHoy = mesHoy ? ((mesHoy.days && mesHoy.days[td]) || 'ESTUDIO') : null;
    if(statusHoy === 'ESTUDIO'){
      const famDiaH = (td % 2 === 1) ? 'g' : 'mg';
      const bAutoH = bqFrente(bq, famDiaH);
      const bElegH = bloqueElegidoDe(todayKey);
      const bloqueH = (bElegH && bElegH !== bAutoH) ? bElegH : bAutoH;
      const famH = bqFamilia(bloqueH) || famDiaH;
      const pkH = famH==='g' ? 'graves' : 'mgraves';
      const ordH = famH==='g' ? GRAVES_ORDER : MGRAVES_ORDER;
      const unifH = !!(state.settings.unifyFromDate && todayKey >= state.settings.unifyFromDate);
      const azulH = unifH || (blockTurn[bloqueH] % 2 === 0);
      if(bloqueH === ordH[0] && azulH && lapInfo[pkH].n > 0){ pools[pkH].lap = lapInfo[pkH].lap + 1; pools[pkH].lapDesde = todayKey; }
      if(lFrente(lq) === 0 && lapInfo.leves.n > 0){ pools.leves.lap = lapInfo.leves.lap + 1; pools.leves.lapDesde = todayKey; }
    }
  }
  return pools;
}
/* Desglose del arrastre por materia, contando TEMAS y no las partes de cada tema:
   · Conocimientos: temas distintos del 1 al 23 (los títulos «TEMA N»); ONU + DUDH, CPI,
     TUE 1-19… son partes del mismo tema y cuentan una sola vez, salga como grave, menos
     grave o leve.
   · Inglés: lecciones distintas pendientes.
   · Psicotécnicos: pruebas distintas pendientes.
   Con includeManual también cuenta lo añadido a mano en cada grupo. */
function arrastreDesglose(pools, includeManual){
  const con = new Set(), ing = new Set(), psi = new Set();
  function add(pk, it){
    if(pk==='ingles'){ if(it.nombre) ing.add(it.nombre); }
    else if(pk==='psico'){ if(it.nombre) psi.add(it.nombre); }
    else if(it.numTema){ con.add(it.numTema); }
  }
  Object.keys(pools).forEach(k=>{
    const p = pools[k];
    ((p.items && p.items[p.lap]) || []).forEach(it=>add(k, it));
  });
  if(includeManual && state.arrastreManual){
    ['conocimientos','ingles','psico'].forEach(pk=>{
      (state.arrastreManual[pk] || []).forEach(m=>{
        add(pk, {nombre:m.nombre, numTema:temaNumFromClase(m.clase)});
      });
    });
  }
  return {conocimientos:con.size, ingles:ing.size, psico:psi.size, total:con.size+ing.size+psi.size};
}
function arrastreItemsCount(pools, includeManual){
  return arrastreDesglose(pools, includeManual).total;
}
function renderArrastre(){
  const host = document.getElementById('arrastreHost');
  if(!host) return;
  host.innerHTML = '';

  const keys = sortedMonthKeys();
  if(!keys.length){
    const empty = document.createElement('div'); empty.className='empty-state';
    empty.textContent = 'Todavía no tienes ningún mes creado en el Calendario, así que no hay nada que arrastrar.';
    host.appendChild(empty);
    return;
  }

  const pools = computeArrastreData(undefined, true);

  // Aviso: temas pendientes de recuperar (no cuentan en el arrastre hasta que los recuperes).
  {
    const pendRec = collectRecuperar().filter(x=> !x.s.recuperado);
    const det = document.createElement('details'); det.className = 'arr-rec';
    const sm = document.createElement('summary');
    sm.textContent = '🔁 Pendiente de recuperar ('+pendRec.length+')';
    det.appendChild(sm);
    if(pendRec.length){
      pendRec.forEach(x=>{
        const l = document.createElement('div'); l.className = 'arr-rec-item';
        l.textContent = x.label+(x.detalle && x.label.indexOf(x.detalle)===-1 ? ' — '+x.detalle : '')+(x.slot ? ' · '+slotEtiqueta(x.slot) : '')+' · '+x.grupo;
        det.appendChild(l);
      });
      const nota = document.createElement('div'); nota.className = 'arr-rec-nota';
      nota.textContent = 'No entran en el arrastre hasta que los recuperes.';
      det.appendChild(nota);
      const go = document.createElement('button'); go.type = 'button'; go.className = 'btn small ghost'; go.textContent = 'Ir a Recuperar →';
      go.onclick = ()=> activateTab('recuperar');
      det.appendChild(go);
    } else {
      const l = document.createElement('div'); l.className = 'arr-rec-nota'; l.textContent = 'Nada pendiente de recuperar.';
      det.appendChild(l);
    }
    host.appendChild(det);
  }

  // Construye la línea de meta-datos (bloque/leve + grave-menos grave-leve + azul/morado)
  // que va debajo del nombre de cada tema.
  function metaHtml(it, showPoolTag){
    const bits = [];
    if(showPoolTag && it.pool && ARRASTRE_POOL_TAG[it.pool]){
      bits.push('<span class="mini-tag '+ARRASTRE_POOL_TAG[it.pool]+'">'+ARRASTRE_POOL_LABEL[it.pool]+'</span>');
    }
    if(it.manual) bits.push('<span class="mini-tag tag-manual">AÑADIDO A MANO</span>');
    const vNum = it.lapN || it.vuelta;
    if(vNum >= 1) bits.push('<span class="mini-tag" style="background:transparent;border:1px dashed var(--amber);color:var(--amber-ink);">'+vNum+'ª VUELTA</span>');
    if(it.grupo) bits.push('<span class="grupo-txt">'+it.grupo.replace(/</g,'&lt;')+'</span>');
    if(it.color) bits.push('<span class="colorpill '+it.color+'">'+it.color+'</span>');
    return bits.length ? '<div class="arrastre-meta">'+bits.join('')+'</div>' : '';
  }

  // Fila individual, clicable, para marcar "ya repasado" (efímero, solo en memoria). Los
  // temas añadidos a mano llevan además un botón "✕" para quitarlos (eso sí se guarda).
  function buildCheckRow(it, titleHtml, showPoolTag, extraClass, onToggle){
    const row = document.createElement('div');
    row.className = 'arrastre-item'+(extraClass?(' '+extraClass):'')+(arrastreChecked[it.key]?' done':'');
    row.innerHTML =
      '<div class="arrastre-head-row">'+
        '<input type="checkbox" class="arrastre-check"'+(arrastreChecked[it.key]?' checked':'')+'>'+
        '<div style="flex:1;min-width:0;">'+
          '<div class="fi-head"><span class="fi-name">'+titleHtml+'</span></div>'+
          metaHtml(it, showPoolTag)+
        '</div>'+
        (it.manual ? '<button type="button" class="arrastre-manual-remove" title="Quitar este tema añadido a mano" aria-label="Quitar este tema añadido a mano">✕</button>' : '')+
      '</div>';
    const toggle = ()=>{
      arrastreChecked[it.key] = !arrastreChecked[it.key];
      row.classList.toggle('done', !!arrastreChecked[it.key]);
      row.querySelector('.arrastre-check').checked = !!arrastreChecked[it.key];
      if(onToggle) onToggle();
    };
    row.addEventListener('click', (e)=>{
      if(e.target.tagName==='INPUT') return; // el propio checkbox ya dispara 'change'
      if(e.target.classList.contains('arrastre-manual-remove')) return; // se gestiona aparte
      toggle();
    });
    row.querySelector('.arrastre-check').addEventListener('change', toggle);
    if(it.manual){
      row.querySelector('.arrastre-manual-remove').addEventListener('click', (e)=>{
        e.stopPropagation();
        const arr = state.arrastreManual[it.manualPool] || [];
        const i = arr.findIndex(m=>m.id===it.manualId);
        if(i>-1) arr.splice(i,1);
        delete arrastreChecked[it.key];
        scheduleSave();
        renderArrastre();
      });
    }
    return row;
  }

  ARRASTRE_GROUPS.forEach(group=>{
    const section = document.createElement('section');
    section.className = 'temario-group';

    // Cabecera: si el grupo junta varios subgrupos (Conocimientos = graves+menos graves+leves),
    // cada uno sigue llevando su propia vuelta por dentro, así que se listan todas aquí.
    const vueltaTxt = group.pools.map(pk=>ARRASTRE_POOL_META[pk].shortTitle+' · vuelta '+pools[pk].lap).join('  —  ');

    const headRow = document.createElement('div'); headRow.className = 'arrastre-group-head';
    const h3 = document.createElement('h3'); h3.innerHTML = group.title;
    headRow.appendChild(h3);
    const btnGroup = document.createElement('div'); btnGroup.style.cssText='display:flex;gap:6px;flex-wrap:wrap;';
    const addToggleBtn = document.createElement('button');
    addToggleBtn.type = 'button'; addToggleBtn.className = 'arrastre-copy-btn';
    addToggleBtn.textContent = '➕ Añadir tema';
    btnGroup.appendChild(addToggleBtn);
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button'; copyBtn.className = 'arrastre-copy-btn';
    copyBtn.textContent = '📋 Copiar lista';
    btnGroup.appendChild(copyBtn);
    headRow.appendChild(btnGroup);
    section.appendChild(headRow);

    // Vueltas del grupo. Conocimientos (graves + menos graves + leves) se enseña como lista, con la vuelta de
    // cada categoría y el día en que se vació su lista al empezar vuelta nueva; el resto, en una sola línea.
    let borradoTxt = '';
    if(group.pools.indexOf('graves') >= 0){
      const nombres = {graves:'Graves', mgraves:'Menos graves', leves:'Leves'};
      const box = document.createElement('div');
      box.style.cssText = 'margin:10px 0 12px;padding:10px 14px;border-left:4px solid var(--amber);background:rgba(0,0,0,.04);border-radius:6px;color:var(--amber-ink);';
      const tit = document.createElement('div');
      tit.style.cssText = 'font-weight:700;font-size:15px;margin-bottom:6px;';
      tit.textContent = 'Vuelta actual y último borrado de temas';
      box.appendChild(tit);
      const copiaLineas = [];
      ['graves','mgraves','leves'].forEach(pk=>{
        const p = pools[pk];
        const borrado = p.lapDesde ? 'temas borrados el '+formatFechaEs(p.lapDesde) : 'aún no se ha borrado nada (sigue la vuelta 1)';
        const li = document.createElement('div');
        li.style.cssText = 'font-size:14px;line-height:1.6;';
        li.innerHTML = '– <strong>'+nombres[pk]+'</strong> · vuelta '+p.lap+' · '+borrado;
        box.appendChild(li);
        copiaLineas.push('- '+nombres[pk]+' · vuelta '+p.lap+' · '+borrado);
      });
      borradoTxt = copiaLineas.join('\n');
      section.appendChild(box);
    } else {
      const vueltaLine = document.createElement('div');
      vueltaLine.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);margin:8px 0 8px;';
      vueltaLine.textContent = vueltaTxt;
      section.appendChild(vueltaLine);
    }

    const sub = document.createElement('div'); sub.className='sub'; sub.style.marginBottom='10px';
    sub.textContent = group.pools.map(pk=>ARRASTRE_POOL_META[pk].sub).join(' · ');
    section.appendChild(sub);

    // ---- Formulario "Añadir tema a mano": mismo catálogo que usa la automatización
    // (bloques/leves/inglés/psicotécnicos), para añadir manualmente uno sin escribirlo.
    // Es independiente de la vuelta automática: no la adelanta ni la altera.
    // Añadir a mano puede usar un catálogo distinto al de la automatización (p.ej. en
    // Conocimientos: el temario real de Teoría, no los bloques 1-12 de esta app).
    const manualPools = group.manualPools || group.pools;
    const addForm = document.createElement('div'); addForm.className = 'arrastre-add-form';
    let poolSelect = null;
    if(manualPools.length > 1){
      poolSelect = document.createElement('select');
      poolSelect.setAttribute('aria-label','Tipo de tema a añadir');
      manualPools.forEach(pk=>{
        const opt = document.createElement('option'); opt.value = pk; opt.textContent = (ARRASTRE_POOL_META[pk]||{}).shortTitle || pk;
        poolSelect.appendChild(opt);
      });
      addForm.appendChild(poolSelect);
    }
    const temaSelect = document.createElement('select');
    temaSelect.setAttribute('aria-label','Tema a añadir');
    function fillTemaSelect(){
      const pk = poolSelect ? poolSelect.value : manualPools[0];
      const catalog = arrastreManualCatalog(pk);
      temaSelect.innerHTML = '';
      let currentGrupo = null, optgroup = null;
      catalog.forEach(c=>{
        if(c.grupo !== currentGrupo){
          currentGrupo = c.grupo;
          optgroup = c.grupo ? document.createElement('optgroup') : null;
          if(optgroup){ optgroup.label = c.grupo; temaSelect.appendChild(optgroup); }
        }
        const opt = document.createElement('option');
        opt.value = c.value;
        opt.textContent = (c.clase ? c.clase+' · ' : '') + c.nombre;
        (optgroup || temaSelect).appendChild(opt);
      });
    }
    fillTemaSelect();
    if(poolSelect) poolSelect.onchange = fillTemaSelect;
    addForm.appendChild(temaSelect);
    // Vuelta del tema añadido a mano (sale en su etiqueta). Por defecto, la vuelta más alta que va ahora en este grupo.
    const vueltaSelect = document.createElement('select');
    vueltaSelect.setAttribute('aria-label','Vuelta del tema');
    for(let v=1; v<=10; v++){
      const opt = document.createElement('option'); opt.value = String(v); opt.textContent = v+'ª vuelta';
      vueltaSelect.appendChild(opt);
    }
    vueltaSelect.value = String(Math.min(10, Math.max(1, ...group.pools.map(pk=>pools[pk].lap))));
    addForm.appendChild(vueltaSelect);
    const addConfirmBtn = document.createElement('button');
    addConfirmBtn.type = 'button'; addConfirmBtn.className = 'arrastre-add-confirm'; addConfirmBtn.textContent = 'Añadir';
    addConfirmBtn.onclick = ()=>{
      const pk = poolSelect ? poolSelect.value : manualPools[0];
      const catalog = arrastreManualCatalog(pk);
      const chosen = catalog.find(c=>c.value===temaSelect.value);
      if(!chosen) return;
      if(!state.arrastreManual[pk]) state.arrastreManual[pk] = [];
      state.arrastreManual[pk].push({
        id: 'm'+Date.now()+Math.random().toString(36).slice(2,7),
        value: chosen.value, nombre: chosen.nombre, clase: chosen.clase, grupo: chosen.grupo, color: chosen.color,
        vuelta: Number(vueltaSelect.value) || 1
      });
      scheduleSave();
      renderArrastre();
    };
    addForm.appendChild(addConfirmBtn);
    const addHint = document.createElement('div'); addHint.className = 'arrastre-add-hint';
    addHint.textContent = 'Se suma a los que ya van saliendo solos con el calendario, sin afectar a la vuelta automática.';
    addForm.appendChild(addHint);
    section.appendChild(addForm);
    addToggleBtn.onclick = ()=> addForm.classList.toggle('open');

    // Combina los temas de la vuelta actual de cada subgrupo (automatización) con los
    // añadidos a mano (que pueden vivir en un pool propio, ver manualPools arriba).
    let items = [];
    group.pools.forEach(pk=>{
      const p = pools[pk];
      items = items.concat((p.items && p.items[p.lap]) || []);
    });
    manualPools.forEach(pk=>{
      ((state.arrastreManual && state.arrastreManual[pk]) || []).forEach(m=>{
        items.push({
          key: 'manual-'+pk+'-'+m.id,
          clase: m.clase,
          nombre: m.nombre,
          grupo: m.grupo,
          color: m.color,
          pool: pk,
          numTema: temaNumFromClase(m.clase),
          manual: true,
          lapN: m.vuelta || undefined,
          manualId: m.id,
          manualPool: pk
        });
      });
    });

    if(!items.length){
      const empty = document.createElement('div'); empty.className='empty-state';
      empty.textContent = 'Todavía no has completado ningún tema de este grupo en la vuelta actual. Puedes añadir uno a mano con «➕ Añadir tema».';
      section.appendChild(empty);
      copyBtn.disabled = true; copyBtn.style.opacity = '.4'; copyBtn.style.cursor = 'default';
    } else {
      const showPoolTag = group.pools.length > 1;

      // Orden por número de tema ascendente (los que no tienen número de tema, como
      // Inglés o Psicotécnicos, se quedan al final en su orden original).
      const sorted = items.slice().sort((a,b)=>{
        const na = parseInt((a.numTema||'').match(/\d+/), 10);
        const nb = parseInt((b.numTema||'').match(/\d+/), 10);
        const va = isNaN(na) ? Infinity : na;
        const vb = isNaN(nb) ? Infinity : nb;
        return va - vb;
      });

      // Agrupa entradas consecutivas que comparten el mismo número de tema (p.ej. un leve
      // que resulta ser el mismo tema que un bloque) bajo una sola tarjeta "TEMA X".
      const clusters = [];
      sorted.forEach(it=>{
        const last = clusters[clusters.length-1];
        if(it.numTema && last && last.numTema===it.numTema){
          last.items.push(it);
        } else {
          clusters.push({numTema: it.numTema, items:[it]});
        }
      });

      const grid = document.createElement('div'); grid.className='flat-grid';
      const countEl = document.createElement('div'); countEl.className = 'arrastre-counts';

      function refreshCount(){
        const checkedN = items.filter(it=>arrastreChecked[it.key]).length;
        const base = group.pools.length>1
          ? group.pools.map(pk=>{
              const n = ((pools[pk].items && pools[pk].items[pools[pk].lap]) || []).length;
              return ARRASTRE_POOL_META[pk].shortTitle+': '+n;
            }).join(' · ')
          : items.length+' tema'+(items.length!==1?'s':'')+' para arrastrar en este bloque';
        countEl.textContent = base+(checkedN ? ' — repasados '+checkedN+'/'+items.length : '');
      }

      clusters.forEach(cluster=>{
        if(cluster.items.length === 1){
          const it = cluster.items[0];
          const titleHtml = (it.numTema ? (it.numTema+' · ') : '') + it.nombre.replace(/</g,'&lt;');
          const row = buildCheckRow(it, titleHtml, showPoolTag, 'flat-item', refreshCount);
          grid.appendChild(row);
        } else {
          const card = document.createElement('div'); card.className = 'flat-item';
          card.innerHTML = '<div class="fi-head"><span class="fi-name">'+cluster.numTema.replace(/</g,'&lt;')+'</span></div>';
          cluster.items.forEach(it=>{
            const subRow = buildCheckRow(it, it.nombre.replace(/</g,'&lt;'), showPoolTag, 'arrastre-sub', refreshCount);
            card.appendChild(subRow);
          });
          grid.appendChild(card);
        }
      });
      section.appendChild(grid);

      refreshCount();
      section.appendChild(countEl);

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button'; resetBtn.className = 'arrastre-reset-btn';
      resetBtn.textContent = 'Reiniciar marcas de repaso de este bloque';
      resetBtn.onclick = ()=>{
        items.forEach(it=>{ delete arrastreChecked[it.key]; });
        grid.querySelectorAll('.arrastre-item.done').forEach(row=>{
          row.classList.remove('done');
          const chk = row.querySelector('.arrastre-check');
          if(chk) chk.checked = false;
        });
        refreshCount();
      };
      section.appendChild(resetBtn);

      copyBtn.onclick = ()=>{
        const lines = [group.title.replace(/<[^>]+>/g,'')+(borradoTxt ? '' : ' — '+vueltaTxt)];
        if(borradoTxt) lines.push(borradoTxt);
        clusters.forEach(cluster=>{
          if(cluster.items.length === 1){
            const it = cluster.items[0];
            const parts = [it.grupo, it.color].filter(Boolean).join(', ');
            lines.push((it.numTema?(it.numTema+' · '):'')+it.nombre+(parts?' ('+parts+')':'')+((it.lapN||it.vuelta)>=1?' — '+(it.lapN||it.vuelta)+'ª vuelta':''));
          } else {
            const detalle = cluster.items.map(it=>{
              const parts = [it.grupo, it.color].filter(Boolean).join(', ');
              return it.nombre+(parts?' ('+parts+')':'')+((it.lapN||it.vuelta)>=1?' — '+(it.lapN||it.vuelta)+'ª vuelta':'');
            }).join(' / ');
            lines.push(cluster.numTema+' · '+detalle);
          }
        });
        const text = lines.join('\n');
        const done = ()=>{ const old = copyBtn.textContent; copyBtn.textContent = '✅ Copiado'; setTimeout(()=>{ copyBtn.textContent = old; }, 1500); };
        if(navigator.clipboard && navigator.clipboard.writeText){
          navigator.clipboard.writeText(text).then(done).catch(()=>{ copyBtn.textContent = '⚠️ No se pudo copiar'; setTimeout(()=>{ copyBtn.textContent='📋 Copiar lista'; },1500); });
        } else {
          copyBtn.textContent = '⚠️ No disponible';
          setTimeout(()=>{ copyBtn.textContent='📋 Copiar lista'; },1500);
        }
      };
    }

    host.appendChild(section);
  });
}

/* ===================== RENDER: CLASES (visualización de clases) ===================== */
// Fecha 'YYYY-MM-DD' -> "D de Mes de AAAA", para mostrar la fecha de disponibilidad de una
// clase pendiente de forma legible.
function formatFechaEs(iso){
  if(!iso) return '';
  const [y,m,d] = iso.split('-').map(Number);
  return d+' de '+MESES[m-1]+' de '+y;
}
// Definición compartida de las 5 materias de clase (usada tanto por el modo quiz del
// calendario de clases como por el tablón de clases pendientes), para no repetirla dos veces.
// «Seminario» es una materia aparte: no tiene temas numerados ni vueltas en la pestaña Clases.
// Solo se usa en el tablón de pendientes y en la elección de pendientes del calendario.
var SEMINARIO_DEF = {key:'seminario', label:'Seminario', kind:'text', arrKey:'seminarios'};
function getClaseMateriasDef(){
  const conOptions = []; for(let i=1;i<=23;i++) conOptions.push({value:i, label:'Tema '+i});
  const ingOptions = []; for(let i=1;i<=INGLES_TOTAL;i++) ingOptions.push({value:i, label:'Lesson '+i});
  const psiOptions = PSICO_ITEMS.map((name, idx)=>({value:idx, label:name}));
  return [
    {key:'conocimientos', label:'Conocimientos', kind:'select',        options:conOptions, arrKey:'conocimientos'},
    {key:'ingles',        label:'Inglés',        kind:'select',        options:ingOptions, arrKey:'ingles'},
    {key:'psico',         label:'Psicotécnicos', kind:'select-or-text', options:psiOptions, arrKey:'psico', extraArrKey:'psicoExtra'},
    {key:'orto',          label:'Ortografía y gramática', kind:'text', arrKey:'orto'}
  ];
}
/* ============================================================================
   CLASES VISTAS = LO QUE HAYA EN EL CALENDARIO DE CLASES (cálculo derivado)
   ----------------------------------------------------------------------------
   La pestaña "Clases" ya no guarda checks propios: se limita a *mostrar* lo que
   hay registrado en el calendario de clases. Es decir:
     · metes una clase en un día del calendario → su check aparece marcado solo
       (en cuanto ese día haya terminado; si es de hoy o futuro sale como
       "programada", con el check a medias);
     · metes una clase de un día que ya pasó (retroactivo) → se marca al instante;
     · quitas esa clase del calendario → el check se desmarca solo.
   Así no hay dos sitios que puedan contradecirse: manda siempre el calendario.
   ========================================================================== */
let _claseOccCache = null;
function invalidarClasesDerivadas(){ _claseOccCache = null; }

/* ===================== EMPEZAR DE NUEVO LAS CLASES (por materia) =====================
   Igual que con el temario, pero para la pestaña «Clases». Como esa pestaña se calcula entera a partir del
   calendario de clases (state.claseCal), aquí NO se borra nada: cada materia guarda una fecha de inicio en
   state.settings.reiniciosClases[materia] (lista de fechas «YYYY-MM-DD») y computeClasesDesdeCalendario() solo
   cuenta las clases de esa materia desde la fecha más reciente que ya haya llegado. Las clases anteriores siguen
   en el calendario de clases con sus notas, y el reinicio se puede quitar desde el mismo diálogo para volver atrás. */
const REINICIO_CLASES_CATS = [
  {key:'conocimientos', label:'Conocimientos (temas 1–23)'},
  {key:'ingles',        label:'Inglés (lessons)'},
  {key:'psico',         label:'Psicotécnicos (incluidos los escritos a mano)'},
  {key:'ortoGram',      label:'Ortografía y gramática'},
  {key:'seminarios',    label:'Seminarios'}
];
function inicioClasesCat(cat){
  const l = state && state.settings && state.settings.reiniciosClases && state.settings.reiniciosClases[cat];
  if(!Array.isArray(l) || !l.length) return '';
  const hoy = hoyLocalISO();
  let r = '';
  l.forEach(f=>{ if(f <= hoy && f > r) r = f; });
  return r;
}
function bannerReinicioClases(cat, ocultasSeminarios){
  const f = inicioClasesCat(cat);
  if(!f) return null;
  const n = cat === 'seminarios' ? (ocultasSeminarios || 0) : ((computeClasesDesdeCalendario().ocultas || {})[cat] || 0);
  const div = document.createElement('div'); div.className = 'clase-info-total'; div.style.margin = '10px 0';
  div.textContent = '↺ Empezaste de nuevo el '+formatFechaEs(f)+': solo cuentan las clases desde ese día.'+
    (n ? ' Las '+n+' anterior'+(n!==1?'es':'')+' siguen en el calendario de clases, con sus notas.' : '');
  return div;
}
function cerrarReinicioClasesModal(){
  const el = document.getElementById('reinicioClasesModal');
  if(el) el.remove();
}
function reiniciarClases(cats, fechaISO){
  puntoDeshacerInicio('Empezar de nuevo las clases: '+cats.map(c=> (REINICIO_CLASES_CATS.find(x=>x.key===c) || {label:c}).label).join(', '));
  if(!state.settings.reiniciosClases) state.settings.reiniciosClases = {};
  cats.forEach(c=>{
    const l = state.settings.reiniciosClases[c] = Array.isArray(state.settings.reiniciosClases[c]) ? state.settings.reiniciosClases[c] : [];
    if(l.indexOf(fechaISO) < 0) l.push(fechaISO);
    l.sort();
  });
  invalidarClasesDerivadas();
  scheduleSave();
  renderAll();
  puntoDeshacerFin();
  const etq = cats.map(c=> (REINICIO_CLASES_CATS.find(x=>x.key===c) || {label:c}).label);
  showToast('Las clases empiezan de nuevo el '+formatFechaEs(fechaISO)+': '+etq.join(', '));
}
function quitarReinicioClases(cat, fechaISO){
  const l = state.settings.reiniciosClases && state.settings.reiniciosClases[cat];
  if(!Array.isArray(l)) return;
  const i = l.indexOf(fechaISO);
  if(i > -1) l.splice(i, 1);
  if(!l.length) delete state.settings.reiniciosClases[cat];
  invalidarClasesDerivadas();
  scheduleSave();
  renderAll();
}
function abrirReinicioClases(catPre){
  cerrarReinicioClasesModal();
  const back = document.createElement('div'); back.className = 'modal-backdrop open'; back.id = 'reinicioClasesModal';
  const modal = document.createElement('div'); modal.className = 'modal';
  modal.setAttribute('role','dialog'); modal.setAttribute('aria-modal','true'); modal.setAttribute('aria-label','Empezar de nuevo las clases');
  back.appendChild(modal);
  back.addEventListener('click', e=>{ if(e.target === back) cerrarReinicioClasesModal(); });

  const close = document.createElement('button'); close.className = 'modal-close'; close.textContent = '✕';
  close.setAttribute('aria-label','Cerrar: Empezar de nuevo las clases'); close.onclick = cerrarReinicioClasesModal;
  modal.appendChild(close);
  const h = document.createElement('h3'); h.textContent = '↺ Empezar de nuevo las clases'; modal.appendChild(h);
  const sub = document.createElement('div'); sub.className = 'sub';
  sub.textContent = 'Marca las materias que quieres reiniciar y desde qué día. Las demás siguen igual.';
  modal.appendChild(sub);

  const fRow = document.createElement('div'); fRow.style.cssText = 'margin:12px 0;display:flex;gap:8px;align-items:center;flex-wrap:wrap;';
  const fLbl = document.createElement('label'); fLbl.textContent = 'Desde el día'; fLbl.htmlFor = 'reinicioClasesFecha';
  fLbl.style.cssText = 'font-family:var(--font-mono);font-size:12px;text-transform:uppercase;letter-spacing:.04em;';
  const fIn = document.createElement('input'); fIn.type = 'date'; fIn.id = 'reinicioClasesFecha'; fIn.value = hoyLocalISO();
  fIn.setAttribute('aria-label','Día desde el que empiezan de nuevo las clases');
  fIn.style.cssText = 'padding:8px;font-family:var(--font-mono);background:var(--bg-panel-2);border:1px solid var(--line);color:var(--cream);border-radius:2px;';
  fRow.appendChild(fLbl); fRow.appendChild(fIn); modal.appendChild(fRow);

  const checks = {};
  const atajos = document.createElement('div'); atajos.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;';
  [['Todas', REINICIO_CLASES_CATS.map(c=>c.key)], ['Ninguna', []]].forEach(([txt, keys])=>{
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost small'; b.textContent = txt;
    b.onclick = ()=>{ Object.keys(checks).forEach(k=>{ checks[k].checked = keys.indexOf(k) >= 0; }); };
    atajos.appendChild(b);
  });
  modal.appendChild(atajos);
  const lista = document.createElement('div'); lista.style.cssText = 'display:grid;gap:6px;margin-bottom:12px;';
  REINICIO_CLASES_CATS.forEach(c=>{
    const lab = document.createElement('label');
    lab.style.cssText = 'display:flex;align-items:center;gap:8px;cursor:pointer;font-size:14px;text-transform:none;font-family:var(--font-body);color:var(--cream);';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.style.cssText = 'width:16px;height:16px;';
    cb.checked = (c.key === catPre);
    checks[c.key] = cb;
    lab.appendChild(cb); lab.appendChild(document.createTextNode(c.label));
    lista.appendChild(lab);
  });
  modal.appendChild(lista);

  const info = document.createElement('div'); info.className = 'sub'; info.style.cssText = 'font-size:12px;line-height:1.5;margin-bottom:12px;';
  info.innerHTML = '<strong>Qué pasa:</strong> en la pestaña Clases, esas materias vuelven a la vuelta 1 y solo cuentan las clases desde ese día. '+
    '<strong>No se borra nada</strong>: las clases anteriores y sus notas siguen en el calendario de clases, y puedes quitar el reinicio aquí abajo cuando quieras.';
  modal.appendChild(info);

  const go = document.createElement('button'); go.type = 'button'; go.className = 'btn danger'; go.textContent = 'Empezar de nuevo';
  go.onclick = ()=>{
    const cats = Object.keys(checks).filter(k=> checks[k].checked);
    const fecha = fIn.value;
    if(!cats.length){ showToast('Marca al menos una materia'); return; }
    if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha)){ showToast('Elige un día válido'); return; }
    cerrarReinicioClasesModal();
    reiniciarClases(cats, fecha);
  };
  const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn ghost'; cancel.style.marginLeft = '8px'; cancel.textContent = 'Cancelar';
  cancel.onclick = cerrarReinicioClasesModal;
  modal.appendChild(go); modal.appendChild(cancel);

  // Reinicios que ya hay: se pueden quitar (las clases vuelven a contar desde el principio).
  const activos = [];
  REINICIO_CLASES_CATS.forEach(c=>{
    const l = state.settings.reiniciosClases && state.settings.reiniciosClases[c.key];
    (Array.isArray(l) ? l : []).forEach(f=> activos.push({cat:c, fecha:f}));
  });
  if(activos.length){
    const box = document.createElement('div'); box.style.cssText = 'margin-top:14px;padding-top:12px;border-top:1px solid var(--line);';
    const t = document.createElement('div'); t.style.cssText = 'font-family:var(--font-mono);font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--cream-dim);margin-bottom:8px;';
    t.textContent = 'Reinicios activos'; box.appendChild(t);
    activos.forEach(a=>{
      const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;align-items:center;justify-content:space-between;font-size:13px;margin-bottom:6px;';
      const s = document.createElement('span'); s.textContent = a.cat.label+' · desde el '+formatFechaEs(a.fecha)+(a.fecha > hoyLocalISO() ? ' (aún no ha llegado)' : '');
      const q = document.createElement('button'); q.type = 'button'; q.className = 'btn ghost small'; q.textContent = 'Quitar';
      q.title = 'Quitar este reinicio: las clases anteriores vuelven a contar';
      q.onclick = ()=>{ quitarReinicioClases(a.cat.key, a.fecha); abrirReinicioClases(catPre); };
      row.appendChild(s); row.appendChild(q); box.appendChild(row);
    });
    modal.appendChild(box);
  }
  document.body.appendChild(back);
}
// Recorre todo el calendario de clases una sola vez y devuelve, por materia y tema,
// la lista de días en los que hay clase registrada de ese tema.
function computeClasesDesdeCalendario(){
  if(_claseOccCache) return _claseOccCache;
  const res = {conocimientos:{}, ingles:{}, psico:{}, ortoGram:{}, psicoExtra:{}, ocultas:{conocimientos:0, ingles:0, psico:0, ortoGram:0}};
  // «Empezar de nuevo» una materia (ver REINICIO_CLASES_CATS): las clases ANTERIORES a su fecha de inicio no
  // cuentan aquí (siguen en el calendario de clases, con sus notas, sin borrarse).
  const ini = {conocimientos:inicioClasesCat('conocimientos'), ingles:inicioClasesCat('ingles'), psico:inicioClasesCat('psico'), ortoGram:inicioClasesCat('ortoGram')};
  Object.keys(state.claseCal||{}).forEach(mk=>{
    const mes = state.claseCal[mk] || {};
    Object.keys(mes).forEach(dayStr=>{
      const e = mes[dayStr];
      if(!e) return;
      const dNum = Number(dayStr);
      if(!dNum) return;
      const fecha = mk+'-'+pad2(dNum);
      const parciales = new Set(Array.isArray(e.parciales) ? e.parciales : []);
      ['conocimientos','ingles','psico'].forEach(cat=>{
        (Array.isArray(e[cat]) ? e[cat] : []).forEach(v=>{
          if(ini[cat] && fecha < ini[cat]){ res.ocultas[cat]++; return; }
          const id = String(v);
          if(!res[cat][id]) res[cat][id] = [];
          res[cat][id].push({fecha, parcial: parciales.has(claseParcialKey(cat, id))});
        });
      });
      (Array.isArray(e.psicoExtra) ? e.psicoExtra : []).forEach(n=>{
        const nombre = (n||'').trim(); if(!nombre) return;
        if(ini.psico && fecha < ini.psico){ res.ocultas.psico++; return; }
        const key = nombre.toLowerCase();
        if(!res.psicoExtra[key]) res.psicoExtra[key] = {nombre, fechas:[]};
        res.psicoExtra[key].fechas.push(fecha);
      });
      [['orto','Ortografía y gramática'], ['gram','Ortografía y gramática']].forEach(([arrKey, tipoLabel])=>{
        (Array.isArray(e[arrKey]) ? e[arrKey] : []).forEach(n=>{
          if(ini.ortoGram && fecha < ini.ortoGram){ res.ocultas.ortoGram++; return; }
          const nombre = (n||'').trim();
          const visible = nombre || 'Clase de ortografía y gramática sin nombre';
          const key = 'orto|'+visible.toLowerCase();
          if(!res.ortoGram[key]) res.ortoGram[key] = {tipo:'orto', tipoLabel, nombre:visible, fechas:[]};
          res.ortoGram[key].fechas.push(fecha);
        });
      });
    });
  });
  const ordena = (a,b)=> a.localeCompare(b);
  ['conocimientos','ingles','psico'].forEach(cat=>{
    Object.keys(res[cat]).forEach(id=> res[cat][id].sort((a,b)=> ordena(a.fecha, b.fecha)));
  });
  Object.keys(res.ortoGram).forEach(k=> res.ortoGram[k].fechas.sort(ordena));
  Object.keys(res.psicoExtra).forEach(k=> res.psicoExtra[k].fechas.sort(ordena));
  _claseOccCache = res;
  return res;
}
// Resume el estado de un tema concreto: cuántas vueltas están ya vistas (días que
// ya han terminado), cuántas están programadas (hoy o más adelante) y qué clases
// son solo una parte del tema.
function resumenClaseTema(cat, id){
  const occ = (computeClasesDesdeCalendario()[cat] || {})[String(id)] || [];
  const hoy = hoyLocalISO();
  const vistas = occ.filter(o=> !o.parcial && o.fecha < hoy);
  const programadas = occ.filter(o=> !o.parcial && o.fecha >= hoy);
  const partes = occ.filter(o=> o.parcial);
  return {occ, vistas, programadas, partes};
}
/* Pinta la fila informativa de un tema: una pastilla por vuelta (vista / programada /
   libre) y, debajo, las fechas concretas. No se puede marcar ni desmarcar a mano: se
   cambia metiendo o quitando la clase en el calendario. */
function buildClaseInfoRow(cat, id){
  const {vistas, programadas, partes} = resumenClaseTema(cat, id);
  const wrap = document.createElement('div'); wrap.className = 'clase-info';

  const row = document.createElement('div'); row.className='simple-ticks-row';
  const total = Math.max(3, vistas.length + programadas.length);
  for(let i=0;i<total;i++){
    const pill = document.createElement('span');
    let cls = 'simple-tick clase-info-tick', txt = '○';
    let title = 'Vuelta '+(i+1)+': todavía no hay ninguna clase de este tema en el calendario.';
    if(i < vistas.length){
      cls += ' done'; txt = '✓';
      title = 'Vuelta '+(i+1)+': clase del '+formatFechaEs(vistas[i].fecha)+' (día ya terminado).';
    } else if(i < vistas.length + programadas.length){
      const p = programadas[i - vistas.length];
      cls += ' programada'; txt = '◔';
      title = 'Vuelta '+(i+1)+': clase programada para el '+formatFechaEs(p.fecha)+'. Se marcará sola cuando ese día termine.';
    }
    pill.className = cls;
    pill.title = title;
    pill.appendChild(document.createTextNode(txt+' Vuelta '+(i+1)));
    row.appendChild(pill);
  }
  wrap.appendChild(row);

  const detalle = document.createElement('div'); detalle.className='clase-info-dates';
  const trozos = [];
  if(vistas.length) trozos.push('Vista: '+vistas.map(o=>formatFechaEs(o.fecha)).join(' · '));
  if(programadas.length) trozos.push('Programada: '+programadas.map(o=>formatFechaEs(o.fecha)).join(' · '));
  if(partes.length) trozos.push('Parte suelta (tema aún sin cerrar): '+partes.map(o=>formatFechaEs(o.fecha)).join(' · '));
  detalle.textContent = trozos.length ? trozos.join(' | ') : 'Sin clases en el calendario.';
  wrap.appendChild(detalle);
  return wrap;
}
/* Cabecera común de las secciones de la pestaña Clases, explicando que esto es un
   resumen de solo lectura y con un botón para ir al calendario de clases. */
function buildClasesInfoIntro(cat){
  const box = document.createElement('div'); box.className='clase-info-intro';
  const txt = document.createElement('div');
  txt.innerHTML = 'Este apartado es <strong>informativo</strong>: se rellena solo a partir del <strong>Calendario de clases</strong>. '+
    'Cada clase que metas en un día marca su vuelta automáticamente (en cuanto ese día termina; si es de hoy o futuro sale como <em>programada</em> ◔), '+
    'y si quitas esa clase del calendario, la vuelta se desmarca sola. Para cambiar algo, cámbialo en el calendario.';
  box.appendChild(txt);
  const btn = document.createElement('button'); btn.type='button'; btn.className='tick-add'; btn.style.marginTop='8px';
  btn.textContent = '📅 Ir al calendario de clases';
  btn.onclick = ()=>{
    activateTab('calendario');
    if(typeof setCalSelectorMode === 'function') setCalSelectorMode('clases');
    window.scrollTo({top:0, behavior:'smooth'});
  };
  box.appendChild(btn);
  const btnRe = document.createElement('button'); btnRe.type='button'; btnRe.className='tick-add'; btnRe.style.cssText = 'margin-top:8px;margin-left:8px;';
  btnRe.textContent = '↺ Empezar de nuevo las clases';
  btnRe.title = 'Elige qué materias de clase vuelven a empezar desde un día. Las clases anteriores no se borran.';
  btnRe.onclick = ()=> abrirReinicioClases(cat);
  box.appendChild(btnRe);
  const ban = cat ? bannerReinicioClases(cat) : null;
  if(ban) box.appendChild(ban);
  return box;
}
/* Las tres secciones de temas numerados (Conocimientos, Inglés, Psicotécnicos) se pintan
   exactamente igual: rejilla de temas, cada uno con su fila de vueltas calculada a partir
   del calendario de clases. Nada de esto se puede tocar a mano: es solo información. */
function renderClasesSeccionInfo(hostId, sectionKey, titulo, cat, items){
  const host = document.getElementById(hostId);
  if(!host) return;
  const hoy = hoyLocalISO();
  renderAccordionSection(host, sectionKey, titulo, (body)=>{
    body.appendChild(buildClasesInfoIntro(cat));

    let conAlgo = 0;
    const grid = document.createElement('div'); grid.className='flat-grid';
    items.forEach(({id, label})=>{
      const resumen = resumenClaseTema(cat, id);
      if(resumen.occ.length) conAlgo++;
      const item = document.createElement('div');
      item.className = 'flat-item' + (resumen.vistas.length ? ' clase-info-hecha' : '');
      const head = document.createElement('div'); head.className='fi-head';
      const nombre = document.createElement('span'); nombre.className='fi-name'; nombre.textContent = label;
      head.appendChild(nombre);
      const cuenta = document.createElement('span'); cuenta.className='fi-clase';
      cuenta.textContent = resumen.vistas.length ? ('×'+resumen.vistas.length) : '';
      head.appendChild(cuenta);
      item.appendChild(head);
      item.appendChild(buildClaseInfoRow(cat, id));
      grid.appendChild(item);
    });

    const resumenTotal = document.createElement('div'); resumenTotal.className='clase-info-total';
    resumenTotal.textContent = conAlgo
      ? (conAlgo+' de '+items.length+' con alguna clase registrada en el calendario.')
      : 'Todavía no hay ninguna clase de esta materia en el calendario de clases.';
    body.appendChild(resumenTotal);

    body.appendChild(grid);
  });
}
function renderClasesConocimientos(){
  const items = [];
  for(let i=1;i<=23;i++) items.push({id:String(i), label:'Tema '+i});
  renderClasesSeccionInfo('clasesConocimientosHost', 'clasesConocimientos', 'Clase de conocimientos (temas 1–23)', 'conocimientos', items);
}
function renderClasesIngles(){
  const items = [];
  for(let i=1;i<=INGLES_TOTAL;i++) items.push({id:String(i), label:'Lesson '+i});
  renderClasesSeccionInfo('clasesInglesHost', 'clasesIngles', 'Clase de inglés (lesson 1–'+INGLES_TOTAL+')', 'ingles', items);
}
function renderClasesPsico(){
  const items = PSICO_ITEMS.map((name, idx)=> ({id:String(idx), label:name}));
  renderClasesSeccionInfo('clasesPsicoHost', 'clasesPsico', 'Clase de psicotécnicos ('+PSICO_ITEMS.length+' exámenes)', 'psico', items);
}
/* Ortografía y gramática no tienen temas numerados: cada clase es una entrada suelta con
   su propio nombre. Aquí se listan, agrupadas por nombre, todas las que haya registradas
   en el calendario de clases, con las fechas en las que las diste. Igual que el resto de
   la pestaña, es solo información: se añade y se quita desde el calendario. */
/* ===================== SEMINARIOS (vista en la pestaña Clases) =====================
   Lista de todos los seminarios del calendario de clases: fecha, de qué trataron y sus notas.
   Solo lee state.claseCal; para editar uno se abre el día con el botón «Abrir el día». */
var _seminarioFiltro = '';
function listarSeminarios(contarOcultos){
  const out = [];
  const iniSem = inicioClasesCat('seminarios');
  let ocultos = 0;
  Object.keys(state.claseCal||{}).forEach(mk=>{
    const mes = state.claseCal[mk] || {};
    Object.keys(mes).forEach(ds=>{
      const e = mes[ds];
      if(!e || !Array.isArray(e.seminarios)) return;
      e.seminarios.forEach(sm=>{
        if(!sm) return;
        if(iniSem && (mk+'-'+pad2(Number(ds))) < iniSem){ ocultos++; return; }
        out.push({mk, d:Number(ds), fecha: mk+'-'+pad2(Number(ds)), titulo:String(sm.titulo||'').trim(), notas:String(sm.notas||'').trim()});
      });
    });
  });
  out.sort((a,b)=> b.fecha.localeCompare(a.fecha)); // el más reciente primero
  out.ocultos = ocultos; // seminarios anteriores al reinicio (siguen en el calendario)
  return out;
}
function renderClasesSeminarios(){
  const host = document.getElementById('clasesSeminariosHost');
  if(!host) return;
  renderAccordionSection(host, 'clasesSeminarios', 'Seminarios', (body)=>{
    const todos = listarSeminarios();
    const intro = document.createElement('div'); intro.className='sub';
    intro.style.cssText='font-family:var(--font-mono);font-size:12px;color:var(--muted);margin-bottom:10px;';
    intro.textContent = 'Todos los seminarios que has registrado en el calendario de clases, con sus notas. Los añades desde el calendario (Seminario).';
    body.appendChild(intro);
    const banSem = bannerReinicioClases('seminarios', todos.ocultos);
    if(banSem) body.appendChild(banSem);
    if(!todos.length){
      const empty = document.createElement('div'); empty.className='empty-state';
      empty.textContent = 'Todavía no hay ningún seminario en el calendario de clases.';
      body.appendChild(empty);
      return;
    }
    const buscador = document.createElement('input'); buscador.type='search'; buscador.className='seminarios-buscar';
    buscador.placeholder='Buscar en seminarios (título o notas)…'; buscador.value = _seminarioFiltro;
    buscador.setAttribute('aria-label','Buscar en seminarios');
    body.appendChild(buscador);
    const lista = document.createElement('div'); lista.className='seminarios-lista';
    body.appendChild(lista);
    const pintar = ()=>{
      lista.innerHTML = '';
      const q = _seminarioFiltro.trim().toLowerCase();
      const vis = todos.filter(x=> !q || (x.titulo+' '+x.notas).toLowerCase().indexOf(q)>=0);
      if(!vis.length){
        const nada = document.createElement('div'); nada.className='empty-state'; nada.textContent='Ningún seminario coincide con la búsqueda.';
        lista.appendChild(nada); return;
      }
      vis.forEach(x=>{
        const card = document.createElement('div'); card.className='flat-item seminario-item';
        const head = document.createElement('div'); head.className='fi-head';
        const nombre = document.createElement('span'); nombre.className='fi-name'; nombre.textContent = x.titulo || 'Seminario sin título';
        const fecha = document.createElement('span'); fecha.className='fi-clase'; fecha.textContent = formatFechaEs(x.fecha);
        head.appendChild(nombre); head.appendChild(fecha); card.appendChild(head);
        if(x.notas){
          const n = document.createElement('div'); n.className='seminario-notas'; n.textContent = x.notas; card.appendChild(n);
        } else {
          const n = document.createElement('div'); n.className='seminario-notas vacio'; n.textContent = 'Sin notas.'; card.appendChild(n);
        }
        const abrir = document.createElement('button'); abrir.type='button'; abrir.className='cal-export-btn'; abrir.textContent='Abrir el día';
        abrir.onclick = ()=>{
          currentMonthKey = x.mk;
          activateTab('calendario'); setCalSelectorMode('clases'); renderAll();
          const [yy,mm] = x.mk.split('-').map(Number);
          openClaseDayModal(x.d, new Date(yy, mm-1, x.d).getDay());
        };
        card.appendChild(abrir);
        lista.appendChild(card);
      });
    };
    buscador.oninput = ()=>{ _seminarioFiltro = buscador.value; pintar(); };
    pintar();
  });
}


/* Tarjeta «Sesión diaria»: qué sesión toca hoy y los próximos días, y botón para añadir sesiones. */
function ortoSesCambio(){
  invalidatePlan();
  scheduleSave();
  renderAll();
}
function renderOrtoSesionesCard(body){
  ortoSesInit();
  const vs = state.ortoSesiones.vueltas;
  const vAct = vs[vs.length-1];
  const hoy = hoyLocalISO();
  const card = document.createElement('div'); card.className='clase-info-intro'; card.style.marginBottom='14px';

  const tit = document.createElement('div'); tit.className='clase-info-total';
  const disp = vAct.sesiones.filter(x=> x.alta <= hoy).length;
  tit.textContent = 'Sesión diaria · Vuelta '+vAct.vuelta+' del profesor · '+disp+' disponibles'+(disp < vAct.sesiones.length ? ' (+'+(vAct.sesiones.length-disp)+' con fecha futura)' : '');
  card.appendChild(tit);

  const exp = document.createElement('div'); exp.className='sub';
  exp.style.cssText='font-family:var(--font-mono);font-size:12px;color:var(--muted);margin:6px 0 10px;';
  exp.textContent = 'Cada día de estudio toca una sesión, en orden. Al acabar la última se vuelve a la 1. Si marcas «NO completado» en ORT, esa sesión se repite al día siguiente. Al añadir una sesión nueva, los días ya pasados no cambian: entra al final de la cola. Si ya estás en un repaso (2.ª pasada o más), la nueva se ve de forma excepcional el siguiente día de estudio (mañana, no hoy) y después sigues por donde ibas.';
  card.appendChild(exp);

  const hoySes = ortoSesDeFecha(hoy);
  const lineaHoy = document.createElement('div'); lineaHoy.style.cssText='font-size:14px;margin-bottom:6px;';
  lineaHoy.innerHTML = '<strong>Hoy:</strong> ' + (hoySes ? ortoSesEsc(ortoSesTxt(hoySes)) : 'sin sesión (hoy no es día de estudio o la sesión diaria todavía no ha empezado).');
  card.appendChild(lineaHoy);
  const prox = [];
  const d0 = new Date();
  for(let i=1; i<=21 && prox.length<6; i++){
    const iso = fechaLocalISO(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate()+i));
    const ses = ortoSesDeFecha(iso);
    if(ses) prox.push(formatFechaEs(iso)+': Sesión '+ses.n);
  }
  if(prox.length){
    const lp = document.createElement('div'); lp.style.cssText='font-family:var(--font-mono);font-size:12px;color:var(--muted);margin-bottom:10px;';
    lp.textContent = 'Próximos días: '+prox.join(' · ');
    card.appendChild(lp);
  }

  const add = document.createElement('div'); add.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin:8px 0;';
  const campo = (txt, el)=>{
    const w = document.createElement('label'); w.style.cssText='display:flex;flex-direction:column;gap:2px;font-family:var(--font-mono);font-size:11px;color:var(--muted);';
    w.appendChild(document.createTextNode(txt)); w.appendChild(el); return w;
  };
  const inp = document.createElement('input'); inp.type='text'; inp.maxLength=80; inp.placeholder='Nombre (opcional)';
  inp.setAttribute('aria-label','Nombre de la nueva sesión'); inp.style.cssText='min-width:160px;';
  const fechaIn = document.createElement('input'); fechaIn.type='date'; fechaIn.value = hoy; fechaIn.min = hoy;
  fechaIn.setAttribute('aria-label','Disponible desde');
  const cantIn = document.createElement('input'); cantIn.type='number'; cantIn.min='1'; cantIn.max='40'; cantIn.value='1'; cantIn.style.width='64px';
  cantIn.setAttribute('aria-label','Cuántas sesiones añadir');
  const btn = document.createElement('button'); btn.type='button'; btn.className='tick-add';
  btn.textContent = '＋ Añadir';
  const anadir = ()=>{
    let n = parseInt(cantIn.value, 10); if(!(n >= 1)) n = 1; if(n > 40) n = 40;
    let desde = /^\d{4}-\d{2}-\d{2}$/.test(fechaIn.value) ? fechaIn.value : hoy;
    if(desde < hoy) desde = hoy;                       // el pasado no se toca
    if(desde < vAct.desde) desde = vAct.desde;
    const ultima = vAct.sesiones[vAct.sesiones.length-1].alta;
    let aviso = '';
    if(desde < ultima){ aviso = 'La sesión anterior ya empieza el '+formatFechaEs(ultima)+', así que las nuevas se colocan desde ese día (siguen el orden).'; desde = ultima; }
    for(let i=0;i<n;i++){
      vAct.sesiones.push({id:ortoSesNuevoId(), nombre:(n===1 ? ortoSesLimpiaNombre(inp.value) : ''), alta:desde, cre:hoy});
    }
    if(aviso) alert(aviso);
    ortoSesCambio();
  };
  btn.onclick = anadir;
  inp.onkeydown = (e)=>{ if(e.key==='Enter'){ e.preventDefault(); anadir(); } };
  add.appendChild(campo('Nombre', inp));
  add.appendChild(campo('Disponible desde', fechaIn));
  add.appendChild(campo('Cantidad', cantIn));
  add.appendChild(btn);
  card.appendChild(add);
  const ayuda = document.createElement('div'); ayuda.style.cssText='font-family:var(--font-mono);font-size:11px;color:var(--muted);margin-bottom:6px;';
  ayuda.textContent = 'Si el profesor te manda las clases del mes, pon la fecha desde la que empiezan y cuántas son: hasta ese día no tocan.';
  card.appendChild(ayuda);

  const chips = document.createElement('div'); chips.className='clase-multi-chips';
  vAct.sesiones.forEach((x,i)=>{
    const chip = document.createElement('span'); chip.className='clase-multi-chip'; chip.style.cursor='pointer';
    chip.title = 'Pulsa para cambiar el nombre o la fecha desde la que está disponible';
    const futura = x.alta > hoy;
    chip.textContent = (i+1)+(x.nombre ? ' · '+x.nombre : '')+(futura ? ' · desde '+formatFechaEs(x.alta) : '');
    if(futura) chip.style.opacity = '0.6';
    if(i === _ortoSesSel){ chip.style.outline = '2px solid var(--gold, #c9a227)'; chip.style.opacity = '1'; }
    chip.onclick = ()=>{ _ortoSesSel = (_ortoSesSel === i ? -1 : i); renderClasesOrtoGram(); };
    chips.appendChild(chip);
  });
  card.appendChild(chips);

  // Editor de la sesión seleccionada: nombre y «disponible desde»
  if(_ortoSesSel >= 0 && _ortoSesSel < vAct.sesiones.length){
    const i = _ortoSesSel, x = vAct.sesiones[i];
    const editable = x.alta > hoy;                       // las ya disponibles no se mueven: no se reescriben días pasados
    const minF = hoy > vAct.desde ? hoy : vAct.desde;
    const panel = document.createElement('div');
    panel.style.cssText = 'margin-top:10px;padding:10px;border:1px solid var(--border, #888);border-radius:8px;display:flex;flex-direction:column;gap:8px;';
    const th = document.createElement('div'); th.className='clase-info-total'; th.textContent = 'Sesión '+(i+1);
    panel.appendChild(th);
    const mini = (txt, el)=>{
      const w = document.createElement('label'); w.style.cssText='display:flex;flex-direction:column;gap:2px;font-family:var(--font-mono);font-size:11px;color:var(--muted);';
      w.appendChild(document.createTextNode(txt)); w.appendChild(el); return w;
    };
    const nIn = document.createElement('input'); nIn.type='text'; nIn.maxLength=80; nIn.value = x.nombre || ''; nIn.placeholder='Sin nombre';
    panel.appendChild(mini('Nombre', nIn));
    const fIn = document.createElement('input'); fIn.type='date'; fIn.value = x.alta; fIn.min = minF; fIn.disabled = !editable;
    panel.appendChild(mini('Disponible desde', fIn));
    let chk = null;
    if(!editable){
      const nota = document.createElement('div'); nota.style.cssText='font-family:var(--font-mono);font-size:11px;color:var(--muted);';
      nota.textContent = 'Esta sesión ya está disponible desde el '+formatFechaEs(x.alta)+': su fecha no se puede cambiar para no alterar días ya pasados. El nombre sí.';
      panel.appendChild(nota);
    } else if(i < vAct.sesiones.length-1){
      const lab = document.createElement('label'); lab.style.cssText='display:flex;gap:6px;align-items:center;font-size:13px;';
      chk = document.createElement('input'); chk.type='checkbox'; chk.checked = true;
      lab.appendChild(chk);
      lab.appendChild(document.createTextNode('Mover también las siguientes (mantienen la separación que tienen entre ellas)'));
      panel.appendChild(lab);
    }
    const bt = document.createElement('div'); bt.style.cssText='display:flex;gap:8px;flex-wrap:wrap;';
    const ok = document.createElement('button'); ok.type='button'; ok.className='tick-add'; ok.textContent='Guardar';
    ok.onclick = ()=>{
      x.nombre = ortoSesLimpiaNombre(nIn.value);
      if(editable && /^\d{4}-\d{2}-\d{2}$/.test(fIn.value) && fIn.value !== x.alta){
        let D = fIn.value; if(D < minF) D = minF;
        const delta = ortoSesDiasEntre(x.alta, D);
        if(chk && chk.checked){
          for(let j=i+1;j<vAct.sesiones.length;j++){ const y = vAct.sesiones[j]; y.alta = ortoSesSumaDias(y.alta, delta); }
        }
        x.alta = D;
        // Se mantiene el orden: las siguientes nunca antes que ésta, las anteriores nunca después.
        for(let j=i+1;j<vAct.sesiones.length;j++){ if(vAct.sesiones[j].alta < D) vAct.sesiones[j].alta = D; }
        for(let j=0;j<i;j++){ if(vAct.sesiones[j].alta > D) vAct.sesiones[j].alta = D; }
      }
      _ortoSesSel = -1;
      ortoSesCambio();
    };
    const cancel = document.createElement('button'); cancel.type='button'; cancel.className='cal-export-btn'; cancel.textContent='Cancelar';
    cancel.onclick = ()=>{ _ortoSesSel = -1; renderClasesOrtoGram(); };
    bt.appendChild(ok); bt.appendChild(cancel);
    panel.appendChild(bt);
    card.appendChild(panel);
  }

  const acciones = document.createElement('div'); acciones.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;';
  if(vAct.sesiones.length > 1){
    const del = document.createElement('button'); del.type='button'; del.className='vuelta-del';
    del.textContent = '✕ Quitar la última (sesión '+vAct.sesiones.length+')';
    del.onclick = ()=>{
      if(!confirm('¿Quitar la sesión '+vAct.sesiones.length+'? Solo úsalo si la añadiste por error.')) return;
      vAct.sesiones.pop();
      ortoSesCambio();
    };
    acciones.appendChild(del);
  }
  const nv = document.createElement('button'); nv.type='button'; nv.className='tick-add';
  nv.textContent = '↺ Empezar la vuelta '+(vAct.vuelta+1)+' del profesor';
  nv.title = 'Cuando el profesor empiece otra vez desde la sesión 1: solo se verá la nueva vuelta.';
  nv.onclick = ()=>{
    const f = prompt('¿Desde qué día empieza la vuelta '+(vAct.vuelta+1)+'? (AAAA-MM-DD)', hoy);
    if(f === null) return;
    const fecha = f.trim();
    if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || isNaN(new Date(fecha+'T00:00:00').getTime())){ alert('Fecha no válida. Usa el formato AAAA-MM-DD.'); return; }
    if(fecha <= vAct.desde){ alert('Tiene que ser posterior al inicio de la vuelta actual ('+vAct.desde+').'); return; }
    if(!confirm('Desde el '+formatFechaEs(fecha)+' solo contará la vuelta '+(vAct.vuelta+1)+', empezando por su sesión 1. Las sesiones de la vuelta '+vAct.vuelta+' se guardan pero dejan de tocar. ¿Seguro?')) return;
    vs.push({vuelta:vAct.vuelta+1, desde:fecha, sesiones:[{id:ortoSesNuevoId(), nombre:'', alta:fecha}]});
    ortoSesCambio();
  };
  acciones.appendChild(nv);
  const quitarCal = document.createElement('button'); quitarCal.type='button'; quitarCal.className='vuelta-del';
  quitarCal.textContent = '🗑️ Quitar del calendario de clases las de ortografía y gramática';
  quitarCal.title = 'Solo ortografía y gramática; las demás materias no se tocan. Se puede deshacer.';
  quitarCal.onclick = quitarClasesOrtoGramCalendario;
  acciones.appendChild(quitarCal);
  card.appendChild(acciones);

  if(vs.length > 1){
    const ant = document.createElement('div'); ant.style.cssText='font-family:var(--font-mono);font-size:11px;color:var(--muted);margin-top:8px;';
    ant.textContent = 'Vueltas anteriores guardadas: '+vs.slice(0,-1).map(v=> 'Vuelta '+v.vuelta+' ('+v.sesiones.length+' sesiones, desde '+formatFechaEs(v.desde)+')').join(' · ');
    card.appendChild(ant);
  }
  body.appendChild(card);
}
function renderClasesOrtoGram(){
  const host = document.getElementById('clasesOrtoGramHost');
  if(!host) return;
  renderAccordionSection(host, 'clasesOrtoGram', 'Ortografía y gramática (clases)', (body)=>{
    renderOrtoSesionesCard(body);
    body.appendChild(buildClasesInfoIntro('ortoGram'));

    const hoy = hoyLocalISO();
    const derivadas = computeClasesDesdeCalendario().ortoGram;
    const keys = Object.keys(derivadas).sort((a,b)=>{
      const A = derivadas[a], B = derivadas[b];
      if(A.tipo !== B.tipo) return A.tipo==='orto' ? -1 : 1;
      return (A.fechas[0]||'').localeCompare(B.fechas[0]||'');
    });

    if(!keys.length){
      const empty = document.createElement('div'); empty.className='empty-state';
      empty.textContent = 'Todavía no hay ninguna clase de ortografía o gramática en el calendario de clases.';
      body.appendChild(empty);
    } else {
      const grid = document.createElement('div'); grid.className='flat-grid';
      keys.forEach(k=>{
        const item = derivadas[k];
        const vistas = item.fechas.filter(f=> f < hoy);
        const programadas = item.fechas.filter(f=> f >= hoy);
        const card = document.createElement('div');
        card.className = 'flat-item' + (vistas.length ? ' clase-info-hecha' : '');
        const head = document.createElement('div'); head.className='fi-head';
        const nombre = document.createElement('span'); nombre.className='fi-name'; nombre.textContent = item.nombre;
        head.appendChild(nombre);
        const tipo = document.createElement('span'); tipo.className='fi-clase'; tipo.textContent = item.tipoLabel;
        head.appendChild(tipo);
        card.appendChild(head);

        const info = document.createElement('div'); info.className='clase-info';
        const row = document.createElement('div'); row.className='simple-ticks-row';
        vistas.forEach((f,i)=>{
          const pill = document.createElement('span'); pill.className='simple-tick clase-info-tick done';
          pill.title = 'Clase del '+formatFechaEs(f)+' (día ya terminado).';
          pill.textContent = '✓ Vez '+(i+1);
          row.appendChild(pill);
        });
        programadas.forEach((f,i)=>{
          const pill = document.createElement('span'); pill.className='simple-tick clase-info-tick programada';
          pill.title = 'Programada para el '+formatFechaEs(f)+'. Se marcará sola cuando ese día termine.';
          pill.textContent = '◔ Vez '+(vistas.length+i+1);
          row.appendChild(pill);
        });
        info.appendChild(row);
        const fechas = document.createElement('div'); fechas.className='clase-info-dates';
        fechas.textContent = item.fechas.map(f=>formatFechaEs(f)).join(' · ');
        info.appendChild(fechas);
        card.appendChild(info);
        grid.appendChild(card);
      });
      body.appendChild(grid);
    }

    // Psicotécnicos escritos a mano en el calendario (fuera de la lista de pruebas):
    // no encajan en ninguna prueba numerada, así que se listan aquí como información.
    const extra = computeClasesDesdeCalendario().psicoExtra;
    const extraKeys = Object.keys(extra);
    if(extraKeys.length){
      const t = document.createElement('div'); t.className='clase-info-total'; t.style.marginTop='18px';
      t.textContent = 'Psicotécnicos escritos a mano en el calendario (fuera de la lista de exámenes):';
      body.appendChild(t);
      const chips = document.createElement('div'); chips.className='clase-multi-chips';
      extraKeys.forEach(k=>{
        const it = extra[k];
        const chip = document.createElement('span'); chip.className='clase-multi-chip';
        chip.textContent = it.nombre+' · '+it.fechas.map(f=>formatFechaEs(f)).join(' · ');
        chips.appendChild(chip);
      });
      body.appendChild(chips);
    }

    // Entradas antiguas creadas a mano (o copiadas automáticamente) antes de que este
    // apartado pasara a calcularse solo desde el calendario. Ya no se usan para nada:
    // se enseñan por si quieres consultarlas o borrarlas.
    const viejas = Array.isArray(state.clases.ortoGram) ? state.clases.ortoGram : [];
    if(viejas.length){
      const legacy = document.createElement('div'); legacy.className='clase-info-legacy';
      const head = document.createElement('div'); head.className='clase-info-total';
      head.textContent = 'Fichas antiguas de este apartado ('+viejas.length+'), del sistema anterior de marcar a mano. Ya no cuentan para nada.';
      legacy.appendChild(head);
      const chips = document.createElement('div'); chips.className='clase-multi-chips';
      viejas.forEach(e=>{
        const chip = document.createElement('span'); chip.className='clase-multi-chip';
        chip.appendChild(document.createTextNode((e.nombre||'(sin nombre)')+(e.descripcion?' · '+e.descripcion:'')));
        const del = document.createElement('button'); del.type='button'; del.textContent='×';
        del.title = 'Borrar esta ficha antigua';
        del.onclick = ()=>{
          const i = state.clases.ortoGram.findIndex(x=>x.id===e.id);
          if(i>-1) state.clases.ortoGram.splice(i,1);
          scheduleSave();
          renderClasesOrtoGram();
        };
        chip.appendChild(del);
        chips.appendChild(chip);
      });
      legacy.appendChild(chips);
      const delAll = document.createElement('button'); delAll.type='button'; delAll.className='vuelta-del'; delAll.style.marginTop='8px';
      delAll.textContent = '✕ Borrar todas las fichas antiguas';
      delAll.onclick = ()=>{
        if(!confirm('¿Borrar las '+viejas.length+' fichas antiguas de ortografía/gramática? Las clases del calendario no se tocan.')) return;
        state.clases.ortoGram = [];
        scheduleSave();
        renderClasesOrtoGram();
      };
      legacy.appendChild(delAll);
      body.appendChild(legacy);
    }
  });
}
// Tablón de clases pendientes: aquí se cargan de antemano las clases que ya se sabe que
// tocarán más adelante (p. ej. todo el temario de conocimientos del mes) sin saber todavía
// en qué día exacto caerá cada una. Desde el modo quiz del calendario de clases se pueden
// elegir directamente de esta lista en vez de escribirlas de nuevo, y al usarlas desaparecen
// de aquí (se "mueven" al día del calendario en el que se han colocado).
function renderClasesPendientes(){
  const host = document.getElementById('clasesPendientesHost');
  if(!host) return;
  if(!Array.isArray(state.clasesPendientes)) state.clasesPendientes = [];
  const MATERIAS = getClaseMateriasDef().concat([SEMINARIO_DEF]);
  renderAccordionSection(host, 'clasesPendientes', 'Clases pendientes (tablón)', (body)=>{
    const intro = document.createElement('div'); intro.className='sub'; intro.style.marginBottom='12px';
    intro.textContent = 'Apunta aquí por adelantado las clases que ya sabes que tienes por delante (por ejemplo, todo el temario de conocimientos del mes) sin saber todavía qué día caerá cada una. Cuando la des de verdad, en el "Calendario de clases" podrás elegirla de esta lista en vez de escribirla de nuevo, y desaparecerá de aquí.';
    body.appendChild(intro);

    const formHost = document.createElement('div');
    body.appendChild(formHost);

    const listHost = document.createElement('div'); listHost.style.marginTop = '16px';
    body.appendChild(listHost);

    // Agrupadas por materia (Ortografía, Conocimientos, Inglés...) y, dentro de cada
    // materia, ordenadas por fecha de disponibilidad, para poder ver de un vistazo cuántas
    // quedan de cada tipo en vez de una lista larga mezclada.
    function refreshList(){
      listHost.innerHTML = '';
      if(!state.clasesPendientes.length){
        const empty = document.createElement('div'); empty.className='clase-multi-empty';
        empty.textContent = 'No tienes ninguna clase pendiente apuntada.';
        listHost.appendChild(empty);
        return;
      }
      const todayISO = hoyLocalISO();
      const porMateria = new Map();
      state.clasesPendientes.forEach(p=>{
        if(!porMateria.has(p.materiaKey)) porMateria.set(p.materiaKey, []);
        porMateria.get(p.materiaKey).push(p);
      });
      MATERIAS.filter(mat=> porMateria.has(mat.key)).forEach(mat=>{
        const group = porMateria.get(mat.key).sort((a,b)=> (a.disponibleDesde||'').localeCompare(b.disponibleDesde||''));
        const groupBox = document.createElement('div'); groupBox.style.marginBottom = '14px';
        const groupTitle = document.createElement('div'); groupTitle.className='sub';
        groupTitle.style.color = 'var(--amber)'; groupTitle.style.marginBottom = '6px';
        groupTitle.textContent = mat.label+' ('+group.length+')';
        groupBox.appendChild(groupTitle);
        const chips = document.createElement('div'); chips.className='clase-multi-chips';
        group.forEach(p=>{
          const isFuture = !!(p.disponibleDesde && p.disponibleDesde > todayISO);
          const chip = document.createElement('span'); chip.className='clase-multi-chip'+(isFuture?' future':'');
          let txt = p.temaLabel;
          if(p.disponibleDesde) txt += ' · '+(isFuture ? 'disponible desde ' : 'desde ')+formatFechaEs(p.disponibleDesde);
          if(p.completaTema === true) txt += ' · ✓ cierra el tema';
          else if(p.completaTema === false) txt += ' · ➕ solo una parte';
          if(p.nota && p.nota.trim()) txt += ' · 📝 '+p.nota.trim();
          chip.appendChild(document.createTextNode(txt));
          const del = document.createElement('button'); del.type='button'; del.textContent='×';
          del.title = 'Quitar de pendientes'; del.setAttribute('aria-label','Quitar de pendientes: '+txt);
          del.onclick = ()=>{
            const i = state.clasesPendientes.findIndex(x=>x.id===p.id);
            if(i>-1) state.clasesPendientes.splice(i,1);
            scheduleSave();
            refreshList();
          };
          chip.appendChild(del);
          chips.appendChild(chip);
        });
        groupBox.appendChild(chips);
        listHost.appendChild(groupBox);
      });
    }
    refreshList();

    renderClasePendienteForm(formHost, MATERIAS, refreshList);
  });
}
// Formulario para añadir una nueva clase al tablón de pendientes: el mismo formulario paso a
// paso (materia → tema → comentario) que se usa para añadir una clase a un día del calendario,
// con un paso final para decir a partir de qué fecha estará disponible. Al terminar, vuelve a
// empezar por si se quieren cargar varias clases seguidas.
function renderClasePendienteForm(container, MATERIAS, onSaved){
  const sel = {materia:null, temaValue:null, temaLabel:null, useExtra:false, completaTema:null};

  function clearC(){ container.innerHTML = ''; }
  function addBackBtn(wrap, label, fn){
    const back = document.createElement('button');
    back.type='button'; back.className='clase-quiz-back'; back.textContent = label || '← Atrás';
    back.onclick = fn;
    wrap.appendChild(back);
  }

  function stepMateria(){
    clearC();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const eyebrow = document.createElement('div'); eyebrow.className='clase-quiz-eyebrow'; eyebrow.textContent='Nueva clase pendiente';
    wrap.appendChild(eyebrow);
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿De qué materia?';
    wrap.appendChild(q);
    const opts = document.createElement('div'); opts.className='clase-quiz-options';
    MATERIAS.forEach(mat=>{
      const b = document.createElement('button'); b.type='button'; b.className='clase-quiz-opt'; b.textContent=mat.label;
      b.onclick = ()=>{ sel.materia=mat; sel.temaValue=null; sel.temaLabel=null; sel.useExtra=false; sel.completaTema=null; stepTema(); };
      opts.appendChild(b);
    });
    wrap.appendChild(opts);
    container.appendChild(wrap);
  }

  function stepTema(){
    clearC();
    const mat = sel.materia;
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const eyebrow = document.createElement('div'); eyebrow.className='clase-quiz-eyebrow'; eyebrow.textContent=mat.label;
    wrap.appendChild(eyebrow);
    const esSem = (mat.key==='seminario');
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent = esSem ? '¿De qué trata el seminario?' : '¿De qué tema?';
    wrap.appendChild(q);

    if(mat.kind==='text'){
      const inp = document.createElement('input'); inp.type='text'; inp.className='clase-quiz-text-input';
      inp.placeholder = esSem ? 'Tema del seminario (opcional)' : 'Escribe el tema (opcional)';
      wrap.appendChild(inp);
      const nextBtn = document.createElement('button'); nextBtn.type='button'; nextBtn.className='btn'; nextBtn.style.marginTop='4px';
      nextBtn.textContent='Continuar';
      nextBtn.onclick = ()=>{ sel.temaValue = inp.value.trim(); sel.temaLabel = inp.value.trim(); irAComentario(); };
      wrap.appendChild(nextBtn);
    } else {
      const selEl = document.createElement('select'); selEl.className='clase-quiz-select';
      selEl.setAttribute('aria-label','Elegir tema de '+mat.label);
      selEl.appendChild(new Option('Elegir…',''));
      mat.options.forEach(o=> selEl.appendChild(new Option(o.label, o.value)));
      wrap.appendChild(selEl);
      const nextBtn = document.createElement('button'); nextBtn.type='button'; nextBtn.className='btn'; nextBtn.style.marginTop='10px';
      nextBtn.textContent='Continuar'; nextBtn.disabled = true;
      selEl.onchange = ()=>{ nextBtn.disabled = (selEl.value===''); };
      nextBtn.onclick = ()=>{
        if(selEl.value==='') return;
        const opt = mat.options.find(o=>String(o.value)===String(selEl.value));
        sel.temaValue = opt.value; sel.temaLabel = opt.label; sel.useExtra=false;
        irAComentario();
      };
      wrap.appendChild(nextBtn);
      if(mat.kind==='select-or-text'){
        const or = document.createElement('div'); or.className='clase-quiz-or'; or.textContent='O si no está en la lista, escríbelo:';
        wrap.appendChild(or);
        const inp = document.createElement('input'); inp.type='text'; inp.className='clase-quiz-text-input';
        inp.placeholder='Escribe el tema';
        wrap.appendChild(inp);
        const writeBtn = document.createElement('button'); writeBtn.type='button'; writeBtn.className='btn ghost'; writeBtn.style.marginTop='10px';
        writeBtn.textContent='Continuar con esto';
        writeBtn.onclick = ()=>{
          if(!inp.value.trim()) return;
          sel.temaValue = null; sel.temaLabel = inp.value.trim(); sel.useExtra = true;
          irAComentario();
        };
        wrap.appendChild(writeBtn);
      }
    }
    addBackBtn(wrap, '← Atrás', stepMateria);
    container.appendChild(wrap);
  }

  // Solo se pregunta si la clase cierra el tema para materias con temas numerados de la lista
  // (Conocimientos, Inglés, Psicotécnicos), igual que en el calendario de clases.
  function preguntarCompleta(){ return !!(sel.materia && sel.materia.kind!=='text' && !sel.useExtra); }
  function irAComentario(){ if(preguntarCompleta()) stepCompleta(); else { sel.completaTema = null; stepComentario(); } }
  function stepCompleta(){
    clearC();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const eyebrow = document.createElement('div'); eyebrow.className='clase-quiz-eyebrow';
    eyebrow.textContent = sel.materia.label + (sel.temaLabel ? (' — '+sel.temaLabel) : '');
    wrap.appendChild(eyebrow);
    const q = document.createElement('div'); q.className='clase-quiz-question';
    q.textContent = '¿Con esta clase completas «'+sel.temaLabel+'», o quedarán más partes pendientes de este mismo tema?';
    wrap.appendChild(q);
    const opts = document.createElement('div'); opts.className='clase-quiz-options';
    const yesBtn = document.createElement('button'); yesBtn.type='button'; yesBtn.className='clase-quiz-opt'; yesBtn.textContent='Sí, deja el tema completo';
    yesBtn.onclick = ()=>{ sel.completaTema = true; stepComentario(); };
    const noBtn = document.createElement('button'); noBtn.type='button'; noBtn.className='clase-quiz-opt'; noBtn.textContent='No, quedarán más partes';
    noBtn.onclick = ()=>{ sel.completaTema = false; stepComentario(); };
    const skipBtn = document.createElement('button'); skipBtn.type='button'; skipBtn.className='clase-quiz-opt'; skipBtn.textContent='Aún no lo sé (me lo preguntará al colocarla)';
    skipBtn.onclick = ()=>{ sel.completaTema = null; stepComentario(); };
    opts.appendChild(yesBtn); opts.appendChild(noBtn); opts.appendChild(skipBtn);
    wrap.appendChild(opts);
    addBackBtn(wrap, '← Atrás', stepTema);
    container.appendChild(wrap);
  }

  function stepComentario(){
    clearC();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const eyebrow = document.createElement('div'); eyebrow.className='clase-quiz-eyebrow';
    eyebrow.textContent = sel.materia.label + (sel.temaLabel ? (' — '+sel.temaLabel) : '');
    wrap.appendChild(eyebrow);
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿Quieres añadir alguna nota a esta clase pendiente?';
    wrap.appendChild(q);
    const ta = document.createElement('textarea'); ta.className='note-inline';
    ta.placeholder = 'Dudas, deberes, lo que quieras recordar… (opcional)';
    wrap.appendChild(ta);
    const nextBtn = document.createElement('button'); nextBtn.type='button'; nextBtn.className='btn'; nextBtn.style.marginTop='10px';
    nextBtn.textContent = 'Continuar';
    nextBtn.onclick = ()=> stepDisponible(ta.value.trim());
    wrap.appendChild(nextBtn);
    addBackBtn(wrap, '← Atrás', ()=> preguntarCompleta() ? stepCompleta() : stepTema());
    container.appendChild(wrap);
  }

  // Paso explícito de disponibilidad: antes esto era un único campo de fecha opcional
  // ("déjalo en blanco si ya está disponible"), y si por lo que sea el campo de fecha no
  // llegaba a registrar el valor (algunos selectores de fecha en móvil no confirman bien
  // el valor hasta que el campo pierde el foco), se guardaba con disponibleDesde=null y la
  // clase quedaba disponible desde ya sin querer, sin ningún aviso. Ahora se elige primero
  // una de las dos opciones a propósito, y si se elige "a partir de una fecha" no se puede
  // guardar hasta que el campo de fecha tenga de verdad un valor.
  function stepDisponible(nota){
    clearC();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const eyebrow = document.createElement('div'); eyebrow.className='clase-quiz-eyebrow';
    eyebrow.textContent = sel.materia.label + (sel.temaLabel ? (' — '+sel.temaLabel) : '');
    wrap.appendChild(eyebrow);
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿Cuándo estará disponible esta clase?';
    wrap.appendChild(q);
    const opts = document.createElement('div'); opts.className='clase-quiz-options';
    const nowBtn = document.createElement('button'); nowBtn.type='button'; nowBtn.className='clase-quiz-opt'; nowBtn.textContent='Ya está disponible ahora';
    nowBtn.onclick = ()=> guardar(nota, null);
    const laterBtn = document.createElement('button'); laterBtn.type='button'; laterBtn.className='clase-quiz-opt'; laterBtn.textContent='A partir de una fecha concreta';
    opts.appendChild(nowBtn); opts.appendChild(laterBtn);
    wrap.appendChild(opts);

    const dateBox = document.createElement('div'); dateBox.style.display='none'; dateBox.style.marginTop='10px';
    const dateHint = document.createElement('div'); dateHint.className='clase-quiz-or'; dateHint.textContent='Elige la fecha a partir de la cual quieres poder usar esta clase:';
    dateBox.appendChild(dateHint);
    const dateInp = document.createElement('input'); dateInp.type='date'; dateInp.className='clase-quiz-text-input';
    dateBox.appendChild(dateInp);
    const saveBtn = document.createElement('button'); saveBtn.type='button'; saveBtn.className='btn'; saveBtn.style.marginTop='10px';
    saveBtn.textContent = 'Guardar en pendientes'; saveBtn.disabled = true;
    dateInp.addEventListener('input', ()=>{ saveBtn.disabled = !dateInp.value; });
    dateInp.addEventListener('change', ()=>{ saveBtn.disabled = !dateInp.value; });
    saveBtn.onclick = ()=>{
      if(!dateInp.value) return; // por si acaso: nunca se guarda "en blanco" desde esta rama
      guardar(nota, dateInp.value);
    };
    dateBox.appendChild(saveBtn);
    wrap.appendChild(dateBox);

    laterBtn.onclick = ()=>{ dateBox.style.display='block'; dateInp.focus(); };

    addBackBtn(wrap, '← Atrás', ()=> stepComentario());
    container.appendChild(wrap);
  }

  function guardar(nota, disponibleDesde){
    const mat = sel.materia;
    state.clasesPendientes.push({
      id: Date.now()+'-'+Math.random(),
      materiaKey: mat.key,
      temaValue: sel.temaValue,
      temaLabel: sel.temaLabel,
      useExtra: sel.useExtra,
      completaTema: preguntarCompleta() ? sel.completaTema : null,
      nota: nota || '',
      disponibleDesde: disponibleDesde || null
    });
    scheduleSave();
    onSaved();
    stepConfirm();
  }

  function stepConfirm(){
    clearC();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const confirmBox = document.createElement('div'); confirmBox.className='clase-quiz-confirm';
    const okQ = document.createElement('div'); okQ.className='clase-quiz-question'; okQ.textContent='✓ Añadida a pendientes';
    confirmBox.appendChild(okQ);
    const detail = document.createElement('div'); detail.className='clase-quiz-progress';
    detail.textContent = sel.materia.label + (sel.temaLabel ? (' — '+sel.temaLabel) : '');
    confirmBox.appendChild(detail);
    wrap.appendChild(confirmBox);
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿Añadir otra clase pendiente?';
    wrap.appendChild(q);
    const opts = document.createElement('div'); opts.className='clase-quiz-options';
    const yesBtn = document.createElement('button'); yesBtn.type='button'; yesBtn.className='clase-quiz-opt'; yesBtn.textContent='Sí, añadir otra';
    yesBtn.onclick = ()=> stepMateria();
    const noBtn = document.createElement('button'); noBtn.type='button'; noBtn.className='clase-quiz-opt'; noBtn.textContent='No, he terminado';
    noBtn.onclick = ()=> stepMateria();
    opts.appendChild(yesBtn); opts.appendChild(noBtn);
    wrap.appendChild(opts);
    container.appendChild(wrap);
  }

  stepMateria();
}

/* ===================== RENDER: CALENDARIO DE CLASES ===================== */
function renderClasesCalMonthBar(){
  const bar = document.getElementById('clasesCalMonthBar');
  if(!bar) return;
  bar.innerHTML = '';
  const keys = sortedMonthKeys();
  if(!keys.length){
    bar.innerHTML = '<span style="font-family:var(--font-mono);font-size:12px;color:var(--muted);">Añade un mes desde la pestaña Calendario para empezar.</span>';
    return;
  }
  if(!currentMonthKey || !keys.includes(currentMonthKey)) currentMonthKey = keys[keys.length-1];
  const controls = document.createElement('div'); controls.className='month-controls';
  const prevBtn = document.createElement('button'); prevBtn.className='icon-btn'; prevBtn.textContent = '‹'; prevBtn.setAttribute('aria-label','Anterior'); prevBtn.title = 'Anterior';
  prevBtn.onclick = ()=>{ const i=keys.indexOf(currentMonthKey); if(i>0){ currentMonthKey=keys[i-1]; renderAll(); } };
  controls.appendChild(prevBtn);
  const sel = document.createElement('select');
  sel.setAttribute('aria-label','Cambiar de mes');
  keys.forEach(k=>{
    const [y,m] = k.split('-').map(Number);
    const opt = document.createElement('option'); opt.value=k; opt.textContent = MESES[m-1]+' '+y;
    if(k===currentMonthKey) opt.selected = true;
    sel.appendChild(opt);
  });
  sel.onchange = ()=>{ currentMonthKey = sel.value; renderAll(); };
  controls.appendChild(sel);
  const nextBtn = document.createElement('button'); nextBtn.className='icon-btn'; nextBtn.textContent = '›'; nextBtn.setAttribute('aria-label','Siguiente'); nextBtn.title = 'Siguiente';
  nextBtn.onclick = ()=>{ const i=keys.indexOf(currentMonthKey); if(i<keys.length-1){ currentMonthKey=keys[i+1]; renderAll(); } };
  controls.appendChild(nextBtn);
  bar.appendChild(controls);
  const info = document.createElement('span');
  info.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--muted);margin-left:auto;';
  info.textContent = 'Estado del día sincronizado con el Calendario de estudio';
  bar.appendChild(info);
}
function ensureClaseCalDay(monthKey, day){
  if(!state.claseCal[monthKey]) state.claseCal[monthKey] = {};
  if(!state.claseCal[monthKey][day]) state.claseCal[monthKey][day] = {conocimientos:[], ingles:[], psico:[], psicoExtra:[], orto:[], gram:[], nota:''};
  const e = state.claseCal[monthKey][day];
  if(e.nota === undefined) e.nota = '';
  const normArr = (v)=> Array.isArray(v) ? v : (v===null || v===undefined || v==='' ? [] : [Number(v)]);
  e.conocimientos = normArr(e.conocimientos);
  e.ingles = normArr(e.ingles);
  e.psico = normArr(e.psico);
  e.orto = Array.isArray(e.orto) ? e.orto.map(v=> (v && typeof v==='object') ? (v.nombre||'') : (typeof v==='string' ? v : '')) : (e.orto ? [''] : []);
  e.gram = Array.isArray(e.gram) ? e.gram.map(v=> (v && typeof v==='object') ? (v.nombre||'') : (typeof v==='string' ? v : '')) : (e.gram ? [''] : []);
  e.psicoExtra = Array.isArray(e.psicoExtra) ? e.psicoExtra.map(v=> typeof v==='string' ? v : '') : [];
  // Lista de clases de este día que son solo "una parte" del tema (respondiste "No, quedan
  // más partes" al añadirlas). Se guardan como 'materia:tema' (p. ej. 'conocimientos:5') y
  // sirven para que la pestaña Clases no dé por vista una vuelta entera con media clase.
  e.parciales = Array.isArray(e.parciales) ? e.parciales.filter(v=> typeof v==='string') : [];
  // Seminarios del día: cada uno con su título (de qué trata) y sus notas propias.
  e.seminarios = Array.isArray(e.seminarios) ? e.seminarios.filter(x=> x && typeof x==='object').map(x=>({titulo:String(x.titulo||''), notas:String(x.notas||'')})) : [];
  return e;
}
/* Marca/desmarca una clase concreta de un día como "parte suelta" del tema. */
function claseParcialKey(cat, value){ return cat+':'+String(value); }
function setClaseParcial(entry, cat, value, esParcial){
  if(!Array.isArray(entry.parciales)) entry.parciales = [];
  const k = claseParcialKey(cat, value);
  const i = entry.parciales.indexOf(k);
  if(esParcial && i===-1) entry.parciales.push(k);
  if(!esParcial && i>-1) entry.parciales.splice(i,1);
}
function quitarClaseParcial(entry, cat, value){ setClaseParcial(entry, cat, value, false); }
function buildClasePillsHTML(entry, notePreviewLen, arrastrable){
  let html = '';
  let any = false;
  // Con `arrastrable` cada pastilla lleva (en data-mv) qué clases contiene, para poder arrastrarla a otro día.
  const dr = (items)=> arrastrable ? ' draggable="true" data-mv="'+encodeURIComponent(JSON.stringify(items))+'"' : '';
  if(entry.conocimientos && entry.conocimientos.length){ html += '<span class="cclase-pill p-con"'+dr(entry.conocimientos.map(v=>({cat:'conocimientos',value:v})))+'>CON · Tema'+(entry.conocimientos.length>1?'s ':' ')+entry.conocimientos.slice().sort((a,b)=>a-b).join(', ')+'</span>'; any=true; }
  if(entry.ingles && entry.ingles.length){ html += '<span class="cclase-pill p-ing"'+dr(entry.ingles.map(v=>({cat:'ingles',value:v})))+'>ING · Lesson'+(entry.ingles.length>1?'s ':' ')+entry.ingles.slice().sort((a,b)=>a-b).join(', ')+'</span>'; any=true; }
  if(entry.psico && entry.psico.length){ html += '<span class="cclase-pill p-psi"'+dr(entry.psico.map(v=>({cat:'psico',value:v})))+'>PSI · '+entry.psico.slice().sort((a,b)=>a-b).map(idx=>PSICO_ITEMS[idx]).join(', ')+'</span>'; any=true; }
  if(entry.psicoExtra && entry.psicoExtra.filter(n=>n&&n.trim()).length){ html += '<span class="cclase-pill p-psi"'+dr(entry.psicoExtra.filter(n=>n&&n.trim()).map(v=>({cat:'psicoExtra',value:v})))+'>PSI · '+entry.psicoExtra.filter(n=>n&&n.trim()).join(', ').replace(/</g,'&lt;')+'</span>'; any=true; }
  if(entry.orto && entry.orto.length){
    const label = entry.orto.filter(n=>n && n.trim()).join(', ') || ('ORTOGRAFÍA Y GRAMÁTICA'+(entry.orto.length>1?' ×'+entry.orto.length:''));
    html += '<span class="cclase-pill p-orto"'+dr(entry.orto.map(v=>({cat:'orto',value:v})))+'>'+(entry.orto.some(n=>n&&n.trim())?'ORT/GRAM · ':'')+label.replace(/</g,'&lt;')+'</span>'; any=true;
  }
  if(Array.isArray(entry.seminarios) && entry.seminarios.length){
    entry.seminarios.forEach((sm,smi)=>{
      html += '<span class="cclase-pill p-sem"'+dr([{cat:'seminarios',index:smi}])+'>SEM · '+((sm && sm.titulo && sm.titulo.trim()) ? sm.titulo.trim() : 'Seminario').replace(/</g,'&lt;')+'</span>'; any=true;
    });
  }
  if(entry.gram && entry.gram.length){
    const label = entry.gram.filter(n=>n && n.trim()).join(', ') || ('GRAMÁTICA'+(entry.gram.length>1?' ×'+entry.gram.length:''));
    html += '<span class="cclase-pill p-gram"'+dr(entry.gram.map(v=>({cat:'gram',value:v})))+'>'+(entry.gram.some(n=>n&&n.trim())?'GRAM · ':'')+label.replace(/</g,'&lt;')+'</span>'; any=true;
  }
  if(entry.nota){
    const maxLen = notePreviewLen || 28;
    const preview = entry.nota.length>maxLen ? entry.nota.slice(0,maxLen)+'…' : entry.nota;
    html += '<span class="cclase-pill p-nota">📝 '+preview.replace(/</g,'&lt;')+'</span>'; any=true;
  }
  if(!any){ html = '<span class="cclase-empty">Sin clase</span>'; }
  return html;
}
function renderClaseCalendar(){
  // Cualquier cambio en el calendario de clases pasa por aquí al repintarse, así que es el
  // sitio natural para tirar la caché del resumen de la pestaña Clases y repintarla: así,
  // metas o quites una clase donde la metas o la quites, la pestaña Clases ya está al día
  // cuando vayas a mirarla, sin recargar nada.
  invalidarClasesDerivadas();
  if(typeof claseCalViewMode !== 'undefined' && claseCalViewMode === 'list') renderClaseCalendarList();
  else renderClaseCalendarGrid();
  if(!_renderAllEnCurso){ refrescarPestanaClases(); renderTodoCalendar(); }
}
function renderClaseCalendarGrid(){
  const host = document.getElementById('clasesCalHost');
  if(!host) return;
  host.innerHTML = '';
  if(!currentMonthKey){
    host.innerHTML = '<div class="empty-state">Todavía no has añadido ningún mes.<br>Añádelo desde la pestaña Calendario.</div>';
    return;
  }
  const [y,m] = currentMonthKey.split('-').map(Number);
  const nDays = daysInMonth(y,m);
  const daysData = (state.months[currentMonthKey] && state.months[currentMonthKey].days) || {};

  const grid = document.createElement('div'); grid.className='cal-grid cclase-grid';
  DOW.forEach(dname=>{
    const dow = document.createElement('div'); dow.className='cal-dow'; dow.textContent = dname.slice(0,3);
    grid.appendChild(dow);
  });
  const firstDow = new Date(y, m-1, 1).getDay();
  const leadingBlanks = (firstDow === 0) ? 6 : firstDow - 1;
  for(let i=0;i<leadingBlanks;i++){
    const b = document.createElement('div'); b.className='cclase-cell blank'; grid.appendChild(b);
  }

  for(let d=1; d<=nDays; d++){
    const status = daysData[d] || 'ESTUDIO';
    const jsDow = new Date(y, m-1, d).getDay();
    const cell = document.createElement('div');
    cell.className = 'cclase-cell status-'+status;
    const now = new Date();
    if(y===now.getFullYear() && m===(now.getMonth()+1) && d===now.getDate()){
      cell.classList.add('today');
      cell.id = 'todayClaseCell';
    }

    const numRow = document.createElement('div'); numRow.className='cal-daynum';
    const wdName = DOW_SHORT[(jsDow===0?6:jsDow-1)];
    numRow.innerHTML = '<span>'+d+'</span><span class="wd">'+wdName+'</span>';
    cell.appendChild(numRow);

    if(status !== 'ESTUDIO'){
      const lbl = document.createElement('div'); lbl.className='off-label'; lbl.style.fontSize='9px';
      lbl.textContent = statusLabel(status);
      cell.appendChild(lbl);
    }

    const entry = (state.claseCal[currentMonthKey] && state.claseCal[currentMonthKey][d]) || {};
    const pills = document.createElement('div'); pills.className='cclase-pills';
    pills.innerHTML = buildClasePillsHTML(entry, 28, true);
    cell.appendChild(pills);

    hacerCeldaAccesible(cell, ()=> openClaseDayModal(d, jsDow));
    activarArrastreClases(cell, pills, d);
    grid.appendChild(cell);
  }
  host.appendChild(grid);
}
/* Vista alternativa tipo lista/agenda para el calendario de clases: una fila grande por
   día, apilada verticalmente, con texto más legible — pensada sobre todo para el móvil. */
function renderClaseCalendarList(){
  const host = document.getElementById('clasesCalHost');
  if(!host) return;
  host.innerHTML = '';
  if(!currentMonthKey){
    host.innerHTML = '<div class="empty-state">Todavía no has añadido ningún mes.<br>Añádelo desde la pestaña Calendario.</div>';
    return;
  }
  const [y,m] = currentMonthKey.split('-').map(Number);
  const nDays = daysInMonth(y,m);
  const daysData = (state.months[currentMonthKey] && state.months[currentMonthKey].days) || {};
  const now = new Date();
  const isCurrentMonth = (y===now.getFullYear() && m===(now.getMonth()+1));

  const list = document.createElement('div'); list.className='cal-list';
  for(let d=1; d<=nDays; d++){
    const status = daysData[d] || 'ESTUDIO';
    const jsDow = new Date(y, m-1, d).getDay();
    const isToday = isCurrentMonth && d===now.getDate();

    const item = document.createElement('div');
    item.className = 'cal-list-item cclase-list-item status-'+status;
    if(isToday){ item.classList.add('today'); item.id = 'todayClaseListItem'; }

    const head = document.createElement('div'); head.className='cal-list-head';
    const dateWrap = document.createElement('div'); dateWrap.className='cal-list-date';
    const wdName = DOW[(jsDow===0?6:jsDow-1)];
    dateWrap.innerHTML = '<span class="cal-list-daynum">'+d+'</span><span class="cal-list-wd">'+wdName+'</span>';
    head.appendChild(dateWrap);
    if(status !== 'ESTUDIO'){
      const lbl = document.createElement('span'); lbl.className='off-label';
      lbl.textContent = statusLabel(status);
      head.appendChild(lbl);
    }
    item.appendChild(head);

    const entry = (state.claseCal[currentMonthKey] && state.claseCal[currentMonthKey][d]) || {};
    const pills = document.createElement('div'); pills.className='cclase-pills cclase-list-pills';
    pills.innerHTML = buildClasePillsHTML(entry, 120);
    item.appendChild(pills);

    hacerCeldaAccesible(item, ()=> openClaseDayModal(d, jsDow));
    list.appendChild(item);
  }
  host.appendChild(list);
}
function openClaseDayModal(d, jsDow){
  const [y,m] = currentMonthKey.split('-').map(Number);
  document.getElementById('claseDayModalTitle').textContent = d+' de '+MESES[m-1]+' '+y;
  document.getElementById('claseDayModalSub').textContent = DOW[(jsDow===0?6:jsDow-1)];
  const entry = ensureClaseCalDay(currentMonthKey, d);
  renderClaseDayPreview(entry, d, jsDow);
  document.getElementById('claseDayModal').classList.add('open');
}
// Vista previa (solo lectura) de lo que hay guardado ese día, con un botón "Editar" debajo
// para pasar al formulario completo solo cuando de verdad quieras cambiar algo.
// Quita, si existe, el comentario (dentro de las notas del día) que se guardó junto con
// una clase concreta al añadirla desde el modo quiz (llevan una etiqueta tipo
// "[Materia — Tema] comentario..."). Si esa clase no tenía comentario, no hace nada.
function removeClaseNotaTag(entry, materiaLabel, temaLabel){
  if(!entry.nota) return;
  // Los comentarios antiguos de ortografía/gramática llevan la etiqueta con el nombre anterior.
  const etiquetas = (materiaLabel==='Ortografía y gramática') ? [materiaLabel, 'Ortografía', 'Gramática'] : [materiaLabel];
  const tags = etiquetas.map(l=> '['+l + (temaLabel ? (' — '+temaLabel) : '') + ']');
  const lines = entry.nota.split('\n');
  let removed = false;
  const kept = lines.filter(line=>{
    if(!removed && tags.some(tag=> line.indexOf(tag)===0)){ removed = true; return false; }
    return true;
  });
  entry.nota = kept.join('\n');
}
// Cuando se quita una clase ya colocada en el calendario, la devolvemos automáticamente
// al tablón de "Clases pendientes" (el mismo tablón desde el que se colocan las clases),
// en vez de perderla sin más. Es el mecanismo simétrico al que ya existía al revés: al
// colocar una clase pendiente en un día del calendario, desaparecía del tablón.
function devolverSeminarioAPendientes(sm){
  if(!Array.isArray(state.clasesPendientes)) state.clasesPendientes = [];
  state.clasesPendientes.push({
    id: Date.now()+'-'+Math.random(), materiaKey:'seminario', temaValue:null,
    temaLabel: (sm && sm.titulo) || '', useExtra:false, nota: (sm && sm.notas) || '', disponibleDesde:null
  });
  renderClasesPendientes();
}
function devolverClaseAPendientes(materiaKey, temaValue, temaLabel, useExtra){
  if(!Array.isArray(state.clasesPendientes)) state.clasesPendientes = [];
  state.clasesPendientes.push({
    id: Date.now()+'-'+Math.random(),
    materiaKey: materiaKey,
    temaValue: (temaValue===undefined ? null : temaValue),
    temaLabel: temaLabel || '',
    useExtra: !!useExtra,
    nota: '',
    disponibleDesde: null
  });
  renderClasesPendientes();
}
// --- Sincronización automática: pestaña Calendario de clases → pestaña Clases ---
// Ya no hay nada que "sincronizar" de verdad: la pestaña Clases se calcula entera a partir
// de este mismo calendario cada vez que se pinta (ver computeClasesDesdeCalendario). Estas
// funciones se mantienen porque las llaman varios sitios, pero ahora se limitan a tirar la
// caché del cálculo y repintar, que es lo único que hace falta para que se vea al instante.
function refrescarPestanaClases(){
  invalidarClasesDerivadas();
  renderClasesConocimientos();
  renderClasesIngles();
  renderClasesPsico();
  renderClasesOrtoGram();
  renderClasesSeminarios();
}
function ensureClasesSyncPendiente(){ if(!Array.isArray(state.clasesSyncPendiente)) state.clasesSyncPendiente = []; return state.clasesSyncPendiente; }
function marcarSiguienteVueltaClase(){ return -1; }        // (obsoleta: ya no se marca nada a mano)
function anadirClaseOrtoGramAuto(){ return null; }          // (obsoleta: se lee del calendario)
function encolarSincronizacionClase(){ return null; }       // (obsoleta: ya no hace falta cola)
function cancelarSincronizacionClasePendiente(){ }          // (obsoleta)
function sincronizarProgresoClase(){ refrescarPestanaClases(); return null; }
function deshacerSincronizacionProgreso(){ refrescarPestanaClases(); }
// Antes esto vaciaba una cola de clases "a día vencido". Ahora basta con detectar que ha
// cambiado el día (la app puede quedarse abierta y cruzar la medianoche) para repintar: las
// clases de ayer pasan solas de "programadas ◔" a "vistas ✓" sin tocar nada.
let _ultimoDiaClases = null;
function procesarSincronizacionesClaseVencidas(){
  const hoy = hoyLocalISO();
  if(_ultimoDiaClases === hoy) return;
  _ultimoDiaClases = hoy;
  invalidarClasesDerivadas();
}
/* ===================== MOVER UNA CLASE DE DÍA (sin borrarla ni volver a ponerla) =====================
   Una «clase» se identifica por su materia + valor (p. ej. conocimientos 5, ingles 3, psico idx, orto 'nombre',
   seminario por posición). Mover = quitarla del día de origen y ponerla en el de destino llevándose también su
   marca de «parte suelta» y su comentario (la línea [Materia — Tema] de las notas). NO pasa por «pendientes».
   Se puede hacer: arrastrando la pastilla a otro día (rejilla) o con el botón ↔ de cada clase en la ficha del día. */
function etiquetasNotaClase(cat, v){
  if(cat === 'conocimientos') return ['Conocimientos', 'Tema '+v];
  if(cat === 'ingles') return ['Inglés', 'Lesson '+v];
  if(cat === 'psico') return ['Psicotécnicos', PSICO_ITEMS[v]];
  if(cat === 'psicoExtra') return ['Psicotécnicos', v];
  if(cat === 'orto') return ['Ortografía y gramática', v];
  return null;
}
// Quita de las notas y devuelve (o '') la línea de comentario asociada a una clase.
function extraerNotaClase(entry, materiaLabel, temaLabel){
  if(!entry.nota) return '';
  const etiquetas = (materiaLabel==='Ortografía y gramática') ? [materiaLabel, 'Ortografía', 'Gramática'] : [materiaLabel];
  const tags = etiquetas.map(l=> '['+l + (temaLabel ? (' — '+temaLabel) : '') + ']');
  const lines = entry.nota.split('\n');
  let hallada = '';
  const resto = lines.filter(line=>{
    if(!hallada && tags.some(tag=> line.indexOf(tag)===0)){ hallada = line; return false; }
    return true;
  });
  entry.nota = resto.join('\n');
  return hallada;
}
function moverClases(fromMk, fromD, toMk, toD, items){
  if(!Array.isArray(items) || !items.length) return null;
  if(fromMk === toMk && fromD === toD) return null;
  if(!state.months[toMk]){ showToast('Ese mes aún no está en tu calendario: añádelo primero.'); return null; }
  const src = ensureClaseCalDay(fromMk, fromD);
  const dst = ensureClaseCalDay(toMk, toD);
  let movidas = 0, repetidas = 0;
  // Los seminarios se localizan por posición: se procesan de mayor a menor para no descolocar índices.
  const ordenados = items.slice().sort((a,b)=> (b.index||0) - (a.index||0));
  ordenados.forEach(it=>{
    const cat = it.cat;
    let valor = it.value;
    if(cat === 'seminarios'){
      if(!Array.isArray(src.seminarios) || !src.seminarios[it.index]) return;
      dst.seminarios.push(src.seminarios.splice(it.index,1)[0]); movidas++; return;
    }
    const arr = src[cat]; if(!Array.isArray(arr)) return;
    const i = arr.indexOf(valor); if(i === -1) return;
    arr.splice(i,1);
    // comentario y «parte suelta» viajan con la clase
    const et = etiquetasNotaClase(cat, valor);
    if(et){
      const linea = extraerNotaClase(src, et[0], et[1]);
      if(linea) dst.nota = dst.nota ? dst.nota+'\n'+linea : linea;
    }
    if(cat === 'conocimientos' || cat === 'ingles' || cat === 'psico'){
      const k = claseParcialKey(cat, valor);
      const pi = src.parciales.indexOf(k);
      if(pi > -1){ src.parciales.splice(pi,1); if(dst.parciales.indexOf(k) === -1) dst.parciales.push(k); }
    }
    const numerica = (cat === 'conocimientos' || cat === 'ingles' || cat === 'psico');
    if(numerica && dst[cat].indexOf(valor) > -1){ repetidas++; return; }   // ya estaba ese día: no se duplica
    dst[cat].push(valor); movidas++;
  });
  scheduleSave();
  renderClaseCalendar();
  showToast(repetidas && !movidas ? 'Esa clase ya estaba el '+fechaCortaBq(toMk+'-'+pad2(toD))
    : 'Clase movida al '+fechaCortaBq(toMk+'-'+pad2(toD)));
  return {movidas, repetidas};
}
// Rejilla: arrastrar una pastilla a otro día (ordenador / tablet con ratón o lápiz).
function activarArrastreClases(cell, pillsHost, d){
  const mk = currentMonthKey;
  pillsHost.querySelectorAll('.cclase-pill[data-mv]').forEach(p=>{
    p.addEventListener('dragstart', e=>{
      let items = [];
      try{ items = JSON.parse(decodeURIComponent(p.getAttribute('data-mv'))); }catch(_){}
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', 'clasemv:'+JSON.stringify({mk, d, items}));
      p.classList.add('dragging');
    });
    p.addEventListener('dragend', ()=>{
      p.classList.remove('dragging');
      document.querySelectorAll('.cclase-drop').forEach(c=> c.classList.remove('cclase-drop'));
    });
  });
  cell.addEventListener('dragover', e=>{
    if(e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'text/plain') > -1){
      e.preventDefault(); e.dataTransfer.dropEffect = 'move'; cell.classList.add('cclase-drop');
    }
  });
  cell.addEventListener('dragleave', e=>{ if(!cell.contains(e.relatedTarget)) cell.classList.remove('cclase-drop'); });
  cell.addEventListener('drop', e=>{
    e.preventDefault(); cell.classList.remove('cclase-drop');
    const raw = (e.dataTransfer && e.dataTransfer.getData('text/plain')) || '';
    if(raw.indexOf('clasemv:') !== 0) return;
    let p; try{ p = JSON.parse(raw.slice(8)); }catch(_){ return; }
    moverClases(p.mk, p.d, mk, d, p.items);
  });
}
// Ficha del día: panel «Mover a…» con fecha (y ◀ ▶ para ±1 día) bajo la fila de la clase.
function abrirPanelMoverClase(pill, items, texto, mk, d, alTerminar){
  const previo = document.getElementById('claseMovePanel'); if(previo) previo.remove();
  const row = pill.closest('.clase-preview-row') || pill.parentNode;
  const panel = document.createElement('div'); panel.id = 'claseMovePanel'; panel.className = 'clase-move-panel';
  const t = document.createElement('div'); t.className = 'clase-move-title'; t.textContent = 'Mover «'+texto+'» a otro día';
  panel.appendChild(t);
  const ctrl = document.createElement('div'); ctrl.className = 'clase-move-ctrl';
  const inp = document.createElement('input'); inp.type = 'date'; inp.value = mk+'-'+pad2(d);
  inp.setAttribute('aria-label', 'Día de destino');
  const mover = (delta)=>{
    const p = (inp.value || mk+'-'+pad2(d)).split('-').map(Number);
    const dt = new Date(p[0], p[1]-1, p[2]+delta);
    inp.value = dt.getFullYear()+'-'+pad2(dt.getMonth()+1)+'-'+pad2(dt.getDate());
  };
  const prev = document.createElement('button'); prev.type = 'button'; prev.className = 'btn ghost small'; prev.textContent = '◀ −1 día'; prev.onclick = ()=> mover(-1);
  const next = document.createElement('button'); next.type = 'button'; next.className = 'btn ghost small'; next.textContent = '+1 día ▶'; next.onclick = ()=> mover(1);
  ctrl.appendChild(prev); ctrl.appendChild(inp); ctrl.appendChild(next);
  panel.appendChild(ctrl);
  const btns = document.createElement('div'); btns.className = 'clase-move-btns';
  const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'btn small'; ok.textContent = '✓ Mover';
  ok.onclick = ()=>{
    const v = inp.value;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(v)){ showToast('Elige un día'); return; }
    if(v === mk+'-'+pad2(d)){ showToast('Elige un día distinto'); return; }
    const r = moverClases(mk, d, v.slice(0,7), Number(v.slice(8)), items);
    if(r) alTerminar();
  };
  const no = document.createElement('button'); no.type = 'button'; no.className = 'btn ghost small'; no.textContent = 'Cancelar'; no.onclick = ()=> panel.remove();
  btns.appendChild(ok); btns.appendChild(no); panel.appendChild(btns);
  row.parentNode.insertBefore(panel, row.nextSibling);
}
function renderClaseDayPreview(entry, d, jsDow){
  const body = document.getElementById('claseDayModalBody');
  body.innerHTML = '';
  // El test de arrastre también va aquí, lo primero del día (mismo bloque que en la ficha del calendario de estudio).
  try{ addArrastreTestRow(body, currentMonthKey+'-'+pad2(d)); }catch(e){ console.error('Arrastre en clases', e); }
  const wrap = document.createElement('div'); wrap.className = 'clase-preview';

  const addRow = (label, buildFn)=>{
    const row = document.createElement('div'); row.className = 'clase-preview-row';
    { const cp = {'Conocimientos':'con','Inglés':'ing','Psicotécnicos':'psi','Ortografía y gramática':'orto','Seminario':'sem','Notas':'nota'}[label]; if(cp) row.classList.add('cp-'+cp); }
    const lbl = document.createElement('div'); lbl.className='clase-preview-label'; lbl.textContent = label;
    row.appendChild(lbl);
    const val = document.createElement('div'); val.className='clase-preview-value';
    buildFn(val);
    row.appendChild(val);
    wrap.appendChild(row);
  };
  // Cada pastilla lleva su propia "×" para quitar esa clase suelta sin tener que entrar
  // en el formulario completo: se guarda al momento y se refresca la vista.
  const buildPill = (cls, text, onRemove, mv)=>{
    const pill = document.createElement('span'); pill.className = 'cclase-pill p-'+cls;
    pill.appendChild(document.createTextNode(text));
    if(mv){
      const mb = document.createElement('button');
      mb.type='button'; mb.className='cclase-pill-del cclase-pill-mv'; mb.textContent='↔';
      mb.title = 'Mover esta clase a otro día'; mb.setAttribute('aria-label','Mover '+text+' a otro día');
      mb.onclick = (e)=>{
        e.stopPropagation();
        abrirPanelMoverClase(pill, mv, text, currentMonthKey, d, ()=>{ renderClaseDayPreview(entry, d, jsDow); });
      };
      pill.appendChild(mb);
    }
    if(onRemove){
      const del = document.createElement('button');
      del.type='button'; del.className='cclase-pill-del'; del.textContent='×';
      del.title = 'Quitar esta clase'; del.setAttribute('aria-label','Quitar '+text);
      del.onclick = (e)=>{
        e.stopPropagation();
        onRemove();
        scheduleSave();
        renderClaseCalendar();
        renderClaseDayPreview(entry, d, jsDow);
      };
      pill.appendChild(del);
    }
    return pill;
  };
  const fillRow = (val, items)=>{
    if(!items || !items.length){
      const empty = document.createElement('span'); empty.className='cclase-empty'; empty.textContent='Sin clase';
      val.appendChild(empty);
      return;
    }
    items.forEach(it=> val.appendChild(buildPill(it.cls, it.text, it.onRemove, it.mv)));
  };

  addRow('Conocimientos', (val)=> fillRow(val, (entry.conocimientos||[]).slice().sort((a,b)=>a-b).map(t=>({
    cls:'con', text:'Tema '+t, mv:[{cat:'conocimientos', value:t}],
    onRemove: ()=>{ const i = entry.conocimientos.indexOf(t); if(i>-1) entry.conocimientos.splice(i,1); quitarClaseParcial(entry,'conocimientos',t); removeClaseNotaTag(entry, 'Conocimientos', 'Tema '+t); cancelarSincronizacionClasePendiente('conocimientos', t, null, currentMonthKey+'-'+pad2(d)); devolverClaseAPendientes('conocimientos', t, 'Tema '+t, false); }
  }))));
  addRow('Inglés', (val)=> fillRow(val, (entry.ingles||[]).slice().sort((a,b)=>a-b).map(l=>({
    cls:'ing', text:'Lesson '+l, mv:[{cat:'ingles', value:l}],
    onRemove: ()=>{ const i = entry.ingles.indexOf(l); if(i>-1) entry.ingles.splice(i,1); quitarClaseParcial(entry,'ingles',l); removeClaseNotaTag(entry, 'Inglés', 'Lesson '+l); cancelarSincronizacionClasePendiente('ingles', l, null, currentMonthKey+'-'+pad2(d)); devolverClaseAPendientes('ingles', l, 'Lesson '+l, false); }
  }))));
  addRow('Psicotécnicos', (val)=>{
    const psicoItems = [
      ...(entry.psico||[]).slice().sort((a,b)=>a-b).map(idx=>({
        cls:'psi', text:PSICO_ITEMS[idx], mv:[{cat:'psico', value:idx}],
        onRemove: ()=>{ const i = entry.psico.indexOf(idx); if(i>-1) entry.psico.splice(i,1); quitarClaseParcial(entry,'psico',idx); removeClaseNotaTag(entry, 'Psicotécnicos', PSICO_ITEMS[idx]); cancelarSincronizacionClasePendiente('psico', idx, null, currentMonthKey+'-'+pad2(d)); devolverClaseAPendientes('psico', idx, PSICO_ITEMS[idx], false); }
      })),
      ...(entry.psicoExtra||[]).map((n,i)=>({n,i})).filter(o=>o.n && o.n.trim()).map(o=>({
        cls:'psi', text:o.n, mv:[{cat:'psicoExtra', value:o.n}],
        onRemove: ()=>{ entry.psicoExtra.splice(o.i,1); removeClaseNotaTag(entry, 'Psicotécnicos', o.n); devolverClaseAPendientes('psico', null, o.n, true); }
      }))
    ];
    fillRow(val, psicoItems);
  });
  addRow('Ortografía y gramática', (val)=> fillRow(val, (entry.orto||[]).map((n,i)=>({
    cls:'orto', text: n && n.trim() ? n : 'Clase '+(i+1), mv:[{cat:'orto', value:n}],
    onRemove: ()=>{ const tag = n; entry.orto.splice(i,1); removeClaseNotaTag(entry, 'Ortografía y gramática', tag); cancelarSincronizacionClasePendiente('orto', null, n || '', currentMonthKey+'-'+pad2(d)); devolverClaseAPendientes('orto', n || '', n || '', false); }
  }))));
  addRow('Seminario', (val)=>{
    const sems = Array.isArray(entry.seminarios) ? entry.seminarios : [];
    fillRow(val, sems.map((sm,i)=>({
      cls:'sem', text: (sm.titulo && sm.titulo.trim()) ? sm.titulo.trim() : 'Seminario', mv:[{cat:'seminarios', index:i}],
      onRemove: ()=>{ const q = entry.seminarios.splice(i,1)[0]; devolverSeminarioAPendientes(q); }
    })));
    sems.forEach(sm=>{
      if(sm.notas && sm.notas.trim()){
        const n = document.createElement('div'); n.className='clase-preview-nota'; n.style.marginTop='4px';
        n.textContent = '📝 '+((sm.titulo && sm.titulo.trim()) ? sm.titulo.trim()+': ' : '')+sm.notas.trim();
        val.appendChild(n);
      }
    });
  });
  addRow('Notas', (val)=>{
    if(entry.nota && entry.nota.trim()){
      const notaSpan = document.createElement('span'); notaSpan.className='clase-preview-nota';
      entry.nota.split('\n').forEach((line,i)=>{
        if(i>0) notaSpan.appendChild(document.createElement('br'));
        notaSpan.appendChild(document.createTextNode(line));
      });
      val.appendChild(notaSpan);
    } else {
      const empty = document.createElement('span'); empty.className='cclase-empty'; empty.textContent='Sin notas';
      val.appendChild(empty);
    }
  });

  body.appendChild(wrap);

  const editBtn = document.createElement('button');
  editBtn.type = 'button'; editBtn.className = 'btn clase-preview-edit-btn';
  editBtn.textContent = '✎ Editar';
  editBtn.onclick = ()=> renderClaseDayQuiz(entry, d, jsDow);
  body.appendChild(editBtn);
}
// Modo quiz: formulario guiado paso a paso para añadir clases al día ("¿Has visto una
// clase? → ¿De qué materia? → ¿De qué tema? → ¿Comentario?"), pudiendo repetirlo para
// añadir varias clases seguidas sin salir del modal. Usa los mismos campos que ya existía
// (entry.conocimientos, entry.ingles, entry.psico, entry.psicoExtra, entry.orto, entry.gram,
// entry.nota), así que es compatible con todo lo que ya había guardado. El formulario
// completo de siempre (con chips para quitar clases una a una) sigue disponible desde el
// enlace "Prefiero el formulario completo".
function renderClaseDayQuiz(entry, d, jsDow){
  const body = document.getElementById('claseDayModalBody');

  const MATERIAS = getClaseMateriasDef();

  const sel = {materia:null, temaValue:null, temaLabel:null, useExtra:false, pendienteId:null, nota:null, completaTema:null};
  let addedCount = 0;
  let lastAdd = null;

  function clearBody(){ body.innerHTML = ''; }

  function addBackBtn(wrap, label, fn){
    const back = document.createElement('button');
    back.type='button'; back.className='clase-quiz-back'; back.textContent = label || '← Atrás';
    back.onclick = fn;
    wrap.appendChild(back);
  }
  function addFormLink(wrap){
    const link = document.createElement('button');
    link.type='button'; link.className='clase-quiz-formlink';
    link.textContent = 'Prefiero el formulario completo (editar o quitar clases) →';
    link.onclick = ()=> renderClaseDayEdit(entry, d, jsDow);
    wrap.appendChild(link);
  }
  // Solo tiene sentido preguntar "¿completas el tema?" para materias con temas numerados
  // (Conocimientos, Inglés, Psicotécnicos de la lista): Ortografía/Gramática no tienen
  // "vueltas" (cada clase es su propia entrada) y el psico "fuera de lista" tampoco.
  function shouldPreguntarCompleta(){
    return !!(sel.materia && sel.materia.kind!=='text' && !sel.useExtra);
  }
  // Paso: si el tema puede necesitar varias clases (partes) para cubrirse entero,
  // preguntamos si con esta clase ya queda completo (y entonces se marca la vuelta
  // correspondiente en la pestaña Clases) o si aún quedan más partes pendientes de este
  // mismo tema (y entonces no se toca ninguna vuelta todavía). Para materias sin este
  // concepto (Ortografía, Gramática, psico fuera de lista) se salta directo al comentario.
  function stepCompletaTema(){
    if(!shouldPreguntarCompleta()){ stepComentario(); return; }
    clearBody();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const eyebrow = document.createElement('div'); eyebrow.className='clase-quiz-eyebrow';
    eyebrow.textContent = sel.materia.label + (sel.temaLabel ? (' — '+sel.temaLabel) : '');
    wrap.appendChild(eyebrow);
    const q = document.createElement('div'); q.className='clase-quiz-question';
    q.textContent = '¿Con esta clase completas «'+sel.temaLabel+'», o quedan más partes pendientes de este mismo tema?';
    wrap.appendChild(q);
    const opts = document.createElement('div'); opts.className='clase-quiz-options';
    const yesBtn = document.createElement('button'); yesBtn.type='button'; yesBtn.className='clase-quiz-opt'; yesBtn.textContent='Sí, ya está completo';
    yesBtn.onclick = ()=>{ sel.completaTema = true; stepComentario(); };
    const noBtn = document.createElement('button'); noBtn.type='button'; noBtn.className='clase-quiz-opt'; noBtn.textContent='No, quedan más partes';
    noBtn.onclick = ()=>{ sel.completaTema = false; stepComentario(); };
    opts.appendChild(yesBtn); opts.appendChild(noBtn);
    wrap.appendChild(opts);
    addBackBtn(wrap, '← Atrás', ()=> sel.pendienteId ? stepPendiente() : stepTema());
    body.appendChild(wrap);
  }

  function stepVisto(isFirst){
    clearBody();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    if(addedCount>0){
      const prog = document.createElement('div'); prog.className='clase-quiz-progress';
      prog.textContent = addedCount===1 ? 'Ya has añadido 1 clase en esta sesión.' : 'Ya has añadido '+addedCount+' clases en esta sesión.';
      wrap.appendChild(prog);
    }
    const q = document.createElement('div'); q.className='clase-quiz-question';
    q.textContent = isFirst ? '¿Has visto una clase?' : '¿Has visto otra clase?';
    wrap.appendChild(q);
    const opts = document.createElement('div'); opts.className='clase-quiz-options';
    const yesBtn = document.createElement('button'); yesBtn.type='button'; yesBtn.className='clase-quiz-opt'; yesBtn.textContent='Sí';
    yesBtn.onclick = ()=> ((state.clasesPendientes||[]).length ? stepOrigen() : stepMateria());
    const noBtn = document.createElement('button'); noBtn.type='button'; noBtn.className='clase-quiz-opt';
    noBtn.textContent = isFirst ? 'No' : 'No, he terminado';
    noBtn.onclick = ()=> renderClaseDayPreview(entry, d, jsDow);
    opts.appendChild(yesBtn); opts.appendChild(noBtn);
    wrap.appendChild(opts);
    if(isFirst) addFormLink(wrap);
    body.appendChild(wrap);
  }

  function stepMateria(){
    clearBody();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const eyebrow = document.createElement('div'); eyebrow.className='clase-quiz-eyebrow'; eyebrow.textContent='Has visto una clase';
    wrap.appendChild(eyebrow);
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿De qué materia?';
    wrap.appendChild(q);
    const opts = document.createElement('div'); opts.className='clase-quiz-options';
    MATERIAS.forEach(mat=>{
      const b = document.createElement('button'); b.type='button'; b.className='clase-quiz-opt'; b.textContent=mat.label;
      b.onclick = ()=>{ sel.materia=mat; sel.temaValue=null; sel.temaLabel=null; sel.useExtra=false; sel.pendienteId=null; sel.nota=null; sel.completaTema=null; stepTema(); };
      opts.appendChild(b);
    });
    const semBtn = document.createElement('button'); semBtn.type='button'; semBtn.className='clase-quiz-opt'; semBtn.textContent='Seminario';
    semBtn.onclick = ()=> stepSeminario();
    opts.appendChild(semBtn);
    wrap.appendChild(opts);
    addBackBtn(wrap, '← Atrás', ()=> ((state.clasesPendientes||[]).length ? stepOrigen() : stepVisto(addedCount===0)));
    body.appendChild(wrap);
  }

  // Seminario: no tiene temas fijos (puede ser de cualquier cosa), así que se pide de qué
  // trata y se dejan notas. No toca las vueltas de la pestaña Clases ni el tablón de pendientes.
  function stepSeminario(){
    clearBody();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const eyebrow = document.createElement('div'); eyebrow.className='clase-quiz-eyebrow'; eyebrow.textContent='Seminario';
    wrap.appendChild(eyebrow);
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿De qué trata el seminario?';
    wrap.appendChild(q);
    const inp = document.createElement('input'); inp.type='text'; inp.placeholder='Tema del seminario (opcional)';
    wrap.appendChild(inp);
    const ta = document.createElement('textarea'); ta.className='note-inline'; ta.style.marginTop='8px';
    ta.placeholder='Notas del seminario… (opcional)';
    wrap.appendChild(ta);
    const saveBtn = document.createElement('button'); saveBtn.type='button'; saveBtn.className='btn'; saveBtn.style.marginTop='10px';
    saveBtn.textContent='Guardar seminario';
    saveBtn.onclick = ()=>{
      if(!Array.isArray(entry.seminarios)) entry.seminarios = [];
      entry.seminarios.push({titulo:inp.value.trim(), notas:ta.value.trim()});
      addedCount++;
      scheduleSave(); renderClaseCalendar();
      stepVisto(false);
    };
    wrap.appendChild(saveBtn);
    addBackBtn(wrap, '← Atrás', stepMateria);
    body.appendChild(wrap);
    inp.focus();
  }

  // Paso previo, solo si hay algo en el tablón de pendientes: preguntar si la clase vista
  // es una de las que ya tenías apuntadas de antemano o una completamente nueva.
  function stepOrigen(){
    clearBody();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const eyebrow = document.createElement('div'); eyebrow.className='clase-quiz-eyebrow'; eyebrow.textContent='Has visto una clase';
    wrap.appendChild(eyebrow);
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿Es una de las clases pendientes que ya tenías apuntadas, o una nueva?';
    wrap.appendChild(q);
    const opts = document.createElement('div'); opts.className='clase-quiz-options';
    const pendBtn = document.createElement('button'); pendBtn.type='button'; pendBtn.className='clase-quiz-opt'; pendBtn.textContent='De las pendientes';
    pendBtn.onclick = ()=> stepPendiente();
    const newBtn = document.createElement('button'); newBtn.type='button'; newBtn.className='clase-quiz-opt'; newBtn.textContent='Nueva';
    newBtn.onclick = ()=> stepMateria();
    opts.appendChild(pendBtn); opts.appendChild(newBtn);
    wrap.appendChild(opts);
    addBackBtn(wrap, '← Atrás', ()=> stepVisto(addedCount===0));
    body.appendChild(wrap);
  }

  // Un seminario pendiente se coloca directamente en este día (con su título y sus notas).
  function guardarSeminarioPendiente(p){
    if(!Array.isArray(entry.seminarios)) entry.seminarios = [];
    const sm = {titulo:p.temaLabel||'', notas:p.nota||''};
    const notaBefore = entry.nota;
    entry.seminarios.push(sm);
    let removedPendiente = null;
    const pi = state.clasesPendientes.findIndex(x=>x.id===p.id);
    if(pi>-1){ removedPendiente = state.clasesPendientes.splice(pi,1)[0]; }
    sel.materia = SEMINARIO_DEF; sel.temaLabel = sm.titulo; sel.temaValue = null; sel.useExtra = false;
    addedCount++;
    lastAdd = {arrKey:'seminarios', value:sm, notaBefore, materiaLabel:'Seminario', temaLabel:sm.titulo, removedPendiente, syncInfo:null};
    scheduleSave(); renderClaseCalendar(); renderClasesPendientes();
    stepConfirm();
  }

  // Lista las clases del tablón de pendientes para elegir una. Las que tengan una fecha de
  // "disponible a partir de" posterior a este día del calendario salen deshabilitadas, con
  // la fecha a partir de la cual se podrán usar.
  function stepPendiente(){
    clearBody();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const eyebrow = document.createElement('div'); eyebrow.className='clase-quiz-eyebrow'; eyebrow.textContent='Clases pendientes';
    wrap.appendChild(eyebrow);
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿Cuál de las pendientes has visto?';
    wrap.appendChild(q);

    const dayKeyStr = currentMonthKey+'-'+pad2(d);
    const pendList = (state.clasesPendientes||[]);

    if(!pendList.length){
      const info = document.createElement('div'); info.className='clase-multi-empty';
      info.textContent = 'Ya no te queda ninguna clase pendiente apuntada.';
      wrap.appendChild(info);
    } else {
      // Agrupadas por materia, igual que en el tablón de la pestaña Clases, para
      // encontrarlas rápido cuando hay muchas apuntadas.
      const porMateria = new Map();
      pendList.forEach(p=>{
        if(!porMateria.has(p.materiaKey)) porMateria.set(p.materiaKey, []);
        porMateria.get(p.materiaKey).push(p);
      });
      MATERIAS.concat([SEMINARIO_DEF]).filter(mat=> porMateria.has(mat.key)).forEach(mat=>{
        const group = porMateria.get(mat.key).sort((a,b)=> (a.disponibleDesde||'').localeCompare(b.disponibleDesde||''));
        const groupTitle = document.createElement('div'); groupTitle.className='sub';
        groupTitle.style.color = 'var(--amber)'; groupTitle.style.margin = '10px 0 4px';
        groupTitle.textContent = mat.label;
        wrap.appendChild(groupTitle);
        const opts = document.createElement('div'); opts.className='clase-quiz-options';
        group.forEach(p=>{
          const isBlocked = !!(p.disponibleDesde && p.disponibleDesde > dayKeyStr);
          const b = document.createElement('button'); b.type='button'; b.className='clase-quiz-opt';
          b.textContent = p.temaLabel + (isBlocked ? ' (disponible desde '+formatFechaEs(p.disponibleDesde)+')' : '');
          if(isBlocked){
            b.disabled = true;
            b.title = 'Esta clase estará disponible a partir del '+formatFechaEs(p.disponibleDesde);
          } else {
            b.onclick = ()=>{
              if(mat.key==='seminario'){ guardarSeminarioPendiente(p); return; }
              sel.materia = mat;
              sel.temaValue = p.temaValue;
              sel.temaLabel = p.temaLabel;
              sel.useExtra = p.useExtra;
              sel.pendienteId = p.id;
              sel.nota = p.nota || '';
              // Si en el tablón ya dijiste si cierra el tema o es una parte, no se vuelve a preguntar.
              if(typeof p.completaTema === 'boolean' && shouldPreguntarCompleta()){ sel.completaTema = p.completaTema; stepComentario(); }
              else { sel.completaTema = null; stepCompletaTema(); }
            };
          }
          opts.appendChild(b);
        });
        wrap.appendChild(opts);
      });
    }
    addBackBtn(wrap, '← Atrás', stepOrigen);
    body.appendChild(wrap);
  }

  function stepTema(){
    clearBody();
    const mat = sel.materia;
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const eyebrow = document.createElement('div'); eyebrow.className='clase-quiz-eyebrow'; eyebrow.textContent=mat.label;
    wrap.appendChild(eyebrow);
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿De qué tema?';
    wrap.appendChild(q);

    if(mat.kind==='text'){
      const inp = document.createElement('input'); inp.type='text'; inp.className='clase-quiz-text-input';
      inp.placeholder = 'Escribe el tema (opcional)';
      wrap.appendChild(inp);
      const nextBtn = document.createElement('button'); nextBtn.type='button'; nextBtn.className='btn'; nextBtn.style.marginTop='4px';
      nextBtn.textContent='Continuar';
      nextBtn.onclick = ()=>{ sel.temaValue = inp.value.trim(); sel.temaLabel = inp.value.trim(); sel.pendienteId = null; stepCompletaTema(); };
      wrap.appendChild(nextBtn);
    } else {
      const already = Array.isArray(entry[mat.arrKey]) ? entry[mat.arrKey] : [];
      const available = mat.options.filter(o=>!already.includes(o.value));
      if(available.length){
        const selEl = document.createElement('select'); selEl.className='clase-quiz-select';
        selEl.setAttribute('aria-label','Elegir tema de '+mat.label);
        selEl.appendChild(new Option('Elegir…',''));
        available.forEach(o=> selEl.appendChild(new Option(o.label, o.value)));
        wrap.appendChild(selEl);
        const nextBtn = document.createElement('button'); nextBtn.type='button'; nextBtn.className='btn'; nextBtn.style.marginTop='10px';
        nextBtn.textContent='Continuar'; nextBtn.disabled = true;
        selEl.onchange = ()=>{ nextBtn.disabled = (selEl.value===''); };
        nextBtn.onclick = ()=>{
          if(selEl.value==='') return;
          const opt = available.find(o=>String(o.value)===String(selEl.value));
          sel.temaValue = opt.value; sel.temaLabel = opt.label; sel.useExtra=false; sel.pendienteId=null;
          stepCompletaTema();
        };
        wrap.appendChild(nextBtn);
      } else {
        const info = document.createElement('div'); info.className='clase-multi-empty';
        info.textContent = 'Ya has añadido todos los temas de la lista.';
        wrap.appendChild(info);
      }
      if(mat.kind==='select-or-text'){
        const or = document.createElement('div'); or.className='clase-quiz-or'; or.textContent='O si no está en la lista, escríbelo:';
        wrap.appendChild(or);
        const inp = document.createElement('input'); inp.type='text'; inp.className='clase-quiz-text-input';
        inp.placeholder='Escribe el tema';
        wrap.appendChild(inp);
        const writeBtn = document.createElement('button'); writeBtn.type='button'; writeBtn.className='btn ghost'; writeBtn.style.marginTop='10px';
        writeBtn.textContent='Continuar con esto';
        writeBtn.onclick = ()=>{
          if(!inp.value.trim()) return;
          sel.temaValue = null; sel.temaLabel = inp.value.trim(); sel.useExtra = true; sel.pendienteId = null;
          stepCompletaTema();
        };
        wrap.appendChild(writeBtn);
      }
    }
    addBackBtn(wrap, '← Atrás', stepMateria);
    body.appendChild(wrap);
  }

  function stepComentario(){
    clearBody();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const eyebrow = document.createElement('div'); eyebrow.className='clase-quiz-eyebrow';
    eyebrow.textContent = sel.materia.label + (sel.temaLabel ? (' — '+sel.temaLabel) : '');
    wrap.appendChild(eyebrow);
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿Tienes algún comentario sobre la clase?';
    wrap.appendChild(q);
    const ta = document.createElement('textarea'); ta.className='note-inline';
    ta.placeholder = 'Dudas, deberes, lo que quieras recordar… (opcional)';
    ta.value = sel.nota || '';
    wrap.appendChild(ta);
    const saveBtn = document.createElement('button'); saveBtn.type='button'; saveBtn.className='btn'; saveBtn.style.marginTop='10px';
    saveBtn.textContent = 'Guardar clase';
    saveBtn.onclick = ()=> guardarSeleccion(ta.value.trim());
    wrap.appendChild(saveBtn);
    addBackBtn(wrap, '← Atrás', ()=> shouldPreguntarCompleta() ? stepCompletaTema() : (sel.pendienteId ? stepPendiente() : stepTema()));
    body.appendChild(wrap);
  }

  function guardarSeleccion(comentario){
    const mat = sel.materia;
    const notaBefore = entry.nota;
    let usedArrKey, usedValue;
    if(mat.kind==='text'){
      if(!Array.isArray(entry[mat.arrKey])) entry[mat.arrKey] = [];
      usedArrKey = mat.arrKey; usedValue = sel.temaLabel || '';
      entry[usedArrKey].push(usedValue);
    } else if(mat.kind==='select-or-text' && sel.useExtra){
      if(!Array.isArray(entry[mat.extraArrKey])) entry[mat.extraArrKey] = [];
      usedArrKey = mat.extraArrKey; usedValue = sel.temaLabel;
      entry[usedArrKey].push(usedValue);
    } else {
      if(!Array.isArray(entry[mat.arrKey])) entry[mat.arrKey] = [];
      usedArrKey = mat.arrKey; usedValue = sel.temaValue;
      entry[usedArrKey].push(usedValue);
    }
    if(comentario){
      const tag = '['+mat.label + (sel.temaLabel ? (' — '+sel.temaLabel) : '') + ']';
      entry.nota = (entry.nota && entry.nota.trim()) ? (entry.nota+'\n'+tag+' '+comentario) : (tag+' '+comentario);
    }
    // Si has dicho que esta clase es solo una parte del tema (quedan más partes), lo
    // dejamos anotado en el propio día: así la pestaña Clases no da la vuelta por vista
    // hasta que registres la clase que cierra el tema.
    if(shouldPreguntarCompleta() && sel.completaTema === false){
      setClaseParcial(entry, mat.key, usedValue, true);
    } else if(shouldPreguntarCompleta()){
      setClaseParcial(entry, mat.key, usedValue, false);
    }
    // Mantiene la pestaña Clases al día automáticamente: siguiente vuelta libre para
    // Conocimientos/Inglés/Psicotécnicos, o entrada nueva para Ortografía/Gramática.
    const syncInfo = sincronizarProgresoClase(mat.key, sel.temaValue, sel.temaLabel, sel.useExtra, sel.completaTema, currentMonthKey+'-'+pad2(d));
    // Si la clase venía del tablón de pendientes, la quitamos de ahí: ya se ha "colocado"
    // en este día del calendario. Guardamos una copia por si luego se deshace el añadido.
    let removedPendiente = null;
    if(sel.pendienteId){
      const pi = state.clasesPendientes.findIndex(x=>x.id===sel.pendienteId);
      if(pi>-1){ removedPendiente = state.clasesPendientes[pi]; state.clasesPendientes.splice(pi,1); }
    }
    addedCount++;
    lastAdd = {arrKey:usedArrKey, value:usedValue, notaBefore, materiaLabel:mat.label, temaLabel:sel.temaLabel, removedPendiente, syncInfo};
    scheduleSave();
    renderClaseCalendar();
    renderClasesPendientes();
    stepConfirm();
  }

  // Deshace justo la última clase guardada (por si te has equivocado de tema o de
  // materia): quita el último valor añadido a su lista y devuelve la nota a como
  // estaba antes de este comentario. Si esa clase venía del tablón de pendientes,
  // la devuelve también al tablón.
  function deshacerUltima(){
    if(!lastAdd) return;
    const arr = entry[lastAdd.arrKey];
    if(Array.isArray(arr)){
      const i = arr.lastIndexOf(lastAdd.value);
      if(i>-1) arr.splice(i,1);
    }
    ['conocimientos','ingles','psico'].forEach(cat=> quitarClaseParcial(entry, cat, lastAdd.value));
    entry.nota = lastAdd.notaBefore;
    deshacerSincronizacionProgreso(lastAdd.syncInfo);
    if(lastAdd.removedPendiente){
      state.clasesPendientes.push(lastAdd.removedPendiente);
    }
    addedCount = Math.max(0, addedCount-1);
    lastAdd = null;
    scheduleSave();
    renderClaseCalendar();
    renderClasesPendientes();
    stepVisto(addedCount===0);
  }


  function stepConfirm(){
    clearBody();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';

    const confirmBox = document.createElement('div'); confirmBox.className='clase-quiz-confirm';
    const okQ = document.createElement('div'); okQ.className='clase-quiz-question'; okQ.textContent='✓ Clase añadida';
    confirmBox.appendChild(okQ);
    const detail = document.createElement('div'); detail.className='clase-quiz-progress';
    detail.textContent = sel.materia.label + (sel.temaLabel ? (' — '+sel.temaLabel) : '');
    confirmBox.appendChild(detail);
    const undoBtn = document.createElement('button');
    undoBtn.type='button'; undoBtn.className='clase-quiz-back'; undoBtn.style.marginTop='8px';
    undoBtn.textContent = '✕ Me he equivocado, deshacer';
    undoBtn.onclick = deshacerUltima;
    confirmBox.appendChild(undoBtn);
    wrap.appendChild(confirmBox);

    const prog = document.createElement('div'); prog.className='clase-quiz-progress';
    prog.textContent = addedCount===1 ? 'Ya has añadido 1 clase en esta sesión.' : 'Ya has añadido '+addedCount+' clases en esta sesión.';
    wrap.appendChild(prog);

    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿Has visto otra clase?';
    wrap.appendChild(q);
    const opts = document.createElement('div'); opts.className='clase-quiz-options';
    const yesBtn = document.createElement('button'); yesBtn.type='button'; yesBtn.className='clase-quiz-opt'; yesBtn.textContent='Sí, añadir otra';
    yesBtn.onclick = ()=> ((state.clasesPendientes||[]).length ? stepOrigen() : stepMateria());
    const noBtn = document.createElement('button'); noBtn.type='button'; noBtn.className='clase-quiz-opt'; noBtn.textContent='No, he terminado';
    noBtn.onclick = ()=> renderClaseDayPreview(entry, d, jsDow);
    opts.appendChild(yesBtn); opts.appendChild(noBtn);
    wrap.appendChild(opts);

    body.appendChild(wrap);
  }

  stepVisto(true);
}
// Formulario completo de edición: aquí es donde se pueden añadir todas las clases que
// hagan falta de cada materia (temas, lessons, pruebas, ortografía, gramática y notas).
function renderClaseDayEdit(entry, d, jsDow){
  const body = document.getElementById('claseDayModalBody');
  body.innerHTML = '';

  // Fila "de varias veces": una materia donde puedes marcar más de una unidad (tema,
  // lesson, prueba...) el mismo día. Un desplegable para elegir + botón "Añadir", y
  // debajo, una etiqueta (chip) por cada unidad ya añadida con una "×" para quitarla.
  function buildMultiRow(labelText, ariaBase, arrKey, optionsList, addLabel, materiaLabel, materiaKey){
    const row = document.createElement('div'); row.className='clase-multi-row';
    const lbl = document.createElement('label'); lbl.textContent = labelText; row.appendChild(lbl);
    const chips = document.createElement('div'); chips.className='clase-multi-chips';
    const addWrap = document.createElement('div'); addWrap.className='clase-multi-add';
    const sel = document.createElement('select');
    sel.setAttribute('aria-label','Añadir '+ariaBase);
    const addBtn = document.createElement('button');
    addBtn.type='button'; addBtn.textContent = addLabel || '+ Añadir';
    const repaint = ()=>{
      if(!Array.isArray(entry[arrKey])) entry[arrKey] = [];
      const vals = entry[arrKey].slice().sort((a,b)=>a-b);
      chips.innerHTML = '';
      if(!vals.length){
        const empty = document.createElement('span'); empty.className='clase-multi-empty'; empty.textContent = 'Nada añadido todavía.';
        chips.appendChild(empty);
      } else {
        vals.forEach(v=>{
          const opt = optionsList.find(o=>o.value===v);
          const chip = document.createElement('span'); chip.className='clase-multi-chip';
          chip.appendChild(document.createTextNode(opt ? opt.label : String(v)));
          const rm = document.createElement('button');
          rm.type='button'; rm.textContent='×'; rm.setAttribute('aria-label','Quitar '+(opt?opt.label:v));
          rm.onclick = ()=>{
            const i = entry[arrKey].indexOf(v);
            if(i>-1) entry[arrKey].splice(i,1);
            removeClaseNotaTag(entry, materiaLabel, opt ? opt.label : String(v));
            cancelarSincronizacionClasePendiente(materiaKey, v, null, currentMonthKey+'-'+pad2(d));
            devolverClaseAPendientes(materiaKey, v, opt ? opt.label : String(v), false);
            scheduleSave(); renderClaseCalendar();
            renderClaseDayEdit(entry, d, jsDow); // re-pinta también las notas, por si se ha quitado un comentario
          };
          chip.appendChild(rm);
          chips.appendChild(chip);
        });
      }
      sel.innerHTML = '';
      sel.appendChild(new Option('Elegir…',''));
      optionsList.forEach(o=>{ if(!entry[arrKey].includes(o.value)) sel.appendChild(new Option(o.label, o.value)); });
      addBtn.disabled = sel.options.length<=1;
    };
    addBtn.onclick = ()=>{
      if(sel.value===''){ return; }
      if(!Array.isArray(entry[arrKey])) entry[arrKey] = [];
      const v = Number(sel.value);
      entry[arrKey].push(v);
      const opt = optionsList.find(o=>o.value===v);
      const label = opt ? opt.label : String(v);
      // Un tema puede necesitar varias clases (partes) dentro de la misma vuelta, así
      // que preguntamos si esta ya lo completa antes de marcar la vuelta en Clases.
      const completa = confirm('¿Con esta clase completas «'+label+'», o quedan más partes pendientes de este mismo tema?\n\nAceptar = sí, ya está completo (se marca la vuelta en la pestaña Clases)\nCancelar = no, quedan más partes (no se marca nada todavía)');
      sincronizarProgresoClase(materiaKey, v, label, false, completa, currentMonthKey+'-'+pad2(d));
      scheduleSave(); repaint(); renderClaseCalendar();
    };
    addWrap.appendChild(sel); addWrap.appendChild(addBtn);
    repaint();
    row.appendChild(chips); row.appendChild(addWrap);
    return row;
  }

  // Fila "de nombres": una materia sin unidades numeradas (ortografía, gramática), donde
  // cada pulsación de "+ Añadir" crea una fila nueva con un cuadro de texto para escribir
  // cómo se llama esa clase (por ejemplo "Tema 3 - Acentuación").
  function buildNamedListRow(labelText, arrKey, placeholder, materiaLabel, materiaKey){
    const row = document.createElement('div'); row.className='clase-multi-row';
    const lbl = document.createElement('label'); lbl.textContent = labelText; row.appendChild(lbl);
    const list = document.createElement('div'); list.className='clase-named-list';
    const addWrap = document.createElement('div'); addWrap.className='clase-multi-add';
    const addBtn = document.createElement('button');
    addBtn.type='button'; addBtn.textContent = '+ Añadir';
    const repaint = ()=>{
      if(!Array.isArray(entry[arrKey])) entry[arrKey] = [];
      list.innerHTML = '';
      if(!entry[arrKey].length){
        const empty = document.createElement('span'); empty.className='clase-multi-empty'; empty.textContent = 'Ninguna todavía.';
        list.appendChild(empty);
      } else {
        entry[arrKey].forEach((nombre,i)=>{
          const item = document.createElement('div'); item.className='clase-named-item';
          const inp = document.createElement('input');
          inp.type='text'; inp.placeholder = placeholder; inp.value = nombre || '';
          inp.setAttribute('aria-label', labelText+' #'+(i+1));
          inp.oninput = ()=>{ entry[arrKey][i] = inp.value; scheduleSave(); };
          inp.onblur = ()=>{
            // Al terminar de escribir el nombre de una clase de Ortografía/Gramática aquí,
            // la copiamos también a la pestaña Clases (como harías a mano), pero solo una
            // vez por fila para no duplicarla si solo entras y sales del campo sin cambiar nada.
            if((arrKey==='orto' || arrKey==='gram') && inp.value.trim()){
              const syncedKey = arrKey+'_synced';
              if(!Array.isArray(entry[syncedKey])) entry[syncedKey] = [];
              if(!entry[syncedKey][i]){
                sincronizarProgresoClase(materiaKey, null, inp.value.trim(), false, true, currentMonthKey+'-'+pad2(d));
                entry[syncedKey][i] = true;
                scheduleSave();
              }
            }
            renderClaseCalendar();
          };
          const rm = document.createElement('button');
          rm.type='button'; rm.textContent='×'; rm.setAttribute('aria-label','Quitar esta clase');
          rm.onclick = ()=>{
            const isExtra = (arrKey==='psicoExtra');
            removeClaseNotaTag(entry, materiaLabel, entry[arrKey][i]);
            cancelarSincronizacionClasePendiente(materiaKey, null, entry[arrKey][i] || '', currentMonthKey+'-'+pad2(d));
            devolverClaseAPendientes(materiaKey, isExtra ? null : (entry[arrKey][i] || ''), entry[arrKey][i] || '', isExtra);
            entry[arrKey].splice(i,1);
            scheduleSave(); renderClaseCalendar();
            renderClaseDayEdit(entry, d, jsDow); // re-pinta también las notas, por si se ha quitado un comentario
          };
          item.appendChild(inp); item.appendChild(rm);
          list.appendChild(item);
        });
      }
    };
    addBtn.onclick = ()=>{
      if(!Array.isArray(entry[arrKey])) entry[arrKey] = [];
      entry[arrKey].push('');
      scheduleSave(); repaint(); renderClaseCalendar();
    };
    addWrap.appendChild(addBtn);
    repaint();
    row.appendChild(list); row.appendChild(addWrap);
    return row;
  }

  const conOptions = []; for(let i=1;i<=23;i++) conOptions.push({value:i, label:'Tema '+i});
  body.appendChild(buildMultiRow('Clase de conocimientos (temas 1–23)', 'tema de conocimientos', 'conocimientos', conOptions, null, 'Conocimientos', 'conocimientos'));

  const ingOptions = []; for(let i=1;i<=INGLES_TOTAL;i++) ingOptions.push({value:i, label:'Lesson '+i});
  body.appendChild(buildMultiRow('Clase de inglés (lesson 1–'+INGLES_TOTAL+')', 'lesson de inglés', 'ingles', ingOptions, null, 'Inglés', 'ingles'));

  const psiOptions = PSICO_ITEMS.map((name, idx)=>({value:idx, label:name}));
  body.appendChild(buildMultiRow('Clase de psicotécnicos ('+PSICO_ITEMS.length+' exámenes)', 'examen de psicotécnicos', 'psico', psiOptions, null, 'Psicotécnicos', 'psico'));
  body.appendChild(buildNamedListRow('Otra clase de psicotécnicos (fuera de la lista anterior)', 'psicoExtra', 'Nombre de la clase (opcional)', 'Psicotécnicos', 'psico'));

  body.appendChild(buildNamedListRow('Clase de ortografía y gramática', 'orto', 'Nombre de la clase (opcional)', 'Ortografía y gramática', 'orto'));

  // Seminarios: pueden ser de cualquier cosa, así que cada uno lleva su título y sus notas.
  {
    const row = document.createElement('div'); row.className='clase-multi-row';
    const lbl = document.createElement('label'); lbl.textContent = 'Seminario'; row.appendChild(lbl);
    const list = document.createElement('div'); list.className='clase-named-list';
    const addWrap = document.createElement('div'); addWrap.className='clase-multi-add';
    const addBtn = document.createElement('button'); addBtn.type='button'; addBtn.textContent='+ Añadir seminario';
    const repaintSem = ()=>{
      if(!Array.isArray(entry.seminarios)) entry.seminarios = [];
      list.innerHTML = '';
      if(!entry.seminarios.length){
        const empty = document.createElement('span'); empty.className='clase-multi-empty'; empty.textContent='Ninguno todavía.';
        list.appendChild(empty); return;
      }
      entry.seminarios.forEach((sm,i)=>{
        const item = document.createElement('div'); item.className='clase-sem-item';
        const top = document.createElement('div'); top.className='clase-named-item';
        const inp = document.createElement('input'); inp.type='text'; inp.placeholder='¿De qué trata el seminario?'; inp.value = sm.titulo||'';
        inp.setAttribute('aria-label','Título del seminario #'+(i+1));
        inp.oninput = ()=>{ sm.titulo = inp.value; scheduleSave(); };
        inp.onblur = ()=> renderClaseCalendar();
        const rm = document.createElement('button'); rm.type='button'; rm.textContent='×'; rm.setAttribute('aria-label','Quitar este seminario');
        rm.onclick = ()=>{ entry.seminarios.splice(i,1); scheduleSave(); repaintSem(); renderClaseCalendar(); };
        top.appendChild(inp); top.appendChild(rm);
        const ta = document.createElement('textarea'); ta.className='note-inline'; ta.placeholder='Notas del seminario…'; ta.value = sm.notas||'';
        ta.setAttribute('aria-label','Notas del seminario #'+(i+1));
        ta.oninput = ()=>{ sm.notas = ta.value; scheduleSave(); };
        item.appendChild(top); item.appendChild(ta);
        list.appendChild(item);
      });
    };
    addBtn.onclick = ()=>{ if(!Array.isArray(entry.seminarios)) entry.seminarios=[]; entry.seminarios.push({titulo:'', notas:''}); scheduleSave(); repaintSem(); renderClaseCalendar(); };
    addWrap.appendChild(addBtn);
    repaintSem();
    row.appendChild(list); row.appendChild(addWrap);
    body.appendChild(row);
  }

  const notaRow = document.createElement('div'); notaRow.className='clase-note-row';
  notaRow.innerHTML = '<label for="claseNotaTa">Notas del día</label>';
  const notaTa = document.createElement('textarea');
  notaTa.id = 'claseNotaTa'; notaTa.className='note-inline';
  notaTa.placeholder = 'Apuntes de la clase, dudas, deberes…';
  notaTa.value = entry.nota || '';
  notaTa.oninput = ()=>{ entry.nota = notaTa.value; scheduleSave(); };
  notaTa.onblur = ()=> renderClaseCalendar();
  notaRow.appendChild(notaTa);
  body.appendChild(notaRow);

  const backBtn = document.createElement('button');
  backBtn.type = 'button'; backBtn.className = 'btn clase-edit-back-btn';
  backBtn.textContent = '← Volver a la vista previa';
  backBtn.onclick = ()=> renderClaseDayPreview(entry, d, jsDow);
  body.appendChild(backBtn);
}
document.getElementById('closeClaseDayModal').onclick = ()=> document.getElementById('claseDayModal').classList.remove('open');
document.getElementById('claseDayModal').addEventListener('click', e=>{ if(e.target.id==='claseDayModal') e.currentTarget.classList.remove('open'); });

/* ===================== RENDER: SIMULACROS ===================== */
/* ===================== TENDENCIA DE SIMULACROS =====================
   Gráfica siempre visible arriba de la pestaña Simulacros: TODOS los simulacros con datos, por orden de la lista
   (nº de simulacro), con la línea del mínimo para el apto y los puntos en verde (apto) o rojo (no apto).
   Se puede ver el total o cada parte por separado. Toca un punto para ver su detalle. */
var _simTendSerie = 'total', _simTendSel = null;
function buildSimTendencia(host){
  const SERIES = {
    total:{label:'Total', get:r=> r.hasAny ? r.total : null, min:SIM_MIN_TOTAL, max:null, color:'#c9a227'},
    con:{label:'Conocimientos', get:r=> r.con, min:SIM_MIN_CON, max:100, color:'#8ec0cf'},
    ing:{label:'Inglés', get:r=> r.ing, min:SIM_MIN_ING, max:20, color:'#3f8f8a'},
    psi:{label:'Psicotécnico', get:r=> r.psi, min:PSICO_APTO, max:PSICO_MAX, color:'#9a7bc0'}
  };
  const hayAlgo = (state.simulacros||[]).some(sim=>{ const r = computeSimTotal(sim); return r.hasAny || r.noApto; });
  if(!hayAlgo) return;
  if(!SERIES[_simTendSerie]) _simTendSerie = 'total';
  const wrap = document.createElement('div'); wrap.className = 'sim-tend';
  const head = document.createElement('div'); head.className = 'sim-tend-head';
  head.innerHTML = '<h4>📈 Tendencia de tus simulacros</h4>';
  const seg = document.createElement('div'); seg.className = 'sim-tend-seg';
  head.appendChild(seg); wrap.appendChild(head);
  const cvWrap = document.createElement('div'); cvWrap.className = 'sim-tend-cv';
  const canvas = document.createElement('canvas'); canvas.setAttribute('role','img'); cvWrap.appendChild(canvas); wrap.appendChild(cvWrap);
  const cap = document.createElement('div'); cap.className = 'sim-tend-cap'; wrap.appendChild(cap);
  const res = document.createElement('div'); res.className = 'sim-tend-res'; wrap.appendChild(res);
  host.appendChild(wrap);

  const datos = (serie)=>{
    const out = [];
    (state.simulacros||[]).forEach((sim,i)=>{
      const r = computeSimTotal(sim);
      if(!(r.hasAny || r.noApto)) return;
      const v = serie.get(r); if(v==null || isNaN(v)) return;
      const noApto = (serie === SERIES.total) ? r.noApto : (v < serie.min);
      out.push({n:i+1, sim, r, v:Number(v), noApto});
    });
    return out;
  };
  const VERDE = '#4f9d69', ROJO = '#c0504d';

  function dibuja(pts, serie, progreso){
    const T = chartTheme();
    const cssW = Math.max(260, cvWrap.clientWidth || (window.innerWidth - 60));
    const cssH = cssW > 720 ? 250 : 200;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = cssW*dpr; canvas.height = cssH*dpr; canvas.style.width = cssW+'px'; canvas.style.height = cssH+'px';
    const ctx = canvas.getContext('2d'); ctx.scale(dpr, dpr); ctx.clearRect(0,0,cssW,cssH);
    const vals = pts.map(p=>p.v);
    const lo = Math.min(serie.min, ...vals), hi = Math.max(...vals);
    const minV = Math.max(0, Math.floor((lo - (serie.max ? serie.max*0.1 : 10))/5)*5);
    const maxV = serie.max || (Math.ceil((hi+5)/10)*10);
    ctx.font = CHART_FONT;
    const fmt = v=> fmtNotaEs(Math.round(v*10)/10);
    const ticks = [minV, (minV+maxV)/2, maxV];
    const labelW = Math.max(...ticks.map(v=>ctx.measureText(fmt(v)).width));
    const padL = Math.max(30, Math.ceil(labelW)+12), padR = 16, padT = 14, padB = 28;
    const w = cssW-padL-padR, h = cssH-padT-padB, n = pts.length;
    const xAt = i => n>1 ? padL + w*i/(n-1) : padL + w/2;
    const yAt = v => padT + h*(1 - (Math.max(minV, Math.min(maxV, v)) - minV)/(maxV-minV));
    // zona por debajo del mínimo (no apto)
    const yMin = yAt(serie.min);
    ctx.fillStyle = 'rgba(192,80,77,0.09)'; ctx.fillRect(padL, yMin, w, padT+h-yMin);
    // rejilla + eje Y
    ctx.strokeStyle = T.grid; ctx.lineWidth = 1; ctx.fillStyle = T.text; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ticks.forEach(v=>{ const y = yAt(v); ctx.beginPath(); ctx.moveTo(padL,y); ctx.lineTo(padL+w,y); ctx.stroke(); ctx.fillText(fmt(v), padL-6, y); });
    // línea del mínimo
    ctx.save(); ctx.setLineDash([5,4]); ctx.strokeStyle = chartColor(ROJO); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(padL,yMin); ctx.lineTo(padL+w,yMin); ctx.stroke(); ctx.restore();
    ctx.fillStyle = chartColor(ROJO); ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText('Mínimo '+fmt(serie.min), padL+4, yMin-3);
    // eje X: nº de simulacro
    ctx.fillStyle = T.text; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const salto = n>14 ? Math.ceil(n/12) : 1;
    pts.forEach((p,i)=>{ if(i%salto===0 || i===n-1) ctx.fillText('#'+p.n, xAt(i), padT+h+7); });
    // línea + puntos, revelados con `progreso`
    ctx.save(); ctx.beginPath(); ctx.rect(0,0, padL + w*progreso + 8, cssH); ctx.clip();
    const color = chartColor(serie.color);
    if(n>1){
      ctx.beginPath(); pts.forEach((p,i)=>{ const x=xAt(i), y=yAt(p.v); i===0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y); });
      ctx.lineTo(xAt(n-1), padT+h); ctx.lineTo(xAt(0), padT+h); ctx.closePath(); ctx.fillStyle = color+'22'; ctx.fill();
      ctx.beginPath(); pts.forEach((p,i)=>{ const x=xAt(i), y=yAt(p.v); i===0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y); });
      ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    }
    pts.forEach((p,i)=>{
      const sel = (_simTendSel === p.n) || (_simTendSel === null && i === n-1);
      ctx.beginPath(); ctx.arc(xAt(i), yAt(p.v), sel ? 6 : 4, 0, Math.PI*2);
      ctx.fillStyle = chartColor(p.noApto ? ROJO : VERDE); ctx.fill();
      if(sel){ ctx.lineWidth = 2; ctx.strokeStyle = T.light ? '#1e2a22' : '#ece4d3'; ctx.stroke(); }
    });
    ctx.restore();
    canvas._geo = {xAt, pts};
  }

  function pinta(animar){
    const serie = SERIES[_simTendSerie];
    seg.innerHTML = '';
    Object.keys(SERIES).forEach(k=>{
      const b = document.createElement('button'); b.type = 'button'; b.textContent = SERIES[k].label;
      b.className = 'sim-tend-btn'+(k===_simTendSerie?' on':'');
      b.onclick = ()=>{ _simTendSerie = k; _simTendSel = null; pinta(true); };
      seg.appendChild(b);
    });
    const pts = datos(serie);
    if(!pts.length){
      canvas.style.display = 'none'; cap.textContent = ''; res.textContent = 'Todavía no hay datos de «'+serie.label+'» en tus simulacros.'; return;
    }
    canvas.style.display = '';
    const sel = pts.find(p=>p.n===_simTendSel) || pts[pts.length-1];
    const txtSel = ()=>{
      const p = (pts.find(q=>q.n===_simTendSel) || pts[pts.length-1]);
      let t = 'Simulacro '+p.n+(p.sim.fecha ? ' · '+formatFechaEs(p.sim.fecha) : '')+' · '+serie.label+' '+fmtNotaEs(p.v);
      t += p.noApto ? ' · ✗ NO APTO'+((serie===SERIES.total && p.r.motivos.length) ? ' ('+p.r.motivos.join('; ')+')' : '') : ' · ✓ APTO';
      cap.textContent = t; cap.className = 'sim-tend-cap '+(p.noApto?'mal':'bien');
    };
    txtSel();
    // resumen: último, mejor y tendencia de los últimos 3 frente a los 3 anteriores
    const ultimo = pts[pts.length-1].v, mejor = Math.max(...pts.map(p=>p.v));
    const media = a=> a.reduce((x,y)=>x+y,0)/a.length;
    let tend = '';
    if(pts.length >= 4){
      const rec = pts.slice(-3).map(p=>p.v), ant = pts.slice(-6,-3).map(p=>p.v);
      const d = media(rec)-media(ant);
      tend = Math.abs(d) < 0.05 ? ' · → estable' : (d>0 ? ' · ↗ subiendo '+fmtNotaEs(Math.round(d*10)/10) : ' · ↘ bajando '+fmtNotaEs(Math.round(Math.abs(d)*10)/10))+' (media de los últimos 3 frente a los 3 anteriores)';
    } else if(pts.length >= 2){
      const d = ultimo - pts[pts.length-2].v;
      tend = d===0 ? ' · → igual que el anterior' : (d>0 ? ' · ↗ +' : ' · ↘ −')+fmtNotaEs(Math.round(Math.abs(d)*10)/10)+' respecto al anterior';
    } else tend = ' · con un segundo simulacro verás la tendencia';
    const falta = ultimo < serie.min ? ' · te faltan '+fmtNotaEs(Math.round((serie.min-ultimo)*10)/10)+' para el mínimo' : '';
    res.textContent = 'Último '+fmtNotaEs(ultimo)+' · mejor '+fmtNotaEs(mejor)+tend+falta;
    canvas.setAttribute('aria-label', 'Tendencia de '+serie.label+': '+res.textContent);
    // dibujo (con barrido de izquierda a derecha, salvo «reducir movimiento»)
    cancelAnimationFrame(canvas._raf || 0);
    if(!animar || _reduceMotion()){ dibuja(pts, serie, 1); }
    else {
      const t0 = performance.now(), dur = 800;
      const paso = (t)=>{ const q = Math.min(1,(t-t0)/dur), e = 1-Math.pow(1-q,3); dibuja(pts, serie, e); if(q<1 && document.body.contains(canvas)) canvas._raf = requestAnimationFrame(paso); };
      canvas._raf = requestAnimationFrame(paso);
    }
    const elegir = (ev)=>{
      const g = canvas._geo; if(!g) return;
      const rc = canvas.getBoundingClientRect(); const x = ev.clientX - rc.left;
      let best = 0, bd = 1e9; g.pts.forEach((p,i)=>{ const d = Math.abs(g.xAt(i)-x); if(d<bd){ bd = d; best = i; } });
      _simTendSel = g.pts[best].n; txtSel(); dibuja(pts, serie, 1);
    };
    canvas.onpointerdown = elegir;
    canvas.onpointermove = (ev)=>{ if(ev.pointerType==='mouse' || ev.buttons) elegir(ev); };
  }
  pinta(true);
}
function renderSimulacrosList(){
  const host = document.getElementById('simulacrosListHost');
  if(!host) return;
  host.innerHTML = '';
  const list = state.simulacros;

  const topBar = document.createElement('div');
  topBar.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;';
  topBar.innerHTML = '<h3 style="margin:0;font-family:var(--font-display);text-transform:uppercase;color:var(--amber-ink);font-size:17px;letter-spacing:.03em;">Simulacros</h3>';
  const addBtn = document.createElement('button');
  addBtn.className = 'btn';
  addBtn.textContent = '+ Añadir simulacro';
  addBtn.onclick = ()=>{
    list.push({nombre:'', conocimientos:null, conAciertos:null, conFallos:null, conBlanco:null, ingles:null, psico:null, orto:null, gram:null, baremo:null, nota:''});
    scheduleSave();
    renderSimulacrosList();
  };
  topBar.appendChild(addBtn);
  host.appendChild(topBar);
  try{ buildSimTendencia(host); }catch(e){ try{ console.error('Tendencia de simulacros', e); }catch(_){} }

  if(!list.length){
    const empty = document.createElement('div'); empty.className='empty-state';
    empty.textContent = 'Todavía no has añadido ningún simulacro. Pulsa «+ Añadir simulacro» para registrar el primero.';
    host.appendChild(empty);
    return;
  }

  list.forEach((sim,i)=>{
    const card = document.createElement('div'); card.className='sim-card';

    const head = document.createElement('div'); head.className='sim-card-head';
    const titleWrap = document.createElement('div'); titleWrap.style.cssText='flex:1;min-width:0;';
    const nameInput = document.createElement('input');
    nameInput.type = 'text'; nameInput.className='sim-name-input';
    nameInput.placeholder = 'Simulacro '+(i+1);
    nameInput.value = sim.nombre || '';
    nameInput.setAttribute('aria-label', 'Nombre del simulacro '+(i+1));
    nameInput.oninput = ()=>{ sim.nombre = nameInput.value; scheduleSave(); };
    nameInput.onblur = ()=> renderSimCalendar();
    titleWrap.appendChild(nameInput);
    if(sim.fecha){
      const [fy,fm,fd] = sim.fecha.split('-').map(Number);
      const fechaLbl = document.createElement('div');
      fechaLbl.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--muted);margin-top:3px;';
      fechaLbl.textContent = '📅 Día '+pad2(fd)+'/'+pad2(fm)+'/'+fy+' del calendario de simulacros';
      titleWrap.appendChild(fechaLbl);
    }
    head.appendChild(titleWrap);
    const delBtn = document.createElement('button');
    delBtn.className = 'btn danger small';
    delBtn.textContent = 'Eliminar';
    delBtn.onclick = ()=>{
      const label = sim.nombre ? sim.nombre : ('Simulacro '+(i+1));
      const aviso = sim.fecha ? ('¿Eliminar "'+label+'"?\n\nTambién se quitará del día correspondiente en el calendario de simulacros.') : ('¿Eliminar "'+label+'"?');
      if(confirm(aviso)){
        list.splice(i,1);
        scheduleSave();
        renderSimulacrosList();
        renderSimCalendar();
        renderHomeDash();
      }
    };
    head.appendChild(delBtn);
    card.appendChild(head);

    card.appendChild(buildSimScoreFields(sim, {onChange: ()=> renderSimCalendar()}));

    const notaWrap = document.createElement('div'); notaWrap.className='sim-note-row';
    notaWrap.innerHTML = '<label>Sensaciones / notas</label>';
    const notaTa = document.createElement('textarea');
    notaTa.className = 'note-inline'; notaTa.placeholder = 'Cómo te fue, qué repasar, sensaciones del examen…';
    notaTa.value = sim.nota || '';
    notaTa.oninput = ()=>{ sim.nota = notaTa.value; scheduleSave(); };
    notaTa.onblur = ()=> renderSimCalendar();
    notaWrap.appendChild(notaTa);
    card.appendChild(notaWrap);

    if(sim.fecha){
      const backBtn = document.createElement('button');
      backBtn.type = 'button'; backBtn.className = 'btn small ghost';
      backBtn.style.marginTop = '10px';
      backBtn.textContent = '📥 Quitar del calendario (pasa a pendientes)';
      backBtn.onclick = ()=>{
        const label = sim.nombre || 'este simulacro';
        if(confirm('«'+label+'» se quitará del día '+sim.fecha.split('-').reverse().join('/')+' del calendario y pasará al tablón de simulacros pendientes, sin perder nada de lo guardado. ¿Seguro?')){
          devolverSimulacroAPendientes(sim);
          renderSimulacrosList();
          renderSimCalendar();
          renderHomeDash();
        }
      };
      card.appendChild(backBtn);
    }

    host.appendChild(card);
  });
}
/* Bloque reutilizable de campos de notas (conocimientos/inglés/psicotécnico) y apto/no apto
   (ortografía/gramática) de un simulacro. Se usa tanto en la ficha completa de la pestaña
   Simulacros como directamente en el modal del día del calendario de simulacros, para poder
   editarlo todo sin tener que cambiar de pestaña. */
/* Notas mínimas para estar apto: por debajo de cualquiera de ellas el simulacro entero es NO APTO. */
const SIM_MIN_CON = 50, SIM_MIN_ING = 8; // el mínimo de psicotécnico es PSICO_APTO (12)
const SIM_MIN_TOTAL = SIM_MIN_CON + SIM_MIN_ING + PSICO_APTO; // 70: suma de los tres mínimos (50 + 8 + 12)
function computeConocimientosNota(sim){
  const ac = sim.conAciertos!=null ? Number(sim.conAciertos) : 0;
  const fa = sim.conFallos!=null ? Number(sim.conFallos) : 0;
  return Math.round((ac - fa*0.33)*100)/100;
}
/* Inglés: igual que conocimientos (acierto +1, fallo −0,33, blanco 0), sobre 20. */
function computeInglesNota(sim){
  if(sim.ingAciertos==null && sim.ingFallos==null) return null;
  const ac = sim.ingAciertos!=null ? Number(sim.ingAciertos) : 0;
  const fa = sim.ingFallos!=null ? Number(sim.ingFallos) : 0;
  return Math.round((ac - fa*0.33)*100)/100;
}
/* Total del simulacro: suma de conocimientos (sobre 100), inglés (sobre 20), psicotécnico
   (sobre 30) y el baremo extra que se añada a mano. Si ortografía o gramática están marcadas
   como "No apto", el simulacro entero es NO APTO, da igual lo bien que vaya el resto. */
function computeSimTotal(sim){
  const con = sim.conocimientos!=null && !isNaN(sim.conocimientos) ? Number(sim.conocimientos) : null;
  const ing = sim.ingles!=null && !isNaN(sim.ingles) ? Number(sim.ingles) : null;
  const psi = sim.psico!=null && !isNaN(sim.psico) ? Number(sim.psico) : null;
  const bar = sim.baremo!=null && !isNaN(sim.baremo) ? Number(sim.baremo) : null;
  // motivos de NO APTO: nota mínima no alcanzada en alguna parte, u ortografía / gramática no aptas
  const motivos = [];
  if(con!=null && con < SIM_MIN_CON) motivos.push('conocimientos por debajo de '+SIM_MIN_CON);
  if(ing!=null && ing < SIM_MIN_ING) motivos.push('inglés por debajo de '+SIM_MIN_ING);
  if(psi!=null && psi < PSICO_APTO) motivos.push('psicotécnico por debajo de '+PSICO_APTO);
  if(sim.orto==='NO_APTO') motivos.push('ortografía no apta');
  if(sim.gram==='NO_APTO') motivos.push('gramática no apta');
  const hasAny = con!=null || ing!=null || psi!=null || bar!=null;
  const total = Math.round(((con||0)+(ing||0)+(psi||0)+(bar||0))*100)/100;
  // con las tres partes puestas, el total mínimo es la suma de los mínimos (74); si falta alguna parte no se penaliza
  if(con!=null && ing!=null && psi!=null && total < SIM_MIN_TOTAL) motivos.push('total por debajo de '+SIM_MIN_TOTAL);
  const noApto = motivos.length > 0;
  return {noApto, motivos, total, hasAny, con, ing, psi, bar};
}
/* ===================== FICHA DE NOTAS DEL SIMULACRO =====================
   Tres tarjetas (conocimientos, inglés, psicotécnico) con entrada rápida de aciertos / fallos / blancas y
   nota en vivo, ortografía y gramática como interruptores apto / no apto, baremo y un total grande que
   cuenta hacia arriba. Se usa en la pestaña Simulacros y en el modal del calendario de simulacros.
   Guarda exactamente los mismos campos de siempre (conocimientos, ingles, psico, orto, gram, baremo…). */
const _simShown = new WeakMap(); // últimos valores pintados por simulacro: así la animación parte de lo anterior
function _reduceMotion(){ try{ return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){ return false; } }
function simAnimNum(el, to, from){
  if(el._raf){ cancelAnimationFrame(el._raf); el._raf = 0; }
  const fmt = (v)=> fmtNotaEs(Math.round(v*100)/100);
  if(to==null || isNaN(to)){ el.textContent = '—'; return; }
  if(from==null || isNaN(from) || from===to || _reduceMotion()){ el.textContent = fmt(to); return; }
  const t0 = performance.now(), dur = 450;
  const paso = (t)=>{
    const k = Math.min(1, (t-t0)/dur), e = 1-Math.pow(1-k,3);
    el.textContent = fmt(from + (to-from)*e);
    el._raf = k<1 ? requestAnimationFrame(paso) : 0;
  };
  el._raf = requestAnimationFrame(paso);
}
function simPop(el, cls){
  if(_reduceMotion()) return;
  cls = cls || 'sf-pop';
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
}
const PLAZA_NOTA = 95; // desde 95 (incluido) con todo apto: apto con plaza; por debajo: apto sin plaza
const SIM_TRICORNIO_SVG = '<svg viewBox="0 0 64 48" width="100%" height="100%" focusable="false">'+
  '<path d="M3 31 C17 21 47 21 61 31 C49 39 15 39 3 31Z" fill="#0f1214"/>'+
  '<path d="M6 30 C8 14 22 8 32 8 C42 8 56 14 58 30 C48 25 16 25 6 30Z" fill="#1d2326"/>'+
  '<path d="M15 18 C21 12 29 11 36 11" stroke="rgba(255,255,255,.28)" stroke-width="1.6" fill="none" stroke-linecap="round"/>'+
  '<path d="M3 31 C17 21 47 21 61 31" stroke="#c9a227" stroke-width="1.3" fill="none"/>'+
  '<circle cx="32" cy="21" r="4.6" fill="#c9a227"/><circle cx="32" cy="21" r="2" fill="#16302a"/></svg>';
function simConfetti(host){
  if(_reduceMotion()) return;
  const colores = ['#d8b53a','#6f9a6a','#f4ecd6','#b6543f','#c9a227'];
  for(let i=0;i<22;i++){
    const p = document.createElement('i'); p.className = 'sf-conf';
    const ang = (-Math.PI/2) + (Math.random()-0.5)*2.4, fuerza = 60 + Math.random()*110;
    p.style.setProperty('--dx', Math.round(Math.cos(ang)*fuerza + 40)+'px');
    p.style.setProperty('--dy', Math.round(Math.sin(ang)*fuerza)+'px');
    p.style.setProperty('--r', Math.round((Math.random()-0.5)*720)+'deg');
    p.style.setProperty('--c', colores[i % colores.length]);
    p.style.animationDelay = (Math.random()*0.12)+'s';
    host.appendChild(p);
    setTimeout(()=>{ if(p.parentNode) p.parentNode.removeChild(p); }, 1600);
  }
}
function buildSimScoreFields(sim, opts){
  opts = opts || {};
  const root = document.createElement('div'); root.className = 'sim-fields sf';
  const shown = _simShown.get(sim) || {}; _simShown.set(sim, shown);
  const painters = [];
  let paintTotal = ()=>{};
  const el = (tag, cls, txt)=>{ const n = document.createElement(tag); if(cls) n.className = cls; if(txt!=null) n.textContent = txt; return n; };
  const paintAll = ()=>{ painters.forEach(p=>p()); paintTotal(); };
  const cambio = ()=>{ scheduleSave(); paintAll(); if(opts.onChange) opts.onChange(); };

  /* Casilla numérica con − / + (cómoda en móvil). Enter pasa a la siguiente casilla. */
  const mkStep = (label, valor, o)=>{
    o = o || {};
    const box = el('div', 'sf-step'+(o.cls ? ' '+o.cls : ''));
    box.appendChild(el('span', 'sf-step-l', label));
    const row = el('div', 'sf-step-row');
    const inp = el('input', 'sf-in'); inp.type = 'number'; inp.min = '0'; inp.step = String(o.inputStep || 1);
    inp.inputMode = o.decimal ? 'decimal' : 'numeric';
    inp.placeholder = o.ph!=null ? o.ph : '0';
    inp.setAttribute('aria-label', o.aria || label);
    if(valor!=null && valor!=='') inp.value = valor;
    const leer = ()=> (inp.value==='' || isNaN(Number(inp.value))) ? null : Number(inp.value);
    inp.addEventListener('input', ()=> o.onInput(leer()));
    inp.addEventListener('focus', ()=>{ setTimeout(()=>{ try{ inp.select(); }catch(e){} }, 0); });
    inp.addEventListener('keydown', (ev)=>{
      if(ev.key!=='Enter') return;
      const todos = Array.from(root.querySelectorAll('.sf-in')), i = todos.indexOf(inp);
      if(todos[i+1]){ ev.preventDefault(); todos[i+1].focus(); } else inp.blur();
    });
    const mkBtn = (txt, aria, d)=>{
      const b = el('button', null, txt); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-label', aria+' · '+label);
      b.addEventListener('click', ()=>{
        const cur = inp.value==='' ? 0 : Number(inp.value)||0;
        const n = Math.max(0, Math.round((cur + d*(o.btnStep||1))*100)/100);
        inp.value = n; inp.dispatchEvent(new Event('input')); simPop(inp);
      });
      return b;
    };
    if(!o.noButtons) row.appendChild(mkBtn('−', 'Restar', -1));
    row.appendChild(inp);
    if(!o.noButtons) row.appendChild(mkBtn('+', 'Sumar', 1));
    box.appendChild(row);
    return {box, inp};
  };

  /* Tarjeta con cabecera, nota grande, barra de progreso y zona de casillas. */
  const mkCard = (cls, titulo, sobre, regla)=>{
    const card = el('div', 'sf-card '+cls);
    const head = el('div', 'sf-head');
    head.appendChild(el('span', 'sf-title', titulo));
    head.appendChild(el('span', 'sf-sub', 'sobre '+sobre));
    card.appendChild(head);
    const score = el('div', 'sf-score');
    const num = el('span', 'sf-num', '—'), max = el('span', 'sf-max', '/ '+sobre), badge = el('span', 'sf-badge');
    score.appendChild(num); score.appendChild(max); score.appendChild(badge);
    card.appendChild(score);
    const bar = el('div', 'sf-bar'), fill = el('div', 'sf-bar-fill');
    bar.appendChild(fill); card.appendChild(bar);
    const inputs = el('div', 'sf-inputs'); card.appendChild(inputs);
    const foot = el('div', 'sf-rule', regla); card.appendChild(foot);
    return {card, num, badge, bar, fill, inputs, foot, sobre};
  };
  const pintaNota = (c, clave, n, mostrarClase)=>{
    const valida = (n!=null && !isNaN(n));
    const antes = shown[clave];
    simAnimNum(c.num, valida ? n : null, antes);
    if(antes!==undefined && antes!==(valida ? n : null)) simPop(c.num);
    shown[clave] = valida ? n : null;
    c.fill.style.width = valida ? Math.max(0, Math.min(100, n/c.sobre*100))+'%' : '0%';
    c.fill.className = 'sf-bar-fill'+(valida ? ' '+(mostrarClase || notaPillClass(n, c.sobre)) : '');
    c.card.classList.toggle('vacia', !valida);
  };
  const pintaBadge = (c, n, min)=>{
    const valida = (n!=null && !isNaN(n));
    c.badge.textContent = valida ? (n>=min ? 'APTO' : 'NO APTO') : '';
    c.badge.className = 'sf-badge'+(valida ? (n>=min ? ' ok' : ' ko') : '');
  };
  const cards = el('div', 'sf-cards'); root.appendChild(cards);

  // ---- Conocimientos: acierto +1, fallo −0,33, blanco 0 (sobre 100) ----
  {
    const c = mkCard('con', 'Conocimientos', 100, 'Acierto +1 · Fallo −0,33 · En blanco 0 · Mínimo para apto: '+SIM_MIN_CON);
    const tickC = el('span', 'sf-bar-tick'); tickC.style.left = (SIM_MIN_CON/100*100)+'%'; tickC.title = 'Mínimo para apto ('+SIM_MIN_CON+')'; c.bar.appendChild(tickC);
    const mk = (label, prop)=> mkStep(label, sim[prop], {onInput:(v)=>{
      sim[prop] = v;
      sim.conocimientos = (sim.conAciertos==null && sim.conFallos==null && sim.conBlanco==null) ? null : computeConocimientosNota(sim);
      cambio();
    }, aria: label+' de conocimientos'});
    const a = mk('Aciertos','conAciertos'), f = mk('Fallos','conFallos'), b = mk('En blanco','conBlanco');
    [a,f,b].forEach(x=> c.inputs.appendChild(x.box));
    painters.push(()=>{
      pintaNota(c, 'con', sim.conocimientos, (sim.conocimientos!=null && sim.conocimientos<SIM_MIN_CON) ? 'bad' : null);
      pintaBadge(c, sim.conocimientos, SIM_MIN_CON);
      const ac = a.inp.value, fa = f.inp.value;
      b.inp.placeholder = (ac!=='' && fa!=='' && b.inp.value==='') ? String(Math.max(0, 100-Number(ac)-Number(fa))) : '0';
    });
    cards.appendChild(c.card);
  }

  // ---- Inglés: acierto +1, fallo −0,33, blanco 0 (sobre 20) ----
  {
    const c = mkCard('ing', 'Inglés', 20, 'Acierto +1 · Fallo −0,33 · En blanco 0 · Mínimo para apto: '+SIM_MIN_ING);
    const tickI = el('span', 'sf-bar-tick'); tickI.style.left = (SIM_MIN_ING/20*100)+'%'; tickI.title = 'Mínimo para apto ('+SIM_MIN_ING+')'; c.bar.appendChild(tickI);
    const mk = (label, prop)=> mkStep(label, sim[prop], {onInput:(v)=>{
      sim[prop] = v;
      sim.ingles = (sim.ingAciertos==null && sim.ingFallos==null && sim.ingBlanco==null) ? null : computeInglesNota(sim);
      cambio();
    }, aria: label+' de inglés'});
    const a = mk('Aciertos','ingAciertos'), f = mk('Fallos','ingFallos'), b = mk('En blanco','ingBlanco');
    [a,f,b].forEach(x=> c.inputs.appendChild(x.box));
    painters.push(()=>{
      pintaNota(c, 'ing', sim.ingles, (sim.ingles!=null && sim.ingles<SIM_MIN_ING) ? 'bad' : null);
      pintaBadge(c, sim.ingles, SIM_MIN_ING);
      const ac = a.inp.value, fa = f.inp.value;
      b.inp.placeholder = (ac!=='' && fa!=='' && b.inp.value==='') ? String(Math.max(0, 20-Number(ac)-Number(fa))) : '0';
    });
    cards.appendChild(c.card);
  }

  // ---- Psicotécnico: misma fórmula que los días de prueba: 30 × (A − E/3) / Total, por defecto 80 preguntas ----
  {
    const c = mkCard('psi', 'Psicotécnico', PSICO_MAX, '30 × (Aciertos − Errores/3) ÷ Total · Apto desde '+PSICO_APTO);
    const d = sim.psicoAEB || {};
    const tick = el('span', 'sf-bar-tick'); tick.style.left = (PSICO_APTO/PSICO_MAX*100)+'%'; tick.title = 'Mínimo para apto ('+PSICO_APTO+')';
    c.bar.appendChild(tick);
    let tot, ac, er, bl;
    const totalAhora = ()=> (Number(tot.inp.value) > 0 ? Number(tot.inp.value) : PSICO_PREGUNTAS);
    const guardar = (quien)=>(v)=>{
      const a = ac.inp.value, e = er.inp.value, b = bl.inp.value, N = totalAhora();
      if(a==='' && e==='' && b==='' && N===PSICO_PREGUNTAS) delete sim.psicoAEB;
      else sim.psicoAEB = {n:N, a: a===''?null:Number(a), e: e===''?null:Number(e), b: b===''?null:Number(b)};
      if(a!=='' || e!==''){ sim.psico = notaPsico(a, e, N); delete sim.psicoManual; }
      else if(quien==='a' || quien==='e'){ sim.psico = null; } // vaciar aciertos y errores quita la nota calculada
      cambio();
    };
    tot = mkStep('Preguntas', (d.n>0 ? d.n : PSICO_PREGUNTAS), {onInput:guardar('n'), ph:String(PSICO_PREGUNTAS), aria:'Total de preguntas del psicotécnico', btnStep:5, cls:'sf-step-total'});
    ac = mkStep('Aciertos', d.a, {onInput:guardar('a'), aria:'Aciertos del psicotécnico'});
    er = mkStep('Errores', d.e, {onInput:guardar('e'), aria:'Errores del psicotécnico'});
    bl = mkStep('Blancas', d.b, {onInput:guardar('b'), aria:'Blancas del psicotécnico'});
    [tot,ac,er,bl].forEach(x=> c.inputs.appendChild(x.box));
    painters.push(()=>{
      pintaNota(c, 'psi', sim.psico, (sim.psico!=null && sim.psico>=PSICO_APTO) ? 'good' : 'bad');
      const valida = sim.psico!=null && !isNaN(sim.psico);
      c.badge.textContent = valida ? (sim.psico>=PSICO_APTO ? 'APTO' : 'NO APTO') : '';
      c.badge.className = 'sf-badge'+(valida ? (sim.psico>=PSICO_APTO ? ' ok' : ' ko') : '');
      const N = totalAhora(), a = ac.inp.value, e = er.inp.value, b = bl.inp.value;
      bl.inp.placeholder = (a!=='' && e!=='' && b==='') ? String(Math.max(0, N-Number(a)-Number(e))) : '0';
      const suma = (Number(a)||0)+(Number(e)||0)+(Number(b)||0);
      c.foot.textContent = suma>N
        ? '⚠ Aciertos + errores + blancas suman '+suma+' y el total es '+N
        : (a!=='' || e!=='' ? 'Neto '+fmtNotaEs(Math.round(((Number(a)||0)-(Number(e)||0)/3)*100)/100)+' de '+N+' preguntas' : '30 × (Aciertos − Errores/3) ÷ Total · Apto desde '+PSICO_APTO);
      c.foot.classList.toggle('aviso', suma>N);
    });
    cards.appendChild(c.card);
  }

  // ---- Ortografía y gramática (apto / no apto) y baremo ----
  const extras = el('div', 'sf-extras'); root.appendChild(extras);
  const mkApto = (label, prop)=>{
    const box = el('div', 'sf-apto');
    box.appendChild(el('span', 'sf-step-l', label));
    const seg = el('div', 'sf-seg'); seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', label);
    const btns = [['', '—', 'Sin marcar'], ['APTO', 'Apto', 'Apto'], ['NO_APTO', 'No apto', 'No apto']].map(([v, txt, aria])=>{
      const b = el('button', 'sf-seg-b', txt); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', label+': '+aria); b.dataset.v = v;
      b.addEventListener('click', ()=>{ sim[prop] = v || null; simPop(b); cambio(); });
      seg.appendChild(b); return b;
    });
    box.appendChild(seg);
    painters.push(()=>{
      const cur = sim[prop] || '';
      seg.dataset.v = cur;
      btns.forEach(b=>{ const on = b.dataset.v===cur; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
    });
    return box;
  };
  extras.appendChild(mkApto('Ortografía', 'orto'));
  extras.appendChild(mkApto('Gramática', 'gram'));
  {
    const bar = mkStep('Baremo (puntos extra)', sim.baremo, {onInput:(v)=>{ sim.baremo = v; cambio(); }, noButtons:true, decimal:true, inputStep:0.01, ph:'0', cls:'sf-baremo'});
    const box = el('div', 'sf-apto'); box.appendChild(bar.box);
    extras.appendChild(box);
  }

  // ---- Total: conocimientos + inglés + psicotécnico + baremo. Ortografía o gramática «No apto» ⇒ simulacro NO APTO.
  //      Con todo apto: desde 95 puntos «apto con plaza»; por debajo «apto sin plaza». ----
  const total = el('div', 'sf-total');
  const hat = el('span', 'sf-hat'); hat.setAttribute('aria-hidden', 'true'); hat.innerHTML = SIM_TRICORNIO_SVG;
  const izq = el('div', 'sf-total-left'); izq.appendChild(hat);
  const main = el('div', 'sf-total-main');
  main.appendChild(el('span', 'sf-total-k', 'Total simulacro'));
  const rowN = el('div', 'sf-total-row');
  const tNum = el('span', 'sf-total-num', '—'), tMax = el('span', 'sf-total-max', '/ 150 + baremo'), tVer = el('span', 'sf-verdict');
  rowN.appendChild(tNum); rowN.appendChild(tMax); rowN.appendChild(tVer);
  main.appendChild(rowN);
  const tNota = el('div', 'sf-total-note'); main.appendChild(tNota);
  // Camino a la plaza (solo con «apto sin plaza»): barra que sube hacia los 95 con una flecha que flota
  const camino = el('div', 'sf-camino');
  const cBar = el('div', 'sf-camino-bar'), cFill = el('div', 'sf-camino-fill');
  const cFlecha = el('span', 'sf-camino-flecha'); cFlecha.appendChild(el('span', 'sf-camino-glifo', '▲'));
  cBar.appendChild(cFill); cBar.appendChild(cFlecha); camino.appendChild(cBar);
  cBar.appendChild(el('span', 'sf-camino-meta', 'PLAZA '+PLAZA_NOTA));
  const cTick = el('span', 'sf-camino-tick'); cTick.style.left = (SIM_MIN_TOTAL/PLAZA_NOTA*100)+'%'; cTick.title = 'Mínimo para apto ('+SIM_MIN_TOTAL+')'; cBar.appendChild(cTick);
  const cMin = el('span', 'sf-camino-min', 'MÍN '+SIM_MIN_TOTAL); cMin.style.left = (SIM_MIN_TOTAL/PLAZA_NOTA*100)+'%'; cBar.appendChild(cMin);
  const cTxt = el('div', 'sf-camino-txt'); camino.appendChild(cTxt);
  main.appendChild(camino);
  izq.appendChild(main);
  total.appendChild(izq);
  const chips = el('div', 'sf-chips');
  const mkChip = (txt)=>{ const ch = el('span', 'sf-chip'); const k = el('small', null, txt), v = el('b', null, '0'); ch.appendChild(k); ch.appendChild(v); chips.appendChild(ch); return {ch, v}; };
  const chCon = mkChip('Conoc.'), chIng = mkChip('Inglés'), chPsi = mkChip('Psico'), chBar = mkChip('Baremo');
  total.appendChild(chips);
  paintTotal = ()=>{
    const r = computeSimTotal(sim);
    const antesNo = shown.noApto, estadoAntes = shown.estado;
    const todoApto = r.hasAny && !r.noApto && sim.orto==='APTO' && sim.gram==='APTO';
    const plaza = todoApto && r.total >= PLAZA_NOTA;
    const sinPlaza = todoApto && !plaza;
    total.classList.toggle('noapto', r.noApto);
    total.classList.toggle('vacio', !r.hasAny && !r.noApto);
    total.classList.toggle('plaza', plaza);
    total.classList.toggle('sinplaza', sinPlaza);
    tVer.textContent = r.noApto ? 'NO APTO' : (plaza ? 'APTO CON PLAZA' : (sinPlaza ? 'APTO SIN PLAZA' : ''));
    tVer.className = 'sf-verdict'+(r.noApto ? ' ko' : (plaza ? ' ok' : (sinPlaza ? ' mid' : '')));
    simAnimNum(tNum, r.hasAny ? r.total : null, shown.total);
    if(shown.total!==undefined && r.hasAny && shown.total!==r.total) simPop(tNum);
    shown.total = r.hasAny ? r.total : null;
    if(r.noApto && antesNo===false) simPop(total, 'sf-shake');
    shown.noApto = r.noApto;
    // entrada en «con plaza»: tricornio que cae, brillo y confeti (una sola vez al llegar, no al reabrir)
    if(plaza && estadoAntes!==undefined && estadoAntes!=='plaza'){ simPop(hat, 'sf-hat-in'); simPop(total, 'sf-shine'); simConfetti(total); }
    // «sin plaza»: la barra del camino sube desde cero la primera vez que se llega a ese estado
    if(sinPlaza){
      const pct = Math.max(0, Math.min(100, r.total/PLAZA_NOTA*100));
      if(estadoAntes!=='sinplaza'){ cFill.style.width = '0%'; cFlecha.style.left = '0%'; }
      setTimeout(()=>{ cFill.style.width = pct+'%'; cFlecha.style.left = pct+'%'; }, 30);
      const falta = Math.round((PLAZA_NOTA - r.total)*100)/100, ft = fmtNotaEs(falta);
      cTxt.textContent = falta<=5 ? '¡Lo tienes al lado! Solo '+ft+' puntos para la plaza'
        : (falta<=15 ? 'Muy buen camino: te faltan '+ft+' puntos para la plaza'
        : 'Ya eres apto, y aún puedes crecer: '+ft+' puntos hasta la plaza');
    }
    shown.estado = plaza ? 'plaza' : (sinPlaza ? 'sinplaza' : (r.noApto ? 'no' : ''));
    tNota.textContent = r.noApto ? 'NO APTO: '+r.motivos.join(', ')+'.'
      : (!r.hasAny ? 'Añade alguna nota para ver el total.'
      : (plaza ? '¡Por encima de '+PLAZA_NOTA+'! Esa es nota de plaza.'
      : (sinPlaza ? '' : ((sim.orto && sim.gram) ? '' : 'Ortografía y gramática pendientes de marcar.'))));
    const f = (v)=> fmtNotaEs(v||0);
    chCon.v.textContent = f(r.con); chIng.v.textContent = f(r.ing); chPsi.v.textContent = f(r.psi); chBar.v.textContent = '+'+f(r.bar);
    chCon.ch.classList.toggle('off', !r.con); chIng.ch.classList.toggle('off', !r.ing); chPsi.ch.classList.toggle('off', !r.psi); chBar.ch.classList.toggle('off', !r.bar);
  };
  root.appendChild(total);
  paintAll();
  return root;
}
/* Tablón de "Simulacros pendientes": simulacros que ya sabes que tienes por delante (p. ej.
   "Simulacro completo mensual") sin saber todavía en qué día caerán. Vive justo debajo del
   Calendario de simulacros, y desde el modal de un día se pueden colocar directamente en
   ese día (desapareciendo de aquí). Si luego quitas un simulacro ya colocado, vuelve solo. */
function renderSimulacrosPendientes(){
  const host = document.getElementById('simulacrosPendientesHost');
  if(!host) return;
  ensureSimulacrosPendientes();
  renderAccordionSection(host, 'simulacrosPendientes', 'Simulacros pendientes (tablón)', (body)=>{
    const intro = document.createElement('div'); intro.className='sub'; intro.style.marginBottom='12px';
    intro.textContent = 'Apunta aquí por adelantado los simulacros que ya sabes que tienes por delante, sin saber todavía qué día exacto caerán. Cuando llegue el día, desde el Calendario de simulacros podrás colocarlos directamente en vez de crear uno nuevo, y desaparecerán de aquí. Si más adelante quitas un simulacro ya colocado del calendario, vuelve automáticamente a este tablón sin perder nada.';
    body.appendChild(intro);

    const formHost = document.createElement('div');
    body.appendChild(formHost);

    const listHost = document.createElement('div'); listHost.style.marginTop = '16px';
    body.appendChild(listHost);

    function refreshList(){
      listHost.innerHTML = '';
      const list = state.simulacrosPendientes.slice().sort((a,b)=> (a.disponibleDesde||'').localeCompare(b.disponibleDesde||''));
      if(!list.length){
        const empty = document.createElement('div'); empty.className='clase-multi-empty';
        empty.textContent = 'No tienes ningún simulacro pendiente apuntado.';
        listHost.appendChild(empty);
        return;
      }
      const todayISO = hoyLocalISO();
      const chips = document.createElement('div'); chips.className='clase-multi-chips';
      list.forEach(p=>{
        const isFuture = !!(p.disponibleDesde && p.disponibleDesde > todayISO);
        const chip = document.createElement('span'); chip.className='clase-multi-chip'+(isFuture?' future':'');
        let txt = p.nombre || 'Simulacro';
        if(p.disponibleDesde) txt += ' · '+(isFuture ? 'disponible desde ' : 'desde ')+formatFechaEs(p.disponibleDesde);
        if(p.nota && p.nota.trim()) txt += ' · 📝 '+p.nota.trim();
        chip.appendChild(document.createTextNode(txt));
        const del = document.createElement('button'); del.type='button'; del.textContent='×';
        del.title = 'Quitar de pendientes'; del.setAttribute('aria-label','Quitar de pendientes: '+txt);
        del.onclick = ()=>{
          const i = state.simulacrosPendientes.findIndex(x=>x.id===p.id);
          if(i>-1) state.simulacrosPendientes.splice(i,1);
          scheduleSave();
          refreshList();
        };
        chip.appendChild(del);
        chips.appendChild(chip);
      });
      listHost.appendChild(chips);
    }
    refreshList();

    renderSimulacroPendienteForm(formHost, refreshList);
  });
}
// Formulario paso a paso (igual que el de notas pendientes) para añadir un simulacro nuevo
// al tablón: nombre → fecha a partir de la cual está disponible → guardar, con opción de
// encadenar varios seguidos.
function renderSimulacroPendienteForm(container, onSaved){
  function clearC(){ container.innerHTML = ''; }
  function addBackBtn(wrap, label, fn){
    const back = document.createElement('button');
    back.type='button'; back.className='clase-quiz-back'; back.textContent = label || '← Atrás';
    back.onclick = fn;
    wrap.appendChild(back);
  }

  function stepNombre(){
    clearC();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const eyebrow = document.createElement('div'); eyebrow.className='clase-quiz-eyebrow'; eyebrow.textContent='Nuevo simulacro pendiente';
    wrap.appendChild(eyebrow);
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿Cómo se llama este simulacro?';
    wrap.appendChild(q);
    const inp = document.createElement('input'); inp.type='text'; inp.className='clase-quiz-text-input';
    inp.placeholder = 'p. ej. "Simulacro completo mensual"';
    wrap.appendChild(inp);
    const nextBtn = document.createElement('button'); nextBtn.type='button'; nextBtn.className='btn'; nextBtn.style.marginTop='10px';
    nextBtn.textContent = 'Continuar';
    nextBtn.onclick = ()=>{
      if(!inp.value.trim()) return;
      stepDisponible(inp.value.trim());
    };
    wrap.appendChild(nextBtn);
    container.appendChild(wrap);
  }

  function stepDisponible(nombre){
    clearC();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const eyebrow = document.createElement('div'); eyebrow.className='clase-quiz-eyebrow'; eyebrow.textContent=nombre;
    wrap.appendChild(eyebrow);
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿A partir de qué fecha estará disponible para colocarlo en el calendario?';
    wrap.appendChild(q);
    const hint = document.createElement('div'); hint.className='clase-quiz-or'; hint.textContent='Déjalo en blanco si ya está disponible ahora mismo.';
    wrap.appendChild(hint);
    const dateInp = document.createElement('input'); dateInp.type='date'; dateInp.className='clase-quiz-text-input';
    wrap.appendChild(dateInp);
    const saveBtn = document.createElement('button'); saveBtn.type='button'; saveBtn.className='btn'; saveBtn.style.marginTop='10px';
    saveBtn.textContent = 'Guardar en pendientes';
    saveBtn.onclick = ()=> guardar(nombre, dateInp.value || null);
    wrap.appendChild(saveBtn);
    addBackBtn(wrap, '← Atrás', stepNombre);
    container.appendChild(wrap);
  }

  function guardar(nombre, disponibleDesde){
    ensureSimulacrosPendientes().push({
      id: Date.now()+'-'+Math.random(),
      nombre,
      disponibleDesde: disponibleDesde || null,
      conocimientos: null, conAciertos: null, conFallos: null, conBlanco: null, ingles: null, psico: null, orto: null, gram: null, baremo: null,
      nota: ''
    });
    scheduleSave();
    onSaved();
    stepConfirm(nombre);
  }

  function stepConfirm(nombre){
    clearC();
    const wrap = document.createElement('div'); wrap.className='clase-quiz-wrap';
    const confirmBox = document.createElement('div'); confirmBox.className='clase-quiz-confirm';
    const okQ = document.createElement('div'); okQ.className='clase-quiz-question'; okQ.textContent='✓ Añadido a pendientes';
    confirmBox.appendChild(okQ);
    const detail = document.createElement('div'); detail.className='clase-quiz-progress'; detail.textContent = nombre;
    confirmBox.appendChild(detail);
    wrap.appendChild(confirmBox);
    const q = document.createElement('div'); q.className='clase-quiz-question'; q.textContent='¿Añadir otro simulacro pendiente?';
    wrap.appendChild(q);
    const opts = document.createElement('div'); opts.className='clase-quiz-options';
    const yesBtn = document.createElement('button'); yesBtn.type='button'; yesBtn.className='clase-quiz-opt'; yesBtn.textContent='Sí, añadir otro';
    yesBtn.onclick = ()=> stepNombre();
    const noBtn = document.createElement('button'); noBtn.type='button'; noBtn.className='clase-quiz-opt'; noBtn.textContent='No, he terminado';
    noBtn.onclick = ()=> stepNombre();
    opts.appendChild(yesBtn); opts.appendChild(noBtn);
    wrap.appendChild(opts);
    container.appendChild(wrap);
  }

  stepNombre();
}
function renderSimCalMonthBar(){
  const bar = document.getElementById('simCalMonthBar');
  if(!bar) return;
  bar.innerHTML = '';
  const keys = sortedMonthKeys();
  if(!keys.length){
    bar.innerHTML = '<span style="font-family:var(--font-mono);font-size:12px;color:var(--muted);">Añade un mes desde la pestaña Calendario para empezar.</span>';
    return;
  }
  if(!currentMonthKey || !keys.includes(currentMonthKey)) currentMonthKey = keys[keys.length-1];
  const controls = document.createElement('div'); controls.className='month-controls';
  const prevBtn = document.createElement('button'); prevBtn.className='icon-btn'; prevBtn.textContent = '‹'; prevBtn.setAttribute('aria-label','Anterior'); prevBtn.title = 'Anterior';
  prevBtn.onclick = ()=>{ const i=keys.indexOf(currentMonthKey); if(i>0){ currentMonthKey=keys[i-1]; renderAll(); } };
  controls.appendChild(prevBtn);
  const sel = document.createElement('select');
  sel.setAttribute('aria-label','Cambiar de mes');
  keys.forEach(k=>{
    const [y,m] = k.split('-').map(Number);
    const opt = document.createElement('option'); opt.value=k; opt.textContent = MESES[m-1]+' '+y;
    if(k===currentMonthKey) opt.selected = true;
    sel.appendChild(opt);
  });
  sel.onchange = ()=>{ currentMonthKey = sel.value; renderAll(); };
  controls.appendChild(sel);
  const nextBtn = document.createElement('button'); nextBtn.className='icon-btn'; nextBtn.textContent = '›'; nextBtn.setAttribute('aria-label','Siguiente'); nextBtn.title = 'Siguiente';
  nextBtn.onclick = ()=>{ const i=keys.indexOf(currentMonthKey); if(i<keys.length-1){ currentMonthKey=keys[i+1]; renderAll(); } };
  controls.appendChild(nextBtn);
  bar.appendChild(controls);
  const info = document.createElement('span');
  info.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--muted);margin-left:auto;';
  info.textContent = 'Estado del día sincronizado con el Calendario de estudio';
  bar.appendChild(info);
}
/* ===================== CALENDARIO DE SIMULACROS: conectado con la pestaña Simulacros =====================
   Cada día marcado como simulacro queda enlazado, por fecha ("YYYY-MM-DD"), con una ficha de
   state.simulacros. Al marcar un día se crea (o reutiliza) esa ficha automáticamente y aparece
   en la pestaña Simulacros; al editar el nombre o las notas desde aquí se edita el mismo objeto
   que se ve allí, así que queda sincronizado en los dos sitios sin nada más que hacer. */
function simFechaDia(monthKey, d){ return monthKey+'-'+pad2(d); }
function buscarSimulacroPorFecha(fecha){ return (state.simulacros||[]).find(s=> s.fecha===fecha); }
function crearSimulacroEnFecha(fecha, d, m, y){
  if(!Array.isArray(state.simulacros)) state.simulacros = [];
  const sim = { nombre:'Simulacro '+pad2(d)+'/'+pad2(m)+'/'+y, fecha:fecha, conocimientos:null, ingles:null, psico:null, orto:null, gram:null, nota:'' };
  state.simulacros.push(sim);
  return sim;
}
function eliminarSimulacroPorFecha(fecha){
  const i = (state.simulacros||[]).findIndex(s=> s.fecha===fecha);
  if(i>-1) state.simulacros.splice(i,1);
}
/* ---- Simulacros pendientes: tablón de simulacros ya cargados de antemano (con o sin
   fecha "disponible desde") que todavía no están colocados en ningún día del calendario.
   Funciona igual que el tablón de "Clases pendientes": se cargan aquí, se colocan
   directamente en un día desde el modal del calendario de simulacros (desapareciendo de
   aquí), y si luego se quita un simulacro ya colocado, vuelve automáticamente a este
   tablón en vez de perderse, con todos sus datos (notas, puntuaciones) intactos. */
function ensureSimulacrosPendientes(){ if(!Array.isArray(state.simulacrosPendientes)) state.simulacrosPendientes = []; return state.simulacrosPendientes; }
function devolverSimulacroAPendientes(sim){
  const list = ensureSimulacrosPendientes();
  list.push({
    id: Date.now()+'-'+Math.random(),
    nombre: sim.nombre || '',
    disponibleDesde: null,
    conocimientos: sim.conocimientos!=null ? sim.conocimientos : null,
    conAciertos: sim.conAciertos!=null ? sim.conAciertos : null,
    conFallos: sim.conFallos!=null ? sim.conFallos : null,
    conBlanco: sim.conBlanco!=null ? sim.conBlanco : null,
    ingles: sim.ingles!=null ? sim.ingles : null,
    ingAciertos: sim.ingAciertos!=null ? sim.ingAciertos : null,
    ingFallos: sim.ingFallos!=null ? sim.ingFallos : null,
    ingBlanco: sim.ingBlanco!=null ? sim.ingBlanco : null,
    psico: sim.psico!=null ? sim.psico : null,
    orto: sim.orto || null,
    gram: sim.gram || null,
    baremo: sim.baremo!=null ? sim.baremo : null,
    nota: sim.nota || ''
  });
  if(sim.psicoAEB) list[list.length-1].psicoAEB = Object.assign({}, sim.psicoAEB);
  if(sim.fecha) eliminarSimulacroPorFecha(sim.fecha);
  scheduleSave();
  renderSimulacrosPendientes();
}
/* Coloca un simulacro pendiente en un día concreto del calendario: se convierte en una
   ficha normal de state.simulacros (con esa fecha) conservando todo lo que tuviera
   apuntado, y desaparece del tablón de pendientes. */
function colocarSimulacroPendienteEnFecha(pendienteId, fecha){
  const list = ensureSimulacrosPendientes();
  const i = list.findIndex(x=> x.id===pendienteId);
  if(i<0) return null;
  const p = list[i];
  if(!Array.isArray(state.simulacros)) state.simulacros = [];
  const sim = {
    nombre: p.nombre || '',
    fecha: fecha,
    conocimientos: p.conocimientos!=null ? p.conocimientos : null,
    conAciertos: p.conAciertos!=null ? p.conAciertos : null,
    conFallos: p.conFallos!=null ? p.conFallos : null,
    conBlanco: p.conBlanco!=null ? p.conBlanco : null,
    ingles: p.ingles!=null ? p.ingles : null,
    ingAciertos: p.ingAciertos!=null ? p.ingAciertos : null,
    ingFallos: p.ingFallos!=null ? p.ingFallos : null,
    ingBlanco: p.ingBlanco!=null ? p.ingBlanco : null,
    psico: p.psico!=null ? p.psico : null,
    orto: p.orto || null,
    gram: p.gram || null,
    baremo: p.baremo!=null ? p.baremo : null,
    nota: p.nota || ''
  };
  if(p.psicoAEB) sim.psicoAEB = Object.assign({}, p.psicoAEB);
  state.simulacros.push(sim);
  list.splice(i,1);
  scheduleSave();
  return sim;
}
function simCalPillsHTML(sim){
  if(!sim) return '<span class="cclase-empty">Sin simulacro</span>';
  const nombre = sim.nombre ? sim.nombre : 'Simulacro';
  const nombrePreview = nombre.length>28 ? nombre.slice(0,28)+'…' : nombre;
  let html = '<span class="cclase-pill p-sim">'+nombrePreview.replace(/</g,'&lt;')+'</span>';
  if(sim.nota){
    const preview = sim.nota.length>28 ? sim.nota.slice(0,28)+'…' : sim.nota;
    html += '<span class="cclase-pill p-nota">📝 '+preview.replace(/</g,'&lt;')+'</span>';
  }
  return html;
}
function renderSimCalendar(){
  if(typeof simCalViewMode !== 'undefined' && simCalViewMode === 'list') renderSimCalendarList();
  else renderSimCalendarGrid();
  if(!_renderAllEnCurso) renderTodoCalendar();
}
function renderSimCalendarGrid(){
  const host = document.getElementById('simCalHost');
  if(!host) return;
  host.innerHTML = '';
  if(!currentMonthKey){
    host.innerHTML = '<div class="empty-state">Todavía no has añadido ningún mes.<br>Añádelo desde la pestaña Calendario.</div>';
    return;
  }
  const [y,m] = currentMonthKey.split('-').map(Number);
  const nDays = daysInMonth(y,m);
  const daysData = (state.months[currentMonthKey] && state.months[currentMonthKey].days) || {};

  const grid = document.createElement('div'); grid.className='cal-grid';
  DOW.forEach(dname=>{
    const dow = document.createElement('div'); dow.className='cal-dow'; dow.textContent = dname.slice(0,3);
    grid.appendChild(dow);
  });
  const firstDow = new Date(y, m-1, 1).getDay();
  const leadingBlanks = (firstDow === 0) ? 6 : firstDow - 1;
  for(let i=0;i<leadingBlanks;i++){
    const b = document.createElement('div'); b.className='cclase-cell blank'; grid.appendChild(b);
  }

  for(let d=1; d<=nDays; d++){
    const status = daysData[d] || 'ESTUDIO';
    const jsDow = new Date(y, m-1, d).getDay();
    const cell = document.createElement('div');
    cell.className = 'cclase-cell status-'+status;
    const now = new Date();
    if(y===now.getFullYear() && m===(now.getMonth()+1) && d===now.getDate()){
      cell.classList.add('today');
      cell.id = 'todaySimCell';
    }

    const numRow = document.createElement('div'); numRow.className='cal-daynum';
    const wdName = DOW_SHORT[(jsDow===0?6:jsDow-1)];
    numRow.innerHTML = '<span>'+d+'</span><span class="wd">'+wdName+'</span>';
    cell.appendChild(numRow);

    if(status !== 'ESTUDIO'){
      const lbl = document.createElement('div'); lbl.className='off-label'; lbl.style.fontSize='9px';
      lbl.textContent = statusLabel(status);
      cell.appendChild(lbl);
    }

    const sim = buscarSimulacroPorFecha(simFechaDia(currentMonthKey, d));
    const pills = document.createElement('div'); pills.className='cclase-pills';
    pills.innerHTML = simCalPillsHTML(sim);
    cell.appendChild(pills);

    hacerCeldaAccesible(cell, ()=> openSimDayModal(d, jsDow));
    grid.appendChild(cell);
  }
  host.appendChild(grid);
}
/* Vista alternativa tipo lista/agenda, igual que la del calendario de clases. */
function renderSimCalendarList(){
  const host = document.getElementById('simCalHost');
  if(!host) return;
  host.innerHTML = '';
  if(!currentMonthKey){
    host.innerHTML = '<div class="empty-state">Todavía no has añadido ningún mes.<br>Añádelo desde la pestaña Calendario.</div>';
    return;
  }
  const [y,m] = currentMonthKey.split('-').map(Number);
  const nDays = daysInMonth(y,m);
  const daysData = (state.months[currentMonthKey] && state.months[currentMonthKey].days) || {};
  const now = new Date();
  const isCurrentMonth = (y===now.getFullYear() && m===(now.getMonth()+1));

  const list = document.createElement('div'); list.className='cal-list';
  for(let d=1; d<=nDays; d++){
    const status = daysData[d] || 'ESTUDIO';
    const jsDow = new Date(y, m-1, d).getDay();
    const isToday = isCurrentMonth && d===now.getDate();

    const item = document.createElement('div');
    item.className = 'cal-list-item cclase-list-item status-'+status;
    if(isToday){ item.classList.add('today'); item.id = 'todaySimListItem'; }

    const head = document.createElement('div'); head.className='cal-list-head';
    const dateWrap = document.createElement('div'); dateWrap.className='cal-list-date';
    const wdName = DOW[(jsDow===0?6:jsDow-1)];
    dateWrap.innerHTML = '<span class="cal-list-daynum">'+d+'</span><span class="cal-list-wd">'+wdName+'</span>';
    head.appendChild(dateWrap);
    if(status !== 'ESTUDIO'){
      const lbl = document.createElement('span'); lbl.className='off-label';
      lbl.textContent = statusLabel(status);
      head.appendChild(lbl);
    }
    item.appendChild(head);

    const sim = buscarSimulacroPorFecha(simFechaDia(currentMonthKey, d));
    const pills = document.createElement('div'); pills.className='cclase-pills cclase-list-pills';
    pills.innerHTML = simCalPillsHTML(sim);
    item.appendChild(pills);

    hacerCeldaAccesible(item, ()=> openSimDayModal(d, jsDow));
    list.appendChild(item);
  }
  host.appendChild(list);
}
/* ===================== TIEMPOS (horas de estudio + descanso) =====================
   Todo lo rellena el usuario. state.tiempos.temas[keyTema] = minutos predeterminados de cada
   tema de bloque; state.tiempos.dias[fechaISO] = {clase, estudioClase, otras, descanso} en minutos.
   El descanso vale DESCANSO_DEFECTO_MIN (2 h) cada día si no se cambia. */
const DESCANSO_DEFECTO_MIN = 120;
function fmtMin(n){
  n = Math.max(0, Math.round(Number(n)||0));
  const h = Math.floor(n/60), m = n%60;
  return h ? (h+' h'+(m ? ' '+m+' min' : '')) : (m+' min');
}
function computeTiempoDia(fechaISO, info){
  const t = (state.tiempos && state.tiempos.dias && state.tiempos.dias[fechaISO]) || {};
  const tt = (state.tiempos && state.tiempos.temas) || {};
  let temas = 0;
  if(info && info.status==='ESTUDIO' && Array.isArray(info.temasDelDia) && !(info.ticks && info.ticks.bloque)){
    info.temasDelDia.forEach(x=>{ temas += Number(tt[x.key])||0; });
  }
  let otrasTareas = 0, recuperacion = 0;
  if(t.tareas && typeof t.tareas==='object') Object.keys(t.tareas).forEach(k=>{
    if(k.indexOf('rec:')===0) recuperacion += Number(t.tareas[k])||0; else otrasTareas += Number(t.tareas[k])||0;
  });
  const clase = Number(t.clase)||0, estudioClase = Number(t.estudioClase)||0, otras = (Number(t.otras)||0) + otrasTareas;
  const test = Number(t.test)||0, arrastre = Number(t.arrastre)||0;
  const descanso = (t.descanso===undefined || t.descanso===null || t.descanso==='') ? DESCANSO_DEFECTO_MIN : (Number(t.descanso)||0);
  const estudio = temas+clase+estudioClase+otras+test+arrastre+recuperacion;
  return {temas, clase, estudioClase, otras, test, arrastre, recuperacion, estudio, descanso, total: estudio+descanso};
}
function setTiempoDia(fechaISO, campo, valor){
  normalizeState();
  const v = String(valor).trim();
  if(!state.tiempos.dias[fechaISO]) state.tiempos.dias[fechaISO] = {};
  if(v==='' ) delete state.tiempos.dias[fechaISO][campo];
  else state.tiempos.dias[fechaISO][campo] = Math.max(0, Math.round(Number(v)||0));
  if(!Object.keys(state.tiempos.dias[fechaISO]).length) delete state.tiempos.dias[fechaISO];
  scheduleSave();
}
/* Minutos de una tarea concreta del día (leve, inglés, entreno…): dias[fecha].tareas[stream]. Se suman a «Otras». */
function setTiempoTarea(fechaISO, stream, valor){
  normalizeState();
  const v = String(valor).trim();
  if(!state.tiempos.dias[fechaISO]) state.tiempos.dias[fechaISO] = {};
  const d = state.tiempos.dias[fechaISO];
  if(!d.tareas || typeof d.tareas!=='object') d.tareas = {};
  if(v==='' || !(Number(v)>0)) delete d.tareas[stream];
  else d.tareas[stream] = Math.round(Number(v));
  if(!Object.keys(d.tareas).length) delete d.tareas;
  if(!Object.keys(d).length) delete state.tiempos.dias[fechaISO];
  scheduleSave();
}
/* Se rellena al pintar la ficha: refresca el resumen del cuadro de tiempo cuando cambias unos minutos. */
var _tiempoRefresh = null;
/* Campo pequeño «[  ] min» para apuntar el tiempo al lado de una tarea. */
/* ===================== CRONÓMETRO DE ESTUDIO =====================
   Cada campo «[ ] min» tiene un botón ▶. Al pulsarlo empieza a contar; al pararlo (⏸ o «Parar y sumar»)
   suma los minutos al valor que ya hubiera. El campo sigue siendo editable a mano, por si no le das al botón.
   Solo corre un cronómetro a la vez (si empiezas otro, el anterior se para y se suma). Sobrevive a recargar
   la página. Se suman como mucho 4 h por tramo (por si te lo dejas puesto) y menos de 1 min no suma nada. */
var _cron = null;      // {key, label, t0}
var _cronReg = {};     // key -> input visible (solo para refrescar lo que se ve)
try{ const raw = localStorage.getItem('ob_cron'); if(raw){ const o = JSON.parse(raw); if(o && o.key && o.t0) _cron = o; } }catch(e){}
function _cronGuarda(){ try{ if(_cron) localStorage.setItem('ob_cron', JSON.stringify(_cron)); else localStorage.removeItem('ob_cron'); }catch(e){} }
function _cronFmt(ms){
  const s = Math.max(0, Math.floor(ms/1000)), h = Math.floor(s/3600), m = Math.floor((s%3600)/60), x = s%60;
  return h ? (h+':'+pad2(m)+':'+pad2(x)) : (pad2(m)+':'+pad2(x));
}
function vibra(ms){ try{ if(navigator.vibrate) navigator.vibrate(ms); }catch(e){} }
// Suma `min` minutos al campo que identifica `key` (escribe directamente en los datos, aunque el campo no esté pintado).
function _cronAcredita(key, min){
  const p = String(key).split('|');
  if(p[0]==='tarea' && p.length>=3){
    const f = p[1], st = p.slice(2).join('|');
    const d = (state.tiempos && state.tiempos.dias && state.tiempos.dias[f]) || {};
    const cur = Number(d.tareas && d.tareas[st]) || 0;
    setTiempoTarea(f, st, String(cur+min)); return cur+min;
  }
  if(p[0]==='dia' && p.length>=3){
    const f = p[1], campo = p.slice(2).join('|');
    const d = (state.tiempos && state.tiempos.dias && state.tiempos.dias[f]) || {};
    const cur = Number(d[campo]) || 0;
    setTiempoDia(f, campo, String(cur+min)); return cur+min;
  }
  if(p[0]==='tema' && p.length>=2){
    const k = p.slice(1).join('|');
    const cur = Number(state.tiempos && state.tiempos.temas && state.tiempos.temas[k]) || 0;
    setTiempoTema(k, String(cur+min)); return cur+min;
  }
  return null;
}
function cronParar(){
  if(!_cron) return;
  const c = _cron; _cron = null; _cronGuarda();
  const min = Math.min(240, Math.round((Date.now()-c.t0)/60000));
  if(min >= 1){
    const nuevo = _cronAcredita(c.key, min);
    if(nuevo !== null){
      const inp = _cronReg[c.key]; if(inp && document.body.contains(inp)) inp.value = nuevo;
      try{ if(_tiempoRefresh) _tiempoRefresh(); }catch(e){}
      try{ renderHomeDash(); }catch(e){}
      showToast('⏱ +'+min+' min · '+c.label);
      try{ celebrarObjetivoSiToca(); }catch(e){}
    } else showToast('⏱ No se ha podido sumar el tiempo a este campo');
  } else showToast('⏱ Menos de 1 minuto: no se ha sumado nada');
  vibra(18);
  cronPinta();
}
function cronAlternar(key, label){
  if(_cron && _cron.key === key){ cronParar(); return; }
  if(_cron) cronParar();
  _cron = {key, label: label || 'Estudio', t0: Date.now()}; _cronGuarda();
  vibra(12);
  cronPinta();
}
function cronPinta(){
  document.querySelectorAll('.tmini-play').forEach(b=>{
    const run = !!(_cron && _cron.key === b.getAttribute('data-key'));
    b.classList.toggle('running', run);
    b.textContent = run ? ('⏸ '+_cronFmt(Date.now()-_cron.t0)) : '▶';
    b.setAttribute('aria-label', (run ? 'Parar y sumar el tiempo: ' : 'Empezar a cronometrar: ')+(b.getAttribute('data-label')||''));
  });
  let pill = document.getElementById('cronPill');
  if(!_cron){ if(pill) pill.style.display = 'none'; return; }
  if(!pill){
    pill = document.createElement('div'); pill.id = 'cronPill';
    pill.innerHTML = '<span class="cron-ico">⏱</span><span class="cron-txt"></span><button type="button" class="cron-stop">Parar y sumar</button>';
    pill.querySelector('.cron-stop').onclick = ()=> cronParar();
    document.body.appendChild(pill);
  }
  pill.style.display = 'flex';
  pill.querySelector('.cron-txt').textContent = _cron.label+' · '+_cronFmt(Date.now()-_cron.t0);
}
setInterval(()=>{ if(_cron) cronPinta(); }, 1000);
setTimeout(()=>{ try{ cronPinta(); }catch(e){} }, 600);

function tiempoMini(valor, onSet, etiqueta, timerKey){
  const w = document.createElement('label'); w.className='tmini'; w.title = 'Minutos que has dedicado a esto (puedes escribirlos a mano o usar el cronómetro ▶)';
  const inp = document.createElement('input'); inp.type='number'; inp.min='0'; inp.step='5'; inp.inputMode='numeric';
  inp.placeholder='0'; inp.setAttribute('aria-label', 'Minutos: '+(etiqueta||'tarea'));
  if(valor!==undefined && valor!==null && valor!=='' && Number(valor)>0) inp.value = valor;
  inp.onclick = (e)=>e.stopPropagation();
  inp.oninput = ()=>{ onSet(inp.value); if(_tiempoRefresh) _tiempoRefresh(); };
  const key = timerKey || ('x|'+(etiqueta||'tarea'));
  _cronReg[key] = inp;
  const play = document.createElement('button'); play.type='button'; play.className='tmini-play';
  play.setAttribute('data-key', key); play.setAttribute('data-label', etiqueta||'tarea');
  play.onclick = (e)=>{ e.preventDefault(); e.stopPropagation(); cronAlternar(key, etiqueta||'tarea'); };
  w.appendChild(play);
  w.appendChild(inp);
  const u = document.createElement('em'); u.textContent='min'; w.appendChild(u);
  const run = !!(_cron && _cron.key === key);
  play.classList.toggle('running', run); play.textContent = run ? ('⏸ '+_cronFmt(Date.now()-_cron.t0)) : '▶';
  return w;
}
/* Fila «etiqueta … [ ] min» para un tiempo del día (clase, estudio de la clase, test). */
function tiempoFilaDia(label, fechaISO, campo){
  const d = (state.tiempos && state.tiempos.dias && state.tiempos.dias[fechaISO]) || {};
  const row = document.createElement('div'); row.className='tiempo-fila';
  const sp = document.createElement('span'); sp.textContent = label; row.appendChild(sp);
  row.appendChild(tiempoMini(d[campo], v=>setTiempoDia(fechaISO, campo, v), label, 'dia|'+fechaISO+'|'+campo));
  return row;
}
/* Mini campo ya enlazado a una tarea del día (leve, inglés, examen, entreno, psico, orto). */
function tiempoMiniTarea(fechaISO, stream, etiqueta){
  const d = (state.tiempos && state.tiempos.dias && state.tiempos.dias[fechaISO]) || {};
  return tiempoMini(d.tareas ? d.tareas[stream] : '', v=>setTiempoTarea(fechaISO, stream, v), etiqueta, 'tarea|'+fechaISO+'|'+stream);
}
function setTiempoTema(key, valor){
  normalizeState();
  const v = String(valor).trim();
  if(v==='' || !(Number(v)>0)) delete state.tiempos.temas[key];
  else state.tiempos.temas[key] = Math.round(Number(v));
  scheduleSave();
}
function tiempoResumenHTML(tm){
  return '<div class="tiempo-sum"><span>📚 Estudio <strong>'+fmtMin(tm.estudio)+'</strong></span>'+
    '<span>😴 Descanso <strong>'+fmtMin(tm.descanso)+'</strong></span>'+
    '<span class="tiempo-total">Total del día <strong>'+fmtMin(tm.total)+'</strong></span></div>';
}
/* Cuadro «Tiempo del día» de la ficha: pequeño y siempre visible arriba. Aquí solo van los tiempos que no
   pertenecen a una tarea concreta (clase, test, otros) y el descanso; el tiempo de cada tarea se apunta
   en un mini campo al lado de la propia tarea. El resumen se actualiza al teclear en cualquiera de los dos sitios. */
function buildTiempoSection(body, info, fechaISO){
  const box = document.createElement('div'); box.className='tiempo-box';
  const fila = document.createElement('div'); fila.className='tiempo-box-fila';
  box.appendChild(fila);

  /* Anillo del día: horas de estudio apuntadas frente al objetivo diario (se cambia en el calendario de tiempos). */
  const R = 26, C = 2*Math.PI*R;
  const anillo = document.createElement('div'); anillo.className='dia-anillo';
  anillo.setAttribute('role','img');
  anillo.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle class="an-fondo" cx="32" cy="32" r="'+R+'"/>'+
    '<circle class="an-prog" cx="32" cy="32" r="'+R+'" transform="rotate(-90 32 32)" stroke-dasharray="'+C.toFixed(2)+'" stroke-dashoffset="'+C.toFixed(2)+'"/></svg>'+
    '<span class="an-pct"></span><span class="an-cap"></span>';
  const prog = anillo.querySelector('.an-prog'), pctEl = anillo.querySelector('.an-pct'), capEl = anillo.querySelector('.an-cap');
  fila.appendChild(anillo);

  const cuerpo = document.createElement('div'); cuerpo.className='tiempo-box-cuerpo';
  fila.appendChild(cuerpo);
  const head = document.createElement('div'); head.className='tiempo-box-head';
  const ttl = document.createElement('span'); ttl.className='tiempo-box-title'; ttl.textContent='⏱ Tiempo del día';
  const resumen = document.createElement('span'); resumen.className='tiempo-box-sum';
  head.appendChild(ttl); head.appendChild(resumen);
  cuerpo.appendChild(head);

  let fraccionPrev = null; // null = primera pintada (entra animando desde vacío, sin «cierre»)
  const pintarResumen = ()=>{
    const tm = computeTiempoDia(fechaISO, info);
    resumen.innerHTML = '📚 <strong>'+fmtMin(tm.estudio)+'</strong> · 😴 <strong>'+fmtMin(tm.descanso)+'</strong> · Total <strong>'+fmtMin(tm.total)+'</strong>';
    const obj = objetivoMin();
    const fr = obj>0 ? tm.estudio/obj : 0;
    const completo = fr >= 1;
    anillo.classList.toggle('completo', completo);
    pctEl.textContent = completo ? '✓' : Math.round(fr*100)+'%';
    capEl.textContent = completo ? 'Completo' : 'de '+fmtMin(obj);
    anillo.setAttribute('aria-label', 'Objetivo del día: '+fmtMin(tm.estudio)+' de '+fmtMin(obj));
    const off = C*(1-Math.min(1, fr));
    if(fraccionPrev===null) requestAnimationFrame(()=>requestAnimationFrame(()=>{ prog.setAttribute('stroke-dashoffset', off.toFixed(2)); }));
    else prog.setAttribute('stroke-dashoffset', off.toFixed(2));
    if(fraccionPrev!==null && fraccionPrev<1 && completo){
      anillo.classList.remove('cierre'); void anillo.offsetWidth; anillo.classList.add('cierre');
      setTimeout(()=>anillo.classList.remove('cierre'), 1400);
      if(fechaISO===hoyLocalISO()){ try{ celebrarObjetivoSiToca(); }catch(e){} }
    }
    fraccionPrev = fr;
    if(fechaISO===hoyLocalISO()){ clearTimeout(pintarResumen._h); pintarResumen._h = setTimeout(()=>{ try{ renderHomeDash(); }catch(e){} }, 700); }
  };
  _tiempoRefresh = pintarResumen;
  const grid = document.createElement('div'); grid.className='tiempo-box-grid';
  const dia = (state.tiempos && state.tiempos.dias && state.tiempos.dias[fechaISO]) || {};
  const chip = (label, valor, placeholder, campo)=>{
    const c = document.createElement('label'); c.className='tiempo-chip';
    const sp = document.createElement('span'); sp.textContent = label; c.appendChild(sp);
    const wrap = document.createElement('div'); wrap.className='tiempo-chip-in';
    const inp = document.createElement('input'); inp.type='number'; inp.min='0'; inp.step='5'; inp.inputMode='numeric';
    inp.placeholder = placeholder||'0';
    if(valor!==undefined && valor!==null && valor!=='') inp.value = valor;
    inp.oninput = ()=>{ setTiempoDia(fechaISO, campo, inp.value); pintarResumen(); };
    wrap.appendChild(inp);
    const u = document.createElement('em'); u.textContent='min'; wrap.appendChild(u);
    c.appendChild(wrap);
    grid.appendChild(c);
  };
  chip('Otros', dia.otras, '0', 'otras');
  chip('Descanso', dia.descanso, String(DESCANSO_DEFECTO_MIN), 'descanso');
  cuerpo.appendChild(grid);
  const nota = document.createElement('div'); nota.className='tiempo-box-hint';
  nota.textContent = 'El tiempo de cada tarea se apunta junto a ella; el de la clase, en «Clases de este día»; el del test, en «Simulacro». El descanso vale 2 h si no lo cambias.';
  cuerpo.appendChild(nota);
  body.appendChild(box);
  pintarResumen();
}
/* ===================== CALENDARIO DE TIEMPOS =====================
   Vista solo de horas: estudio y descanso de cada día, gráfica, totales por semana y por mes.
   No guarda nada propio: lee state.tiempos (que se rellena en la ficha del día). */
function tiempoMesDatos(){
  const [yy,mm] = currentMonthKey.split('-').map(Number);
  const mp = computePlan()[currentMonthKey] || {};
  const dias = [];
  for(let dd=1; dd<=daysInMonth(yy,mm); dd++){
    const iso = currentMonthKey+'-'+pad2(dd);
    const info = mp[dd] || {status:'ESTUDIO'};
    dias.push({dd, iso, info, dow:new Date(yy,mm-1,dd).getDay(), tm:computeTiempoDia(iso, info)});
  }
  return {yy, mm, dias};
}
function renderTiempoCalMonthBar(){
  const bar = document.getElementById('tiempoCalMonthBar');
  if(!bar) return;
  bar.innerHTML = '';
  const keys = sortedMonthKeys();
  if(!keys.length){
    bar.innerHTML = '<span style="font-family:var(--font-mono);font-size:12px;color:var(--muted);">Añade un mes desde el Calendario de estudio para empezar.</span>';
    return;
  }
  if(!currentMonthKey || !keys.includes(currentMonthKey)) currentMonthKey = keys[keys.length-1];
  const controls = document.createElement('div'); controls.className='month-controls';
  const prevBtn = document.createElement('button'); prevBtn.className='icon-btn'; prevBtn.textContent='‹'; prevBtn.setAttribute('aria-label','Anterior'); prevBtn.title='Anterior';
  prevBtn.onclick = ()=>{ const i=keys.indexOf(currentMonthKey); if(i>0){ currentMonthKey=keys[i-1]; _animarBarras=true; renderAll(); } };
  controls.appendChild(prevBtn);
  const sel = document.createElement('select'); sel.setAttribute('aria-label','Cambiar de mes');
  keys.forEach(k=>{
    const [y,m] = k.split('-').map(Number);
    const opt = document.createElement('option'); opt.value=k; opt.textContent = MESES[m-1]+' '+y;
    if(k===currentMonthKey) opt.selected = true;
    sel.appendChild(opt);
  });
  sel.onchange = ()=>{ currentMonthKey = sel.value; _animarBarras=true; renderAll(); };
  controls.appendChild(sel);
  const nextBtn = document.createElement('button'); nextBtn.className='icon-btn'; nextBtn.textContent='›'; nextBtn.setAttribute('aria-label','Siguiente'); nextBtn.title='Siguiente';
  nextBtn.onclick = ()=>{ const i=keys.indexOf(currentMonthKey); if(i<keys.length-1){ currentMonthKey=keys[i+1]; _animarBarras=true; renderAll(); } };
  controls.appendChild(nextBtn);
  bar.appendChild(controls);

  const {dias} = tiempoMesDatos();
  const obj = objetivoMin();
  let est=0, des=0, conEstudio=0, cumplidos=0;
  dias.forEach(x=>{ est+=x.tm.estudio; des+=x.tm.descanso; if(x.tm.estudio>0) conEstudio++; if(x.tm.estudio>=obj) cumplidos++; });
  const media = conEstudio ? est/conEstudio : 0;
  const cnt = (k,v)=> '<strong data-countup="'+Math.round(v)+'" data-fmt="min" data-countkey="'+k+'">'+fmtMin(v)+'</strong>';
  const tot = document.createElement('div'); tot.className='tiempo-mes';
  tot.innerHTML = '⏱ Total del mes: 📚 Estudio '+cnt('mes-est',est)+' · 😴 Descanso '+cnt('mes-des',des)+' · Total '+cnt('mes-tot',est+des)+
    (conEstudio ? ' · Media por día de estudio '+cnt('mes-media',media)+' ('+conEstudio+' días)' : '')+
    '<br>🎯 Objetivo cumplido en <strong>'+cumplidos+'</strong> de '+dias.length+' días';
  bar.appendChild(tot);
  // Objetivo diario de horas (se guarda en los ajustes y colorea la rejilla, la gráfica y el mapa de calor).
  const metaBox = document.createElement('label'); metaBox.className='tiempo-meta';
  metaBox.appendChild(document.createTextNode('🎯 Objetivo diario '));
  const metaInp = document.createElement('input'); metaInp.type='number'; metaInp.min='0.5'; metaInp.step='0.5'; metaInp.inputMode='decimal';
  metaInp.value = String(Math.round(obj/60*10)/10); metaInp.setAttribute('aria-label','Objetivo diario de horas de estudio');
  metaInp.onchange = ()=>{
    const h = Number(String(metaInp.value).replace(',','.'));
    if(!(h>0)){ metaInp.value = String(Math.round(obj/60*10)/10); return; }
    normalizeState(); state.settings.objetivoMin = Math.round(h*60); scheduleSave();
    refrescarVistasTiempo();
  };
  metaBox.appendChild(metaInp); metaBox.appendChild(document.createTextNode(' h'));
  bar.appendChild(metaBox);
}
var _animarBarras = true;
// Vista del calendario de tiempos: rejilla / lista (en el móvil arranca en lista, como los demás).
var tiempoCalViewMode = 'grid';
try{
  tiempoCalViewMode = localStorage.getItem('tiempoCalViewMode') || (window.matchMedia('(max-width:640px)').matches ? 'list' : 'grid');
}catch(e){
  tiempoCalViewMode = (window.matchMedia && window.matchMedia('(max-width:640px)').matches) ? 'list' : 'grid';
}
function objetivoMin(){ return (state.settings && state.settings.objetivoMin > 0) ? state.settings.objetivoMin : 360; }
function lunesDe(d){ const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay()+6)%7)); return x; }
function estudioDeFecha(dt, plan){
  const iso = fechaLocalISO(dt);
  const info = ((plan[iso.slice(0,7)]||{})[Number(iso.slice(8))]) || {status:'ESTUDIO'};
  return computeTiempoDia(iso, info).estudio;
}
function nivelMeta(est, obj){
  if(!(est>0)) return 0;
  const r = est/obj;
  return r>=1 ? 5 : r>=.75 ? 4 : r>=.5 ? 3 : r>=.25 ? 2 : 1;
}
function renderTiempoCalendar(){
  const host = document.getElementById('tiempoCalHost');
  if(!host) return;
  host.innerHTML = '';
  if(!currentMonthKey){
    host.innerHTML = '<div class="empty-state">Todavía no has añadido ningún mes.<br>Añádelo desde el Calendario de estudio.</div>';
    return;
  }
  const {yy, mm, dias} = tiempoMesDatos();
  const plan = computePlan();
  const hoyISO = hoyLocalISO();
  const obj = objetivoMin();
  const maxMin = Math.max(600, obj, ...dias.map(x=>x.tm.estudio)); // escala mínima de 10 h
  const animar = _animarBarras && calSelectorMode==='tiempos';

  // Gráfica de barras: horas de estudio por día, con una línea en el objetivo diario.
  const chart = document.createElement('div'); chart.className='horas-chart'+(animar?' animar':'');
  chart.setAttribute('aria-label','Horas de estudio por día');
  dias.forEach((x,i)=>{
    const est = x.tm.estudio;
    const col = document.createElement('div');
    col.className = 'horas-col'+(x.iso===hoyISO?' hoy':'')+(x.dow===0||x.dow===6?' finde':'')+(est>=obj?' meta':'');
    const hh = Math.round((est/60)*10)/10;
    col.title = x.dd+' de '+MESES[mm-1]+': '+fmtMin(est)+' de estudio';
    col.innerHTML = '<span class="horas-val">'+(est ? (hh%1===0?hh:String(hh).replace('.',',')) : '')+'</span>'+
      '<div class="horas-barwrap"><i class="horas-meta" style="bottom:'+Math.round(obj/maxMin*100)+'%"></i>'+
      '<div class="horas-bar" style="--i:'+i+';height:'+(est ? Math.max(3, Math.round(est/maxMin*100)) : 0)+'%"></div></div>'+
      '<span class="horas-dia">'+'DLMXJVS'[x.dow]+'</span><span class="horas-num">'+x.dd+'</span>';
    chart.appendChild(col);
  });
  host.appendChild(chart);
  const leyenda = document.createElement('div'); leyenda.className='horas-leyenda';
  leyenda.innerHTML = '<span><i class="lg-meta"></i> Objetivo diario ('+fmtMin(obj)+')</span><span><i class="lg-ok"></i> Objetivo cumplido</span>';
  host.appendChild(leyenda);

  // Totales por semana completa (lunes a domingo) comparados con la semana anterior.
  const primero = new Date(yy, mm-1, 1), ultimo = new Date(yy, mm-1, dias.length);
  const hoyLunes = lunesDe(new Date());
  const wk = document.createElement('div'); wk.className='horas-semanas';
  const mes3 = (dt)=> MESES[dt.getMonth()].slice(0,3).toLowerCase();
  for(let lun = lunesDe(primero); lun <= ultimo; lun = new Date(lun.getFullYear(), lun.getMonth(), lun.getDate()+7)){
    const dom = new Date(lun.getFullYear(), lun.getMonth(), lun.getDate()+6);
    const prev = new Date(lun.getFullYear(), lun.getMonth(), lun.getDate()-7);
    let cur = 0, ant = 0;
    for(let k=0;k<7;k++){
      cur += estudioDeFecha(new Date(lun.getFullYear(), lun.getMonth(), lun.getDate()+k), plan);
      ant += estudioDeFecha(new Date(prev.getFullYear(), prev.getMonth(), prev.getDate()+k), plan);
    }
    const etiqueta = (lun.getMonth()===dom.getMonth()) ? lun.getDate()+'–'+dom.getDate() : lun.getDate()+' '+mes3(lun)+'–'+dom.getDate()+' '+mes3(dom);
    let cmp = '';
    if(cur>0 || ant>0){
      const diff = cur-ant;
      cmp = diff>0 ? ' <em class="sube">▲ +'+fmtMin(diff)+'</em>' : diff<0 ? ' <em class="baja">▼ −'+fmtMin(-diff)+'</em>' : ' <em>= igual</em>';
    }
    const chip = document.createElement('span');
    chip.className = (lun.getTime()===hoyLunes.getTime()) ? 'semana-actual' : '';
    chip.title = 'Comparado con la semana anterior ('+fmtMin(ant)+')';
    chip.innerHTML = 'Sem. '+etiqueta+': <strong>'+fmtMin(cur)+'</strong>'+cmp;
    wk.appendChild(chip);
  }
  host.appendChild(wk);

  if(tiempoCalViewMode==='list'){
    // Lista: un bloque por día, con el desglose de lo que suma (pensada para el móvil).
    const list = document.createElement('div'); list.className='cal-list tiempo-list';
    dias.forEach(x=>{
      const est = x.tm.estudio;
      const item = document.createElement('div');
      item.className = 'cal-list-item tiempo-list-item status-'+x.info.status+(x.iso===hoyISO?' today':'')+(est>=obj ? ' meta-ok' : est>=obj/2 ? ' meta-med' : '');
      const head = document.createElement('div'); head.className='cal-list-head';
      const dateWrap = document.createElement('div'); dateWrap.className='cal-list-date';
      dateWrap.innerHTML = '<span class="cal-list-daynum">'+x.dd+'</span><span class="cal-list-wd">'+DOW[(x.dow===0?6:x.dow-1)]+'</span>';
      head.appendChild(dateWrap);
      const right = document.createElement('div'); right.className='cal-list-head-right';
      if(est>=obj){ const ck = document.createElement('span'); ck.className='tiempo-check'; ck.textContent='🎯 Objetivo'; right.appendChild(ck); }
      if(x.info.status !== 'ESTUDIO'){
        const lbl = document.createElement('span'); lbl.className='off-label';
        lbl.textContent = statusLabel(x.info.status);
        right.appendChild(lbl);
      }
      head.appendChild(right);
      item.appendChild(head);
      const fila = document.createElement('div'); fila.className='tiempo-list-main';
      fila.innerHTML = '<span class="tiempo-big'+(est?'':' vacio')+'">'+(est ? fmtMin(est) : '—')+'</span>'+
        '<span class="tiempo-small">📚 estudio · 😴 '+fmtMin(x.tm.descanso)+' descanso</span>';
      item.appendChild(fila);
      const partes = [];
      if(x.tm.temas) partes.push('Bloque: '+fmtMin(x.tm.temas));
      if(x.tm.clase) partes.push('Clase: '+fmtMin(x.tm.clase));
      if(x.tm.estudioClase) partes.push('Estudio de la clase: '+fmtMin(x.tm.estudioClase));
      if(x.tm.test) partes.push('Test: '+fmtMin(x.tm.test));
      if(x.tm.arrastre) partes.push('Test de arrastre: '+fmtMin(x.tm.arrastre));
      if(x.tm.recuperacion) partes.push('Recuperación: '+fmtMin(x.tm.recuperacion));
      if(x.tm.otras) partes.push('Otras: '+fmtMin(x.tm.otras));
      if(partes.length){
        const det = document.createElement('div'); det.className='tiempo-list-det'; det.textContent = partes.join(' · ');
        item.appendChild(det);
      }
      item.style.cursor = 'pointer';
      hacerCeldaAccesible(item, ()=> openDayModal(x.dd, x.info, 'tiempos'));
      list.appendChild(item);
    });
    host.appendChild(list);
  } else {
  // Rejilla del mes con las horas de cada día bien visibles.
  const grid = document.createElement('div'); grid.className='cal-grid tiempo-grid';
  DOW.forEach(dname=>{
    const dow = document.createElement('div'); dow.className='cal-dow'; dow.textContent = dname.slice(0,3);
    grid.appendChild(dow);
  });
  const firstDow = primero.getDay();
  const leadingBlanks = (firstDow === 0) ? 6 : firstDow - 1;
  for(let i=0;i<leadingBlanks;i++){
    const b = document.createElement('div'); b.className='cal-cell blank'; grid.appendChild(b);
  }
  dias.forEach(x=>{
    const est = x.tm.estudio;
    const cell = document.createElement('div');
    cell.className = 'cal-cell tiempo-cell status-'+x.info.status+(x.iso===hoyISO?' today':'')+(est>=obj ? ' meta-ok' : est>=obj/2 ? ' meta-med' : '');
    const numRow = document.createElement('div'); numRow.className='cal-daynum';
    const dn = document.createElement('span'); dn.textContent = x.dd; numRow.appendChild(dn);
    if(est>=obj){ const ck = document.createElement('span'); ck.className='tiempo-check'; ck.textContent='🎯'; ck.title='Objetivo diario cumplido'; numRow.appendChild(ck); }
    cell.appendChild(numRow);
    const big = document.createElement('div'); big.className='tiempo-big'+(est? '':' vacio');
    big.textContent = est ? fmtMin(est) : '—';
    cell.appendChild(big);
    const sm = document.createElement('div'); sm.className='tiempo-small';
    sm.textContent = '😴 '+fmtMin(x.tm.descanso);
    cell.appendChild(sm);
    cell.style.cursor = 'pointer';
    hacerCeldaAccesible(cell, ()=> openDayModal(x.dd, x.info, 'tiempos'));
    grid.appendChild(cell);
  });
  host.appendChild(grid);
  }

  // Mapa de calor: todo el camino hasta el examen, una casilla por día (más oscuro = más horas).
  const claves = sortedMonthKeys();
  const hoy0 = new Date(); hoy0.setHours(0,0,0,0);
  let ini = claves.length ? new Date(Number(claves[0].slice(0,4)), Number(claves[0].slice(5,7))-1, 1) : new Date(hoy0);
  const ex = nextExamInfo();
  let fin = new Date(Number(ex.iso.slice(0,4)), Number(ex.iso.slice(5,7))-1, Number(ex.iso.slice(8)));
  if(fin < hoy0) fin = new Date(hoy0);
  const heatWrap = document.createElement('div'); heatWrap.className='heat-wrap';
  heatWrap.innerHTML = '<div class="heat-title">🔥 Mapa de calor hasta el examen</div>';
  const scroller = document.createElement('div'); scroller.className='heat-scroll';
  const meses = document.createElement('div'); meses.className='heat-months';
  const cuerpo = document.createElement('div'); cuerpo.className='heat-grid';
  const diasSem = document.createElement('div'); diasSem.className='heat-dow';
  ['L','','X','','V','','D'].forEach(t=>{ const sp=document.createElement('span'); sp.textContent=t; diasSem.appendChild(sp); });
  let semanasN = 0;
  for(let lun = lunesDe(ini); lun <= fin; lun = new Date(lun.getFullYear(), lun.getMonth(), lun.getDate()+7)){
    const lbl = document.createElement('span');
    const finde = new Date(lun.getFullYear(), lun.getMonth(), lun.getDate()+6);
    if(lun.getDate()<=7 || semanasN===0) lbl.textContent = mes3(finde.getDate()<=7 && lun.getMonth()!==finde.getMonth() ? finde : lun);
    meses.appendChild(lbl);
    for(let k=0;k<7;k++){
      const dt = new Date(lun.getFullYear(), lun.getMonth(), lun.getDate()+k);
      const c = document.createElement('i');
      if(dt < ini || dt > fin){ c.className='heat-c vacio'; }
      else {
        const est = estudioDeFecha(dt, plan);
        const iso = fechaLocalISO(dt);
        c.className = 'heat-c l'+nivelMeta(est, obj)+(dt>hoy0?' fut':'')+(iso===hoyISO?' hoy':'');
        c.title = dt.getDate()+' '+mes3(dt)+' '+dt.getFullYear()+': '+(est? fmtMin(est) : 'sin estudio');
      }
      cuerpo.appendChild(c);
    }
    semanasN++;
  }
  scroller.style.setProperty('--semanas', String(semanasN));
  scroller.appendChild(meses); scroller.appendChild(cuerpo);
  const fila = document.createElement('div'); fila.className='heat-row';
  fila.appendChild(diasSem); fila.appendChild(scroller);
  heatWrap.appendChild(fila);
  const leyenda2 = document.createElement('div'); leyenda2.className='heat-legend';
  leyenda2.innerHTML = 'Menos <i class="heat-c l0"></i><i class="heat-c l1"></i><i class="heat-c l2"></i><i class="heat-c l3"></i><i class="heat-c l4"></i><i class="heat-c l5"></i> Más <span>(el más oscuro = objetivo diario cumplido)</span>';
  heatWrap.appendChild(leyenda2);
  host.appendChild(heatWrap);

  if(animar){ _animarBarras = false; }
}
// Al cerrar la ficha del día se repintan las vistas que muestran horas (los campos de tiempo
// se guardan al teclear, pero las vistas no se repintaban hasta la siguiente acción).
function refrescarVistasTiempo(){
  try{ renderTodoCalMonthBar(); renderTodoCalendar(); renderTiempoCalMonthBar(); renderTiempoCalendar(); aplicarContadores(document); celebrarObjetivoSiToca(); }catch(e){ console.error(e); }
}

/* ===================== MICROANIMACIONES Y AVISO DE COPIA ===================== */
// Contadores que «suben» hasta su valor: cualquier elemento con data-countup (número final),
// data-fmt ("min" o "int") y data-countkey. Solo se anima cuando el valor cambia (o es la primera
// vez), para que los repintados constantes de la app no lo repitan sin parar.
var _contadorPrev = {};
function aplicarContadores(root){
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  (root||document).querySelectorAll('[data-countup]').forEach(el=>{
    const fin = Number(el.getAttribute('data-countup'))||0;
    const key = el.getAttribute('data-countkey') || '';
    const fmt = el.getAttribute('data-fmt')==='min' ? fmtMin : (n=> String(Math.round(n)));
    const desde = (key in _contadorPrev) ? _contadorPrev[key] : 0;
    _contadorPrev[key] = fin;
    if(reduce || desde===fin){ el.textContent = fmt(fin); return; }
    const t0 = performance.now(), dur = 700;
    const paso = (t)=>{
      const p = Math.min(1, (t-t0)/dur), e = 1-Math.pow(1-p, 3);
      el.textContent = fmt(desde + (fin-desde)*e);
      if(p<1 && document.body.contains(el)) requestAnimationFrame(paso); else el.textContent = fmt(fin);
    };
    requestAnimationFrame(paso);
  });
}
// «Pop» al marcar o desmarcar cualquier casilla.
document.addEventListener('change', (e)=>{
  const t = e.target;
  if(t && t.matches && t.matches('input[type="checkbox"]')){
    t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop');
  }
});
// Aviso suave si llevas días sin exportar una copia de seguridad.
const BACKUP_AVISO_DIAS = 14;
function renderBackupReminder(){
  let banner = document.getElementById('backupReminder');
  let dias = null;
  const ult = state && state.settings ? state.settings.ultimaCopia : null;
  if(typeof ult==='string' && /^\d{4}-\d{2}-\d{2}$/.test(ult)){
    const p = ult.split('-').map(Number);
    dias = Math.floor((new Date().setHours(0,0,0,0) - new Date(p[0],p[1]-1,p[2]).getTime())/86400000);
  }
  let pospuesto = false;
  try{ pospuesto = (localStorage.getItem('backupSnoozeHasta') === hoyLocalISO()); }catch(e){}
  const mostrar = !pospuesto && (dias===null || dias>=BACKUP_AVISO_DIAS);
  if(!mostrar){ if(banner) banner.style.display='none'; return; }
  if(!banner){
    banner = document.createElement('div'); banner.id='backupReminder'; banner.className='backup-banner';
    const nav = document.querySelector('nav');
    if(nav && nav.parentNode) nav.parentNode.insertBefore(banner, nav.nextSibling); else document.body.prepend(banner);
  }
  banner.style.display='';
  banner.innerHTML = '';
  const txt = document.createElement('span');
  txt.textContent = dias===null ? '💾 Todavía no has exportado ninguna copia de seguridad.' : '💾 Hace '+dias+' días que no exportas una copia de seguridad.';
  const ok = document.createElement('button'); ok.type='button'; ok.className='backup-banner-btn'; ok.textContent='Exportar ahora';
  ok.onclick = ()=>{ exportBackup(); };
  const later = document.createElement('button'); later.type='button'; later.className='backup-banner-btn ghost'; later.textContent='Más tarde';
  later.onclick = ()=>{ try{ localStorage.setItem('backupSnoozeHasta', hoyLocalISO()); }catch(e){} banner.style.display='none'; };
  banner.appendChild(txt); banner.appendChild(ok); banner.appendChild(later);
}

/* ===================== BARRA INFERIOR EN EL MÓVIL ===================== */
// En pantallas estrechas el menú de arriba se sustituye por una barra fija abajo con iconos
// (las secciones principales + «Más»). Los selectores de calendario también van fijos abajo
// (los gestiona el CSS). Todo reutiliza activateTab, así que no cambia ningún comportamiento.
const BARRA_PRINCIPAL = [['calendario','📅','Calendario'], ['clases','🏫','Clases'], ['temario','📖','Temario'], ['simulacros','📝','Simulacros']];
const BARRA_MAS = [['editar','✏️','Editar temario'], ['entrenos','💪','Entrenos'], ['arrastre','📋','Arrastre'], ['recuperar','🔁','Recuperar'], ['progreso','📊','Progreso'], ['ajustes','⚙️','Ajustes']];
function crearBarraInferior(){
  if(document.getElementById('bottomNav')) return;
  const bar = document.createElement('nav'); bar.id='bottomNav'; bar.className='bottom-nav'; bar.setAttribute('aria-label','Navegación principal');
  BARRA_PRINCIPAL.forEach(([tab,ico,txt])=>{
    const b = document.createElement('button'); b.type='button'; b.dataset.tab=tab;
    b.innerHTML = '<span class="bn-ico">'+ico+'</span><span class="bn-txt">'+txt+'</span>';
    b.onclick = ()=>{ cerrarMasSheet(); activateTab(tab); window.scrollTo({top:0}); };
    bar.appendChild(b);
  });
  const mas = document.createElement('button'); mas.type='button'; mas.id='bottomNavMas'; mas.setAttribute('aria-haspopup','true'); mas.setAttribute('aria-expanded','false');
  mas.innerHTML = '<span class="bn-ico">☰</span><span class="bn-txt">Más</span>';
  mas.onclick = ()=>{ const abierta = document.getElementById('bottomMasSheet'); if(abierta) cerrarMasSheet(); else abrirMasSheet(); };
  bar.appendChild(mas);
  document.body.appendChild(bar);
}
function abrirMasSheet(){
  const mas = document.getElementById('bottomNavMas'); if(mas) mas.setAttribute('aria-expanded','true');
  const sheet = document.createElement('div'); sheet.id='bottomMasSheet'; sheet.className='bottom-sheet'; sheet.setAttribute('role','menu');
  BARRA_MAS.forEach(([tab,ico,txt])=>{
    const b = document.createElement('button'); b.type='button'; b.setAttribute('role','menuitem');
    const orig = document.querySelector('.tab-btn[data-tab="'+tab+'"] span[id$="Badge"]');
    const badge = (orig && orig.style.display!=='none' && orig.textContent.trim()) ? ' <em class="bn-badge">'+orig.textContent.trim()+'</em>' : '';
    b.innerHTML = '<span class="bn-ico">'+ico+'</span><span>'+txt+badge+'</span>';
    if(document.querySelector('.tab-btn.active') && document.querySelector('.tab-btn.active').dataset.tab===tab) b.classList.add('active');
    b.onclick = ()=>{ cerrarMasSheet(); activateTab(tab); window.scrollTo({top:0}); };
    sheet.appendChild(b);
  });
  const fondo = document.createElement('div'); fondo.id='bottomMasFondo'; fondo.className='bottom-sheet-fondo'; fondo.onclick = cerrarMasSheet;
  document.body.appendChild(fondo); document.body.appendChild(sheet);
}
function cerrarMasSheet(){
  ['bottomMasSheet','bottomMasFondo'].forEach(id=>{ const el = document.getElementById(id); if(el) el.remove(); });
  const mas = document.getElementById('bottomNavMas'); if(mas) mas.setAttribute('aria-expanded','false');
}
function actualizarBarraInferior(tabName){
  const bar = document.getElementById('bottomNav'); if(!bar) return;
  const enPrincipal = BARRA_PRINCIPAL.some(x=> x[0]===tabName);
  bar.querySelectorAll('button[data-tab]').forEach(b=> b.classList.toggle('active', b.dataset.tab===tabName));
  const mas = document.getElementById('bottomNavMas'); if(mas) mas.classList.toggle('active', !enPrincipal);
}
crearBarraInferior();
(function(){ const act = document.querySelector('.tab-btn.active'); if(act) actualizarBarraInferior(act.dataset.tab); })();

/* ===================== PEQUEÑA CELEBRACIÓN AL CUMPLIR EL OBJETIVO DIARIO ===================== */
function celebrarObjetivoSiToca(){
  try{
    const hoy = hoyLocalISO();
    const mk = hoy.slice(0,7), dd = Number(hoy.slice(8));
    const info = ((computePlan()[mk]||{})[dd]) || {status:'ESTUDIO'};
    const est = computeTiempoDia(hoy, info).estudio;
    const obj = objetivoMin();
    let ya = null; try{ ya = localStorage.getItem('objetivoCelebrado'); }catch(e){}
    if(est < obj){ if(ya===hoy){ try{ localStorage.removeItem('objetivoCelebrado'); }catch(e){} } return; }
    if(ya===hoy) return;
    try{ localStorage.setItem('objetivoCelebrado', hoy); }catch(e){}
    showToast('🎯 ¡Objetivo diario cumplido! '+fmtMin(est)+' de estudio');
    const t = document.getElementById('toast'); if(t){ clearTimeout(t._h); t._h = setTimeout(()=>t.classList.remove('show'), 2600); }
    if(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const base = t ? t.getBoundingClientRect() : {left:window.innerWidth/2-60, top:window.innerHeight-80, width:120};
    ['🎯','✨','⭐','✨','🌟'].forEach((emo,i)=>{
      const sp = document.createElement('span'); sp.className='ob-spark ob-spark-meta'; sp.textContent = emo;
      sp.style.left = (base.left + base.width*(0.1+0.2*i) + window.scrollX)+'px';
      sp.style.top = (base.top + window.scrollY - 6)+'px';
      sp.style.animationDelay = (i*70)+'ms';
      document.body.appendChild(sp);
      setTimeout(()=> sp.remove(), 1300);
    });
    if(navigator.vibrate) navigator.vibrate(30);
  }catch(e){ /* un fallo visual nunca debe romper nada */ }
}

/* ===================== INTERFAZ MÁS LIMPIA ===================== */
// Menú «⋯» de la cabecera: sincronización y cerrar sesión (el buscador, el tema y el indicador de guardado siguen a la vista).
(function iniciarMenuCabecera(){
  const btn = document.getElementById('headerMoreBtn'), menu = document.getElementById('headerMoreMenu');
  if(!btn || !menu) return;
  const cerrar = ()=>{ menu.hidden = true; btn.setAttribute('aria-expanded','false'); };
  btn.onclick = (e)=>{ e.stopPropagation(); const abrir = menu.hidden; menu.hidden = !abrir; btn.setAttribute('aria-expanded', abrir ? 'true' : 'false'); };
  document.addEventListener('click', (e)=>{ if(!menu.hidden && !menu.contains(e.target) && e.target!==btn) cerrar(); });
  document.addEventListener('keydown', (e)=>{ if(e.key==='Escape' && !menu.hidden){ cerrar(); btn.focus(); } });
})();
// Pestañas en el ordenador: solo se ve la sección actual, grande y centrada, y un botón ☰ al lado
// abre un desplegable con todas para elegir. Reutiliza los botones de siempre (activateTab).
const ETIQUETAS_PESTANA = {calendario:['📅','Calendario'], clases:['🏫','Clases'], temario:['📖','Temario y notas'], simulacros:['📝','Simulacros'], editar:['✏️','Editar temario'],
  entrenos:['💪','Entrenos'], arrastre:['📋','Arrastre'], recuperar:['🔁','Recuperar'], progreso:['📊','Progreso'], ajustes:['⚙️','Ajustes']};
function actualizarTituloPestana(tabName){
  const t = document.getElementById('tabsCurrent'); if(!t) return;
  const e = ETIQUETAS_PESTANA[tabName] || ['', tabName];
  t.innerHTML = '<span class="tabs-current-ico" aria-hidden="true">'+e[0]+'</span>'+e[1];
  t.classList.remove('cambia'); void t.offsetWidth; t.classList.add('cambia');
}
(function iniciarMenuPestanas(){
  const nav = document.getElementById('tabsNav');
  const grupos = document.getElementById('tabsGroups');
  if(!nav || !grupos || document.getElementById('tabsBar')) return;
  const bar = document.createElement('div'); bar.className='tabs-bar'; bar.id='tabsBar';
  const btn = document.createElement('button'); btn.type='button'; btn.id='tabsMenuBtn'; btn.className='tabs-menu-btn';
  btn.setAttribute('aria-haspopup','true'); btn.setAttribute('aria-expanded','false'); btn.setAttribute('aria-controls','tabsGroups');
  btn.setAttribute('aria-label','Elegir sección'); btn.title='Elegir sección';
  btn.innerHTML = '<span class="burger" aria-hidden="true"><i></i><i></i><i></i></span><span class="tabs-menu-dot" id="tabsMenuDot" style="display:none;"></span>';
  const actual = document.createElement('h2'); actual.className='tabs-current'; actual.id='tabsCurrent'; actual.setAttribute('aria-live','polite');
  const relleno = document.createElement('span'); relleno.className='tabs-bar-relleno'; relleno.setAttribute('aria-hidden','true');
  bar.appendChild(btn); bar.appendChild(actual); bar.appendChild(relleno);
  nav.insertBefore(bar, nav.firstChild);
  grupos.classList.add('tabs-menu-panel');
  const cerrar = ()=>{ nav.classList.remove('open'); btn.setAttribute('aria-expanded','false'); };
  btn.onclick = (e)=>{ e.stopPropagation(); const abre = !nav.classList.contains('open'); nav.classList.toggle('open', abre); btn.setAttribute('aria-expanded', abre ? 'true' : 'false'); };
  grupos.addEventListener('click', ()=> setTimeout(cerrar, 0));
  document.addEventListener('click', (e)=>{ if(nav.classList.contains('open') && !grupos.contains(e.target) && !btn.contains(e.target)) cerrar(); });
  document.addEventListener('keydown', (e)=>{ if(e.key==='Escape' && nav.classList.contains('open')){ cerrar(); btn.focus(); } });
  // Escalonado de la animación de entrada de cada opción.
  grupos.querySelectorAll('.tab-btn').forEach((b,i)=>{ b.style.setProperty('--i', String(i)); });
  // Punto de aviso en el botón si alguna sección tiene un contador visible.
  const actualizarPunto = ()=>{
    const dot = document.getElementById('tabsMenuDot'); if(!dot) return;
    const hay = Array.from(grupos.querySelectorAll('span[id$="Badge"]')).some(sp=> sp.style.display!=='none' && sp.textContent.trim());
    dot.style.display = hay ? '' : 'none';
  };
  new MutationObserver(actualizarPunto).observe(grupos, {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:['style']});
  actualizarPunto();
  const act = document.querySelector('.tab-btn.active'); actualizarTituloPestana(act ? act.dataset.tab : 'calendario');
})();
// «Más» se marca cuando la pestaña activa es una de las escondidas.
function marcarMasActivo(tabName){
  const b = document.getElementById('tabsMoreBtn'); if(!b) return;
  b.classList.toggle('active', ['entrenos','arrastre','recuperar','progreso','ajustes'].includes(tabName));
}
// Vista simple (Ajustes): oculta lo secundario (mapa de calor, comparación de semanas, desgloses…).
function aplicarVistaSimple(){
  const on = !!(state && state.settings && state.settings.vistaSimple);
  document.documentElement.setAttribute('data-simple', on ? '1' : '0');
}
function renderVistaSimpleBox(){
  const box = document.getElementById('vistaSimpleBox'); if(!box) return;
  aplicarVistaSimple();
  box.innerHTML = '';
  const h = document.createElement('h3'); h.textContent = 'Vista simple';
  h.style.cssText='font-family:var(--font-display);text-transform:uppercase;color:var(--amber-ink);font-size:15px;margin-bottom:8px;';
  box.appendChild(h);
  const lab = document.createElement('label'); lab.style.cssText='display:flex;align-items:flex-start;gap:10px;cursor:pointer;';
  const cb = document.createElement('input'); cb.type='checkbox'; cb.checked = !!state.settings.vistaSimple;
  cb.onchange = ()=>{ state.settings.vistaSimple = cb.checked; scheduleSave(); aplicarVistaSimple(); };
  const sp = document.createElement('span');
  sp.textContent = 'Mostrar solo lo esencial: oculta el mapa de calor, la comparación de semanas, el desglose de horas, el descanso en cada día y la frase motivadora. Puedes volver a la vista completa cuando quieras.';
  lab.appendChild(cb); lab.appendChild(sp); box.appendChild(lab);
}

/* ===================== CALENDARIO "TODO INCLUIDO" =====================
   Cuarta vista de la pestaña Calendario: junta en la misma rejilla lo que hay repartido
   en los otros tres calendarios (tareas de estudio del día + clases + simulacro + notas).
   No guarda nada propio ni sustituye a ninguno: lee de los mismos sitios, y al pulsar un
   día abre la ficha completa del día (openDayModal), desde donde se edita todo. */
function renderTodoCalLegend(){
  const el = document.getElementById('todoCalLegend');
  if(!el) return;
  el.innerHTML = `
    <span><i style="background:var(--red)"></i>Bloque grave</span>
    <span><i style="background:var(--amber)"></i>Bloque menos grave</span>
    <span><i style="background:var(--green)"></i>Leve</span>
    <span><i style="background:var(--blue)"></i>Inglés</span>
    <span><i style="background:#7a5c9c"></i>Examen psicotécnico</span>
    <span><i style="background:#a9531d"></i>Entreno</span>
    <span><i style="background:#6b7368"></i>Orto-grama</span>
    <span><i style="background:#7a9bb5"></i>Clases</span>
    <span><i style="background:#b6543f"></i>Simulacro</span>
  `;
}
function renderTodoCalMonthBar(){
  const bar = document.getElementById('todoCalMonthBar');
  if(!bar) return;
  bar.innerHTML = '';
  const keys = sortedMonthKeys();
  if(!keys.length){
    bar.innerHTML = '<span style="font-family:var(--font-mono);font-size:12px;color:var(--muted);">Añade un mes desde el Calendario de estudio para empezar.</span>';
    return;
  }
  if(!currentMonthKey || !keys.includes(currentMonthKey)) currentMonthKey = keys[keys.length-1];
  const controls = document.createElement('div'); controls.className='month-controls';
  const prevBtn = document.createElement('button'); prevBtn.className='icon-btn'; prevBtn.textContent = '‹'; prevBtn.setAttribute('aria-label','Anterior'); prevBtn.title = 'Anterior';
  prevBtn.onclick = ()=>{ const i=keys.indexOf(currentMonthKey); if(i>0){ currentMonthKey=keys[i-1]; renderAll(); } };
  controls.appendChild(prevBtn);
  const sel = document.createElement('select');
  sel.setAttribute('aria-label','Cambiar de mes');
  keys.forEach(k=>{
    const [y,m] = k.split('-').map(Number);
    const opt = document.createElement('option'); opt.value=k; opt.textContent = MESES[m-1]+' '+y;
    if(k===currentMonthKey) opt.selected = true;
    sel.appendChild(opt);
  });
  sel.onchange = ()=>{ currentMonthKey = sel.value; renderAll(); };
  controls.appendChild(sel);
  const nextBtn = document.createElement('button'); nextBtn.className='icon-btn'; nextBtn.textContent = '›'; nextBtn.setAttribute('aria-label','Siguiente'); nextBtn.title = 'Siguiente';
  nextBtn.onclick = ()=>{ const i=keys.indexOf(currentMonthKey); if(i<keys.length-1){ currentMonthKey=keys[i+1]; renderAll(); } };
  controls.appendChild(nextBtn);
  bar.appendChild(controls);
  const info = document.createElement('span');
  info.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--muted);margin-left:auto;';
  info.textContent = 'Estudio + clases + simulacros + aviso personal';
  bar.appendChild(info);

}
/* Bloque de contenido de un día en la vista "todo incluido": las tres capas, cada una con
   su etiqueta, y solo las que tengan algo (las clases y el simulacro solo salen si existen,
   para que un día normal no se llene de "sin nada"). */
function buildTodoDayContent(d, info, compact){
  const frag = document.createDocumentFragment();
  const addSub = (label, node)=>{
    const sec = document.createElement('div'); sec.className='todo-sec';
    const lbl = document.createElement('div'); lbl.className='todo-sec-label'; lbl.textContent = label;
    sec.appendChild(lbl);
    sec.appendChild(node);
    frag.appendChild(sec);
  };

  if(info.status === 'ESTUDIO' && Array.isArray(info.temasDelDia)){
    addSub('Estudio', buildTasksBlock(d, info, compact));
  } else {
    // En los días que no son de estudio, la nota del día la pintamos aquí (en los de
    // estudio ya la incluye buildTasksBlock al final de las tareas).
    { const bz = baremoResumenEl(currentMonthKey+'-'+pad2(d)); if(bz) addSub('Baremo', bz); }
    const noteTxt = state.notes[dayNoteKey(currentMonthKey, d)];
    if(noteTxt){
      const noteRow = document.createElement('div');
      noteRow.className = 'task-row day-note-preview';
      const maxLen = compact ? 34 : 140;
      const preview = noteTxt.length>maxLen ? noteTxt.slice(0,maxLen)+'…' : noteTxt;
      noteRow.innerHTML = '<span class="tag tag-nota">NOTA</span><span class="task-txt">'+preview.replace(/</g,'&lt;')+'</span>';
      addSub('Notas', noteRow);
    }
  }

  {
    const tm = computeTiempoDia(currentMonthKey+'-'+pad2(d), info);
    const tl = document.createElement('div'); tl.className='todo-tiempo';
    tl.innerHTML = '<span title="Horas de estudio">📚 '+fmtMin(tm.estudio)+'</span>';
    if(tm.estudio>0) addSub('Tiempo', tl);
  }

  const claseEntry = (state.claseCal[currentMonthKey] && state.claseCal[currentMonthKey][d]) || {};
  const tieneClase = ['conocimientos','ingles','psico','psicoExtra','orto','gram','seminarios'].some(k=> Array.isArray(claseEntry[k]) && claseEntry[k].length) || !!claseEntry.nota;
  if(tieneClase){
    const pills = document.createElement('div'); pills.className='cclase-pills';
    pills.innerHTML = buildClasePillsHTML(claseEntry, compact ? 24 : 120);
    addSub('Clases', pills);
  }

  const sim = buscarSimulacroPorFecha(simFechaDia(currentMonthKey, d));
  if(sim){
    const pills = document.createElement('div'); pills.className='cclase-pills';
    pills.innerHTML = simCalPillsHTML(sim);
    addSub('Simulacro', pills);
  }

  // Recordatorio breve del Calendario personal: solo cuántas tareas hay ese día (el detalle
  // —título, hora, duración— se ve y se edita únicamente en el Calendario personal).
  const nPers = agendaDia(currentMonthKey+'-'+pad2(d)).length;
  if(nPers){
    const pill = document.createElement('div'); pill.className = 'todo-personal';
    pill.textContent = compact ? ('📝 '+nPers) : ('📝 '+nPers+(nPers===1 ? ' tarea personal' : ' tareas personales'));
    pill.title = 'Hay '+nPers+(nPers===1 ? ' tarea' : ' tareas')+' en el Calendario personal';
    addSub('Personal', pill);
  }

  return frag;
}
function renderTodoCalendar(){
  if(typeof todoCalViewMode !== 'undefined' && todoCalViewMode === 'list') renderTodoCalendarList();
  else renderTodoCalendarGrid();
}
function renderTodoCalendarGrid(){
  const host = document.getElementById('todoCalHost');
  if(!host) return;
  host.innerHTML = '';
  if(!currentMonthKey){
    host.innerHTML = '<div class="empty-state">Todavía no has añadido ningún mes.<br>Añádelo desde el Calendario de estudio.</div>';
    return;
  }
  const [y,m] = currentMonthKey.split('-').map(Number);
  const nDays = daysInMonth(y,m);
  const plan = computePlan();
  const monthPlan = plan[currentMonthKey] || {};
  const now = new Date();
  const isCurrentMonth = (y===now.getFullYear() && m===(now.getMonth()+1));

  const grid = document.createElement('div'); grid.className='cal-grid todo-grid';
  DOW.forEach(dname=>{
    const dow = document.createElement('div'); dow.className='cal-dow'; dow.textContent = dname.slice(0,3);
    grid.appendChild(dow);
  });
  const firstDow = new Date(y, m-1, 1).getDay();
  const leadingBlanks = (firstDow === 0) ? 6 : firstDow - 1;
  for(let i=0;i<leadingBlanks;i++){
    const b = document.createElement('div'); b.className='cal-cell blank'; grid.appendChild(b);
  }

  for(let d=1; d<=nDays; d++){
    const info = monthPlan[d] || {status:'ESTUDIO'};
    const cell = document.createElement('div');
    cell.className = 'cal-cell todo-cell status-'+info.status;
    { const nv = nivelMeta(computeTiempoDia(currentMonthKey+'-'+pad2(d), info).estudio, objetivoMin()); if(nv>0) cell.classList.add('carga-'+nv); }
    if(isCurrentMonth && d===now.getDate()){ cell.classList.add('today'); cell.id = 'todayTodoCell'; }

    const numRow = document.createElement('div'); numRow.className='cal-daynum';
    const jsDow = (info.dow===undefined || info.dow===null) ? new Date(y, m-1, d).getDay() : info.dow;
    const leftWrap = document.createElement('span'); leftWrap.className='cal-daynum-left';
    const dnSpan = document.createElement('span'); dnSpan.textContent = d;
    leftWrap.appendChild(dnSpan);
    const badge = dayCompletionBadge(info);
    if(badge) leftWrap.appendChild(badge);
    numRow.appendChild(leftWrap);
    const wdSpan = document.createElement('span'); wdSpan.className='wd'; wdSpan.textContent = DOW_SHORT[(jsDow===0?6:jsDow-1)];
    numRow.appendChild(wdSpan);
    cell.appendChild(numRow);

    if(info.status !== 'ESTUDIO'){
      const lbl = document.createElement('div'); lbl.className='off-label'; lbl.style.fontSize='9px';
      lbl.textContent = statusLabel(info.status);
      cell.appendChild(lbl);
    }
    cell.appendChild(buildTodoDayContent(d, info, true));

    cell.style.cursor = 'pointer';
    hacerCeldaAccesible(cell, ()=> openDayModal(d, info, 'todo'));
    grid.appendChild(cell);
  }
  host.appendChild(grid);
}
function renderTodoCalendarList(){
  const host = document.getElementById('todoCalHost');
  if(!host) return;
  host.innerHTML = '';
  if(!currentMonthKey){
    host.innerHTML = '<div class="empty-state">Todavía no has añadido ningún mes.<br>Añádelo desde el Calendario de estudio.</div>';
    return;
  }
  const [y,m] = currentMonthKey.split('-').map(Number);
  const nDays = daysInMonth(y,m);
  const plan = computePlan();
  const monthPlan = plan[currentMonthKey] || {};
  const now = new Date();
  const isCurrentMonth = (y===now.getFullYear() && m===(now.getMonth()+1));

  const list = document.createElement('div'); list.className='cal-list';
  for(let d=1; d<=nDays; d++){
    const info = monthPlan[d] || {status:'ESTUDIO'};
    const jsDow = (info.dow===undefined || info.dow===null) ? new Date(y, m-1, d).getDay() : info.dow;
    const item = document.createElement('div');
    item.className = 'cal-list-item todo-list-item status-'+info.status;
    if(isCurrentMonth && d===now.getDate()){ item.classList.add('today'); item.id = 'todayTodoListItem'; }

    const head = document.createElement('div'); head.className='cal-list-head';
    const dateWrap = document.createElement('div'); dateWrap.className='cal-list-date';
    dateWrap.innerHTML = '<span class="cal-list-daynum">'+d+'</span><span class="cal-list-wd">'+DOW[(jsDow===0?6:jsDow-1)]+'</span>';
    head.appendChild(dateWrap);
    const headRight = document.createElement('div'); headRight.className='cal-list-head-right';
    const badge = dayCompletionBadge(info);
    if(badge) headRight.appendChild(badge);
    if(info.status !== 'ESTUDIO'){
      const lbl = document.createElement('span'); lbl.className='off-label';
      lbl.textContent = statusLabel(info.status);
      headRight.appendChild(lbl);
    }
    head.appendChild(headRight);
    item.appendChild(head);

    item.appendChild(buildTodoDayContent(d, info, false));

    item.style.cursor = 'pointer';
    hacerCeldaAccesible(item, ()=> openDayModal(d, info, 'todo'));
    list.appendChild(item);
  }
  host.appendChild(list);
}
function openSimDayModal(d, jsDow){
  const [y,m] = currentMonthKey.split('-').map(Number);
  document.getElementById('simDayModalTitle').textContent = d+' de '+MESES[m-1]+' '+y;
  document.getElementById('simDayModalSub').textContent = DOW[(jsDow===0?6:jsDow-1)];
  const fecha = simFechaDia(currentMonthKey, d);
  const body = document.getElementById('simDayModalBody');
  body.innerHTML = '';
  body.classList.add('dia-card','ds-tono-sim');

  const refreshEverything = ()=>{
    renderSimCalendar();
    renderSimulacrosList();
    renderSimulacrosPendientes();
    renderHomeDash();
  };

  const row = document.createElement('div'); row.className='clase-select-row';
  row.innerHTML = '<label>Simulacro</label>';
  const sel = document.createElement('select');
  sel.setAttribute('aria-label','Simulacro');
  sel.appendChild(new Option('— Ninguno —',''));
  sel.appendChild(new Option('Sí, hubo simulacro','SIMULACRO'));
  sel.value = buscarSimulacroPorFecha(fecha) ? 'SIMULACRO' : '';
  sel.onchange = ()=>{
    if(sel.value==='SIMULACRO'){
      if(!buscarSimulacroPorFecha(fecha)) crearSimulacroEnFecha(fecha, d, m, y);
      scheduleSave();
      refreshEverything();
      openSimDayModal(d, jsDow); // repinta el modal ya con los campos de edición
    } else {
      const sim = buscarSimulacroPorFecha(fecha);
      if(sim){
        const label = sim.nombre || 'este simulacro';
        const tieneAlgo = !!(sim.nota || sim.conocimientos!=null || sim.ingles!=null || sim.psico!=null || sim.orto || sim.gram);
        if(tieneAlgo && !confirm('«'+label+'» se quitará de este día. No se pierde nada: pasa al tablón de «Simulacros pendientes», de donde podrás colocarlo en otro día más adelante. ¿Seguro?')){
          sel.value = 'SIMULACRO';
          return;
        }
        devolverSimulacroAPendientes(sim);
        refreshEverything();
        openSimDayModal(d, jsDow);
      }
    }
  };
  row.appendChild(sel);
  body.appendChild(row);

  const sim = buscarSimulacroPorFecha(fecha);
  if(sim){
    const nameRow = document.createElement('div'); nameRow.className='clase-note-row';
    nameRow.innerHTML = '<label for="simNombreInp">Nombre del simulacro</label>';
    const nameInp = document.createElement('input');
    nameInp.type = 'text'; nameInp.id = 'simNombreInp'; nameInp.className='sim-name-input';
    nameInp.value = sim.nombre || '';
    nameInp.setAttribute('aria-label','Nombre del simulacro');
    nameInp.oninput = ()=>{ sim.nombre = nameInp.value; scheduleSave(); };
    nameInp.onblur = refreshEverything;
    nameRow.appendChild(nameInp);
    body.appendChild(nameRow);

    // Notas y puntuaciones (conocimientos, inglés, psicotécnico, ortografía, gramática)
    // editables aquí mismo, sin tener que ir a la pestaña Simulacros.
    body.appendChild(buildSimScoreFields(sim, {onChange: refreshEverything}));

    const notaRow = document.createElement('div'); notaRow.className='clase-note-row';
    notaRow.innerHTML = '<label for="simNotaTa">Sensaciones / notas</label>';
    const notaTa = document.createElement('textarea');
    notaTa.id = 'simNotaTa'; notaTa.className = 'note-inline';
    notaTa.placeholder = 'Sensaciones, aciertos, fallos a repasar…';
    notaTa.value = sim.nota || '';
    notaTa.oninput = ()=>{ sim.nota = notaTa.value; scheduleSave(); };
    notaTa.onblur = refreshEverything;
    notaRow.appendChild(notaTa);
    body.appendChild(notaRow);

    const goBtn = document.createElement('button');
    goBtn.type = 'button'; goBtn.className = 'btn small ghost';
    goBtn.style.marginTop = '10px';
    goBtn.textContent = 'Ver todos los simulacros en su pestaña →';
    goBtn.onclick = ()=>{
      document.getElementById('simDayModal').classList.remove('open');
      const tabBtn = document.querySelector('.tab-btn[data-tab="simulacros"]');
      if(tabBtn) tabBtn.click();
    };
    body.appendChild(goBtn);
  } else {
    // Sin simulacro todavía en este día: si hay algo en el tablón de pendientes, se puede
    // colocar aquí directamente en vez de crear uno nuevo desde cero.
    const pendWrap = document.createElement('div'); pendWrap.style.marginTop = '16px';
    body.appendChild(pendWrap);
    const list = ensureSimulacrosPendientes().slice().sort((a,b)=> (a.disponibleDesde||'').localeCompare(b.disponibleDesde||''));
    if(list.length){
      const lbl = document.createElement('div');
      lbl.style.cssText = 'font-family:var(--font-mono);font-size:12px;text-transform:uppercase;color:var(--cream-dim);letter-spacing:.05em;margin-bottom:6px;';
      lbl.textContent = 'O coloca aquí un simulacro pendiente';
      pendWrap.appendChild(lbl);
      const opts = document.createElement('div'); opts.className = 'clase-quiz-options';
      list.forEach(item=>{
        const isBlocked = !!(item.disponibleDesde && item.disponibleDesde > fecha);
        const b = document.createElement('button'); b.type='button'; b.className='clase-quiz-opt';
        b.textContent = (item.nombre||'Simulacro') + (isBlocked ? ' (disponible desde '+formatFechaEs(item.disponibleDesde)+')' : '');
        if(isBlocked){
          b.disabled = true;
          b.title = 'Este simulacro estará disponible a partir del '+formatFechaEs(item.disponibleDesde);
        } else {
          b.onclick = ()=>{
            colocarSimulacroPendienteEnFecha(item.id, fecha);
            refreshEverything();
            openSimDayModal(d, jsDow);
          };
        }
        opts.appendChild(b);
      });
      pendWrap.appendChild(opts);
    }
  }

  document.getElementById('simDayModal').classList.add('open');
}
document.getElementById('closeSimDayModal').onclick = ()=> document.getElementById('simDayModal').classList.remove('open');
document.getElementById('simDayModal').addEventListener('click', e=>{ if(e.target.id==='simDayModal') e.currentTarget.classList.remove('open'); });

/* ===================== RENDER: RECUPERAR ===================== */
const _recForm = {materia:'bloques', bloque:1, key:'', test:'general'};
const _recAbiertos = new Set(); // todos los grupos empiezan cerrados
const REC_MATERIAS = [['bloques','Bloques'],['leves','Leves'],['ingles','Inglés'],['iexam','Examen inglés'],['psico','Psicotécnicos']];
function buildRecuperarForm(host){
  host.innerHTML = '';
  const cat = catalogoRecuperar();
  const box = document.createElement('div'); box.className = 'rec-form';
  const tit = document.createElement('div'); tit.className = 'rec-form-tit'; tit.textContent = '➕ Añadir un tema a mano';
  box.appendChild(tit);
  const fila = document.createElement('div'); fila.className = 'rec-form-fila';
  const mkSel = (aria)=>{ const x = document.createElement('select'); x.className = 'rec-sel'; x.setAttribute('aria-label', aria); return x; };
  const repintar = ()=> buildRecuperarForm(host);

  const selMat = mkSel('Materia');
  REC_MATERIAS.forEach(([v,t])=>{ const o = document.createElement('option'); o.value = v; o.textContent = t; if(v===_recForm.materia) o.selected = true; selMat.appendChild(o); });
  selMat.onchange = ()=>{ _recForm.materia = selMat.value; _recForm.key = ''; repintar(); };
  fila.appendChild(selMat);

  if(_recForm.materia === 'bloques'){
    const selBl = mkSel('Bloque');
    Object.keys(BLOCKS).map(Number).sort((x,y)=>x-y).forEach(n=>{
      const o = document.createElement('option'); o.value = String(n);
      o.textContent = 'Bloque '+n+(BLOCKS[n].graves ? ' (grave)' : ' (menos grave)');
      if(n === Number(_recForm.bloque)) o.selected = true; selBl.appendChild(o);
    });
    selBl.onchange = ()=>{ _recForm.bloque = Number(selBl.value); _recForm.key = ''; repintar(); };
    fila.appendChild(selBl);
  }

  let temas = cat.items.filter(it=> it.materia === _recForm.materia);
  if(_recForm.materia === 'bloques') temas = temas.filter(it=> it.bloque === Number(_recForm.bloque));
  if(!temas.some(it=> it.key === _recForm.key)) _recForm.key = temas.length ? temas[0].key : '';
  const selTema = mkSel('Tema');
  temas.forEach(it=>{
    const o = document.createElement('option'); o.value = it.key;
    o.textContent = it.materia==='bloques' ? (it.label.replace(/^B\d+ · /,'') + (it.detalle && it.label.indexOf(it.detalle)===-1 ? ' — '+it.detalle : ''))
      : (it.detalle && it.label.indexOf(it.detalle)===-1 ? it.label+' — '+it.detalle : it.label);
    if(it.key === _recForm.key) o.selected = true; selTema.appendChild(o);
  });
  selTema.onchange = ()=>{ _recForm.key = selTema.value; };
  fila.appendChild(selTema);

  let selTest = null;
  if(_recForm.materia === 'ingles'){
    selTest = mkSel('Qué test de inglés');
    ['general'].concat(INGLES_TEXTOS).forEach(id=>{
      const o = document.createElement('option'); o.value = id; o.textContent = slotEtiqueta(id);
      if(id === _recForm.test) o.selected = true; selTest.appendChild(o);
    });
    selTest.onchange = ()=>{ _recForm.test = selTest.value; };
    fila.appendChild(selTest);
  }

  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn small'; btn.textContent = 'Añadir a Recuperar';
  btn.onclick = ()=>{
    if(!_recForm.key) return;
    anadirRecuperarManual(_recForm.key, selTest ? selTest.value : 'general');
  };
  fila.appendChild(btn);
  box.appendChild(fila);
  host.appendChild(box);
}
const _recFiltro = {q:'', orden:'temario', prog:'todos'};
const _recSel = new Set();      // temas seleccionados en la pestaña (para acciones en bloque)
let _recFechaBulk = '';         // fecha elegida para «Recuperados» en bloque
// Al sugerir día, no se apilan más de estos temas en un mismo descanso (se cambia en Ajustes; por defecto 3).
function recMaxPorDia(){ const n = Number(state.settings && state.settings.recuperarMaxDia); return n >= 1 ? n : 3; }
const REC_DIAS_AVISO = 7, REC_DIAS_ALTO = 14;
function recId(it){ return it.key+'|'+it.vuelta+'|'+(it.slot||''); }
// Programado para un día que ya pasó y sin recuperar.
function recVencido(it){ return !it.s.recuperado && !!it.s.recDia && it.s.recDia < todayISO(); }
function diasEntre(isoA, isoB){
  const [a1,a2,a3] = isoA.split('-').map(Number), [b1,b2,b3] = isoB.split('-').map(Number);
  return Math.round((Date.UTC(b1,b2-1,b3) - Date.UTC(a1,a2-1,a3)) / 86400000);
}
function siguienteDiaISO(iso){
  const [y,m,d] = iso.split('-').map(Number); const dt = new Date(y, m-1, d+1);
  return dt.getFullYear()+'-'+pad2(dt.getMonth()+1)+'-'+pad2(dt.getDate());
}
function fechaCortaRec(iso){ if(!iso) return ''; const [y,m,d] = iso.split('-').map(Number); return d+' '+MESES[m-1].slice(0,3).toLowerCase()+' '+y; }
// Primer día libre (desde esa fecha) para recuperar: primero los días marcados como «Recuperación» y, si no
// queda ninguno, los de DESCANSO. Sin simulacro y con sitio (máx. recMaxPorDia() temas ese día).
function proximoDiaDescanso(desdeISO){
  const claves = sortedMonthKeys();
  const buscar = (estado)=>{
    for(let i=0;i<claves.length;i++){
      const mk = claves[i];
      const [y,m] = mk.split('-').map(Number);
      const n = daysInMonth(y,m);
      const days = (state.months[mk] && state.months[mk].days) || {};
      for(let d=1; d<=n; d++){
        const f = mk+'-'+pad2(d);
        if(f < desdeISO) continue;
        const estDia = days[d];
        if(estado === 'RECUPERACION' ? !esDiaRecup(estDia) : estDia !== estado) continue;
        if(estDia !== 'SIMULACRO' && buscarSimulacroPorFecha(f)) continue;
        if(recuperarDelDia(f).length >= recMaxPorDia()) continue;
        return f;
      }
    }
    return null;
  };
  return buscar('RECUPERACION') || buscar('DESCANSO');
}
// Asigna (o reasigna) el tema al próximo descanso libre. Devuelve la fecha o null si no hay.
function programarRecuperar(it){
  const hoy = todayISO();
  const desde = (it.s.recDia && it.s.recDia >= hoy) ? siguienteDiaISO(it.s.recDia) : hoy;
  const f = proximoDiaDescanso(desde);
  if(!f) return null;
  it.s.recDia = f;
  return f;
}
// Quita el tema de Recuperar: vuelve a su estado normal (pendiente) en Temario.
function quitarDeRecuperar(it){
  it.s.mode = 'pendiente';
  delete it.s.recDesde; delete it.s.recDia; delete it.s.recuperado;
}
// Datos resumidos para el panel de Inicio y las estadísticas.
function recuperarResumen(){
  const todos = collectRecuperar();
  const pend = todos.filter(x=> !x.s.recuperado);
  const hoy = todayISO();
  let masAntiguo = null;
  pend.forEach(x=>{ if(x.s.recDesde){ const d = diasEntre(x.s.recDesde, hoy); if(masAntiguo===null || d>masAntiguo) masAntiguo = d; } });
  const hechos = todos.filter(x=> x.s.recuperado);
  const esteMes = hechos.filter(x=> x.s.recuperado.slice(0,7) === hoy.slice(0,7)).length;
  const esperas = hechos.filter(x=> x.s.recDesde).map(x=> Math.max(0, diasEntre(x.s.recDesde, x.s.recuperado)));
  const media = esperas.length ? esperas.reduce((p,q)=>p+q,0)/esperas.length : null;
  return {
    pend: pend.length, hechos: hechos.length, esteMes, masAntiguo, media,
    sinDia: pend.filter(x=> !x.s.recDia).length,
    conDia: pend.filter(x=> x.s.recDia).length,
    hoyN: pend.filter(x=> x.s.recDia === hoy).length,
    vencidos: pend.filter(recVencido).length
  };
}
// Abre la pestaña Recuperar ya filtrada (hoy / vencidos / todos), p. ej. desde el panel de Inicio.
function abrirRecuperarConFiltro(prog){
  _recFiltro.prog = prog || 'todos'; _recFiltro.q = ''; _recSel.clear();
  const th = document.getElementById('recuperarToolsHost');
  if(th) buildRecuperarTools(th);
  const tb = document.querySelector('.tab-btn[data-tab="recuperar"]');
  if(tb && !tb.classList.contains('active')) tb.click();
  renderRecuperar();
}
function buildRecuperarTools(host){
  host.innerHTML = '';
  const box = document.createElement('div'); box.className = 'rec-tools';
  const q = document.createElement('input'); q.type = 'search'; q.className = 'rec-buscar';
  q.placeholder = '🔎 Buscar tema…'; q.value = _recFiltro.q; q.setAttribute('aria-label', 'Buscar entre los temas de Recuperar');
  q.oninput = ()=>{ _recFiltro.q = q.value; renderRecuperar(); };
  box.appendChild(q);
  const ord = document.createElement('select'); ord.className = 'rec-sel'; ord.setAttribute('aria-label', 'Ordenar');
  [['temario','Orden del temario'],['antiguos','Más antiguos primero'],['recientes','Más recientes primero']].forEach(([v,t])=>{
    const o = document.createElement('option'); o.value = v; o.textContent = t; if(v===_recFiltro.orden) o.selected = true; ord.appendChild(o);
  });
  ord.onchange = ()=>{ _recFiltro.orden = ord.value; renderRecuperar(); };
  box.appendChild(ord);
  const pr = document.createElement('select'); pr.className = 'rec-sel'; pr.setAttribute('aria-label', 'Filtrar por día asignado');
  [['todos','Todos'],['hoy','Programados para hoy'],['vencidos','Vencidos (se pasó el día)'],['sin','Sin día asignado'],['con','Con día asignado']].forEach(([v,t])=>{
    const o = document.createElement('option'); o.value = v; o.textContent = t; if(v===_recFiltro.prog) o.selected = true; pr.appendChild(o);
  });
  pr.onchange = ()=>{ _recFiltro.prog = pr.value; renderRecuperar(); };
  box.appendChild(pr);
  host.appendChild(box);
}
function renderRecuperar(){
  const host = document.getElementById('recuperarHost');
  const items = collectRecuperar();
  const pend = items.filter(x=> !x.s.recuperado);
  const hechos = items.filter(x=> x.s.recuperado);
  const badge = document.getElementById('recuperarBadge');
  if(badge){ badge.textContent = pend.length; badge.style.display = pend.length ? '' : 'none'; }
  if(!host) return;
  const formHost = document.getElementById('recuperarFormHost');
  if(formHost && !formHost.firstChild) buildRecuperarForm(formHost);
  const toolsHost = document.getElementById('recuperarToolsHost');
  if(toolsHost && !toolsHost.firstChild) buildRecuperarTools(toolsHost);
  host.innerHTML = '';

  // La selección solo puede contener temas que siguen pendientes.
  const idsPend = new Set(pend.map(recId));
  Array.from(_recSel).forEach(id=>{ if(!idsPend.has(id)) _recSel.delete(id); });

  // ----- filtros -----
  const q = _recFiltro.q.trim().toLowerCase();
  const pasa = (x)=> !q || (x.label+' '+(x.detalle||'')+' '+x.grupo+' '+(x.slot ? slotEtiqueta(x.slot) : '')).toLowerCase().indexOf(q) !== -1;
  let pendVis = pend.filter(pasa);
  if(_recFiltro.prog === 'sin') pendVis = pendVis.filter(x=> !x.s.recDia);
  if(_recFiltro.prog === 'con') pendVis = pendVis.filter(x=> !!x.s.recDia);
  if(_recFiltro.prog === 'hoy') pendVis = pendVis.filter(x=> x.s.recDia === todayISO());
  if(_recFiltro.prog === 'vencidos') pendVis = pendVis.filter(recVencido);
  const hechosVis = hechos.filter(pasa);

  // ----- estadísticas -----
  const rs = recuperarResumen();
  const stats = document.createElement('div'); stats.className = 'rec-stats';
  const stat = (valor, etiqueta, clase)=>{
    const b = document.createElement('div'); b.className = 'rec-stat'+(clase ? ' '+clase : '');
    const v = document.createElement('div'); v.className = 'rec-stat-v'; v.textContent = valor;
    const l = document.createElement('div'); l.className = 'rec-stat-l'; l.textContent = etiqueta;
    b.appendChild(v); b.appendChild(l); stats.appendChild(b);
  };
  stat(String(rs.pend), 'pendientes'+(rs.pend ? ' ('+rs.sinDia+' sin día)' : ''), rs.pend ? 'warn' : '');
  if(rs.vencidos) stat(String(rs.vencidos), 'programados que se pasaron', 'alto');
  stat(rs.masAntiguo===null ? '—' : rs.masAntiguo+(rs.masAntiguo===1?' día':' días'), 'el más antiguo esperando', rs.masAntiguo!==null && rs.masAntiguo>=REC_DIAS_ALTO ? 'alto' : '');
  stat(String(rs.esteMes), 'recuperados este mes');
  stat(rs.media===null ? '—' : (Math.round(rs.media*10)/10).toString().replace('.',',')+' d', 'espera media hasta recuperar');
  host.appendChild(stats);

  const resumen = document.createElement('div'); resumen.className = 'rec-resumen';
  resumen.textContent = pend.length
    ? pend.length+' tema'+(pend.length!==1?'s':'')+' por recuperar · '+REC_MATERIAS.map(([mat,nom])=>({nom, n:pend.filter(x=>x.materia===mat).length})).filter(x=>x.n).map(x=>x.nom+' '+x.n).join(' · ')
    : 'No tienes nada pendiente de recuperar';
  host.appendChild(resumen);

  // Aviso de vencidos: lo que programaste para un día que ya pasó y no recuperaste.
  if(rs.vencidos){
    const av = document.createElement('div'); av.className = 'rec-aviso';
    const t = document.createElement('span');
    t.textContent = '⚠ '+rs.vencidos+' tema'+(rs.vencidos!==1?'s':'')+' programado'+(rs.vencidos!==1?'s':'')+' para un día que ya pasó sin recuperarse.';
    av.appendChild(t);
    const b1 = document.createElement('button'); b1.type = 'button'; b1.className = 'btn small'; b1.textContent = '📅 Reprogramar vencidos';
    b1.onclick = ()=>{
      let ok = 0, ultima = null;
      pend.filter(recVencido).sort((x,y)=> x.orden-y.orden).forEach(x=>{ const f = programarRecuperar(x); if(f){ ok++; ultima = f; } });
      scheduleSave();
      showToast(ok ? ok+' reprogramado'+(ok!==1?'s':'')+' (hasta el '+fechaCortaRec(ultima)+')'+(ok<rs.vencidos ? ' · no quedan más descansos libres' : '') : 'No hay días de descanso libres en los meses creados');
      renderRecuperar();
    };
    av.appendChild(b1);
    if(_recFiltro.prog !== 'vencidos'){
      const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'btn small ghost'; b2.textContent = 'Ver solo vencidos';
      b2.onclick = ()=> abrirRecuperarConFiltro('vencidos');
      av.appendChild(b2);
    }
    host.appendChild(av);
  }

  // ----- barra de acciones en bloque -----
  const barra = document.createElement('div'); barra.className = 'rec-bulk';
  host.appendChild(barra);
  const limpiarYPintar = ()=>{ _recSel.clear(); renderRecuperar(); };
  const pintarBarra = ()=>{
    barra.innerHTML = '';
    if(!pendVis.length){ barra.style.display = 'none'; return; }
    barra.style.display = '';
    const sel = pend.filter(x=> _recSel.has(recId(x)));
    const mkBtn = (txt, cls, fn)=>{ const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small '+cls; b.textContent = txt; b.onclick = fn; barra.appendChild(b); return b; };
    if(!sel.length){
      mkBtn('☐ Seleccionar todo lo visible ('+pendVis.length+')', 'ghost', ()=>{ pendVis.forEach(x=> _recSel.add(recId(x))); renderRecuperar(); });
      return;
    }
    const lbl = document.createElement('span'); lbl.className = 'rec-bulk-n'; lbl.textContent = sel.length+' seleccionado'+(sel.length!==1?'s':'');
    barra.appendChild(lbl);
    const inp = document.createElement('input'); inp.type = 'date'; inp.className = 'rec-fecha';
    inp.value = _recFechaBulk || todayISO(); inp.setAttribute('aria-label', 'Fecha de recuperación para los seleccionados');
    inp.onchange = ()=>{ _recFechaBulk = inp.value; };
    barra.appendChild(inp);
    mkBtn('✓ Recuperados', '', ()=>{
      if(!inp.value) return;
      sel.forEach(x=> marcarRecuperado(x, inp.value));
      scheduleSave(); showToast(sel.length+' recuperado'+(sel.length!==1?'s':'')+' el '+fechaCortaRec(inp.value));
      limpiarYPintar();
    });
    mkBtn('📅 Programar', 'ghost', ()=>{
      let ok = 0, ultima = null;
      sel.sort((x,y)=> x.orden-y.orden).forEach(x=>{ const f = programarRecuperar(x); if(f){ ok++; ultima = f; } });
      scheduleSave();
      showToast(ok ? ok+' programado'+(ok!==1?'s':'')+' en días de descanso (hasta el '+fechaCortaRec(ultima)+')'+(ok<sel.length ? ' · no quedan más descansos libres' : '') : 'No hay días de descanso libres en los meses creados');
      limpiarYPintar();
    });
    mkBtn('Sin día', 'ghost', ()=>{ sel.forEach(x=>{ delete x.s.recDia; }); scheduleSave(); limpiarYPintar(); });
    mkBtn('Quitar de Recuperar', 'ghost', ()=>{
      if(!confirm('¿Quitar '+sel.length+' tema'+(sel.length!==1?'s':'')+' de Recuperar? Vuelven a su estado normal (pendiente) en Temario.')) return;
      sel.forEach(quitarDeRecuperar); scheduleSave(); limpiarYPintar();
    });
    mkBtn('Limpiar selección', 'ghost', limpiarYPintar);
  };
  pintarBarra();

  function buildRow(it, hecho){
    const hoy = todayISO();
    const dias = (!hecho && it.s.recDesde) ? Math.max(0, diasEntre(it.s.recDesde, hoy)) : null;
    const claseEdad = dias===null ? '' : dias >= REC_DIAS_ALTO ? ' edad-alta' : dias >= REC_DIAS_AVISO ? ' edad-warn' : '';
    const venc = !hecho && recVencido(it);
    const row = document.createElement('div'); row.className = 'rec-item'+(hecho?' hecho':'')+claseEdad+(venc?' vencido':'');
    if(!hecho){
      const lab = document.createElement('label'); lab.className = 'rec-chk-wrap';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.className = 'rec-chk'; cb.checked = _recSel.has(recId(it));
      cb.setAttribute('aria-label', 'Seleccionar '+it.label);
      cb.onchange = ()=>{ if(cb.checked) _recSel.add(recId(it)); else _recSel.delete(recId(it)); pintarBarra(); };
      lab.appendChild(cb); row.appendChild(lab);
    }
    const info = document.createElement('div'); info.className = 'rec-info';
    const nombre = document.createElement('div'); nombre.className = 'rec-nombre';
    nombre.textContent = it.label+(it.detalle && it.label.indexOf(it.detalle)===-1 ? ' — '+it.detalle : '');
    info.appendChild(nombre);
    const meta = document.createElement('div'); meta.className = 'rec-meta';
    const partes = [it.grupo, 'Vuelta '+it.vuelta];
    if(it.slot) partes.push(slotEtiqueta(it.slot));
    if(it.s.recDesde) partes.push('marcado el '+fechaCortaRec(it.s.recDesde));
    if(it.s.recDia && !hecho) partes.push(venc ? '⚠ vencido: tocaba el '+fechaCortaRec(it.s.recDia) : '📅 programado el '+fechaCortaRec(it.s.recDia));
    meta.textContent = partes.join(' · ');
    if(dias !== null){
      const e = document.createElement('span'); e.className = 'rec-edad'+(claseEdad ? ' '+claseEdad.trim() : '');
      e.textContent = dias===0 ? 'desde hoy' : 'lleva '+dias+(dias===1?' día':' días');
      meta.appendChild(document.createTextNode(' '));
      meta.appendChild(e);
    }
    info.appendChild(meta);
    row.appendChild(info);

    const acc = document.createElement('div'); acc.className = 'rec-acciones';
    const inp = document.createElement('input'); inp.type = 'date'; inp.className = 'rec-fecha';
    inp.value = hecho ? it.s.recuperado : todayISO();
    inp.setAttribute('aria-label', hecho ? 'Fecha en la que recuperaste '+it.label : 'Fecha de recuperación de '+it.label);
    acc.appendChild(inp);
    if(!hecho){
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn small';
      btn.textContent = '✓ Recuperado';
      btn.onclick = ()=>{
        if(!inp.value) return;
        marcarRecuperado(it, inp.value);
        scheduleSave(); renderRecuperar();
        showToast('Recuperado el '+fechaCortaRec(inp.value));
      };
      acc.appendChild(btn);
      const prog = document.createElement('button'); prog.type = 'button'; prog.className = 'btn small ghost';
      prog.textContent = it.s.recDia ? '📅 Reprogramar' : '📅 Programar';
      prog.title = 'Lo asigna al próximo día de descanso libre del calendario';
      prog.onclick = ()=>{
        const f = programarRecuperar(it);
        if(!f){ showToast('No hay días de descanso libres en los meses creados'); return; }
        scheduleSave(); renderRecuperar(); showToast('Programado para el '+fechaCortaRec(f));
      };
      acc.appendChild(prog);
      const quitar = document.createElement('button'); quitar.type = 'button'; quitar.className = 'btn small ghost';
      quitar.textContent = 'Quitar';
      quitar.title = 'Quitar de Recuperar (vuelve a su estado normal)';
      quitar.onclick = ()=>{
        if(!confirm('¿Quitar «'+it.label+'» de Recuperar? Vuelve a su estado normal (pendiente) en Temario.')) return;
        quitarDeRecuperar(it); _recSel.delete(recId(it)); scheduleSave(); renderRecuperar();
      };
      acc.appendChild(quitar);
    } else {
      inp.onchange = ()=>{ if(inp.value){ it.s.recuperado = inp.value; scheduleSave(); } };
      const undo = document.createElement('button'); undo.type = 'button'; undo.className = 'btn small ghost';
      undo.textContent = 'Deshacer';
      undo.title = 'Vuelve a dejarlo pendiente de recuperar (se borra el resultado)';
      undo.onclick = ()=>{ deshacerRecuperado(it); scheduleSave(); renderRecuperar(); };
      acc.appendChild(undo);
    }
    row.appendChild(acc);
    if(hecho) row.appendChild(buildRecResultado(it, renderRecuperar));
    return row;
  }

  // Cada bloque (pendientes / recuperados) se divide por materia y, en Bloques, por número de bloque.
  function pintarGrupos(contenedor, lista, hecho){
    const fechaDe = (x)=> String(hecho ? x.s.recuperado : (x.s.recDesde || ''));
    let ordenar;
    if(_recFiltro.orden === 'antiguos') ordenar = (x,y)=> fechaDe(x).localeCompare(fechaDe(y)) || x.orden-y.orden;
    else if(_recFiltro.orden === 'recientes') ordenar = (x,y)=> fechaDe(y).localeCompare(fechaDe(x)) || x.orden-y.orden;
    else ordenar = hecho
      ? (x,y)=> fechaDe(y).localeCompare(fechaDe(x)) || x.orden-y.orden
      : (x,y)=> x.orden-y.orden || x.vuelta-y.vuelta;
    REC_MATERIAS.forEach(([mat, nombreMat])=>{
      const g = lista.filter(x=> x.materia === mat).sort(ordenar);
      if(!g.length) return;
      const id = (hecho ? 'h:' : 'p:')+mat;
      const det = document.createElement('details'); det.className = 'rec-grupo';
      det.open = _recAbiertos.has(id) || !!q;
      det.ontoggle = ()=>{ if(det.open) _recAbiertos.add(id); else _recAbiertos.delete(id); };
      const sm = document.createElement('summary');
      sm.textContent = nombreMat+' ('+g.length+')';
      det.appendChild(sm);
      if(mat === 'bloques'){
        const nums = Array.from(new Set(g.map(x=>x.bloque))).sort((x,y)=>x-y);
        nums.forEach(n=>{
          const sub = g.filter(x=> x.bloque === n);
          const h4 = document.createElement('div'); h4.className = 'rec-subgrupo';
          h4.textContent = 'Bloque '+n+(BLOCKS[n] && BLOCKS[n].graves ? ' · grave' : ' · menos grave')+' ('+sub.length+')';
          det.appendChild(h4);
          sub.forEach(it=> det.appendChild(buildRow(it, hecho)));
        });
      } else {
        g.forEach(it=> det.appendChild(buildRow(it, hecho)));
      }
      contenedor.appendChild(det);
    });
  }
  const filtrando = !!q || _recFiltro.prog !== 'todos';
  if(pendVis.length){
    const sec = document.createElement('section'); sec.className = 'temario-group';
    const h = document.createElement('h3');
    h.textContent = 'Por recuperar ('+(filtrando ? pendVis.length+' de '+pend.length : pend.length)+')'; sec.appendChild(h);
    pintarGrupos(sec, pendVis, false);
    host.appendChild(sec);
  }
  if(hechosVis.length){
    const sec = document.createElement('section'); sec.className = 'temario-group';
    const h = document.createElement('h3');
    h.textContent = 'Recuperados ('+(q ? hechosVis.length+' de '+hechos.length : hechos.length)+')'; sec.appendChild(h);
    pintarGrupos(sec, hechosVis, true);
    host.appendChild(sec);
  }
  if(!items.length){
    const empty = document.createElement('div'); empty.className = 'empty-state';
    empty.textContent = 'Todavía no hay nada aquí. Añade un tema a mano arriba, o pon el estado «Recuperar» a un tema desde el día del calendario o desde Temario y notas.';
    host.appendChild(empty);
  } else if(!pendVis.length && !hechosVis.length){
    const empty = document.createElement('div'); empty.className = 'empty-state';
    empty.textContent = 'Ningún tema coincide con la búsqueda o el filtro.';
    host.appendChild(empty);
  }
}

/* ===================== RENDER: PROGRESO (comparativa de notas de test) ===================== */
function collectNotaData(opts){
  const completo = !!(opts && opts.completo);
  const porGrupo = {}; // grupo -> [{key,label,notas:[..],seq:[..],max}]
  Object.keys(state.ticks).forEach(key=>{
    const meta = KEY_LABELS[key];
    if(!meta) return; // key de un tema que ya no existe en el temario actual
    const entries = (state.ticks[key]||[]).map(migrateTickEntry);
    const notas = []; // solo las vueltas con nota numérica (para media/gráfico)
    const seq = [];   // notas + "no test" + "no tiempo" + "solo lectura", en el orden real de las vueltas
    const esIng = esKeyIngles(key);
    entries.forEach((e,vueltaIdx)=>{
      if(esIng){ if(e.mode !== 'pendiente' && e.mode !== 'no_visto') seq.push({mode:'visto', vuelta:vueltaIdx+1}); return; } // inglés: solo visto / no visto
      if(esKeyOexam(key)){ if(e.mode === 'apto' || e.mode === 'no_apto') seq.push({mode:e.mode, vuelta:vueltaIdx+1}); return; } // ortografía: apto / no apto
      // vuelta: número de vuelta (1-based) al que pertenece esta entrada, tal cual aparece
      // en «Temario y notas». Varios tests de una misma vuelta comparten el mismo número.
      const vuelta = vueltaIdx+1;
      // Inglés: además del test general (la propia vuelta) se recogen los 4 tests, cada uno con su
      // etiqueta (slot) para poder mostrarlo y compararlo con el mismo texto de otras vueltas.
      const slots = esIng ? slotsDeVuelta(e) : [{id:null, s:e}];
      slots.forEach(({id, s:sl})=>{
        const tag = esIng ? {slot:id} : {};
        if(sl.mode==='nota'){
          // Una vuelta puede tener varios tests: cada uno es una nota más (extra = 2º test o posterior
          // de la misma vuelta).
          testsDeVuelta(sl).forEach((n,k)=>{
            notas.push(n);
            seq.push(Object.assign({mode:'nota', nota:n, extra:k>0, vuelta, rec:!!sl.recuperado, fecha:sl.fecha || null}, tag));
          });
        } else if(sl.mode==='no_test' || sl.mode==='no_tiempo' || sl.mode==='solo_lectura' || sl.mode==='recuperar'){
          seq.push(Object.assign({mode:sl.mode, vuelta, rec:!!sl.recuperado}, tag));
        }
      });
    });
    if(seq.length){
      if(!porGrupo[meta.grupo]) porGrupo[meta.grupo] = [];
      porGrupo[meta.grupo].push({key, label:meta.label, notas, seq, max: meta.max || GROUP_MAX_NOTA[meta.grupo] || 10});
    }
  });
  if(completo){
    const ya = {};
    Object.keys(porGrupo).forEach(g=> porGrupo[g].forEach(it=>{ ya[it.key] = it; }));
    const poner = (grupo, key, label, seq, max)=>{
      if(ya[key]){ // sustituye (inglés) o conserva lo ya calculado
        if(grupo !== 'Inglés') return;
        const i = porGrupo[grupo].indexOf(ya[key]); if(i > -1) porGrupo[grupo].splice(i, 1);
      }
      if(!porGrupo[grupo]) porGrupo[grupo] = [];
      const it = {key, label, notas:[], seq, max};
      porGrupo[grupo].push(it); ya[key] = it;
    };
    // Inglés: cuenta como VISTO cada tema que el calendario ya ha puesto hasta hoy (incluido el de hoy).
    // La 1ª vez que sale un tema es la vuelta 1, la 2ª la vuelta 2… Los días marcados «NO completado»
    // no avanzan el temario, así que no cuentan. Si marcaste una vuelta como «NO visto», no suma.
    const vecesVisto = {}; // tema (1..INGLES_TOTAL) -> nº de veces que ya ha tocado
    try{
      const plan = computePlan();
      const hoyISO = hoyLocalISO();
      Object.keys(plan).sort().forEach(mk=>{
        Object.keys(plan[mk]).map(Number).sort((x,y)=>x-y).forEach(d=>{
          const e = plan[mk][d];
          if(!e || e.status !== 'ESTUDIO' || !e.inglesNum) return;
          if(mk+'-'+pad2(d) > hoyISO) return;
          if(e.ticks && e.ticks.ingles) return; // «NO completado»
          vecesVisto[e.inglesNum] = (vecesVisto[e.inglesNum] || 0) + 1;
        });
      });
    }catch(err){ try{ console.error('Progreso inglés: no se pudo leer el calendario', err); }catch(_){} }
    for(let n=1; n<=INGLES_TOTAL; n++){
      const key = 'ingles-'+n;
      const arr = (state.ticks[key] || []).map(migrateTickEntry);
      const vueltas = {}; // nº de vuelta -> true
      for(let v=1; v<=(vecesVisto[n]||0); v++) vueltas[v] = true;
      arr.forEach((e,i)=>{
        if(e.mode === 'no_visto') delete vueltas[i+1];
        else if(e.mode === 'visto') vueltas[i+1] = true; // marcado a mano
      });
      const seq = Object.keys(vueltas).map(Number).sort((x,y)=>x-y).map(v=>({mode:'visto', vuelta:v}));
      if(seq.length) poner('Inglés', key, 'Tema '+n, seq, GROUP_MAX_NOTA['Inglés']);
      else if(ya[key]){ // sin vueltas vistas: fuera del progreso
        const i = porGrupo['Inglés'].indexOf(ya[key]); if(i > -1) porGrupo['Inglés'].splice(i, 1);
        delete ya[key];
      }
    }
    // Exámenes: aparecen siempre, hayan tenido nota o no (los hechos salen con su nota/apto).
    PSICO_ITEMS.forEach((name,idx)=> poner('Psicotécnicos', 'psico-'+idx, name, [], GROUP_MAX_NOTA['Psicotécnicos']));
    // Psicotécnicos especiales (los 18 de los días de recuperación): cada día con nota es una «vuelta» de ese apartado.
    try{
      const resEsp = (state.psicoEsp && state.psicoEsp.res) || {};
      PSICO_ESPECIALES.forEach((name,idx)=>{
        const fechas = Object.keys(resEsp).filter(f=> resEsp[f] && resEsp[f].idx===idx && typeof resEsp[f].nota==='number' && isFinite(resEsp[f].nota)).sort();
        const seq = fechas.map((f,k)=>({mode:'nota', nota:resEsp[f].nota, extra:false, vuelta:k+1, rec:false}));
        poner('Psico especiales', 'psicoesp-'+idx, (idx+1)+'. '+name, seq, PSICO_MAX);
        if(seq.length) ya['psicoesp-'+idx].notas = seq.map(x=>x.nota);
      });
    }catch(err){ try{ console.error('Progreso: psicotécnicos especiales', err); }catch(_){} }
    INGLES_EXAMS.forEach((name,idx)=> poner('Examen inglés', 'iexam-'+idx, name, [], GROUP_MAX_NOTA['Examen inglés']));
    ORTO_EXAMS.forEach((name,idx)=> poner('Examen ortografía', 'oexam-'+idx, name, [], 10));
    // Orden de los grupos y de los exámenes según el temario.
    const orden = ['Bloques','Leves','Inglés','Examen inglés','Examen ortografía','Psicotécnicos','Psico especiales'];
    const ord = {};
    orden.forEach(g=>{ if(porGrupo[g]) ord[g] = porGrupo[g]; });
    Object.keys(porGrupo).forEach(g=>{ if(!ord[g]) ord[g] = porGrupo[g]; });
    const num = (k)=> Number(String(k).replace(/^\D+-/, '').replace(/\D.*$/, '')) || 0;
    ['Inglés','Examen inglés','Examen ortografía','Psicotécnicos','Psico especiales'].forEach(g=>{ if(ord[g]) ord[g].sort((a,b)=> num(a.key) - num(b.key)); });
    return {porGrupo: ord};
  }
  return {porGrupo};
}
function notaPillClass(n, max){
  max = max || 10;
  return n >= max*0.7 ? 'good' : (n >= max*0.5 ? 'mid' : 'bad');
}
/* Dibuja un mini-gráfico de líneas (sparkline) con la evolución de las notas de un tema a
   través de sus vueltas. Se usa en la pestaña «Progreso» en vez del texto ▲/▼ de antes. */
function drawSparkline(canvas, notas, max, color){
  const T = chartTheme();
  color = chartColor(color);
  const cssW = canvas.width, cssH = canvas.height;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = cssW * dpr;
  canvas.height = cssH * dpr;
  canvas.style.width = cssW+'px';
  canvas.style.height = cssH+'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, cssW, cssH);

  const padX = 5, padY = 4;
  const w = cssW - padX*2, h = cssH - padY*2;
  const n = notas.length;
  const xAt = i => n>1 ? padX + (w*i/(n-1)) : padX + w/2;
  const yAt = v => padY + h*(1 - Math.max(0, Math.min(1, v/max)));

  // Línea de referencia en el 70% (umbral que la propia app usa como nota "buena").
  ctx.strokeStyle = T.grid;
  ctx.lineWidth = 1;
  const goodY = yAt(max*0.7);
  ctx.beginPath(); ctx.moveTo(padX, goodY); ctx.lineTo(padX+w, goodY); ctx.stroke();

  // Línea de la evolución.
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  notas.forEach((v,i)=>{ const x=xAt(i), y=yAt(v); i===0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y); });
  ctx.stroke();

  // Puntos: el último resaltado en el color del grupo, el resto en tono neutro.
  notas.forEach((v,i)=>{
    const x = xAt(i), y = yAt(v);
    const isLast = i === n-1;
    ctx.beginPath();
    ctx.fillStyle = isLast ? color : T.dot;
    ctx.arc(x, y, isLast ? 2.6 : 1.7, 0, Math.PI*2);
    ctx.fill();
  });
}
/* Colores de los gráficos según el tema activo. Los <canvas> no leen el CSS solos, así que se los
   pedimos al tema en el momento de dibujar (y se repintan al cambiar de tema, ver initChartRedraw). */
const CHART_FONT = "12px system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
function chartTheme(){
  const root = document.documentElement;
  const light = root.getAttribute('data-theme') === 'light';
  const cs = getComputedStyle(root);
  const text = (cs.getPropertyValue('--cream-dim') || '').trim() || (light ? '#55524a' : '#c3bda3');
  return {
    light, text,
    grid: light ? 'rgba(30,42,34,0.18)' : 'rgba(236,228,211,0.16)',
    dot:  light ? 'rgba(30,42,34,0.55)' : 'rgba(236,228,211,0.55)'
  };
}
/* Los colores de serie están pensados para fondo oscuro; en claro los oscurecemos un 30% para que se vean. */
function chartColor(hex){
  if(!chartTheme().light) return hex;
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if(!m) return hex;
  const n = parseInt(m[1], 16);
  return '#' + [(n>>16)&255, (n>>8)&255, n&255].map(c=>Math.round(c*0.7).toString(16).padStart(2,'0')).join('');
}
/* opts.cap: tope del eje Y (p. ej. 10 en notas). El eje se ajusta al rango real de los datos para que los
   cambios pequeños se vean; si los datos están cerca de 0 se mantiene el 0 como base. */
function drawTrendChart(canvas, points, colorIn, opts){
  opts = opts || {};
  const T = chartTheme();
  const color = chartColor(colorIn);
  const parent = canvas.parentElement;
  const parentW = parent && parent.clientWidth;
  const cssW = Math.max(260, parentW || (window.innerWidth - 60));
  const cssH = cssW > 720 ? 220 : 170;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = cssW * dpr;
  canvas.height = cssH * dpr;
  canvas.style.width = cssW+'px';
  canvas.style.height = cssH+'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, cssW, cssH);

  const values = points.map(p=>p.value);
  const lo = Math.min(...values), hi = Math.max(...values);
  const isInt = values.every(Number.isInteger);
  let minV, maxV;
  if(lo <= hi*0.5){ minV = 0; maxV = Math.max(1, Math.ceil(hi)); }
  else {
    const span = Math.max(hi-lo, 0.5);
    minV = Math.max(0, Math.floor((lo - span*0.5)*2)/2);
    maxV = Math.ceil((hi + span*0.5)*2)/2;
  }
  if(opts.cap !== undefined && maxV > opts.cap) maxV = opts.cap;
  if(maxV - minV < 1) maxV = minV + 1;
  const fmt = v => Number.isInteger(v) ? String(v) : v.toFixed(1);
  let ticks = [minV, maxV];
  // Marca intermedia solo si cae en un valor "redondo" (entero, o múltiplo de 0,5 si hay decimales).
  const midV = isInt ? Math.round((minV+maxV)/2) : (minV+maxV)/2;
  if(midV > minV && midV < maxV && (isInt || (midV*2) % 1 === 0)) ticks = [minV, midV, maxV];

  ctx.font = CHART_FONT;
  const labelW = Math.max(...ticks.map(v=>ctx.measureText(fmt(v)).width));
  const padL = Math.max(30, Math.ceil(labelW) + 12), padR = 14, padT = 12, padB = 26;
  const w = cssW-padL-padR, h = cssH-padT-padB;
  const n = points.length;
  const xAt = i => n>1 ? padL + w*i/(n-1) : padL + w/2;
  const yAt = v => padT + h*(1 - (Math.max(minV, Math.min(maxV, v)) - minV)/(maxV - minV));

  // Rejilla y etiquetas del eje Y.
  ctx.strokeStyle = T.grid; ctx.lineWidth = 1;
  ctx.fillStyle = T.text; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ticks.forEach(v=>{
    const y = yAt(v);
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL+w, y); ctx.stroke();
    ctx.fillText(fmt(v), padL-6, y);
  });

  // Relleno bajo la línea.
  ctx.beginPath();
  points.forEach((p,i)=>{ const x=xAt(i), y=yAt(p.value); i===0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y); });
  ctx.lineTo(xAt(n-1), yAt(minV)); ctx.lineTo(xAt(0), yAt(minV)); ctx.closePath();
  ctx.fillStyle = color+'26';
  ctx.fill();

  // Línea de la evolución.
  ctx.beginPath();
  points.forEach((p,i)=>{ const x=xAt(i), y=yAt(p.value); i===0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y); });
  ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.stroke();

  // Puntos (si no son demasiados) y último punto resaltado.
  if(n <= 60){
    ctx.fillStyle = color;
    points.forEach((p,i)=>{ if(i===n-1) return; ctx.beginPath(); ctx.arc(xAt(i), yAt(p.value), 2.5, 0, Math.PI*2); ctx.fill(); });
  }
  ctx.beginPath(); ctx.fillStyle = color; ctx.arc(xAt(n-1), yAt(points[n-1].value), 4, 0, Math.PI*2); ctx.fill();

  // Etiquetas de fecha: primera (alineada a la izquierda), del medio y última (alineada a la derecha, para que no se corte).
  ctx.fillStyle = T.text; ctx.textBaseline = 'top';
  const yr = d => d.split('-')[0];
  const conAnio = yr(points[0].date) !== yr(points[n-1].date);
  const labelIdxs = n>1 ? (n>2 ? [0, Math.floor((n-1)/2), n-1] : [0, n-1]) : [0];
  labelIdxs.forEach(i=>{
    const parts = points[i].date.split('-');
    ctx.textAlign = n===1 ? 'center' : (i===0 ? 'left' : (i===n-1 ? 'right' : 'center'));
    ctx.fillText(parts[2]+'/'+parts[1]+(conAnio ? '/'+parts[0].slice(2) : ''), xAt(i), padT+h+7);
  });
}
// Muestrea, día a día, cuántos temas había acumulados en el arrastre total (a día vencido)
// en cada uno de los últimos `numPoints` días. Sirve para ver si el arrastre crece sin
// parar (mal síntoma) o se mantiene bajo control.
function buildArrastreTrend(numPoints){
  const keys = sortedMonthKeys();
  if(!keys.length) return [];
  const now = new Date();
  const points = [];
  for(let i=numPoints-1; i>=0; i--){
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate()-i);
    const cutoff = d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());
    const total = arrastreItemsCount(computeArrastreData(cutoff));
    points.push({date:cutoff, value:total});
  }
  return points;
}
const CICLO_MES_NOMBRE = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
/* Resumen automático de un mes concreto: vueltas completadas (con o sin nota, de cualquier
   categoría: bloques, leves, inglés, psicotécnicos), media de las que llevan nota numérica,
   entrenos registrados, simulacros con fecha ese mes y test de arrastre hechos. Todo se lee
   de datos que ya existen (state.ticks, entrenosLog, simulacros, arrastreTestHecho); esta
   función no guarda nada nuevo, solo agrega. */
function calcularResumenMes(monthKey){
  const plan = computePlan();
  const diasMes = plan[monthKey] || {};
  const hoy = hoyLocalISO();
  let diasEstudio=0, diasEstudioPasados=0;
  Object.keys(diasMes).forEach(d=>{
    const info = diasMes[d];
    if(info && info.status==='ESTUDIO'){
      diasEstudio++;
      if(monthKey+'-'+pad2(Number(d)) <= hoy) diasEstudioPasados++;
    }
  });
  let vueltas = 0; const notas = [];
  Object.keys(state.ticks||{}).forEach(key=>{
    (state.ticks[key]||[]).forEach(raw=>{
      const e = migrateTickEntry(raw);
      if(e && e.fecha && e.fecha.indexOf(monthKey)===0 && e.mode && e.mode!=='pendiente'){
        vueltas++;
        if(e.mode==='nota' && typeof e.nota==='number') notas.push(e.nota);
      }
    });
  });
  const entrenos = (state.entrenosLog||[]).filter(e=> e.date && e.date.indexOf(monthKey)===0).length;
  const simulacros = (state.simulacros||[]).filter(s=> s.fecha && s.fecha.indexOf(monthKey)===0);
  const testsArrastre = Object.keys(state.arrastreTestHecho||{}).filter(f=> f.indexOf(monthKey)===0 && state.arrastreTestHecho[f]).length;
  return {
    monthKey, diasEstudio, diasEstudioPasados, vueltas,
    mediaNotas: notas.length ? notas.reduce((a,b)=>a+b,0)/notas.length : null,
    notasCount: notas.length, entrenos, simulacros, testsArrastre
  };
}
let resumenMesSeleccionado = null; // se fija al mes actual la primera vez que se pinta Progreso
function renderResumenMesBox(host){
  const keys = sortedMonthKeys();
  if(!keys.length) return;
  const hoyKey = hoyLocalISO().slice(0,7);
  if(resumenMesSeleccionado === null) resumenMesSeleccionado = keys.includes(hoyKey) ? hoyKey : keys[keys.length-1];
  if(!keys.includes(resumenMesSeleccionado)) resumenMesSeleccionado = keys[keys.length-1];
  const idx = keys.indexOf(resumenMesSeleccionado);
  const r = calcularResumenMes(resumenMesSeleccionado);
  const [y,m] = resumenMesSeleccionado.split('-').map(Number);

  const wrap = document.createElement('div');
  wrap.style.cssText = 'background:var(--bg-panel-2);border:1px solid var(--amber);border-radius:8px;padding:12px 14px;margin-bottom:16px;';
  const head = document.createElement('div');
  head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap;';
  head.innerHTML = '<div style="font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);text-transform:uppercase;letter-spacing:.06em;">Resumen de '+CICLO_MES_NOMBRE[m-1]+' de '+y+'</div>';
  const nav = document.createElement('div'); nav.style.cssText='display:flex;gap:6px;';
  const prevBtn = document.createElement('button'); prevBtn.type='button'; prevBtn.className='btn ghost small'; prevBtn.textContent='←'; prevBtn.disabled = idx<=0;
  const nextBtn = document.createElement('button'); nextBtn.type='button'; nextBtn.className='btn ghost small'; nextBtn.textContent='→'; nextBtn.disabled = idx>=keys.length-1;
  prevBtn.onclick = ()=>{ resumenMesSeleccionado = keys[idx-1]; renderProgreso(); };
  nextBtn.onclick = ()=>{ resumenMesSeleccionado = keys[idx+1]; renderProgreso(); };
  nav.appendChild(prevBtn); nav.appendChild(nextBtn);
  head.appendChild(nav);
  wrap.appendChild(head);

  const body = document.createElement('div');
  body.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--cream-dim);line-height:1.8;';
  let txt = '📅 Días de estudio: <strong style="color:var(--cream);">'+r.diasEstudioPasados+'</strong> de '+r.diasEstudio+' pasados en el mes.';
  txt += '<br>🔁 Vueltas registradas (todas las categorías): <strong style="color:var(--cream);">'+r.vueltas+'</strong>.';
  txt += r.mediaNotas!==null
    ? (' Media de las '+r.notasCount+' con nota numérica: <strong style="color:var(--cream);">'+r.mediaNotas.toFixed(1)+'</strong>.')
    : ' Ninguna con nota numérica todavía.';
  txt += '<br>⭐ Test de arrastre hecho: <strong style="color:var(--cream);">'+r.testsArrastre+'</strong> día'+(r.testsArrastre!==1?'s':'')+'.';
  txt += '<br>🏋️ Entrenos registrados: <strong style="color:var(--cream);">'+r.entrenos+'</strong>.';
  txt += r.simulacros.length
    ? ('<br>📝 Simulacros: <strong style="color:var(--cream);">'+r.simulacros.length+'</strong> ('+r.simulacros.map(s=>s.nombre||'sin nombre').join(', ')+').')
    : '<br>📝 Ningún simulacro este mes.';
  body.innerHTML = txt;
  wrap.appendChild(body);
  host.appendChild(wrap);
}
function renderProgreso(){
  const host = document.getElementById('progresoHost');
  if(!host) return;
  host.innerHTML = '';

  // «Resumen» (resumen del mes + resumen general): desplegable arriba del todo, cerrado por defecto.
  let resumenBody = null;
  const sResumen = document.createElement('div');
  appendAccordionSection(sResumen, 'resumen', progresoOpen, 'Resumen', (body)=>{
    resumenBody = body;
    renderResumenMesBox(body);
  });
  host.appendChild(sResumen);

  // Se calcula aquí arriba (antes de las demás secciones) porque el resumen general lo
  // necesita ya, y así "Detalle por tema" más abajo reutiliza el mismo cálculo sin repetirlo.
  const data = collectNotaData({completo:true});
  const grupos = Object.keys(data.porGrupo);

  // Avance: temas de inglés vistos y exámenes hechos (con nota o apto/no apto).
  if(resumenBody){
    const hechos = (g)=> (data.porGrupo[g]||[]).filter(it=> it.seq.some(x=> ['nota','apto','no_apto','visto','solo_lectura'].indexOf(x.mode) > -1)).length;
    const total = (g)=> (data.porGrupo[g]||[]).length;
    const av = document.createElement('div');
    av.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);margin-bottom:16px;line-height:1.8;background:var(--bg-panel-2);border:1px solid var(--line);border-left:3px solid var(--blue);border-radius:8px;padding:12px 14px;';
    av.innerHTML = '✅ <strong>Avance</strong>'+
      '<br>Inglés (temas vistos): <strong>'+hechos('Inglés')+'/'+INGLES_TOTAL+'</strong>'+
      '<br>Exámenes de inglés: <strong>'+hechos('Examen inglés')+'/'+total('Examen inglés')+'</strong>'+
      '<br>Exámenes de ortografía: <strong>'+hechos('Examen ortografía')+'/'+total('Examen ortografía')+'</strong>'+
      '<br>Exámenes de psicotécnicos: <strong>'+hechos('Psicotécnicos')+'/'+total('Psicotécnicos')+'</strong>'+
      '<br>Psicotécnicos especiales (con nota): <strong>'+hechos('Psico especiales')+'/'+total('Psico especiales')+'</strong>';
    resumenBody.appendChild(av);
  }

  // Resumen general: media global (normalizada sobre 10, para poder comparar grupos que usan
  // escalas distintas, ej. /10 vs /20) y qué grupo va mejor y cuál flojea más ahora mismo.
  // Siempre visible arriba del todo, sin acordeón, porque es el primer vistazo que se quiere
  // tener al entrar en Progreso.
  const resumenPorGrupo = [];
  let totalNotas = 0, sumaNormGlobal = 0;
  grupos.forEach(grupo=>{
    let notasGrupo = [], maxGrupo = null;
    data.porGrupo[grupo].forEach(item=>{
      if(item.notas.length){
        notasGrupo = notasGrupo.concat(item.notas);
        maxGrupo = item.max;
      }
    });
    if(notasGrupo.length){
      const avgReal = notasGrupo.reduce((a,b)=>a+b,0)/notasGrupo.length;
      const sumaNorm = notasGrupo.reduce((a,b)=>a+(b/maxGrupo),0);
      resumenPorGrupo.push({grupo, count:notasGrupo.length, avgReal, max:maxGrupo, avgNorm: sumaNorm/notasGrupo.length});
      totalNotas += notasGrupo.length;
      sumaNormGlobal += sumaNorm;
    }
  });
  if(resumenPorGrupo.length){
    const box = document.createElement('div');
    box.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);margin-bottom:16px;line-height:1.8;background:var(--bg-panel-2);border:1px solid var(--amber);border-radius:8px;padding:12px 14px;';
    const ordenado = resumenPorGrupo.slice().sort((a,b)=> b.avgNorm - a.avgNorm);
    const mejor = ordenado[0], peor = ordenado[ordenado.length-1];
    const mediaGlobal = (sumaNormGlobal/totalNotas)*10;
    let txt = '📊 Media global (todos los grupos, sobre 10 para poder compararlos): <strong>'+mediaGlobal.toFixed(1)+'/10</strong> ('+totalNotas+' nota'+(totalNotas!==1?'s':'')+' en total).';
    // Mejor y peor TEMA de todo el temario (no grupo): en Bloques y Leves se agrupa por número de
    // tema (Tema 4 = 4.1 + 4.2 + ...), en Inglés cada tema y en Psicotécnicos cada apartado.
    // Se compara con la nota normalizada sobre 10 para que /10 y /20 sean comparables.
    const numTema = (label)=>{
      const limpio = String(label||'').replace(/^B\d+\s*·\s*/, '').replace(/^\d+\.\s+/, '');
      const m = /^(\d+)/.exec(limpio);
      return m ? Number(m[1]) : null;
    };
    const temasMap = {};
    grupos.forEach(grupo=>{
      data.porGrupo[grupo].forEach(item=>{
        if(!item.notas.length) return;
        let k, nombre;
        if(grupo==='Bloques' || grupo==='Leves'){
          const n = numTema(item.label);
          if(n!==null){ k = grupo+'|'+n; nombre = 'Tema '+n+' ('+(grupo==='Bloques' ? 'bloques' : 'leves')+')'; }
          else { k = grupo+'|'+item.key; nombre = item.label+' ('+(grupo==='Bloques' ? 'bloques' : 'leves')+')'; }
        } else if(grupo==='Inglés'){
          k = grupo+'|'+item.key; nombre = item.label+' de inglés';
        } else if(grupo==='Examen ortografía'){
          k = grupo+'|'+item.key; nombre = 'Examen de ortografía '+item.label;
        } else if(grupo==='Examen inglés'){
          k = grupo+'|'+item.key; nombre = 'Examen de inglés '+item.label;
        } else {
          k = grupo+'|'+item.key; nombre = item.label+' (psicotécnicos)';
        }
        const t = temasMap[k] || (temasMap[k] = {nombre, max:item.max, notas:[]});
        t.notas = t.notas.concat(item.notas);
      });
    });
    const temasArr = Object.keys(temasMap).map(k=>{
      const t = temasMap[k];
      const avgReal = t.notas.reduce((a,b)=>a+b,0)/t.notas.length;
      return {nombre:t.nombre, max:t.max, count:t.notas.length, avgReal, avgNorm: avgReal/t.max};
    }).sort((a,b)=> b.avgNorm - a.avgNorm);
    const fmtTema = (t)=> '<strong>'+t.nombre+'</strong> ('+t.avgReal.toFixed(1)+'/'+t.max+', '+t.count+' nota'+(t.count!==1?'s':'')+')';
    if(temasArr.length>1){
      txt += '<br>🥇 Tema que mejor llevas: '+fmtTema(temasArr[0])+'.';
      txt += '<br>🎯 Tema más flojo: '+fmtTema(temasArr[temasArr.length-1])+' — el que más te conviene reforzar.';
    } else if(temasArr.length===1){
      txt += '<br>Todavía solo tienes notas en <strong>'+temasArr[0].nombre+'</strong>. En cuanto tengas notas en más temas, aquí verás cuál flojea más.';
    }
    box.innerHTML = txt;
    resumenBody.appendChild(box);
  }

  // Recuperados frente al resto: ¿sacas peor nota en lo que haces tarde? Solo aparece si hay notas de tests recuperados.
  {
    const filas = [];
    grupos.forEach(grupo=>{
      const rec = [], norm = []; let mx = null;
      data.porGrupo[grupo].forEach(item=>{
        mx = item.max;
        item.seq.forEach(x=>{ if(x.mode==='nota') (x.rec ? rec : norm).push(x.nota); });
      });
      if(rec.length){
        const media = (a)=> a.reduce((p,q)=>p+q,0)/a.length;
        filas.push({grupo, max:mx, nRec:rec.length, mRec:media(rec), nNorm:norm.length, mNorm:norm.length ? media(norm) : null});
      }
    });
    if(filas.length){
      const box = document.createElement('div');
      box.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);margin-bottom:16px;line-height:1.8;background:var(--bg-panel-2);border:1px solid var(--line);border-left:3px solid var(--amber);border-radius:8px;padding:12px 14px;';
      let t = '🔁 <strong>Tests recuperados frente al resto</strong>';
      filas.forEach(f=>{
        t += '<br>'+f.grupo+': recuperados <strong>'+f.mRec.toFixed(1)+'/'+f.max+'</strong> ('+f.nRec+' nota'+(f.nRec!==1?'s':'')+')';
        if(f.mNorm !== null){
          const dif = Math.round((f.mRec - f.mNorm)*10)/10;
          t += ' · resto <strong>'+f.mNorm.toFixed(1)+'/'+f.max+'</strong> ('+f.nNorm+') · '+
            (dif < 0 ? '<span style="color:var(--red-text);">▼ '+dif+'</span> en lo que recuperas'
              : dif > 0 ? '<span style="color:var(--green-ink);">▲ +'+dif+'</span> en lo que recuperas' : '= igual');
        } else t += ' · aún no hay notas de otros tests para comparar';
      });
      box.innerHTML = t;
      host.appendChild(box);
    }
  }

  // Tendencia del arrastre: no depende de tener notas de tests, así que se muestra siempre
  // que haya algo de historial en el calendario.
  const trendPoints = buildArrastreTrend(21);
  if(trendPoints.length && trendPoints.some(p=>p.value>0)){
    const sTrend = document.createElement('div');
    appendAccordionSection(sTrend, 'tendenciaArrastre', progresoOpen, 'Tendencia del arrastre', (body)=>{
      const sub = document.createElement('div'); sub.className='sub'; sub.style.marginBottom='10px';
      sub.textContent = 'Cuántos temas tenías acumulados en el arrastre total (a día vencido) cada día, en las últimas '+trendPoints.length+' fechas. Si sube sin parar, el ritmo de estudio no está dando abasto para repasar todo lo acumulado.';
      body.appendChild(sub);

      const canvasWrap = document.createElement('div'); canvasWrap.style.width='100%';
      const canvas = document.createElement('canvas'); canvas.className='arrastre-trend-canvas';
      canvas.setAttribute('role','img');
      canvasWrap.appendChild(canvas);
      body.appendChild(canvasWrap);

      const first = trendPoints[0].value, last = trendPoints[trendPoints.length-1].value;
      const diff = last - first;
      let veredicto;
      if(diff > 0) veredicto = 'Ha subido en '+diff+' tema'+(diff!==1?'s':'')+' en este periodo — puede que te esté costando dar abasto.';
      else if(diff < 0) veredicto = 'Ha bajado en '+Math.abs(diff)+' tema'+(Math.abs(diff)!==1?'s':'')+' en este periodo — vas aligerando el arrastre.';
      else veredicto = 'Se ha mantenido estable en este periodo.';
      canvas.setAttribute('aria-label', veredicto);
      const verdictEl = document.createElement('div');
      verdictEl.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);margin-top:8px;';
      verdictEl.textContent = veredicto;
      body.appendChild(verdictEl);

      drawTrendChart(canvas, trendPoints, '#c9a227');
    });
    host.appendChild(sTrend);
  }

  // Comparativa de simulacros: de mejor a peor resultado, según el total (conocimientos +
  // inglés + psicotécnico + baremo), con los NO APTO siempre al final. Se muestra en cuanto
  // haya algún simulacro con datos, independientemente de si hay notas de temario o no.
  const simsConDatos = (state.simulacros||[])
    .map((sim,i)=>({sim, i, ...computeSimTotal(sim)}))
    .filter(x=> x.hasAny || x.noApto);
  if(simsConDatos.length){
    const sSim = document.createElement('div');
    appendAccordionSection(sSim, 'comparativaSimulacros', progresoOpen, 'Comparativa de simulacros', (body)=>{
      const sub = document.createElement('div'); sub.className='sub'; sub.style.marginBottom='10px';
      sub.textContent = 'Tus simulacros ordenados de mejor a peor resultado (conocimientos + inglés + psicotécnico + baremo; NO APTO manda sobre cualquier nota si ortografía o gramática han suspendido).';
      body.appendChild(sub);

      // Evolución en el tiempo: solo los simulacros con fecha (colocados en el calendario de
      // simulacros) y APTO, ordenados cronológicamente, para ver si el total va a mejor o a peor.
      const evolPoints = simsConDatos
        .filter(x=> x.sim.fecha && !x.noApto)
        .map(x=> ({date:x.sim.fecha, value:x.total}))
        .sort((a,b)=> a.date.localeCompare(b.date));
      if(evolPoints.length >= 2){
        const evolWrap = document.createElement('div'); evolWrap.style.cssText='width:100%;margin-bottom:14px;';
        const evolLbl = document.createElement('div'); evolLbl.className='sub'; evolLbl.style.marginBottom='6px';
        evolLbl.textContent = 'Evolución del total en el tiempo (simulacros con fecha en el calendario, APTO):';
        evolWrap.appendChild(evolLbl);
        const evolCanvas = document.createElement('canvas'); evolCanvas.setAttribute('role','img');
        const evolFirst = evolPoints[0].value, evolLast = evolPoints[evolPoints.length-1].value;
        const evolDiff = evolLast - evolFirst;
        const evolVeredicto = evolDiff > 0 ? ('Ha subido '+evolDiff.toFixed(1)+' puntos desde el primero.')
          : evolDiff < 0 ? ('Ha bajado '+Math.abs(evolDiff).toFixed(1)+' puntos desde el primero.')
          : 'Se mantiene estable.';
        evolCanvas.setAttribute('aria-label', 'Evolución del total de los simulacros. '+evolVeredicto);
        evolWrap.appendChild(evolCanvas);
        body.appendChild(evolWrap);
        const evolVerdictEl = document.createElement('div');
        evolVerdictEl.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);margin:-8px 0 14px;';
        evolVerdictEl.textContent = evolVeredicto;
        body.appendChild(evolVerdictEl);
        drawTrendChart(evolCanvas, evolPoints, '#8ec0cf');
      }

      const ranked = simsConDatos.slice().sort((a,b)=>{
        if(a.noApto && !b.noApto) return 1;
        if(!a.noApto && b.noApto) return -1;
        return b.total - a.total;
      });
      const aptos = ranked.filter(x=> !x.noApto);
      const bestEntry = aptos.length ? aptos[0] : null;
      const worstEntry = aptos.length>1 ? aptos[aptos.length-1] : null;
      const noAptoCount = ranked.length - aptos.length;

      if(bestEntry || worstEntry || noAptoCount){
        const verdict = document.createElement('div');
        verdict.style.cssText='font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);margin-bottom:12px;line-height:1.7;';
        const nombreDe = (e)=> e.sim.nombre || ('Simulacro '+(e.i+1));
        let txt = '';
        if(bestEntry) txt += '🏆 Mejor resultado: '+nombreDe(bestEntry)+' ('+bestEntry.total+' puntos).<br>';
        if(worstEntry) txt += '📉 El más complicado (entre los aptos): '+nombreDe(worstEntry)+' ('+worstEntry.total+' puntos).<br>';
        if(noAptoCount) txt += '⚠️ '+noAptoCount+' simulacro'+(noAptoCount!==1?'s':'')+' quedaron NO APTO (nota mínima no alcanzada, ortografía o gramática).';
        verdict.innerHTML = txt;
        body.appendChild(verdict);
      }

      const table = document.createElement('table'); table.className='nota-table';
      table.innerHTML = '<thead><tr><th>Simulacro</th><th>Conocimientos</th><th>Inglés</th><th>Psicotécnico</th><th>Baremo</th><th>Total</th></tr></thead>';
      const tbody = document.createElement('tbody');
      ranked.forEach((entry)=>{
        const {sim, i, noApto, total} = entry;
        const nombre = sim.nombre || ('Simulacro '+(i+1));
        const isBest = bestEntry===entry;
        const isWorst = worstEntry===entry;
        const totalCell = noApto
          ? '<span class="nota-pill bad">NO APTO</span>'
          : '<span class="nota-pill '+(isBest?'good':(isWorst?'bad':'mid'))+'">'+total+'</span>';
        const tr = document.createElement('tr');
        tr.innerHTML = `<td data-label="Simulacro">${nombre}${isBest?' 🏆':''}${isWorst?' 📉':''}</td>`+
          `<td data-label="Conocimientos">${sim.conocimientos!=null?sim.conocimientos+'/100':'—'}</td>`+
          `<td data-label="Inglés">${sim.ingles!=null?sim.ingles+'/20':'—'}</td>`+
          `<td data-label="Psicotécnico">${sim.psico!=null?sim.psico+'/30':'—'}</td>`+
          `<td data-label="Baremo">${sim.baremo!=null?sim.baremo:'—'}</td>`+
          `<td data-label="Total">${totalCell}</td>`;
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      const tableWrap = document.createElement('div'); tableWrap.style.overflowX='auto';
      tableWrap.appendChild(table);
      body.appendChild(tableWrap);
    });
    host.appendChild(sSim);
  }

  if(!grupos.length){
    const empty = document.createElement('div'); empty.className='empty-state';
    empty.innerHTML = 'Todavía no hay ninguna vuelta registrada como «Nota test», «No test», «No tiempo» o «Solo lectura».<br>Cambia el estado de una vuelta desde «Temario y notas» y aquí aparecerá la comparativa.';
    host.appendChild(empty);
    return;
  }

  const s4 = document.createElement('div');
  appendAccordionSection(s4, 'detalleTema', progresoOpen, 'Detalle por tema', (body)=>{
    const table = document.createElement('table'); table.className='nota-table';
    table.innerHTML = '<thead><tr><th>Grupo</th><th>Tema</th><th>Notas (por vuelta)</th><th>Media</th><th>Evolución</th></tr></thead>';
    const tbody = document.createElement('tbody');
    const grupoTagClass = {
      'Bloques':'g-bloques',
      'Leves':'g-leves',
      'Inglés':'g-ingles',
      'Examen inglés':'g-iexam',
      'Examen ortografía':'g-oexam',
      'Psicotécnicos':'g-psico',
      'Psico especiales':'g-psicoesp'
    };
    const GRUPO_BORDER_COLOR = {
      'Bloques':'var(--amber)',
      'Leves':'var(--green)',
      'Inglés':'var(--blue)',
      'Examen inglés':'#3f8f8a',
      'Examen ortografía':'#9c6b3f',
      'Psicotécnicos':'#7a5c9c',
      'Psico especiales':'#a8567f'
    };
    // Mismos colores que arriba pero en hex literal: el contexto 2D del <canvas> no resuelve
    // variables CSS (var(--amber)) como sí hace el resto de la app, así que para dibujar el
    // sparkline necesitamos el valor final.
    const GRUPO_HEX_COLOR = {
      'Bloques':'#c9a227',
      'Leves':'#6f9a6a',
      'Inglés':'#5c8a99',
      'Examen inglés':'#3f8f8a',
      'Examen ortografía':'#9c6b3f',
      'Psicotécnicos':'#7a5c9c',
      'Psico especiales':'#a8567f'
    };
    // Cada parte del temario (Graves, Menos graves, Leves, Inglés, Psicotécnicos) es un desplegable:
    // su cabecera es una fila clicable y las filas que la siguen se muestran u ocultan. El estado
    // abierto/cerrado se recuerda en detalleSeccionesOpen para que no se cierre al repintar.
    let secKey = null, secRows = [];
    const pushRow = (tr)=>{
      tbody.appendChild(tr);
      if(secKey){
        secRows.push(tr);
        if(!detalleSeccionesOpen[secKey]) tr.style.display = 'none';
      }
    };
    const startSection = (key, texto, colorVar, count)=>{
      secKey = key; secRows = [];
      const rows = secRows;
      const abierto = ()=> !!detalleSeccionesOpen[key];
      const trh = document.createElement('tr');
      trh.className = 'detalle-seccion-head';
      trh.setAttribute('role','button'); trh.setAttribute('tabindex','0');
      trh.setAttribute('aria-expanded', abierto() ? 'true' : 'false');
      trh.style.cursor = 'pointer';
      const td = document.createElement('td');
      td.colSpan = 5;
      td.style.cssText = 'border-left:3px solid '+colorVar+';background:var(--bg-panel-2);font-family:var(--font-mono);font-size:12px;'+
        'text-transform:uppercase;letter-spacing:.05em;color:var(--cream-dim);padding:10px 8px;user-select:none;';
      const render = ()=>{
        td.innerHTML = '<span class="chev" style="display:inline-block;width:16px;">'+(abierto()?'▴':'▾')+'</span>'+texto+
          ' <span style="color:var(--muted);text-transform:none;">· '+count+' tema'+(count!==1?'s':'')+'</span>';
        trh.setAttribute('aria-expanded', abierto() ? 'true' : 'false');
      };
      render();
      trh.appendChild(td);
      trh.onclick = ()=>{
        detalleSeccionesOpen[key] = !abierto();
        rows.forEach(r=>{ r.style.display = abierto() ? '' : 'none'; });
        render();
      };
      trh.onkeydown = (e)=>{
        if(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar'){ e.preventDefault(); trh.onclick(); }
      };
      tbody.appendChild(trh);
    };
    grupos.forEach(grupo=>{
      const tagClass = grupoTagClass[grupo] || 'g-bloques';
      // Dentro de "Bloques", separamos Graves (1-5) de Menos graves (6-12) con su propio
      // subtítulo y orden numérico, para poder comparar cada familia entre sí de un vistazo
      // en vez de tenerlas mezcladas en el mismo orden en que se fueron creando las notas.
      const renderItemRow = (item)=>{
        const notas = item.notas;
        const max = item.max;
        const hasNotas = notas.length>0;
        const avg = hasNotas ? notas.reduce((a,b)=>a+b,0)/notas.length : null;

        // Recorremos la secuencia real de vueltas (notas + "no test" intercalados), agrupando
        // por número de vuelta para poder etiquetar «Vuelta 1», «Vuelta 2», etc. El delta ▲/▼
        // solo se calcula al pasar de una vuelta a otra (contra la última nota numérica vista);
        // si una misma vuelta tiene varios tests, se muestran como notas independientes, sin
        // flecha entre ellos, porque no tiene sentido decir que uno "mejora" al otro.
        const lastPorSlot = {}; // en inglés, cada test/texto se compara con el mismo de la vuelta anterior
        const NON_NOTA_PILL = {
          no_test:      {label:'No test',      color:'var(--muted)'},
          no_tiempo:    {label:'No tiempo',     color:'#a9531d'},
          recuperar:    {label:'Recuperar',     color:'#b8901f'},
          solo_lectura: {label:'Solo lectura',  color:'#5c8a99'},
          visto:        {label:'Visto',         color:'var(--green-ink)'},
          apto:         {label:'Apto',          color:'var(--green-ink)'},
          no_apto:      {label:'No apto',       color:'var(--red-text)'}
        };
        const vueltaGroups = [];
        item.seq.forEach(entry=>{
          let group = vueltaGroups.length && vueltaGroups[vueltaGroups.length-1].vuelta===entry.vuelta
            ? vueltaGroups[vueltaGroups.length-1] : null;
          if(!group){ group = {vuelta: entry.vuelta, parts: []}; vueltaGroups.push(group); }

          const slotKey = entry.slot || 'g';
          const slotTxt = entry.slot ? '<span class="slot-lbl">'+slotEtiqueta(entry.slot)+'</span>' : '';
          if(entry.mode!=='nota'){
            const pillMeta = Object.assign({}, NON_NOTA_PILL[entry.mode] || {label:entry.mode, color:'var(--muted)'});
            if(entry.mode==='recuperar' && entry.rec){ pillMeta.label = 'Recuperado'; pillMeta.color = 'var(--green-ink)'; }
            group.parts.push(slotTxt+'<span class="nota-pill" style="background:transparent;color:'+pillMeta.color+';border:1px dashed '+pillMeta.color+';">'+pillMeta.label+'</span>');
            return;
          }
          const n = entry.nota;
          let deltaTxt = '';
          const lastNota = lastPorSlot[slotKey];
          if(!entry.extra && lastNota!=null){
            const diff = Math.round((n - lastNota)*10)/10;
            if(diff > 0) deltaTxt = ' <span style="color:var(--green-ink);">▲+'+diff+'</span>';
            else if(diff < 0) deltaTxt = ' <span style="color:var(--red-text);">▼'+diff+'</span>';
            else deltaTxt = ' <span style="color:var(--muted);">=</span>';
          }
          lastPorSlot[slotKey] = n;
          group.parts.push(slotTxt+'<span class="nota-pill '+notaPillClass(n, max)+'"'+(entry.rec ? ' title="Test recuperado"' : '')+'>'+(entry.rec ? '🔁 ' : '')+n+'/'+max+'</span>'+deltaTxt);
        });
        // Cada vuelta va en su propia línea, con su etiqueta «Vuelta N»; los tests de una
        // misma vuelta van unidos entre sí con «+».
        const notasHtml = vueltaGroups.map(g=>{
          const label = '<span style="font-family:var(--font-mono);font-size:12px;text-transform:uppercase;letter-spacing:.03em;color:var(--cream-dim);margin-right:6px;">Vuelta '+g.vuelta+'</span>';
          // Inglés: cada test/texto de la vuelta va separado con « · »; el resto, unido con «+» como siempre.
          return label + g.parts.join(item.seq.some(x=>x.slot) ? ' <span style="color:var(--muted);">·</span> ' : ' <span style="color:var(--muted);">+</span> ');
        }).join('<br>');

        // Inglés: media de cada test/texto a lo largo de las vueltas, para ver de un vistazo cuál flojea.
        let mediasSlotsHtml = '';
        if(item.seq.some(x=>x.slot)){
          const acum = {};
          item.seq.forEach(x=>{ if(x.mode==='nota'){ const k = x.slot; (acum[k] = acum[k] || []).push(x.nota); } });
          const orden = ['general'].concat(INGLES_TEXTOS).filter(k=> acum[k] && acum[k].length);
          if(orden.length){
            mediasSlotsHtml = '<div class="nota-slots-media">Media por test: '+orden.map(k=>{
              const a = acum[k]; const m = a.reduce((p,c)=>p+c,0)/a.length;
              return '<strong>'+slotEtiqueta(k)+'</strong> '+m.toFixed(1);
            }).join(' · ')+'</div>';
          }
        }

        // Tendencia general: última nota frente a la anterior (se usa como texto accesible
        // del gráfico, para quien use lector de pantalla o quiera el dato exacto).
        let tendenciaTxt = hasNotas ? 'Sin datos suficientes para ver tendencia' : 'Todavía no hay ninguna nota numérica para este tema';
        if(notas.length>1){
          const diff = Math.round((notas[notas.length-1]-notas[notas.length-2])*10)/10;
          if(diff>0) tendenciaTxt = 'Mejorando, +'+diff+' respecto a la nota anterior';
          else if(diff<0) tendenciaTxt = 'Empeorando, '+diff+' respecto a la nota anterior';
          else tendenciaTxt = 'Igual que la nota anterior';
        }

        const tr = document.createElement('tr');
        tr.innerHTML = `<td data-label="Grupo" style="border-left:3px solid ${GRUPO_BORDER_COLOR[grupo]};"><span class="grupo-tag ${tagClass}">${grupo}</span></td><td data-label="Tema">${item.label}</td>`+
          `<td data-label="Notas (por vuelta)">${notasHtml}${mediasSlotsHtml}</td>`+
          `<td data-label="Media">${hasNotas ? '<span class="nota-pill '+notaPillClass(avg, max)+'">'+avg.toFixed(1)+'/'+max+'</span>' : '<span style="color:var(--muted);font-size:12px;">— sin notas —</span>'}</td>`+
          `<td data-label="Evolución"></td>`;
        const sparkTd = tr.lastElementChild;
        sparkTd.title = tendenciaTxt;
        if(notas.length>1){
          const canvas = document.createElement('canvas');
          canvas.className = 'nota-sparkline';
          canvas.width = 90; canvas.height = 28;
          canvas.setAttribute('aria-label', tendenciaTxt);
          canvas.setAttribute('role', 'img');
          sparkTd.appendChild(canvas);
          drawSparkline(canvas, notas, max, GRUPO_HEX_COLOR[grupo] || '#d99a3c');
        } else if(hasNotas){
          sparkTd.innerHTML = '<span style="color:var(--muted);font-size:12px;">— hace falta otra nota —</span>';
        } else {
          sparkTd.innerHTML = '<span style="color:var(--muted);font-size:12px;">— sin notas —</span>';
        }
        pushRow(tr);
      };

      // Cabeceras: nivel 1 (Graves / Menos graves) y nivel 2 (Tema N), más discreto.
      const addTemaHeader = (texto, colorVar)=>{
        const trh = document.createElement('tr');
        trh.innerHTML = '<td colspan="5" style="border-left:3px solid '+colorVar+';background:transparent;'+
          'font-family:var(--font-mono);font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);padding:5px 8px 5px 14px;border-bottom:1px solid var(--line, rgba(0,0,0,.08));">'+texto+'</td>';
        pushRow(trh);
      };
      // Número de tema (el primer número de la clase: «15.1» → 15, «1 (1-2)» → 1, «9,1-2» → 9).
      // Los temas sin clase numérica van al final, en «Sin tema».
      const temaDe = (label)=>{
        const limpio = String(label||'').replace(/^B\d+\s*·\s*/, '').replace(/^\d+\.\s+/, '');
        const m = /^(\d+)/.exec(limpio);
        return m ? Number(m[1]) : 999;
      };
      const bloqueNum = (label)=>{ const m = /^B(\d+)/.exec(label); return m ? Number(m[1]) : 999; };
      // Color de cada tema (azul/morado), sacado del temario: así «Tema 4» muestra de un vistazo
      // si pertenece al grupo azul o al morado. Solo aplica a Bloques (los Leves no tienen color).
      const coloresPorTema = {};
      Object.keys(BLOCKS).forEach(b=>{
        BLOCKS[b].temas.forEach(t=>{
          if(!t.color) return;
          const n = temaDe(t.clase||'');
          (coloresPorTema[n] = coloresPorTema[n] || new Set()).add(t.color);
        });
      });
      const pillColorTema = (t)=>{
        const set = coloresPorTema[t];
        if(!set || set.size !== 1) return ''; // sin color o mezclado: no se muestra nada
        const c = Array.from(set)[0];
        return '<span class=\"colorpill '+c+'\" style=\"margin-left:10px;\">'+c+'</span>';
      };
      const porTema = (items, colorVar, conColor)=>{
        const sorted = items.slice().sort((a,b)=>
          temaDe(a.label) - temaDe(b.label) ||
          bloqueNum(a.label) - bloqueNum(b.label) ||
          a.label.localeCompare(b.label, 'es', {numeric:true}));
        let actual = null;
        sorted.forEach(it=>{
          const t = temaDe(it.label);
          if(t !== actual){ actual = t; addTemaHeader((t===999 ? 'Sin tema' : 'Tema '+t)+(conColor ? pillColorTema(t) : ''), colorVar); }
          renderItemRow(it);
        });
      };

      if(grupo === 'Bloques'){
        const items = data.porGrupo[grupo];
        const graves = items.filter(it=> GRAVES_ORDER.includes(bloqueNum(it.label)));
        const menosGraves = items.filter(it=> !GRAVES_ORDER.includes(bloqueNum(it.label)));
        if(graves.length){ startSection('graves', 'Graves (bloques '+rangoNums(GRAVES_ORDER)+')', 'var(--red)', graves.length); porTema(graves, 'var(--red)', true); }
        if(menosGraves.length){ startSection('menosGraves', 'Menos graves (bloques '+rangoNums(MGRAVES_ORDER)+')', 'var(--amber)', menosGraves.length); porTema(menosGraves, 'var(--amber)', true); }
      } else if(grupo === 'Leves'){
        startSection('leves', 'Leves', 'var(--green)', data.porGrupo[grupo].length);
        porTema(data.porGrupo[grupo], 'var(--green)');
      } else {
        startSection(grupo === 'Inglés' ? 'ingles' : grupo === 'Examen inglés' ? 'iexam' : grupo === 'Examen ortografía' ? 'oexam' : grupo === 'Psicotécnicos' ? 'psico' : grupo, grupo === 'Inglés' ? 'Inglés (visto / no visto)' : grupo, GRUPO_BORDER_COLOR[grupo] || 'var(--amber)', data.porGrupo[grupo].length);
        data.porGrupo[grupo].forEach(renderItemRow);
      }
    });
    table.appendChild(tbody);
    // Con la columna del gráfico, la tabla puede quedarse justa en pantallas muy estrechas;
    // este envoltorio permite hacer scroll horizontal ahí en vez de que se rompa el diseño.
    const tableWrap = document.createElement('div');
    tableWrap.style.overflowX = 'auto';
    tableWrap.appendChild(table);
    body.appendChild(tableWrap);
  });
  host.appendChild(s4);

  // Evolución del test de arrastre: notas sueltas por fecha real (sin sistema de vueltas),
  // para ver cómo va cambiando el test que se hace a diario con los temas que se arrastran.
  const arrastreTestEntries = Object.keys(state.arrastreTestNotas || {})
    .map(fecha => ({fecha, valor: Number(state.arrastreTestNotas[fecha])}))
    .filter(e => !isNaN(e.valor))
    .sort((a,b)=> a.fecha.localeCompare(b.fecha));

  if(arrastreTestEntries.length){
    const sArr = document.createElement('div');
    appendAccordionSection(sArr, 'testArrastre', progresoOpen, 'Evolución del test de arrastre', (body)=>{
      const sub = document.createElement('div'); sub.className='sub'; sub.style.marginBottom='10px';
      sub.textContent = 'Notas del test de arrastre diario, por fecha real — este test no sigue el sistema de vueltas de los demás temas, así que aquí se compara pura evolución en el tiempo. El eje se ajusta a tus notas para que se vean bien los cambios pequeños.';
      body.appendChild(sub);

      const avg = arrastreTestEntries.reduce((a,e)=>a+e.valor,0)/arrastreTestEntries.length;
      const best = arrastreTestEntries.reduce((a,e)=> e.valor>a.valor?e:a);
      const worst = arrastreTestEntries.reduce((a,e)=> e.valor<a.valor?e:a);
      const statsBox = document.createElement('div');
      statsBox.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);margin-bottom:14px;line-height:1.8;background:var(--bg-panel-2);border:1px solid var(--amber);border-radius:8px;padding:12px 14px;';
      statsBox.innerHTML = '📈 Media: <strong>'+avg.toFixed(1)+'/10</strong> ('+arrastreTestEntries.length+' test'+(arrastreTestEntries.length!==1?'s':'')+' registrado'+(arrastreTestEntries.length!==1?'s':'')+').'+
        '<br>🏆 Mejor: <strong>'+best.valor+'/10</strong> ('+fechaCorta(best.fecha)+').'+
        '<br>📉 Peor: <strong>'+worst.valor+'/10</strong> ('+fechaCorta(worst.fecha)+').';
      body.appendChild(statsBox);

      // Gráfico de tendencia: mismo motor que "Tendencia del arrastre" de más arriba, con un
      // color distinto para no confundirlo con esa otra gráfica.
      if(arrastreTestEntries.length >= 2){
        const canvasWrap = document.createElement('div'); canvasWrap.style.width='100%';
        const canvas = document.createElement('canvas'); canvas.className='arrastre-trend-canvas';
        canvas.setAttribute('role','img');
        const tendTxt = 'Evolución del test de arrastre desde '+fechaCorta(arrastreTestEntries[0].fecha)+' hasta '+fechaCorta(arrastreTestEntries[arrastreTestEntries.length-1].fecha);
        canvas.setAttribute('aria-label', tendTxt);
        canvasWrap.appendChild(canvas);
        body.appendChild(canvasWrap);
        const points = arrastreTestEntries.map(e=>({date:e.fecha, value:e.valor}));
        drawTrendChart(canvas, points, '#6f9a6a', {cap:10});
      }

      // Notas agrupadas por mes: con el tiempo una lista diaria se haría interminable, así que
      // cada mes es un bloque plegable con su media, su nº de tests y cómo va respecto al mes
      // anterior. Por defecto solo está abierto el mes más reciente; el resto se despliega al
      // pulsar. Dentro de cada mes, cada día sigue mostrando su flecha de mejora respecto a la
      // nota anterior (aunque esa nota fuera del mes pasado).
      const listTitle = document.createElement('div');
      listTitle.style.cssText = 'font-family:var(--font-mono);font-size:12px;text-transform:uppercase;color:var(--cream-dim);letter-spacing:.03em;margin:14px 0 6px;';
      listTitle.textContent = 'Notas por mes';
      body.appendChild(listTitle);

      const deltaHtml = (diff)=>{
        if(diff>0) return ' <span style="color:var(--green-ink);">▲+'+diff+'</span>';
        if(diff<0) return ' <span style="color:var(--red-text);">▼'+diff+'</span>';
        return ' <span style="color:var(--muted);">=</span>';
      };

      const porMes = {};
      arrastreTestEntries.forEach((e, idx)=>{
        const k = e.fecha.slice(0,7);
        if(!porMes[k]) porMes[k] = [];
        porMes[k].push({e, idx});
      });
      const mesesAsc = Object.keys(porMes).sort();
      const mediaDeMes = {};
      mesesAsc.forEach(k=>{
        mediaDeMes[k] = porMes[k].reduce((a,x)=>a+x.e.valor,0) / porMes[k].length;
      });

      const mesesWrap = document.createElement('div'); mesesWrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
      mesesAsc.slice().reverse().forEach((k, posDesc)=>{
        const items = porMes[k];
        const [yy, mm] = k.split('-');
        const nombreMes = MESES[parseInt(mm,10)-1]+' '+yy;
        const media = mediaDeMes[k];
        const kAnt = mesesAsc[mesesAsc.indexOf(k)-1];
        let deltaMes = '';
        if(kAnt !== undefined){
          const diffMes = Math.round((media - mediaDeMes[kAnt])*10)/10;
          deltaMes = '<span title="Media respecto al mes anterior">'+deltaHtml(diffMes)+'</span>';
        }

        let abierto = arrastreMesesOpen[k] !== undefined ? arrastreMesesOpen[k] : false;

        const mesEl = document.createElement('div');
        mesEl.style.cssText = 'border:1px solid var(--line);border-radius:8px;overflow:hidden;';

        const head = document.createElement('button'); head.type = 'button';
        head.style.cssText = 'width:100%;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;background:var(--bg-panel-2);color:var(--cream);border:none;cursor:pointer;padding:8px 10px;font-family:var(--font-mono);font-size:12px;text-align:left;';
        head.setAttribute('aria-expanded', abierto ? 'true' : 'false');
        head.innerHTML = '<span style="font-weight:700;"><span class="mes-chev">'+(abierto?'▴':'▾')+'</span> '+nombreMes+'</span>'+
          '<span><span class="nota-pill '+notaPillClass(media, 10)+'">'+media.toFixed(1)+'/10</span>'+
          '<span style="color:var(--muted);">'+items.length+' test'+(items.length!==1?'s':'')+'</span>'+deltaMes+'</span>';
        mesEl.appendChild(head);

        const cuerpo = document.createElement('div');
        cuerpo.style.cssText = 'padding:4px 10px 8px;display:'+(abierto?'block':'none')+';';

        if(items.length > 1){
          const mejorMes = items.reduce((a,x)=> x.e.valor>a.e.valor?x:a);
          const peorMes = items.reduce((a,x)=> x.e.valor<a.e.valor?x:a);
          const resumen = document.createElement('div');
          resumen.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--muted);padding:4px 2px 6px;';
          resumen.textContent = 'Mejor: '+mejorMes.e.valor+'/10 ('+fechaCorta(mejorMes.e.fecha)+') · Peor: '+peorMes.e.valor+'/10 ('+fechaCorta(peorMes.e.fecha)+')';
          cuerpo.appendChild(resumen);
        }

        const lista = document.createElement('div'); lista.style.cssText = 'display:flex;flex-direction:column;gap:2px;';
        items.slice().reverse().forEach(({e, idx})=>{
          const anterior = arrastreTestEntries[idx-1];
          const dTxt = anterior ? deltaHtml(Math.round((e.valor - anterior.valor)*10)/10) : '';
          const rowEl = document.createElement('div');
          rowEl.style.cssText = 'display:flex;justify-content:space-between;align-items:center;font-family:var(--font-mono);font-size:12px;border-bottom:1px solid var(--line);padding:5px 2px;';
          rowEl.innerHTML = '<span style="color:var(--cream-dim);">'+fechaCorta(e.fecha)+'</span>'+
            '<span><span class="nota-pill '+notaPillClass(e.valor, 10)+'">'+e.valor+'/10</span>'+dTxt+'</span>';
          lista.appendChild(rowEl);
        });
        cuerpo.appendChild(lista);
        mesEl.appendChild(cuerpo);

        head.onclick = ()=>{
          abierto = !abierto;
          arrastreMesesOpen[k] = abierto;
          cuerpo.style.display = abierto ? 'block' : 'none';
          head.setAttribute('aria-expanded', abierto ? 'true' : 'false');
          head.querySelector('.mes-chev').textContent = abierto ? '▴' : '▾';
        };
        mesesWrap.appendChild(mesEl);
      });
      body.appendChild(mesesWrap);
    });
    host.appendChild(sArr);
  }
}
const detalleSeccionesOpen = {graves:false, menosGraves:false, leves:false, ingles:false, iexam:false, oexam:false, psico:false};
const progresoOpen = {resumen:false, detalleTema:false, tendenciaArrastre:false, comparativaSimulacros:false, testArrastre:false};
// Meses del test de arrastre que el usuario ha abierto/cerrado a mano (clave 'YYYY-MM'). Si un mes no está
// aquí, se abre solo el más reciente. Vive en memoria: sobrevive a repintar Progreso, no a recargar.
const arrastreMesesOpen = {};

/* Los gráficos son <canvas>: no se adaptan solos. Los repintamos si cambia el tema (claro/oscuro, a mano o
   automático por hora) o el ancho de la ventana, siempre que Progreso esté a la vista. */
(function initChartRedraw(){
  function progresoVisible(){ const v = document.getElementById('view-progreso'); return !!(v && v.classList.contains('active')); }
  function repaint(){ if(progresoVisible() && typeof renderProgreso === 'function'){ try{ renderProgreso(); }catch(e){} } }
  new MutationObserver(repaint).observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});
  let lastW = window.innerWidth, timer;
  window.addEventListener('resize', ()=>{
    clearTimeout(timer);
    timer = setTimeout(()=>{ if(window.innerWidth !== lastW){ lastW = window.innerWidth; repaint(); } }, 250);
  });
})();
/* ===================== MARCAS FÍSICAS MÍNIMAS (oposición Guardia Civil) ===================== */
function parseTiempoASegundos(v){
  if(v==null || v==='') return NaN;
  const s = String(v).trim();
  if(s.includes(':')){
    const [m, sec] = s.split(':');
    const mm = parseFloat(m), ss = parseFloat(sec);
    if(isNaN(mm) || isNaN(ss)) return NaN;
    return mm*60 + ss;
  }
  return parseFloat(s.replace(',','.'));
}
const PRUEBAS_FISICAS = [
  { id:'flexiones', nombre:'Flexiones', tipo:'min', objetivo:16, unidad:'reps',
    minText:'Mínimo exigido: 16 repeticiones', placeholder:'Ej. 18',
    parse:v=>parseFloat(String(v).replace(',','.')), formatActual:v=>v+' reps' },
  { id:'circuito', nombre:'Circuito de agilidad', tipo:'max', objetivo:14, unidad:'seg',
    minText:'Máximo exigido: 14,00 segundos', placeholder:'Ej. 13.50',
    parse:v=>parseFloat(String(v).replace(',','.')), formatActual:v=>v+' s' },
  { id:'carrera', nombre:'Carrera 2.000 m', tipo:'max', objetivo:9*60+25, unidad:'mm:ss',
    minText:'Máximo exigido: 9:25 minutos', placeholder:'Ej. 9:10',
    parse:parseTiempoASegundos, formatActual:v=>v },
  { id:'natacion', nombre:'Natación', tipo:'max', objetivo:70, unidad:'seg',
    minText:'Máximo exigido: 70 segundos', placeholder:'Ej. 65',
    parse:v=>parseFloat(String(v).replace(',','.')), formatActual:v=>v+' s' },
];
/* Guarda (o actualiza si ya hay una entrada en esa fecha) un punto en el historial de una
   prueba física, en la fecha que se le indique. registrarMarcaHistorial (más abajo) es el caso
   de siempre: hoy. registrarMarcaHistorialEnFecha existe aparte para que "Entrenos" pueda
   apuntar una marca en el día real del entreno (que puede no ser hoy) sin duplicar esta lógica. */
function registrarMarcaHistorialEnFecha(pruebaId, raw, fecha){
  if(raw==='' || !fecha) return;
  if(!state.marcasHistory) state.marcasHistory = {};
  if(!state.marcasHistory[pruebaId]) state.marcasHistory[pruebaId] = [];
  const hist = state.marcasHistory[pruebaId];
  const existing = hist.find(h=>h.date===fecha);
  if(existing) existing.valor = raw;
  else hist.push({date:fecha, valor:raw});
  scheduleSave();
}
function registrarMarcaHistorial(pruebaId, raw){
  registrarMarcaHistorialEnFecha(pruebaId, raw, todayISO());
}
function fechaCorta(iso){
  if(!iso) return '';
  const [y,m,d] = iso.split('-');
  return d+'/'+m+'/'+y.slice(2);
}
/* Flecha de tendencia entre dos marcas consecutivas, teniendo en cuenta si en esta
   prueba "mejor" es un número más alto (tipo min, ej. flexiones) o más bajo (tipo max, ej. tiempos). */
function marcaDeltaHtml(p, prevRaw, curRaw){
  const prevVal = p.parse(prevRaw), curVal = p.parse(curRaw);
  if(isNaN(prevVal) || isNaN(curVal)) return '';
  const diff = curVal - prevVal;
  if(diff===0) return '<span style="color:var(--muted);">=</span>';
  const mejora = p.tipo==='min' ? diff>0 : diff<0;
  const color = mejora ? 'var(--green)' : 'var(--red-text)';
  const flecha = diff>0 ? '▲' : '▼';
  return '<span style="color:'+color+';">'+flecha+'</span>';
}
function renderMarcaHistorial(card, p){
  const hist = (state.marcasHistory && state.marcasHistory[p.id]) || [];
  if(hist.length < 1) return;
  const sorted = [...hist].sort((a,b)=> a.date.localeCompare(b.date));
  const toggle = document.createElement('button'); toggle.className='marca-hist-toggle';
  toggle.textContent = 'Ver historial ('+sorted.length+') ▾';
  const list = document.createElement('div'); list.className='marca-hist-list';
  const rows = [...sorted].reverse().map((entry,i)=>{
    const idxAsc = sorted.length-1-i;
    const prev = idxAsc>0 ? sorted[idxAsc-1].valor : null;
    const delta = prev!=null ? marcaDeltaHtml(p, prev, entry.valor) : '';
    return '<div class="marca-hist-row"><span class="mh-date">'+fechaCorta(entry.date)+'</span><span>'+p.formatActual(entry.valor)+' '+delta+'</span></div>';
  }).join('');
  list.innerHTML = rows;
  toggle.onclick = ()=>{
    const open = list.classList.toggle('open');
    toggle.textContent = 'Ver historial ('+sorted.length+') '+(open?'▴':'▾');
  };
  card.appendChild(toggle);
  card.appendChild(list);
}
function renderMarcas(){
  const host = document.getElementById('marcasHost');
  if(!host) return;
  host.innerHTML = '';
  const topBar = document.createElement('div');
  topBar.innerHTML = '<h3 style="margin:0 0 4px;font-family:var(--font-display);text-transform:uppercase;color:var(--amber-ink);font-size:17px;letter-spacing:.03em;">Marcas físicas mínimas</h3>'
    + '<div class="sub" style="font-family:var(--font-mono);font-size:12px;color:var(--muted);">Apunta tu mejor marca en cada prueba para ver si ya cumples el mínimo de la oposición.</div>';
  host.appendChild(topBar);

  const grid = document.createElement('div'); grid.className = 'marcas-grid';
  PRUEBAS_FISICAS.forEach(p=>{
    const raw = state.marcas[p.id] || '';
    const val = p.parse(raw);
    const tieneValor = raw!=='' && !isNaN(val);
    let apto = null, pct = 0;
    if(tieneValor){
      apto = (p.tipo==='min') ? (val >= p.objetivo) : (val <= p.objetivo);
      if(p.tipo==='min'){ pct = Math.max(0, Math.min(100, (val/p.objetivo)*100)); }
      else { pct = val<=p.objetivo ? 100 : Math.max(0, Math.min(100, (p.objetivo/val)*100)); }
    }
    const card = document.createElement('div'); card.className = 'marca-card';
    card.innerHTML = `
      <div class="marca-nombre">${p.nombre}</div>
      <div class="marca-min">${p.minText}</div>
      <div class="marca-input-row">
        <label>Tu marca</label>
        <input type="text" class="marca-valor" placeholder="${p.placeholder}" value="${raw}">
      </div>
      <div class="marca-bar-track"><div class="marca-bar-fill ${tieneValor ? (apto?'ok':'no') : ''}" style="width:${tieneValor?pct:0}%;"></div></div>
      <div class="marca-status-row">
        <span class="marca-actual">${tieneValor ? p.formatActual(raw) : 'Sin registrar'}</span>
        ${tieneValor ? `<span class="nota-pill ${apto?'good':'bad'}">${apto?'APTO':'NO APTO'}</span>` : ''}
      </div>
    `;
    const input = card.querySelector('.marca-valor');
    const barFill = card.querySelector('.marca-bar-fill');
    const actualSpan = card.querySelector('.marca-actual');
    const statusRow = card.querySelector('.marca-status-row');
    input.oninput = ()=>{
      state.marcas[p.id] = input.value;
      scheduleSave();
      const rawNow = input.value;
      const valNow = p.parse(rawNow);
      const tieneValorNow = rawNow!=='' && !isNaN(valNow);
      let aptoNow = null, pctNow = 0;
      if(tieneValorNow){
        aptoNow = (p.tipo==='min') ? (valNow >= p.objetivo) : (valNow <= p.objetivo);
        if(p.tipo==='min'){ pctNow = Math.max(0, Math.min(100, (valNow/p.objetivo)*100)); }
        else { pctNow = valNow<=p.objetivo ? 100 : Math.max(0, Math.min(100, (p.objetivo/valNow)*100)); }
      }
      barFill.style.width = (tieneValorNow?pctNow:0)+'%';
      barFill.className = 'marca-bar-fill' + (tieneValorNow ? (aptoNow?' ok':' no') : '');
      actualSpan.textContent = tieneValorNow ? p.formatActual(rawNow) : 'Sin registrar';
      const existingPill = statusRow.querySelector('.nota-pill');
      if(tieneValorNow){
        if(existingPill){
          existingPill.className = 'nota-pill ' + (aptoNow?'good':'bad');
          existingPill.textContent = aptoNow?'APTO':'NO APTO';
        } else {
          const pill = document.createElement('span');
          pill.className = 'nota-pill ' + (aptoNow?'good':'bad');
          pill.textContent = aptoNow?'APTO':'NO APTO';
          statusRow.appendChild(pill);
        }
      } else if(existingPill){
        existingPill.remove();
      }
    };
    input.onchange = ()=>{
      registrarMarcaHistorial(p.id, input.value);
      renderMarcas();
    };
    renderMarcaHistorial(card, p);
    grid.appendChild(card);
  });
  host.appendChild(grid);
}

/* ===================== BIBLIOTECA DE ENTRENOS SUGERIDOS ===================== */
/* Entrenos orientados a cada prueba física de la oposición, en 3 niveles según
   lo lejos o cerca que estés del mínimo exigido (ver PRUEBAS_FISICAS). */
const ENTRENOS_LIBRARY = {
  flexiones: { nombre:'Flexiones', niveles:{
    inicial:[
      {titulo:'Base de fuerza (rodillas/negativas)', detalle:'4 x 8-10 flexiones de rodillas o negativas de 4" bajando\nDescanso 90"\nTerminar con 3 x 20" plancha frontal'},
      {titulo:'Empuje asistido', detalle:'5 x 6-8 flexiones con manos elevadas (banco/escalón)\nDescanso 90"\n2 x 10 fondos de tríceps en silla'}
    ],
    medio:[
      {titulo:'Volumen progresivo', detalle:'5 x 12-14 flexiones estándar\nDescanso 75"\n3 x 15 flexiones diamante (tríceps)\n3 x 20" plancha'},
      {titulo:'Piramidal', detalle:'Series ascendentes-descendentes: 6-8-10-12-10-8-6 flexiones\nDescanso 60" entre series\n2 x máx fondos de tríceps'}
    ],
    avanzado:[
      {titulo:'Máximo + explosividad', detalle:'Test: 1 serie al fallo (anota el número)\nDescanso 3\'\n4 x 8 flexiones explosivas (con palmada si controlas la técnica)\n3 x 15 diamante'},
      {titulo:'Densidad (EMOM)', detalle:'EMOM 10\': 8 flexiones estrictas al inicio de cada minuto\nSi fallas, baja a 6 el resto de rondas\nCierra con 3 x 20 fondos'}
    ]
  }},
  circuito: { nombre:'Circuito de agilidad', niveles:{
    inicial:[
      {titulo:'Técnica de cambios de dirección', detalle:'6 x recorrido del circuito a ritmo controlado (70% velocidad), foco en la técnica de giro\nDescanso completo 90" entre repeticiones\nEscalera de agilidad 4 x 2 pasadas'},
      {titulo:'Base de velocidad', detalle:'8 x 20m sprint progresivo (60-80-100%)\nDescanso 60"\n4 x skipping + talón-glúteo 15m'}
    ],
    medio:[
      {titulo:'Repeticiones cronometradas', detalle:'6 x circuito completo a intensidad alta, cronometrando cada intento\nDescanso 2\' entre repeticiones\nAnota tu mejor tiempo en «Marcas»'},
      {titulo:'Agilidad + reacción', detalle:'5 x circuito con salida a la señal (silbato/palmada)\nDescanso 2\'\n3 x escalera de agilidad a máxima velocidad'}
    ],
    avanzado:[
      {titulo:'Series al límite', detalle:'8 x circuito completo a máxima intensidad, buscando bajar tu marca\nDescanso 2-3\' (recuperación completa)\nRegistra el mejor tiempo en «Marcas»'},
      {titulo:'Fatiga controlada', detalle:'4 x circuito nada más terminar 20 burpees (simula llegar cansado)\nDescanso 2\'\nObjetivo: que el tiempo no se dispare respecto a tu marca en fresco'}
    ]
  }},
  carrera: { nombre:'Carrera 2.000 m', niveles:{
    inicial:[
      {titulo:'Rodaje base', detalle:'20-25\' carrera continua a ritmo cómodo (puedes hablar mientras corres)\n2x por semana para construir base aeróbica'},
      {titulo:'Series suaves', detalle:'6 x 400m a ritmo moderado\nRecuperación: 2\' trote suave o caminando\nEnfriamiento 10\' trote suave'}
    ],
    medio:[
      {titulo:'Series a ritmo objetivo', detalle:'5 x 500m al ritmo que necesitas para bajar de 9:25 en 2.000m\nRecuperación 90" trote suave\nCalentamiento 10\' + enfriamiento 10\''},
      {titulo:'Fartlek', detalle:'25\' alternando 2\' fuerte / 2\' suave\nMantén el tramo fuerte cerca de tu ritmo objetivo de carrera'}
    ],
    avanzado:[
      {titulo:'Test de 2.000 m', detalle:'Calentamiento 10\'\n1 x 2.000m a máxima intensidad, cronometrado\nAnota el resultado en «Marcas»\nEnfriamiento 10\''},
      {titulo:'Series largas a ritmo', detalle:'4 x 800m justo por debajo de tu ritmo objetivo\nRecuperación 2\' trote suave\nÚltima serie: intenta bajar el tiempo de las anteriores'}
    ]
  }},
  natacion: { nombre:'Natación', niveles:{
    inicial:[
      {titulo:'Técnica y respiración', detalle:'8 x 25m suave, foco en técnica y respiración\nDescanso 30-40" entre largos\n5\' de flotación/patada con tabla'},
      {titulo:'Resistencia suave', detalle:'400-600m continuos a ritmo cómodo, parando si hace falta\nEjercicios de patada 4 x 25m con tabla'}
    ],
    medio:[
      {titulo:'Series a ritmo', detalle:'8 x 50m a un ritmo cercano al objetivo, descanso 30"\n200m suave de vuelta a la calma'},
      {titulo:'Progresivo', detalle:'6 x 50m progresivos (cada uno un poco más rápido que el anterior)\nDescanso 40" entre series'}
    ],
    avanzado:[
      {titulo:'Test cronometrado', detalle:'Calentamiento 200m suave\n1-2 intentos cronometrados de la distancia de la prueba, descanso completo entre intentos\nAnota tu mejor marca'},
      {titulo:'Series rápidas', detalle:'10 x 25m a máxima velocidad, descanso 45-60" (recuperación casi completa)\n200m suave de vuelta a la calma'}
    ]
  }},
  general: { nombre:'General / combinado', niveles:{
    inicial:[
      {titulo:'Circuito full-body suave', detalle:'3 rondas: 10 flexiones (rodillas si hace falta) + 15 sentadillas + 20" plancha + 10\' de carrera suave\nDescanso 90" entre rondas'}
    ],
    medio:[
      {titulo:'Circuito combinado', detalle:'4 rondas: 12 flexiones + 15 burpees + 20 sentadillas + 400m carrera moderada\nDescanso 2\' entre rondas'}
    ],
    avanzado:[
      {titulo:'Circuito tipo oposición', detalle:'Simula el orden de la prueba: circuito de agilidad + flexiones al fallo + 800m a ritmo fuerte\nDescanso completo entre cada bloque\nÚtil como ensayo general antes de un simulacro físico'}
    ]
  }}
};
let entrenoLibFiltro = 'flexiones';
let entrenoSugerenciaActual = null;
let entrenoAyudaOpen = false;

/* Calcula, para una prueba física, qué tan cerca está la marca registrada del
   objetivo (0-100+) y si ya es apta, reutilizando la misma lógica que renderMarcas. */
function evaluarPrueba(p){
  const raw = state.marcas[p.id] || '';
  const val = p.parse(raw);
  const tieneValor = raw!=='' && !isNaN(val);
  if(!tieneValor) return { tieneValor:false, apto:false, pct:0 };
  const apto = (p.tipo==='min') ? (val >= p.objetivo) : (val <= p.objetivo);
  let pct;
  if(p.tipo==='min'){ pct = Math.max(0, Math.min(100, (val/p.objetivo)*100)); }
  else { pct = val<=p.objetivo ? 100 : Math.max(0, Math.min(100, (p.objetivo/val)*100)); }
  return { tieneValor, apto, pct };
}

/* Para el resumen del día: de las pruebas registradas y aún no aptas, la que está
   más cerca de cumplir el mínimo, junto con cuánto le falta exactamente. */
function objetivoMasCercano(){
  const candidatos = PRUEBAS_FISICAS
    .map(p=>({p, ev:evaluarPrueba(p)}))
    .filter(x=>x.ev.tieneValor && !x.ev.apto);
  if(!candidatos.length) return null;
  candidatos.sort((a,b)=> b.ev.pct - a.ev.pct);
  const {p} = candidatos[0];
  const val = p.parse(state.marcas[p.id]);
  const diff = p.tipo==='min' ? (p.objetivo - val) : (val - p.objetivo);
  let diffTxt;
  if(p.id==='carrera'){
    const mm = Math.floor(diff/60), ss = Math.round(diff%60);
    diffTxt = (mm>0 ? mm+'m ' : '')+ss+'s';
  } else if(p.unidad==='seg'){
    diffTxt = (Math.round(diff*100)/100)+'s';
  } else {
    diffTxt = Math.ceil(diff)+' '+p.unidad;
  }
  return { nombre:p.nombre, diffTxt };
}

/* Decide un nivel de entreno (inicial/medio/avanzado) para una prueba según su marca actual. */
function nivelParaPrueba(p){
  const ev = evaluarPrueba(p);
  if(!ev.tieneValor) return 'inicial';
  if(ev.apto) return 'avanzado';
  if(ev.pct >= 70) return 'medio';
  return 'inicial';
}

/* Elige qué prueba conviene entrenar hoy: la que esté más lejos de su objetivo
   (o, si todas están aptas, una aleatoria para mantenimiento). */
function elegirPruebaFoco(){
  const evals = PRUEBAS_FISICAS.map(p=>({p, ev:evaluarPrueba(p)}));
  const noAptas = evals.filter(x=>!x.ev.apto);
  let elegido;
  if(noAptas.length){
    elegido = noAptas.reduce((peor, actual)=> (actual.ev.tieneValor?actual.ev.pct:0) < (peor.ev.tieneValor?peor.ev.pct:0) ? actual : peor);
  } else {
    elegido = evals[Math.floor(Math.random()*evals.length)];
  }
  return elegido.p;
}

function generarSugerenciaEntreno(){
  const prueba = elegirPruebaFoco();
  const nivel = nivelParaPrueba(prueba);
  const opciones = ENTRENOS_LIBRARY[prueba.id].niveles[nivel];
  const entreno = opciones[Math.floor(Math.random()*opciones.length)];
  entrenoSugerenciaActual = { pruebaId:prueba.id, pruebaNombre:ENTRENOS_LIBRARY[prueba.id].nombre, nivel, entreno };
  return entrenoSugerenciaActual;
}

function nivelLabel(nivel){
  return nivel==='inicial' ? 'Nivel inicial' : nivel==='medio' ? 'Nivel medio' : 'Nivel avanzado';
}
function nivelPillClass(nivel){
  return nivel==='inicial' ? 'bad' : nivel==='medio' ? 'mid' : 'good';
}

function anadirEntrenoALog(titulo, detalle){
  state.entrenosLog.unshift({id:Date.now(), date:todayISO(), tipo:titulo, notas:detalle});
  scheduleSave();
  renderEntrenos();
}

function renderSugerenciaEntreno(container){
  const box = document.createElement('div'); box.className = 'entreno-sugerencia';
  if(!entrenoSugerenciaActual) generarSugerenciaEntreno();
  const s = entrenoSugerenciaActual;
  box.innerHTML = `
    <div class="sug-head">
      <div>
        <span class="nota-pill ${nivelPillClass(s.nivel)}">${nivelLabel(s.nivel)}</span>
        <span class="sug-titulo">${s.pruebaNombre}: ${s.entreno.titulo}</span>
      </div>
    </div>
    <div class="sug-detalle">${s.entreno.detalle}</div>
    <div class="sug-actions">
      <button class="btn small" id="sugAnadirBtn">+ Añadir a mi registro</button>
      <button class="btn small ghost" id="sugOtraBtn">Sugerir otro</button>
    </div>
  `;
  box.querySelector('#sugAnadirBtn').onclick = ()=> anadirEntrenoALog(s.pruebaNombre+': '+s.entreno.titulo, s.entreno.detalle);
  box.querySelector('#sugOtraBtn').onclick = ()=>{ generarSugerenciaEntreno(); renderEntrenos(); };
  container.appendChild(box);
}

function renderBibliotecaEntrenos(container){
  const wrap = document.createElement('div');
  const filtros = document.createElement('div'); filtros.className = 'entreno-lib-filtros';
  Object.keys(ENTRENOS_LIBRARY).forEach(key=>{
    const b = document.createElement('button');
    b.textContent = ENTRENOS_LIBRARY[key].nombre;
    if(key===entrenoLibFiltro) b.classList.add('active');
    b.onclick = ()=>{ entrenoLibFiltro = key; renderEntrenos(); };
    filtros.appendChild(b);
  });
  wrap.appendChild(filtros);

  const grid = document.createElement('div'); grid.className = 'entreno-lib-grid';
  const lib = ENTRENOS_LIBRARY[entrenoLibFiltro];
  ['inicial','medio','avanzado'].forEach(nivel=>{
    lib.niveles[nivel].forEach(entreno=>{
      const card = document.createElement('div'); card.className = 'entreno-lib-card';
      card.innerHTML = `
        <span class="nota-pill elc-nivel ${nivelPillClass(nivel)}">${nivelLabel(nivel)}</span>
        <div class="elc-titulo">${entreno.titulo}</div>
        <div class="elc-detalle">${entreno.detalle}</div>
      `;
      const addBtn = document.createElement('button'); addBtn.className='btn small ghost'; addBtn.textContent='+ Usar este entreno';
      addBtn.onclick = ()=> anadirEntrenoALog(lib.nombre+': '+entreno.titulo, entreno.detalle);
      card.appendChild(addBtn);
      grid.appendChild(card);
    });
  });
  wrap.appendChild(grid);
  container.appendChild(wrap);
}

/* ===================== RENDER: ENTRENOS (registro manual) ===================== */
function todayISO(){ const d=new Date(); return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate()); }
/* Fechas en HORA LOCAL (la de tu dispositivo). No usar toISOString() para «hoy»: da la fecha en UTC y,
   en España, entre las 00:00 y las 02:00 devuelve todavía el día anterior. */
function fechaLocalISO(d){ return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate()); }
function hoyLocalISO(){ return fechaLocalISO(new Date()); }
/* Estadísticas rápidas del registro de entrenos: cuántos llevas esta semana y qué tipo de
   entreno repites más. Puramente derivado de state.entrenosLog, no guarda nada nuevo. */
function computeEntrenosStats(){
  const log = state.entrenosLog||[];
  const today = todayISO();
  const d = new Date(); d.setDate(d.getDate()-6); // ventana de 7 días, hoy incluido
  const desde = fechaLocalISO(d);
  const ultimos7 = log.filter(e=> e.date && e.date>=desde && e.date<=today);
  const tipoCount = {};
  log.forEach(e=>{
    const t = (e.tipo||'').trim();
    if(!t) return;
    const key = t.toLowerCase();
    if(!tipoCount[key]) tipoCount[key] = {label:t, count:0};
    tipoCount[key].count++;
  });
  let tipoTop = null;
  Object.values(tipoCount).forEach(v=>{ if(!tipoTop || v.count>tipoTop.count) tipoTop = v; });
  const enlazados = log.filter(e=> e.pruebaId).length;
  return {total: log.length, totalUltimos7: ultimos7.length, tipoTop, enlazados};
}
function renderEntrenos(){
  const host = document.getElementById('entrenosHost');
  if(!host) return;
  host.innerHTML = '';
  const topBar = document.createElement('div');
  topBar.style.cssText = "display:flex;justify-content:space-between;align-items:center;";
  topBar.innerHTML = '<h3 style="margin:0;font-family:var(--font-display);text-transform:uppercase;color:var(--amber-ink);font-size:17px;letter-spacing:.03em;">Entrenos físicos</h3>';
  const addBtn = document.createElement('button'); addBtn.className='btn small'; addBtn.textContent='+ Añadir entreno';
  addBtn.onclick = ()=>{
    state.entrenosLog.unshift({id:Date.now(), date:todayISO(), tipo:'', notas:'', pruebaId:'', marcaValor:''});
    scheduleSave();
    renderEntrenos();
  };
  topBar.appendChild(addBtn);
  host.appendChild(topBar);

  let entrenoAyudaOpenLocal = entrenoAyudaOpen;
  const helpCard = document.createElement('div'); helpCard.className = 'collapse-card';
  const helpHead = document.createElement('div'); helpHead.className = 'collapse-head';
  helpHead.innerHTML = '<div><h3>¿No sabes qué entreno hacer hoy?</h3><div class="collapse-sub">Sugerencia automática + biblioteca por prueba</div></div><div class="chev">'+(entrenoAyudaOpenLocal?'▴':'▾')+'</div>';
  const helpBody = document.createElement('div'); helpBody.className = 'collapse-body'+(entrenoAyudaOpenLocal?' open':'');
  renderSugerenciaEntreno(helpBody);
  renderBibliotecaEntrenos(helpBody);
  helpHead.setAttribute('role','button'); helpHead.setAttribute('tabindex','0');
  helpHead.setAttribute('aria-expanded', entrenoAyudaOpenLocal ? 'true' : 'false');
  helpHead.onclick = ()=>{
    entrenoAyudaOpen = !entrenoAyudaOpen;
    helpBody.classList.toggle('open', entrenoAyudaOpen);
    helpHead.querySelector('.chev').textContent = entrenoAyudaOpen ? '▴' : '▾';
    helpHead.setAttribute('aria-expanded', entrenoAyudaOpen ? 'true' : 'false');
  };
  helpHead.onkeydown = (e)=>{
    if(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar'){ e.preventDefault(); helpHead.onclick(); }
  };
  helpCard.appendChild(helpHead); helpCard.appendChild(helpBody);
  host.appendChild(helpCard);

  if(state.entrenosLog.length){
    const stats = computeEntrenosStats();
    const statsBox = document.createElement('div');
    statsBox.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);margin-top:16px;line-height:1.8;background:var(--bg-panel-2);border:1px solid var(--amber);border-radius:8px;padding:12px 14px;';
    let txt = '📅 Esta semana: <strong>'+stats.totalUltimos7+'</strong> entreno'+(stats.totalUltimos7!==1?'s':'')+' registrado'+(stats.totalUltimos7!==1?'s':'')+' (últimos 7 días).';
    if(stats.tipoTop) txt += '<br>🔁 Tipo más repetido: <strong>'+stats.tipoTop.label+'</strong> ('+stats.tipoTop.count+' vez'+(stats.tipoTop.count!==1?'es':'')+').';
    if(stats.enlazados) txt += '<br>🔗 '+stats.enlazados+' entreno'+(stats.enlazados!==1?'s':'')+' con una marca enlazada a «Marcas físicas» (arriba).';
    statsBox.innerHTML = txt;
    host.appendChild(statsBox);
  }

  const logTitle = document.createElement('h3');
  logTitle.style.cssText = "margin:22px 0 0;font-family:var(--font-display);text-transform:uppercase;color:var(--amber-ink);font-size:15px;letter-spacing:.03em;";
  logTitle.textContent = 'Tu registro';
  host.appendChild(logTitle);

  if(!state.entrenosLog.length){
    const empty = document.createElement('div'); empty.className='empty-state'; empty.style.marginTop='14px';
    empty.textContent = 'Todavía no has apuntado ningún entreno. Usa el botón «+ Añadir entreno» para registrar el primero.';
    host.appendChild(empty);
    return;
  }

  const list = document.createElement('div'); list.className='entreno-list';
  const sorted = [...state.entrenosLog].sort((a,b)=> (b.date||'').localeCompare(a.date||''));
  sorted.forEach(item=>{
    const row = document.createElement('div'); row.className='entreno-item';
    const dateIn = document.createElement('input'); dateIn.type='date'; dateIn.value = item.date||'';
    dateIn.onchange = ()=>{
      item.date = dateIn.value;
      if(item.pruebaId && item.marcaValor) registrarMarcaHistorialEnFecha(item.pruebaId, item.marcaValor, item.date||todayISO());
      scheduleSave(); renderEntrenos();
    };
    row.appendChild(dateIn);
    const tipoIn = document.createElement('input'); tipoIn.type='text'; tipoIn.className='entreno-tipo';
    tipoIn.placeholder='Tipo de entreno (ej. Piernas, Carrera 5km, Circuito...)'; tipoIn.value = item.tipo||'';
    tipoIn.oninput = ()=>{ item.tipo = tipoIn.value; scheduleSave(); };
    row.appendChild(tipoIn);

    // Enlace opcional con una prueba física concreta: al elegirla aparece un campo para la
    // marca de ese día, que se guarda directamente en el mismo historial que usa la sección
    // «Marcas físicas» de arriba — así no hay que apuntar el número dos veces por separado.
    const pruebaSel = document.createElement('select'); pruebaSel.className='entreno-prueba';
    pruebaSel.innerHTML = '<option value="">Sin prueba concreta</option>'+
      PRUEBAS_FISICAS.map(p=>'<option value="'+p.id+'"'+(item.pruebaId===p.id?' selected':'')+'>'+p.nombre+'</option>').join('');
    row.appendChild(pruebaSel);

    const marcaIn = document.createElement('input'); marcaIn.type='text'; marcaIn.className='entreno-marca';
    const pruebaActual = PRUEBAS_FISICAS.find(p=>p.id===item.pruebaId);
    marcaIn.placeholder = pruebaActual ? pruebaActual.placeholder : '';
    marcaIn.value = item.marcaValor||'';
    marcaIn.style.display = item.pruebaId ? '' : 'none';
    marcaIn.oninput = ()=>{
      item.marcaValor = marcaIn.value;
      if(item.pruebaId) registrarMarcaHistorialEnFecha(item.pruebaId, item.marcaValor, item.date||todayISO());
      scheduleSave();
    };
    row.appendChild(marcaIn);

    pruebaSel.onchange = ()=>{
      item.pruebaId = pruebaSel.value;
      const p = PRUEBAS_FISICAS.find(x=>x.id===item.pruebaId);
      marcaIn.style.display = item.pruebaId ? '' : 'none';
      marcaIn.placeholder = p ? p.placeholder : '';
      if(item.pruebaId && item.marcaValor) registrarMarcaHistorialEnFecha(item.pruebaId, item.marcaValor, item.date||todayISO());
      scheduleSave();
    };

    const delBtn = document.createElement('button'); delBtn.className='entreno-del'; delBtn.textContent='Eliminar';
    delBtn.onclick = ()=>{ if(confirm('¿Eliminar este entreno?')){ state.entrenosLog = state.entrenosLog.filter(e=>e.id!==item.id); scheduleSave(); renderEntrenos(); } };
    row.appendChild(delBtn);
    const notasTa = document.createElement('textarea'); notasTa.className='entreno-notas';
    notasTa.placeholder='Notas (series, peso, sensaciones, tiempo...)'; notasTa.value = item.notas||'';
    notasTa.oninput = ()=>{ item.notas = notasTa.value; scheduleSave(); };
    row.appendChild(notasTa);
    list.appendChild(row);
  });
  host.appendChild(list);
}
function renderAjustes(){
  const host = document.getElementById('statGrid');
  const keys = sortedMonthKeys();
  let studyDays=0, restDays=0, workDays=0, recupDays=0, baremoDays=0, unknownDays=0;
  const plan = computePlan();
  keys.forEach(k=>{
    Object.values(plan[k]).forEach(v=>{
      if(v.status==='ESTUDIO') studyDays++;
      else if(v.status==='DESCANSO') restDays++;
      else if(v.status==='TRABAJO') workDays++;
      else if(esDiaRecup(v.status)) recupDays++;
      else if(v.status==='BAREMO') baremoDays++;
      else unknownDays++;
    });
  });
  const stats = [
    ['Meses guardados', keys.length],
    ['Días de estudio', studyDays],
    ['Días de descanso', restDays],
    ['Días de trabajo', workDays],
    ['Días de recuperación', recupDays],
    ['Días de baremo', baremoDays],
    ['Días sin horario', unknownDays],
  ];
  host.innerHTML = '';
  stats.forEach(([lbl,num])=>{
    const c = document.createElement('div'); c.className='stat-card';
    c.innerHTML = `<div class="num">${num}</div><div class="lbl">${lbl}</div>`;
    host.appendChild(c);
  });
}
/* ===================== RENDER: ¿CUÁNTO TIEMPO TARDO EN DAR UNA VUELTA? ===================== */
function cicloSectionTitle(text){
  const h = document.createElement('h3');
  h.textContent = text;
  h.style.cssText = "font-family:var(--font-display);text-transform:uppercase;color:var(--amber-ink);border-bottom:1px solid var(--line);padding-bottom:6px;margin-bottom:8px;font-size:17px;letter-spacing:.03em;";
  return h;
}
function cicloIntro(text){
  const p = document.createElement('p');
  p.style.cssText = "font-family:var(--font-mono);font-size:12px;color:var(--cream-dim);line-height:1.6;max-width:680px;margin:0 0 18px;";
  p.textContent = text;
  return p;
}
const CICLO_DOW3 = ['dom','lun','mar','mié','jue','vie','sáb'];
const CICLO_MES3 = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
function cicloFechaCorta(ms){
  const d = new Date(ms);
  return CICLO_DOW3[d.getDay()]+' '+d.getDate()+' '+CICLO_MES3[d.getMonth()]+' '+d.getFullYear();
}
/* Una fila por vuelta: día exacto en que se terminó y, a la derecha, los días que pasaron desde
   la vuelta anterior. Las fechas que aún no han llegado son previstas según el calendario. */
function cicloFilasHtml(etq, fechasMs){
  const n = new Date();
  const hoyMs = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
  return fechasMs.map((ms,i)=>{
    const estado = ms < hoyMs ? '' : (ms === hoyMs ? 'hoy' : 'prevista');
    const dias = i>0 ? Math.round((ms - fechasMs[i-1])/86400000) : null;
    return '<div class="ciclo-fila'+(estado==='prevista' ? ' prevista' : '')+'"'+(estado==='prevista' ? ' title="Fecha prevista según tu calendario"' : '')+'>'+
      '<span class="cf-n">'+etq+' '+(i+1)+'</span>'+
      '<span class="cf-fecha">'+cicloFechaCorta(ms)+'</span>'+
      (estado==='hoy' ? '<span class="cf-tag">(hoy)</span>' : '')+
      '<span class="cf-dias">'+(dias===null ? '—' : dias+' día'+(dias!==1 ? 's' : ''))+'</span>'+
    '</div>';
  }).join('');
}
function simpleGapsBody(datesMs){
  if(datesMs.length < 1){
    return '<div class="ciclo-empty">Todavía sin datos: este tema aún no aparece en tu calendario guardado.</div>';
  }
  let html = '';
  if(datesMs.length >= 2){
    const gaps = [];
    for(let i=1;i<datesMs.length;i++){
      gaps.push(Math.round((datesMs[i]-datesMs[i-1])/86400000));
    }
    const avg = gaps.reduce((a,b)=>a+b,0) / gaps.length;
    html += '<div class="ciclo-line">Media real: <strong>'+avg.toFixed(1)+' días</strong> · '+datesMs.length+' apariciones registradas</div>';
  } else {
    html += '<div class="ciclo-line">1 vuelta registrada (hace falta otra para sacar la media)</div>';
  }
  html += '<div class="ciclo-gaps">'+cicloFilasHtml('Vuelta', datesMs)+'</div>';
  return html;
}
const cicloOpen = {bloques:false, leves:false, ingles:false, psico:false};
function appendAccordionSection(host, key, openMap, titleText, buildFn){
  const wrap = document.createElement('div');
  wrap.className = 'temario-section' + (openMap[key] ? ' open' : '');
  const head = document.createElement('div'); head.className = 'temario-section-head';
  head.innerHTML = `<h3>${titleText}</h3><div class="chev">${openMap[key] ? '▴' : '▾'}</div>`;
  const body = document.createElement('div'); body.className = 'temario-section-body';
  head.setAttribute('role','button'); head.setAttribute('tabindex','0');
  head.setAttribute('aria-expanded', openMap[key] ? 'true' : 'false');
  head.onclick = ()=>{
    openMap[key] = !openMap[key];
    wrap.classList.toggle('open', openMap[key]);
    head.querySelector('.chev').textContent = openMap[key] ? '▴' : '▾';
    head.setAttribute('aria-expanded', openMap[key] ? 'true' : 'false');
  };
  head.onkeydown = (e)=>{
    if(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar'){ e.preventDefault(); head.onclick(); }
  };
  wrap.appendChild(head); wrap.appendChild(body);
  host.appendChild(wrap);
  buildFn(body);
}
/* ===================== RITMO HASTA EL EXAMEN =====================
   ¿Cuántas vueltas completas de cada parte del temario te da tiempo a dar antes del examen?
   Se calcula con las MISMAS reglas que el calendario (computePlan):
     · Bloques: los días impares tocan un bloque grave (1-5) y los pares uno menos grave (6-12). Cada
       bloque se ve dos veces por vuelta (azul y morado), así que una vuelta = 2 × nº de bloques de la
       familia. En «repaso final» (unificado) cada visita cubre azul+morado, y cuenta doble.
     · Leves: uno por día de estudio; una vuelta = LEVES.length.   · Inglés: uno por día; una vuelta = 32.
     · Psicotécnicos: solo lunes y miércoles de estudio; una vuelta = PSICO_ITEMS.length.
   Se cuenta como hecho todo día que no has marcado «NO completado». Lo que queda hasta el examen se
   cuenta con los días de estudio de tu calendario; los meses que aún no has creado se estiman con tu
   proporción de días de estudio. El ritmo real reciente (% de días completados en los últimos 30 días de
   estudio de cada parte) reduce la proyección si sueles dejar días sin completar. */
function fmtVueltas(n){ return (Math.round(n*10)/10).toFixed(1).replace('.', ','); }
function computeRitmoExamen(){
  const exam = nextExamInfo();
  const plan = computePlan();
  const keys = sortedMonthKeys();
  const unify = (state.settings && state.settings.unifyFromDate) || null;
  const pesoBloque = iso => (unify && iso >= unify) ? 2 : 1;
  const now = new Date();
  const hoyISO = hoyLocalISO();
  const STREAMS = ['graves','mgraves','leves','ingles','psico'];
  const hechas = {graves:0, mgraves:0, leves:0, ingles:0, psico:0};   // visitas (ponderadas) hasta ayer
  const recientes = {graves:[], mgraves:[], leves:[], ingles:[], psico:[]}; // 1 = completado, 0 = «NO completado»

  // 1) Lo hecho hasta ayer, y cuántos días se completaron de verdad.
  let estudioTotal = 0, diasTotal = 0, estudioDesdeHoy = 0, diasDesdeHoy = 0;
  keys.forEach(k=>{
    const [y,m] = k.split('-').map(Number);
    const md = plan[k] || {};
    Object.keys(md).map(Number).sort((a,b)=>a-b).forEach(d=>{
      const e = md[d];
      const iso = k + '-' + pad2(d);
      diasTotal++; if(e.status === 'ESTUDIO') estudioTotal++;
      if(iso >= hoyISO){ diasDesdeHoy++; if(e.status === 'ESTUDIO') estudioDesdeHoy++; }
      if(e.status === 'BAREMO' && e.adelanto && iso < hoyISO){ // lo adelantado en un día de baremo también es una visita hecha
        const A = e.adelanto;
        if(A.bloque && !A.bloque.noHecho) hechas[A.bloque.tipo === 'grave' ? 'graves' : 'mgraves'] += pesoBloque(iso);
        if(A.leve && !A.leve.noHecho) hechas.leves++;
        if(A.ingles && !A.ingles.noHecho) hechas.ingles++;
        if(A.psico && !A.psico.noHecho) hechas.psico++;
      }
      if(e.status !== 'ESTUDIO' || iso >= hoyISO) return;
      const t = e.ticks || {};
      const bl = (d % 2 === 1) ? 'graves' : 'mgraves';
      recientes[bl].push({iso, ok: !t.bloque});
      if(!t.bloque) hechas[bl] += pesoBloque(iso);
      recientes.leves.push({iso, ok: !t.leve});   if(!t.leve) hechas.leves++;
      if(e.inglesNum){ recientes.ingles.push({iso, ok: !t.ingles}); if(!t.ingles) hechas.ingles++; }
      if(e.psico){ recientes.psico.push({iso, ok: !t.psico}); if(!t.psico) hechas.psico++; }
    });
  });

  // Ritmo real: % completado en los últimos 30 días de estudio de cada parte.
  const ritmo = {};
  STREAMS.forEach(st=>{
    const arr = recientes[st].sort((a,b)=> a.iso < b.iso ? -1 : 1).slice(-30);
    ritmo[st] = arr.length ? arr.filter(x=>x.ok).length / arr.length : 1;
  });

  // 2) Lo que queda hasta el examen (hoy incluido): días de estudio del calendario; meses sin crear = estimación.
  const pEstudio = diasDesdeHoy ? estudioDesdeHoy/diasDesdeHoy : (diasTotal ? estudioTotal/diasTotal : 1);
  const restantes = {graves:0, mgraves:0, leves:0, ingles:0, psico:0};
  let diasEstudio = 0;
  const diasNaturales = Math.max(0, exam.daysLeft + 1);
  for(let i=0; i<diasNaturales; i++){
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const k = dt.getFullYear()+'-'+pad2(dt.getMonth()+1);
    const d = dt.getDate();
    const iso = k + '-' + pad2(d);
    let sEst;
    if(plan[k] && plan[k][d]) sEst = plan[k][d].status === 'ESTUDIO' ? 1 : 0;
    else sEst = pEstudio;
    if(!sEst) continue;
    diasEstudio += sEst;
    restantes[(d % 2 === 1) ? 'graves' : 'mgraves'] += sEst * pesoBloque(iso);
    restantes.leves += sEst;
    const dow = dt.getDay();
    if(planSemanalActivo(iso)){
      if(dow === 1 || dow === 3 || dow === 5) restantes.psico += sEst; else restantes.ingles += sEst;
    } else {
      restantes.ingles += sEst;
      if(dow === 1 || dow === 3) restantes.psico += sEst;
    }
  }

  // 3) Vueltas por área.
  const G = GRAVES_ORDER.length, M = MGRAVES_ORDER.length;
  const defs = [
    {id:'graves',  label:'Bloques graves (1-'+G+')',            lap:2*G},
    {id:'mgraves', label:'Bloques menos graves ('+(G+1)+'-'+(G+M)+')', lap:2*M},
    {id:'leves',   label:'Leves',                                lap:LEVES.length},
    {id:'ingles',  label:'Inglés',                               lap:INGLES_TOTAL},
    {id:'psico',   label:'Psicotécnicos',                        lap:PSICO_ITEMS.length}
  ];
  const objetivo = Number(state.settings && state.settings.objetivoVueltas) || 6;
  const areas = defs.map(df=>{
    const hechasV = hechas[df.id] / df.lap;
    const futurasV = restantes[df.id] * ritmo[df.id] / df.lap;
    const total = hechasV + futurasV;
    // Cuándo cierras la vuelta en curso, al ritmo actual (visitas por día natural).
    const visitasDia = diasNaturales > 0 ? (futurasV * df.lap) / diasNaturales : 0;
    const faltaVuelta = df.lap * (Math.floor(hechasV + 1e-9) + 1) - hechas[df.id];
    const diasCierre = visitasDia > 0 ? Math.ceil(faltaVuelta / visitasDia) : null;
    let cierre = null;
    if(diasCierre !== null){
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diasCierre);
      cierre = {n: Math.floor(hechasV + 1e-9) + 1, iso: dt.getFullYear()+'-'+pad2(dt.getMonth()+1)+'-'+pad2(dt.getDate()), despues: diasCierre > diasNaturales};
    }
    return {
      cierre, id: df.id, label: df.label, lap: df.lap,
      hechasV, futurasV, total, ritmo: ritmo[df.id],
      diasPorVuelta: futurasV > 0 ? diasNaturales / futurasV : null,
      faltan: Math.max(0, objetivo - total),
      factor: total > 0 ? objetivo / total : null
    };
  });
  return {exam, diasNaturales, diasEstudio, pEstudio, objetivo, areas, ritmo, adelantados: _adelStats};
}
/* ===================== REPASO DE FLOJOS =====================
   Dos listas para saber qué reforzar:
   · «Notas bajas»: temas (en inglés, cada test por separado) cuya ÚLTIMA nota está por debajo del umbral.
     Muestra la nota anterior (para ver si mejora o empeora), cuándo lo viste por última vez según tu
     calendario y cuándo te vuelve a tocar. Si te toca dentro de más de 21 días (o no hay fecha), sale
     marcado «adelántalo».
   · «Sin repasar»: temas que llevan N días o más sin tocarte y que no tienen una nota buena (≥ 70 %),
     o ni siquiera tienen nota.
   La «última vez» y la «próxima vez» salen del calendario (computePlan): cuenta cada día de estudio hasta
   hoy que no marcaste «NO completado»; la próxima, el primer día futuro que trae ese tema. */
function flojosAparicionesPlan(){
  const plan = computePlan();
  const hoy = hoyLocalISO();
  const ult = {}, prox = {};
  sortedMonthKeys().forEach(k=>{
    const md = plan[k] || {};
    Object.keys(md).map(Number).sort((a,b)=>a-b).forEach(d=>{
      const e = md[d];
      const esAd = (e.status === 'BAREMO' && e.adelanto);
      if(e.status !== 'ESTUDIO' && !esAd) return;
      const iso = k + '-' + pad2(d);
      const t = e.ticks || {};
      const items = [];
      if(esAd){
        const A = e.adelanto;
        if(A.bloque && !A.bloque.noHecho) A.bloque.temasDelDia.forEach(x=> items.push([x.key, 'bloque']));
        if(A.leve && !A.leve.noHecho) items.push([A.leve.info.key, 'leve']);
        if(A.ingles && !A.ingles.noHecho) items.push(['ingles-'+A.ingles.num, 'ingles']);
        if(A.psico && !A.psico.noHecho) items.push(['psico-'+A.psico.idx, 'psico']);
      } else {
        (e.temasDelDia || []).forEach(x=> items.push([x.key, 'bloque']));
        if(e.leveInfo) items.push([e.leveInfo.key, 'leve']);
        if(e.inglesNum) items.push(['ingles-'+e.inglesNum, 'ingles']);
        if(e.psico) items.push(['psico-'+e.psicoIdx, 'psico']);
      }
      items.forEach(([key, stream])=>{
        if(iso <= hoy){ if(!t[stream]) ult[key] = iso; }
        else if(!prox[key]) prox[key] = iso;
      });
    });
  });
  // Repasos extra de baremo: cuentan como «visto» ese día.
  const rpU = baremoRepasoUltimas(hoy);
  Object.keys(rpU).forEach(k=>{ if(!ult[k] || rpU[k] > ult[k]) ult[k] = rpU[k]; });
  return {ult, prox, hoy};
}
function fechaCortaEs(iso){ // «3 sep» (con el año si no es el actual)
  const [y,m,d] = iso.split('-').map(Number);
  return d+' '+MESES[m-1].slice(0,3).toLowerCase()+(y !== new Date().getFullYear() ? ' '+y : '');
}
function diasEntre(isoA, isoB){
  const [ya,ma,da] = isoA.split('-').map(Number), [yb,mb,db] = isoB.split('-').map(Number);
  return Math.round((new Date(yb,mb-1,db) - new Date(ya,ma-1,da)) / 86400000);
}
function computeFlojos(){
  const umbral = (Number(state.settings.flojosUmbral) || 60) / 100;
  const dias = Number(state.settings.flojosDias) || 30;
  const data = collectNotaData();
  const {ult, prox, hoy} = flojosAparicionesPlan();
  const info = key => ({
    ultima: ult[key] || null,
    hace: ult[key] ? diasEntre(ult[key], hoy) : null,
    proxima: prox[key] || null,
    enDias: prox[key] ? diasEntre(hoy, prox[key]) : null
  });
  const bajas = [];
  const conNotaBuenaOBaja = new Set(); // claves con alguna nota (para no repetirlas en «sin repasar» si son buenas)
  const todasLasClaves = [];
  const notasRep = baremoNotasRepasoPorKey(); // nota de un repaso extra de UN tema concreto: cuenta como un test más
  const procesa = (grupo, item)=>{
    // Unidades: en inglés, cada test (general / 1-4) por separado; en el resto, el tema entero.
    const unidades = {};
    item.seq.forEach(x=>{
      if(x.mode !== 'nota') return;
      const id = x.slot || '_';
      (unidades[id] = unidades[id] || []).push(x.nota);
    });
    let viaRepaso = false;
    const rn = (!esKeyIngles(item.key) && !esKeyOexam(item.key)) ? notasRep[item.key] : null;
    if(rn){
      const fr = baremoNotaAFraccion(rn.txt, item.max);
      if(fr !== null){
        // Si la última vuelta con test tiene fecha y es posterior al repaso, manda la vuelta.
        const ultN = item.seq.filter(x=> x.mode === 'nota').slice(-1)[0];
        if(!ultN || !ultN.fecha || rn.fecha >= ultN.fecha){
          (unidades['_'] = unidades['_'] || []).push(Math.round(fr * item.max * 10) / 10);
          viaRepaso = true;
        }
      }
    }
    Object.keys(unidades).forEach(id=>{
      const arr = unidades[id];
      const ultimaNota = arr[arr.length-1];
      const previa = arr.length > 1 ? arr[arr.length-2] : null;
      const pct = ultimaNota / item.max;
      if(pct >= 0.7) conNotaBuenaOBaja.add(item.key);
      if(pct < umbral){
        bajas.push(Object.assign({
          key: item.key, grupo, label: item.label + (id !== '_' ? ' · ' + slotEtiqueta(id) : ''),
          nota: ultimaNota, previa, max: item.max, pct, viaRepaso: viaRepaso && id === '_'
        }, info(item.key)));
      }
    });
  };
  Object.keys(data.porGrupo).forEach(grupo=>{
    data.porGrupo[grupo].forEach(item=>{ todasLasClaves.push(item); procesa(grupo, item); });
  });
  // Temas con nota de repaso extra pero sin ninguna vuelta con test todavía.
  Object.keys(notasRep).forEach(key=>{
    if(todasLasClaves.some(x=> x.key === key)) return;
    const meta = KEY_LABELS[key];
    if(!meta || esKeyIngles(key) || esKeyOexam(key)) return;
    const it = {key, label: meta.label, notas: [], seq: [], max: meta.max || GROUP_MAX_NOTA[meta.grupo] || 10};
    todasLasClaves.push(it); procesa(meta.grupo, it);
  });
  bajas.sort((a,b)=> a.pct - b.pct || (b.hace||0) - (a.hace||0));
  const yaEnBajas = new Set(bajas.map(b=>b.key));
  // «Sin repasar»: llevan ≥ N días sin tocarte y sin nota buena (o sin nota); no se repiten los que ya están en «bajas».
  const viejos = [];
  Object.keys(ult).forEach(key=>{
    const meta = KEY_LABELS[key];
    if(!meta) return;
    if(yaEnBajas.has(key) || conNotaBuenaOBaja.has(key)) return;
    const inf = info(key);
    if(inf.hace === null || inf.hace < dias) return;
    if(inf.enDias !== null && inf.enDias <= 7) return; // te toca ya mismo: no hace falta avisar
    const it = todasLasClaves.find(x=>x.key === key);
    const ultimaNota = it ? (it.notas.length ? it.notas[it.notas.length-1] : null) : null;
    viejos.push(Object.assign({key, grupo: meta.grupo, label: meta.label, max: meta.max, nota: ultimaNota}, inf));
  });
  viejos.sort((a,b)=> b.hace - a.hace);
  // «Fallados en simulacro»: vigentes hasta que repasas ese tema (repaso extra hecho, o fecha posterior al fallo).
  const fallos = baremoFallosVigentes().map(f=>{
    const meta = KEY_LABELS[f.key], ent = baremoEntradaDeKey(f.key);
    return Object.assign({
      key: f.key, grupo: meta ? meta.grupo : (ent ? ent.ref : 'Tema'), label: meta ? meta.label : (ent ? (ent.sub || ent.ref) : f.key),
      nota: null, max: (meta && meta.max) || 10, fechaFallo: f.fecha,
      extraTxt: 'fallado en simulacro'+(f.nombre ? ' «'+f.nombre+'»' : '')+' el '+fechaCortaEs(f.fecha)
    }, info(f.key));
  }).sort((a,b)=> a.fechaFallo < b.fechaFallo ? 1 : -1);
  return {umbral, dias, bajas, viejos, fallos};
}
function claveAEntradaTema(key){
  const mB = /^b(\d+)-/.exec(key);
  if(mB) return {tab:'temario', accordion:'bloques', block:Number(mB[1]), elId:'temarow-'+key};
  if(key.indexOf('leve-') === 0) return {tab:'temario', accordion:'leves', elId:'temarow-'+key};
  if(key.indexOf('ingles-') === 0) return {tab:'temario', accordion:'ingles', elId:'temarow-'+key};
  return {tab:'temario', accordion:'psico', elId:'temarow-'+key};
}
const flojosOpen = {flojos:false};
let _flojosVerTodo = false;
let _flojosFormFallos = false;
function renderFlojos(){
  const host = document.getElementById('flojosHost');
  if(!host) return;
  host.innerHTML = '';
  appendAccordionSection(host, 'flojos', flojosOpen, 'Repaso de flojos', (body)=>{
    const r = computeFlojos();
    // Controles
    const ctl = document.createElement('div'); ctl.className = 'flojos-ctl';
    const mkSel = (id, etiqueta, valores, actual, formato, onSet)=>{
      const lab = document.createElement('label'); lab.setAttribute('for', id); lab.textContent = etiqueta;
      const sel = document.createElement('select'); sel.id = id;
      valores.forEach(v=>{ const o = document.createElement('option'); o.value = String(v); o.textContent = formato(v); if(v === actual) o.selected = true; sel.appendChild(o); });
      sel.onchange = ()=>{ onSet(Number(sel.value)); scheduleSave(); renderFlojos(); };
      ctl.appendChild(lab); ctl.appendChild(sel);
    };
    mkSel('flojosUmbralSel', 'Nota baja: por debajo de', [40,50,60,70,80], Math.round(r.umbral*100), v=>v+' %', v=>{ state.settings.flojosUmbral = v; });
    mkSel('flojosDiasSel', 'Sin repasar desde hace', [15,30,45,60,90], r.dias, v=>v+' días', v=>{ state.settings.flojosDias = v; });
    body.appendChild(ctl);

    const LIM = 8;
    const fila = (x, viejo)=>{
      const div = document.createElement('div');
      const urgente = !viejo && (x.enDias === null || x.enDias > 21);
      div.className = 'flojo-item' + (viejo ? ' viejo' : '') + (urgente ? ' urgente' : '');
      const main = document.createElement('div'); main.className = 'flojo-main';
      const nom = document.createElement('div'); nom.className = 'flojo-nom';
      nom.textContent = x.grupo + ' · ' + x.label;
      const sub = document.createElement('div'); sub.className = 'flojo-sub';
      const partes = [];
      if(x.extraTxt) partes.push(x.extraTxt);
      if(x.viaRepaso) partes.push('última nota: de un repaso extra');
      if(x.previa !== null && x.previa !== undefined && !viejo){
        const dif = Math.round((x.nota - x.previa)*10)/10;
        partes.push('antes ' + x.previa + '/' + x.max + (dif > 0 ? ' · ▲ mejora' : dif < 0 ? ' · ▼ empeora' : ' · = igual'));
      }
      partes.push(x.ultima ? 'visto por última vez hace ' + x.hace + ' ' + (x.hace === 1 ? 'día' : 'días') + ' (' + fechaCortaEs(x.ultima) + ')' : 'aún no te ha tocado en el calendario');
      if(x.proxima) partes.push('te vuelve a tocar el ' + fechaCortaEs(x.proxima) + ' (en ' + x.enDias + ' ' + (x.enDias === 1 ? 'día' : 'días') + ')');
      else partes.push('sin fecha en tu calendario');
      sub.textContent = partes.join(' · ');
      main.appendChild(nom); main.appendChild(sub);
      if(urgente){
        const ad = document.createElement('div'); ad.className = 'flojo-sub flojo-adelanta';
        ad.textContent = '⚡ Adelántalo: ' + (x.enDias === null ? 'no tiene fecha próxima en tu calendario' : 'no te toca hasta dentro de ' + x.enDias + ' días');
        main.appendChild(ad);
      }
      div.appendChild(main);
      const nota = document.createElement('div'); nota.className = 'flojo-nota';
      if(x.fechaFallo){ nota.textContent = '❌ fallo'; nota.style.color = 'var(--red-text)'; }
      else if(x.nota !== null && x.nota !== undefined){
        nota.textContent = x.nota + '/' + x.max + ' (' + Math.round(x.nota / x.max * 100) + ' %)';
        nota.style.color = 'var(--red-text)';
      } else { nota.textContent = 'sin nota'; nota.style.color = 'var(--muted)'; }
      div.appendChild(nota);
      const go = document.createElement('button'); go.type = 'button'; go.className = 'btn small ghost'; go.textContent = 'Ir al tema →';
      go.onclick = ()=> goToSearchResult(claveAEntradaTema(x.key));
      div.appendChild(go);
      return div;
    };
    const lista = (titulo, arr, viejo, vacio)=>{
      const t = document.createElement('div'); t.className = 'flojos-titulo'; t.textContent = titulo + ' (' + arr.length + ')';
      body.appendChild(t);
      if(!arr.length){ body.appendChild(cicloIntro(vacio)); return; }
      (_flojosVerTodo ? arr : arr.slice(0, LIM)).forEach(x=> body.appendChild(fila(x, viejo)));
    };
    const regBtn = document.createElement('button'); regBtn.type = 'button'; regBtn.className = 'btn small ghost'; regBtn.style.margin = '8px 0';
    regBtn.textContent = _flojosFormFallos ? '▾ Fallos de simulacro' : '＋ Registrar fallos de un simulacro';
    regBtn.onclick = ()=>{ _flojosFormFallos = !_flojosFormFallos; renderFlojos(); };
    body.appendChild(regBtn);
    if(_flojosFormFallos) body.appendChild(buildFormFallosSimulacro(()=>{ renderFlojos(); }));
    if((r.fallos || []).length) lista('❌ Fallados en simulacro', r.fallos, false, '');
    lista('🔻 Notas bajas', r.bajas, false, 'Ningún tema tiene su última nota por debajo del ' + Math.round(r.umbral*100) + ' %. ¡Bien!');
    lista('⏳ Sin repasar hace tiempo', r.viejos, true, 'No hay temas sin nota buena que lleven ' + r.dias + ' días o más sin tocarte.');
    const total = Math.max(r.bajas.length, r.viejos.length, (r.fallos || []).length);
    if(total > LIM){
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn small ghost'; btn.style.marginTop = '6px';
      btn.textContent = _flojosVerTodo ? 'Ver solo los ' + LIM + ' primeros' : 'Ver todos';
      btn.onclick = ()=>{ _flojosVerTodo = !_flojosVerTodo; renderFlojos(); };
      body.appendChild(btn);
    }
    const nota = document.createElement('div'); nota.className = 'ritmo-nota';
    nota.textContent = 'Se basa en la última nota de test de cada tema (en inglés, de cada test por separado) y en las fechas de tu calendario. '
      + 'Las notas «No test», «No tiempo» y «Solo lectura» no cuentan como nota. Cambia los umbrales arriba para afinar la lista.';
    body.appendChild(nota);
  });
}

const ritmoOpen = {ritmo:false};
function renderRitmo(){
  const host = document.getElementById('ritmoHost');
  if(!host) return;
  host.innerHTML = '';
  appendAccordionSection(host, 'ritmo', ritmoOpen, 'Ritmo hasta el examen', (body)=>{
    const r = computeRitmoExamen();
    const exam = r.exam;
    if(exam.daysLeft < 0){
      body.appendChild(cicloIntro('La fecha del examen ('+exam.etiqueta+') ya pasó. Cámbiala en la tarjeta «Cuenta atrás» de arriba para ver tu ritmo.'));
      return;
    }
    const resumen = document.createElement('p'); resumen.className = 'ritmo-resumen';
    const lenta = r.areas.filter(a=>a.total > 0).sort((a,b)=>a.total-b.total)[0];
    resumen.innerHTML = 'Examen: <strong>'+exam.etiqueta+'</strong> · faltan <strong>'+exam.daysLeft+'</strong> días (≈ <strong>'+Math.round(r.diasEstudio)+'</strong> de estudio).'
      + (lenta ? ' Al ritmo actual, tu parte más lenta (<strong>'+lenta.label+'</strong>) llegará a <strong>'+fmtVueltas(lenta.total)+'</strong> vueltas completas.' : '');
    body.appendChild(resumen);
    if(r.adelantados){
      const A = r.adelantados;
      const par = [];
      if(A.bloques) par.push(A.bloques+(A.bloques===1 ? ' bloque' : ' bloques'));
      if(A.leves) par.push(A.leves+(A.leves===1 ? ' leve' : ' leves'));
      if(A.ingles) par.push(A.ingles+' de inglés');
      if(A.psico) par.push(A.psico+(A.psico===1 ? ' psicotécnico' : ' psicotécnicos'));
      if(A.iexam) par.push(A.iexam+(A.iexam===1 ? ' examen de inglés' : ' exámenes de inglés'));
      if(A.oexam) par.push(A.oexam+(A.oexam===1 ? ' examen de ortografía' : ' exámenes de ortografía'));
      if(par.length){
        const ad = document.createElement('p'); ad.className = 'ritmo-resumen';
        ad.innerHTML = '➕ <strong>Vas por delante del calendario:</strong> '+par.join(' · ')+' (adelantados en días de baremo y aún sin llegar a su turno).';
        body.appendChild(ad);
      }
    }

    const obj = document.createElement('div'); obj.className = 'ritmo-obj';
    const lbl = document.createElement('label'); lbl.textContent = 'Objetivo: vueltas completas antes del examen'; lbl.setAttribute('for', 'ritmoObjetivoSel');
    const sel = document.createElement('select'); sel.id = 'ritmoObjetivoSel';
    for(let n=1; n<=15; n++){
      const o = document.createElement('option'); o.value = String(n); o.textContent = String(n);
      if(n === r.objetivo) o.selected = true;
      sel.appendChild(o);
    }
    sel.onchange = ()=>{
      state.settings.objetivoVueltas = Number(sel.value);
      scheduleSave();
      renderRitmo();
    };
    obj.appendChild(lbl); obj.appendChild(sel);
    body.appendChild(obj);

    const wrap = document.createElement('div'); wrap.className = 'nota-table-wrap';
    const tbl = document.createElement('table'); tbl.className = 'nota-table';
    tbl.innerHTML = '<thead><tr><th>Parte</th><th>Vueltas hechas</th><th>Hasta el examen</th><th>Total al llegar</th><th>1 vuelta cada</th><th>Objetivo ('+r.objetivo+')</th></tr></thead>';
    const tb = document.createElement('tbody');
    r.areas.forEach(a=>{
      const tr = document.createElement('tr');
      const ok = a.total >= r.objetivo;
      const veredicto = ok
        ? '<span class="ritmo-ok">✓ Llegas · margen de '+fmtVueltas(a.total - r.objetivo)+'</span>'
        : '<span class="ritmo-warn">⚠ Te faltan '+fmtVueltas(a.faltan)+' vueltas'+(a.factor ? ' · ritmo ×'+fmtVueltas(a.factor) : '')+'</span>';
      const ritmoTxt = a.ritmo < 0.995 ? '<div style="font-size:11px;color:var(--muted);">completas el '+Math.round(a.ritmo*100)+' %</div>' : '';
      tr.innerHTML =
        '<td data-label="Parte"><strong>'+a.label+'</strong><div style="font-size:11px;color:var(--muted);">'+a.lap+' visitas por vuelta</div></td>'+
        '<td data-label="Vueltas hechas">'+fmtVueltas(a.hechasV)+'</td>'+
        '<td data-label="Hasta el examen">+'+fmtVueltas(a.futurasV)+ritmoTxt+'</td>'+
        '<td data-label="Total al llegar"><strong>'+fmtVueltas(a.total)+'</strong></td>'+
        '<td data-label="1 vuelta cada">'+(a.diasPorVuelta ? '≈ '+Math.round(a.diasPorVuelta)+' días' : '—')+(a.cierre ? '<div style="font-size:11px;color:var(--muted);">cierras la vuelta '+a.cierre.n+(a.cierre.despues ? ' después del examen' : ' ≈ '+fechaCortaEs(a.cierre.iso))+'</div>' : '')+'</td>'+
        '<td data-label="Objetivo">'+veredicto+'</td>';
      tb.appendChild(tr);
    });
    tbl.appendChild(tb); wrap.appendChild(tbl); body.appendChild(wrap);

    const nota = document.createElement('div'); nota.className = 'ritmo-nota';
    nota.textContent = 'Cómo se calcula: con las reglas de tu calendario. Cuenta como hecho todo día que no marcas «NO completado». '
      + 'Los meses que aún no has creado se estiman con tu proporción de días de estudio ('+Math.round(r.pEstudio*100)+' %). '
      + '«Ritmo ×1,4» significa que necesitarías ir un 40 % más rápido que ahora en esa parte. En «repaso final» (unificado) cada visita a un bloque cuenta doble.';
    body.appendChild(nota);
  });
}

function renderCiclo(){
  const host = document.getElementById('cicloHost');
  if(!host) return;
  host.innerHTML = '';

  const plan = computePlan();
  const keys = sortedMonthKeys();

  // Lista cronológica de todos los días de estudio, con su entrada completa del plan.
  const studyDays = [];
  keys.forEach(k=>{
    const md = plan[k] || {};
    const [y,m] = k.split('-').map(Number);
    Object.keys(md).map(Number).sort((a,b)=>a-b).forEach(d=>{
      const e = md[d];
      if(e.status === 'ESTUDIO') studyDays.push({dateMs:new Date(y,m-1,d).getTime(), e});
    });
  });

  /* ---------- BLOQUES ---------- */
  appendAccordionSection(host, 'bloques', cicloOpen, 'Vuelta completa por bloque', (body)=>{
    body.appendChild(cicloIntro('Una "vuelta completa" no es ver los dos colores de este bloque en concreto, sino dar la vuelta a toda su familia de bloques (graves o menos graves): empezando en este bloque en azul, pasando por el resto de la familia en azul, luego toda la familia en morado, hasta volver a tocar este mismo bloque otra vez en azul. En cada línea ves el día exacto en que terminaste esa vuelta (el último día que diste ese bloque en ese color antes de pasar al siguiente; si un día lo dejaste sin completar y se repitió, cuenta el día en que por fin lo terminaste) y, a la derecha, los días que pasaron desde la vuelta anterior. Las fechas en cursiva todavía no han llegado: son previstas según tu calendario real (con tus descansos y días de trabajo ya metidos). Debajo se muestra, por separado y por color, lo mismo para cada color de ese bloque (p.ej. bloque 7 azul → próxima vez bloque 7 azul).'));

    const blockAppearances = {};
    Object.keys(BLOCKS).forEach(b=>{ blockAppearances[b]=[]; });
    studyDays.forEach(({dateMs,e})=>{
      const arr = blockAppearances[e.bloque];
      // Colapsamos días consecutivos con el mismo color (repetidos por no completarse):
      // solo cuenta la fecha en la que realmente cambia de color, es decir, cuando se
      // completa esa vuelta.
      if(arr.length === 0 || arr[arr.length-1].color !== e.color){
        arr.push({dateMs, lastMs:dateMs, color:e.color});
      } else {
        arr[arr.length-1].lastMs = dateMs; // repetido por no completarse: el día de fin es el último
      }
    });
    // Una VUELTA COMPLETA no es "ver los dos colores de este bloque": es dar la vuelta a
    // toda la familia de bloques (graves o menos graves) — empezando en este bloque
    // en azul, pasando por el resto de la familia en azul, luego toda la familia en morado,
    // hasta volver a tocar ESTE MISMO bloque otra vez en azul. Eso equivale exactamente a
    // medir de "azul" a "siguiente azul" de este bloque (el mismo cálculo que ya hace el
    // desglose "Azul" de más abajo), así que anclamos ahí en vez de marcar la vuelta como
    // completa en cuanto aparecen los dos colores de este bloque en concreto (lo cual puede
    // ocurrir mucho antes de que la familia entera haya dado la vuelta). En modo repaso
    // final, cada aparición "unificada" ya cubre azul+morado en un solo día, así que cada
    // una es una vuelta completa por sí misma.
    function buildFullCycles(arr){
      const unificados = arr.filter(a=>a.color==='unificado');
      if(unificados.length){
        return unificados.map(a=>({completeMs:a.lastMs}));
      }
      // Anclamos en azul (el color con el que arranca cada bloque); si un bloque no
      // tuviera azul, usamos el único color que tenga.
      const anchorColor = arr.some(a=>a.color==='azul') ? 'azul' : 'morado';
      return arr.filter(a=>a.color===anchorColor).map(a=>({completeMs:a.lastMs}));
    }

    const blockGrid = document.createElement('div');
    blockGrid.className = 'ciclo-grid';
    blockGrid.style.gridTemplateColumns = 'repeat(auto-fill,minmax(290px,1fr))'; // que quepan fecha y días en una línea
    Object.keys(BLOCKS).map(Number).sort((a,b)=>a-b).forEach(num=>{
      const graves = BLOCKS[num].graves;
      const arr = blockAppearances[num];
      const cycles = buildFullCycles(arr);
      let bodyHtml;
      if(cycles.length < 1){
        bodyHtml = '<div class="ciclo-empty">Todavía sin datos: este bloque aún no aparece en tu calendario guardado.</div>';
      } else {
        const fechas = cycles.map(c=>c.completeMs);
        let html = '';
        if(fechas.length >= 2){
          const gaps = [];
          for(let i=1;i<fechas.length;i++) gaps.push(Math.round((fechas[i] - fechas[i-1])/86400000));
          const avg = gaps.reduce((a,b)=>a+b,0) / gaps.length;
          html += '<div class="ciclo-line">Media real: <strong>'+avg.toFixed(1)+' días</strong> · '+fechas.length+' vueltas completas registradas</div>';
        } else {
          html += '<div class="ciclo-line">1 vuelta registrada (hace falta otra para sacar la media)</div>';
        }
        html += '<div class="ciclo-gaps">'+cicloFilasHtml('Vuelta', fechas)+'</div>';

        // Desglose por color: día exacto en que se terminó cada pasada de ESE color y días desde la
        // anterior del mismo color (p.ej. bloque 7 azul -> próxima vez bloque 7 azul).
        const COLOR_LABEL = {azul:'Azul', morado:'Morado', unificado:'Unificado'};
        let colorHtml = '';
        ['azul','morado','unificado'].forEach(col=>{
          const list = arr.filter(a=>a.color===col);
          if(list.length < 1) return;
          const mss = list.map(a=>a.lastMs);
          const lbl = COLOR_LABEL[col];
          let titulo;
          if(mss.length >= 2){
            const cgaps = [];
            for(let i=1;i<mss.length;i++) cgaps.push(Math.round((mss[i] - mss[i-1])/86400000));
            const cavg = cgaps.reduce((a,b)=>a+b,0) / cgaps.length;
            titulo = 'media hasta volver a tocar '+lbl.toLowerCase()+': <strong>'+cavg.toFixed(1)+' días</strong>';
          } else {
            titulo = '1 pasada registrada';
          }
          colorHtml += '<div class="ciclo-color-block">'+
            '<div class="ciclo-color-title"><span class="colorpill '+col+'">'+col+'</span> '+titulo+'</div>'+
            '<div class="ciclo-gaps">'+cicloFilasHtml(lbl, mss)+'</div>'+
          '</div>';
        });
        if(colorHtml) html += '<div class="ciclo-color-section">'+colorHtml+'</div>';

        bodyHtml = html;
      }
      const card = document.createElement('div');
      card.className = 'ciclo-card';
      card.innerHTML = `
        <div class="ch-row">
          <div class="block-num ${graves?'':'mg'}">${num}</div>
          <div><h4>Bloque ${num}</h4><div class="kind">${graves?'Grave · días impares':'Menos grave · días pares'}</div></div>
        </div>
        ${bodyHtml}
      `;
      blockGrid.appendChild(card);
    });
    body.appendChild(blockGrid);
  });

  /* ---------- LEVES ---------- */
  appendAccordionSection(host, 'leves', cicloOpen, 'Vuelta completa por leve', (body)=>{
    body.appendChild(cicloIntro('Cada leve entra todos los días de estudio, así que una "vuelta" es simplemente el tiempo que tarda en volver a tocar ese mismo leve (ciclo de 17). Si un día no lo das por completado, ese mismo leve se repite al día siguiente de estudio y esa repetición no cuenta como una vuelta nueva. En cada línea ves el día exacto en que terminaste esa vuelta (si un día lo dejaste sin completar y se repitió, cuenta el día en que por fin lo terminaste) y, a la derecha, los días desde la vuelta anterior; las fechas en cursiva son previstas según tu calendario.'));

    const leveAppearances = LEVES.map(()=>[]);
    let lastLeveNum = null;
    studyDays.forEach(({dateMs,e})=>{
      if(e.leveNum !== lastLeveNum){
        leveAppearances[e.leveNum-1].push(dateMs);
      } else {
        const arr = leveAppearances[e.leveNum-1]; arr[arr.length-1] = dateMs; // repetido: cuenta el día en que se terminó
      }
      lastLeveNum = e.leveNum;
    });

    const leveGrid = document.createElement('div');
    leveGrid.className = 'ciclo-grid';
    leveGrid.style.gridTemplateColumns = 'repeat(auto-fill,minmax(290px,1fr))';
    LEVES.forEach((t,idx)=>{
      const nombre = t.type==='l39_l40' ? (t.l39+' / '+t.l40) : t.nombre;
      const temaNum = temaNumFromClase(t.clase);
      const card = document.createElement('div');
      card.className = 'ciclo-card';
      card.innerHTML = `
        <div class="ch-row">
          <div class="block-num">${idx+1}</div>
          <div><h4>LEVE Nº${idx+1}: ${nombre}</h4><div class="kind">${temaNum}</div></div>
        </div>
        ${simpleGapsBody(leveAppearances[idx])}
      `;
      leveGrid.appendChild(card);
    });
    body.appendChild(leveGrid);
  });

  /* ---------- INGLÉS ---------- */
  appendAccordionSection(host, 'ingles', cicloOpen, 'Vuelta completa por tema de Inglés', (body)=>{
    body.appendChild(cicloIntro('Igual que con los leves: el inglés entra cada día de estudio, así que la vuelta mide cuánto tarda en volver a tocar exactamente el mismo tema (ciclo de '+INGLES_TOTAL+'). En cada línea ves el día exacto en que terminaste esa vuelta (si un día lo dejaste sin completar y se repitió, cuenta el día en que por fin lo terminaste) y, a la derecha, los días desde la vuelta anterior; las fechas en cursiva son previstas según tu calendario.'));

    const inglesAppearances = Array.from({length:INGLES_TOTAL}, ()=>[]);
    let lastInglesNum = null;
    studyDays.forEach(({dateMs,e})=>{
      if(!e.inglesNum) return; // lunes/miércoles/viernes no hay temario de inglés
      if(e.inglesNum !== lastInglesNum){
        inglesAppearances[e.inglesNum-1].push(dateMs);
      } else {
        const arr = inglesAppearances[e.inglesNum-1]; arr[arr.length-1] = dateMs; // repetido: cuenta el día en que se terminó
      }
      lastInglesNum = e.inglesNum;
    });

    const inglesGrid = document.createElement('div');
    inglesGrid.className = 'ciclo-grid';
    inglesGrid.style.gridTemplateColumns = 'repeat(auto-fill,minmax(290px,1fr))';
    for(let i=1;i<=INGLES_TOTAL;i++){
      const card = document.createElement('div');
      card.className = 'ciclo-card';
      card.innerHTML = `
        <div class="ch-row">
          <div class="block-num">${i}</div>
          <div><h4>Inglés · Tema ${i}</h4></div>
        </div>
        ${simpleGapsBody(inglesAppearances[i-1])}
      `;
      inglesGrid.appendChild(card);
    }
    body.appendChild(inglesGrid);
  });

  /* ---------- PSICOTÉCNICOS ---------- */
  appendAccordionSection(host, 'psico', cicloOpen, 'Vuelta completa por psicotécnico', (body)=>{
    body.appendChild(cicloIntro('Los psicotécnicos solo entran lunes y miércoles de estudio (cuando no hay entreno), así que la vuelta se mide contando solo esos días, no el calendario completo (ciclo de '+PSICO_ITEMS.length+' exámenes por año y modelo). En cada línea ves el día exacto en que terminaste esa vuelta (si un día lo dejaste sin completar y se repitió, cuenta el día en que por fin lo terminaste) y, a la derecha, los días desde la vuelta anterior; las fechas en cursiva son previstas según tu calendario.'));

    const psicoAppearances = PSICO_ITEMS.map(()=>[]);
    let lastPsicoIdx = null;
    studyDays.forEach(({dateMs,e})=>{
      if(e.psicoIdx === undefined) return;
      if(e.psicoIdx !== lastPsicoIdx){
        psicoAppearances[e.psicoIdx].push(dateMs);
      } else {
        const arr = psicoAppearances[e.psicoIdx]; arr[arr.length-1] = dateMs; // repetido: cuenta el día en que se terminó
      }
      lastPsicoIdx = e.psicoIdx;
    });

    const psicoGrid = document.createElement('div');
    psicoGrid.className = 'ciclo-grid';
    psicoGrid.style.gridTemplateColumns = 'repeat(auto-fill,minmax(290px,1fr))';
    PSICO_ITEMS.forEach((name,idx)=>{
      const card = document.createElement('div');
      card.className = 'ciclo-card';
      card.innerHTML = `
        <div class="ch-row">
          <div class="block-num">${idx+1}</div>
          <div><h4>${name}</h4></div>
        </div>
        ${simpleGapsBody(psicoAppearances[idx])}
      `;
      psicoGrid.appendChild(card);
    });
    body.appendChild(psicoGrid);
  });
}
/* ===================== RENDER: SINCRONIZACIÓN ===================== */
function renderSyncBox(){
  const host = document.getElementById('syncBox');
  if(!host) return;
  const email = firebaseUser && firebaseUser.email ? firebaseUser.email : '';
  host.innerHTML = `
    <div style="font-family:var(--font-mono);font-size:12px;color:var(--amber-ink);text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px;">Sincronización</div>
    <div style="font-size:13px;">Tu planning es privado y está ligado a tu cuenta<strong>${email ? ' ('+email+')' : ''}</strong>.
    Para verlo en otro dispositivo (móvil, tablet, ordenador), simplemente abre la app e inicia sesión ahí con
    el mismo correo y contraseña: no hace falta ningún código ni enlace especial.</div>
  `;
}

/* "Limpiar caché de la app": borra SOLO la copia local de los archivos que guarda el service
   worker (HTML/CSS/JS/imágenes/fuentes) y fuerza a que se descarguen de cero. No toca
   localStorage, ni IndexedDB, ni nada de Firestore: tu planning, tus notas, tu PIN y el resto
   de tus datos quedan exactamente igual. Útil cuando la app se queda pillada en una versión
   vieja o algo no carga bien y "Actualizar ahora" del aviso de nueva versión no es suficiente. */
const clearCacheBtnEl = document.getElementById('clearCacheBtn');
if(clearCacheBtnEl){
  clearCacheBtnEl.onclick = async ()=>{
    if(!confirm('Esto va a borrar la copia local de los archivos de la app (no tus datos) y va a recargar la página. ¿Continuar?')) return;
    clearCacheBtnEl.disabled = true;
    const textoOriginal = clearCacheBtnEl.textContent;
    clearCacheBtnEl.textContent = 'Limpiando…';
    try{
      // Guarda lo pendiente antes de recargar, igual que hace "Actualizar ahora" (máximo 4 s de
      // espera, por si no hay conexión).
      clearTimeout(saveTimer);
      if(firebaseOk && accessCode){
        await Promise.race([doSave(), new Promise(r=> setTimeout(r, 4000))]);
      }
    }catch(err){ try{ console.error(err); }catch(e2){} }
    try{
      if('caches' in window){
        const nombres = await caches.keys();
        await Promise.all(nombres.map((n)=> caches.delete(n)));
      }
    }catch(err){ try{ console.error(err); }catch(e2){} }
    try{
      if('serviceWorker' in navigator){
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r)=> r.unregister()));
      }
    }catch(err){ try{ console.error(err); }catch(e2){} }
    location.reload();
  };
}

document.getElementById('resetBtn').onclick = ()=>{
  // Borrar todo es irreversible desde la app (aparte de las copias automáticas/manuales), así
  // que pedimos escribir una palabra exacta en vez de un simple aceptar/cancelar, para evitar
  // un borrado accidental por pulsar demasiado rápido.
  const val = prompt('Esto borrará TODOS los meses y notas guardados. Esta acción no se puede deshacer desde la app '+
    '(aunque puedes restaurar una copia automática o manual después, si tienes). Para confirmar, escribe BORRAR en mayúsculas:');
  if(val === null) return; // canceló
  if(val.trim() !== 'BORRAR'){ showToast('No se ha borrado nada (el texto no coincidía con BORRAR)'); return; }
  // El PIN de acceso (si lo tienes activado) se conserva a propósito: borrar los datos
  // no debería dejar el planning sin protección.
  const keepPin = state.settings ? state.settings.pinHash : null;
  state = { months:{}, notes:{}, ticks:{}, dayTicks:{}, ortoTests:{ortografia:[], gramatica:[]}, entrenosLog:[], marcas:{}, marcasHistory:{}, settings:{unifyFromDate:null, pinHash:keepPin}, clases:{conocimientos:{}, ingles:{}, psico:{}, ortoGram:[]}, claseCal:{}, clasesPendientes:[], notasPendientes:[], clasesSyncPendiente:[], simulacros:[], simulacrosPendientes:[], simulacroCal:{}, agenda:{}, agendaSeries:[], arrastreManual:{graves:[], mgraves:[], leves:[], ingles:[], psico:[], conocimientos:[]}, arrastreTestNotas:{} };
  currentMonthKey = null;
  try{ aplicarTemario(null); _ed.W = null; _ed.sucio = false; }catch(e){}
  invalidatePlan();
  scheduleSave();
  renderAll();
  showToast('Datos borrados');
};

/* ===================== TABS ===================== */
const tabsNavEl = document.getElementById('tabsNav');
const tabsMobileTriggerEl = document.getElementById('tabsMobileTrigger');
const tabsMobileTriggerLabelEl = document.getElementById('tabsMobileTriggerLabel');
function activateTab(tabName){
  const btn = document.querySelector('.tab-btn[data-tab="'+tabName+'"]');
  if(!btn) return;
  document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
  btn.classList.add('active');
  { const vv = document.getElementById('view-'+tabName); vv.classList.add('active'); vv.classList.remove('view-enter'); void vv.offsetWidth; vv.classList.add('view-enter'); setTimeout(()=> vv.classList.remove('view-enter'), 320); }
  if(typeof actualizarBarraInferior==='function') actualizarBarraInferior(tabName);
  if(typeof actualizarTituloPestana==='function') actualizarTituloPestana(tabName);
  if(tabsMobileTriggerLabelEl) tabsMobileTriggerLabelEl.textContent = btn.textContent;
  if(tabsNavEl) tabsNavEl.classList.remove('open');
  // Progreso solo se pintaba al cargar la app, así que las notas nuevas no aparecían hasta recargar.
  // Lo repintamos cada vez que se entra en la pestaña (ya visible, así los gráficos toman bien el ancho).
  if(tabName === 'editar' && typeof renderEditorTemario === 'function'){ renderEditorTemario(); }
  if(tabName === 'progreso' && typeof renderProgreso === 'function'){ renderProgreso(); if(typeof renderRitmo === 'function') renderRitmo(); if(typeof renderFlojos === 'function') renderFlojos(); }
  else if(typeof alEntrarEnPestana === 'function') alEntrarEnPestana(tabName);
}
document.querySelectorAll('.tab-btn').forEach(btn=>{
  btn.onclick = ()=> activateTab(btn.dataset.tab);
});
if(tabsMobileTriggerEl){
  tabsMobileTriggerEl.onclick = ()=>{
    const isOpen = tabsNavEl.classList.toggle('open');
    tabsMobileTriggerEl.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  };
  document.addEventListener('click', (e)=>{
    if(tabsNavEl.classList.contains('open') && !tabsNavEl.contains(e.target)){
      tabsNavEl.classList.remove('open');
      tabsMobileTriggerEl.setAttribute('aria-expanded','false');
    }
  });
}

/* ===================== BUSCADOR GLOBAL DE TEMAS ===================== */
// Índice plano de todo lo que se puede buscar: Bloques, Leves, Inglés y Psicotécnicos.
// Se reconstruye bajo demanda (es barato) para no tener que mantenerlo sincronizado
// con cambios en los datos.
function buildSearchIndex(){
  const idx = [];
  Object.keys(BLOCKS).map(Number).sort((a,b)=>a-b).forEach(num=>{
    BLOCKS[num].temas.forEach((t,i)=>{
      if(t.type==='armas_explosivos'){
        [['armas', t.armas, 'armas'], ['explosivos', t.explosivos, 'explosivos']].forEach(([sub,label])=>{
          idx.push({
            text: (t.clase||'')+' '+label, display: label,
            meta: 'Bloque '+num+(t.clase?' · '+t.clase:''),
            tab:'temario', accordion:'bloques', block:num, elId:'temarow-b'+num+'-'+i+'-'+sub
          });
        });
        return;
      }
      idx.push({
        text: (t.clase||'')+' '+t.nombre, display: t.nombre,
        meta: 'Bloque '+num+(t.clase?' · '+t.clase:''),
        tab:'temario', accordion:'bloques', block:num, elId:'temarow-b'+num+'-'+i
      });
    });
  });
  LEVES.forEach((t,i)=>{
    if(t.type==='l39_l40'){
      [['l39', t.l39], ['l40', t.l40]].forEach(([sub,label])=>{
        idx.push({
          text: 'leve '+(i+1)+' '+(t.clase||'')+' '+label, display: label,
          meta: 'Leve Nº'+(i+1)+(t.clase?' · '+t.clase:''),
          tab:'temario', accordion:'leves', elId:'temarow-leve-'+i+'-'+sub
        });
      });
      return;
    }
    idx.push({
      text: 'leve '+(i+1)+' '+(t.clase||'')+' '+t.nombre, display: t.nombre,
      meta: 'Leve Nº'+(i+1)+(t.clase?' · '+t.clase:''),
      tab:'temario', accordion:'leves', elId:'temarow-leve-'+i
    });
  });
  for(let i=1;i<=INGLES_TOTAL;i++){
    idx.push({
      text: 'ingles tema '+i, display: 'Tema '+i, meta: 'Inglés',
      tab:'temario', accordion:'ingles', elId:'temarow-ingles-'+i
    });
  }
  PSICO_ITEMS.forEach((name,i)=>{
    idx.push({
      text: name, display: name, meta: 'Psicotécnicos',
      tab:'temario', accordion:'psico', elId:'temarow-psico-'+i
    });
  });
  return idx;
}
function normalizeSearch(s){
  return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
}
function goToSearchResult(entry){
  activateTab(entry.tab);
  temarioOpen[entry.accordion] = true;
  const section = document.getElementById('temario-section-'+entry.accordion);
  if(section){
    section.classList.add('open');
    const chev = section.querySelector(':scope > .temario-section-head .chev');
    if(chev) chev.textContent = '▴';
  }
  if(entry.block){
    const card = document.getElementById('blockcard-'+entry.block);
    if(card){
      const bbody = card.querySelector('.block-body');
      const chev = card.querySelector('.chev');
      if(bbody) bbody.classList.add('open');
      if(chev) chev.textContent = '▴';
      _bloquesAbiertos.add(Number(entry.block));
    }
  }
  setTimeout(()=>{
    const el = document.getElementById(entry.elId);
    if(el){
      el.scrollIntoView({behavior:'smooth', block:'center'});
      el.classList.remove('temarow-flash');
      void el.offsetWidth; // reinicia la animación si ya se había lanzado antes
      el.classList.add('temarow-flash');
    }
  }, 60);
}
(function setupGlobalSearch(){
  const input = document.getElementById('globalSearchInput');
  const resultsEl = document.getElementById('globalSearchResults');
  const wrap = document.getElementById('globalSearchWrap');
  if(!input || !resultsEl) return;
  let lastResults = [];
  function renderResults(query){
    const q = normalizeSearch(query).trim();
    if(!q){ resultsEl.classList.remove('open'); resultsEl.innerHTML=''; return; }
    const idx = buildSearchIndex();
    const terms = q.split(/\s+/).filter(Boolean);
    lastResults = idx.filter(e=>{
      const hay = normalizeSearch(e.text+' '+e.meta);
      return terms.every(t=>hay.includes(t));
    }).slice(0, 25);
    if(!lastResults.length){
      resultsEl.innerHTML = '<div class="gsr-empty">Sin resultados para "'+query.replace(/</g,'&lt;')+'"</div>';
    } else {
      resultsEl.innerHTML = lastResults.map((e,i)=>
        '<div class="gsr-item" data-i="'+i+'">'+
          '<div class="gsr-name">'+e.display.replace(/</g,'&lt;')+'</div>'+
          '<div class="gsr-meta">'+e.meta.replace(/</g,'&lt;')+'</div>'+
        '</div>'
      ).join('');
    }
    resultsEl.classList.add('open');
  }
  input.addEventListener('input', ()=> renderResults(input.value));
  input.addEventListener('focus', ()=>{ if(input.value.trim()) renderResults(input.value); });
  resultsEl.addEventListener('click', (e)=>{
    const item = e.target.closest('.gsr-item');
    if(!item) return;
    const entry = lastResults[Number(item.dataset.i)];
    if(!entry) return;
    goToSearchResult(entry);
    resultsEl.classList.remove('open');
    input.value = '';
  });
  document.addEventListener('click', (e)=>{
    if(wrap && !wrap.contains(e.target)) resultsEl.classList.remove('open');
  });
  input.addEventListener('keydown', (e)=>{
    if(e.key==='Escape'){ resultsEl.classList.remove('open'); input.blur(); }
  });
})();

/* ===================== CALENDARIO PERSONAL =====================
   Quinto calendario de la pestaña Calendario: una agenda aparte, solo de notas/tareas, sin
   relación con el plan de estudio. Cada tarea lleva título, hora de inicio (opcional) y
   duración (opcional), como un calendario convencional.
   Datos: state.agenda = { "YYYY-MM-DD": [ {id, t, h, d, u, v, ok}, … ] }
     t  = título · h = hora "HH:MM" ("" = sin hora) · d = duración en minutos (0 = sin duración)
     u = ubicación (texto libre) · v = minutos de trayecto (0 = sin trayecto; hora de salida = h − v)
     ok = marcada como hecha
   Es independiente de los meses de estudio: puedes navegar a cualquier mes sin crearlo antes.
   El calendario «Todo incluido» solo muestra un recordatorio con el nº de tareas del día. */
let agendaMonthKey = hoyLocalISO().slice(0,7);
let agendaViewMode = 'grid';
try{
  agendaViewMode = localStorage.getItem('agendaViewMode') || (window.matchMedia('(max-width:640px)').matches ? 'list' : 'grid');
}catch(e){
  agendaViewMode = (window.matchMedia && window.matchMedia('(max-width:640px)').matches) ? 'list' : 'grid';
}
const AGENDA_DURACIONES = [[0,'Sin duración'],[15,'15 min'],[30,'30 min'],[45,'45 min'],[60,'1 h'],[90,'1 h 30 min'],[120,'2 h'],[180,'3 h'],[240,'4 h']];
const AGENDA_TRAYECTOS = [[0,'Sin trayecto'],[5,'5 min'],[10,'10 min'],[15,'15 min'],[20,'20 min'],[30,'30 min'],[45,'45 min'],[60,'1 h'],[90,'1 h 30 min'],[120,'2 h']];
const AGENDA_PX_HORA = 44;   // alto de una hora en la línea horaria del día

function agendaNuevoId(){ return 'a'+Date.now().toString(36)+Math.random().toString(36).slice(2,7); }
function agendaData(){
  if(!state.agenda || typeof state.agenda !== 'object' || Array.isArray(state.agenda)) state.agenda = {};
  return state.agenda;
}
function agendaSeriesData(){
  if(!Array.isArray(state.agendaSeries)) state.agendaSeries = [];
  return state.agendaSeries;
}
function agendaSerieDe(id){ return agendaSeriesData().find(s=> s.id === id) || null; }
function agendaDow(fecha){ const [y,m,d] = fecha.split('-').map(Number); return new Date(y, m-1, d).getDay(); }
function agendaFechaMas(fecha, dias){ const [y,m,d] = fecha.split('-').map(Number); return fechaLocalISO(new Date(y, m-1, d+dias)); }
// ¿Cae una ocurrencia de la serie ese día? (dentro del rango, día de la semana elegido y no quitada)
function agendaSerieOcurre(s, fecha){
  return fecha >= s.desde && (!s.hasta || fecha <= s.hasta) && s.dias.indexOf(agendaDow(fecha)) >= 0 && !s.excl[fecha];
}
// Tareas sueltas guardadas ese día (sin las repeticiones).
function agendaDiaPropios(fecha){ const l = agendaData()[fecha]; return Array.isArray(l) ? l : []; }
// Todo lo del día: tareas sueltas + ocurrencias de las series semanales (con serie:id).
function agendaDia(fecha){
  const out = agendaDiaPropios(fecha).slice();
  agendaSeriesData().forEach(s=>{
    if(agendaSerieOcurre(s, fecha)){
      out.push({id: s.id+'@'+fecha, serie: s.id, t: s.t, h: s.h, d: s.d, u: s.u, v: s.v, ok: !!s.ok[fecha]});
    }
  });
  return out;
}
const AGENDA_DIAS_ORDEN = [1,2,3,4,5,6,0];                       // lunes primero (getDay: 0 = domingo)
const AGENDA_DIA_LETRA = {1:'L', 2:'M', 3:'X', 4:'J', 5:'V', 6:'S', 0:'D'};
function agendaNombreDia(j){ return DOW[j === 0 ? 6 : j-1]; }
function agendaFechaLarga(f){ const [y,m,d] = f.split('-').map(Number); return d+' de '+MESES[m-1].toLowerCase()+' de '+y; }
function agendaRepeticionTexto(s){
  const orden = AGENDA_DIAS_ORDEN.filter(j=> s.dias.indexOf(j) >= 0);
  if(!orden.length) return '';
  let txt;
  if(orden.length === 7) txt = 'Todos los días';
  else {
    const n = orden.map(j=> agendaNombreDia(j).toLowerCase());
    txt = 'Cada '+(n.length > 1 ? n.slice(0,-1).join(', ')+' y '+n[n.length-1] : n[0]);
  }
  if(s.hasta) txt += ' hasta el '+agendaFechaLarga(s.hasta);
  return txt;
}
function agendaCrearSerie(base, desde, dias, hasta){
  return {id: agendaNuevoId(), t: base.t, h: base.h, d: base.d, u: base.u, v: base.v,
          dias: dias.slice().sort((x,y)=> x-y), desde, hasta: hasta || '', excl: {}, ok: {}};
}
function agendaLimpiarSerieDesde(s, fecha){
  ['excl','ok'].forEach(k=>{ Object.keys(s[k]).forEach(f=>{ if(f >= fecha) delete s[k][f]; }); });
}
// Marcar hecha / no hecha una tarea suelta o una ocurrencia concreta de una serie.
function agendaSetOk(ev, fecha, ok){
  if(ev.serie){
    const s = agendaSerieDe(ev.serie);
    if(s){ if(ok) s.ok[fecha] = true; else delete s.ok[fecha]; }
    return;
  }
  const l = agendaDiaPropios(fecha).slice();
  const i = l.findIndex(e=> e.id === ev.id);
  if(i >= 0){ l[i] = Object.assign({}, l[i], {ok: !!ok}); agendaGuardarDia(fecha, l); }
}
// Borrar. alcance (solo para series): 'solo' = este día · 'siguientes' = este y los siguientes · 'toda' = toda la serie.
function agendaBorrarEv(ev, fecha, alcance){
  if(!ev.serie){ agendaGuardarDia(fecha, agendaDiaPropios(fecha).filter(e=> e.id !== ev.id)); return; }
  const s = agendaSerieDe(ev.serie);
  if(!s) return;
  if(alcance === 'solo'){ s.excl[fecha] = true; delete s.ok[fecha]; }
  else if(alcance === 'siguientes' && fecha > s.desde){ s.hasta = agendaFechaMas(fecha, -1); agendaLimpiarSerieDesde(s, fecha); }
  else { state.agendaSeries = agendaSeriesData().filter(x=> x !== s); }   // 'toda', o 'siguientes' desde el primer día
}
function agendaHoraAMin(h){
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(h||'').trim());
  if(!m) return null;
  const hh = +m[1], mm = +m[2];
  return (hh < 24 && mm < 60) ? hh*60+mm : null;
}
function agendaMinAHora(v){ v = ((v % 1440) + 1440) % 1440; return pad2(Math.floor(v/60))+':'+pad2(v%60); }
function agendaFmtDur(min){
  if(!(min > 0)) return '';
  const h = Math.floor(min/60), r = min % 60;
  if(!h) return r+' min';
  return r ? h+' h '+r+' min' : h+' h';
}
// "09:30–10:30" · "09:30" · "1 h" (sin hora pero con duración) · "" (nada)
function agendaRango(ev){
  const s = agendaHoraAMin(ev.h);
  if(s === null) return '';
  return ev.d > 0 ? agendaMinAHora(s)+'–'+agendaMinAHora(s+ev.d) : agendaMinAHora(s);
}
// Hora de salida en minutos desde las 00:00 (puede ser negativa = día anterior), o null si no aplica.
function agendaSalidaMin(ev){
  const s = agendaHoraAMin(ev.h);
  return (s !== null && ev.v > 0) ? s - ev.v : null;
}
function agendaSalidaTexto(ev){
  const sal = agendaSalidaMin(ev);
  if(sal === null) return '';
  return agendaMinAHora(sal)+(sal < 0 ? ' (día anterior)' : '');
}
function agendaMapsUrl(ubic){ return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(ubic); }
// Línea con 📍 ubicación (enlace a Maps) y 🚶 hora de salida; null si la tarea no tiene ninguna de las dos.
function agendaMetaNodo(ev){
  const sal = agendaSalidaTexto(ev);
  const serie = ev.serie ? agendaSerieDe(ev.serie) : null;
  if(!ev.u && !sal && !serie) return null;
  const meta = document.createElement('div'); meta.className = 'ag-row-meta';
  if(ev.u){
    const a = document.createElement('a'); a.className = 'ag-loc'; a.href = agendaMapsUrl(ev.u);
    a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = 'Abrir en Google Maps';
    a.textContent = '📍 '+ev.u;
    meta.appendChild(a);
  }
  if(sal){
    const s = document.createElement('span'); s.className = 'ag-salida';
    s.textContent = '🚶 Sal a las '+sal+' · '+agendaFmtDur(ev.v)+' de trayecto';
    meta.appendChild(s);
  }
  if(serie){
    const r = document.createElement('span'); r.className = 'ag-rep';
    r.textContent = '🔁 '+agendaRepeticionTexto(serie);
    meta.appendChild(r);
  }
  return meta;
}
function agendaTituloNodo(ev){
  const main = document.createElement('div'); main.className = 'ag-row-main';
  const t = document.createElement('div'); t.className = 'ag-row-t'; t.textContent = ev.t || '(sin título)';
  main.appendChild(t);
  const meta = agendaMetaNodo(ev); if(meta) main.appendChild(meta);
  return main;
}
// Primero las tareas sin hora, luego por hora de inicio.
function agendaOrdenar(lista){
  return lista.slice().sort((a,b)=>{
    const ha = agendaHoraAMin(a.h), hb = agendaHoraAMin(b.h);
    if(ha === null && hb === null) return 0;
    if(ha === null) return -1;
    if(hb === null) return 1;
    return ha - hb;
  });
}
function agendaLimpiarLista(l){
  if(!Array.isArray(l)) return [];
  return l.filter(e=> e && typeof e === 'object').map(e=>{
    const s = agendaHoraAMin(e.h);
    return {
      id: String(e.id || agendaNuevoId()),
      t: String(e.t == null ? '' : e.t).slice(0,200),
      h: s === null ? '' : agendaMinAHora(s),
      d: (s !== null && Number(e.d) > 0) ? Math.min(Math.round(Number(e.d)), 1440) : 0,
      u: String(e.u == null ? '' : e.u).slice(0,200),
      v: (s !== null && Number(e.v) > 0) ? Math.min(Math.round(Number(e.v)), 1440) : 0,
      ok: !!e.ok
    };
  });
}
// La llama normalizeState(): deja state.agenda siempre bien formado (datos antiguos o importados).
function normalizarAgenda(){
  const a = agendaData();
  Object.keys(a).forEach(f=>{
    const limpia = /^\d{4}-\d{2}-\d{2}$/.test(f) ? agendaLimpiarLista(a[f]) : [];
    if(limpia.length) a[f] = limpia; else delete a[f];
  });
  normalizarAgendaSeries();
}
function normalizarAgendaSeries(){
  if(!Array.isArray(state.agendaSeries)) state.agendaSeries = [];
  const esFecha = x=> /^\d{4}-\d{2}-\d{2}$/.test(String(x || ''));
  const mapa = o=>{
    const r = {};
    if(o && typeof o === 'object' && !Array.isArray(o)) Object.keys(o).forEach(k=>{ if(esFecha(k) && o[k]) r[k] = true; });
    return r;
  };
  state.agendaSeries = state.agendaSeries.filter(s=> s && typeof s === 'object').map(s=>{
    const b = agendaLimpiarLista([{id: s.id, t: s.t, h: s.h, d: s.d, u: s.u, v: s.v}])[0];
    const dias = Array.isArray(s.dias) ? Array.from(new Set(s.dias.map(Number).filter(n=> Number.isInteger(n) && n >= 0 && n <= 6))) : [];
    return {id: b.id, t: b.t, h: b.h, d: b.d, u: b.u, v: b.v, dias: dias.sort((x,y)=> x-y),
            desde: esFecha(s.desde) ? s.desde : '', hasta: esFecha(s.hasta) ? s.hasta : '', excl: mapa(s.excl), ok: mapa(s.ok)};
  }).filter(s=> s.dias.length && s.desde);
}
function agendaGuardarDia(fecha, lista){
  const a = agendaData();
  if(lista.length) a[fecha] = lista; else delete a[fecha];
}
function agendaCambiado(){
  scheduleSave();
  try{ renderPersonalCalMonthBar(); renderPersonalCalendar(); }catch(e){ console.error(e); }
  try{ renderTodoCalendar(); }catch(e){ console.error(e); }
}

/* ---- Barra de mes ---- */
function agendaMoverMes(delta){
  const [y,m] = agendaMonthKey.split('-').map(Number);
  const dt = new Date(y, m-1+delta, 1);
  agendaMonthKey = dt.getFullYear()+'-'+pad2(dt.getMonth()+1);
  renderPersonalCalMonthBar();
  renderPersonalCalendar();
}
function renderPersonalCalMonthBar(){
  const bar = document.getElementById('personalCalMonthBar');
  if(!bar) return;
  bar.innerHTML = '';
  const [y,m] = agendaMonthKey.split('-').map(Number);
  const controls = document.createElement('div'); controls.className = 'month-controls';
  const prev = document.createElement('button'); prev.type='button'; prev.className='icon-btn'; prev.textContent='‹';
  prev.setAttribute('aria-label','Mes anterior'); prev.title='Mes anterior';
  prev.onclick = ()=> agendaMoverMes(-1);
  const label = document.createElement('span'); label.className='ag-month-label'; label.setAttribute('aria-live','polite');
  label.textContent = MESES[m-1]+' '+y;
  const next = document.createElement('button'); next.type='button'; next.className='icon-btn'; next.textContent='›';
  next.setAttribute('aria-label','Mes siguiente'); next.title='Mes siguiente';
  next.onclick = ()=> agendaMoverMes(1);
  controls.appendChild(prev); controls.appendChild(label); controls.appendChild(next);
  bar.appendChild(controls);

  const acciones = document.createElement('div'); acciones.className='ag-bar-actions';
  const info = document.createElement('span'); info.className='ag-bar-info';
  let total = 0, pend = 0;
  const nDiasMes = daysInMonth(y, m);
  for(let dd=1; dd<=nDiasMes; dd++){
    agendaDia(agendaMonthKey+'-'+pad2(dd)).forEach(e=>{ total++; if(!e.ok) pend++; });
  }
  info.textContent = total ? (total+(total===1?' tarea':' tareas')+' · '+pend+(pend===1?' pendiente':' pendientes')) : 'Sin tareas este mes';
  acciones.appendChild(info);
  const hoyBtn = document.createElement('button'); hoyBtn.type='button'; hoyBtn.className='btn ghost small'; hoyBtn.textContent='Hoy';
  hoyBtn.onclick = ()=>{ agendaMonthKey = hoyLocalISO().slice(0,7); renderPersonalCalMonthBar(); renderPersonalCalendar(); };
  acciones.appendChild(hoyBtn);
  const nueva = document.createElement('button'); nueva.type='button'; nueva.className='btn small'; nueva.textContent='＋ Apuntar tarea';
  nueva.onclick = ()=> openAgendaDayModal(hoyLocalISO());
  acciones.appendChild(nueva);
  bar.appendChild(acciones);
}

/* ---- Rejilla y lista del mes ---- */
function renderPersonalCalendar(){
  if(agendaViewMode === 'list') renderPersonalCalList();
  else renderPersonalCalGrid();
}
function agendaChip(ev, completo){
  const chip = document.createElement('div');
  chip.className = 'ag-chip'+(ev.ok ? ' done' : '');
  const rango = completo ? agendaRango(ev) : (ev.h || '');
  if(rango){
    const h = document.createElement('span'); h.className='ag-chip-h'; h.textContent = rango;
    chip.appendChild(h);
  } else if(completo && ev.d > 0){
    const h = document.createElement('span'); h.className='ag-chip-h'; h.textContent = agendaFmtDur(ev.d);
    chip.appendChild(h);
  }
  const t = document.createElement('span'); t.className='ag-chip-t'; t.textContent = ev.t || '(sin título)';
  chip.appendChild(t);
  if(completo && agendaSalidaMin(ev) !== null){
    const s = document.createElement('span'); s.className='ag-chip-s'; s.textContent = '🚶 sal '+agendaSalidaTexto(ev);
    chip.appendChild(s);
  }
  return chip;
}
function agendaCountBadge(lista){
  if(!lista.length) return null;
  const pend = lista.filter(e=> !e.ok).length;
  const b = document.createElement('span');
  b.className = 'day-status-badge '+(pend ? 'pending' : 'complete');
  b.textContent = pend ? String(pend) : '✓';
  b.title = pend ? (pend+(pend===1?' tarea pendiente':' tareas pendientes')) : 'Todo hecho';
  return b;
}
function renderPersonalCalGrid(){
  const host = document.getElementById('personalCalHost');
  if(!host) return;
  host.innerHTML = '';
  const [y,m] = agendaMonthKey.split('-').map(Number);
  const nDays = daysInMonth(y,m);
  const hoy = hoyLocalISO();
  const grid = document.createElement('div'); grid.className = 'cal-grid personal-grid';
  DOW.forEach(n=>{ const c = document.createElement('div'); c.className='cal-dow'; c.textContent = n.slice(0,3); grid.appendChild(c); });
  const firstDow = new Date(y, m-1, 1).getDay();
  const blanks = (firstDow === 0) ? 6 : firstDow - 1;
  for(let i=0;i<blanks;i++){ const b = document.createElement('div'); b.className='cal-cell blank'; grid.appendChild(b); }
  for(let d=1; d<=nDays; d++){
    const fecha = agendaMonthKey+'-'+pad2(d);
    const lista = agendaOrdenar(agendaDia(fecha));
    const cell = document.createElement('div'); cell.className = 'cal-cell personal-cell';
    if(fecha === hoy){ cell.classList.add('today'); cell.id = 'todayPersonalCell'; }
    const jsDow = new Date(y, m-1, d).getDay();
    const numRow = document.createElement('div'); numRow.className='cal-daynum';
    const left = document.createElement('span'); left.className='cal-daynum-left';
    const dn = document.createElement('span'); dn.textContent = d; left.appendChild(dn);
    const badge = agendaCountBadge(lista); if(badge) left.appendChild(badge);
    numRow.appendChild(left);
    const wd = document.createElement('span'); wd.className='wd'; wd.textContent = DOW_SHORT[(jsDow===0?6:jsDow-1)];
    numRow.appendChild(wd);
    cell.appendChild(numRow);
    const MAX = 3;
    lista.slice(0, MAX).forEach(ev=> cell.appendChild(agendaChip(ev, false)));
    if(lista.length > MAX){
      const mas = document.createElement('div'); mas.className='ag-more'; mas.textContent = '+'+(lista.length-MAX)+' más';
      cell.appendChild(mas);
    }
    cell.style.cursor = 'pointer';
    cell.setAttribute('aria-label', d+' de '+MESES[m-1]+': '+(lista.length ? lista.length+(lista.length===1?' tarea':' tareas') : 'sin tareas'));
    hacerCeldaAccesible(cell, ()=> openAgendaDayModal(fecha));
    grid.appendChild(cell);
  }
  host.appendChild(grid);
}
function renderPersonalCalList(){
  const host = document.getElementById('personalCalHost');
  if(!host) return;
  host.innerHTML = '';
  const [y,m] = agendaMonthKey.split('-').map(Number);
  const nDays = daysInMonth(y,m);
  const hoy = hoyLocalISO();
  const list = document.createElement('div'); list.className = 'cal-list';
  for(let d=1; d<=nDays; d++){
    const fecha = agendaMonthKey+'-'+pad2(d);
    const lista = agendaOrdenar(agendaDia(fecha));
    const jsDow = new Date(y, m-1, d).getDay();
    const item = document.createElement('div'); item.className = 'cal-list-item personal-list-item';
    if(fecha === hoy){ item.classList.add('today'); item.id = 'todayPersonalListItem'; }
    const head = document.createElement('div'); head.className='cal-list-head';
    const dateWrap = document.createElement('div'); dateWrap.className='cal-list-date';
    const num = document.createElement('span'); num.className='cal-list-daynum'; num.textContent = d;
    const wd = document.createElement('span'); wd.className='cal-list-wd'; wd.textContent = DOW[(jsDow===0?6:jsDow-1)];
    dateWrap.appendChild(num); dateWrap.appendChild(wd);
    head.appendChild(dateWrap);
    const right = document.createElement('div'); right.className='cal-list-head-right';
    const badge = agendaCountBadge(lista); if(badge) right.appendChild(badge);
    head.appendChild(right);
    item.appendChild(head);
    if(lista.length){
      const box = document.createElement('div'); box.className='ag-chips-list';
      lista.forEach(ev=> box.appendChild(agendaChip(ev, true)));
      item.appendChild(box);
    } else {
      const vacio = document.createElement('div'); vacio.className='ag-empty-day'; vacio.textContent = 'Sin tareas';
      item.appendChild(vacio);
    }
    item.style.cursor = 'pointer';
    hacerCeldaAccesible(item, ()=> openAgendaDayModal(fecha));
    list.appendChild(item);
  }
  host.appendChild(list);
}

/* ---- Línea horaria del día (como un calendario convencional) ---- */
function buildAgendaTimeline(lista, fecha, onEditar){
  const conHora = lista.filter(e=> agendaHoraAMin(e.h) !== null);
  if(!conHora.length) return null;
  const items = conHora.map(e=>{
    const s = agendaHoraAMin(e.h);
    const trip = Math.min(e.v || 0, s);   // el trayecto no cruza la medianoche en el dibujo
    return {e, start:s, trip, s: s - trip, en: Math.min(s + Math.max(e.d || 0, 30), 1440), col:0, cols:1};
  });
  const minS = Math.min.apply(null, items.map(i=> i.s));
  const maxE = Math.max.apply(null, items.map(i=> i.en));
  const h0 = Math.max(0, Math.min(7, Math.floor(minS/60)));
  const h1 = Math.min(24, Math.max(20, Math.ceil(maxE/60)));

  // Tareas que se solapan: se reparten en columnas lado a lado.
  items.sort((a,b)=> a.s - b.s || b.en - a.en);
  let grupo = [], finGrupo = -1; const finCol = [];
  const cerrar = ()=>{ const n = Math.max.apply(null, grupo.map(i=> i.col)) + 1; grupo.forEach(i=>{ i.cols = n; }); grupo = []; };
  items.forEach(it=>{
    if(grupo.length && it.s >= finGrupo){ cerrar(); finCol.length = 0; finGrupo = -1; }
    let c = finCol.findIndex(f=> f <= it.s);
    if(c < 0){ c = finCol.length; finCol.push(it.en); } else finCol[c] = it.en;
    it.col = c; grupo.push(it); finGrupo = Math.max(finGrupo, it.en);
  });
  if(grupo.length) cerrar();

  const wrap = document.createElement('div'); wrap.className = 'ag-tl';
  wrap.style.height = ((h1 - h0) * AGENDA_PX_HORA)+'px';
  for(let h=h0; h<=h1; h++){
    const line = document.createElement('div'); line.className='ag-tl-hour';
    line.style.top = ((h - h0) * AGENDA_PX_HORA)+'px';
    const lb = document.createElement('span'); lb.textContent = pad2(h % 24)+':00';
    line.appendChild(lb);
    wrap.appendChild(line);
  }
  items.forEach(it=>{
    const izq = 'calc(var(--ag-g) + (100% - var(--ag-g)) * '+(it.col/it.cols)+' + 2px)';
    const ancho = 'calc((100% - var(--ag-g)) * '+(1/it.cols)+' - 4px)';
    if(it.trip > 0){
      const tr = document.createElement('div'); tr.className = 'ag-tl-trip'+(it.e.ok ? ' done' : '');
      tr.style.top = (((it.s - h0*60) / 60) * AGENDA_PX_HORA)+'px';
      tr.style.height = Math.max(4, (it.trip / 60) * AGENDA_PX_HORA)+'px';
      tr.style.left = izq; tr.style.width = ancho;
      tr.title = 'Trayecto: '+agendaFmtDur(it.trip)+' · sal a las '+agendaMinAHora(it.s)+(it.e.u ? ' hacia '+it.e.u : '');
      if(it.trip >= 20){ tr.textContent = '🚶 Sal '+agendaMinAHora(it.s); }
      wrap.appendChild(tr);
    }
    const btn = document.createElement('button'); btn.type='button';
    btn.className = 'ag-tl-ev'+(it.e.ok ? ' done' : '');
    btn.style.top = (((it.start - h0*60) / 60) * AGENDA_PX_HORA)+'px';
    const alto = Math.max(22, ((it.en - it.start) / 60) * AGENDA_PX_HORA - 2);
    btn.style.height = alto+'px';
    if(alto < 36) btn.classList.add('corto');   // poco alto: hora y título en una sola línea
    btn.style.left = izq;
    btn.style.width = ancho;
    const rg = agendaRango(it.e);
    btn.title = rg+' · '+(it.e.t || '(sin título)')+(it.e.u ? ' · 📍 '+it.e.u : '')+' — pulsa para editar';
    const h = document.createElement('span'); h.className='ag-tl-ev-h'; h.textContent = rg;
    const t = document.createElement('span'); t.className='ag-tl-ev-t'; t.textContent = it.e.t || '(sin título)';
    btn.appendChild(h); btn.appendChild(t);
    btn.onclick = ()=> onEditar(it.e.id);
    wrap.appendChild(btn);
  });
  if(fecha === hoyLocalISO()){
    const now = new Date(); const nm = now.getHours()*60 + now.getMinutes();
    if(nm >= h0*60 && nm <= h1*60){
      const ln = document.createElement('div'); ln.className='ag-tl-now';
      ln.style.top = (((nm - h0*60) / 60) * AGENDA_PX_HORA)+'px';
      ln.title = 'Ahora: '+agendaMinAHora(nm);
      wrap.appendChild(ln);
    }
  }
  return wrap;
}

/* ---- Ficha del día: formulario + lista + línea horaria ---- */
function openAgendaDayModal(fecha, editId, foco){
  const [y,m,d] = fecha.split('-').map(Number);
  const jsDow = new Date(y, m-1, d).getDay();
  document.getElementById('agendaDayModalTitle').textContent = d+' de '+MESES[m-1]+' '+y;
  document.getElementById('agendaDayModalSub').textContent = DOW[(jsDow===0?6:jsDow-1)] + (fecha===hoyLocalISO() ? ' · HOY' : '');
  const body = document.getElementById('agendaDayModalBody');
  body.innerHTML = '';
  const lista = agendaDia(fecha);
  const editando = editId ? lista.find(e=> e.id === editId) : null;
  const reabrir = (eId, f)=> openAgendaDayModal(fecha, eId, f);

  // --- formulario ---
  const form = document.createElement('div'); form.className = 'ag-form'; form.setAttribute('role','group');
  form.setAttribute('aria-label', editando ? 'Editar tarea' : 'Nueva tarea');
  const campo = (cls, etiqueta, id, el)=>{
    const w = document.createElement('div'); w.className = 'ag-f '+cls;
    const l = document.createElement('label'); l.setAttribute('for', id); l.textContent = etiqueta;
    el.id = id;
    w.appendChild(l); w.appendChild(el);
    return w;
  };
  const inpT = document.createElement('input'); inpT.type='text'; inpT.maxLength = 200; inpT.autocomplete = 'off';
  inpT.placeholder = 'Qué tienes que hacer';
  inpT.value = editando ? editando.t : '';
  form.appendChild(campo('ag-f-titulo', 'Tarea o evento', 'agTitulo', inpT));

  const inpH = document.createElement('input'); inpH.type='time';
  inpH.value = editando ? editando.h : '';
  form.appendChild(campo('ag-f-hora', 'Hora de inicio', 'agHora', inpH));

  // Campo "minutos": desplegable con valores habituales + "Otra…" (minutos a mano). Lo usan duración y trayecto.
  const campoMin = (cls, etiqueta, id, opciones, inicial, ariaMin)=>{
    const sel = document.createElement('select');
    opciones.forEach(([v,t])=> sel.appendChild(new Option(t, String(v))));
    sel.appendChild(new Option('Otra…', 'custom'));
    const inp = document.createElement('input'); inp.type='number'; inp.min='5'; inp.max='1440'; inp.step='5'; inp.inputMode='numeric';
    inp.placeholder = 'Minutos'; inp.setAttribute('aria-label', ariaMin);
    const w = campo(cls, etiqueta, id, sel); w.appendChild(inp);
    if(opciones.some(([v])=> v === inicial)){ sel.value = String(inicial); inp.style.display = 'none'; }
    else { sel.value = 'custom'; inp.value = String(inicial); }
    return {w, sel, inp, valor: ()=>{
      const n = sel.value === 'custom' ? Math.round(Number(inp.value)) : Number(sel.value);
      return n > 0 ? Math.min(n, 1440) : 0;
    }};
  };
  const durF = campoMin('ag-f-dur', 'Duración', 'agDur', AGENDA_DURACIONES, editando ? (editando.d || 0) : 0, 'Duración en minutos');
  form.appendChild(durF.w);

  const inpU = document.createElement('input'); inpU.type='text'; inpU.maxLength = 200; inpU.autocomplete = 'off';
  inpU.placeholder = 'Dirección o lugar (opcional)';
  inpU.value = editando ? (editando.u || '') : '';
  form.appendChild(campo('ag-f-ubic', 'Ubicación', 'agUbic', inpU));

  const trF = campoMin('ag-f-trayecto', 'Tiempo de trayecto', 'agTrayecto', AGENDA_TRAYECTOS, editando ? (editando.v || 0) : 0, 'Trayecto en minutos');
  form.appendChild(trF.w);
  const salida = document.createElement('div'); salida.className = 'ag-f ag-f-salida'; salida.setAttribute('aria-live','polite');
  form.appendChild(salida);

  const sincronizarDur = ()=>{
    const sinHora = !inpH.value;
    [durF, trF].forEach(f=>{
      f.sel.disabled = sinHora; f.inp.disabled = sinHora;
      f.w.classList.toggle('off', sinHora);
      f.sel.title = sinHora ? 'Pon una hora de inicio primero' : '';
      f.inp.style.display = f.sel.value === 'custom' ? '' : 'none';
    });
    const s = agendaHoraAMin(inpH.value), v = trF.valor();
    if(s === null){ salida.textContent = 'Pon la hora de inicio y el trayecto para ver a qué hora salir.'; salida.classList.remove('hay'); }
    else if(!(v > 0)){ salida.textContent = 'Sin trayecto: no hace falta salir antes.'; salida.classList.remove('hay'); }
    else { salida.textContent = '🚶 Sal a las '+agendaMinAHora(s - v)+(s - v < 0 ? ' (día anterior)' : ''); salida.classList.add('hay'); }
  };
  inpH.addEventListener('input', sincronizarDur);
  trF.inp.addEventListener('input', sincronizarDur);
  durF.sel.addEventListener('change', ()=>{ sincronizarDur(); if(durF.sel.value === 'custom') durF.inp.focus(); });
  trF.sel.addEventListener('change', ()=>{ sincronizarDur(); if(trF.sel.value === 'custom') trF.inp.focus(); });
  sincronizarDur();

  // --- repetición semanal ---
  const serieEd = (editando && editando.serie) ? agendaSerieDe(editando.serie) : null;
  let selAlc = null;
  if(serieEd){
    selAlc = document.createElement('select');
    selAlc.appendChild(new Option('Solo este día', 'solo'));
    selAlc.appendChild(new Option('Este día y los siguientes', 'siguientes'));
    selAlc.appendChild(new Option('Toda la serie', 'toda'));
    form.appendChild(campo('ag-f-alcance', 'Aplicar los cambios a', 'agAlcance', selAlc));
  }
  const selRep = document.createElement('select');
  selRep.appendChild(new Option('No se repite', 'no'));
  selRep.appendChild(new Option('Se repite cada semana', 'semanal'));
  selRep.value = serieEd ? 'semanal' : 'no';
  if(serieEd) selRep.disabled = true;
  const wRep = campo('ag-f-rep', 'Repetir', 'agRepite', selRep);
  const extra = document.createElement('div'); extra.className = 'ag-rep-extra';
  const diasSel = new Set(serieEd ? serieEd.dias : [jsDow]);
  const diasBox = document.createElement('div'); diasBox.className = 'ag-dias';
  diasBox.setAttribute('role','group'); diasBox.setAttribute('aria-label','Días de la semana en que se repite');
  const resumenRep = document.createElement('div'); resumenRep.className = 'ag-rep-resumen'; resumenRep.setAttribute('aria-live','polite');
  const inpHasta = document.createElement('input'); inpHasta.type = 'date'; inpHasta.min = fecha;
  inpHasta.value = serieEd ? (serieEd.hasta || '') : '';
  const pintarResumenRep = ()=>{
    if(!diasSel.size){ resumenRep.textContent = 'Elige al menos un día de la semana.'; return; }
    const txt = agendaRepeticionTexto({dias: Array.from(diasSel), hasta: inpHasta.value});
    resumenRep.textContent = '🔁 '+txt+(serieEd ? '' : ' · empieza el '+agendaFechaLarga(fecha));
  };
  AGENDA_DIAS_ORDEN.forEach(j=>{
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-dia';
    b.textContent = AGENDA_DIA_LETRA[j]; b.title = agendaNombreDia(j); b.setAttribute('aria-label', agendaNombreDia(j));
    b.setAttribute('aria-pressed', diasSel.has(j) ? 'true' : 'false');
    b.onclick = ()=>{
      if(diasSel.has(j)) diasSel.delete(j); else diasSel.add(j);
      b.setAttribute('aria-pressed', diasSel.has(j) ? 'true' : 'false');
      pintarResumenRep();
    };
    diasBox.appendChild(b);
  });
  inpHasta.addEventListener('input', pintarResumenRep);
  extra.appendChild(diasBox);
  extra.appendChild(campo('ag-f-hasta', 'Hasta el (opcional; si lo dejas vacío, no termina)', 'agHasta', inpHasta));
  extra.appendChild(resumenRep);
  wRep.appendChild(extra);
  form.appendChild(wRep);
  const actualizarRep = ()=>{
    const solo = !!serieEd && selAlc.value === 'solo';
    wRep.style.display = solo ? 'none' : '';
    extra.style.display = selRep.value === 'semanal' ? '' : 'none';
    pintarResumenRep();
  };
  selRep.addEventListener('change', actualizarRep);
  if(selAlc) selAlc.addEventListener('change', actualizarRep);
  actualizarRep();

  const acciones = document.createElement('div'); acciones.className = 'ag-f-actions';
  const guardar = document.createElement('button'); guardar.type='button'; guardar.className='btn';
  guardar.textContent = editando ? 'Guardar cambios' : 'Añadir tarea';
  acciones.appendChild(guardar);
  if(editando){
    const cancel = document.createElement('button'); cancel.type='button'; cancel.className='btn ghost';
    cancel.textContent = 'Cancelar'; cancel.onclick = ()=> reabrir(null, 'agTitulo');
    acciones.appendChild(cancel);
  }
  form.appendChild(acciones);
  body.appendChild(form);

  const enviar = ()=>{
    const t = inpT.value.trim();
    if(!t){ showToast('Escribe qué tienes que hacer'); inpT.focus(); return; }
    const h = inpH.value || '';
    const dur = h ? durF.valor() : 0;
    const trayecto = h ? trF.valor() : 0;
    const ubic = inpU.value.trim().slice(0,200);
    const base = {t, h, d: dur, u: ubic, v: trayecto};
    const alcance = selAlc ? selAlc.value : '';
    const usaRep = selRep.value === 'semanal' && alcance !== 'solo';
    const dias = Array.from(diasSel);
    const hasta = inpHasta.value || '';
    if(usaRep){
      if(!dias.length){ showToast('Elige al menos un día de la semana'); return; }
      if(hasta && hasta < fecha){ showToast('La fecha final es anterior al día de inicio'); return; }
    }
    const propias = agendaDiaPropios(fecha).slice();
    if(!editando){
      if(usaRep) agendaSeriesData().push(agendaCrearSerie(base, fecha, dias, hasta));
      else { propias.push(Object.assign({id: agendaNuevoId()}, base, {ok: false})); agendaGuardarDia(fecha, propias); }
    } else if(serieEd){
      if(alcance === 'solo'){
        // Solo este día: la ocurrencia se aparta de la serie y pasa a ser una tarea suelta con los cambios.
        const eraOk = !!serieEd.ok[fecha];
        serieEd.excl[fecha] = true; delete serieEd.ok[fecha];
        propias.push(Object.assign({id: agendaNuevoId()}, base, {ok: eraOk})); agendaGuardarDia(fecha, propias);
      } else if(alcance === 'siguientes' && fecha > serieEd.desde){
        // Este y los siguientes: la serie antigua termina el día anterior y empieza otra con los cambios.
        const nueva = agendaCrearSerie(base, fecha, dias, hasta);
        ['excl','ok'].forEach(k=>{ Object.keys(serieEd[k]).forEach(f=>{ if(f >= fecha){ nueva[k][f] = true; delete serieEd[k][f]; } }); });
        serieEd.hasta = agendaFechaMas(fecha, -1);
        agendaSeriesData().push(nueva);
      } else {
        Object.assign(serieEd, base, {dias: dias.slice().sort((x,y)=> x-y), hasta});   // toda la serie
      }
    } else if(usaRep){
      // Una tarea suelta que ahora se repite: se convierte en serie desde este día.
      const serie = agendaCrearSerie(base, fecha, dias, hasta);
      if(editando.ok) serie.ok[fecha] = true;
      agendaGuardarDia(fecha, propias.filter(e=> e.id !== editando.id));
      agendaSeriesData().push(serie);
    } else {
      const i = propias.findIndex(e=> e.id === editando.id);
      if(i >= 0) propias[i] = Object.assign({}, propias[i], base);
      agendaGuardarDia(fecha, propias);
    }
    agendaCambiado();
    reabrir(null, 'agTitulo');
  };
  guardar.onclick = enviar;
  [inpT, inpH, durF.inp, inpU, trF.inp, inpHasta].forEach(el=> el.addEventListener('keydown', e=>{
    if(e.key === 'Enter' && !e.isComposing){ e.preventDefault(); enviar(); }
  }));

  // --- lista del día ---
  const ordenada = agendaOrdenar(lista);
  const wrapLista = document.createElement('div'); wrapLista.className = 'ag-list';
  if(!ordenada.length){
    const vacio = document.createElement('div'); vacio.className = 'ag-empty';
    vacio.textContent = 'No hay nada apuntado este día. Escribe arriba la primera tarea.';
    wrapLista.appendChild(vacio);
  }
  ordenada.forEach(ev=>{
    const row = document.createElement('div');
    row.className = 'ag-row'+(ev.ok ? ' done' : '')+(editando && editando.id === ev.id ? ' editing' : '');
    const chk = document.createElement('input'); chk.type='checkbox'; chk.className='ag-check'; chk.checked = !!ev.ok;
    chk.setAttribute('aria-label', 'Hecha: '+(ev.t || 'tarea'));
    chk.dataset.agId = ev.id;
    chk.onchange = ()=>{
      agendaSetOk(ev, fecha, chk.checked);
      agendaCambiado();
      reabrir(editando ? editando.id : null, 'chk:'+ev.id);
    };
    row.appendChild(chk);
    const rg = agendaRango(ev) || (ev.d > 0 ? agendaFmtDur(ev.d) : '');
    const hora = document.createElement('span'); hora.className = 'ag-row-h'; hora.textContent = rg || 'Sin hora';
    if(!rg) hora.classList.add('none');
    row.appendChild(hora);
    row.appendChild(agendaTituloNodo(ev));
    if(ev.d > 0 && agendaHoraAMin(ev.h) !== null){
      const du = document.createElement('span'); du.className = 'ag-row-d'; du.textContent = agendaFmtDur(ev.d);
      row.appendChild(du);
    }
    const bEd = document.createElement('button'); bEd.type='button'; bEd.className='ag-row-btn';
    bEd.textContent = '✎'; bEd.title = 'Editar'; bEd.setAttribute('aria-label','Editar: '+(ev.t||'tarea'));
    bEd.onclick = ()=> reabrir(ev.id, 'agTitulo');
    row.appendChild(bEd);
    const bDel = document.createElement('button'); bDel.type='button'; bDel.className='ag-row-btn del';
    bDel.textContent = '×'; bDel.title = 'Borrar'; bDel.setAttribute('aria-label','Borrar: '+(ev.t||'tarea'));
    const tras = (msg)=>{
      agendaCambiado();
      showToast(msg);
      reabrir(editando && editando.id !== ev.id ? editando.id : null, 'agTitulo');
    };
    bDel.onclick = ()=>{
      if(!ev.serie){ agendaBorrarEv(ev, fecha); tras('Tarea borrada'); return; }
      // Tarea que se repite: pregunta qué borrar (sin cuadro emergente, en la propia fila).
      row.innerHTML = ''; row.classList.add('confirmando');
      const q = document.createElement('div'); q.className = 'ag-del-q';
      q.textContent = '«'+(ev.t || 'Tarea')+'» se repite. ¿Qué quieres borrar?';
      row.appendChild(q);
      const opciones = [['solo','Solo este día','Tarea borrada solo este día'],
                        ['siguientes','Este y los siguientes','Borrada a partir de este día'],
                        ['toda','Toda la serie','Serie borrada']];
      const fila = document.createElement('div'); fila.className = 'ag-del-opts';
      opciones.forEach(([alc, txt, msg], k)=>{
        const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small'+(k ? ' danger' : ' ghost');
        b.textContent = txt;
        b.onclick = ()=>{ agendaBorrarEv(ev, fecha, alc); tras(msg); };
        fila.appendChild(b);
      });
      const cn = document.createElement('button'); cn.type = 'button'; cn.className = 'btn small ghost'; cn.textContent = 'Cancelar';
      cn.onclick = ()=> reabrir(editando ? editando.id : null, 'agTitulo');
      fila.appendChild(cn);
      row.appendChild(fila);
      const primero = fila.querySelector('button'); if(primero) primero.focus();
    };
    row.appendChild(bDel);
    wrapLista.appendChild(row);
  });
  body.appendChild(wrapLista);

  const tl = buildAgendaTimeline(ordenada, fecha, (id)=> reabrir(id, 'agTitulo'));
  if(tl){
    const cab = document.createElement('div'); cab.className = 'ag-tl-title'; cab.textContent = 'Horario del día';
    body.appendChild(cab);
    body.appendChild(tl);
  }

  document.getElementById('agendaDayModal').classList.add('open');
  if(foco){
    if(foco.indexOf('chk:') === 0){
      const el = body.querySelector('[data-ag-id="'+foco.slice(4)+'"]');
      if(el) el.focus();
    } else {
      const el = document.getElementById(foco);
      if(el){ try{ el.focus({preventScroll:true}); }catch(e){ el.focus(); } }
    }
  } else if(!lista.length){
    // Día vacío: directo a escribir (el móvil abre el teclado, que es lo que se busca al apuntar algo).
    // (con setTimeout: el gestor de foco de los modales mueve el foco al cuadro justo al abrirse)
    setTimeout(()=>{ try{ inpT.focus({preventScroll:true}); }catch(e){} }, 0);
  }
}
document.getElementById('closeAgendaDayModal').onclick = ()=> document.getElementById('agendaDayModal').classList.remove('open');
document.getElementById('agendaDayModal').addEventListener('click', e=>{ if(e.target.id === 'agendaDayModal') e.currentTarget.classList.remove('open'); });

/* ---- Vista rejilla / lista ---- */
function syncPersonalViewToggle(){
  document.querySelectorAll('#personalCalViewToggle .view-toggle-btn').forEach(b=> b.classList.toggle('active', b.dataset.view === agendaViewMode));
}
function setPersonalViewMode(mode){
  agendaViewMode = mode;
  try{ localStorage.setItem('agendaViewMode', mode); }catch(e){}
  syncPersonalViewToggle();
  renderPersonalCalendar();
}
document.querySelectorAll('#personalCalViewToggle .view-toggle-btn').forEach(btn=>{
  btn.onclick = ()=> setPersonalViewMode(btn.dataset.view);
});
syncPersonalViewToggle();

/* ---- Exportar: imagen, PDF y .ics ---- */
// El nombre del archivo se saca del mes visible (currentMonthKey); aquí el visible es el de la agenda.
async function conMesDeAgenda(fn){
  const previo = currentMonthKey;
  currentMonthKey = agendaMonthKey;
  try{ await fn(); } finally { currentMonthKey = previo; }
}
document.getElementById('exportPersonalCalImageBtn').addEventListener('click', ()=>
  conMesDeAgenda(()=> exportarComoImagen('personalCalHost', 'personal', ['exportPersonalCalImageBtn','exportPersonalCalPdfBtn'])));
document.getElementById('exportPersonalCalPdfBtn').addEventListener('click', ()=>
  conMesDeAgenda(()=> exportarComoPDF('personalCalHost', 'personal', ['exportPersonalCalImageBtn','exportPersonalCalPdfBtn'])));
function exportarCalendarioPersonalICS(){
  const lines = icsCabecera();
  const nowStamp = icsNowStamp();
  let n = 0;
  const horaIcs = (fecha, min)=> icsDateCompact(fecha)+'T'+agendaMinAHora(min).replace(':','')+'00';
  // Escribe un VEVENT. `extra(s)` añade líneas de repetición (RRULE/EXDATE) para las series.
  const evento = (ev, fecha, uid, extra)=>{
    const s = agendaHoraAMin(ev.h);
    n++;
    lines.push('BEGIN:VEVENT','UID:'+uid,'DTSTAMP:'+nowStamp);
    if(s === null){
      lines.push('DTSTART;VALUE=DATE:'+icsDateCompact(fecha));
    } else {
      // Hora local "flotante" (sin zona): se importa a la hora que tú escribiste.
      lines.push('DTSTART:'+horaIcs(fecha, s));
      if(ev.d > 0) lines.push('DTEND:'+horaIcs(fecha, Math.min(s + ev.d, 1439)));
    }
    if(extra) extra(s).forEach(x=> lines.push(x));
    lines.push('SUMMARY:'+icsEscapeText((ev.ok ? '✓ ' : '')+(ev.t || 'Tarea')));
    if(ev.u) lines.push('LOCATION:'+icsEscapeText(ev.u));
    if(s !== null && ev.v > 0){
      // Aviso a la hora de salir (inicio − trayecto).
      lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+icsEscapeText('Hora de salir: '+(ev.t || 'Tarea')),'TRIGGER:-PT'+ev.v+'M','END:VALARM');
    }
    lines.push('END:VEVENT');
  };
  // Tareas sueltas
  Object.keys(agendaData()).sort().forEach(fecha=>{
    agendaOrdenar(agendaDiaPropios(fecha)).forEach(ev=> evento(ev, fecha, 'ob-personal-'+ev.id+'@operacion-baeza'));
  });
  // Series semanales: un solo evento con RRULE (+ EXDATE para los días quitados)
  const BYDAY = {0:'SU', 1:'MO', 2:'TU', 3:'WE', 4:'TH', 5:'FR', 6:'SA'};
  agendaSeriesData().forEach(s=>{
    let primera = s.desde;
    for(let k=0; k<7 && s.dias.indexOf(agendaDow(primera)) < 0; k++) primera = agendaFechaMas(primera, 1);
    if(s.dias.indexOf(agendaDow(primera)) < 0 || (s.hasta && primera > s.hasta)) return;
    const orden = AGENDA_DIAS_ORDEN.filter(j=> s.dias.indexOf(j) >= 0);
    evento({t: s.t, h: s.h, d: s.d, u: s.u, v: s.v, ok: false}, primera, 'ob-personal-serie-'+s.id+'@operacion-baeza', (hm)=>{
      let rr = 'RRULE:FREQ=WEEKLY;BYDAY='+orden.map(j=> BYDAY[j]).join(',');
      if(s.hasta) rr += ';UNTIL='+icsDateCompact(s.hasta)+(hm === null ? '' : 'T235959');
      const res = [rr];
      const ex = Object.keys(s.excl).sort();
      if(ex.length) res.push('EXDATE'+(hm === null ? ';VALUE=DATE' : '')+':'+ex.map(f=> hm === null ? icsDateCompact(f) : horaIcs(f, hm)).join(','));
      return res;
    });
  });
  lines.push('END:VCALENDAR');
  if(!n){ showToast('No hay tareas en el calendario personal todavía'); return; }
  descargarICS(lines, 'operacion-baeza-personal-'+hoyLocalISO()+'.ics');
  showToast('Calendario personal exportado ('+n+')');
}
document.getElementById('exportPersonalCalIcsBtn').addEventListener('click', exportarCalendarioPersonalICS);


/* ===================== SELECTOR: calendario principal / calendario de clases =====================
   Ambos calendarios siguen existiendo tal cual (mismo host, mismas funciones de render); esto solo
   decide cuál de los dos paneles se ve dentro de la pestaña "Calendario". */
let calSelectorMode = 'principal';
try{ calSelectorMode = localStorage.getItem('calSelectorMode') || 'principal'; }catch(e){}
function syncCalSelectorToggle(){
  document.querySelectorAll('#calSelectorToggle .view-toggle-btn').forEach(b=> b.classList.toggle('active', b.dataset.cal===calSelectorMode));
  const mainPanel = document.getElementById('calMainPanel');
  const clasesPanel = document.getElementById('calClasesPanel');
  const simPanel = document.getElementById('calSimPanel');
  if(mainPanel) mainPanel.style.display = calSelectorMode==='principal' ? '' : 'none';
  if(clasesPanel) clasesPanel.style.display = calSelectorMode==='clases' ? '' : 'none';
  if(simPanel) simPanel.style.display = calSelectorMode==='simulacros' ? '' : 'none';
  const tiempoPanel = document.getElementById('calTiempoPanel');
  if(tiempoPanel) tiempoPanel.style.display = calSelectorMode==='tiempos' ? '' : 'none';
  const todoPanel = document.getElementById('calTodoPanel');
  if(todoPanel) todoPanel.style.display = calSelectorMode==='todo' ? '' : 'none';
  const personalPanel = document.getElementById('calPersonalPanel');
  if(personalPanel) personalPanel.style.display = calSelectorMode==='personal' ? '' : 'none';
}
function setCalSelectorMode(mode){
  calSelectorMode = mode;
  try{ localStorage.setItem('calSelectorMode', mode); }catch(e){}
  syncCalSelectorToggle();
  if(mode==='tiempos'){ _animarBarras = true; try{ renderTiempoCalendar(); aplicarContadores(document); }catch(e){ console.error(e); } }
  if(mode==='personal'){ try{ renderPersonalCalMonthBar(); renderPersonalCalendar(); }catch(e){ console.error(e); } }
}
document.querySelectorAll('#calSelectorToggle .view-toggle-btn').forEach(btn=>{
  btn.onclick = ()=> setCalSelectorMode(btn.dataset.cal);
});
syncCalSelectorToggle();

/* ===================== VISTA CALENDARIO: rejilla / lista ===================== */
let calViewMode = 'grid';
try{
  calViewMode = localStorage.getItem('calViewMode') || (window.matchMedia('(max-width:640px)').matches ? 'list' : 'grid');
}catch(e){
  calViewMode = window.matchMedia('(max-width:640px)').matches ? 'list' : 'grid';
}
function syncViewToggleButtons(){
  document.querySelectorAll('#calViewToggle .view-toggle-btn').forEach(b=> b.classList.toggle('active', b.dataset.view===calViewMode));
}
function setCalViewMode(mode){
  calViewMode = mode;
  try{ localStorage.setItem('calViewMode', mode); }catch(e){}
  syncViewToggleButtons();
  renderCalendar();
}
document.querySelectorAll('#calViewToggle .view-toggle-btn').forEach(btn=>{
  btn.onclick = ()=> setCalViewMode(btn.dataset.view);
});
syncViewToggleButtons();

/* ===================== VISTA CALENDARIO DE CLASES: rejilla / lista ===================== */
let claseCalViewMode = 'grid';
try{
  claseCalViewMode = localStorage.getItem('claseCalViewMode') || (window.matchMedia('(max-width:640px)').matches ? 'list' : 'grid');
}catch(e){
  claseCalViewMode = window.matchMedia('(max-width:640px)').matches ? 'list' : 'grid';
}
function syncClaseViewToggleButtons(){
  document.querySelectorAll('#claseCalViewToggle .view-toggle-btn').forEach(b=> b.classList.toggle('active', b.dataset.view===claseCalViewMode));
}
function setClaseCalViewMode(mode){
  claseCalViewMode = mode;
  try{ localStorage.setItem('claseCalViewMode', mode); }catch(e){}
  syncClaseViewToggleButtons();
  renderClaseCalendar();
}
document.querySelectorAll('#claseCalViewToggle .view-toggle-btn').forEach(btn=>{
  btn.onclick = ()=> setClaseCalViewMode(btn.dataset.view);
});
syncClaseViewToggleButtons();

/* ===================== VISTA CALENDARIO DE SIMULACROS: rejilla / lista ===================== */
let simCalViewMode = 'grid';
try{
  simCalViewMode = localStorage.getItem('simCalViewMode') || (window.matchMedia('(max-width:640px)').matches ? 'list' : 'grid');
}catch(e){
  simCalViewMode = window.matchMedia('(max-width:640px)').matches ? 'list' : 'grid';
}
function syncSimCalViewToggleButtons(){
  document.querySelectorAll('#simCalViewToggle .view-toggle-btn').forEach(b=> b.classList.toggle('active', b.dataset.view===simCalViewMode));
}
function setSimCalViewMode(mode){
  simCalViewMode = mode;
  try{ localStorage.setItem('simCalViewMode', mode); }catch(e){}
  syncSimCalViewToggleButtons();
  renderSimCalendar();
}
document.querySelectorAll('#simCalViewToggle .view-toggle-btn').forEach(btn=>{
  btn.onclick = ()=> setSimCalViewMode(btn.dataset.view);
});
syncSimCalViewToggleButtons();

/* ===================== VISTA CALENDARIO TODO INCLUIDO: rejilla / lista ===================== */
let todoCalViewMode = 'grid';
try{
  todoCalViewMode = localStorage.getItem('todoCalViewMode') || (window.matchMedia('(max-width:640px)').matches ? 'list' : 'grid');
}catch(e){
  todoCalViewMode = window.matchMedia('(max-width:640px)').matches ? 'list' : 'grid';
}
function syncTodoCalViewToggleButtons(){
  document.querySelectorAll('#todoCalViewToggle .view-toggle-btn').forEach(b=> b.classList.toggle('active', b.dataset.view===todoCalViewMode));
}
function setTodoCalViewMode(mode){
  todoCalViewMode = mode;
  try{ localStorage.setItem('todoCalViewMode', mode); }catch(e){}
  syncTodoCalViewToggleButtons();
  renderTodoCalendar();
}
document.querySelectorAll('#todoCalViewToggle .view-toggle-btn').forEach(btn=>{
  btn.onclick = ()=> setTodoCalViewMode(btn.dataset.view);
});
syncTodoCalViewToggleButtons();

/* ===================== VISTA CALENDARIO DE TIEMPOS: rejilla / lista ===================== */
function syncTiempoCalViewToggleButtons(){
  document.querySelectorAll('#tiempoCalViewToggle .view-toggle-btn').forEach(b=> b.classList.toggle('active', b.dataset.view===tiempoCalViewMode));
}
function setTiempoCalViewMode(mode){
  tiempoCalViewMode = mode;
  try{ localStorage.setItem('tiempoCalViewMode', mode); }catch(e){}
  syncTiempoCalViewToggleButtons();
  renderTiempoCalendar();
}
document.querySelectorAll('#tiempoCalViewToggle .view-toggle-btn').forEach(btn=>{
  btn.onclick = ()=> setTiempoCalViewMode(btn.dataset.view);
});
syncTiempoCalViewToggleButtons();

/* ===================== EXPORTAR CALENDARIO (imagen / PDF) =====================
   Genérico: sirve tanto para el Calendario principal (host "calendarHost") como
   para el Calendario de clases (host "clasesCalHost"); solo cambia el host que se
   captura y la etiqueta que se añade al nombre del archivo. */
function calendarExportBaseName(sufijo){
  // Usa el mes visible (p.ej. "2026-09") si existe, o la fecha de hoy como respaldo.
  let etiqueta = 'calendario';
  try{
    if (currentMonthKey && /^\d{4}-\d{2}$/.test(currentMonthKey)) {
      const [y, m] = currentMonthKey.split('-').map(Number);
      const nombreMes = (MESES[m - 1] || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      etiqueta = `${nombreMes || 'mes'}-${y}`;
    } else {
      etiqueta = hoyLocalISO();
    }
  }catch(e){ /* usamos el valor por defecto */ }
  return `operacion-baeza-${sufijo ? sufijo + '-' : ''}${etiqueta}`;
}

async function capturarHostComoCanvas(hostId){
  const host = document.getElementById(hostId);
  if (!host || !host.firstChild) {
    showToast('No hay nada que exportar todavía.');
    return null;
  }
  const bgVar = getComputedStyle(document.documentElement).getPropertyValue('--bg-panel').trim();
  return await html2canvas(host, {
    backgroundColor: bgVar || '#16302a',
    scale: Math.min(2, window.devicePixelRatio || 1.5),
    useCORS: true
  });
}

function toggleExportButtonsDisabled(disabled, ids){
  (ids || ['exportCalImageBtn', 'exportCalPdfBtn']).forEach(id=>{
    const b = document.getElementById(id);
    if (b) b.disabled = disabled;
  });
}

async function exportarComoImagen(hostId, sufijo, btnIds){
  if (typeof html2canvas === 'undefined') {
    showToast('No se pudo cargar la herramienta de exportación. Revisa tu conexión.');
    return;
  }
  toggleExportButtonsDisabled(true, btnIds);
  try{
    const canvas = await capturarHostComoCanvas(hostId);
    if (!canvas) return;
    const a = document.createElement('a');
    a.download = calendarExportBaseName(sufijo) + '.png';
    a.href = canvas.toDataURL('image/png');
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('Imagen exportada ✓');
  }catch(err){
    console.error(err);
    showToast('No se pudo exportar la imagen.');
  }finally{
    toggleExportButtonsDisabled(false, btnIds);
  }
}

async function exportarComoPDF(hostId, sufijo, btnIds){
  if (typeof html2canvas === 'undefined' || !window.jspdf) {
    showToast('No se pudo cargar la herramienta de exportación. Revisa tu conexión.');
    return;
  }
  toggleExportButtonsDisabled(true, btnIds);
  try{
    const canvas = await capturarHostComoCanvas(hostId);
    if (!canvas) return;
    const { jsPDF } = window.jspdf;
    const orientacion = canvas.width >= canvas.height ? 'landscape' : 'portrait';
    const pdf = new jsPDF({ orientation: orientacion, unit: 'pt', format: [canvas.width, canvas.height] });
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, canvas.width, canvas.height);
    pdf.save(calendarExportBaseName(sufijo) + '.pdf');
    showToast('PDF exportado ✓');
  }catch(err){
    console.error(err);
    showToast('No se pudo exportar el PDF.');
  }finally{
    toggleExportButtonsDisabled(false, btnIds);
  }
}

function exportarCalendarioComoImagen(){ return exportarComoImagen('calendarHost', '', ['exportCalImageBtn', 'exportCalPdfBtn']); }
function exportarCalendarioComoPDF(){ return exportarComoPDF('calendarHost', '', ['exportCalImageBtn', 'exportCalPdfBtn']); }
function exportarClasesCalendarioComoImagen(){ return exportarComoImagen('clasesCalHost', 'clases', ['exportClasesCalImageBtn', 'exportClasesCalPdfBtn']); }
function exportarClasesCalendarioComoPDF(){ return exportarComoPDF('clasesCalHost', 'clases', ['exportClasesCalImageBtn', 'exportClasesCalPdfBtn']); }
function exportarSimCalendarioComoImagen(){ return exportarComoImagen('simCalHost', 'simulacros', ['exportSimCalImageBtn', 'exportSimCalPdfBtn']); }
function exportarSimCalendarioComoPDF(){ return exportarComoPDF('simCalHost', 'simulacros', ['exportSimCalImageBtn', 'exportSimCalPdfBtn']); }

document.getElementById('exportCalImageBtn').addEventListener('click', exportarCalendarioComoImagen);
document.getElementById('exportCalPdfBtn').addEventListener('click', exportarCalendarioComoPDF);
document.getElementById('exportCalIcsBtn').addEventListener('click', exportarCalendarioEstudioICS);
document.getElementById('exportClasesCalImageBtn').addEventListener('click', exportarClasesCalendarioComoImagen);
document.getElementById('exportClasesCalPdfBtn').addEventListener('click', exportarClasesCalendarioComoPDF);
document.getElementById('exportClasesCalIcsBtn').addEventListener('click', exportarCalendarioClasesICS);

/* Vaciar de una vez todo el calendario de clases, para empezarlo de cero. Como la pestaña
   "Clases" se calcula a partir de este calendario, al vaciarlo se quedan también todas las
   vueltas sin marcar — que es justo lo que se busca al rehacerlo desde el principio.
   No toca nada del calendario principal (estudio/descanso/trabajo, temario, notas del día). */
function contarClasesRegistradas(){
  let n = 0;
  Object.keys(state.claseCal||{}).forEach(mk=>{
    const mes = state.claseCal[mk] || {};
    Object.keys(mes).forEach(d=>{
      const e = mes[d]; if(!e) return;
      ['conocimientos','ingles','psico','psicoExtra','orto','gram','seminarios'].forEach(k=>{
        if(Array.isArray(e[k])) n += e[k].length;
      });
    });
  });
  return n;
}

/* Quita del calendario de clases SOLO las clases de ortografía y gramática (y los comentarios que se guardaron con ellas
   en las notas del día, con etiqueta «[Ortografía y gramática — …]»). Las demás materias, seminarios, notas escritas a mano,
   el tablón de pendientes, la sesión diaria y los tests Apto/No apto no se tocan. Deja punto de «↩ Deshacer». */
function ortoGramLineaEtiquetada(l){
  const t = String(l).trim();
  return t.indexOf('[Ortografía') === 0 || t.indexOf('[Gramática') === 0;
}
function contarClasesOrtoGramCalendario(){
  let clases = 0, dias = 0, comentarios = 0;
  Object.keys(state.claseCal||{}).forEach(mk=>{
    const mes = state.claseCal[mk] || {};
    Object.keys(mes).forEach(d=>{
      const e = mes[d]; if(!e) return;
      const n = (Array.isArray(e.orto) ? e.orto.length : 0) + (Array.isArray(e.gram) ? e.gram.length : 0);
      if(n){ clases += n; dias++; }
      if(n && typeof e.nota === 'string') comentarios += e.nota.split('\n').filter(ortoGramLineaEtiquetada).length;
    });
  });
  return {clases, dias, comentarios};
}
function quitarClasesOrtoGramCalendario(){
  const c = contarClasesOrtoGramCalendario();
  if(!c.clases){
    alert('No hay ninguna clase de ortografía y gramática en el calendario de clases.');
    return;
  }
  const msg = 'Vas a quitar del calendario de clases las '+c.clases+' clases de ortografía y gramática ('+c.dias+' días)'+
    (c.comentarios ? ', y '+c.comentarios+' comentario'+(c.comentarios>1?'s':'')+' que se guardó con ellas en las notas del día' : '')+'.\n\n'+
    'NO se toca: las demás materias, los seminarios, el resto de notas, el tablón de clases pendientes, la sesión diaria ni los tests Apto / No apto.\n\n'+
    'Podrás deshacerlo con el botón «↩ Deshacer» que aparece abajo.\n\nEscribe BORRAR para confirmar:';
  const resp = prompt(msg, '');
  if(resp === null) return;
  if(resp.trim().toUpperCase() !== 'BORRAR'){
    alert('No se ha borrado nada (tenías que escribir BORRAR).');
    return;
  }
  puntoDeshacerInicio('Quitar las clases de ortografía y gramática del calendario de clases');
  Object.keys(state.claseCal||{}).forEach(mk=>{
    const mes = state.claseCal[mk] || {};
    Object.keys(mes).forEach(d=>{
      const e = mes[d]; if(!e) return;
      const tenia = (Array.isArray(e.orto) && e.orto.length) || (Array.isArray(e.gram) && e.gram.length);
      e.orto = []; e.gram = [];
      delete e.orto_synced; delete e.gram_synced;
      if(tenia && typeof e.nota === 'string'){
        e.nota = e.nota.split('\n').filter(l=> !ortoGramLineaEtiquetada(l)).join('\n');
      }
    });
  });
  invalidarClasesDerivadas();
  scheduleSave();
  renderAll();
  puntoDeshacerFin();
  alert('Hecho: quitadas '+c.clases+' clases de ortografía y gramática del calendario de clases.');
}
function vaciarCalendarioClases(){
  const n = contarClasesRegistradas();
  if(!n && !Object.keys(state.claseCal||{}).length){
    alert('El calendario de clases ya está vacío.');
    return;
  }
  const msg = 'Vas a borrar TODAS las clases del calendario de clases ('+n+' en total, de todos los meses), '+
    'incluidas sus notas.\n\nComo la pestaña «Clases» se calcula a partir de este calendario, también se '+
    'quedarán todas las vueltas sin marcar.\n\nNo se toca el calendario principal (estudio/descanso/trabajo, '+
    'temario, notas del día) ni el tablón de clases pendientes.\n\nEscribe BORRAR para confirmar:';
  const resp = prompt(msg, '');
  if(resp === null) return;
  if(resp.trim().toUpperCase() !== 'BORRAR'){
    alert('No se ha borrado nada (tenías que escribir BORRAR).');
    return;
  }
  state.claseCal = {};
  state.clasesSyncPendiente = [];
  // Los checks manuales del sistema antiguo tampoco pintan ya nada: se limpian también
  // para que no quede rastro de la versión anterior.
  state.clases.conocimientos = {};
  state.clases.ingles = {};
  state.clases.psico = {};
  invalidarClasesDerivadas();
  scheduleSave();
  renderAll();
  alert('Calendario de clases vaciado. Ya puedes montarlo de nuevo desde cero.');
}
document.getElementById('vaciarClasesCalBtn').addEventListener('click', vaciarCalendarioClases);
(function(){
  const vaciarBtn = document.getElementById('vaciarClasesCalBtn');
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'cal-export-btn'; b.id = 'reinicioClasesCalBtn';
  b.textContent = '↺ Empezar de nuevo las clases';
  b.title = 'Elige qué materias de clase vuelven a empezar desde un día (no borra nada)';
  b.addEventListener('click', ()=> abrirReinicioClases());
  vaciarBtn.parentNode.insertBefore(b, vaciarBtn);
  const q = document.createElement('button');
  q.type = 'button'; q.className = 'cal-export-btn'; q.id = 'quitarOrtoGramCalBtn';
  q.textContent = '🗑️ Quitar clases de ortografía y gramática';
  q.title = 'Quita del calendario de clases solo las de ortografía y gramática (las demás materias no se tocan). Se puede deshacer.';
  q.addEventListener('click', quitarClasesOrtoGramCalendario);
  vaciarBtn.parentNode.insertBefore(q, vaciarBtn);
})();
function exportarTodoCalendarioComoImagen(){ return exportarComoImagen('todoCalHost', 'todo', ['exportTodoCalImageBtn', 'exportTodoCalPdfBtn']); }
function exportarTodoCalendarioComoPDF(){ return exportarComoPDF('todoCalHost', 'todo', ['exportTodoCalImageBtn', 'exportTodoCalPdfBtn']); }
document.getElementById('exportTodoCalImageBtn').addEventListener('click', exportarTodoCalendarioComoImagen);
document.getElementById('exportTodoCalPdfBtn').addEventListener('click', exportarTodoCalendarioComoPDF);
document.getElementById('exportSimCalImageBtn').addEventListener('click', exportarSimCalendarioComoImagen);
document.getElementById('exportSimCalPdfBtn').addEventListener('click', exportarSimCalendarioComoPDF);
document.getElementById('exportSimCalIcsBtn').addEventListener('click', exportarCalendarioSimulacrosICS);


/* ===================== PESTAÑA «EDITAR TEMARIO» =====================
   Trabaja siempre sobre un BORRADOR (_ed.W): nada cambia en la app hasta pulsar «Guardar cambios».
   Cada elemento del borrador lleva `_o` = su posición ANTIGUA (null si es nuevo). Al guardar, con
   esas posiciones se construye el mapa que usa migrarDatosTemario() para que las notas y vueltas
   viajen con cada tema aunque lo muevas o borres otros. */
const _ed = {W:null, sucio:false, abiertos:new Set(), errores:[], avisos:[]};

function _e(tag, cls, txt){ const x = document.createElement(tag); if(cls) x.className = cls; if(txt !== undefined && txt !== null) x.textContent = txt; return x; }

/* ---------- Borrador ---------- */
function edDesdeActual(){
  const W = {
    bloques:{}, gravesOrder:GRAVES_ORDER.slice(), mgravesOrder:MGRAVES_ORDER.slice(),
    leves:LEVES.map((t,i)=> Object.assign(_clonTemario(t), {_o:i})),
    inglesTotal:INGLES_TOTAL,
    psico:PSICO_ITEMS.map((n,i)=> ({nombre:n, _o:i})),
    iexam:INGLES_EXAMS.map((n,i)=> ({nombre:n, _o:i})),
    oexam:ORTO_EXAMS.map((n,i)=> ({nombre:n, _o:i})),
    general:TEMARIO_GENERAL.map(t=> _clonTemario(t)),
    _numsOriginales:Object.keys(BLOCKS).map(Number), _inglesOrig:INGLES_TOTAL
  };
  Object.keys(BLOCKS).forEach(k=>{
    W.bloques[k] = {temas:BLOCKS[k].temas.map((t,i)=> Object.assign(_clonTemario(t), {_o:i}))};
  });
  return W;
}
function edW(){ if(!_ed.W) _ed.W = edDesdeActual(); return _ed.W; }
// Borrador → temario en forma canónica (sin campos del editor).
function edATemario(W){
  const bl = {};
  W.gravesOrder.concat(W.mgravesOrder).forEach(n=>{ if(W.bloques[n]) bl[n] = {temas:W.bloques[n].temas}; });
  return _canonTemario({bloques:bl, gravesOrder:W.gravesOrder, mgravesOrder:W.mgravesOrder, leves:W.leves, inglesTotal:W.inglesTotal, psico:W.psico.map(p=>p.nombre), iexam:W.iexam.map(p=>p.nombre), oexam:W.oexam.map(p=>p.nombre), general:W.general});
}
// Mapa «posición antigua → posición nueva» para migrarDatosTemario().
function edMapa(W){
  const m = {bloques:{}, leves:{}, psico:{}, iexam:{}, oexam:{}, inglesTotal:W.inglesTotal};
  W._numsOriginales.forEach(num=>{
    const enFamilia = W.gravesOrder.includes(num) || W.mgravesOrder.includes(num);
    const b = W.bloques[num];
    if(!b || !enFamilia){ m.bloques[num] = {borrado:true}; return; }
    const temas = {};
    for(let i=0;i<BLOCKS[num].temas.length;i++) temas[i] = null;
    b.temas.forEach((t,nuevo)=>{ if(t._o !== null && t._o !== undefined) temas[t._o] = nuevo; });
    m.bloques[num] = {temas};
  });
  LEVES.forEach((_,i)=>{ m.leves[i] = null; });
  W.leves.forEach((t,nuevo)=>{ if(t._o !== null && t._o !== undefined) m.leves[t._o] = nuevo; });
  PSICO_ITEMS.forEach((_,i)=>{ m.psico[i] = null; });
  W.psico.forEach((t,nuevo)=>{ if(t._o !== null && t._o !== undefined) m.psico[t._o] = nuevo; });
  INGLES_EXAMS.forEach((_,i)=>{ m.iexam[i] = null; });
  W.iexam.forEach((t,nuevo)=>{ if(t._o !== null && t._o !== undefined) m.iexam[t._o] = nuevo; });
  ORTO_EXAMS.forEach((_,i)=>{ m.oexam[i] = null; });
  W.oexam.forEach((t,nuevo)=>{ if(t._o !== null && t._o !== undefined) m.oexam[t._o] = nuevo; });
  return m;
}
// ¿Cambia el ORDEN o el TAMAÑO de algo? (añadir, quitar o mover). Renombrar o cambiar de color no cuenta.
function edFirmaEstructura(W){
  const nums = W.gravesOrder.concat(W.mgravesOrder).slice().sort((a,b)=>a-b);
  return JSON.stringify({g:W.gravesOrder, m:W.mgravesOrder,
    b:nums.map(n=>[n, W.bloques[n] ? W.bloques[n].temas.map(t=>t._o) : null]),
    l:W.leves.map(t=>t._o), p:W.psico.map(t=>t._o), x:W.iexam.map(t=>t._o), o:W.oexam.map(t=>t._o), i:W.inglesTotal});
}
function edHayReflujo(W){ return edFirmaEstructura(W) !== edFirmaEstructura(edDesdeActual()); }
function _vueltaConContenido(v){
  return !!(v && typeof v === 'object' && ((v.mode && v.mode !== 'pendiente') || (v.nota !== null && v.nota !== undefined) || v.comentario ||
    (v.extras && v.extras.length) || (v.notasExtra && v.notasExtra.length) || v.textos || v.fecha));
}
// Cuántos temas con notas/vueltas guardadas se perderían con este mapa.
function edDatosEnRiesgo(m){
  let n = 0;
  Object.keys(state.ticks || {}).forEach(k=>{
    if(_remapClaveTemario(k, m) === null && (state.ticks[k] || []).some(_vueltaConContenido)) n++;
  });
  Object.keys(state.notes || {}).forEach(k=>{
    if(_remapClaveTemario(k, m) === null && String(state.notes[k] || '').trim() !== '' && !(state.ticks && state.ticks[k])) n++;
  });
  return n;
}
function edResumen(W){
  const L = [];
  const orig = W._numsOriginales;
  const vivos = W.gravesOrder.concat(W.mgravesOrder);
  const bNuevos = vivos.filter(n=> !orig.includes(n)).length;
  const bBorrados = orig.filter(n=> !vivos.includes(n)).length;
  let tNuevos = 0, tBorrados = 0, movidos = 0;
  vivos.forEach(n=>{
    const b = W.bloques[n]; if(!b) return;
    if(!orig.includes(n)) return;
    tNuevos += b.temas.filter(t=> t._o === null || t._o === undefined).length;
    tBorrados += BLOCKS[n].temas.length - b.temas.filter(t=> t._o !== null && t._o !== undefined).length;
    b.temas.forEach((t,i)=>{ if(t._o !== null && t._o !== undefined && t._o !== i) movidos++; });
  });
  const lNuevos = W.leves.filter(t=> t._o === null || t._o === undefined).length;
  const lBorrados = LEVES.length - (W.leves.length - lNuevos);
  const pNuevos = W.psico.filter(t=> t._o === null || t._o === undefined).length;
  const pBorrados = PSICO_ITEMS.length - (W.psico.length - pNuevos);
  const xNuevos = W.iexam.filter(t=> t._o === null || t._o === undefined).length;
  const xBorrados = INGLES_EXAMS.length - (W.iexam.length - xNuevos);
  const oNuevos = W.oexam.filter(t=> t._o === null || t._o === undefined).length;
  const oBorrados = ORTO_EXAMS.length - (W.oexam.length - oNuevos);
  const par = (nombre, a, b)=>{ if(a || b) L.push(nombre+': '+(a ? '+'+a : '')+(a && b ? ' ' : '')+(b ? '−'+b : '')); };
  par('bloques', bNuevos, bBorrados); par('temas', tNuevos, tBorrados); par('leves', lNuevos, lBorrados); par('psicotécnicos', pNuevos, pBorrados); par('exámenes de inglés', xNuevos, xBorrados); par('exámenes de ortografía', oNuevos, oBorrados);
  if(W.inglesTotal !== INGLES_TOTAL) L.push('inglés: '+INGLES_TOTAL+' → '+W.inglesTotal);
  const reord = movidos + W.leves.filter((t,i)=> t._o !== null && t._o !== undefined && t._o !== i).length + W.psico.filter((t,i)=> t._o !== null && t._o !== undefined && t._o !== i).length + W.iexam.filter((t,i)=> t._o !== null && t._o !== undefined && t._o !== i).length + W.oexam.filter((t,i)=> t._o !== null && t._o !== undefined && t._o !== i).length;
  if(reord) L.push(reord+' cambiados de sitio');
  return L;
}

/* ---------- Utilidades de interfaz ---------- */
function edMarcarSucio(){ _ed.sucio = true; edActualizarBarra(); }
function edRepintar(){
  const y = window.scrollY;
  renderEditorTemario();
  window.scrollTo(0, y);
}
function edCambio(){ edMarcarSucio(); edRepintar(); }  // cambio estructural: se vuelve a pintar la lista
function _edInput(valor, ph, onChange, cls){
  const i = _e('input', 'ed-input'+(cls ? ' '+cls : ''));
  i.type = 'text'; i.value = valor || ''; i.placeholder = ph; i.maxLength = 120;
  i.setAttribute('aria-label', ph);
  i.oninput = ()=>{ onChange(i.value); edMarcarSucio(); };
  return i;
}
function _edBtn(txt, titulo, fn, cls, desactivado){
  const b = _e('button', 'ed-mini'+(cls ? ' '+cls : ''), txt);
  b.type = 'button'; b.title = titulo; b.setAttribute('aria-label', titulo);
  if(desactivado) b.disabled = true;
  b.onclick = (ev)=>{ ev.preventDefault(); ev.stopPropagation(); fn(); };
  return b;
}
function _edMover(arr, i, d){
  const j = i + d;
  if(j < 0 || j >= arr.length) return false;
  const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  return true;
}
function _edAcciones(arr, i){
  const box = _e('div', 'ed-acciones');
  box.appendChild(_edBtn('↑', 'Subir', ()=>{ if(_edMover(arr, i, -1)) edCambio(); }, '', i === 0));
  box.appendChild(_edBtn('↓', 'Bajar', ()=>{ if(_edMover(arr, i, 1)) edCambio(); }, '', i === arr.length-1));
  box.appendChild(_edBtn('🗑', 'Quitar', ()=>{ arr.splice(i, 1); edCambio(); }, 'ed-quitar'));
  return box;
}
function _edColorSelect(t, row){
  const s = _e('select', 'ed-select');
  s.setAttribute('aria-label', 'Color (qué visita lo trae)');
  s.add(new Option('Azul', 'azul')); s.add(new Option('Morado', 'morado'));
  s.value = t.color === 'morado' ? 'morado' : 'azul';
  s.onchange = ()=>{ t.color = s.value; row.className = 'ed-row ed-'+t.color; edMarcarSucio(); };
  return s;
}

/* ---------- Secciones ---------- */
function edFilaTema(temas, i){
  const t = temas[i];
  const row = _e('div', 'ed-row ed-'+(t.color === 'morado' ? 'morado' : 'azul'));
  const campos = _e('div', 'ed-campos');
  if(t.type === 'armas_explosivos'){
    campos.appendChild(_edInput(t.armas, 'Sale la 1ª vez (p. ej. ARMAS)', v=>{ t.armas = v; }));
    campos.appendChild(_edInput(t.explosivos, 'Sale la 2ª vez (p. ej. EXPLOSIVOS)', v=>{ t.explosivos = v; }));
  } else {
    campos.appendChild(_edInput(t.nombre, 'Nombre del tema', v=>{ t.nombre = v; }));
  }
  campos.appendChild(_edInput(t.clase, 'Clase (opcional)', v=>{ t.clase = v; }, 'ed-clase'));
  campos.appendChild(_edColorSelect(t, row));
  row.appendChild(campos);
  if(t.type === 'armas_explosivos') row.appendChild(_e('div', 'ed-nota', '↔ Tema doble: alterna entre los dos nombres cada vez que le toca.'));
  row.appendChild(_edAcciones(temas, i));
  return row;
}
function edNuevoNumBloque(W){
  return Math.max(0, ...Object.keys(W.bloques).map(Number), ...W._numsOriginales) + 1;
}
function edTarjetaBloque(num, pos, orden, otra, esGrave){
  const W = edW();
  const b = W.bloques[num];
  const card = _e('div', 'block-card ed-block');
  const head = _e('div', 'block-head');
  const title = _e('div', 'block-title');
  title.appendChild(_e('div', 'block-num'+(esGrave ? '' : ' mg'), String(num)));
  const info = _e('div');
  info.appendChild(_e('h4', '', 'Bloque '+num));
  info.appendChild(_e('div', 'kind', b.temas.length+' tema'+(b.temas.length === 1 ? '' : 's')+' · posición '+(pos+1)+' de '+orden.length));
  title.appendChild(info);
  head.appendChild(title);
  const chev = _e('div', 'chev', _ed.abiertos.has(num) ? '▴' : '▾');
  head.appendChild(chev);
  head.setAttribute('role', 'button'); head.setAttribute('tabindex', '0');
  head.setAttribute('aria-expanded', _ed.abiertos.has(num) ? 'true' : 'false');
  const body = _e('div', 'block-body'+(_ed.abiertos.has(num) ? ' open' : ''));
  head.onclick = ()=>{
    const abierto = body.classList.toggle('open');
    chev.textContent = abierto ? '▴' : '▾';
    head.setAttribute('aria-expanded', abierto ? 'true' : 'false');
    if(abierto) _ed.abiertos.add(num); else _ed.abiertos.delete(num);
  };
  head.onkeydown = (ev)=>{ if(ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); head.onclick(); } };

  const barra = _e('div', 'ed-toolbar');
  const tb = (txt, tit, fn, cls, dis)=>{ const x = _e('button', 'ed-tb'+(cls ? ' '+cls : ''), txt); x.type = 'button'; x.title = tit; if(dis) x.disabled = true; x.onclick = fn; barra.appendChild(x); };
  tb('↑ Subir bloque', 'Sube el bloque en el orden de la familia', ()=>{ if(_edMover(orden, pos, -1)) edCambio(); }, '', pos === 0);
  tb('↓ Bajar bloque', 'Baja el bloque en el orden de la familia', ()=>{ if(_edMover(orden, pos, 1)) edCambio(); }, '', pos === orden.length-1);
  tb(esGrave ? '⇄ Pasar a menos graves' : '⇄ Pasar a graves', 'Cambia el bloque de familia', ()=>{ orden.splice(pos, 1); otra.push(num); edCambio(); });
  tb('🗑 Eliminar bloque', 'Elimina el bloque entero', ()=>{ orden.splice(pos, 1); delete W.bloques[num]; _ed.abiertos.delete(num); edCambio(); }, 'ed-quitar');
  body.appendChild(barra);

  b.temas.forEach((_, i)=> body.appendChild(edFilaTema(b.temas, i)));
  const add = _e('div', 'ed-add');
  const a1 = _e('button', 'btn small ghost', '➕ Añadir tema'); a1.type = 'button';
  a1.onclick = ()=>{ b.temas.push({nombre:'NUEVO TEMA', clase:'', color:'azul', _o:null}); _ed.abiertos.add(num); edCambio(); };
  const a2 = _e('button', 'btn small ghost', '➕ Añadir tema doble (alterna)'); a2.type = 'button';
  a2.title = 'Un tema que alterna entre dos nombres cada vez que le toca (como Armas / Explosivos)';
  a2.onclick = ()=>{ b.temas.push({type:'armas_explosivos', armas:'PRIMERA PARTE', explosivos:'SEGUNDA PARTE', clase:'', color:'azul', _o:null}); _ed.abiertos.add(num); edCambio(); };
  add.appendChild(a1); add.appendChild(a2);
  body.appendChild(add);
  card.appendChild(head); card.appendChild(body);
  return card;
}
function edBloquesFamilia(body, esGrave){
  const W = edW();
  const orden = esGrave ? W.gravesOrder : W.mgravesOrder;
  const otra = esGrave ? W.mgravesOrder : W.gravesOrder;
  body.appendChild(_e('div', 'ed-ayuda', esGrave
    ? 'Los días impares del calendario tocan un bloque grave. Van saliendo en este orden, y cada bloque se ve dos veces por vuelta (visita azul y visita morado).'
    : 'Los días pares del calendario tocan un bloque menos grave. Van saliendo en este orden, y cada bloque se ve dos veces por vuelta (visita azul y visita morado).'));
  if(!orden.length) body.appendChild(_e('div', 'ed-vacio', 'No hay ningún bloque en esta familia. Tiene que haber al menos uno.'));
  orden.forEach((num, pos)=>{ if(W.bloques[num]) body.appendChild(edTarjetaBloque(num, pos, orden, otra, esGrave)); });
  const add = _e('button', 'btn small', '➕ Añadir bloque '+(esGrave ? 'grave' : 'menos grave')); add.type = 'button';
  add.onclick = ()=>{
    const num = edNuevoNumBloque(W);
    W.bloques[num] = {temas:[{nombre:'NUEVO TEMA 1', clase:'', color:'azul', _o:null}, {nombre:'NUEVO TEMA 2', clase:'', color:'morado', _o:null}]};
    orden.push(num); _ed.abiertos.add(num); edCambio();
  };
  const wrap = _e('div', 'ed-add'); wrap.appendChild(add);
  body.appendChild(wrap);
}
function edLeves(body){
  const W = edW();
  body.appendChild(_e('div', 'ed-ayuda', 'Sale uno por cada día de estudio, en este orden; al llegar al último vuelve a empezar. Un leve doble alterna entre sus dos nombres en cada vuelta.'));
  W.leves.forEach((t, i)=>{
    const row = _e('div', 'ed-row ed-leve');
    row.appendChild(_e('div', 'ed-num', String(i+1)));
    const campos = _e('div', 'ed-campos');
    if(t.type === 'l39_l40'){
      campos.appendChild(_edInput(t.l39, 'Sale la 1ª vez', v=>{ t.l39 = v; }));
      campos.appendChild(_edInput(t.l40, 'Sale la 2ª vez', v=>{ t.l40 = v; }));
    } else {
      campos.appendChild(_edInput(t.nombre, 'Nombre del leve', v=>{ t.nombre = v; }));
    }
    campos.appendChild(_edInput(t.clase, 'Clase (opcional)', v=>{ t.clase = v; }, 'ed-clase'));
    row.appendChild(campos);
    if(t.type === 'l39_l40') row.appendChild(_e('div', 'ed-nota', '↔ Leve doble: alterna entre los dos nombres cada vuelta.'));
    row.appendChild(_edAcciones(W.leves, i));
    body.appendChild(row);
  });
  const add = _e('div', 'ed-add');
  const a1 = _e('button', 'btn small', '➕ Añadir leve'); a1.type = 'button';
  a1.onclick = ()=>{ W.leves.push({nombre:'NUEVO LEVE', clase:'', _o:null}); edCambio(); };
  const a2 = _e('button', 'btn small ghost', '➕ Añadir leve doble (alterna)'); a2.type = 'button';
  a2.onclick = ()=>{ W.leves.push({type:'l39_l40', l39:'PRIMERA PARTE', l40:'SEGUNDA PARTE', clase:'', _o:null}); edCambio(); };
  add.appendChild(a1); add.appendChild(a2);
  body.appendChild(add);
}
function edIngles(body){
  const W = edW();
  body.appendChild(_e('div', 'ed-ayuda', 'El inglés son temas numerados (Tema 1, Tema 2…); sale uno por cada día de estudio. Aquí eliges cuántos hay: se añaden y se quitan siempre por el final, así los números de los temas que ya tienes no se descolocan.'));
  const box = _e('div', 'ed-ingles');
  const lbl = _e('div', 'ed-ingles-lbl');
  const pinta = ()=>{ lbl.textContent = 'Tema 1 … Tema '+W.inglesTotal; };
  const menos = _edBtn('−', 'Quitar el último tema', ()=>{ if(W.inglesTotal > 1){ W.inglesTotal--; edCambio(); } }, '', W.inglesTotal <= 1);
  const mas = _edBtn('+', 'Añadir un tema al final', ()=>{ if(W.inglesTotal < 300){ W.inglesTotal++; edCambio(); } }, '', W.inglesTotal >= 300);
  const inp = _e('input', 'ed-input ed-num-input');
  inp.type = 'number'; inp.min = '1'; inp.max = '300'; inp.step = '1'; inp.inputMode = 'numeric'; inp.value = W.inglesTotal;
  inp.setAttribute('aria-label', 'Número de temas de inglés');
  inp.oninput = ()=>{ const n = Math.round(Number(inp.value)); if(n >= 1 && n <= 300){ W.inglesTotal = n; pinta(); edMarcarSucio(); } };
  inp.onchange = ()=>{ edRepintar(); };
  box.appendChild(menos); box.appendChild(inp); box.appendChild(mas); box.appendChild(lbl);
  pinta();
  body.appendChild(box);
}
function edPsico(body){
  const W = edW();
  body.appendChild(_e('div', 'ed-ayuda', 'Sale uno por cada lunes y miércoles de estudio, en este orden (exámenes por año y modelo, Guardias primero y luego Suboficiales).'));
  W.psico.forEach((t, i)=>{
    const row = _e('div', 'ed-row ed-psico');
    row.appendChild(_e('div', 'ed-num', String(i+1)));
    const campos = _e('div', 'ed-campos');
    campos.appendChild(_edInput(t.nombre, 'Nombre (p. ej. 2027 · Modelo A · Guardias)', v=>{ t.nombre = v; }));
    row.appendChild(campos);
    row.appendChild(_edAcciones(W.psico, i));
    body.appendChild(row);
  });
  const add = _e('div', 'ed-add');
  const a1 = _e('button', 'btn small', '➕ Añadir examen'); a1.type = 'button';
  a1.onclick = ()=>{ W.psico.push({nombre:'Examen '+(W.psico.length+1), _o:null}); edCambio(); };
  add.appendChild(a1);
  body.appendChild(add);
}
function edIexam(body){
  const W = edW();
  body.appendChild(_e('div', 'ed-ayuda', 'Sale uno cada día de estudio, en este orden (Guardias primero y luego Suboficiales). Cada uno lleva su nota sobre 20.'));
  W.iexam.forEach((t, i)=>{
    const row = _e('div', 'ed-row ed-psico');
    row.appendChild(_e('div', 'ed-num', String(i+1)));
    const campos = _e('div', 'ed-campos');
    campos.appendChild(_edInput(t.nombre, 'Nombre (p. ej. 2027 · 1A · Guardias)', v=>{ t.nombre = v; }));
    row.appendChild(campos);
    row.appendChild(_edAcciones(W.iexam, i));
    body.appendChild(row);
  });
  const add = _e('div', 'ed-add');
  const a1 = _e('button', 'btn small', '➕ Añadir examen de inglés'); a1.type = 'button';
  a1.onclick = ()=>{ W.iexam.push({nombre:'Examen '+(W.iexam.length+1), _o:null}); edCambio(); };
  add.appendChild(a1);
  body.appendChild(add);
}
function edOexam(body){
  const W = edW();
  body.appendChild(_e('div', 'ed-ayuda', 'Sale uno cada día de estudio, en este orden. No llevan nota: cada vuelta es Apto o No apto.'));
  W.oexam.forEach((t, i)=>{
    const row = _e('div', 'ed-row ed-psico');
    row.appendChild(_e('div', 'ed-num', String(i+1)));
    const campos = _e('div', 'ed-campos');
    campos.appendChild(_edInput(t.nombre, 'Nombre (p. ej. 2027 · 1A)', v=>{ t.nombre = v; }));
    row.appendChild(campos);
    row.appendChild(_edAcciones(W.oexam, i));
    body.appendChild(row);
  });
  const add = _e('div', 'ed-add');
  const a1 = _e('button', 'btn small', '➕ Añadir examen de ortografía'); a1.type = 'button';
  a1.onclick = ()=>{ W.oexam.push({nombre:'Examen '+(W.oexam.length+1), _o:null}); edCambio(); };
  add.appendChild(a1);
  body.appendChild(add);
}
const _edGenAbiertos = new Set();
function edGeneral(body){
  const W = edW();
  body.appendChild(_e('div', 'ed-ayuda', 'Es el catálogo de teoría que sale en el desplegable «Añadir tema» de Conocimientos, en la pestaña Arrastre. No afecta al calendario ni a tus notas. Escribe un subtema por línea.'));
  W.general.forEach((t, i)=>{
    const card = _e('div', 'block-card ed-block');
    const head = _e('div', 'block-head');
    const title = _e('div', 'block-title');
    title.appendChild(_e('div', 'block-num', t.num ? String(t.num).slice(0,4) : '?'));
    const info = _e('div');
    info.appendChild(_e('h4', '', t.titulo || '(sin título)'));
    info.appendChild(_e('div', 'kind', (t.subtemas || []).length+' subtema'+((t.subtemas || []).length === 1 ? '' : 's')));
    title.appendChild(info); head.appendChild(title);
    const chev = _e('div', 'chev', _edGenAbiertos.has(t) ? '▴' : '▾'); head.appendChild(chev);
    head.setAttribute('role', 'button'); head.setAttribute('tabindex', '0');
    const bd = _e('div', 'block-body'+(_edGenAbiertos.has(t) ? ' open' : ''));
    head.onclick = ()=>{ const ab = bd.classList.toggle('open'); chev.textContent = ab ? '▴' : '▾'; if(ab) _edGenAbiertos.add(t); else _edGenAbiertos.delete(t); };
    head.onkeydown = (ev)=>{ if(ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); head.onclick(); } };
    const campos = _e('div', 'ed-campos');
    campos.appendChild(_edInput(t.num, 'Número (p. ej. 4.1)', v=>{ t.num = v; }, 'ed-clase'));
    campos.appendChild(_edInput(t.titulo, 'Título del tema', v=>{ t.titulo = v; }));
    const row = _e('div', 'ed-row'); row.appendChild(campos); row.appendChild(_edAcciones(W.general, i));
    bd.appendChild(row);
    const ta = _e('textarea', 'ed-input ed-sub'); ta.rows = Math.min(10, Math.max(3, (t.subtemas || []).length+1));
    ta.placeholder = 'Subtemas, uno por línea (opcional)'; ta.setAttribute('aria-label', 'Subtemas');
    ta.value = (t.subtemas || []).join('\n');
    ta.oninput = ()=>{ t.subtemas = ta.value.split('\n'); edMarcarSucio(); };
    bd.appendChild(ta);
    card.appendChild(head); card.appendChild(bd); body.appendChild(card);
  });
  const add = _e('div', 'ed-add');
  const a1 = _e('button', 'btn small', '➕ Añadir tema de teoría'); a1.type = 'button';
  a1.onclick = ()=>{ const t = {num:String(W.general.length+1), titulo:'NUEVO TEMA', subtemas:[]}; W.general.push(t); _edGenAbiertos.add(t); edCambio(); };
  add.appendChild(a1); body.appendChild(add);
}
function edSeccion(host, key, titulo, build){
  const d = _e('div'); host.appendChild(d);
  renderAccordionSection(d, key, titulo, build);
}

/* ---------- Barra de estado y acciones ---------- */
function edBarra(){
  const barra = _e('div', 'ed-barra');
  const estado = _e('div', 'ed-estado'); estado.setAttribute('aria-live', 'polite');
  const botones = _e('div', 'ed-botones');
  const g = _e('button', 'btn ed-guardar', 'Guardar cambios'); g.type = 'button'; g.onclick = edGuardar;
  const d = _e('button', 'btn ghost ed-descartar', 'Descartar'); d.type = 'button'; d.onclick = edDescartar;
  botones.appendChild(g); botones.appendChild(d);
  barra.appendChild(estado); barra.appendChild(botones);
  return barra;
}
function edActualizarBarra(){
  const sucio = _ed.sucio;
  let texto = 'Sin cambios: este es tu temario actual.';
  if(sucio){
    const r = _ed.W ? edResumen(_ed.W) : [];
    texto = 'Cambios sin guardar'+(r.length ? ' · '+r.join(' · ') : ' (textos)');
  }
  document.querySelectorAll('.ed-barra').forEach(b=>{
    b.classList.toggle('sucio', sucio);
    const st = b.querySelector('.ed-estado'); if(st) st.textContent = texto;
    const g = b.querySelector('.ed-guardar'); if(g) g.disabled = !sucio;
    const d = b.querySelector('.ed-descartar'); if(d) d.disabled = !sucio;
  });
}
function edPintarAvisos(){
  const box = document.getElementById('edAvisos'); if(!box) return;
  box.innerHTML = '';
  if(_ed.errores.length){
    const e = _e('div', 'ed-aviso err');
    e.appendChild(_e('strong', '', 'Hay que corregir esto antes de guardar:'));
    const ul = _e('ul'); _ed.errores.forEach(x=> ul.appendChild(_e('li', '', x))); e.appendChild(ul);
    box.appendChild(e);
  }
  if(_ed.avisos.length){
    const w = _e('div', 'ed-aviso warn');
    w.appendChild(_e('strong', '', 'Ojo (se puede guardar igual):'));
    const ul = _e('ul'); _ed.avisos.forEach(x=> ul.appendChild(_e('li', '', x))); w.appendChild(ul);
    box.appendChild(w);
  }
}
function edDescartar(){
  if(!_ed.sucio) return;
  if(!confirm('¿Descartar los cambios que no has guardado y volver a tu temario actual?')) return;
  _ed.W = null; _ed.sucio = false; _ed.errores = []; _ed.avisos = [];
  renderEditorTemario();
  showToast('Cambios descartados');
}
// Carga el temario de serie en el borrador (sin guardar). Cada elemento hereda la posición del que
// ocupa ahora ese mismo sitio, para que las notas se queden donde están en vez de perderse.
function edRestaurarOriginal(){
  if(!confirm('Se cargará en el editor el temario original de la app (todavía no se guarda nada; podrás revisarlo y pulsar «Guardar cambios», o «Descartar»).\n\nLas notas y vueltas se quedan en la misma posición que ocupan ahora. ¿Seguimos?')) return;
  const D = TEMARIO_DEFECTO;
  const mismoTipo = (a, b)=> !!a && ((a.type || '') === (b.type || ''));
  const W = {
    bloques:{}, gravesOrder:D.gravesOrder.slice(), mgravesOrder:D.mgravesOrder.slice(), leves:[], inglesTotal:D.inglesTotal, psico:[], iexam:[], oexam:[], general:_clonTemario(D.general),
    _numsOriginales:Object.keys(BLOCKS).map(Number), _inglesOrig:INGLES_TOTAL
  };
  Object.keys(D.bloques).forEach(k=>{
    const actual = BLOCKS[k];
    W.bloques[k] = {temas:D.bloques[k].temas.map((t,i)=> Object.assign(_clonTemario(t), {_o:(actual && mismoTipo(actual.temas[i], t)) ? i : null}))};
  });
  D.leves.forEach((t,i)=>{ W.leves.push(Object.assign(_clonTemario(t), {_o:mismoTipo(LEVES[i], t) ? i : null})); });
  D.psico.forEach((n,i)=>{ W.psico.push({nombre:n, _o:i < PSICO_ITEMS.length ? i : null}); });
  D.iexam.forEach((n,i)=>{ W.iexam.push({nombre:n, _o:i < INGLES_EXAMS.length ? i : null}); });
  D.oexam.forEach((n,i)=>{ W.oexam.push({nombre:n, _o:i < ORTO_EXAMS.length ? i : null}); });
  _ed.W = W; _ed.sucio = true; _ed.errores = []; _ed.avisos = [];
  renderEditorTemario();
  showToast('Temario original cargado en el editor. Revisa y guarda.');
}
function edGuardar(){
  const W = edW();
  const T = edATemario(W);
  const v = validarTemario(T);
  _ed.errores = v.errores; _ed.avisos = v.avisos;
  edPintarAvisos();
  if(v.errores.length){
    showToast('Hay cosas que corregir antes de guardar');
    const box = document.getElementById('edAvisos'); if(box) box.scrollIntoView({block:'center', behavior:'smooth'});
    return;
  }
  if(JSON.stringify(T) === _temarioSigAplicado){
    _ed.sucio = false; _ed.W = null; renderEditorTemario();
    showToast('No había nada que cambiar');
    return;
  }
  const mapa = edMapa(W);
  const reflujo = edHayReflujo(W);
  const riesgo = edDatosEnRiesgo(mapa);
  const resumen = edResumen(W);
  let msg = 'Vas a guardar tu temario nuevo.'+(resumen.length ? '\n\n• '+resumen.join('\n• ') : '');
  if(reflujo){
    msg += '\n\n⚠️ Has añadido, quitado o movido cosas, así que el calendario recalculará qué toca cada día con el nuevo orden/tamaño (también en días que ya pasaron). Las notas y vueltas de cada tema se mueven con él.';
    msg += '\n\nTe recomiendo descargar antes una copia de seguridad (botón «Copia de seguridad» de arriba).';
  }
  if(riesgo){
    const r = prompt(msg+'\n\n🗑 Se van a eliminar '+riesgo+' tema'+(riesgo === 1 ? '' : 's')+' que tienen notas o vueltas guardadas. Esos datos se perderán.\n\nPara confirmar escribe BORRAR en mayúsculas:');
    if(r === null || r.trim() !== 'BORRAR'){ showToast('No se ha guardado nada'); return; }
  } else if(reflujo){
    if(!confirm(msg+'\n\n¿Guardar?')) return;
  }
  migrarDatosTemario(mapa);
  state.temario = T;
  aplicarTemario(T);
  try{ _catRecCache = null; }catch(e){}
  invalidatePlan();
  invalidarClasesDerivadas();
  _ed.W = null; _ed.sucio = false; _ed.errores = []; _ed.avisos = [];
  scheduleSave();
  renderAll();
  renderEditorTemario();
  showToast('Temario guardado');
}

/* ---------- Pintado de la pestaña ---------- */
function renderEditorTemario(){
  const host = document.getElementById('editorTemarioHost');
  if(!host) return;
  const W = edW();
  host.innerHTML = '';

  const intro = _e('div', 'ed-intro');
  intro.appendChild(_e('h3', '', 'Editar el temario'));
  const p = _e('p', '', 'Aquí puedes cambiar lo que estudias: renombrar, mover, añadir o quitar bloques, temas, leves, temas de inglés y psicotécnicos. La lógica del calendario es la de siempre; solo cambia el contenido. Nada se aplica hasta que pulses «Guardar cambios».');
  intro.appendChild(p);
  const ul = _e('ul', 'ed-lista');
  [
    'Renombrar, cambiar la clase o el color: no mueve nada del calendario.',
    'Añadir, quitar o mover: el calendario recalcula qué toca cada día con el nuevo orden/tamaño (incluidos los días pasados). Tus notas y vueltas viajan con cada tema.',
    'Quitar un tema borra sus notas y vueltas (te avisa antes y te pide confirmación).'
  ].forEach(x=> ul.appendChild(_e('li', '', x)));
  intro.appendChild(ul);
  const util = _e('div', 'ed-util');
  const bk = _e('button', 'btn small ghost', '⬇️ Copia de seguridad'); bk.type = 'button';
  bk.title = 'Descarga todos tus datos en un archivo JSON'; bk.onclick = ()=>{ try{ exportBackup(); }catch(e){ showToast('No se pudo exportar la copia'); } };
  const rs = _e('button', 'btn small ghost', '↺ Restaurar temario original'); rs.type = 'button'; rs.onclick = edRestaurarOriginal;
  util.appendChild(bk); util.appendChild(rs);
  intro.appendChild(util);
  host.appendChild(intro);

  host.appendChild(edBarra());
  const avisos = _e('div'); avisos.id = 'edAvisos'; host.appendChild(avisos);

  const nG = W.gravesOrder.length, nM = W.mgravesOrder.length;
  edSeccion(host, 'ed_graves', 'Bloques graves · '+nG, body=> edBloquesFamilia(body, true));
  edSeccion(host, 'ed_mgraves', 'Bloques menos graves · '+nM, body=> edBloquesFamilia(body, false));
  edSeccion(host, 'ed_leves', 'Leves · '+W.leves.length, body=> edLeves(body));
  edSeccion(host, 'ed_ingles', 'Inglés · '+W.inglesTotal+' temas', body=> edIngles(body));
  edSeccion(host, 'ed_iexam', 'Exámenes de inglés · '+W.iexam.length, body=> edIexam(body));
  edSeccion(host, 'ed_oexam', 'Exámenes de ortografía · '+W.oexam.length, body=> edOexam(body));
  edSeccion(host, 'ed_psico', 'Psicotécnicos · '+W.psico.length, body=> edPsico(body));
  edSeccion(host, 'ed_general', 'Temario general (teoría) · '+W.general.length, body=> edGeneral(body));

  host.appendChild(edBarra());
  edPintarAvisos();
  edActualizarBarra();
}

/* ===================== INIT ===================== */
function renderAll(){
  _renderAllEnCurso = true;
  try{
  invalidarClasesDerivadas();
  procesarSincronizacionesClaseVencidas(); // marca ya las vueltas cuyo día ha quedado atrás
  renderMonthBar();
  renderLegend();
  renderNotasPendientes();
  renderCalendar();
  renderBlocks();
  renderLeves();
  renderIngles();
  renderIexam();
  renderOexam();
  renderPsico();
  renderOrto();
  renderNotasArchivo();
  renderRecuperar();
  renderClasesConocimientos();
  renderClasesIngles();
  renderClasesPsico();
  renderClasesOrtoGram();
  renderClasesSeminarios();
  renderClasesPendientes();
  renderClasesCalMonthBar();
  renderClaseCalendar();
  renderSimulacrosList();
  renderSimulacrosPendientes();
  renderSimCalMonthBar();
  renderSimCalendar();
  renderTodoCalMonthBar();
  renderTodoCalLegend();
  renderTodoCalendar();
  renderTiempoCalMonthBar();
  renderTiempoCalendar();
  renderPersonalCalMonthBar();
  renderPersonalCalendar();
  aplicarContadores(document);
  renderBackupReminder();
  renderUndoBar();
  renderVistaSimpleBox();
  renderCiclo();
  renderRitmo();
  renderFlojos();
  renderProgreso();
  renderMarcas();
  renderEntrenos();
  renderAjustes();
  renderSyncBox();
  renderAccountBox();
  if(isAdmin) renderAdminBox();
  renderSecurity();
  renderThemeBox();
  renderRecuperarAjBox();
  renderDataSizeBox();
  renderBackupBox();
  renderHistoryBox();
  } finally { _renderAllEnCurso = false; }
}
// Qué hay que repintar en cada pestaña (mismo orden que renderAll).
const RENDER_PESTANA = {
  calendario(){
    renderMonthBar(); renderLegend(); renderNotasPendientes(); renderCalendar();
    renderClasesCalMonthBar(); renderClaseCalendar(); renderClasesPendientes();
    renderSimCalMonthBar(); renderSimCalendar(); renderSimulacrosPendientes();
    renderTodoCalMonthBar(); renderTodoCalLegend(); renderTodoCalendar();
    renderPersonalCalMonthBar(); renderPersonalCalendar();
  },
  clases(){ renderClasesConocimientos(); renderClasesIngles(); renderClasesPsico(); renderClasesOrtoGram(); renderClasesSeminarios(); },
  temario(){ renderBlocks(); renderLeves(); renderIngles(); renderIexam(); renderOexam(); renderPsico(); renderOrto(); renderNotasArchivo(); },
  simulacros(){ renderSimulacrosList(); },
  entrenos(){ renderMarcas(); renderEntrenos(); },
  progreso(){ renderCiclo(); renderRitmo(); renderFlojos(); renderProgreso(); },
  arrastre(){ renderArrastre(); },
  recuperar(){ renderRecuperar(); },
  ajustes(){ renderAjustes(); renderDataSizeBox(); }   // resumen de días/estadísticas (el resto de cajas de Ajustes no depende de los datos)
};
function repintarPestana(tab){
  const fn = RENDER_PESTANA[tab];
  if(!fn) return;
  try{ fn(); }catch(err){ try{ console.error('Error al actualizar la pestaña '+tab, err); }catch(e){} }
}
function actualizarVistasAhora(){
  _vistasTimer = null;
  if(typeof _appStarted === 'undefined' || !_appStarted || !_tabsSucias.size) return;
  const activa = pestanaActiva();
  _refrescandoVistas = true;
  const antesRenderAll = _renderAllEnCurso;
  _renderAllEnCurso = true;
  try{
    invalidarClasesDerivadas();
    procesarSincronizacionesClaseVencidas();
    try{ renderHomeDash(); }catch(err){ try{ console.error(err); }catch(e){} }
    // Pestañas que no estás viendo: se ponen al día en segundo plano.
    Array.from(_tabsSucias).forEach(tab=>{
      if(tab === activa) return;
      repintarPestana(tab);
      _tabsSucias.delete(tab);
    });
    // La que estás viendo: solo si no estás escribiendo. Temario no hace falta repintarlo (lo que se
    // edita ahí no cambia nada dentro de la propia pestaña, y así no se te pliegan los bloques).
    if(_tabsSucias.has(activa) && (activa === 'temario' || !usuarioEditando())){
      if(activa !== 'temario') repintarPestana(activa);
      _tabsSucias.delete(activa);
    }
  } finally {
    _renderAllEnCurso = antesRenderAll;
    _refrescandoVistas = false;
  }
  // Si estabas escribiendo, la pestaña activa queda para cuando termines.
  if(_tabsSucias.size){
    clearTimeout(_vistasTimer);
    _vistasTimer = setTimeout(actualizarVistasAhora, VISTAS_REINTENTO_MS);
  }
}
// Al cambiar de pestaña, si quedaba algo por pintar en ella, se pinta al entrar (nunca ves datos viejos).
function alEntrarEnPestana(tab){
  if(!_tabsSucias.has(tab)) return;
  _refrescandoVistas = true;
  const antes = _renderAllEnCurso; _renderAllEnCurso = true;
  try{
    invalidarClasesDerivadas();
    procesarSincronizacionesClaseVencidas();
    repintarPestana(tab);
    _tabsSucias.delete(tab);
  } finally { _renderAllEnCurso = antes; _refrescandoVistas = false; }
}
// Al terminar de escribir en un campo, se pone al día lo que hubiera quedado pendiente.
document.addEventListener('focusout', ()=>{
  if(_tabsSucias.size){ clearTimeout(_vistasTimer); _vistasTimer = setTimeout(actualizarVistasAhora, VISTAS_REINTENTO_MS); }
});
// Otro dispositivo: se comprueba cada minuto mientras la app está a la vista.
setInterval(()=>{ if(!document.hidden) checkForRemoteChanges(); }, 60000);

// Por si la app se queda abierta y cruza la medianoche: revisamos cada minuto (y al volver
// a primer plano) si alguna sincronización diferida de Clases ya ha vencido, para que la
// vuelta se marque sola sin que haga falta recargar la página.
setInterval(()=>{ procesarSincronizacionesClaseVencidas(); }, 60000);
document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) procesarSincronizacionesClaseVencidas(); });
// Segunda mitad del arranque: construye la interfaz normal una vez sabemos qué mostrar
// (usuario aprobado, datos cargados y, si tenía PIN, ya desbloqueado).
function startApp(){
  const keys = sortedMonthKeys();
  const now = new Date();
  const todayKey = now.getFullYear()+'-'+pad2(now.getMonth()+1);
  currentMonthKey = keys.includes(todayKey) ? todayKey : (keys.length ? keys[keys.length-1] : null);
  renderAll();
  // Al abrir la app, nos aseguramos de estar en la pestaña Calendario. El día de hoy ya
  // queda resaltado con su borde propio (clase .today) — no desplazamos la vista hacia él,
  // así se ve la página desde arriba tal cual, sin saltos automáticos.
  const calBtn = document.querySelector('.tab-btn[data-tab="calendario"]');
  if(calBtn) calBtn.click();
  // Por si en la última sesión se hicieron cambios sin conexión y la app se cerró antes de
  // poder subirlos a Firebase: si ahora hay conexión, los sincronizamos de inmediato.
  if(hasPendingSync()){
    if(navigator.onLine) trySyncPending();
    else setSaveStatus('error', 'Sin conexión · se guardará al reconectar');
  }
  // Aviso del test de arrastre (solo en días de estudio y si aún no está hecho). Pequeño retraso
  // para que la pantalla ya esté pintada cuando aparezca.
  _appStarted = true;
  setTimeout(()=>{ maybeAskArrastreTest(true); }, 700);
}
(async function init(){
  if(!firebaseOk){ renderConfigNeeded(); return; }
  const approvedUser = await firebaseAuthReady;
  if(!firebaseUser){ renderAuthScreen(); return; }
  if(!approvedUser){ renderPendingScreen(); return; }
  // Cada cuenta aprobada tiene su propio planning, identificado por su uid: no hay dos
  // cuentas que puedan compartir ni pisarse los datos, ni falta ningún código manual.
  accessCode = firebaseUser.uid;
  syncEmailVerifiedFlag(); // no bloqueante: se hace en paralelo, no hace falta esperarla
  await loadState();
  if(state.settings.pinHash){
    let localHash = null;
    try{ localHash = localStorage.getItem(unlockKeyName()); }catch(e){}
    unlocked = (localHash === state.settings.pinHash);
  } else {
    unlocked = true;
  }
  if(!unlocked){ renderPinGate(); return; }
  startApp();
})();

/* ===================== PWA: registro del service worker ===================== */
if('serviceWorker' in navigator){
  window.addEventListener('load', ()=>{
    navigator.serviceWorker.register('service-worker.js').then((reg)=>{
      // Los navegadores solo miran si hay versión nueva al abrir la página (y de vez en cuando).
      // Para apps que se dejan abiertas días (como esta en el móvil), se comprueba además cada
      // 30 minutos y al volver a primer plano, y así el aviso llega enseguida.
      const buscarVersionNueva = ()=>{ try{ reg.update().catch(()=>{}); }catch(e){} };
      setInterval(buscarVersionNueva, 30*60*1000);
      document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) buscarVersionNueva(); });
      // Si el navegador detecta un service-worker.js distinto al que ya tenías (porque he
      // publicado una actualización), avisamos con una franja para que la persona recargue
      // cuando le venga bien, en vez de seguir usando en silencio una versión vieja de la app
      // hasta que recargue la pestaña por otro motivo.
      reg.addEventListener('updatefound', ()=>{
        const nuevo = reg.installing;
        if(!nuevo) return;
        nuevo.addEventListener('statechange', ()=>{
          if(nuevo.state === 'installed' && navigator.serviceWorker.controller){
            renderUpdateAvailableBanner();
          }
        });
      });
    }).catch((e)=> console.error('Service worker no registrado', e));
  });
}
function renderUpdateAvailableBanner(){
  if(document.getElementById('updateAvailableBanner')) return;
  const banner = document.createElement('div');
  banner.id = 'updateAvailableBanner';
  banner.setAttribute('role', 'status');
  banner.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:9999;background:var(--amber);color:#1b2b1f;padding:calc(10px + env(safe-area-inset-top,0px)) 16px 10px;font-family:var(--font-mono);font-size:12px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;';
  // «Actualizar ahora» guarda lo que tengas pendiente y recarga la página con la versión nueva.
  // «Después» cierra el aviso; la versión nueva se cargará sola la próxima vez que abras la app.
  banner.innerHTML = `
    <span>Hay una versión nueva de la app.</span>
    <span style="display:flex;gap:8px;">
      <button class="btn small" id="updateAvailableNowBtn" style="background:#1b2b1f;color:var(--amber-ink);font-weight:700;">Actualizar ahora</button>
      <button class="btn small ghost" id="updateAvailableCloseBtn" style="border-color:#1b2b1f;color:#1b2b1f;">Después</button>
    </span>`;
  document.body.appendChild(banner);
  document.getElementById('updateAvailableCloseBtn').onclick = ()=> banner.remove();
  document.getElementById('updateAvailableNowBtn').onclick = async (e)=>{
    const btn = e.currentTarget;
    btn.disabled = true; btn.textContent = 'Actualizando…';
    try{
      // Antes de recargar, se guarda lo pendiente (máximo 4 s de espera, por si no hay conexión).
      clearTimeout(saveTimer);
      if(firebaseOk && accessCode){
        await Promise.race([doSave(), new Promise(r=> setTimeout(r, 4000))]);
      }
    }catch(err){ try{ console.error(err); }catch(e2){} }
    location.reload();
  };
}

/* ===================== PWA: banner para instalar la app en pantalla de inicio =====================
   Discreto y de una sola vez: se muestra la primera vez que se detecta que se puede instalar
   (Android/Chrome vía "beforeinstallprompt", o iOS Safari con instrucciones manuales, que no
   dispara ese evento), y ya no vuelve a salir en cuanto se cierra o se acepta, quede o no
   instalada al final. No se muestra si la app ya se está usando instalada (modo standalone). */
(function(){
  const DISMISS_KEY = 'ob_install_banner_dismissed';
  try{ if(localStorage.getItem(DISMISS_KEY) === '1') return; }catch(e){}

  const yaInstalada = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
    || window.navigator.standalone === true; // navigator.standalone: Safari/iOS
  if(yaInstalada) return;

  function dismiss(){
    try{ localStorage.setItem(DISMISS_KEY, '1'); }catch(e){}
    const b = document.getElementById('installAppBanner');
    if(b) b.remove();
  }

  function showBanner(innerHtml, onAccept){
    if(document.getElementById('installAppBanner')) return;
    const banner = document.createElement('div');
    banner.id = 'installAppBanner';
    banner.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:9998;background:var(--bg-panel-2);border-top:1px solid var(--amber);color:var(--cream);padding:10px 16px;font-family:var(--font-mono);font-size:12px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;';
    banner.innerHTML = innerHtml;
    document.body.appendChild(banner);
    const closeBtn = document.getElementById('installAppCloseBtn');
    if(closeBtn) closeBtn.onclick = dismiss;
    const acceptBtn = document.getElementById('installAppAcceptBtn');
    if(acceptBtn && onAccept) acceptBtn.onclick = onAccept;
  }

  // Android / Chrome / Edge: el navegador dispara este evento cuando la web ya cumple los
  // requisitos técnicos para instalarse (manifest + service worker + servida por https).
  // Sin este listener, ningún navegador ofrece nunca instalarla por su cuenta.
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e)=>{
    e.preventDefault();
    deferredPrompt = e;
    showBanner(
      '<span>📲 Puedes instalar Operación Baeza como app en tu móvil, para abrirla directamente sin pasar por el navegador.</span>'+
      '<span style="display:flex;gap:8px;">'+
        '<button class="btn small" id="installAppAcceptBtn">Instalar</button>'+
        '<button class="btn small ghost" id="installAppCloseBtn">Ahora no</button>'+
      '</span>',
      async ()=>{
        const b = document.getElementById('installAppBanner');
        if(b) b.remove();
        deferredPrompt.prompt();
        try{ await deferredPrompt.userChoice; }catch(err){}
        deferredPrompt = null;
        // Tanto si acepta como si rechaza en el diálogo nativo, no insistimos más con el banner.
        try{ localStorage.setItem(DISMISS_KEY, '1'); }catch(e){}
      }
    );
  });

  // iOS Safari nunca dispara "beforeinstallprompt" ni permite instalar con un clic: hay que
  // guiar a mano por el menú Compartir. Se comprueba que sea Safari de verdad (no Chrome/Firefox
  // en iOS, que usan el motor de Safari por dentro pero tampoco pueden instalar así).
  const ua = navigator.userAgent || '';
  const esIOS = /iphone|ipad|ipod/i.test(ua);
  const esSafari = /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
  if(esIOS && esSafari){
    showBanner(
      '<span>📲 Para instalar Operación Baeza en tu iPhone/iPad: pulsa el botón Compartir de Safari y elige «Añadir a pantalla de inicio».</span>'+
      '<button class="btn small ghost" id="installAppCloseBtn">Entendido</button>'
    );
  }
})();

/* ===================== Captura de errores globales =====================
   Antes, si algo reventaba en tiempo de ejecución (un fallo inesperado, un cálculo que
   rompiera algo), no había ningún aviso: la app se quedaba "rota" en silencio y la única
   pista era abrir la consola del navegador. Esto no cambia NINGÚN comportamiento existente
   ni interfiere con nada: solo escucha errores que ya estaban ocurriendo y, como mucho, avisa
   una vez por carga de página con un toast discreto (el detalle completo sigue yendo a la
   consola, por si algún día hace falta depurarlo). */
(function(){
  let avisado = false; // un único aviso por carga de página, para no bombardear con toasts
  function avisar(origen, detalle){
    try{ console.error('[Operación Baeza · '+origen+']', detalle); }catch(e){}
    if(avisado) return;
    avisado = true;
    try{
      if(typeof showToast === 'function'){
        showToast('⚠️ Algo ha ido mal. Si algo no responde, prueba a recargar la página.');
      }
    }catch(e){}
  }
  window.addEventListener('error', (event)=>{
    avisar('error', (event && (event.error || event.message)) || event);
  });
  window.addEventListener('unhandledrejection', (event)=>{
    avisar('promesa sin capturar', event && event.reason);
  });
})();

/* ===================== Aviso al cerrar con cambios sin sincronizar =====================
   Si hay algo guardado solo en este dispositivo pero aún no confirmado en la nube (por
   ejemplo, escribiste sin conexión), el navegador pregunta antes de cerrar/recargar la
   pestaña, para que no se te olvide que falta subirlo. No afecta a nada si no hay nada
   pendiente: en ese caso este aviso ni siquiera aparece. */
window.addEventListener('beforeunload', (event)=>{
  try{
    if(typeof hasPendingSync === 'function' && hasPendingSync()){
      event.preventDefault();
      event.returnValue = '';
    }
  }catch(e){}
});
