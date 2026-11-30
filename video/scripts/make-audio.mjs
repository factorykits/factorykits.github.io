// Synthesizes the soundtrack + SFX from code (no third-party audio, so no licence issues).
// Music tempo comes from script.json "bpm"; scene cuts land on beats when scene lengths are
// multiples of a beat (120 bpm -> 0.5 s), which the default script respects.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = JSON.parse(fs.readFileSync(path.join(root, 'script.json'), 'utf8'));
const outDir = path.join(root, 'public', 'audio');
fs.mkdirSync(outDir, {recursive: true});

const SR = 44100;
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;

const writeWav = (file, L, R = L) => {
	const n = L.length;
	const buf = Buffer.alloc(44 + n * 4);
	buf.write('RIFF', 0);
	buf.writeUInt32LE(36 + n * 4, 4);
	buf.write('WAVEfmt ', 8);
	buf.writeUInt32LE(16, 16);
	buf.writeUInt16LE(1, 20);
	buf.writeUInt16LE(2, 22);
	buf.writeUInt32LE(SR, 24);
	buf.writeUInt32LE(SR * 4, 28);
	buf.writeUInt16LE(4, 32);
	buf.writeUInt16LE(16, 34);
	buf.write('data', 36);
	buf.writeUInt32LE(n * 4, 40);
	for (let i = 0; i < n; i++) {
		buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4);
		buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4);
	}
	fs.writeFileSync(path.join(outDir, file), buf);
	console.log('wrote', file, (n / SR).toFixed(2) + 's');
};

const normalize = (chs, peak = 0.89) => {
	let m = 1e-9;
	for (const c of chs) for (const v of c) m = Math.max(m, Math.abs(v));
	for (const c of chs) for (let i = 0; i < c.length; i++) c[i] = Math.tanh((c[i] / m) * 1.2) * peak;
};

// simple state-variable filter
const svf = () => {
	let low = 0, band = 0;
	return (x, f, q = 0.7) => {
		const F = 2 * Math.sin((Math.PI * Math.min(f, SR / 6)) / SR);
		low += F * band;
		const high = x - low - q * band;
		band += F * high;
		return {low, band, high};
	};
};

// ---------- SFX ----------
{
	// "tách": crisp click + tiny thump
	const n = Math.round(SR * 0.12);
	const L = new Float32Array(n);
	const f = svf();
	for (let i = 0; i < n; i++) {
		const t = i / SR;
		const click = f(rnd(), 4500, 0.4).band * Math.exp(-t / 0.006) * 1.4;
		const ping = Math.sin(2 * Math.PI * 2600 * t) * Math.exp(-t / 0.012) * 0.5;
		const thump = Math.sin(2 * Math.PI * (220 - 900 * t) * t) * Math.exp(-t / 0.03) * 0.8;
		L[i] = click + ping + thump;
	}
	normalize([L]);
	writeWav('tick.wav', L);
}
{
	// whoosh: band-passed noise sweeping up then down, panning L->R
	const dur = 0.7;
	const n = Math.round(SR * dur);
	const L = new Float32Array(n);
	const R = new Float32Array(n);
	const f = svf();
	for (let i = 0; i < n; i++) {
		const u = i / n;
		const freq = 300 + 3200 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 2;
		const env = Math.sin(Math.PI * Math.pow(u, 0.75)) ** 2;
		const v = f(rnd(), freq, 0.5).band * env;
		L[i] = v * (1 - u * 0.7);
		R[i] = v * (0.3 + u * 0.7);
	}
	normalize([L, R], 0.8);
	writeWav('whoosh.wav', L, R);
}
{
	// "xèo": hissing high noise + random crackles
	const dur = 2.5;
	const n = Math.round(SR * dur);
	const L = new Float32Array(n);
	const R = new Float32Array(n);
	const fl = svf();
	const fr = svf();
	let crackL = 0, crackR = 0;
	for (let i = 0; i < n; i++) {
		const u = i / n;
		const env = Math.min(1, u / 0.08) * Math.min(1, (1 - u) / 0.25);
		const mod = 0.7 + 0.3 * Math.sin(i / 900) * Math.sin(i / 2300);
		if ((rnd() + 1) / 2 < 0.0016) crackL = 1;
		if ((rnd() + 1) / 2 < 0.0016) crackR = 1;
		crackL *= 0.92;
		crackR *= 0.92;
		L[i] = (fl(rnd(), 6000, 0.6).high * 0.5 * mod + rnd() * crackL * 0.9) * env;
		R[i] = (fr(rnd(), 6000, 0.6).high * 0.5 * mod + rnd() * crackR * 0.9) * env;
	}
	normalize([L, R], 0.7);
	writeWav('sizzle.wav', L, R);
}
{
	// beep beep (AOI alarm)
	const n = Math.round(SR * 0.42);
	const L = new Float32Array(n);
	for (let i = 0; i < n; i++) {
		const t = i / SR;
		const on = (t < 0.13 || (t > 0.19 && t < 0.32)) ? 1 : 0;
		const lt = t < 0.16 ? t : t - 0.19;
		const env = on * Math.min(1, lt / 0.004) * Math.min(1, (0.13 - lt) / 0.01 + 0.0001);
		const s = Math.sin(2 * Math.PI * 1760 * t);
		L[i] = (Math.sign(s) * 0.35 + s * 0.65) * Math.max(0, env);
	}
	normalize([L], 0.75);
	writeWav('beep.wav', L);
}

