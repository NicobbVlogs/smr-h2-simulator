<script lang="ts">
	import { AlertTriangle, ChevronDown, RotateCcw, X } from 'lucide-svelte';
	import { PROCESS_PRESETS } from '$lib/sim/thermo';
	import type { PlantParams, SimulationResult } from '$lib/sim/types';

	let {
		params,
		sim,
		onUpdateParam,
		onApplyPreset,
		onReset,
		onClose
	}: {
		params: PlantParams;
		sim: SimulationResult;
		onUpdateParam: <K extends keyof PlantParams>(key: K, value: PlantParams[K]) => void;
		onApplyPreset: (partial: Partial<PlantParams>) => void;
		onReset: () => void;
		onClose: () => void;
	} = $props();

	let showComp = $state(false);
	let showApproach = $state(false);
</script>

<aside
	aria-label="Variables de proceso"
	class="fixed bottom-[66px] left-0 top-[60px] z-20 flex w-full max-w-[344px] flex-col border-r-2 border-[var(--border-strong)] bg-[var(--bg-plate)]"
	style="box-shadow: var(--shadow-drawer-left);"
>
	<!-- Header -->
	<div class="flex items-center justify-between border-b-2 border-[var(--border-strong)] bg-[var(--bg-plate-subtle)] px-4 py-3">
		<h2 class="text-sm font-bold uppercase tracking-wider text-[var(--ink-primary)]">
			Variables de proceso
		</h2>
		<div class="flex items-center gap-1">
			<button
				type="button"
				onclick={onReset}
				class="p-1.5 text-[var(--ink-secondary)] transition hover:bg-[var(--bg-plate)] hover:text-[var(--ink-primary)]"
				title="Restablecer valores nominales"
			>
				<RotateCcw class="h-3.5 w-3.5" />
			</button>
			<button
				type="button"
				onclick={onClose}
				class="p-1.5 text-[var(--ink-secondary)] transition hover:bg-[var(--bg-plate)] hover:text-[var(--ink-primary)]"
				title="Cerrar (Esc)"
			>
				<X class="h-4 w-4" />
			</button>
		</div>
	</div>

	<!-- Body -->
	<div class="synoptic-scroll flex-1 space-y-5 overflow-y-auto px-4 py-4">
		<!-- Presets -->
		<div>
			<div class="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
				Escenarios
			</div>
			<div class="grid grid-cols-2 gap-1.5">
				{#each PROCESS_PRESETS as preset}
					<button
						type="button"
						onclick={() => onApplyPreset(preset.params)}
						title={preset.description}
						class="border border-[var(--border-medium)] bg-[var(--bg-canvas)] px-2.5 py-2 text-left text-xs font-semibold text-[var(--ink-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-shell)] hover:text-white"
					>
						{preset.name}
					</button>
				{/each}
			</div>
		</div>

		<!-- Primary Operating Variables -->
		<div class="space-y-4 border-t border-[var(--border-subtle)] pt-4">
			<!-- F_GN -->
			<div title="Base molar industrial escalable de gas natural fresco [6]">
				<div class="flex items-center justify-between text-xs">
					<label for="v-fgn" class="font-semibold text-[var(--ink-primary)]">Gas natural (S1)</label>
					<div class="flex items-center gap-1">
						<input
							id="v-fgn"
							type="number"
							min="10"
							max="5000"
							step="10"
							value={params.F_GN}
							oninput={(e) => {
								const v = Number(e.currentTarget.value);
								if (v >= 10 && v <= 5000) onUpdateParam('F_GN', v);
							}}
							class="num w-16 border border-[var(--border-strong)] bg-[var(--bg-plate)] px-1.5 py-0.5 text-right text-xs font-bold text-[var(--ink-primary)]"
						/>
						<span class="text-[10px] font-medium text-[var(--ink-muted)]">kmol/h</span>
					</div>
				</div>
				<input
					type="range"
					min="10"
					max="1000"
					step="10"
					value={Math.min(1000, params.F_GN)}
					oninput={(e) => onUpdateParam('F_GN', Number(e.currentTarget.value))}
					class="synoptic-range mt-2"
				/>
			</div>

			<!-- S/C -->
			<div title="Relación Vapor/Carbono 2.5–4.0 previene formación de coque [2]">
				<div class="flex justify-between text-xs">
					<label for="v-sc" class="font-semibold text-[var(--ink-primary)]">Vapor / Carbono (S/C)</label>
					<span class="num font-bold text-[var(--steam-ink)]">{params.SC.toFixed(2)}</span>
				</div>
				<input
					id="v-sc"
					type="range"
					min="2.5"
					max="4.0"
					step="0.1"
					value={params.SC}
					oninput={(e) => onUpdateParam('SC', Number(e.currentTarget.value))}
					class="synoptic-range mt-1.5"
					style="--range-accent: var(--pipe-steam)"
				/>
			</div>

			<!-- T_SMR -->
			<div title="Temperatura de salida del reformador R-101 (nominal 850 °C) [3]">
				<div class="flex justify-between text-xs">
					<label for="v-tsmr" class="font-semibold text-[var(--ink-primary)]">Temperatura R-101</label>
					<span class="num font-bold text-[var(--heat-ink)]">{params.T_SMR.toFixed(0)} °C</span>
				</div>
				<input
					id="v-tsmr"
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

			<!-- P_SMR -->
			<div title="Presión de operación del reformador R-101 (nominal 28 bar) [4]">
				<div class="flex justify-between text-xs">
					<label for="v-psmr" class="font-semibold text-[var(--ink-primary)]">Presión R-101</label>
					<span class="num font-bold text-[var(--heat-ink)]">{params.P_SMR.toFixed(1)} bar</span>
				</div>
				<input
					id="v-psmr"
					type="range"
					min="15"
					max="40"
					step="0.5"
					value={params.P_SMR}
					oninput={(e) => onUpdateParam('P_SMR', Number(e.currentTarget.value))}
					class="synoptic-range mt-1.5"
					style="--range-accent: var(--pipe-heat)"
				/>
			</div>

			<!-- eta_PSA -->
			<div title="Recuperación de H₂ en unidad PSA (industrial 75–92%, nominal 85%) [3, 6]">
				<div class="flex justify-between text-xs">
					<label for="v-psa" class="font-semibold text-[var(--ink-primary)]">Recuperación H₂ (PSA)</label>
					<span class="num font-bold text-[var(--h2-ink)]">{(params.eta_PSA * 100).toFixed(0)}%</span>
				</div>
				<input
					id="v-psa"
					type="range"
					min="0.75"
					max="0.92"
					step="0.01"
					value={params.eta_PSA}
					oninput={(e) => onUpdateParam('eta_PSA', Number(e.currentTarget.value))}
					class="synoptic-range mt-1.5"
					style="--range-accent: var(--pipe-h2)"
				/>
			</div>

			<!-- eta_rad -->
			<div title="Eficiencia radiante del horno F-101 hacia los tubos catalíticos (nominal 54%) [4]">
				<div class="flex justify-between text-xs">
					<label for="v-rad" class="font-semibold text-[var(--ink-primary)]">Eficiencia radiante (Horno)</label>
					<span class="num font-bold text-[var(--heat-ink)]">{(params.eta_rad * 100).toFixed(0)}%</span>
				</div>
				<input
					id="v-rad"
					type="range"
					min="0.40"
					max="0.65"
					step="0.01"
					value={params.eta_rad}
					oninput={(e) => onUpdateParam('eta_rad', Number(e.currentTarget.value))}
					class="synoptic-range mt-1.5"
					style="--range-accent: var(--pipe-heat)"
				/>
			</div>
		</div>

		<!-- Collapsible Natural Gas Composition -->
		<div class="border-t border-[var(--border-subtle)] pt-3.5">
			<button
				type="button"
				onclick={() => (showComp = !showComp)}
				class="flex w-full items-center justify-between text-xs font-bold text-[var(--ink-primary)]"
			>
				<span>Composición del gas natural</span>
				<div class="flex items-center gap-1.5">
					<span class="num text-[11px] font-semibold text-[var(--ink-muted)]">{(params.y_CH4 * 100).toFixed(1)}% CH₄</span>
					<ChevronDown class="h-3.5 w-3.5 text-[var(--ink-muted)] transition-transform {showComp ? 'rotate-180' : ''}" />
				</div>
			</button>

			{#if showComp || !sim.valid}
				<div class="mt-3 space-y-2 border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3">
					{#each [
						{ key: 'y_CH4' as const, label: 'Metano (CH₄)', min: 0.5, max: 1.0, step: 0.005 },
						{ key: 'y_C2H6' as const, label: 'Etano (C₂H₆)', min: 0, max: 0.2, step: 0.002 },
						{ key: 'y_C3H8' as const, label: 'Propano (C₃H₈)', min: 0, max: 0.1, step: 0.001 },
						{ key: 'y_CO2' as const, label: 'CO₂', min: 0, max: 0.15, step: 0.002 }
					] as field}
						<div class="flex items-center justify-between text-xs">
							<label for={field.key} class="font-medium text-[var(--ink-secondary)]">{field.label}</label>
							<input
								id={field.key}
								type="number"
								min={field.min}
								max={field.max}
								step={field.step}
								value={params[field.key]}
								oninput={(e) => onUpdateParam(field.key, Number(e.currentTarget.value))}
								class="num w-20 border border-[var(--border-medium)] bg-[var(--bg-plate)] px-2 py-0.5 text-right text-xs font-semibold text-[var(--ink-primary)]"
							/>
						</div>
					{/each}

					<div
						class="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 text-xs {sim.y_N2 < 0
							? 'bg-[var(--heat-soft)] px-2 py-1 font-bold text-[var(--heat-ink)]'
							: 'text-[var(--ink-secondary)]'}"
					>
						<span>Nitrógeno (N₂, cierre)</span>
						<span class="num font-bold">{sim.y_N2.toFixed(3)}</span>
					</div>

					{#if !sim.valid}
						<div class="flex items-start gap-1.5 text-[11px] font-medium text-[var(--heat-ink)]">
							<AlertTriangle class="mt-0.5 h-3.5 w-3.5 shrink-0" />
							<span>{sim.error}</span>
						</div>
					{/if}
				</div>
			{/if}
		</div>

		<!-- Collapsible Equilibrium Approaches -->
		<div class="border-t border-[var(--border-subtle)] pt-3.5">
			<button
				type="button"
				onclick={() => (showApproach = !showApproach)}
				class="flex w-full items-center justify-between text-xs font-bold text-[var(--ink-primary)]"
			>
				<span>Aproximación al equilibrio (ΔT)</span>
				<ChevronDown class="h-3.5 w-3.5 text-[var(--ink-muted)] transition-transform {showApproach ? 'rotate-180' : ''}" />
			</button>

			{#if showApproach}
				<div class="mt-3 grid grid-cols-3 gap-2">
					{#each [
						{ key: 'dT_app_SMR' as const, label: 'SMR', max: 50 },
						{ key: 'dT_app_HTS' as const, label: 'HTS', max: 50 },
						{ key: 'dT_app_LTS' as const, label: 'LTS', max: 40 }
					] as app}
						<div class="border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-2">
							<label for={app.key} class="block text-[10px] font-bold text-[var(--ink-secondary)]">{app.label}</label>
							<div class="mt-1 flex items-center gap-1">
								<input
									id={app.key}
									type="number"
									min="0"
									max={app.max}
									step="1"
									value={params[app.key]}
									oninput={(e) => {
										const v = Number(e.currentTarget.value);
										if (v >= 0 && v <= app.max) onUpdateParam(app.key, v);
									}}
									class="num w-full border border-[var(--border-medium)] bg-[var(--bg-plate)] px-1.5 py-0.5 text-xs font-bold text-[var(--ink-primary)]"
								/>
								<span class="text-[10px] text-[var(--ink-muted)]">°C</span>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	</div>
</aside>
