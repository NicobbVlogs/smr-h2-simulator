<script lang="ts">
	import { Activity, BarChart3, Flame, RotateCcw, TrendingUp, X } from 'lucide-svelte';
	import { computeH2ProductionSweeps } from '$lib/sim/engine';
	import type {
		H2ProductionSweep,
		H2SweepParamKey,
		H2SweepPoint,
		PlantParams,
		SimulationResult
	} from '$lib/sim/types';
	import SensitivityCharts from './SensitivityCharts.svelte';
	import TornadoPdpCharts from './TornadoPdpCharts.svelte';

	let {
		sim,
		params,
		onUpdateParam,
		onResetParams,
		onClose
	}: {
		sim: SimulationResult;
		params: PlantParams;
		onUpdateParam: <K extends keyof PlantParams>(key: K, value: PlantParams[K]) => void;
		onResetParams: () => void;
		onClose: () => void;
	} = $props();

	let viewMode = $state<'all' | 'global' | 'h2' | 'r101'>('all');
	let hoverMap = $state<Partial<Record<H2SweepParamKey, number>>>({});

	let h2Sweeps = $derived(sim.valid ? computeH2ProductionSweeps(params) : []);

	const W = 420;
	const H = 215;
	const PAD = { left: 46, right: 44, top: 24, bottom: 34 };
	const IW = W - PAD.left - PAD.right;
	const IH = H - PAD.top - PAD.bottom;

	function getSecondaryValue(pt: H2SweepPoint, metric: H2ProductionSweep['secondaryMetric']): number {
		switch (metric) {
			case 'eta':
				return pt.eta_LHV_pct;
			case 'Q_horno':
				return pt.Q_horno_MW;
			case 'F_S10':
				return pt.F_S10_kmol_h;
			case 'CO2':
				return pt.specific_CO2;
		}
	}

	function computeBounds(vals: number[]): { lo: number; hi: number } {
		const rawMin = Math.min(...vals);
		const rawMax = Math.max(...vals);
		const span = rawMax - rawMin;
		if (span < 1e-6) {
			const pad = Math.max(1, Math.abs(rawMax) * 0.15);
			return { lo: Math.max(0, rawMin - pad), hi: rawMax + pad };
		}
		const pad = span * 0.12;
		return { lo: Math.max(0, rawMin - pad), hi: rawMax + pad };
	}

	function scaleX(val: number, min: number, max: number): number {
		return PAD.left + ((val - min) / (max - min)) * IW;
	}

	function scaleY(val: number, lo: number, hi: number): number {
		return PAD.top + IH - ((val - lo) / (hi - lo)) * IH;
	}

	function makeLinePath(
		pts: H2SweepPoint[],
		minX: number,
		maxX: number,
		yGetter: (p: H2SweepPoint) => number,
		loY: number,
		hiY: number
	): string {
		return pts
			.map(
				(pt, i) =>
					`${i === 0 ? 'M' : 'L'} ${scaleX(pt.x, minX, maxX).toFixed(1)} ${scaleY(yGetter(pt), loY, hiY).toFixed(1)}`
			)
			.join(' ');
	}

	function makeAreaPath(
		pts: H2SweepPoint[],
		minX: number,
		maxX: number,
		yGetter: (p: H2SweepPoint) => number,
		loY: number,
		hiY: number
	): string {
		if (pts.length === 0) return '';
		const line = makeLinePath(pts, minX, maxX, yGetter, loY, hiY);
		const xEnd = scaleX(pts[pts.length - 1].x, minX, maxX).toFixed(1);
		const xStart = scaleX(pts[0].x, minX, maxX).toFixed(1);
		const yBase = (PAD.top + IH).toFixed(1);
		return `${line} L ${xEnd} ${yBase} L ${xStart} ${yBase} Z`;
	}

	function fmtParamVal(sweep: H2ProductionSweep, rawVal: number): string {
		const scaled = rawVal * sweep.displayScale;
		return `${scaled.toFixed(sweep.decimals)}${sweep.unit ? ` ${sweep.unit}` : ''}`;
	}

	function handlePointerMove(e: MouseEvent, sweep: H2ProductionSweep) {
		const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
		const svgX = ((e.clientX - box.left) / box.width) * W;
		const frac = (svgX - PAD.left) / IW;
		if (frac < 0 || frac > 1) {
			hoverMap = { ...hoverMap, [sweep.key]: undefined };
			return;
		}
		const targetX = sweep.min + frac * (sweep.max - sweep.min);
		let bestIdx = 0;
		let bestDist = Infinity;
		for (let i = 0; i < sweep.points.length; i++) {
			const d = Math.abs(sweep.points[i].x - targetX);
			if (d < bestDist) {
				bestDist = d;
				bestIdx = i;
			}
		}
		hoverMap = { ...hoverMap, [sweep.key]: bestIdx };
	}

	function handleSelectPoint(sweep: H2ProductionSweep) {
		const idx = hoverMap[sweep.key];
		if (idx === undefined) return;
		const pt = sweep.points[idx];
		if (!pt) return;
		const rounded = Number(pt.x.toFixed(3));
		onUpdateParam(sweep.key, rounded);
	}
