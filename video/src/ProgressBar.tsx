import React from 'react';
import {interpolate} from 'remotion';
import {SAFE} from './Captions';
import {FONT} from './fonts';
import {ACCENT, STEP_SCENES} from './timeline';

export const ProgressBar: React.FC<{frame: number; top?: number}> = ({frame, top = 150}) => {
	const first = STEP_SCENES[0];
	if (!first) return null;
	const appear = interpolate(frame, [first.from - 4, first.from + 4], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	if (appear <= 0) return null;
	return (
		<div
			style={{
				position: 'absolute',
				left: SAFE.left,
				right: SAFE.right,
				top,
				display: 'flex',
				gap: 12,
				opacity: appear,
				transform: `translateY(${(1 - appear) * -30}px)`,
			}}
		>
			{STEP_SCENES.map((s) => {
				const p = interpolate(frame, [s.from, s.end], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
				const active = frame >= s.from && frame < s.end;
				return (
					<div key={s.id} style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 8}}>
						<div
							style={{
								height: 14,
								borderRadius: 7,
								background: 'rgba(255,255,255,0.22)',
								overflow: 'hidden',
								boxShadow: '0 2px 8px rgba(0,0,0,0.5)',
							}}
						>
							<div style={{width: `${p * 100}%`, height: '100%', background: ACCENT, boxShadow: `0 0 12px ${ACCENT}`}} />
						</div>
						<div
							style={{
								fontFamily: FONT,
								fontWeight: 800,
								fontSize: 24,
								color: active ? '#fff' : p >= 1 ? ACCENT : 'rgba(255,255,255,0.55)',
								textShadow: '0 2px 4px rgba(0,0,0,0.9)',
								whiteSpace: 'nowrap',
								textAlign: 'center',
								transform: `scale(${active ? 1.08 : 1})`,
							}}
						>
							{s.step}. {s.lines[0]?.text}
						</div>
					</div>
				);
			})}
		</div>
	);
};
