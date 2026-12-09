import { brentq } from './brentq';
import {
	LHV_MOLAR,
	THERMO_DB,
	kp1Smr,
	kp2Wgs,
	pSatH2OBar,
	streamEnthalpy,
	streamLhv
} from './thermo';
import {
	SPECIES,
	type AdiabaticWgsResult,
	type AtomicAuditRow,
	type H2ProductionSweep,
	type H2SweepParamKey,
	type H2SweepPoint,
	type MainStreamId,
	type PdpPoint,
	type PdpVariableSeries,
	type PlantParams,
	type ReformerResult,
	type SensitivityResult,
	type SensitivitySpecies,
	type SimulationResult,
	type Species,
	type SpeciesRecord,
	type StreamData,
	type StreamId,
	type TornadoBarItem,
	type TornadoMetric,
	type TornadoRangeMode,
	type UnitResults
} from './types';

function clip(val: number, lo: number, hi: number): number {
	return Math.max(lo, Math.min(hi, val));
}

function emptySpecies(): SpeciesRecord {
	return { CH4: 0, C2H6: 0, C3H8: 0, H2O: 0, CO: 0, CO2: 0, H2: 0, N2: 0 };
}

function sumSpecies(n: SpeciesRecord): number {
	let s = 0;
	for (const sp of SPECIES) s += n[sp];
	return s;
}

/**
 * Resuelve analíticamente el avance de reacción WGS (xi_2) [kmol/h]:
 *   CO + H2O <=> CO2 + H2
 *   Kp2 = (n_CO2 * n_H2) / (n_CO * n_H2O)  [1]
 */
export function solveWgsExtent(nIn: SpeciesRecord, Kp2: number): number {
	const a = nIn.CO;
	const b = nIn.H2O;
	const c = nIn.CO2;
	const d = nIn.H2;

	const xLo = Math.max(-c, -d);
	const xHi = Math.min(a, b);
	if (xHi <= xLo + 1e-14) {
		return 0.0;
	}

	const Aq = Kp2 - 1.0;
	const Bq = -(Kp2 * (a + b) + c + d);
	const Cq = Kp2 * a * b - c * d;

	if (Math.abs(Aq) < 1e-10) {
		const xi = -Cq / Bq;
		return clip(xi, xLo + 1e-12, xHi - 1e-12);
	}

	const disc = Math.max(0.0, Bq * Bq - 4.0 * Aq * Cq);
	const sqrtDisc = Math.sqrt(disc);
	const r1 = (-Bq - sqrtDisc) / (2.0 * Aq);
	const r2 = (-Bq + sqrtDisc) / (2.0 * Aq);

	if (xLo - 1e-9 <= r1 && r1 <= xHi + 1e-9) {
		return clip(r1, xLo + 1e-12, xHi - 1e-12);
	}
	if (xLo - 1e-9 <= r2 && r2 <= xHi + 1e-9) {
		return clip(r2, xLo + 1e-12, xHi - 1e-12);
	}

	const eps = 1e-12 * Math.max(1.0, xHi - xLo);
	return brentq((x) => ((c + x) * (d + x)) / ((a - x) * (b - x)) - Kp2, xLo + eps, xHi - eps);
}

/**
 * Motor de equilibrio simultáneo para el Reformador Primario R-101:
 * 1) Craqueo irreversible con vapor de hidrocarburos superiores C2+ [2]
 * 2) Equilibrio acoplado SMR + WGS [1, 5]
 */
