<script lang="ts">
	import {
		AlertTriangle,
		BarChart3,
		Check,
		FileSpreadsheet,
		Flame,
		Moon,
		QrCode,
		SlidersHorizontal,
		Sun,
		TrendingUp
	} from 'lucide-svelte';
	import type { EquipmentId, SimulationResult, StreamId } from '$lib/sim/types';

	let {
		sim,
		variablesOpen,
		theme,
		onToggleTheme,
		onOpenQr,
		onToggleVariables,
		onOpenCurves,
		onOpenReactor,
		onOpenAnalytics,
		onExportExcel,
		onSelectEquipment,
		onSelectStream
	}: {
		sim: SimulationResult;
		variablesOpen: boolean;
		theme: 'dark' | 'light';
		onToggleTheme: () => void;
		onOpenQr: () => void;
		onToggleVariables: () => void;
		onOpenCurves: () => void;
		onOpenReactor: () => void;
		onOpenAnalytics: (tab?: 'streams' | 'audit' | 'sensitivity' | 'thermo') => void;
		onExportExcel: () => void;
		onSelectEquipment: (id: EquipmentId) => void;
		onSelectStream: (id: StreamId) => void;
	} = $props();

	let atomicOk = $derived(
		sim.valid &&
			sim.atomicAudit.length > 0 &&
			Math.max(...sim.atomicAudit.map((r) => Math.abs(r.diff))) < 1e-8
	);
</script>

<header
	class="fixed inset-x-0 top-0 z-30 flex h-[60px] items-center justify-between gap-2 border-b-2 border-[var(--border-strong)] bg-[var(--bg-shell)] px-3 text-[var(--ink-on-shell)] lg:px-5"
