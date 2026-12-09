<script lang="ts">
	import {
		ArrowLeft,
		ArrowRight,
		ChevronRight,
		X
	} from 'lucide-svelte';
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

	let stepIndex = $state(0);
	let activeZoneId = $state(3);

	const STEPS = [
		{ id: 'plant', short: '1. En la planta', label: 'Ubicación y tipo de reactor' },
		{ id: 'firebox', short: '2. El horno', label: 'Calor radiante y tubos metálicos' },
		{ id: 'catalyst', short: '3. Catalizador', label: 'Anillos Ni/α-Al₂O₃ y protección' },
		{ id: 'chemistry', short: '4. Química y craqueo', label: 'Craqueo C₂⁺, SMR y WGS en el tubo' },
		{ id: 'cutaway', short: '5. Corte interactivo', label: 'Recorrido completo e integración' }
	] as const;

	interface ReactorZone {
		id: number;
		short: string;
		title: string;
		cx: number;
		cy: number;
		explanation: string;
		takeaway: string;
	}

	const ZONES: ReactorZone[] = [
		{
			id: 1,
			short: 'Entrada y fuego',
			title: 'Cabezal de alimentación y quemadores de techo',
			cx: 187,
			cy: 55,
			explanation:
				'La mezcla precalentada de gas natural sin azufre y vapor se distribuye en partes iguales hacia cada tubo. Entre las filas de tubos, los quemadores del techo queman el gas de cola reciclado de la PSA junto con gas natural suplementario.',
			takeaway:
				'Un reparto parejo evita que algunos tubos reciban menos gas y se sobrecalienten.'
		},
		{
			id: 2,
			short: 'Pared tubular',
			title: 'Tubos catalíticos de aleación especial',
			cx: 132,
			cy: 175,
			explanation:
				'En lugar de un solo tanque ancho, se emplean múltiples tubos verticales y delgados. Esta geometría multiplica la superficie externa para que el calor del horno alcance incluso el centro del lecho catalítico.',
			takeaway:
				'La aleación centrífuga HP-Mod fija el límite mecánico real del reactor bajo presión y calor.'
		},
		{
			id: 3,
			short: 'Lecho catalítico',
			title: 'Lecho Ni/α-Al₂O₃: craqueo C₂⁺ y reformado',
			cx: 225,
			cy: 192,
			explanation:
				'Al entrar al tubo, el etano y el propano sufren craqueo irreversible con vapor. Conforme el gas desciende y gana energía, avanza el reformado endotérmico del metano en equilibrio paralelo con la reacción agua-gas (WGS).',
			takeaway:
				'El exceso de vapor impulsa la formación de H₂ y evita que el coque sólido desactive el níquel.'
		},
		{
			id: 4,
			short: 'Caja radiante',
			title: 'Cámara refractaria del horno F-101',
			cx: 318,
			cy: 215,
			explanation:
				'Las paredes cubiertas con ladrillo refractario reflejan e irradian el calor de las llamas directamente hacia los tubos, compensando la fuerte absorción de energía química de la reacción.',
			takeaway:
				'Mantener alta temperatura hasta el fondo del tubo es esencial para convertir el metano.'
		},
		{
			id: 5,
			short: 'Pigtails y salida',
			title: 'Pigtails flexibles y colector de syngas S4',
			cx: 246,
			cy: 324,
			explanation:
				'Debajo de cada tubo se conectan tubos curvos delgados llamados pigtails. Su forma curva absorbe la expansión térmica vertical de los tubos calientes antes de reunir el gas de síntesis en el colector de salida.',
			takeaway:
				'El syngas S4 sale rumbo a la caldera recuperadora (WHB) y los reactores Shift.'
		},
		{
			id: 6,
			short: 'Zona convectiva',
			title: 'Sección convectiva y recuperación de calor',
			cx: 416,
			cy: 248,
			explanation:
				'Los gases de combustión abandonan la caja radiante aún muy calientes y pasan por un ducto lateral con serpentines que precalientan la alimentación y generan vapor de proceso antes de salir por la chimenea.',
			takeaway:
				'Esta recuperación eleva notablemente la eficiencia energética global de la planta.'
		}
	];

	let currentStep = $derived(STEPS[stepIndex]);
	let currentZone = $derived(ZONES.find((z) => z.id === activeZoneId) ?? ZONES[2]);

	function prevStep() {
		if (stepIndex > 0) stepIndex -= 1;
	}

	function nextStep() {
		if (stepIndex < STEPS.length - 1) stepIndex += 1;
		else onClose();
	}

	function handleWindowKeydown(e: KeyboardEvent) {
		if (e.key === 'ArrowRight') {
			e.preventDefault();
			if (stepIndex < STEPS.length - 1) stepIndex += 1;
		} else if (e.key === 'ArrowLeft') {
			e.preventDefault();
			if (stepIndex > 0) stepIndex -= 1;
		} else if (e.key >= '1' && e.key <= '5') {
			e.preventDefault();
			stepIndex = Number(e.key) - 1;
		}
	}
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<!-- Backdrop -->
<div
	role="dialog"
	aria-modal="true"
	aria-label="Presentación visual del Reactor R-101"
	tabindex="-1"
	class="fixed inset-0 z-40 flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 sm:p-5"
	onclick={(e) => e.target === e.currentTarget && onClose()}
	onkeydown={(e) => e.key === 'Escape' && onClose()}
