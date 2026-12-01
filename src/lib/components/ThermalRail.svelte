<script lang="ts">
	import type { EquipmentId, SelectionTarget, SimulationResult } from '$lib/sim/types';

	let {
		sim,
		selection,
		onSelectEquipment
	}: {
		sim: SimulationResult;
		selection: SelectionTarget | null;
		onSelectEquipment: (id: EquipmentId) => void;
	} = $props();

	interface ThermalCell {
		id: string;
		unitId: EquipmentId;
		label: string;
		mw: number;
		polarity: 'heat' | 'cool' | 'avail';
	}

	let cells = $derived.by((): ThermalCell[] => {
		if (!sim.valid) return [];
		const u = sim.units;
		return [
			{
				id: 'e101',
				unitId: 'E-101',
				label: 'E-101 Precalent.',
				mw: u['E-101'].Q_MJ_h / 3600,
				polarity: 'heat'
			},
			{
				id: 'r101',
				unitId: 'R-101',
				label: 'R-101 Radiante',
				mw: u['R-101'].Q_MJ_h / 3600,
				polarity: 'heat'
			},
			{
				id: 'shift',
				unitId: 'HTS-LTS',
				label: 'WHB + Inter-Shift',
				mw: u['HTS-LTS'].Q_total_MJ_h / 3600,
				polarity: 'cool'
			},
			{
				id: 'v101',
				unitId: 'V-101',
				label: 'V-101 Flash 40°C',
				mw: u['V-101'].Q_MJ_h / 3600,
				polarity: 'cool'
			},
			{
				id: 'f101',
				unitId: 'F-101',
				label: 'F-101 Horno LHV',
				mw: u['F-101'].Q_horno_MJ_h / 3600,
				polarity: 'heat'
			},
			{
				id: 'conv',
				unitId: 'F-101',
				label: 'Zona Convectiva',
				mw: u['F-101'].Q_convectiva_MJ_h / 3600,
				polarity: 'avail'
			}
		];
	});

	let maxAbsMw = $derived(
		cells.length > 0 ? Math.max(...cells.map((c) => Math.abs(c.mw)), 0.1) : 1
	);

	let focusedEq = $derived(selection?.kind === 'equipment' ? (selection.id as EquipmentId) : null);

	function fmtSignedMw(mw: number): string {
		if (mw > 0.005) return `+${mw.toFixed(2)} MW`;
		if (mw < -0.005) return `\u2212${Math.abs(mw).toFixed(2)} MW`;
		return '0.00 MW';
	}
</script>

{#if sim.valid}
	<footer
		aria-label="Perfil térmico vivo de la planta"
		class="fixed inset-x-0 bottom-0 z-20 flex h-[66px] items-stretch border-t-2 border-[var(--border-strong)] bg-[var(--bg-plate)]"
	>
		<!-- Title Cell -->
		<div
			class="hidden w-[156px] shrink-0 flex-col justify-center border-r border-[var(--border-subtle)] bg-[var(--bg-plate-subtle)] px-4 lg:flex"
		>
			<span class="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
				Perfil Térmico
			</span>
			<span class="text-[10px] font-medium text-[var(--ink-muted)]">Clic para enfocar</span>
		</div>

		<!-- Single-Row Horizontally Scrollable 6-Stage Track (zero vertical clipping on mobile!) -->
		<div class="synoptic-scroll flex flex-1 flex-nowrap divide-x divide-[var(--border-subtle)] overflow-x-auto overflow-y-hidden">
			{#each cells as cell}
				{@const isActive =
					focusedEq === cell.unitId && !(cell.id === 'conv' && focusedEq === 'F-101')}
				{@const pct = Math.min(100, (Math.abs(cell.mw) / maxAbsMw) * 100)}
				<button
					type="button"
					onclick={() => onSelectEquipment(cell.unitId)}
					class="flex min-w-[144px] flex-1 shrink-0 flex-col justify-center px-3 py-2 text-left transition {isActive
						? 'bg-[var(--plate-selected-bg)] text-white ring-1 ring-inset ring-[var(--heat-primary)]'
						: 'bg-[var(--bg-plate)] hover:bg-[var(--bg-plate-subtle)]'}"
				>
					<div class="flex items-center justify-between gap-1.5">
						<span
							class="truncate text-[10.5px] font-semibold {isActive
								? 'text-[var(--ink-on-shell-muted)]'
								: 'text-[var(--ink-muted)]'}"
						>
							{cell.label}
						</span>
						<span
							class="inline-block h-2 w-2 shrink-0 {cell.polarity === 'heat'
								? 'bg-[var(--pipe-heat)]'
								: cell.polarity === 'cool'
									? 'bg-[var(--pipe-cobalt)]'
									: 'bg-[var(--pipe-h2)]'}"
						></span>
					</div>

					<div
						class="num mt-0.5 text-[14px] font-bold {isActive
							? 'text-white'
							: cell.polarity === 'heat'
								? 'text-[var(--heat-ink)]'
								: cell.polarity === 'cool'
									? 'text-[var(--cool-ink)]'
									: 'text-[var(--h2-ink)]'}"
					>
						{fmtSignedMw(cell.mw)}
					</div>

					<div
						class="mt-1 h-[4px] w-full {isActive
							? 'bg-white/20'
							: 'bg-[var(--bg-plate-subtle)]'}"
					>
						<div
							class="h-full transition-all duration-200 {cell.polarity === 'heat'
								? 'bg-[var(--pipe-heat)]'
								: cell.polarity === 'cool'
									? 'bg-[var(--pipe-cobalt)]'
									: 'bg-[var(--pipe-h2)]'}"
							style="width: {Math.max(4, pct)}%"
						></div>
					</div>
				</button>
			{/each}
		</div>
	</footer>
{/if}
