# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Estudiantes y docentes de ingeniería química que utilizan el simulador en clases, talleres, entregas académicas y sustentaciones de procesos químicos.

## Product Purpose

Permitir comprender paso a paso el funcionamiento de una planta industrial de producción de hidrógeno por Reformado de Metano con Vapor (SMR) directamente desde su Diagrama de Flujo de Proceso (PFD), vinculando en tiempo real cada equipo y corriente con sus catalizadores, ecuaciones termodinámicas en función de T y P y balances de masa y energía. El éxito consiste en que un estudiante o docente pueda explorar el proceso de forma clara y progresiva sin perder rigor científico ni verse abrumado por tablas o controles simultáneos.

## Positioning

A diferencia de una hoja de cálculo estática o un simulador genérico de caja negra, este simulador convierte el propio PFD en la superficie central de exploración y aprendizaje: cada equipo y corriente despliega bajo demanda sus parámetros locales, balances exactos, ecuaciones de equilibrio y sensibilidad paramétrica, con cálculo instantáneo y trazabilidad bibliográfica explícita `[1]–[7]`.

## Operating Context

- Uso en navegador de escritorio durante clases magistrales, sesiones de estudio, análisis de sensibilidad y sustentaciones académicas.
- Flujo principal: observar el panorama completo en el PFD, enfocar un equipo o corriente específica para inspeccionar su cálculo/ecuaciones/proceso, ajustar variables operativas para evaluar efectos de Le Chatelier y exportar el reporte completo a Excel (`.xlsx`) o CSV cuando se requiere respaldo documental.

## Capabilities and Constraints

- **Fidelidad bibliográfica y termodinámica estricta:** Preservar sin simplificaciones las correlaciones de equilibrio SMR/WGS de Xu & Froment `[1]`, craqueo irreversible de hidrocarburos C₂⁺ `[2]`, parámetros de proceso y horno `[3, 4, 6]`, aproximaciones al equilibrio de Twigg `[5]` y base polinómica de capacidades caloríficas y Antoine del NIST Chemistry WebBook `[7]`.
- **Paridad numérica completa:** Mantener equivalencia numérica con el modelo de referencia [BEEYQ.py](BEEYQ.py) (7 equipos: `HDS-101`, `E-101`, `R-101`, `HTS/LTS`, `V-101`, `PSA-101`, `F-101`; corrientes `S1`–`S10`, `S1'`, `S4'`; 11 grados de libertad con validación `Σy ≤ 1.0`; cierre atómico `C, H, O, N` al `100.0000%`; curvas de sensibilidad `T`/`P` en `R-101`; exportación `.xlsx` de 4 hojas).
- **Idioma y terminología:** Toda la interfaz, etiquetas, explicaciones y reportes deben permanecer en español con terminología técnica rigurosa de ingeniería química y notación química/matemática correcta (`CH₄`, `H₂O`, `CO₂`, `H₂`, `η`, `ΔT`).
- **Compromiso de interfaz:** La ventana completa se enfoca en el PFD y el resto de funciones se revela mediante divulgación progresiva sin sobrecargar ninguna vista ni ocultar o eliminar funcionalidad.
- **Sin compromisos de marca institucional:** No hay logotipo, nombre comercial registrado ni manual de marca institucional impuesto (decisión abierta).

## Evidence on Hand

- Modelo estacionario original en Python: `BEEYQ.py`.
- Motor termodinámico en TypeScript y pruebas de paridad verificadas: `src/lib/sim/thermo.ts`, `src/lib/sim/engine.ts`, `src/lib/sim/engine.test.ts`.
- Documentación por equipo y 7 referencias bibliográficas completas `[1]–[7]`: `src/lib/sim/equipmentDocs.ts` y `src/lib/sim/thermo.ts`.
- **Ausencias confirmadas (no fabricar):** No existen testimonios, métricas de adopción, clientes comerciales, precios ni licencias comerciales.

## Product Principles

1. **El PFD como eje de comprensión:** El diagrama de flujo lidera la experiencia; cada equipo y corriente es el punto de entrada natural a su física, sus ecuaciones y sus datos.
2. **Divulgación progresiva sin sacrificar rigor:** Mostrar primero la señal esencial y revelar controles avanzados, tablas de 8 especies, ecuaciones detalladas y auditorías al enfocar o solicitarlos.
3. **Transparencia termodinámica verificable:** Ningún valor es caja negra; todo resultado se explica mediante sus ecuaciones explícitas en T y P, sus citas `[1]–[7]` y el cierre atómico comprobable al 100%.
4. **Claridad humana en español técnico:** Priorizar lenguaje natural, directo y libre de redundancia, evitando notación de código en las etiquetas visibles mientras se mantiene precisión científica estricta.
