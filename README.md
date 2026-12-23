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
| `sheets.js` | Hojas, menús, tarjeta de nueva tarea y arranque |
| `icons.js`, `glyphs.js` | Iconos de interfaz (Lucide, ISC) e iconos rellenos (Phosphor, MIT) |
| `preact.js` | Preact, hooks y htm |
| `sw.js`, `manifest.webmanifest`, `icons/` | Uso sin conexión e icono de inicio |

## Datos

Las tareas se guardan en el navegador de cada dispositivo (`localStorage`, clave `trazo:v1`). No hay servidor. No cambies esa clave ni los identificadores: se perdería lo ya guardado.

## Pruebas

Con Python, Playwright y Chrome:

```
python3 tests/web.py     # guardado, copia de seguridad y uso sin conexión
python3 tests/gest.py    # gestos táctiles
python3 tests/flows.py   # proyectos, áreas, selección, papelera
```