export function solveReformerR101(
	nIn: SpeciesRecord,
	T_SMR_C: number,
	P_SMR_bar: number,
	dT_app_SMR: number
): ReformerResult {
	const nC2 = nIn.C2H6;
	const nC3 = nIn.C3H8;
	const n0: SpeciesRecord = {
		CH4: nIn.CH4,
		C2H6: 0.0,
		C3H8: 0.0,
		H2O: nIn.H2O - 2.0 * nC2 - 3.0 * nC3,
		CO: nIn.CO + 2.0 * nC2 + 3.0 * nC3,
		CO2: nIn.CO2,
		H2: nIn.H2 + 5.0 * nC2 + 7.0 * nC3,
		N2: nIn.N2
	};
	const n0Tot = sumSpecies(n0);

	const T_eq_SMR_K = T_SMR_C - dT_app_SMR + 273.15;
	const T_eq_WGS_K = T_SMR_C + 273.15;
	const Kp1 = kp1Smr(T_eq_SMR_K);
	const Kp2 = kp2Wgs(T_eq_WGS_K);

	const xi1Lo = Math.max(
		-(n0.CO + n0.CO2),
		-(n0.H2 + n0.CO) / 4.0,
		-(n0.H2 + n0.H2O) / 2.0
	);
	const xi1Hi = Math.min(n0.CH4, n0.H2O + n0.CO2);

	function evalState(xi1: number): { nOut: SpeciesRecord; xi2: number; nTot: number } {
		const nMid: SpeciesRecord = {
			CH4: n0.CH4 - xi1,
			C2H6: 0.0,
			C3H8: 0.0,
			H2O: n0.H2O - xi1,
			CO: n0.CO + xi1,
			CO2: n0.CO2,
			H2: n0.H2 + 3.0 * xi1,
			N2: n0.N2
		};
		const xi2 = solveWgsExtent(nMid, Kp2);
		const nOut: SpeciesRecord = {
			CH4: nMid.CH4,
			C2H6: 0.0,
			C3H8: 0.0,
			H2O: nMid.H2O - xi2,
			CO: nMid.CO - xi2,
			CO2: nMid.CO2 + xi2,
			H2: nMid.H2 + xi2,
			N2: nMid.N2
		};
		const nTot = n0Tot + 2.0 * xi1;
		return { nOut, xi2, nTot };
	}

	function residualLnKp1(xi1: number): number {
		const { nOut, nTot } = evalState(xi1);
		const Q1 =
			((nOut.CO * nOut.H2 ** 3) / (nOut.CH4 * nOut.H2O * nTot * nTot)) * (P_SMR_bar * P_SMR_bar);
		return Math.log(Q1) - Math.log(Kp1);
	}

	const span = xi1Hi - xi1Lo;
	const eps = 1e-10 * Math.max(1.0, span);
	const xi1Sol = brentq(residualLnKp1, xi1Lo + eps, xi1Hi - eps, 1e-12);
	const { nOut, xi2: xi2Sol, nTot: nTotOut } = evalState(xi1Sol);

	const convCH4 = nIn.CH4 > 0 ? (1.0 - nOut.CH4 / nIn.CH4) * 100.0 : 0.0;
	const C_hc_in = nIn.CH4 + 2.0 * nIn.C2H6 + 3.0 * nIn.C3H8;
	const convCHc = C_hc_in > 0 ? (1.0 - nOut.CH4 / C_hc_in) * 100.0 : 0.0;

	return {
		n_out: nOut,
		xi_SMR: xi1Sol,
		xi_WGS: xi2Sol,
		Kp1,
		Kp2,
		T_eq_SMR_C: T_SMR_C - dT_app_SMR,
		T_eq_WGS_C: T_SMR_C,
		conv_CH4_pct: convCH4,
		conv_C_hc_pct: convCHc,
		n_tot_out: nTotOut
	};
}

/**
 * Resuelve un reactor adiabático de desplazamiento agua-gas (HTS o LTS) [1, 5, 6].
 */
export function solveAdiabaticWgs(
	nIn: SpeciesRecord,
	T_in_C: number,
	dT_app_C: number
): AdiabaticWgsResult {
	const H_in = streamEnthalpy(nIn, T_in_C, 'gas');

	function energyResidual(T_out_C: number): number {
		const T_eq_K = T_out_C + dT_app_C + 273.15;
		const Kp2 = kp2Wgs(T_eq_K);
		const xi = solveWgsExtent(nIn, Kp2);
		const nTry: SpeciesRecord = {
			...nIn,
			CO: nIn.CO - xi,
			H2O: nIn.H2O - xi,
			CO2: nIn.CO2 + xi,
			H2: nIn.H2 + xi
		};
		return streamEnthalpy(nTry, T_out_C, 'gas') - H_in;
	}

	const T_out_C = brentq(energyResidual, T_in_C - 120.0, T_in_C + 350.0, 1e-9);
	const T_eq_K = T_out_C + dT_app_C + 273.15;
	const Kp2 = kp2Wgs(T_eq_K);
	const xiSol = solveWgsExtent(nIn, Kp2);

	const nOut: SpeciesRecord = {
		...nIn,
		CO: nIn.CO - xiSol,
		H2O: nIn.H2O - xiSol,
		CO2: nIn.CO2 + xiSol,
		H2: nIn.H2 + xiSol
	};

	const convCO = nIn.CO > 1e-12 ? (xiSol / nIn.CO) * 100.0 : 0.0;

	return {
		n_out: nOut,
		T_in_C,
		T_out_C,
		T_eq_C: T_out_C + dT_app_C,
		Kp2,
		xi_WGS: xiSol,
		conv_CO_pct: convCO
	};
}

function makeStream(
	id: StreamId,
	tag: string,
	name: string,
	T_C: number,
	P_bar: number,
	nDict: SpeciesRecord,
	phase: 'gas' | 'liquid_water' = 'gas'
): StreamData {
	const F_tot = sumSpecies(nDict);
	let m_tot = 0;
	const y = emptySpecies();
	for (const sp of SPECIES) {
		m_tot += nDict[sp] * THERMO_DB[sp].MW;
		y[sp] = F_tot > 1e-12 ? nDict[sp] / F_tot : 0.0;
	}
	return {
		id,
		tag,
		name,
		T_C,
		P_bar,
		F_tot,
		m_tot_kg_h: m_tot,
		n: nDict,
		y,
		phase,
		H_MJ_h: streamEnthalpy(nDict, T_C, phase),
		LHV_MJ_h: streamLhv(nDict)
	};
}

/**
 * Simula de forma estacionaria y rigurosa toda la planta SMR (7 equipos, S1–S10).
 */
