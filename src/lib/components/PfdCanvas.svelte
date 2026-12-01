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

	// Compact high-legibility coordinate frame (1480 x 510)
	const VB_W = 1480;
	const VB_H = 510;
	const MIN_ZOOM = 0.65;
	const MAX_ZOOM = 5.0;

	let svgEl: SVGSVGElement | undefined = $state();
	let zoom = $state(1);
	let centerX = $state(VB_W / 2);
	let centerY = $state(VB_H / 2);

	let vbW = $derived(VB_W / zoom);
	let vbH = $derived(VB_H / zoom);
	let vbX = $derived(centerX - vbW / 2);
	let vbY = $derived(centerY - vbH / 2);

	let isDragging = $state(false);
	let dragMoved = $state(false);
	let dragStartClientX = 0;
	let dragStartClientY = 0;
	let dragStartCenterX = VB_W / 2;
	let dragStartCenterY = VB_H / 2;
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
		centerX = VB_W / 2;
		centerY = VB_H / 2;
	}

	let lastLayoutKey = $state<string | null>(null);
	$effect(() => {
		const key = `${drawerOpen}-${leftDrawerOpen}`;
		if (lastLayoutKey !== null && lastLayoutKey !== key) {
			fitToViewport();
		}
		lastLayoutKey = key;
	});

	function clientToSvg(clientX: number, clientY: number): { x: number; y: number } | null {
		if (!svgEl) return null;
		const ctm = svgEl.getScreenCTM();
		if (!ctm) return null;
		const pt = svgEl.createSVGPoint();
		pt.x = clientX;
		pt.y = clientY;
		const res = pt.matrixTransform(ctm.inverse());
		return { x: res.x, y: res.y };
	}

	function clampCenter(cx: number, cy: number): { x: number; y: number } {
		const padX = VB_W * 0.45;
		const padY = VB_H * 0.55;
		return {
			x: Math.max(-padX, Math.min(VB_W + padX, cx)),
			y: Math.max(-padY, Math.min(VB_H + padY, cy))
		};
	}

	function handlePointerDown(e: PointerEvent) {
		if ((e.target as HTMLElement)?.closest('button, input, a, [data-interactive="true"]')) return;
		isDragging = true;
		dragMoved = false;
		dragStartClientX = e.clientX;
		dragStartClientY = e.clientY;
		dragStartCenterX = centerX;
		dragStartCenterY = centerY;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}

	function handlePointerMove(e: PointerEvent) {
		if (!isDragging || !svgEl) return;
		const dx = e.clientX - dragStartClientX;
		const dy = e.clientY - dragStartClientY;
		if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragMoved = true;

		const rect = svgEl.getBoundingClientRect();
		const pxPerUnit = Math.min(rect.width / vbW, rect.height / vbH);
		if (pxPerUnit > 0) {
			const next = clampCenter(
				dragStartCenterX - dx / pxPerUnit,
				dragStartCenterY - dy / pxPerUnit
			);
			centerX = next.x;
			centerY = next.y;
		}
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
		const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
		const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom * factor));
		if (nextZoom === zoom) return;

		const anchor = clientToSvg(e.clientX, e.clientY);
		if (anchor) {
			const ratio = zoom / nextZoom;
			const next = clampCenter(
				anchor.x + (centerX - anchor.x) * ratio,
				anchor.y + (centerY - anchor.y) * ratio
			);
			centerX = next.x;
			centerY = next.y;
		}
		zoom = nextZoom;
	}

	function zoomBy(factor: number) {
		zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom * factor));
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
				accent: 'var(--equip-neutral-bar)',
				frameColor: 'var(--border-strong)'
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
				accent: 'var(--steam-primary)',
				frameColor: 'var(--border-strong)'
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
				accent: 'var(--heat-primary)',
				frameColor: 'var(--pipe-heat)',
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
				accent: 'var(--syngas-primary)',
				frameColor: 'var(--border-strong)'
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
				accent: 'var(--cool-primary)',
				frameColor: 'var(--border-strong)'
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
				accent: 'var(--h2-primary)',
				frameColor: 'var(--pipe-h2)'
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
				accent: 'var(--heat-primary)',
				frameColor: 'var(--pipe-heat)'
			}
		];
	});

	interface StreamPlateSpec {
		id: StreamId;
		x: number;
		y: number;
		w: number;
		h: number;
		badgeBg: string;
		valueColor: string;
		shortTitle: string;
	}

	const STREAM_PLATES: StreamPlateSpec[] = [
		{ id: 'S1', x: 8, y: 184, w: 108, h: 68, badgeBg: 'var(--cool-primary)', valueColor: 'var(--cool-ink)', shortTitle: 'Gas nat.' },
		{ id: 'S2', x: 344, y: 40, w: 118, h: 66, badgeBg: 'var(--steam-primary)', valueColor: 'var(--steam-ink)', shortTitle: 'Vapor' },
		{ id: 'S3', x: 472, y: 74, w: 104, h: 64, badgeBg: 'var(--syngas-primary)', valueColor: 'var(--syngas-ink)', shortTitle: 'Mezcla' },
		{ id: 'S4', x: 706, y: 74, w: 104, h: 64, badgeBg: 'var(--heat-primary)', valueColor: 'var(--heat-ink)', shortTitle: 'Syngas' },
		{ id: 'S5', x: 924, y: 74, w: 104, h: 64, badgeBg: 'var(--syngas-primary)', valueColor: 'var(--syngas-ink)', shortTitle: 'Shift' },
		{ id: 'S6', x: 1006, y: 316, w: 118, h: 66, badgeBg: 'var(--steam-primary)', valueColor: 'var(--steam-ink)', shortTitle: 'Condens.' },
		{ id: 'S7', x: 1134, y: 74, w: 106, h: 64, badgeBg: 'var(--cool-primary)', valueColor: 'var(--cool-ink)', shortTitle: 'Gas seco' },
		{ id: 'S8', x: 1364, y: 184, w: 108, h: 68, badgeBg: 'var(--h2-primary)', valueColor: 'var(--h2-ink)', shortTitle: 'H₂ 99.99%' },
		{ id: 'S9', x: 822, y: 398, w: 132, h: 68, badgeBg: 'var(--fuel-primary)', valueColor: 'var(--fuel-ink)', shortTitle: 'Cola PSA' },
		{ id: 'S10', x: 358, y: 396, w: 126, h: 68, badgeBg: 'var(--fuel-primary)', valueColor: 'var(--fuel-ink)', shortTitle: 'GN trim' }
	];
