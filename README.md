# Operación Baeza — notas de mantenimiento

Planificador de estudio y entrenos para la oposición de Guardia Civil. PWA estática
(HTML + JS, sin build ni frameworks) con los datos guardados en Firebase Firestore.

## Datos del proyecto

- **Proyecto Firebase:** `plan-29e7c`
- **Consola Firebase:** https://console.firebase.google.com/project/plan-29e7c
- **Dónde vive la web:** GitHub Pages, repo: _(anota aquí la URL de tu repo)_
- **URL pública de la app:** _(anota aquí tu enlace de GitHub Pages, algo tipo
  `https://tu-usuario.github.io/tu-repo/`)_
- **Tu código de acceso:** _(NO lo pongas aquí si vas a subir este README a un repo
  público en GitHub — guárdalo aparte, en un gestor de contraseñas o una nota privada)_

## Archivos del proyecto

| Archivo               | Para qué sirve                                                |
|------------------------|----------------------------------------------------------------|
| `index.html`           | Estructura HTML de la app (referencia a `styles.css` y `app.js`) |
| `styles.css`           | Todos los estilos (CSS) de la app                               |
| `app.js`               | Toda la lógica (JS) de la app                                  |
| `escudo-izquierdo.png` / `escudo-derecho.png` | Escudos de la cabecera (imagen blanca con transparencia: se ven "en blanco" si las abres sobre fondo blanco, pero se ven bien en la app porque el fondo es oscuro) |
| `manifest.json`        | Metadatos de la PWA (nombre, iconos, colores)                  |
| `service-worker.js`    | Caché offline del "app shell"                                  |
| `icon-192.png` / `icon-512.png` | Iconos de la app (escudo de la Guardia Civil)          |
| `firestore.rules`      | Reglas de seguridad de la base de datos (se pegan en la consola de Firebase, no en GitHub Pages) |
| `firebase.json` / `.firebaserc` | Solo necesarios si algún día despliegas con Firebase Hosting en vez de (o además de) GitHub Pages |

> **Nota:** la pestaña "Tests" (banco de preguntas propio transcritas desde fotos) se
> eliminó de la app. Si en la consola de Firebase quedaban preguntas guardadas en la
> subcolección `plannings/{tu código}/testQuestions/`, ya no se usan ni se muestran en
> la app, pero no se han borrado automáticamente de la base de datos — puedes borrarlas
> a mano desde la consola de Firebase si quieres liberar espacio.

## Autenticación (cuentas reales, aprobadas por el administrador)

La app ya **no** usa login anónimo. Ahora, para entrar, cada persona crea su propia cuenta
con correo y contraseña (pantalla "Crear cuenta nueva"). Esa cuenta queda **pendiente de
aprobación** — solo ve la pantalla "Cuenta pendiente de aprobación" — hasta que tú, como
administrador, la apruebas desde el **Panel de administración** (pestaña **Ajustes**, dentro
de la app). Esto lo garantizan las reglas de `firestore.rules`, no solo la interfaz: una
cuenta sin aprobar no puede leer ni escribir ningún planning.

## Cada cuenta tiene su propio calendario

Desde este cambio, **cada cuenta ve únicamente su propio planning** — ya no existe un código
de acceso compartido que todo el mundo tenga que teclear o repetir. En cuanto una cuenta está
aprobada, su planning queda ligado automáticamente a esa cuenta (por dentro, al `uid` de
Firebase Auth), tanto en la interfaz como en `firestore.rules`: una cuenta no puede leer ni
escribir en el planning de otra persona bajo ningún concepto (salvo el administrador, para
labores de mantenimiento).

El PIN opcional (pestaña Ajustes → Seguridad) se mantiene igual que antes, como una capa extra
de protección a nivel de dispositivo. Si alguna vez alguien olvida su PIN, en la propia
pantalla de bloqueo hay un botón "¿Has olvidado el PIN? Quitarlo" que lo retira sin necesidad
de conocerlo (siempre que la sesión ya esté iniciada y aprobada).

> **Nota histórica:** el antiguo sistema de "código de acceso" compartido (donde todo el
> mundo veía el mismo calendario tecleando el mismo código) ya se migró por completo a este
> modelo por cuenta — la única cuenta que tenía datos (`alenavarrete65@gmail.com`) los importó
> una sola vez a través de una pantalla de bienvenida que existió temporalmente para ese fin.
> Esa pantalla y el permiso de leer plannings ajenos por su código ya se han retirado de la
> app y de `firestore.rules`, así que ahora mismo ninguna cuenta puede leer el planning de
> otra bajo ningún concepto. Si en algún momento excepcional hiciera falta traer datos de un
> documento antiguo a una cuenta nueva, el administrador puede copiarlos a mano desde la
> consola de Firebase (Firestore Database → Datos → colección `plannings`).

**⚠️ Acción necesaria una sola vez — conviértete en administrador:**
1. **Pega las reglas nuevas**: Firebase Console → tu proyecto → **Firestore Database** →
   pestaña **Reglas** → copia el contenido de `firestore.rules` de este proyecto → pega →
   **Publicar**.
2. **Entra en la app** con tu correo y contraseña habituales (créala si no la tienes; si ya
   usabas la app, con solo iniciar sesión se crea tu perfil automáticamente). Verás la
   pantalla "Cuenta pendiente de aprobación" — es normal, sigue al paso 3.
3. Ve a Firebase Console → **Firestore Database** → pestaña **Datos** → colección **`users`**
   → busca el documento cuyo ID es tu `uid` (verás tu correo dentro). Cambia a mano los
   campos `aprobado` y `esAdmin` de `false` a `true`, y guarda.
4. Vuelve a la app y recarga la página. Ya deberías entrar con normalidad y ver el **Panel de
   administración** dentro de la pestaña Ajustes.

**Aprobar gente nueva a partir de ahora:** cuando alguien cree una cuenta, aparecerá sola en
el bloque "Pendientes" del Panel de administración la próxima vez que entres. Pulsa
**Aprobar** junto a su correo para darle acceso, o **Revocar acceso** para quitárselo más
adelante. El rol de administrador (`esAdmin`) solo se puede cambiar a mano desde la consola
de Firebase, nunca desde la app, para que nadie pueda dárselo a sí mismo.

Si tenías cuentas o accesos configurados con el sistema anónimo anterior, no hace falta que
hagas nada con ellos: dejan de tener permisos en cuanto publiques las reglas nuevas, y cada
persona simplemente crea su cuenta de correo/contraseña y espera tu aprobación.

## Cómo publicar un cambio

1. Edita los archivos que necesites (normalmente `app.js` para lógica, `styles.css` para
   estilos, o `index.html` para estructura/HTML).
2. Si tocas el `index.html`, `styles.css`, `app.js`, `manifest.json`, `service-worker.js`
   o los iconos, sube **la versión del caché** en `service-worker.js`:
   ```js
   const CACHE_NAME = 'operacion-baeza-v178'; // sube el número cada vez que despliegues
   ```
   Si no lo haces, los móviles que ya tengan la PWA instalada pueden tardar en ver
   los cambios porque siguen sirviendo la copia cacheada antigua.
3. Sube los cambios a GitHub:
   ```bash
   git add .
   git commit -m "Descripción breve del cambio"
   git push
   ```
4. Espera 1–2 minutos a que GitHub Pages despliegue, y comprueba en una pestaña de
   incógnito (para saltarte la caché del navegador) que se ve el cambio.

## Cómo actualizar las reglas de Firestore

Las reglas **no** se suben a GitHub Pages — viven en Firebase y se gestionan aparte:

1. Abre la consola de Firebase → proyecto `plan-29e7c` → **Firestore Database** → pestaña **Reglas**.
2. Copia el contenido de `firestore.rules` de este proyecto y pégalo entero, reemplazando lo que hubiera.
3. Pulsa **Publicar**.

Para comprobar que están activas, abre esta URL (debería dar error `PERMISSION_DENIED`):
```
https://firestore.googleapis.com/v1/projects/plan-29e7c/databases/(default)/documents/plannings
```

## Copia de seguridad de tus datos

Dentro de la app, en la sección de sincronización, hay un bloque **"Copia de seguridad"**
con dos botones:

- **Exportar copia (JSON):** descarga todos tus datos a un archivo. Hazlo de vez en
  cuando (por ejemplo, antes de exámenes importantes o cambios grandes en el plan).
- **Importar copia (JSON):** restaura los datos desde un archivo exportado
  anteriormente. **Sustituye todo lo que hubiera**, así que úsalo con cuidado.

Esta copia es independiente de Firebase: te sirve si algún día pierdes el código de
acceso, se borra el proyecto de Firebase, o simplemente quieres tener un respaldo
local.

## Copias automáticas en la nube (últimos 7 días)

Además de la copia JSON manual, la app guarda automáticamente, como mucho una vez al día,
una instantánea de cómo estaban tus datos ese día. Se conservan las últimas 7. Puedes verlas
y restaurar cualquiera desde Ajustes → **"Copias automáticas en la nube"**.