export function simulatePlant(params: PlantParams): SimulationResult {
	const y_N2 = Math.round((1.0 - (params.y_CH4 + params.y_C2H6 + params.y_C3H8 + params.y_CO2)) * 1e6) / 1e6;

	if (y_N2 < 0) {
		return {
			valid: false,
			error: `La suma de fracciones molares supera 1.000 (y_N2 = ${y_N2.toFixed(4)}). Ajuste la composición para que Σy ≤ 1.0.`,
			y_N2,
			streams: {} as Record<StreamId, StreamData>,
			units: {} as UnitResults,
			atomicAudit: [],
			kpis: {
				H2_kmol_h: 0,
				H2_kg_h: 0,
				H2_tpd: 0,
				eta_global_LHV_pct: 0,
				conv_CH4_SMR_pct: 0,
				conv_CO_shift_pct: 0,
				Q_R101_MW: 0,
				Q_horno_MW: 0,
				F_S10_kmol_h: 0,
				specific_CO2_kg_per_kgH2: 0,
				CO2_emitted_kg_h: 0
			}
		};
	}

	const y_GN: SpeciesRecord = {
		CH4: params.y_CH4,
		C2H6: params.y_C2H6,
		C3H8: params.y_C3H8,
		CO2: params.y_CO2,
		N2: y_N2,
		H2O: 0,
		CO: 0,
		H2: 0
	};

	const { F_GN, SC, T_SMR, P_SMR, dT_app_SMR, dT_app_HTS, dT_app_LTS, eta_PSA, eta_rad } = params;

	// Perfil realista de presiones [4, 6]
	const P_S1 = P_SMR + 2.5;
	const P_HDS = P_SMR + 2.0;
	const P_S2 = P_SMR + 2.0;
	const P_S3 = P_SMR + 1.0;
	const P_S4 = P_SMR;
	const P_HTS = P_SMR - 0.5;
	const P_S5 = P_SMR - 1.0;
	const P_V101 = P_SMR - 1.5;
	const P_S8 = P_SMR - 2.5;
	const P_S9 = 1.3;
	const P_S10 = 1.5;

	// S1: Gas Natural Fresco (25 °C)
	const n_S1 = emptySpecies();
	for (const sp of SPECIES) n_S1[sp] = F_GN * y_GN[sp];
	const T_S1 = 25.0;

	// HDS-101: Desulfurador ZnO (370 °C)
	const T_HDS = 370.0;
	const n_HDS: SpeciesRecord = { ...n_S1 };
	const Q_HDS = streamEnthalpy(n_HDS, T_HDS) - streamEnthalpy(n_S1, T_S1);

	// S2: Vapor de Proceso (350 °C)
	const C_hc_S1 = n_S1.CH4 + 2.0 * n_S1.C2H6 + 3.0 * n_S1.C3H8;
	const F_steam = SC * C_hc_S1;
	const n_S2 = emptySpecies();
	n_S2.H2O = F_steam;
	const T_S2 = 350.0;

	// E-101: Precalentador y Mezcla -> S3 (600 °C)
	const T_S3 = 600.0;
	const n_S3 = emptySpecies();
	for (const sp of SPECIES) n_S3[sp] = n_HDS[sp] + n_S2[sp];
	const Q_E101 =
		streamEnthalpy(n_S3, T_S3) - (streamEnthalpy(n_HDS, T_HDS) + streamEnthalpy(n_S2, T_S2));

	// R-101: Reformador Primario -> S4
	const res_R101 = solveReformerR101(n_S3, T_SMR, P_SMR, dT_app_SMR);
	const n_S4 = res_R101.n_out;
	const T_S4 = T_SMR;
	const Q_R101 = streamEnthalpy(n_S4, T_S4) - streamEnthalpy(n_S3, T_S3);

	// HTS / LTS Reactores Shift
	const T_HTS_in = 350.0;
	const Q_WHB = streamEnthalpy(n_S4, T_HTS_in) - streamEnthalpy(n_S4, T_S4);
	const res_HTS = solveAdiabaticWgs(n_S4, T_HTS_in, dT_app_HTS);
	const n_HTS_out = res_HTS.n_out;

	const T_LTS_in = 205.0;
	const Q_inter_shift =
		streamEnthalpy(n_HTS_out, T_LTS_in) - streamEnthalpy(n_HTS_out, res_HTS.T_out_C);
	const res_LTS = solveAdiabaticWgs(n_HTS_out, T_LTS_in, dT_app_LTS);
	const n_S5 = res_LTS.n_out;
	const T_S5 = res_LTS.T_out_C;
	const Q_shift_cooling_total = Q_WHB + Q_inter_shift;

	const conv_CO_total_shift = n_S4.CO > 1e-12 ? (1.0 - n_S5.CO / n_S4.CO) * 100.0 : 0.0;

	// V-101: Flash Condensador (40 °C) -> S6 y S7
	const T_flash = 40.0;
	const P_sat_40 = pSatH2OBar(T_flash);
	const y_H2O_sat = Math.min(0.999, P_sat_40 / P_V101);
	let F_dry_S5 = 0;
	for (const sp of SPECIES) {
		if (sp !== 'H2O') F_dry_S5 += n_S5[sp];
	}
	const n_H2O_vap_eq = F_dry_S5 * (y_H2O_sat / (1.0 - y_H2O_sat));

	let n_H2O_S7: number;
	let n_H2O_S6: number;
	if (n_S5.H2O > n_H2O_vap_eq) {
		n_H2O_S7 = n_H2O_vap_eq;
		n_H2O_S6 = n_S5.H2O - n_H2O_vap_eq;
	} else {
		n_H2O_S7 = n_S5.H2O;
		n_H2O_S6 = 0.0;
	}

	const n_S6 = emptySpecies();
	n_S6.H2O = n_H2O_S6;
	const n_S7: SpeciesRecord = { ...n_S5, H2O: n_H2O_S7 };
	const T_S6 = T_flash;
	const T_S7 = T_flash;
	const Q_V101 =
		streamEnthalpy(n_S7, T_S7, 'gas') +
		streamEnthalpy(n_S6, T_S6, 'liquid_water') -
		streamEnthalpy(n_S5, T_S5, 'gas');

	// PSA-101: Purificador H2 -> S8 y S9
	const T_S8 = T_flash;
	const T_S9 = T_flash;
	const n_H2_prod = eta_PSA * n_S7.H2;
	const n_S8 = emptySpecies();
	n_S8.H2 = n_H2_prod;
	const n_S9 = emptySpecies();
	for (const sp of SPECIES) n_S9[sp] = n_S7[sp] - n_S8[sp];
	const Q_PSA = 0.0;

	// F-101: Horno Radiante -> Cierre Energético y S10
	const Q_horno_req = Math.max(0.0, Q_R101) / eta_rad;
	const Q_LHV_S9 = streamLhv(n_S9);
	let LHV_GN_molar = 0;
	for (const sp of SPECIES) LHV_GN_molar += y_GN[sp] * LHV_MOLAR[sp];
	const Q_trim_req = Math.max(0.0, Q_horno_req - Q_LHV_S9);
	const Q_exceso_S9 = Math.max(0.0, Q_LHV_S9 - Q_horno_req);
	const F_S10 = LHV_GN_molar > 0 ? Q_trim_req / LHV_GN_molar : 0.0;
	const n_S10 = emptySpecies();
	for (const sp of SPECIES) n_S10[sp] = F_S10 * y_GN[sp];
	const T_S10 = 25.0;

	// Balance de combustión en F-101 (15% exceso aire seco)
	const excess_air = 0.15;
	const n_fuel_tot = emptySpecies();
	for (const sp of SPECIES) n_fuel_tot[sp] = n_S9[sp] + n_S10[sp];
	const O2_stoich =
		2.0 * n_fuel_tot.CH4 +
		3.5 * n_fuel_tot.C2H6 +
		5.0 * n_fuel_tot.C3H8 +
		0.5 * n_fuel_tot.CO +
		0.5 * n_fuel_tot.H2;
	const O2_air = O2_stoich * (1.0 + excess_air);
	const N2_air = O2_air * (0.79 / 0.21);
	const n_flue = {
		CO2:
			n_fuel_tot.CO2 +
			n_fuel_tot.CH4 +
			2.0 * n_fuel_tot.C2H6 +
			3.0 * n_fuel_tot.C3H8 +
			n_fuel_tot.CO,
		H2O:
			n_fuel_tot.H2O +
			2.0 * n_fuel_tot.CH4 +
			3.0 * n_fuel_tot.C2H6 +
			4.0 * n_fuel_tot.C3H8 +
			n_fuel_tot.H2,
		O2: O2_air - O2_stoich,
		N2: n_fuel_tot.N2 + N2_air
	};
	const Q_convectiva_disp = Q_horno_req * (1.0 - eta_rad);

	const streams: Record<StreamId, StreamData> = {
		S1: makeStream('S1', 'S1', 'GN Fresco', T_S1, P_S1, n_S1),
		S1_HDS: makeStream('S1_HDS', "S1'", 'GN Desulfurado', T_HDS, P_HDS, n_HDS),
		S2: makeStream('S2', 'S2', 'Vapor', T_S2, P_S2, n_S2),
		S3: makeStream('S3', 'S3', 'Mezcla 600°C', T_S3, P_S3, n_S3),
		S4: makeStream('S4', 'S4', 'Syngas Reformado', T_S4, P_S4, n_S4),
		S4_HTS: makeStream('S4_HTS', "S4'", 'Salida HTS', res_HTS.T_out_C, P_HTS, n_HTS_out),
		S5: makeStream('S5', 'S5', 'Syngas Shift', T_S5, P_S5, n_S5),
		S6: makeStream('S6', 'S6', 'Condensado', T_S6, P_V101, n_S6, 'liquid_water'),
		S7: makeStream('S7', 'S7', 'Gas Seco a PSA', T_S7, P_V101, n_S7),
		S8: makeStream('S8', 'S8', 'H2 Producto 99.99%', T_S8, P_S8, n_S8),
		S9: makeStream('S9', 'S9', 'Gas Cola PSA', T_S9, P_S9, n_S9),
		S10: makeStream('S10', 'S10', 'GN Combustible', T_S10, P_S10, n_S10)
	};

	// Auditoría Atómica Global: S1 + S2 -> S6 + S8 + S9
	const elements = ['C', 'H', 'O', 'N'] as const;
	const atomicAudit: AtomicAuditRow[] = elements.map((elem) => {
		let inAtoms = 0;
		let outAtoms = 0;
		for (const sp of SPECIES) {
			const c = THERMO_DB[sp].atoms[elem];
			inAtoms += (n_S1[sp] + n_S2[sp]) * c;
			outAtoms += (n_S6[sp] + n_S8[sp] + n_S9[sp]) * c;
		}
		const diff = outAtoms - inAtoms;
		const closurePct = inAtoms > 1e-12 ? (outAtoms / inAtoms) * 100.0 : 100.0;
		return { element: elem, inAtoms, outAtoms, diff, closurePct };
	});

	// Indicadores Globales
	const H2_kg_h = streams.S8.m_tot_kg_h;
	const H2_tpd = (H2_kg_h * 24.0) / 1000.0;
	const LHV_H2_out = streams.S8.LHV_MJ_h;
	const LHV_GN_in_total = streams.S1.LHV_MJ_h + streams.S10.LHV_MJ_h;
	const eta_global_LHV_pct = LHV_GN_in_total > 0 ? (LHV_H2_out / LHV_GN_in_total) * 100.0 : 0.0;
	const CO2_emitted_kg_h = n_flue.CO2 * THERMO_DB.CO2.MW;
	const specific_CO2_kg_per_kgH2 = H2_kg_h > 0 ? CO2_emitted_kg_h / H2_kg_h : 0.0;

	const units: UnitResults = {
		'HDS-101': {
			Q_MJ_h: Q_HDS,
			Q_kW: Q_HDS / 3.6,
			T_in: T_S1,
			T_out: T_HDS,
			P_in: P_S1,
			P_out: P_HDS
		},
		'E-101': {
			Q_MJ_h: Q_E101,
			Q_kW: Q_E101 / 3.6,
			C_hc_S1,
			F_steam,
			SC,
			T_out: T_S3,
			P_out: P_S3
		},
		'R-101': {
			Q_MJ_h: Q_R101,
			Q_kW: Q_R101 / 3.6,
			...res_R101,
			T_in: T_S3,
			T_out: T_S4,
			P_out: P_S4,
			dT_app: dT_app_SMR
		},
		'HTS-LTS': {
			Q_WHB_MJ_h: Q_WHB,
			Q_WHB_kW: Q_WHB / 3.6,
			Q_inter_MJ_h: Q_inter_shift,
			Q_inter_kW: Q_inter_shift / 3.6,
			Q_total_MJ_h: Q_shift_cooling_total,
			Q_total_kW: Q_shift_cooling_total / 3.6,
			HTS: res_HTS,
			LTS: res_LTS,
			conv_CO_total_pct: conv_CO_total_shift,
			dT_app_HTS,
			dT_app_LTS,
			P_HTS,
			P_LTS: P_S5
		},
		'V-101': {
			Q_MJ_h: Q_V101,
			Q_kW: Q_V101 / 3.6,
			T_flash,
			P_flash: P_V101,
			P_sat_bar: P_sat_40,
			y_H2O_sat,
			cond_frac_pct: n_S5.H2O > 1e-12 ? (n_H2O_S6 / n_S5.H2O) * 100.0 : 0.0
		},
		'PSA-101': {
			Q_MJ_h: Q_PSA,
			Q_kW: 0.0,
			eta_PSA,
			T_op: T_flash,
			P_in: P_V101,
			P_H2: P_S8,
			P_tail: P_S9
		},
		'F-101': {
			Q_R101_MJ_h: Q_R101,
			Q_R101_kW: Q_R101 / 3.6,
			Q_horno_MJ_h: Q_horno_req,
			Q_horno_kW: Q_horno_req / 3.6,
			Q_LHV_S9_MJ_h: Q_LHV_S9,
			Q_LHV_S9_kW: Q_LHV_S9 / 3.6,
			Q_trim_MJ_h: Q_trim_req,
			Q_trim_kW: Q_trim_req / 3.6,
			Q_exceso_S9_MJ_h: Q_exceso_S9,
			Q_convectiva_MJ_h: Q_convectiva_disp,
			Q_convectiva_kW: Q_convectiva_disp / 3.6,
			eta_rad,
			LHV_GN_molar,
			frac_S9_pct: Q_horno_req > 0 ? (Math.min(Q_LHV_S9, Q_horno_req) / Q_horno_req) * 100.0 : 0.0,
			n_flue,
			O2_air,
			N2_air,
			excess_air
		}
	};

	return {
		valid: true,
		y_N2,
		streams,
		units,
		atomicAudit,
		kpis: {
			H2_kmol_h: streams.S8.F_tot,
			H2_kg_h,
			H2_tpd,
			eta_global_LHV_pct,
			conv_CH4_SMR_pct: res_R101.conv_CH4_pct,
			conv_CO_shift_pct: conv_CO_total_shift,
			Q_R101_MW: Q_R101 / 3600.0,
			Q_horno_MW: Q_horno_req / 3600.0,
			F_S10_kmol_h: F_S10,
			specific_CO2_kg_per_kgH2,
			CO2_emitted_kg_h
		}
	};
}

