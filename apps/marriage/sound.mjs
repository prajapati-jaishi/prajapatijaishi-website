// Card sounds made in the browser and the commentator. Everything here is original, so nothing in a stream can be claimed.
import { LINES } from './lines.mjs';
let ctx, fx, talk, noise; const clips = {};
export const vol = { fx: 0.8, comm: 0.9, voice: 1, lang: 'ne' };
export function wakeSound() { // browsers allow sound only after a tap
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ctx = new A(); fx = ctx.createGain(); talk = ctx.createGain(); fx.connect(ctx.destination); talk.connect(ctx.destination); setVol();
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function setVol() { if (ctx) { fx.gain.value = vol.fx; talk.gain.value = vol.comm; } }
// A flick of paper: filtered noise with a fast start. A tap adds a low knock, like a card landing on cloth.
function flick(at, len, freq, gain, q = 0.8) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, at); f.frequency.exponentialRampToValueAtTime(freq * 0.55, at + len); f.Q.value = q; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + len); s.connect(f).connect(g).connect(fx); s.start(at, Math.random() * 0.5, len + 0.02); }
function tone(at, freq, len, gain, type = 'sine', to = freq) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(freq, at); o.frequency.exponentialRampToValueAtTime(to, at + len); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + len); o.connect(g).connect(fx); o.start(at); o.stop(at + len + 0.05); }
const knock = (at, g = 0.35) => { tone(at, 150, 0.09, g, 'sine', 70); flick(at, 0.05, 2600, 0.35); };
const SOUNDS = {
  shuffle(t) { for (let r = 0; r < 2; r++) { const s = t + r * 0.55; for (let i = 0; i < 26; i++) flick(s + i * 0.015 + Math.random() * 0.006, 0.022, 3200 + Math.random() * 1800, 0.13 + i * 0.006, 1.2); knock(s + 0.46, 0.25); } },
  deal(t) { flick(t, 0.07, 3600 + Math.random() * 900, 0.3); }, draw(t) { flick(t, 0.13, 2500, 0.32, 0.6); }, place(t) { flick(t, 0.06, 3000, 0.28); knock(t + 0.05); }, pick(t) { flick(t, 0.035, 4200, 0.16); },
  turn(t) { tone(t, 660, 0.16, 0.14); tone(t + 0.11, 880, 0.26, 0.14); }, tick(t) { tone(t, 1150, 0.05, 0.12, 'square'); }, no(t) { tone(t, 210, 0.16, 0.16, 'triangle', 150); },
  open(t) { [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.08, f, 0.5, 0.12, 'triangle')); for (let i = 0; i < 9; i++) tone(t + 0.3 + i * 0.05, 2100 + Math.random() * 1700, 0.22, 0.035); },
  pop(t) { tone(t, 420, 0.1, 0.16, 'sine', 900); }, chat(t) { tone(t, 780, 0.09, 0.09); },
  win(t) { [[523, 0], [659, 0.13], [784, 0.26], [1047, 0.4], [784, 0.58], [1047, 0.7]].forEach(([f, d]) => { tone(t + d, f, 0.4, 0.13, 'triangle'); tone(t + d, f / 2, 0.4, 0.09, 'sawtooth'); }); for (let i = 0; i < 40; i++) flick(t + 0.7 + Math.random() * 1.6, 0.03, 1500 + Math.random() * 1600, 0.12, 1.5); },
  madal(t) { [0, 0.18, 0.36, 0.45, 0.63, 0.81, 0.9, 1.08].forEach((d, i) => { tone(t + d, i % 3 ? 240 : 110, 0.16, 0.34, 'sine', i % 3 ? 190 : 62); flick(t + d, 0.03, i % 3 ? 1900 : 700, 0.2); }); }
};
export function sound(name, delay = 0) { if (ctx && ctx.state === 'running' && vol.fx > 0) SOUNDS[name](ctx.currentTime + 0.01 + delay); }

let busyUntil = 0;
// Says one line for an event. Returns the words, for the caption, or '' when it stays quiet.
export function comment(event, always = false) {
  const list = LINES[event]; if (!list || vol.lang === 'off') return '';
  const now = Date.now(); if (now < busyUntil && !always) return '';
  const i = Math.floor(Math.random() * list.length), [ne, hi, en] = list[i], text = { ne, hi, en }[vol.lang]; busyUntil = now + 4200;
  if (vol.comm > 0) { if (vol.lang === 'ne') clip(event + i); else speak(text, vol.lang === 'hi' ? 'hi' : 'en'); }
  return text;
}
async function clip(name) {
  if (!ctx) return; const mine = clip.now = {};
  try { clips[name] ||= fetch(new URL(`audio/ne/${name}.mp3`, import.meta.url)).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)); const buf = await clips[name]; if (clip.now !== mine) return; clip.src?.stop(); clip.src = ctx.createBufferSource(); clip.src.buffer = buf; clip.src.connect(talk); clip.src.start(); } catch { delete clips[name]; }
}
function speak(text, l) {
  const S = window.speechSynthesis; if (!S) return; const voices = S.getVoices().filter(v => v.lang.toLowerCase().startsWith(l)); if (l === 'hi' && !voices.length) return; // no Hindi voice on this device: the caption still shows
  S.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = l === 'hi' ? 'hi-IN' : 'en-IN'; u.voice = voices.find(v => /IN$/i.test(v.lang)) || voices[0] || null; u.volume = vol.comm; u.rate = 1.05; S.speak(u);
}
