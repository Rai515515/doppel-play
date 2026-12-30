// App shell: menus, HUD, progression, share links.
import { BRAWLERS, BRAWLER_IDS, MAX_LEVEL, upgradeCost, loadProfile, saveProfile, isUnlocked, ARENAS, TRAP, exportSave, importSave, equippedWeapon, equippedGear, SAVE_KEY } from './data.js';
import { cloneReport, matchLesson, feedbackSummary } from './insight.js';
import { PRESETS, ladderDifficulty, cloneStyle, pushHistory, encodeClone, decodeClone } from './clone.js';
import { ArenaScene } from './game.js';
import { makeTextures } from './textures.js';
import { TIERS, resolveTier } from './fx.js';
import { Controls, DEFAULT_KEYS } from './input.js';
import { createUI } from './ui.js';
import { settleMatch, RANKED } from './settle.js';
import { atDifficulty } from './difficulty.js';
import { starsHTML } from './ui.js';
import { unlockAudio, sfx, setMuted, isMuted, setSfx, setMusic, musicPlaying, isSfxOn, renderSfxOffline, renderMusicOffline, setVolumes, setMusicScene, volumes, musicScene, setBackground } from './audio.js';
import { POOL, FOUNDERS, ROOKIES, traitsOf, costOf, allCards, selfCard, friendCard, capture, scaleSkill, MAX_CARD_LEVEL, rarityOf, DECK_SIZE } from './cards.js';
import { ROAD, SKINS, POST_ROAD, rewardText, claimRoad, ensureQuests, progressQuests, questDef, equippedSkin, skinById, masteryRank, playerLevel, claimLevels, checkAchievements, FRAMES } from './progress.js';

const $ = (s) => document.querySelector(s);
const profile = loadProfile();
const SETTINGS_DEFAULT = { stick: 'M', sens: 1, lefty: false, sound: true, music: true, glow: true, combatCam: true, shake: true,
  quality: 'auto', contrast: false, motion: matchMedia('(prefers-reduced-motion: reduce)').matches, sfxVol: 1, musicVol: 1, masterVol: 1 };
profile.settings = { ...SETTINGS_DEFAULT, ...(profile.settings || {}) };
window.__doppel = { profile };
// test hook: ?safe=47,34 fakes an iPhone notch / home-bar inset so screenshots can check the spacing
{ const m = location.search.match(/[?&]safe=(\d+),(\d+)/); if (m) { const r = document.documentElement.style; r.setProperty('--sat', m[1] + 'px'); r.setProperty('--sab', m[2] + 'px'); } }

// ---------- Phaser ----------
// quality tier: chosen in Settings, or guessed from the device and lowered if frames drop
let autoDropped = null; // session-only: what the frame-rate governor settled on
const activeTier = () => (profile.settings.quality === 'auto' && autoDropped) || resolveTier(profile.settings.quality, navigator);
const tierDpr = () => Math.min(window.devicePixelRatio || 1, TIERS[activeTier()].dprMax);
let DPR = tierDpr();
const ART_BRAWLERS = BRAWLER_IDS;
class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }
  preload() {
    for (const id of ART_BRAWLERS) this.load.image('br_' + id, `assets/br_${id}.png`);
    for (const t of ['tile_floor', 'tile_wall', 'tile_bush', 'tile_spawn']) this.load.image(t, `assets/${t}.png`);
    this.load.on('loaderror', (f) => { window.__doppel.missing = (window.__doppel.missing || []).concat(f.key); console.error('missing asset ' + f.key); });
  }
  create() {
    makeTextures(this);
    this.registry.set('dpr', DPR);
    portraits = {};
    for (const id of ART_BRAWLERS) portraits[id] = `assets/por_${id}.png`;
    // menu art (card frames, portraits, icons) is fetched and decoded before the menus appear, so nothing pops in late
    const menuArt = ['bg_home.jpg', 'logo.png', 'ic_coin.png', 'ic_gear.png', 'ic_lock.png', 'ic_quest.png', 'ic_trophy.png',
      ...['common', 'rare', 'epic', 'legendary'].map((r) => `frame_${r}.png`), ...ART_BRAWLERS.map((id) => `por_${id}.png`)];
    const keep = window.__doppel.menuArt = menuArt.map((f) => { const im = new Image(); im.src = 'assets/' + f; return im; });
    const all = Promise.all(keep.map((im) => im.decode().catch(() => console.error('missing asset ' + im.src))));
    Promise.race([all, new Promise((r) => setTimeout(r, 6000))]).then(() => { window.__doppel.artReady = keep.every((im) => im.complete && im.naturalWidth > 0); ready(); });
  }
}
let portraits = {};
const game = new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', backgroundColor: '#1d1f30',
  width: innerWidth * DPR, height: innerHeight * DPR,
  scale: { mode: Phaser.Scale.NONE, zoom: 1 / DPR },
  render: { antialias: true, powerPreference: 'high-performance' },
  fps: { target: 60 },
  scene: [BootScene, ArenaScene],
});
window.__doppel.game = game;
function fit() { game.scale.resize(innerWidth * DPR, innerHeight * DPR); }
function applyResolution() {
  const next = tierDpr();
  if (next === DPR) return;
  DPR = next;
  game.registry.set('dpr', DPR); game.scale.setZoom(1 / DPR); fit();
}
window.addEventListener('resize', () => setTimeout(fit, 50));
window.addEventListener('orientationchange', () => setTimeout(fit, 250));