/**
 * Calcula curvas paramétricas del efluente de R-101 variando T (650–950 °C) y P (10–45 bar).
 */
export function computeSensitivityCurves(
	nS3: SpeciesRecord,
	T_SMR_curr: number,
	P_SMR_curr: number,
	dT_app_SMR: number
): SensitivityResult {
	const T_grid = Array.from({ length: 31 }, (_, i) => 650 + i * 10);
	const P_grid = Array.from({ length: 36 }, (_, i) => 10 + i * 1);
	const tracked: SensitivitySpecies[] = ['H2', 'H2O', 'CO', 'CO2', 'CH4'];

	function sweep(grid: number[], mode: 'T' | 'P') {
		const data: Record<SensitivitySpecies, number[]> = {
			H2: [],
			H2O: [],
			CO: [],
			CO2: [],
			CH4: []
		};
		const conv: number[] = [];
		for (const val of grid) {
			const T_eval = mode === 'T' ? val : T_SMR_curr;
			const P_eval = mode === 'T' ? P_SMR_curr : val;
			const res = solveReformerR101(nS3, T_eval, P_eval, dT_app_SMR);
			const nTot = res.n_tot_out;
			for (const sp of tracked) {
				data[sp].push((res.n_out[sp] / nTot) * 100.0);
			}
			conv.push(res.conv_CH4_pct);
		}
		return { data, conv };
	}

	const sweepT = sweep(T_grid, 'T');
	const sweepP = sweep(P_grid, 'P');

	return {
		T_grid,
		data_T: sweepT.data,
		conv_T: sweepT.conv,
		P_grid,
		data_P: sweepP.data,
		conv_P: sweepP.conv
	};
}

