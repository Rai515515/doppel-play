// Tiny WebAudio synth for sound effects (no audio files needed).
let ctx = null, master = null, noiseBuf = null;
let muted = false;
let sfxOn = true, musicOn = true, musicGain = null, sfxGain = null, musicTimer = null;
let sfxVol = 1, musicVol = 1, scene = 'menu', duckGain = null;
const MUSIC_BASE = 0.32;
const sfxLevel = () => (sfxOn ? sfxVol : 0), musicLevel = () => (musicOn ? MUSIC_BASE * musicVol : 0);

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    // a limiter on the way out: a pile of explosions gets quieter instead of crackling
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -10; limit.knee.value = 8; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.2;
    limit.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(limit);
    sfxGain = ctx.createGain(); sfxGain.gain.value = sfxLevel(); sfxGain.connect(master);
    duckGain = ctx.createGain(); duckGain.connect(master);
    musicGain = ctx.createGain(); musicGain.gain.value = musicLevel(); musicGain.connect(duckGain);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  if (musicOn) startMusic();
}
// an app or tab in the background must be silent, and must not burn battery making music
export function setBackground(hidden) {
  if (!ctx) return;
  if (hidden) { clearInterval(musicTimer); musicTimer = null; ctx.suspend().catch(() => {}); }
  else { ctx.resume().catch(() => {}); if (musicOn) startMusic(); }
}
export function setSfx(on) { sfxOn = on; if (sfxGain) sfxGain.gain.value = sfxLevel(); }
export function setMusic(on) {
  musicOn = on;
  if (musicGain) musicGain.gain.setTargetAtTime(musicLevel(), ctx.currentTime, 0.2);
  if (on && ctx) startMusic();
}
const unit = (v) => (Number.isFinite(+v) ? Math.max(0, Math.min(1, +v)) : 1);
export function setVolumes(s, m) {
  sfxVol = unit(s); musicVol = unit(m);
  if (sfxGain) sfxGain.gain.value = sfxLevel();
  if (musicGain) musicGain.gain.setTargetAtTime(musicLevel(), ctx.currentTime, 0.05);
}
export const volumes = () => ({ sfx: sfxLevel(), music: musicLevel() });
// 'menu' is a slow airy bed; an arena id plays that arena's battle loop
export function setMusicScene(id) { scene = SONGS[id] ? id : 'menu'; }
export const musicScene = () => scene;
// dip the music under a big moment (KO, Super, victory)
export function duck(sec = 0.7, depth = 0.35) {
  if (!ctx || !duckGain) return;
  const t = ctx.currentTime;
  duckGain.gain.cancelScheduledValues(t);
  duckGain.gain.setTargetAtTime(depth, t, 0.03);
  duckGain.gain.setTargetAtTime(1, t + sec, 0.25);
}

