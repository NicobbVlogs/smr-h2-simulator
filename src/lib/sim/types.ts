export const SPECIES = ['CH4', 'C2H6', 'C3H8', 'H2O', 'CO', 'CO2', 'H2', 'N2'] as const;

export type Species = (typeof SPECIES)[number];

export type SpeciesRecord = Record<Species, number>;

export type EquipmentId =
	| 'HDS-101'
	| 'E-101'
	| 'R-101'
	| 'HTS-LTS'
	| 'V-101'
	| 'PSA-101'
	| 'F-101';

export type StreamId =
	| 'S1'
	| 'S1_HDS'
	| 'S2'
	| 'S3'
	| 'S4'
	| 'S4_HTS'
	| 'S5'
	| 'S6'
	| 'S7'
	| 'S8'
	| 'S9'
	| 'S10';

export type MainStreamId = 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'S7' | 'S8' | 'S9' | 'S10';

export interface PlantParams {
	F_GN: number;
	y_CH4: number;
	y_C2H6: number;
	y_C3H8: number;
	y_CO2: number;
	SC: number;
	T_SMR: number;
	P_SMR: number;
	dT_app_SMR: number;
	dT_app_HTS: number;
	dT_app_LTS: number;
	eta_PSA: number;
	eta_rad: number;
}

export interface StreamData {
	id: StreamId;
	tag: string;
	name: string;
	T_C: number;
	P_bar: number;
	F_tot: number;
	m_tot_kg_h: number;
	n: SpeciesRecord;
	y: SpeciesRecord;
	phase: 'gas' | 'liquid_water';
	H_MJ_h: number;
	LHV_MJ_h: number;
}

export interface ReformerResult {
	n_out: SpeciesRecord;
	xi_SMR: number;
	xi_WGS: number;
	Kp1: number;
	Kp2: number;
	T_eq_SMR_C: number;
	T_eq_WGS_C: number;
	conv_CH4_pct: number;
	conv_C_hc_pct: number;
	n_tot_out: number;
}

export interface AdiabaticWgsResult {
	n_out: SpeciesRecord;
	T_in_C: number;
	T_out_C: number;
	T_eq_C: number;
	Kp2: number;
	xi_WGS: number;
	conv_CO_pct: number;
}

export interface UnitResults {
	'HDS-101': {
		Q_MJ_h: number;
		Q_kW: number;
		T_in: number;
		T_out: number;
		P_in: number;
		P_out: number;
	};
	'E-101': {
		Q_MJ_h: number;
		Q_kW: number;
		C_hc_S1: number;
		F_steam: number;
		SC: number;
		T_out: number;
		P_out: number;
	};
	'R-101': ReformerResult & {
		Q_MJ_h: number;
		Q_kW: number;
		T_in: number;
		T_out: number;
		P_out: number;
		dT_app: number;
	};
	'HTS-LTS': {
		Q_WHB_MJ_h: number;
		Q_WHB_kW: number;
		Q_inter_MJ_h: number;
		Q_inter_kW: number;
		Q_total_MJ_h: number;
		Q_total_kW: number;
		HTS: AdiabaticWgsResult;
		LTS: AdiabaticWgsResult;
		conv_CO_total_pct: number;
		dT_app_HTS: number;
		dT_app_LTS: number;
		P_HTS: number;
		P_LTS: number;
	};
	'V-101': {
		Q_MJ_h: number;
		Q_kW: number;
		T_flash: number;
		P_flash: number;
		P_sat_bar: number;
		y_H2O_sat: number;
		cond_frac_pct: number;
	};
	'PSA-101': {
		Q_MJ_h: number;
		Q_kW: number;
		eta_PSA: number;
		T_op: number;
		P_in: number;
		P_H2: number;
		P_tail: number;
	};
	'F-101': {
		Q_R101_MJ_h: number;
		Q_R101_kW: number;
		Q_horno_MJ_h: number;
		Q_horno_kW: number;
		Q_LHV_S9_MJ_h: number;
		Q_LHV_S9_kW: number;
		Q_trim_MJ_h: number;
		Q_trim_kW: number;
		Q_exceso_S9_MJ_h: number;
		Q_convectiva_MJ_h: number;
		Q_convectiva_kW: number;
		eta_rad: number;
		LHV_GN_molar: number;
		frac_S9_pct: number;
		n_flue: { CO2: number; H2O: number; O2: number; N2: number };
		O2_air: number;
		N2_air: number;
		excess_air: number;
	};
}

