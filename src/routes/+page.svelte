<script lang="ts">
	import { onMount } from 'svelte';
	import AnalyticsModal from '$lib/components/AnalyticsModal.svelte';
	import CurvesModal from '$lib/components/CurvesModal.svelte';
	import EquipmentDrawer from '$lib/components/EquipmentDrawer.svelte';
	import PfdCanvas from '$lib/components/PfdCanvas.svelte';
	import QrModal from '$lib/components/QrModal.svelte';
	import ReactorShowcaseModal from '$lib/components/ReactorShowcaseModal.svelte';
	import StreamDrawer from '$lib/components/StreamDrawer.svelte';
	import ThermalRail from '$lib/components/ThermalRail.svelte';
	import TopHud from '$lib/components/TopHud.svelte';
	import VariablesDrawer from '$lib/components/VariablesDrawer.svelte';
	import { EQUIPMENT_ORDER } from '$lib/sim/equipmentDocs';
	import { simulatePlant } from '$lib/sim/engine';
	import { downloadExcelReport } from '$lib/sim/exportExcel';
	import { DEFAULT_PARAMS } from '$lib/sim/thermo';
	import type { EquipmentId, PlantParams, SelectionTarget, StreamId } from '$lib/sim/types';

	let params = $state<PlantParams>({ ...DEFAULT_PARAMS });
	let selection = $state<SelectionTarget | null>(null);
	let variablesOpen = $state(false);
	let analyticsOpen = $state(false);
	let curvesOpen = $state(false);
	let reactorOpen = $state(false);
	let qrOpen = $state(false);
	let analyticsTab = $state<'streams' | 'audit' | 'sensitivity' | 'thermo'>('streams');
	let theme = $state<'dark' | 'light'>('dark');
	let pfdRef: ReturnType<typeof PfdCanvas> | undefined = $state();

	onMount(() => {
		const attr = document.documentElement.getAttribute('data-theme');
		if (attr === 'light' || attr === 'dark') {
			theme = attr;
		}
	});

	function toggleTheme() {
		theme = theme === 'dark' ? 'light' : 'dark';
		document.documentElement.setAttribute('data-theme', theme);
		try {
			localStorage.setItem('smr-theme', theme);
		} catch {
			// ignore storage errors
		}
	}

	let sim = $derived(simulatePlant(params));
	let rightDrawerOpen = $derived(selection !== null);

	function updateParam<K extends keyof PlantParams>(key: K, value: PlantParams[K]) {
		params = { ...params, [key]: value };
	}

	function applyPreset(partial: Partial<PlantParams>) {
		params = { ...DEFAULT_PARAMS, ...partial };
	}

	function resetParams() {
		params = { ...DEFAULT_PARAMS };
	}

	function selectEquipment(id: EquipmentId) {
		selection = { kind: 'equipment', id };
	}

	function selectStream(id: StreamId) {
		selection = { kind: 'stream', id };
	}

	function clearSelection() {
		selection = null;
	}

	function openAnalytics(tab: 'streams' | 'audit' | 'sensitivity' | 'thermo' = 'streams') {
		analyticsTab = tab;
		analyticsOpen = true;
	}

	function handleKeydown(e: KeyboardEvent) {
		const target = e.target as HTMLElement | null;
		if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
			if (e.key === 'Escape') target.blur();
			return;
		}
		if (e.key === 'Escape') {
			if (qrOpen) qrOpen = false;
			else if (reactorOpen) reactorOpen = false;
			else if (curvesOpen) curvesOpen = false;
			else if (analyticsOpen) analyticsOpen = false;
			else if (selection) selection = null;
			else if (variablesOpen) variablesOpen = false;
		} else if (qrOpen || reactorOpen || curvesOpen || analyticsOpen) {
			return;
		} else if (e.key === '0') {
			pfdRef?.resetView();
		} else if (e.key >= '1' && e.key <= '7') {
			const idx = Number(e.key) - 1;
			selectEquipment(EQUIPMENT_ORDER[idx]);
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<main class="relative h-screen w-screen overflow-hidden bg-[var(--bg-canvas)]">
	<!-- Architectural Indigo Header -->
	<TopHud
		{sim}
		{variablesOpen}
		{theme}
		onToggleTheme={toggleTheme}
		onOpenQr={() => (qrOpen = true)}
		onToggleVariables={() => (variablesOpen = !variablesOpen)}
		onOpenCurves={() => (curvesOpen = true)}
		onOpenReactor={() => (reactorOpen = true)}
		onOpenAnalytics={openAnalytics}
		onExportExcel={() => void downloadExcelReport(sim, params)}
		onSelectEquipment={selectEquipment}
		onSelectStream={selectStream}
	/>

	<!-- Full-Stage Interactive Synoptic PFD Canvas -->
	<PfdCanvas
		bind:this={pfdRef}
		{sim}
		{selection}
		drawerOpen={rightDrawerOpen}
		leftDrawerOpen={variablesOpen}
		onSelectEquipment={selectEquipment}
		onSelectStream={selectStream}
		onClearSelection={clearSelection}
	/>

	<!-- Docked Bottom Bidirectional Thermal Profile Rail -->
	<ThermalRail {sim} {selection} onSelectEquipment={selectEquipment} />

	<!-- Left Docked Drawer: Global Process Variables -->
	{#if variablesOpen}
		<VariablesDrawer
			{params}
			{sim}
			onUpdateParam={updateParam}
			onApplyPreset={applyPreset}
			onReset={resetParams}
			onClose={() => (variablesOpen = false)}
		/>
	{/if}

	<!-- Right Docked Drawer: Focused Equipment or Stream -->
	{#if selection?.kind === 'equipment'}
		<EquipmentDrawer
			equipmentId={selection.id as EquipmentId}
			{sim}
			{params}
			onUpdateParam={updateParam}
			onSelectEquipment={selectEquipment}
			onOpenReactorShowcase={() => (reactorOpen = true)}
			onOpenCurves={() => (curvesOpen = true)}
			onClose={clearSelection}
		/>
	{:else if selection?.kind === 'stream'}
		<StreamDrawer
			streamId={selection.id as StreamId}
			{sim}
			{params}
			onUpdateParam={updateParam}
			onSelectEquipment={selectEquipment}
			onClose={clearSelection}
		/>
	{/if}

	<!-- Dedicated Modal: R-101 Conversions & Plant-Wide H2 Production Curves -->
	{#if curvesOpen}
		<CurvesModal
			{sim}
			{params}
			onUpdateParam={updateParam}
			onResetParams={resetParams}
			onClose={() => (curvesOpen = false)}
		/>
	{/if}

	<!-- Dedicated Modal: Real Industrial R-101 Visual Gallery & Interactive Cutaway -->
	{#if reactorOpen}
		<ReactorShowcaseModal
			{sim}
			{params}
			onUpdateParam={updateParam}
			onClose={() => (reactorOpen = false)}
		/>
	{/if}

	<!-- Dedicated Modal: Offline Vector QR Code to Live Site -->
	{#if qrOpen}
		<QrModal onClose={() => (qrOpen = false)} />
	{/if}

	<!-- On-Demand Global Analytics Modal -->
	{#if analyticsOpen}
		<AnalyticsModal
			{sim}
			{params}
			initialTab={analyticsTab}
			onUpdateParam={updateParam}
			onSelectEquipment={selectEquipment}
			onSelectStream={selectStream}
			onClose={() => (analyticsOpen = false)}
		/>
	{/if}
</main>
