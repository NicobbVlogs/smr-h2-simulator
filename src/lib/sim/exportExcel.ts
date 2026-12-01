import * as XLSX from 'xlsx';
import { MAIN_STREAM_ORDER, buildEnergyBalanceRows } from './engine';
import { SPECIES, type SimulationResult } from './types';

function round(n: number, decimals: number): number {
	const f = 10 ** decimals;
	return Math.round(n * f) / f;
}

/**
 * Genera y descarga el reporte Excel (.xlsx) multi-hoja idéntico al del simulador original:
 * - KPIs_Planta
 * - Corrientes_S1_S10
 * - Auditoria_Atomica
 * - Balance_Energia
 */
export function downloadExcelReport(sim: SimulationResult): void {
	if (!sim.valid) return;

	const kpiRows = [
		{ Indicador: 'Producción de H2 [kmol/h]', Valor: round(sim.kpis.H2_kmol_h, 3) },
		{ Indicador: 'Producción de H2 [kg/h]', Valor: round(sim.kpis.H2_kg_h, 2) },
		{ Indicador: 'Producción de H2 [t/día]', Valor: round(sim.kpis.H2_tpd, 3) },
		{ Indicador: 'Eficiencia Térmica Global LHV [%]', Valor: round(sim.kpis.eta_global_LHV_pct, 2) },
		{ Indicador: 'Conversión de CH4 en R-101 [%]', Valor: round(sim.kpis.conv_CH4_SMR_pct, 2) },
		{ Indicador: 'Conversión global de CO en HTS/LTS [%]', Valor: round(sim.kpis.conv_CO_shift_pct, 2) },
		{ Indicador: 'Carga térmica R-101 [MW]', Valor: round(sim.kpis.Q_R101_MW, 3) },
		{ Indicador: 'Carga térmica Horno F-101 [MW]', Valor: round(sim.kpis.Q_horno_MW, 3) },
		{ Indicador: 'GN Combustible Suplementario S10 [kmol/h]', Valor: round(sim.kpis.F_S10_kmol_h, 3) },
		{ Indicador: 'Emisiones específicas CO2 [kg CO2 / kg H2]', Valor: round(sim.kpis.specific_CO2_kg_per_kgH2, 2) }
	];

	const streamRows = MAIN_STREAM_ORDER.map((id) => {
		const s = sim.streams[id];
		const row: Record<string, string | number> = {
			Corriente: `${s.tag}: ${s.name}`,
			Fase: s.phase === 'liquid_water' ? 'Líquido' : 'Gas',
			'T [°C]': round(s.T_C, 2),
			'P [bar]': round(s.P_bar, 2),
			'Flujo Molar [kmol/h]': round(s.F_tot, 3),
			'Flujo Másico [kg/h]': round(s.m_tot_kg_h, 2),
			'LHV [MJ/h]': round(s.LHV_MJ_h, 1)
		};
		for (const sp of SPECIES) {
			row[`y_${sp} [%]`] = round(s.y[sp] * 100, 2);
		}
		return row;
	});

	const auditRows = sim.atomicAudit.map((r) => ({
		Elemento: r.element,
		'Entrada (S1 + S2) [kmol át./h]': r.inAtoms,
		'Salida (S6 + S8 + S9) [kmol át./h]': r.outAtoms,
		'Desbalance Absoluto [kmol át./h]': r.diff,
		'Cierre Atómico [%]': r.closurePct
	}));

	const energyRows = buildEnergyBalanceRows(sim).map((r) => ({
		Equipo: r.equipo,
		'Calor Q [MJ/h]': round(r.Q_MJ_h, 2),
		'Calor Q [kW]': round(r.Q_kW, 2),
		Tipo: r.tipo
	}));

	const wb = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(kpiRows), 'KPIs_Planta');
	XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(streamRows), 'Corrientes_S1_S10');
	XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(auditRows), 'Auditoria_Atomica');
	XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(energyRows), 'Balance_Energia');

	XLSX.writeFile(wb, 'Simulacion_Planta_H2_SMR.xlsx');
}

export function downloadCsvStreams(sim: SimulationResult): void {
	if (!sim.valid) return;
	const headers = [
		'Corriente',
		'Fase',
		'T [°C]',
		'P [bar]',
		'Flujo Molar [kmol/h]',
		'Flujo Másico [kg/h]',
		'LHV [MJ/h]',
		...SPECIES.map((sp) => `y_${sp} [%]`)
	];

	const lines = [
		headers.join(','),
		...MAIN_STREAM_ORDER.map((id) => {
			const s = sim.streams[id];
			return [
				`"${s.tag}: ${s.name}"`,
				s.phase === 'liquid_water' ? 'Líquido' : 'Gas',
				round(s.T_C, 2),
				round(s.P_bar, 2),
				round(s.F_tot, 3),
				round(s.m_tot_kg_h, 2),
				round(s.LHV_MJ_h, 1),
				...SPECIES.map((sp) => round(s.y[sp] * 100, 2))
			].join(',');
		})
	];

	const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = 'Corrientes_Planta_H2_SMR.csv';
	a.click();
	URL.revokeObjectURL(url);
}
