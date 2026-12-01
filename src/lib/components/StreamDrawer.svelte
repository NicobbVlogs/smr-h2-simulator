<script lang="ts">
	import { ArrowRight, ChevronDown, Droplets, Wind, X } from 'lucide-svelte';
	import { EQUIPMENT_DOCS } from '$lib/sim/equipmentDocs';
	import { SPECIES_LABEL } from '$lib/sim/format';
	import { SPECIES, type EquipmentId, type PlantParams, type SimulationResult, type Species, type StreamId } from '$lib/sim/types';

	let {
		streamId,
		sim,
		params,
		onUpdateParam,
		onSelectEquipment,
		onClose
	}: {
		streamId: StreamId;
		sim: SimulationResult;
		params: PlantParams;
		onUpdateParam: <K extends keyof PlantParams>(key: K, value: PlantParams[K]) => void;
		onSelectEquipment: (id: EquipmentId) => void;
		onClose: () => void;
	} = $props();

	const SP_COLORS: Record<Species, string> = {
		H2: 'var(--pipe-h2)',
		H2O: 'var(--pipe-steam)',
		CH4: 'var(--pipe-fuel)',
		CO: 'var(--pipe-heat)',
		CO2: 'var(--pipe-amber)',
		C2H6: 'var(--pipe-cobalt)',
		C3H8: '#ec4899',
		N2: 'var(--ink-muted)'
	};

	const STREAM_LINKS: Record<StreamId, { from?: EquipmentId; to?: EquipmentId }> = {
		S1: { to: 'HDS-101' },
		S1_HDS: { from: 'HDS-101', to: 'E-101' },
		S2: { to: 'E-101' },
		S3: { from: 'E-101', to: 'R-101' },
		S4: { from: 'R-101', to: 'HTS-LTS' },
		S4_HTS: { from: 'HTS-LTS', to: 'HTS-LTS' },
		S5: { from: 'HTS-LTS', to: 'V-101' },
		S6: { from: 'V-101' },
		S7: { from: 'V-101', to: 'PSA-101' },
		S8: { from: 'PSA-101' },
		S9: { from: 'PSA-101', to: 'F-101' },
		S10: { to: 'F-101' }
	};

	let showFullTable = $state(false);
	let stream = $derived(sim.valid ? sim.streams[streamId] : null);
	let links = $derived(STREAM_LINKS[streamId]);

	let activeSpecies = $derived.by(() => {
		if (!stream) return [];
		return SPECIES.map((sp) => ({
			sp,
			n: stream.n[sp],
			pct: stream.y[sp] * 100
		}))
			.filter((r) => r.n > 1e-6)
			.sort((a, b) => b.pct - a.pct);
	});
</script>