// ---------- HUD ----------
const MODE_GOAL = { duel: 'FIRST TO 3', duo: 'FIRST TO 5', survival: 'SURVIVE', core: 'HOLD CORE', tutorial: 'TUTORIAL', wipe: 'CLEAR THEM', holdout: 'STAY ALIVE', practice: 'TRAINING' };
const pips = (n, on) => [...Array(n).keys()].map((i) => `<i class="${i < on ? 'on' : ''}"></i>`).join('');
const hud = {
  // playfield between the top bar and the card tray, in css px (the camera keeps me 35% up from the tray)
  view() { const t = $('.hudtop').getBoundingClientRect(), b = $('#tray').getBoundingClientRect(); return { top: t.bottom, bottom: b.top }; },
  setMode(sc) {
    this._cc = null; this.mode = sc.mode; this.ko = sc.koToWin;
    $('#goal').textContent = sc.mode === 'duel' || sc.mode === 'duo' ? `FIRST TO ${sc.koToWin}` : MODE_GOAL[sc.mode] || '';
    const usePips = sc.mode === 'duel' || sc.mode === 'duo' || sc.mode === 'tutorial';
    for (const side of ['blue', 'red']) $('.side.' + side).classList.toggle('haspips', usePips);
    $('#tr-blue').innerHTML = `<img src="assets/ic_trophy.png" alt=""> ${profile.trophies}`;
    // The opponent is a clone, not a ladder account, so show its real power level
    // instead of inventing a trophy count for it.
    $('#tr-red').innerHTML = sc.mode === 'survival' ? '' : `<span class="pw">Power ${sc.enemy.level || 1}</span>`;
    if (sc.mode === 'survival') { $('#nm-blue').textContent = 'Waves cleared'; $('#nm-red').textContent = 'Lives'; this.score([0, sc.lives]); }
    if (sc.mode === 'core') { $('#nm-blue').textContent = sc.player.name + ' · core'; $('#nm-red').textContent = sc.enemy.name + ' · core'; }
    if (sc.mode === 'duo') { $('#nm-blue').textContent = sc.player.name + ' + clone'; $('#nm-red').textContent = sc.enemy.name + ' + clone'; }
    this.score(sc.mode === 'survival' ? [0, sc.lives] : [0, 0]);
  },
  setNames(a, b) { this.respawn(null); $('#banner').className = ''; $('#nm-blue').textContent = a; $('#nm-red').textContent = b; $('#sc-blue').textContent = 0; $('#sc-red').textContent = 0; },
  banner(text, cls) {
    const el = $('#banner'); el.className = ''; void el.offsetWidth; el.textContent = text; el.className = 'show ' + (cls || '');
  },
  score(s) {
    $('#sc-blue').textContent = s[0]; $('#sc-red').textContent = s[1];
    const usePips = this.mode === 'duel' || this.mode === 'duo' || this.mode === 'tutorial';
    $('#pips-blue').innerHTML = usePips ? pips(this.ko || 3, s[0]) : '';
    $('#pips-red').innerHTML = usePips ? pips(this.ko || 3, s[1]) : '';
  },
  respawn(t) { const el = $('#respawn'); if (t == null) el.classList.add('hidden'); else { el.classList.remove('hidden'); el.textContent = `Respawning in ${Math.ceil(t)}…`; } },
  hurt() { const v = $('#vignette'); v.classList.add('on'); clearTimeout(this._v); this._v = setTimeout(() => v.classList.remove('on'), 60); },
  superFlash() { buzz(30); },
  superUsed() {},
  toast(m) { toast(m); },
  // the card tray: NEXT card + 4 cards in hand
  skillUsed() { this._k = -1; },
  setHand(sc) {
    const box = $('#hand'); box.innerHTML = '';
    const nx = sc.queue[0][0];
    const html = (c) => `<div class="cost outline">${c.cost}</div><img src="${portraits[c.brawler]}" alt=""><div class="cn outline">${esc(c.short || c.name)}</div><div class="lvstrip">${c.owner === 'self' ? 'You' : 'Lv ' + (c.level || 1)}</div>`;
    if (nx) { const el = document.createElement('div'); el.className = 'hcard next b-' + nx.brawler + ' r-' + rarityOf(nx); el.innerHTML = html(nx); box.appendChild(el); }
    sc.hands[0].forEach((c, i) => {
      const el = document.createElement('div');
      el.className = 'hcard b-' + c.brawler + ' r-' + rarityOf(c); el.dataset.slot = i; el.dataset.cost = c.cost;
      el.innerHTML = html(c);
      box.appendChild(el);
    });
    this._e = -1;
  },
  tick(sc) {
    if (tut) tutTick(sc);
    this.offscreen(sc);
    const e = sc.energy[0];
    $('#energy-fill').style.transform = `scaleX(${e / 10})`;
    const ei = Math.floor(e);
    if (ei !== this._e) {
      this._e = ei; $('#energy-num').textContent = ei;
      for (const el of document.querySelectorAll('.hcard[data-slot]')) el.classList.toggle('poor', +el.dataset.cost > e);
    }
    const t = Math.max(0, Math.ceil(sc.clock));
    let s = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    if (sc.mode === 'survival') s = `Wave ${Math.max(1, sc.wave)}`;
    if (sc.mode === 'core') { const c = sc.control.map(Math.floor); if (c.join() !== this._cc) { this._cc = c.join(); $('#sc-blue').textContent = c[0] + '%'; $('#sc-red').textContent = c[1] + '%'; } }
    if (sc.mode === 'practice') s = '∞';
    if (sc.mode === 'wipe' || sc.mode === 'holdout') { const left = Math.max(0, sc.lives - sc.pstats.downs); if (left !== this._lv || sc !== this._lvs) { this._lv = left; this._lvs = sc; $('#goal').textContent = `LIVES ${left}`; } }
    if (s !== this._t) { this._t = s; const el = $('#timer'); el.textContent = s; el.classList.toggle('low', t <= 15 && sc.mode !== 'survival'); }
    const c = Math.round(sc.player.superCharge * 100);
    if (c !== this._c) { this._c = c; const b = $('#superbtn'); b.style.setProperty('--c', c); b.classList.toggle('ready', c >= 100); }
    const S = sc.player.def.skill, k = Math.round(100 * (1 - sc.player.skillCd / S.cd));
    if (k !== this._k || S.name !== this._kn) { this._k = k; this._kn = S.name; const b = $('#skillbtn'); b.style.setProperty('--c', k); b.classList.toggle('ready', k >= 100); b.setAttribute('aria-label', 'Skill: ' + S.name); $('#skill-name').textContent = S.name.split(' ').pop().toUpperCase(); }
  },
  // Arrows at the edge of the playfield for enemies that are off screen. Without
  // these, a sniper sitting above the camera is invisible and feels unfair.
  offscreen(sc) {
    const box = $('#offscreen');
    if (!sc || sc.done || sc.state === 'over' || !sc.worldToScreen) { if (box.dataset.n) { box.innerHTML = ''; box.dataset.n = '0'; } return; }
    const foes = sc.fighters.filter((f) => f.team !== 0 && f.alive && f.kind !== 'decoy');
    if (foes.length !== +(box.dataset.n || 0)) {
      box.innerHTML = foes.map((f, i) => `<i class="off-enemy" data-i="${i}" aria-hidden="true">▲</i>`).join('');
      box.dataset.n = foes.length;
    }
    if (!foes.length) return;
    const host = $('#game').getBoundingClientRect(), v = this.view();
    const m = 20, L = host.left + m, R = host.right - m, T = Math.max(v.top, host.top) + m, B = Math.min(v.bottom, host.bottom) - m;
    const cx = (L + R) / 2, cy = (T + B) / 2;
    foes.forEach((f, i) => {
      const el = box.children[i]; if (!el) return;
      const p = sc.worldToScreen(f);
      if (p.x >= L && p.x <= R && p.y >= T && p.y <= B) { el.style.display = 'none'; return; }
      const dx = p.x - cx, dy = p.y - cy;
      const k = Math.min((R - L) / 2 / Math.max(Math.abs(dx), 1), (B - T) / 2 / Math.max(Math.abs(dy), 1));
      el.style.display = 'grid';
      el.style.left = (cx + dx * k) + 'px';
      el.style.top = (cy + dy * k) + 'px';
      el.style.transform = `translate(-50%,-50%) rotate(${Math.atan2(dy, dx) + Math.PI / 2}rad)`;
      el.classList.toggle('far', Math.hypot(f.x - sc.player.x, f.y - sc.player.y) > 700);
    });
  },
};
const buzz = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) { /* */ } };
const controls = new Controls($('#controls'), $('#superbtn'), $('#skillbtn'));
window.addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');

// ---------- screens ----------
const TAB_OF = { home: 'home', select: 'select', skins: 'skins', deck: 'deck', collection: 'deck', quests: 'quests', road: 'quests' };
function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id);
  $('#hud').classList.toggle('hidden', id !== 'hud');
  if (id !== 'hud') setMusicScene('menu');
  $('#menus').classList.toggle('hidden', id === 'hud');
  $('#menus').classList.toggle('tabbed', !!TAB_OF[id]);
  if (id !== 'hud') $('#pausemenu').classList.add('hidden');
  for (const t of document.querySelectorAll('#tabs .tab')) t.classList.toggle('on', t.dataset.tab === TAB_OF[id]);
  if (TAB_OF[id]) renderTop();
}
// top bar: level badge, name, trophies, coins, shards (+ opens Quests, where both are earned)
function renderTop() {
  $('#h-level').textContent = playerLevel(profile.xp).level;
  $('#t-lvl').style.boxShadow = profile.frame ? `0 0 0 3px ${FRAMES[profile.frame].css}` : '';
  $('#h-name').textContent = profile.name || 'Player';
  $('#h-trophies').textContent = profile.trophies; $('#h-coins').textContent = profile.coins; $('#h-shards').textContent = profile.shards || 0;
  const q = ensureQuests(profile); $('#h-qdot').textContent = q.list.filter((x) => !x.done).length || '';
}
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 2400); }
let restoring = false; // an imported save is on disk and the page is reloading: don't write over it
let saveWarned = false;
const save = () => {
  if (restoring || saveProfile(profile) || saveWarned) return;
  saveWarned = true; toast('Progress could not be saved: storage is full or blocked');
};
// The game is open in another tab and it saved: take its profile, or our next save would undo it.
function adoptSave(e) {
  if (e.key !== SAVE_KEY || !e.newValue || restoring) return;
  const next = loadProfile();
  next.settings = { ...SETTINGS_DEFAULT, ...(next.settings || {}) };
  for (const k of Object.keys(profile)) delete profile[k];
  Object.assign(profile, next);
  if (!$('#home').classList.contains('hidden')) renderHome();
}
// A friendly first-run handle, so nobody starts as "Tap to name".
const NAME_A = ['Neon', 'Void', 'Pixel', 'Echo', 'Nova', 'Rift', 'Glitch', 'Astra', 'Hyper', 'Zero', 'Lumen', 'Vex'];
const NAME_B = ['Runner', 'Fang', 'Spark', 'Wraith', 'Byte', 'Lynx', 'Orbit', 'Havoc', 'Bloom', 'Shift', 'Kite', 'Flux'];
function generateName() {
  const a = NAME_A[Math.floor(Math.random() * NAME_A.length)], b = NAME_B[Math.floor(Math.random() * NAME_B.length)];
  return `${a}${b}`.slice(0, 16);
}
const ensureName = () => { if (!profile.name) { profile.name = generateName(); save(); } return profile.name; };