interface SweepSpec {
	key: H2SweepParamKey;
	title: string;
	shortLabel: string;
	axisLabel: string;
	unit: string;
	min: number;
	max: number;
	pdpMin: number;
	pdpMax: number;
	steps: number;
	displayScale: number;
	decimals: number;
	colorVar: string;
	secondaryMetric: 'eta' | 'Q_horno' | 'F_S10' | 'CO2';
	secondaryLabel: string;
	secondaryUnit: string;
	insight: string;
}

const H2_SWEEP_SPECS: readonly SweepSpec[] = [
	{
		key: 'T_SMR',
		title: 'Temperatura R-101',
		shortLabel: 'T_SMR',
		axisLabel: 'Temperatura de salida R-101 [°C]',
		unit: '°C',
		min: 700,
		max: 950,
		pdpMin: 700,
		pdpMax: 950,
		steps: 25,
		displayScale: 1,
		decimals: 0,
		colorVar: 'var(--pipe-heat)',
		secondaryMetric: 'eta',
		secondaryLabel: 'Eficiencia LHV',
		secondaryUnit: '%',
		insight:
			'Mayor temperatura desplaza el equilibrio endotérmico elevando H₂, pero incrementa la carga radiante del horno.'
	},
	{
		key: 'P_SMR',
		title: 'Presión R-101',
		shortLabel: 'P_SMR',
		axisLabel: 'Presión de operación R-101 [bar]',
		unit: 'bar',
		min: 15,
		max: 40,
		pdpMin: 15,
		pdpMax: 40,
		steps: 25,
		displayScale: 1,
		decimals: 1,
		colorVar: 'var(--pipe-cobalt)',
		secondaryMetric: 'eta',
		secondaryLabel: 'Eficiencia LHV',
		secondaryUnit: '%',
		insight:
			'Mayor presión penaliza la conversión de CH₄ y la producción de H₂ por expansión molar (2 → 4 mol).'
	},
	{
		key: 'SC',
		title: 'Relación Vapor / Carbono',
		shortLabel: 'S/C',
		axisLabel: 'Relación molar S/C [mol H₂O / mol C]',
		unit: '',
		min: 2.5,
		max: 4.0,
		pdpMin: 2.5,
		pdpMax: 4.0,
		steps: 15,
		displayScale: 1,
		decimals: 2,
		colorVar: 'var(--pipe-steam)',
		secondaryMetric: 'Q_horno',
		secondaryLabel: 'Horno F-101',
		secondaryUnit: 'MW',
		insight:
			'Exceso de vapor favorece el reformado y evita coque, aumentando H₂ a costa de mayor consumo energético.'
	},
	{
		key: 'eta_PSA',
		title: 'Recuperación PSA-101',
		shortLabel: 'η_PSA',
		axisLabel: 'Recuperación de H₂ en PSA [%]',
		unit: '%',
		min: 0.75,
		max: 0.92,
		pdpMin: 0.75,
		pdpMax: 0.92,
		steps: 17,
		displayScale: 100,
		decimals: 0,
		colorVar: 'var(--pipe-h2)',
		secondaryMetric: 'F_S10',
		secondaryLabel: 'GN Trim S10',
		secondaryUnit: 'kmol/h',
		insight:
			'Aumentar η_PSA eleva H₂ directamente, pero reduce el poder calorífico del gas cola S9 y exige más GN trim S10.'
	},
	{
		key: 'F_GN',
		title: 'Gas Natural Feed (S1)',
		shortLabel: 'F_GN',
		axisLabel: 'Flujo molar de gas natural S1 [kmol/h]',
		unit: 'kmol/h',
		min: 20,
		max: 500,
		pdpMin: 50,
		pdpMax: 150,
		steps: 24,
		displayScale: 1,
		decimals: 0,
		colorVar: 'var(--pipe-amber)',
		secondaryMetric: 'Q_horno',
		secondaryLabel: 'Horno F-101',
		secondaryUnit: 'MW',
		insight:
			'Escalamiento proporcional de capacidad: H₂ y carga térmica crecen linealmente conservando conversiones e intensidad específica.'
	},
	{
		key: 'eta_rad',
		title: 'Eficiencia Radiante Horno',
		shortLabel: 'η_rad',
		axisLabel: 'Eficiencia radiante F-101 [%]',
		unit: '%',
		min: 0.4,
		max: 0.65,
		pdpMin: 0.4,
		pdpMax: 0.65,
		steps: 25,
		displayScale: 100,
		decimals: 0,
		colorVar: 'var(--pipe-fuel)',
		secondaryMetric: 'CO2',
		secondaryLabel: 'CO₂ Espec.',
		secondaryUnit: 'kg/kg',
		insight:
			'Mejorar transferencia radiante mantiene H₂ constante mientras reduce combustible S10, aumenta η_LHV y recorta emisiones de CO₂.'
	}
];

