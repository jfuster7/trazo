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

## Publicar

`node stamp.mjs` antes de cada subida: marca la versión en `sw.js` para que los dispositivos descarguen los archivos nuevos (la web abre siempre con lo guardado, también sin conexión).

## Pruebas

Con Python, Playwright y Chrome:

```
python3 tests/web.py     # guardado, copia de seguridad y uso sin conexión
python3 tests/sync.py    # sincronización, con una imitación de Notion
python3 tests/gest.py    # gestos táctiles
python3 tests/flows.py   # proyectos, áreas, selección, papelera
```