// ---------- pause ----------
let settingsFromPause = false;
const PAUSE_TIPS = [
  'Clones only learn from matches longer than ~15 seconds.',
  'Deploy on your half — dragging a card up past the tray drops it in.',
  'Capture a clone by beating it; beat it again to level it up.',
  'Your Super charges faster when your shots land.',
  'Hold the centre in Core Rush: deployed clones count too.',
  'Off-screen enemies show as arrows at the edge of the playfield.',
  'Turn down Glow in Settings if the game runs slowly.',
  'Trophy Road milestones are granted once and never taken away.',
];
function pauseMatch(on) {
  const sc = window.__doppel.scene, menu = $('#pausemenu');
  if (!sc || !sc.sys || !sc.sys.isActive() || sc.done) { menu.classList.add('hidden'); return; }
  sc.paused = !!on;
  if (on) {
    controls.reset(); sc.dragging = false;
    $('#p-tip').textContent = PAUSE_TIPS[Math.floor(Math.random() * PAUSE_TIPS.length)];
  }
  menu.classList.toggle('hidden', !on);
  $('#pausebtn').textContent = on ? '▶' : '⏸';
}
function leaveMatch() {
  const sc = window.__doppel.scene;
  if (sc) sc.paused = false;
  game.scene.stop('arena'); game.loop.sleep();
  $('#pausemenu').classList.add('hidden'); $('#pausebtn').textContent = '⏸';
  if (tut) endTutorial();
  if (!lastSpec) { renderHome(); return; }
  // walking out of a knockout run counts as losing it, so it cannot be replayed until it goes well
  if (lastSpec.kind === 'cup') profile.cup = null;
  if (lastSpec.kind === 'gauntlet') profile.run = null;
  save(); modeHome();
}