function extractMetric(res: SimulationResult, metric: TornadoMetric): number {
	return metric === 'H2_kmol_h' ? res.kpis.H2_kmol_h : res.kpis.eta_global_LHV_pct;
}

/**
 * Barridos paramétricos completos de planta: producción de H₂ (S8) y desempeño energético
 * variando las variables independientes más importantes del sistema.
 */
export function computeH2ProductionSweeps(baseParams: PlantParams): H2ProductionSweep[] {
	return H2_SWEEP_SPECS.map((spec) => {
		const points: H2SweepPoint[] = [];
		for (let i = 0; i <= spec.steps; i++) {
			const x = spec.min + ((spec.max - spec.min) * i) / spec.steps;
			const res = simulatePlant({ ...baseParams, [spec.key]: x });
			if (res.valid) {
				points.push({
					x,
					H2_kmol_h: res.kpis.H2_kmol_h,
					H2_tpd: res.kpis.H2_tpd,
					eta_LHV_pct: res.kpis.eta_global_LHV_pct,
					conv_CH4_pct: res.kpis.conv_CH4_SMR_pct,
					Q_horno_MW: res.kpis.Q_horno_MW,
					F_S10_kmol_h: res.kpis.F_S10_kmol_h,
					specific_CO2: res.kpis.specific_CO2_kg_per_kgH2
				});
			}
		}
		return {
			key: spec.key,
			title: spec.title,
			shortLabel: spec.shortLabel,
			axisLabel: spec.axisLabel,
			unit: spec.unit,
			currentVal: baseParams[spec.key],
			min: spec.min,
			max: spec.max,
			displayScale: spec.displayScale,
			decimals: spec.decimals,
			secondaryMetric: spec.secondaryMetric,
			secondaryLabel: spec.secondaryLabel,
			secondaryUnit: spec.secondaryUnit,
			insight: spec.insight,
			points
		};
	});
}

