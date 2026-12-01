---
name: Carta Sinóptica de Masa y Energía — Planta H₂ (SMR)
description: Sistema de diseño técnico diurno de alto contraste para simulación interactiva y proyección en aula de plantas de hidrógeno SMR.
colors:
  indigo-shell: "#1a2340"
  indigo-elevated: "#243054"
  indigo-border: "#364572"
  daylight-canvas: "#f2f5f8"
  drafting-grid: "#d8e1eb"
  plate-white: "#ffffff"
  plate-subtle: "#e9eff5"
  ink-primary: "#1a2340"
  ink-secondary: "#3f4d6b"
  ink-muted: "#5a6884"
  ink-on-shell: "#ffffff"
  ink-on-shell-muted: "#b8c6e0"
  vermilion-heat: "#c23822"
  vermilion-hover: "#a62c19"
  vermilion-soft: "#fdece9"
  vermilion-ink: "#992614"
  cobalt-cool: "#1d4ed8"
  cobalt-soft: "#e8f0fe"
  cobalt-ink: "#1e3a8a"
  cyan-steam: "#0e7490"
  cyan-soft: "#e6f5f9"
  amber-syngas: "#b45309"
  amber-soft: "#fef3e2"
  emerald-hydrogen: "#0d7a65"
  emerald-soft: "#e5f5f1"
  mint-hydrogen-on-shell: "#6ee7d4"
  violet-fuel: "#6d28d9"
  violet-soft: "#f2ecfe"
  border-medium: "#9eb0c7"
  border-subtle: "#d3dde8"
typography:
  title:
    fontFamily: "Archivo, Segoe UI, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Archivo, Segoe UI, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Archivo, Segoe UI, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: "Archivo, Segoe UI, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.06em"
  numeric:
    fontFamily: "JetBrains Mono, ui-monospace, Consolas, monospace"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "0em"
    fontFeature: "tnum"
rounded:
  none: "0px"
  plate: "2px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
components:
  button-primary:
    backgroundColor: "{colors.vermilion-heat}"
    textColor: "{colors.ink-on-shell}"
    rounded: "{rounded.none}"
    padding: "0 14px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.vermilion-hover}"
  button-shell:
    backgroundColor: "{colors.indigo-elevated}"
    textColor: "{colors.ink-on-shell}"
    rounded: "{rounded.none}"
    padding: "0 12px"
    height: "36px"
  button-shell-active:
    backgroundColor: "{colors.plate-white}"
    textColor: "{colors.indigo-shell}"
  badge-atomic-ok:
    backgroundColor: "{colors.emerald-hydrogen}"
    textColor: "{colors.ink-on-shell}"
    rounded: "{rounded.none}"
    padding: "4px 8px"
  plate-equipment:
    backgroundColor: "{colors.plate-white}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.plate}"
  thermal-rail-cell:
    backgroundColor: "{colors.plate-white}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.none}"
    padding: "8px 12px"
    height: "66px"
  thermal-rail-cell-active:
    backgroundColor: "{colors.indigo-shell}"
    textColor: "{colors.ink-on-shell}"
---

# Design System: Carta Sinóptica de Masa y Energía — Planta H₂ (SMR)

## Overview

**Creative North Star: "La Carta Sinóptica de Masa y Energía"**

Este sistema de diseño está concebido para un simulador de ingeniería química operado con frecuencia en proyectores de aula, pantallas compartidas y sesiones de estudio técnico. En lugar de una plantilla SaaS neutra con tarjetas flotantes y desenfoques decorativos —o de un tablero SCADA oscuro de bajo contraste bajo luz ambiental—, adopta la precisión diurna de una carta técnica de proceso: una cabecera estructural en índigo profundo (`#1a2340`) sostiene la lectura global, un lienzo gris-azulado claro (`#f2f5f8`) enmarca el PFD como protagonista absoluto, y un riel térmico inferior acoplado conecta de forma bidireccional las cargas energéticas (`MW`) con cada unidad del proceso.

Cada decisión visual codifica una magnitud física real antes que ornamento. El grosor de cada tubería escala dinámicamente con el flujo molar (`kmol/h`), las barras horizontales integradas dentro de cada equipo representan su carga térmica proporcional en `MW`, y los paneles de divulgación progresiva se acoplan ortogonalmente a los bordes izquierdo y derecho con filetes nítidos de `2px`, manteniendo la jerarquía clara incluso desde el fondo de un salón de clases.

