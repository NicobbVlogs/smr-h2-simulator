<script lang="ts">
	import { BookOpen, Camera, Flame, Layers, ShieldCheck, X } from 'lucide-svelte';
	import imgExterior from '$lib/assets/r101/r101-exterior.jpg';
	import imgFirebox from '$lib/assets/r101/r101-firebox.jpg';
	import imgCatalyst from '$lib/assets/r101/r101-catalyst.jpg';
	import type { PlantParams, SimulationResult } from '$lib/sim/types';
	import Katex from './Katex.svelte';

	let {
		sim: _sim,
		params: _params,
		onUpdateParam: _onUpdateParam,
		onClose
	}: {
		sim: SimulationResult;
		params: PlantParams;
		onUpdateParam: <K extends keyof PlantParams>(key: K, value: PlantParams[K]) => void;
		onClose: () => void;
	} = $props();

	let activeView = $state<'gallery' | 'cutaway' | 'guide'>('gallery');
	let photoIndex = $state(0);
	let activeZoneId = $state<number>(3);

	interface GallerySlide {
		id: string;
		tag: string;
		title: string;
		src: string;
		alt: string;
		caption: string;
		points: { heading: string; body: string }[];
	}

	const SLIDES: GallerySlide[] = [
		{
			id: 'exterior',
			tag: '01 · CONFIGURACIÓN EN PLANTA REAL',
			title: 'Horno Reformador Top-Fired (R-101 acoplado a F-101)',
			src: imgExterior,
			alt: 'Horno reformador de metano con vapor SMR industrial con plataforma superior de quemadores, sección convectiva y chimenea',
			caption:
				'En una planta real de hidrógeno, el reformador primario no es un tanque aislado: es un gran horno rectangular revestido de refractario que aloja en su interior los tubos catalíticos y se integra con una sección convectiva lateral para recuperar el calor de los gases de combustión.',
			points: [
				{
					heading: 'Tipo de reactor seleccionado',
					body: 'Reactor catalítico heterogéneo multitubular de lecho fijo, elegido porque la reacción absorbe gran cantidad de calor y necesita una amplia superficie de transferencia térmica.'
				},
				{
					heading: 'Ubicación en el tren de proceso',
					body: 'Opera después del desulfurador (HDS-101, indispensable para proteger el catalizador) y del precalentador (E-101), entregando gas de síntesis caliente hacia la caldera recuperadora y los reactores Shift.'
				},
				{
					heading: 'Configuración de flujo paralelo',
					body: 'La mezcla gas natural-vapor entra por cabezales superiores y se divide en múltiples tubos verticales en paralelo, manteniendo una distribución uniforme y baja caída de presión.'
				}
			]
		},
		{
			id: 'firebox',
			tag: '02 · INTERIOR DE LA CAJA RADIANTE',
			title: 'Tubos Catalíticos al Rojo Vivo y Quemadores de Techo',
			src: imgFirebox,
			alt: 'Interior de la caja radiante de un reformador SMR con filas paralelas de tubos catalíticos incandescentes y llamas descendentes del techo',
			caption:
				'Dentro de la cámara de combustión, filas paralelas de tubos metálicos cargados con catalizador reciben radiación directa de llamas descendentes (diseño top-fired). Ese aporte constante de energía impide que la reacción endotérmica enfríe el gas y detenga la conversión del metano.',
			points: [
				{
					heading: 'Por qué el diseño top-fired',
					body: 'Los quemadores en el techo concentran el calor en la parte superior del tubo, justo donde la alimentación entra más fría y la demanda endotérmica es más intensa, evitando sobrecalentamiento extremo en la salida.'
				},
				{
					heading: 'Transferencia de calor dominante',
					body: 'A temperaturas incandescentes en la caja de fuego, la radiación térmica desde las llamas y paredes refractarias hacia la superficie externa de los tubos gobierna el desempeño global del reactor.'
				},
				{
					heading: 'Aleación especial de los tubos',
					body: 'Se fabrican mediante fundición centrífuga en aceros de alto níquel y cromo (tipo HP-Mod) para resistir simultáneamente presión interna elevada y deformación térmica prolongada (creep).'
				}
			]
		},
		{
			id: 'catalyst',
			tag: '03 · CATALIZADOR Y CRAQUEO C₂⁺',
			title: 'Lecho Empacado de Níquel sobre Alfa-Alúmina (Ni/α-Al₂O₃)',
			src: imgCatalyst,
			alt: 'Pellets cilíndricos multi-orificio de catalizador de níquel sobre alfa-alúmina empacados dentro de un corte de tubo reformador',
			caption:
				'Cada tubo se empaca con pellets cerámicos perforados impregnados con níquel. Sobre esta superficie activa ocurre primero el craqueo irreversible de los hidrocarburos pesados del gas natural y luego el reformado del metano junto con la reacción de desplazamiento agua-gas.',
			points: [
				{
					heading: 'Selección del catalizador (Ni/α-Al₂O₃)',
					body: 'El níquel ofrece alta actividad catalítica a costo industrial viable, mientras la alfa-alúmina actúa como soporte mecánico y térmicamente estable que resiste las condiciones severas del reformado.'
				},
				{
					heading: 'Por qué anillos multi-orificio',
					body: 'Las perforaciones aumentan el área externa accesible al gas reaccionante sin compactar el lecho, facilitando el paso del fluido con menor resistencia y mejorando el contacto térmico hacia la pared del tubo.'
				},
				{
					heading: 'Craqueo C₂⁺ y prevención de coque',
					body: 'El etano y el propano se craquean con vapor en la entrada del tubo formando CO e H₂. Mantener vapor en exceso es vital para gasificar residuos carbonosos y evitar que el coque sólido cubra y desactive el níquel.'
				}
			]
		}
	];

	interface ReactorZone {
		id: number;
		title: string;
		tag: string;
		cx: number;
		cy: number;
		role: string;
		explanation: string;
		takeaway: string;
	}

	const ZONES: ReactorZone[] = [
		{
			id: 1,
			title: 'Cabezal de entrada y quemadores de techo',
			tag: 'ALIMENTACIÓN Y FUEGO',
			cx: 187,
			cy: 55,
			role: 'Distribución uniforme y combustión',
			explanation:
				'La mezcla precalentada de gas natural libre de azufre y vapor de proceso se reparte de forma equilibrada hacia cada tubo catalítico. En el techo de la cámara, entre las filas de tubos, los quemadores del horno queman el gas de cola reciclado desde la PSA junto con gas natural suplementario.',
			takeaway:
				'Sin una distribución uniforme en el cabezal, unos tubos recibirían menos flujo que otros y sufrirían sobrecalentamiento peligroso.'
		},
		{
			id: 2,
			title: 'Tubos catalíticos de aleación especial',
			tag: 'PARED TUBULAR',
			cx: 132,
			cy: 175,
			role: 'Barrera mecánica y puente térmico',
			explanation:
				'A diferencia de un reactor adiabático simple, el reformador se construye con numerosos tubos largos y relativamente estrechos. Esta geometría maximiza la superficie por unidad de volumen para que el calor del horno penetre hasta el centro del lecho catalítico.',
			takeaway:
				'La resistencia metalúrgica de la pared del tubo a alta temperatura y presión define el límite real de diseño de la planta.'
		},
		{
			id: 3,
			title: 'Lecho Ni/α-Al₂O₃: craqueo C₂⁺ y reformado',
			tag: 'REACCIÓN CATALÍTICA',
			cx: 225,
			cy: 192,
			role: 'Transformación química progresiva',
			explanation:
				'Al ingresar al lecho empacado, los hidrocarburos más pesados que el metano (etano y propano) sufren craqueo irreversible con vapor convirtiéndose en monóxido de carbono e hidrógeno. A medida que el gas desciende y se calienta, predomina el reformado endotérmico del metano acoplado al equilibrio agua-gas (WGS).',
			takeaway:
				'La presencia de vapor en exceso desplaza el equilibrio hacia mayor producción de H₂ y evita la deposición de coque sobre los sitios activos de níquel.'
		},
		{
			id: 4,
			title: 'Caja radiante refractaria (Horno F-101)',
			tag: 'APORTE ENDOTÉRMICO',
			cx: 318,
			cy: 215,
			role: 'Suministro continuo de energía',
			explanation:
				'Las paredes revestidas con ladrillo refractario reflejan y re-irradian la energía térmica de las llamas hacia los tubos catalíticos. Dado que el reformado con vapor absorbe una gran cantidad de energía química, este aporte radiante sostiene el aumento de temperatura a lo largo del reactor.',
			takeaway:
				'Por el principio de Le Chatelier, mantener una temperatura elevada al final del tubo es clave para lograr alta conversión de metano.'
		},
		{
			id: 5,
			title: 'Pigtails y colector de salida de syngas',
			tag: 'EXPANSIÓN Y SALIDA',
			cx: 246,
			cy: 324,
			role: 'Recolección flexible del gas de síntesis',
			explanation:
				'Al pie de cada tubo catalítico se conectan tubos curvos delgados y flexibles conocidos como pigtails ("colas de cerdo"). Su curvatura absorbe la dilatación térmica vertical de los tubos calientes antes de reunir todo el gas de síntesis (H₂, CO, CO₂, vapor y CH₄ residual) en un colector revestido de refractario.',
			takeaway:
				'Desde este colector, el gas de síntesis se dirige inmediatamente a la caldera de recuperación de calor (WHB) para enfriarse antes de los reactores Shift.'
		},
		{
			id: 6,
			title: 'Sección convectiva y chimenea',
			tag: 'INTEGRACIÓN TÉRMICA',
			cx: 416,
			cy: 248,
			role: 'Aprovechamiento de gases de combustión',
			explanation:
				'Solo una parte del calor liberado por los quemadores se transfiere por radiación en la caja de fuego; los gases de combustión salen aún muy calientes hacia la sección convectiva lateral. Allí atraviesan bancos de serpentines que precalientan la alimentación y generan el vapor necesario para el proceso.',
			takeaway:
				'Esta integración térmica explica por qué una planta SMR industrial logra alta eficiencia energética global a pesar de operar a temperaturas extremas.'
		}
	];

	const PEDAGOGICAL_CARDS = [
		{
			tag: '01 · SELECCIÓN DEL REACTOR',
			title: 'Por qué un reactor multitubular de lecho fijo',
			items: [
				'La reacción de reformado es fuertemente endotérmica: un reactor adiabático convencional se enfriaría rápidamente y apenas convertiría el metano.',
				'El arreglo de múltiples tubos verticales dentro de un horno radiante permite inyectar calor de manera continua a través de toda la longitud del lecho catalítico.',
				'Trabaja en régimen continuo y estacionario, ideal para la producción industrial a gran escala de hidrógeno.'
			]
		},
		{
			tag: '02 · CONFIGURACIÓN EN PLANTA REAL',
			title: 'Acoplamiento con los demás equipos del proceso',
			items: [
				'Aguas arriba depende estrictamente del desulfurador (HDS-101), ya que incluso trazas mínimas de azufre envenenan de forma irreversible el níquel.',
				'Se alimenta desde el precalentador-mezclador (E-101) con gas natural y vapor de proceso sobrecalentado.',
				'Está acoplado energéticamente al horno (F-101) y al purificador (PSA-101): el gas de cola combustible que sale de la PSA se recicla a los quemadores, cerrando el ciclo energético de la planta.'
			]
		},
		{
			tag: '03 · CATALIZADOR Y CRAQUEO C₂⁺',
			title: 'Química superficial y control de coque',
			items: [
				'El catalizador industrial de níquel sobre alfa-alúmina (Ni/α-Al₂O₃) en anillos multi-orificio combina alta superficie geométrica con baja resistencia al flujo de gas.',
				'Los hidrocarburos más pesados presentes en el gas natural (etano y propano) son mucho más reactivos que el metano y se craquean completamente con vapor en la zona superior del lecho.',
				'El exceso de vapor de agua (relación vapor/carbono adecuada) inhibe las reacciones de descomposición térmica que forman coque sólido sobre el catalizador.'
			]
		},
		{
			tag: '04 · TERMODINÁMICA Y COMPROMISO INDUSTRIAL',
			title: 'Equilibrio químico frente a diseño real',
			items: [
				'Alta temperatura favorece el avance de la reacción endotérmica de reformado, elevando la conversión de metano hacia CO e H₂.',
				'Como el reformado aumenta el número de moles gaseosos (expansión molar), la baja presión favorece químicamente el equilibrio; sin embargo, las plantas reales operan a presión moderada-alta para reducir el tamaño de los equipos y entregar el hidrógeno presurizado.',
				'El monóxido de carbono generado en el reactor no se desperdicia: continúa hacia los reactores Shift (HTS/LTS) para producir hidrógeno adicional.'
			]
		}
	];

	let currentSlide = $derived(SLIDES[photoIndex]);
	let currentZone = $derived(ZONES.find((z) => z.id === activeZoneId) ?? ZONES[2]);