/**
 * Diagrama de Tornado: reúne las 6 variables independientes en un solo análisis de sensibilidad
 * ordenado de mayor a menor impacto alrededor del punto de operación actual.
 */
export function computeH2Tornado(
	baseParams: PlantParams,
	mode: TornadoRangeMode = 'pct15',
	metric: TornadoMetric = 'H2_kmol_h'
): TornadoBarItem[] {
	const baseRes = simulatePlant(baseParams);
	if (!baseRes.valid) return [];
	const yBase = extractMetric(baseRes, metric);

	const items: TornadoBarItem[] = H2_SWEEP_SPECS.map((spec) => {
		const xBase = baseParams[spec.key];
		const xLow =
			mode === 'pct15' ? clip(xBase * 0.85, spec.min, spec.max) : spec.pdpMin;
		const xHigh =
			mode === 'pct15' ? clip(xBase * 1.15, spec.min, spec.max) : spec.pdpMax;

		const resLow = simulatePlant({ ...baseParams, [spec.key]: xLow });
		const resHigh = simulatePlant({ ...baseParams, [spec.key]: xHigh });
		const yLow = resLow.valid ? extractMetric(resLow, metric) : yBase;
		const yHigh = resHigh.valid ? extractMetric(resHigh, metric) : yBase;

		return {
			key: spec.key,
			title: spec.title,
			shortLabel: spec.shortLabel,
			unit: spec.unit,
			displayScale: spec.displayScale,
			decimals: spec.decimals,
			xBase,
			xLow,
			xHigh,
			yBase,
			yLow,
			yHigh,
			deltaLow: yLow - yBase,
			deltaHigh: yHigh - yBase,
			span: Math.abs(yHigh - yLow),
			isInverse: yLow > yHigh + 1e-6
		};
	});

	items.sort((a, b) => b.span - a.span);
	return items;
}

/** Secuencia determinista de Halton en base prima para muestreo quasi-aleatorio uniforme del espacio operativo. */
function halton(index: number, base: number): number {
	let f = 1;
	let r = 0;
	let i = index;
	while (i > 0) {
		f /= base;
		r += f * (i % base);
		i = Math.floor(i / base);
	}
	return r;
}

/**
 * Gráfico de Dependencia Parcial (PDP) + curvas ICE (Individual Conditional Expectation)
 * marginalizando sobre N escenarios de operación del resto de variables (Friedman, 2001).
 */