**Key Characteristics:**
- Contraste diurno de proyección (`≥5.3:1` en todos los encabezados activos sobre color sólido y `>12:1` en tinta primaria sobre placa blanca).
- Codificación cuantitativa directa: grosor de tubería proporcional al flujo molar y barras de deber térmico (`MW`) integradas en el diagrama.
- Geometría ortogonal de plano técnico (`0px` en controles y estructura; `2px` máximo en placas SVG del PFD), sin vidrio borroso ni sombras blandas gratuitas.
- Divulgación progresiva acoplada a los bordes del lienzo (controles globales a la izquierda, inspector contextual de equipo o corriente a la derecha, perfil térmico vivo en la base).

## Colors

Una paleta funcional y contenida donde el índigo profundo y el blanco arquitectónico forman el marco estructural, y cada color cromático responde exclusivamente a un régimen térmico o de proceso verificable.

### Primary
- **Indigo Shell** (`#1a2340`): Cabecera superior de `60px`, encabezados de tabla, bordes estructurales de `2px`, estado activo invertido en el riel térmico y tinta principal sobre superficies claras.
- **Vermilion Heat** (`#c23822`): Acción primaria de exportación (`Excel`), carga endotérmica y foco térmico (`R-101`, `F-101`, flujo radiante y corriente `S4` a `850 °C`). Su tono oscuro garantiza contraste WCAG AA (`5.3:1`) con texto blanco pequeño.

### Secondary
- **Cobalt Cool** (`#1d4ed8`): Recuperación de calor, enfriamiento (`WHB`, `Inter-Shift`, `V-101`) y corrientes de gas natural/gas seco (`S1`, `S7`).
- **Emerald Hydrogen** (`#0d7a65`): Producto hidrógeno purificado `99.99%` (`PSA-101`, corriente `S8`), energía convectiva disponible y confirmación de cierre atómico `C·H·O·N 100%`.

### Tertiary
- **Cyan Steam** (`#0e7490`): Vapor de proceso (`S2`), precalentador/mezclador (`E-101`) y agua condensada (`S6`).
- **Amber Syngas** (`#b45309`): Corrientes intermedias de mezcla precalentada (`S3`), reactores Shift (`HTS / LTS`) y syngas desplazado (`S5`).
- **Violet Fuel** (`#6d28d9`): Circuito cerrado de gas de cola PSA (`S9`) y gas natural combustible suplementario (`S10`) hacia el horno.

### Neutral
- **Daylight Canvas** (`#f2f5f8`): Superficie de trabajo del PFD y fondos internos de controles agrupados dentro de los cajones.
- **Drafting Grid** (`#d8e1eb`): Líneas discretas de registro zonal dentro del plano SVG (`ACONDICIONAMIENTO`, `REFORMADO SMR · SHIFT · HORNO F-101`, `CONDENSACIÓN Y PURIFICACIÓN H₂`).
- **Plate White** (`#ffffff`): Superficie opaca de las 7 placas de equipo, las 10 placas de corriente, los cajones laterales, el riel térmico inferior y el modal de análisis.
- **Plate Subtle** (`#e9eff5`): Fondos de barra de encabezado de cajón, filas de total en tablas, estado hover en celdas y carriles de barras de composición/energía.
- **Ink Secondary / Muted** (`#3f4d6b` / `#5a6884`): Subtítulos de unidades, rótulos de métricas, unidades secundarias y textos de apoyo.

### Named Rules
- **The Physical Meaning Rule.** Ningún color cromático se usa como decoración genérica: bermellón significa calor/carga endotérmica o acción principal; cobalto significa enfriamiento/recuperación o gas de proceso; esmeralda significa `H₂` puro o verificación atómica; violeta significa combustible reciclado/trim.
- **The Projector Contrast Rule.** Toda superficie de acento que porte texto blanco (`11px`–`12px`) mantiene contraste `≥4.5:1` con texto al `100%` de opacidad (`#ffffff`), evitando tonos pastel o textos grises sobre fondo oscuro.

## Typography

**Display & Body Font:** `Archivo` (auto-hospedada en `static/fonts/`, fallback `Segoe UI, system-ui, sans-serif`)
**Data & Measurement Font:** `JetBrains Mono` (auto-hospedada en `static/fonts/`, fallback `ui-monospace, Consolas, monospace`)

**Character:** `Archivo` aporta claridad neo-grotesca de señalética técnica que resiste proyecciones a distancia sin perder compacidad en cajones de `436px`; `JetBrains Mono` con `font-variant-numeric: tabular-nums` mantiene alineación vertical perfecta en balances molares, presiones, temperaturas y errores atómicos.

