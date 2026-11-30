import React from 'react';
import {AbsoluteFill, Audio, Easing, Img, interpolate, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Board, PLACE_FRAMES, placedCount} from './Board';
import {BH, BIG_PARTS, BW, DEFECT} from './board';
import {Captions, SAFE} from './Captions';
import {FONT, loadFonts} from './fonts';
import {ProgressBar} from './ProgressBar';
import {ACCENT, aoiTiming, CUTS, SCENES, SCRIPT, sceneOf, TOTAL_FRAMES} from './timeline';

loadFonts();

// Board placement on the 1080x1920 canvas
export const BOARD_X = (1080 - BW) / 2;
export const BOARD_Y = 600;
const toScreen = (bx: number, by: number) => ({x: BOARD_X + bx, y: BOARD_Y + by});

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

type Cam = {s: number; fx: number; fy: number; ax: number; ay: number};

export const cameraAt = (f: number): Cam => {
	const hook = sceneOf('hook')!;
	const soc = toScreen(BIG_PARTS[0].cx, BIG_PARTS[0].cy);
	const def = toScreen(DEFECT.cx, DEFECT.cy);
	const t = aoiTiming();
	if (f < hook.end) {
		const u = interpolate(f, [0, hook.duration * 0.7], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
		const s = 6 - 5 * u;
		return {s, fx: soc.x + 30, fy: soc.y + 20, ax: interpolate(u, [0, 1], [540, soc.x + 30]), ay: interpolate(u, [0, 1], [1000, soc.y + 20])};
	}
	if (f >= t.zoomStart) {
		const u = interpolate(f, [t.zoomStart, t.zoomEnd], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
		const drift = interpolate(f, [t.zoomEnd, TOTAL_FRAMES], [0, 0.25], clamp);
		const s = 1 + 1.9 * u + drift;
		return {s, fx: def.x, fy: def.y, ax: interpolate(u, [0, 1], [def.x, 470]), ay: interpolate(u, [0, 1], [def.y, 1080])};
	}
	// gentle push-in during each step
	const sc = SCENES.find((x) => f >= x.from && f < x.end)!;
	const s = interpolate(f, [sc.from, sc.end], [1, 1.035]);
	const c = toScreen(BW / 2, BH / 2);
	return {s, fx: c.x, fy: c.y, ax: c.x, ay: c.y};
};

const shakeAt = (f: number) => {
	let x = 0;
	let y = 0;
	PLACE_FRAMES.forEach((p, i) => {
		const d = f - p;
		if (d >= 0 && d < 7) {
			const a = 9 * Math.exp(-d / 1.8) * (i % 2 ? 1 : -1);
			x += a * Math.cos(d * 2.4 + i);
			y += a * Math.sin(d * 3.1 + i * 2);
		}
	});
	// beat punch on cuts
	let punch = 0;
	CUTS.forEach((c) => {
		const d = f - c;
		if (d >= 0 && d < 8) punch += 0.06 * Math.exp(-d / 2.5);
	});
	return {x, y, punch};
};

const Flash: React.FC<{frame: number}> = ({frame}) => {
	const c = CUTS.find((c) => frame >= c - 4 && frame < c + 6);
	if (c === undefined) return null;
	const u = (frame - (c - 4)) / 10; // 0..1
	const op = interpolate(frame, [c - 4, c, c + 6], [0, 0.85, 0], clamp);
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			<div
				style={{
					position: 'absolute',
					top: -400,
					left: interpolate(u, [0, 1], [-900, 1300]),
					width: 520,
					height: 2800,
					transform: 'rotate(18deg)',
					background: `linear-gradient(90deg, transparent, ${ACCENT}aa, #ffffff, ${ACCENT}aa, transparent)`,
					opacity: op,
					filter: 'blur(14px)',
				}}
			/>
			<AbsoluteFill style={{background: '#fff', opacity: op * 0.25}} />
		</AbsoluteFill>
	);
};

const Hud: React.FC<{frame: number}> = ({frame}) => {
	const place = sceneOf('place')!;
	const reflow = sceneOf('reflow')!;
	const aoi = sceneOf('aoi')!;
	const t = aoiTiming();
	let text: React.ReactNode = null;
	if (frame >= place.from && frame < place.end) {
		const n = Math.round(placedCount(frame) * 500);
		text = (
			<>
				ĐÃ GẮN <span style={{color: ACCENT}}>{n}</span>/500
			</>
		);
	} else if (frame >= reflow.from && frame < reflow.end) {
		const temp = Math.round(interpolate(frame, [reflow.from, reflow.end - 10], [25, 245], {...clamp, easing: Easing.out(Easing.quad)}));
		text = (
			<>
				NHIỆT ĐỘ <span style={{color: temp > 200 ? '#ff5a3c' : '#ffb000'}}>{temp}°C</span>
			</>
		);
	} else if (frame >= aoi.from && frame < t.zoomStart + 6) {
		const ok = Math.round(interpolate(frame, [t.scanStart, t.scanEnd], [0, 499], clamp));
		const ng = frame >= t.scanStart + ((DEFECT.cy + 10) / (BH + 20)) * (t.scanEnd - t.scanStart) ? 1 : 0;
		text = (
			<>
				OK <span style={{color: '#39ff6a'}}>{ok}</span> · LỖI <span style={{color: '#ff3b55'}}>{ng}</span>
			</>
		);
	}
	if (!text) return null;
	return (
		<div
			style={{
				position: 'absolute',
				left: SAFE.left + 10,
				top: 520,
				fontFamily: FONT,
				fontWeight: 800,
				fontSize: 34,
				color: '#fff',
				padding: '6px 18px',
				borderRadius: 12,
				background: 'rgba(0,0,0,0.6)',
				border: `2px solid ${ACCENT}`,
				fontVariantNumeric: 'tabular-nums',
			}}
		>
			{text}
		</div>
	);
};

const Sfx: React.FC = () => {
	const hook = sceneOf('hook')!;
	const reflow = sceneOf('reflow')!;
	const t = aoiTiming();
	const defectFrame = Math.round(t.scanStart + ((DEFECT.cy + 10) / (BH + 20)) * (t.scanEnd - t.scanStart));
	return (
		<>
			<Audio src={staticFile('audio/music.wav')} volume={0.75} />
			{CUTS.map((c) => (
				<Sequence key={'w' + c} from={Math.max(0, c - 9)} durationInFrames={24} layout="none">
					<Audio src={staticFile('audio/whoosh.wav')} volume={0.8} />
				</Sequence>
			))}
			<Sequence from={hook.from} durationInFrames={20} layout="none">
				<Audio src={staticFile('audio/whoosh.wav')} volume={0.5} />
			</Sequence>
			{PLACE_FRAMES.map((p) => (
				<Sequence key={'t' + p} from={p} durationInFrames={8} layout="none">
					<Audio src={staticFile('audio/tick.wav')} volume={0.9} />
				</Sequence>
			))}
			<Sequence from={reflow.from} durationInFrames={reflow.duration} layout="none">
				<Audio src={staticFile('audio/sizzle.wav')} volume={0.6} />
			</Sequence>
			<Sequence from={defectFrame} durationInFrames={20} layout="none">
				<Audio src={staticFile('audio/beep.wav')} volume={0.7} />
			</Sequence>
		</>
	);
};

export const Scene: React.FC<{frame: number; thumbnail?: boolean}> = ({frame, thumbnail}) => {
	const cam = thumbnail
		? (() => {
				const d = toScreen(DEFECT.cx, DEFECT.cy);
				return {s: 3.4, fx: d.x, fy: d.y, ax: 480, ay: 1180};
			})()
		: cameraAt(frame);
	const sh = thumbnail ? {x: 0, y: 0, punch: 0} : shakeAt(frame);
	const s = cam.s * (1 + sh.punch);
	const tx = cam.ax - cam.fx * s + sh.x;
	const ty = cam.ay - cam.fy * s + sh.y;
	const hook = sceneOf('hook')!;
	const outro = sceneOf('outro')!;
	const bgOpacity = thumbnail ? 0 : interpolate(frame, [hook.end - 6, hook.end], [1, 0], clamp);
	const dim = thumbnail ? 0.35 : interpolate(frame, [outro.from, outro.from + 12], [0, 0.62], clamp);

	return (
		<AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 55%, #10304a 0%, #050d16 70%)'}}>
			{/* tech grid */}
			<AbsoluteFill
				style={{
					backgroundImage:
						'linear-gradient(rgba(0,181,226,0.08) 2px, transparent 2px), linear-gradient(90deg, rgba(0,181,226,0.08) 2px, transparent 2px)',
					backgroundSize: '60px 60px',
					backgroundPosition: `0 ${frame * 2}px`,
				}}
			/>
			{bgOpacity > 0 ? (
				<AbsoluteFill style={{opacity: bgOpacity}}>
					<Img
						src={staticFile(SCRIPT.background.file)}
						style={{
							width: '100%',
							height: '100%',
							objectFit: 'cover',
							filter: 'blur(14px) brightness(0.5) saturate(1.2)',
							transform: `scale(${1.25 + frame * 0.003})`,
						}}
					/>
				</AbsoluteFill>
			) : null}
			<AbsoluteFill style={{transform: `translate(${tx}px, ${ty}px) scale(${s})`, transformOrigin: '0 0'}}>
				<div style={{position: 'absolute', left: BOARD_X, top: BOARD_Y}}>
					<Board frame={frame} forceDefect={thumbnail} />
				</div>
			</AbsoluteFill>
			<AbsoluteFill style={{background: `radial-gradient(ellipse at 45% 56%, rgba(0,0,0,0) 18%, rgba(0,0,0,${dim}) 55%)`}} />
		</AbsoluteFill>
	);
};

export const Demo15: React.FC = () => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill style={{background: '#050d16'}}>
			<Scene frame={frame} />
			{/* readability scrim behind progress bar + captions */}
			<AbsoluteFill
				style={{background: 'linear-gradient(180deg, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.5) 22%, rgba(0,0,0,0.15) 32%, rgba(0,0,0,0) 38%)'}}
			/>
			<Hud frame={frame} />
			{SCENES.map((sc) => {
				const isHook = sc.type === 'hook';
				const isOutro = sc.type === 'outro';
				const main = isOutro ? sc.lines.filter((l) => l.delaySeconds === undefined) : sc.lines;
				const later = isOutro ? sc.lines.filter((l) => l.delaySeconds !== undefined) : [];
				return (
					<React.Fragment key={sc.id}>
						{sc.step ? (
							<div
								style={{
									position: 'absolute',
									left: SAFE.left,
									right: SAFE.right,
									top: 262,
									display: frame >= sc.from && frame < sc.end ? 'flex' : 'none',
									justifyContent: 'center',
								}}
							>
								<div
									style={{
										fontFamily: FONT,
										fontWeight: 900,
										fontSize: 34,
										color: '#001018',
										background: ACCENT,
										borderRadius: 999,
										padding: '4px 22px',
										transform: `scale(${interpolate(frame - sc.from, [0, 5], [0.4, 1], clamp)})`,
									}}
								>
									BƯỚC {sc.step}/4
								</div>
							</div>
						) : null}
						<Captions
							frame={frame}
							lines={main}
							from={sc.from + (isHook ? 1 : 3)}
							end={isOutro ? sc.end + 1 : sc.end}
							top={isHook ? 210 : isOutro ? 300 : 320}
							size={isHook ? 150 : isOutro ? 92 : 118}
							lineSpacing={isHook ? 13 : 10}
							wordStagger={isHook ? 3 : 4}
							perLineFit={isHook}
						/>
						{later.length ? (
							<Captions frame={frame} lines={later} from={sc.from} end={sc.end + 1} top={1300} size={120} />
						) : null}
					</React.Fragment>
				);
			})}
			<ProgressBar frame={frame} />
			<Flash frame={frame} />
			<Sfx />
		</AbsoluteFill>
	);
};

export const Thumbnail: React.FC = () => {
	const aoi = sceneOf('aoi')!;
	return (
		<AbsoluteFill style={{background: '#050d16'}}>
			<Scene frame={aoi.from + 40} thumbnail />
			<AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.55) 30%, rgba(0,0,0,0) 42%)'}} />
			<Captions frame={9999} lines={SCRIPT.thumbnail.lines} from={0} end={99999} top={200} size={190} lineSpacing={0} lineGap={46} perLineFit />
		</AbsoluteFill>
	);
};
