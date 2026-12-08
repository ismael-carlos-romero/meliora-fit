# Catálogo base (site/seed.js)

La app trae un catálogo incluido para no depender de «Leer la planilla». La base de datos lo complementa campo a campo.

- `biblioteca.json` y `plantillas.json`: valores de las pestañas «Biblioteca de ejercicios» y «Plantillas por objetivo» (API de Sheets).
- Planilla de Entrenamiento (7 días AMRAP) y YOGA (posturas con enlace) salen de los PDF exportados (`mk.py`, con `tools/pfd/cells.py`).
- No se leen pestañas personales (meses, Isma, Pao, horarios) ni las casillas de registro.

```
python3 tools/seed/mk.py   # rutas de los PDF dentro del script
node tools/seed/emit.js /tmp/seed/grids.json
```