### Hierarchy
- **Title** (`700`, `1rem` / `16px`, line-height `1.25`, tracking `-0.01em`): Títulos de equipos y corrientes dentro de los inspectores acoplados.
- **Headline** (`700`, `0.9375rem` / `15px`, line-height `1.3`): Marca de cabecera (`Planta H₂`) y títulos de sección dentro del modal de análisis.
- **Body** (`400`, `0.8125rem` / `13px`, line-height `1.55`, medida `65–75ch`): Descripciones físicas de catalizadores, notas de Le Chatelier y referencias bibliográficas `[1]–[7]`.
- **Label** (`700`, `0.6875rem` / `11px`, tracking `0.06em`–`0.09em`, mayúsculas selectivas): Encabezados de KPI en cabecera, etiquetas zonales del plano y títulos de tablas.
- **Numeric** (`700`, `0.875rem`–`0.9375rem`, `JetBrains Mono`, `tabular-nums`): Flujos (`kmol/h`), cargas térmicas (`MW`), presiones (`bar`), temperaturas (`°C`) y cierre atómico (`%`).

### Named Rules
- **The Typographic Sign Rule.** Todo deber térmico negativo (enfriamiento o recuperación de calor) utiliza el signo menos tipográfico `−` (`U+2212`), nunca guion ASCII `-`, y todo deber positivo relevante lleva `+` explícito.
- **The Chemical Formula Rule.** Las especies químicas visibles para el usuario usan subíndices reales (`CH₄`, `C₂H₆`, `C₃H₈`, `H₂O`, `CO₂`, `H₂`, `N₂`), reservando identificadores planos únicamente para código interno y encabezados de exportación CSV/Excel.

## Layout

La aplicación ocupa exactamente el viewport completo (`100vw × 100vh`, `overflow: hidden`) dividido en tres bandas fijas que eliminan el scroll global:
1. **Cabecera superior fija (`60px`):** Marca e indicador atómico a la izquierda, 5 KPIs globales clicables al centro (visibles desde `1024px` / `lg` en adelante para proyectores estándar) y 3 acciones globales a la derecha.
2. **Escenario central PFD (`top: 60px; bottom: 66px`):** Lienzo interactivo con `viewBox="0 0 1480 510"` centrado automáticamente; al abrir el cajón izquierdo (`344px`) o el derecho (`404px`–`436px`) en escritorio (`≥1024px`), el escenario aplica `padding` lateral transicionado (`200ms`) para re-encuadrar el diagrama sin ocluir ninguna unidad. En móvil (`<640px`), el PFD mantiene un ancho legible (`min-w: 980px`) desplazable horizontalmente en lugar de colapsarse a texto ilegible.
3. **Riel térmico inferior fijo (`66px`):** Pista horizontal en una sola fila con las 6 etapas térmicas (`min-w: 144px` cada una, scroll horizontal fluido en móvil sin recortes verticales).

## Elevation & Depth

El sistema es **plano por defecto y estructural por borde**: la jerarquía se construye mediante contraste de superficie (`#1a2340` vs. `#ffffff` vs. `#f2f5f8`) y filetes sólidos de `1.5px`–`2px`, nunca mediante tarjetas flotantes con desenfoque (`backdrop-filter`) ni halos de color sin desplazamiento. Las sombras aparecen únicamente con desplazamiento direccional en estados elevados: cajones acoplados, modal global, y placas SVG activas o bajo cursor (`hover`).

### Shadow Vocabulary
- **Drawer Shadow Right** (`-8px 0 28px -12px rgba(26, 35, 64, 0.22)`): Cajón contextual derecho (`EquipmentDrawer`, `StreamDrawer`) sobre el lienzo PFD.
- **Drawer Shadow Left** (`8px 0 28px -12px rgba(26, 35, 64, 0.22)`): Cajón global izquierdo (`VariablesDrawer`).
- **Modal Shadow** (`0 20px 50px -16px rgba(26, 35, 64, 0.35)`): Modal de análisis global (`AnalyticsModal`) sobre telón índigo translúcido (`rgba(26, 35, 64, 0.45)`).
- **Plate Focus / Hover Drop** (`drop-shadow(0 5px 8px rgba(26, 35, 64, 0.22))`): Respuesta táctil de placas de equipo y corriente en el PFD al pasar el cursor o quedar enfocadas.

### Named Rules
- **The Structural Edge Rule.** La separación entre regiones activas se declara con bordes sólidos de `2px` en `#1a2340` y superficies opacas; el desenfoque de fondo está prohibido en toda la aplicación.

## Shapes

Geometría ortogonal de lámina de ingeniería:
- **Controles, botones, pestañas, inputs, cajones y modal:** esquinas rectas (`0px`) que refuerzan el rigor técnico y evitan la estética de plantilla SaaS redondeada.
- **Placas del PFD (equipos y corrientes):** radio mínimo de `2px` (`rx="2"`), con banda superior sólida (`27px`) en equipos y etiqueta de esquina sólida (`26px–32px × 20px`) en corrientes.
- **Enfoque jerárquico en reposo:** el núcleo termodinámico (`R-101`) lleva marco bermellón de `2.5px` más un filete exterior de registro (`offset 5px`, opacidad `0.28`), `F-101` marco bermellón y `PSA-101` marco esmeralda; el resto descansa en `#1a2340`.

