// Renders preview stills for QA: node scripts/stills.mjs [frames...]
import {execFileSync} from 'node:child_process';
const frames = process.argv.slice(2).length ? process.argv.slice(2) : ['15', '90', '200', '330', '430'];
for (const f of frames) {
	execFileSync('npx', ['remotion', 'still', 'Demo15', `../out/demo15/stills/f${f}.png`, `--frame=${f}`, '--log=error'], {stdio: 'inherit'});
}