let friend = null; // clone from a share link
function readHash() {
  const m = location.hash.match(/[#&]c=([A-Za-z0-9_-]+(?:&x=[A-Za-z0-9_-]+)?)/);
  friend = m ? decodeClone(m[1]) : null;
  window.__doppel.friend = friend;
  window.__doppel.friendInvalid = !!m && !friend;
  if (window.__doppel.friendInvalid) toast('That clone link is damaged or from a version this game cannot read.');
  else if (friend && friend.standIn) toast('This clone uses a newer fighter. It fights with a similar one here.');
}

// open a clone link that arrived as text: the Android app cannot be handed the link itself
function openPastedLink(e) {
  e.preventDefault();
  const m = $('#paste-input').value.match(/[#&]c=([A-Za-z0-9_-]+(?:&x=[A-Za-z0-9_-]+)?)/);
  if (!m) { toast('That does not look like a Doppel clone link.'); return; }
  history.replaceState(null, '', '#c=' + m[1]);
  readHash();
  if (!friend) return; // readHash has already said why
  $('#paste-input').value = '';
  renderHome();
}

function styleChips(st) {
  const chips = [];
  chips.push(st.approach > 0.6 ? 'Aggressive' : st.approach < 0.4 ? 'Cautious' : 'Balanced');
  chips.push(st.dist > 420 ? 'Long range' : st.dist < 230 ? 'Up close' : 'Mid range');
  if (st.strafe > 0.8) chips.push('Zig-zagger');
  if (st.dodge > 0.45) chips.push('Dodgy');
  if (st.lead > 0.5) chips.push('Leads shots');
  if (st.bush > 0.2) chips.push('Bush lurker');
  chips.push(st.superHp > 0.75 ? 'Supers early' : st.superHp < 0.4 ? 'Saves Super to finish' : 'Supers mid-fight');
  return chips.map((c) => `<span class="chip">${c}</span>`).join('');
}

function cloneReportHTML() {
  let group = '';
  const rows = cloneReport(profile.cloneHistory).filter((r) => r.group !== 'Aim' || r.value != null).map((r) => {
    const head = r.group !== group ? `<h4>${(group = r.group)}</h4>` : '';
    return `${head}<div class="learn${r.value == null ? ' none' : ''}" data-k="${r.key}"><span>${r.label}</span><i title="typical bot: ${r.typicalText}"><b style="width:${Math.round(r.frac * 100)}%"></b><u style="left:${Math.round(r.typicalFrac * 100)}%"></u></i><em>${r.text}</em></div>`;
  }).join('');
  const f = feedbackSummary(profile.feedback);
  const fb = f.total
    ? `<div class="fb">“Did it play like them?” — ${f.yes} yes · ${f['sort of']} sort of · ${f.no} not really<br>${f.recent.map((x) => `<small>${esc(x.who === 'self' ? 'Your clone' : x.who + '’s clone')}: ${esc(x.a)}</small>`).join(' ')}</div>` : '';
  return `<details class="report" id="clone-report"><summary>What did it learn?</summary><div class="legend">Bar = you, from your last ${profile.cloneHistory.length === 1 ? 'match' : Math.min(5, profile.cloneHistory.length) + ' matches'} · tick = a typical Normal bot</div>${rows}${fb}</details>`;
}
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const OWNER = { self: 'Your clone', founder: 'Founder', pool: 'Captured', friend: 'Friend', rookie: 'Rookie' };
function cardHTML(c, opts = {}) {
  const st = c.style;
  const bar = (label, v) => `<div>${label}<i><b style="width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></b></i></div>`;
  const rar = rarityOf(c);
  return `<div class="ccard b-${c.brawler} r-${rar}${opts.indeck ? ' indeck' : ''}" data-id="${esc(c.id)}">
    <div class="cost outline">${costOf(c)}</div>
    <img src="${portraits[c.brawler]}" alt=""><div class="cn outline">${esc(c.short || c.name)}</div><div class="rar">${rar}</div>
    <div class="badges">${traitsOf(st).map((t) => `<span>${t}</span>`).join('')}</div>
    ${opts.detail ? `<div class="own">${OWNER[c.owner]}${c.untrained ? ' · still learning' : ''} · ${BRAWLERS[c.brawler].name}</div>
      <div class="stats">${bar('Aggro', st.approach)}${bar('Range', st.dist / 700)}${bar('Dodge', st.dodge)}${bar('Aim', st.acc)}</div>` : ''}
    <div class="lvstrip">${c.owner === 'self' ? 'Your clone' : 'Lv ' + c.level}</div>
  </div>`;
}
const cards = () => allCards(profile, cloneStyle);
function deckCards() {
  const all = cards();
  const d = (profile.deck || []).map((id) => all.find((c) => c.id === id)).filter(Boolean);
  return d.length ? d.slice(0, DECK_SIZE) : [all[0], ...FOUNDERS, ...ROOKIES].slice(0, DECK_SIZE);
}
function renderDeck() {
  const all = cards(), deck = deckCards();
  const avg = deck.reduce((a, c) => a + costOf(c), 0) / Math.max(1, deck.length);
  $('#deck-info').textContent = `Your deck: ${deck.length}/${DECK_SIZE} cards · average cost ${avg.toFixed(1)} energy`;
  $('#deckslots').innerHTML = [...Array(DECK_SIZE).keys()].map((i) => deck[i] ? cardHTML(deck[i], { indeck: true }) : '<div class="empty">empty</div>').join('');
  const ids = deck.map((c) => c.id);
  $('#deckpool').innerHTML = all.map((c) => cardHTML(c, { indeck: ids.includes(c.id) })).join('');
  for (const el of document.querySelectorAll('#deck .ccard')) el.onclick = () => {
    const id = el.dataset.id, d = deckCards().map((c) => c.id);
    if (d.includes(id)) { if (d.length <= 1) { toast('Keep at least 1 card'); return; } profile.deck = d.filter((x) => x !== id); }
    else if (d.length >= DECK_SIZE) { toast('Deck full — tap a card in your deck to remove it'); return; }
    else profile.deck = [...d, id];
    sfx.card(); save(); renderDeck();
  };
  show('deck');
}
function renderCollection() {
  const all = cards();
  $('#col-info').textContent = `${(profile.cards || []).length} captured · beat a clone to capture it, capture it again to level it up`;
  const st = cloneStyle(profile.cloneHistory);
  $('#clone-card').innerHTML = st
    ? `<b>Your clone</b> learned from <b>${st.matches}</b> match${st.matches > 1 ? 'es' : ''} (plays ${BRAWLERS[st.brawler].name}):<br>${styleChips(st)}${cloneReportHTML()}`
    : 'Play a match and your clone starts learning how you play.';
  $('#colgrid').innerHTML = all.map((c) => cardHTML(c, { detail: true })).join('');
  show('collection');
}

function renderQuests() {
  const q = ensureQuests(profile);
  $('#q-reset').textContent = 'New quests every day at midnight. They pay coins and shards.';
  $('#qlist').innerHTML = q.list.map((it) => { const d = questDef(it.id);
    return `<div class="quest panel cyan${it.done ? ' done' : ''}" data-q="${it.id}"><img src="assets/ic_quest.png" alt=""><div class="qt"><div>${d.text}</div><div class="bar"><i style="width:${(100 * it.progress / d.goal).toFixed(0)}%"></i></div></div>
      <div class="rw">${it.done ? '✔ done' : `${it.progress}/${d.goal}`}<br>+${d.coins} <img class="ic" src="assets/ic_coin.png" alt=""> +${d.shards} <i class="gem" style="width:11px;height:11px"></i></div></div>`; }).join('') + ui.weeklyHTML();
  show('quests');
}
function renderRoad() {
  const next = ROAD.find((m) => !profile.roadClaimed.includes(m.at));
  $('#road-info').textContent = next ? `${profile.trophies} trophies · a reward every 25` : `${profile.trophies} trophies · road complete! +${POST_ROAD.coins} coins and +${POST_ROAD.shards} shards every ${POST_ROAD.every}`;
  $('#roadtrack').innerHTML = ROAD.map((m) => {
    const got = profile.roadClaimed.includes(m.at);
    const icon = m.brawler ? `<img src="${portraits[m.brawler]}" alt="">` : m.skin ? `<div class="sw" style="background:radial-gradient(#${skinById(m.skin).glow.toString(16).padStart(6, '0')}, #05060f)"></div>` : m.coins ? '<img src="assets/ic_coin.png" alt="">' : '<i class="gem" style="width:24px;height:24px"></i>';
    return `<div class="mile panel ${got ? 'got' : next === m ? 'next' : 'locked'}" data-at="${m.at}"><div class="at outline"><img class="ic" src="assets/ic_trophy.png" alt=""> ${m.at}</div><div class="ico">${icon}</div><div class="rt"><div>${rewardText(m)}</div><div class="st">${got ? '✔ claimed' : next === m ? `${m.at - profile.trophies} to go` : ''}</div></div></div>`;
  }).join('');
  show('road');
  const el = document.querySelector('.mile.next'); if (el) el.scrollIntoView({ block: 'center' });
}

const MODES = ['duel', 'duo', 'survival', 'core'];
const MODE_INFO = {
  duel: ['DUEL', 'classic', (d) => `1v1 vs ${d === 'easy' ? 'an' : 'a'} ${d} clone · first to 3`, '+8 / −5 trophies'],
  duo: ['MIRROR DUO', 'foundry', () => '2v2 · you + your clone · first to 5 KOs', '+8 / −5 trophies'],
  survival: ['SURVIVAL', 'foundry', () => 'waves of clones · a new trap every wave', null],
  core: ['CORE RUSH', 'crossroads', () => 'hold the glowing centre to 100%', '+8 / −5 trophies'],
};
function renderHome() {
  const sel = profile.selected, m = profile.mode || 'duel', I = MODE_INFO[m], d = ladderDifficulty(profile.trophies);
  $('#h-portrait').src = portraits[sel];
  $('#h-bname').textContent = BRAWLERS[sel].name;
  $('#h-blevel').textContent = 'Power ' + profile.levels[sel];
  $('#h-desc').textContent = BRAWLERS[sel].desc;
  $('#h-mode').textContent = I[0]; $('#h-arena').textContent = ARENAS[I[1]].name.toUpperCase() + ' ARENA';
  $('#h-diff').textContent = I[2](d);
  $('#h-play').textContent = I[3] || `best ${profile.survivalBest[sel] || 0} waves with ${BRAWLERS[sel].name}`;
  for (const b of document.querySelectorAll('#modes button')) b.classList.toggle('on', b.dataset.m === m);
  const next = ROAD.find((x) => !profile.roadClaimed.includes(x.at)), prev = [...ROAD].reverse().find((x) => profile.roadClaimed.includes(x.at));
  const lo = prev ? prev.at : 0;
  $('#road-fill').style.width = next ? `${Math.min(100, 100 * (profile.trophies - lo) / (next.at - lo))}%` : '100%';
  const bonus = Math.max(POST_ROAD.from, (Math.floor(profile.trophies / POST_ROAD.every) + 1) * POST_ROAD.every);
  $('#road-next').innerHTML = next ? `Next: <b>${esc(rewardText(next).split(' + ')[0].replace(' unlocked', ''))}</b> at ${next.at}` : `Road complete! Bonus at <b>${bonus}</b>`;
  const st = cloneStyle(profile.cloneHistory);
  $('#h-clone').textContent = st ? `${st.matches} match${st.matches > 1 ? 'es' : ''}` : 'not trained';
  { const dk = deckCards(); $('#h-deck').textContent = `avg cost ${(dk.reduce((a, c) => a + costOf(c), 0) / Math.max(1, dk.length)).toFixed(1)}`; }
  if (friend) {
    $('#friend-card').classList.remove('hidden');
    $('#friend-title').textContent = `Fight ${friend.name}'s clone — win to capture it`;
    $('#friend-sub').innerHTML = `${BRAWLERS[friend.style.brawler].name} · ${styleChips(friend.style)}`;
  } else $('#friend-card').classList.add('hidden');
  show('home');
}

function buySkin(sid, brawler) { // buy (if needed) and equip; returns false if you can't afford it
  const k = skinById(sid);
  profile.skins = profile.skins || []; profile.equipped = profile.equipped || {};
  if (k && !profile.skins.includes(sid)) {
    const cur = k.currency === 'coins' ? 'coins' : 'shards';
    if ((profile[cur] || 0) < k.cost) { toast(`${k.name} costs ${k.cost} ${cur} — earn them from ${cur === 'coins' ? 'matches' : 'quests'}`); return false; }
    profile[cur] -= k.cost; profile.skins.push(sid); toast(`${k.name} skin unlocked!`); sfx.capture();
  }
  profile.equipped[brawler] = sid || null; save(); sfx.click(); return true;
}
function renderSelect() {
  document.querySelectorAll('.s-trophies').forEach((e) => (e.textContent = profile.trophies));
  const box = $('#cards'); box.innerHTML = '';
  for (const id of BRAWLER_IDS) {
    const B = BRAWLERS[id], lvl = profile.levels[id], un = isUnlocked(profile, id);
    const c = document.createElement('div');
    c.className = 'brow panel' + (profile.selected === id ? ' sel' : '') + (un ? '' : ' locked');
    c.dataset.b = id;
    const cost = upgradeCost(lvl);
    const mr = masteryRank((profile.mastery || {})[id]);
    const stats = `<div class="kit"><span>HP <b>${Math.round(B.hp * (1 + 0.08 * (lvl - 1)))}</b></span><span>Hit <b>${Math.round(B.attack.dmg * (B.attack.count || 1) * (1 + 0.08 * (lvl - 1)))}</b></span><span>Range <b>${B.attack.range}</b></span><span>Speed <b>${B.speed}</b></span></div>` +
      (un ? `<div class="mast"><span>${mr.title}</span><i><b style="width:${Math.round(mr.frac * 100)}%"></b></i><span>${mr.next ? `${mr.xp}/${mr.next.xp}` : 'max'}</span></div>` : '');
    c.innerHTML = `<img src="${portraits[id]}" alt=""><div class="nm outline">${B.name}${un ? `<small>Power ${lvl}/${MAX_LEVEL}</small>` : ''}</div><div class="ds">${B.desc}${stats}</div>` +
      (un ? `<div class="acts"><button class="btn small yellow pick tap">${profile.selected === id ? 'Selected' : 'Select'}</button>
        <button class="btn small blue up tap" ${lvl >= MAX_LEVEL || profile.coins < cost ? 'disabled' : ''}>${lvl >= MAX_LEVEL ? 'MAX' : '⬆ ' + cost + ' coins'}</button>
        <div class="skins">${[null, ...SKINS.filter((k) => k.brawler === id)].map((k) => {
          const own = !k || (profile.skins || []).includes(k.id), on = (equippedSkin(profile, id) || null) === k;
          const col = k ? '#' + k.glow.toString(16).padStart(6, '0') : '#29e3ff';
          return `<button class="${on ? 'on' : ''} ${own ? '' : 'lockd'}" data-skin="${k ? k.id : ''}" title="${k ? k.name : 'Default'}" style="background:radial-gradient(${col}, #05060f 75%)"></button>`; }).join('')}</div></div>`
        : `<div class="lock"><img src="assets/ic_lock.png" alt=""> Unlocks at ${B.unlock} trophies on the Trophy Road</div>`);
    if (un) {
      c.querySelector('.pick').onclick = () => { sfx.click(); profile.selected = id; save(); renderSelect(); };
      for (const b of c.querySelectorAll('.skins button')) b.onclick = () => { buySkin(b.dataset.skin, id); renderSelect(); };
      c.querySelector('.up').onclick = () => {
        if (profile.coins < cost || lvl >= MAX_LEVEL) return;
        profile.coins -= cost; profile.levels[id]++; save(); sfx.superReady(); toast(`${B.name} is now Power ${lvl + 1}!`); renderSelect();
      };
    }
    box.appendChild(c);
  }
  show('select');
}
// Skins tab: every skin, bought with shards
function renderSkins() {
  $('#skgrid').innerHTML = SKINS.map((k) => {
    const own = (profile.skins || []).includes(k.id), on = equippedSkin(profile, k.brawler) === k, un = isUnlocked(profile, k.brawler);
    const glow = '#' + k.glow.toString(16).padStart(6, '0'), tint = '#' + k.tint.toString(16).padStart(6, '0');
    const btn = !un ? `<button class="btn small ghost" disabled>Unlock ${BRAWLERS[k.brawler].name}</button>`
      : on ? '<button class="btn small ghost" disabled>Equipped</button>'
      : own ? `<button class="btn small green tap" data-sk="${k.id}">Equip</button>`
      : `<button class="btn small ${k.currency === 'coins' ? 'yellow' : 'purple'} tap" data-sk="${k.id}">${k.cost} ${k.currency === 'coins' ? 'coins' : '◆'}</button>`;
    return `<div class="sk panel${on ? ' cyan' : ''}"><div class="sw" style="background:radial-gradient(${glow}88, #05060f 70%)"><img src="${portraits[k.brawler]}" alt="" style="filter:drop-shadow(0 0 8px ${glow}) drop-shadow(0 0 2px ${tint})"></div>
      <div class="nm outline">${k.name}</div><div class="br">${BRAWLERS[k.brawler].name}</div>${btn}</div>`;
  }).join('');
  for (const b of document.querySelectorAll('#skgrid [data-sk]')) b.onclick = () => { const k = skinById(b.dataset.sk); if (buySkin(k.id, k.brawler)) renderSkins(); };
  show('skins');
}

// ---------- matches ----------
let lastMode = null, lastSpec = null;
function startMatch(mode, opts = {}) {
  if (mode === 'friend' && !friend) { toast('Open a clone link to fight a friend.'); renderHome(); return; }
  unlockAudio();
  applyResolution();
  ensureName();
  const spec = mode === 'spec' ? opts.spec : null;
  lastSpec = spec;
  const pb = (spec && spec.player) || opts.playerBrawler || profile.selected;
  const player = { name: profile.name, brawler: pb, level: profile.levels[pb], skin: equippedSkin(profile, pb), weapon: equippedWeapon(profile, pb), gear: equippedGear(profile, pb), victory: profile.victory };
  if (mode === 'duel') mode = 'ladder'; // Duel = the original ladder 1v1
  lastMode = mode;
  const gameMode = spec ? spec.gameMode : { ladder: 'duel', clone: 'duel', friend: 'duel', sim: opts.gameMode || 'duel', tutorial: 'tutorial' }[mode] || mode;
  const arena = (spec && spec.arena) || opts.arena || { duel: 'classic', tutorial: 'classic', duo: 'foundry', survival: 'foundry', core: 'crossroads' }[gameMode];
  let enemy, prize = null;
  const diff = ladderDifficulty(profile.trophies);
  const lvl = Math.min(MAX_LEVEL, 1 + Math.floor(profile.trophies / 60));
  const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((x) => x[1]);
  if (mode === 'ladder' || mode === 'duo' || mode === 'core') {
    // opponent hero = a named clone from the pool, or a friend clone you've met
    const met = (profile.met || []).map(friendCard);
    const pick = met.length && Math.random() < 0.3 ? met[Math.floor(Math.random() * met.length)] : POOL[Math.floor(Math.random() * POOL.length)];
    prize = pick;
    enemy = { name: pick.short || pick.name, brawler: pick.brawler, level: lvl, style: pick.owner === 'pool' ? scaleSkill(pick.style, diff) : pick.style };
  } else if (mode === 'clone') {
    const st = cloneStyle(profile.cloneHistory);
    enemy = { name: profile.name + "'s clone", brawler: st.brawler, level: profile.levels[st.brawler], style: st };
  } else if (mode === 'friend') {
    prize = friendCard(friend);
    enemy = { name: friend.name + "'s clone", brawler: friend.style.brawler, level: profile.levels[pb], style: friend.style };
    profile.met = [{ name: friend.name, style: friend.style }, ...(profile.met || []).filter((m) => !(m.name === friend.name && m.style.brawler === friend.style.brawler))].slice(0, 12);
    save();
  } else if (spec) {
    enemy = spec.enemy;
  } else if (mode === 'sim') {
    enemy = opts.enemy;
  } else if (mode === 'survival') {
    enemy = { name: 'Waves', brawler: 'blaster', level: 1, style: PRESETS.easy };
  } else if (mode === 'tutorial') {
    enemy = { name: 'Training clone', brawler: 'blaster', level: 1, style: PRESETS.easy };
    Object.assign(opts, { time: 600, koToWin: 1, passiveEnemy: () => !tut || tut.step < TUT_STEPS.length - 1, protectEnemy: () => !!tut && tut.step < TUT_STEPS.length - 1 });
  }
  // decks: mine from the Deck screen; the opponent brings 4 pool clones (skill scaled to the ladder)
  // Mirror Duo: my own clone is my teammate; the opponent brings their clone too
  const myClone = cloneStyle(profile.cloneHistory) || { ...PRESETS.normal, brawler: pb };
  const mate = { name: profile.name + "'s clone", brawler: myClone.brawler || pb, level: player.level, style: myClone };
  const enemyMate = enemy && { name: enemy.name + "'s clone", brawler: enemy.brawler, level: enemy.level, style: enemy.style };
  const deck = opts.deck || deckCards();
  const enemyDeck = opts.enemyDeck || shuffle(POOL.filter((c) => !prize || c.id !== prize.id)).slice(0, DECK_SIZE)
    .map((c) => ({ ...c, level: spec ? spec.enemy.level : lvl, style: mode === 'friend' ? c.style : spec ? atDifficulty(c.style, spec.difficulty) : scaleSkill(c.style, diff) }));
  const cfg = {
    mode, gameMode, arena, mate, enemyMate, player, enemy, hud, controls, deck, enemyDeck, prize: opts.prize || prize, autoDeploy: !!opts.autoDeploy,
    glow: profile.settings.glow, combatCam: profile.settings.combatCam, shake: profile.settings.shake,
    quality: activeTier(), autoQuality: profile.settings.quality === 'auto' && mode !== 'sim', onQualityDrop: (t) => { autoDropped = t; },
    reducedMotion: profile.settings.motion, highContrast: profile.settings.contrast,
    trapTier: opts.trapTier != null ? opts.trapTier : mode === 'tutorial' ? -1 : TRAP.tierAt(profile.trophies),
    time: opts.time || (gameMode === 'survival' ? 1e6 : undefined), koToWin: opts.koToWin || (gameMode === 'duo' ? 5 : undefined), passiveEnemy: opts.passiveEnemy, protectEnemy: opts.protectEnemy,
    record: (mode !== 'sim' && mode !== 'tutorial') || !!opts.record,
    autopilot: opts.autopilot || null,
    speed: opts.speed || 1,
    onEnd: (r) => endMatch(mode, r, cfg),
  };
  if (spec) Object.assign(cfg, {
    foes: spec.foes || [], allies: spec.allies || [], koToWin: spec.koToWin, lives: spec.lives, waveGoal: spec.waveGoal, time: spec.time,
    trapTier: spec.trapTier, mods: spec.mods || {}, hpCarry: spec.hpCarry, practice: spec.practice, prize: null,
    record: spec.kind !== 'custom' && spec.kind !== 'practice', passiveEnemy: spec.practice && spec.practice.passive ? () => true : undefined,
  });
  controls.reset();
  $('#welcome').classList.add('hidden');
  $('#pausemenu').classList.add('hidden');
  $('#pausebtn').textContent = '⏸';
  $('#offscreen').innerHTML = ''; delete $('#offscreen').dataset.n;
  settingsFromPause = false;
  show('hud');
  setMusicScene(arena);
  game.loop.wake();
  if (game.scene.isActive('arena')) game.scene.stop('arena');
  game.scene.start('arena', cfg);
  window.__doppel.lastCfg = cfg;
}

function endMatch(mode, r, cfg) {
  game.scene.stop('arena');
  game.loop.sleep();
  $('#pausemenu').classList.add('hidden'); $('#pausebtn').textContent = '⏸';
  if (mode === 'tutorial') return tutorialDone(r);
  const spec = lastSpec;
  const before = cloneStyle(profile.cloneHistory);
  const learns = !!r.stats && mode !== 'sim' && cfg.record !== false;
  const lesson = learns ? matchLesson(before, r.stats) : [];
  if (learns) pushHistory(profile, r.stats);
  // beating a named clone adds it to the collection (again = level up)
  let captured = null;
  if (r.result === 'win' && cfg.prize) captured = capture(profile, cfg.prize);
  const oldT = profile.trophies;
  const got = settleMatch(profile, { mode, spec, brawler: cfg.player.brawler, gameMode: cfg.gameMode, arena: cfg.arena, foe: cfg.enemy.name, captured: !!captured }, r);
  const { dT, dC, mastery } = got, best = got.record, ranked = RANKED.includes(mode);
  save();
  window.__doppel.lastResult = { ...r, raw: undefined, dT, dC };

  $('#r-title').textContent = r.result === 'win' ? 'VICTORY!' : r.result === 'loss' ? 'DEFEAT' : 'DRAW';
  $('#r-title').className = 'res-title ' + r.result;
  $('#r-score').textContent = `${cfg.player.name} ${r.score[0]} – ${r.score[1]} ${cfg.enemy.name}`;
  if (mode === 'survival') { $('#r-title').textContent = `${r.waves} WAVE${r.waves === 1 ? '' : 'S'}`; $('#r-title').className = 'res-title ' + (best ? 'win' : 'draw'); $('#r-score').textContent = `${BRAWLERS[cfg.player.brawler].name} best: ${profile.survivalBest[cfg.player.brawler] || 0} waves${best ? ' — new record!' : ''}`; }
  if (spec) {
    if (spec.gameMode === 'survival') $('#r-score').textContent = `${r.waves}/${spec.waveGoal || r.waves} waves cleared`;
    else if (spec.gameMode === 'wipe') $('#r-score').textContent = `${spec.title} · ${r.match.kos} KOs`;
    else if (spec.gameMode === 'holdout') $('#r-score').textContent = `${spec.title} · ${r.match.seconds}s survived`;
  }
  const isCampaign = !!spec && spec.kind === 'campaign';
  $('#r-stars').classList.toggle('hidden', !isCampaign);
  $('#r-stars').innerHTML = isCampaign ? starsHTML(got.stars) : '';
  next = !spec ? null : spec.kind === 'campaign' ? (got.next ? () => ui.brief(got.next) : null)
    : spec.kind === 'cup' ? () => ui.cup() : spec.kind === 'gauntlet' ? () => ui.gauntlet() : null;
  $('#r-again .bt').textContent = next ? 'CONTINUE' : spec && spec.kind === 'campaign' ? 'RETRY' : 'PLAY AGAIN';
  $('#r-home').textContent = 'Home';
  $('#r-menu').classList.toggle('hidden', !spec);
  if (cfg.gameMode === 'core') $('#r-score').textContent = `Core control ${r.score[0]}% – ${r.score[1]}%`;
  $('#r-trophy').innerHTML = `<img class="ic" src="assets/ic_trophy.png" alt=""> ${dT >= 0 ? '+' : '−'}${Math.abs(dT)}`;
  $('#r-trophy').classList.toggle('hidden', !ranked);
  $('#r-coins').innerHTML = `<img class="ic" src="assets/ic_coin.png" alt=""> +${dC}`;
  $('#r-xp').textContent = `+${got.xp} XP`;
  // capture: beating a clone adds it to your collection (again = level up)
  const cap = $('#r-capture');
  if (captured) {
    $('#r-cap-card').innerHTML = cardHTML(captured.card);
    $('#r-cap-card').style.animation = 'none'; void $('#r-cap-card').offsetWidth; $('#r-cap-card').style.animation = '';
    $('#r-cap-text').textContent = captured.dup ? `${captured.card.short || captured.card.name} levelled up to Lv ${captured.card.level}!` : `You captured ${captured.card.short || captured.card.name}!`;
    cap.classList.remove('hidden');
    setTimeout(() => sfx.capture(), 350);
  } else cap.classList.add('hidden');
  window.__doppel.lastCapture = captured && { id: captured.card.id, level: captured.card.level, dup: captured.dup };
  const rewards = got.lines;
  const M = r.match, B = cfg.player.brawler;
  const rank = masteryRank((profile.mastery || {})[B]);
  const cell = (label, v) => `<div><b>${v}</b><span>${label}</span></div>`;
  $('#r-stats').innerHTML = M ? `<div class="rs-head"><img src="${portraits[B]}" alt=""><span>${BRAWLERS[B].name} · ${rank.title}${mastery ? ` (+${mastery.gain} XP)` : ''}</span></div><div class="rs-grid">` +
    cell('time', `${Math.floor(M.seconds / 60)}:${String(M.seconds % 60).padStart(2, '0')}`) + cell('KOs', M.kos) + cell('damage', M.dealt) + cell('taken', M.taken) +
    cell('Supers', M.supers) + cell('clones', M.deploys) + (B === 'medic' ? cell('healed', M.healed) : '') + '</div>' : '';
  save();
  $('#r-rewards').innerHTML = rewards.map(esc).join('<br>');
  window.__doppel.lastRewards = rewards;
  lastCaptureFriend = captured && captured.card.owner === 'friend' ? captured.card : null;
  $('#r-share').innerHTML = lastCaptureFriend ? `📤 Tell ${esc(lastCaptureFriend.short)}` : '📤 Share my clone';
  const notes = [];
  if (r.stats) notes.push(lesson.length ? `Your clone noticed you were ${lesson.map(esc).join(' and ')}.` : 'Your clone studied this match and got a little more like you.');
  else if (mode !== 'sim') notes.push('Match too short for your clone to learn from.');
  $('#r-note').innerHTML = notes.join('<br>');
  const ask = $('#r-ask');
  if (mode === 'friend' || mode === 'clone') {
    ask.classList.remove('hidden');
    $('#r-ask-q').textContent = mode === 'friend' ? `Did that clone play like ${friend.name}?` : 'Did your clone play like you?';
    ask.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      profile.feedback.push({ who: mode === 'friend' ? friend.name : 'self', a: b.dataset.a, t: Date.now() });
      save(); ask.classList.add('hidden'); toast('Thanks! Noted.');
    }));
  } else ask.classList.add('hidden');
  $('#r-share').disabled = !cloneStyle(profile.cloneHistory);
  show('results');
}

let lastCaptureFriend = null;
let next = null;
// where "back" goes after a mode match
function modeHome() {
  const k = lastSpec && lastSpec.kind;
  if (k === 'campaign') ui.campaign(); else if (k === 'cup') ui.cup(); else if (k === 'gauntlet') ui.gauntlet();
  else if (k === 'custom') ui.custom(); else if (k === 'practice') ui.training(); else ui.hub();
}
// inside the Android app the page has no public address, so the shell supplies the web game's
const native = window.DoppelNative || null;
function shareLink() {
  const st = cloneStyle(profile.cloneHistory);
  if (!st) return null;
  return (native ? native.publicUrl() : location.origin + location.pathname) + '#c=' + encodeClone(ensureName(), st);
}
async function shareClone() {
  const url = shareLink();
  if (!url) { toast('Play a match first so your clone can learn.'); return; }
  const text = lastCaptureFriend
    ? `I captured your clone, come win it back: ${url}`
    : `Can you beat my Doppel clone? It plays just like me.`;
  window.__doppel.lastShareText = text;
  if (native) { native.share(lastCaptureFriend ? text : `${text} ${url}`); return; }
  if (navigator.share) {
    try { await navigator.share(lastCaptureFriend ? { title: 'Doppel', text } : { title: 'Doppel', text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(lastCaptureFriend ? text : url); toast('Link copied! Send it to a friend.'); }
  catch (e) { window.__doppel.lastShare = url; toast('Copy this link: ' + url); }
}
window.__doppel.shareLink = shareLink;

// ---------- settings ----------
const TOGGLES = ['lefty', 'sound', 'music', 'glow', 'combatCam', 'shake', 'contrast', 'motion', 'bigText'];
const KEYS = [['keyUp', 'up'], ['keyDown', 'down'], ['keyLeft', 'left'], ['keyRight', 'right'], ['keySkill', 'skill'], ['keySuper', 'super']];
function applySettings() {
  const st = profile.settings;
  controls.configure(st);
  setSfx(st.sound); setMusic(st.music); setVolumes(st.sfxVol * st.masterVol, st.musicVol * st.masterVol);
  document.body.classList.toggle('reduced', !!st.motion); document.body.classList.toggle('contrast', !!st.contrast);
  document.body.classList.toggle('bigtext', !!st.bigText);
  const sc = window.__doppel.scene; if (sc) { sc.glowOn = st.glow; sc.combatCam = st.combatCam; sc.shakeOn = st.shake; sc.reduced = !!st.motion; }
}
function renderSettings() {
  const st = profile.settings;
  $('#set-name').value = profile.name;
  for (const b of document.querySelectorAll('#set-stick button')) b.classList.toggle('on', b.dataset.v === st.stick);
  $('#set-sens').value = st.sens; $('#set-sens-v').textContent = (+st.sens).toFixed(1) + '×';
  for (const k of TOGGLES) { const el = $('#set-' + k.toLowerCase()); el.classList.toggle('on', !!st[k]); el.setAttribute('aria-pressed', String(!!st[k])); }
  for (const b of document.querySelectorAll('#set-quality button')) { b.classList.toggle('on', b.dataset.v === st.quality); b.setAttribute('aria-pressed', String(b.dataset.v === st.quality)); }
  $('#set-quality-v').textContent = st.quality === 'auto' ? `now: ${activeTier()}` : '';
  for (const k of ['masterVol', 'sfxVol', 'musicVol']) $('#set-' + k.toLowerCase()).value = st[k];
  for (const [k, d] of KEYS) $('#set-' + k.toLowerCase()).textContent = (st[k] || DEFAULT_KEYS[d]).toUpperCase();
  show('settings');
}
function wireSettings() {
  const set = (k, v) => { profile.settings[k] = v; save(); applySettings(); renderSettings(); };
  $('#b-settings').onclick = () => { unlockAudio(); sfx.click(); settingsFromPause = false; renderSettings(); };
  $('#set-back').onclick = () => {
    sfx.click();
    if (settingsFromPause) { settingsFromPause = false; show('hud'); pauseMatch(true); return; }
    renderHome();
  };
  $('#set-name').addEventListener('input', (e) => { profile.name = e.target.value.trim().slice(0, 16); save(); });
  for (const b of document.querySelectorAll('#set-stick button')) b.onclick = () => { sfx.click(); set('stick', b.dataset.v); };
  $('#set-sens').addEventListener('input', (e) => { profile.settings.sens = +e.target.value; $('#set-sens-v').textContent = (+e.target.value).toFixed(1) + '×'; save(); applySettings(); });
  for (const k of TOGGLES) $('#set-' + k.toLowerCase()).onclick = () => { unlockAudio(); set(k, !profile.settings[k]); sfx.click(); };
  for (const b of document.querySelectorAll('#set-quality button')) b.onclick = () => { sfx.click(); autoDropped = null; set('quality', b.dataset.v); };
  for (const k of ['masterVol', 'sfxVol', 'musicVol']) $('#set-' + k.toLowerCase()).addEventListener('input', (e) => { profile.settings[k] = +e.target.value; save(); unlockAudio(); applySettings(); });
  // remapping: tap the button, then press a key
  for (const [k] of KEYS) $('#set-' + k.toLowerCase()).onclick = (e) => {
    const b = e.currentTarget; sfx.click(); b.textContent = '…';
    const grab = (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      window.removeEventListener('keydown', grab, true);
      const key = ev.key.toLowerCase();
      const taken = KEYS.some(([o, d]) => o !== k && (profile.settings[o] || DEFAULT_KEYS[d]) === key);
      if (!/^[a-z]$/.test(key) || key === 'p' || taken) { toast(taken ? 'That key is already used' : 'Pick a letter key other than P'); renderSettings(); return; }
      set(k, key);
    };
    window.addEventListener('keydown', grab, true);
  };
  $('#set-tutorial').onclick = () => { sfx.click(); startTutorial(); };
  $('#set-export').onclick = () => {
    sfx.click();
    if (native) { native.saveFile(exportSave(profile)); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportSave(profile)], { type: 'application/json' }));
    a.download = 'doppel-save.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Save file downloaded.');
  };
  $('#set-import').onclick = () => { sfx.click(); $('#set-file').click(); };
  $('#set-file').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = '';
    if (!file) return;
    const next = file.size <= 500000 ? importSave(await file.text()) : null;
    if (!next) { toast('That is not a Doppel save file.'); return; }
    confirmBox(`Replace your progress with this save (${next.trophies} trophies, ${next.coins} coins)? Your current progress will be gone unless you exported it.`, () => {
      saveProfile(next);
      restoring = true;
      location.reload(); // every screen rebuilds from the restored save
    });
  });
}