## Components

### Buttons
- **Shape:** Rectangular ortogonal (`0px`).
- **Primary (`Excel`):** Fondo `#c23822`, texto `#ffffff` (`700`, `12px`), altura `36px`, padding `0 14px`; hover `#a62c19`; focus ring `2px solid #c23822` con `2px` de desplazamiento.
- **Shell Secondary (`Variables`, `Análisis`):** Fondo `#243054`, borde `1px solid #364572`, texto `#ffffff` (`600`, `12px`), altura `36px`; estado activo (`aria-pressed="true"`) invertido a fondo `#ffffff` con texto `#1a2340`.

### Synoptic Equipment Plates (Signature Component)
- **Structure:** Placa rectangular (`rx="2"`, `2px` borde), cabecera sólida de `27px` con código monoespaciado a la izquierda y condición clave (`T` o `η`) a la derecha en `#ffffff`, nombre en `Archivo 700` (`14px`), métrica de proceso en `JetBrains Mono 700` (`12px`), y barra proporcional de deber térmico (`7px` de alto en `#c23822` o `#1d4ed8`) con lectura `±MW` y tipo de servicio.
- **States:** En reposo muestra foco diferenciado en `R-101`/`F-101`/`PSA-101`; en `hover` cambia el borde a `#c23822` y eleva con `drop-shadow`; al seleccionarse enciende foco y atenúa nodos/tuberías desconectados a `opacity: 0.25`.

### Flow-Scaled Process Pipes (Signature Component)
- **Encoding:** El ancho de trazo escala con $\sqrt{F_{\text{tot}} / F_{\max}}$ entre `3.5px` y `15px`, lleva puntas de flecha estáticas (`<marker>`) para garantizar legibilidad sin animación (`prefers-reduced-motion` y capturas estáticas) y trazos centrales blancos deslizantes (`1.4s linear`) cuando el movimiento está habilitado.

### Docked Thermal Profile Rail (Signature Component)
- **Structure:** Franja inferior fija de `66px` con 6 celdas clicables (`E-101`, `R-101`, `WHB + Inter-Shift`, `V-101`, `F-101`, `Zona Convectiva`) en pista horizontal continua; cada celda muestra etiqueta, cuadrado semántico de `8px`, lectura `±MW` tabular y barra proporcional de `4px`. Al enfocarse el equipo correspondiente, la celda se invierte a `#1a2340`.

### Range Sliders & Inputs
- **Style:** Carril rectangular de `6px` (`#d3dde8`) con deslizador rectangular de `14×18px` en el color semántico del subsistema (`--range-accent`) y borde blanco de `2px`. Campos numéricos con borde `1px solid #1a2340`, alineación derecha y cifras tabulares.

### Navigation & Drawers
- **Docked Drawers:** Acoplados a izquierda (`344px`, `VariablesDrawer`) o derecha (`404px–436px`, `StreamDrawer`/`EquipmentDrawer`) entre cabecera y riel térmico, con pestañas planas marcadas por borde inferior de `2px` en `#c23822`.

## Do's and Don'ts

### Do:
- **Do** mantener contraste `≥4.5:1` en todo texto sobre acentos sólidos (usar `#c23822` para bermellón con texto blanco y `#ffffff` al `100%` en encabezados de placas).
- **Do** usar `JetBrains Mono` con `tabular-nums` y signo menos tipográfico `−` (`U+2212`) en toda cifra de flujo, temperatura, presión, conversión o deber térmico.
- **Do** vincular de forma bidireccional cualquier tabla o riel térmico con el foco en el PFD para que el docente pueda señalar una etapa desde cualquier vista.
- **Do** ocultar por defecto filas en cero dentro de los balances por equipo (con conmutador `Ver todas (8)`) para no sobrecargar la proyección.

### Don't:
- **Don't** introducir tarjetas flotantes redondeadas (`rounded-2xl`), desenfoques de vidrio (`backdrop-blur`), sombras difusas en reposo ni halos de color sin desplazamiento (`0 0 0 4px`).
- **Don't** colocar *kickers* o textos *eyebrow* por encima de encabezados ni bordes coloreados en un solo costado de cajas redondeadas.
- **Don't** ocultar los 5 KPIs globales en proyectores de `1024px–1279px` ni envolver el riel térmico en múltiples filas dentro de una altura fija.
- **Don't** usar colores cromáticos como decoración arbitraria fuera del código físico del proceso SMR.
