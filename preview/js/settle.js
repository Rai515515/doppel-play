// What one finished match is worth, for every mode. Pure: it only changes the profile object it is given.
import { BRAWLERS, BRAWLER_IDS, isUnlocked } from './data.js';
import { DIFF_INFO } from './difficulty.js';
import { matchCoins } from './modes.js';
import { CHAPTERS, encounterById, starsFor, starCount, chapterCleared, ENCOUNTERS } from './campaign.js';
import { claim, claimRoad, claimLevels, checkAchievements, recordMatch, addMastery, progressQuests, progressWeekly, rewardText } from './progress.js';

export const RANKED = ['ladder', 'duo', 'core'];
export const encounterReward = (e) => ({ coins: 80 + 20 * e.chapter, xp: 40 + 10 * e.chapter });
export const chapterReward = (c) => ({ coins: 300 * c, shards: 50 + 10 * c, xp: 100 * c, brawler: CHAPTERS[c - 1].unlocks });

// ctx: { mode, spec, brawler, gameMode, arena, foe, captured, t }
export function settleMatch(profile, ctx, r) {
  const { mode, spec, brawler } = ctx;
  const out = { dT: 0, dC: 0, xp: 0, lines: [], mastery: null, stars: 0, newStars: 0, next: null, record: false };
  const scored = mode !== 'sim' && mode !== 'tutorial' && !(spec && (spec.kind === 'custom' || spec.kind === 'practice'));
  if (!scored) return out;
  const diff = spec ? spec.difficulty : profile.difficulty || 'normal';
  const mult = spec ? (DIFF_INFO[diff] || DIFF_INFO.normal).coins : 1;
  const win = r.result === 'win';
  const unlockedBefore = BRAWLER_IDS.filter((id) => isUnlocked(profile, id));

  if (RANKED.includes(mode)) out.dT = win ? 8 : r.result === 'loss' ? -5 : 0;
  if (mode === 'survival') out.dC = 10 * r.waves;
  else if (spec) out.dC = matchCoins(r, diff);
  else out.dC = Math.round(((win ? 25 : r.result === 'draw' ? 15 : 10) + 3 * Math.min(20, r.playerKOs || 0)) / (RANKED.includes(mode) ? 1 : 2));
  out.xp = Math.round(((win ? 40 : r.result === 'draw' ? 25 : 20) + 2 * Math.min(20, r.playerKOs || 0)) * mult);
  profile.trophies = Math.max(0, profile.trophies + out.dT);
  profile.coins += out.dC;
  profile.xp = (profile.xp || 0) + out.xp;
  profile.matches++;
  out.mastery = addMastery(profile, brawler, { result: r.result, kos: r.pstats.kos });
  recordMatch(profile, { brawler, result: r.result, match: r.match, t: ctx.t || Date.now(), mode: spec ? spec.kind : mode, arena: ctx.arena, foe: ctx.foe, diff });
  const records = (profile.records = profile.records || {});
  const best = (k, v) => { if (v > (records[k] || 0)) { records[k] = v; out.record = true; } };

  if (mode === 'survival') {
    out.record = (profile.survivalBest[brawler] || 0) < r.waves;
    if (out.record) profile.survivalBest[brawler] = r.waves;
  }

  if (spec && spec.kind === 'campaign') {
    const e = encounterById(spec.id);
    const had = profile.campaign[e.id] || 0, got = starsFor(e, r);
    out.stars = got; out.newStars = starCount(got & ~had);
    if (got) profile.campaign[e.id] = had | got;
    if (win && claim(profile, 'clear:' + e.id, encounterReward(e))) out.lines.push(`First clear: ${rewardText(encounterReward(e))}`);
    if (out.newStars) { profile.shards += 10 * out.newStars; out.lines.push(`${out.newStars} new star${out.newStars > 1 ? 's' : ''}: +${10 * out.newStars} shards`); }
    if (win && chapterCleared(profile.campaign, e.chapter) && claim(profile, 'chapter:' + e.chapter, chapterReward(e.chapter))) {
      out.lines.push(`Chapter ${e.chapter} complete: ${rewardText(chapterReward(e.chapter))}`);
    }
    const i = ENCOUNTERS.findIndex((x) => x.id === e.id);
    out.next = win && ENCOUNTERS[i + 1] ? ENCOUNTERS[i + 1].id : null;
  }

  if (spec && spec.kind === 'cup' && profile.cup) {
    if (!win) { out.lines.push('Knocked out of the Tournament.'); profile.cup = null; }
    else if (profile.cup.round < 2) { profile.cup.round++; out.next = 'cup'; }
    else {
      const prize = { coins: Math.round(400 * mult), shards: 60, xp: 200 };
      profile.coins += prize.coins; profile.shards += prize.shards; profile.xp += prize.xp;
      records.cups = (records.cups || 0) + 1;
      out.lines.push(`Tournament champion: ${rewardText(prize)}`);
      profile.cup = null;
    }
  }

  if (spec && spec.kind === 'gauntlet' && profile.run) {
    if (!win) { out.lines.push(`Gauntlet over: ${profile.run.step} rival${profile.run.step === 1 ? '' : 's'} beaten.`); profile.run = null; }
    else {
      profile.run.step++;
      profile.run.hp = Math.min(1, Math.max(0.05, r.hpLeft) + 0.3);
      const c = Math.round((20 + 10 * Math.min(20, profile.run.step)) * mult);
      profile.coins += c; out.lines.push(`Gauntlet streak ${profile.run.step}: +${c} coins`);
      best('gauntlet', profile.run.step);
      out.next = 'gauntlet';
    }
  }

  if (spec && (spec.kind === 'daily' || spec.kind === 'weekly' || spec.kind === 'event') && win) {
    if (claim(profile, spec.id, spec.reward)) out.lines.push(`${spec.title} reward: ${rewardText(spec.reward)}`);
    else out.lines.push('Reward already claimed. Come back when the challenge changes.');
  }

  const q = { ...r.pstats, mode: ctx.gameMode, result: r.result, waves: r.waves, captured: !!ctx.captured, kind: spec ? spec.kind : mode, diff };
  for (const d of progressQuests(profile, q)) out.lines.push(`Quest done: ${d.text} (+${d.coins} coins, +${d.shards} shards)`);
  for (const d of progressWeekly(profile, q)) out.lines.push(`Weekly mission: ${d.text} (${rewardText(d)})`);
  for (const m of claimRoad(profile)) out.lines.push(`Trophy road ${m.at}: ${rewardText(m)}`);
  if (out.mastery) for (const u of out.mastery.ups) out.lines.push(`${BRAWLERS[brawler].name} mastery: ${u.title}! (+${u.coins || 0} coins${u.shards ? `, +${u.shards} shards` : ''})`);
  for (const a of checkAchievements(profile)) out.lines.push(`Achievement: ${a.name} (${rewardText(a.reward)})`);
  for (const l of claimLevels(profile)) out.lines.push(`Account level ${l.level}: ${rewardText(l)}`);
  for (const id of BRAWLER_IDS) if (!unlockedBefore.includes(id) && isUnlocked(profile, id)) out.lines.push(`🔓 ${BRAWLERS[id].name} unlocked!`);
  return out;
}