</script>

<!-- Backdrop -->
<div
	role="dialog"
	aria-modal="true"
	aria-label="Guía visual y pedagógica del Reactor R-101"
	tabindex="-1"
	class="fixed inset-0 z-40 flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 sm:p-5"
	onclick={(e) => e.target === e.currentTarget && onClose()}
	onkeydown={(e) => e.key === 'Escape' && onClose()}
>
	<div
		class="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden border-2 border-[var(--border-strong)] bg-[var(--bg-plate)]"
		style="box-shadow: var(--shadow-modal);"
	>
		<!-- Architectural Header -->
		<div class="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--border-strong)] bg-[var(--bg-shell)] px-5 py-3 text-white">
			<div class="flex flex-wrap items-center gap-3">
				<div class="flex items-center gap-2">
					<span class="inline-flex h-6 items-center bg-[var(--heat-primary)] px-2 font-mono text-xs font-extrabold tracking-wider text-white">
						R-101
					</span>
					<h2 class="text-sm font-bold uppercase tracking-wider text-white">
						Reformador Primario — Guía Visual
					</h2>
				</div>

				<div class="flex flex-wrap items-center gap-1">
					<button
						type="button"
						onclick={() => (activeView = 'gallery')}
						class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition {activeView ===
						'gallery'
							? 'bg-white text-[var(--bg-shell)]'
							: 'text-[var(--ink-on-shell-muted)] hover:bg-[var(--bg-shell-elevated)] hover:text-white'}"
					>
						<Camera class="h-3.5 w-3.5" />
						Vistas Reales (3)
					</button>
					<button
						type="button"
						onclick={() => (activeView = 'cutaway')}
						class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition {activeView ===
						'cutaway'
							? 'bg-white text-[var(--bg-shell)]'
							: 'text-[var(--ink-on-shell-muted)] hover:bg-[var(--bg-shell-elevated)] hover:text-white'}"
					>
						<Layers class="h-3.5 w-3.5" />
						Cómo Funciona (Corte)
					</button>
					<button
						type="button"
						onclick={() => (activeView = 'guide')}
						class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition {activeView ===
						'guide'
							? 'bg-white text-[var(--bg-shell)]'
							: 'text-[var(--ink-on-shell-muted)] hover:bg-[var(--bg-shell-elevated)] hover:text-white'}"
					>
						<BookOpen class="h-3.5 w-3.5" />
						Ficha Pedagógica
					</button>
				</div>
			</div>

			<button
				type="button"
				onclick={onClose}
				class="p-1.5 text-[var(--ink-on-shell-muted)] transition hover:bg-[var(--bg-shell-elevated)] hover:text-white"
				title="Cerrar (Esc)"
				aria-label="Cerrar explorador de R-101"
			>
				<X class="h-4 w-4" />
			</button>
		</div>

		<!-- Body -->
		<div class="synoptic-scroll flex-1 overflow-y-auto bg-[var(--bg-canvas)] p-4 sm:p-5">
			{#if activeView === 'gallery'}
				<div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
					<!-- Left 7 cols: Hero 16:9 Visual + 3 Thumbnails -->
					<div class="flex flex-col gap-3 lg:col-span-7">
						<figure class="relative overflow-hidden border-2 border-[var(--border-strong)] bg-black">
							<img
								src={currentSlide.src}
								alt={currentSlide.alt}
								class="aspect-video w-full object-cover"
							/>
							<div class="absolute left-3 top-3 bg-[var(--bg-shell)]/90 px-2.5 py-1 font-mono text-[11px] font-bold tracking-wider text-white">
								{currentSlide.tag}
							</div>
							<figcaption class="border-t border-[var(--border-strong)] bg-[var(--bg-plate)] px-4 py-3">
								<h3 class="text-sm font-bold text-[var(--ink-primary)]">{currentSlide.title}</h3>
								<p class="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
									{currentSlide.caption}
								</p>
							</figcaption>
						</figure>

						<!-- 3-Thumbnail Selector Strip -->
						<div class="grid grid-cols-3 gap-2.5">
							{#each SLIDES as slide, idx}
								<button
									type="button"
									onclick={() => (photoIndex = idx)}
									class="group overflow-hidden border-2 text-left transition {photoIndex === idx
										? 'border-[var(--pipe-heat)] bg-[var(--bg-plate)]'
										: 'border-[var(--border-medium)] bg-[var(--bg-plate)] opacity-75 hover:opacity-100'}"
								>
									<img
										src={slide.src}
										alt={slide.alt}
										class="aspect-video w-full object-cover transition group-hover:scale-[1.03]"
									/>
									<div class="px-2.5 py-1.5">
										<div class="font-mono text-[9.5px] font-bold text-[var(--heat-ink)]">
											{slide.tag}
										</div>
										<div class="truncate text-[11px] font-bold text-[var(--ink-primary)]">
											{slide.title}
										</div>
									</div>
								</button>
							{/each}
						</div>
					</div>

					<!-- Right 5 cols: Pedagogical Breakdown + Core Chemistry -->
					<div class="flex flex-col gap-3 lg:col-span-5">
						<div class="border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-4">
							<div class="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
								<Flame class="h-4 w-4 text-[var(--heat-ink)]" />
								<h4 class="text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
									Qué estás viendo y por qué funciona así
								</h4>
							</div>

							<div class="mt-3 space-y-3">
								{#each currentSlide.points as pt}
									<div class="border-l-2 border-[var(--pipe-heat)] bg-[var(--bg-canvas)] px-3 py-2.5">
										<div class="text-xs font-bold text-[var(--ink-primary)]">{pt.heading}</div>
										<p class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
											{pt.body}
										</p>
									</div>
								{/each}
							</div>
						</div>

						<!-- Conceptual Reactions Card (No Numeric Clutter) -->
						<div class="border border-[var(--border-strong)] bg-[var(--bg-plate)] p-4">
							<h4 class="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
								Reacciones clave dentro del lecho catalítico
							</h4>
							<div class="space-y-2 text-[var(--ink-primary)]">
								<div class="border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2">
									<div class="text-[10.5px] font-bold text-[var(--syngas-ink)]">
										1. Craqueo de hidrocarburos pesados (C₂⁺) · Irreversible al ingreso
									</div>
									<Katex math={String.raw`\text{C}_n\text{H}_{2n+2} + n\,\text{H}_2\text{O} \rightarrow n\,\text{CO} + (2n+1)\,\text{H}_2`} displayMode={false} />
								</div>
								<div class="border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2">
									<div class="text-[10.5px] font-bold text-[var(--heat-ink)]">
										2. Reformado de metano (SMR) · Fuertemente endotérmica
									</div>
									<Katex math={String.raw`\text{CH}_4 + \text{H}_2\text{O} \rightleftharpoons \text{CO} + 3\,\text{H}_2`} displayMode={false} />
								</div>
								<div class="border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2">
									<div class="text-[10.5px] font-bold text-[var(--cool-ink)]">
										3. Desplazamiento agua-gas (WGS) · Moderadamente exotérmica
									</div>
									<Katex math={String.raw`\text{CO} + \text{H}_2\text{O} \rightleftharpoons \text{CO}_2 + \text{H}_2`} displayMode={false} />
								</div>
							</div>

							<button
								type="button"
								onclick={() => (activeView = 'cutaway')}
								class="mt-3 flex w-full items-center justify-center gap-1.5 bg-[var(--heat-primary)] px-3 py-2 text-xs font-bold text-white transition hover:bg-[var(--heat-hover)]"
							>
								<Layers class="h-3.5 w-3.5" />
								Explorar recorrido interno paso a paso →
							</button>
						</div>
					</div>
				</div>
			{:else if activeView === 'cutaway'}
				<!-- INTERACTIVE PEDAGOGICAL CUTAWAY OF R-101 -->
				<div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
					<!-- Left 7 cols: Clean Architectural SVG Cutaway (Conceptual Labels, Zero Numeric Clutter) -->
					<div class="flex flex-col gap-3 lg:col-span-7">
						<div class="border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-3.5">
							<div class="mb-2 flex items-center justify-between gap-2">
								<span class="text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
									Corte axial del reformador · Haz clic en las zonas 1–6
								</span>
								<span class="text-[11px] font-semibold text-[var(--heat-ink)]">
									Flujo descendente · Fuego superior
								</span>
							</div>

							<svg viewBox="0 0 500 390" class="block w-full select-none">
								<defs>
									<linearGradient id="r101-tube-grad" x1="0" y1="0" x2="0" y2="1">
										<stop offset="0%" stop-color="#f59e0b" stop-opacity="0.72" />
										<stop offset="50%" stop-color="#ea580c" stop-opacity="0.86" />
										<stop offset="100%" stop-color="#dc2626" stop-opacity="0.96" />
									</linearGradient>
									<linearGradient id="r101-firebox-bg" x1="0" y1="0" x2="0" y2="1">
										<stop offset="0%" stop-color="#c23822" stop-opacity="0.22" />
										<stop offset="50%" stop-color="#ea580c" stop-opacity="0.32" />
										<stop offset="100%" stop-color="#7c2d12" stop-opacity="0.32" />
									</linearGradient>
									<linearGradient id="r101-flame" x1="0" y1="0" x2="0" y2="1">
										<stop offset="0%" stop-color="#38bdf8" stop-opacity="0.9" />
										<stop offset="45%" stop-color="#fb923c" stop-opacity="0.85" />
										<stop offset="100%" stop-color="#ef4444" stop-opacity="0" />
									</linearGradient>
									<pattern id="pellet-pattern" width="10" height="10" patternUnits="userSpaceOnUse">
										<circle cx="5" cy="5" r="3.2" fill="none" stroke="#ffffff" stroke-opacity="0.48" stroke-width="1" />
										<circle cx="5" cy="5" r="0.9" fill="#ffffff" fill-opacity="0.6" />
									</pattern>
								</defs>

								<!-- Feed Header S3 (Top) -->
								<rect x="65" y="14" width="270" height="20" rx="2" fill="var(--syngas-soft)" stroke="var(--pipe-amber)" stroke-width="1.8" />
								<text x="200" y="27.5" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--syngas-ink)" font-family="JetBrains Mono, monospace">
									ENTRADA S3 · GAS NATURAL + VAPOR
								</text>

								<!-- Refractory Firebox Shell -->
								<rect x="65" y="74" width="290" height="236" rx="2" fill="url(#r101-firebox-bg)" stroke="var(--border-strong)" stroke-width="2.5" />
								<rect x="73" y="82" width="274" height="220" fill="none" stroke="var(--pipe-heat)" stroke-opacity="0.5" stroke-width="1.2" stroke-dasharray="6,4" />

								<!-- Top-Fired Burners & Flames between tubes -->
								{#each [108, 166, 224, 282] as bx}
									<rect x={bx + 20} y="66" width="18" height="14" fill="var(--bg-shell)" stroke="var(--pipe-fuel)" stroke-width="1.2" />
									<polygon points="{bx + 23},80 {bx + 35},80 {bx + 29},162" fill="url(#r101-flame)" />
								{/each}

								<!-- 5 Vertical Alloy Catalyst Tubes (HK-40 / HP-Mod) -->
								{#each [100, 158, 216, 274, 324] as tx}
									<line x1={tx} y1="34" x2={tx} y2="74" stroke="var(--pipe-amber)" stroke-width="3" />
									<rect x={tx - 11} y="78" width="22" height="226" fill="url(#r101-tube-grad)" stroke="#1a2340" stroke-width="1.6" />
									<rect x={tx - 9} y="82" width="18" height="218" fill="url(#pellet-pattern)" />
									<!-- Flexible Outlet Pigtail -->
									<path d="M {tx} 304 C {tx} 322, {tx + 12} 322, {tx} 342" fill="none" stroke="var(--pipe-heat)" stroke-width="3" />
								{/each}

								<!-- Conceptual Axial Zones on Left Margin -->
								<text x="56" y="102" text-anchor="end" font-size="8.5" font-weight="700" fill="var(--syngas-ink)">Craqueo</text>
								<text x="56" y="113" text-anchor="end" font-size="8" font-weight="600" fill="var(--ink-muted)">C₂⁺</text>

								<text x="56" y="192" text-anchor="end" font-size="8.5" font-weight="700" fill="var(--heat-ink)">Reformado</text>
								<text x="56" y="203" text-anchor="end" font-size="8" font-weight="600" fill="var(--ink-muted)">SMR + WGS</text>

								<text x="56" y="286" text-anchor="end" font-size="8.5" font-weight="700" fill="var(--heat-ink)">Equilibrio</text>
								<text x="56" y="297" text-anchor="end" font-size="8" font-weight="600" fill="var(--ink-muted)">Syngas</text>

								<!-- Bottom Syngas S4 Collector Header -->
								<rect x="65" y="342" width="270" height="24" rx="2" fill="var(--heat-soft)" stroke="var(--pipe-heat)" stroke-width="2" />
								<text x="200" y="357.5" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--heat-ink)" font-family="JetBrains Mono, monospace">
									SALIDA S4 · GAS DE SÍNTESIS → SHIFT
								</text>

								<!-- Convection Section Duct & Flue Gas Stack -->
								<path
									d="M 355 244 L 388 244 L 388 124 L 462 124 L 462 292 L 355 292 Z"
									fill="var(--bg-plate-subtle)"
									stroke="var(--border-strong)"
									stroke-width="2"
								/>
								<rect x="412" y="40" width="28" height="84" fill="var(--bg-plate-subtle)" stroke="var(--border-strong)" stroke-width="2" />
								{#each [152, 178, 204, 230] as cy}
									<line x1="398" y1={cy} x2="452" y2={cy} stroke="var(--pipe-steam)" stroke-width="3" />
								{/each}
								<text x="426" y="312" text-anchor="middle" font-size="8.5" font-weight="700" fill="var(--ink-secondary)">SECCIÓN</text>
								<text x="426" y="323" text-anchor="middle" font-size="8.5" font-weight="700" fill="var(--ink-secondary)">CONVECTIVA</text>
								<text x="426" y="32" text-anchor="middle" font-size="8.5" font-weight="700" fill="var(--ink-muted)">CHIMENEA</text>

								<!-- Clickable Numbered Hotspots (1-6) -->
								{#each ZONES as z}
									{@const isAct = activeZoneId === z.id}
									<g
										role="button"
										tabindex="0"
										class="cursor-pointer focus:outline-none"
										onclick={() => (activeZoneId = z.id)}
										onkeydown={(e) => e.key === 'Enter' && (activeZoneId = z.id)}
									>
										{#if isAct}
											<circle cx={z.cx} cy={z.cy} r="17" fill="var(--pipe-heat)" fill-opacity="0.28" />
										{/if}
										<circle
											cx={z.cx}
											cy={z.cy}
											r="12"
											fill={isAct ? 'var(--heat-primary)' : 'var(--bg-shell)'}
											stroke="#ffffff"
											stroke-width="2"
										/>
										<text
											x={z.cx}
											y={z.cy + 4}
											text-anchor="middle"
											font-size="11"
											font-weight="800"
											fill="#ffffff"
											font-family="JetBrains Mono, monospace"
										>
											{z.id}
										</text>
									</g>
								{/each}
							</svg>
						</div>

						<!-- 4-Step Conceptual Flow Summary Strip -->
						<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
							{#each [
								{ n: '1', label: 'Desulfuración previa', desc: 'Protege el níquel' },
								{ n: '2', label: 'Craqueo C₂⁺', desc: 'Etano y propano → CO/H₂' },
								{ n: '3', label: 'SMR + WGS', desc: 'Calor radiante impulsa H₂' },
								{ n: '4', label: 'Recuperación', desc: 'Calor genera vapor S2' }
							] as step}
								<div class="border border-[var(--border-strong)] bg-[var(--bg-plate)] px-2.5 py-2">
									<div class="font-mono text-[10px] font-bold text-[var(--heat-ink)]">PASO {step.n}</div>
									<div class="text-xs font-bold text-[var(--ink-primary)]">{step.label}</div>
									<div class="mt-0.5 text-[10.5px] text-[var(--ink-muted)]">{step.desc}</div>
								</div>
							{/each}
						</div>
					</div>

					<!-- Right 5 cols: Active Pedagogical Zone Explanation + Navigator -->
					<div class="flex flex-col gap-3 lg:col-span-5">
						<div class="border-2 border-[var(--pipe-heat)] bg-[var(--bg-plate)] p-4">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<span class="bg-[var(--heat-primary)] px-2 py-0.5 font-mono text-[10.5px] font-extrabold text-white">
									ZONA {currentZone.id} · {currentZone.tag}
								</span>
								<span class="text-[11px] font-semibold text-[var(--ink-muted)]">
									{currentZone.role}
								</span>
							</div>
							<h3 class="mt-2.5 text-base font-bold text-[var(--ink-primary)]">
								{currentZone.title}
							</h3>
							<p class="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
								{currentZone.explanation}
							</p>
							<div class="mt-3 border-l-2 border-[var(--pipe-h2)] bg-[var(--bg-canvas)] px-3 py-2 text-xs leading-relaxed text-[var(--ink-primary)]">
								<strong class="text-[var(--h2-ink)]">Idea clave:</strong> {currentZone.takeaway}
							</div>
						</div>

						<!-- 6-Zone Index List -->
						<div class="divide-y divide-[var(--border-subtle)] border border-[var(--border-strong)] bg-[var(--bg-plate)]">
							{#each ZONES as z}
								<button
									type="button"
									onclick={() => (activeZoneId = z.id)}
									class="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition {activeZoneId ===
									z.id
										? 'bg-[var(--heat-soft)]'
										: 'hover:bg-[var(--bg-plate-subtle)]'}"
								>
									<div class="flex min-w-0 items-center gap-2.5">
										<span
											class="inline-flex h-5 w-5 shrink-0 items-center justify-center font-mono text-[11px] font-extrabold {activeZoneId ===
											z.id
												? 'bg-[var(--heat-primary)] text-white'
												: 'bg-[var(--bg-shell)] text-white'}"
										>
											{z.id}
										</span>
										<span class="truncate text-xs font-bold text-[var(--ink-primary)]">{z.title}</span>
									</div>
									<span class="shrink-0 text-[10.5px] font-medium text-[var(--ink-muted)]">
										{z.tag.split(' ')[0]}
									</span>
								</button>
							{/each}
						</div>
					</div>
				</div>
			{:else}
				<!-- TAB 3: PEDAGOGICAL SYNTHESIS SHEET -->
				<div class="space-y-4">
					<div class="flex items-start gap-3 border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-4">
						<span class="inline-flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--heat-primary)] text-white">
							<ShieldCheck class="h-5 w-5" />
						</span>
						<div>
							<h3 class="text-sm font-bold text-[var(--ink-primary)]">
								Resumen Conceptual del Reactor Reformador Primario (R-101)
							</h3>
							<p class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
								El reactor R-101 es el corazón químico de la planta SMR: transforma el gas natural desulfurado y el vapor de agua en gas de síntesis rico en hidrógeno mediante catálisis heterogénea en lecho empacado, sostenida por el calor radiante del horno F-101.
							</p>
						</div>
					</div>

					<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
						{#each PEDAGOGICAL_CARDS as card}
							<article class="border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-4">
								<div class="font-mono text-[10.5px] font-bold tracking-wider text-[var(--heat-ink)]">
									{card.tag}
								</div>
								<h4 class="mt-1 text-sm font-bold text-[var(--ink-primary)]">{card.title}</h4>
								<ul class="mt-3 space-y-2.5">
									{#each card.items as item}
										<li class="border-l-2 border-[var(--border-medium)] pl-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
											{item}
										</li>
									{/each}
								</ul>
							</article>
						{/each}
					</div>
				</div>
			{/if}
		</div>
	</div>
</div>