>
	<div
		class="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden border-2 border-[var(--border-strong)] bg-[var(--bg-plate)]"
		style="box-shadow: var(--shadow-modal);"
	>
		<!-- Compact Architectural Header -->
		<header class="flex items-center justify-between gap-4 border-b-2 border-[var(--border-strong)] bg-[var(--bg-shell)] px-5 py-3 text-white">
			<div class="flex min-w-0 items-center gap-3">
				<span class="inline-flex h-6 shrink-0 items-center bg-[var(--heat-primary)] px-2 font-mono text-xs font-extrabold tracking-wider text-white">
					R-101
				</span>
				<h2 class="truncate text-sm font-bold tracking-tight text-white sm:text-[15px]">
					Cómo funciona el Reformador Primario
				</h2>
				<span class="hidden text-xs text-[var(--ink-on-shell-muted)] md:inline">
					— {currentStep.label}
				</span>
			</div>

			<div class="flex shrink-0 items-center gap-3">
				<span class="font-mono text-xs font-bold text-[var(--ink-on-shell-muted)]">
					{stepIndex + 1} / {STEPS.length}
				</span>
				<button
					type="button"
					onclick={onClose}
					class="p-1.5 text-[var(--ink-on-shell-muted)] transition hover:bg-[var(--bg-shell-elevated)] hover:text-white"
					title="Cerrar (Esc)"
					aria-label="Cerrar presentación de R-101"
				>
					<X class="h-4 w-4" />
				</button>
			</div>
		</header>

		<!-- Unified Presentation Stage -->
		<div class="synoptic-scroll flex-1 overflow-y-auto bg-[var(--bg-canvas)] p-4 sm:p-5">
			{#if stepIndex === 0}
				<!-- PASO 1: EN LA PLANTA (VISUAL-FIRST) -->
				<div class="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
					<!-- Left: Real Industrial Photo + Short Visual Title -->
					<div class="flex flex-col border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] lg:col-span-6">
						<div class="relative flex-1 bg-black">
							<img
								src={imgExterior}
								alt="Horno reformador primario SMR industrial con plataforma superior de quemadores, sección convectiva lateral y chimenea"
								class="h-full w-full object-cover"
							/>
						</div>
						<div class="flex items-center justify-between gap-2 border-t-2 border-[var(--border-strong)] px-4 py-2.5">
							<span class="text-xs font-bold text-[var(--ink-primary)]">
								Horno Reformador Top-Fired (R-101 + F-101)
							</span>
							<span class="font-mono text-[11px] font-bold text-[var(--heat-ink)]">
								FLUJO CONTINUO
							</span>
						</div>
					</div>

					<!-- Right: Two Crisp Visual Infographics (Minimal Text) -->
					<div class="flex flex-col gap-4 lg:col-span-6">
						<!-- Visual 1: Plant Process Train + PSA Off-gas Loop -->
						<div class="border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-3.5">
							<h3 class="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
								Ubicación en la planta real y reciclo energético
							</h3>
							<svg viewBox="0 0 520 156" class="block w-full select-none">
								<!-- Main Process Line Arrows -->
								{#each [94, 194, 314, 414] as ax}
									<line x1={ax} y1="48" x2={ax + 14} y2="48" stroke="var(--ink-muted)" stroke-width="2.2" />
									<polygon points="{ax + 12},43.5 {ax + 20},48 {ax + 12},52.5" fill="var(--ink-muted)" />
								{/each}

								<!-- Block 1: HDS-101 -->
								<rect x="6" y="18" width="88" height="60" rx="2" fill="var(--cool-soft)" stroke="var(--pipe-cobalt)" stroke-width="1.8" />
								<text x="50" y="42" text-anchor="middle" font-size="11" font-weight="800" fill="var(--cool-ink)" font-family="JetBrains Mono, monospace">HDS-101</text>
								<text x="50" y="58" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--ink-secondary)">Quita azufre</text>
								<text x="50" y="70" text-anchor="middle" font-size="8.5" fill="var(--ink-muted)">Protege Ni</text>

								<!-- Block 2: E-101 -->
								<rect x="114" y="18" width="80" height="60" rx="2" fill="var(--steam-soft)" stroke="var(--pipe-steam)" stroke-width="1.8" />
								<text x="154" y="42" text-anchor="middle" font-size="11" font-weight="800" fill="var(--steam-ink)" font-family="JetBrains Mono, monospace">E-101</text>
								<text x="154" y="58" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--ink-secondary)">Gas + Vapor</text>
								<text x="154" y="70" text-anchor="middle" font-size="8.5" fill="var(--ink-muted)">Precalienta</text>

								<!-- Block 3: R-101 / F-101 (Highlighted Core) -->
								<rect x="214" y="10" width="100" height="76" rx="2" fill="var(--heat-soft)" stroke="var(--pipe-heat)" stroke-width="2.8" />
								<text x="264" y="37" text-anchor="middle" font-size="12" font-weight="800" fill="var(--heat-ink)" font-family="JetBrains Mono, monospace">R-101 / F-101</text>
								<text x="264" y="54" text-anchor="middle" font-size="10" font-weight="700" fill="var(--ink-primary)">Reformador</text>
								<text x="264" y="69" text-anchor="middle" font-size="8.5" font-weight="600" fill="var(--heat-ink)">Horno + Tubos</text>

								<!-- Block 4: Shift -->
								<rect x="334" y="18" width="80" height="60" rx="2" fill="var(--syngas-soft)" stroke="var(--pipe-amber)" stroke-width="1.8" />
								<text x="374" y="42" text-anchor="middle" font-size="11" font-weight="800" fill="var(--syngas-ink)" font-family="JetBrains Mono, monospace">SHIFT</text>
								<text x="374" y="58" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--ink-secondary)">WHB + CO</text>
								<text x="374" y="70" text-anchor="middle" font-size="8.5" fill="var(--ink-muted)">Más H₂</text>

								<!-- Block 5: PSA-101 -->
								<rect x="434" y="18" width="80" height="60" rx="2" fill="var(--h2-soft)" stroke="var(--pipe-h2)" stroke-width="1.8" />
								<text x="474" y="42" text-anchor="middle" font-size="11" font-weight="800" fill="var(--h2-ink)" font-family="JetBrains Mono, monospace">PSA-101</text>
								<text x="474" y="58" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--ink-secondary)">H₂ puro</text>
								<text x="474" y="70" text-anchor="middle" font-size="8.5" fill="var(--ink-muted)">Purifica</text>

								<!-- Closed Recycle Loop from PSA back to F-101 -->
								<path
									d="M 474 78 L 474 128 L 264 128 L 264 92"
									fill="none"
									stroke="var(--pipe-fuel)"
									stroke-width="2.6"
									stroke-dasharray="6,4"
								/>
								<polygon points="259,95 269,95 264,86" fill="var(--pipe-fuel)" />
								<rect x="276" y="114" width="192" height="24" rx="2" fill="var(--fuel-soft)" stroke="var(--pipe-fuel)" stroke-width="1.5" />
								<text x="372" y="129.5" text-anchor="middle" font-size="9.5" font-weight="800" fill="var(--fuel-ink)">
									Gas de cola PSA → Combustible F-101
								</text>
							</svg>
						</div>

						<!-- Visual 2: Why Multitubular vs Adiabatic Tank -->
						<div class="border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-3.5">
							<h3 class="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
								Por qué multitubular en horno y no un tanque adiabático
							</h3>
							<svg viewBox="0 0 520 170" class="block w-full select-none">
								<!-- Left Side: Adiabatic Tank (Rejected) -->
								<rect x="6" y="6" width="244" height="158" rx="2" fill="var(--bg-canvas)" stroke="var(--border-medium)" stroke-width="1.6" />
								<text x="128" y="26" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--ink-secondary)">Tanque adiabático (sin fuego)</text>

								<!-- Big single tank -->
								<rect x="86" y="42" width="84" height="72" rx="10" fill="var(--cool-soft)" stroke="var(--pipe-cobalt)" stroke-width="2" />
								<text x="128" y="72" text-anchor="middle" font-size="10" font-weight="800" fill="var(--cool-ink)">SIN CALOR</text>
								<text x="128" y="88" text-anchor="middle" font-size="9" font-weight="700" fill="var(--ink-secondary)">T cae rápido</text>
								<!-- Red X mark -->
								<line x1="184" y1="54" x2="204" y2="74" stroke="var(--pipe-heat)" stroke-width="3" />
								<line x1="204" y1="54" x2="184" y2="74" stroke="var(--pipe-heat)" stroke-width="3" />
								<text x="128" y="138" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--heat-ink)">La reacción endotérmica se enfría</text>
								<text x="128" y="152" text-anchor="middle" font-size="9" fill="var(--ink-muted)">y detiene la conversión</text>

								<!-- Right Side: Multitubular in Furnace (Selected) -->
								<rect x="268" y="6" width="246" height="158" rx="2" fill="var(--heat-soft)" stroke="var(--pipe-heat)" stroke-width="2.2" />
								<text x="391" y="26" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--heat-ink)">Multitubular de lecho fijo (R-101)</text>

								<!-- Furnace box with 4 slender tubes + radiant arrows -->
								<rect x="322" y="40" width="138" height="76" rx="2" fill="var(--bg-plate)" stroke="var(--pipe-heat)" stroke-width="1.8" />
								{#each [344, 375, 406, 437] as tx}
									<rect x={tx - 6} y="46" width="12" height="64" fill="var(--syngas-soft)" stroke="var(--pipe-heat)" stroke-width="1.5" />
								{/each}
								<!-- Heat arrows left & right -->
								{#each [58, 78, 98] as hy}
									<line x1="292" y1={hy} x2="315" y2={hy} stroke="var(--pipe-heat)" stroke-width="2.2" />
									<polygon points="313,{hy - 4} 321,{hy} 313,{hy + 4}" fill="var(--pipe-heat)" />
									<line x1="490" y1={hy} x2="467" y2={hy} stroke="var(--pipe-heat)" stroke-width="2.2" />
									<polygon points="469,{hy - 4} 461,{hy} 469,{hy + 4}" fill="var(--pipe-heat)" />
								{/each}
								<text x="391" y="138" text-anchor="middle" font-size="9.5" font-weight="800" fill="var(--ink-primary)">Gran área externa + calor continuo</text>
								<text x="391" y="152" text-anchor="middle" font-size="9" font-weight="600" fill="var(--h2-ink)">Sostiene la conversión en todo el tubo</text>
							</svg>
						</div>
					</div>
				</div>
			{:else if stepIndex === 1}
				<!-- PASO 2: EL HORNO (VISUAL-FIRST) -->
				<div class="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
					<!-- Left: Real Firebox Photo -->
					<div class="flex flex-col border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] lg:col-span-6">
						<div class="relative flex-1 bg-black">
							<img
								src={imgFirebox}
								alt="Interior de la caja radiante con filas paralelas de tubos catalíticos al rojo vivo y llamas descendentes desde el techo"
								class="h-full w-full object-cover"
							/>
						</div>
						<div class="flex items-center justify-between gap-2 border-t-2 border-[var(--border-strong)] px-4 py-2.5">
							<span class="text-xs font-bold text-[var(--ink-primary)]">
								Caja Radiante F-101 · Filas de tubos incandescentes
							</span>
							<span class="font-mono text-[11px] font-bold text-[var(--heat-ink)]">
								TOP-FIRED
							</span>
						</div>
					</div>

					<!-- Right: Two Visual Diagrams (Top-Fired Heat Profile + Tube Wall Metallurgy) -->
					<div class="flex flex-col gap-4 lg:col-span-6">
						<!-- Visual 1: Why Top-Fired Burners -->
						<div class="border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-3.5">
							<h3 class="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
								Diseño top-fired: dónde entra el fuego vs. el gas
							</h3>
							<svg viewBox="0 0 520 178" class="block w-full select-none">
								<defs>
									<linearGradient id="tf-flame" x1="0" y1="0" x2="0" y2="1">
										<stop offset="0%" stop-color="#38bdf8" stop-opacity="0.95" />
										<stop offset="45%" stop-color="#fb923c" stop-opacity="0.9" />
										<stop offset="100%" stop-color="#ef4444" stop-opacity="0.05" />
									</linearGradient>
									<linearGradient id="tf-tube" x1="0" y1="0" x2="0" y2="1">
										<stop offset="0%" stop-color="#f59e0b" stop-opacity="0.7" />
										<stop offset="100%" stop-color="#dc2626" stop-opacity="0.95" />
									</linearGradient>
								</defs>

								<!-- Firebox schematic on left half -->
								<rect x="14" y="14" width="212" height="150" rx="2" fill="var(--bg-canvas)" stroke="var(--border-strong)" stroke-width="2" />
								<!-- Refractory brick pattern line -->
								<rect x="20" y="20" width="200" height="138" fill="none" stroke="var(--pipe-heat)" stroke-opacity="0.45" stroke-width="1.4" stroke-dasharray="5,4" />

								<!-- 2 Top Burners & Flames -->
								{#each [52, 148] as bx}
									<rect x={bx} y="8" width="22" height="14" fill="var(--bg-shell)" stroke="var(--pipe-fuel)" stroke-width="1.4" />
									<polygon points="{bx + 3},22 {bx + 19},22 {bx + 11},104" fill="url(#tf-flame)" />
								{/each}

								<!-- 2 Glowing Tubes with downflow arrows -->
								{#each [108, 192] as tx}
									<rect x={tx - 11} y="22" width="22" height="134" fill="url(#tf-tube)" stroke="var(--border-strong)" stroke-width="1.6" />
									<line x1={tx} y1="32" x2={tx} y2="142" stroke="#ffffff" stroke-width="1.8" stroke-dasharray="4,4" />
									<polygon points="{tx - 4},138 {tx + 4},138 {tx},146" fill="#ffffff" />
								{/each}

								<!-- Radiant arrows from flame to tube -->
								{#each [50, 76] as ry}
									<line x1="74" y1={ry} x2="92" y2={ry} stroke="var(--pipe-heat)" stroke-width="2" />
									<polygon points="90,{ry - 3.5} 96,{ry} 90,{ry + 3.5}" fill="var(--pipe-heat)" />
									<line x1="146" y1={ry} x2="124" y2={ry} stroke="var(--pipe-heat)" stroke-width="2" />
									<polygon points="126,{ry - 3.5} 120,{ry} 126,{ry + 3.5}" fill="var(--pipe-heat)" />
								{/each}

								<!-- Right side visual callouts aligned top & bottom -->
								<line x1="226" y1="54" x2="250" y2="54" stroke="var(--pipe-heat)" stroke-width="2" />
								<rect x="250" y="18" width="262" height="66" rx="2" fill="var(--heat-soft)" stroke="var(--pipe-heat)" stroke-width="1.8" />
								<text x="264" y="40" font-size="11" font-weight="800" fill="var(--heat-ink)">Arriba · Máximo calor radiante</text>
								<text x="264" y="58" font-size="9.5" font-weight="600" fill="var(--ink-primary)">El gas entra más frío y absorbe más calor.</text>
								<text x="264" y="73" font-size="9.5" fill="var(--ink-secondary)">Flujo y fuego van en paralelo hacia abajo.</text>

								<line x1="226" y1="128" x2="250" y2="128" stroke="var(--pipe-h2)" stroke-width="2" />
								<rect x="250" y="96" width="262" height="66" rx="2" fill="var(--h2-soft)" stroke="var(--pipe-h2)" stroke-width="1.8" />
								<text x="264" y="118" font-size="11" font-weight="800" fill="var(--h2-ink)">Abajo · Protege la pared del tubo</text>
								<text x="264" y="136" font-size="9.5" font-weight="600" fill="var(--ink-primary)">Evita sobrecalentar el metal a la salida.</text>
								<text x="264" y="151" font-size="9.5" fill="var(--ink-secondary)">Reparto igual de flujo evita puntos calientes.</text>
							</svg>
						</div>

						<!-- Visual 2: Cross-section of HP-Mod Alloy Tube -->
						<div class="border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-3.5">
							<h3 class="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
								Corte transversal de un tubo · Aleación HP-Mod
							</h3>
							<svg viewBox="0 0 520 148" class="block w-full select-none">
								<!-- Left: Concentric Tube Cross-Section -->
								<!-- Radiant outer glow ring -->
								<circle cx="98" cy="74" r="64" fill="var(--heat-soft)" stroke="var(--pipe-heat)" stroke-width="1.5" stroke-dasharray="5,4" />
								<!-- Radiant inward arrows -->
								{#each [0, 60, 120, 180, 240, 300] as deg}
									{@const rad = (deg * Math.PI) / 180}
									{@const x1 = 98 + Math.cos(rad) * 60}
									{@const y1 = 74 + Math.sin(rad) * 60}
									{@const x2 = 98 + Math.cos(rad) * 47}
									{@const y2 = 74 + Math.sin(rad) * 47}
									<line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--pipe-heat)" stroke-width="2.2" />
								{/each}
								<!-- Metal Wall (HP-Mod) -->
								<circle cx="98" cy="74" r="44" fill="var(--bg-shell)" stroke="var(--pipe-heat)" stroke-width="3" />
								<!-- Catalyst Packed Inside -->
								<circle cx="98" cy="74" r="30" fill="var(--syngas-soft)" stroke="var(--pipe-amber)" stroke-width="1.8" />
								<!-- Mini catalyst rings inside -->
								{#each [
									[88, 66], [108, 66], [98, 74], [88, 84], [108, 84], [98, 56], [98, 92]
								] as [px, py]}
									<circle cx={px} cy={py} r="5.5" fill="var(--bg-plate)" stroke="var(--syngas-ink)" stroke-width="1.4" />
									<circle cx={px} cy={py} r="1.6" fill="var(--syngas-ink)" />
								{/each}

								<!-- Pointer lines to 3 clean right badges -->
								<line x1="158" y1="30" x2="210" y2="30" stroke="var(--pipe-heat)" stroke-width="1.8" />
								<rect x="210" y="10" width="302" height="38" rx="2" fill="var(--bg-canvas)" stroke="var(--pipe-heat)" stroke-width="1.6" />
								<text x="224" y="27" font-size="10.5" font-weight="800" fill="var(--heat-ink)">Exterior · Radiación del horno F-101</text>
								<text x="224" y="41" font-size="9.2" fill="var(--ink-secondary)">Calor por radiación desde llamas y refractario</text>

								<line x1="142" y1="74" x2="210" y2="74" stroke="var(--border-strong)" stroke-width="1.8" />
								<rect x="210" y="55" width="302" height="38" rx="2" fill="var(--bg-canvas)" stroke="var(--border-strong)" stroke-width="1.6" />
								<text x="224" y="72" font-size="10.5" font-weight="800" fill="var(--ink-primary)">Pared · Acero centrifugado HP-Mod (Ni–Cr)</text>
								<text x="224" y="86" font-size="9.2" fill="var(--ink-secondary)">Resiste presión interna y fluencia térmica (creep)</text>

								<line x1="126" y1="114" x2="210" y2="114" stroke="var(--pipe-amber)" stroke-width="1.8" />
								<rect x="210" y="100" width="302" height="38" rx="2" fill="var(--bg-canvas)" stroke="var(--pipe-amber)" stroke-width="1.6" />
								<text x="224" y="117" font-size="10.5" font-weight="800" fill="var(--syngas-ink)">Interior · Lecho catalítico + gas presurizado</text>
								<text x="224" y="131" font-size="9.2" fill="var(--ink-secondary)">Recibe calor hacia el centro para impulsar el SMR</text>
							</svg>
						</div>
					</div>
				</div>
			{:else if stepIndex === 2}
				<!-- PASO 3: CATALIZADOR (VISUAL-FIRST) -->
				<div class="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
					<!-- Left: Real Catalyst Macro Photo -->
					<div class="flex flex-col border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] lg:col-span-6">
						<div class="relative flex-1 bg-black">
							<img
								src={imgCatalyst}
								alt="Detalle macro de pellets cerámicos cilíndricos multi-orificio de catalizador Ni sobre alfa-alúmina dentro de un tubo reformador cortado"
								class="h-full w-full object-cover"
							/>
						</div>
						<div class="flex items-center justify-between gap-2 border-t-2 border-[var(--border-strong)] px-4 py-2.5">
							<span class="text-xs font-bold text-[var(--ink-primary)]">
								Lecho Empacado · Anillos de Ni/α-Al₂O₃
							</span>
							<span class="font-mono text-[11px] font-bold text-[var(--h2-ink)]">
								CATÁLISIS HETEROGÉNEA
							</span>
						</div>
					</div>

					<!-- Right: Two Visual Diagrams (Geometry Comparison + Composition & Protection Shields) -->
					<div class="flex flex-col gap-4 lg:col-span-6">
						<!-- Visual 1: Why Multi-Hole Rings vs Fine Powder -->
						<div class="border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-3.5">
							<h3 class="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
								Por qué anillos perforados y no polvo fino
							</h3>
							<svg viewBox="0 0 520 172" class="block w-full select-none">
								<!-- Left: Fine Powder (Blocked) -->
								<rect x="6" y="6" width="244" height="160" rx="2" fill="var(--bg-canvas)" stroke="var(--border-medium)" stroke-width="1.6" />
								<text x="128" y="26" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--ink-secondary)">Polvo fino compactado</text>

								<!-- Dense dots box -->
								<rect x="44" y="42" width="168" height="72" rx="2" fill="var(--bg-plate-subtle)" stroke="var(--border-medium)" stroke-width="1.6" />
								{#each [58, 72, 86, 100, 114, 128, 142, 156, 170, 184, 198] as dx}
									{#each [54, 68, 82, 96, 106] as dy}
										<circle cx={dx} cy={dy} r="3.2" fill="var(--ink-muted)" fill-opacity="0.6" />
									{/each}
								{/each}
								<!-- Blocked gas arrows rebounding -->
								<path d="M 18 78 L 40 78" stroke="var(--pipe-heat)" stroke-width="2.5" />
								<line x1="36" y1="68" x2="46" y2="88" stroke="var(--pipe-heat)" stroke-width="2.5" />
								<line x1="46" y1="68" x2="36" y2="88" stroke="var(--pipe-heat)" stroke-width="2.5" />
								<text x="128" y="138" text-anchor="middle" font-size="9.5" font-weight="800" fill="var(--heat-ink)">Obstruye el paso del gas</text>
								<text x="128" y="153" text-anchor="middle" font-size="9" fill="var(--ink-muted)">Caída de presión excesiva</text>

								<!-- Right: Multi-Hole Ring (Optimal) -->
								<rect x="268" y="6" width="246" height="160" rx="2" fill="var(--h2-soft)" stroke="var(--pipe-h2)" stroke-width="2.2" />
								<text x="391" y="26" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--h2-ink)">Anillo multi-orificio (Ni/α-Al₂O₃)</text>

								<!-- Big crisp 7-hole ceramic ring with clean flow arrows -->
								<circle cx="391" cy="78" r="36" fill="var(--bg-plate)" stroke="var(--ink-primary)" stroke-width="2.4" />
								<circle cx="391" cy="78" r="6.5" fill="var(--h2-soft)" stroke="var(--pipe-h2)" stroke-width="1.8" />
								{#each [0, 60, 120, 180, 240, 300] as deg}
									{@const rad = (deg * Math.PI) / 180}
									<circle
										cx={391 + Math.cos(rad) * 20}
										cy={78 + Math.sin(rad) * 20}
										r="6"
										fill="var(--h2-soft)"
										stroke="var(--pipe-h2)"
										stroke-width="1.8"
									/>
								{/each}
								<!-- Smooth flow arrows entering & exiting -->
								{#each [60, 78, 96] as fy}
									<line x1="290" y1={fy} x2="342" y2={fy} stroke="var(--pipe-h2)" stroke-width="2.2" />
									<polygon points="340,{fy - 3.5} 347,{fy} 340,{fy + 3.5}" fill="var(--pipe-h2)" />
									<line x1="436" y1={fy} x2="486" y2={fy} stroke="var(--pipe-h2)" stroke-width="2.2" />
									<polygon points="484,{fy - 3.5} 491,{fy} 484,{fy + 3.5}" fill="var(--pipe-h2)" />
								{/each}
								<text x="391" y="138" text-anchor="middle" font-size="9.5" font-weight="800" fill="var(--ink-primary)">Gran área activa + paso libre</text>
								<text x="391" y="153" text-anchor="middle" font-size="9" font-weight="600" fill="var(--h2-ink)">Baja caída de presión y mejor transferencia</text>
							</svg>
						</div>

						<!-- Visual 2: Composition + Two Threats Blocked -->
						<div class="border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-3.5">
							<h3 class="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
								Composición y protección del catalizador
							</h3>
							<div class="grid grid-cols-2 gap-2.5">
								<!-- Active Phase -->
								<div class="flex items-center gap-2.5 border border-[var(--pipe-h2)] bg-[var(--h2-soft)] px-3 py-2.5">
									<span class="inline-flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--h2-primary)] font-mono text-sm font-extrabold text-white">
										Ni
									</span>
									<div>
										<div class="text-xs font-bold text-[var(--ink-primary)]">Fase activa</div>
										<div class="text-[11px] leading-tight text-[var(--ink-secondary)]">Rompe enlaces C–H a costo industrial viable</div>
									</div>
								</div>

								<!-- Support -->
								<div class="flex items-center gap-2.5 border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5">
									<span class="inline-flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--bg-shell)] font-mono text-[11px] font-extrabold text-white">
										Al₂O₃
									</span>
									<div>
										<div class="text-xs font-bold text-[var(--ink-primary)]">Soporte cerámico</div>
										<div class="text-[11px] leading-tight text-[var(--ink-secondary)]">Estabilidad mecánica y térmica en vapor</div>
									</div>
								</div>

								<!-- Threat 1: Sulfur -->
								<div class="flex items-center gap-2.5 border border-[var(--pipe-cobalt)] bg-[var(--cool-soft)] px-3 py-2.5">
									<span class="inline-flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--cool-primary)] font-mono text-xs font-extrabold text-white">
										S
									</span>
									<div>
										<div class="text-xs font-bold text-[var(--cool-ink)]">Sin azufre (HDS-101)</div>
										<div class="text-[11px] leading-tight text-[var(--ink-secondary)]">Evita envenenamiento irreversible del Ni</div>
									</div>
								</div>

								<!-- Threat 2: Coke -->
								<div class="flex items-center gap-2.5 border border-[var(--pipe-steam)] bg-[var(--steam-soft)] px-3 py-2.5">
									<span class="inline-flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--steam-primary)] font-mono text-xs font-extrabold text-white">
										H₂O
									</span>
									<div>
										<div class="text-xs font-bold text-[var(--steam-ink)]">Exceso de vapor</div>
										<div class="text-[11px] leading-tight text-[var(--ink-secondary)]">Impide depósitos de coque sólido</div>
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>
			{:else if stepIndex === 3}
				<!-- PASO 4: QUÍMICA Y CRAQUEO (SOLO EL DIAGRAMA DEL TUBO + REACCIONES DEBAJO DE CADA RECUADRO) -->
				<div class="mx-auto max-w-5xl border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-4 sm:p-5">
					<div class="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
						<h3 class="text-sm font-bold uppercase tracking-wider text-[var(--ink-primary)]">
							Viaje del gas dentro de un solo tubo catalítico
						</h3>
						<span class="text-xs font-bold text-[var(--heat-ink)]">
							Flujo descendente + calor radiante externo
						</span>
					</div>

					<div class="grid grid-cols-1 items-center gap-4 lg:grid-cols-12">
						<!-- Left 5 cols: Visual Single Catalyst Tube SVG -->
						<div class="lg:col-span-5">
							<svg viewBox="0 0 280 390" class="mx-auto block w-full max-w-[320px] select-none">
								<defs>
									<linearGradient id="single-tube-heat" x1="0" y1="0" x2="0" y2="1">
										<stop offset="0%" stop-color="#f59e0b" stop-opacity="0.24" />
										<stop offset="50%" stop-color="#ea580c" stop-opacity="0.36" />
										<stop offset="100%" stop-color="#c23822" stop-opacity="0.5" />
									</linearGradient>
									<pattern id="ring-bed" width="14" height="14" patternUnits="userSpaceOnUse">
										<circle cx="7" cy="7" r="4.5" fill="none" stroke="var(--ink-muted)" stroke-opacity="0.48" stroke-width="1.2" />
										<circle cx="7" cy="7" r="1.2" fill="var(--ink-muted)" fill-opacity="0.52" />
									</pattern>
								</defs>

								<!-- Incoming Heat Arrows from Firebox on Left -->
								{#each [108, 166, 224, 282] as hy}
									<line x1="18" y1={hy} x2="72" y2={hy} stroke="var(--pipe-heat)" stroke-width="2.4" />
									<polygon points="70,{hy - 5} 80,{hy} 70,{hy + 5}" fill="var(--pipe-heat)" />
								{/each}
								<text x="46" y="80" text-anchor="middle" font-size="10" font-weight="800" fill="var(--heat-ink)">CALOR</text>
								<text x="46" y="93" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--heat-ink)">RADIANTE</text>
								<text x="46" y="314" text-anchor="middle" font-size="9" font-weight="700" fill="var(--ink-muted)">Horno F-101</text>

								<!-- Top Feed Badge S3 -->
								<rect x="86" y="6" width="154" height="36" rx="2" fill="var(--syngas-soft)" stroke="var(--pipe-amber)" stroke-width="2" />
								<text x="163" y="22" text-anchor="middle" font-size="11" font-weight="800" fill="var(--syngas-ink)" font-family="JetBrains Mono, monospace">ENTRADA S3</text>
								<text x="163" y="36" text-anchor="middle" font-size="9.5" font-weight="600" fill="var(--ink-secondary)">CH₄ · C₂⁺ · exceso H₂O</text>
								<line x1="163" y1="42" x2="163" y2="62" stroke="var(--pipe-amber)" stroke-width="3.2" />
								<polygon points="157,59 169,59 163,68" fill="var(--pipe-amber)" />

								<!-- Single Cutaway Tube Wall & Catalyst Bed -->
								<rect x="96" y="68" width="134" height="256" rx="2" fill="url(#single-tube-heat)" stroke="var(--border-strong)" stroke-width="3" />
								<rect x="103" y="74" width="120" height="244" fill="url(#ring-bed)" />

								<!-- Zone Dividers inside Tube -->
								<line x1="98" y1="152" x2="228" y2="152" stroke="var(--border-strong)" stroke-width="1.6" stroke-dasharray="6,4" />
								<line x1="98" y1="240" x2="228" y2="240" stroke="var(--border-strong)" stroke-width="1.6" stroke-dasharray="6,4" />

								<!-- Zone Badges inside Tube + Right Connector Arrows -->
								<rect x="112" y="96" width="102" height="28" rx="2" fill="var(--bg-plate)" stroke="var(--pipe-amber)" stroke-width="2" />
								<text x="163" y="114" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--syngas-ink)">1. CRAQUEO C₂⁺</text>
								<line x1="230" y1="110" x2="270" y2="110" stroke="var(--pipe-amber)" stroke-width="2.4" />
								<polygon points="266,105 276,110 266,115" fill="var(--pipe-amber)" />

								<rect x="112" y="182" width="102" height="28" rx="2" fill="var(--bg-plate)" stroke="var(--pipe-heat)" stroke-width="2" />
								<text x="163" y="200" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--heat-ink)">2. REFORMADO</text>
								<line x1="230" y1="196" x2="270" y2="196" stroke="var(--pipe-heat)" stroke-width="2.4" />
								<polygon points="266,191 276,196 266,201" fill="var(--pipe-heat)" />

								<rect x="112" y="268" width="102" height="28" rx="2" fill="var(--bg-plate)" stroke="var(--pipe-cobalt)" stroke-width="2" />
								<text x="163" y="286" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--cool-ink)">3. EQUILIBRIO</text>
								<line x1="230" y1="282" x2="270" y2="282" stroke="var(--pipe-cobalt)" stroke-width="2.4" />
								<polygon points="266,277 276,282 266,287" fill="var(--pipe-cobalt)" />

								<!-- Bottom Outlet Badge S4 -->
								<line x1="163" y1="324" x2="163" y2="342" stroke="var(--pipe-heat)" stroke-width="3.2" />
								<polygon points="157,339 169,339 163,348" fill="var(--pipe-heat)" />
								<rect x="82" y="348" width="162" height="36" rx="2" fill="var(--heat-soft)" stroke="var(--pipe-heat)" stroke-width="2" />
								<text x="163" y="364" text-anchor="middle" font-size="11" font-weight="800" fill="var(--heat-ink)" font-family="JetBrains Mono, monospace">SALIDA S4 · SYNGAS</text>
								<text x="163" y="378" text-anchor="middle" font-size="9.5" font-weight="600" fill="var(--ink-secondary)">Rico en H₂ + CO + CO₂</text>
							</svg>
						</div>

						<!-- Right 7 cols: The 3 Zone Boxes WITH Their Chemical Reactions Directly Below Each Box -->
						<div class="flex flex-col gap-3.5 lg:col-span-7">
							<!-- Zone 1 + Reaction 1 -->
							<div class="border-2 border-[var(--pipe-amber)] bg-[var(--bg-canvas)]">
								<div class="px-4 py-2.5">
									<div class="text-sm font-bold text-[var(--syngas-ink)]">
										Zona superior · Craqueo irreversible de pesados (C₂⁺)
									</div>
									<p class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
										Etano y propano se rompen rápido con vapor hacia CO e H₂, evitando que formen coque sobre el níquel.
									</p>
								</div>
								<div class="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pipe-amber)] bg-[var(--syngas-soft)] px-4 py-2 text-[var(--ink-primary)]">
									<Katex
										math={String.raw`\text{C}_n\text{H}_{2n+2} + n\,\text{H}_2\text{O} \longrightarrow n\,\text{CO} + (2n+1)\,\text{H}_2`}
										displayMode={false}
									/>
									<span class="font-mono text-[10.5px] font-bold uppercase text-[var(--syngas-ink)]">
										Irreversible
									</span>
								</div>
							</div>

							<!-- Zone 2 + Reaction 2 -->
							<div class="border-2 border-[var(--pipe-heat)] bg-[var(--bg-canvas)]">
								<div class="px-4 py-2.5">
									<div class="text-sm font-bold text-[var(--heat-ink)]">
										Zona central · Reformado de metano con vapor (SMR)
									</div>
									<p class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
										Reacción fuertemente endotérmica impulsada por el calor radiante del horno: transforma el metano en gas de síntesis.
									</p>
								</div>
								<div class="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pipe-heat)] bg-[var(--heat-soft)] px-4 py-2 text-[var(--ink-primary)]">
									<Katex
										math={String.raw`\text{CH}_4 + \text{H}_2\text{O} \rightleftharpoons \text{CO} + 3\,\text{H}_2`}
										displayMode={false}
									/>
									<span class="font-mono text-[10.5px] font-bold uppercase text-[var(--heat-ink)]">
										Endotérmica (+Calor)
									</span>
								</div>
							</div>

							<!-- Zone 3 + Reaction 3 -->
							<div class="border-2 border-[var(--pipe-cobalt)] bg-[var(--bg-canvas)]">
								<div class="px-4 py-2.5">
									<div class="text-sm font-bold text-[var(--cool-ink)]">
										Zona inferior · Equilibrio agua-gas (WGS) y control de coque
									</div>
									<p class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
										Parte del CO reacciona con vapor generando CO₂ y más H₂; el exceso de vapor gasifica residuos de carbono.
									</p>
								</div>
								<div class="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pipe-cobalt)] bg-[var(--cool-soft)] px-4 py-2 text-[var(--ink-primary)]">
									<Katex
										math={String.raw`\text{CO} + \text{H}_2\text{O} \rightleftharpoons \text{CO}_2 + \text{H}_2`}
										displayMode={false}
									/>
									<span class="font-mono text-[10.5px] font-bold uppercase text-[var(--cool-ink)]">
										Exotérmica moderada
									</span>
								</div>
							</div>
						</div>
					</div>
				</div>
			{:else}
				<!-- PASO 5: CORTE INTERACTIVO COMPLETO E INTEGRACIÓN -->
				<div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
					<!-- Left 7 cols: Full Interactive Axial Cutaway SVG -->
					<div class="flex flex-col gap-3 lg:col-span-7">
						<div class="border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-3.5">
							<div class="mb-2 flex items-center justify-between gap-2">
								<span class="text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
									Corte R-101 / F-101 · Haz clic en 1–6
								</span>
								<span class="shrink-0 text-[11px] font-semibold text-[var(--heat-ink)]">
									Flujo descendente
								</span>
							</div>

							<svg viewBox="0 0 500 385" class="block w-full select-none">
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

								<!-- Top-Fired Burners & Flames -->
								{#each [108, 166, 224, 282] as bx}
									<rect x={bx + 20} y="66" width="18" height="14" fill="var(--bg-shell)" stroke="var(--pipe-fuel)" stroke-width="1.2" />
									<polygon points="{bx + 23},80 {bx + 35},80 {bx + 29},162" fill="url(#r101-flame)" />
								{/each}

								<!-- 5 Vertical Alloy Catalyst Tubes -->
								{#each [100, 158, 216, 274, 324] as tx}
									<line x1={tx} y1="34" x2={tx} y2="74" stroke="var(--pipe-amber)" stroke-width="3" />
									<rect x={tx - 11} y="78" width="22" height="226" fill="url(#r101-tube-grad)" stroke="#1a2340" stroke-width="1.6" />
									<rect x={tx - 9} y="82" width="18" height="218" fill="url(#pellet-pattern)" />
									<!-- Flexible Outlet Pigtail -->
									<path d="M {tx} 304 C {tx} 322, {tx + 12} 322, {tx} 342" fill="none" stroke="var(--pipe-heat)" stroke-width="3" />
								{/each}

								<!-- Conceptual Axial Labels on Left -->
								<text x="56" y="104" text-anchor="end" font-size="8.5" font-weight="700" fill="var(--syngas-ink)">Craqueo</text>
								<text x="56" y="115" text-anchor="end" font-size="8" font-weight="600" fill="var(--ink-muted)">C₂⁺</text>

								<text x="56" y="192" text-anchor="end" font-size="8.5" font-weight="700" fill="var(--heat-ink)">Reformado</text>
								<text x="56" y="203" text-anchor="end" font-size="8" font-weight="600" fill="var(--ink-muted)">SMR + WGS</text>

								<text x="56" y="286" text-anchor="end" font-size="8.5" font-weight="700" fill="var(--heat-ink)">Equilibrio</text>
								<text x="56" y="297" text-anchor="end" font-size="8" font-weight="600" fill="var(--ink-muted)">Syngas</text>

								<!-- Bottom Syngas S4 Collector Header -->
								<rect x="65" y="342" width="270" height="24" rx="2" fill="var(--heat-soft)" stroke="var(--pipe-heat)" stroke-width="2" />
								<text x="200" y="357.5" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--heat-ink)" font-family="JetBrains Mono, monospace">
									SALIDA S4 · GAS DE SÍNTESIS → SHIFT
								</text>

								<!-- Convection Section & Stack -->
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

								<!-- Clickable Hotspots 1-6 -->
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
											<circle cx={z.cx} cy={z.cy} r="18" fill="var(--pipe-heat)" fill-opacity="0.28" />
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
					</div>

					<!-- Right 5 cols: Active Zone Explanation + Clean 6-Zone Selector -->
					<div class="flex flex-col gap-3.5 lg:col-span-5">
						<div class="border-2 border-[var(--pipe-heat)] bg-[var(--bg-plate)] p-5">
							<h3 class="flex items-start gap-2.5 text-base font-bold leading-snug text-[var(--ink-primary)]">
								<span class="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center bg-[var(--heat-primary)] font-mono text-xs font-extrabold text-white">
									{currentZone.id}
								</span>
								<span>{currentZone.title}</span>
							</h3>
							<p class="mt-2 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
								{currentZone.explanation}
							</p>
							<div class="mt-3.5 border border-[var(--border-medium)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-primary)]">
								<strong class="text-[var(--h2-ink)]">Punto clave:</strong> {currentZone.takeaway}
							</div>
						</div>

						<!-- Clean 2x3 Compact Selector Grid -->
						<div class="grid grid-cols-2 gap-1.5">
							{#each ZONES as z}
								<button
									type="button"
									onclick={() => (activeZoneId = z.id)}
									class="flex items-center gap-2 border px-2.5 py-2 text-left transition {activeZoneId ===
									z.id
										? 'border-[var(--pipe-heat)] bg-[var(--heat-soft)] text-[var(--ink-primary)]'
										: 'border-[var(--border-medium)] bg-[var(--bg-plate)] text-[var(--ink-secondary)] hover:bg-[var(--bg-plate-subtle)] hover:text-[var(--ink-primary)]'}"
								>
									<span
										class="inline-flex h-5 w-5 shrink-0 items-center justify-center font-mono text-[11px] font-extrabold {activeZoneId ===
										z.id
											? 'bg-[var(--heat-primary)] text-white'
											: 'bg-[var(--bg-shell)] text-white'}"
									>
										{z.id}
									</span>
									<span class="truncate text-xs font-bold">{z.short}</span>
								</button>
							{/each}
						</div>
					</div>
				</div>
			{/if}
		</div>

		<!-- Always-Visible Presenter Navigation Rail -->
		<footer class="flex flex-wrap items-center justify-between gap-2.5 border-t-2 border-[var(--border-strong)] bg-[var(--bg-plate)] px-4 py-3 sm:px-5">
			<button
				type="button"
				onclick={prevStep}
				disabled={stepIndex === 0}
				class="inline-flex h-9 items-center gap-1.5 border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-xs font-bold text-[var(--ink-primary)] hover:bg-[var(--bg-plate-subtle)] disabled:cursor-not-allowed disabled:opacity-35"
			>
				<ArrowLeft class="h-3.5 w-3.5" />
				Anterior
			</button>

			<!-- Linear Story Chapters -->
			<nav aria-label="Recorrido del reactor R-101" class="flex flex-wrap items-center justify-center gap-1">
				{#each STEPS as step, idx}
					<button
						type="button"
						onclick={() => (stepIndex = idx)}
						aria-current={stepIndex === idx ? 'step' : undefined}
						class="inline-flex h-8 items-center gap-1 border px-2.5 text-xs font-semibold {stepIndex ===
						idx
							? 'border-[var(--pipe-heat)] bg-[var(--heat-primary)] text-white'
							: idx < stepIndex
								? 'border-[var(--border-medium)] bg-[var(--bg-plate-subtle)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
								: 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-medium)] hover:text-[var(--ink-primary)]'}"
					>
						<span>{step.short}</span>
					</button>
					{#if idx < STEPS.length - 1}
						<ChevronRight class="hidden h-3.5 w-3.5 text-[var(--ink-muted)] xl:block" />
					{/if}
				{/each}
			</nav>

			<button
				type="button"
				onclick={nextStep}
				class="inline-flex h-9 items-center gap-1.5 bg-[var(--heat-primary)] px-4 text-xs font-bold text-white transition hover:bg-[var(--heat-hover)]"
			>
				{#if stepIndex < STEPS.length - 1}
					<span>Siguiente</span>
					<ArrowRight class="h-3.5 w-3.5" />
				{:else}
					<span>Volver al PFD</span>
				{/if}
			</button>
		</footer>
	</div>
</div>
