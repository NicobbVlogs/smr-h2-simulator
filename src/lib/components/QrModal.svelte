<script lang="ts">
	import { Check, Copy, ExternalLink, QrCode, X } from 'lucide-svelte';
	import QRCode from 'qrcode';
	import { onMount } from 'svelte';

	const SITE_URL = 'https://nicobbvlogs.github.io/smr-h2-simulator/';

	let { onClose }: { onClose: () => void } = $props();

	let svgMarkup = $state('');
	let copied = $state(false);

	onMount(async () => {
		try {
			svgMarkup = await QRCode.toString(SITE_URL, {
				type: 'svg',
				margin: 2,
				errorCorrectionLevel: 'M',
				color: {
					dark: '#1a2340',
					light: '#ffffff'
				}
			});
		} catch {
			svgMarkup = '';
		}
	});

	async function copyUrl() {
		try {
			await navigator.clipboard.writeText(SITE_URL);
			copied = true;
			setTimeout(() => {
				copied = false;
			}, 2000);
		} catch {
			// ignore clipboard errors
		}
	}
</script>

<!-- Backdrop -->
<div
	role="dialog"
	aria-modal="true"
	aria-label="Código QR del simulador Planta H₂ SMR"
	tabindex="-1"
	class="fixed inset-0 z-40 flex items-center justify-center bg-[var(--backdrop-scrim)] p-4"
	onclick={(e) => e.target === e.currentTarget && onClose()}
	onkeydown={(e) => e.key === 'Escape' && onClose()}
>
	<div
		class="w-full max-w-sm overflow-hidden border-2 border-[var(--border-strong)] bg-[var(--bg-plate)]"
		style="box-shadow: var(--shadow-modal);"
	>
		<!-- Architectural Header -->
		<div class="flex items-center justify-between border-b-2 border-[var(--border-strong)] bg-[var(--bg-shell)] px-4 py-3 text-white">
			<div class="flex items-center gap-2">
				<span class="inline-flex h-6 w-6 items-center justify-center bg-[var(--h2-primary)] text-white">
					<QrCode class="h-3.5 w-3.5" />
				</span>
				<h2 class="text-xs font-bold uppercase tracking-wider text-white">
					Acceso Móvil · Código QR
				</h2>
			</div>
			<button
				type="button"
				onclick={onClose}
				class="p-1 text-[var(--ink-on-shell-muted)] transition hover:bg-[var(--bg-shell-elevated)] hover:text-white"
				title="Cerrar (Esc)"
				aria-label="Cerrar código QR"
			>
				<X class="h-4 w-4" />
			</button>
		</div>

		<!-- Body -->
		<div class="flex flex-col items-center p-5 text-center">
			<!-- Pure white quiet-zone plate for instant camera scanning in both dark & light mode -->
			<div class="w-full max-w-[260px] border-2 border-[var(--border-strong)] bg-white p-3">
				{#if svgMarkup}
					<div class="aspect-square w-full [&>svg]:h-full [&>svg]:w-full">
						{@html svgMarkup}
					</div>
				{:else}
					<div class="flex aspect-square w-full items-center justify-center text-xs text-slate-500">
						Generando QR…
					</div>
				{/if}
			</div>

			<p class="mt-3.5 text-xs font-medium text-[var(--ink-secondary)]">
				Escanea con la cámara para abrir el simulador interactivo en vivo.
			</p>

			<div class="mt-3 w-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[11px] font-semibold text-[var(--ink-primary)] break-all">
				{SITE_URL}
			</div>

			<div class="mt-3 grid w-full grid-cols-2 gap-2">
				<button
					type="button"
					onclick={copyUrl}
					class="inline-flex items-center justify-center gap-1.5 border border-[var(--border-strong)] bg-[var(--bg-plate-subtle)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] transition hover:bg-[var(--bg-shell)] hover:text-white"
				>
					{#if copied}
						<Check class="h-3.5 w-3.5 text-[var(--h2-ink)]" />
						Copiado
					{:else}
						<Copy class="h-3.5 w-3.5" />
						Copiar enlace
					{/if}
				</button>

				<a
					href={SITE_URL}
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex items-center justify-center gap-1.5 bg-[var(--heat-primary)] px-3 py-2 text-xs font-bold text-white transition hover:bg-[var(--heat-hover)]"
				>
					<ExternalLink class="h-3.5 w-3.5" />
					Abrir web
				</a>
			</div>
		</div>
	</div>
</div>
