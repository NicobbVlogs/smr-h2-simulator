<script lang="ts">
	import { computeH2PartialDependence, computeH2Tornado } from '$lib/sim/engine';
	import type {
		H2SweepParamKey,
		PdpVariableSeries,
		PlantParams,
		SimulationResult,
		TornadoBarItem,
		TornadoMetric,
		TornadoRangeMode
	} from '$lib/sim/types';

	let {
		sim,
		params,
		expanded = false,
		onUpdateParam
	}: {
		sim: SimulationResult;
		params: PlantParams;
		expanded?: boolean;
		onUpdateParam: <K extends keyof PlantParams>(key: K, value: PlantParams[K]) => void;
	} = $props();

	let metric = $state<TornadoMetric>('H2_kmol_h');
	let tornadoMode = $state<TornadoRangeMode>('pct15');
	let pdpFocus = $state<'all' | H2SweepParamKey>('all');
	let hoveredTornado = $state<H2SweepParamKey | null>(null);
	let hoverPdpIdx = $state<number | null>(null);

	let tornadoItems = $derived(
		sim.valid ? computeH2Tornado(params, tornadoMode, metric) : []
	);

	let pdpSeries = $derived(
		sim.valid ? computeH2PartialDependence(params, metric, 15, 14) : []
	);

	let activePdp = $derived<PdpVariableSeries | null>(
		pdpFocus === 'all' ? null : (pdpSeries.find((s) => s.key === pdpFocus) ?? null)
	);

	let unitLabel = $derived(metric === 'H2_kmol_h' ? 'kmol/h' : '%');
	let deltaUnitLabel = $derived(metric === 'H2_kmol_h' ? 'kmol/h' : 'pp');
	let metricShort = $derived(metric === 'H2_kmol_h' ? 'H₂' : 'η_LHV');

	function fmtSigned(val: number, decimals = 1): string {
		if (Math.abs(val) < 0.05) return '0.0';
		return val > 0 ? `+${val.toFixed(decimals)}` : `−${Math.abs(val).toFixed(decimals)}`;
	}

	function fmtNum(val: number, decimals = 1): string {
		return val < 0 ? `−${Math.abs(val).toFixed(decimals)}` : val.toFixed(decimals);
	}

	function fmtParam(raw: number, scale: number, decimals: number, unit: string): string {
		const v = raw * scale;
		return `${v.toFixed(decimals)}${unit ? ` ${unit}` : ''}`;
	}

	// ---- TORNADO GEOMETRY ----
	const TW = 580;
	const TH = 330;
	const TPAD = { left: 174, right: 64, top: 38, bottom: 32 };
	const TIW = TW - TPAD.left - TPAD.right;
	const TIH = TH - TPAD.top - TPAD.bottom;

	let tornadoBounds = $derived.by(() => {
		if (tornadoItems.length === 0) return { minD: -10, maxD: 10 };
		let minD = 0;
		let maxD = 0;
		for (const it of tornadoItems) {
			minD = Math.min(minD, it.deltaLow, it.deltaHigh);
			maxD = Math.max(maxD, it.deltaLow, it.deltaHigh);
		}
		const maxAbs = Math.max(Math.abs(minD), Math.abs(maxD), 1);
		const padL = minD < 0 ? Math.max(Math.abs(minD) * 1.24, maxAbs * 0.28) : maxAbs * 0.22;
		const padR = maxD > 0 ? Math.max(maxD * 1.24, maxAbs * 0.28) : maxAbs * 0.22;
		return { minD: -padL, maxD: padR };
	});

	function txScale(delta: number): number {
		const { minD, maxD } = tornadoBounds;
		return TPAD.left + ((delta - minD) / (maxD - minD)) * TIW;
	}

	let zeroX = $derived(txScale(0));
	let tornadoRowH = $derived(TIH / Math.max(tornadoItems.length, 1));
	let tornadoBarH = $derived(Math.min(26, tornadoRowH * 0.56));
	let tornadoTicks = $derived([
		tornadoBounds.minD,
		tornadoBounds.minD / 2,
		0,
		tornadoBounds.maxD / 2,
		tornadoBounds.maxD
	]);

	let hoveredTornadoItem = $derived<TornadoBarItem | null>(
		hoveredTornado ? (tornadoItems.find((t) => t.key === hoveredTornado) ?? null) : null
	);

	// ---- PDP GEOMETRY ----
	const PW = 580;
	const PH = 330;
	const PPAD = { left: 56, right: 26, top: 28, bottom: 42 };
	const PIW = PW - PPAD.left - PPAD.right;
	const PIH = PH - PPAD.top - PPAD.bottom;

	let pdpAllBounds = $derived.by(() => {
		let lo = -1;
		let hi = 1;
		for (const s of pdpSeries) {
			for (const p of s.points) {
				if (p.pdpCentered < lo) lo = p.pdpCentered;
				if (p.pdpCentered > hi) hi = p.pdpCentered;
			}
		}
		const pad = Math.max(2, (hi - lo) * 0.14);
		return { lo: lo - pad, hi: hi + pad };
	});

	let pdpSingleBounds = $derived.by(() => {
		if (!activePdp) return { lo: 0, hi: 100 };
		let lo = Infinity;
		let hi = -Infinity;
		for (const p of activePdp.points) {
			lo = Math.min(lo, p.iceMin, p.pdpMean, p.currentCurveVal);
			hi = Math.max(hi, p.iceMax, p.pdpMean, p.currentCurveVal);
		}
		const span = Math.max(hi - lo, 1);
		const pad = span * 0.12;
		return { lo: Math.max(0, lo - pad), hi: hi + pad };
	});

	function pxFromU(u: number): number {
		return PPAD.left + u * PIW;
	}

	function pyFromVal(val: number, lo: number, hi: number): number {
		return PPAD.top + PIH - ((val - lo) / (hi - lo)) * PIH;
	}

	function makePath(coords: [number, number][]): string {
		return coords
			.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
			.join(' ');
	}

	function makeBandPath(series: PdpVariableSeries, lo: number, hi: number): string {
		if (series.points.length === 0) return '';
		const top = series.points.map(
			(p, i) => `${i === 0 ? 'M' : 'L'} ${pxFromU(p.u).toFixed(1)} ${pyFromVal(p.iceMax, lo, hi).toFixed(1)}`
		);
		const bot = [...series.points]
			.reverse()
			.map((p) => `L ${pxFromU(p.u).toFixed(1)} ${pyFromVal(p.iceMin, lo, hi).toFixed(1)}`);
		return `${top.join(' ')} ${bot.join(' ')} Z`;
	}

	function handlePdpMove(e: MouseEvent) {
		const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
		const svgX = ((e.clientX - box.left) / box.width) * PW;
		const u = (svgX - PPAD.left) / PIW;
		if (u < 0 || u > 1) {
			hoverPdpIdx = null;
			return;
		}
		const n = pdpSeries[0]?.points.length ?? 15;
		hoverPdpIdx = Math.max(0, Math.min(n - 1, Math.round(u * (n - 1))));
	}

	function handlePdpClick() {
		if (!activePdp || hoverPdpIdx === null) return;
		const pt = activePdp.points[hoverPdpIdx];
		if (!pt) return;
		onUpdateParam(activePdp.key, Number(pt.x.toFixed(3)));
	}