// ---------- tutorial: a guided mini-match ----------
let tut = null;
const TUT_STEPS = [
  { text: () => 'Put your thumb anywhere and drag to move (or WASD)', done: (sc) => sc.pstats.moved > 220 },
  { text: () => 'Walk toward the clone: you shoot automatically when it is in range', done: (sc) => sc.pstats.attacks >= 2 },
  { text: (l, sc) => `Press the round ${sc.player.def.skill.name.split(' ').pop().toUpperCase()} button (or Q), your SKILL: every fighter has a different one`, start: (sc) => { sc.player.skillCd = 0; }, done: (sc) => sc.pstats.skills >= 1 },
  { text: (l) => `Your SUPER is charged: tap it (${l ? 'bottom left' : 'bottom right'}), or drag it to aim`, start: (sc) => { sc.player.superCharge = 1; }, done: (sc) => sc.pstats.supers >= 1 },
  { text: () => 'Drag (or tap) a clone card from the tray to deploy it on your half', start: (sc) => { sc.energy[0] = 10; }, done: (sc) => sc.pstats.deploys >= 1 },
  { text: () => 'Knock out the training clone to win!', start: (sc) => { sc.enemy.hp = Math.round(sc.enemy.maxHp * 0.45); }, done: () => false },
];
function startTutorial() {
  $('#welcome').classList.add('hidden');
  tut = { step: -1 };
  window.__doppel.tut = tut;
  startMatch('tutorial');
  $('#tutbar').classList.remove('hidden', 'done');
}
function tutTick(sc) {
  if (sc.state !== 'play') { $('#tut-text').textContent = 'Get ready…'; $('#tut-step').textContent = ''; return; }
  if (tut.step < 0 || TUT_STEPS[tut.step].done(sc)) {
    if (tut.step >= 0) sfx.superReady();
    tut.step++;
    const S = TUT_STEPS[tut.step];
    if (S.start) S.start(sc);
    $('#tut-step').textContent = `STEP ${tut.step + 1}/${TUT_STEPS.length}`;
    $('#tut-text').textContent = S.text(profile.settings.lefty, sc);
    const bar = $('#tutbar'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = 'pop .5s';
  }
}
function endTutorial() {
  tut = null; window.__doppel.tut = null;
  $('#tutbar').classList.add('hidden');
  profile.tutorialDone = true; save();
}
function tutorialDone(r) {
  const won = r.result === 'win';
  endTutorial();
  renderHome();
  toast(won ? 'Tutorial complete! Press BATTLE and capture clones.' : 'Tutorial over: you can replay it from Settings.');
  window.__doppel.tutorialResult = r.result;
}

// ---------- wiring ----------
function wire() {
  const tabGo = { home: renderHome, select: renderSelect, skins: renderSkins, deck: renderDeck, collection: renderCollection, quests: renderQuests, road: renderRoad };
  for (const t of document.querySelectorAll('#tabs .tab')) t.onclick = () => { unlockAudio(); sfx.click(); tabGo[t.dataset.tab](); };
  for (const b of document.querySelectorAll('.seg2 button')) b.onclick = () => { sfx.click(); tabGo[b.dataset.go](); };
  for (const b of document.querySelectorAll('[data-plus]')) b.onclick = () => { sfx.click(); toast('Earn coins and shards from daily quests'); renderQuests(); };
  $('#t-who').onclick = () => { sfx.click(); ui.profile(); };
  $('#t-lvl').onclick = () => { sfx.click(); ui.profile(); };
  $('#paste-link').onsubmit = openPastedLink;
  $('#b-modes').onclick = () => { unlockAudio(); sfx.click(); ui.hub(); };
  $('#b-campaign').onclick = () => { unlockAudio(); sfx.click(); ui.campaign(); };
  $('#r-menu').onclick = () => { sfx.click(); modeHome(); };
  $('#b-ladder').onclick = () => { unlockAudio(); sfx.click(); startMatch(profile.mode === 'duel' || !profile.mode ? 'ladder' : profile.mode); };
  $('#b-clone').onclick = () => {
    unlockAudio(); sfx.click();
    if (!cloneStyle(profile.cloneHistory)) { toast('Play a match first: your clone learns by watching you.'); return; }
    startMatch('clone');
  };
  $('#b-brawlers').onclick = () => { unlockAudio(); sfx.click(); renderSelect(); };
  $('#b-deck').onclick = () => { unlockAudio(); sfx.click(); renderDeck(); };
  $('#b-road').onclick = () => { unlockAudio(); sfx.click(); renderRoad(); };
  const stepMode = (k) => { const i = MODES.indexOf(profile.mode || 'duel'); profile.mode = MODES[(i + k + MODES.length) % MODES.length]; save(); sfx.click(); renderHome(); };
  $('#m-prev').onclick = () => stepMode(-1); $('#m-next').onclick = () => stepMode(1);
  for (const b of document.querySelectorAll('#modes button')) b.onclick = () => { sfx.click(); profile.mode = b.dataset.m; save(); renderHome(); };
  // swipe the mode panel left/right
  { let sx = null; const st = $('.stage');
    st.addEventListener('pointerdown', (e) => { sx = e.clientX; });
    st.addEventListener('pointerup', (e) => { if (sx != null && Math.abs(e.clientX - sx) > 50 && !e.target.closest('button')) stepMode(e.clientX < sx ? 1 : -1); sx = null; }); }
  wireHand();
  wireSettings();
  $('#w-start').onclick = () => { unlockAudio(); sfx.click(); startTutorial(); };
  $('#w-skip').onclick = () => { unlockAudio(); sfx.click(); $('#welcome').classList.add('hidden'); profile.tutorialDone = true; save(); };
  $('#tut-skip').onclick = () => { sfx.click(); game.scene.stop('arena'); game.loop.sleep(); endTutorial(); renderHome(); };
  $('#b-friend').onclick = () => { sfx.click(); startMatch('friend'); };
  $('#b-friend-x').onclick = () => { sfx.click(); history.replaceState(null, '', location.pathname + location.search); friend = null; window.__doppel.friend = null; renderHome(); };
  $('#r-again').onclick = () => {
    sfx.click();
    if (next) { next(); return; }
    if (lastSpec) { if (lastSpec.kind === 'campaign') ui.brief(lastSpec.id); else startMatch('spec', { spec: lastSpec }); return; }
    startMatch(lastMode === 'sim' || lastMode === 'tutorial' ? 'ladder' : lastMode);
  };
  $('#r-home').onclick = () => { sfx.click(); renderHome(); };
  $('#r-share').onclick = () => { sfx.click(); shareClone(); };
  $('#quit').onclick = () => {
    if ($('#quit').dataset.armed) { delete $('#quit').dataset.armed; leaveMatch(); return; }
    $('#quit').dataset.armed = '1'; toast('Tap ✕ again to leave (no rewards).');
    setTimeout(() => delete $('#quit').dataset.armed, 2500);
  };
  $('#pausebtn').onclick = () => { sfx.click(); pauseMatch($('#pausemenu').classList.contains('hidden')); };
  $('#p-resume').onclick = () => { sfx.click(); pauseMatch(false); };
  $('#p-settings').onclick = () => { sfx.click(); settingsFromPause = true; renderSettings(); };
  $('#p-leave').onclick = () => { sfx.click(); leaveMatch(); };
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#hud').classList.contains('hidden')) { goBack(); return; }
    if (e.key !== 'Escape' && e.key !== 'p' && e.key !== 'P') return;
    if ($('#hud').classList.contains('hidden')) return;
    if (!$('#pausemenu').classList.contains('hidden')) { pauseMatch(false); return; }
    const sc = window.__doppel.scene;
    if (sc && sc.sys.isActive()) { e.preventDefault(); pauseMatch(true); }
  });
  // tap feedback: bounce + a short buzz on phones that support it
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button, .tap'); if (!b || b.disabled) return;
    b.classList.remove('bounce'); void b.offsetWidth; b.classList.add('bounce'); buzz(8);
  }, true);
  document.addEventListener('animationend', (e) => { if (e.animationName === 'bounce') e.target.classList.remove('bounce'); });
  window.addEventListener('storage', adoptSave);
  window.addEventListener('hashchange', () => { readHash(); if (!$('#home').classList.contains('hidden')) renderHome(); });
  document.addEventListener('visibilitychange', () => {
    save(); // phones can kill a tab without firing unload
    setBackground(document.hidden);
    const sc = window.__doppel.scene;
    if (!sc || !sc.sys.isActive()) return;
    if (document.hidden) sc.paused = true;
    else if (sc.paused && $('#settings').classList.contains('hidden')) $('#pausemenu').classList.remove('hidden');
  });
  // pause while the phone is held sideways (the game is portrait-only)
  const mq = matchMedia('(orientation: landscape) and (max-height: 500px)');
  const onOri = () => {
    const sc = window.__doppel.scene, held = ['#pausemenu', '#settings'].some((id) => !$(id).classList.contains('hidden'));
    if (sc && sc.sys.isActive()) sc.paused = mq.matches || document.hidden || held;
    controls.reset();
  };
  mq.addEventListener ? mq.addEventListener('change', onOri) : mq.addListener(onOri);
  document.addEventListener('pointerdown', unlockAudio, { once: true });
}

