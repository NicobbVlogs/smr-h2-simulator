<script lang="ts">
	import { Camera, Flame, Layers, SlidersHorizontal, X } from 'lucide-svelte';
	import imgExterior from '$lib/assets/r101/r101-exterior.jpg';
	import imgFirebox from '$lib/assets/r101/r101-firebox.jpg';
	import imgCatalyst from '$lib/assets/r101/r101-catalyst.jpg';
	import type { PlantParams, SimulationResult } from '$lib/sim/types';
	import Katex from './Katex.svelte';

	let {
		sim,
		params,
		onUpdateParam,
		onClose
	}: {
		sim: SimulationResult;
		params: PlantParams;
		onUpdateParam: <K extends keyof PlantParams>(key: K, value: PlantParams[K]) => void;
		onClose: () => void;
	} = $props();

	let activeView = $state<'gallery' | 'cutaway'>('gallery');
	let photoIndex = $state(0);
	let activeZoneId = $state<number>(2);

	interface GallerySlide {
		id: string;
		tag: string;
		title: string;
		subtitle: string;
		src: string;
		alt: string;
		highlights: { label: string; value: string }[];
		caption: string;
	}

	let slides = $derived.by((): GallerySlide[] => {
		const T = params.T_SMR.toFixed(0);
		const P = params.P_SMR.toFixed(1);
		const Q = sim.valid ? (sim.units['R-101'].Q_MJ_h / 3600).toFixed(2) : '5.85';
		const conv = sim.valid ? sim.units['R-101'].conv_CH4_pct.toFixed(1) : '73.6';
		return [
			{
				id: 'exterior',
				tag: '01 · UNIDAD INDUSTRIAL',
				title: 'Horno Reformador Top-Fired (R-101 + F-101)',
				subtitle: 'Caja radiante refractaria, distribuidores superiores y zona convectiva',
				src: imgExterior,
				alt: 'Horno reformador de metano con vapor SMR industrial con plataforma superior de quemadores, sección convectiva y chimenea',
				highlights: [
					{ label: 'Arquitectura', value: 'Horno caja radiante + banco convectivo' },
					{ label: 'Alimentación S3', value: `600 °C · ${(params.P_SMR + 1).toFixed(1)} bar · S/C ${params.SC.toFixed(2)}` },
					{ label: 'Carga térmica', value: `+${Q} MW radiante · η_rad ${(params.eta_rad * 100).toFixed(0)}%` }
				],
				caption:
					'La mezcla precalentada S3 entra por los cabezales superiores y desciende por cientos de tubos paralelos dentro de la caja radiante mientras los gases de combustión salen por el ducto convectivo para generar vapor de proceso.'
			},
			{
				id: 'firebox',
				tag: '02 · INTERIOR A 850 °C',
				title: 'Caja Radiante y Tubos Catalíticos al Rojo Vivo',
				subtitle: 'Filas paralelas de tubos de aleación HP-Mod entre llamas de techo',
				src: imgFirebox,
				alt: 'Interior de la caja radiante de un reformador SMR con filas paralelas de tubos catalíticos incandescentes y llamas descendentes del techo',
				highlights: [
					{ label: 'Temperatura gas / piel', value: `${T} °C syngas · ~${Number(T) + 75} °C pared externa` },
					{ label: 'Aleación tubos', value: 'HP-Mod (25Cr-35Ni-Nb), Ø 100–130 mm, 10–13 m' },
					{ label: 'Conversión viva', value: `CH₄ ${conv}% · Expansión molar 2 → 4 mol` }
				],
				caption:
					'Al ser fuertemente endotérmico (+206.1 kJ/mol), el reformador opera como un horno tubular: los quemadores de techo irradian calor directamente sobre las paredes refractarias y los tubos para evitar enfriamiento y mantener el equilibrio hacia H₂.'
			},
			{
				id: 'catalyst',
				tag: '03 · LECHO CATALÍTICO',
				title: 'Catalizador Industrial Ni / α-Al₂O₃ Multi-Orificio',
				subtitle: 'Anillos cerámicos perforados empacados dentro de los tubos del reactor',
				src: imgCatalyst,
				alt: 'Pellets cilíndricos multi-orificio de catalizador de níquel sobre alfa-alúmina empacados dentro de un corte de tubo reformador',
				highlights: [
					{ label: 'Fase activa', value: '15–20% NiO soportado en α-Al₂O₃ estable' },
					{ label: 'Geometría', value: 'Anillos 4–7 orificios (16 mm) · ΔP ≈ 1 bar' },
					{ label: 'Protección coque', value: `S/C = ${params.SC.toFixed(2)} (mín. 2.5) · H₂S < 0.1 ppmv` }
				],
				caption:
					'Las perforaciones múltiples maximizan el área geométrica externa donde ocurre la difusión intraparticular sin disparar la caída de presión. El exceso de vapor (S/C) gasifica trazas de carbono y previene la desactivación del níquel.'
			}
		];
	});

	interface ReactorZone {
		id: number;
		title: string;
		tag: string;
		cx: number;
		cy: number;
		metric: string;
		explanation: string;
		detail: string;
	}

	let zones = $derived.by((): ReactorZone[] => {
		const u = sim.valid ? sim.units['R-101'] : null;
		const f = sim.valid ? sim.units['F-101'] : null;
		const S3 = sim.valid ? sim.streams.S3 : null;
		const S4 = sim.valid ? sim.streams.S4 : null;
		return [
			{
				id: 1,
				title: 'Cabezal de Entrada (S3) y Quemadores de Techo',
				tag: 'ZONA SUPERIOR · 600 °C',
				cx: 187,
				cy: 55,
				metric: S3 ? `S3: ${S3.F_tot.toFixed(0)} kmol/h · 600 °C` : '600 °C',
				explanation:
					'Distribuye uniformemente la mezcla gas natural desulfurado + vapor hacia todos los tubos catalíticos. Entre filas se ubican los quemadores descendentes alimentados con gas cola S9 y GN trim S10.',
				detail: f ? `Horno F-101 quema ${(f.Q_horno_MJ_h / 3600).toFixed(2)} MW LHV (S9 cubre ${f.frac_S9_pct.toFixed(0)}%).` : ''
			},
			{
				id: 2,
				title: 'Tubos Catalíticos de Aleación HP-Mod',
				tag: 'PARED TUBULAR · CREEP',
				cx: 132,
				cy: 175,
				metric: `${params.P_SMR.toFixed(1)} bar · Piel ~${(params.T_SMR + 75).toFixed(0)} °C`,
				explanation:
					'Tubos de fundición centrífuga (25Cr-35Ni-Nb, 10–13 m de largo) diseñados para resistir alta presión interna y fluencia térmica durante ~100,000 horas continuas.',
				detail: 'La temperatura máxima de metal (~960 °C) fija el límite operativo real del reformador.'
			},
			{
				id: 3,
				title: 'Zona de Craqueo C₂⁺ y Reformado SMR',
				tag: 'LECHO Ni/α-Al₂O₃',
				cx: 225,
				cy: 190,
				metric: u ? `Conv. CH₄: ${u.conv_CH4_pct.toFixed(1)}% · Kp1 ${u.Kp1.toFixed(0)}` : 'SMR + WGS',
				explanation:
					'En la entrada (600–700 °C) el etano y propano se craquean completamente con vapor a CO y H₂. En la zona media/inferior (700–850 °C) dominan SMR endotérmico y WGS en equilibrio.',
				detail: u && S3 && S4 ? `Expansión molar: ${S3.F_tot.toFixed(0)} → ${S4.F_tot.toFixed(0)} kmol/h (+${((S4.F_tot / S3.F_tot - 1) * 100).toFixed(1)}%).` : ''
			},
			{
				id: 4,
				title: 'Transferencia Radiante de la Caja F-101',
				tag: 'FLUJO DE CALOR',
				cx: 318,
				cy: 215,
				metric: u ? `Q_R101 = +${(u.Q_MJ_h / 3600).toFixed(2)} MW` : '+5.85 MW',
				explanation:
					'A 1000–1200 °C en la caja de fuego, más del 90% del calor hacia los tubos se transfiere por radiación térmica (∝ T⁴), compensando la fuerte endotermicidad del reformado.',
				detail: `Eficiencia radiante actual η_rad = ${(params.eta_rad * 100).toFixed(0)}%.`
			},
			{
				id: 5,
				title: 'Pigtails y Colector de Salida de Syngas (S4)',
				tag: 'SALIDA · SYNGAS CALIENTE',
				cx: 246,
				cy: 324,
				metric: S4 ? `S4: ${S4.T_C.toFixed(0)} °C · H₂ ${(S4.y.H2 * 100).toFixed(1)}% mol` : '850 °C',
				explanation:
					'Tubos flexibles curvos ("colas de cerdo" de Incoloy 800H) absorben ~15 cm de dilatación térmica axial de cada tubo antes de reunir el syngas en un colector revestido de refractario hacia la caldera WHB.',
				detail: S4 ? `Composición salida: ${(S4.y.H2 * 100).toFixed(1)}% H₂ · ${(S4.y.CO * 100).toFixed(1)}% CO · ${(S4.y.CH4 * 100).toFixed(1)}% CH₄.` : ''
			},
			{
				id: 6,
				title: 'Sección Convectiva y Recuperación de Calor',
				tag: 'CHIMENEA · VAPOR',
				cx: 416,
				cy: 248,
				metric: f ? `Q_conv = ${(f.Q_convectiva_MJ_h / 3600).toFixed(2)} MW` : '4.98 MW',
				explanation:
					'Los gases de combustión abandonan la caja radiante a ~1000 °C y pasan por bancos de serpentines para precalentar S1, generar el vapor S2 y sobrecalentar la mezcla S3 hasta 600 °C.',
				detail: f ? `Gases de chimenea: ${(f.n_flue.CO2 + f.n_flue.H2O + f.n_flue.O2 + f.n_flue.N2).toFixed(0)} kmol/h (${sim.kpis.specific_CO2_kg_per_kgH2.toFixed(2)} kg CO₂/kg H₂).` : ''
			}
		];
	});

	let currentSlide = $derived(slides[photoIndex]);
	let currentZone = $derived(zones.find((z) => z.id === activeZoneId) ?? zones[1]);

	// Dynamic glow intensity tied to live T_SMR (700 -> 0.45, 950 -> 1.0)
	let heatIntensity = $derived(Math.max(0.35, Math.min(1, (params.T_SMR - 650) / 300)));
