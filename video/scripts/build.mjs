// One command: audio -> video -> thumbnail -> copy text deliverables into ../out/<id>/
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = JSON.parse(fs.readFileSync(path.join(root, 'script.json'), 'utf8'));
const out = path.join(root, '..', 'out', script.id);
fs.mkdirSync(out, {recursive: true});
const run = (cmd, args) => execFileSync(cmd, args, {cwd: root, stdio: 'inherit'});

run('node', ['scripts/make-audio.mjs']);
run('npx', ['remotion', 'render', 'Demo15', path.join(out, `${script.id}.mp4`), '--codec=h264', '--crf=18', '--audio-codec=aac']);
run('npx', ['remotion', 'still', 'Thumbnail', path.join(out, 'thumbnail.png')]);
for (const f of ['script.json', 'sources.txt', 'title.txt', 'README.md']) fs.copyFileSync(path.join(root, f), path.join(out, f));
console.log('Done ->', out);