Sirve sobre todo para el caso en el que borras o cambias algo por error **y ya se ha guardado**
(con lo que la copia JSON manual no ayuda si no la hiciste ese mismo día): puedes volver a como
estaban las cosas ayer, anteayer, etc. Estas copias se guardan aparte del planning principal
(en `plannings/{tu cuenta}/history/`), con las mismas reglas de seguridad: solo tu cuenta puede
verlas.

## Aviso si editas en dos dispositivos a la vez

Si tienes la app abierta en dos sitios (por ejemplo, móvil y ordenador) y guardas cambios en
uno mientras el otro sigue abierto con cambios propios sin guardar, la app te avisará con una
franja abajo del todo: puedes elegir "Usar la versión más reciente" (para no perder lo que
guardaste en el otro dispositivo) o "Seguir con lo mío" (si prefieres continuar y guardar tus
cambios encima). Si no tienes cambios sin guardar, la app simplemente adopta la versión más
reciente sin preguntarte nada.

## Verificación de correo (informativa, no bloquea el acceso)

Al crear una cuenta nueva, se envía automáticamente un correo de verificación. Esto **no**
bloquea el acceso — lo sigue decidiendo el administrador al aprobar la cuenta, igual que
siempre — pero en el Panel de administración (Ajustes) verás junto a cada cuenta pendiente si
ya confirmó su correo o no, como una señal extra antes de aprobarla. Cada persona puede ver su
propio estado y reenviarse el correo desde Ajustes → Cuenta.

## Aviso de cuenta(s) pendiente(s) de aprobar

Como administrador, ya no hace falta que entres a mirar el Panel de administración "por si
acaso": si hay alguna cuenta nueva esperando aprobación, verás un número en rojo junto a la
pestaña **Ajustes** en cuanto abras la app.

## Aviso de nueva versión de la app disponible

Cuando publiques un cambio (subiendo `index.html`/`styles.css`/`app.js`/`service-worker.js`
nuevos), quien tenga
la app ya abierta verá una franja arriba avisando de que hay una versión nueva, con un botón
para recargar cuando le venga bien. Así no se queda usando en silencio una versión vieja hasta
que recargue la pestaña por otro motivo.

## La nota del test, el comentario y la vuelta: todo desde el día del calendario

Al lado del desplegable de vuelta (Pendiente / **Nota test** / No test / No tiempo / Solo
lectura) de cada bloque, leve, inglés o psicotécnico, ahora hay:

- El número de la nota del test (ya estaba, pero ahora se actualiza al momento aunque falle
  cualquier otra cosa de la app — antes, si algo fallaba al repintar, el campo del número
  podía no llegar a aparecer aunque hubieras elegido «Nota test»).
- Una **caja de texto siempre visible**, sin tener que pulsar nada para abrirla, para
  escribir el comentario de esa vuelta en concreto (dudas, fallos del test, lo que quieras
  recordar). Ya no hace falta ir a «Temario y notas» para esto.

**La vuelta queda anclada al día real en que la rellenas.** Por ejemplo: el 15 de septiembre
tocaba el Tema 4 y era la Vuelta 1 — metes ahí la nota y el comentario, y esa Vuelta 1 se
queda ligada para siempre al 15 de septiembre (verás una etiqueta **📌 15 de septiembre**
junto al nombre de la vuelta). La próxima vez que el Tema 4 vuelva a tocar en el calendario,
en otro día, se te abre automáticamente la **Vuelta 2** — sin tocar ni pisar lo que ya
guardaste el día 15, mires ese día cuando lo mires.

Si vuelves a dejar una vuelta en «Pendiente», se libera su anclaje (por si te equivocaste de
día o quieres reordenar). Este mismo anclaje y el comentario por vuelta también se ven, y se
pueden editar igual, desde «Temario y notas» — es el mismo dato en los dos sitios.

## Cuarto calendario: «Todo incluido»

Dentro de la pestaña **Calendario**, además del principal, el de clases y el de simulacros,
hay ahora un cuarto botón: **🗂️ Todo incluido**. Ninguno de los otros tres desaparece — este
es una vista más.

Junta en la misma rejilla, día a día, las tres capas, cada una con su etiqueta y solo si
tiene algo:

- **Estudio:** las tareas del día (bloque, leve, inglés, entreno, psicotécnico, orto-grama)
  con sus mismos checks de «NO completado», y la nota del día.
- **Clases:** las clases registradas ese día en el calendario de clases.
- **Simulacro:** el simulacro de ese día, si lo hay.

No guarda nada por su cuenta: lee de los mismos sitios que los otros calendarios, así que
cualquier cambio que hagas en cualquiera de ellos se ve aquí al momento, y al revés. Al
**pulsar un día se abre su ficha completa** (la misma del calendario principal), desde donde
se edita todo: estado del día, notas, clases y simulacro.

Tiene sus propias vistas **rejilla / lista** (la lista va mejor en el móvil) y sus botones de
**exportar imagen / PDF**, igual que los demás.

## Empezar de nuevo el planning desde un día («↺ Empezar de nuevo desde este día»)

En la pestaña **Calendario**, en la barra del **modo repaso final** (al lado de «Activar desde este día»),
hay un botón rojo **↺ Empezar de nuevo desde este día**. Usa el mes que estás viendo y el día que tengas en
el desplegable «Día N». Para confirmar hay que escribir **EMPEZAR** (como en «Borrar todos los datos»), y
antes de tocar nada se **descarga automáticamente una copia de seguridad** (`exportBackup()`).

Qué hace (`empezarPlanningDeNuevo()` en `app.js`, justo antes de `renderLegend()`):

- **Reinicia todas las materias desde el principio ese día:** bloques (graves y menos graves), leves,
  inglés, psicotécnicos (lunes y miércoles), examen de inglés y de ortografía. El plan se calcula en cadena
  desde el primer mes guardado, así que basta con (1) **quitar los meses anteriores** al elegido y (2) dejar
  los días previos de ese mes como **«Sin horario»** (`DESCONOCIDO`, que no avanza ningún contador). El día
  elegido pasa a ser el «día 1» de todo. No se ha tocado la lógica de `computePlan()`.
- **Borra el progreso:** «no completado», notas, marcas e historial de vueltas, clases (y su calendario y
  pendientes), simulacros, test de arrastre, tiempos y el modo repaso final (queda desactivado).
- **Conserva:** los días de descanso/trabajo/recuperación **desde esa fecha** en adelante, los entrenos
  (`entrenosLog`), el **calendario personal**, la fecha del examen, el temario editado, el PIN y el resto de
  ajustes.
- Para borrar de verdad **absolutamente todo** (incluidos los descansos/trabajos de meses futuros) sigue
  estando «Borrar todos los datos» en Ajustes.

### Empezar de nuevo POR CATEGORÍAS (y las notas se archivan)

El botón **↺ Empezar de nuevo desde este día** ahora abre un diálogo (`abrirReinicioCategorias()`): eliges
**qué categorías** reinician y **desde qué día** (por defecto, el del selector «Día N»). Categorías
(`REINICIO_CATS`): bloques graves, bloques menos graves, leves, inglés (temas), exámenes de inglés,
exámenes de ortografía, psicotécnicos y los tests Apto/No apto de ortografía y gramática. Atajos:
«Conocimientos» (graves + menos graves + leves), «Todo» y «Ninguno». Hay que escribir **EMPEZAR** y antes se
descarga una copia de seguridad.

- **Motor:** el plan lleva un contador por materia en `computePlan()` (y una copia paralela en
  `computeArrastreData()`). Cada reinicio se apunta en `state.settings.reinicios = {categoría: ['YYYY-MM-DD', …]}`
  (lista ordenada, por si se reinicia varias veces) y, al llegar a esa fecha, **solo el contador de esa categoría
  vuelve a 0** (`aplicarReiniciosCarry()` / `resetCarryCat()`; el resto sigue donde estaba). Los días anteriores
  del calendario no se tocan. Si la fecha cae en un día que no es de estudio, se aplica al siguiente día de estudio.
- **Notas archivadas, no perdidas:** antes de borrar, `archivarNotasCategorias()` copia a `state.notasArchivo`
  las notas de test, los comentarios de cada vuelta (incl. tests de inglés), el resultado Apto/No apto de los
  exámenes de ortografía, la nota general de cada tema y los tests de ortografía/gramática. Se consultan en
  **Temario y notas → 🗄️ Notas archivadas** (con botón «Descargar todo (.txt)»; entran también en las copias
  JSON). Solo es consulta: no cuentan para el planning.
- **Qué se borra de lo marcado:** vueltas y notas de esos temas (`state.ticks` / `state.notes`), los «NO completado»
  de esa categoría **desde la fecha** en adelante y los temas añadidos a mano en Arrastre de esa categoría.
- **Qué no se toca:** categorías sin marcar, días anteriores, clases, simulacros, tiempos, entrenos, calendario
  personal, modo repaso final y ajustes.
- El **reinicio completo** de siempre sigue disponible desde ese diálogo (botón de abajo) y ahora también archiva
  las notas (incluidas las notas de los días del calendario) antes de borrar.

### Empezar de nuevo las clases (por materia, sin borrar nada)