export function computeH2PartialDependence(
	baseParams: PlantParams,
	metric: TornadoMetric = 'H2_kmol_h',
	gridCount = 15,
	sampleCount = 14
): PdpVariableSeries[] {
	const primes = [2, 3, 5, 7, 11, 13];
	const bgSamples: PlantParams[] = [];

	for (let s = 1; s <= sampleCount; s++) {
		const sample: PlantParams = { ...baseParams };
		for (let d = 0; d < H2_SWEEP_SPECS.length; d++) {
			const sp = H2_SWEEP_SPECS[d];
			const u = halton(s, primes[d]);
			sample[sp.key] = sp.pdpMin + u * (sp.pdpMax - sp.pdpMin);
		}
		bgSamples.push(sample);
	}

	return H2_SWEEP_SPECS.map((spec) => {
		const rawPoints: Omit<PdpPoint, 'pdpCentered'>[] = [];
		let meanSum = 0;

		for (let i = 0; i < gridCount; i++) {
			const u = gridCount > 1 ? i / (gridCount - 1) : 0;
			const x = spec.pdpMin + u * (spec.pdpMax - spec.pdpMin);

			const iceValues: number[] = [];
			let iceSum = 0;
			let iceMin = Infinity;
			let iceMax = -Infinity;

			for (let s = 0; s < bgSamples.length; s++) {
				const res = simulatePlant({ ...bgSamples[s], [spec.key]: x });
				if (res.valid) {
					const val = extractMetric(res, metric);
					iceValues.push(val);
					iceSum += val;
					if (val < iceMin) iceMin = val;
					if (val > iceMax) iceMax = val;
				}
			}

			const pdpMean = iceValues.length > 0 ? iceSum / iceValues.length : 0;
			meanSum += pdpMean;

			const curRes = simulatePlant({ ...baseParams, [spec.key]: x });
			const currentCurveVal = curRes.valid ? extractMetric(curRes, metric) : pdpMean;

			rawPoints.push({
				x,
				u,
				pdpMean,
				iceMin: Number.isFinite(iceMin) ? iceMin : pdpMean,
				iceMax: Number.isFinite(iceMax) ? iceMax : pdpMean,
				iceValues,
				currentCurveVal
			});
		}

		const globalMean = rawPoints.length > 0 ? meanSum / rawPoints.length : 0;
		const points: PdpPoint[] = rawPoints.map((p) => ({
			...p,
			pdpCentered: p.pdpMean - globalMean
		}));

		const currentVal = baseParams[spec.key];
		const currentU = clip((currentVal - spec.pdpMin) / (spec.pdpMax - spec.pdpMin), 0, 1);

		return {
			key: spec.key,
			title: spec.title,
			shortLabel: spec.shortLabel,
			axisLabel: spec.axisLabel,
			unit: spec.unit,
			min: spec.pdpMin,
			max: spec.pdpMax,
			currentVal,
			currentU,
			displayScale: spec.displayScale,
			decimals: spec.decimals,
			colorVar: spec.colorVar,
			globalMean,
			points
		};
	});
}

export const MAIN_STREAM_ORDER: readonly MainStreamId[] = [
	'S1',
	'S2',
	'S3',
	'S4',
	'S5',
	'S6',
	'S7',
	'S8',
	'S9',
	'S10'
];

export interface EnergyBalanceRow {
	equipo: string;
	Q_MJ_h: number;
	Q_kW: number;
	tipo: string;
}

export function buildEnergyBalanceRows(sim: SimulationResult): EnergyBalanceRow[] {
	const u = sim.units;
	return [
		{
			equipo: '[HDS-101] Desulfurador ZnO',
			Q_MJ_h: u['HDS-101'].Q_MJ_h,
			Q_kW: u['HDS-101'].Q_kW,
			tipo: 'Calentamiento sensible feed'
		},
		{
			equipo: '[E-101] Precalentador & Mezcla',
			Q_MJ_h: u['E-101'].Q_MJ_h,
			Q_kW: u['E-101'].Q_kW,
			tipo: 'Precalentamiento a 600 °C'
		},
		{
			equipo: '[R-101] Reformador Primario',
			Q_MJ_h: u['R-101'].Q_MJ_h,
			Q_kW: u['R-101'].Q_kW,
			tipo: 'Carga endotérmica radiante'
		},
		{
			equipo: '[HTS/LTS] Caldera WHB (S4 -> 350°C)',
			Q_MJ_h: u['HTS-LTS'].Q_WHB_MJ_h,
			Q_kW: u['HTS-LTS'].Q_WHB_kW,
			tipo: 'Recuperación calor sensible'
		},
		{
			equipo: '[HTS/LTS] Enfriador Inter-etapa (HTS -> 205°C)',
			Q_MJ_h: u['HTS-LTS'].Q_inter_MJ_h,
			Q_kW: u['HTS-LTS'].Q_inter_kW,
			tipo: 'Recuperación calor inter-etapa'
		},
		{
			equipo: '[V-101] Flash Condensador (40°C)',
			Q_MJ_h: u['V-101'].Q_MJ_h,
			Q_kW: u['V-101'].Q_kW,
			tipo: 'Enfriamiento y condensación'
		},
		{
			equipo: '[PSA-101] Purificador H2',
			Q_MJ_h: 0.0,
			Q_kW: 0.0,
			tipo: 'Adsorción isotérmica'
		},
		{
			equipo: '[F-101] Horno Radiante (Consumo Combustible LHV)',
			Q_MJ_h: u['F-101'].Q_horno_MJ_h,
			Q_kW: u['F-101'].Q_horno_kW,
			tipo: 'Demanda térmica total horno'
		}
	];
}