export interface AtomicAuditRow {
	element: 'C' | 'H' | 'O' | 'N';
	inAtoms: number;
	outAtoms: number;
	diff: number;
	closurePct: number;
}

export interface PlantKPIs {
	H2_kmol_h: number;
	H2_kg_h: number;
	H2_tpd: number;
	eta_global_LHV_pct: number;
	conv_CH4_SMR_pct: number;
	conv_CO_shift_pct: number;
	Q_R101_MW: number;
	Q_horno_MW: number;
	F_S10_kmol_h: number;
	specific_CO2_kg_per_kgH2: number;
	CO2_emitted_kg_h: number;
}

export interface SimulationResult {
	valid: boolean;
	error?: string;
	y_N2: number;
	streams: Record<StreamId, StreamData>;
	units: UnitResults;
	atomicAudit: AtomicAuditRow[];
	kpis: PlantKPIs;
}

export type SensitivitySpecies = 'H2' | 'H2O' | 'CO' | 'CO2' | 'CH4';

export interface SensitivityResult {
	T_grid: number[];
	data_T: Record<SensitivitySpecies, number[]>;
	conv_T: number[];
	P_grid: number[];
	data_P: Record<SensitivitySpecies, number[]>;
	conv_P: number[];
}

export type H2SweepParamKey = 'T_SMR' | 'P_SMR' | 'SC' | 'eta_PSA' | 'F_GN' | 'eta_rad';

export interface H2SweepPoint {
	x: number;
	H2_kmol_h: number;
	H2_tpd: number;
	eta_LHV_pct: number;
	conv_CH4_pct: number;
	Q_horno_MW: number;
	F_S10_kmol_h: number;
	specific_CO2: number;
}

export interface H2ProductionSweep {
	key: H2SweepParamKey;
	title: string;
	shortLabel: string;
	axisLabel: string;
	unit: string;
	currentVal: number;
	min: number;
	max: number;
	displayScale: number;
	decimals: number;
	secondaryMetric: 'eta' | 'Q_horno' | 'F_S10' | 'CO2';
	secondaryLabel: string;
	secondaryUnit: string;
	insight: string;
	points: H2SweepPoint[];
}

export type TornadoRangeMode = 'pct15' | 'full';
export type TornadoMetric = 'H2_kmol_h' | 'eta_LHV_pct';

export interface TornadoBarItem {
	key: H2SweepParamKey;
	title: string;
	shortLabel: string;
	unit: string;
	displayScale: number;
	decimals: number;
	xBase: number;
	xLow: number;
	xHigh: number;
	yBase: number;
	yLow: number;
	yHigh: number;
	deltaLow: number;
	deltaHigh: number;
	span: number;
	isInverse: boolean;
}

export interface PdpPoint {
	x: number;
	u: number; // normalized [0, 1] along parameter range
	pdpMean: number;
	pdpCentered: number;
	iceMin: number;
	iceMax: number;
	iceValues: number[];
	currentCurveVal: number;
}

export interface PdpVariableSeries {
	key: H2SweepParamKey;
	title: string;
	shortLabel: string;
	axisLabel: string;
	unit: string;
	min: number;
	max: number;
	currentVal: number;
	currentU: number;
	displayScale: number;
	decimals: number;
	colorVar: string;
	globalMean: number;
	points: PdpPoint[];
}

export interface SelectionTarget {
	kind: 'equipment' | 'stream';
	id: EquipmentId | StreamId;
}