</script>

<!-- Backdrop -->
<div
	role="dialog"
	aria-modal="true"
	aria-label="Explorador visual del Reactor R-101"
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
						Reformador Primario — Vista Real y Funcionamiento
					</h2>
				</div>

				<div class="flex items-center gap-1">
					<button
						type="button"
						onclick={() => (activeView = 'gallery')}
						class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition {activeView ===
						'gallery'
							? 'bg-white text-[var(--bg-shell)]'
							: 'text-[var(--ink-on-shell-muted)] hover:bg-[var(--bg-shell-elevated)] hover:text-white'}"
					>
						<Camera class="h-3.5 w-3.5" />
						Galería Industrial (3)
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
						Corte Interactivo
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
					<!-- Left 8 cols: Large 16:9 Photo Stage + 3-Thumbnail Strip -->
					<div class="flex flex-col gap-3 lg:col-span-8">
						<figure class="relative overflow-hidden border-2 border-[var(--border-strong)] bg-black">
							<img
								src={currentSlide.src}
								alt={currentSlide.alt}
								class="aspect-video w-full object-cover"
							/>
							<div class="absolute left-3 top-3 bg-[var(--bg-shell)]/90 px-2.5 py-1 font-mono text-[11px] font-bold tracking-wider text-white">
								{currentSlide.tag}
							</div>
							<figcaption class="border-t border-[var(--border-strong)] bg-[var(--bg-plate)] px-4 py-2.5">
								<div class="flex flex-wrap items-baseline justify-between gap-2">
									<h3 class="text-sm font-bold text-[var(--ink-primary)]">{currentSlide.title}</h3>
									<span class="text-[10.5px] font-medium text-[var(--ink-muted)]">
										Ilustración técnica fotorrealista · Diseño SMR top-fired
									</span>
								</div>
								<p class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
									{currentSlide.caption}
								</p>
							</figcaption>
						</figure>

						<!-- 3-Thumbnail Selector Strip -->
						<div class="grid grid-cols-3 gap-2.5">
							{#each slides as slide, idx}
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
										<div class="font-mono text-[10px] font-bold text-[var(--heat-ink)]">{slide.tag}</div>
										<div class="truncate text-[11px] font-bold text-[var(--ink-primary)]">{slide.title}</div>
									</div>
								</button>
							{/each}
						</div>
					</div>

					<!-- Right 4 cols: Visual Engineering Specs & Reactions -->
					<div class="flex flex-col gap-3 lg:col-span-4">
						<div class="border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-4">
							<div class="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
								<Flame class="h-4 w-4 text-[var(--heat-ink)]" />
								<h4 class="text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
									Claves de esta vista
								</h4>
							</div>

							<div class="mt-3 space-y-2.5">
								{#each currentSlide.highlights as item}
									<div class="border-l-2 border-[var(--pipe-heat)] bg-[var(--bg-canvas)] px-3 py-2">
										<div class="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
											{item.label}
										</div>
										<div class="num mt-0.5 text-xs font-bold text-[var(--ink-primary)]">
											{item.value}
										</div>
									</div>
								{/each}
							</div>
						</div>

						<!-- Core Reactions inside Tubes -->
						<div class="border border-[var(--border-strong)] bg-[var(--bg-plate)] p-4">
							<h4 class="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
								Química dentro del tubo catalítico
							</h4>
							<div class="space-y-2 text-[var(--ink-primary)]">
								<div class="border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5">
									<div class="text-[10px] font-bold text-[var(--heat-ink)]">SMR · Endotérmica (+206.1 kJ/mol)</div>
									<Katex math={String.raw`\text{CH}_4 + \text{H}_2\text{O} \rightleftharpoons \text{CO} + 3\,\text{H}_2`} displayMode={false} />
								</div>
								<div class="border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5">
									<div class="text-[10px] font-bold text-[var(--cool-ink)]">WGS · Exotérmica (−41.2 kJ/mol)</div>
									<Katex math={String.raw`\text{CO} + \text{H}_2\text{O} \rightleftharpoons \text{CO}_2 + \text{H}_2`} displayMode={false} />
								</div>
								<div class="border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5">
									<div class="text-[10px] font-bold text-[var(--syngas-ink)]">Craqueo C₂⁺ · Irreversible en entrada</div>
									<Katex math={String.raw`\text{C}_n\text{H}_{2n+2} + n\,\text{H}_2\text{O} \rightarrow n\,\text{CO} + (2n+1)\,\text{H}_2`} displayMode={false} />
								</div>
							</div>

							<button
								type="button"
								onclick={() => (activeView = 'cutaway')}
								class="mt-3 flex w-full items-center justify-center gap-1.5 bg-[var(--heat-primary)] px-3 py-2 text-xs font-bold text-white transition hover:bg-[var(--heat-hover)]"
							>
								<Layers class="h-3.5 w-3.5" />
								Explorar corte interno interactivo →
							</button>
						</div>
					</div>
				</div>
			{:else}
				<!-- INTERACTIVE ARCHITECTURAL CUTAWAY OF R-101 -->
				<div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
					<!-- Left 7 cols: Live Interactive SVG Cutaway -->
					<div class="flex flex-col gap-3 lg:col-span-7">
						<div class="border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-3">
							<div class="mb-2 flex items-center justify-between">
								<span class="text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
									Corte axial interactivo · Haz clic en los nodos 1–6
								</span>
								<span class="num text-xs font-bold text-[var(--heat-ink)]">
									T = {params.T_SMR.toFixed(0)} °C · P = {params.P_SMR.toFixed(1)} bar
								</span>
							</div>

							<svg viewBox="0 0 500 400" class="block w-full select-none">
								<defs>
									<!-- Axial tube thermal gradient (600°C -> T_SMR) -->
									<linearGradient id="r101-tube-grad" x1="0" y1="0" x2="0" y2="1">
										<stop offset="0%" stop-color="#f59e0b" stop-opacity={0.55 + heatIntensity * 0.25} />
										<stop offset="45%" stop-color="#ea580c" stop-opacity={0.65 + heatIntensity * 0.3} />
										<stop offset="100%" stop-color="#dc2626" stop-opacity={0.8 + heatIntensity * 0.2} />
									</linearGradient>
									<!-- Firebox radiant background glow -->
									<linearGradient id="r101-firebox-bg" x1="0" y1="0" x2="0" y2="1">
										<stop offset="0%" stop-color="#c23822" stop-opacity={0.14 + heatIntensity * 0.16} />
										<stop offset="50%" stop-color="#ea580c" stop-opacity={0.22 + heatIntensity * 0.22} />
										<stop offset="100%" stop-color="#7c2d12" stop-opacity={0.24 + heatIntensity * 0.18} />
									</linearGradient>
									<!-- Flame gradient -->
									<linearGradient id="r101-flame" x1="0" y1="0" x2="0" y2="1">
										<stop offset="0%" stop-color="#38bdf8" stop-opacity="0.9" />
										<stop offset="45%" stop-color="#fb923c" stop-opacity="0.85" />
										<stop offset="100%" stop-color="#ef4444" stop-opacity="0" />
									</linearGradient>
									<!-- Catalyst pellet hatch pattern -->
									<pattern id="pellet-pattern" width="10" height="10" patternUnits="userSpaceOnUse">
										<circle cx="5" cy="5" r="3.2" fill="none" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1" />
										<circle cx="5" cy="5" r="0.9" fill="#ffffff" fill-opacity="0.55" />
									</pattern>
								</defs>

								<!-- Feed Header S3 (Top) -->
								<rect x="65" y="16" width="270" height="18" rx="2" fill="var(--syngas-soft)" stroke="var(--pipe-amber)" stroke-width="1.8" />
								<text x="200" y="28.5" text-anchor="middle" font-size="10" font-weight="700" fill="var(--syngas-ink)" font-family="JetBrains Mono, monospace">
									S3 ENTRADA · 600 °C · {sim.valid ? sim.streams.S3.F_tot.toFixed(0) : '405'} kmol/h
								</text>

								<!-- Refractory Firebox Shell -->
								<rect x="65" y="74" width="290" height="236" rx="2" fill="url(#r101-firebox-bg)" stroke="var(--border-strong)" stroke-width="2.5" />
								<!-- Refractory Brick Inner Rim -->
								<rect x="73" y="82" width="274" height="220" fill="none" stroke="var(--pipe-heat)" stroke-opacity="0.5" stroke-width="1.2" stroke-dasharray="6,4" />

								<!-- Top-Fired Burners & Flames between tubes -->
								{#each [108, 166, 224, 282, 332] as bx, idx}
									{#if idx < 4}
										<rect x={bx + 20} y="66" width="18" height="14" fill="var(--bg-shell)" stroke="var(--pipe-fuel)" stroke-width="1.2" />
										<polygon
											points="{bx + 23},80 {bx + 35},80 {bx + 29},{135 + heatIntensity * 35}"
											fill="url(#r101-flame)"
										/>
									{/if}
								{/each}

								<!-- 5 Vertical Alloy Catalyst Tubes (HK-40 / HP-Mod) -->
								{#each [100, 158, 216, 274, 324] as tx}
									<!-- Inlet pipe from S3 header -->
									<line x1={tx} y1="34" x2={tx} y2="74" stroke="var(--pipe-amber)" stroke-width="3" />
									<!-- Main Catalyst Tube -->
									<rect x={tx - 11} y="78" width="22" height="226" fill="url(#r101-tube-grad)" stroke="#1a2340" stroke-width="1.6" />
									<!-- Catalyst Rings inside tube -->
									<rect x={tx - 9} y="82" width="18" height="218" fill="url(#pellet-pattern)" />
									<!-- Flexible Outlet Pigtail -->
									<path
										d="M {tx} 304 C {tx} 322, {tx + 12} 322, {tx} 342"
										fill="none"
										stroke="var(--pipe-heat)"
										stroke-width="3"
									/>
								{/each}

								<!-- Axial Temperature Markers inside Firebox -->
								<text x="16" y="102" font-size="9" font-weight="700" fill="var(--syngas-ink)" font-family="JetBrains Mono, monospace">600°C</text>
								<text x="16" y="195" font-size="9" font-weight="700" fill="var(--heat-ink)" font-family="JetBrains Mono, monospace">{Math.round((600 + params.T_SMR) / 2)}°C</text>
								<text x="16" y="294" font-size="9" font-weight="700" fill="var(--heat-ink)" font-family="JetBrains Mono, monospace">{params.T_SMR.toFixed(0)}°C</text>
								<line x1="54" y1="98" x2="54" y2="294" stroke="var(--pipe-heat)" stroke-width="1.5" stroke-dasharray="3,2" />

								<!-- Bottom Syngas S4 Collector Header -->
								<rect x="65" y="342" width="270" height="24" rx="2" fill="var(--heat-soft)" stroke="var(--pipe-heat)" stroke-width="2" />
								<text x="200" y="358" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--heat-ink)" font-family="JetBrains Mono, monospace">
									S4 SYNGAS · {params.T_SMR.toFixed(0)} °C · {sim.valid ? sim.streams.S4.F_tot.toFixed(0) : '559'} kmol/h → WHB
								</text>

								<!-- Convection Section Duct & Flue Gas Stack (Right) -->
								<path
									d="M 355 244 L 388 244 L 388 124 L 462 124 L 462 292 L 355 292 Z"
									fill="var(--bg-plate-subtle)"
									stroke="var(--border-strong)"
									stroke-width="2"
								/>
								<!-- Stack top -->
								<rect x="412" y="40" width="28" height="84" fill="var(--bg-plate-subtle)" stroke="var(--border-strong)" stroke-width="2" />
								<!-- Convection Coils -->
								{#each [152, 178, 204, 230] as cy}
									<line x1="398" y1={cy} x2="452" y2={cy} stroke="var(--pipe-steam)" stroke-width="3" />
								{/each}
								<text x="426" y="314" text-anchor="middle" font-size="9" font-weight="700" fill="var(--ink-secondary)">
									SECCIÓN
								</text>
								<text x="426" y="326" text-anchor="middle" font-size="9" font-weight="700" fill="var(--ink-secondary)">
									CONVECTIVA
								</text>
								<text x="426" y="32" text-anchor="middle" font-size="9" font-weight="700" fill="var(--ink-muted)">
									CHIMENEA
								</text>

								<!-- Clickable Numbered Engineering Hotspots (1-6) -->
								{#each zones as z}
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

						<!-- Live Mini Control Bar to watch R-101 react in real time -->
						<div class="grid grid-cols-1 gap-3 border border-[var(--border-strong)] bg-[var(--bg-plate)] p-3 sm:grid-cols-2">
							<div>
								<div class="flex items-center justify-between text-xs">
									<label for="r101-show-t" class="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
										<SlidersHorizontal class="h-3.5 w-3.5 text-[var(--heat-ink)]" />
										Temperatura salida R-101
									</label>
									<span class="num font-bold text-[var(--heat-ink)]">{params.T_SMR.toFixed(0)} °C</span>
								</div>
								<input
									id="r101-show-t"
									type="range"
									min="700"
									max="950"
									step="5"
									value={params.T_SMR}
									oninput={(e) => onUpdateParam('T_SMR', Number(e.currentTarget.value))}
									class="synoptic-range mt-1.5"
									style="--range-accent: var(--pipe-heat)"
								/>
							</div>
							<div>
								<div class="flex items-center justify-between text-xs">
									<label for="r101-show-p" class="font-semibold text-[var(--ink-primary)]">
										Presión R-101
									</label>
									<span class="num font-bold text-[var(--cool-ink)]">{params.P_SMR.toFixed(1)} bar</span>
								</div>
								<input
									id="r101-show-p"
									type="range"
									min="15"
									max="40"
									step="0.5"
									value={params.P_SMR}
									oninput={(e) => onUpdateParam('P_SMR', Number(e.currentTarget.value))}
									class="synoptic-range mt-1.5"
									style="--range-accent: var(--pipe-cobalt)"
								/>
							</div>
						</div>
					</div>

					<!-- Right 5 cols: Active Zone Detail + 6-Zone Step Navigator -->
					<div class="flex flex-col gap-3 lg:col-span-5">
						<div class="border-2 border-[var(--pipe-heat)] bg-[var(--bg-plate)] p-4">
							<div class="flex items-center justify-between gap-2">
								<span class="bg-[var(--heat-primary)] px-2 py-0.5 font-mono text-[10.5px] font-extrabold text-white">
									ZONA {currentZone.id} · {currentZone.tag}
								</span>
								<span class="num text-xs font-bold text-[var(--heat-ink)]">{currentZone.metric}</span>
							</div>
							<h3 class="mt-2.5 text-base font-bold text-[var(--ink-primary)]">
								{currentZone.title}
							</h3>
							<p class="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
								{currentZone.explanation}
							</p>
							{#if currentZone.detail}
								<div class="num mt-3 border-l-2 border-[var(--pipe-h2)] bg-[var(--bg-canvas)] px-3 py-2 text-[11px] font-semibold text-[var(--ink-primary)]">
									{currentZone.detail}
								</div>
							{/if}
						</div>

						<!-- 6-Zone Index List -->
						<div class="divide-y divide-[var(--border-subtle)] border border-[var(--border-strong)] bg-[var(--bg-plate)]">
							{#each zones as z}
								<button
									type="button"
									onclick={() => (activeZoneId = z.id)}
									class="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition {activeZoneId ===
									z.id
										? 'bg-[var(--heat-soft)]'
										: 'hover:bg-[var(--bg-plate-subtle)]'}"
								>
									<div class="flex items-center gap-2.5 min-w-0">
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
									<span class="num shrink-0 text-[10.5px] font-semibold text-[var(--ink-muted)]">
										{z.metric.split('·')[0]}
									</span>
								</button>
							{/each}
						</div>
					</div>
				</div>
			{/if}
		</div>
	</div>
</div>