En **Calendario → Calendario de clases** (botón **↺ Empezar de nuevo las clases**) y en la pestaña **Clases** (mismo
botón en la cabecera de cada materia) se abre un diálogo (`abrirReinicioClases()`) con las materias
`REINICIO_CLASES_CATS`: conocimientos, inglés, psicotécnicos (incluidos los escritos a mano), ortografía y gramática
y seminarios, más el día desde el que empezar de nuevo (por defecto, hoy).

- Como la pestaña Clases se calcula entera desde `state.claseCal`, **no se borra nada**: cada materia guarda su fecha en
  `state.settings.reiniciosClases = {materia: ['YYYY-MM-DD', …]}` y `computeClasesDesdeCalendario()` /
  `listarSeminarios()` solo cuentan las clases desde la fecha más reciente que ya haya llegado (`inicioClasesCat()`).
  Las clases anteriores y sus notas siguen en el calendario de clases.
- Cada materia reiniciada muestra un aviso («Empezaste de nuevo el …; las N anteriores siguen en el calendario»).
- Los reinicios activos aparecen al final del diálogo con un botón **Quitar** para volver atrás.
- Un reinicio con fecha futura no hace nada hasta que llega ese día.
- El reinicio completo del planning (`empezarPlanningDeNuevo`) vacía el calendario de clases y también borra estos reinicios.

### Deshacer el último «Empezar de nuevo»

Antes de cada reinicio (por categorías, de clases o completo) la app guarda una foto de todos los datos en el propio
dispositivo (`localStorage`, clave `ob-undo-reinicio-<uid>`; si no cabe, solo en memoria) con `puntoDeshacerInicio()` /
`puntoDeshacerFin()`. Mientras exista, sale una franja fija abajo con **↩ Deshacer** (y **Ocultar**), y también el botón
**↩ Deshacer el último reinicio** junto a «Empezar de nuevo desde este día» en el calendario. `deshacerUltimoReinicio()`
devuelve todo a como estaba justo antes. Solo se guarda el último reinicio y caduca a los 7 días (`UNDO_REINICIO_DIAS`).
Si después del reinicio cambiaste otras cosas, avisa de que se perderán (compara una huella de los datos al terminar el
reinicio con la actual). Es independiente de la copia JSON que se descarga antes de reiniciar.

### Psicotécnicos especiales en días de recuperación

Cada día de estado «Recuperación» toca el siguiente apartado (en orden de fecha). Si marcas «NO hecho», el mismo apartado
pasa al siguiente día de recuperación. La marca «NO hecho» solo vale mientras ese día siga siendo de recuperación: si el día
deja de serlo, `psicoEspAsignacion()` la olvida (antes se quedaba guardada y, al volver a poner ese día como recuperación,
reaparecía en silencio y repetía el apartado en el día siguiente). En el calendario, el resumen del día muestra
«· NO hecho (pasa al siguiente día)» cuando la marca está puesta.

## Calendario personal (agenda de tareas con hora y duración)

Dentro de **Calendario** hay un botón más, colocado justo a la derecha de «Calendario de estudio»: **📝 Calendario personal**. Es una agenda aparte, solo de
notas/tareas, sin relación con el plan de estudio (no cambia nada del cálculo de bloques, leves, etc.).

- **Pulsa un día** (o «＋ Apuntar tarea», que abre hoy) para abrir su ficha: escribes la tarea, la
  **hora de inicio** y la **duración** (15 min … 4 h, o «Otra duración…» en minutos). Sin hora, la
  tarea queda como «Sin hora» arriba del día y la duración se desactiva.
- En la ficha: lista del día con casilla de **hecha**, ✎ editar y × borrar, y debajo un **horario del
  día** tipo calendario convencional (las tareas que se solapan se colocan lado a lado; si el día es
  hoy, una línea roja marca la hora actual). Pulsar un bloque del horario lo abre para editarlo.
- **Ubicación y trayecto:** cada tarea puede llevar una **ubicación** (texto libre; en la ficha sale como
  enlace que abre Google Maps con ese destino) y un **tiempo de trayecto** (5 min … 2 h, u otra cifra en
  minutos). Con hora de inicio + trayecto, la app calcula y muestra **«🚶 Sal a las HH:MM»** (inicio −
  trayecto), también mientras rellenas el formulario, en la lista del día, en la sección «Agenda personal»
  de «Todo incluido» y como tramo rayado antes del bloque en el horario del día. El trayecto se escribe a
  mano (no se consulta ningún mapa: no hay conexión con servicios de rutas ni claves). Sin hora de inicio no
  hay trayecto. El .ics incluye `LOCATION` y un aviso (`VALARM`) a la hora de salir.
- **Repetir cada semana:** en la ficha, «Repetir → Se repite cada semana», eliges los días (L M X J V S D) y,
  si quieres, una fecha final. Empieza el día que tienes abierto. Se guarda como **una sola serie**
  (`state.agendaSeries`: `{id,t,h,d,u,v,dias,desde,hasta,excl,ok}`; `dias` = `getDay()` 0-6, `excl` = días
  quitados, `ok` = días marcados como hechos), no como una tarea por día, y las ocurrencias se calculan al
  pintar. Se marcan con 🔁 y su texto («Cada martes y jueves»). La casilla de hecha es por día.
- **Borrar y editar una tarea que se repite:** al pulsar × pregunta en la propia fila: **solo este día**,
  **este y los siguientes** (la serie termina el día anterior) o **toda la serie**. Al editar (✎) hay un
  desplegable «Aplicar los cambios a» con las mismas tres opciones («este y los siguientes» crea una serie
  nueva desde ese día con los cambios; «solo este día» la convierte en una tarea suelta). El .ics exporta cada
  serie como un único evento con `RRULE:FREQ=WEEKLY;BYDAY=…`, `UNTIL` y `EXDATE`.
- Vistas **rejilla / lista** del mes, navegación de mes con ‹ › y «Hoy». No depende de los meses de
  estudio: puedes ir a cualquier mes sin crearlo antes.
- Botones de **exportar imagen / PDF / .ics** (en el .ics las tareas con hora llevan hora de inicio y
  fin; las que no, son eventos de todo el día).
- **«Todo incluido»** solo muestra un aviso breve: una sección «Personal» con 📝 y el nº de tareas de
  ese día. Al **pulsar el día** se abre su ficha y ahí aparece la sección **Agenda personal** con cada tarea
  al detalle (hora, duración, título, casilla de hecha) y un botón para editarlas en el Calendario personal.
- **Datos:** `state.agenda = { "YYYY-MM-DD": [ {id, t, h, d, u, v, ok} ] }` — `t` título, `h` hora `"HH:MM"`
  (`""` = sin hora), `d` duración en minutos (0 = sin duración), `u` ubicación, `v` minutos de trayecto, `ok` hecha. Se sincroniza, entra en las
  copias de seguridad y aparece en «Tamaño de tus datos». `normalizarAgenda()` (llamada desde
  `normalizeState()`) limpia datos mal formados. El código está en `app.js`, en el bloque
  «CALENDARIO PERSONAL», justo antes del selector de calendarios; está enganchado a `RENDER_PESTANA`
  y a `renderAll()`, así que se repinta solo al cambiar datos.

## La pestaña «Clases» ahora se rellena sola (y es solo informativa)

Antes, en la pestaña **Clases** marcabas a mano los checks de cada tema. Ya no: esa pestaña
**se calcula entera a partir del Calendario de clases**. Manda siempre el calendario, así que
los dos sitios no pueden contradecirse:

- Metes una clase en un día del calendario → su vuelta se marca sola **en cuanto ese día
  termina**. Mientras el día sea hoy o esté por venir, sale como *programada* (◔ con el borde
  a rayas); cuando pasa, se convierte en vista (✓).
- Metes una clase **de un día que ya pasó** (retroactivo) → se marca **al momento**.
- **Quitas una clase del calendario → su check se desmarca solo.**
- Al añadir una clase de Conocimientos / Inglés / Psicotécnicos te sigue preguntando si con
  esa clase **queda completo el tema** o quedan más partes. Si dices que quedan más partes,
  esa clase se guarda marcada como «parte» dentro del día y **no** cierra ninguna vuelta
  hasta que registres la clase que sí lo completa.
- Debajo de cada tema se ven las **fechas concretas** de cada vuelta.
- Ortografía y gramática no tienen temas numerados: se listan las clases agrupadas por
  nombre, con las fechas en que las diste. Las fichas antiguas que había creadas a mano
  aparecen abajo, marcadas como antiguas, por si quieres consultarlas o borrarlas (ya no
  cuentan para nada).

### Vaciar el calendario de clases de golpe

En **Calendario → Calendario de clases**, junto a los botones de exportar, hay un botón
**🗑️ Vaciar calendario de clases** (pide escribir `BORRAR`). Borra todas las clases de todos
los meses y, como la pestaña Clases se calcula a partir de ahí, deja también todas las
vueltas sin marcar — pensado justo para rehacer el calendario desde cero. **No toca** el
calendario principal (estudio/descanso/trabajo, temario, notas del día) ni el tablón de
clases pendientes.

## Todo el día desde el calendario principal

Al pulsar un día en el **Calendario principal** se abre su ficha, y ahora se abre en
**cualquier día**, también en los de **descanso, trabajo o sin horario** (antes solo se abría
en los de estudio, y por eso en esos días no había manera de ponerles una nota). Dentro de la
ficha del día puedes hacer, sin salir del calendario:

1. **Estado del día:** cambiarlo a estudio / descanso / trabajo / sin horario.
2. **Notas del día:** escribirlas directamente (aparece un «guardado» verde al escribir),
   traer una nota del tablón desde un **desplegable** —que ahora sale siempre, aunque el
   tablón esté vacío, avisando de que no hay ninguna— y **apuntar una nota nueva** ahí mismo,
   guardándola en pendientes o metiéndola directamente en ese día.
3. **Clases de este día:** ver las que hay (con «×» para quitarlas), añadir una nueva
   eligiendo materia y tema, tirar de una clase pendiente, y escribir las notas de clase.
   Es el mismo calendario de clases, así que se ve igual en los dos sitios.
4. **Simulacro:** abrir el simulacro de ese día (o marcar uno nuevo).
5. **Tareas del día:** bloque, leve, inglés, entreno, psicotécnico y orto-grama, con sus
   checks y sus controles de vuelta, igual que antes.

Si alguna vez fallara el cálculo de las tareas de un día, el resto de la ficha (notas,
clases, simulacro) sigue funcionando y aparece un aviso en rojo explicándolo, en vez de
quedarse el día medio pintado.

## Exportar el calendario (imagen o PDF)

En la pestaña Calendario, encima de la rejilla, hay dos botones: **🖼️ Exportar imagen** y
**📄 Exportar PDF**, para guardar o imprimir el mes que estés viendo sin depender del archivo
JSON técnico.

## Tamaño de tus datos (Ajustes) y límite de Firestore

Todo el planning va en **un único documento** de Firestore (`plannings/{uid}`, campo `state`), y
Firestore no admite documentos de más de **1 MiB (1.048.576 bytes)**. Cosas que hace la app:

- **Ajustes → «Tamaño de tus datos»:** barra con los KB usados sobre el límite (bytes UTF-8, que es lo
  que cuenta Firestore: una tilde o la «ñ» ocupan 2), un mensaje por niveles (verde, ámbar a partir del
  75 %, rojo a partir del 90 %, «superado» al 100 %) y el desglose de lo que más pesa
  (`computeDataSize()` / `renderDataSizeBox()`).
- **Aviso al guardar:** si al guardar con éxito ocupas ≥ 75 %, sale un aviso (una vez por sesión).
- **Protección en `doSave()`:** si el `state` supera el límite, **no intenta** subirlo (fallaría siempre y
  se reintentaría sin parar): lo deja guardado en este dispositivo, muestra «Datos demasiado grandes para
  la nube» en el indicador de guardado y avisa una vez. En cuanto vuelve a caber, guarda solo.
- Constantes en `app.js`: `FIRESTORE_DOC_LIMIT`, `FIRESTORE_DOC_MARGEN` (512 B para nombre del
  documento y campos) y `DATOS_AVISO` (0,75).
- Las copias del historial (`history/{día}`) son documentos aparte con el mismo límite cada uno.
- **Ojo si algún día hay que reducir:** no borres meses antiguos del calendario para ganar espacio, porque
  la secuencia de bloques/leves/inglés se calcula encadenando los meses desde el primero y se reiniciaría.
  Mejor recortar notas muy largas o el registro de entrenos más antiguo (tras exportar una copia).

## Repaso de flojos (Progreso, debajo del ritmo)

Tarjeta con dos listas para saber qué reforzar (`computeFlojos()` / `renderFlojos()`):

- **🔻 Notas bajas:** temas cuya **última** nota de test está por debajo del umbral (por defecto 60 %;
  elegible 40-80 %). En inglés cada test cuenta por separado (Test general, Test 1-4). Cada fila
  muestra la nota anterior (▲ mejora / ▼ empeora), cuándo lo viste por última vez, cuándo te vuelve a
  tocar según el calendario y, si tarda más de 21 días (o no hay fecha), la marca **⚡ Adelántalo**.
- **⏳ Sin repasar hace tiempo:** temas que llevan N días o más sin tocarte (por defecto 30; elegible
  15-90) y sin nota buena (≥ 70 %) o sin nota. Se ocultan los que te tocan en ≤ 7 días.
- «Última vez» = último día de estudio hasta hoy que trae ese tema y no marcaste «NO completado».
  «Próxima» = primer día futuro del calendario que lo trae.
- **Ir al tema →** salta a Temario y notas (reutiliza el buscador global).
- Ajustes guardados en `state.settings.flojosUmbral` y `state.settings.flojosDias`.

## Ritmo hasta el examen (Progreso, arriba del todo)

Tarjeta que responde a «¿cuántas vueltas completas me da tiempo a dar antes del examen?». Usa la
fecha del examen de la cuenta atrás (editable) y las **mismas reglas que el calendario**
(`computeRitmoExamen()` en `app.js`):

- **Bloques:** días impares → grave (1-5), pares → menos grave (6-12). Cada bloque se ve 2 veces por
  vuelta (azul y morado): vuelta = 2 × nº de bloques de la familia (10 y 14 visitas). En repaso final
  (unificado) cada visita cuenta doble.
- **Leves:** uno por día de estudio (`LEVES.length` por vuelta). **Inglés:** uno por día (32 por vuelta).
  **Psicotécnicos:** solo lunes y miércoles de estudio (`PSICO_ITEMS.length`, 20 exámenes por vuelta: Guardias 2016-2026 con sus modelos A/B y Cabos 2018, y Suboficiales 2014-2019).
- **Hechas hasta hoy:** todo día de estudio pasado que no marcaste «NO completado».
- **Hasta el examen:** los días de estudio de tu calendario; los meses aún sin crear se estiman con tu
  proporción de días de estudio. Se multiplica por tu **ritmo real** (% de días completados en los
  últimos 30 días de estudio de cada parte), así que si sueles dejar días sin completar, la
  proyección baja.
- **Objetivo:** desplegable (1-15 vueltas, por defecto 6, se guarda en `state.settings.objetivoVueltas`).
  Por cada parte dice «✓ Llegas · margen de X» o «⚠ Te faltan X vueltas · ritmo ×1,4» (= tendrías que
  ir un 40 % más rápido).
- Se repinta sola al cambiar datos o la fecha del examen (`RENDER_PESTANA.progreso`).

## Versiones nuevas: aviso con «Actualizar ahora»

Cuando publicas una versión nueva (cambia `service-worker.js`), a quien tiene la app abierta le sale
una franja ámbar arriba con **«Actualizar ahora»** (guarda lo pendiente, máx. 4 s, y recarga con la
versión nueva) y **«Después»** (la cierra; la versión nueva se cargará sola la próxima vez que abra la
app). La app busca versiones nuevas cada 30 minutos y al volver a primer plano, así que el aviso llega
aunque la deje abierta días en el móvil.

## Fechas en hora local (no UTC)

«Hoy» se calcula siempre con la hora del dispositivo (`hoyLocalISO()`, `fechaLocalISO(d)`,
`todayISO()`). No uses `toISOString()` para obtener el día: da la fecha UTC y en España, entre las
00:00 y las 02:00, devolvería todavía el día anterior (etiqueta «HOY», clases vencidas, copia diaria
del historial, ventana de 7 días de entrenos…).

## Actualización automática (sin recargar la página)

Cada vez que se guarda un dato (`scheduleSave()`), la app se pone al día sola en unos 0,35 s:

- **La cabecera** (cuenta atrás, racha, «Hoy», test de arrastre…) se repinta siempre.
- **Las pestañas que no estás viendo** se repintan en segundo plano (no molesta: están ocultas). Por
  ejemplo, una nota puesta en Temario o en la ficha de un día ya está en Progreso, Arrastre, Clases,
  Calendarios, etc. cuando entras en ellas.
- **La pestaña que estás viendo** se repinta solo cuando no estás escribiendo en un campo y no hay
  una ventana abierta; si no, espera a que termines (no se pierde el foco ni lo que tecleas). En
  Temario no hace falta repintarla, y los bloques desplegados se recuerdan (`_bloquesAbiertos`).
- **Otro dispositivo (móvil ↔ ordenador):** la app comprueba cada minuto (y al volver a ella) si el
  planning se guardó desde otro sitio y, si no tienes nada propio sin guardar ni estás escribiendo,
  adopta los cambios y repinta. Si sí tienes cambios sin guardar, sigue saliendo el aviso de conflicto.
- Dónde está: `programarActualizacionVistas()`, `actualizarVistasAhora()`, `alEntrarEnPestana()` y el
  mapa `RENDER_PESTANA` (qué se repinta en cada pestaña). **Si añades una vista nueva que dependa de
  los datos, añádela a `RENDER_PESTANA`** y se actualizará sola.

## Test de arrastre: primera tarea del día + aviso al abrir la app

- **En la ficha del día** (pulsando un día de estudio en el Calendario), el **Test de arrastre** es
  siempre lo primero de «Tareas del día», en una tarjeta destacada (borde dorado, «★ Lo primero del
  día») que pasa a verde cuando está hecho. Tiene los botones **✓ Ya lo he hecho / Aún no** y el
  campo de la nota. Si pones nota, cuenta como hecho automáticamente.
