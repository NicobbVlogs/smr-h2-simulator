/**
 * Brent's root-finding algorithm (equivalent to scipy.optimize.brentq).
 * Finds a root of f(x) = 0 in the bracket [a, b] where f(a) and f(b) have opposite signs.
 */
export function brentq(
	f: (x: number) => number,
	a: number,
	b: number,
	xtol = 1e-12,
	rtol = 8.881784197001252e-16,
	maxiter = 200
): number {
	let xpre = a;
	let xcur = b;
	let fpre = f(xpre);
	let fcur = f(xcur);

	if (fpre === 0) return xpre;
	if (fcur === 0) return xcur;
	if (fpre * fcur > 0) {
		throw new Error(`brentq: f(a) and f(b) must have opposite signs (f(${a})=${fpre}, f(${b})=${fcur})`);
	}

	let xblk = 0;
	let fblk = 0;
	let spre = 0;
	let scur = 0;

	for (let i = 0; i < maxiter; i++) {
		if (fpre !== 0 && fcur !== 0 && Math.sign(fpre) !== Math.sign(fcur)) {
			xblk = xpre;
			fblk = fpre;
			spre = scur = xcur - xpre;
		}
		if (Math.abs(fblk) < Math.abs(fcur)) {
			xpre = xcur;
			xcur = xblk;
			xblk = xpre;
			fpre = fcur;
			fcur = fblk;
			fblk = fpre;
		}

		const delta = (xtol + rtol * Math.abs(xcur)) / 2;
		const sbis = (xblk - xcur) / 2;

		if (fcur === 0 || Math.abs(sbis) < delta) {
			return xcur;
		}

		if (Math.abs(spre) > delta && Math.abs(fcur) < Math.abs(fpre)) {
			let stry: number;
			if (xpre === xblk) {
				// Linear interpolation
				stry = (-fcur * (xcur - xpre)) / (fcur - fpre);
			} else {
				// Inverse quadratic interpolation
				const dpre = (fpre - fcur) / (xpre - xcur);
				const dblk = (fblk - fcur) / (xblk - xcur);
				stry = (-fcur * (fblk * dblk - fpre * dpre)) / (dblk * dpre * (fblk - fpre));
			}

			if (2 * Math.abs(stry) < Math.min(Math.abs(spre), 3 * Math.abs(sbis) - delta)) {
				spre = scur;
				scur = stry;
			} else {
				spre = sbis;
				scur = sbis;
			}
		} else {
			spre = sbis;
			scur = sbis;
		}

		xpre = xcur;
		fpre = fcur;

		if (Math.abs(scur) > delta) {
			xcur += scur;
		} else {
			xcur += sbis > 0 ? delta : -delta;
		}
		fcur = f(xcur);
	}

	return xcur;
}
