import React from 'react';
import {Easing, interpolate} from 'remotion';
import {ALL_PADS, BH, BIG_PARTS, BW, DEFECT, PASSIVES, Part, TRACES, VIAS} from './board';
import {aoiTiming, placementFrames, sceneOf} from './timeline';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = Easing.bezier(0.33, 0, 0.2, 1);

const PRINT = sceneOf('print')!;
const PLACE = sceneOf('place')!;
const REFLOW = sceneOf('reflow')!;
const AOI = sceneOf('aoi')!;

export const PLACE_FRAMES = placementFrames(BIG_PARTS.length);

// passive reveal order: diagonal sweep
const passiveRank = new Map<string, number>();
[...PASSIVES]
	.sort((a, b) => a.cx + a.cy * 0.7 - (b.cx + b.cy * 0.7))
	.forEach((p, i) => passiveRank.set(p.id, i / PASSIVES.length));

const isHook = (f: number) => f < PRINT.from;

export const pasteX = (f: number) => {
	if (isHook(f)) return Infinity;
	return interpolate(f, [PRINT.from + 8, PRINT.end - 12], [-30, BW + 30], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
		easing: Easing.inOut(Easing.quad),
	});
};

export const heatX = (f: number) =>
	interpolate(f, [REFLOW.from + 2, REFLOW.end - 4], [-0.35 * BW, 1.4 * BW], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});

const reflowX = (f: number) => {
	if (isHook(f) || f >= REFLOW.end) return Infinity;
	if (f < REFLOW.from) return -Infinity;
	return heatX(f) - 0.2 * BW;
};

/** 0 = not there, 1 = fully placed */
export const placedAmount = (p: Part, f: number): number => {
	if (isHook(f)) return 1;
	if (f < PLACE.from) return 0;
	if (p.big) {
		const i = BIG_PARTS.indexOf(p);
		return f >= PLACE_FRAMES[i] ? 1 : 0;
	}
	const start = PLACE.from + 22;
	const span = PLACE.duration - 30;
	const t = start + (passiveRank.get(p.id) ?? 0) * span;
	return clamp01((f - t) / 3);
};

export const placedCount = (f: number) => {
	if (f < PLACE.from) return 0;
	const all = [...BIG_PARTS, ...PASSIVES];
	return all.filter((p) => placedAmount(p, f) >= 1).length / all.length;
};

const headState = (f: number) => {
	if (f < PLACE.from || f > PLACE.end + 2) return null;
	const start = {x: BW + 140, y: -160};
	let prev = start;
	let prevT = PLACE.from;
	for (let i = 0; i < BIG_PARTS.length; i++) {
		const t = PLACE_FRAMES[i];
		const target = {x: BIG_PARTS[i].cx, y: BIG_PARTS[i].cy};
		if (f < t) {
			const u = (f - prevT) / Math.max(1, t - prevT);
			const m = ease(clamp01(u / 0.62));
			const z = u < 0.62 ? 1 : 1 - clamp01((u - 0.62) / 0.38);
			return {x: prev.x + (target.x - prev.x) * m, y: prev.y + (target.y - prev.y) * m, z, carry: BIG_PARTS[i]};
		}
		prev = target;
		prevT = t;
	}
	const u = ease(clamp01((f - prevT) / 10));
	return {x: prev.x + (start.x - prev.x) * u, y: prev.y + (start.y - prev.y) * u, z: 1, carry: null as Part | null};
};

const PadRect: React.FC<{p: (typeof ALL_PADS)[number]; fill: string; shiny: boolean}> = ({p, fill, shiny}) => {
	const r = p.round ? p.w / 2 : 1.5;
	return (
		<g>
			<rect x={p.x} y={p.y} width={p.w} height={p.h} rx={r} fill={fill} />
			{shiny ? <rect x={p.x + p.w * 0.18} y={p.y + p.h * 0.15} width={p.w * 0.35} height={p.h * 0.3} rx={r / 2} fill="#ffffff" opacity={0.85} /> : null}
		</g>
	);
};