- **Aviso al abrir la app:** en los días de **estudio** (nunca en descanso, trabajo o sin horario) y
  solo si el test de hoy no está hecho, sale la pregunta «¿Has hecho ya el test de arrastre de
  hoy?». **Sí** lo apunta y ya no vuelve a preguntar ese día (tampoco desde otro dispositivo, porque
  se guarda en tu planning); **No** (o cerrar el aviso) lo repite: cada vez que abras la app y, si la
  dejas abierta, cada 30 minutos al volver a ella (`ARRASTRE_ASK_REPEAT_MS` en `app.js`).
- Es un aviso **dentro de la app**, no una notificación push del sistema: no aparece si la app está
  cerrada. Las push reales siguen pendientes (ver más abajo).
- Dato guardado: `state.arrastreTestHecho` = `{ "YYYY-MM-DD": true }`. La nota sigue en
  `state.arrastreTestNotas`, sin cambios.

## Inglés: Test general y Test 1–4 dentro de cada vuelta

Cada tema (lección) de inglés tiene 4 tests. En **cada vuelta** de un tema de inglés (tanto en
«Temario y notas» como en la ficha del día del calendario) hay ahora un desplegable extra con
**Test general · Test 1 · Test 2 · Test 3 · Test 4**. Lo que eliges ahí es sobre qué test apuntas el
resultado: debajo se pone el estado de siempre (Pendiente / Nota test / No test / No tiempo / Solo
lectura), la nota (con «+ Otro test» si hay más de una) y las notas de ese test.

- **Progreso → Detalle por tema:** cada vuelta muestra sus tests etiquetados («Test general 17/20 ·
  Test 2 15/20 · Test 3 No tiempo»). La flecha ▲/▼ compara cada test con **ese mismo test** de
  la vuelta anterior, y debajo sale la media por test. Todas las notas cuentan en la media y
  el gráfico del tema.
- **Datos:** el «Test general» es lo de siempre (`entry.mode`, `entry.nota`…), así que nada de lo
  ya guardado cambia. Los tests 1–4 van en `entry.textos = {"1":{mode,nota,notasExtra,comentario,extras}, …}`
  y solo se crean cuando se usan. Solo afecta a las claves `ingles-N`; bloques, leves y psicotécnicos
  no cambian.
- **Vuelta por defecto en la ficha del día:** la primera vuelta «sin cerrar». En inglés, una vuelta
  se considera cerrada cuando el test general ya tiene algo apuntado o cuando los 4 tests lo tienen.
- Los tests 1–4 usan la misma nota máxima que el resto de inglés (sobre 20, `GROUP_MAX_NOTA['Inglés']`).

## Fecha del examen editable (cuenta atrás)

En la tarjeta **Cuenta atrás** de la pantalla principal hay un enlace **✏️ Cambiar fecha**: eliges
la fecha del examen oficial y la cuenta atrás se recalcula al momento. **«Volver a la estimada»**
restaura el 10 de julio de siempre. Se guarda en `state.settings.examDate` (`"YYYY-MM-DD"`, o
`null` para usar la estimada), así que se sincroniza y entra en las copias de seguridad.

## Pestaña «Editar temario» (cambiar bloques, leves, inglés y psicotécnicos)

Desde esta pestaña (menú «Más» en el móvil) puedes **renombrar, mover, añadir y quitar** bloques
(graves y menos graves), temas dentro de cada bloque, leves, temas de inglés y exámenes de
psicotécnicos. La lógica del calendario no cambia: solo cambia el contenido.

- Se trabaja sobre un **borrador**: nada cambia en la app hasta pulsar **Guardar cambios**
  (o **Descartar**). **Restaurar temario original** carga en el borrador el temario de serie.
- Se guarda en `state.temario` (se sincroniza y entra en las copias). Si no existe, se usa el de
  serie. Al cargar los datos, `aplicarTemarioGuardado()` (llamada desde `normalizeState()`) lo
  vuelca sobre las constantes de siempre (`BLOCKS`, `GRAVES_ORDER`, `MGRAVES_ORDER`, `LEVES`,
  `INGLES_TOTAL`, `PSICO_ITEMS`), así que el resto de la app no cambia.
- **Renombrar / cambiar clase o color** no mueve nada. **Añadir, quitar o mover** hace que el
  calendario recalcule qué toca cada día (también en días pasados, porque la secuencia se calcula
  encadenando desde el primer mes) y pide confirmación.
- Las notas, vueltas, tiempos, arrastre manual y clases de cada tema **viajan con él** al moverlo
  (`migrarDatosTemario()`: las claves llevan la posición, p. ej. `b3-2`, `leve-4`, `psico-7`).
  Quitar un tema con datos los borra y exige escribir `BORRAR`.
- Un bloque nuevo recibe el siguiente número libre (el número es su identificador). Inglés solo
  se amplía o recorta por el final. Los «temas dobles» alternan entre dos nombres cada vuelta.
- Se validan las listas (no pueden quedar vacías ni con nombres en blanco). Los caracteres
  `< > " \`` se eliminan de los nombres.
- Al añadir una vista que dependa del temario, no hay nada que registrar: leen las mismas constantes.
- La sección **Temario general (teoría)** edita `TEMARIO_GENERAL` (guardado en `state.temario.general`): el catálogo del desplegable «Añadir tema» de Conocimientos en Arrastre. No afecta al calendario ni necesita migrar datos. Ojo: el selector de clases de Conocimientos (Clases / ficha del día) sigue siendo «Tema 1–23» fijo.

## Cómo funciona el guardado offline (resumen rápido)

- Cada cambio se guarda primero en el propio dispositivo (`localStorage`), así que
  nunca se pierde aunque no haya conexión.
- Si hay conexión, se sube a Firebase a los pocos segundos. Si no la hay, queda
  marcado como "pendiente" y se sincroniza solo en cuanto vuelve la conexión (al
  reconectar, al volver a abrir la pestaña, o como máximo cada 15 segundos).
- El indicador de arriba a la derecha te dice el estado: "Sin cambios" / "Guardando…"
  / "Guardado" / "Sin conexión · se guardará al reconectar".

## Cosas pendientes / ideas para más adelante

- [x] Firebase Authentication real con cuentas de correo/contraseña y aprobación manual
      por parte del administrador (implementada: ver apartado "Autenticación (cuentas
      reales, aprobadas por el administrador)").
- [x] Cada cuenta con su propio planning aislado, en vez de un código de acceso compartido
      (implementado: ver apartado "Cada cuenta tiene su propio calendario").
- [ ] Borrar a mano, desde la consola de Firebase, el documento antiguo de `plannings` que
      usaba el código de acceso compartido (ya no lo usa la app ni es accesible por ninguna
      cuenta, pero sigue ocupando espacio si no lo borras tú mismo).
- [x] Copias automáticas de seguridad en la nube, además de la manual (implementado: ver
      apartado "Copias automáticas en la nube").
