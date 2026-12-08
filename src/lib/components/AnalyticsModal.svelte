<script lang="ts">
	import {
		BookOpen,
		Check,
		Download,
		FileSpreadsheet,
		ShieldCheck,
		Table2,
		TrendingUp,
		X
	} from 'lucide-svelte';
	import { MAIN_STREAM_ORDER, buildEnergyBalanceRows } from '$lib/sim/engine';
	import { downloadCsvStreams, downloadExcelReport } from '$lib/sim/exportExcel';
	import { SPECIES_LABEL } from '$lib/sim/format';
	import { LHV_MOLAR, REFERENCIAS, THERMO_DB } from '$lib/sim/thermo';
	import { SPECIES, type EquipmentId, type PlantParams, type SimulationResult, type StreamId } from '$lib/sim/types';
	import Katex from './Katex.svelte';
	import SensitivityCharts from './SensitivityCharts.svelte';

	let {
		sim,
		params,
		initialTab = 'streams',
		onUpdateParam,
		onSelectEquipment,
		onSelectStream,
		onClose
	}: {
		sim: SimulationResult;
		params: PlantParams;
		initialTab?: 'streams' | 'audit' | 'sensitivity' | 'thermo';
		onUpdateParam: <K extends keyof PlantParams>(key: K, value: PlantParams[K]) => void;
		onSelectEquipment?: (id: EquipmentId) => void;
		onSelectStream?: (id: StreamId) => void;
		onClose: () => void;
	} = $props();

	let tab = $state<'streams' | 'audit' | 'sensitivity' | 'thermo'>('streams');

	$effect(() => {
		tab = initialTab;
	});

	let maxErr = $derived(
		sim.valid && sim.atomicAudit.length > 0
			? Math.max(...sim.atomicAudit.map((r) => Math.abs(r.diff)))
			: 0
	);

	let energyRows = $derived(sim.valid ? buildEnergyBalanceRows(sim) : []);

	const ENERGY_UNIT_MAP: EquipmentId[] = [
		'HDS-101',
		'E-101',
		'R-101',
		'HTS-LTS',
		'HTS-LTS',
		'V-101',
		'PSA-101',
		'F-101'
	];
</script>

<!-- Backdrop -->
<div
	role="dialog"
	aria-modal="true"
	aria-label="Análisis global de planta"
	tabindex="-1"
	class="fixed inset-0 z-40 flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 sm:p-6"
	onclick={(e) => e.target === e.currentTarget && onClose()}
	onkeydown={(e) => e.key === 'Escape' && onClose()}