export const PartBody: React.FC<{p: Part; scale?: number; shadow?: number}> = ({p, scale = 1, shadow = 2}) => {
	const {cx, cy, w, h} = p;
	const x = -w / 2;
	const y = -h / 2;
	let inner: React.ReactNode = null;
	if (p.kind === 'passive') {
		const vertical = h > w;
		inner = (
			<>
				<rect x={x} y={y} width={w} height={h} rx={1.5} fill={p.body} />
				{vertical ? (
					<>
						<rect x={x} y={y} width={w} height={5} fill="#d9dde0" />
						<rect x={x} y={-y - 5} width={w} height={5} fill="#d9dde0" />
					</>
				) : (
					<>
						<rect x={x} y={y} width={5} height={h} fill="#d9dde0" />
						<rect x={-x - 5} y={y} width={5} height={h} fill="#d9dde0" />
					</>
				)}
			</>
		);
	} else if (p.kind === 'conn') {
		inner = (
			<>
				<rect x={x} y={y} width={w} height={h} rx={4} fill={p.body} />
				<rect x={x + 8} y={y + h * 0.32} width={w - 16} height={h * 0.36} rx={3} fill="#2a2a2a" />
			</>
		);
	} else if (p.kind === 'module' || p.kind === 'xtal') {
		inner = (
			<>
				<rect x={x} y={y} width={w} height={h} rx={6} fill="url(#metal)" stroke="#8d949b" strokeWidth={2} />
				{p.label ? (
					<text x={0} y={8} textAnchor="middle" fontSize={26} fontWeight={800} fill="#4b535b" fontFamily="BeVN">
						{p.label}
					</text>
				) : null}
			</>
		);
	} else if (p.kind === 'ind') {
		inner = (
			<>
				<rect x={x} y={y} width={w} height={h} rx={8} fill={p.body} />
				<circle r={w * 0.32} fill="none" stroke="#6a6a6a" strokeWidth={4} />
			</>
		);
	} else {
		inner = (
			<>
				<rect x={x} y={y} width={w} height={h} rx={7} fill="url(#chip)" />
				<rect x={x + 3} y={y + 3} width={w - 6} height={h - 6} rx={5} fill="none" stroke="#3b4148" strokeWidth={2} />
				<circle cx={x + 14} cy={y + 14} r={4} fill="#4c535a" />
				{p.label ? (
					<text x={0} y={Math.min(w, h) * 0.1} textAnchor="middle" fontSize={Math.min(44, w * 0.22)} fontWeight={800} fill="#8a939c" fontFamily="BeVN">
						{p.label}
					</text>
				) : null}
			</>
		);
	}
	return (
		<g transform={`translate(${cx} ${cy}) rotate(${p.rot}) scale(${scale})`}>
			<rect x={x + shadow} y={y + shadow * 1.4} width={w} height={h} rx={4} fill="#000" opacity={0.35} />
			{inner}
		</g>
	);
};

