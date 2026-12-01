<script lang="ts">
	import { Info, Maximize2, Minus, Plus, RotateCcw } from 'lucide-svelte';
	import { EQUIPMENT_DOCS } from '$lib/sim/equipmentDocs';
	import type { EquipmentId, SelectionTarget, SimulationResult, StreamId } from '$lib/sim/types';

	let {
		sim,
		selection,
		drawerOpen,
		leftDrawerOpen = false,
		onSelectEquipment,
		onSelectStream,
		onClearSelection
	}: {
		sim: SimulationResult;
		selection: SelectionTarget | null;
		drawerOpen: boolean;
		leftDrawerOpen?: boolean;
		onSelectEquipment: (id: EquipmentId) => void;
		onSelectStream: (id: StreamId) => void;
		onClearSelection: () => void;
	} = $props();

	// Compact high-legibility coordinate frame (1480 x 510 -> ~0.95x scale on 1440px projector!)
	const VB_W = 1480;
	const VB_H = 510;

	let zoom = $state(1);
	let panX = $state(0);
	let panY = $state(0);
	let isDragging = $state(false);
	let dragMoved = $state(false);
	let dragStartX = 0;
	let dragStartY = 0;
	let panStartX = 0;
	let panStartY = 0;
	let showLegend = $state(false);
	let hasInteracted = $state(false);

	let focusedEquipment = $derived(selection?.kind === 'equipment' ? (selection.id as EquipmentId) : null);
	let focusedStream = $derived(selection?.kind === 'stream' ? (selection.id as StreamId) : null);

	$effect(() => {
		if (selection) hasInteracted = true;
	});

	let activeStreams = $derived.by(() => {
		if (focusedEquipment) return new Set<StreamId>(EQUIPMENT_DOCS[focusedEquipment].connectedStreams);
		if (focusedStream) return new Set<StreamId>([focusedStream]);
		return null;
	});

	function isEquipDimmed(id: EquipmentId): boolean {
		if (!selection) return false;
		if (focusedEquipment) {
			if (focusedEquipment === id) return false;
			if (
				(focusedEquipment === 'R-101' && id === 'F-101') ||
				(focusedEquipment === 'F-101' && id === 'R-101')
			) {
				return false;
			}
			return true;
		}
		if (focusedStream) {
			return !EQUIPMENT_DOCS[id].connectedStreams.includes(focusedStream);
		}
		return false;
	}

	function isStreamDimmed(id: StreamId): boolean {
		if (!activeStreams) return false;
		return !activeStreams.has(id);
	}

	function isPipeDimmed(streams: StreamId[]): boolean {
		if (!activeStreams) return false;
		return !streams.some((s) => activeStreams.has(s));
	}

	function fitToViewport() {
		zoom = 1;
		panX = 0;
		panY = 0;
	}

	let lastLayoutKey = $state<string | null>(null);
	$effect(() => {
		const key = `${drawerOpen}-${leftDrawerOpen}`;
		if (lastLayoutKey !== null && lastLayoutKey !== key) {
			fitToViewport();
		}
		lastLayoutKey = key;
	});

	function handlePointerDown(e: PointerEvent) {
		if ((e.target as HTMLElement)?.closest('[data-interactive="true"]')) return;
		isDragging = true;
		dragMoved = false;
		dragStartX = e.clientX;
		dragStartY = e.clientY;
		panStartX = panX;
		panStartY = panY;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}

	function handlePointerMove(e: PointerEvent) {
		if (!isDragging) return;
		const dx = e.clientX - dragStartX;
		const dy = e.clientY - dragStartY;
		if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragMoved = true;
		panX = panStartX + dx;
		panY = panStartY + dy;
	}

	function handlePointerUp(e: PointerEvent) {
		if (!isDragging) return;
		isDragging = false;
		try {
			(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
		} catch {
			// ignore
		}
		if (!dragMoved && selection) {
			onClearSelection();
		}
	}

	function handleWheel(e: WheelEvent) {
		e.preventDefault();
		const factor = e.deltaY < 0 ? 1.12 : 0.89;
		zoom = Math.max(0.65, Math.min(3.5, zoom * factor));
	}

	function zoomBy(factor: number) {
		zoom = Math.max(0.65, Math.min(3.5, zoom * factor));
	}

	export function resetView() {
		fitToViewport();
	}

	function fmtTemp(t: number): string {
		return Math.abs(t - Math.round(t)) < 0.05 ? `${Math.round(t)}°C` : `${t.toFixed(1)}°C`;
	}

	function fmtBar(p: number): string {
		return Math.abs(p - Math.round(p)) < 0.05 ? `${Math.round(p)} bar` : `${p.toFixed(1)} bar`;
	}

	function fmtSignedMw(mw: number): string {
		if (mw > 0.005) return `+${mw.toFixed(2)} MW`;
		if (mw < -0.005) return `\u2212${Math.abs(mw).toFixed(2)} MW`;
		return '0.00 MW';
	}

	let S = $derived(sim.streams);
	let U = $derived(sim.units);
	let Q_rad_MW = $derived(sim.valid ? U['R-101'].Q_MJ_h / 3600 : 0);

	// Dynamic pipe thickness proportional to live molar flow (kmol/h)
	let maxFlow = $derived(
		sim.valid
			? Math.max(S.S1.F_tot, S.S3.F_tot, S.S4.F_tot, S.S5.F_tot, S.S7.F_tot, 100)
			: 560
	);

	function pipeWidth(flow: number): number {
		if (flow <= 0.1) return 2.5;
		const norm = Math.sqrt(Math.max(0, flow) / maxFlow);
		return 3.5 + norm * 11.5;
	}

	let maxDutyMw = $derived.by(() => {
		if (!sim.valid) return 10;
		return Math.max(
			Math.abs(U['HDS-101'].Q_MJ_h / 3600),
			Math.abs(U['E-101'].Q_MJ_h / 3600),
			Math.abs(U['R-101'].Q_MJ_h / 3600),
			Math.abs(U['HTS-LTS'].Q_total_MJ_h / 3600),
			Math.abs(U['V-101'].Q_MJ_h / 3600),
			Math.abs(U['F-101'].Q_horno_MJ_h / 3600),
			1
		);
	});

	interface EquipCardSpec {
		id: EquipmentId;
		x: number;
		y: number;
		w: number;
		h: number;
		code: string;
		topRight: string;
		name: string;
		metric: string;
		dutyMw: number;
		dutyKind: 'heat' | 'cool' | 'none';
		dutyLabel: string;
		accent: string;
		frameColor: string;
		isPrimaryFocus?: boolean;
	}

	let equipCards = $derived.by((): EquipCardSpec[] => {
		if (!sim.valid) return [];
		return [
			{
				id: 'HDS-101',
				x: 138,
				y: 162,
				w: 138,
				h: 112,
				code: 'HDS-101',
				topRight: `${S.S1_HDS.T_C.toFixed(0)}°C`,
				name: 'Desulfurador',
				metric: `${S.S1.F_tot.toFixed(0)} kmol/h`,
				dutyMw: U['HDS-101'].Q_MJ_h / 3600,
				dutyKind: 'heat',
				dutyLabel: 'Calent.',
				accent: '#1a2340',
				frameColor: '#1a2340'
			},
			{
				id: 'E-101',
				x: 332,
				y: 162,
				w: 142,
				h: 112,
				code: 'E-101',
				topRight: '600°C',
				name: 'Precalentador',
				metric: `S/C ${U['E-101'].SC.toFixed(2)}`,
				dutyMw: U['E-101'].Q_MJ_h / 3600,
				dutyKind: 'heat',
				dutyLabel: 'Mezcla',
				accent: '#0e7490',
				frameColor: '#1a2340'
			},
			{
				id: 'R-101',
				x: 544,
				y: 154,
				w: 164,
				h: 126,
				code: 'R-101',
				topRight: `${S.S4.T_C.toFixed(0)}°C`,
				name: 'Reformador Ni',
				metric: `CH₄ ${U['R-101'].conv_CH4_pct.toFixed(1)}%`,
				dutyMw: U['R-101'].Q_MJ_h / 3600,
				dutyKind: 'heat',
				dutyLabel: 'Endotérm.',
				accent: '#c23822',
				frameColor: '#c23822',
				isPrimaryFocus: true
			},
			{
				id: 'HTS-LTS',
				x: 778,
				y: 162,
				w: 148,
				h: 112,
				code: 'HTS / LTS',
				topRight: `${S.S5.T_C.toFixed(0)}°C`,
				name: 'Reactores Shift',
				metric: `CO ${U['HTS-LTS'].conv_CO_total_pct.toFixed(1)}%`,
				dutyMw: U['HTS-LTS'].Q_total_MJ_h / 3600,
				dutyKind: 'cool',
				dutyLabel: 'Recup.',
				accent: '#b45309',
				frameColor: '#1a2340'
			},
			{
				id: 'V-101',
				x: 996,
				y: 162,
				w: 138,
				h: 112,
				code: 'V-101',
				topRight: `${U['V-101'].T_flash.toFixed(0)}°C`,
				name: 'Condensador',
				metric: `${S.S6.F_tot.toFixed(0)} kmol H₂O`,
				dutyMw: U['V-101'].Q_MJ_h / 3600,
				dutyKind: 'cool',
				dutyLabel: 'Flash',
				accent: '#1d4ed8',
				frameColor: '#1a2340'
			},
			{
				id: 'PSA-101',
				x: 1200,
				y: 162,
				w: 142,
				h: 112,
				code: 'PSA-101',
				topRight: `η ${(U['PSA-101'].eta_PSA * 100).toFixed(0)}%`,
				name: 'Purificador H₂',
				metric: `${S.S8.F_tot.toFixed(1)} kmol/h`,
				dutyMw: 0,
				dutyKind: 'none',
				dutyLabel: 'Isotérm.',
				accent: '#0d7a65',
				frameColor: '#0d7a65'
			},
			{
				id: 'F-101',
				x: 538,
				y: 374,
				w: 176,
				h: 114,
				code: 'F-101',
				topRight: `η ${(U['F-101'].eta_rad * 100).toFixed(0)}%`,
				name: 'Horno Radiante',
				metric: `S9 ${U['F-101'].frac_S9_pct.toFixed(0)}% · S10 ${(100 - U['F-101'].frac_S9_pct).toFixed(0)}%`,
				dutyMw: U['F-101'].Q_horno_MJ_h / 3600,
				dutyKind: 'heat',
				dutyLabel: 'LHV',
				accent: '#c23822',
				frameColor: '#c23822'
			}
		];
	});

	interface StreamPlateSpec {
		id: StreamId;
		x: number;
		y: number;
		w: number;
		h: number;
		accent: string;
		shortTitle: string;
	}

	const STREAM_PLATES: StreamPlateSpec[] = [
		{ id: 'S1', x: 8, y: 184, w: 108, h: 68, accent: '#1d4ed8', shortTitle: 'Gas nat.' },
		{ id: 'S2', x: 344, y: 40, w: 118, h: 66, accent: '#0e7490', shortTitle: 'Vapor' },
		{ id: 'S3', x: 472, y: 74, w: 104, h: 64, accent: '#b45309', shortTitle: 'Mezcla' },
		{ id: 'S4', x: 706, y: 74, w: 104, h: 64, accent: '#c23822', shortTitle: 'Syngas' },
		{ id: 'S5', x: 924, y: 74, w: 104, h: 64, accent: '#b45309', shortTitle: 'Shift' },
		{ id: 'S6', x: 1006, y: 316, w: 118, h: 66, accent: '#0e7490', shortTitle: 'Condens.' },
		{ id: 'S7', x: 1134, y: 74, w: 106, h: 64, accent: '#1d4ed8', shortTitle: 'Gas seco' },
		{ id: 'S8', x: 1364, y: 184, w: 108, h: 68, accent: '#0d7a65', shortTitle: 'H₂ 99.99%' },
		{ id: 'S9', x: 822, y: 398, w: 132, h: 68, accent: '#6d28d9', shortTitle: 'Cola PSA' },
		{ id: 'S10', x: 358, y: 396, w: 126, h: 68, accent: '#6d28d9', shortTitle: 'GN trim' }
	];
</script>

<!-- Full-Stage Interactive Synoptic PFD Canvas (between 60px Header and 66px Thermal Rail) -->
<div
	role="application"
	aria-label="Carta Sinóptica PFD de Masa y Energía — Planta SMR"
	onpointerdown={handlePointerDown}
	onpointermove={handlePointerMove}
	onpointerup={handlePointerUp}
	onwheel={handleWheel}
	class="fixed inset-x-0 bottom-[66px] top-[60px] flex items-center justify-start overflow-x-auto overflow-y-hidden bg-[var(--bg-canvas)] p-3 transition-[padding] duration-200 sm:justify-center sm:overflow-hidden sm:p-4 {drawerOpen
		? 'lg:pr-[448px]'
		: ''} {leftDrawerOpen ? 'lg:pl-[356px]' : ''} {isDragging
		? 'cursor-grabbing'
		: 'cursor-grab'}"