>
	<div
		class="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden border-2 border-[var(--border-strong)] bg-[var(--bg-plate)]"
		style="box-shadow: var(--shadow-modal);"
	>
		<!-- Architectural Indigo Header -->
		<div class="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--border-strong)] bg-[var(--bg-shell)] px-5 py-3 text-white">
			<div class="flex items-center gap-4">
				<h2 class="text-sm font-bold uppercase tracking-wider text-white">Análisis de planta</h2>
				<div class="hidden items-center gap-1 md:flex">
					{#each [
						{ id: 'streams' as const, label: 'Corrientes', icon: Table2 },
						{ id: 'audit' as const, label: 'Balances', icon: ShieldCheck },
						{ id: 'sensitivity' as const, label: 'Sensibilidad', icon: TrendingUp },
						{ id: 'thermo' as const, label: 'Base NIST', icon: BookOpen }
					] as item}
						{@const Icon = item.icon}
						<button
							type="button"
							onclick={() => (tab = item.id)}
							class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition {tab ===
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

			<div class="flex items-center gap-1.5">
				<button
					type="button"
					onclick={() => void downloadExcelReport(sim, params)}
					disabled={!sim.valid}
					class="inline-flex items-center gap-1.5 bg-[var(--heat-primary)] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[var(--heat-hover)] disabled:opacity-40"
				>
					<FileSpreadsheet class="h-3.5 w-3.5" />
					Excel
				</button>
				<button
					type="button"
					onclick={() => downloadCsvStreams(sim)}
					disabled={!sim.valid}
					class="inline-flex items-center gap-1.5 border border-[var(--bg-shell-border)] bg-[var(--bg-shell-elevated)] px-3 py-1.5 text-xs font-semibold text-white transition hover:border-white/70 disabled:opacity-40"
				>
					<Download class="h-3.5 w-3.5" />
					CSV
				</button>
				<button
					type="button"
					onclick={onClose}
					class="ml-1 p-1.5 text-[var(--ink-on-shell-muted)] transition hover:bg-[var(--bg-shell-elevated)] hover:text-white"
					title="Cerrar (Esc)"
				>
					<X class="h-4 w-4" />
				</button>
			</div>
		</div>

		<!-- Mobile Tabs -->
		<div class="flex gap-1 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-plate-subtle)] px-4 py-2 md:hidden">
			{#each [
				{ id: 'streams' as const, label: 'Corrientes' },
				{ id: 'audit' as const, label: 'Balances' },
				{ id: 'sensitivity' as const, label: 'Sensibilidad' },
				{ id: 'thermo' as const, label: 'Base NIST' }
			] as item}
				<button
					type="button"
					onclick={() => (tab = item.id)}
					class="shrink-0 px-3 py-1.5 text-xs font-semibold {tab === item.id
						? 'bg-[var(--bg-shell)] text-white'
						: 'text-[var(--ink-secondary)]'}"
				>
					{item.label}
				</button>
			{/each}
		</div>

		<!-- Body -->
		<div class="synoptic-scroll flex-1 overflow-y-auto p-5">
			{#if !sim.valid}
				<div class="border-2 border-[var(--heat-primary)] bg-[var(--heat-soft)] p-4 text-sm font-medium text-[var(--heat-ink)]">
					{sim.error}
				</div>
			{:else if tab === 'streams'}
				<div class="overflow-x-auto border border-[var(--border-strong)]">
					<table class="w-full text-left text-xs">
						<thead class="bg-[var(--bg-shell)] text-[10px] uppercase text-white">
							<tr>
								<th class="px-3 py-2.5 font-semibold">Corriente</th>
								<th class="px-2 py-2.5 text-right font-semibold">T [°C]</th>
								<th class="px-2 py-2.5 text-right font-semibold">P [bar]</th>
								<th class="px-2 py-2.5 text-right font-semibold">kmol/h</th>
								<th class="px-2 py-2.5 text-right font-semibold">kg/h</th>
								<th class="px-2 py-2.5 text-right font-semibold">LHV [MW]</th>
								{#each SPECIES as sp}
									<th class="px-2 py-2.5 text-right font-semibold">{SPECIES_LABEL[sp]}</th>
								{/each}
							</tr>
						</thead>
						<tbody class="divide-y divide-[var(--border-subtle)] bg-[var(--bg-plate)]">
							{#each MAIN_STREAM_ORDER as sid}
								{@const s = sim.streams[sid]}
								<tr
									onclick={() => {
										if (onSelectStream) {
											onSelectStream(sid);
											onClose();
										}
									}}
									title="Clic para enfocar {s.tag} en el PFD"
									class="cursor-pointer transition hover:bg-[var(--bg-plate-subtle)]"
								>
									<td class="whitespace-nowrap px-3 py-2 text-[var(--ink-primary)]">
										<span class="font-mono font-bold">{s.tag}</span>
										<span class="ml-1.5 text-[var(--ink-secondary)]">{s.name}</span>
									</td>
									<td class="num px-2 py-2 text-right text-[var(--ink-primary)]">{s.T_C.toFixed(1)}</td>
									<td class="num px-2 py-2 text-right text-[var(--ink-primary)]">{s.P_bar.toFixed(1)}</td>
									<td class="num px-2 py-2 text-right font-bold text-[var(--ink-primary)]">{s.F_tot.toFixed(1)}</td>
									<td class="num px-2 py-2 text-right text-[var(--ink-secondary)]">{s.m_tot_kg_h.toFixed(0)}</td>
									<td class="num px-2 py-2 text-right text-[var(--ink-secondary)]">
										{s.LHV_MJ_h > 1 ? (s.LHV_MJ_h / 3600).toFixed(2) : '—'}
									</td>
									{#each SPECIES as sp}
										<td class="num px-2 py-2 text-right text-[var(--ink-secondary)]">
											{s.y[sp] > 1e-4 ? `${(s.y[sp] * 100).toFixed(1)}%` : '—'}
										</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				<p class="mt-2 text-[11px] text-[var(--ink-muted)]">
					Haz clic en cualquier fila para enfocar esa corriente directamente en el PFD.
				</p>
			{:else if tab === 'audit'}
				<div class="space-y-6">
					<!-- Atomic Conservation -->
					<div>
						<div class="mb-2.5 flex flex-wrap items-center justify-between gap-2">
							<div>
								<h3 class="text-sm font-bold text-[var(--ink-primary)]">Conservación atómica (C, H, O, N)</h3>
								<p class="text-xs text-[var(--ink-muted)]">Entradas S1 + S2 frente a salidas S6 + S8 + S9</p>
							</div>
							{#if maxErr < 1e-8}
								<span class="inline-flex items-center gap-1.5 bg-[var(--h2-primary)] px-3 py-1 font-mono text-xs font-bold text-white">
									<Check class="h-3.5 w-3.5 stroke-[2.5]" />
									Cierre 100.0000% (err {maxErr.toExponential(1)})
								</span>
							{/if}
						</div>

						<div class="overflow-x-auto border border-[var(--border-strong)]">
							<table class="w-full text-left text-xs">
								<thead class="bg-[var(--bg-shell)] text-[10px] uppercase text-white">
									<tr>
										<th class="px-3.5 py-2.5 font-semibold">Elemento</th>
										<th class="px-3.5 py-2.5 text-right font-semibold">Entrada [kmol át./h]</th>
										<th class="px-3.5 py-2.5 text-right font-semibold">Salida [kmol át./h]</th>
										<th class="px-3.5 py-2.5 text-right font-semibold">Diferencia</th>
										<th class="px-3.5 py-2.5 text-right font-semibold">Cierre</th>
									</tr>
								</thead>
								<tbody class="divide-y divide-[var(--border-subtle)] bg-[var(--bg-plate)]">
									{#each sim.atomicAudit as row}
										<tr>
											<td class="px-3.5 py-2 font-bold text-[var(--ink-primary)]">{row.element}</td>
											<td class="num px-3.5 py-2 text-right text-[var(--ink-primary)]">{row.inAtoms.toFixed(4)}</td>
											<td class="num px-3.5 py-2 text-right text-[var(--ink-primary)]">{row.outAtoms.toFixed(4)}</td>
											<td class="num px-3.5 py-2 text-right text-[var(--h2-ink)]">{row.diff.toExponential(2)}</td>
											<td class="num px-3.5 py-2 text-right font-bold text-[var(--h2-ink)]">
												{row.closurePct.toFixed(4)}%
											</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					</div>

					<!-- Thermal Balance (Bidirectionally indexed!) -->
					<div>
						<h3 class="mb-2.5 text-sm font-bold text-[var(--ink-primary)]">Balance térmico por equipo</h3>
						<div class="overflow-x-auto border border-[var(--border-strong)]">
							<table class="w-full text-left text-xs">
								<thead class="bg-[var(--bg-shell)] text-[10px] uppercase text-white">
									<tr>
										<th class="px-3.5 py-2.5 font-semibold">Equipo</th>
										<th class="px-3.5 py-2.5 text-right font-semibold">MW</th>
										<th class="px-3.5 py-2.5 text-right font-semibold">MJ/h</th>
										<th class="px-3.5 py-2.5 font-semibold">Servicio</th>
									</tr>
								</thead>
								<tbody class="divide-y divide-[var(--border-subtle)] bg-[var(--bg-plate)]">
									{#each energyRows as row, i}
										<tr
											onclick={() => {
												if (onSelectEquipment) {
													onSelectEquipment(ENERGY_UNIT_MAP[i]);
													onClose();
												}
											}}
											title="Clic para enfocar equipo en el PFD"
											class="cursor-pointer transition hover:bg-[var(--bg-plate-subtle)]"
										>
											<td class="px-3.5 py-2 font-semibold text-[var(--ink-primary)]">{row.equipo}</td>
											<td
												class="num px-3.5 py-2 text-right font-bold {row.Q_MJ_h > 0
													? 'text-[var(--heat-ink)]'
													: row.Q_MJ_h < 0
														? 'text-[var(--cool-ink)]'
														: 'text-[var(--ink-muted)]'}"
											>
												{row.Q_MJ_h > 0 ? '+' : ''}{(row.Q_MJ_h / 3600).toFixed(2)}
											</td>
											<td class="num px-3.5 py-2 text-right text-[var(--ink-secondary)]">
												{row.Q_MJ_h.toLocaleString('en-US', { maximumFractionDigits: 0 })}
											</td>
											<td class="px-3.5 py-2 text-[var(--ink-secondary)]">{row.tipo}</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					</div>
				</div>
			{:else if tab === 'sensitivity'}
				<SensitivityCharts
					{sim}
					{params}
					onSelectT={(t) => onUpdateParam('T_SMR', t)}
					onSelectP={(p) => onUpdateParam('P_SMR', p)}
				/>
			{:else if tab === 'thermo'}
				<div class="space-y-5">
					<div>
						<div class="mb-2 flex flex-wrap items-center justify-between gap-2">
							<h3 class="text-sm font-bold text-[var(--ink-primary)]">Propiedades NIST Chemistry WebBook [7]</h3>
							<Katex
								math={String.raw`C_p(T) = A + BT + CT^2 + DT^3 \;[\text{J/(mol}\cdot\text{K)}]`}
								displayMode={false}
								class="text-xs text-[var(--ink-secondary)]"
							/>
						</div>

						<div class="overflow-x-auto border border-[var(--border-strong)]">
							<table class="w-full text-left text-xs">
								<thead class="bg-[var(--bg-shell)] text-[10px] uppercase text-white">
									<tr>
										<th class="px-3 py-2 font-semibold">Especie</th>
										<th class="px-3 py-2 text-right font-semibold">MW</th>
										<th class="px-3 py-2 text-right font-semibold">ΔH°f,298</th>
										<th class="px-3 py-2 text-right font-semibold">LHV</th>
										<th class="px-3 py-2 text-right font-semibold">A</th>
										<th class="px-3 py-2 text-right font-semibold">B</th>
										<th class="px-3 py-2 text-right font-semibold">C</th>
										<th class="px-3 py-2 text-right font-semibold">D</th>
									</tr>
								</thead>
								<tbody class="divide-y divide-[var(--border-subtle)] bg-[var(--bg-plate)]">
									{#each SPECIES as sp}
										{@const spec = THERMO_DB[sp]}
										<tr>
											<td class="px-3 py-2 font-bold text-[var(--ink-primary)]">{SPECIES_LABEL[sp]}</td>
											<td class="num px-3 py-2 text-right text-[var(--ink-primary)]">{spec.MW.toFixed(2)}</td>
											<td class="num px-3 py-2 text-right text-[var(--ink-primary)]">{spec.dHf_298.toFixed(2)}</td>
											<td class="num px-3 py-2 text-right font-bold text-[var(--h2-ink)]">
												{LHV_MOLAR[sp] > 0 ? LHV_MOLAR[sp].toFixed(1) : '—'}
											</td>
											<td class="num px-3 py-2 text-right text-[var(--ink-secondary)]">{spec.Cp[0]}</td>
											<td class="num px-3 py-2 text-right text-[var(--ink-secondary)]">{spec.Cp[1].toExponential(2)}</td>
											<td class="num px-3 py-2 text-right text-[var(--ink-secondary)]">{spec.Cp[2].toExponential(2)}</td>
											<td class="num px-3 py-2 text-right text-[var(--ink-secondary)]">{spec.Cp[3].toExponential(2)}</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					</div>

					<div>
						<h3 class="mb-2 text-sm font-bold text-[var(--ink-primary)]">Referencias bibliográficas</h3>
						<ul class="space-y-1.5 border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4 text-xs leading-relaxed text-[var(--ink-secondary)]">
							{#each REFERENCIAS as ref}
								<li>{ref}</li>
							{/each}
						</ul>
					</div>
				</div>
			{/if}
		</div>
	</div>
</div>
