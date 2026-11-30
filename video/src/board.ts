// Procedural phone mainboard (top view). All coordinates in board units.
export const BW = 820;
export const BH = 1000;

const rng = (seed: number) => () => {
	seed = (seed * 1664525 + 1013904223) % 4294967296;
	return seed / 4294967296;
};

export type Pad = {x: number; y: number; w: number; h: number; round?: boolean};
export type Part = {
	id: string;
	kind: 'bga' | 'qfn' | 'conn' | 'passive' | 'module' | 'xtal' | 'ind';
	cx: number;
	cy: number;
	w: number;
	h: number;
	rot: number;
	label?: string;
	body: string;
	pads: Pad[]; // absolute board coords
	big: boolean;
	defect?: boolean;
};

const bgaPads = (cx: number, cy: number, w: number, h: number, n: number): Pad[] => {
	const pads: Pad[] = [];
	const step = (w - 24) / (n - 1);
	for (let i = 0; i < n; i++)
		for (let j = 0; j < n; j++)
			pads.push({x: cx - w / 2 + 12 + i * step - 4, y: cy - h / 2 + 12 + j * step - 4, w: 8, h: 8, round: true});
	return pads;
};

const qfnPads = (cx: number, cy: number, w: number, h: number, n: number): Pad[] => {
	const pads: Pad[] = [];
	const step = (w - 20) / (n - 1);
	for (let i = 0; i < n; i++) {
		const o = -w / 2 + 10 + i * step;
		pads.push({x: cx + o - 3, y: cy - h / 2 - 8, w: 6, h: 14});
		pads.push({x: cx + o - 3, y: cy + h / 2 - 6, w: 6, h: 14});
		pads.push({x: cx - w / 2 - 8, y: cy + o - 3, w: 14, h: 6});
		pads.push({x: cx + w / 2 - 6, y: cy + o - 3, w: 14, h: 6});
	}
	pads.push({x: cx - w * 0.28, y: cy - h * 0.28, w: w * 0.56, h: h * 0.56});
	return pads;
};

const connPads = (cx: number, cy: number, w: number, h: number, n: number): Pad[] => {
	const pads: Pad[] = [];
	const step = (w - 16) / (n - 1);
	for (let i = 0; i < n; i++) {
		const x = cx - w / 2 + 8 + i * step - 3;
		pads.push({x, y: cy - h / 2 - 10, w: 6, h: 16});
		pads.push({x, y: cy + h / 2 - 6, w: 6, h: 16});
	}
	return pads;
};

const twoPads = (cx: number, cy: number, w: number, h: number, vertical: boolean, pw: number): Pad[] =>
	vertical
		? [
				{x: cx - w / 2, y: cy - h / 2 - 2, w, h: pw},
				{x: cx - w / 2, y: cy + h / 2 - pw + 2, w, h: pw},
			]
		: [
				{x: cx - w / 2 - 2, y: cy - h / 2, w: pw, h},
				{x: cx + w / 2 - pw + 2, y: cy - h / 2, w: pw, h},
			];

const BIG: Omit<Part, 'pads' | 'big' | 'rot'>[] = [
	{id: 'soc', kind: 'bga', cx: 410, cy: 360, w: 230, h: 230, label: 'SoC', body: '#23272c'},
	{id: 'pmic', kind: 'qfn', cx: 160, cy: 330, w: 120, h: 120, label: 'PMIC', body: '#1d2024'},
	{id: 'ufs', kind: 'bga', cx: 655, cy: 330, w: 140, h: 120, label: 'UFS', body: '#2b2f35'},
	{id: 'ram', kind: 'bga', cx: 410, cy: 575, w: 210, h: 90, label: 'RAM', body: '#2b2f35'},
	{id: 'rf', kind: 'qfn', cx: 655, cy: 565, w: 110, h: 110, label: 'RF', body: '#1d2024'},
	{id: 'codec', kind: 'qfn', cx: 160, cy: 585, w: 95, h: 95, label: 'AUDIO', body: '#1d2024'},
	{id: 'b2b', kind: 'conn', cx: 410, cy: 110, w: 260, h: 44, body: '#e9e4d8'},
	{id: 'cam', kind: 'conn', cx: 145, cy: 115, w: 150, h: 40, body: '#e9e4d8'},
	{id: 'lcd', kind: 'conn', cx: 675, cy: 115, w: 150, h: 40, body: '#e9e4d8'},
	{id: 'wifi', kind: 'module', cx: 640, cy: 790, w: 180, h: 130, label: 'Wi-Fi', body: '#b9c0c7'},
	{id: 'xtal', kind: 'xtal', cx: 300, cy: 700, w: 54, h: 34, body: '#c9ced3'},
	{id: 'sens', kind: 'qfn', cx: 470, cy: 760, w: 70, h: 70, label: 'IMU', body: '#1d2024'},
	{id: 'ind1', kind: 'ind', cx: 140, cy: 770, w: 56, h: 56, body: '#3a3a3a'},
	{id: 'ind2', kind: 'ind', cx: 230, cy: 800, w: 56, h: 56, body: '#3a3a3a'},
	{id: 'usb', kind: 'conn', cx: 410, cy: 935, w: 170, h: 60, body: '#cfd5da'},
];

