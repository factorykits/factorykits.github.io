import React from 'react';
import {interpolate, spring} from 'remotion';
import {FONT} from './fonts';
import {ACCENT, FPS, Line} from './timeline';

// Shorts safe area: keep text inside x 60..900 (right ~180px is covered by buttons)
// and above y = 1536 (bottom fifth is covered by title/description).
export const SAFE = {left: 60, right: 180, bottomY: 1536};

let ctx: CanvasRenderingContext2D | null = null;
/** Width of a line at a given size (no cache: fonts may load after first render). */
const measure = (text: string, size: number) => {
	if (typeof document === 'undefined') return text.length * size * 0.6;
	ctx = ctx ?? document.createElement('canvas').getContext('2d');
	if (!ctx) return text.length * size * 0.6;
	ctx.font = `900 ${size}px BeVN, 'Noto Color Emoji', sans-serif`;
	return ctx.measureText(text).width - text.length + size * 0.2;
};
export const MAX_TEXT_W = 1080 - SAFE.left - SAFE.right - 20;
/** Largest size <= base that keeps every line on one row. */
export const fitSize = (lines: Line[], base: number) =>
	Math.floor(Math.min(base, ...lines.map((l) => (base * MAX_TEXT_W) / Math.max(1, measure(l.text, base)))));

const norm = (s: string) => s.toLowerCase().replace(/[.,…!?:;"“”]/g, '');

export type CaptionProps = {
	frame: number;
	lines: Line[];
	from: number; // first frame lines may appear
	end: number; // frame the block disappears
	top: number;
	size: number;
	lineGap?: number;
	wordStagger?: number;
	lineSpacing?: number; // frames between lines when no delaySeconds given
	perLineFit?: boolean; // fit each line separately (bigger short lines)
};

export const wordStyle = (size: number): React.CSSProperties => ({
	fontFamily: FONT,
	fontWeight: 900,
	fontSize: size,
	lineHeight: 1.12,
	letterSpacing: -1,
	WebkitTextStroke: `${Math.round(size * 0.11)}px #000`,
	paintOrder: 'stroke fill',
	textShadow: `0 ${Math.round(size * 0.06)}px 0 rgba(0,0,0,0.85), 0 0 ${Math.round(size * 0.3)}px rgba(0,0,0,0.55)`,
	display: 'inline-block',
	whiteSpace: 'pre',
});

export const Captions: React.FC<CaptionProps> = ({
	frame,
	lines,
	from,
	end,
	top,
	size,
	lineGap = 6,
	wordStagger = 4,
	lineSpacing = 12,
	perLineFit = false,
}) => {
	if (frame < from - 1 || frame >= end) return null;
	const base = size;
	size = fitSize(lines, size);
	const exit = interpolate(frame, [end - 5, end], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	return (
		<div
			style={{
				position: 'absolute',
				left: SAFE.left,
				right: SAFE.right,
				top,
				display: 'flex',
				flexDirection: 'column',
				alignItems: 'center',
				gap: lineGap,
				opacity: exit,
				transform: `scale(${0.85 + 0.15 * exit})`,
			}}
		>
			{lines.map((line, li) => {
				const lineStart = from + (line.delaySeconds !== undefined ? Math.round(line.delaySeconds * FPS) : li * lineSpacing);
				const kws = new Set((line.keywords ?? []).map(norm));
				const words = line.text.split(' ');
				const size_ = perLineFit ? fitSize([line], base) : size;
				return (
					<div key={li} style={{display: 'flex', flexWrap: 'nowrap', justifyContent: 'center', columnGap: size_ * 0.26}}>
						{words.map((w, wi) => {
							const at = lineStart + wi * wordStagger;
							const local = frame - at;
							const s = spring({frame: local, fps: FPS, config: {damping: 9, stiffness: 260, mass: 0.55}});
							const hot = kws.has(norm(w));
							return (
								<span
									key={wi}
									style={{
										...wordStyle(size_),
										color: hot ? ACCENT : '#fff',
										opacity: local < 0 ? 0 : Math.min(1, local / 2 + 0.3),
										transform: `scale(${local < 0 ? 0 : 0.35 + 0.65 * s}) rotate(${(1 - s) * (wi % 2 ? 6 : -6)}deg)`,
									}}
								>
									{w}
								</span>
							);
						})}
					</div>
				);
			})}
		</div>
	);
};
