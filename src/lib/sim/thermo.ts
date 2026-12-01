import { SPECIES, type PlantParams, type Species, type SpeciesRecord } from './types';

export interface ThermoSpec {
	MW: number;
	dHf_298: number;
	Cp: readonly [number, number, number, number];
	atoms: { C: number; H: number; O: number; N: number };
}

/**
 * Propiedades de gas ideal para las 8 especies — NIST Chemistry WebBook [7]
 * - MW: Masa molar [kg/kmol]
 * - dHf_298: Entalpía estándar de formación gas ideal a 298.15 K [kJ/mol = MJ/kmol]
 * - Cp(T) = A + B*T + C*T^2 + D*T^3 [J/(mol·K)], T en [K] (298–1500 K)
 */
export const THERMO_DB: Record<Species, ThermoSpec> = {
	CH4: {
		MW: 16.043,
		dHf_298: -74.87,
		Cp: [19.25, 5.213e-2, 1.197e-5, -1.132e-8],
		atoms: { C: 1, H: 4, O: 0, N: 0 }
	},
	C2H6: {
		MW: 30.07,
		dHf_298: -83.85,
		Cp: [5.409, 1.781e-1, -6.938e-5, 8.713e-9],
		atoms: { C: 2, H: 6, O: 0, N: 0 }
	},
	C3H8: {
		MW: 44.097,
		dHf_298: -104.7,
		Cp: [-4.224, 3.063e-1, -1.586e-4, 3.215e-8],
		atoms: { C: 3, H: 8, O: 0, N: 0 }
	},
	H2O: {
		MW: 18.015,
		dHf_298: -241.826,
		Cp: [32.24, 1.924e-3, 1.055e-5, -3.596e-9],
		atoms: { C: 0, H: 2, O: 1, N: 0 }
	},
	CO: {
		MW: 28.01,
		dHf_298: -110.53,
		Cp: [30.87, -1.285e-2, 2.789e-5, -1.272e-8],
		atoms: { C: 1, H: 0, O: 1, N: 0 }
	},
	CO2: {
		MW: 44.01,
		dHf_298: -393.51,
		Cp: [19.8, 7.344e-2, -5.602e-5, 1.715e-8],
		atoms: { C: 1, H: 0, O: 2, N: 0 }
	},
	H2: {
		MW: 2.016,
		dHf_298: 0.0,
		Cp: [27.14, 9.274e-3, -1.381e-5, 7.645e-9],
		atoms: { C: 0, H: 2, O: 0, N: 0 }
	},
	N2: {
		MW: 28.013,
		dHf_298: 0.0,
		Cp: [31.15, -1.357e-2, 2.68e-5, -1.168e-8],
		atoms: { C: 0, H: 0, O: 0, N: 2 }
	}
};

/** Agua líquida estándar a 298.15 K [7] */
export const DHF_H2O_LIQ_298 = -285.83; // kJ/mol = MJ/kmol
export const CP_H2O_LIQ = 75.32; // J/(mol·K)

/** Parámetros de Antoine para H2O (293–343 K, P en bar, T en K) [7] */
export const ANTOINE_H2O = { A: 5.20389, B: 1733.926, C: -39.485 } as const;

/** Poder Calorífico Inferior (LHV) molar a 298.15 K [kJ/mol = MJ/kmol] */
export const LHV_MOLAR: SpeciesRecord = {
	CH4: -(THERMO_DB.CO2.dHf_298 + 2.0 * THERMO_DB.H2O.dHf_298 - THERMO_DB.CH4.dHf_298),
	C2H6: -(2.0 * THERMO_DB.CO2.dHf_298 + 3.0 * THERMO_DB.H2O.dHf_298 - THERMO_DB.C2H6.dHf_298),
	C3H8: -(3.0 * THERMO_DB.CO2.dHf_298 + 4.0 * THERMO_DB.H2O.dHf_298 - THERMO_DB.C3H8.dHf_298),
	CO: -(THERMO_DB.CO2.dHf_298 - THERMO_DB.CO.dHf_298),
	H2: -(THERMO_DB.H2O.dHf_298 - THERMO_DB.H2.dHf_298),
	H2O: 0.0,
	CO2: 0.0,
	N2: 0.0
};