</script>

<div class="space-y-4">
	<!-- Unified Controls Header for Global Sensitivity -->
	<div class="flex flex-wrap items-center justify-between gap-3 border border-[var(--border-strong)] bg-[var(--bg-plate)] px-4 py-2.5">
		<div class="flex flex-wrap items-center gap-3">
			<span class="text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
				Variable objetivo:
			</span>
			<div class="inline-flex border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
				<button
					type="button"
					onclick={() => (metric = 'H2_kmol_h')}
					class="px-3 py-1 text-xs font-bold transition {metric === 'H2_kmol_h'
						? 'bg-[var(--h2-primary)] text-white'
						: 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'}"
				>
					Producción H₂ [kmol/h]
				</button>
				<button
					type="button"
					onclick={() => (metric = 'eta_LHV_pct')}
					class="px-3 py-1 text-xs font-bold transition {metric === 'eta_LHV_pct'
						? 'bg-[var(--cool-primary)] text-white'
						: 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'}"
				>
					Eficiencia η_LHV [%]
				</button>
			</div>
		</div>

		<div class="flex flex-wrap items-center gap-2 text-xs">
			<span class="font-bold text-[var(--ink-muted)]">Perturbación Tornado:</span>
			<div class="inline-flex border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
				<button
					type="button"
					onclick={() => (tornadoMode = 'pct15')}
					class="px-2.5 py-1 text-xs font-bold transition {tornadoMode === 'pct15'
						? 'bg-[var(--bg-shell)] text-white'
						: 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'}"
				>
					±15 % (Comparable)
				</button>
				<button
					type="button"
					onclick={() => (tornadoMode = 'full')}
					class="px-2.5 py-1 text-xs font-bold transition {tornadoMode === 'full'
						? 'bg-[var(--bg-shell)] text-white'
						: 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'}"
				>
					Rango operativo
				</button>
			</div>
		</div>
	</div>

	<!-- Two Large Hero Charts Side-by-Side (or Stacked Extra-Large when focused) -->
	<div class="grid grid-cols-1 gap-4 {expanded ? 'xl:grid-cols-2' : 'lg:grid-cols-2'}">
		<!-- HERO 1: DIAGRAMA DE TORNADO (6 VARIABLES) -->
		<article class="flex flex-col border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-4">
			<div class="mb-2 flex flex-wrap items-start justify-between gap-2">
				<div>
					<h4 class="text-sm font-bold text-[var(--ink-primary)]">
						Diagrama de Tornado — Impacto de las 6 Variables
					</h4>
					<p class="mt-0.5 text-[11px] text-[var(--ink-muted)]">
						Ordenado de mayor a menor sensibilidad · Clic en una barra para aislarla en el PDP →
					</p>
				</div>
				<div class="flex items-center gap-3 text-[11px] font-bold">
					<span class="inline-flex items-center gap-1.5 text-[var(--cool-ink)]">
						<span class="h-2.5 w-2.5 bg-[var(--pipe-cobalt)]"></span> Valor bajo (−)
					</span>
					<span class="inline-flex items-center gap-1.5 text-[var(--h2-ink)]">
						<span class="h-2.5 w-2.5 bg-[var(--pipe-h2)]"></span> Valor alto (+)
					</span>
				</div>
			</div>

			<div class="select-none">
				<svg viewBox="0 0 {TW} {TH}" class="block w-full">
					<!-- Vertical Gridlines & X-Axis Delta Ticks -->
					{#each tornadoTicks as dv}
						{@const px = txScale(dv)}
						<line
							x1={px}
							y1={TPAD.top}
							x2={px}
							y2={TH - TPAD.bottom}
							stroke={Math.abs(dv) < 1e-6 ? 'var(--ink-primary)' : 'var(--border-subtle)'}
							stroke-width={Math.abs(dv) < 1e-6 ? '1.6' : '1'}
							stroke-dasharray={Math.abs(dv) < 1e-6 ? '4,3' : undefined}
						/>
						<text
							x={px}
							y={TH - TPAD.bottom + 14}
							text-anchor="middle"
							font-size="9"
							font-weight={Math.abs(dv) < 1e-6 ? '800' : '600'}
							fill={Math.abs(dv) < 1e-6 ? 'var(--ink-primary)' : 'var(--ink-muted)'}
							font-family="JetBrains Mono, monospace"
						>
							{Math.abs(dv) < 1e-6 ? 'Base' : fmtSigned(dv, 0)}
						</text>
					{/each}

					<!-- Base Case Callout at Top of Zero Line -->
					{#if tornadoItems[0]}
						<rect
							x={Math.max(TPAD.left, Math.min(TW - TPAD.right - 116, zeroX - 58))}
							y="8"
							width="116"
							height="20"
							rx="2"
							fill="var(--bg-shell)"
						/>
						<text
							x={Math.max(TPAD.left + 58, Math.min(TW - TPAD.right - 58, zeroX))}
							y="21"
							text-anchor="middle"
							font-size="9.5"
							font-weight="800"
							fill="#ffffff"
							font-family="JetBrains Mono, monospace"
						>
							Base: {tornadoItems[0].yBase.toFixed(1)} {unitLabel}
						</text>
					{/if}

					<!-- Horizontal Axis Line & Caption -->
					<line
						x1={TPAD.left}
						y1={TH - TPAD.bottom}
						x2={TW - TPAD.right}
						y2={TH - TPAD.bottom}
						stroke="var(--border-strong)"
						stroke-width="1.2"
					/>
					<text
						x={TPAD.left + TIW / 2}
						y={TH - 4}
						text-anchor="middle"
						font-size="9.5"
						font-weight="700"
						fill="var(--ink-secondary)"
					>
						Variación Δ{metricShort} respecto al caso actual [{deltaUnitLabel}]
					</text>

					<!-- 6 Tornado Bars -->
					{#each tornadoItems as item, idx}
						{@const cy = TPAD.top + tornadoRowH * (idx + 0.5)}
						{@const isHov = hoveredTornado === item.key}
						{@const isFocused = pdpFocus === item.key}
						{@const xLowEnd = txScale(item.deltaLow)}
						{@const xHighEnd = txScale(item.deltaHigh)}
						{@const lowLeft = Math.min(zeroX, xLowEnd)}
						{@const lowW = Math.abs(xLowEnd - zeroX)}
						{@const highLeft = Math.min(zeroX, xHighEnd)}
						{@const highW = Math.abs(xHighEnd - zeroX)}

						<g
							role="button"
							tabindex="0"
							class="cursor-pointer focus:outline-none"
							onmouseenter={() => (hoveredTornado = item.key)}
							onmouseleave={() => (hoveredTornado = null)}
							onclick={() => (pdpFocus = pdpFocus === item.key ? 'all' : item.key)}
							onkeydown={(e) => {
								if (e.key === 'Enter') pdpFocus = pdpFocus === item.key ? 'all' : item.key;
							}}
						>
							<!-- Subtle Row Highlight -->
							<rect
								x="4"
								y={cy - tornadoRowH * 0.46}
								width={TW - 8}
								height={tornadoRowH * 0.92}
								fill={isFocused ? 'var(--h2-soft)' : isHov ? 'var(--bg-plate-subtle)' : 'transparent'}
							/>

							<!-- Variable Name & Range -->
							<text
								x={TPAD.left - 10}
								y={cy - 2}
								text-anchor="end"
								font-size="10.5"
								font-weight="800"
								fill={isFocused ? 'var(--h2-ink)' : 'var(--ink-primary)'}
							>
								{item.title}
							</text>
							<text
								x={TPAD.left - 10}
								y={cy + 11}
								text-anchor="end"
								font-size="8.5"
								font-weight="600"
								fill="var(--ink-muted)"
								font-family="JetBrains Mono, monospace"
							>
								{fmtParam(item.xLow, item.displayScale, item.decimals, '')} → {fmtParam(item.xHigh, item.displayScale, item.decimals, item.unit)}
							</text>

							{#if item.span < 0.05}
								<!-- Zero-impact indicator (auto-placed away from right edge) -->
								{@const placeLeft = zeroX > TPAD.left + TIW * 0.55}
								<circle cx={zeroX} cy={cy} r="4.5" fill="var(--ink-muted)" />
								<text
									x={placeLeft ? zeroX - 10 : zeroX + 10}
									y={cy + 3.5}
									text-anchor={placeLeft ? 'end' : 'start'}
									font-size="9"
									font-weight="700"
									fill="var(--ink-muted)"
									font-family="JetBrains Mono, monospace"
								>
									Sin efecto en {metricShort}
								</text>
							{:else}
								<!-- Low Input Bar (Cobalt) -->
								{#if lowW > 0.6}
									<rect
										x={lowLeft}
										y={cy - tornadoBarH / 2}
										width={lowW}
										height={tornadoBarH}
										fill="var(--pipe-cobalt)"
										fill-opacity={isHov || isFocused ? '1' : '0.88'}
									/>
								{/if}

								<!-- High Input Bar (Emerald) -->
								{#if highW > 0.6}
									<rect
										x={highLeft}
										y={cy - tornadoBarH / 2}
										width={highW}
										height={tornadoBarH}
										fill="var(--pipe-h2)"
										fill-opacity={isHov || isFocused ? '1' : '0.88'}
									/>
								{/if}

								<!-- Outer Value Labels (Leftmost & Rightmost) -->
								{@const leftVal = Math.min(item.deltaLow, item.deltaHigh)}
								{@const rightVal = Math.max(item.deltaLow, item.deltaHigh)}
								{#if leftVal < -0.1}
									<text
										x={txScale(leftVal) - 5}
										y={cy + 3.5}
										text-anchor="end"
										font-size="8.8"
										font-weight="800"
										fill={item.isInverse ? 'var(--h2-ink)' : 'var(--cool-ink)'}
										font-family="JetBrains Mono, monospace"
									>
										{fmtSigned(leftVal, 1)}
									</text>
								{/if}
								{#if rightVal > 0.1}
									<text
										x={txScale(rightVal) + 5}
										y={cy + 3.5}
										text-anchor="start"
										font-size="8.8"
										font-weight="800"
										fill={item.isInverse ? 'var(--cool-ink)' : 'var(--h2-ink)'}
										font-family="JetBrains Mono, monospace"
									>
										{fmtSigned(rightVal, 1)}
									</text>
								{/if}
							{/if}

							<!-- Right-Edge Total Swing Pill -->
							<text
								x={TW - 8}
								y={cy + 3.5}
								text-anchor="end"
								font-size="9"
								font-weight="800"
								fill="var(--ink-secondary)"
								font-family="JetBrains Mono, monospace"
							>
								Δ{item.span.toFixed(1)}
							</text>
						</g>
					{/each}
				</svg>
			</div>

			<!-- Live Tornado Footnote / Hover Details -->
			<div class="mt-auto border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--ink-secondary)]">
				{#if hoveredTornadoItem}
					<div class="num flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-canvas)] px-2.5 py-1.5">
						<strong class="text-[var(--ink-primary)]">{hoveredTornadoItem.title}</strong>
						<span class="text-[var(--cool-ink)]">
							Bajo ({fmtParam(hoveredTornadoItem.xLow, hoveredTornadoItem.displayScale, hoveredTornadoItem.decimals, hoveredTornadoItem.unit)}): {hoveredTornadoItem.yLow.toFixed(1)}
						</span>
						<span class="text-[var(--h2-ink)]">
							Alto ({fmtParam(hoveredTornadoItem.xHigh, hoveredTornadoItem.displayScale, hoveredTornadoItem.decimals, hoveredTornadoItem.unit)}): {hoveredTornadoItem.yHigh.toFixed(1)}
						</span>
						<strong class="text-[var(--ink-primary)]">
							Amplitud {hoveredTornadoItem.span.toFixed(1)} {deltaUnitLabel}
						</strong>
					</div>
				{:else}
					<p class="leading-snug text-[var(--ink-muted)]">
						Nota: cuando <strong class="text-[var(--cool-ink)]">Valor bajo</strong> aparece a la derecha y <strong class="text-[var(--h2-ink)]">Valor alto</strong> a la izquierda (como en <strong class="text-[var(--ink-primary)]">Presión R-101</strong>), el efecto sobre {metricShort} es inverso.
					</p>
				{/if}
			</div>
		</article>

		<!-- HERO 2: GRÁFICO DE DEPENDENCIA PARCIAL (PDP + ICE) -->
		<article class="flex flex-col border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-4">
			<div class="mb-2 flex flex-wrap items-start justify-between gap-2">
				<div>
					<h4 class="text-sm font-bold text-[var(--ink-primary)]">
						Dependencia Parcial (PDP){activePdp ? ` — ${activePdp.title}` : ' — 6 Variables'}
					</h4>
					<p class="mt-0.5 text-[11px] text-[var(--ink-muted)]">
						{#if activePdp}
							Efecto marginal promedio + 14 curvas ICE · Clic en la gráfica para aplicar valor
						{:else}
							Efecto marginal promedio promediando 14 escenarios del resto de variables
						{/if}
					</p>
				</div>
			</div>

			<!-- Variable Selector Pills inside PDP Card -->
			<div class="mb-2 flex flex-wrap items-center gap-1">
				<button
					type="button"
					onclick={() => (pdpFocus = 'all')}
					class="border px-2 py-0.5 text-[11px] font-bold transition {pdpFocus === 'all'
						? 'border-[var(--border-strong)] bg-[var(--bg-shell)] text-white'
						: 'border-[var(--border-medium)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'}"
				>
					Todas (6)
				</button>
				{#each pdpSeries as s}
					<button
						type="button"
						onclick={() => (pdpFocus = s.key)}
						class="inline-flex items-center gap-1.5 border px-2 py-0.5 text-[11px] font-bold transition {pdpFocus ===
						s.key
							? 'border-[var(--border-strong)] bg-[var(--bg-shell)] text-white'
							: 'border-[var(--border-medium)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'}"
					>
						<span class="h-2 w-2 shrink-0" style="background-color: {s.colorVar};"></span>
						<span>{s.shortLabel}</span>
					</button>
				{/each}
			</div>

			<div
				role="button"
				tabindex="0"
				aria-label="Gráfico de dependencia parcial para producción de hidrógeno"
				class="cursor-crosshair select-none focus:outline-none"
				onmousemove={handlePdpMove}
				onmouseleave={() => (hoverPdpIdx = null)}
				onclick={handlePdpClick}
				onkeydown={(e) => {
					if (e.key === 'Enter') handlePdpClick();
				}}
			>
				<svg viewBox="0 0 {PW} {PH}" class="block w-full">
					{#if pdpFocus === 'all'}
						<!-- MULTI-VARIABLE SUPERIMPOSED CENTERED PDP -->
						{@const bounds = pdpAllBounds}
						{@const yFracs = [0, 0.25, 0.5, 0.75, 1]}
						{@const xFracs = [0, 0.25, 0.5, 0.75, 1]}
						{@const zeroY = pyFromVal(0, bounds.lo, bounds.hi)}

						<!-- Grid & Y Ticks -->
						{#each yFracs as f}
							{@const v = bounds.lo + (bounds.hi - bounds.lo) * f}
							{@const py = pyFromVal(v, bounds.lo, bounds.hi)}
							<line
								x1={PPAD.left}
								y1={py}
								x2={PW - PPAD.right}
								y2={py}
								stroke="var(--border-subtle)"
								stroke-width="1"
							/>
							<text
								x={PPAD.left - 7}
								y={py + 3}
								text-anchor="end"
								font-size="9"
								fill="var(--ink-muted)"
								font-family="JetBrains Mono, monospace"
							>
								{fmtSigned(v, 0)}
							</text>
						{/each}

						<!-- Zero Reference Line -->
						<line
							x1={PPAD.left}
							y1={zeroY}
							x2={PW - PPAD.right}
							y2={zeroY}
							stroke="var(--ink-muted)"
							stroke-width="1.3"
							stroke-dasharray="4,3"
						/>

						<!-- X Ticks (0% to 100% of each variable range) -->
						{#each xFracs as u}
							{@const px = pxFromU(u)}
							<line
								x1={px}
								y1={PPAD.top}
								x2={px}
								y2={PH - PPAD.bottom}
								stroke="var(--border-subtle)"
								stroke-width="1"
							/>
							<text
								x={px}
								y={PH - PPAD.bottom + 14}
								text-anchor="middle"
								font-size="9"
								fill="var(--ink-muted)"
								font-family="JetBrains Mono, monospace"
							>
								{(u * 100).toFixed(0)}%
							</text>
						{/each}

						<!-- Axes & Labels -->
						<line x1={PPAD.left} y1={PPAD.top} x2={PPAD.left} y2={PH - PPAD.bottom} stroke="var(--border-strong)" stroke-width="1.3" />
						<line x1={PPAD.left} y1={PH - PPAD.bottom} x2={PW - PPAD.right} y2={PH - PPAD.bottom} stroke="var(--border-strong)" stroke-width="1.3" />
						<text x={PPAD.left} y={PPAD.top - 10} font-size="9" font-weight="700" fill="var(--ink-primary)">
							Efecto marginal centrado Δ{metricShort} [{deltaUnitLabel}]
						</text>
						<text x={PPAD.left + PIW / 2} y={PH - 6} text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--ink-secondary)">
							Posición normalizada en el rango operativo de cada variable (Mín → Máx)
						</text>

						<!-- 6 PDP Curves -->
						{#each pdpSeries as s}
							{@const coords: [number, number][] = s.points.map((p) => [
								pxFromU(p.u),
								pyFromVal(p.pdpCentered, bounds.lo, bounds.hi)
							])}
							{@const isEmph = hoveredTornado === s.key}
							<path
								d={makePath(coords)}
								fill="none"
								stroke={s.colorVar}
								stroke-width={isEmph ? '3.8' : hoveredTornado ? '1.6' : '2.6'}
								stroke-opacity={hoveredTornado && !isEmph ? '0.35' : '1'}
							/>
							<!-- Operating Point Marker on Curve -->
							{@const nearestPt = s.points.reduce((best, p) =>
								Math.abs(p.u - s.currentU) < Math.abs(best.u - s.currentU) ? p : best
							)}
							<circle
								cx={pxFromU(nearestPt.u)}
								cy={pyFromVal(nearestPt.pdpCentered, bounds.lo, bounds.hi)}
								r={isEmph ? '4.5' : '3.2'}
								fill={s.colorVar}
								stroke="var(--bg-plate)"
								stroke-width="1.5"
							/>
						{/each}

						<!-- Hover Crosshair -->
						{#if hoverPdpIdx !== null && pdpSeries[0]?.points[hoverPdpIdx]}
							{@const uHov = pdpSeries[0].points[hoverPdpIdx].u}
							{@const hx = pxFromU(uHov)}
							<line x1={hx} y1={PPAD.top} x2={hx} y2={PH - PPAD.bottom} stroke="var(--ink-primary)" stroke-width="1.2" stroke-dasharray="3,2" />
							{#each pdpSeries as s}
								{@const pt = s.points[hoverPdpIdx]}
								{#if pt}
									<circle
										cx={hx}
										cy={pyFromVal(pt.pdpCentered, bounds.lo, bounds.hi)}
										r="4"
										fill={s.colorVar}
										stroke="var(--bg-plate)"
										stroke-width="1.5"
									/>
								{/if}
							{/each}
						{/if}
					{:else if activePdp}
						<!-- SINGLE-VARIABLE PDP + 14 ICE CURVES -->
						{@const bounds = pdpSingleBounds}
						{@const yFracs = [0, 0.25, 0.5, 0.75, 1]}
						{@const xFracs = [0, 0.25, 0.5, 0.75, 1]}
						{@const sampleCount = activePdp.points[0]?.iceValues.length ?? 0}

						<!-- Horizontal Grid & Y Ticks -->
						{#each yFracs as f}
							{@const v = bounds.lo + (bounds.hi - bounds.lo) * f}
							{@const py = pyFromVal(v, bounds.lo, bounds.hi)}
							<line x1={PPAD.left} y1={py} x2={PW - PPAD.right} y2={py} stroke="var(--border-subtle)" stroke-width="1" />
							<text
								x={PPAD.left - 7}
								y={py + 3}
								text-anchor="end"
								font-size="9"
								fill="var(--ink-muted)"
								font-family="JetBrains Mono, monospace"
							>
								{fmtNum(v, v >= 100 ? 0 : 1)}
							</text>
						{/each}

						<!-- X Ticks (Real Physical Units) -->
						{#each xFracs as u}
							{@const xv = activePdp.min + u * (activePdp.max - activePdp.min)}
							{@const px = pxFromU(u)}
							<line x1={px} y1={PPAD.top} x2={px} y2={PH - PPAD.bottom} stroke="var(--border-subtle)" stroke-width="1" />
							<text
								x={px}
								y={PH - PPAD.bottom + 14}
								text-anchor="middle"
								font-size="9"
								fill="var(--ink-muted)"
								font-family="JetBrains Mono, monospace"
							>
								{(xv * activePdp.displayScale).toFixed(activePdp.decimals)}
							</text>
						{/each}

						<!-- Axes & Captions -->
						<line x1={PPAD.left} y1={PPAD.top} x2={PPAD.left} y2={PH - PPAD.bottom} stroke="var(--border-strong)" stroke-width="1.3" />
						<line x1={PPAD.left} y1={PH - PPAD.bottom} x2={PW - PPAD.right} y2={PH - PPAD.bottom} stroke="var(--border-strong)" stroke-width="1.3" />
						<text x={PPAD.left} y={PPAD.top - 10} font-size="9" font-weight="700" fill="var(--ink-primary)">
							{metricShort} [{unitLabel}] · Banda y curvas ICE + media PDP
						</text>
						<text x={PPAD.left + PIW / 2} y={PH - 6} text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--ink-secondary)">
							{activePdp.axisLabel}
						</text>

						<!-- ICE Envelope Band -->
						<path
							d={makeBandPath(activePdp, bounds.lo, bounds.hi)}
							fill={activePdp.colorVar}
							fill-opacity="0.11"
						/>

						<!-- 14 Individual Conditional Expectation (ICE) Curves -->
						{#each Array.from({ length: sampleCount }, (_, k) => k) as k}
							{@const iceCoords: [number, number][] = activePdp.points.map((p) => [
								pxFromU(p.u),
								pyFromVal(p.iceValues[k] ?? p.pdpMean, bounds.lo, bounds.hi)
							])}
							<path
								d={makePath(iceCoords)}
								fill="none"
								stroke={activePdp.colorVar}
								stroke-width="1"
								stroke-opacity="0.28"
							/>
						{/each}

						<!-- Current Operating Point Curve (Dashed) -->
						{@const curCoords: [number, number][] = activePdp.points.map((p) => [
							pxFromU(p.u),
							pyFromVal(p.currentCurveVal, bounds.lo, bounds.hi)
						])}
						<path
							d={makePath(curCoords)}
							fill="none"
							stroke="var(--ink-primary)"
							stroke-width="2"
							stroke-dasharray="5,4"
						/>

						<!-- Bold Mean PDP Curve -->
						{@const pdpCoords: [number, number][] = activePdp.points.map((p) => [
							pxFromU(p.u),
							pyFromVal(p.pdpMean, bounds.lo, bounds.hi)
						])}
						<path
							d={makePath(pdpCoords)}
							fill="none"
							stroke={activePdp.colorVar}
							stroke-width="3.5"
						/>

						<!-- Current Plant Operating Marker -->
						{@const currX = pxFromU(activePdp.currentU)}
						<line x1={currX} y1={PPAD.top} x2={currX} y2={PH - PPAD.bottom} stroke="var(--ink-muted)" stroke-width="1.2" stroke-dasharray="3,2" />

						<!-- Hover Crosshair -->
						{#if hoverPdpIdx !== null && activePdp.points[hoverPdpIdx]}
							{@const pt = activePdp.points[hoverPdpIdx]}
							{@const hx = pxFromU(pt.u)}
							<line x1={hx} y1={PPAD.top} x2={hx} y2={PH - PPAD.bottom} stroke="var(--ink-primary)" stroke-width="1.2" />
							<circle cx={hx} cy={pyFromVal(pt.pdpMean, bounds.lo, bounds.hi)} r="4.8" fill={activePdp.colorVar} stroke="var(--bg-plate)" stroke-width="1.8" />
							<circle cx={hx} cy={pyFromVal(pt.currentCurveVal, bounds.lo, bounds.hi)} r="3.6" fill="var(--ink-primary)" stroke="var(--bg-plate)" stroke-width="1.4" />
						{/if}
					{/if}
				</svg>
			</div>

			<!-- Live PDP Readout Strip -->
			<div class="mt-auto border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--ink-secondary)]">
				{#if pdpFocus === 'all'}
					{#if hoverPdpIdx !== null && pdpSeries[0]?.points[hoverPdpIdx]}
						{@const pct = (pdpSeries[0].points[hoverPdpIdx].u * 100).toFixed(0)}
						<div class="num flex flex-wrap items-center gap-x-3 gap-y-1 bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[10.5px]">
							<strong class="text-[var(--ink-primary)]">Pos. {pct}%:</strong>
							{#each pdpSeries as s}
								{@const pt = s.points[hoverPdpIdx]}
								{#if pt}
									<span class="inline-flex items-center gap-1 font-bold">
										<span class="h-2 w-2" style="background-color: {s.colorVar};"></span>
										<span>{s.shortLabel} {fmtSigned(pt.pdpCentered, 1)}</span>
									</span>
								{/if}
							{/each}
						</div>
					{:else}
						<p class="leading-snug text-[var(--ink-muted)]">
							Compara curvatura, signo y saturación de las 6 variables a la vez. Haz clic en cualquier variable arriba para ver sus <strong class="text-[var(--ink-primary)]">14 curvas ICE</strong>.
						</p>
					{/if}
				{:else if activePdp}
					{#if hoverPdpIdx !== null && activePdp.points[hoverPdpIdx]}
						{@const pt = activePdp.points[hoverPdpIdx]}
						<div class="num flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[10.5px]">
							<strong class="text-[var(--ink-primary)]">
								{fmtParam(pt.x, activePdp.displayScale, activePdp.decimals, activePdp.unit)}
							</strong>
							<span class="font-bold" style="color: {activePdp.colorVar};">
								PDP: {pt.pdpMean.toFixed(1)} {unitLabel}
							</span>
							<span class="font-semibold text-[var(--ink-primary)]">
								Actual: {pt.currentCurveVal.toFixed(1)} {unitLabel}
							</span>
							<span class="text-[var(--ink-muted)]">
								ICE [{pt.iceMin.toFixed(0)} – {pt.iceMax.toFixed(0)}]
							</span>
						</div>
					{:else}
						<div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
							<span>
								<strong style="color: {activePdp.colorVar};">Línea gruesa</strong> = media marginal PDP · <strong class="text-[var(--ink-primary)]">Punteada</strong> = planta actual · Finas = 14 escenarios ICE.
							</span>
						</div>
					{/if}
				{/if}
			</div>
		</article>
	</div>
</div>
