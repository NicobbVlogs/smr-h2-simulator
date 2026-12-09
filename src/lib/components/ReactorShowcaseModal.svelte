<script lang="ts">
	import {
		ArrowLeft,
		ArrowRight,
		ChevronRight,
		Flame,
		Hexagon,
		MapPin,
		Sparkles,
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
		{ id: 'plant', short: '1. En la planta', label: 'Ubicación y selección del reactor' },
		{ id: 'firebox', short: '2. El horno', label: 'Calor radiante y tubos metálicos' },
		{ id: 'catalyst', short: '3. Catalizador', label: 'Lecho Ni/α-Al₂O₃ y geometría' },
		{ id: 'chemistry', short: '4. Química y craqueo', label: 'Craqueo C₂⁺, SMR y anti-coque' },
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
		<div class="synoptic-scroll flex-1 overflow-y-auto bg-[var(--bg-canvas)] p-4 sm:p-6">
			{#if stepIndex === 0}
				<!-- PASO 1: EN LA PLANTA REAL -->
				<div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
					<!-- Left Visual (7 cols) -->
					<div class="flex flex-col gap-3.5 lg:col-span-7">
						<div class="overflow-hidden border-2 border-[var(--border-strong)] bg-black">
							<img
								src={imgExterior}
								alt="Horno reformador primario SMR industrial con plataforma superior de quemadores, sección convectiva lateral y chimenea"
								class="aspect-video w-full object-cover"
							/>
						</div>

						<!-- Visual Plant-Position Strip -->
						<div class="border border-[var(--border-strong)] bg-[var(--bg-plate)] px-3.5 py-3">
							<div class="mb-2 flex items-center justify-between gap-2">
								<span class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
									<MapPin class="h-3.5 w-3.5 text-[var(--heat-ink)]" />
									Dónde encaja en la planta real
								</span>
								<span class="text-[11px] font-semibold text-[var(--fuel-ink)]">
									Gas de cola PSA vuelve a F-101
								</span>
							</div>

							<div class="grid grid-cols-5 items-center gap-1.5 text-center">
								<div class="border border-[var(--border-medium)] bg-[var(--bg-canvas)] px-1.5 py-2">
									<div class="font-mono text-[11px] font-extrabold text-[var(--cool-ink)]">HDS-101</div>
									<div class="mt-0.5 text-[10px] leading-tight text-[var(--ink-muted)]">Quita azufre</div>
								</div>
								<div class="border border-[var(--border-medium)] bg-[var(--bg-canvas)] px-1.5 py-2">
									<div class="font-mono text-[11px] font-extrabold text-[var(--steam-ink)]">E-101</div>
									<div class="mt-0.5 text-[10px] leading-tight text-[var(--ink-muted)]">Mezcla vapor</div>
								</div>
								<div class="border-2 border-[var(--pipe-heat)] bg-[var(--heat-soft)] px-1.5 py-2">
									<div class="font-mono text-[11px] font-extrabold text-[var(--heat-ink)]">R-101 / F-101</div>
									<div class="mt-0.5 text-[10px] font-bold leading-tight text-[var(--ink-primary)]">Reformador</div>
								</div>
								<div class="border border-[var(--border-medium)] bg-[var(--bg-canvas)] px-1.5 py-2">
									<div class="font-mono text-[11px] font-extrabold text-[var(--syngas-ink)]">WHB + Shift</div>
									<div class="mt-0.5 text-[10px] leading-tight text-[var(--ink-muted)]">Enfría y +H₂</div>
								</div>
								<div class="border border-[var(--border-medium)] bg-[var(--bg-canvas)] px-1.5 py-2">
									<div class="font-mono text-[11px] font-extrabold text-[var(--h2-ink)]">PSA-101</div>
									<div class="mt-0.5 text-[10px] leading-tight text-[var(--ink-muted)]">Purifica H₂</div>
								</div>
							</div>
						</div>
					</div>

					<!-- Right Speaker Column (5 cols) -->
					<div class="flex flex-col border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-5 lg:col-span-5">
						<h3 class="text-lg font-bold leading-snug text-[var(--ink-primary)]">
							Un reactor multitubular de lecho fijo dentro de un horno
						</h3>
						<p class="mt-2.5 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
							En planta real, el reformador primario no es un tanque aislado: es una gran estructura refractaria que aloja decenas de tubos catalíticos calentados externamente para sostener una reacción continua y muy endotérmica.
						</p>

						<dl class="mt-5 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
							<div class="py-3.5">
								<dt class="text-[13px] font-bold text-[var(--ink-primary)]">
									Por qué multitubular y no un tanque adiabático
								</dt>
								<dd class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
									Si no entra calor de forma continua, la reacción enfría el gas en segundos y se detiene. Dividir el flujo en muchos tubos delgados maximiza el área de transferencia térmica.
								</dd>
							</div>
							<div class="py-3.5">
								<dt class="text-[13px] font-bold text-[var(--ink-primary)]">
									Dependencia obligatoria del desulfurador (HDS-101)
								</dt>
								<dd class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
									El gas natural siempre pasa antes por desulfuración: incluso trazas mínimas de azufre envenenan de manera irreversible los sitios activos del catalizador.
								</dd>
							</div>
							<div class="pt-3.5">
								<dt class="text-[13px] font-bold text-[var(--ink-primary)]">
									Acoplamiento energético con la PSA
								</dt>
								<dd class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
									El gas de cola combustible que rechaza la unidad PSA-101 se recicla directamente a los quemadores del horno F-101, cerrando el balance energético de la planta.
								</dd>
							</div>
						</dl>
					</div>
				</div>
			{:else if stepIndex === 1}
				<!-- PASO 2: INTERIOR DEL HORNO -->
				<div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
					<div class="flex flex-col gap-3.5 lg:col-span-7">
						<div class="overflow-hidden border-2 border-[var(--border-strong)] bg-black">
							<img
								src={imgFirebox}
								alt="Interior de la caja radiante con filas paralelas de tubos catalíticos al rojo vivo y llamas descendentes desde el techo"
								class="aspect-video w-full object-cover"
							/>
						</div>

						<!-- Clean Visual Key Strip -->
						<div class="grid grid-cols-3 gap-2.5">
							<div class="border border-[var(--border-strong)] bg-[var(--bg-plate)] px-3 py-2.5">
								<div class="text-xs font-bold text-[var(--heat-ink)]">Quemadores arriba</div>
								<div class="mt-0.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
									Llamas descendentes en paralelo al flujo de gas.
								</div>
							</div>
							<div class="border border-[var(--border-strong)] bg-[var(--bg-plate)] px-3 py-2.5">
								<div class="text-xs font-bold text-[var(--syngas-ink)]">Radiación dominante</div>
								<div class="mt-0.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
									Llamas y ladrillo refractario irradian hacia cada tubo.
								</div>
							</div>
							<div class="border border-[var(--border-strong)] bg-[var(--bg-plate)] px-3 py-2.5">
								<div class="text-xs font-bold text-[var(--ink-primary)]">Aleación HP-Mod</div>
								<div class="mt-0.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
									Acero Ni-Cr centrifugado resistente a presión y creep.
								</div>
							</div>
						</div>
					</div>

					<div class="flex flex-col border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-5 lg:col-span-5">
						<h3 class="flex items-start gap-2.5 text-lg font-bold leading-snug text-[var(--ink-primary)]">
							<Flame class="mt-0.5 h-5 w-5 shrink-0 text-[var(--heat-ink)]" />
							<span>Calor radiante desde el techo hacia tubos incandescentes</span>
						</h3>
						<p class="mt-2.5 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
							En el interior del horno, filas paralelas de tubos metálicos cargados con catalizador brillan al rojo vivo mientras reciben radiación directa de las llamas y de las paredes refractarias.
						</p>

						<dl class="mt-5 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
							<div class="py-3.5">
								<dt class="text-[13px] font-bold text-[var(--ink-primary)]">
									Ventaja del diseño top-fired (fuego superior)
								</dt>
								<dd class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
									Concentra el flujo de calor en la entrada superior, donde el gas llega más frío y la demanda endotérmica es máxima. Así protege el metal en el fondo más caliente del tubo.
								</dd>
							</div>
							<div class="py-3.5">
								<dt class="text-[13px] font-bold text-[var(--ink-primary)]">
									La metalurgia define el límite operativo
								</dt>
								<dd class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
									Los tubos soportan simultáneamente gas presurizado en su interior y fuego radiante por fuera. Se fabrican por fundición centrífuga en aleaciones de alto níquel y cromo para evitar deformación lenta (creep).
								</dd>
							</div>
							<div class="pt-3.5">
								<dt class="text-[13px] font-bold text-[var(--ink-primary)]">
									Control del reparto de flujo
								</dt>
								<dd class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
									Todos los tubos trabajan en paralelo con igual resistencia hidráulica; un tubo con menor caudal se sobrecalentaría rápidamente por falta de absorción endotérmica.
								</dd>
							</div>
						</dl>
					</div>
				</div>
			{:else if stepIndex === 2}
				<!-- PASO 3: CATALIZADOR -->
				<div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
					<div class="flex flex-col gap-3.5 lg:col-span-7">
						<div class="overflow-hidden border-2 border-[var(--border-strong)] bg-black">
							<img
								src={imgCatalyst}
								alt="Detalle macro de pellets cerámicos cilíndricos multi-orificio de catalizador Ni sobre alfa-alúmina dentro de un tubo reformador cortado"
								class="aspect-video w-full object-cover"
							/>
						</div>

						<!-- Clean Geometry Visual Comparison -->
						<div class="grid grid-cols-2 gap-2.5">
							<div class="flex items-center gap-3 border border-[var(--border-strong)] bg-[var(--bg-plate)] px-3.5 py-2.5">
								<svg viewBox="0 0 44 44" class="h-10 w-10 shrink-0" aria-hidden="true">
									<circle cx="22" cy="22" r="18" fill="var(--bg-plate-subtle)" stroke="var(--ink-primary)" stroke-width="2" />
									<circle cx="22" cy="22" r="3.4" fill="var(--bg-canvas)" stroke="var(--ink-primary)" stroke-width="1.4" />
									<circle cx="22" cy="11" r="3.1" fill="var(--bg-canvas)" stroke="var(--ink-primary)" stroke-width="1.4" />
									<circle cx="22" cy="33" r="3.1" fill="var(--bg-canvas)" stroke="var(--ink-primary)" stroke-width="1.4" />
									<circle cx="12.5" cy="16.5" r="3.1" fill="var(--bg-canvas)" stroke="var(--ink-primary)" stroke-width="1.4" />
									<circle cx="31.5" cy="16.5" r="3.1" fill="var(--bg-canvas)" stroke="var(--ink-primary)" stroke-width="1.4" />
									<circle cx="12.5" cy="27.5" r="3.1" fill="var(--bg-canvas)" stroke="var(--ink-primary)" stroke-width="1.4" />
									<circle cx="31.5" cy="27.5" r="3.1" fill="var(--bg-canvas)" stroke="var(--ink-primary)" stroke-width="1.4" />
								</svg>
								<div>
									<div class="text-xs font-bold text-[var(--ink-primary)]">Anillo multi-orificio</div>
									<div class="text-[11px] leading-snug text-[var(--ink-secondary)]">
										Alta superficie activa y flujo libre con baja caída de presión.
									</div>
								</div>
							</div>

							<div class="flex items-center gap-3 border border-[var(--border-strong)] bg-[var(--bg-plate)] px-3.5 py-2.5">
								<span class="inline-flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--pipe-h2)] bg-[var(--h2-soft)] font-mono text-xs font-extrabold text-[var(--h2-ink)]">
									Ni
								</span>
								<div>
									<div class="text-xs font-bold text-[var(--ink-primary)]">Soporte α-Al₂O₃</div>
									<div class="text-[11px] leading-snug text-[var(--ink-secondary)]">
										Cerámica estable que resiste vapor, choque térmico y peso del lecho.
									</div>
								</div>
							</div>
						</div>
					</div>

					<div class="flex flex-col border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-5 lg:col-span-5">
						<h3 class="flex items-start gap-2.5 text-lg font-bold leading-snug text-[var(--ink-primary)]">
							<Hexagon class="mt-0.5 h-5 w-5 shrink-0 text-[var(--h2-ink)]" />
							<span>Catalizador de níquel sobre alfa-alúmina (Ni/α-Al₂O₃)</span>
						</h3>
						<p class="mt-2.5 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
							Cada tubo está empacado con piezas cerámicas perforadas impregnadas con níquel. El gas reaccionante fluye entre los anillos y reacciona sobre su superficie externa sin que el lecho se mueva.
						</p>

						<dl class="mt-5 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
							<div class="py-3.5">
								<dt class="text-[13px] font-bold text-[var(--ink-primary)]">
									Por qué níquel y no metales nobles
								</dt>
								<dd class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
									El níquel entrega gran actividad para romper enlaces C–H a una fracción del costo del platino o rodio, por lo que domina las plantas industriales de hidrógeno.
								</dd>
							</div>
							<div class="py-3.5">
								<dt class="text-[13px] font-bold text-[var(--ink-primary)]">
									Por qué pellets perforados y no polvo fino
								</dt>
								<dd class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
									Un polvo fino ofrecería mucha área pero obstruiría el paso del gas. Los anillos con canales internos equilibran superficie geométrica, mezcla radial de calor y baja pérdida de presión.
								</dd>
							</div>
							<div class="pt-3.5">
								<dt class="text-[13px] font-bold text-[var(--ink-primary)]">
									Cómo se cuida su vida útil
								</dt>
								<dd class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
									Dos amenazas lo desactivan: el azufre (bloqueado previamente en HDS-101) y el coque carbonoso (evitado operando con exceso de vapor de agua).
								</dd>
							</div>
						</dl>
					</div>
				</div>
			{:else if stepIndex === 3}
				<!-- PASO 4: QUÍMICA PROGRESIVA DENTRO DE UN TUBO (CRAQUEO C2+, SMR, WGS, COQUE) -->
				<div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
					<!-- Left 7 cols: Dedicated Visual Axial Single-Tube Progression SVG -->
					<div class="flex flex-col gap-3.5 lg:col-span-7">
						<div class="border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-4">
							<div class="mb-2 flex items-center justify-between gap-2">
								<span class="text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
									Viaje del gas dentro de un solo tubo catalítico
								</span>
								<span class="text-[11px] font-semibold text-[var(--heat-ink)]">
									Flujo descendente + calor externo
								</span>
							</div>

							<svg viewBox="0 0 560 356" class="block w-full select-none">
								<defs>
									<linearGradient id="single-tube-heat" x1="0" y1="0" x2="0" y2="1">
										<stop offset="0%" stop-color="#f59e0b" stop-opacity="0.22" />
										<stop offset="50%" stop-color="#ea580c" stop-opacity="0.34" />
										<stop offset="100%" stop-color="#c23822" stop-opacity="0.46" />
									</linearGradient>
									<pattern id="ring-bed" width="14" height="14" patternUnits="userSpaceOnUse">
										<circle cx="7" cy="7" r="4.5" fill="none" stroke="var(--ink-muted)" stroke-opacity="0.45" stroke-width="1.2" />
										<circle cx="7" cy="7" r="1.2" fill="var(--ink-muted)" fill-opacity="0.5" />
									</pattern>
								</defs>

								<!-- Incoming Heat Arrows from Firebox on Left -->
								{#each [96, 152, 208, 264] as hy}
									<line x1="16" y1={hy} x2="66" y2={hy} stroke="var(--pipe-heat)" stroke-width="2.2" />
									<polygon points="66,{hy - 4.5} 75,{hy} 66,{hy + 4.5}" fill="var(--pipe-heat)" />
								{/each}
								<text x="42" y="72" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--heat-ink)">CALOR</text>
								<text x="42" y="84" text-anchor="middle" font-size="9" font-weight="600" fill="var(--heat-ink)">RADIANTE</text>
								<text x="42" y="294" text-anchor="middle" font-size="8.5" font-weight="600" fill="var(--ink-muted)">Horno F-101</text>

								<!-- Top Feed Badge S3 -->
								<rect x="82" y="10" width="128" height="32" rx="2" fill="var(--syngas-soft)" stroke="var(--pipe-amber)" stroke-width="2" />
								<text x="146" y="24" text-anchor="middle" font-size="10" font-weight="800" fill="var(--syngas-ink)" font-family="JetBrains Mono, monospace">ENTRADA S3</text>
								<text x="146" y="36" text-anchor="middle" font-size="8.5" font-weight="600" fill="var(--ink-secondary)">CH₄ · C₂⁺ · exceso H₂O</text>
								<line x1="146" y1="42" x2="146" y2="58" stroke="var(--pipe-amber)" stroke-width="3" />
								<polygon points="141,56 151,56 146,64" fill="var(--pipe-amber)" />

								<!-- Single Cutaway Tube Wall & Catalyst Bed -->
								<rect x="88" y="64" width="116" height="232" rx="2" fill="url(#single-tube-heat)" stroke="var(--border-strong)" stroke-width="3" />
								<rect x="94" y="70" width="104" height="220" fill="url(#ring-bed)" />

								<!-- Zone Divider Lines inside Tube -->
								<line x1="90" y1="138" x2="202" y2="138" stroke="var(--border-strong)" stroke-width="1.5" stroke-dasharray="5,4" />
								<line x1="90" y1="224" x2="202" y2="224" stroke="var(--border-strong)" stroke-width="1.5" stroke-dasharray="5,4" />

								<!-- Zone Badges inside Tube -->
								<rect x="104" y="88" width="84" height="26" rx="2" fill="var(--bg-plate)" stroke="var(--pipe-amber)" stroke-width="1.8" />
								<text x="146" y="104.5" text-anchor="middle" font-size="9.5" font-weight="800" fill="var(--syngas-ink)">1. CRAQUEO C₂⁺</text>

								<rect x="104" y="168" width="84" height="26" rx="2" fill="var(--bg-plate)" stroke="var(--pipe-heat)" stroke-width="1.8" />
								<text x="146" y="184.5" text-anchor="middle" font-size="9.5" font-weight="800" fill="var(--heat-ink)">2. REFORMADO</text>

								<rect x="104" y="246" width="84" height="26" rx="2" fill="var(--bg-plate)" stroke="var(--pipe-cobalt)" stroke-width="1.8" />
								<text x="146" y="262.5" text-anchor="middle" font-size="9.5" font-weight="800" fill="var(--cool-ink)">3. EQUILIBRIO</text>

								<!-- Bottom Outlet Badge S4 -->
								<line x1="146" y1="296" x2="146" y2="312" stroke="var(--pipe-heat)" stroke-width="3" />
								<polygon points="141,310 151,310 146,318" fill="var(--pipe-heat)" />
								<rect x="78" y="318" width="136" height="32" rx="2" fill="var(--heat-soft)" stroke="var(--pipe-heat)" stroke-width="2" />
								<text x="146" y="332" text-anchor="middle" font-size="10" font-weight="800" fill="var(--heat-ink)" font-family="JetBrains Mono, monospace">SALIDA S4 · SYNGAS</text>
								<text x="146" y="344" text-anchor="middle" font-size="8.5" font-weight="600" fill="var(--ink-secondary)">Rico en H₂ + CO + CO₂</text>

								<!-- Right Side Connected Callout Boxes (Zero Overlap) -->
								<!-- Callout 1: Cracking -->
								<line x1="204" y1="101" x2="234" y2="101" stroke="var(--pipe-amber)" stroke-width="2" />
								<rect x="234" y="64" width="314" height="70" rx="2" fill="var(--bg-canvas)" stroke="var(--pipe-amber)" stroke-width="1.8" />
								<text x="248" y="84" font-size="11" font-weight="800" fill="var(--syngas-ink)">Zona superior · Craqueo irreversible de pesados</text>
								<text x="248" y="102" font-size="10" fill="var(--ink-secondary)">Etano y propano se rompen rápido con vapor hacia CO e H₂.</text>
								<text x="248" y="118" font-size="10" fill="var(--ink-secondary)">Evita que se descompongan térmicamente formando coque.</text>

								<!-- Callout 2: SMR -->
								<line x1="204" y1="181" x2="234" y2="181" stroke="var(--pipe-heat)" stroke-width="2" />
								<rect x="234" y="146" width="314" height="70" rx="2" fill="var(--bg-canvas)" stroke="var(--pipe-heat)" stroke-width="1.8" />
								<text x="248" y="166" font-size="11" font-weight="800" fill="var(--heat-ink)">Zona central · Reformado de metano (SMR)</text>
								<text x="248" y="184" font-size="10" fill="var(--ink-secondary)">Reacción fuertemente endotérmica impulsada por el calor</text>
								<text x="248" y="200" font-size="10" fill="var(--ink-secondary)">radiante: convierte el metano y vapor en CO + 3 H₂.</text>

								<!-- Callout 3: WGS + Anti-coke -->
								<line x1="204" y1="259" x2="234" y2="259" stroke="var(--pipe-cobalt)" stroke-width="2" />
								<rect x="234" y="228" width="314" height="70" rx="2" fill="var(--bg-canvas)" stroke="var(--pipe-cobalt)" stroke-width="1.8" />
								<text x="248" y="248" font-size="11" font-weight="800" fill="var(--cool-ink)">Zona inferior · Equilibrio WGS y control de coque</text>
								<text x="248" y="266" font-size="10" fill="var(--ink-secondary)">Parte del CO reacciona con vapor generando CO₂ y más H₂.</text>
								<text x="248" y="282" font-size="10" fill="var(--ink-secondary)">El exceso de vapor gasifica residuos de carbono sobre el Ni.</text>
							</svg>
						</div>
					</div>

					<!-- Right 5 cols: Clean Equations + Le Chatelier & Anti-Coke Talking Points -->
					<div class="flex flex-col border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-5 lg:col-span-5">
						<h3 class="flex items-start gap-2.5 text-lg font-bold leading-snug text-[var(--ink-primary)]">
							<Sparkles class="mt-0.5 h-5 w-5 shrink-0 text-[var(--syngas-ink)]" />
							<span>Tres reacciones acopladas y un compromiso industrial</span>
						</h3>

						<!-- Compact Clean Equations -->
						<div class="mt-3.5 space-y-2 text-[var(--ink-primary)]">
							<div class="border border-[var(--border-medium)] bg-[var(--bg-canvas)] px-3 py-2">
								<div class="text-[11px] font-bold text-[var(--syngas-ink)]">1. Craqueo C₂⁺ (irreversible al inicio)</div>
								<div class="mt-0.5 text-sm">
									<Katex math={String.raw`\text{C}_n\text{H}_{2n+2} + n\,\text{H}_2\text{O} \rightarrow n\,\text{CO} + (2n+1)\,\text{H}_2`} displayMode={false} />
								</div>
							</div>
							<div class="border border-[var(--border-medium)] bg-[var(--bg-canvas)] px-3 py-2">
								<div class="text-[11px] font-bold text-[var(--heat-ink)]">2. Reformado SMR (absorbe calor)</div>
								<div class="mt-0.5 text-sm">
									<Katex math={String.raw`\text{CH}_4 + \text{H}_2\text{O} \rightleftharpoons \text{CO} + 3\,\text{H}_2`} displayMode={false} />
								</div>
							</div>
							<div class="border border-[var(--border-medium)] bg-[var(--bg-canvas)] px-3 py-2">
								<div class="text-[11px] font-bold text-[var(--cool-ink)]">3. Desplazamiento WGS (libera calor moderado)</div>
								<div class="mt-0.5 text-sm">
									<Katex math={String.raw`\text{CO} + \text{H}_2\text{O} \rightleftharpoons \text{CO}_2 + \text{H}_2`} displayMode={false} />
								</div>
							</div>
						</div>

						<dl class="mt-4 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
							<div class="py-3">
								<dt class="text-[13px] font-bold text-[var(--ink-primary)]">
									Por qué se alimenta vapor en exceso
								</dt>
								<dd class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
									Desplaza el equilibrio hacia mayor producción de hidrógeno e impide que los hidrocarburos depositen carbón sólido (coque) sobre el níquel.
								</dd>
							</div>
							<div class="pt-3">
								<dt class="text-[13px] font-bold text-[var(--ink-primary)]">
									Principio de Le Chatelier frente a la planta real
								</dt>
								<dd class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
									Alta temperatura favorece la conversión endotérmica. La baja presión favorece la expansión molar, pero industrialmente se opera a presión moderada para reducir equipos y entregar H₂ presurizado.
								</dd>
							</div>
						</dl>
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