// A new version downloads in the background and waits. It takes over only when
// the player taps the prompt (never mid-match), or the next time the game is opened.
async function watchForUpdates() {
  const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  const offer = (worker) => {
    if (!navigator.serviceWorker.controller) return; // first install, nothing to replace
    const btn = $('#update');
    btn.classList.remove('hidden');
    btn.onclick = () => {
      save();
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
      worker.postMessage('update');
    };
  };
  if (reg.waiting) offer(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const w = reg.installing;
    if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); });
  });
}

// Drag a card from the hand onto your half of the arena to deploy it.
function wireHand() {
  const hand = $('#hand');
  let drag = null;
  hand.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.hcard[data-slot]');
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    try { hand.setPointerCapture(e.pointerId); } catch (_) { /* */ }
    const g = el.cloneNode(true); g.classList.add('dragghost'); g.classList.remove('poor');
    document.body.appendChild(g);
    drag = { id: e.pointerId, slot: +el.dataset.slot, g, el, x0: e.clientX, y0: e.clientY, moved: false };
    el.style.opacity = '0.3';
    const sc = window.__doppel.scene; if (sc) sc.dragging = true;
    sfx.card(); moveGhost(e);
  });
  const handTop = () => $('#tray').getBoundingClientRect().top;
  const moveGhost = (e) => {
    const over = e.clientY < handTop();
    drag.g.classList.toggle('over', over);
    drag.g.style.transform = `translate(${e.clientX - (over ? 30 : 35)}px, ${e.clientY - (over ? 30 : 80)}px)`;
  };
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 10) drag.moved = true;
    moveGhost(e);
  });
  const end = (e, cancel) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    d.g.remove(); d.el.style.opacity = '';
    const sc = window.__doppel.scene; if (sc) sc.dragging = false;
    if (cancel) return;
    // A tap (no drag) deploys near the hero; a drag deploys where it is dropped.
    if (!d.moved) controls.events.push({ type: 'deploy', slot: d.slot, screen: null });
    else if (e.clientY < handTop()) controls.events.push({ type: 'deploy', slot: d.slot, screen: { x: e.clientX, y: e.clientY } });
    else toast('Drag the card up onto your half of the arena');
  };
  window.addEventListener('pointerup', (e) => end(e));
  window.addEventListener('pointercancel', (e) => end(e, true));
  window.addEventListener('keydown', (e) => {
    const n = +e.key;
    if (n >= 1 && n <= 4 && !$('#hud').classList.contains('hidden')) controls.events.push({ type: 'deploy', slot: n - 1, screen: null });
  });
}