// ---- background music: synth bass + arpeggio, scheduled ahead in small chunks ----
const SONGS = { // tempo + four chords (MIDI notes) per scene
  menu:       { bpm: 84,  chords: [[45, 57, 60, 64], [48, 55, 60, 64], [41, 53, 57, 60], [43, 55, 59, 62]] },
  classic:    { bpm: 112, chords: [[45, 57, 60, 64], [41, 53, 57, 60], [43, 55, 59, 62], [40, 52, 55, 59]] },
  foundry:    { bpm: 100, chords: [[38, 50, 53, 57], [38, 50, 53, 58], [36, 48, 52, 55], [37, 49, 52, 56]] },
  crossroads: { bpm: 124, chords: [[47, 59, 62, 66], [43, 55, 59, 62], [45, 57, 61, 64], [42, 54, 57, 61]] },
  frost:      { bpm: 96,  chords: [[40, 59, 64, 67], [45, 57, 60, 64], [36, 55, 60, 64], [47, 54, 59, 62]] },
  reactor:    { bpm: 132, chords: [[36, 48, 51, 55], [37, 49, 53, 56], [36, 48, 51, 55], [34, 46, 50, 53]] },
  jungle:     { bpm: 108, chords: [[43, 55, 58, 62], [41, 53, 57, 60], [46, 53, 58, 62], [38, 50, 57, 60]] },
  docks:      { bpm: 92,  chords: [[42, 54, 57, 61], [38, 50, 54, 57], [45, 52, 57, 61], [40, 52, 56, 59]] },
  citadel:    { bpm: 128, chords: [[48, 60, 64, 67], [45, 57, 60, 64], [41, 53, 57, 60], [43, 55, 59, 62]] },
};
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
let nextT = 0, stepN = 0;
function voice(type, f, t, dur, vol, cutoff) {
  const o = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
  o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = cutoff;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(fl); fl.connect(g); g.connect(musicGain); o.start(t); o.stop(t + dur + 0.05);
}
function schedule(until) {
  if (!ctx || !musicOn) return;
  while (nextT < (until ?? ctx.currentTime + 0.25)) {
    const song = SONGS[scene], STEP = 60 / song.bpm / 4; // 16th notes
    const bar = Math.floor(stepN / 16) % 4, s16 = stepN % 16, ch = song.chords[bar];
    const calm = scene === 'menu', phrase = Math.floor(stepN / 64) % 4; // variation every four bars, so it doesn't grate
    if (calm) {
      if (s16 === 0) for (const note of ch.slice(1)) voice('triangle', hz(note), nextT, STEP * 15, 0.05, 1400); // pad
      if (s16 % 4 === 2 && phrase % 2) voice('sine', hz(ch[1 + (s16 >> 2) % 3] + 12), nextT, STEP * 3, 0.05, 3000);
    } else {
      if (s16 % 4 === 0 || s16 === 14) voice('sawtooth', hz(ch[0] - 12), nextT, STEP * 3, 0.22, scene === 'foundry' ? 260 : 380); // bass
      const arp = (phrase === 3 ? [3, 2, 1, 2] : [1, 2, 3, 2])[s16 % 4];
      if (phrase !== 2 || s16 % 2 === 0) voice('square', hz(ch[arp] + 12), nextT, STEP * 0.9, 0.04, 2200 + 900 * Math.sin(stepN / 9)); // arpeggio
      if (s16 % 8 === 4) { const n = ctx.createBufferSource(); n.buffer = noiseBuf; const g = ctx.createGain(); g.gain.setValueAtTime(0.05, nextT); g.gain.exponentialRampToValueAtTime(0.001, nextT + 0.08); n.connect(g); g.connect(musicGain); n.start(nextT); n.stop(nextT + 0.1); }
    }
    nextT += STEP; stepN++;
  }
}
function startMusic() {
  if (musicTimer || !ctx) return;
  nextT = ctx.currentTime + 0.1;
  musicTimer = setInterval(() => schedule(), 90);
}
export const musicPlaying = () => !!musicTimer && musicOn;
export const isSfxOn = () => sfxOn;