</script>

<!-- Backdrop -->
<div
	role="dialog"
	aria-modal="true"
	aria-label="Curvas de conversión R-101 y producción de hidrógeno"
	tabindex="-1"
	class="fixed inset-0 z-40 flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 sm:p-5"
	onclick={(e) => e.target === e.currentTarget && onClose()}
	onkeydown={(e) => e.key === 'Escape' && onClose()}
>
	<div
		class="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden border-2 border-[var(--border-strong)] bg-[var(--bg-plate)]"
		style="box-shadow: var(--shadow-modal);"
	>
		<!-- Architectural Header -->
		<div class="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--border-strong)] bg-[var(--bg-shell)] px-4 py-2.5 text-white">
			<div class="flex flex-wrap items-center gap-2.5">
				<div class="flex items-center gap-2">
					<span class="inline-flex h-6 items-center bg-[var(--h2-primary)] px-2 font-mono text-[11px] font-extrabold tracking-wider text-white">
						CURVAS
					</span>
					<h2 class="text-sm font-bold uppercase tracking-wider text-white">
						Curvas H₂ y R-101
					</h2>
				</div>

				<div class="hidden items-center gap-1 md:flex">
					{#each [
						{ id: 'all' as const, label: 'Vista completa', icon: Activity },
						{ id: 'global' as const, label: 'Tornado y PDP', icon: BarChart3 },
						{ id: 'h2' as const, label: '6 Variables H₂', icon: TrendingUp },
						{ id: 'r101' as const, label: 'R-101 (T y P)', icon: Flame }
					] as item}
						{@const Icon = item.icon}
						<button
							type="button"
							onclick={() => (viewMode = item.id)}
							class="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold transition {viewMode ===
							item.id
								? 'bg-white text-[var(--bg-shell)]'
								: 'text-[var(--ink-on-shell-muted)] hover:bg-[var(--bg-shell-elevated)] hover:text-white'}"
						>
							<Icon class="h-3.5 w-3.5" />
							{item.label}
						</button>
					{/each}
				</div>
			</div>

			<div class="flex items-center gap-2">
				<button
					type="button"
					onclick={onResetParams}
					class="inline-flex items-center gap-1.5 border border-[var(--bg-shell-border)] bg-[var(--bg-shell-elevated)] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:border-white/70"
					title="Restablecer caso nominal"
				>
					<RotateCcw class="h-3.5 w-3.5" />
					<span class="hidden sm:inline">Nominal</span>
				</button>

				<button
					type="button"
					onclick={onClose}
					class="p-1.5 text-[var(--ink-on-shell-muted)] transition hover:bg-[var(--bg-shell-elevated)] hover:text-white"
					title="Cerrar (Esc)"
					aria-label="Cerrar ventana de curvas"
				>
					<X class="h-4 w-4" />
				</button>
			</div>
		</div>

		<!-- Mobile Filter Bar -->
		<div class="flex gap-1 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-plate-subtle)] px-4 py-2 md:hidden">
			{#each [
				{ id: 'all' as const, label: 'Vista completa' },
				{ id: 'global' as const, label: 'Tornado y PDP' },
				{ id: 'h2' as const, label: '6 Variables H₂' },
				{ id: 'r101' as const, label: 'R-101 (T y P)' }
			] as item}
				<button
					type="button"
					onclick={() => (viewMode = item.id)}
					class="shrink-0 px-3 py-1.5 text-xs font-semibold {viewMode === item.id
						? 'bg-[var(--bg-shell)] text-white'
						: 'text-[var(--ink-secondary)]'}"
				>
					{item.label}
				</button>
			{/each}
		</div>

		<!-- Body -->
		<div class="synoptic-scroll flex-1 space-y-6 overflow-y-auto bg-[var(--bg-canvas)] p-5">
			{#if !sim.valid}
				<div class="border-2 border-[var(--heat-primary)] bg-[var(--heat-soft)] p-4 text-sm font-medium text-[var(--heat-ink)]">
					{sim.error}
				</div>
			{:else}
				<!-- SECTION 1 (HERO FIRST): Global Tornado + Partial Dependence Plot -->
				{#if viewMode === 'all' || viewMode === 'global'}
					<section aria-label="Sensibilidad global: diagrama de tornado y dependencia parcial">
						<div class="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
							<div>
								<h3 class="text-sm font-bold uppercase tracking-wider text-[var(--ink-primary)]">
									1. Sensibilidad Global (6 Variables) — Tornado y Dependencia Parcial (PDP)
								</h3>
								<p class="mt-0.5 text-xs text-[var(--ink-muted)]">
									Ranking unificado de impacto sobre la planta y efecto marginal promedio sobre 14 escenarios operativos
								</p>
							</div>
							<span class="num border border-[var(--border-medium)] bg-[var(--bg-plate)] px-2.5 py-0.5 text-xs font-bold text-[var(--h2-ink)]">
								Caso actual: H₂ {sim.kpis.H2_kmol_h.toFixed(1)} kmol/h · η_LHV {sim.kpis.eta_global_LHV_pct.toFixed(1)}%
							</span>
						</div>

						<TornadoPdpCharts
							{sim}
							{params}
							expanded={viewMode === 'global'}
							{onUpdateParam}
						/>
					</section>
				{/if}

				<!-- SECTION 2: Specific Plant-Wide H2 Production Curves (6 Independent Variables) -->
				{#if viewMode === 'all' || viewMode === 'h2'}
					<section aria-label="Producción de hidrógeno frente a variables independientes">
						<div class="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
							<div>
								<h3 class="text-sm font-bold uppercase tracking-wider text-[var(--ink-primary)]">
									2. Curvas Específicas de Producción de Hidrógeno (6 Variables)
								</h3>
								<p class="mt-0.5 text-xs text-[var(--ink-muted)]">
									Barrido completo de los 7 equipos · Línea sólida verde = H₂ [kmol/h] · Línea punteada = variable acoplada · Clic para aplicar
								</p>
							</div>
							<div class="flex items-center gap-4 text-xs font-semibold">
								<span class="inline-flex items-center gap-1.5 text-[var(--h2-ink)]">
									<span class="h-0.5 w-4 bg-[var(--pipe-h2)]"></span> H₂ [kmol/h]
								</span>
								<span class="inline-flex items-center gap-1.5 text-[var(--heat-ink)]">
									<span class="h-0.5 w-4 border-t-2 border-dashed border-[var(--pipe-heat)]"></span> Compromiso térmico / CO₂
								</span>
							</div>
						</div>

						<div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
							{#each h2Sweeps as sweep}
								{@const h2Vals = sweep.points.map((p) => p.H2_kmol_h)}
								{@const secVals = sweep.points.map((p) => getSecondaryValue(p, sweep.secondaryMetric))}
								{@const yLeft = computeBounds(h2Vals)}
								{@const yRight = computeBounds(secVals)}
								{@const currClamped = Math.max(sweep.min, Math.min(sweep.max, sweep.currentVal))}
								{@const currX = scaleX(currClamped, sweep.min, sweep.max)}
								{@const hIdx = hoverMap[sweep.key]}
								{@const hovered = hIdx !== undefined ? sweep.points[hIdx] : null}
								{@const yTicks = [0, 0.25, 0.5, 0.75, 1]}
								{@const xTicks = [0, 0.25, 0.5, 0.75, 1]}

								<div class="flex flex-col border border-[var(--border-strong)] bg-[var(--bg-plate)] p-3">
									<div class="mb-1.5 flex items-center justify-between gap-2">
										<h4 class="text-xs font-bold text-[var(--ink-primary)]">{sweep.title}</h4>
										<span class="num bg-[var(--bg-plate-subtle)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--h2-ink)]">
											{fmtParamVal(sweep, sweep.currentVal)}
										</span>
									</div>

									<div
										role="button"
										tabindex="0"
										aria-label="Gráfica de producción de H₂ respecto a {sweep.title}"
										class="cursor-crosshair select-none focus:outline-none"
										onmousemove={(e) => handlePointerMove(e, sweep)}
										onmouseleave={() => (hoverMap = { ...hoverMap, [sweep.key]: undefined })}
										onclick={() => handleSelectPoint(sweep)}
										onkeydown={(e) => {
											if (e.key === 'Enter') handleSelectPoint(sweep);
										}}
									>
										<svg viewBox="0 0 {W} {H}" class="block w-full">
											<!-- Horizontal Grid & Dual Y Labels -->
											{#each yTicks as f}
												{@const py = PAD.top + IH * (1 - f)}
												{@const lv = yLeft.lo + (yLeft.hi - yLeft.lo) * f}
												{@const rv = yRight.lo + (yRight.hi - yRight.lo) * f}
												<line
													x1={PAD.left}
													y1={py}
													x2={W - PAD.right}
													y2={py}
													stroke="var(--border-subtle)"
													stroke-width="1"
												/>
												<text
													x={PAD.left - 5}
													y={py + 3}
													text-anchor="end"
													font-size="8.5"
													fill="var(--h2-ink)"
													font-family="JetBrains Mono, monospace"
												>
													{lv >= 100 ? lv.toFixed(0) : lv.toFixed(1)}
												</text>
												<text
													x={W - PAD.right + 5}
													y={py + 3}
													text-anchor="start"
													font-size="8.5"
													fill="var(--heat-ink)"
													font-family="JetBrains Mono, monospace"
												>
													{rv >= 100 ? rv.toFixed(0) : rv.toFixed(1)}
												</text>
											{/each}

											<!-- X Ticks -->
											{#each xTicks as f}
												{@const xv = sweep.min + (sweep.max - sweep.min) * f}
												{@const px = scaleX(xv, sweep.min, sweep.max)}
												<text
													x={px}
													y={H - PAD.bottom + 13}
													text-anchor="middle"
													font-size="8.5"
													fill="var(--ink-muted)"
													font-family="JetBrains Mono, monospace"
												>
													{(xv * sweep.displayScale).toFixed(sweep.decimals)}
												</text>
											{/each}

											<!-- Axes -->
											<line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={H - PAD.bottom} stroke="var(--border-strong)" stroke-width="1.2" />
											<line x1={W - PAD.right} y1={PAD.top} x2={W - PAD.right} y2={H - PAD.bottom} stroke="var(--border-strong)" stroke-width="1.2" />
											<line x1={PAD.left} y1={H - PAD.bottom} x2={W - PAD.right} y2={H - PAD.bottom} stroke="var(--border-strong)" stroke-width="1.2" />

											<!-- Axis captions -->
											<text x={PAD.left} y={PAD.top - 8} font-size="8" font-weight="700" fill="var(--h2-ink)">
												H₂ [kmol/h]
											</text>
											<text x={W - PAD.right} y={PAD.top - 8} text-anchor="end" font-size="8" font-weight="700" fill="var(--heat-ink)">
												{sweep.secondaryLabel} [{sweep.secondaryUnit}]
											</text>
											<text x={W / 2} y={H - 5} text-anchor="middle" font-size="9" font-weight="600" fill="var(--ink-secondary)">
												{sweep.axisLabel}
											</text>

											<!-- Subtle Area Fill under H2 curve -->
											<path
												d={makeAreaPath(sweep.points, sweep.min, sweep.max, (p) => p.H2_kmol_h, yLeft.lo, yLeft.hi)}
												fill="var(--pipe-h2)"
												fill-opacity="0.11"
											/>

											<!-- H2 Curve (Primary Emerald) -->
											<path
												d={makeLinePath(sweep.points, sweep.min, sweep.max, (p) => p.H2_kmol_h, yLeft.lo, yLeft.hi)}
												fill="none"
												stroke="var(--pipe-h2)"
												stroke-width="2.5"
											/>

											<!-- Secondary Coupled Metric Curve (Dashed Vermilion) -->
											<path
												d={makeLinePath(
													sweep.points,
													sweep.min,
													sweep.max,
													(p) => getSecondaryValue(p, sweep.secondaryMetric),
													yRight.lo,
													yRight.hi
												)}
												fill="none"
												stroke="var(--pipe-heat)"
												stroke-width="2"
												stroke-dasharray="5,3"
											/>

											<!-- Current Plant Operating Marker -->
											<line
												x1={currX}
												y1={PAD.top}
												x2={currX}
												y2={H - PAD.bottom}
												stroke="var(--ink-primary)"
												stroke-width="1.5"
												stroke-dasharray="3,2"
											/>
											<circle
												cx={currX}
												cy={scaleY(sim.kpis.H2_kmol_h, yLeft.lo, yLeft.hi)}
												r="4"
												fill="var(--pipe-h2)"
												stroke="var(--bg-plate)"
												stroke-width="1.5"
											/>

											<!-- Hover Crosshair -->
											{#if hovered}
												{@const hx = scaleX(hovered.x, sweep.min, sweep.max)}
												<line x1={hx} y1={PAD.top} x2={hx} y2={H - PAD.bottom} stroke="var(--border-medium)" stroke-width="1" />
												<circle
													cx={hx}
													cy={scaleY(hovered.H2_kmol_h, yLeft.lo, yLeft.hi)}
													r="3.8"
													fill="var(--pipe-h2)"
												/>
												<circle
													cx={hx}
													cy={scaleY(getSecondaryValue(hovered, sweep.secondaryMetric), yRight.lo, yRight.hi)}
													r="3.2"
													fill="var(--pipe-heat)"
												/>
											{/if}
										</svg>
									</div>

									<!-- Live Hover or Current Readout Strip -->
									{#if hovered}
										<div class="num mt-1 flex flex-wrap items-center justify-between gap-1 bg-[var(--bg-canvas)] px-2 py-1 text-[10px] text-[var(--ink-secondary)]">
											<strong class="text-[var(--ink-primary)]">{fmtParamVal(sweep, hovered.x)}</strong>
											<span class="font-bold text-[var(--h2-ink)]">
												H₂ {hovered.H2_kmol_h.toFixed(1)} ({hovered.H2_tpd.toFixed(1)} t/d)
											</span>
											<span class="font-semibold text-[var(--heat-ink)]">
												{sweep.secondaryLabel}: {getSecondaryValue(hovered, sweep.secondaryMetric).toFixed(1)}{sweep.secondaryUnit}
											</span>
										</div>
									{:else}
										<p class="mt-1.5 border-t border-[var(--border-subtle)] pt-1.5 text-[11px] leading-snug text-[var(--ink-muted)]">
											{sweep.insight}
										</p>
									{/if}
								</div>
							{/each}
						</div>
					</section>
				{/if}

				<!-- SECTION 3: Specific R-101 Conversions vs Temperature & Pressure -->
				{#if viewMode === 'all' || viewMode === 'r101'}
					<section aria-label="Comportamiento de conversiones en R-101">
						<div class="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
							<div>
								<h3 class="text-sm font-bold uppercase tracking-wider text-[var(--ink-primary)]">
									3. Comportamiento de Conversiones y Composición en R-101 (T y P)
								</h3>
								<p class="mt-0.5 text-xs text-[var(--ink-muted)]">
									Equilibrio acoplado SMR + WGS · Haz clic en cualquier punto para fijar T o P en la planta
								</p>
							</div>
							<span class="num border border-[var(--border-medium)] bg-[var(--bg-plate)] px-2.5 py-0.5 text-xs font-bold text-[var(--heat-ink)]">
								Punto actual: {params.T_SMR.toFixed(0)} °C · {params.P_SMR.toFixed(1)} bar · CH₄ {sim.kpis.conv_CH4_SMR_pct.toFixed(1)}%
							</span>
						</div>

						<SensitivityCharts
							{sim}
							{params}
							onSelectT={(t) => onUpdateParam('T_SMR', t)}
							onSelectP={(p) => onUpdateParam('P_SMR', p)}
						/>
					</section>
				{/if}
			{/if}
		</div>
	</div>
</div>