{#if stream}
	<aside
		aria-label="Inspector de corriente {stream.tag}"
		class="fixed bottom-[66px] right-0 top-[60px] z-20 flex w-full max-w-[404px] flex-col border-l-2 border-[var(--border-strong)] bg-[var(--bg-plate)]"
		style="box-shadow: var(--shadow-drawer);"
	>
		<!-- Header -->
		<div class="border-b-2 border-[var(--border-strong)]">
			<div class="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-plate-subtle)] px-4 py-2">
				<div class="flex items-center gap-2">
					<span class="bg-[var(--bg-shell)] px-2 py-0.5 font-mono text-xs font-extrabold text-white">
						{stream.tag}
					</span>
					<span
						class="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold {stream.phase ===
						'liquid_water'
							? 'bg-[var(--steam-soft)] text-[var(--steam-ink)]'
							: 'border border-[var(--border-subtle)] bg-[var(--bg-plate)] text-[var(--ink-secondary)]'}"
					>
						{#if stream.phase === 'liquid_water'}
							<Droplets class="h-3 w-3" /> Líquido
						{:else}
							<Wind class="h-3 w-3" /> Gas
						{/if}
					</span>
				</div>
				<button
					type="button"
					onclick={onClose}
					class="p-1 text-[var(--ink-secondary)] transition hover:bg-[var(--bg-plate)] hover:text-[var(--ink-primary)]"
					title="Cerrar (Esc)"
				>
					<X class="h-4 w-4" />
				</button>
			</div>

			<div class="px-4 py-3">
				<h2 class="text-base font-bold text-[var(--ink-primary)]">{stream.name}</h2>

				<div class="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
					{#if links.from}
						<button
							type="button"
							onclick={() => onSelectEquipment(links.from!)}
							class="border border-[var(--border-strong)] bg-[var(--bg-plate-subtle)] px-2 py-0.5 font-mono font-bold text-[var(--ink-primary)] transition hover:bg-[var(--bg-shell)] hover:text-white"
						>
							{EQUIPMENT_DOCS[links.from].code}
						</button>
					{/if}
					{#if links.from && links.to}
						<ArrowRight class="h-3 w-3 text-[var(--ink-muted)]" />
					{/if}
					{#if links.to}
						<button
							type="button"
							onclick={() => onSelectEquipment(links.to!)}
							class="border border-[var(--border-strong)] bg-[var(--bg-plate-subtle)] px-2 py-0.5 font-mono font-bold text-[var(--ink-primary)] transition hover:bg-[var(--bg-shell)] hover:text-white"
						>
							{EQUIPMENT_DOCS[links.to].code}
						</button>
					{/if}
				</div>
			</div>
		</div>

		<!-- Body -->
		<div class="synoptic-scroll flex-1 space-y-5 overflow-y-auto px-4 py-4">
			{#if streamId === 'S1'}
				<div class="border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5">
					<div class="flex justify-between text-xs">
						<label for="s1-fgn" class="font-semibold text-[var(--ink-primary)]">Flujo de gas natural</label>
						<span class="num font-bold text-[var(--ink-primary)]">{params.F_GN.toFixed(0)} kmol/h</span>
					</div>
					<input
						id="s1-fgn"
						type="range"
						min="10"
						max="500"
						step="10"
						value={params.F_GN}
						oninput={(e) => onUpdateParam('F_GN', Number(e.currentTarget.value))}
						class="synoptic-range mt-2"
					/>
				</div>
			{/if}

			<!-- State Grid -->
			<div class="grid grid-cols-2 gap-px border border-[var(--border-strong)] bg-[var(--border-subtle)]">
				<div class="bg-[var(--bg-plate)] p-3">
					<div class="text-[11px] font-medium text-[var(--ink-muted)]">Temperatura</div>
					<div class="num mt-0.5 text-sm font-bold text-[var(--ink-primary)]">{stream.T_C.toFixed(1)} °C</div>
				</div>
				<div class="bg-[var(--bg-plate)] p-3">
					<div class="text-[11px] font-medium text-[var(--ink-muted)]">Presión</div>
					<div class="num mt-0.5 text-sm font-bold text-[var(--ink-primary)]">{stream.P_bar.toFixed(1)} bar</div>
				</div>
				<div class="bg-[var(--bg-plate)] p-3">
					<div class="text-[11px] font-medium text-[var(--ink-muted)]">Flujo molar</div>
					<div class="num mt-0.5 text-sm font-bold text-[var(--ink-primary)]">{stream.F_tot.toFixed(2)} kmol/h</div>
					<div class="num text-[10px] text-[var(--ink-muted)]">{stream.m_tot_kg_h.toFixed(1)} kg/h</div>
				</div>
				<div class="bg-[var(--bg-plate)] p-3">
					<div class="text-[11px] font-medium text-[var(--ink-muted)]">Poder calorífico</div>
					<div class="num mt-0.5 text-sm font-bold text-[var(--ink-primary)]">{(stream.LHV_MJ_h / 3600).toFixed(2)} MW</div>
					<div class="num text-[10px] text-[var(--ink-muted)]">
						{stream.LHV_MJ_h.toLocaleString('en-US', { maximumFractionDigits: 0 })} MJ/h
					</div>
				</div>
			</div>

			<!-- Composition Bars -->
			<div>
				<h3 class="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
					Composición molar
				</h3>
				{#if activeSpecies.length === 0}
					<div class="border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--ink-muted)]">
						Sin flujo en las condiciones actuales.
					</div>
				{:else}
					<div class="space-y-3 border border-[var(--border-strong)] bg-[var(--bg-plate)] p-3.5">
						{#each activeSpecies as item}
							<div>
								<div class="flex items-center justify-between text-xs">
									<span class="font-bold text-[var(--ink-primary)]">{SPECIES_LABEL[item.sp]}</span>
									<span class="num text-[11px] text-[var(--ink-secondary)]">
										<strong class="text-[var(--ink-primary)]">{item.pct.toFixed(2)}%</strong> · {item.n.toFixed(2)} kmol/h
									</span>
								</div>
								<div class="mt-1 h-2 w-full bg-[var(--bg-plate-subtle)]">
									<div
										class="h-full transition-all duration-200"
										style="width: {Math.max(2, item.pct)}%; background: {SP_COLORS[item.sp]}"
									></div>
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</div>

			<!-- Progressive Disclosure: Exact 8-species table -->
			<div class="border-t border-[var(--border-subtle)] pt-3">
				<button
					type="button"
					onclick={() => (showFullTable = !showFullTable)}
					class="flex w-full items-center justify-between text-xs font-semibold text-[var(--ink-secondary)] transition hover:text-[var(--ink-primary)]"
				>
					<span>Tabla exacta (8 especies, 4 dec.)</span>
					<ChevronDown class="h-3.5 w-3.5 transition-transform {showFullTable ? 'rotate-180' : ''}" />
				</button>

				{#if showFullTable}
					<div class="mt-2.5 overflow-hidden border border-[var(--border-strong)]">
						<table class="w-full text-left text-[11px]">
							<thead class="bg-[var(--bg-shell)] text-[10px] text-white">
								<tr>
									<th class="px-3 py-1.5 font-semibold">Especie</th>
									<th class="px-3 py-1.5 text-right font-semibold">kmol/h</th>
									<th class="px-3 py-1.5 text-right font-semibold">% mol</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-[var(--border-subtle)] bg-[var(--bg-plate)]">
								{#each SPECIES as sp}
									<tr>
										<td class="px-3 py-1 font-semibold text-[var(--ink-primary)]">{SPECIES_LABEL[sp]}</td>
										<td class="num px-3 py-1 text-right text-[var(--ink-primary)]">{stream.n[sp].toFixed(4)}</td>
										<td class="num px-3 py-1 text-right text-[var(--ink-muted)]">
											{(stream.y[sp] * 100).toFixed(2)}%
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					<div class="mt-2 flex justify-between text-[11px] text-[var(--ink-muted)]">
						<span>Entalpía absoluta (H)</span>
						<span class="num font-semibold text-[var(--ink-primary)]">
							{stream.H_MJ_h.toLocaleString('en-US', { maximumFractionDigits: 0 })} MJ/h
						</span>
					</div>
				{/if}
			</div>
		</div>
	</aside>
{/if}
