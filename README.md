# Trazo

Gestor de tareas personal, minimalista y pensado para el móvil. Web estática, sin compilación: lo que hay en `main` es lo que se publica en Vercel.

## Archivos

| Archivo | Qué contiene |
| --- | --- |
| `index.html` | Página y orden de carga |
| `app.css` | Colores, tipografía y todas las piezas |
| `core.js` | Fechas, repetición, lenguaje natural, tareas y guardado |
| `gestures.js` | Muelles, transiciones y gestos |
| `views.js` | Páginas: Hoy, Proyectos, Ajustes y las demás |
| `account.js` | Contraseña y sincronización con Notion |
| `avisos.js` | Notificaciones de las tareas con hora |
| `api/` | Funciones de Vercel: sesión, sincronización y tarea nocturna |
| `sheets.js` | Hojas, menús, tarjeta de nueva tarea y arranque |
| `icons.js`, `glyphs.js` | Iconos de interfaz (Lucide, ISC) e iconos rellenos (Phosphor, MIT) |
| `preact.js` | Preact, hooks y htm |
| `sw.js`, `manifest.webmanifest`, `icons/` | Uso sin conexión e icono de inicio |

## Datos

Las tareas se guardan en el navegador (`localStorage`, clave `trazo:v1`) y, si hay sesión, también en la base «Trazo» de Notion. No cambies esa clave ni los identificadores: se perdería lo ya guardado.

Variables en Vercel (sin ellas, la web funciona sólo en el dispositivo):

| Variable | Qué es |
| --- | --- |
| `NOTION_TOKEN` | Clave de la conexión interna de Notion, con acceso sólo a la base «Trazo» |
| `TRAZO_PASSWORD` | Contraseña para entrar, de 10 caracteres o más. Cambiarla cierra todas las sesiones |

Cada fila guarda sus columnas visibles y, en `Datos`, la copia completa. Mandan las columnas: si se edita una fila en Notion o se marca en el widget, la app lo recoge.

## Avisos

Una tarea con día y hora manda una notificación (Web Push) a los dispositivos que la hayan activado en Ajustes. En iPhone hace falta abrir la web desde la pantalla de inicio (iOS 16.4 o posterior).

- Al guardar una tarea, `api/sync.js` deja en la cola de Vercel (`avisos`) los avisos de los próximos tres días; `api/cron.js` añade cada noche los siguientes. `api/avisar.js` los recibe a su hora, mira en Notion cómo está la tarea en ese momento y, si nada ha cambiado, la envía.
- Cambiar, completar o borrar una tarea no necesita cancelar nada: el aviso antiguo llega, ve que ya no cuadra y se descarta.
- Cada dispositivo es una fila de Notion con clave `push/…`. Las claves de firma salen de `TRAZO_PASSWORD` y `NOTION_TOKEN`: no hay más variables que configurar.

## Widget del iPhone

`api/widget.js` es la única entrada del widget: lee las tareas con fecha hasta dentro de 8 días y las marca o desmarca. No puede borrar ni editar nada más.

- El widget pide una clave, que nace sin permiso, y abre la web con `?vincular=…`. Con la sesión abierta, «Vincular widget» le da permiso (`api/vinculo.js`); la fila `widget/…` de Notion guarda sólo el identificador, nunca la clave.
- Se quita en Ajustes > Widget, o cambiando `TRAZO_PASSWORD`.

## Publicar

`node stamp.mjs` antes de cada subida: marca la versión en `sw.js` para que los dispositivos descarguen los archivos nuevos (la web abre siempre con lo guardado, también sin conexión).

## Pruebas

Con Python, Playwright y Chrome:

```
python3 tests/web.py     # guardado, copia de seguridad y uso sin conexión
python3 tests/sync.py    # sincronización, con una imitación de Notion
python3 tests/avisos.py  # avisos, de activarlos a tocarlos
python3 tests/widget.py  # vincular el widget, leer, marcar y desvincular
python3 tests/gest.py    # gestos táctiles
python3 tests/flows.py   # proyectos, áreas, selección, papelera
python3 tests/loop.py    # deshacer, horas escritas, volver y abrir, saltos y giro
python3 tests/perfil.py  # tu perfil, límites de la página y zonas vacías
```