>
	<!-- Left: Plant Identity + Atomic Conservation Status -->
	<div class="flex shrink-0 items-center gap-2 lg:gap-3">
		<div class="flex items-center gap-2">
			<span
				class="inline-flex h-7 items-center bg-[var(--heat-primary)] px-2 font-mono text-xs font-extrabold tracking-wider text-white"
			>
				SMR
			</span>
			<h1 class="whitespace-nowrap text-[15px] font-bold tracking-tight text-white">Planta H₂</h1>
		</div>

		{#if atomicOk}
			<button
				type="button"
				onclick={() => onOpenAnalytics('audit')}
				title="Auditoría atómica C, H, O, N cerrada al 100.0000%"
				aria-label="Conservación atómica 100 por ciento verificada"
				class="inline-flex items-center gap-1 bg-[var(--h2-primary)] px-2 py-1 font-mono text-[11px] font-bold text-white transition hover:brightness-110"
			>
				<Check class="h-3 w-3 stroke-[2.5]" />
				<span class="hidden sm:inline">C·H·O·N</span> 100%
			</button>
		{:else if !sim.valid}
			<button
				type="button"
				onclick={onToggleVariables}
				class="inline-flex items-center gap-1 bg-[var(--heat-primary)] px-2 py-1 font-mono text-[11px] font-bold text-white"
			>
				<AlertTriangle class="h-3 w-3" />
				Σy &gt; 1.0
			</button>
		{/if}
	</div>

	<!-- Center: Live High-Contrast Projector KPIs (visible down to 1024px projectors!) -->
	{#if sim.valid}
		<nav
			aria-label="Indicadores globales de planta"
			class="hidden items-center divide-x divide-[var(--bg-shell-border)] lg:flex"
		>
			<button
				type="button"
				onclick={() => onSelectStream('S8')}
				title="H₂ 99.99%: {sim.kpis.H2_kg_h.toFixed(1)} kg/h ({sim.kpis.H2_tpd.toFixed(2)} t/d) — Ver corriente S8"
				class="px-2.5 py-1 text-left transition hover:bg-[var(--bg-shell-elevated)] xl:px-4"
			>
				<div class="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-on-shell-muted)]">
					H₂ 99.99%
				</div>
				<div class="num text-[14px] font-bold text-[var(--h2-on-shell)] xl:text-[15px]">
					{sim.kpis.H2_kmol_h.toFixed(1)} <span class="text-[10px] font-medium opacity-90">kmol/h</span>
				</div>
			</button>

			<button
				type="button"
				onclick={() => onOpenAnalytics('streams')}
				title="Eficiencia térmica global base LHV (S1 + S10)"
				class="px-2.5 py-1 text-left transition hover:bg-[var(--bg-shell-elevated)] xl:px-4"
			>
				<div class="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-on-shell-muted)]">
					Eficiencia
				</div>
				<div class="num text-[14px] font-bold text-white xl:text-[15px]">
					{sim.kpis.eta_global_LHV_pct.toFixed(1)}%
				</div>
			</button>

			<button
				type="button"
				onclick={() => onSelectEquipment('R-101')}
				title="Conversión de metano en R-101 · Conversión CO en Shift: {sim.kpis.conv_CO_shift_pct.toFixed(1)}%"
				class="px-2.5 py-1 text-left transition hover:bg-[var(--bg-shell-elevated)] xl:px-4"
			>
				<div class="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-on-shell-muted)]">
					Conv. CH₄
				</div>
				<div class="num text-[14px] font-bold text-white xl:text-[15px]">
					{sim.kpis.conv_CH4_SMR_pct.toFixed(1)}%
				</div>
			</button>

			<button
				type="button"
				onclick={() => onSelectEquipment('F-101')}
				title="Consumo LHV del horno F-101 (Carga radiante R-101: {sim.kpis.Q_R101_MW.toFixed(2)} MW)"
				class="hidden px-2.5 py-1 text-left transition hover:bg-[var(--bg-shell-elevated)] 2xl:block 2xl:px-3.5"
			>
				<div class="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-on-shell-muted)]">
					Horno
				</div>
				<div class="num text-[14px] font-bold text-white">
					{sim.kpis.Q_horno_MW.toFixed(2)} <span class="text-[10px] font-medium opacity-90">MW</span>
				</div>
			</button>

			<button
				type="button"
				onclick={() => onSelectEquipment('F-101')}
				title="Emisión específica de CO₂ en gases de chimenea ({sim.kpis.CO2_emitted_kg_h.toFixed(0)} kg/h)"
				class="hidden px-2.5 py-1 text-left transition hover:bg-[var(--bg-shell-elevated)] 2xl:block 2xl:px-3.5"
			>
				<div class="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-on-shell-muted)]">
					CO₂ Espec.
				</div>
				<div class="num text-[14px] font-bold text-white">
					{sim.kpis.specific_CO2_kg_per_kgH2.toFixed(2)}
					<span class="text-[10px] font-medium opacity-90">kg/kg</span>
				</div>
			</button>
		</nav>
	{/if}

	<!-- Right: Global Controls -->
	<div class="flex shrink-0 items-center gap-1.5">
		<button
			type="button"
			onclick={onToggleTheme}
			aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
			title={theme === 'dark' ? 'Cambiar a modo claro (proyector diurno)' : 'Cambiar a modo oscuro'}
			class="inline-flex h-9 w-9 items-center justify-center border border-[var(--bg-shell-border)] bg-[var(--bg-shell-elevated)] text-white transition hover:border-white/70"
		>
			{#if theme === 'dark'}
				<Sun class="h-4 w-4 text-amber-300" />
			{:else}
				<Moon class="h-4 w-4 text-slate-200" />
			{/if}
		</button>

		<button
			type="button"
			onclick={onOpenQr}
			aria-label="Mostrar código QR de la página web"
			title="Código QR para abrir el simulador en el celular"
			class="inline-flex h-9 items-center gap-1.5 border border-[var(--bg-shell-border)] bg-[var(--bg-shell-elevated)] px-2.5 text-xs font-semibold text-white transition hover:border-white/70"
		>
			<QrCode class="h-3.5 w-3.5" />
			<span class="hidden 2xl:inline">QR</span>
		</button>

		<button
			type="button"
			onclick={onOpenReactor}
			aria-label="Explorar reactor R-101 con vistas reales y corte interactivo"
			title="Explorar Reactor R-101: imágenes reales y funcionamiento"
			class="inline-flex h-9 items-center gap-1.5 border border-[var(--heat-primary)] bg-[var(--bg-shell-elevated)] px-2.5 text-xs font-semibold text-white transition hover:bg-[var(--heat-primary)] lg:px-3"
		>
			<Flame class="h-3.5 w-3.5 text-[var(--heat-ink)]" />
			<span class="hidden sm:inline">Reactor R-101</span>
		</button>

		<button
			type="button"
			onclick={onOpenCurves}
			disabled={!sim.valid}
			aria-label="Abrir gráficas de conversión R-101 y producción de hidrógeno"
			title="Curvas de conversión R-101 (T, P) y producción de H₂ por variable"
			class="inline-flex h-9 items-center gap-1.5 border border-[var(--h2-primary)] bg-[var(--bg-shell-elevated)] px-2.5 text-xs font-semibold text-white transition hover:bg-[var(--h2-primary)] disabled:opacity-40 lg:px-3"
		>
			<TrendingUp class="h-3.5 w-3.5 text-[var(--h2-on-shell)]" />
			<span class="hidden sm:inline">Curvas H₂</span>
		</button>

		<button
			type="button"
			onclick={onToggleVariables}
			aria-pressed={variablesOpen}
			aria-label="Abrir variables de proceso"
			title="Variables de proceso"
			class="inline-flex h-9 items-center gap-1.5 border px-2.5 text-xs font-semibold transition lg:px-3 {variablesOpen
				? 'border-white bg-white text-[var(--bg-shell)]'
				: 'border-[var(--bg-shell-border)] bg-[var(--bg-shell-elevated)] text-white hover:border-white/70'}"
		>
			<SlidersHorizontal class="h-3.5 w-3.5" />
			<span class="hidden md:inline">Variables</span>
		</button>

		<button
			type="button"
			onclick={() => onOpenAnalytics('streams')}
			aria-label="Abrir análisis y balances globales"
			title="Análisis global de planta"
			class="inline-flex h-9 items-center gap-1.5 border border-[var(--bg-shell-border)] bg-[var(--bg-shell-elevated)] px-2.5 text-xs font-semibold text-white transition hover:border-white/70 lg:px-3"
		>
			<BarChart3 class="h-3.5 w-3.5" />
			<span class="hidden xl:inline">Análisis</span>
		</button>

		<button
			type="button"
			onclick={onExportExcel}
			disabled={!sim.valid}
			aria-label="Exportar reporte completo a Excel"
			title="Descargar reporte completo multi-hoja en Excel (.xlsx)"
			class="inline-flex h-9 items-center gap-1.5 bg-[var(--heat-primary)] px-2.5 text-xs font-bold text-white transition hover:bg-[var(--heat-hover)] disabled:opacity-40 lg:px-3"
		>
			<FileSpreadsheet class="h-3.5 w-3.5" />
			<span class="hidden xl:inline">Excel</span>
		</button>
	</div>
</header>
