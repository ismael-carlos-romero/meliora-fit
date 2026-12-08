# Generador de rutinas Plenitud Física

Lee los PDF exportados de las pestañas P.F.D.1 a P.F.D.5 de la planilla y genera `site/hybrid.js` y `site/img/pfd/`.
Usa la grilla de celdas del PDF para ubicar bloques, ejercicios, imágenes y enlaces.

    pip install pymupdf pillow
    python3 tools/pfd/build.py   # ajustar las rutas de PDFS al principio del archivo

`alias.json` corrige nombres; los músculos que no vienen en la planilla se infieren del nombre (campo `inferred`) y se pueden corregir desde Catálogo.