</script>

<!-- Full-Stage Interactive Synoptic PFD Canvas (True SVG viewBox vector zoom — zero raster blur!) -->
<div
	role="application"
	aria-label="Carta Sinóptica PFD de Masa y Energía — Planta SMR"
	onpointerdown={handlePointerDown}
	onpointermove={handlePointerMove}
	onpointerup={handlePointerUp}
	onwheel={handleWheel}
	class="fixed inset-x-0 bottom-[66px] top-[60px] flex items-center justify-start overflow-x-auto overflow-y-hidden bg-[var(--bg-canvas)] p-2 transition-[padding] duration-200 sm:justify-center sm:overflow-hidden sm:p-3 {drawerOpen
		? 'lg:pr-[448px]'
		: ''} {leftDrawerOpen ? 'lg:pl-[356px]' : ''} {isDragging
		? 'cursor-grabbing'
		: 'cursor-grab'}"
>
	{#if !sim.valid}
		<div class="flex h-full w-full items-center justify-center p-6">
			<div class="max-w-md border-2 border-[var(--heat-primary)] bg-[var(--bg-plate)] p-6 text-center">
				<h2 class="text-base font-bold text-[var(--heat-ink)]">Composición de gas natural inválida</h2>
				<p class="mt-2 text-sm text-[var(--ink-secondary)]">{sim.error}</p>
			</div>
		</div>
	{:else}
		<div class="flex h-full min-w-[980px] items-center justify-center pb-7 sm:w-full sm:min-w-0">
			<svg
				bind:this={svgEl}
				viewBox="{vbX.toFixed(2)} {vbY.toFixed(2)} {vbW.toFixed(2)} {vbH.toFixed(2)}"
				preserveAspectRatio="xMidYMid meet"
				xmlns="http://www.w3.org/2000/svg"
				class="block h-full w-full select-none"
			>
				<defs>
					<filter id="plate-active" x="-15%" y="-15%" width="130%" height="140%">
						<feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000000" flood-opacity="0.32" />
					</filter>
					{#each [
						{ id: 'arr-cobalt', color: 'var(--pipe-cobalt)' },
						{ id: 'arr-steam', color: 'var(--pipe-steam)' },
						{ id: 'arr-amber', color: 'var(--pipe-amber)' },
						{ id: 'arr-heat', color: 'var(--pipe-heat)' },
						{ id: 'arr-h2', color: 'var(--pipe-h2)' },
						{ id: 'arr-fuel', color: 'var(--pipe-fuel)' }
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
						{ id: 'arr-lg-steam', color: 'var(--pipe-steam)' },
						{ id: 'arr-lg-amber', color: 'var(--pipe-amber)' },
						{ id: 'arr-lg-heat', color: 'var(--pipe-heat)' },
						{ id: 'arr-lg-cobalt', color: 'var(--pipe-cobalt)' },
						{ id: 'arr-lg-h2', color: 'var(--pipe-h2)' }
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
					<line x1="8" y1="26" x2="1472" y2="26" stroke="var(--bg-canvas-grid)" stroke-width="1.5" />
					<line x1="510" y1="10" x2="510" y2="498" stroke="var(--bg-canvas-grid)" stroke-width="1.2" stroke-dasharray="4,4" />
					<line x1="964" y1="10" x2="964" y2="498" stroke="var(--bg-canvas-grid)" stroke-width="1.2" stroke-dasharray="4,4" />

					<text x="12" y="18" font-size="11" font-weight="700" fill="var(--ink-muted)" letter-spacing="0.09em">
						ACONDICIONAMIENTO · 25 → 600 °C
					</text>
					<text x="522" y="18" font-size="11" font-weight="700" fill="var(--heat-ink)" letter-spacing="0.09em">
						REFORMADO SMR · SHIFT · HORNO F-101
					</text>
					<text x="976" y="18" font-size="11" font-weight="700" fill="var(--h2-ink)" letter-spacing="0.09em">
						CONDENSACIÓN Y PURIFICACIÓN H₂
					</text>
				</g>

				<!-- ==================== FLOW-SCALED PROCESS PIPES WITH PROTRUDING DIRECTION MARKERS ==================== -->
				<!-- S1 -> HDS-101 -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S1']) ? 0.2 : 1}>
					<line x1="116" y1="218" x2="128" y2="218" stroke="var(--pipe-cobalt)" stroke-width={pipeWidth(S.S1.F_tot)} />
					<line x1="116" y1="218" x2="136" y2="218" stroke="none" marker-end="url(#arr-cobalt)" />
					<line x1="116" y1="218" x2="126" y2="218" stroke="var(--pipe-dash)" stroke-width="1.5" stroke-dasharray="5,10" class="pipe-flow" />
				</g>

				<!-- HDS-101 -> E-101 (S1') -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S1_HDS']) ? 0.2 : 1}>
					<line x1="276" y1="218" x2="322" y2="218" stroke="var(--pipe-cobalt)" stroke-width={pipeWidth(S.S1_HDS.F_tot)} />
					<line x1="276" y1="218" x2="330" y2="218" stroke="none" marker-end="url(#arr-cobalt)" />
					<line x1="276" y1="218" x2="320" y2="218" stroke="var(--pipe-dash)" stroke-width="1.5" stroke-dasharray="5,10" class="pipe-flow" />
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
							fill={focusedStream === 'S1_HDS' ? 'var(--plate-selected-bg)' : 'var(--bg-plate)'}
							stroke={focusedStream === 'S1_HDS' ? 'var(--pipe-heat)' : 'var(--border-strong)'}
							stroke-width="1.5"
						/>
						<text
							x="303"
							y="193"
							text-anchor="middle"
							font-size="11"
							font-weight="700"
							fill={focusedStream === 'S1_HDS' ? '#ffffff' : 'var(--ink-primary)'}
							font-family="JetBrains Mono, monospace"
						>
							S1'
						</text>
					</g>
				</g>

				<!-- S2 -> E-101 (Steam) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S2']) ? 0.2 : 1}>
					<line x1="403" y1="106" x2="403" y2="147" stroke="var(--pipe-steam)" stroke-width={pipeWidth(S.S2.F_tot)} />
					<line x1="403" y1="106" x2="403" y2="160" stroke="none" marker-end="url(#arr-lg-steam)" />
					<line x1="403" y1="106" x2="403" y2="144" stroke="var(--pipe-dash)" stroke-width="1.8" stroke-dasharray="5,10" class="pipe-flow" />
				</g>

				<!-- E-101 -> R-101 (S3) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S3']) ? 0.2 : 1}>
					<line x1="474" y1="218" x2="528" y2="218" stroke="var(--pipe-amber)" stroke-width={pipeWidth(S.S3.F_tot)} />
					<line x1="474" y1="218" x2="541" y2="218" stroke="none" marker-end="url(#arr-lg-amber)" />
					<line x1="474" y1="218" x2="524" y2="218" stroke="var(--pipe-dash)" stroke-width="2" stroke-dasharray="6,10" class="pipe-flow" />
					<line x1="510" y1="138" x2="510" y2="210" stroke="var(--pipe-amber)" stroke-width="1.4" stroke-dasharray="3,2" />
				</g>

				<!-- R-101 -> HTS-LTS (S4 — Peak Molar Expansion!) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S4']) ? 0.2 : 1}>
					<line x1="708" y1="218" x2="762" y2="218" stroke="var(--pipe-heat)" stroke-width={pipeWidth(S.S4.F_tot)} />
					<line x1="708" y1="218" x2="775" y2="218" stroke="none" marker-end="url(#arr-lg-heat)" />
					<line x1="708" y1="218" x2="758" y2="218" stroke="var(--pipe-dash)" stroke-width="2.2" stroke-dasharray="6,10" class="pipe-flow" />
					<line x1="744" y1="138" x2="744" y2="209" stroke="var(--pipe-heat)" stroke-width="1.4" stroke-dasharray="3,2" />
				</g>

				<!-- HTS-LTS -> V-101 (S5) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S5']) ? 0.2 : 1}>
					<line x1="926" y1="218" x2="980" y2="218" stroke="var(--pipe-amber)" stroke-width={pipeWidth(S.S5.F_tot)} />
					<line x1="926" y1="218" x2="993" y2="218" stroke="none" marker-end="url(#arr-lg-amber)" />
					<line x1="926" y1="218" x2="976" y2="218" stroke="var(--pipe-dash)" stroke-width="2.2" stroke-dasharray="6,10" class="pipe-flow" />
					<line x1="964" y1="138" x2="964" y2="209" stroke="var(--pipe-amber)" stroke-width="1.4" stroke-dasharray="3,2" />
				</g>

				<!-- V-101 -> PSA-101 (S7) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S7']) ? 0.2 : 1}>
					<line x1="1134" y1="218" x2="1184" y2="218" stroke="var(--pipe-cobalt)" stroke-width={pipeWidth(S.S7.F_tot)} />
					<line x1="1134" y1="218" x2="1197" y2="218" stroke="none" marker-end="url(#arr-lg-cobalt)" />
					<line x1="1134" y1="218" x2="1180" y2="218" stroke="var(--pipe-dash)" stroke-width="2" stroke-dasharray="6,10" class="pipe-flow" />
					<line x1="1170" y1="138" x2="1170" y2="210" stroke="var(--pipe-cobalt)" stroke-width="1.4" stroke-dasharray="3,2" />
				</g>

				<!-- PSA-101 -> S8 (H2 Product 99.99%) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S8']) ? 0.2 : 1}>
					<line x1="1342" y1="218" x2="1352" y2="218" stroke="var(--pipe-h2)" stroke-width={pipeWidth(S.S8.F_tot)} />
					<line x1="1342" y1="218" x2="1362" y2="218" stroke="none" marker-end="url(#arr-lg-h2)" />
					<line x1="1342" y1="218" x2="1350" y2="218" stroke="var(--pipe-dash)" stroke-width="1.8" stroke-dasharray="5,9" class="pipe-flow" />
				</g>

				<!-- V-101 -> S6 (Condensate Water) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S6']) ? 0.2 : 1}>
					<line x1="1065" y1="274" x2="1065" y2="303" stroke="var(--pipe-steam)" stroke-width={pipeWidth(S.S6.F_tot)} />
					<line x1="1065" y1="274" x2="1065" y2="314" stroke="none" marker-end="url(#arr-lg-steam)" />
					<line x1="1065" y1="274" x2="1065" y2="300" stroke="var(--pipe-dash)" stroke-width="1.6" stroke-dasharray="5,9" class="pipe-flow" />
				</g>

				<!-- PSA-101 -> F-101 (S9 Recycle Tail Gas) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S9']) ? 0.2 : 1}>
					<polyline
						points="1271,274 1271,432 716,432"
						fill="none"
						stroke="var(--pipe-fuel)"
						stroke-width={pipeWidth(S.S9.F_tot)}
						stroke-dasharray="12,6"
						marker-end="url(#arr-fuel)"
						class="pipe-flow-slow"
					/>
				</g>

				<!-- S10 -> F-101 (Supplemental Trim Natural Gas) -->
				<g class="transition-opacity duration-200" opacity={isPipeDimmed(['S10']) ? 0.2 : 1}>
					<line x1="484" y1="430" x2="536" y2="430" stroke="var(--pipe-fuel)" stroke-width={pipeWidth(S.S10.F_tot)} marker-end="url(#arr-fuel)" />
					<line x1="484" y1="430" x2="528" y2="430" stroke="var(--pipe-dash)" stroke-width="1.4" stroke-dasharray="5,9" class="pipe-flow" />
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
							stroke="var(--pipe-heat)"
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
						fill="var(--heat-soft)"
						stroke="var(--pipe-heat)"
						stroke-width="1.6"
					/>
					<text
						x="626"
						y="333"
						text-anchor="middle"
						font-size="11.5"
						font-weight="700"
						fill="var(--heat-ink)"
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
					{@const barColor = eq.dutyKind === 'cool' ? 'var(--pipe-cobalt)' : 'var(--pipe-heat)'}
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
								stroke="var(--pipe-heat)"
								stroke-opacity="0.34"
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
							fill="var(--bg-plate)"
							stroke={isSel ? 'var(--pipe-heat)' : eq.frameColor}
							stroke-width={isSel ? '3' : eq.isPrimaryFocus ? '2.5' : '2'}
						/>
						<!-- Solid Top Bar -->
						<rect
							x={eq.x}
							y={eq.y}
							width={eq.w}
							height="27"
							fill={isSel ? 'var(--heat-primary)' : eq.accent}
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
							fill="var(--ink-primary)"
						>
							{eq.name}
						</text>
						<text
							x={eq.x + 9}
							y={eq.y + (eq.h > 120 ? 72 : 66)}
							font-size="12"
							font-weight="700"
							fill={eq.id === 'R-101' || eq.id === 'F-101'
								? 'var(--heat-ink)'
								: eq.id === 'PSA-101'
									? 'var(--h2-ink)'
									: 'var(--ink-secondary)'}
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
							fill="var(--bg-plate-subtle)"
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
								? 'var(--ink-muted)'
								: eq.dutyKind === 'cool'
									? 'var(--cool-ink)'
									: 'var(--heat-ink)'}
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
							fill="var(--ink-muted)"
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
							fill={isSel ? 'var(--plate-selected-bg)' : 'var(--bg-plate)'}
							stroke={isSel ? 'var(--pipe-heat)' : 'var(--border-strong)'}
							stroke-width={isSel ? '2.4' : '1.5'}
						/>
						<!-- Solid Corner Stream Tag Square -->
						<rect
							x={plate.x}
							y={plate.y}
							width={stream.tag.length > 2 ? 32 : 26}
							height="20"
							fill={isSel ? 'var(--heat-primary)' : plate.badgeBg}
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
							fill={isSel ? '#ffffff' : 'var(--ink-primary)'}
						>
							{plate.shortTitle}
						</text>

						<text
							x={plate.x + 7}
							y={plate.y + 37}
							font-size="10"
							font-weight="600"
							fill={isSel ? 'var(--ink-on-shell-muted)' : 'var(--ink-secondary)'}
							font-family="JetBrains Mono, monospace"
						>
							{fmtTemp(stream.T_C)} · {fmtBar(stream.P_bar)}
						</text>

						<text
							x={plate.x + 7}
							y={plate.y + (plate.h > 65 ? 56 : 53)}
							font-size="11.5"
							font-weight="700"
							fill={isSel ? 'var(--h2-on-shell)' : plate.valueColor}
							font-family="JetBrains Mono, monospace"
						>
							{stream.F_tot.toFixed(1)}
							<tspan
								font-size="9"
								font-weight="500"
								fill={isSel ? 'var(--ink-on-shell-muted)' : 'var(--ink-muted)'}
							>
								{' '}kmol/h
							</tspan>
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
			<div class="pointer-events-auto border-2 border-[var(--border-strong)] bg-[var(--bg-plate)] p-3.5 shadow-md">
				<div class="grid grid-cols-2 gap-x-5 gap-y-1.5 text-xs font-medium text-[var(--ink-primary)]">
					<div class="flex items-center gap-2">
						<span class="h-1.5 w-5 bg-[var(--pipe-cobalt)]"></span> Gas natural / seco
					</div>
					<div class="flex items-center gap-2">
						<span class="h-1.5 w-5 bg-[var(--pipe-steam)]"></span> Vapor / condensado
					</div>
					<div class="flex items-center gap-2">
						<span class="h-1.5 w-5 bg-[var(--pipe-amber)]"></span> Mezcla / shift
					</div>
					<div class="flex items-center gap-2">
						<span class="h-1.5 w-5 bg-[var(--pipe-heat)]"></span> Syngas 850°C / calor
					</div>
					<div class="flex items-center gap-2">
						<span class="h-1.5 w-5 bg-[var(--pipe-h2)]"></span> Producto H₂ 99.99%
					</div>
					<div class="flex items-center gap-2">
						<span class="h-0.5 w-5 border-t-2 border-dashed border-[var(--pipe-fuel)]"></span> Cola PSA / GN trim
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

		<div class="pointer-events-auto flex items-center gap-2.5 border border-[var(--border-strong)] bg-[var(--bg-plate)] px-2.5 py-1.5 text-xs">
			<button
				type="button"
				onclick={() => (showLegend = !showLegend)}
				class="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-primary)] transition hover:text-[var(--heat-ink)]"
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
		class="fixed bottom-[78px] right-4 z-10 flex items-center border border-[var(--border-strong)] bg-[var(--bg-plate)] transition-transform duration-200 {drawerOpen
			? 'lg:-translate-x-[440px]'
			: ''}"
	>
		<button
			type="button"
			onclick={() => zoomBy(1 / 1.18)}
			class="p-2 text-[var(--ink-primary)] transition hover:bg-[var(--bg-plate-subtle)]"
			title="Alejar"
			aria-label="Alejar diagrama"
		>
			<Minus class="h-3.5 w-3.5" />
		</button>
		<span class="num w-11 border-x border-[var(--border-subtle)] text-center text-[11px] font-semibold text-[var(--ink-primary)]">
			{Math.round(zoom * 100)}%
		</span>
		<button
			type="button"
			onclick={() => zoomBy(1.18)}
			class="p-2 text-[var(--ink-primary)] transition hover:bg-[var(--bg-plate-subtle)]"
			title="Acercar"
			aria-label="Acercar diagrama"
		>
			<Plus class="h-3.5 w-3.5" />
		</button>
		<button
			type="button"
			onclick={() => fitToViewport()}
			class="border-l border-[var(--border-subtle)] p-2 text-[var(--ink-primary)] transition hover:bg-[var(--bg-plate-subtle)]"
			title="Ajustar a la ventana (0)"
			aria-label="Ajustar diagrama a la ventana"
		>
			<Maximize2 class="h-3.5 w-3.5" />
		</button>
		{#if selection}
			<button
				type="button"
				onclick={onClearSelection}
				class="border-l border-[var(--border-subtle)] bg-[var(--heat-soft)] p-2 text-[var(--heat-ink)] transition hover:bg-[var(--heat-primary)] hover:text-white"
				title="Limpiar foco (Esc)"
				aria-label="Limpiar foco"
			>
				<RotateCcw class="h-3.5 w-3.5" />
			</button>
		{/if}
	</div>
</div>