// ---------- MUSIC ----------
{
	const total = script.scenes.reduce((a, s) => a + s.seconds, 0);
	const bpm = script.bpm ?? 120;
	const beat = 60 / bpm;
	const n = Math.round(SR * total);
	const L = new Float32Array(n);
	const R = new Float32Array(n);
	const add = (t0, fn, len, pan = 0) => {
		const s0 = Math.round(t0 * SR);
		const ln = Math.round(len * SR);
		for (let i = 0; i < ln && s0 + i < n; i++) {
			if (s0 + i < 0) continue;
			const v = fn(i / SR);
			L[s0 + i] += v * (1 - pan) * 0.5 * 2 * 0.5 + v * 0.5;
			R[s0 + i] += v * (1 + pan) * 0.5 * 2 * 0.5 + v * 0.5;
		}
	};
	// scene boundaries (seconds)
	const cuts = [];
	let acc = 0;
	for (const s of script.scenes) {
		cuts.push(acc);
		acc += s.seconds;
	}
	const outroStart = cuts[cuts.length - 1];
	const hookEnd = cuts[1] ?? 2;

	const kick = (t) => Math.sin(2 * Math.PI * (48 * t + (110 / 18) * (1 - Math.exp(-t * 18)))) * Math.exp(-t / 0.22) * 1.0;
	const snareF = svf();
	const snare = (t) => (snareF(rnd(), 1800, 0.8).band * 1.4 + Math.sin(2 * Math.PI * 190 * t) * 0.4) * Math.exp(-t / 0.11) * 0.55;
	const hatF = svf();
	const hat = (t) => hatF(rnd(), 9000, 0.5).high * Math.exp(-t / 0.025) * 0.22;
	// Am - F - C - G (one chord per bar)
	const roots = [55, 43.65, 65.41, 49.0];
	const chords = [
		[220, 261.63, 329.63],
		[174.61, 220, 261.63],
		[261.63, 329.63, 392],
		[196, 246.94, 293.66],
	];
	const beats = Math.floor(total / beat);
	for (let b = 0; b < beats; b++) {
		const t = b * beat;
		const bar = Math.floor(b / 4) % 4;
		const inOutro = t >= outroStart - 1e-6;
		const outroHit = Math.abs(t - (outroStart + 1)) < 1e-6; // "Phần 2" pop
		if (!inOutro || outroHit) add(t, kick, 0.5);
		if (!inOutro && b % 2 === 1) add(t, snare, 0.3);
		if (!inOutro) {
			add(t + beat / 2, hat, 0.08, 0.3);
			if (t >= hookEnd) add(t + beat / 4, hat, 0.05, -0.3), add(t + (3 * beat) / 4, hat, 0.05, -0.3);
		}
		// bass: 8th-note pulses
		const bf = svf();
		for (let k = 0; k < (inOutro ? 1 : 2); k++) {
			const f0 = roots[bar] * (k === 1 && b % 4 === 3 ? 2 : 1);
			const len = inOutro ? beat * 0.95 : beat / 2;
			add(t + (k * beat) / 2, (tt) => {
				const saw = 2 * ((f0 * tt) % 1) - 1;
				return bf(saw, 180 + 900 * Math.exp(-tt / 0.06), 0.4).low * Math.exp(-tt / (inOutro ? 0.6 : 0.18)) * 0.55;
			}, len);
		}
		// arp: 16th plucks on chord tones (from step 1 on)
		if (t >= hookEnd && !inOutro) {
			for (let k = 0; k < 4; k++) {
				const f0 = chords[bar][(b * 4 + k) % 3] * 2;
				add(t + (k * beat) / 4, (tt) => {
					const sq = Math.sign(Math.sin(2 * Math.PI * f0 * tt)) * 0.5 + Math.sin(2 * Math.PI * f0 * tt) * 0.5;
					return sq * Math.exp(-tt / 0.07) * 0.09;
				}, beat / 4, k % 2 ? 0.5 : -0.5);
			}
		}
	}
	// pad under hook + outro (tension)
	const pad = (t0, len, chord, gain) =>
		add(t0, (tt) => {
			const env = Math.min(1, tt / 0.3) * Math.min(1, (len - tt) / 0.4);
			return chord.reduce((a, f) => a + Math.sin(2 * Math.PI * f * tt + Math.sin(tt * 5) * 0.3), 0) * env * gain;
		}, len);
	pad(outroStart, total - outroStart, [220, 261.63, 311.13, 415.3], 0.06); // Am(add b5) unresolved
	pad(0, hookEnd, [110, 220, 329.63], 0.05);
	// impacts on every cut
	const crashF = svf();
	for (const c of cuts.slice(1)) {
		add(c, (tt) => crashF(rnd(), 7000, 0.6).high * Math.exp(-tt / 0.5) * 0.35, 1.2, 0);
		add(c, (tt) => Math.sin(2 * Math.PI * (40 + 60 * Math.exp(-tt * 10)) * tt) * Math.exp(-tt / 0.4) * 0.6, 0.8);
	}
	// fade the last 0.15s to avoid a click
	for (let i = 0; i < SR * 0.15; i++) {
		const g = i / (SR * 0.15);
		L[n - 1 - i] *= g;
		R[n - 1 - i] *= g;
	}
	normalize([L, R], 0.85);
	writeWav('music.wav', L, R);
}