// Test hook: render one real SFX recipe through an OfflineAudioContext so its PCM can be
// inspected. The live module state is swapped for the duration and restored afterwards.
export async function renderSfxOffline(name = 'click', seconds = 0.6, args = [], keep = false) {
  const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!AC || typeof sfx[name] !== 'function') return null;
  const rate = 44100, off = new AC(1, Math.ceil(rate * seconds), rate);
  const dest = off.createGain(); dest.gain.value = 1; dest.connect(off.destination);
  const buf = off.createBuffer(1, Math.ceil(rate * 0.5), rate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const saved = { ctx, master, noiseBuf, sfxGain, musicGain, duckGain, last, muted, sfxOn, musicOn };
  try {
    ctx = off; noiseBuf = buf; sfxGain = dest; musicGain = dest; duckGain = null; last = {};
    muted = false; sfxOn = true; musicOn = false;
    sfx[name](...args);
    const rendered = await off.startRendering();
    const pcm = rendered.getChannelData(0);
    let peak = 0, sum = 0;
    for (let i = 0; i < pcm.length; i++) { const v = Math.abs(pcm[i]); if (v > peak) peak = v; sum += v * v; }
    return { name, seconds, samples: pcm.length, peak, rms: Math.sqrt(sum / pcm.length), pcm: keep ? Array.from(pcm) : undefined };
  } finally {
    ctx = saved.ctx; master = saved.master; noiseBuf = saved.noiseBuf;
    sfxGain = saved.sfxGain; musicGain = saved.musicGain; duckGain = saved.duckGain; last = saved.last;
    muted = saved.muted; sfxOn = saved.sfxOn; musicOn = saved.musicOn;
  }
}
// Test hook: the same for a stretch of one scene's music.
export async function renderMusicOffline(id = 'menu', seconds = 8) {
  const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!AC || !SONGS[id]) return null;
  const rate = 44100, off = new AC(1, Math.ceil(rate * seconds), rate);
  const dest = off.createGain(); dest.gain.value = MUSIC_BASE; dest.connect(off.destination);
  const buf = off.createBuffer(1, Math.ceil(rate * 0.5), rate), data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const saved = { ctx, noiseBuf, musicGain, musicOn, scene, nextT, stepN };
  try {
    ctx = off; noiseBuf = buf; musicGain = dest; musicOn = true; scene = id; nextT = 0; stepN = 0;
    schedule(seconds);
    const pcm = (await off.startRendering()).getChannelData(0);
    let peak = 0, sum = 0;
    for (let i = 0; i < pcm.length; i++) { const v = Math.abs(pcm[i]); if (v > peak) peak = v; sum += v * v; }
    return { name: id, seconds, peak, rms: Math.sqrt(sum / pcm.length), pcm: Array.from(pcm) };
  } finally {
    ({ ctx, noiseBuf, musicGain, musicOn, scene, nextT, stepN } = saved);
  }
}
export const setMuted = (m) => { muted = m; if (master) master.gain.value = m ? 0 : 0.5; };
export const isMuted = () => muted;

function tone(type, f0, f1, dur, vol = 0.3, delay = 0) {
  if (!ctx || muted || !sfxOn) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(sfxGain); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.3, freq = 1200, q = 1, delay = 0) {
  if (!ctx || muted || !sfxOn) return;
  const t = ctx.currentTime + delay;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfxGain); s.start(t); s.stop(t + dur + 0.02);
}

let last = {};
const throttle = (k, ms) => { const n = performance.now(); if (last[k] && n - last[k] < ms) return true; last[k] = n; return false; };

