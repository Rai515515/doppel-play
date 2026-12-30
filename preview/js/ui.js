// The 4.0 screens: mode hub, campaign, match prep, fighter pages, profile, custom and training.
// Everything renders into one page shell (#page) with a title and a back button.
import { BRAWLERS, BRAWLER_IDS, ARENAS, MAX_LEVEL, upgradeCost, isUnlocked, equippedWeapon, equippedGear } from './data.js';
import { WEAPONS, GEAR, buildDef } from './roster.js';
import { DIFFICULTIES, DIFF_INFO } from './difficulty.js';
import { CHAPTERS, ENCOUNTERS, encounterById, starText, starCount, isOpen, totalStars, chapterCleared } from './campaign.js';
import { MUTATORS, CUSTOM_DEFAULT, campaignSpec, newCup, cupSpec, cupOpponent, CUP_ROUNDS, gauntletSpec, dailySpec, weeklySpec, eventSpec, customSpec, practiceSpec } from './modes.js';
import { encounterReward, chapterReward } from './settle.js';
import {
  SKINS, equippedSkin, masteryRank, MASTERY, rewardText, playerLevel, totals, ACHIEVEMENTS, fighterMissions, buyWeapon, buyGear, buyCosmetic,
  FRAMES, VICTORIES, ensureWeekly, weeklyDef,
} from './progress.js';

const DIFF_NAME = { easy: 'Easy', normal: 'Normal', hard: 'Hard', expert: 'Expert' };
const TYPE_NAME = { ko: 'Knockout', wipe: 'Squad battle', waves: 'Waves', holdout: 'Survive', core: 'Core control' };
const CONTROLS = { duel: 'Duel', duo: 'Mirror Duo', core: 'Core Rush', survival: 'Survival', wipe: 'Squad battle' };
const dayLeft = () => { const n = new Date(), e = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1); return Math.ceil((e - n) / 3600000); };

