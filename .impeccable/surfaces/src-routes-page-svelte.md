---
version: 1
slug: "src-routes-page-svelte"
primary_target: "src/routes/+page.svelte"
related_targets: []
---

# Surface Brief: Simulador PFD Planta H₂ (SMR)

- **Scope:** `src/routes/+page.svelte` (aplicación principal interactiva y sus paneles contextuales)
- **Mode:** `operate`
- **Audience & Scene:** Estudiantes y docentes de ingeniería química proyectando la simulación en aula o sustentación académica; alta legibilidad a distancia en proyector.
- **Job & Core Flow:** Comprender el proceso SMR desde el PFD a pantalla completa, hacer clic en cualquier equipo (`HDS-101`–`F-101`) o corriente (`S1`–`S10`) para revelar controles locales, balances y ecuaciones KaTeX en T/P, evaluar sensibilidad paramétrica y exportar `.xlsx`.

## Direction contract

- **THESIS:** Carta Sinóptica de Masa y Energía — un PFD técnico diurno donde la magnitud física real (flujo molar en grosor de tubería y carga térmica en barras `MW` integradas por equipo) se lee de un vistazo desde el fondo del aula, rechazando la plantilla SaaS neutra de tarjetas flotantes con sombras difusas y el tablero SCADA negro de neón.
- **OWN-WORLD:** Cabecera estructural índigo profundo (`#1A2340`) con tipografía blanca de alto contraste, lienzo diurno gris-azulado técnico (`#F2F5F8`), placas blancas con bordes ortogonales definidos (`#1A2340`, 2px sin vidrio borroso ni sombras blandas), bermellón térmico (`#D9462F`) para cargas endotérmicas/horno, azul cobalto (`#2563EB`) para recuperación/enfriamiento, esmeralda (`#0D7A65`) para H₂ 99.99% y violeta (`#6D28D9`) para reciclo de combustible; cápsulas planas de alto contraste y números estrictamente tabulares monoespaciados.
- **STORY:** El docente o estudiante abre la planta y ve de inmediato dónde se expande la masa (`R-101`) y dónde se absorbe o recupera energía (`+5.85 MW`, `−9.30 MW`, `10.83 MW`), hace clic en cualquier equipo, corriente o celda del perfil térmico inferior para abrir su inspector con controles locales, balance molar y ecuaciones en T/P, comprueba el cierre atómico 100% y exporta el reporte Excel.
- **FIRST VIEWPORT:** Cabecera fija superior (`60px`, `#1A2340`) con marca + badge `C·H·O·N 100%`, 5 KPIs tabulares clicables y botones `Variables`, `Análisis` y `Excel` (`#D9462F`); lienzo central PFD a ancho y alto completo (`#F2F5F8`) auto-encuadrado con las 7 unidades (cada una con cabecera sólida, métrica principal y barra térmica `MW`), las 10 corrientes clicables y tuberías proporcionales al flujo molar; riel inferior acoplado (`66px`, `#FFFFFF`, borde superior 2px `#1A2340`) con el **Perfil Térmico Vivo** bidireccional de 6 etapas clicables.
- **FORM:** Carta Sinóptica de Masa y Energía (candidato 7 de la lista fundamentada, Re-roll 1, elevado con magnitud visual directa, índice bidireccional, cápsulas planas de alto contraste y alineación tabular estricta), `seed:a03ffe51abd2b19e`.
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