export const Board: React.FC<{frame: number; forceDefect?: boolean}> = ({frame: f, forceDefect}) => {
	const px = pasteX(f);
	const rx = reflowX(f);
	const head = headState(f);
	const t = aoiTiming();
	const scanY =
		f >= t.scanStart && f <= t.scanEnd + 4
			? interpolate(f, [t.scanStart, t.scanEnd], [-10, BH + 10], {extrapolateRight: 'clamp'})
			: null;
	const scanned = (cy: number) => {
		if (forceDefect) return 1;
		if (f < t.scanStart) return -1;
		const tf = t.scanStart + ((cy + 10) / (BH + 20)) * (t.scanEnd - t.scanStart);
		return f >= tf ? clamp01((f - tf) / 4) : -1;
	};
	const defectT = t.scanStart + ((DEFECT.cy + 10) / (BH + 20)) * (t.scanEnd - t.scanStart);
	const defectBlinkOn =
		forceDefect || (f >= defectT && (f >= AOI.end || Math.floor((f - defectT) / 4) % 2 === 0));

	const inPrint = f >= PRINT.from && f < PRINT.end;
	const stencil = inPrint
		? interpolate(f, [PRINT.from, PRINT.from + 6, PRINT.end - 10, PRINT.end - 2], [0, 1, 1, 0], {extrapolateRight: 'clamp'})
		: 0;
	const inReflow = f >= REFLOW.from && f < REFLOW.end;
	const hx = heatX(f);
	const showAoiBoxes = !isHook(f) && f >= t.scanStart;

	return (
		<svg width={BW} height={BH} viewBox={`0 0 ${BW} ${BH}`} style={{overflow: 'visible'}}>
			<defs>
				<linearGradient id="pcb" x1="0" y1="0" x2="1" y2="1">
					<stop offset="0" stopColor="#127a43" />
					<stop offset="1" stopColor="#0a5a31" />
				</linearGradient>
				<linearGradient id="chip" x1="0" y1="0" x2="1" y2="1">
					<stop offset="0" stopColor="#30353b" />
					<stop offset="1" stopColor="#181b1f" />
				</linearGradient>
				<linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
					<stop offset="0" stopColor="#e3e8ec" />
					<stop offset="0.5" stopColor="#b5bcc3" />
					<stop offset="1" stopColor="#d5dade" />
				</linearGradient>
				<linearGradient id="heat" gradientUnits="userSpaceOnUse" x1={hx - 0.5 * BW} y1="0" x2={hx + 0.28 * BW} y2="0">
					<stop offset="0" stopColor="#ff2a00" stopOpacity="0" />
					<stop offset="0.25" stopColor="#ff2a1a" stopOpacity="0.75" />
					<stop offset="0.55" stopColor="#ff8a00" stopOpacity="0.7" />
					<stop offset="0.82" stopColor="#1e7bff" stopOpacity="0.55" />
					<stop offset="1" stopColor="#1e7bff" stopOpacity="0" />
				</linearGradient>
				<linearGradient id="scan" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#00B5E2" stopOpacity="0" />
					<stop offset="1" stopColor="#00B5E2" stopOpacity="0.35" />
				</linearGradient>
				<filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
					<feGaussianBlur stdDeviation="6" result="b" />
					<feMerge>
						<feMergeNode in="b" />
						<feMergeNode in="SourceGraphic" />
					</feMerge>
				</filter>
			</defs>

			{/* PCB */}
			<rect x={6} y={10} width={BW} height={BH} rx={36} fill="#000" opacity={0.45} />
			<rect x={0} y={0} width={BW} height={BH} rx={36} fill="url(#pcb)" stroke="#0b4a29" strokeWidth={6} />
			{TRACES.map((d, i) => (
				<path key={i} d={d} stroke="#1f9a55" strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
			))}
			{VIAS.map((v, i) => (
				<circle key={i} cx={v.x} cy={v.y} r={4.5} fill="#c79a3d" stroke="#0a5a31" strokeWidth={2} />
			))}
			{[
				[34, 34],
				[BW - 34, 34],
				[34, BH - 34],
				[BW - 34, BH - 34],
			].map(([x, y], i) => (
				<circle key={i} cx={x} cy={y} r={14} fill="#0b2216" stroke="#d4a640" strokeWidth={5} />
			))}
			<text x={BW - 60} y={BH - 70} textAnchor="end" fontSize={20} fill="#e8f5e9" opacity={0.7} fontFamily="BeVN" fontWeight={800}>
				MB-15S REV A
			</text>

			{/* pads: gold -> paste grey -> shiny solder */}
			{ALL_PADS.map((p, i) => {
				const c = p.x + p.w / 2;
				const pasted = c < px;
				const flowed = pasted && c < rx;
				const fill = flowed ? '#e4ebf0' : pasted ? '#9ea4aa' : '#d8aa45';
				return <PadRect key={i} p={p} fill={fill} shiny={flowed} />;
			})}

			{/* parts */}
			{[...PASSIVES, ...BIG_PARTS].map((p) => {
				const a = placedAmount(p, f);
				if (a <= 0) return null;
				return <PartBody key={p.id} p={p} scale={p.big ? 1 : 0.6 + 0.4 * a} />;
			})}

			{/* print: stencil + squeegee */}
			{stencil > 0 ? (
				<g opacity={stencil}>
					<rect x={-20} y={-20} width={BW + 40} height={BH + 40} rx={30} fill="#cfd8df" opacity={0.18} />
					{px > -30 && px < BW + 30 ? (
						<g transform={`translate(${px} 0)`}>
							<rect x={4} y={-50} width={44} height={BH + 100} rx={14} fill="#8d969e" opacity={0.95} />
							<rect x={-26} y={-60} width={26} height={BH + 120} rx={6} fill="url(#metal)" stroke="#5b636b" strokeWidth={3} />
							<rect x={-8} y={-60} width={6} height={BH + 120} fill="#ffffff" opacity={0.6} />
						</g>
					) : null}
				</g>
			) : null}

			{/* place: head + gantry */}
			{head ? (
				<g>
					<rect x={-80} y={head.y - 150} width={BW + 160} height={46} fill="#2c3238" stroke="#59616a" strokeWidth={3} opacity={0.92} />
					<rect x={-80} y={head.y - 136} width={BW + 160} height={6} fill="#89939c" />
					{head.carry ? (
						<g transform={`translate(${head.z * 10} ${head.z * 16})`}>
							<PartBody
								p={{...head.carry, cx: head.x - head.z * 10, cy: head.y - head.z * 16}}
								scale={1 + 0.28 * head.z}
								shadow={4 + head.z * 22}
							/>
						</g>
					) : null}
					<rect x={head.x - 8} y={head.y - 120} width={16} height={120} fill="#6c757e" />
					<rect x={head.x - 60} y={head.y - 190} width={120} height={110} rx={14} fill="#3a4148" stroke="#7d8790" strokeWidth={3} />
					<circle cx={head.x} cy={head.y - 135} r={18} fill="#00B5E2" opacity={0.9} />
					<circle cx={head.x} cy={head.y} r={14 + head.z * 4} fill="none" stroke="#cfd6dc" strokeWidth={6} />
				</g>
			) : null}

			{/* reflow heat band */}
			{inReflow ? (
				<g>
					<rect x={-40} y={-40} width={BW + 80} height={BH + 80} fill="url(#heat)" style={{mixBlendMode: 'screen'}} />
					<rect x={-40} y={-40} width={BW + 80} height={BH + 80} fill="url(#heat)" opacity={0.5} />
				</g>
			) : null}

			{/* AOI */}
			{showAoiBoxes || forceDefect
				? [...BIG_PARTS, ...PASSIVES.filter((p, i) => i % 3 === 0 && !p.defect)].map((p) => {
						const s = scanned(p.cy);
						if (s < 0) return null;
						const m = 6;
						return (
							<rect
								key={'b' + p.id}
								x={p.cx - p.w / 2 - m}
								y={p.cy - p.h / 2 - m}
								width={p.w + m * 2}
								height={p.h + m * 2}
								fill="none"
								stroke="#39ff6a"
								strokeWidth={p.big ? 4 : 2.5}
								opacity={0.9 * s}
								rx={4}
							/>
						);
					})
				: null}
			{(showAoiBoxes && f >= defectT) || forceDefect ? (
				<g opacity={defectBlinkOn ? 1 : 0.15} filter="url(#glow)">
					<rect x={DEFECT.cx - 26} y={DEFECT.cy - 26} width={52} height={52} fill="#ff1f3d" fillOpacity={0.12} stroke="#ff1f3d" strokeWidth={5} rx={4} />
					<rect x={DEFECT.cx - 34} y={DEFECT.cy - 66} width={68} height={34} rx={8} fill="#ff1f3d" />
					<text x={DEFECT.cx} y={DEFECT.cy - 41} textAnchor="middle" fontSize={24} fontWeight={900} fill="#fff" fontFamily="BeVN">
						LỖI
					</text>
				</g>
			) : null}
			{scanY !== null ? (
				<g>
					<rect x={-30} y={scanY - 120} width={BW + 60} height={120} fill="url(#scan)" />
					<rect x={-30} y={scanY - 3} width={BW + 60} height={6} fill="#bff4ff" filter="url(#glow)" />
				</g>
			) : null}
		</svg>
	);
};
