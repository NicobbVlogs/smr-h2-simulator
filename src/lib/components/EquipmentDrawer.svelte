<script lang="ts">
	import {
		BookOpen,
		Calculator,
		Camera,
		ChevronLeft,
		ChevronRight,
		Info,
		Sigma,
		TrendingUp,
		X
	} from 'lucide-svelte';
	import { EQUIPMENT_DOCS, EQUIPMENT_ORDER } from '$lib/sim/equipmentDocs';
	import { SPECIES_LABEL, fmtNum } from '$lib/sim/format';
	import { SPECIES, type EquipmentId, type PlantParams, type SimulationResult, type StreamData } from '$lib/sim/types';
	import Katex from './Katex.svelte';
	import SensitivityCharts from './SensitivityCharts.svelte';

	let {
		equipmentId,
		sim,
		params,
		onUpdateParam,
		onSelectEquipment,
		onOpenReactorShowcase,
		onOpenCurves,
		onClose
	}: {
		equipmentId: EquipmentId;
		sim: SimulationResult;
		params: PlantParams;
		onUpdateParam: <K extends keyof PlantParams>(key: K, value: PlantParams[K]) => void;
		onSelectEquipment: (id: EquipmentId) => void;
		onOpenReactorShowcase?: () => void;
		onOpenCurves?: () => void;
		onClose: () => void;
	} = $props();

	let activeTab = $state<'calc' | 'equations' | 'info' | 'sensitivity'>('calc');
	let showAllSpecies = $state(false);

	$effect(() => {
		if (equipmentId !== 'R-101' && activeTab === 'sensitivity') {
			activeTab = 'calc';
		}
	});

	let doc = $derived(EQUIPMENT_DOCS[equipmentId]);
	let currentIdx = $derived(EQUIPMENT_ORDER.indexOf(equipmentId));
	let prevEq = $derived(EQUIPMENT_ORDER[(currentIdx - 1 + EQUIPMENT_ORDER.length) % EQUIPMENT_ORDER.length]);
	let nextEq = $derived(EQUIPMENT_ORDER[(currentIdx + 1) % EQUIPMENT_ORDER.length]);

	let S = $derived(sim.streams);
	let U = $derived(sim.units);

	interface IoColumn {
		label: string;
		stream: StreamData;
	}

	let ioColumns = $derived.by((): IoColumn[] => {
		if (!sim.valid) return [];
		switch (equipmentId) {
			case 'HDS-101':
				return [
					{ label: 'S1', stream: S.S1 },
					{ label: "S1'", stream: S.S1_HDS }
				];
			case 'E-101':
				return [
					{ label: "S1'", stream: S.S1_HDS },
					{ label: 'S2', stream: S.S2 },
					{ label: 'S3', stream: S.S3 }
				];
			case 'R-101':
				return [
					{ label: 'Ent. S3', stream: S.S3 },
					{ label: 'Sal. S4', stream: S.S4 }
				];
			case 'HTS-LTS':
				return [
					{ label: 'S4', stream: S.S4 },
					{ label: 'HTS', stream: S.S4_HTS },
					{ label: 'S5', stream: S.S5 }
				];
			case 'V-101':
				return [
					{ label: 'S5', stream: S.S5 },
					{ label: 'S6 (liq)', stream: S.S6 },
					{ label: 'S7', stream: S.S7 }
				];
			case 'PSA-101':
				return [
					{ label: 'S7', stream: S.S7 },
					{ label: 'H₂ S8', stream: S.S8 },
					{ label: 'Cola S9', stream: S.S9 }
				];
			case 'F-101':
				return [
					{ label: 'Cola S9', stream: S.S9 },
					{ label: 'GN S10', stream: S.S10 }
				];
		}
	});

	let visibleSpecies = $derived.by(() => {
		if (showAllSpecies) return [...SPECIES];
		return SPECIES.filter((sp) => ioColumns.some((col) => col.stream.n[sp] > 1e-4));
	});

	let hiddenZeroCount = $derived(SPECIES.length - visibleSpecies.length);
</script>

