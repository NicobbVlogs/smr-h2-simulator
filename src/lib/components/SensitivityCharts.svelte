<script lang="ts">
	import { computeSensitivityCurves } from '$lib/sim/engine';
	import { SPECIES_LABEL } from '$lib/sim/format';
	import type { PlantParams, SensitivitySpecies, SimulationResult } from '$lib/sim/types';

	let {
		sim,
		params,
		compact = false,
		onSelectT,
		onSelectP
	}: {
		sim: SimulationResult;
		params: PlantParams;
		compact?: boolean;
		onSelectT?: (T: number) => void;
		onSelectP?: (P: number) => void;
	} = $props();

	const COLORS: Record<SensitivitySpecies, string> = {
		H2: 'var(--pipe-h2)',
		H2O: 'var(--pipe-steam)',
		CO: 'var(--pipe-heat)',
		CO2: 'var(--pipe-amber)',
		CH4: 'var(--pipe-fuel)'
	};

	const TRACKED: SensitivitySpecies[] = ['H2', 'H2O', 'CO', 'CO2', 'CH4'];

	let sens = $derived(
		sim.valid
			? computeSensitivityCurves(sim.streams.S3.n, params.T_SMR, params.P_SMR, params.dT_app_SMR)
			: null
	);

	let hoverTIdx = $state<number | null>(null);
	let hoverPIdx = $state<number | null>(null);

	const W = 460;
	const H = 250;
	const PAD = { left: 42, right: 42, top: 22, bottom: 36 };
	const IW = W - PAD.left - PAD.right;
	const IH = H - PAD.top - PAD.bottom;

	let currTX = $derived(scaleX(params.T_SMR, 650, 950));
	let currPX = $derived(scaleX(params.P_SMR, 10, 45));

	function scaleX(val: number, min: number, max: number): number {
		return PAD.left + ((val - min) / (max - min)) * IW;
	}
	function scaleYLeft(val: number): number {
		return PAD.top + IH - (Math.max(0, Math.min(65, val)) / 65) * IH;
	}
	function scaleYRight(val: number): number {
		return PAD.top + IH - (Math.max(0, Math.min(105, val)) / 105) * IH;
	}

	function makePath(xs: number[], ys: number[], minX: number, maxX: number, yFn: (v: number) => number): string {
		return xs
			.map((x, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(x, minX, maxX).toFixed(1)} ${yFn(ys[i]).toFixed(1)}`)
			.join(' ');
	}

	function handlePointerMove(e: MouseEvent, grid: number[], minX: number, maxX: number, isT: boolean) {
		const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
		const svgX = ((e.clientX - box.left) / box.width) * W;
		const frac = (svgX - PAD.left) / IW;
		if (frac < 0 || frac > 1) {
			if (isT) hoverTIdx = null;
			else hoverPIdx = null;
			return;
		}
		const targetVal = minX + frac * (maxX - minX);
		let bestIdx = 0;
		let bestDist = Infinity;
		for (let i = 0; i < grid.length; i++) {
			const d = Math.abs(grid[i] - targetVal);
			if (d < bestDist) {
				bestDist = d;
				bestIdx = i;
			}
		}
		if (isT) hoverTIdx = bestIdx;
		else hoverPIdx = bestIdx;
	}
</script>

{#if sens}
	<div class="space-y-3.5">
		<!-- Legend -->
		<div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs">
			{#each TRACKED as sp}
				<div class="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
					<span class="h-2.5 w-2.5" style="background:{COLORS[sp]}"></span>
					<span>{SPECIES_LABEL[sp]}</span>
				</div>
			{/each}
			<div class="flex items-center gap-1.5 font-bold text-[var(--ink-primary)]">
				<span class="h-0.5 w-4 border-t-2 border-dashed border-[var(--ink-primary)]"></span>
				<span>Conv. CH₄</span>
			</div>
		</div>

		<div class="grid gap-3.5 {compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}">
			<!-- Chart 1: Temperature Sweep -->
			<div class="border border-[var(--border-strong)] bg-[var(--bg-plate)] p-3">
				<div class="mb-1.5 flex items-center justify-between">
					<h4 class="text-xs font-bold text-[var(--ink-primary)]">
						Efecto de temperatura ({params.P_SMR.toFixed(1)} bar)
					</h4>
					{#if onSelectT}
						<span class="text-[10px] font-medium text-[var(--ink-muted)]">Clic para fijar T</span>
					{/if}
				</div>

				<div
					role="button"
					tabindex="0"
					aria-label="Curva de sensibilidad a temperatura en R-101"
					class="cursor-crosshair select-none focus:outline-none"
					onmousemove={(e) => handlePointerMove(e, sens.T_grid, 650, 950, true)}
					onmouseleave={() => (hoverTIdx = null)}
					onclick={() => {
						if (onSelectT && hoverTIdx !== null) {
							onSelectT(Math.max(700, Math.min(950, sens.T_grid[hoverTIdx])));
						}
					}}
					onkeydown={(e) => {
						if (!onSelectT) return;
						if (e.key === 'ArrowRight') onSelectT(Math.min(950, params.T_SMR + 10));
						if (e.key === 'ArrowLeft') onSelectT(Math.max(700, params.T_SMR - 10));
					}}
				>
					<svg viewBox="0 0 {W} {H}" class="block w-full">
						{#each [0, 15, 30, 45, 60] as yv}
							{@const py = scaleYLeft(yv)}
							<line x1={PAD.left} y1={py} x2={W - PAD.right} y2={py} stroke="var(--border-subtle)" stroke-width="1" />
							<text x={PAD.left - 6} y={py + 3} text-anchor="end" font-size="9" fill="var(--ink-muted)" font-family="JetBrains Mono, monospace">
								{yv}
							</text>
						{/each}
						{#each [0, 25, 50, 75, 100] as rv}
							{@const py = scaleYRight(rv)}
							<text x={W - PAD.right + 6} y={py + 3} text-anchor="start" font-size="9" fill="var(--ink-primary)" font-family="JetBrains Mono, monospace">
								{rv}%
							</text>
						{/each}
						{#each [650, 700, 750, 800, 850, 900, 950] as xv}
							{@const px = scaleX(xv, 650, 950)}
							<text x={px} y={H - PAD.bottom + 14} text-anchor="middle" font-size="9" fill="var(--ink-muted)" font-family="JetBrains Mono, monospace">
								{xv}
							</text>
						{/each}

						<line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={H - PAD.bottom} stroke="var(--border-strong)" stroke-width="1.2" />
						<line x1={W - PAD.right} y1={PAD.top} x2={W - PAD.right} y2={H - PAD.bottom} stroke="var(--border-strong)" stroke-width="1.2" />
						<line x1={PAD.left} y1={H - PAD.bottom} x2={W - PAD.right} y2={H - PAD.bottom} stroke="var(--border-strong)" stroke-width="1.2" />

						<text x={W / 2} y={H - 5} text-anchor="middle" font-size="9.5" font-weight="600" fill="var(--ink-secondary)">
							Temperatura R-101 [°C]
						</text>

						{#each TRACKED as sp}
							<path
								d={makePath(sens.T_grid, sens.data_T[sp], 650, 950, scaleYLeft)}
								fill="none"
								stroke={COLORS[sp]}
								stroke-width="2.2"
							/>
						{/each}

						<path
							d={makePath(sens.T_grid, sens.conv_T, 650, 950, scaleYRight)}
							fill="none"
							stroke="var(--ink-primary)"
							stroke-width="2.4"
							stroke-dasharray="5,3"
						/>

						<line x1={currTX} y1={PAD.top} x2={currTX} y2={H - PAD.bottom} stroke="var(--pipe-heat)" stroke-width="1.6" stroke-dasharray="3,2" />
						<rect x={Math.min(W - PAD.right - 56, Math.max(PAD.left, currTX - 28))} y={PAD.top - 16} width="56" height="15" fill="var(--heat-primary)" />
						<text
							x={Math.min(W - PAD.right - 28, Math.max(PAD.left + 28, currTX))}
							y={PAD.top - 5.5}
							text-anchor="middle"
							font-size="8.5"
							font-weight="700"
							fill="#ffffff"
							font-family="JetBrains Mono, monospace"
						>
							{params.T_SMR.toFixed(0)}°C
						</text>

						{#if hoverTIdx !== null}
							{@const hx = scaleX(sens.T_grid[hoverTIdx], 650, 950)}
							<line x1={hx} y1={PAD.top} x2={hx} y2={H - PAD.bottom} stroke="var(--border-medium)" stroke-width="1" />
							<circle cx={hx} cy={scaleYRight(sens.conv_T[hoverTIdx])} r="3.4" fill="var(--ink-primary)" />
							{#each TRACKED as sp}
								<circle cx={hx} cy={scaleYLeft(sens.data_T[sp][hoverTIdx])} r="2.8" fill={COLORS[sp]} />
							{/each}
						{/if}
					</svg>
				</div>

				{#if hoverTIdx !== null}
					<div class="num mt-1 flex flex-wrap items-center justify-between gap-1 bg-[var(--bg-canvas)] px-2.5 py-1 text-[10px] text-[var(--ink-secondary)]">
						<strong class="text-[var(--ink-primary)]">{sens.T_grid[hoverTIdx]}°C</strong>
						<span>Conv <strong class="text-[var(--ink-primary)]">{sens.conv_T[hoverTIdx].toFixed(1)}%</strong></span>
						<span class="text-[var(--h2-ink)]">H₂ {sens.data_T.H2[hoverTIdx].toFixed(1)}%</span>
						<span class="text-[var(--heat-ink)]">CO {sens.data_T.CO[hoverTIdx].toFixed(1)}%</span>
						<span class="text-[var(--fuel-ink)]">CH₄ {sens.data_T.CH4[hoverTIdx].toFixed(1)}%</span>
					</div>
				{/if}
			</div>

			<!-- Chart 2: Pressure Sweep -->
			<div class="border border-[var(--border-strong)] bg-[var(--bg-plate)] p-3">
				<div class="mb-1.5 flex items-center justify-between">
					<h4 class="text-xs font-bold text-[var(--ink-primary)]">
						Efecto de presión ({params.T_SMR.toFixed(0)} °C)
					</h4>
					{#if onSelectP}
						<span class="text-[10px] font-medium text-[var(--ink-muted)]">Clic para fijar P</span>
					{/if}
				</div>

				<div
					role="button"
					tabindex="0"
					aria-label="Curva de sensibilidad a presión en R-101"
					class="cursor-crosshair select-none focus:outline-none"
					onmousemove={(e) => handlePointerMove(e, sens.P_grid, 10, 45, false)}
					onmouseleave={() => (hoverPIdx = null)}
					onclick={() => {
						if (onSelectP && hoverPIdx !== null) {
							onSelectP(Math.max(15, Math.min(40, sens.P_grid[hoverPIdx])));
						}
					}}
					onkeydown={(e) => {
						if (!onSelectP) return;
						if (e.key === 'ArrowRight') onSelectP(Math.min(40, params.P_SMR + 1));
						if (e.key === 'ArrowLeft') onSelectP(Math.max(15, params.P_SMR - 1));
					}}
				>
					<svg viewBox="0 0 {W} {H}" class="block w-full">
						{#each [0, 15, 30, 45, 60] as yv}
							{@const py = scaleYLeft(yv)}
							<line x1={PAD.left} y1={py} x2={W - PAD.right} y2={py} stroke="var(--border-subtle)" stroke-width="1" />
							<text x={PAD.left - 6} y={py + 3} text-anchor="end" font-size="9" fill="var(--ink-muted)" font-family="JetBrains Mono, monospace">
								{yv}
							</text>
						{/each}
						{#each [0, 25, 50, 75, 100] as rv}
							{@const py = scaleYRight(rv)}
							<text x={W - PAD.right + 6} y={py + 3} text-anchor="start" font-size="9" fill="var(--ink-primary)" font-family="JetBrains Mono, monospace">
								{rv}%
							</text>
						{/each}
						{#each [10, 15, 20, 25, 30, 35, 40, 45] as xv}
							{@const px = scaleX(xv, 10, 45)}
							<text x={px} y={H - PAD.bottom + 14} text-anchor="middle" font-size="9" fill="var(--ink-muted)" font-family="JetBrains Mono, monospace">
								{xv}
							</text>
						{/each}

						<line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={H - PAD.bottom} stroke="var(--border-strong)" stroke-width="1.2" />
						<line x1={W - PAD.right} y1={PAD.top} x2={W - PAD.right} y2={H - PAD.bottom} stroke="var(--border-strong)" stroke-width="1.2" />
						<line x1={PAD.left} y1={H - PAD.bottom} x2={W - PAD.right} y2={H - PAD.bottom} stroke="var(--border-strong)" stroke-width="1.2" />

						<text x={W / 2} y={H - 5} text-anchor="middle" font-size="9.5" font-weight="600" fill="var(--ink-secondary)">
							Presión R-101 [bar]
						</text>

						{#each TRACKED as sp}
							<path
								d={makePath(sens.P_grid, sens.data_P[sp], 10, 45, scaleYLeft)}
								fill="none"
								stroke={COLORS[sp]}
								stroke-width="2.2"
							/>
						{/each}

						<path
							d={makePath(sens.P_grid, sens.conv_P, 10, 45, scaleYRight)}
							fill="none"
							stroke="var(--ink-primary)"
							stroke-width="2.4"
							stroke-dasharray="5,3"
						/>

						<line x1={currPX} y1={PAD.top} x2={currPX} y2={H - PAD.bottom} stroke="var(--pipe-heat)" stroke-width="1.6" stroke-dasharray="3,2" />
						<rect x={Math.min(W - PAD.right - 60, Math.max(PAD.left, currPX - 30))} y={PAD.top - 16} width="60" height="15" fill="var(--heat-primary)" />
						<text
							x={Math.min(W - PAD.right - 30, Math.max(PAD.left + 30, currPX))}
							y={PAD.top - 5.5}
							text-anchor="middle"
							font-size="8.5"
							font-weight="700"
							fill="#ffffff"
							font-family="JetBrains Mono, monospace"
						>
							{params.P_SMR.toFixed(1)} bar
						</text>

						{#if hoverPIdx !== null}
							{@const hx = scaleX(sens.P_grid[hoverPIdx], 10, 45)}
							<line x1={hx} y1={PAD.top} x2={hx} y2={H - PAD.bottom} stroke="var(--border-medium)" stroke-width="1" />
							<circle cx={hx} cy={scaleYRight(sens.conv_P[hoverPIdx])} r="3.4" fill="var(--ink-primary)" />
							{#each TRACKED as sp}
								<circle cx={hx} cy={scaleYLeft(sens.data_P[sp][hoverPIdx])} r="2.8" fill={COLORS[sp]} />
							{/each}
						{/if}
					</svg>
				</div>

				{#if hoverPIdx !== null}
					<div class="num mt-1 flex flex-wrap items-center justify-between gap-1 bg-[var(--bg-canvas)] px-2.5 py-1 text-[10px] text-[var(--ink-secondary)]">
						<strong class="text-[var(--ink-primary)]">{sens.P_grid[hoverPIdx]} bar</strong>
						<span>Conv <strong class="text-[var(--ink-primary)]">{sens.conv_P[hoverPIdx].toFixed(1)}%</strong></span>
						<span class="text-[var(--h2-ink)]">H₂ {sens.data_P.H2[hoverPIdx].toFixed(1)}%</span>
						<span class="text-[var(--heat-ink)]">CO {sens.data_P.CO[hoverPIdx].toFixed(1)}%</span>
						<span class="text-[var(--fuel-ink)]">CH₄ {sens.data_P.CH4[hoverPIdx].toFixed(1)}%</span>
					</div>
				{/if}
			</div>
		</div>

		{#if !compact}
			<p class="border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
				<strong class="text-[var(--ink-primary)]">Le Chatelier [1, 2]:</strong> Mayor temperatura impulsa la reacción
				endotérmica aumentando la conversión de CH₄; mayor presión la penaliza por la expansión molar (2 → 4 mol).
			</p>
		{/if}
	</div>
{/if}