const build = () => {
	const big: Part[] = BIG.map((p) => {
		let pads: Pad[] = [];
		if (p.kind === 'bga') pads = bgaPads(p.cx, p.cy, p.w, p.h, p.id === 'soc' ? 13 : 8);
		if (p.kind === 'qfn') pads = qfnPads(p.cx, p.cy, p.w, p.h, p.w > 100 ? 9 : 6);
		if (p.kind === 'conn') pads = connPads(p.cx, p.cy, p.w, p.h, Math.round(p.w / 11));
		if (p.kind === 'module') pads = qfnPads(p.cx, p.cy, p.w, p.h, 10);
		if (p.kind === 'xtal' || p.kind === 'ind') pads = twoPads(p.cx, p.cy, p.w, p.h, false, p.w * 0.3);
		return {...p, pads, big: true, rot: 0};
	});

	const r = rng(7);
	const passives: Part[] = [];
	const blocked = (x: number, y: number) =>
		big.some((b) => Math.abs(x - b.cx) < b.w / 2 + 26 && Math.abs(y - b.cy) < b.h / 2 + 26);
	for (let gy = 40; gy < BH - 30; gy += 26) {
		for (let gx = 36; gx < BW - 30; gx += 34) {
			const x = gx + (r() - 0.5) * 6;
			const y = gy + (r() - 0.5) * 4;
			if (blocked(x, y) || r() < 0.22) continue;
			const vertical = r() < 0.35;
			const isCap = r() < 0.55;
			const w = vertical ? 12 : 24;
			const h = vertical ? 24 : 12;
			passives.push({
				id: `p${passives.length}`,
				kind: 'passive',
				cx: x,
				cy: y,
				w,
				h,
				rot: 0,
				body: isCap ? '#b4875a' : '#16181b',
				pads: twoPads(x, y, w, h, vertical, 8),
				big: false,
			});
		}
	}
	// defect: the passive closest to a chosen spot is placed skewed (tombstone-ish)
	let best = 0;
	let bd = 1e9;
	passives.forEach((p, i) => {
		const d = Math.hypot(p.cx - 255, p.cy - 470);
		if (d < bd) {
			bd = d;
			best = i;
		}
	});
	passives[best] = {...passives[best], defect: true, rot: 32};
	return {big, passives};
};

export const {big: BIG_PARTS, passives: PASSIVES} = build();
export const DEFECT = PASSIVES.find((p) => p.defect)!;

// Traces: buses between big parts (45° jogs), plus vias.
const bus = (ax: number, ay: number, bx: number, by: number, n: number, gap = 9): string[] => {
	const out: string[] = [];
	for (let i = 0; i < n; i++) {
		const o = (i - (n - 1) / 2) * gap;
		const dy = by - ay;
		const sx = Math.sign(bx - ax) || 1;
		const x1 = ax + (bx - ax) / 2 - (sx * Math.abs(dy)) / 2;
		out.push(`M${ax} ${ay + o} L${x1} ${ay + o} L${x1 + sx * Math.abs(dy)} ${by + o} L${bx} ${by + o}`);
	}
	return out;
};
const vbus = (ax: number, ay: number, bx: number, by: number, n: number, gap = 9): string[] => {
	const out: string[] = [];
	for (let i = 0; i < n; i++) {
		const o = (i - (n - 1) / 2) * gap;
		const dx = bx - ax;
		const sy = Math.sign(by - ay) || 1;
		const y1 = ay + (by - ay) / 2 - (sy * Math.abs(dx)) / 2;
		out.push(`M${ax + o} ${ay} L${ax + o} ${y1} L${bx + o} ${y1 + sy * Math.abs(dx)} L${bx + o} ${by}`);
	}
	return out;
};

export const TRACES: string[] = [
	...bus(295, 330, 220, 330, 6),
	...bus(525, 330, 585, 330, 6),
	...vbus(410, 475, 410, 530, 9),
	...vbus(410, 245, 410, 135, 11),
	...bus(525, 420, 600, 560, 5),
	...bus(295, 430, 205, 585, 4),
	...vbus(160, 270, 145, 135, 5),
	...vbus(675, 270, 675, 135, 5),
	...vbus(655, 620, 640, 725, 4),
	...vbus(410, 620, 410, 905, 5),
	...bus(470, 760, 550, 790, 3),
	...vbus(160, 643, 140, 742, 3),
	...vbus(300, 683, 330, 620, 2),
];

const vr = rng(99);
export const VIAS = Array.from({length: 90}, () => ({x: 30 + vr() * (BW - 60), y: 30 + vr() * (BH - 60)})).filter(
	(v) => !BIG_PARTS.some((b) => Math.abs(v.x - b.cx) < b.w / 2 + 14 && Math.abs(v.y - b.cy) < b.h / 2 + 14),
);

export const ALL_PADS: Pad[] = [...BIG_PARTS, ...PASSIVES].flatMap((p) => p.pads);