<aside
	aria-label="Inspector de equipo {doc.code}"
	class="fixed bottom-[66px] right-0 top-[60px] z-20 flex w-full max-w-[436px] flex-col border-l-2 border-[var(--border-strong)] bg-[var(--bg-plate)]"
	style="box-shadow: var(--shadow-drawer);"
>
	<!-- Docked Header Plate -->
	<div class="border-b-2 border-[var(--border-strong)] bg-[var(--bg-plate)]">
		<div class="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-plate-subtle)] px-4 py-2">
			<div class="flex items-center gap-2">
				<span
					class="px-2 py-0.5 font-mono text-xs font-extrabold text-white"
					style="background:{doc.accent}"
				>
					{doc.code}
				</span>
				<div class="flex items-center border border-[var(--border-medium)] bg-[var(--bg-plate)]">
					<button
						type="button"
						onclick={() => onSelectEquipment(prevEq)}
						class="p-1 text-[var(--ink-primary)] transition hover:bg-[var(--bg-plate-subtle)]"
						title="Equipo anterior ({prevEq})"
					>
						<ChevronLeft class="h-3.5 w-3.5" />
					</button>
					<button
						type="button"
						onclick={() => onSelectEquipment(nextEq)}
						class="border-l border-[var(--border-subtle)] p-1 text-[var(--ink-primary)] transition hover:bg-[var(--bg-plate-subtle)]"
						title="Equipo siguiente ({nextEq})"
					>
						<ChevronRight class="h-3.5 w-3.5" />
					</button>
				</div>
			</div>

			<button
				type="button"
				onclick={onClose}
				class="p-1 text-[var(--ink-secondary)] transition hover:bg-[var(--bg-plate)] hover:text-[var(--ink-primary)]"
				title="Cerrar inspector (Esc)"
			>
				<X class="h-4 w-4" />
			</button>
		</div>

		<div class="px-4 py-3">
			<div class="flex items-start justify-between gap-2">
				<div>
					<h2 class="text-base font-bold text-[var(--ink-primary)]">{doc.shortName}</h2>
					<p class="mt-0.5 text-xs text-[var(--ink-muted)]">{doc.subtitle}</p>
				</div>
				{#if equipmentId === 'R-101' && onOpenReactorShowcase}
					<button
						type="button"
						onclick={onOpenReactorShowcase}
						class="inline-flex shrink-0 items-center gap-1.5 bg-[var(--heat-primary)] px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-[var(--heat-hover)]"
						title="Abrir galería visual y corte interactivo de R-101"
					>
						<Camera class="h-3.5 w-3.5" />
						Vista real
					</button>
				{/if}
			</div>
		</div>

		<!-- Architectural Tab Strip -->
		<div class="grid border-t border-[var(--border-subtle)] {equipmentId === 'R-101' ? 'grid-cols-4' : 'grid-cols-3'}">
			{#each [
				{ id: 'calc' as const, label: 'Cálculo', icon: Calculator },
				{ id: 'equations' as const, label: 'Ecuaciones', icon: Sigma },
				{ id: 'info' as const, label: 'Proceso', icon: BookOpen },
				...(equipmentId === 'R-101'
					? [{ id: 'sensitivity' as const, label: 'Curvas', icon: TrendingUp }]
					: [])
			] as tabItem}
				{@const Icon = tabItem.icon}
				<button
					type="button"
					onclick={() => (activeTab = tabItem.id)}
					class="flex items-center justify-center gap-1.5 border-b-2 py-2.5 text-xs font-semibold transition {activeTab ===
					tabItem.id
						? 'border-[var(--heat-primary)] bg-[var(--bg-plate)] text-[var(--ink-primary)]'
						: 'border-transparent bg-[var(--bg-plate-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'}"
				>
					<Icon class="h-3.5 w-3.5" />
					{tabItem.label}
				</button>
			{/each}
		</div>
	</div>

	<!-- Body -->
	<div class="synoptic-scroll flex-1 overflow-y-auto px-4 py-4">
		{#if !sim.valid}
			<div class="border-2 border-[var(--heat-primary)] bg-[var(--heat-soft)] p-3 text-xs font-medium text-[var(--heat-ink)]">
				{sim.error}
			</div>
		{:else if activeTab === 'calc'}
			<!-- Direct Local Controls -->
			{#if equipmentId !== 'V-101'}
				<div class="mb-4 space-y-3 border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5">
					{#if equipmentId === 'HDS-101'}
						<div>
							<div class="flex justify-between text-xs">
								<label for="eq-fgn" class="font-semibold text-[var(--ink-primary)]">Flujo de gas natural</label>
								<span class="num font-bold text-[var(--ink-primary)]">{params.F_GN.toFixed(0)} kmol/h</span>
							</div>
							<input
								id="eq-fgn"
								type="range"
								min="10"
								max="500"
								step="10"
								value={params.F_GN}
								oninput={(e) => onUpdateParam('F_GN', Number(e.currentTarget.value))}
								class="synoptic-range mt-2"
							/>
						</div>
					{:else if equipmentId === 'E-101'}
						<div>
							<div class="flex justify-between text-xs">
								<label for="eq-sc" class="font-semibold text-[var(--ink-primary)]">Relación vapor/carbono (S/C)</label>
								<span class="num font-bold text-[var(--steam-ink)]">{params.SC.toFixed(2)}</span>
							</div>
							<input
								id="eq-sc"
								type="range"
								min="2.5"
								max="4.0"
								step="0.1"
								value={params.SC}
								oninput={(e) => onUpdateParam('SC', Number(e.currentTarget.value))}
								class="synoptic-range mt-2"
								style="--range-accent: var(--pipe-steam)"
							/>
						</div>
					{:else if equipmentId === 'R-101'}
						<div>
							<div class="flex justify-between text-xs">
								<label for="eq-tsmr" class="font-semibold text-[var(--ink-primary)]">Temperatura de salida</label>
								<span class="num font-bold text-[var(--heat-ink)]">{params.T_SMR.toFixed(0)} °C</span>
							</div>
							<input
								id="eq-tsmr"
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
							<div class="flex justify-between text-xs">
								<label for="eq-psmr" class="font-semibold text-[var(--ink-primary)]">Presión de operación</label>
								<span class="num font-bold text-[var(--heat-ink)]">{params.P_SMR.toFixed(1)} bar</span>
							</div>
							<input
								id="eq-psmr"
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
						<div>
							<div class="flex justify-between text-xs">
								<label for="eq-dtsmr" class="font-semibold text-[var(--ink-secondary)]">Aproximación equilibrio (ΔT)</label>
								<span class="num font-bold text-[var(--ink-primary)]">{params.dT_app_SMR.toFixed(0)} °C</span>
							</div>
							<input
								id="eq-dtsmr"
								type="range"
								min="0"
								max="50"
								step="1"
								value={params.dT_app_SMR}
								oninput={(e) => onUpdateParam('dT_app_SMR', Number(e.currentTarget.value))}
								class="synoptic-range mt-1.5"
							/>
						</div>
					{:else if equipmentId === 'HTS-LTS'}
						<div>
							<div class="flex justify-between text-xs">
								<label for="eq-dthts" class="font-semibold text-[var(--ink-primary)]">Aproximación HTS (Fe-Cr)</label>
								<span class="num font-bold text-[var(--syngas-ink)]">{params.dT_app_HTS.toFixed(0)} °C</span>
							</div>
							<input
								id="eq-dthts"
								type="range"
								min="0"
								max="50"
								step="1"
								value={params.dT_app_HTS}
								oninput={(e) => onUpdateParam('dT_app_HTS', Number(e.currentTarget.value))}
								class="synoptic-range mt-1.5"
								style="--range-accent: var(--pipe-amber)"
							/>
						</div>
						<div>
							<div class="flex justify-between text-xs">
								<label for="eq-dtlts" class="font-semibold text-[var(--ink-primary)]">Aproximación LTS (Cu-Zn)</label>
								<span class="num font-bold text-[var(--syngas-ink)]">{params.dT_app_LTS.toFixed(0)} °C</span>
							</div>
							<input
								id="eq-dtlts"
								type="range"
								min="0"
								max="40"
								step="1"
								value={params.dT_app_LTS}
								oninput={(e) => onUpdateParam('dT_app_LTS', Number(e.currentTarget.value))}
								class="synoptic-range mt-1.5"
								style="--range-accent: var(--pipe-amber)"
							/>
						</div>
					{:else if equipmentId === 'PSA-101'}
						<div>
							<div class="flex justify-between text-xs">
								<label for="eq-psa" class="font-semibold text-[var(--ink-primary)]">Recuperación de H₂ (η)</label>
								<span class="num font-bold text-[var(--h2-ink)]">{(params.eta_PSA * 100).toFixed(0)}%</span>
							</div>
							<input
								id="eq-psa"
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
					{:else if equipmentId === 'F-101'}
						<div>
							<div class="flex justify-between text-xs">
								<label for="eq-rad" class="font-semibold text-[var(--ink-primary)]">Eficiencia radiante (η)</label>
								<span class="num font-bold text-[var(--heat-ink)]">{(params.eta_rad * 100).toFixed(0)}%</span>
							</div>
							<input
								id="eq-rad"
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
					{/if}
				</div>
			{/if}

			<!-- Structured Metric Grid (Architectural Bordered Cells) -->
			<div class="mb-5 grid grid-cols-2 border border-[var(--border-strong)] bg-[var(--border-subtle)] gap-px">
				{#if equipmentId === 'HDS-101'}
					{@const u = U['HDS-101']}
					<div class="bg-[var(--bg-plate)] p-3">
						<div class="text-[11px] font-medium text-[var(--ink-muted)]">Temperatura</div>
						<div class="num mt-0.5 text-sm font-bold text-[var(--ink-primary)]">{u.T_in.toFixed(0)} → {u.T_out.toFixed(0)} °C</div>
					</div>
					<div class="bg-[var(--bg-plate)] p-3">
						<div class="text-[11px] font-medium text-[var(--ink-muted)]">Presión</div>
						<div class="num mt-0.5 text-sm font-bold text-[var(--ink-primary)]">{u.P_in.toFixed(1)} → {u.P_out.toFixed(1)} bar</div>
					</div>
					<div class="bg-[var(--bg-plate)] p-3">
						<div class="text-[11px] font-medium text-[var(--ink-muted)]">Calor sensible</div>
						<div class="num mt-0.5 text-sm font-bold text-[var(--heat-ink)]">+{fmtNum(u.Q_kW, 0)} kW</div>
						<div class="num text-[10px] text-[var(--ink-muted)]">{fmtNum(u.Q_MJ_h, 0)} MJ/h</div>
					</div>
					<div class="bg-[var(--h2-soft)] p-3">
						<div class="text-[11px] font-medium text-[var(--h2-ink)]">Remoción H₂S</div>
						<div class="num mt-0.5 text-sm font-bold text-[var(--h2-ink)]">&gt; 99.9%</div>
						<div class="text-[10px] text-[var(--h2-ink)]">&lt; 0.1 ppmv salida</div>
					</div>
				{:else if equipmentId === 'E-101'}
					{@const u = U['E-101']}
					<div class="bg-[var(--bg-plate)] p-3">
						<div class="text-[11px] font-medium text-[var(--ink-muted)]">Vapor suministrado</div>
						<div class="num mt-0.5 text-sm font-bold text-[var(--steam-ink)]">{u.F_steam.toFixed(1)} kmol/h</div>
						<div class="num text-[10px] text-[var(--ink-muted)]">C hidrocarb.: {u.C_hc_S1.toFixed(1)}</div>
					</div>
					<div class="bg-[var(--bg-plate)] p-3">
						<div class="text-[11px] font-medium text-[var(--ink-muted)]">Calor transferido</div>
						<div class="num mt-0.5 text-sm font-bold text-[var(--heat-ink)]">+{(u.Q_MJ_h / 3600).toFixed(2)} MW</div>
						<div class="num text-[10px] text-[var(--ink-muted)]">{fmtNum(u.Q_MJ_h, 0)} MJ/h</div>
					</div>
				{:else if equipmentId === 'R-101'}
					{@const u = U['R-101']}
					<div class="bg-[var(--heat-soft)] p-3">
						<div class="text-[11px] font-semibold text-[var(--heat-ink)]">Conversión CH₄</div>
						<div class="num mt-0.5 text-base font-extrabold text-[var(--heat-ink)]">{u.conv_CH4_pct.toFixed(2)}%</div>
						<div class="num text-[10px] text-[var(--heat-ink)]/80">Carbono total: {u.conv_C_hc_pct.toFixed(1)}%</div>
					</div>
					<div class="bg-[var(--bg-plate)] p-3">
						<div class="text-[11px] font-medium text-[var(--ink-muted)]">Calor endotérmico</div>
						<div class="num mt-0.5 text-base font-extrabold text-[var(--heat-ink)]">+{(u.Q_MJ_h / 3600).toFixed(2)} MW</div>
						<div class="num text-[10px] text-[var(--ink-muted)]">{fmtNum(u.Q_MJ_h, 0)} MJ/h</div>
					</div>
					<div class="bg-[var(--bg-plate)] p-3">
						<div class="text-[11px] font-medium text-[var(--ink-muted)]">Equilibrio Kp1 / Kp2</div>
						<div class="num mt-0.5 text-sm font-bold text-[var(--ink-primary)]">{u.Kp1.toFixed(1)} bar²</div>
						<div class="num text-[10px] text-[var(--ink-muted)]">T_eq {u.T_eq_SMR_C.toFixed(0)}°C · Kp2 {u.Kp2.toFixed(3)}</div>
					</div>
					<div class="bg-[var(--bg-plate)] p-3">
						<div class="text-[11px] font-medium text-[var(--ink-muted)]">Expansión molar</div>
						<div class="num mt-0.5 text-sm font-bold text-[var(--ink-primary)]">{S.S3.F_tot.toFixed(0)} → {S.S4.F_tot.toFixed(0)}</div>
						<div class="num text-[10px] text-[var(--ink-muted)]">kmol/h (+{((S.S4.F_tot / S.S3.F_tot - 1) * 100).toFixed(1)}%)</div>
					</div>
				{:else if equipmentId === 'HTS-LTS'}
					{@const u = U['HTS-LTS']}
					<div class="bg-[var(--syngas-soft)] p-3">
						<div class="text-[11px] font-semibold text-[var(--syngas-ink)]">Etapa HTS (Fe-Cr)</div>
						<div class="num mt-0.5 text-sm font-bold text-[var(--ink-primary)]">350 → {u.HTS.T_out_C.toFixed(1)} °C</div>
						<div class="num text-[10px] text-[var(--syngas-ink)]">Conv. CO: {u.HTS.conv_CO_pct.toFixed(1)}%</div>
					</div>
					<div class="bg-[var(--syngas-soft)] p-3">
						<div class="text-[11px] font-semibold text-[var(--syngas-ink)]">Etapa LTS (Cu-Zn)</div>
						<div class="num mt-0.5 text-sm font-bold text-[var(--ink-primary)]">205 → {u.LTS.T_out_C.toFixed(1)} °C</div>
						<div class="num text-[10px] text-[var(--syngas-ink)]">Conv. CO: {u.LTS.conv_CO_pct.toFixed(1)}%</div>
					</div>
					<div class="bg-[var(--h2-soft)] p-3">
						<div class="text-[11px] font-semibold text-[var(--h2-ink)]">Conversión total CO</div>
						<div class="num mt-0.5 text-base font-extrabold text-[var(--h2-ink)]">{u.conv_CO_total_pct.toFixed(2)}%</div>
						<div class="num text-[10px] text-[var(--h2-ink)]">CO S5: {(S.S5.y.CO * 100).toFixed(2)}% mol</div>
					</div>
					<div class="bg-[var(--cool-soft)] p-3">
						<div class="text-[11px] font-semibold text-[var(--cool-ink)]">Calor recuperado</div>
						<div class="num mt-0.5 text-base font-extrabold text-[var(--cool-ink)]">{(u.Q_total_MJ_h / 3600).toFixed(2)} MW</div>
						<div class="num text-[10px] text-[var(--cool-ink)]">WHB {(u.Q_WHB_MJ_h / 3600).toFixed(2)} · Inter {(u.Q_inter_MJ_h / 3600).toFixed(2)}</div>
					</div>
				{:else if equipmentId === 'V-101'}
					{@const u = U['V-101']}
					<div class="bg-[var(--steam-soft)] p-3">
						<div class="text-[11px] font-semibold text-[var(--steam-ink)]">Agua condensada</div>
						<div class="num mt-0.5 text-sm font-bold text-[var(--ink-primary)]">{S.S6.F_tot.toFixed(1)} kmol/h</div>
						<div class="num text-[10px] text-[var(--steam-ink)]">{u.cond_frac_pct.toFixed(1)}% del agua S5</div>
					</div>
					<div class="bg-[var(--bg-plate)] p-3">
						<div class="text-[11px] font-medium text-[var(--ink-muted)]">Gas seco a PSA</div>
						<div class="num mt-0.5 text-sm font-bold text-[var(--ink-primary)]">{S.S7.F_tot.toFixed(1)} kmol/h</div>
						<div class="num text-[10px] text-[var(--ink-muted)]">H₂ {(S.S7.y.H2 * 100).toFixed(1)}% · H₂O {(u.y_H2O_sat * 100).toFixed(2)}%</div>
					</div>
					<div class="bg-[var(--bg-plate)] p-3">
						<div class="text-[11px] font-medium text-[var(--ink-muted)]">P_sat H₂O (40°C)</div>
						<div class="num mt-0.5 text-sm font-bold text-[var(--ink-primary)]">{u.P_sat_bar.toFixed(4)} bar</div>
					</div>
					<div class="bg-[var(--cool-soft)] p-3">
						<div class="text-[11px] font-semibold text-[var(--cool-ink)]">Enfriamiento</div>
						<div class="num mt-0.5 text-sm font-bold text-[var(--cool-ink)]">{(u.Q_MJ_h / 3600).toFixed(2)} MW</div>
						<div class="num text-[10px] text-[var(--cool-ink)]">{fmtNum(u.Q_kW, 0)} kW</div>
					</div>
				{:else if equipmentId === 'PSA-101'}
					{@const u = U['PSA-101']}
					<div class="bg-[var(--h2-soft)] p-3">
						<div class="text-[11px] font-semibold text-[var(--h2-ink)]">H₂ producto (99.99%)</div>
						<div class="num mt-0.5 text-base font-extrabold text-[var(--h2-ink)]">{S.S8.F_tot.toFixed(1)} kmol/h</div>
						<div class="num text-[10px] text-[var(--h2-ink)]">{S.S8.m_tot_kg_h.toFixed(1)} kg/h · {u.P_H2.toFixed(1)} bar</div>
					</div>
					<div class="bg-[var(--fuel-soft)] p-3">
						<div class="text-[11px] font-semibold text-[var(--fuel-ink)]">Gas cola a horno (S9)</div>
						<div class="num mt-0.5 text-base font-extrabold text-[var(--fuel-ink)]">{S.S9.F_tot.toFixed(1)} kmol/h</div>
						<div class="num text-[10px] text-[var(--fuel-ink)]">LHV: {(S.S9.LHV_MJ_h / 3600).toFixed(2)} MW</div>
					</div>
				{:else if equipmentId === 'F-101'}
					{@const u = U['F-101']}
					<div class="bg-[var(--heat-soft)] p-3">
						<div class="text-[11px] font-semibold text-[var(--heat-ink)]">Demanda del horno</div>
						<div class="num mt-0.5 text-base font-extrabold text-[var(--heat-ink)]">{(u.Q_horno_MJ_h / 3600).toFixed(2)} MW</div>
						<div class="num text-[10px] text-[var(--heat-ink)]">Cola S9 cubre {u.frac_S9_pct.toFixed(1)}%</div>
					</div>
					<div class="bg-[var(--bg-plate)] p-3">
						<div class="text-[11px] font-medium text-[var(--ink-muted)]">GN suplementario (S10)</div>
						<div class="num mt-0.5 text-base font-extrabold text-[var(--ink-primary)]">{S.S10.F_tot.toFixed(2)} kmol/h</div>
						<div class="num text-[10px] text-[var(--ink-muted)]">{(u.Q_trim_MJ_h / 3600).toFixed(2)} MW LHV</div>
					</div>
					<div class="bg-[var(--bg-plate)] p-3">
						<div class="text-[11px] font-medium text-[var(--ink-muted)]">Zona convectiva</div>
						<div class="num mt-0.5 text-sm font-bold text-[var(--ink-primary)]">{(u.Q_convectiva_MJ_h / 3600).toFixed(2)} MW</div>
						<div class="text-[10px] text-[var(--ink-muted)]">Calor disponible</div>
					</div>
					<div class="bg-[var(--bg-plate)] p-3">
						<div class="text-[11px] font-medium text-[var(--ink-muted)]">Emisión CO₂</div>
						<div class="num mt-0.5 text-sm font-bold text-[var(--ink-primary)]">{sim.kpis.specific_CO2_kg_per_kgH2.toFixed(2)} kg/kg</div>
						<div class="num text-[10px] text-[var(--ink-muted)]">Aire: {(u.O2_air + u.N2_air).toFixed(0)} kmol/h</div>
					</div>
				{/if}
			</div>

			{#if equipmentId === 'F-101' && U['F-101'].Q_exceso_S9_MJ_h > 1.0}
				<div class="mb-4 flex items-start gap-2 border border-[var(--pipe-cobalt)] bg-[var(--cool-soft)] p-3 text-xs text-[var(--cool-ink)]">
					<Info class="mt-0.5 h-4 w-4 shrink-0" />
					<p>
						El gas de cola S9 cubre el 100% del horno con un excedente de
						<strong class="num">{(U['F-101'].Q_exceso_S9_MJ_h / 3600).toFixed(2)} MW</strong>
						aprovechable en caldera auxiliar.
					</p>
				</div>
			{/if}

			<!-- Mass Balance Table -->
			<div class="mb-4">
				<div class="mb-2 flex items-center justify-between">
					<h3 class="text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
						{equipmentId === 'F-101' ? 'Combustibles (kmol/h · % mol)' : 'Balance molar (kmol/h · % mol)'}
					</h3>
					{#if hiddenZeroCount > 0 || showAllSpecies}
						<button
							type="button"
							onclick={() => (showAllSpecies = !showAllSpecies)}
							class="text-[11px] font-semibold text-[var(--cool-ink)] underline transition hover:text-[var(--ink-primary)]"
						>
							{showAllSpecies ? 'Ocultar ceros' : `Ver todas (${SPECIES.length})`}
						</button>
					{/if}
				</div>

				<div class="overflow-x-auto border border-[var(--border-strong)]">
					<table class="w-full text-left text-[11px]">
						<thead class="bg-[var(--bg-shell)] text-[10px] text-white">
							<tr>
								<th class="px-3 py-2 font-semibold">Especie</th>
								{#each ioColumns as col}
									<th class="px-2.5 py-2 text-right font-semibold">{col.label}</th>
								{/each}
							</tr>
						</thead>
						<tbody class="divide-y divide-[var(--border-subtle)] bg-[var(--bg-plate)]">
							{#each visibleSpecies as sp}
								<tr class="hover:bg-[var(--bg-plate-subtle)]">
									<td class="px-3 py-1.5 font-bold text-[var(--ink-primary)]">{SPECIES_LABEL[sp]}</td>
									{#each ioColumns as col}
										<td class="num px-2.5 py-1.5 text-right text-[var(--ink-primary)]">
											{#if col.stream.n[sp] > 1e-4}
												<div class="font-semibold">{col.stream.n[sp].toFixed(2)}</div>
												<div class="text-[9.5px] text-[var(--ink-muted)]">{(col.stream.y[sp] * 100).toFixed(1)}%</div>
											{:else}
												<span class="text-[var(--border-medium)]">—</span>
											{/if}
										</td>
									{/each}
								</tr>
							{/each}
							<tr class="bg-[var(--bg-plate-subtle)] font-bold text-[var(--ink-primary)]">
								<td class="px-3 py-2">Total</td>
								{#each ioColumns as col}
									<td class="num px-2.5 py-2 text-right">{col.stream.F_tot.toFixed(1)}</td>
								{/each}
							</tr>
						</tbody>
					</table>
				</div>
			</div>

			<!-- F-101 Flue Gas Table -->
			{#if equipmentId === 'F-101'}
				{@const flue = U['F-101'].n_flue}
				{@const flueTot = flue.CO2 + flue.H2O + flue.O2 + flue.N2}
				{@const flueLabels: Record<string, string> = { CO2: 'CO₂', H2O: 'H₂O', O2: 'O₂', N2: 'N₂' }}
				<div>
					<h3 class="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
						Gases de chimenea (15% exceso aire)
					</h3>
					<div class="overflow-hidden border border-[var(--border-strong)]">
						<table class="w-full text-left text-[11px]">
							<thead class="bg-[var(--bg-shell)] text-[10px] text-white">
								<tr>
									<th class="px-3 py-2 font-semibold">Gas</th>
									<th class="px-3 py-2 text-right font-semibold">kmol/h</th>
									<th class="px-3 py-2 text-right font-semibold">% mol</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-[var(--border-subtle)] bg-[var(--bg-plate)]">
								{#each Object.entries(flue) as [sp, val]}
									<tr>
										<td class="px-3 py-1.5 font-bold text-[var(--ink-primary)]">{flueLabels[sp] ?? sp}</td>
										<td class="num px-3 py-1.5 text-right text-[var(--ink-primary)]">{val.toFixed(1)}</td>
										<td class="num px-3 py-1.5 text-right text-[var(--ink-secondary)]">
											{flueTot > 0 ? ((val / flueTot) * 100).toFixed(1) : '0.0'}%
										</td>
									</tr>
								{/each}
								<tr class="bg-[var(--bg-plate-subtle)] font-bold text-[var(--ink-primary)]">
									<td class="px-3 py-2">Total</td>
									<td class="num px-3 py-2 text-right">{flueTot.toFixed(1)}</td>
									<td class="num px-3 py-2 text-right">100%</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			{/if}
		{:else if activeTab === 'equations'}
			<div class="space-y-2.5">
				{#each doc.equations as eq}
					<div class="border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-[var(--ink-primary)]">
						<Katex math={eq} displayMode={true} />
					</div>
				{/each}
			</div>
		{:else if activeTab === 'info'}
			<div class="space-y-4">
				<p class="text-[13px] leading-relaxed text-[var(--ink-primary)]">{doc.summary}</p>
				<div class="divide-y divide-[var(--border-subtle)] border border-[var(--border-strong)] bg-[var(--bg-plate)]">
					{#each doc.bullets as b}
						<div class="p-3">
							<div class="text-xs font-bold text-[var(--ink-primary)]">{b.label}</div>
							<p class="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">{b.text}</p>
						</div>
					{/each}
				</div>
			</div>
		{:else if activeTab === 'sensitivity' && equipmentId === 'R-101'}
			<div class="space-y-3">
				{#if onOpenCurves}
					<button
						type="button"
						onclick={onOpenCurves}
						class="flex w-full items-center justify-center gap-1.5 border border-[var(--pipe-h2)] bg-[var(--h2-soft)] px-3 py-2 text-xs font-bold text-[var(--h2-ink)] transition hover:bg-[var(--h2-primary)] hover:text-white"
					>
						<TrendingUp class="h-3.5 w-3.5" />
						Ver también curvas de producción H₂ (6 variables) →
					</button>
				{/if}
				<SensitivityCharts
					{sim}
					{params}
					compact={true}
					onSelectT={(t) => onUpdateParam('T_SMR', t)}
					onSelectP={(p) => onUpdateParam('P_SMR', p)}
				/>
			</div>
		{/if}
	</div>
</aside>
