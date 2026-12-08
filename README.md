# Meliora Fit

Plataforma de entrenamiento en español: rutinas, constructor con mapa muscular, sesiones con historial, "Qué podés mejorar en 12 sesiones", relojes (cronómetro, temporizador, Tabata/HIIT) y agenda.

## Dónde se usa
La app publicada vive como página de Claude: https://claude.ai/artifact/HZbNNErrwtsa2TiBSZiK2P
Se abre desde cualquier navegador o el celular iniciando sesión en Claude.

Este repositorio guarda el código. Fuera de Claude la página no guarda datos: usa `claude.use('db' | 'user' | 'assets' | 'mcp')`, que solo existe dentro de Claude.

## Estructura
- `site/`: index.html, app.css, app.js, importer.js (lectura de la planilla), muscles.js (mapa muscular), fatloss.js (sistemas para descenso de % graso y plan de 6 meses).
- `test/`: pruebas con Playwright y un runtime simulado (`mock-runtime.js`) que guarda en localStorage.

## Probar en local
```
npx http-server -p 8765 -c-1 .
node test/importer.test.js
node test/e2e.js && node test/e2e2.js && node test/e2e3.js
```