// in-app confirmation for anything that throws progress away
function confirmBox(text, yes) {
  const box = $('#confirm'); $('#confirm-text').textContent = text; box.classList.remove('hidden');
  $('#confirm-yes').onclick = () => { box.classList.add('hidden'); sfx.click(); yes(); };
  $('#confirm-no').onclick = () => { box.classList.add('hidden'); sfx.click(); };
  $('#confirm-no').focus();
}
const ui = createUI({
  $, profile, save, show, toast, sfx, confirm: confirmBox, esc, portraits: new Proxy({}, { get: (_, id) => portraits[id] }),
  start: (spec) => startMatch('spec', { spec }), home: () => renderHome(), watchSkins: (sid, brawler) => buySkin(sid, brawler),
  cloneStyle: () => cloneStyle(profile.cloneHistory),
});
// One "back" for the Escape key and the Android back button. false = nothing left to close.
function goBack() {
  const open = (id) => !$('#' + id).classList.contains('hidden');
  if (open('confirm')) { $('#confirm-no').click(); return true; }
  if (open('welcome')) return false;
  if (open('hud')) { if (tut) { $('#tut-skip').click(); return true; } pauseMatch(!open('pausemenu')); return true; }
  if (open('page')) { ui.back(); return true; }
  if (open('settings')) { $('#set-back').click(); return true; }
  if (!open('home')) { renderHome(); return true; }
  return false;
}
window.__doppelBack = goBack;
Object.assign(window.__doppel, { ui, toast });

