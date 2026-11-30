import fs from 'node:fs';
import {Config} from '@remotion/cli/config';

Config.setEntryPoint('src/index.ts');
Config.setVideoImageFormat('jpeg');

// Use a locally installed headless Chrome when one is available (offline / sandboxed machines).
// Otherwise Remotion downloads its own Chrome Headless Shell on first render.
const localChrome = [process.env.REMOTION_CHROME, '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell'].find(
	(p) => p && fs.existsSync(p),
);
if (localChrome) Config.setBrowserExecutable(localChrome);