- [x] Aviso cuando se edita a la vez desde dos dispositivos, en vez de que gane en silencio
      el último que guarda (implementado: ver apartado "Aviso si editas en dos dispositivos
      a la vez").
- [x] Confirmación reforzada (escribir "BORRAR") antes de borrar todos los datos desde
      Ajustes, en vez de un simple aceptar/cancelar.
- [x] Verificación de correo al crear cuenta, visible para el administrador antes de aprobar
      (implementado: ver apartado "Verificación de correo").
- [x] Aviso visual (número en la pestaña Ajustes) cuando hay cuentas pendientes de aprobar.
- [x] Aviso de nueva versión de la app disponible, con botón para recargar.
- [x] La pestaña Clases calculada automáticamente desde el Calendario de clases, en vez de
      con checks a mano (implementado: ver apartado «La pestaña Clases ahora se rellena sola»).
- [x] Poder abrir y editar cualquier día desde el calendario principal, incluidos los de
      descanso/trabajo (implementado: ver apartado «Todo el día desde el calendario principal»).
- [x] Un calendario «todo incluido» que junte estudio, clases y simulacros en la misma vista
      (implementado: ver apartado «Cuarto calendario: Todo incluido»).
- [x] Meter y ver la nota del test y un comentario de cada vuelta directamente desde la ficha
      del día, sin ir a Temario y notas, y que esa vuelta quede anclada al día real en que se
      rellena (implementado: ver apartado «La nota del test, el comentario y la vuelta: todo
      desde el día del calendario»).
- [ ] Notificaciones push con recordatorios diarios de estudio/entreno — necesitaría configurar
      Firebase Cloud Messaging desde tu consola de Firebase (claves, permisos del navegador);
      no es algo que pueda dejar activado sin que completes tú esa parte primero.
- [ ] Firebase App Check (protege tu Firestore para que solo tu propia app pueda usarlo, ni
      siquiera con la configuración pública copiada) — necesita que registres un sitio en
      reCAPTCHA/App Check desde la consola de Firebase y me pases la clave; el código está
      preparado para añadirse en cuanto la tengas.
- [ ] Firebase Hosting como alternativa/respaldo a GitHub Pages (ya está todo
      preparado en `firebase.json` / `.firebaserc`, solo faltaría ejecutar
      `firebase deploy`).
- [x] Separar `index.html` en tres archivos: HTML puro (`index.html`), estilos (`styles.css`)
      y lógica (`app.js`), en vez de un único archivo con todo mezclado (implementado: ver
      tabla "Archivos del proyecto"). `app.js` sigue siendo un archivo grande (~9.600 líneas);
      si en el futuro se quiere trocear por función (calendario, entrenos, progreso…) haría
      falta pasar a módulos ES (`type="module"` + `import`/`export`), un cambio más grande
      porque hoy todas las funciones viven en el mismo ámbito global y se llaman unas a otras
      sin pasar por imports.


## Psicotécnicos por año y modelo (migración v2)

Los psicotécnicos ya no son «Prueba 1…23 + CONTROL 1/2»: son 20 exámenes oficiales por año y modelo
(Guardias 1-11, con Cabos 2018, y Suboficiales 12-16). Al abrir la app por primera vez con esta
versión, `migrarPsicoPorExamenes()` (marca `state.settings.psicoTemarioV = 2`) archiva en
`state.psicoLegacy` las vueltas, notas y tiempos antiguos de `psico-N`, pasa a texto libre las clases
de psico ya registradas en el calendario de clases y deja el progreso de psicotécnicos en blanco.


## Examen de inglés diario y temas de inglés «visto / no visto»

- **Examen de inglés (tarea nueva):** cada día de estudio sale un examen oficial de inglés más
  (`INGLES_EXAMS`, claves `iexam-N`, stream `iexam`): Guardias 1-21 del índice y luego Suboficiales 22-33
  (58 en total). Va en el calendario (etiqueta EXA), en el modal del día con su vuelta y su nota sobre 20,
  en «Temario y notas», en Progreso, en Recuperar y en «Editar temario». Mismo criterio que el resto:
  marcar el tick = NO completado, y el examen se repite.
- **Temas de inglés:** ya no tienen test. Cada vuelta es solo **Visto / No visto** (`mode: 'visto'` o
  `'pendiente'`) más notas de texto. Lo que había guardado no se borra: cualquier vuelta que tuviera
  estado o nota cuenta como vista, y los tests antiguos (`textos`) siguen en los datos pero ya no se muestran.


## Examen de ortografía diario (Apto / No apto)

Otra tarea diaria más (`ORTO_EXAMS`, claves `oexam-N`, stream `oexam`, etiqueta EOR): cada día de estudio sale
el siguiente examen oficial de ortografía del índice (51 en total, Guardias 2003-2026). No llevan nota: cada
vuelta es **Apto / No apto** (`mode: 'apto' | 'no_apto' | 'pendiente'`). Va en el calendario, en el modal del día,
en «Temario y notas», en Progreso (pastillas Apto / No apto por vuelta) y en «Editar temario». Es independiente
de la tarea «Orto-grama» de siempre y de los tests Apto/No apto de la sección «Ortografía y gramática».


## Sesión diaria de ortografía y gramática (una clase al día, automática)

La tarea **ORT / Orto-grama** de cada día de estudio ahora dice qué sesión toca: «Orto-grama · Sesión 7 de 28 · Vuelta 1»
(en la rejilla del calendario, en la lista, en la ficha del día y en el resumen de «Hoy»).

- **Cómo avanza** (`ortoSesPaso()`, dentro de `computePlan()`): una sesión por **día de estudio** (descanso, trabajo,
  recuperación y «sin horario» no avanzan), en orden 1, 2, 3… Al acabar la última vuelve a la 1 (se indica «repaso 2»,
  «repaso 3»…). Si marcas «NO completado» en ORT, esa sesión se repite el siguiente día de estudio, igual que el resto de tareas.
- **Añadir sesiones:** Clases → Ortografía y gramática → tarjeta «Sesión diaria» → **＋ Añadir sesión**. Nombre opcional;
  pulsa una sesión de la lista para ponerle o cambiarle el nombre. «Quitar la última» es solo para deshacer un error.
- **Lo ya vivido no cambia:** cada sesión guarda el día en que se añadió (`alta`). Un día solo ve las sesiones con `alta`
  anterior o igual a ese día, así que añadir la sesión 29 nunca reescribe días pasados: entra al final de la cola (si la
  añades antes de acabar la pasada, toca justo después de la 28; si ya empezó el repaso, toca al llegar al final de él).
- **Vuelta del profesor:** cuando el profesor empiece otra vez desde la sesión 1, pulsa **↺ Empezar la vuelta 2 del
  profesor** (eliges el día). Desde esa fecha solo cuenta la vuelta nueva (empieza con su sesión 1 y vas añadiendo el
  resto); las anteriores se guardan, pero dejan de tocar.
- **Inicio:** 10 de noviembre de 2026, con 28 sesiones creadas (`ORTO_SES_INICIO`, `ORTO_SES_INICIALES` en `app.js`). Si
  el número real no es 28, añade o quita la última desde la tarjeta.
- **Datos:** `state.ortoSesiones = {vueltas:[{vuelta, desde, sesiones:[{id, nombre, alta}]}]}`. Se sincroniza y entra en las
  copias de seguridad. `ortoSesInit()` (desde `normalizeState()`) lo crea y sanea. El contador del ciclo vive en el carry
  del plan (`sV`, `sPos`, `sPas`), así que se recalcula solo al cambiar datos (`invalidatePlan()`).
- No es lo mismo que el **calendario de clases** (lo que da el profesor ese día) ni que el **examen de ortografía** (EOR).

### Sesiones con «disponible desde» y alta de varias a la vez

Al añadir sesiones (Clases → Ortografía y gramática → «Sesión diaria») se puede elegir **Disponible desde** (por defecto hoy; no
admite días pasados, para no reescribir lo ya vivido) y **Cantidad** (hasta 40 de golpe, pensado para cuando el profesor manda
las clases del mes). Hasta esa fecha las sesiones no tocan (salen atenuadas con «desde …»); a partir de ella entran al final de la
cola sin saltos. Las fechas nunca bajan a lo largo de la lista: si eliges una anterior a la de la última sesión, se coloca desde la
de la última (`ortoSesInit()` lo garantiza al cargar).

### Quitar solo las clases de ortografía y gramática del calendario de clases

Botón **🗑️ Quitar clases de ortografía y gramática** (Calendario → Calendario de clases, junto a «Vaciar calendario de clases», y también en la
tarjeta «Sesión diaria» de Clases → Ortografía y gramática). `quitarClasesOrtoGramCalendario()` vacía `orto` y `gram` de cada día de
`state.claseCal` y borra de las notas del día las líneas con etiqueta `[Ortografía…]` / `[Gramática…]` (los comentarios guardados al añadir
esas clases). No toca otras materias, seminarios, el resto de notas, el tablón de pendientes, la sesión diaria ni los tests Apto/No apto.
Pide escribir BORRAR y deja punto de «↩ Deshacer» (`puntoDeshacerInicio()` / `puntoDeshacerFin()`).

### Editar una sesión (nombre y «disponible desde»)

En la lista de sesiones de la tarjeta «Sesión diaria», al pulsar una se abre un editor con su **nombre** y su fecha **Disponible desde**.
- Solo se puede cambiar la fecha de sesiones que **aún no están disponibles** (`alta` posterior a hoy), y nunca a una fecha pasada: así no se
  reescriben días ya vividos. En las ya disponibles solo se edita el nombre.
- Casilla **«Mover también las siguientes»** (activada por defecto): las sesiones posteriores se desplazan los mismos días, manteniendo la separación entre ellas.
- Siempre se conserva el orden de la lista: si una sesión se mueve más allá de las siguientes, éstas se empujan a su fecha; si se adelanta antes que las
  anteriores, éstas se traen a su fecha (`ortoSesSumaDias()`, `ortoSesDiasEntre()`, `_ortoSesSel` en `app.js`).

### Sesiones nuevas durante un repaso: se ven mañana de forma excepcional

Si añades sesiones a mano (＋ Añadir) cuando ya estás en un **repaso** (2.ª pasada o más), la primera que te toca al llegar es la nueva: en el
primer día de estudio **después** del día en que la añadiste (hoy no, mañana; o el día «Disponible desde» si es posterior). Si añades varias,
se ven en días consecutivos (29, 30, 31…) y después se sigue por donde ibas (4, 5…): el puntero del ciclo no se mueve esos días
(`carry.sPos`), y las nuevas también quedan al final de la cola como cualquier otra. En la 1.ª pasada no hay excepción (entran al final de forma natural).
La sesión excepcional lleva «★ nueva (extra)» (en la rejilla, «★»); si marcas «NO completado», se repite al día siguiente.
Implementación: `ortoSesPaso()` + `ortoSesLlegada()`; cada sesión añadida a mano guarda `cre` (día en que se añadió) y el carry lleva `sEv` y `sCola`.

### La franja «↩ Deshacer» solo se ve 2 horas

Tras un reinicio o un «Quitar clases…», la franja fija de abajo se muestra como máximo `UNDO_BARRA_HORAS` (2 h) desde que se hizo, y se
retira sola (también con la app abierta) sin volver a salir al reabrirla. Deshacer sigue disponible 7 días (`UNDO_REINICIO_DIAS`) desde el
botón **↩ Deshacer el último reinicio** del calendario.


## Día de «Baremo» (materias extra: autoescuela, inglés Cambridge…)

Nuevo estado de día, junto a Estudio / Descanso / Trabajo / Recuperación / Sin horario: **Baremo** (clave interna
`BAREMO`). Se elige en el desplegable de estado de cada día del Calendario (rejilla y lista).

- **No estudias temario:** funciona como un descanso para el plan (no avanza ningún contador de bloques, leves,
  inglés, psicotécnicos…; `computePlan()` no se ha tocado, trata cualquier estado distinto de `ESTUDIO` igual).
- **Apuntes a mano:** al pulsar el día se abre la sección **🎯 Estudio de baremo**. Cada apunte tiene **materia**
  (texto libre, con atajos a las que ya has usado + «Autoescuela» e «Inglés Cambridge»), **tema** (opcional) y **nota**
  (opcional); basta con rellenar uno de los tres. Los apuntes se editan en el sitio y se borran con ✕.
- **Se ve en:** celda del calendario principal (materias del día), «Todo incluido», la tarjeta «Hoy», el .ics
  (evento «Baremo») y Ajustes (contador «Días de baremo»). Los apuntes se conservan aunque cambies el estado del
  día (la sección sigue apareciendo mientras haya apuntes).
- **Datos:** `state.baremo = { "YYYY-MM-DD": [ {id, materia, tema, nota} ] }`. Se sincroniza, entra en las copias
  de seguridad y aparece en «Tamaño de tus datos». `normalizarBaremo()` (desde `normalizeState()`) lo sanea.
  El código está en `app.js`, bloque «DÍAS DE BAREMO», justo antes de `renderLegend()`; `statusLabel()` centraliza
  los nombres de estado.
- Los reinicios («Empezar de nuevo…») no tocan los apuntes de baremo, y los días de baremo no reciben temas de
  Recuperar (solo los de recuperación/descanso).


## Plan por días de la semana (desde el 16-11-2026)

Desde `PLAN_SEMANAL_DESDE` (constante en `app.js`, justo antes de `computePlan()`) cada tarea sale solo en sus días:

- **Lunes, miércoles y viernes:** bloque + leve + carpeta **Exámenes oficiales** (examen psicotécnico, examen de inglés y examen de ortografía). No hay inglés-temario ni Orto-grama.
- **Martes, jueves, sábado y domingo:** bloque + leve + Inglés (temario) + Orto-grama (sesión del día con sus tests Apto / No apto). Sin carpetas.

Cada materia avanza solo los días en que le toca (los contadores no se mueven los demás días). Los días anteriores a esa fecha se calculan como antes, así que el historial no cambia. El entreno sigue martes y jueves.


## Día de simulacro (estado del día)

En el desplegable de estado de cada día hay una opción nueva, **Día de simulacro**, junto a Estudio, Descanso, Trabajo, Recuperación… (valor interno `SIMULACRO`). Se comporta exactamente igual que un día de **Recuperación** (`esDiaRecup()` en `app.js`): no avanza ninguna materia, en él se programan los temas de «Recuperar» (aunque ese día tenga el simulacro registrado), le toca su psicotécnico especial y cuenta como día de recuperación en las estadísticas. Se pinta con el mismo color ámbar.


## Cronómetro, racha, tendencia de simulacros y microanimaciones

- **Cronómetro de estudio:** cada campo «[ ] min» tiene un botón ▶ (`tiempoMini()`, bloque «CRONÓMETRO DE ESTUDIO» en `app.js`). Al pararlo suma los minutos a lo que ya hubiera; el campo se sigue pudiendo escribir a mano. Solo corre uno a la vez, sobrevive a recargar (`localStorage ob_cron`), suma como mucho 4 h por tramo y nada si dura menos de 1 min. Mientras corre aparece una píldora «Parar y sumar» abajo.
- **Racha de estudio** (tarjeta 🔥 en el panel de inicio, `computeRachaEstudio()`): días de estudio seguidos con tiempo apuntado. Descanso, trabajo, recuperación, simulacro, baremo y sin horario se saltan sin romperla; hoy suma en cuanto apuntas algo.
- **Tendencia de simulacros** (`buildSimTendencia()`, arriba de la pestaña Simulacros): total o cada parte, línea del mínimo, puntos verdes/rojos y detalle al tocar un punto.
- **Microanimaciones nuevas:** llama de la racha (parpadea y «salta» al sumar), fila que se ilumina al resolver un «NO completado», «¡Día completo!» con chispas al quitar el último pendiente, carpeta de exámenes que se despliega suave, botón ▶ que late mientras corre. Todo respeta «reducir movimiento» del sistema.
- **Repaso de flojos:** ya estaba dentro de la pestaña Progreso (entre «Ritmo» y el resto), así que no se ha movido.


## Elegir otro bloque en un día concreto

En la ficha de cualquier día de estudio, dentro de la tarjeta del **Bloque**, hay un desplegable **«Estudiar otro bloque este día»** con los bloques que **te quedan por delante en la vuelta actual** (graves y menos graves, con la fecha en que tocaban; los que ya diste en esta pasada no salen). También está en la propia fila del bloque en la vista de lista. Sirve también para días pasados.

- **El bloque elegido se estudia ese día** (cuenta como visita suya: azul/morado, vuelta, arrastre…).
- **El bloque que tocaba no se pierde:** ese día la cola de su familia no avanza, así que pasa al siguiente día de su misma familia (grave o menos grave) y lo demás se corre un puesto.
- **El hueco se cierra:** cuando a un bloque adelantado le llegaba el turno natural, se salta y ese día toca el siguiente.
- «↩ Volver al automático» deshace la elección. Si ese día marcas «NO completado», la elección no consume nada.
- Los días con bloque elegido llevan ✎ en la rejilla/lista.
- **Código:** `bqFrente()` / `bqConsumir()` / `bqFamilia()` (cola por familia con saltos `gSkip`/`mgSkip` en el carry de `computePlan()` y en `computeArrastreData()`), `bloqueElegidoDe()`, `buildElegirBloqueUI()`, `elegirBloqueDia()`. Dato: `state.bloqueElegido = { 'YYYY-MM-DD': nºBloque }` (se sincroniza y entra en las copias; el reinicio completo lo vacía).

### Vista previa antes de confirmar y progreso de la vuelta

- Al elegir un bloque en el desplegable **no se guarda nada todavía**: la ficha del día enseña un panel «Así quedarían los próximos días» (8 días de estudio, con ✎ en los que cambian y el «antes B…») con **Confirmar / Cancelar**; en la vista de lista sale como aviso de confirmación. `vistaPreviaBloque()` calcula el plan con la elección puesta de forma temporal y luego la quita, sin guardar.
- Bajo el desplegable, **📊 Vuelta actual**: cuántos bloques llevas de cada familia (p. ej. «Menos graves 5/7 (+3 adelantados)»; «adelantados» = estudiados antes de su turno y que aún no han llegado). Viene de `entry.ronda` (`bqRonda()`), que se calcula en `computePlan()` contando ese día.

## Cabecera compacta (una sola línea)

Arriba del calendario van **⏳ días para el examen**, **🔥 racha** y el botón **📋 Resumen de hoy**, siempre en **una sola línea** (ordenador, tablet y móvil; en pantallas estrechas se acortan los textos y los tooltips llevan el detalle). Las tarjetas de detalle (test de arrastre, hoy, clases, simulacro, por recuperar) están dentro del resumen, **plegado por defecto**, para que el calendario quede arriba; la elección abierto/cerrado se recuerda en `localStorage` (`ob-resumen-abierto`). Código: `renderHomeDash()` / `rachaEstudioHtml()` en `app.js`; estilos al final de `styles.css` (`.home-bar`, `.home-chip`, `.home-resumen-btn`, `.home-resumen-grid`). El ✏️ del chip del examen abre «Cambiar fecha».

## Mover una clase de día (Calendario de clases)

Sin borrarla ni volver a ponerla: la clase se quita del día de origen y se pone en el destino llevándose su comentario (la línea `[Materia — Tema]` de las notas) y su marca de «parte suelta». No pasa por «Clases pendientes».

- **Arrastrando** (rejilla, ordenador/tablet con ratón o lápiz): arrastra la pastilla (p. ej. «CON · Tema 5») a otro día del mismo mes. Si la pastilla agrupa varias clases (p. ej. «Temas 5, 6»), se mueven todas.
- **Con el botón ↔** de cada clase en la ficha del día (vale en móvil y para cualquier mes ya añadido): elige la fecha o usa ◀ −1 día / +1 día ▶ y pulsa «Mover».
- Si ese día ya tenía esa misma clase, no se duplica. Si el mes de destino no está añadido al calendario, avisa.
- Código: `moverClases()`, `activarArrastreClases()`, `abrirPanelMoverClase()` en `app.js`; `buildClasePillsHTML(entry, len, arrastrable)` marca las pastillas con `data-mv`.


### Baremo: avanzar temario y repaso extra (dos apartados dentro del día de baremo)

Al abrir un día de **Baremo** salen, además de los apuntes a mano, dos desplegables nuevos:

- **Avanzar temario (baremo):** adelantas un **bloque**, un **leve** y/o un **tema de inglés** de los que vienen (la lista solo
  trae lo que te queda por delante, con el día en que tocaba). Cuenta como estudiado ese día (vueltas, notas, tiempo y Arrastre,
  igual que en un día de estudio) y, **cuando le tocaba por calendario, se salta y toca el siguiente**. «✕ Quitar avance» lo deshace.
  Motor: leves e inglés tienen ahora «saltos» (`lSkip`/`iSkip`, `lFrente()`/`lConsumir()`, `iFrente()`/`iConsumir()`), como los
  bloques (`gSkip`/`mgSkip`); `computePlan()` y `computeArrastreData()` los aplican en los días `BAREMO` (`entry.adelanto`).
  Dato: `state.baremoAdelanto = { 'YYYY-MM-DD': {bloque, leve (índice desde 0), ingles} }`. Si el día deja de ser de baremo el avance
  deja de contar (la ficha lo avisa). El reinicio completo lo vacía; «Repaso de flojos» cuenta lo adelantado como visto ese día.
- **Repaso extra (baremo):** solo un registro (no mueve el calendario). Desplegable con temas de conocimientos (temario, bloques,
  leves), temas y exámenes de inglés, exámenes psicotécnicos y psicotécnicos especiales; para **ortografía y gramática** se escribe
  a mano. Cada repaso admite una nota. Dato: `state.baremoRepaso = { 'YYYY-MM-DD': [ {id, tipo, ref, texto} ] }`.

Ambos salen resumidos en la celda del calendario (➕ B7 · Leve 5 · Ing 12 · 🔁 2 repasos), en «Hoy» y en el .ics.

**Notas en baremo:** cada cosa adelantada lleva una caja de notas propia (`state.baremoAdelantoNotas = {fecha:{bloque,leve,ingles}}`; se borra al quitar el avance) además de la nota de test/comentario de cada vuelta. Cada repaso extra lleva **nota/resultado** corto (`nota`, ej. «17/20») y **comentario** (`texto`).

### Baremo: mejoras (vista previa, NO completado, exámenes, repaso en flojos y por tema, atajos)

- **Vista previa:** al elegir algo que adelantar sale «Así quedarían los próximos días» (con ✎ en lo que cambia) y hay que **Confirmar** (`baremoVistaPrevia()`, `mostrarPanelAvance()`).
- **NO completado:** cada cosa adelantada tiene su casilla (`state.baremoAdelantoNo`). Marcada, no consume su turno (sigue tocando en su día), no entra en el Arrastre ni en flojos; en la celda sale con ✗.
- **Exámenes adelantables:** psicotécnico, examen de inglés y de ortografía, con saltos propios (`colaFrente()`/`colaConsumir()`, `pSkip`/`xSkip`/`oSkip` en el carry; el reinicio por categoría los vacía). El psicotécnico adelantado entra en el Arrastre.
- **Repaso extra → flojos:** cada repaso guarda `keys` (claves de tema: `b3-2`, `leve-4`, `ingles-7`, `psico-3`, `iexam-5`; «Tema N» y «Bloque N» expanden a todos sus temas). Cuenta como «visto» ese día en «Repaso de flojos» (`baremoRepasoUltimas()`). Los psicotécnicos especiales y la nota manual de orto-grama no tienen clave y no cuentan ahí.
- **Por tema:** en «Temario y notas» cada tema muestra «🔁 Repasado en baremo N veces · último … · nota» (con el detalle al pasar el ratón) — `baremoRepasoLineaEl()` dentro de `buildTemaControls()`.
- **Atajos:** «↻ Repetir los del último día» (copia sin nota) y «☰ Elegir varios a la vez».

**Calendario:** en la celda de un día de baremo, cada cosa adelantada (➕ Bloque 7, Leve 5…, con ✗ si es «NO completado») y cada repaso extra (🔁 CON · Tema 9 · 17/20) salen como etiqueta propia (máx. 5, luego «+N más»); `baremoResumenEl()`. «Hoy» y el .ics siguen usando el texto corto.

**Subtema en el repaso extra:** bajo el desplegable principal sale otro, «Subtema (opcional)», cuando lo elegido tiene subtemas: en **Temas** salen los de `TEMARIO_GENERAL` (texto; el repaso cuenta para todo el tema), en **Bloques** sus temas internos (cada uno con su clave: cuenta solo para ese tema en flojos y «Temario y notas») y en leves con dos normas (l39/l40) cada una. Se guarda en `sub` y sale «Tema 9 › Título II» en la ficha, el calendario y el .ics. Con «Elegir varios» se añade el tema entero.

**Corrección «Repasado en baremo»:** un repaso de «Tema N» del temario general ya no marca como repasados los temas de bloque de ese tema (antes salía en todos). Solo marcan temas los repasos de **Bloque** (todos sus temas, o solo el tema del subtema elegido) y de **Leve**, inglés y exámenes. Al cargar, los repasos de «Tema N» ya guardados pierden esas claves (normalizarBaremoExtra). La línea de «Temario y notas» ignora repasos puestos en días futuros.

### Baremo: sugerencias, pendientes, nota como test, ritmo y fallos de simulacro

- **Qué repasar (sugerido):** en el repaso extra de un día de baremo (de hoy en adelante) salen hasta 5 temas de «Repaso de flojos» (fallos de simulacro > notas bajas > temas sin ver) con «＋ Planificar» (`baremoSugerencias()`, `baremoEntradaDeKey()`). Se añaden como **pendientes**.
- **Pendiente / Hecho:** cada repaso lleva `hecho` (false = planificado). Solo los hechos cuentan como «visto» en flojos, en la línea de «Temario y notas» y en las notas. Los pendientes salen con ⏳ (calendario, «Hoy») y los de días anteriores aparecen en el **siguiente día de baremo** con «Traer a este día» / «Ya lo hice» (`siguienteDiaBaremo()`, `baremoPendientes()`).
- **Nota del repaso = test:** en repasos de UN tema concreto (1 clave), la nota («7,5», «17/20», «80 %») cuenta como la última nota del tema en flojos si es más reciente que la de la última vuelta (`baremoNotaAFraccion()`, `baremoNotasRepasoPorKey()` en `computeFlojos()`). Los repasos de bloque entero o «Tema N» no puntúan.
- **Ritmo:** lo adelantado en baremo suma como visita hecha (`computeRitmoExamen()`); se muestra «Vas por delante del calendario» (saltos pendientes: `_adelStats`, calculado en `computePlan()` al empezar hoy) y, por parte, «cierras la vuelta N ≈ fecha».
- **Fallos de simulacro:** `state.simFallos = [{id, fecha, nombre, keys}]`, se registran desde el repaso extra o desde «Repaso de flojos». Salen como «❌ Fallados en simulacro» y en las sugerencias hasta que repasas ese tema (repaso hecho de fecha igual o posterior).

## «Siguiente vuelta» y «¿Dónde estás?» (diciembre 2026)

- **Calendario → botón «↺ Siguiente vuelta desde este día»** (antes «Empezar de nuevo»): la categoría que marques
  pasa a la vuelta siguiente desde ese día (empieza por su primer tema y el nº de vuelta sigue contando). Los temas de la
  vuelta en curso que no llegaste a estudiar quedan marcados como **Inacabada** (nuevo estado de vuelta, también elegible
  a mano). **No se borra nada**: notas, tests y comentarios se quedan en su vuelta. Los reinicios antiguos (que volvían a
  la vuelta 1) siguen calculándose igual; los nuevos se anotan en `settings.reiniciosVuelta`. «Deshacer» sigue funcionando.
- **Calendario personal → al abrir un día, desplegables «¿Dónde estás?» (Mañana / Tarde)** con YUNQUERA, COIN, MÁLAGA u
  «Otra…» (texto libre). Se guarda en `state.ubicacion = { 'YYYY-MM-DD': {m, t} }` y se ve en un cuadrito junto al número
  del día en «Todo incluido» y en el Calendario personal (un solo cuadro si todo el día es el mismo sitio; «M» y «T» si cambia).

## Pestaña «Cambios a mano», deshacer y ubicación rápida (diciembre 2026)

- **Cambios a mano** (menú, grupo Sistema): lista, con lo más reciente arriba, de todo lo que has ajustado tú:
  saltos de ortografía/inglés/leves/exámenes, «siguiente vuelta», reinicios de Clases y dónde estás (los días
  seguidos iguales se juntan). Cada fila tiene «Ver día» y «✕ Quitar». Debajo, las **vueltas inacabadas** con «Retomar».
- **Deshacer**: aplicar o quitar un salto, repetir una ubicación y quitar/retomar desde Cambios a mano guardan un punto
  de «Deshacer» (el mismo del reinicio, solo recuerda lo último).
- **Clases → siguiente vuelta**: Conocimientos, Inglés y Psicotécnicos pasan a la siguiente vuelta (las clases anteriores
  siguen contando y los temas que iban por detrás muestran las vueltas como ✗ inacabadas). Ortografía y gramática y
  Seminarios siguen empezando de cero. Marca en `settings.reiniciosClasesVuelta`.
- **Ubicación**: el desplegable ofrece los sitios que ya escribiste; «Toda la semana» y «Hasta el día» repiten un día
  en otros; cada calendario muestra bajo la barra del mes cuántos días has estado en cada sitio.