function ready() {
  readHash();
  ensureQuests(profile);
  claimRoad(profile); // grant any milestones already reached (e.g. older saves)
  claimLevels(profile); checkAchievements(profile);
  if (!isUnlocked(profile, profile.selected)) profile.selected = 'blaster';
  if (!profile.name) ensureName();
  save();
  wire();
  applySettings();
  renderHome();
  if (!profile.tutorialDone && !friend) $('#welcome').classList.remove('hidden');
  game.loop.sleep();
  $('#loading').remove();
  // Offline / installable: cache the shell once the first screen is up.
  if (false && !native && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) { // the app ships its files
    watchForUpdates().catch(() => { /* file:// or blocked */ });
  }
  // test hooks (used by the automated checks)
  Object.assign(window.__doppel, { startMatch, renderHome, renderSelect, renderSkins, hud, show, renderDeck, renderCollection, renderSettings, startTutorial, renderQuests, renderRoad, ensureQuests, progressQuests, claimRoad, ROAD, SKINS, save, controls, musicPlaying, audioSfxOn: isSfxOn, renderSfx: renderSfxOffline, renderMusic: renderMusicOffline, audioVolumes: volumes, musicScene, cloneStyle, encodeClone, decodeClone, PRESETS, POOL, FOUNDERS, deckCards, cards, pauseMatch, leaveMatch, generateName });
}
