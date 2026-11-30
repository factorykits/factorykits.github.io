import React from 'react';
import {Composition, Still} from 'remotion';
import {Demo15, Thumbnail} from './Demo15';
import {FPS, SCRIPT, TOTAL_FRAMES} from './timeline';

export const RemotionRoot: React.FC = () => (
	<>
		<Composition id="Demo15" component={Demo15} durationInFrames={TOTAL_FRAMES} fps={FPS} width={SCRIPT.width} height={SCRIPT.height} />
		<Still id="Thumbnail" component={Thumbnail} width={SCRIPT.width} height={SCRIPT.height} />
	</>
);
