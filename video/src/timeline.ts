import script from '../script.json';

export type Line = {text: string; keywords?: string[]; delaySeconds?: number};
export type SceneDef = {
	id: string;
	type: 'hook' | 'print' | 'place' | 'reflow' | 'aoi' | 'outro';
	step?: number;
	seconds: number;
	lines: Line[];
	visual?: string;
	defect?: {label: string};
};
export type Scene = SceneDef & {from: number; duration: number; end: number};

export const SCRIPT = script as unknown as {
	fps: number;
	width: number;
	height: number;
	bpm: number;
	accent: string;
	background: {file: string};
	scenes: SceneDef[];
	thumbnail: {lines: Line[]};
};

export const FPS = SCRIPT.fps;
export const ACCENT = SCRIPT.accent;

let acc = 0;
export const SCENES: Scene[] = SCRIPT.scenes.map((s) => {
	const from = acc;
	const duration = Math.round(s.seconds * FPS);
	acc += duration;
	return {...s, from, duration, end: from + duration};
});
export const TOTAL_FRAMES = acc;

export const sceneOf = (type: Scene['type']): Scene | undefined =>
	SCENES.find((s) => s.type === type);

export const STEP_SCENES = SCENES.filter((s) => s.step);

// Frames of every hard cut (used for whoosh + flash + beat punch).
export const CUTS = SCENES.slice(1).map((s) => s.from);

/** Frames (absolute) when the pick&place head drops a part. Gets faster each time. */
export const placementFrames = (count: number): number[] => {
	const sc = sceneOf('place');
	if (!sc) return [];
	const out: number[] = [];
	const first = 9;
	const r = 0.86;
	let t = 4;
	for (let i = 0; i < count; i++) {
		t += Math.max(2, first * Math.pow(r, i));
		out.push(sc.from + Math.round(t));
	}
	// squeeze into the scene if needed
	const last = out[out.length - 1];
	const limit = sc.end - 8;
	if (last > limit) {
		const k = (limit - sc.from) / (last - sc.from);
		return out.map((f) => sc.from + Math.round((f - sc.from) * k));
	}
	return out;
};

/** AOI timings in absolute frames */
export const aoiTiming = () => {
	const sc = sceneOf('aoi')!;
	return {
		scanStart: sc.from + 2,
		scanEnd: sc.from + Math.round(sc.duration * 0.6),
		zoomStart: sc.from + Math.round(sc.duration * 0.62),
		zoomEnd: sc.end + 6,
	};
};
