import type { EquipmentId, StreamId } from './types';

export interface EquipmentDoc {
	id: EquipmentId;
	code: string;
	shortName: string;
	title: string;
	subtitle: string;
	accent: string;
	connectedStreams: StreamId[];
	summary: string;
	bullets: { label: string; text: string }[];
	equations: string[];
}

export const EQUIPMENT_ORDER: readonly EquipmentId[] = [
	'HDS-101',
	'E-101',
	'R-101',
	'HTS-LTS',
	'V-101',
	'PSA-101',
	'F-101'
];

export const EQUIPMENT_DOCS: Record<EquipmentId, EquipmentDoc> = {
	'HDS-101': {
		id: 'HDS-101',
		code: 'HDS-101',
		shortName: 'Desulfurador',
		title: 'Desulfurador de lecho ZnO',
		subtitle: 'Pretratamiento · Protección catalítica',
		accent: '#475569',
		connectedStreams: ['S1', 'S1_HDS'],
		summary:
			'Elimina trazas de azufre del gas natural por debajo de 0.1 ppmv para evitar el envenenamiento irreversible de los catalizadores de Ni (R-101) y Cu (LTS) [5].',
		bullets: [
			{
				label: 'Hidrogenólisis (CoMo/Al₂O₃)',
				text: 'Convierte mercaptanos y compuestos orgánicos de azufre en H₂S usando H₂ reciclado [5, 6].'
			},
			{
				label: 'Adsorción en lecho de ZnO',
				text: 'Fija el H₂S como ZnS sólido a 370 °C sin alterar los flujos de las especies mayoritarias [5, 6].'
			}
		],
		equations: [
			String.raw`\text{R-SH} + \text{H}_2 \xrightarrow{\text{CoMo/Al}_2\text{O}_3} \text{R-H} + \text{H}_2\text{S} \quad [5]`,
			String.raw`\text{ZnO}_{(s)} + \text{H}_2\text{S}_{(g)} \rightleftharpoons \text{ZnS}_{(s)} + \text{H}_2\text{O}_{(g)} \quad (370\,^\circ\text{C})\; [5]`,
			String.raw`\dot{Q}_{\text{HDS}} = \sum_{i=1}^{8} F_{i,\text{S1}} \int_{T_{\text{S1}}}^{T_{\text{HDS}}} C_{p,i}(T)\,dT \quad [7]`
		]
	},
	'E-101': {
		id: 'E-101',
		code: 'E-101',
		shortName: 'Precalentador y mezcla',
		title: 'Precalentador de carga y mezclador',
		subtitle: 'Integración térmica · Relación S/C',
		accent: '#0891b2',
		connectedStreams: ['S1_HDS', 'S2', 'S3'],
		summary:
			'Dosifica el vapor de proceso según la relación molar Vapor/Carbono (S/C) y eleva la mezcla hasta 600 °C en la sección convectiva del horno antes del reformador [3, 4, 6].',
		bullets: [
			{
				label: 'Prevención de coque',
				text: 'Operar con exceso de vapor (S/C = 2.5–4.0) inhibe la deposición de carbono sobre el catalizador de níquel [2, 5].'
			},
			{
				label: 'Operación física',
				text: 'Mezcla y calentamiento sensible gas-gas sin reacción química, con caída de presión de 1 bar [4, 6].'
			}
		],
		equations: [
			String.raw`F_{\text{H}_2\text{O,S2}} = \left(\frac{S}{C}\right) \cdot \left(F_{\text{CH}_4} + 2 F_{\text{C}_2\text{H}_6} + 3 F_{\text{C}_3\text{H}_8}\right)_{\text{S1}} \; [2, 5]`,
			String.raw`F_{i,\text{S3}} = F_{i,\text{S1'}} + F_{i,\text{S2}} \quad \forall i \in \{1\dots 8\}`,
			String.raw`\dot{Q}_{\text{E-101}} = \dot{H}_{\text{S3}}(600\,^\circ\text{C}) - \left[\dot{H}_{\text{S1'}}(370\,^\circ\text{C}) + \dot{H}_{\text{S2}}(350\,^\circ\text{C})\right] \; [3, 7]`
		]
	},
	'R-101': {
		id: 'R-101',
		code: 'R-101',
		shortName: 'Reformador primario',
		title: 'Reformador primario catalítico',
		subtitle: 'Catalizador Ni/α-Al₂O₃ · Equilibrio SMR + WGS',
		accent: '#c2410c',
		connectedStreams: ['S3', 'S4'],
		summary:
			'Tubos verticales refractarios empacados con catalizador Ni/α-Al₂O₃ dentro de la cámara radiante del horno, donde el gas natural reacciona con vapor para producir gas de síntesis [2, 5].',
		bullets: [
			{
				label: 'Equilibrio endotérmico (Le Chatelier)',
				text: 'El reformado absorbe calor (+206.2 kJ/mol) y expande moles (2 → 4): mejora a mayor temperatura y menor presión [1, 3, 4].'
			},
			{
				label: 'Craqueo total de C₂⁺',
				text: 'El etano y propano se convierten completamente en CO y H₂ al inicio del lecho [2].'
			},
			{
				label: 'Aproximación al equilibrio (ΔT)',
				text: 'Representa la desviación cinética real frente al equilibrio termodinámico ideal [5].'
			}
		],
		equations: [
			String.raw`\begin{aligned}\text{Craqueo } \text{C}_2^+: \quad &\text{C}_n\text{H}_{2n+2} + n\text{H}_2\text{O} \\ &\longrightarrow n\text{CO} + (2n+1)\text{H}_2 \quad [2]\end{aligned}`,
			String.raw`\begin{aligned}&\text{(R1) SMR: } \text{CH}_4 + \text{H}_2\text{O} \rightleftharpoons \text{CO} + 3\text{H}_2 \\ &K_{p1}(T_{\text{eq}}) = \exp\!\left(\frac{-26830}{T_{\text{eq}}} + 30.114\right) = \frac{y_{\text{CO}}\,y_{\text{H}_2}^3}{y_{\text{CH}_4}\,y_{\text{H}_2\text{O}}}\,P^2 \; [1]\end{aligned}`,
			String.raw`T_{\text{eq,SMR}} = (T_{\text{SMR}} - \Delta T_{\text{app,SMR}}) + 273.15\;[\text{K}] \quad [1, 5]`,
			String.raw`\begin{aligned}&\text{(R2) WGS: } \text{CO} + \text{H}_2\text{O} \rightleftharpoons \text{CO}_2 + \text{H}_2 \\ &K_{p2}(T) = \exp\!\left(\frac{4400}{T} - 4.036\right) = \frac{y_{\text{CO}_2}\,y_{\text{H}_2}}{y_{\text{CO}}\,y_{\text{H}_2\text{O}}} \quad [1]\end{aligned}`,
			String.raw`\begin{aligned}\dot{Q}_{\text{R-101}} &= \sum_{i} F_{i,\text{S4}}\,h_i(T_{\text{SMR}}) \\ &\quad - \sum_{i} F_{i,\text{S3}}\,h_i(600\,^\circ\text{C}) \quad [7]\end{aligned}`
		]
	},
	'HTS-LTS': {
		id: 'HTS-LTS',
		code: 'HTS / LTS',
		shortName: 'Reactores Shift',
		title: 'Tren de desplazamiento agua-gas',
		subtitle: 'Dos etapas adiabáticas · Fe₂O₃/Cr₂O₃ y Cu/ZnO',
		accent: '#b45309',
		connectedStreams: ['S4', 'S4_HTS', 'S5'],
		summary:
			'Convierte el CO del reformador en H₂ adicional mediante la reacción exotérmica Water-Gas Shift (−41.15 kJ/mol) en dos etapas con enfriamiento intermedio [5, 6].',
		bullets: [
			{
				label: 'Caldera WHB + HTS (350 °C)',
				text: 'Recupera calor del syngas y convierte el grueso del CO con alta velocidad sobre catalizador Fe₂O₃/Cr₂O₃ [5, 6].'
			},
			{
				label: 'Enfriador + LTS (205 °C)',
				text: 'El catalizador Cu/ZnO/Al₂O₃ aprovecha el equilibrio favorable a baja temperatura para reducir el CO residual a < 0.5% [5, 6].'
			}
		],
		equations: [
			String.raw`\text{CO} + \text{H}_2\text{O} \rightleftharpoons \text{CO}_2 + \text{H}_2 \quad (\Delta H^\circ_{298} = -41.15\;\text{kJ/mol})\; [7]`,
			String.raw`\begin{aligned}K_{p2}(T_{\text{eq}}) &= \exp\!\left(\frac{4400}{T_{\text{eq}}} - 4.036\right) \\ &= \frac{n_{\text{CO}_2}\,n_{\text{H}_2}}{n_{\text{CO}}\,n_{\text{H}_2\text{O}}} \quad [1]\end{aligned}`,
			String.raw`T_{\text{eq,Shift}} = (T_{\text{out}} + \Delta T_{\text{app}}) + 273.15\;[\text{K}] \quad [5]`,
			String.raw`\sum_{i} F_{i,\text{out}}\,h_i(T_{\text{out}}) = \sum_{i} F_{i,\text{in}}\,h_i(T_{\text{in}}) \quad [6, 7]`
		]
	},
	'V-101': {
		id: 'V-101',
		code: 'V-101',
		shortName: 'Condensador flash',
		title: 'Separador flash de condensado',
		subtitle: 'Equilibrio vapor-líquido · 40 °C',
		accent: '#0284c7',
		connectedStreams: ['S5', 'S6', 'S7'],
		summary:
			'Enfría el syngas desplazado hasta 40 °C para condensar y separar el agua de proceso (S6) antes de enviar el gas seco enriquecido en H₂ (S7) a la unidad PSA [4, 6].',
		bullets: [
			{
				label: 'Protección de lechos PSA',
				text: 'Reducir la humedad evita la saturación prematura de la alúmina y mejora la adsorción de CO₂, CH₄ y CO [6].'
			},
			{
				label: 'Recuperación de condensado',
				text: 'El agua líquida separada puede desgasificarse y reciclarse hacia la caldera de vapor de proceso [4].'
			}
		],
		equations: [
			String.raw`\log_{10}\!\left(P_{\text{sat}}\;[\text{bar}]\right) = 5.20389 - \frac{1733.926}{T[\text{K}] - 39.485} \; [7]`,
			String.raw`y_{\text{H}_2\text{O,S7}} = \frac{P_{\text{sat}}(T_{\text{flash}})}{P_{\text{flash}}} \quad [7]`,
			String.raw`\begin{aligned}F_{\text{H}_2\text{O,S7}} &= F_{\text{seco,S5}} \cdot \frac{y_{\text{H}_2\text{O,S7}}}{1 - y_{\text{H}_2\text{O,S7}}} \\ F_{\text{H}_2\text{O,S6}} &= F_{\text{H}_2\text{O,S5}} - F_{\text{H}_2\text{O,S7}}\end{aligned}`,
			String.raw`\dot{Q}_{\text{V-101}} = \dot{H}_{\text{S7}}^{(g)} + \dot{H}_{\text{S6}}^{(l)} - \dot{H}_{\text{S5}}^{(g)} \quad [7]`
		]
	},
	'PSA-101': {
		id: 'PSA-101',
		code: 'PSA-101',
		shortName: 'Purificador PSA',
		title: 'Adsorción por cambio de presión',
		subtitle: 'H₂ 99.99% · Ciclos multicapa isotérmicos',
		accent: '#059669',
		connectedStreams: ['S7', 'S8', 'S9'],
		summary:
			'Purifica el hidrógeno hasta 99.99% mediante columnas en paralelo con alúmina activada, carbón activado y zeolitas 5A/13X que retienen selectivamente las impurezas [3, 6].',
		bullets: [
			{
				label: 'Hidrógeno producto (S8)',
				text: 'Sale a alta presión con una recuperación típica del 75–92%, listo para refinería o celda de combustible [3, 6].'
			},
			{
				label: 'Gas de cola reciclado (S9)',
				text: 'El desorbido a baja presión (1.3 bar) arrastra CH₄, CO, CO₂ y H₂ residual hacia los quemadores del horno F-101 [4, 6].'
			}
		],
		equations: [
			String.raw`F_{\text{H}_2,\text{S8}} = \eta_{\text{PSA}} \cdot F_{\text{H}_2,\text{S7}}, \quad F_{i,\text{S8}} = 0 \;\; (i \neq \text{H}_2) \; [3, 6]`,
			String.raw`F_{\text{H}_2,\text{S9}} = (1 - \eta_{\text{PSA}}) F_{\text{H}_2,\text{S7}}, \quad F_{i,\text{S9}} = F_{i,\text{S7}} \; [6]`,
			String.raw`T_{\text{S8}} = T_{\text{S9}} = 40\,^\circ\text{C}, \qquad \dot{Q}_{\text{PSA}} \approx 0 \; [6]`
		]
	},
	'F-101': {
		id: 'F-101',
		code: 'F-101',
		shortName: 'Horno radiante',
		title: 'Horno radiante y combustión',
		subtitle: 'Quemadores (15% exceso aire) · Cola S9 + GN S10',
		accent: '#b91c1c',
		connectedStreams: ['S9', 'S10'],
		summary:
			'Aporta el calor endotérmico requerido por los tubos del reformador R-101 quemando primero el gas de cola PSA (S9) y completando solo el faltante con gas natural fresco (S10) [4, 6].',
		bullets: [
			{
				label: 'Transferencia radiante y convectiva',
				text: 'La fracción radiante (η_rad ≈ 54%) calienta R-101; el calor remanente en los gases alimenta la zona convectiva (E-101 y vapor) [4, 6].'
			},
			{
				label: 'Combustión completa',
				text: 'Opera con 15% de exceso de aire seco para asegurar oxidación total de CH₄, CO y H₂ residual [4].'
			}
		],
		equations: [
			String.raw`\dot{Q}_{\text{horno}} = \frac{\dot{Q}_{\text{R-101}}}{\eta_{\text{rad}}}, \qquad \dot{Q}_{\text{LHV,S9}} = \sum_{i} F_{i,\text{S9}} \cdot \text{LHV}_i \; [4, 7]`,
			String.raw`F_{\text{S10}} = \frac{\max\!\left(0,\; \dot{Q}_{\text{horno}} - \dot{Q}_{\text{LHV,S9}}\right)}{\sum_{i} y_{i,\text{GN}} \cdot \text{LHV}_i} \quad [4, 7]`,
			String.raw`\text{C}_a\text{H}_b + \left(a + \frac{b}{4}\right)\text{O}_2 \longrightarrow a\text{CO}_2 + \frac{b}{2}\text{H}_2\text{O} \quad [4]`
		]
	}
};
