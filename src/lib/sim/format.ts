import type { Species } from './types';

export const SPECIES_LABEL: Record<Species, string> = {
	CH4: 'CH₄',
	C2H6: 'C₂H₆',
	C3H8: 'C₃H₈',
	H2O: 'H₂O',
	CO: 'CO',
	CO2: 'CO₂',
	H2: 'H₂',
	N2: 'N₂'
};

export function fmtNum(n: number, dec = 1): string {
	return n.toLocaleString('en-US', {
		minimumFractionDigits: dec,
		maximumFractionDigits: dec
	});
}