export const sfx = {
  shoot(kind, brawler, trait) {
    if (throttle('shoot' + (brawler || kind), 40)) return;
    // a sidegrade adds its own note on top of the fighter's voice, so it is audibly a different weapon
    const note = trait && { pierce: [1900, 700], bounce: [700, 1500], splash: [150, 70], slow: [2200, 1400], leech: [300, 520], mend: [900, 1350], knock: [200, 80], ramp: [500, 1100], jumps: [1700, 900] }[Object.keys(trait)[0]];
    if (note) tone('triangle', note[0], note[1], 0.09, 0.09);
    if (brawler === 'volt') { tone('square', 1300, 200, 0.12, 0.13); noise(0.08, 0.18, 6000, 2); }
    else if (brawler === 'medic') { tone('sine', 620, 940, 0.11, 0.2); }
    else if (brawler === 'phantom') { noise(0.09, 0.3, 3800, 1.5); tone('triangle', 900, 250, 0.08, 0.13); }
    else if (brawler === 'engineer') { tone('square', 420, 200, 0.06, 0.12); noise(0.05, 0.2, 1200, 2); }
    else if (brawler === 'turret') { tone('square', 880, 500, 0.04, 0.06); }
    else if (brawler === 'trapper') { tone('triangle', 260, 90, 0.1, 0.2); noise(0.04, 0.16, 3200, 3); }
    else if (brawler === 'elementalist') { tone('sine', 240, 520, 0.2, 0.18); noise(0.18, 0.14, 700, 0.7); }
    else if (kind === 'single') { tone('sawtooth', 900, 120, 0.18, 0.18); noise(0.12, 0.25, 3000, 0.7); }
    else if (kind === 'shotgun') { noise(0.2, 0.45, 900, 0.6); tone('square', 200, 60, 0.15, 0.15); }
    else { tone('square', 700, 300, 0.07, 0.1); noise(0.05, 0.15, 2500, 1); }
  },
  hit() { if (throttle('hit', 30)) return; tone('triangle', 520, 180, 0.08, 0.25); noise(0.05, 0.2, 1800, 2); },
  hurt() { if (throttle('hurt', 60)) return; tone('square', 220, 90, 0.12, 0.18); },
  wall() { if (throttle('wall', 50)) return; noise(0.04, 0.08, 4000, 3); },
  superReady() { tone('sine', 660, 990, 0.12, 0.2); tone('sine', 990, 1320, 0.14, 0.2, 0.1); },
  superFire(brawler) { // each Super announces itself
    duck(0.5, 0.45);
    if (brawler === 'lancer') { tone('sawtooth', 300, 2400, 0.18, 0.16); tone('square', 1800, 200, 0.4, 0.14, 0.18); }
    else if (brawler === 'brute') { noise(0.35, 0.4, 250, 0.6); tone('square', 90, 220, 0.3, 0.22); }
    else if (brawler === 'volt') { for (let i = 0; i < 5; i++) tone('square', 1500 - i * 180, 300, 0.06, 0.12, i * 0.045); noise(0.3, 0.2, 5000, 2); }
    else if (brawler === 'phantom') { tone('sine', 1600, 120, 0.3, 0.22); noise(0.25, 0.15, 2600, 3); }
    else if (brawler === 'medic') { [523, 784, 1046].forEach((f, i) => tone('sine', f, f, 0.45, 0.16, i * 0.06)); }
    else if (brawler === 'guardian') { tone('square', 70, 45, 0.6, 0.3); noise(0.4, 0.35, 180, 0.6); }
    else if (brawler === 'duelist') { [900, 1200, 1600].forEach((f, i) => tone('triangle', f, f * 1.4, 0.09, 0.16, i * 0.08)); }
    else if (brawler === 'engineer') { [220, 330, 440, 660].forEach((f, i) => tone('square', f, f, 0.1, 0.13, i * 0.07)); }
    else if (brawler === 'berserker') { tone('sawtooth', 80, 240, 0.5, 0.28); noise(0.5, 0.25, 420, 0.8); }
    else if (brawler === 'trapper') { tone('square', 500, 250, 0.08, 0.14); noise(0.18, 0.2, 2400, 2, 0.06); }
    else if (brawler === 'elementalist') { tone('sine', 300, 1500, 0.5, 0.2); noise(0.5, 0.25, 900, 0.5, 0.1); }
    else { tone('sawtooth', 200, 900, 0.25, 0.2); noise(0.25, 0.25, 600, 0.5); }
  },
  step(heavy) { if (throttle('step', heavy ? 230 : 200)) return; noise(0.06, heavy ? 0.22 : 0.12, heavy ? 220 : 900, 1.2); },
  healTick() { if (throttle('heal', 900)) return; tone('sine', 880, 1180, 0.18, 0.05); },
  trap() { if (throttle('trap', 200)) return; tone('square', 1200, 600, 0.09, 0.09); noise(0.12, 0.14, 3500, 2); },
  explode() { noise(0.5, 0.6, 300, 0.4); tone('sine', 120, 40, 0.5, 0.45); },
  ko() { duck(0.9, 0.2); tone('sine', 200, 40, 0.7, 0.5); noise(0.4, 0.4, 500, 0.5); tone('square', 880, 440, 0.3, 0.12, 0.05); },
  deployWhoosh() { noise(0.35, 0.3, 1800, 0.8); tone('sine', 1400, 300, 0.35, 0.12); },
  deployLand() { tone('sine', 160, 50, 0.3, 0.45); noise(0.2, 0.35, 400, 0.6); tone('triangle', 660, 990, 0.12, 0.15, 0.05); },
  capture() { [784, 988, 1175, 1568].forEach((f, i) => tone('triangle', f, f, 0.22, 0.22, i * 0.08)); tone('sine', 392, 392, 0.9, 0.2, 0.35); tone('sine', 494, 494, 0.9, 0.16, 0.35); noise(0.6, 0.12, 6000, 1, 0.3); },
  swing(heavy) { if (throttle('swing', 60)) return; noise(heavy ? 0.18 : 0.11, heavy ? 0.34 : 0.24, heavy ? 700 : 1700, 0.9); tone('triangle', heavy ? 260 : 420, heavy ? 70 : 160, 0.1, 0.1); },
  block() { if (throttle('block', 60)) return; tone('square', 1900, 1400, 0.07, 0.16); tone('triangle', 2600, 2600, 0.12, 0.1, 0.01); noise(0.05, 0.18, 5200, 4); },
  boss() { duck(1.2, 0.25); tone('sawtooth', 110, 55, 0.9, 0.3); tone('sawtooth', 164, 82, 0.9, 0.2, 0.05); noise(0.6, 0.2, 260, 0.7); },
  reward() { [659, 880, 1108].forEach((f, i) => tone('sine', f, f, 0.18, 0.18, i * 0.07)); },
  skill(kind) { // every signature skill has its own voice
    if (throttle('skill' + kind, 80)) return;
    const V = {
      roll: () => noise(0.18, 0.28, 1400, 0.8), vault: () => { noise(0.16, 0.22, 2200, 1); tone('sine', 400, 900, 0.15, 0.14); },
      shadow: () => { tone('sine', 1400, 300, 0.2, 0.18); noise(0.14, 0.14, 3000, 3); }, brace: () => { tone('square', 140, 90, 0.22, 0.2); noise(0.1, 0.2, 500, 1); },
      aegis: () => { tone('triangle', 330, 660, 0.3, 0.2); tone('sine', 660, 660, 0.4, 0.1, 0.05); }, parry: () => tone('square', 1500, 2400, 0.08, 0.14),
      pulse: () => { for (let i = 0; i < 4; i++) tone('square', 900 - i * 150, 200, 0.07, 0.12, i * 0.03); }, frost: () => { tone('sine', 2000, 600, 0.35, 0.16); noise(0.35, 0.18, 6000, 1.5); },
      patch: () => { tone('sine', 700, 1050, 0.2, 0.2); tone('sine', 1050, 1400, 0.2, 0.14, 0.08); }, turret: () => { tone('square', 300, 600, 0.09, 0.16); tone('square', 600, 900, 0.09, 0.14, 0.09); },
      bloodrush: () => { tone('sawtooth', 90, 260, 0.35, 0.24); noise(0.2, 0.2, 700, 1); }, snare: () => { tone('square', 800, 400, 0.05, 0.1); noise(0.06, 0.12, 2800, 3); },
    };
    (V[kind] || V.roll)();
  },
  card() { tone('sine', 500, 700, 0.06, 0.15); },
  click() { tone('sine', 800, 1200, 0.05, 0.15); },
  countdown(final) { tone('sine', final ? 1040 : 520, final ? 1040 : 520, final ? 0.35 : 0.12, 0.25); },
  win() { duck(1.4, 0.15); [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.2, 0.25, i * 0.11)); },
  lose() { duck(1.4, 0.15); [392, 330, 262].forEach((f, i) => tone('triangle', f, f * 0.97, 0.28, 0.25, i * 0.16)); },
};
