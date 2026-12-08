import type ExcelJS from 'exceljs';
import { MAIN_STREAM_ORDER } from './engine';
import { SPECIES_LABEL } from './format';
import { CP_H2O_LIQ, DHF_H2O_LIQ_298, THERMO_DB } from './thermo';
import { SPECIES, type PlantParams, type SimulationResult } from './types';

function round(n: number, decimals: number): number {
	const f = 10 ** decimals;
	return Math.round(n * f) / f;
}

function colLetter(col: number): string {
	let s = '';
	let n = col;
	while (n > 0) {
		const m = (n - 1) % 26;
		s = String.fromCharCode(65 + m) + s;
		n = Math.floor((n - 1) / 26);
	}
	return s;
}

function xmlEscape(s: string): string {
	return s
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

function makeWgsExcelFormula(a: string, b: string, c: string, d: string, kp: string): string {
	const Aq = `(${kp}-1)`;
	const Bq = `(-(${kp}*(${a}+${b})+${c}+${d}))`;
	const Cq = `(${kp}*(${a})*(${b})-(${c})*(${d}))`;
	const disc = `SQRT(MAX(0,${Bq}^2-4*${Aq}*${Cq}))`;
	const r1 = `((-${Bq}-${disc})/(2*${Aq}))`;
	const r2 = `((-${Bq}+${disc})/(2*${Aq}))`;
	const lo = `MAX(-(${c}),-(${d}))`;
	const hi = `MIN(${a},${b})`;
	return `IF(ABS(${Aq})<0.000001,-${Cq}/${Bq},IF(AND(${r1}>=${lo}-0.0001,${r1}<=${hi}+0.0001),${r1},${r2}))`;
}

// =============================================================================
// DrawingML Native Excel Shapes (7 Equipment Boxes + 18 Flow/Heat Connectors)
// =============================================================================
function buildBoxAnchor(
	shapeId: number,
	name: string,
	c1: number,
	c1Off: number,
	r1: number,
	r1Off: number,
	c2: number,
	c2Off: number,
	r2: number,
	r2Off: number,
	fillHex: string,
	borderHex: string,
	lines: [string, number, boolean, string][],
	borderPt = 1.75
): string {
	const wEmu = Math.round(borderPt * 12700);
	const bodyXml = lines
		.map(([text, sizePt, bold, colorHex]) => {
			const bAttr = bold ? ' b="1"' : ' b="0"';
			return (
				`<a:p><a:pPr algn="ctr"/><a:r>` +
				`<a:rPr lang="es-ES" sz="${sizePt * 100}"${bAttr}>` +
				`<a:solidFill><a:srgbClr val="${colorHex}"/></a:solidFill>` +
				`<a:latin typeface="Calibri"/>` +
				`</a:rPr><a:t>${xmlEscape(text)}</a:t></a:r></a:p>`
			);
		})
		.join('');

	return `
  <xdr:twoCellAnchor>
    <xdr:from>
      <xdr:col>${c1}</xdr:col><xdr:colOff>${c1Off}</xdr:colOff>
      <xdr:row>${r1}</xdr:row><xdr:rowOff>${r1Off}</xdr:rowOff>
    </xdr:from>
    <xdr:to>
      <xdr:col>${c2}</xdr:col><xdr:colOff>${c2Off}</xdr:colOff>
      <xdr:row>${r2}</xdr:row><xdr:rowOff>${r2Off}</xdr:rowOff>
    </xdr:to>
    <xdr:sp macro="" textlink="">
      <xdr:nvSpPr>
        <xdr:cNvPr id="${shapeId}" name="${xmlEscape(name)}"/>
        <xdr:cNvSpPr/>
      </xdr:nvSpPr>
      <xdr:spPr>
        <a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></a:xfrm>
        <a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 6000"/></a:avLst></a:prstGeom>
        <a:solidFill><a:srgbClr val="${fillHex}"/></a:solidFill>
        <a:ln w="${wEmu}"><a:solidFill><a:srgbClr val="${borderHex}"/></a:solidFill></a:ln>
      </xdr:spPr>
      <xdr:txBody>
        <a:bodyPr vertOverflow="clip" horzOverflow="clip" wrap="square" lIns="54864" tIns="36576" rIns="54864" bIns="36576" anchor="ctr"/>
        <a:lstStyle/>
        ${bodyXml}
      </xdr:txBody>
    </xdr:sp>
    <xdr:clientData/>
  </xdr:twoCellAnchor>`;
}

function buildArrowAnchor(
	shapeId: number,
	name: string,
	c1: number,
	c1Off: number,
	r1: number,
	r1Off: number,
	c2: number,
	c2Off: number,
	r2: number,
	r2Off: number,
	colorHex: string,
	widthPt = 2.0,
	opts: { flipH?: boolean; flipV?: boolean; headArrow?: boolean; tailArrow?: boolean; dashed?: boolean } = {}
): string {
	const wEmu = Math.round(widthPt * 12700);
	const flips = `${opts.flipH ? ' flipH="1"' : ''}${opts.flipV ? ' flipV="1"' : ''}`;
	const dashXml = opts.dashed ? '<a:prstDash val="dash"/>' : '';
	const headXml = opts.headArrow ? '<a:headEnd type="triangle" w="med" len="med"/>' : '';
	const tailXml = opts.tailArrow !== false ? '<a:tailEnd type="triangle" w="med" len="med"/>' : '';
	return `
  <xdr:twoCellAnchor>
    <xdr:from>
      <xdr:col>${c1}</xdr:col><xdr:colOff>${c1Off}</xdr:colOff>
      <xdr:row>${r1}</xdr:row><xdr:rowOff>${r1Off}</xdr:rowOff>
    </xdr:from>
    <xdr:to>
      <xdr:col>${c2}</xdr:col><xdr:colOff>${c2Off}</xdr:colOff>
      <xdr:row>${r2}</xdr:row><xdr:rowOff>${r2Off}</xdr:rowOff>
    </xdr:to>
    <xdr:cxnSp macro="">
      <xdr:nvCxnSpPr>
        <xdr:cNvPr id="${shapeId}" name="${xmlEscape(name)}"/>
        <xdr:cNvCxnSpPr/>
      </xdr:nvCxnSpPr>
      <xdr:spPr>
        <a:xfrm${flips}><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></a:xfrm>
        <a:prstGeom prst="line"><a:avLst/></a:prstGeom>
        <a:ln w="${wEmu}">
          <a:solidFill><a:srgbClr val="${colorHex}"/></a:solidFill>
          ${dashXml}${headXml}${tailXml}
        </a:ln>
      </xdr:spPr>
    </xdr:cxnSp>
    <xdr:clientData/>
  </xdr:twoCellAnchor>`;
}

function buildDrawingXml(sim: SimulationResult, params: PlantParams): string {
	const u = sim.units;
	const qE101Mw = (u['E-101'].Q_MJ_h / 3600).toFixed(2);
	const qHornoMw = (u['F-101'].Q_horno_MJ_h / 3600).toFixed(2);
	const anchors: string[] = [];
	let sid = 100;

	// 7 Native Excel Equipment Shapes
	anchors.push(
		buildBoxAnchor(sid++, 'HDS-101 Desulfurador', 3, 30000, 16, 20000, 4, 760000, 20, 210000, 'BDD7EE', '1F4E79', [
			['HDS-101', 11, true, '1A2340'],
			['Desulfurador ZnO', 9, true, '1F4E79'],
			[`370 °C · ${(params.P_SMR + 2).toFixed(1)} bar`, 8, false, '1A2340'],
			['Remoción H₂S < 0.1 ppm', 8, false, '374151']
		])
	);
	anchors.push(
		buildBoxAnchor(sid++, 'E-101 Precalentador', 6, 40000, 16, 20000, 8, 720000, 20, 210000, 'BDD7EE', '0E7490', [
			['E-101', 11, true, '1A2340'],
			['Mezclador / Precalent.', 9, true, '0E7490'],
			[`600 °C · ${(params.P_SMR + 1).toFixed(1)} bar · S/C = ${params.SC.toFixed(2)}`, 8, false, '1A2340'],
			[`Q = +${qE101Mw} MW`, 8, true, 'C00000']
		])
	);
	anchors.push(
		buildBoxAnchor(
			sid++,
			'R-101 Reformador Primario',
			10,
			30000,
			15,
			25000,
			12,
			760000,
			21,
			200000,
			'FCE4D6',
			'C00000',
			[
				['R-101 · REFORMADOR PRIMARIO (Ni)', 10, true, '991B1B'],
				[`${params.T_SMR.toFixed(0)} °C · ${params.P_SMR.toFixed(1)} bar · ΔT_app = ${params.dT_app_SMR.toFixed(0)} °C`, 8, true, '1A2340'],
				['r1: CH₄ + H₂O ⇌ CO + 3 H₂', 8, false, '1A2340'],
				['r2: CO + H₂O ⇌ CO₂ + H₂', 8, false, '1A2340'],
				['Craqueo C₂⁺ irreversible', 8, false, '595959']
			],
			2.25
		)
	);
	anchors.push(
		buildBoxAnchor(sid++, 'HTS-LTS Reactores Shift', 14, 30000, 16, 20000, 15, 760000, 20, 210000, 'FFF2CC', 'B45309', [
			['HTS / LTS', 11, true, '78350F'],
			['Reactores Shift', 9, true, '1A2340'],
			['CO + H₂O ⇌ CO₂ + H₂', 8, false, '1A2340'],
			['350°C / 205°C · Adiab.', 8, false, '595959']
		])
	);
	anchors.push(
		buildBoxAnchor(sid++, 'V-101 Condensador Flash', 17, 30000, 16, 20000, 18, 760000, 20, 210000, 'BDD7EE', '1D4ED8', [
			['V-101', 11, true, '1A2340'],
			['Condensador Flash', 9, true, '1D4ED8'],
			[`40 °C · ${(params.P_SMR - 1.5).toFixed(1)} bar`, 8, false, '1A2340'],
			['Antoine + Raoult', 8, false, '374151']
		])
	);
	anchors.push(
		buildBoxAnchor(
			sid++,
			'PSA-101 Purificador H2',
			20,
			30000,
			16,
			20000,
			21,
			760000,
			20,
			210000,
			'E2EFDA',
			'0D7A65',
			[
				['PSA-101', 11, true, '065F46'],
				['Purificador H₂', 9, true, '0D7A65'],
				[`40 °C · η_PSA = ${(params.eta_PSA * 100).toFixed(0)}%`, 8, false, '1A2340'],
				['H₂ 99.99% · Isotérm.', 8, false, '374151']
			],
			2.0
		)
	);
	anchors.push(
		buildBoxAnchor(
			sid++,
			'F-101 Horno Radiante',
			10,
			30000,
			29,
			25000,
			12,
			760000,
			34,
			210000,
			'FCE4D6',
			'C00000',
			[
				['F-101 · HORNO RADIANTE', 10, true, '991B1B'],
				[`η_rad = ${(params.eta_rad * 100).toFixed(0)}% · 15% Exceso Aire`, 8, true, '1A2340'],
				['Combustión: Cola PSA (S9) + Trim (S10)', 8, false, '1A2340'],
				[`Demanda LHV = ${qHornoMw} MW`, 8, true, 'C00000']
			],
			2.25
		)
	);

	// 18 Native Excel Arrows / Connectors
	const BLUE = '2F5597';
	const TEAL = '0E7490';
	const HEAT = 'C00000';
	const GREEN = '0D7A65';
	const PURPLE = '6D28D9';

	anchors.push(buildArrowAnchor(sid++, 'Flujo S1', 2, 20000, 18, 115000, 3, 25000, 18, 115000, BLUE, 2.25));
	anchors.push(buildArrowAnchor(sid++, 'Flujo S1 prima', 5, 0, 18, 115000, 6, 35000, 18, 115000, BLUE, 2.25));
	anchors.push(buildArrowAnchor(sid++, 'Flujo S3', 9, 0, 18, 115000, 10, 25000, 18, 115000, BLUE, 2.5));
	anchors.push(buildArrowAnchor(sid++, 'Flujo S4', 13, 0, 18, 115000, 14, 25000, 18, 115000, HEAT, 2.5));
	anchors.push(buildArrowAnchor(sid++, 'Flujo S5', 16, 0, 18, 115000, 17, 25000, 18, 115000, BLUE, 2.5));
	anchors.push(buildArrowAnchor(sid++, 'Flujo S7', 19, 0, 18, 115000, 20, 25000, 18, 115000, BLUE, 2.5));
	anchors.push(buildArrowAnchor(sid++, 'Flujo S8 H2', 22, 0, 18, 115000, 23, 0, 18, 115000, GREEN, 2.75));
	anchors.push(buildArrowAnchor(sid++, 'Flujo S2 Vapor', 8, 10000, 10, 10000, 8, 10000, 16, 15000, TEAL, 2.25));
	anchors.push(buildArrowAnchor(sid++, 'Flujo S6 Condensado', 18, 10000, 20, 215000, 18, 10000, 23, 0, TEAL, 2.25));
	anchors.push(
		buildArrowAnchor(sid++, 'Reciclo S9 vertical', 21, 0, 20, 215000, 21, 0, 30, 120000, PURPLE, 2.25, {
			tailArrow: false,
			dashed: true
		})
	);
	anchors.push(
		buildArrowAnchor(sid++, 'Reciclo S9 horizontal', 12, 770000, 30, 120000, 21, 0, 30, 120000, PURPLE, 2.25, {
			flipH: true,
			tailArrow: true,
			dashed: true
		})
	);
	anchors.push(buildArrowAnchor(sid++, 'Flujo S10 Trim', 9, 10000, 32, 115000, 10, 25000, 32, 115000, PURPLE, 2.25));
	anchors.push(
		buildArrowAnchor(sid++, 'Calor Radiante Q_R101', 10, 400000, 21, 210000, 10, 400000, 29, 20000, HEAT, 2.75, {
			flipV: true,
			tailArrow: true,
			dashed: true
		})
	);
	anchors.push(buildArrowAnchor(sid++, 'Gases de Chimenea', 11, 380000, 34, 215000, 11, 380000, 36, 0, HEAT, 2.0));
	anchors.push(
		buildArrowAnchor(sid++, 'Guia S3', 9, 240000, 14, 150000, 9, 240000, 18, 95000, 'B45309', 1.25, {
			tailArrow: false,
			dashed: true
		})
	);
	anchors.push(
		buildArrowAnchor(sid++, 'Guia S4', 13, 350000, 14, 150000, 13, 350000, 18, 95000, HEAT, 1.25, {
			tailArrow: false,
			dashed: true
		})
	);
	anchors.push(
		buildArrowAnchor(sid++, 'Guia S5', 16, 350000, 14, 150000, 16, 350000, 18, 95000, 'B45309', 1.25, {
			tailArrow: false,
			dashed: true
		})
	);
	anchors.push(
		buildArrowAnchor(sid++, 'Guia S7', 19, 350000, 14, 150000, 19, 350000, 18, 95000, BLUE, 1.25, {
			tailArrow: false,
			dashed: true
		})
	);

	return (
		'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
		'<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" ' +
		'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
		anchors.join('') +
		'\n</xdr:wsDr>\n'
	);
}

// =============================================================================
// Generador Principal de Libro Excel Estilizado con Figuras + Fórmulas Vivas
// =============================================================================
export async function buildStyledExcelBuffer(
	sim: SimulationResult,
	params: PlantParams
): Promise<Uint8Array> {
	const excelMod = await import('exceljs');
	const ExcelCtor = ((excelMod as unknown as { default?: typeof ExcelJS }).default ?? excelMod) as typeof ExcelJS;
	const jszipMod = await import('jszip');
	const JSZip = (jszipMod as unknown as { default?: typeof import('jszip') }).default ?? jszipMod;

	const wb = new ExcelCtor.Workbook();
	wb.creator = 'Simulador Planta H2 SMR';
	wb.created = new Date();

	const ws = wb.addWorksheet('Diagrama_Balance', {
		views: [{ showGridLines: true, zoomScale: 80 }],
		pageSetup: {
			orientation: 'landscape',
			fitToPage: true,
			fitToWidth: 1,
			fitToHeight: 1,
			margins: { left: 0.25, right: 0.25, top: 0.3, bottom: 0.3, header: 0.3, footer: 0.3 }
		}
	});
	const wsEn = wb.addWorksheet('Balance_Energetico', { views: [{ showGridLines: true }] });
	const wsRes = wb.addWorksheet('Resumen_Corrientes', { views: [{ showGridLines: true }] });

	// Styles
	const mkFill = (hex: string): ExcelJS.Fill => ({
		type: 'pattern',
		pattern: 'solid',
		fgColor: { argb: `FF${hex}` }
	});
	const mkFont = (size: number, color: string, bold = false, italic = false): Partial<ExcelJS.Font> => ({
		name: 'Calibri',
		size,
		bold,
		italic,
		color: { argb: `FF${color}` }
	});

	const F_TITLE = mkFont(14, 'FFFFFF', true);
	const F_SUBTITLE = mkFont(10, 'D9E2F3', false, true);
	const F_STREAM_HDR = mkFont(9, 'FFFFFF', true);
	const F_SUB_HDR = mkFont(8.5, '1F4E79', false, true);
	const F_SP = mkFont(9.5, '1A2340', true);
	const F_VAL = mkFont(9.5, '111827', false);
	const F_VAL_BOLD = mkFont(9.5, '111827', true);
	const F_INPUT = mkFont(9.5, '0B3D0B', true);
	const F_HEAT = mkFont(9.5, 'C00000', true);
	const F_COOL = mkFont(9.5, '1D4ED8', true);
	const F_OK = mkFont(9.5, '0D7A65', true);
	const F_UNIT = mkFont(8.5, '595959', false, true);
	const F_NOTE = mkFont(8.5, '374151', false, true);

	const FILL_NAVY = mkFill('1A2340');
	const FILL_STEEL = mkFill('2F5597');
	const FILL_TEAL = mkFill('0E7490');
	const FILL_RED = mkFill('C0392B');
	const FILL_AMBER = mkFill('B45309');
	const FILL_GREEN_HDR = mkFill('0D7A65');
	const FILL_PURPLE = mkFill('6D28D9');
	const FILL_YELLOW_SP = mkFill('FFF266');
	const FILL_GREEN_IN = mkFill('92D050');
	const FILL_SOLVER = mkFill('FFE699');
	const FILL_TOTAL = mkFill('D9E1F2');
	const FILL_SOFT_BG = mkFill('F2F5F8');
	const FILL_HEAT_SOFT = mkFill('FCE4D6');
	const FILL_OK_SOFT = mkFill('E2EFDA');
	const FILL_WHITE = mkFill('FFFFFF');

	const thinGray: ExcelJS.Border = { style: 'thin', color: { argb: 'FFBFBFBF' } };
	const thinDark: ExcelJS.Border = { style: 'thin', color: { argb: 'FF1A2340' } };
	const medRed: ExcelJS.Border = { style: 'medium', color: { argb: 'FFC00000' } };
	const dblDark: ExcelJS.Border = { style: 'double', color: { argb: 'FF1A2340' } };

	const B_CELL: Partial<ExcelJS.Borders> = { left: thinGray, right: thinGray, top: thinGray, bottom: thinGray };
	const B_BOX: Partial<ExcelJS.Borders> = { left: thinDark, right: thinDark, top: thinDark, bottom: thinDark };
	const B_TOTAL: Partial<ExcelJS.Borders> = { left: thinDark, right: thinDark, top: thinDark, bottom: dblDark };
	const B_HEAT: Partial<ExcelJS.Borders> = { left: medRed, right: medRed, top: medRed, bottom: medRed };

	const AL_L: Partial<ExcelJS.Alignment> = { horizontal: 'left', vertical: 'middle' };
	const AL_R: Partial<ExcelJS.Alignment> = { horizontal: 'right', vertical: 'middle' };
	const AL_C: Partial<ExcelJS.Alignment> = { horizontal: 'center', vertical: 'middle' };

	const FMT_4 = '0.0000';
	const FMT_2 = '#,##0.00';
	const FMT_1 = '#,##0.0';
	const FMT_PCT = '0.00';
	const FMT_SCI = '0.00E+00';

	function styleRangeHeader(
		sheet: ExcelJS.Worksheet,
		r: number,
		c1: number,
		c2: number,
		text: string,
		fill: ExcelJS.Fill,
		font = F_STREAM_HDR
	) {
		sheet.mergeCells(r, c1, r, c2);
		const cell = sheet.getCell(r, c1);
		cell.value = text;
		cell.font = font;
		cell.alignment = AL_C;
		for (let c = c1; c <= c2; c++) {
			const x = sheet.getCell(r, c);
			x.fill = fill;
			x.border = B_BOX;
		}
	}

	function writeStreamBlock(
		sheet: ExcelJS.Worksheet,
		topRow: number,
		spCol: number,
		valCol: number,
		title: string,
		subtitle: string,
		headerFill: ExcelJS.Fill,
		formulas: string[],
		extraRows?: [string, string, string, Partial<ExcelJS.Font> | null, ExcelJS.Fill | null][]
	) {
		styleRangeHeader(sheet, topRow, spCol, valCol, title, headerFill);
		sheet.mergeCells(topRow + 1, spCol, topRow + 1, valCol);
		const sub = sheet.getCell(topRow + 1, spCol);
		sub.value = subtitle;
		sub.font = F_SUB_HDR;
		sub.fill = FILL_SOFT_BG;
		sub.alignment = AL_C;
		sheet.getCell(topRow + 1, spCol).border = B_BOX;
		sheet.getCell(topRow + 1, valCol).border = B_BOX;

		const firstSpRow = topRow + 2;
		SPECIES.forEach((sp, i) => {
			const r = firstSpRow + i;
			const cSp = sheet.getCell(r, spCol);
			cSp.value = SPECIES_LABEL[sp];
			cSp.font = F_SP;
			cSp.fill = FILL_YELLOW_SP;
			cSp.alignment = AL_C;
			cSp.border = B_CELL;

			const cVal = sheet.getCell(r, valCol);
			cVal.value = { formula: formulas[i] };
			cVal.font = F_VAL;
			cVal.fill = FILL_WHITE;
			cVal.alignment = AL_R;
			cVal.numFmt = FMT_4;
			cVal.border = B_CELL;
		});

		const lastSpRow = firstSpRow + SPECIES.length - 1;
		const totRow = lastSpRow + 1;
		const ltr = colLetter(valCol);

		const cTl = sheet.getCell(totRow, spCol);
		cTl.value = 'Total';
		cTl.font = F_VAL_BOLD;
		cTl.fill = FILL_TOTAL;
		cTl.alignment = AL_C;
		cTl.border = B_TOTAL;

		const cTv = sheet.getCell(totRow, valCol);
		cTv.value = { formula: `SUM(${ltr}${firstSpRow}:${ltr}${lastSpRow})` };
		cTv.font = F_VAL_BOLD;
		cTv.fill = FILL_TOTAL;
		cTv.alignment = AL_R;
		cTv.numFmt = FMT_2;
		cTv.border = B_TOTAL;

		if (extraRows) {
			extraRows.forEach(([lbl, fml, numFmt, fnt, fl], idx) => {
				const r = totRow + 1 + idx;
				const c1 = sheet.getCell(r, spCol);
				c1.value = lbl;
				c1.font = F_NOTE;
				c1.fill = fl ?? FILL_SOFT_BG;
				c1.alignment = AL_C;
				c1.border = B_CELL;

				const c2 = sheet.getCell(r, valCol);
				c2.value = { formula: fml };
				c2.font = fnt ?? F_VAL_BOLD;
				c2.fill = fl ?? FILL_SOFT_BG;
				c2.alignment = AL_R;
				c2.numFmt = numFmt;
				c2.border = B_CELL;
			});
		}
	}

	// =========================================================================
	// HOJA 1: Diagrama_Balance
	// =========================================================================
	const colWidths = [
		11.5, 11.5, 7.5, 11.5, 15.5, 9.5, 11.0, 11.0, 11.0, 6.5, 11.5, 11.5, 11.5, 10.5, 11.5, 11.5,
		10.5, 11.5, 11.5, 10.5, 11.5, 11.5, 9.5, 11.5, 12.5
	];
	colWidths.forEach((w, idx) => {
		ws.getColumn(idx + 1).width = w;
	});

	ws.getRow(1).height = 26;
	ws.getRow(2).height = 19;
	ws.getRow(3).height = 8;
	for (let r = 4; r <= 45; r++) ws.getRow(r).height = 18.5;
	ws.getRow(15).height = 16;
	ws.getRow(22).height = 18;
	ws.getRow(30).height = 18;
	ws.getRow(31).height = 20;

	// Banner
	ws.mergeCells('A1:Y1');
	ws.getCell('A1').value = 'BALANCE DE MASA Y ENERGÍA — PLANTA DE HIDRÓGENO POR REFORMADO DE METANO CON VAPOR (SMR)';
	ws.getCell('A1').font = F_TITLE;
	ws.getCell('A1').alignment = AL_C;
	for (let c = 1; c <= 25; c++) ws.getCell(1, c).fill = FILL_NAVY;

	ws.mergeCells('A2:Y2');
	ws.getCell('A2').value = `Caso simulado (${params.F_GN.toFixed(0)} kmol/h GN · S/C ${params.SC.toFixed(2)} · ${params.T_SMR.toFixed(0)} °C · ${params.P_SMR.toFixed(1)} bar · η_PSA ${(params.eta_PSA * 100).toFixed(0)}% · η_rad ${(params.eta_rad * 100).toFixed(0)}%) — Celdas verdes: variables independientes · Amarillas: especies · Fórmulas vivas`;
	ws.getCell('A2').font = F_SUBTITLE;
	ws.getCell('A2').alignment = AL_C;
	for (let c = 1; c <= 25; c++) ws.getCell(2, c).fill = FILL_NAVY;

	// A4:C13 Variables Independientes
	styleRangeHeader(ws, 4, 1, 3, 'VARIABLES INDEPENDIENTES', FILL_NAVY);
	const inputsList: [string, number, string, string, string?][] = [
		['F_GN (S1)', params.F_GN, 'kmol/h', FMT_1, 'Base molar de alimentación de gas natural fresco (variable independiente).'],
		['Relación S/C', params.SC, 'mol/mol C', FMT_2, 'Relación molar Vapor/Carbono hidrocarbonado (2.5–4.0 para evitar coque).'],
		['T_SMR (R-101)', params.T_SMR, '°C', FMT_1, 'Temperatura de salida del reformador primario R-101.'],
		['P_SMR (R-101)', params.P_SMR, 'bar', FMT_1],
		['η_PSA', params.eta_PSA, 'frac.', FMT_2],
		['η_rad (Horno)', params.eta_rad, 'frac.', FMT_2],
		['ΔT_app SMR', params.dT_app_SMR, '°C', FMT_1],
		['ΔT_app HTS', params.dT_app_HTS, '°C', FMT_1],
		['ΔT_app LTS', params.dT_app_LTS, '°C', FMT_1]
	];
	inputsList.forEach(([lbl, val, unit, fmt, note], idx) => {
		const r = 5 + idx;
		const c1 = ws.getCell(r, 1);
		c1.value = lbl;
		c1.font = F_VAL_BOLD;
		c1.fill = FILL_SOFT_BG;
		c1.alignment = AL_L;
		c1.border = B_CELL;

		const c2 = ws.getCell(r, 2);
		c2.value = val;
		c2.font = F_INPUT;
		c2.fill = FILL_GREEN_IN;
		c2.alignment = AL_R;
		c2.numFmt = fmt;
		c2.border = B_BOX;
		if (note) c2.note = note;

		const c3 = ws.getCell(r, 3);
		c3.value = unit;
		c3.font = F_UNIT;
		c3.fill = FILL_WHITE;
		c3.alignment = AL_C;
		c3.border = B_CELL;
	});

	// E4:F10 Composición GN
	styleRangeHeader(ws, 4, 5, 6, 'COMP. GAS NATURAL (yᵢ)', FILL_STEEL);
	const gnComp: [string, number | { formula: string }, boolean][] = [
		['CH₄', params.y_CH4, true],
		['C₂H₆', params.y_C2H6, true],
		['C₃H₈', params.y_C3H8, true],
		['CO₂', params.y_CO2, true],
		['N₂ (cierre)', { formula: '1-SUM(F5:F8)' }, false],
		['Σ yᵢ', { formula: 'SUM(F5:F9)' }, false]
	];
	gnComp.forEach(([lbl, val, isIn], idx) => {
		const r = 5 + idx;
		const c1 = ws.getCell(r, 5);
		c1.value = lbl;
		c1.font = idx < 5 ? F_SP : F_VAL_BOLD;
		c1.fill = idx < 5 ? FILL_YELLOW_SP : FILL_TOTAL;
		c1.alignment = AL_C;
		c1.border = idx < 5 ? B_CELL : B_TOTAL;

		const c2 = ws.getCell(r, 6);
		c2.value = val;
		c2.font = isIn ? F_INPUT : F_VAL_BOLD;
		c2.fill = isIn ? FILL_GREEN_IN : idx === 4 ? FILL_WHITE : FILL_TOTAL;
		c2.alignment = AL_R;
		c2.numFmt = '0.000';
		c2.border = isIn ? B_BOX : idx === 4 ? B_CELL : B_TOTAL;
	});
	ws.getCell('F9').note = 'Cierre de fracción molar de nitrógeno: y_N2 = 1 − (y_CH4 + y_C2H6 + y_C3H8 + y_CO2).';

	// H4:I9 S2 Vapor
	styleRangeHeader(ws, 4, 8, 9, 'S2 · VAPOR PROCESO', FILL_TEAL);
	ws.mergeCells('H5:I5');
	ws.getCell('H5').value = `350 °C · ${(params.P_SMR + 2).toFixed(1)} bar`;
	ws.getCell('H5').font = F_SUB_HDR;
	ws.getCell('H5').fill = FILL_SOFT_BG;
	ws.getCell('H5').alignment = AL_C;
	ws.getCell('H5').border = B_BOX;
	ws.getCell('I5').border = B_BOX;

	const s2Rows: [string, string, ExcelJS.Fill, Partial<ExcelJS.Font>][] = [
		['C_hc (S1)', 'B17+2*B18+3*B19', FILL_SOFT_BG, F_VAL],
		['H₂O', 'B6*I6', FILL_YELLOW_SP, F_VAL_BOLD],
		['Total', 'I7', FILL_TOTAL, F_VAL_BOLD],
		['Q_E101 MW', 'Balance_Energetico!D28', FILL_HEAT_SOFT, F_HEAT]
	];
	s2Rows.forEach(([lbl, fml, fl, fnt], idx) => {
		const r = 6 + idx;
		const c1 = ws.getCell(r, 8);
		c1.value = lbl;
		c1.font = idx === 1 ? F_SP : F_VAL_BOLD;
		c1.fill = fl;
		c1.alignment = AL_C;
		c1.border = idx === 2 ? B_TOTAL : B_CELL;

		const c2 = ws.getCell(r, 9);
		c2.value = { formula: fml };
		c2.font = fnt;
		c2.fill = idx < 2 ? FILL_WHITE : fl;
		c2.alignment = AL_R;
		c2.numFmt = idx < 2 ? FMT_4 : FMT_2;
		c2.border = idx === 2 ? B_TOTAL : B_CELL;
	});
	ws.getCell('I7').note = 'Vapor requerido: F_H2O = (S/C) × (n_CH4 + 2·n_C2H6 + 3·n_C3H8).';

	// D13:F14 S1' HDS
	styleRangeHeader(ws, 13, 4, 6, "S1' · GN DESULFURADO (HDS)", FILL_STEEL);
	const s1p1 = ws.getCell(14, 4);
	s1p1.value = `370°C · ${(params.P_SMR + 2).toFixed(1)} bar`;
	s1p1.font = F_SUB_HDR;
	s1p1.fill = FILL_SOFT_BG;
	s1p1.alignment = AL_C;
	s1p1.border = B_CELL;

	const s1p2 = ws.getCell(14, 5);
	s1p2.value = { formula: 'B25' };
	s1p2.font = F_VAL_BOLD;
	s1p2.numFmt = '0.0" kmol/h"';
	s1p2.alignment = AL_R;
	s1p2.fill = FILL_WHITE;
	s1p2.border = B_CELL;

	const s1p3 = ws.getCell(14, 6);
	s1p3.value = { formula: 'Balance_Energetico!D27' };
	s1p3.font = F_HEAT;
	s1p3.numFmt = '+0.00" MW"';
	s1p3.alignment = AL_R;
	s1p3.fill = FILL_HEAT_SOFT;
	s1p3.border = B_CELL;

	// S1 Gas Natural (Cols A-B, Rows 15-25)
	writeStreamBlock(ws, 15, 1, 2, 'S1 · GAS NATURAL', `25 °C · ${(params.P_SMR + 2.5).toFixed(1)} bar (kmol/h)`, FILL_STEEL, [
		'B5*F5',
		'B5*F6',
		'B5*F7',
		'0',
		'0',
		'B5*F8',
		'0',
		'B5*F9'
	]);

	// S3 Mezcla R-101 (Cols K-L, Rows 4-14)
	writeStreamBlock(ws, 4, 11, 12, 'S3 · MEZCLA R-101', `600 °C · ${(params.P_SMR + 1).toFixed(1)} bar (kmol/h)`, FILL_AMBER, [
		'B17',
		'B18',
		'B19',
		'B20+I7',
		'B21',
		'B22',
		'B23',
		'B24'
	]);

	// Equilibrio R-101 (Cols D-F, Rows 23-31)
	styleRangeHeader(ws, 23, 4, 6, 'EQUILIBRIO R-101 (SMR + WGS)', FILL_RED);
	const wgsR101Fml = makeWgsExcelFormula(
		'L10+2*E24+3*E25+E28',
		'L9-2*E24-3*E25-E28',
		'L11',
		'L12+5*E24+7*E25+3*E28',
		'E27'
	);
	const r101Params: [string, number | { formula: string }, string, string, ExcelJS.Fill, Partial<ExcelJS.Font>][] = [
		['ξ_C2H6', { formula: 'L7' }, 'kmol/h', FMT_4, FILL_WHITE, F_VAL],
		['ξ_C3H8', { formula: 'L8' }, 'kmol/h', FMT_4, FILL_WHITE, F_VAL],
		['Kp1 (SMR)', { formula: 'EXP(-26830/(B7-B11+273.15)+30.114)' }, 'bar²', FMT_2, FILL_WHITE, F_VAL],
		['Kp2 (WGS)', { formula: 'EXP(4400/(B7+273.15)-4.036)' }, '[-]', FMT_4, FILL_WHITE, F_VAL],
		['ξ_SMR (r1)', sim.units['R-101'].xi_SMR, 'kmol/h', FMT_4, FILL_SOLVER, F_VAL_BOLD],
		['ξ_WGS (r2)', { formula: wgsR101Fml }, 'kmol/h', FMT_4, FILL_WHITE, F_VAL_BOLD],
		['Conv. CH₄', { formula: '(1-O6/L6)*100' }, '%', FMT_PCT, FILL_HEAT_SOFT, F_HEAT]
	];
	r101Params.forEach(([lbl, val, unit, fmt, fl, fnt], idx) => {
		const r = 24 + idx;
		const c1 = ws.getCell(r, 4);
		c1.value = lbl;
		c1.font = F_VAL_BOLD;
		c1.fill = FILL_SOFT_BG;
		c1.alignment = AL_L;
		c1.border = B_CELL;

		const c2 = ws.getCell(r, 5);
		c2.value = val;
		c2.font = fnt;
		c2.fill = fl;
		c2.alignment = AL_R;
		c2.numFmt = fmt;
		c2.border = fl === FILL_SOLVER ? B_BOX : B_CELL;

		const c3 = ws.getCell(r, 6);
		c3.value = unit;
		c3.font = F_UNIT;
		c3.fill = FILL_WHITE;
		c3.alignment = AL_C;
		c3.border = B_CELL;
	});

	ws.getCell(31, 4).value = 'Res. ln(Q1/Kp1)';
	ws.getCell(31, 4).font = F_NOTE;
	ws.getCell(31, 4).fill = FILL_OK_SOFT;
	ws.getCell(31, 4).alignment = AL_L;
	ws.getCell(31, 4).border = B_CELL;

	ws.getCell(31, 5).value = { formula: 'LN(((O10*O12^3)/(O6*O9*O14^2))*(B8^2))-LN(E26)' };
	ws.getCell(31, 5).font = F_OK;
	ws.getCell(31, 5).fill = FILL_OK_SOFT;
	ws.getCell(31, 5).alignment = AL_R;
	ws.getCell(31, 5).numFmt = FMT_SCI;
	ws.getCell(31, 5).border = B_CELL;

	ws.getCell(31, 6).value = '≈ 0 (OK)';
	ws.getCell(31, 6).font = F_OK;
	ws.getCell(31, 6).fill = FILL_OK_SOFT;
	ws.getCell(31, 6).alignment = AL_C;
	ws.getCell(31, 6).border = B_CELL;

	ws.getCell('E28').note =
		'Avance molar SMR (r1) resuelto por equilibrio simultáneo Xu & Froment (1989). Si cambia T_SMR o P_SMR, use Datos -> Buscar objetivo: definir E31 con valor 0 cambiando E28.';
	ws.getCell('E29').note =
		'Avance molar WGS (r2) resuelto analíticamente mediante ecuación cuadrática exacta con Kp2(T_SMR).';

	// S4 Syngas R-101 (Cols N-O, Rows 4-14)
	writeStreamBlock(
		ws,
		4,
		14,
		15,
		'S4 · SYNGAS R-101',
		`${params.T_SMR.toFixed(0)} °C · ${params.P_SMR.toFixed(1)} bar (kmol/h)`,
		FILL_RED,
		[
			'L6-E28',
			'L7-E24',
			'L8-E25',
			'L9-2*E24-3*E25-E28-E29',
			'L10+2*E24+3*E25+E28-E29',
			'L11+E29',
			'L12+5*E24+7*E25+3*E28+E29',
			'L13'
		]
	);

	// Reactores Shift HTS/LTS (Cols G-I, Rows 23-30)
	styleRangeHeader(ws, 23, 7, 9, 'REACTORES SHIFT (HTS + LTS)', FILL_AMBER);
	const wgsHtsFml = makeWgsExcelFormula('O10', 'O9', 'O11', 'O12', 'H25');
	const wgsLtsFml = makeWgsExcelFormula('O10-H26', 'O9-H26', 'O11+H26', 'O12+H26', 'H28');
	const shiftParams: [string, number | { formula: string }, string, string, ExcelJS.Fill, Partial<ExcelJS.Font>][] = [
		['T_sal HTS', sim.units['HTS-LTS'].HTS.T_out_C, '°C', FMT_2, FILL_SOLVER, F_VAL_BOLD],
		['Kp2 (HTS)', { formula: 'EXP(4400/(H24+B12+273.15)-4.036)' }, '[-]', FMT_4, FILL_WHITE, F_VAL],
		['ξ_HTS', { formula: wgsHtsFml }, 'kmol/h', FMT_4, FILL_WHITE, F_VAL_BOLD],
		['T_sal LTS', sim.units['HTS-LTS'].LTS.T_out_C, '°C', FMT_2, FILL_SOLVER, F_VAL_BOLD],
		['Kp2 (LTS)', { formula: 'EXP(4400/(H27+B13+273.15)-4.036)' }, '[-]', FMT_4, FILL_WHITE, F_VAL],
		['ξ_LTS', { formula: wgsLtsFml }, 'kmol/h', FMT_4, FILL_WHITE, F_VAL_BOLD],
		['Conv. CO tot.', { formula: '(1-R10/O10)*100' }, '%', FMT_PCT, FILL_OK_SOFT, F_OK]
	];
	shiftParams.forEach(([lbl, val, unit, fmt, fl, fnt], idx) => {
		const r = 24 + idx;
		const c1 = ws.getCell(r, 7);
		c1.value = lbl;
		c1.font = F_VAL_BOLD;
		c1.fill = FILL_SOFT_BG;
		c1.alignment = AL_L;
		c1.border = B_CELL;

		const c2 = ws.getCell(r, 8);
		c2.value = val;
		c2.font = fnt;
		c2.fill = fl;
		c2.alignment = AL_R;
		c2.numFmt = fmt;
		c2.border = fl === FILL_SOLVER ? B_BOX : B_CELL;

		const c3 = ws.getCell(r, 9);
		c3.value = unit;
		c3.font = F_UNIT;
		c3.fill = FILL_WHITE;
		c3.alignment = AL_C;
		c3.border = B_CELL;
	});

	// S5 Syngas Shift (Cols Q-R, Rows 4-14)
	writeStreamBlock(
		ws,
		4,
		17,
		18,
		'S5 · SYNGAS SHIFT',
		`${sim.streams.S5.T_C.toFixed(1)} °C · ${(params.P_SMR - 1).toFixed(1)} bar (kmol/h)`,
		FILL_AMBER,
		['O6', 'O7', 'O8', 'O9-H26-H29', 'O10-H26-H29', 'O11+H26+H29', 'O12+H26+H29', 'O13']
	);

	// Flash V-101 (Cols N-P, Rows 23-30)
	styleRangeHeader(ws, 23, 14, 16, 'FLASH CONDENSADOR V-101', FILL_TEAL);
	const v101Params: [string, number | { formula: string }, string, string, ExcelJS.Fill, Partial<ExcelJS.Font>][] = [
		['T_flash', 40.0, '°C', FMT_1, FILL_WHITE, F_VAL],
		['P_V101', { formula: 'B8-1.5' }, 'bar', FMT_1, FILL_WHITE, F_VAL],
		['P_sat H₂O', { formula: '10^(5.20389-1733.926/(O24+273.15-39.485))' }, 'bar', FMT_4, FILL_WHITE, F_VAL],
		['y_H2O sat.', { formula: 'MIN(0.999,O26/O25)' }, 'frac.', FMT_4, FILL_WHITE, F_VAL],
		['F_seco S5', { formula: 'R14-R9' }, 'kmol/h', FMT_2, FILL_WHITE, F_VAL],
		['Cond. H₂O', { formula: 'IF(R9>0,S26/R9*100,0)' }, '%', FMT_PCT, FILL_SOFT_BG, F_COOL],
		['Q_V101', { formula: 'Balance_Energetico!D32' }, 'MW', FMT_2, FILL_SOFT_BG, F_COOL]
	];
	v101Params.forEach(([lbl, val, unit, fmt, fl, fnt], idx) => {
		const r = 24 + idx;
		const c1 = ws.getCell(r, 14);
		c1.value = lbl;
		c1.font = F_VAL_BOLD;
		c1.fill = FILL_SOFT_BG;
		c1.alignment = AL_L;
		c1.border = B_CELL;

		const c2 = ws.getCell(r, 15);
		c2.value = val;
		c2.font = fnt;
		c2.fill = fl;
		c2.alignment = AL_R;
		c2.numFmt = fmt;
		c2.border = B_CELL;

		const c3 = ws.getCell(r, 16);
		c3.value = unit;
		c3.font = F_UNIT;
		c3.fill = FILL_WHITE;
		c3.alignment = AL_C;
		c3.border = B_CELL;
	});
	ws.getCell('O26').note = 'Ecuación de Antoine NIST para agua líquida (40 °C): log10(P_sat) = 5.20389 − 1733.926 / (T_K − 39.485).';

	// S7 Gas Seco a PSA (Cols T-U, Rows 4-14)
	writeStreamBlock(
		ws,
		4,
		20,
		21,
		'S7 · GAS SECO PSA',
		`40 °C · ${(params.P_SMR - 1.5).toFixed(1)} bar (kmol/h)`,
		FILL_STEEL,
		['R6', 'R7', 'R8', 'MIN(R9,O28*(O27/(1-O27)))', 'R10', 'R11', 'R12', 'R13']
	);

	// S6 Agua Condensada (Cols R-S, Rows 24-28)
	styleRangeHeader(ws, 24, 18, 19, 'S6 · CONDENSADO', FILL_TEAL);
	ws.mergeCells('R25:S25');
	ws.getCell('R25').value = `40 °C · ${(params.P_SMR - 1.5).toFixed(1)} bar (líq.)`;
	ws.getCell('R25').font = F_SUB_HDR;
	ws.getCell('R25').fill = FILL_SOFT_BG;
	ws.getCell('R25').alignment = AL_C;
	ws.getCell('R25').border = B_BOX;
	ws.getCell('S25').border = B_BOX;

	const s6Rows: [string, string, string, ExcelJS.Fill, Partial<ExcelJS.Font>][] = [
		['H₂O (liq)', 'R9-U9', FMT_4, FILL_YELLOW_SP, F_VAL_BOLD],
		['Total', 'S26', FMT_2, FILL_TOTAL, F_VAL_BOLD],
		['kg/h', 'S26*Balance_Energetico!B8', FMT_1, FILL_SOFT_BG, F_VAL]
	];
	s6Rows.forEach(([lbl, fml, fmt, fl, fnt], idx) => {
		const r = 26 + idx;
		const c1 = ws.getCell(r, 18);
		c1.value = lbl;
		c1.font = idx === 0 ? F_SP : F_VAL_BOLD;
		c1.fill = fl;
		c1.alignment = AL_C;
		c1.border = idx === 1 ? B_TOTAL : B_CELL;

		const c2 = ws.getCell(r, 19);
		c2.value = { formula: fml };
		c2.font = fnt;
		c2.fill = idx === 0 ? FILL_WHITE : fl;
		c2.alignment = AL_R;
		c2.numFmt = fmt;
		c2.border = idx === 1 ? B_TOTAL : B_CELL;
	});

	// S8 Producto H2 99.99% (Cols X-Y, Rows 15-27)
	writeStreamBlock(
		ws,
		15,
		24,
		25,
		'S8 · H₂ 99.99%',
		`40 °C · ${(params.P_SMR - 2.5).toFixed(1)} bar (kmol/h)`,
		FILL_GREEN_HDR,
		['0', '0', '0', '0', '0', '0', 'B9*U12', '0'],
		[
			['kg/h H₂', 'Y23*Balance_Energetico!B11', FMT_2, F_OK, FILL_OK_SOFT],
			['t/día H₂', 'Y26*24/1000', FMT_2, F_OK, FILL_OK_SOFT]
		]
	);

	// Calor Radiante Q_R101 entre F-101 y R-101 (Cols L-M, Rows 25-27)
	ws.mergeCells('L25:M25');
	ws.getCell('L25').value = 'CALOR RADIANTE → R-101';
	ws.getCell('L25').font = mkFont(8.5, 'FFFFFF', true);
	ws.getCell('L25').fill = FILL_RED;
	ws.getCell('L25').alignment = AL_C;
	ws.getCell('L25').border = B_HEAT;
	ws.getCell('M25').fill = FILL_RED;
	ws.getCell('M25').border = B_HEAT;

	ws.getCell(26, 12).value = 'Q_R101';
	ws.getCell(26, 12).font = F_HEAT;
	ws.getCell(26, 12).fill = FILL_HEAT_SOFT;
	ws.getCell(26, 12).alignment = AL_C;
	ws.getCell(26, 12).border = B_HEAT;

	ws.getCell(26, 13).value = { formula: 'Balance_Energetico!D29' };
	ws.getCell(26, 13).font = F_HEAT;
	ws.getCell(26, 13).fill = FILL_HEAT_SOFT;
	ws.getCell(26, 13).alignment = AL_R;
	ws.getCell(26, 13).numFmt = '+0.00" MW"';
	ws.getCell(26, 13).border = B_HEAT;

	ws.getCell(27, 12).value = 'Q_Horno';
	ws.getCell(27, 12).font = F_HEAT;
	ws.getCell(27, 12).fill = FILL_WHITE;
	ws.getCell(27, 12).alignment = AL_C;
	ws.getCell(27, 12).border = B_CELL;

	ws.getCell(27, 13).value = { formula: 'M26/B10' };
	ws.getCell(27, 13).font = F_HEAT;
	ws.getCell(27, 13).fill = FILL_WHITE;
	ws.getCell(27, 13).alignment = AL_R;
	ws.getCell(27, 13).numFmt = '+0.00" MW"';
	ws.getCell(27, 13).border = B_CELL;

	// S9 Gas Cola PSA Reciclo (Cols O-P, Rows 32-43)
	writeStreamBlock(
		ws,
		32,
		15,
		16,
		'S9 · GAS COLA PSA',
		'40 °C · 1.3 bar (reciclo)',
		FILL_PURPLE,
		Array.from({ length: 8 }, (_, i) => `U${6 + i}-Y${17 + i}`),
		[['LHV [MW]', 'SUMPRODUCT(P34:P41,Balance_Energetico!H5:H12)/3600', FMT_2, F_VAL_BOLD, FILL_SOFT_BG]]
	);

	// S10 GN Combustible Trim (Cols H-I, Rows 32-43)
	const s10Tot = 'MAX(0,(M27-P43)*3600)/(F5*Balance_Energetico!H5+F6*Balance_Energetico!H6+F7*Balance_Energetico!H7)';
	writeStreamBlock(
		ws,
		32,
		8,
		9,
		'S10 · GN TRIM HORNO',
		'25 °C · 1.5 bar (kmol/h)',
		FILL_PURPLE,
		[`${s10Tot}*F5`, `${s10Tot}*F6`, `${s10Tot}*F7`, '0', '0', `${s10Tot}*F8`, '0', `${s10Tot}*F9`],
		[['LHV [MW]', 'SUMPRODUCT(I34:I41,Balance_Energetico!H5:H12)/3600', FMT_2, F_VAL_BOLD, FILL_SOFT_BG]]
	);

	// Chimenea F-101 (Cols K-M, Rows 37-43)
	styleRangeHeader(ws, 37, 11, 13, 'CHIMENEA F-101 (15% EXC. AIRE)', FILL_RED);
	const o2St = '(2*(P34+I34)+3.5*(P35+I35)+5*(P36+I36)+0.5*(P38+I38)+0.5*(P40+I40))';
	const flueRows: [string, string, string][] = [
		['CO₂', '(P39+I39)+(P34+I34)+2*(P35+I35)+3*(P36+I36)+(P38+I38)', 'L38/L42*100'],
		['H₂O', '(P37+I37)+2*(P34+I34)+3*(P35+I35)+4*(P36+I36)+(P40+I40)', 'L39/L42*100'],
		['O₂', `0.15*${o2St}`, 'L40/L42*100'],
		['N₂', `(P41+I41)+1.15*${o2St}*(0.79/0.21)`, 'L41/L42*100']
	];
	flueRows.forEach(([lbl, fn, fpct], idx) => {
		const r = 38 + idx;
		const c1 = ws.getCell(r, 11);
		c1.value = lbl;
		c1.font = F_SP;
		c1.fill = FILL_YELLOW_SP;
		c1.alignment = AL_C;
		c1.border = B_CELL;

		const c2 = ws.getCell(r, 12);
		c2.value = { formula: fn };
		c2.font = F_VAL;
		c2.fill = FILL_WHITE;
		c2.alignment = AL_R;
		c2.numFmt = FMT_2;
		c2.border = B_CELL;

		const c3 = ws.getCell(r, 13);
		c3.value = { formula: fpct };
		c3.font = F_UNIT;
		c3.fill = FILL_WHITE;
		c3.alignment = AL_R;
		c3.numFmt = '0.0"%"';
		c3.border = B_CELL;
	});

	ws.getCell(42, 11).value = 'Total gas';
	ws.getCell(42, 11).font = F_VAL_BOLD;
	ws.getCell(42, 11).fill = FILL_TOTAL;
	ws.getCell(42, 11).alignment = AL_C;
	ws.getCell(42, 11).border = B_TOTAL;

	ws.getCell(42, 12).value = { formula: 'SUM(L38:L41)' };
	ws.getCell(42, 12).font = F_VAL_BOLD;
	ws.getCell(42, 12).fill = FILL_TOTAL;
	ws.getCell(42, 12).alignment = AL_R;
	ws.getCell(42, 12).numFmt = FMT_1;
	ws.getCell(42, 12).border = B_TOTAL;

	ws.getCell(42, 13).value = 'kmol/h';
	ws.getCell(42, 13).font = F_UNIT;
	ws.getCell(42, 13).fill = FILL_TOTAL;
	ws.getCell(42, 13).alignment = AL_C;
	ws.getCell(42, 13).border = B_TOTAL;

	ws.getCell(43, 11).value = 'Aire seco';
	ws.getCell(43, 11).font = F_NOTE;
	ws.getCell(43, 11).fill = FILL_SOFT_BG;
	ws.getCell(43, 11).alignment = AL_C;
	ws.getCell(43, 11).border = B_CELL;

	ws.getCell(43, 12).value = { formula: `1.15*${o2St}*(1+0.79/0.21)` };
	ws.getCell(43, 12).font = F_VAL_BOLD;
	ws.getCell(43, 12).fill = FILL_SOFT_BG;
	ws.getCell(43, 12).alignment = AL_R;
	ws.getCell(43, 12).numFmt = FMT_1;
	ws.getCell(43, 12).border = B_CELL;

	ws.getCell(43, 13).value = 'kmol/h';
	ws.getCell(43, 13).font = F_UNIT;
	ws.getCell(43, 13).fill = FILL_SOFT_BG;
	ws.getCell(43, 13).alignment = AL_C;
	ws.getCell(43, 13).border = B_CELL;

	// Auditoría Atómica (Cols A-E, Rows 32-37)
	styleRangeHeader(ws, 32, 1, 5, 'AUDITORÍA ATÓMICA GLOBAL (S1+S2 vs S6+S8+S9)', FILL_GREEN_HDR);
	['Elem.', 'Entrada', 'Salida', 'Dif.', 'Cierre %'].forEach((h, idx) => {
		const c = ws.getCell(33, 1 + idx);
		c.value = h;
		c.font = F_VAL_BOLD;
		c.fill = FILL_TOTAL;
		c.alignment = AL_C;
		c.border = B_BOX;
	});
	(['C', 'H', 'O', 'N'] as const).forEach((elem, idx) => {
		const r = 34 + idx;
		const er = 37 + idx;
		const c0 = ws.getCell(r, 1);
		c0.value = elem;
		c0.font = F_SP;
		c0.fill = FILL_OK_SOFT;
		c0.alignment = AL_C;
		c0.border = B_CELL;

		const specs: [number, string, string][] = [
			[1, 'B', FMT_2],
			[2, 'C', FMT_2],
			[3, 'D', FMT_SCI],
			[4, 'E', '0.0000']
		];
		specs.forEach(([off, srcCol, fmt]) => {
			const cell = ws.getCell(r, 1 + off);
			cell.value = { formula: `Balance_Energetico!${srcCol}${er}` };
			cell.font = off === 4 ? F_OK : F_VAL;
			cell.fill = off === 4 ? FILL_OK_SOFT : FILL_WHITE;
			cell.alignment = AL_R;
			cell.numFmt = fmt;
			cell.border = B_CELL;
		});
	});

	// KPIs Globales (Cols A-E, Rows 39-44)
	styleRangeHeader(ws, 39, 1, 5, 'INDICADORES GLOBALES DE PLANTA (KPIs)', FILL_NAVY);
	const kpis: [string, string, string, string, string, Partial<ExcelJS.Font>, ExcelJS.Fill][] = [
		['Producción H₂ (99.99%)', 'Y25', 'kmol/h', 'Y27', 't/día', F_OK, FILL_OK_SOFT],
		[
			'Eficiencia Global (base LHV)',
			'SUMPRODUCT(Y17:Y24,Balance_Energetico!H5:H12)/(SUMPRODUCT(B17:B24,Balance_Energetico!H5:H12)+SUMPRODUCT(I34:I41,Balance_Energetico!H5:H12))*100',
			'%',
			'E30',
			'% CH₄',
			F_OK,
			FILL_OK_SOFT
		],
		['Carga R-101 / Demanda Horno', 'M26', 'MW R-101', 'M27', 'MW F-101', F_HEAT, FILL_HEAT_SOFT],
		['Cobertura S9 en Horno F-101', 'MIN(P43,M27)/M27*100', '% S9', 'I42', 'kmol S10', F_VAL_BOLD, FILL_WHITE],
		['Emisión Específica de CO₂', 'L38*Balance_Energetico!B10/Y26', 'kg/kg H₂', 'L38*Balance_Energetico!B10', 'kg/h CO₂', F_VAL_BOLD, FILL_WHITE]
	];
	kpis.forEach(([lbl, f1, u1, f2, u2, fnt, fl], idx) => {
		const r = 40 + idx;
		ws.mergeCells(r, 1, r, 2);
		ws.getCell(r, 1).value = lbl;
		ws.getCell(r, 1).font = F_VAL_BOLD;
		ws.getCell(r, 1).alignment = AL_L;
		ws.getCell(r, 1).fill = FILL_SOFT_BG;
		ws.getCell(r, 1).border = B_CELL;
		ws.getCell(r, 2).fill = FILL_SOFT_BG;
		ws.getCell(r, 2).border = B_CELL;

		const c3 = ws.getCell(r, 3);
		c3.value = { formula: f1 };
		c3.font = fnt;
		c3.fill = fl;
		c3.alignment = AL_R;
		c3.numFmt = FMT_2;
		c3.border = B_CELL;

		const c4 = ws.getCell(r, 4);
		c4.value = u1;
		c4.font = F_UNIT;
		c4.fill = fl;
		c4.alignment = AL_C;
		c4.border = B_CELL;

		const c5 = ws.getCell(r, 5);
		c5.value = { formula: f2 };
		c5.font = F_VAL_BOLD;
		c5.fill = FILL_WHITE;
		c5.alignment = AL_R;
		c5.numFmt = idx !== 4 ? `0.00" ${u2}"` : `#,##0" ${u2}"`;
		c5.border = B_CELL;
	});

	// Resumen Térmico (Cols R-Y, Rows 33-42)
	styleRangeHeader(ws, 33, 18, 25, 'RESUMEN BALANCE TÉRMICO POR EQUIPO (VÍNCULO HOJA 2)', FILL_NAVY);
	ws.mergeCells('R34:U34');
	ws.getCell('R34').value = 'Equipo / Servicio';
	ws.getCell('V34').value = 'Q [MW]';
	ws.getCell('W34').value = 'Q [kW]';
	ws.mergeCells('X34:Y34');
	ws.getCell('X34').value = 'Tipo';
	for (let c = 18; c <= 25; c++) {
		const cell = ws.getCell(34, c);
		cell.font = F_VAL_BOLD;
		cell.fill = FILL_TOTAL;
		cell.alignment = AL_C;
		cell.border = B_BOX;
	}

	const thermalSummary: [string, number, string][] = [
		['HDS-101 · Desulfurador ZnO', 27, 'Calentamiento'],
		['E-101 · Precalentador (600 °C)', 28, 'Calentamiento'],
		['R-101 · Reformador Primario', 29, 'Endotérmico'],
		['HTS/LTS · Caldera WHB (→350°C)', 30, 'Recuperación'],
		['HTS/LTS · Inter-Shift (→205°C)', 31, 'Recuperación'],
		['V-101 · Flash Condensador (40°C)', 32, 'Condensación'],
		['PSA-101 · Purificador H₂', 33, 'Isotérmico'],
		['F-101 · Horno Radiante (LHV)', 34, 'Combustible']
	];
	thermalSummary.forEach(([eqLbl, srcR, kind], idx) => {
		const r = 35 + idx;
		ws.mergeCells(r, 18, r, 21);
		ws.getCell(r, 18).value = eqLbl;
		ws.getCell(r, 18).font = idx === 2 || idx === 7 ? F_VAL_BOLD : F_VAL;
		ws.getCell(r, 18).alignment = AL_L;
		for (let c = 18; c <= 21; c++) {
			ws.getCell(r, c).fill = idx === 2 || idx === 7 ? FILL_HEAT_SOFT : FILL_WHITE;
			ws.getCell(r, c).border = B_CELL;
		}

		const cMw = ws.getCell(r, 22);
		cMw.value = { formula: `Balance_Energetico!D${srcR}` };
		cMw.font = idx <= 2 || idx === 7 ? F_HEAT : idx <= 5 ? F_COOL : F_VAL;
		cMw.fill = idx === 2 || idx === 7 ? FILL_HEAT_SOFT : FILL_WHITE;
		cMw.alignment = AL_R;
		cMw.numFmt = '+0.00;-0.00;0.00';
		cMw.border = B_CELL;

		const cKw = ws.getCell(r, 23);
		cKw.value = { formula: `Balance_Energetico!C${srcR}` };
		cKw.font = F_VAL;
		cKw.fill = FILL_WHITE;
		cKw.alignment = AL_R;
		cKw.numFmt = '#,##0';
		cKw.border = B_CELL;

		ws.mergeCells(r, 24, r, 25);
		ws.getCell(r, 24).value = kind;
		ws.getCell(r, 24).font = F_UNIT;
		ws.getCell(r, 24).alignment = AL_C;
		ws.getCell(r, 24).fill = FILL_SOFT_BG;
		ws.getCell(r, 24).border = B_CELL;
		ws.getCell(r, 25).fill = FILL_SOFT_BG;
		ws.getCell(r, 25).border = B_CELL;
	});

	// Código de Celdas (Cols W-Y, Rows 4-11)
	styleRangeHeader(ws, 4, 23, 25, 'CÓDIGO DE CELDAS', FILL_NAVY);
	const legendItems: [string, string, ExcelJS.Fill, Partial<ExcelJS.Font>][] = [
		['Verde', 'Variable independiente', FILL_GREEN_IN, F_INPUT],
		['Amarillo', 'Especie por corriente', FILL_YELLOW_SP, F_SP],
		['Ámbar', 'Raíz equilibrio (Solver)', FILL_SOLVER, F_VAL_BOLD],
		['Azul', 'Equipo PFD (figura)', mkFill('BDD7EE'), F_VAL_BOLD],
		['Flujo →', 'Corriente molar proceso', FILL_SOFT_BG, F_COOL],
		['Calor ↑', 'Transferencia calor Q', FILL_HEAT_SOFT, F_HEAT],
		['Reciclo', 'Gas cola S9 / Combust.', mkFill('EDE9FE'), F_VAL_BOLD]
	];
	legendItems.forEach(([tag, desc, fl, fnt], idx) => {
		const r = 5 + idx;
		const c1 = ws.getCell(r, 23);
		c1.value = tag;
		c1.font = fnt;
		c1.fill = fl;
		c1.alignment = AL_C;
		c1.border = B_CELL;

		ws.mergeCells(r, 24, r, 25);
		const c2 = ws.getCell(r, 24);
		c2.value = desc;
		c2.font = F_NOTE;
		c2.fill = FILL_WHITE;
		c2.alignment = AL_L;
		ws.getCell(r, 24).border = B_CELL;
		ws.getCell(r, 25).border = B_CELL;
	});

	// =========================================================================
	// HOJA 2: Balance_Energetico
	// =========================================================================
	wsEn.mergeCells('A1:L1');
	wsEn.getCell('A1').value = 'BASE TERMODINÁMICA NIST, ENTALPÍAS INTEGRALES, BALANCE TÉRMICO Y AUDITORÍA ATÓMICA';
	wsEn.getCell('A1').font = F_TITLE;
	wsEn.getCell('A1').alignment = AL_C;
	for (let c = 1; c <= 12; c++) wsEn.getCell(1, c).fill = FILL_NAVY;
	wsEn.getRow(1).height = 26;

	styleRangeHeader(wsEn, 3, 1, 12, '1. PROPIEDADES DE GAS IDEAL NIST CHEMISTRY WEBBOOK [7] (T₀ = 298.15 K)', FILL_STEEL);
	['Especie', 'MW [kg/kmol]', 'ΔH°f,298 [MJ/kmol]', 'Cp A', 'Cp B', 'Cp C', 'Cp D', 'LHV [MJ/kmol]', 'C', 'H', 'O', 'N'].forEach(
		(h, idx) => {
			const c = wsEn.getCell(4, 1 + idx);
			c.value = h;
			c.font = F_VAL_BOLD;
			c.fill = FILL_TOTAL;
			c.alignment = AL_C;
			c.border = B_BOX;
		}
	);

	SPECIES.forEach((sp, i) => {
		const r = 5 + i;
		const spec = THERMO_DB[sp];
		const cSp = wsEn.getCell(r, 1);
		cSp.value = SPECIES_LABEL[sp];
		cSp.font = F_SP;
		cSp.fill = FILL_YELLOW_SP;
		cSp.alignment = AL_C;
		cSp.border = B_CELL;

		wsEn.getCell(r, 2).value = spec.MW;
		wsEn.getCell(r, 2).numFmt = '0.000';
		wsEn.getCell(r, 3).value = spec.dHf_298;
		wsEn.getCell(r, 3).numFmt = '0.000';

		spec.Cp.forEach((coeff, j) => {
			const cc = wsEn.getCell(r, 4 + j);
			cc.value = coeff;
			cc.numFmt = j === 0 ? '0.000' : '0.000E+00';
		});

		const lhvFml =
			sp === 'CH4'
				? '-(C10+2*C8-C5)'
				: sp === 'C2H6'
					? '-(2*C10+3*C8-C6)'
					: sp === 'C3H8'
						? '-(3*C10+4*C8-C7)'
						: sp === 'CO'
							? '-(C10-C9)'
							: sp === 'H2'
								? '-(C8-C11)'
								: '0';
		wsEn.getCell(r, 8).value = { formula: lhvFml };
		wsEn.getCell(r, 8).numFmt = FMT_2;

		const atoms = [spec.atoms.C, spec.atoms.H, spec.atoms.O, spec.atoms.N];
		atoms.forEach((a, j) => {
			wsEn.getCell(r, 9 + j).value = a;
			wsEn.getCell(r, 9 + j).numFmt = '0';
		});

		for (let c = 2; c <= 12; c++) {
			const cell = wsEn.getCell(r, c);
			cell.font = F_VAL;
			cell.fill = FILL_WHITE;
			cell.alignment = c < 9 ? AL_R : AL_C;
			cell.border = B_CELL;
		}
	});

	wsEn.getCell(13, 1).value = 'H₂O (líq)';
	wsEn.getCell(13, 1).font = F_SP;
	wsEn.getCell(13, 1).fill = FILL_SOFT_BG;
	wsEn.getCell(13, 1).alignment = AL_C;
	wsEn.getCell(13, 2).value = 18.015;
	wsEn.getCell(13, 2).numFmt = '0.000';
	wsEn.getCell(13, 3).value = DHF_H2O_LIQ_298;
	wsEn.getCell(13, 3).numFmt = '0.000';
	wsEn.getCell(13, 4).value = CP_H2O_LIQ;
	wsEn.getCell(13, 4).numFmt = '0.00';
	wsEn.getCell(13, 5).value = 'T₀ [K] =';
	wsEn.getCell(13, 5).alignment = AL_R;
	wsEn.getCell(13, 6).value = 298.15;
	wsEn.getCell(13, 6).numFmt = '0.00';
	for (let c = 1; c <= 12; c++) wsEn.getCell(13, c).border = B_CELL;

	// Tabla 2: Entalpías molares h_i(T) (Rows 14-25)
	const states: [string, string, 'gas' | 'liq'][] = [
		['S1 (25°C)', '25', 'gas'],
		["S1' HDS (370°C)", '370', 'gas'],
		['S2 Vapor (350°C)', '350', 'gas'],
		['S3 Mezcla (600°C)', '600', 'gas'],
		['S4 R-101 (T_SMR)', 'Diagrama_Balance!B7', 'gas'],
		['S4 a HTS (350°C)', '350', 'gas'],
		["S4' Sal. HTS", 'Diagrama_Balance!H24', 'gas'],
		["S4' a LTS (205°C)", '205', 'gas'],
		['S5 Sal. LTS', 'Diagrama_Balance!H27', 'gas'],
		['S7 Gas Seco (40°C)', 'Diagrama_Balance!O24', 'gas'],
		['S6 Líq. (40°C)', 'Diagrama_Balance!O24', 'liq']
	];

	styleRangeHeader(wsEn, 14, 1, 12, '2. ENTALPÍA MOLAR hᵢ(T) [MJ/kmol] Y ENTALPÍA TOTAL DE CORRIENTE H [MJ/h]', FILL_STEEL);
	wsEn.getCell(15, 1).value = 'Especie / Estado';
	wsEn.getCell(15, 1).font = F_VAL_BOLD;
	wsEn.getCell(15, 1).fill = FILL_TOTAL;
	wsEn.getCell(15, 1).alignment = AL_C;
	wsEn.getCell(15, 1).border = B_BOX;

	wsEn.getCell(16, 1).value = 'T [°C]';
	wsEn.getCell(16, 1).font = F_VAL_BOLD;
	wsEn.getCell(16, 1).fill = FILL_SOFT_BG;
	wsEn.getCell(16, 1).alignment = AL_C;
	wsEn.getCell(16, 1).border = B_CELL;

	states.forEach(([stLbl, tFml, phase], idx) => {
		const col = 2 + idx;
		const cl = colLetter(col);
		const ch = wsEn.getCell(15, col);
		ch.value = stLbl;
		ch.font = F_VAL_BOLD;
		ch.fill = FILL_TOTAL;
		ch.alignment = AL_C;
		ch.border = B_BOX;

		const ct = wsEn.getCell(16, col);
		ct.value = { formula: tFml };
		ct.font = F_VAL_BOLD;
		ct.fill = FILL_SOFT_BG;
		ct.alignment = AL_R;
		ct.numFmt = FMT_2;
		ct.border = B_CELL;

		SPECIES.forEach((sp, i) => {
			const r = 17 + i;
			const sr = 5 + i;
			if (idx === 0) {
				const cs = wsEn.getCell(r, 1);
				cs.value = SPECIES_LABEL[sp];
				cs.font = F_SP;
				cs.fill = FILL_YELLOW_SP;
				cs.alignment = AL_C;
				cs.border = B_CELL;
			}
			const TK = `(${cl}$16+273.15)`;
			const T0 = '$F$13';
			const fml =
				phase === 'liq'
					? `IF(${i}=3,$C$13+$D$13*(${TK}-${T0})/1000,0)`
					: `$C${sr}+($D${sr}*(${TK}-${T0})+0.5*$E${sr}*(${TK}^2-${T0}^2)+(1/3)*$F${sr}*(${TK}^3-${T0}^3)+0.25*$G${sr}*(${TK}^4-${T0}^4))/1000`;
			const cell = wsEn.getCell(r, col);
			cell.value = { formula: fml };
			cell.font = F_VAL;
			cell.fill = FILL_WHITE;
			cell.alignment = AL_R;
			cell.numFmt = FMT_2;
			cell.border = B_CELL;
		});
	});

	wsEn.getCell(25, 1).value = 'H_total [MJ/h]';
	wsEn.getCell(25, 1).font = F_VAL_BOLD;
	wsEn.getCell(25, 1).fill = FILL_TOTAL;
	wsEn.getCell(25, 1).alignment = AL_C;
	wsEn.getCell(25, 1).border = B_TOTAL;

	const hFormulas = [
		'SUMPRODUCT(Diagrama_Balance!B17:B24,B17:B24)',
		'SUMPRODUCT(Diagrama_Balance!B17:B24,C17:C24)',
		'Diagrama_Balance!I7*D20',
		'SUMPRODUCT(Diagrama_Balance!L6:L13,E17:E24)',
		'SUMPRODUCT(Diagrama_Balance!O6:O13,F17:F24)',
		'SUMPRODUCT(Diagrama_Balance!O6:O13,G17:G24)',
		'SUMPRODUCT(Diagrama_Balance!O6:O13,H17:H24)+Diagrama_Balance!H26*(H22+H23-H20-H21)',
		'SUMPRODUCT(Diagrama_Balance!O6:O13,I17:I24)+Diagrama_Balance!H26*(I22+I23-I20-I21)',
		'SUMPRODUCT(Diagrama_Balance!R6:R13,J17:J24)',
		'SUMPRODUCT(Diagrama_Balance!U6:U13,K17:K24)',
		'Diagrama_Balance!S26*L20'
	];
	hFormulas.forEach((fml, idx) => {
		const c = wsEn.getCell(25, 2 + idx);
		c.value = { formula: fml };
		c.font = F_VAL_BOLD;
		c.fill = FILL_TOTAL;
		c.alignment = AL_R;
		c.numFmt = '#,##0.0';
		c.border = B_TOTAL;
	});

	// Tabla 3: Balance Térmico (Header Row 26, Data Rows 27..34)
	['3. BALANCE TÉRMICO POR EQUIPO', 'Q [MJ/h]', 'Q [kW]', 'Q [MW]', 'Tipo de servicio', 'Verificación adiabática'].forEach(
		(h, idx) => {
			const c = wsEn.getCell(26, 1 + idx);
			c.value = h;
			c.font = F_STREAM_HDR;
			c.fill = FILL_NAVY;
			c.alignment = AL_C;
			c.border = B_BOX;
		}
	);
	const eqEnergyRows: [string, string, string, string | null][] = [
		['[HDS-101] Desulfurador ZnO', 'C25-B25', 'Calentamiento sensible feed', null],
		['[E-101] Precalentador & Mezcla', 'E25-(C25+D25)', 'Precalentamiento a 600 °C', null],
		['[R-101] Reformador Primario', 'F25-E25', 'Carga endotérmica radiante', null],
		['[HTS/LTS] Caldera WHB (S4 → 350 °C)', 'G25-F25', 'Recuperación calor sensible', 'H25-G25'],
		['[HTS/LTS] Enfriador Inter-Shift (→205°C)', 'I25-H25', 'Recuperación calor inter-etapa', 'J25-I25'],
		['[V-101] Flash Condensador (40 °C)', '(K25+L25)-J25', 'Enfriamiento y condensación', null],
		['[PSA-101] Purificador H₂', '0', 'Adsorción isotérmica', null],
		['[F-101] Horno Radiante (Consumo LHV)', 'B29/Diagrama_Balance!B10', 'Demanda térmica total horno', 'B34*(1-Diagrama_Balance!B10)/3600']
	];
	eqEnergyRows.forEach(([eqName, qMj, serv, extra], idx) => {
		const r = 27 + idx;
		wsEn.getCell(r, 1).value = eqName;
		wsEn.getCell(r, 1).font = F_VAL_BOLD;
		wsEn.getCell(r, 1).alignment = AL_L;

		wsEn.getCell(r, 2).value = { formula: qMj };
		wsEn.getCell(r, 2).numFmt = '#,##0.0';
		wsEn.getCell(r, 3).value = { formula: `B${r}/3.6` };
		wsEn.getCell(r, 3).numFmt = '#,##0.0';
		wsEn.getCell(r, 4).value = { formula: `B${r}/3600` };
		wsEn.getCell(r, 4).numFmt = '+0.000;-0.000;0.000';
		wsEn.getCell(r, 5).value = serv;
		wsEn.getCell(r, 5).alignment = AL_L;

		if (extra) {
			const c6 = wsEn.getCell(r, 6);
			c6.value = { formula: extra };
			c6.numFmt = idx === 7 ? '0.00" MW convectiva"' : '0.00E+00" MJ/h (adiab.)"';
			c6.font = idx === 7 ? F_VAL_BOLD : F_OK;
			c6.alignment = AL_R;
		}
		for (let c = 1; c <= 6; c++) {
			const cell = wsEn.getCell(r, c);
			if (c >= 2 && c <= 4) {
				cell.alignment = AL_R;
				cell.font = idx <= 2 || idx === 7 ? F_HEAT : idx <= 5 ? F_COOL : F_VAL;
			} else if (c === 5) {
				cell.font = F_NOTE;
			}
			cell.fill = idx === 2 || idx === 7 ? FILL_HEAT_SOFT : FILL_WHITE;
			cell.border = B_CELL;
		}
	});

	// Tabla 4: Auditoría Atómica (Header 36, Data 37..40)
	styleRangeHeader(wsEn, 35, 1, 5, '4. AUDITORÍA ATÓMICA GLOBAL (ENTRADAS S1+S2 vs SALIDAS S6+S8+S9)', FILL_GREEN_HDR);
	['Elemento', 'Entrada [kmol át./h]', 'Salida [kmol át./h]', 'Diferencia', 'Cierre [%]'].forEach((h, idx) => {
		const c = wsEn.getCell(36, 1 + idx);
		c.value = h;
		c.font = F_VAL_BOLD;
		c.fill = FILL_TOTAL;
		c.alignment = AL_C;
		c.border = B_BOX;
	});
	const atomCols: [string, string][] = [
		['C', 'I'],
		['H', 'J'],
		['O', 'K'],
		['N', 'L']
	];
	atomCols.forEach(([elem, acol], idx) => {
		const r = 37 + idx;
		const c1 = wsEn.getCell(r, 1);
		c1.value = elem;
		c1.font = F_SP;
		c1.fill = FILL_YELLOW_SP;
		c1.alignment = AL_C;
		c1.border = B_CELL;

		wsEn.getCell(r, 2).value = {
			formula: `SUMPRODUCT(Diagrama_Balance!$B$17:$B$24,$${acol}$5:$${acol}$12)+Diagrama_Balance!$I$7*$${acol}$8`
		};
		wsEn.getCell(r, 2).numFmt = FMT_4;
		wsEn.getCell(r, 3).value = {
			formula: `Diagrama_Balance!$S$26*$${acol}$8+SUMPRODUCT(Diagrama_Balance!$Y$17:$Y$24,$${acol}$5:$${acol}$12)+SUMPRODUCT(Diagrama_Balance!$P$34:$P$41,$${acol}$5:$${acol}$12)`
		};
		wsEn.getCell(r, 3).numFmt = FMT_4;
		wsEn.getCell(r, 4).value = { formula: `C${r}-B${r}` };
		wsEn.getCell(r, 4).numFmt = FMT_SCI;
		wsEn.getCell(r, 5).value = { formula: `IF(B${r}>0,C${r}/B${r}*100,100)` };
		wsEn.getCell(r, 5).numFmt = '0.0000';
		for (let c = 2; c <= 5; c++) {
			const cell = wsEn.getCell(r, c);
			cell.font = c === 5 ? F_OK : F_VAL;
			cell.fill = c === 5 ? FILL_OK_SOFT : FILL_WHITE;
			cell.alignment = AL_R;
			cell.border = B_CELL;
		}
	});
	[34, 15, 15, 15, 26, 22, 15, 15, 15, 15, 15, 15].forEach((w, idx) => {
		wsEn.getColumn(idx + 1).width = w;
	});

	// =========================================================================
	// HOJA 3: Resumen_Corrientes
	// =========================================================================
	wsRes.mergeCells('A1:P1');
	wsRes.getCell('A1').value = 'TABLA MAESTRA DE CORRIENTES — BALANCE MOLAR, MÁSICO Y ENERGÉTICO';
	wsRes.getCell('A1').font = F_TITLE;
	wsRes.getCell('A1').alignment = AL_C;
	for (let c = 1; c <= 16; c++) wsRes.getCell(1, c).fill = FILL_NAVY;
	wsRes.getRow(1).height = 26;

	['Tag', 'Corriente', 'T [°C]', 'P [bar]', 'F_tot [kmol/h]', 'm_tot [kg/h]', 'LHV [MW]', 'H [MJ/h]', 'CH₄', 'C₂H₆', 'C₃H₈', 'H₂O', 'CO', 'CO₂', 'H₂', 'N₂'].forEach(
		(h, idx) => {
			const c = wsRes.getCell(3, 1 + idx);
			c.value = h;
			c.font = F_STREAM_HDR;
			c.fill = FILL_STEEL;
			c.alignment = AL_C;
			c.border = B_BOX;
		}
	);

	const streamDefs: [string, string, string, string, string, string[]][] = [
		['S1', 'Gas Natural Fresco', '25', 'Diagrama_Balance!B8+2.5', 'Balance_Energetico!B25', Array.from({ length: 8 }, (_, i) => `Diagrama_Balance!B${17 + i}`)],
		["S1'", 'GN Desulfurado (HDS)', '370', 'Diagrama_Balance!B8+2.0', 'Balance_Energetico!C25', Array.from({ length: 8 }, (_, i) => `Diagrama_Balance!B${17 + i}`)],
		['S2', 'Vapor de Proceso', '350', 'Diagrama_Balance!B8+2.0', 'Balance_Energetico!D25', ['0', '0', '0', 'Diagrama_Balance!I7', '0', '0', '0', '0']],
		['S3', 'Mezcla a R-101', '600', 'Diagrama_Balance!B8+1.0', 'Balance_Energetico!E25', Array.from({ length: 8 }, (_, i) => `Diagrama_Balance!L${6 + i}`)],
		['S4', 'Syngas Reformado', 'Diagrama_Balance!B7', 'Diagrama_Balance!B8', 'Balance_Energetico!F25', Array.from({ length: 8 }, (_, i) => `Diagrama_Balance!O${6 + i}`)],
		["S4'", 'Salida HTS (Inter.)', 'Diagrama_Balance!H24', 'Diagrama_Balance!B8-0.5', 'Balance_Energetico!H25', [
			'Diagrama_Balance!O6',
			'Diagrama_Balance!O7',
			'Diagrama_Balance!O8',
			'Diagrama_Balance!O9-Diagrama_Balance!H26',
			'Diagrama_Balance!O10-Diagrama_Balance!H26',
			'Diagrama_Balance!O11+Diagrama_Balance!H26',
			'Diagrama_Balance!O12+Diagrama_Balance!H26',
			'Diagrama_Balance!O13'
		]],
		['S5', 'Syngas Shift (LTS)', 'Diagrama_Balance!H27', 'Diagrama_Balance!B8-1.0', 'Balance_Energetico!J25', Array.from({ length: 8 }, (_, i) => `Diagrama_Balance!R${6 + i}`)],
		['S6', 'Condensado H₂O (líq)', 'Diagrama_Balance!O24', 'Diagrama_Balance!B8-1.5', 'Balance_Energetico!L25', ['0', '0', '0', 'Diagrama_Balance!S26', '0', '0', '0', '0']],
		['S7', 'Gas Seco a PSA', 'Diagrama_Balance!O24', 'Diagrama_Balance!B8-1.5', 'Balance_Energetico!K25', Array.from({ length: 8 }, (_, i) => `Diagrama_Balance!U${6 + i}`)],
		['S8', 'Producto H₂ 99.99%', 'Diagrama_Balance!O24', 'Diagrama_Balance!B8-2.5', '0', Array.from({ length: 8 }, (_, i) => `Diagrama_Balance!Y${17 + i}`)],
		['S9', 'Gas Cola PSA (Recic.)', 'Diagrama_Balance!O24', '1.3', '0', Array.from({ length: 8 }, (_, i) => `Diagrama_Balance!P${34 + i}`)],
		['S10', 'GN Combustible Trim', '25', '1.5', '0', Array.from({ length: 8 }, (_, i) => `Diagrama_Balance!I${34 + i}`)]
	];
	streamDefs.forEach(([tag, name, tFml, pFml, hFml, spFmls], idx) => {
		const r = 4 + idx;
		const cTag = wsRes.getCell(r, 1);
		cTag.value = tag;
		cTag.font = F_SP;
		cTag.fill = FILL_YELLOW_SP;
		cTag.alignment = AL_C;

		wsRes.getCell(r, 2).value = name;
		wsRes.getCell(r, 2).font = F_VAL_BOLD;
		wsRes.getCell(r, 2).alignment = AL_L;

		wsRes.getCell(r, 3).value = { formula: tFml };
		wsRes.getCell(r, 3).numFmt = FMT_1;
		wsRes.getCell(r, 4).value = { formula: pFml };
		wsRes.getCell(r, 4).numFmt = FMT_1;
		wsRes.getCell(r, 5).value = { formula: `SUM(I${r}:P${r})` };
		wsRes.getCell(r, 5).numFmt = FMT_2;
		wsRes.getCell(r, 6).value = {
			formula: `I${r}*Balance_Energetico!$B$5+J${r}*Balance_Energetico!$B$6+K${r}*Balance_Energetico!$B$7+L${r}*Balance_Energetico!$B$8+M${r}*Balance_Energetico!$B$9+N${r}*Balance_Energetico!$B$10+O${r}*Balance_Energetico!$B$11+P${r}*Balance_Energetico!$B$12`
		};
		wsRes.getCell(r, 6).numFmt = FMT_1;
		wsRes.getCell(r, 7).value = {
			formula: `(I${r}*Balance_Energetico!$H$5+J${r}*Balance_Energetico!$H$6+K${r}*Balance_Energetico!$H$7+M${r}*Balance_Energetico!$H$9+O${r}*Balance_Energetico!$H$11)/3600`
		};
		wsRes.getCell(r, 7).numFmt = FMT_2;
		wsRes.getCell(r, 8).value = { formula: hFml };
		wsRes.getCell(r, 8).numFmt = FMT_1;

		spFmls.forEach((fml, j) => {
			wsRes.getCell(r, 9 + j).value = { formula: fml };
			wsRes.getCell(r, 9 + j).numFmt = FMT_4;
		});

		for (let c = 1; c <= 16; c++) {
			const cell = wsRes.getCell(r, c);
			if (c > 2) {
				cell.font = c === 5 ? F_VAL_BOLD : F_VAL;
				cell.alignment = AL_R;
			}
			if (c > 1) {
				cell.fill = tag === 'S8' ? FILL_OK_SOFT : idx % 2 === 1 ? FILL_SOFT_BG : FILL_WHITE;
			}
			cell.border = B_CELL;
		}
	});
	[7, 23, 9, 9, 13, 13, 11, 13, 11, 10, 10, 11, 11, 11, 11, 10].forEach((w, idx) => {
		wsRes.getColumn(idx + 1).width = w;
	});

	// Write raw xlsx buffer via ExcelJS, then inject native DrawingML shapes via JSZip
	const rawBuf = await wb.xlsx.writeBuffer();
	const zip = await JSZip.loadAsync(rawBuf);

	// 1. Add xl/drawings/drawing1.xml
	zip.file('xl/drawings/drawing1.xml', buildDrawingXml(sim, params));

	// 2. Register drawing in [Content_Types].xml
	const ctFile = zip.file('[Content_Types].xml');
	if (ctFile) {
		let ctXml = await ctFile.async('string');
		const override =
			'<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>';
		if (!ctXml.includes('/xl/drawings/drawing1.xml')) {
			ctXml = ctXml.replace('</Types>', `  ${override}\n</Types>`);
			zip.file('[Content_Types].xml', ctXml);
		}
	}

	// 3. Register relationship in xl/worksheets/_rels/sheet1.xml.rels
	const relsPath = 'xl/worksheets/_rels/sheet1.xml.rels';
	const relEntry =
		'<Relationship Id="rIdDrawingPFD" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>';
	const relsFile = zip.file(relsPath);
	if (relsFile) {
		let relsXml = await relsFile.async('string');
		if (!relsXml.includes('rIdDrawingPFD')) {
			relsXml = relsXml.replace('</Relationships>', `  ${relEntry}\n</Relationships>`);
			zip.file(relsPath, relsXml);
		}
	} else {
		zip.file(
			relsPath,
			`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n  ${relEntry}\n</Relationships>\n`
		);
	}

	// 4. Insert <drawing .../> into xl/worksheets/sheet1.xml strictly BEFORE <legacyDrawing (XSD order!)
	const sheet1File = zip.file('xl/worksheets/sheet1.xml');
	if (sheet1File) {
		let sheetXml = await sheet1File.async('string');
		const hasRootR = /<worksheet\b[^>]*\bxmlns:r=/.test(sheetXml);
		const drawingTag = hasRootR
			? '<drawing r:id="rIdDrawingPFD"/>'
			: '<drawing xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rIdDrawingPFD"/>';
		if (sheetXml.includes('<legacyDrawing')) {
			sheetXml = sheetXml.replace('<legacyDrawing', `${drawingTag}<legacyDrawing`);
		} else {
			sheetXml = sheetXml.replace('</worksheet>', `${drawingTag}</worksheet>`);
		}
		zip.file('xl/worksheets/sheet1.xml', sheetXml);
	}

	return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

/**
 * Genera y descarga el libro Excel (.xlsx) completo con PFD en figuras nativas de Excel,
 * fórmulas vivas del balance molar/energético (NIST) y auditoría atómica C, H, O, N.
 */
export async function downloadExcelReport(
	sim: SimulationResult,
	params: PlantParams
): Promise<void> {
	if (!sim.valid) return;
	const bytes = await buildStyledExcelBuffer(sim, params);
	const blob = new Blob([bytes as BlobPart], {
		type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
	});
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = `Balance_Planta_H2_SMR_${params.T_SMR.toFixed(0)}C_${params.P_SMR.toFixed(0)}bar.xlsx`;
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 4000);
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