export function createUI(app) {
  const { $, profile, save, show, toast, sfx, confirm, esc, portraits, start, home, watchSkins } = app;
  const body = () => $('#page-body');
  let back = home;

  function page(title, html, onBack = hub, sub = '') {
    back = onBack;
    const same = $('#page').dataset.title === title;
    const at = body().scrollTop;
    $('#page').dataset.title = title;
    $('#page-title').textContent = title;
    $('#page-sub').textContent = sub;
    body().innerHTML = html;
    show('page');
    body().scrollTop = same ? at : 0; // re-rendering the same page keeps your place
  }
  const on = (sel, fn) => { for (const el of body().querySelectorAll(sel)) el.onclick = () => { sfx.click(); fn(el.dataset, el); }; };
  const seg = (name, options, value) => `<div class="seg wide" data-seg="${name}">${options.map(([v, label]) => `<button class="tap${v === value ? ' on' : ''}" data-v="${v}" aria-pressed="${v === value}">${label}</button>`).join('')}</div>`;
  const onSeg = (name, fn) => { for (const b of body().querySelectorAll(`[data-seg="${name}"] button`)) b.onclick = () => { sfx.click(); fn(b.dataset.v); }; };
  const diffSeg = () => seg('diff', DIFFICULTIES.map((d) => [d, DIFF_NAME[d]]), profile.difficulty);
  const wireDiff = (again) => onSeg('diff', (v) => { profile.difficulty = v; save(); again(); });
  const stars = (bits) => [0, 1, 2].map((i) => `<i class="star${bits & (1 << i) ? ' on' : ''}">★</i>`).join('');
  const tile = (go, icon, name, sub, extra = '') => `<button class="tile panel tap" data-go="${go}"><span class="ti">${icon}</span><span class="tx"><b>${name}</b><small>${sub}</small></span>${extra}</button>`;
  const face = (id, cls = '') => `<img class="face ${cls}" src="${portraits[id]}" alt="${BRAWLERS[id].name}">`;

  // ---------- hub ----------
  function hub() {
    const d = new Date(), daily = dailySpec(d, profile.difficulty), weekly = weeklySpec(d, profile.difficulty), ev = eventSpec(d, profile.difficulty);
    const done = (id) => (profile.claimed.includes(id) ? '<em class="ok">✔</em>' : '');
    page('Play', `
      ${tile('campaign', '🏆', 'Campaign', `${totalStars(profile.campaign)}/${ENCOUNTERS.length * 3} stars · 5 chapters`)}
      ${tile('quick', '⚔️', 'Quick Match', 'Ranked: Duel, Mirror Duo, Core Rush, Survival')}
      <div class="tgrid">
        ${tile('training', '🎯', 'Training', 'Practise moves safely')}
        ${tile('cup', '🥇', 'Tournament', profile.cup ? `${CUP_ROUNDS[profile.cup.round]} next` : '8 fighters, 3 rounds')}
        ${tile('gauntlet', '🔥', 'Gauntlet', profile.run ? `Streak ${profile.run.step}` : `Best ${profile.records.gauntlet || 0}`)}
        ${tile('custom', '🛠️', 'Custom', 'Your rules, no rewards')}
      </div>
      ${tile('daily', '📅', 'Daily Challenge', `${BRAWLERS[daily.player].name} · ${MUTATORS[daily.mutator].name} · ${dayLeft()}h left`, done(daily.id))}
      ${tile('weekly', '🗓️', 'Weekly Challenge', `8 waves as ${BRAWLERS[weekly.player].name}`, done(weekly.id))}
      ${tile('event', '✨', `Event: ${ev.title}`, 'Special rules, changes every week', done(ev.id))}
    `, home);
    const go = { campaign, quick: home, training, cup, gauntlet, custom, daily: () => challenge('daily'), weekly: () => challenge('weekly'), event: () => challenge('event') };
    on('[data-go]', (d) => go[d.go]());
  }

  // ---------- campaign ----------
  function campaign() {
    const html = diffSeg() + `<div class="hint center">Harder rivals think faster and pay ${DIFF_INFO[profile.difficulty].coins}× coins.</div>` + CHAPTERS.map((c) => {
      const open = c.id === 1 || chapterCleared(profile.campaign, c.id - 1);
      const rw = chapterReward(c.id);
      return `<div class="chap"><h3 class="outline">${c.id}. ${c.name}</h3><div class="hint">${c.blurb} ${profile.claimed.includes('chapter:' + c.id) ? '✔ Reward claimed' : `Clear it for ${rewardText(rw)}`}</div>` +
        c.encounters.map((e, i) => {
          const can = isOpen(profile.campaign, e.id);
          return `<button class="node panel tap${can ? '' : ' locked'}${i === 4 ? ' bossnode' : ''}" data-e="${e.id}" ${can ? '' : 'disabled'} style="--a:#${ARENAS[e.arena].theme.accent.toString(16).padStart(6, '0')}">
            <span class="num">${can ? i + 1 : '🔒'}</span><span class="tx"><b>${e.name}</b><small>${TYPE_NAME[e.type]} · ${e.teaches}</small></span><span class="st">${stars(profile.campaign[e.id] || 0)}</span></button>`;
        }).join('') + (open ? '' : '<div class="hint">Finish the previous chapter to open this one.</div>') + '</div>';
    }).join('');
    page('Campaign', html, hub, `${totalStars(profile.campaign)} ★`);
    wireDiff(campaign);
    on('[data-e]', (d) => brief(d.e));
    const next = ENCOUNTERS.find((e) => isOpen(profile.campaign, e.id) && !(profile.campaign[e.id] & 1));
    if (next && !body().dataset.seen) { const el = body().querySelector(`[data-e="${next.id}"]`); if (el && next.chapter > 1) el.scrollIntoView({ block: 'center' }); }
  }

  // ---------- match prep ----------
  function loadoutRow(id) {
    const w = WEAPONS[id].find((x) => x.id === equippedWeapon(profile, id)), g = GEAR.find((x) => x.id === equippedGear(profile, id));
    return `<div class="loadout panel">${face(id)}<div class="tx"><b>${BRAWLERS[id].name}</b><small>Power ${profile.levels[id]} · ${w.name} · ${g.name}</small></div><button class="btn small blue tap" data-fighter="${id}">Loadout</button></div>`;
  }
  const info = (arena) => `<div class="hint"><b>${ARENAS[arena].name}.</b> ${ARENAS[arena].blurb}</div>`;
  const startBtn = (label = 'START') => `<button class="battle inline tap" id="pg-start"><div class="bt">${label}</div></button>`;
  const wireStart = (fn) => { const b = body().querySelector('#pg-start'); if (b) b.onclick = () => { sfx.click(); fn(); }; };
  function fighterStrip(current) {
    return `<div class="strip">${BRAWLER_IDS.filter((id) => isUnlocked(profile, id)).map((id) => `<button class="tap${id === current ? ' on' : ''}" data-pick="${id}" aria-label="Play ${BRAWLERS[id].name}">${face(id)}</button>`).join('')}</div>`;
  }
  const wirePick = (again) => on('[data-pick]', (d) => { profile.selected = d.pick; save(); again(); });

  function brief(id) {
    const e = encounterById(id), c = CHAPTERS[e.chapter - 1];
    const bits = profile.campaign[id] || 0, sel = profile.selected;
    const foes = e.foes.map((f) => `<span class="foe">${face(f.mirror ? sel : f.brawler)}<small>${f.name || BRAWLERS[f.brawler].name}</small></span>`).join('');
    page(e.name, `
      <div class="panel cyan pad"><div class="kicker">${c.name} · ${TYPE_NAME[e.type]}</div><p>${e.brief}</p>${info(e.arena)}</div>
      <div class="foes">${foes}</div>
      ${e.lives ? `<div class="hint center">You have ${e.lives} li${e.lives > 1 ? 'ves' : 'fe'}${e.allies ? ` and ${e.allies.length} all${e.allies.length > 1 ? 'ies' : 'y'}` : ''}.</div>` : ''}
      <ul class="goals">${[0, 1, 2].map((i) => `<li class="${bits & (1 << i) ? 'on' : ''}">★ ${starText(e, i)}</li>`).join('')}</ul>
      <div class="hint center">${profile.claimed.includes('clear:' + id) ? 'Replay for coins and missing stars.' : `First clear: ${rewardText(encounterReward(e))}`}</div>
      ${diffSeg()}${fighterStrip(sel)}${loadoutRow(sel)}${startBtn()}
    `, campaign);
    wireDiff(() => brief(id)); wirePick(() => brief(id));
    on('[data-fighter]', (d) => fighter(d.fighter, () => brief(id)));
    wireStart(() => start({ ...campaignSpec(id, { ...profile, mirrorStyle: app.cloneStyle() }, profile.difficulty), player: profile.selected }));
  }

  function challenge(kind) {
    const make = { daily: dailySpec, weekly: weeklySpec, event: eventSpec }[kind];
    const spec = make(new Date(), profile.difficulty);
    const player = spec.player || profile.selected;
    const claimed = profile.claimed.includes(spec.id);
    page(spec.title, `
      <div class="panel cyan pad"><p>${spec.brief}</p>${info(spec.arena)}</div>
      <div class="hint center">${claimed ? '✔ Reward claimed. Play again for coins.' : `Win once for ${rewardText(spec.reward)}`}</div>
      ${diffSeg()}${spec.player ? `<div class="loadout panel">${face(player)}<div class="tx"><b>${BRAWLERS[player].name}</b><small>Chosen for you${isUnlocked(profile, player) ? '' : ' · free trial'}</small></div></div>` : fighterStrip(player) + loadoutRow(player)}
      ${startBtn()}
    `, hub);
    wireDiff(() => challenge(kind)); wirePick(() => challenge(kind));
    on('[data-fighter]', (d) => fighter(d.fighter, () => challenge(kind)));
    wireStart(() => start({ player, ...make(new Date(), profile.difficulty) }));
  }

  // ---------- tournament ----------
  function cup() {
    const C = profile.cup;
    if (!C) {
      page('Tournament', `<div class="panel cyan pad"><p>Eight fighters, three knockout rounds. One loss and you are out. The final is first to 3.</p><div class="hint">Champion prize: ${Math.round(400 * DIFF_INFO[profile.difficulty].coins)} coins, 60 shards and 200 XP.</div></div>
        ${diffSeg()}${fighterStrip(profile.selected)}${loadoutRow(profile.selected)}${startBtn('ENTER')}`, hub);
      wireDiff(cup); wirePick(cup); on('[data-fighter]', (d) => fighter(d.fighter, cup));
      wireStart(() => { profile.cup = newCup(profile.selected, profile.difficulty, 1 + Math.floor(Math.random() * 2147483000)); save(); cup(); });
      return;
    }
    const slot = (id, you) => `<div class="slot${you ? ' you' : ''}">${face(id)}<small>${BRAWLERS[id].name}</small></div>`;
    const foe = cupOpponent(C);
    page('Tournament', `
      <div class="rounds">${CUP_ROUNDS.map((n, i) => `<span class="${i < C.round ? 'done' : i === C.round ? 'now' : ''}">${n}</span>`).join('')}</div>
      <div class="bracket">${C.field.map((id, i) => slot(id, i === 0)).join('')}</div>
      <div class="vs panel">${face(C.brawler)}<b class="outline">VS</b>${face(foe)}</div>
      <div class="hint center">${DIFF_NAME[C.diff]} · ${BRAWLERS[foe].name}: ${BRAWLERS[foe].role}</div>
      ${startBtn('FIGHT')}<button class="btn small ghost tap" id="pg-drop">Withdraw</button>`, hub);
    wireStart(() => start(cupSpec(C)));
    on('#pg-drop', () => confirm('Withdraw from this Tournament? Your progress in it is lost.', () => { profile.cup = null; save(); cup(); }));
  }

  // ---------- gauntlet ----------
  function gauntlet() {
    const R = profile.run;
    if (!R) {
      page('Gauntlet', `<div class="panel cyan pad"><p>Rivals come one at a time and get stronger. Your wounds carry over (you recover 30% after each win). No clone cards.</p><div class="hint">Best streak: ${profile.records.gauntlet || 0}</div></div>
        ${diffSeg()}${fighterStrip(profile.selected)}${loadoutRow(profile.selected)}${startBtn('BEGIN')}`, hub);
      wireDiff(gauntlet); wirePick(gauntlet); on('[data-fighter]', (d) => fighter(d.fighter, gauntlet));
      wireStart(() => { profile.run = { brawler: profile.selected, seed: 1 + Math.floor(Math.random() * 2147483000), step: 0, hp: 1, diff: profile.difficulty }; save(); gauntlet(); });
      return;
    }
    const spec = gauntletSpec(R);
    page('Gauntlet', `
      <div class="big-num outline">${R.step}</div><div class="hint center">rivals beaten · ${DIFF_NAME[R.diff]}</div>
      <div class="hpbar" role="meter" aria-label="Health carried over" aria-valuenow="${Math.round(R.hp * 100)}"><i style="width:${Math.round(R.hp * 100)}%"></i><span>${Math.round(R.hp * 100)}% health</span></div>
      <div class="vs panel">${face(R.brawler)}<b class="outline">VS</b>${face(spec.enemy.brawler)}</div>
      ${info(spec.arena)}${startBtn('FIGHT')}<button class="btn small ghost tap" id="pg-drop">End run</button>`, hub);
    wireStart(() => start(gauntletSpec(profile.run)));
    on('#pg-drop', () => confirm('End this Gauntlet run? Your streak resets.', () => { profile.run = null; save(); gauntlet(); }));
  }

  // ---------- custom and training ----------
  let custom_ = { ...CUSTOM_DEFAULT };
  const select = (name, label, options, value) => `<label for="f-${name}">${label}</label><select id="f-${name}" data-f="${name}">${options.map(([v, t]) => `<option value="${v}"${String(v) === String(value) ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
  const wireForm = (obj, again) => { for (const el of body().querySelectorAll('[data-f]')) el.onchange = () => { const v = el.value; obj[el.dataset.f] = /^-?\d+$/.test(v) ? +v : v; again(); }; };
  const fighterOptions = BRAWLER_IDS.map((id) => [id, BRAWLERS[id].name]);
  const arenaOptions = Object.keys(ARENAS).map((id) => [id, ARENAS[id].name]);
  const diffOptions = DIFFICULTIES.map((d) => [d, DIFF_NAME[d]]);

  function custom() {
    const c = custom_;
    page('Custom Match', `<div class="setgrid panel cyan">
      ${select('gameMode', 'Mode', Object.entries(CONTROLS), c.gameMode)}
      ${select('arena', 'Arena', arenaOptions, c.arena)}
      ${select('difficulty', 'Difficulty', diffOptions, c.difficulty)}
      ${select('foe', 'First opponent', fighterOptions, c.foe)}
      ${select('foes', 'Opponents', [[1, '1'], [2, '2'], [3, '3']], c.foes)}
      ${select('allies', 'Allies', [[0, 'None'], [1, '1'], [2, '2']], c.allies)}
      ${select('mutator', 'Rule', [['', 'Standard'], ...Object.entries(MUTATORS).map(([k, m]) => [k, m.name])], c.mutator)}
      ${select('score', 'Score to win', [[1, '1'], [3, '3'], [5, '5'], [7, '7']], c.score)}
      ${select('traps', 'Traps', [[-1, 'Off'], [0, 'Few'], [1, 'Some'], [2, 'Many']], c.traps)}
    </div>${c.mutator ? `<div class="hint center">${MUTATORS[c.mutator].desc}</div>` : ''}
    ${fighterStrip(profile.selected)}${loadoutRow(profile.selected)}${startBtn()}<div class="hint center">Custom matches earn nothing and change no statistics.</div>`, hub);
    wireForm(custom_, custom); wirePick(custom); on('[data-fighter]', (d) => fighter(d.fighter, custom));
    wireStart(() => start({ ...customSpec(custom_), player: profile.selected }));
  }

  let train = { foe: 'brute', arena: 'classic', fight: 0, infinite: 1 };
  function training() {
    const sel = profile.selected, B = BRAWLERS[sel];
    page('Training', `<div class="setgrid panel cyan">
      ${select('foe', 'Opponent', fighterOptions, train.foe)}
      ${select('fight', 'Behaviour', [[0, 'Stand and dodge a little'], [1, 'Fights back']], train.fight)}
      ${select('arena', 'Arena', arenaOptions, train.arena)}
      ${select('infinite', 'Energy, skill, Super', [[1, 'Always ready'], [0, 'Normal']], train.infinite)}
    </div>
    <div class="panel pad"><div class="kicker">${B.name}</div>
      <p><b>Attack</b> is automatic when a target is in reach. <b>Move</b> to aim your position.</p>
      <p><b>${B.skill.name}</b> (SKILL, Q): ${B.skill.desc}</p>
      <p><b>${B.super.name}</b> (SUPER, E): ${B.super.desc}</p>
      <p>You cannot die here. Leave with ✕ (twice) or the pause menu.</p></div>
    ${fighterStrip(sel)}${loadoutRow(sel)}${startBtn()}`, hub);
    wireForm(train, training); wirePick(training); on('[data-fighter]', (d) => fighter(d.fighter, training));
    wireStart(() => start({ ...practiceSpec(train), player: profile.selected }));
  }

  // ---------- one fighter: stats, kit, weapons, equipment, looks, mastery ----------
  function fighter(id, from) {
    const B = BRAWLERS[id], un = isUnlocked(profile, id), lvl = profile.levels[id];
    const again = () => fighter(id, from);
    const def = buildDef(id, equippedWeapon(profile, id), equippedGear(profile, id)), power = 1 + 0.08 * (lvl - 1);
    const mr = masteryRank(profile.mastery[id]), S = profile.stats[id], cost = upgradeCost(lvl);
    const bar = (label, v, max) => `<div class="statline"><span>${label}</span><i><b style="width:${Math.min(100, Math.round(100 * v / max))}%"></b></i><em>${Math.round(v)}</em></div>`;
    const item = (kind, x, equipped, owned, lock) => `<button class="item panel tap${equipped ? ' sel' : ''}" data-${kind}="${x.id}"><span class="tx"><b>${x.name}</b><small>${x.desc}</small></span><span class="price">${equipped ? '✔ On' : owned ? 'Equip' : lock || `${x.cost} coins`}</span></button>`;
    const skins = [null, ...SKINS.filter((k) => k.brawler === id)];
    page(B.name, `
      <div class="hero-card panel cyan">${face(id, un ? '' : 'dim')}<div class="tx"><div class="kicker">${B.role}</div><p>${B.desc}</p>${un ? `<small>Power ${lvl}/${MAX_LEVEL}</small>` : `<small>🔒 ${B.unlock} trophies${B.chapter ? ` or clear Chapter ${B.chapter}` : ''}</small>`}</div></div>
      <div class="panel pad">${bar('Health', def.hp * power, 9000)}${bar('Damage per hit', def.attack.dmg * (def.attack.count || 1) * power, 2200)}${bar('Range', def.attack.range, 700)}${bar('Speed', def.speed, 340)}${bar('Reload (lower is faster)', def.reload * 100, 220)}</div>
      <div class="panel pad"><p><b>${B.skill.name}</b> · skill, ${B.skill.cd}s<br>${B.skill.desc}</p><p><b>${B.super.name}</b> · Super<br>${B.super.desc}</p></div>
      ${un ? `<div class="row">${profile.selected === id ? '<button class="btn small ghost" disabled>Selected</button>' : '<button class="btn small yellow tap" id="pg-sel">Select</button>'}
        <button class="btn small blue tap" id="pg-up" ${lvl >= MAX_LEVEL || profile.coins < cost ? 'disabled' : ''}>${lvl >= MAX_LEVEL ? 'MAX power' : `⬆ Power · ${cost} coins`}</button></div>` : ''}
      <h3 class="outline">Mastery: ${mr.title}</h3>
      <div class="mast"><i><b style="width:${Math.round(mr.frac * 100)}%"></b></i><span>${mr.next ? `${mr.xp}/${mr.next.xp} XP to ${mr.next.title}` : `${mr.xp} XP · maximum`}</span></div>
      ${fighterMissions(id).map((m) => goalRow(m)).join('')}
      <h3 class="outline">Weapon</h3>
      ${WEAPONS[id].map((w) => item('w', w, equippedWeapon(profile, id) === w.id, !w.cost || profile.ownedWeapons.includes(w.id), mr.rank < w.mastery ? `🔒 ${MASTERY[w.mastery].title}` : '')).join('')}
      <h3 class="outline">Equipment</h3>
      ${GEAR.map((g) => item('g', g, equippedGear(profile, id) === g.id, !g.cost || profile.ownedGear.includes(g.id), playerLevel(profile.xp).level < g.level ? `🔒 Level ${g.level}` : '')).join('')}
      <h3 class="outline">Skin</h3>
      <div class="skins big">${skins.map((k) => {
        const own = !k || profile.skins.includes(k.id), col = k ? '#' + k.glow.toString(16).padStart(6, '0') : '#29e3ff';
        return `<button class="${(equippedSkin(profile, id) || null) === k ? 'on' : ''} ${own ? '' : 'lockd'}" data-skin="${k ? k.id : ''}" aria-label="${k ? k.name : 'Default'} skin" title="${k ? `${k.name} · ${k.cost} ${k.currency}` : 'Default'}" style="background:radial-gradient(${col}, #05060f 75%)"></button>`; }).join('')}</div>
      <h3 class="outline">Record</h3>
      <div class="rs-grid">${[['matches', S?.matches || 0], ['wins', S?.wins || 0], ['KOs', S?.kos || 0], ['win rate', S?.matches ? Math.round(100 * S.wins / S.matches) + '%' : '–'], ['skills used', S?.skills || 0], ['best streak', S?.bestStreak || 0]].map(([l, v]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>
    `, from, `${profile.coins} coins`);
    on('#pg-sel', () => { profile.selected = id; save(); again(); });
    on('#pg-up', () => { if (profile.coins < cost || lvl >= MAX_LEVEL) return; profile.coins -= cost; profile.levels[id]++; save(); sfx.superReady(); toast(`${B.name} is now Power ${lvl + 1}!`); again(); });
    on('[data-w]', (d) => { if (!un) return toast('Unlock this fighter first'); const err = buyWeapon(profile, id, d.w); if (err) toast(err); else save(); again(); });
    on('[data-g]', (d) => { if (!un) return toast('Unlock this fighter first'); const err = buyGear(profile, id, d.g); if (err) toast(err); else save(); again(); });
    on('[data-skin]', (d) => { if (!un) return toast('Unlock this fighter first'); watchSkins(d.skin, id); again(); });
  }

  // ---------- profile, achievements, history, cosmetics ----------
  function goalRow(m) {
    const done = profile.achievements.includes(m.id), v = Math.min(m.goal, m.value(profile));
    return `<div class="quest panel${done ? ' done' : ''}"><div class="qt"><div>${m.name}</div><small>${m.desc}</small><div class="bar"><i style="width:${Math.round(100 * (done ? 1 : v / m.goal))}%"></i></div></div><div class="rw">${done ? '✔ done' : `${v}/${m.goal}`}<br><small>${rewardText(m.reward)}</small></div></div>`;
  }
  let tab = 'stats';
  function profilePage() {
    const L = playerLevel(profile.xp), T = totals(profile);
    const cell = (l, v) => `<div><b>${v}</b><span>${l}</span></div>`;
    let html = `<div class="hero-card panel cyan" style="--frame:${FRAMES[profile.frame]?.css || 'transparent'}"><div class="framed">${face(profile.selected)}</div><div class="tx"><div class="kicker">${esc(profile.title || 'Newcomer')}</div><b class="pname">${esc(profile.name)}</b><small>Account level ${L.level} · ${L.into}/${L.need} XP</small><div class="mast"><i><b style="width:${Math.round(100 * L.into / L.need)}%"></b></i></div></div></div>
      ${seg('tab', [['stats', 'Stats'], ['goals', 'Awards'], ['history', 'History'], ['looks', 'Looks']], tab)}`;
    if (tab === 'stats') {
      html += `<div class="rs-grid">${cell('matches', T.matches)}${cell('wins', T.wins)}${cell('losses', T.losses)}${cell('win rate', T.matches ? Math.round(100 * T.wins / T.matches) + '%' : '–')}${cell('KOs', T.kos)}${cell('knocked out', T.downs)}${cell('damage', T.dealt)}${cell('damage taken', T.taken)}${cell('healed', T.healed)}${cell('Supers', T.supers)}${cell('skills', T.skills)}${cell('blocked', T.blocked)}</div>
        <div class="rs-grid">${cell('minutes played', Math.round(T.seconds / 60))}${cell('campaign stars', totalStars(profile.campaign))}${cell('cups won', profile.records.cups || 0)}${cell('best gauntlet', profile.records.gauntlet || 0)}${cell('best waves', Math.max(0, ...Object.values(profile.survivalBest)))}${cell('clones', profile.cards.length)}</div>
        <div class="hint center">Statistics count from version 4.0 onward.</div>`;
    } else if (tab === 'goals') {
      html += `<div class="hint center">${profile.achievements.filter((a) => ACHIEVEMENTS.some((x) => x.id === a)).length}/${ACHIEVEMENTS.length} achievements · fighter missions are on each fighter's page</div>` + ACHIEVEMENTS.map(goalRow).join('');
    } else if (tab === 'history') {
      html += profile.history.length ? profile.history.map((h) => `<div class="hrow panel ${h.result}">${face(h.b)}<div class="tx"><b>${h.result === 'win' ? 'Won' : h.result === 'loss' ? 'Lost' : 'Draw'} vs ${esc(h.foe || '—')}</b><small>${esc(h.mode)} · ${esc(ARENAS[h.arena]?.name || h.arena)} · ${DIFF_NAME[h.diff] || ''} · ${h.seconds}s · ${h.kos} KOs · ${h.dealt} damage</small></div></div>`).join('') : '<div class="hint center">No matches yet.</div>';
    } else {
      const w = ensureWeekly(profile);
      html += `<h3 class="outline">Titles</h3><div class="chips">${['', ...profile.titles].map((t) => `<button class="chip tap${profile.title === t ? ' on' : ''}" data-title="${esc(t)}">${esc(t || 'Newcomer')}</button>`).join('')}</div>
        <h3 class="outline">Profile frames</h3><div class="chips">${[['', { name: 'None' }], ...Object.entries(FRAMES)].map(([k, f]) => `<button class="chip tap${profile.frame === k ? ' on' : ''}" data-frame="${k}" style="border-color:${f.css || '#666'}">${f.name}${!k || profile.frames.includes(k) ? '' : f.cost ? ` · ${f.cost}◆` : ' · 🔒 earned'}</button>`).join('')}</div>
        <h3 class="outline">Victory celebration</h3><div class="chips">${Object.entries(VICTORIES).map(([k, v]) => `<button class="chip tap${(profile.victory || 'hop') === k ? ' on' : ''}" data-vic="${k}">${v.name}${k === 'hop' || profile.victories.includes(k) ? '' : ` · ${v.cost}◆`}</button>`).join('')}</div>
        <div class="hint center">Cosmetics change looks only. Weekly missions: ${w.list.filter((x) => x.done).length}/${w.list.length} done.</div>`;
    }
    page('Profile', html, home, `${profile.shards} ◆`);
    onSeg('tab', (v) => { tab = v; profilePage(); });
    on('[data-title]', (d) => { profile.title = d.title; save(); profilePage(); });
    on('[data-frame]', (d) => { if (!d.frame) profile.frame = ''; else { const err = buyCosmetic(profile, 'frame', d.frame); if (err) return toast(err); } save(); profilePage(); });
    on('[data-vic]', (d) => { const err = buyCosmetic(profile, 'victory', d.vic); if (err) return toast(err); save(); profilePage(); });
  }

  // weekly missions shown under the daily quests
  function weeklyHTML() {
    return '<h3 class="outline">This week</h3>' + ensureWeekly(profile).list.map((it) => { const d = weeklyDef(it.id);
      return d ? `<div class="quest panel cyan${it.done ? ' done' : ''}" data-w="${it.id}"><div class="qt"><div>${d.text}</div><div class="bar"><i style="width:${(100 * it.progress / d.goal).toFixed(0)}%"></i></div></div><div class="rw">${it.done ? '✔ done' : `${it.progress}/${d.goal}`}<br><small>${rewardText(d)}</small></div></div>` : ''; }).join('');
  }

  $('#page-back').onclick = () => { sfx.click(); back(); };
  return { hub, campaign, brief, challenge, cup, gauntlet, custom, training, fighter, profile: profilePage, weeklyHTML, isOpenPage: () => !$('#page').classList.contains('hidden'), back: () => back() };
}
export const starsHTML = (bits) => [0, 1, 2].map((i) => `<i class="star${bits & (1 << i) ? ' on' : ''}">★</i>`).join('');
export { starCount };