>
	{#if !sim.valid}
		<div class="flex h-full w-full items-center justify-center p-6">
			<div class="max-w-md border-2 border-[var(--heat-primary)] bg-white p-6 text-center">
				<h2 class="text-base font-bold text-[var(--heat-ink)]">Composición de gas natural inválida</h2>
				<p class="mt-2 text-sm text-[var(--ink-secondary)]">{sim.error}</p>
			</div>
		</div>
	{:else}
		<div
			class="flex h-full min-w-[980px] items-center justify-center pb-7 will-change-transform sm:w-full sm:min-w-0"
			style="transform: translate3d({panX}px, {panY}px, 0) scale({zoom});"
		>
			<svg
				viewBox="0 0 {VB_W} {VB_H}"
				preserveAspectRatio="xMidYMid meet"
				xmlns="http://www.w3.org/2000/svg"
				class="h-auto max-h-full w-full max-w-full overflow-visible select-none"
			>
				<defs>
					<filter id="plate-active" x="-15%" y="-15%" width="130%" height="140%">
						<feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#1a2340" flood-opacity="0.22" />
					</filter>
					{#each [
						{ id: 'arr-cobalt', color: '#1d4ed8' },
						{ id: 'arr-steam', color: '#0e7490' },
						{ id: 'arr-amber', color: '#b45309' },
						{ id: 'arr-heat', color: '#c23822' },
						{ id: 'arr-h2', color: '#0d7a65' },
						{ id: 'arr-fuel', color: '#6d28d9' }
					] as mk}
						<marker
							id={mk.id}
							viewBox="0 0 12 12"
							refX="10"
							refY="6"
							markerWidth="14"
							markerHeight="14"
							markerUnits="userSpaceOnUse"
							orient="auto-start-reverse"
						>
							<path d="M 1 1 L 11 6 L 1 11 z" fill={mk.color} />
						</marker>
					{/each}
					{#each [
						{ id: 'arr-lg-steam', color: '#0e7490' },
						{ id: 'arr-lg-amber', color: '#b45309' },
						{ id: 'arr-lg-heat', color: '#c23822' },
						{ id: 'arr-lg-cobalt', color: '#1d4ed8' },
						{ id: 'arr-lg-h2', color: '#0d7a65' }
					] as mk}
						<marker
							id={mk.id}
							viewBox="0 0 14 14"
							refX="12"
							refY="7"
							markerWidth="22"
							markerHeight="22"
							markerUnits="userSpaceOnUse"
							orient="auto-start-reverse"
						>
							<path d="M 1 1 L 13 7 L 1 13 z" fill={mk.color} />
						</marker>
					{/each}
				</defs>

				<!-- ==================== ARCHITECTURAL DRAFTING ZONES & REGISTRATION TICKS ==================== -->
				<g aria-hidden="true">
					<!-- Subtle synoptic frame lines using --bg-canvas-grid (#d8e1eb) -->
					<line x1="8" y1="26" x2="1472" y2="26" stroke="#d8e1eb" stroke-width="1.5" />
					<line x1="510" y1="10" x2="510" y2="498" stroke="#d8e1eb" stroke-width="1.2" stroke-dasharray="4,4" />
					<line x1="964" y1="10" x2="964" y2="498" stroke="#d8e1eb" stroke-width="1.2" stroke-dasharray="4,4" />

					<text x="12" y="18" font-size="11" font-weight="700" fill="#5a6884" letter-spacing="0.09em">
						ACONDICIONAMIENTO · 25 → 600 °C
					</text>
					<text x="522" y="18" font-size="11" font-weight="700" fill="#992614" letter-spacing="0.09em">
						REFORMADO SMR · SHIFT · HORNO F-101
					</text>
					<text x="976" y="18" font-size="11" font-weight="700" fill="#0d7a65" letter-spacing="0.09em">
						CONDENSACIÓN Y PURIFICACIÓN H₂
					</text>
				</g>

				<!-- ==================== FLOW-SCALED PROCESS PIPES WITH PROTRUDING DIRECTION MARKERS ==================== -->
				<!-- S1 -> HDS-101 -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S1']) ? 0.2 : 1}>
					<line x1="116" y1="218" x2="128" y2="218" stroke="#1d4ed8" stroke-width={pipeWidth(S.S1.F_tot)} />
					<line x1="116" y1="218" x2="136" y2="218" stroke="none" marker-end="url(#arr-cobalt)" />
					<line x1="116" y1="218" x2="126" y2="218" stroke="#ffffff" stroke-opacity="0.7" stroke-width="1.5" stroke-dasharray="5,10" class="pipe-flow" />
				</g>

				<!-- HDS-101 -> E-101 (S1') -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S1_HDS']) ? 0.2 : 1}>
					<line x1="276" y1="218" x2="322" y2="218" stroke="#1d4ed8" stroke-width={pipeWidth(S.S1_HDS.F_tot)} />
					<line x1="276" y1="218" x2="330" y2="218" stroke="none" marker-end="url(#arr-cobalt)" />
					<line x1="276" y1="218" x2="320" y2="218" stroke="#ffffff" stroke-opacity="0.7" stroke-width="1.5" stroke-dasharray="5,10" class="pipe-flow" />
					<g
						data-interactive="true"
						role="button"
						tabindex="0"
						onclick={() => onSelectStream('S1_HDS')}
						onkeydown={(e) => e.key === 'Enter' && onSelectStream('S1_HDS')}
						class="pfd-plate cursor-pointer"
					>
						<rect
							x="284"
							y="178"
							width="38"
							height="22"
							rx="2"
							class="plate-frame"
							fill={focusedStream === 'S1_HDS' ? '#1a2340' : '#ffffff'}
							stroke="#1a2340"
							stroke-width="1.5"
						/>
						<text
							x="303"
							y="193"
							text-anchor="middle"
							font-size="11"
							font-weight="700"
							fill={focusedStream === 'S1_HDS' ? '#ffffff' : '#1a2340'}
							font-family="JetBrains Mono, monospace"
						>
							S1'
						</text>
					</g>
				</g>

				<!-- S2 -> E-101 (Steam) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S2']) ? 0.2 : 1}>
					<line x1="403" y1="106" x2="403" y2="147" stroke="#0e7490" stroke-width={pipeWidth(S.S2.F_tot)} />
					<line x1="403" y1="106" x2="403" y2="160" stroke="none" marker-end="url(#arr-lg-steam)" />
					<line x1="403" y1="106" x2="403" y2="144" stroke="#ffffff" stroke-opacity="0.65" stroke-width="1.8" stroke-dasharray="5,10" class="pipe-flow" />
				</g>

				<!-- E-101 -> R-101 (S3) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S3']) ? 0.2 : 1}>
					<line x1="474" y1="218" x2="528" y2="218" stroke="#b45309" stroke-width={pipeWidth(S.S3.F_tot)} />
					<line x1="474" y1="218" x2="541" y2="218" stroke="none" marker-end="url(#arr-lg-amber)" />
					<line x1="474" y1="218" x2="524" y2="218" stroke="#ffffff" stroke-opacity="0.65" stroke-width="2" stroke-dasharray="6,10" class="pipe-flow" />
					<line x1="510" y1="138" x2="510" y2="210" stroke="#b45309" stroke-width="1.4" stroke-dasharray="3,2" />
				</g>

				<!-- R-101 -> HTS-LTS (S4 — Peak Molar Expansion!) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S4']) ? 0.2 : 1}>
					<line x1="708" y1="218" x2="762" y2="218" stroke="#c23822" stroke-width={pipeWidth(S.S4.F_tot)} />
					<line x1="708" y1="218" x2="775" y2="218" stroke="none" marker-end="url(#arr-lg-heat)" />
					<line x1="708" y1="218" x2="758" y2="218" stroke="#ffffff" stroke-opacity="0.7" stroke-width="2.2" stroke-dasharray="6,10" class="pipe-flow" />
					<line x1="744" y1="138" x2="744" y2="209" stroke="#c23822" stroke-width="1.4" stroke-dasharray="3,2" />
				</g>

				<!-- HTS-LTS -> V-101 (S5) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S5']) ? 0.2 : 1}>
					<line x1="926" y1="218" x2="980" y2="218" stroke="#b45309" stroke-width={pipeWidth(S.S5.F_tot)} />
					<line x1="926" y1="218" x2="993" y2="218" stroke="none" marker-end="url(#arr-lg-amber)" />
					<line x1="926" y1="218" x2="976" y2="218" stroke="#ffffff" stroke-opacity="0.65" stroke-width="2.2" stroke-dasharray="6,10" class="pipe-flow" />
					<line x1="964" y1="138" x2="964" y2="209" stroke="#b45309" stroke-width="1.4" stroke-dasharray="3,2" />
				</g>

				<!-- V-101 -> PSA-101 (S7) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S7']) ? 0.2 : 1}>
					<line x1="1134" y1="218" x2="1184" y2="218" stroke="#1d4ed8" stroke-width={pipeWidth(S.S7.F_tot)} />
					<line x1="1134" y1="218" x2="1197" y2="218" stroke="none" marker-end="url(#arr-lg-cobalt)" />
					<line x1="1134" y1="218" x2="1180" y2="218" stroke="#ffffff" stroke-opacity="0.65" stroke-width="2" stroke-dasharray="6,10" class="pipe-flow" />
					<line x1="1170" y1="138" x2="1170" y2="210" stroke="#1d4ed8" stroke-width="1.4" stroke-dasharray="3,2" />
				</g>

				<!-- PSA-101 -> S8 (H2 Product 99.99%) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S8']) ? 0.2 : 1}>
					<line x1="1342" y1="218" x2="1352" y2="218" stroke="#0d7a65" stroke-width={pipeWidth(S.S8.F_tot)} />
					<line x1="1342" y1="218" x2="1362" y2="218" stroke="none" marker-end="url(#arr-lg-h2)" />
					<line x1="1342" y1="218" x2="1350" y2="218" stroke="#ffffff" stroke-opacity="0.7" stroke-width="1.8" stroke-dasharray="5,9" class="pipe-flow" />
				</g>

				<!-- V-101 -> S6 (Condensate Water) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S6']) ? 0.2 : 1}>
					<line x1="1065" y1="274" x2="1065" y2="303" stroke="#0e7490" stroke-width={pipeWidth(S.S6.F_tot)} />
					<line x1="1065" y1="274" x2="1065" y2="314" stroke="none" marker-end="url(#arr-lg-steam)" />
					<line x1="1065" y1="274" x2="1065" y2="300" stroke="#ffffff" stroke-opacity="0.65" stroke-width="1.6" stroke-dasharray="5,9" class="pipe-flow" />
				</g>

				<!-- PSA-101 -> F-101 (S9 Recycle Tail Gas with arrowhead!) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S9']) ? 0.2 : 1}>
					<polyline
						points="1271,274 1271,432 716,432"
						fill="none"
						stroke="#6d28d9"
						stroke-width={pipeWidth(S.S9.F_tot)}
						stroke-dasharray="12,6"
						marker-end="url(#arr-fuel)"
						class="pipe-flow-slow"
					/>
				</g>

				<!-- S10 -> F-101 (Supplemental Trim Natural Gas with arrowhead!) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S10']) ? 0.2 : 1}>
					<line x1="484" y1="430" x2="536" y2="430" stroke="#6d28d9" stroke-width={pipeWidth(S.S10.F_tot)} marker-end="url(#arr-fuel)" />
					<line x1="484" y1="430" x2="528" y2="430" stroke="#ffffff" stroke-opacity="0.65" stroke-width="1.4" stroke-dasharray="5,9" class="pipe-flow" />
				</g>

				<!-- F-101 -> R-101 (Radiant Heat Flux) -->
				<g
					class="transition-opacity duration-200"
					opacity={selection && focusedEquipment !== 'R-101' && focusedEquipment !== 'F-101'
						? 0.18
						: 1}
				>
					{#each [596, 626, 656] as hx}
						<line
							x1={hx}
							y1="372"
							x2={hx}
							y2="286"
							stroke="#c23822"
							stroke-width={hx === 626 ? '3.8' : '2.6'}
							stroke-dasharray="6,5"
							marker-end="url(#arr-heat)"
							class="heat-flow"
						/>
					{/each}
					<rect
						x="564"
						y="316"
						width="124"
						height="26"
						rx="2"
						fill="#fdece9"
						stroke="#c23822"
						stroke-width="1.6"
					/>
					<text
						x="626"
						y="333"
						text-anchor="middle"
						font-size="11.5"
						font-weight="700"
						fill="#992614"
						font-family="JetBrains Mono, monospace"
					>
						Q = +{Q_rad_MW.toFixed(2)} MW
					</text>
				</g>

				<!-- ==================== 7 SYNOPTIC EQUIPMENT PLATES ==================== -->
				{#each equipCards as eq}
					{@const isSel = focusedEquipment === eq.id}
					{@const dutyPct =
						eq.dutyKind === 'none'
							? 0
							: Math.max(6, Math.min(100, (Math.abs(eq.dutyMw) / maxDutyMw) * 100))}
					{@const barColor = eq.dutyKind === 'cool' ? '#1d4ed8' : '#c23822'}
					<g
						data-interactive="true"
						role="button"
						tabindex="0"
						onclick={() => onSelectEquipment(eq.id)}
						onkeydown={(e) => e.key === 'Enter' && onSelectEquipment(eq.id)}
						class="pfd-plate cursor-pointer"
						opacity={isEquipDimmed(eq.id) ? 0.25 : 1}
						filter={isSel ? 'url(#plate-active)' : undefined}
					>
						<!-- Focal outer registration band on R-101 -->
						{#if eq.isPrimaryFocus && !isSel}
							<rect
								x={eq.x - 5}
								y={eq.y - 5}
								width={eq.w + 10}
								height={eq.h + 10}
								rx="3"
								fill="none"
								stroke="#c23822"
								stroke-opacity="0.28"
								stroke-width="2"
							/>
						{/if}

						<!-- Plate Frame -->
						<rect
							x={eq.x}
							y={eq.y}
							width={eq.w}
							height={eq.h}
							rx="2"
							class="plate-frame"
							fill="#ffffff"
							stroke={isSel ? '#c23822' : eq.frameColor}
							stroke-width={isSel ? '3' : eq.isPrimaryFocus ? '2.5' : '2'}
						/>
						<!-- Solid Top Bar (full #ffffff text for WCAG AA >= 5.3:1) -->
						<rect
							x={eq.x}
							y={eq.y}
							width={eq.w}
							height="27"
							fill={isSel ? '#c23822' : eq.accent}
						/>
						<text
							x={eq.x + 9}
							y={eq.y + 17.5}
							font-size="12"
							font-weight="700"
							fill="#ffffff"
							font-family="JetBrains Mono, monospace"
						>
							{eq.code}
						</text>
						<text
							x={eq.x + eq.w - 9}
							y={eq.y + 17.5}
							text-anchor="end"
							font-size="11"
							font-weight="600"
							fill="#ffffff"
							font-family="JetBrains Mono, monospace"
						>
							{eq.topRight}
						</text>

						<!-- Equipment Title & Primary Metric -->
						<text
							x={eq.x + 9}
							y={eq.y + (eq.h > 120 ? 52 : 47)}
							font-size="14"
							font-weight="700"
							fill="#1a2340"
						>
							{eq.name}
						</text>
						<text
							x={eq.x + 9}
							y={eq.y + (eq.h > 120 ? 72 : 66)}
							font-size="12"
							font-weight="700"
							fill={eq.id === 'R-101' || eq.id === 'F-101'
								? '#992614'
								: eq.id === 'PSA-101'
									? '#0d7a65'
									: '#3f4d6b'}
							font-family="JetBrains Mono, monospace"
						>
							{eq.metric}
						</text>

						<!-- Live Thermal Duty Bar -->
						<rect
							x={eq.x + 9}
							y={eq.y + eq.h - 32}
							width={eq.w - 18}
							height="7"
							fill="#e9eff5"
						/>
						{#if dutyPct > 0}
							<rect
								x={eq.x + 9}
								y={eq.y + eq.h - 32}
								width={((eq.w - 18) * dutyPct) / 100}
								height="7"
								fill={barColor}
							/>
						{/if}

						<text
							x={eq.x + 9}
							y={eq.y + eq.h - 10}
							font-size="11"
							font-weight="700"
							fill={eq.dutyKind === 'none'
								? '#5a6884'
								: eq.dutyKind === 'cool'
									? '#1e3a8a'
									: '#992614'}
							font-family="JetBrains Mono, monospace"
						>
							{fmtSignedMw(eq.dutyMw)}
						</text>
						<text
							x={eq.x + eq.w - 9}
							y={eq.y + eq.h - 10}
							text-anchor="end"
							font-size="10.5"
							font-weight="600"
							fill="#5a6884"
						>
							{eq.dutyLabel}
						</text>
					</g>
				{/each}

				<!-- ==================== 10 HIGH-CONTRAST STREAM PLATES ==================== -->
				{#each STREAM_PLATES as plate}
					{@const stream = S[plate.id]}
					{@const isSel = focusedStream === plate.id}
					<g
						data-interactive="true"
						role="button"
						tabindex="0"
						onclick={() => onSelectStream(plate.id)}
						onkeydown={(e) => e.key === 'Enter' && onSelectStream(plate.id)}
						class="pfd-plate cursor-pointer"
						opacity={isStreamDimmed(plate.id) ? 0.22 : 1}
						filter={isSel ? 'url(#plate-active)' : undefined}
					>
						<rect
							x={plate.x}
							y={plate.y}
							width={plate.w}
							height={plate.h}
							rx="2"
							class="plate-frame"
							fill={isSel ? '#1a2340' : '#ffffff'}
							stroke={isSel ? '#c23822' : '#1a2340'}
							stroke-width={isSel ? '2.4' : '1.5'}
						/>
						<!-- Solid Corner Stream Tag Square -->
						<rect
							x={plate.x}
							y={plate.y}
							width={stream.tag.length > 2 ? 32 : 26}
							height="20"
							fill={isSel ? '#c23822' : plate.accent}
						/>
						<text
							x={plate.x + (stream.tag.length > 2 ? 16 : 13)}
							y={plate.y + 13.5}
							text-anchor="middle"
							font-size="10"
							font-weight="800"
							fill="#ffffff"
							font-family="JetBrains Mono, monospace"
						>
							{stream.tag}
						</text>
						<text
							x={plate.x + (stream.tag.length > 2 ? 37 : 31)}
							y={plate.y + 14}
							font-size="10.5"
							font-weight="700"
							fill={isSel ? '#ffffff' : '#1a2340'}
						>
							{plate.shortTitle}
						</text>

						<text
							x={plate.x + 7}
							y={plate.y + 37}
							font-size="10"
							font-weight="600"
							fill={isSel ? '#b8c6e0' : '#3f4d6b'}
							font-family="JetBrains Mono, monospace"
						>
							{fmtTemp(stream.T_C)} · {fmtBar(stream.P_bar)}
						</text>

						<text
							x={plate.x + 7}
							y={plate.y + (plate.h > 65 ? 56 : 53)}
							font-size="11.5"
							font-weight="700"
							fill={isSel ? '#6ee7d4' : plate.accent}
							font-family="JetBrains Mono, monospace"
						>
							{stream.F_tot.toFixed(1)}
							<tspan font-size="9" font-weight="500" fill={isSel ? '#b8c6e0' : '#5a6884'}> kmol/h</tspan>
						</text>
					</g>
				{/each}
			</svg>
		</div>
	{/if}

	<!-- Bottom-Left Canvas Legend Control -->
	<div
		class="pointer-events-none fixed bottom-[78px] left-4 z-10 flex flex-col items-start gap-2 transition-transform duration-200 {leftDrawerOpen
			? 'lg:translate-x-[344px]'
			: ''}"
	>
		{#if showLegend}
			<div class="pointer-events-auto border-2 border-[var(--border-strong)] bg-white p-3.5 shadow-md">
				<div class="grid grid-cols-2 gap-x-5 gap-y-1.5 text-xs font-medium text-[var(--ink-primary)]">
					<div class="flex items-center gap-2">
						<span class="h-1.5 w-5 bg-[var(--cool-primary)]"></span> Gas natural / seco
					</div>
					<div class="flex items-center gap-2">
						<span class="h-1.5 w-5 bg-[var(--steam-primary)]"></span> Vapor / condensado
					</div>
					<div class="flex items-center gap-2">
						<span class="h-1.5 w-5 bg-[var(--syngas-primary)]"></span> Mezcla / shift
					</div>
					<div class="flex items-center gap-2">
						<span class="h-1.5 w-5 bg-[var(--heat-primary)]"></span> Syngas 850°C / calor
					</div>
					<div class="flex items-center gap-2">
						<span class="h-1.5 w-5 bg-[var(--h2-primary)]"></span> Producto H₂ 99.99%
					</div>
					<div class="flex items-center gap-2">
						<span class="h-0.5 w-5 border-t-2 border-dashed border-[var(--fuel-primary)]"></span> Cola PSA / GN trim
					</div>
				</div>
				<div class="mt-2.5 border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--ink-secondary)]">
					<strong>Grosor de línea</strong> ∝ flujo molar (kmol/h) · <strong>Barras</strong> = carga térmica (MW)
				</div>
				<div class="mt-1.5 text-[11px] text-[var(--ink-muted)]">
					Atajos: <kbd class="border border-[var(--border-subtle)] bg-[var(--bg-plate-subtle)] px-1 font-mono text-[10px]">1</kbd>–<kbd
						class="border border-[var(--border-subtle)] bg-[var(--bg-plate-subtle)] px-1 font-mono text-[10px]">7</kbd
					>
					equipos · <kbd class="border border-[var(--border-subtle)] bg-[var(--bg-plate-subtle)] px-1 font-mono text-[10px]">0</kbd> centrar ·
					<kbd class="border border-[var(--border-subtle)] bg-[var(--bg-plate-subtle)] px-1 font-mono text-[10px]">Esc</kbd> cerrar
				</div>
			</div>
		{/if}

		<div class="pointer-events-auto flex items-center gap-2.5 border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-xs">
			<button
				type="button"
				onclick={() => (showLegend = !showLegend)}
				class="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-primary)] transition hover:text-[var(--heat-primary)]"
			>
				<Info class="h-3.5 w-3.5" />
				Leyenda
			</button>
			{#if !hasInteracted}
				<span class="hidden text-[var(--border-medium)] sm:inline">|</span>
				<span class="hidden text-[11px] font-medium text-[var(--ink-secondary)] sm:inline">
					Grosor ∝ flujo molar · Haz clic en un equipo o corriente
				</span>
			{/if}
		</div>
	</div>

	<!-- Bottom-Right Zoom & Fit Toolbar -->
	<div
		class="fixed bottom-[78px] right-4 z-10 flex items-center border border-[var(--border-strong)] bg-white transition-transform duration-200 {drawerOpen
			? 'lg:-translate-x-[440px]'
			: ''}"
	>
		<button
			type="button"
			onclick={() => zoomBy(0.88)}
			class="p-2 text-[var(--ink-primary)] transition hover:bg-[var(--bg-plate-subtle)]"
			title="Alejar"
		>
			<Minus class="h-3.5 w-3.5" />
		</button>
		<span class="num w-11 border-x border-[var(--border-subtle)] text-center text-[11px] font-semibold text-[var(--ink-primary)]">
			{Math.round(zoom * 100)}%
		</span>
		<button
			type="button"
			onclick={() => zoomBy(1.14)}
			class="p-2 text-[var(--ink-primary)] transition hover:bg-[var(--bg-plate-subtle)]"
			title="Acercar"
		>
			<Plus class="h-3.5 w-3.5" />
		</button>
		<button
			type="button"
			onclick={() => fitToViewport()}
			class="border-l border-[var(--border-subtle)] p-2 text-[var(--ink-primary)] transition hover:bg-[var(--bg-plate-subtle)]"
			title="Ajustar a la ventana (0)"
		>
			<Maximize2 class="h-3.5 w-3.5" />
		</button>
		{#if selection}
			<button
				type="button"
				onclick={onClearSelection}
				class="border-l border-[var(--border-subtle)] bg-[var(--heat-soft)] p-2 text-[var(--heat-primary)] transition hover:bg-[var(--heat-primary)] hover:text-white"
				title="Limpiar foco (Esc)"
			>
				<RotateCcw class="h-3.5 w-3.5" />
			</button>
		{/if}
	</div>
</div>
