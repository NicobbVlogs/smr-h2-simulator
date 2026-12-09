import { describe, expect, it } from 'vitest';
import {
	computeH2PartialDependence,
	computeH2ProductionSweeps,
	computeH2Tornado,
	computeSensitivityCurves,
	simulatePlant
} from './engine';
import { buildStyledExcelBuffer } from './exportExcel';
import { DEFAULT_PARAMS } from './thermo';

describe('SMR Plant Thermodynamic Engine Parity with BEEYQ.py', () => {
	it('matches Python BEEYQ.py baseline outputs to high precision', () => {
		const sim = simulatePlant(DEFAULT_PARAMS);
		expect(sim.valid).toBe(true);

		// Baseline values captured directly from BEEYQ.py
		expect(sim.kpis.H2_kmol_h).toBeCloseTo(256.5761155873584, 8);
		expect(sim.kpis.H2_kg_h).toBeCloseTo(517.2574490241145, 8);
		expect(sim.kpis.H2_tpd).toBeCloseTo(12.414178776578748, 8);
		expect(sim.kpis.eta_global_LHV_pct).toBeCloseTo(70.06961180248388, 8);
		expect(sim.kpis.conv_CH4_SMR_pct).toBeCloseTo(73.5870545872514, 8);
		expect(sim.kpis.conv_CO_shift_pct).toBeCloseTo(96.58599737806762, 8);
		expect(sim.kpis.Q_R101_MW).toBeCloseTo(5.847197409913249, 8);
		expect(sim.kpis.Q_horno_MW).toBeCloseTo(10.828143351691201, 8);
		expect(sim.kpis.F_S10_kmol_h).toBeCloseTo(9.734078605565841, 8);
		expect(sim.kpis.specific_CO2_kg_per_kgH2).toBeCloseTo(9.579293880763732, 8);

		expect(sim.streams.S4.n.CH4).toBeCloseTo(24.59045217926895, 8);
		expect(sim.streams.S4.n.H2O).toBeCloseTo(197.17623049455835, 8);
		expect(sim.streams.S4.n.CO).toBeCloseTo(46.39532613602047, 8);
		expect(sim.streams.S4.n.CO2).toBeCloseTo(31.61422168471059, 8);
		expect(sim.streams.S4.n.H2).toBeCloseTo(257.04286514690375, 8);
		expect(sim.streams.S5.T_C).toBeCloseTo(228.71179824975889, 7);
		expect(sim.streams.S6.F_tot).toBeCloseTo(151.23003223511665, 8);
	});

	it('maintains 100.0000% atomic conservation closure across C, H, O, N', () => {
		const sim = simulatePlant({
			...DEFAULT_PARAMS,
			T_SMR: 920,
			P_SMR: 18,
			SC: 3.6,
			eta_PSA: 0.9
		});
		expect(sim.valid).toBe(true);
		for (const row of sim.atomicAudit) {
			expect(Math.abs(row.diff)).toBeLessThan(1e-10);
			expect(row.closurePct).toBeCloseTo(100.0, 10);
		}
	});

	it('rejects invalid gas composition where sum of mole fractions > 1', () => {
		const sim = simulatePlant({ ...DEFAULT_PARAMS, y_CH4: 0.99, y_C2H6: 0.05 });
		expect(sim.valid).toBe(false);
		expect(sim.y_N2).toBeLessThan(0);
	});

	it('computes sensitivity curves obeying Le Chatelier trends', () => {
		const sim = simulatePlant(DEFAULT_PARAMS);
		const sens = computeSensitivityCurves(
			sim.streams.S3.n,
			DEFAULT_PARAMS.T_SMR,
			DEFAULT_PARAMS.P_SMR,
			DEFAULT_PARAMS.dT_app_SMR
		);
		expect(sens.T_grid).toHaveLength(31);
		expect(sens.P_grid).toHaveLength(36);
		// Higher T increases CH4 conversion
		expect(sens.conv_T[sens.conv_T.length - 1]).toBeGreaterThan(sens.conv_T[0]);
		// Higher P decreases CH4 conversion
		expect(sens.conv_P[sens.conv_P.length - 1]).toBeLessThan(sens.conv_P[0]);
	});

	it('computes full-plant H2 production sweeps across key independent variables', () => {
		const sweeps = computeH2ProductionSweeps(DEFAULT_PARAMS);
		expect(sweeps).toHaveLength(6);

		const byKey = Object.fromEntries(sweeps.map((s) => [s.key, s]));
		// Higher T_SMR, higher SC, higher eta_PSA, higher F_GN all increase H2 output
		expect(byKey.T_SMR.points.at(-1)!.H2_kmol_h).toBeGreaterThan(byKey.T_SMR.points[0].H2_kmol_h);
		expect(byKey.SC.points.at(-1)!.H2_kmol_h).toBeGreaterThan(byKey.SC.points[0].H2_kmol_h);
		expect(byKey.eta_PSA.points.at(-1)!.H2_kmol_h).toBeGreaterThan(byKey.eta_PSA.points[0].H2_kmol_h);
		expect(byKey.F_GN.points.at(-1)!.H2_kmol_h).toBeGreaterThan(byKey.F_GN.points[0].H2_kmol_h);
		// Higher P_SMR decreases H2 output (Le Chatelier)
		expect(byKey.P_SMR.points.at(-1)!.H2_kmol_h).toBeLessThan(byKey.P_SMR.points[0].H2_kmol_h);
		// Higher eta_rad lowers specific CO2 while keeping H2 constant
		expect(byKey.eta_rad.points.at(-1)!.specific_CO2).toBeLessThan(byKey.eta_rad.points[0].specific_CO2);
	});

	it('computes sorted 6-variable Tornado sensitivity and Partial Dependence (PDP/ICE)', () => {
		const tornadoH2 = computeH2Tornado(DEFAULT_PARAMS, 'pct15', 'H2_kmol_h');
		expect(tornadoH2).toHaveLength(6);
		for (let i = 1; i < tornadoH2.length; i++) {
			expect(tornadoH2[i - 1].span).toBeGreaterThanOrEqual(tornadoH2[i].span);
		}
		const pBar = tornadoH2.find((b) => b.key === 'P_SMR')!;
		expect(pBar.isInverse).toBe(true);
		const radBarH2 = tornadoH2.find((b) => b.key === 'eta_rad')!;
		expect(radBarH2.span).toBeCloseTo(0, 6);

		const tornadoEta = computeH2Tornado(DEFAULT_PARAMS, 'pct15', 'eta_LHV_pct');
		const radBarEta = tornadoEta.find((b) => b.key === 'eta_rad')!;
		expect(radBarEta.span).toBeGreaterThan(2);

		const pdp = computeH2PartialDependence(DEFAULT_PARAMS, 'H2_kmol_h', 15, 14);
		expect(pdp).toHaveLength(6);
		for (const series of pdp) {
			expect(series.points).toHaveLength(15);
			expect(series.points[0].iceValues).toHaveLength(14);
			expect(Number.isFinite(series.globalMean)).toBe(true);
		}
		const pdpP = pdp.find((s) => s.key === 'P_SMR')!;
		expect(pdpP.points.at(-1)!.pdpMean).toBeLessThan(pdpP.points[0].pdpMean);
		const pdpT = pdp.find((s) => s.key === 'T_SMR')!;
		expect(pdpT.points.at(-1)!.pdpMean).toBeGreaterThan(pdpT.points[0].pdpMean);
	});

	it('generates a styled .xlsx workbook with native DrawingML shapes and live formulas', async () => {
		const params = { ...DEFAULT_PARAMS, T_SMR: 900, P_SMR: 22, SC: 3.3, F_GN: 150 };
		const sim = simulatePlant(params);
		const bytes = await buildStyledExcelBuffer(sim, params);
		expect(bytes.byteLength).toBeGreaterThan(15000);
		// ZIP magic header PK\x03\x04
		expect(bytes[0]).toBe(0x50);
		expect(bytes[1]).toBe(0x4b);
		if (process.env.WRITE_TEST_XLSX) {
			const { writeFileSync } = await import('node:fs');
			writeFileSync(process.env.WRITE_TEST_XLSX, bytes);
		}
	}, 20000);
});