export const REFERENCIAS: readonly string[] = [
	'[1] J. Xu and G. F. Froment, "Methane steam reforming, methanation and water-gas shift: I. Intrinsic kinetics," AIChE Journal, vol. 35, no. 1, pp. 88–96, 1989 (Ecs. 12–14, p. 91).',
	'[2] J. R. Rostrup-Nielsen, J. Sehested, and J. K. Nørskov, "Hydrogen and synthesis gas by steam- and CO2 reforming," Advances in Catalysis, vol. 47, pp. 65–139, 2002 (Secs. 2.1 y 3.2, pp. 71–91).',
	'[3] A. P. Simpson and A. E. Lutz, "Exergy analysis of hydrogen production via steam methane reforming," International Journal of Hydrogen Energy, vol. 32, no. 18, pp. 4811–4820, 2007 (Sec. 2.1, Tabla 1, p. 4813).',
	'[4] A. Boyano et al., "Exergoenvironmental analysis of a steam methane reforming process for hydrogen production," Energy, vol. 36, no. 4, pp. 2202–2214, 2011 (Sec. 2, Tabla 1, pp. 2203–2205).',
	'[5] M. V. Twigg, Ed., Catalyst Handbook, 2nd ed., Manson Publishing, 1996 (Caps. 5–6, pp. 225–339).',
	'[6] U.S. DOE / NETL, "Comparison of Commercial, State-of-the-Art, Fossil-Based Hydrogen Production Technologies," Report DOE/NETL-2022/3241, 2022 (Tabla 3-1 y Exhibits 3-1 a 3-3).',
	'[7] P. J. Linstrom and W. G. Mallard, Eds., NIST Chemistry WebBook, NIST Standard Reference Database Number 69 (DOI: 10.18434/T4D303).'
];

export const DEFAULT_PARAMS: PlantParams = {
	F_GN: 100.0,
	y_CH4: 0.931,
	y_C2H6: 0.032,
	y_C3H8: 0.007,
	y_CO2: 0.01,
	SC: 3.0,
	T_SMR: 850.0,
	P_SMR: 28.0,
	dT_app_SMR: 10.0,
	dT_app_HTS: 15.0,
	dT_app_LTS: 10.0,
	eta_PSA: 0.85,
	eta_rad: 0.54
};

export interface ProcessPreset {
	id: string;
	name: string;
	description: string;
	params: Partial<PlantParams>;
}

export const PROCESS_PRESETS: readonly ProcessPreset[] = [
	{
		id: 'nominal',
		name: 'Nominal DOE/NETL',
		description: 'Caso base industrial (850 °C, 28 bar, S/C 3.0) [3, 4, 6]',
		params: { ...DEFAULT_PARAMS }
	},
	{
		id: 'high-conv',
		name: 'Alta Conversión',
		description: 'Mayor T (920 °C) y menor P (18 bar) favorecen Le Chatelier [1, 3]',
		params: { ...DEFAULT_PARAMS, T_SMR: 920, P_SMR: 18, SC: 3.4 }
	},
	{
		id: 'high-press',
		name: 'Alta Presión H₂',
		description: 'Operación a 38 bar para entrega directa sin compresor extra [4]',
		params: { ...DEFAULT_PARAMS, T_SMR: 880, P_SMR: 38, SC: 3.2 }
	},
	{
		id: 'high-psa',
		name: 'PSA Optimizada',
		description: 'Alta recuperación H₂ (90%) y horno eficiente (η_rad = 60%) [3, 6]',
		params: { ...DEFAULT_PARAMS, eta_PSA: 0.9, eta_rad: 0.6, SC: 2.8 }
	}
];

export function molarEnthalpyGas(sp: Species, T_K: number): number {
	const T0 = 298.15;
	const [A, B, C, D] = THERMO_DB[sp].Cp;
	const sensibleJmol =
		A * (T_K - T0) +
		0.5 * B * (T_K * T_K - T0 * T0) +
		(1.0 / 3.0) * C * (T_K ** 3 - T0 ** 3) +
		0.25 * D * (T_K ** 4 - T0 ** 4);
	return THERMO_DB[sp].dHf_298 + sensibleJmol / 1000.0;
}

export function molarEnthalpyWaterLiq(T_K: number): number {
	return DHF_H2O_LIQ_298 + (CP_H2O_LIQ * (T_K - 298.15)) / 1000.0;
}

export function streamEnthalpy(
	nDict: SpeciesRecord,
	T_C: number,
	phase: 'gas' | 'liquid_water' = 'gas'
): number {
	const T_K = T_C + 273.15;
	if (phase === 'liquid_water') {
		return nDict.H2O * molarEnthalpyWaterLiq(T_K);
	}
	let sum = 0;
	for (const sp of SPECIES) {
		sum += nDict[sp] * molarEnthalpyGas(sp, T_K);
	}
	return sum;
}

export function streamLhv(nDict: SpeciesRecord): number {
	let sum = 0;
	for (const sp of SPECIES) {
		sum += nDict[sp] * LHV_MOLAR[sp];
	}
	return sum;
}

export function pSatH2OBar(T_C: number): number {
	const T_K = T_C + 273.15;
	const log10p = ANTOINE_H2O.A - ANTOINE_H2O.B / (T_K + ANTOINE_H2O.C);
	return 10.0 ** log10p;
}

/** Constante de equilibrio SMR Kp1(T) [bar^2] — Xu & Froment (1989) Ec. 12 [1] */
export function kp1Smr(T_eq_K: number): number {
	return Math.exp(-26830.0 / T_eq_K + 30.114);
}

/** Constante de equilibrio WGS Kp2(T) [-] — Xu & Froment (1989) Ec. 13 [1] */
export function kp2Wgs(T_eq_K: number): number {
	return Math.exp(4400.0 / T_eq_K - 4.036);
}
