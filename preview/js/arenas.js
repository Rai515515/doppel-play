// Arena geometry, hazards and identity. Pure data.
// Layouts are written in "landscape" coordinates (1400 x 900, my side on the LEFT) for MY half; the
// loader mirrors them for the enemy and rotates everything for the portrait screen. `centre` is not mirrored.
// Trap tier t: 0 = always, 1 = 60+ trophies / mid campaign, 2 = 150+ / late.
//   spike / laser / gas / pad as in 3.x.  ice: a slick patch (always on) that keeps you sliding.

const sp = (x, y, t = 0, ph = 0) => ({ k: 'spike', x, y, t, ph });
const gas = (x, y, t = 0, r) => ({ k: 'gas', x, y, t, r });
const pad = (x, y, dx, dy, t = 0) => ({ k: 'pad', x, y, dx, dy, t });
const las = (x1, y1, x2, y2, t = 0, ph = 0) => ({ k: 'laser', x1, y1, x2, y2, t, ph });
const ice = (x, y, r = 85, t = 0) => ({ k: 'ice', x, y, r, t });

export const ARENA_DATA = {
  classic: {
    name: 'Neon Yard', blurb: 'The training court. Fair lanes, a little of everything.',
    half: [[300, 170, 60, 170], [300, 560, 60, 170], [470, 400, 130, 100], [560, 120, 160, 50], [560, 730, 160, 50]],
    bushes: [[150, 60, 130, 110], [150, 730, 130, 110], [400, 330, 70, 240], [600, 230, 100, 110], [600, 560, 100, 110]],
    centre: [[665, 420, 70, 60]],
    traps: { half: [sp(430, 250), pad(330, 450, 0.857, 0.514), gas(520, 640, 1), sp(430, 650, 1, 1.5)], centre: [las(700, 180, 700, 380, 2), las(700, 520, 700, 720, 2, 2)] },
    theme: { floor: '#3c4672', outer: '#080b1a', accent: '#29e3ff', accent2: '#ff3d8b', wall: 0xb9c8ff, trim: 0x29e3ff, bush: 0x78a98a }, ambient: 'motes',
  },
  foundry: {
    name: 'Foundry', blurb: 'An open hall with pillars. Room to be surrounded.',
    half: [[260, 140, 64, 64], [260, 696, 64, 64], [470, 300, 64, 64], [470, 536, 64, 64], [640, 160, 64, 64], [640, 676, 64, 64]],
    bushes: [[110, 380, 110, 140], [380, 60, 140, 90], [380, 750, 140, 90]],
    centre: [[668, 418, 64, 64]],
    traps: { half: [sp(380, 450), pad(560, 450, 0, 1), gas(560, 790, 1), sp(310, 580, 1, 1.5)], centre: [las(700, 240, 700, 400, 2), las(700, 500, 700, 660, 2, 2)] },
    theme: { floor: '#57433c', outer: '#120a08', accent: '#ff9a3d', accent2: '#ffd23f', wall: 0xffc4a0, trim: 0xff8a2a, bush: 0x9a9a62 }, ambient: 'embers',
  },
  crossroads: {
    name: 'Crossroads', blurb: 'Lanes that funnel into an open plaza.',
    half: [[250, 120, 200, 50], [250, 730, 200, 50], [420, 300, 50, 120], [420, 480, 50, 120], [560, 60, 50, 170], [560, 670, 50, 170]],
    bushes: [[120, 250, 110, 120], [120, 530, 110, 120], [470, 400, 90, 100]],
    centre: [],
    traps: { half: [sp(340, 220), pad(330, 450, 1, 0), gas(640, 290, 1, 60), sp(480, 650, 1, 1.5)], centre: [las(700, 180, 700, 320, 2), las(700, 580, 700, 720, 2, 2)] },
    theme: { floor: '#3a3566', outer: '#0b0818', accent: '#b98bff', accent2: '#57ffd0', wall: 0xd9c4ff, trim: 0xb36bff, bush: 0x6fa6a0 }, ambient: 'motes',
  },
  frost: {
    name: 'Frost Relay', blurb: 'A frozen antenna field. The slick patches carry you further than you meant.',
    half: [[280, 250, 120, 60], [280, 590, 120, 60], [480, 100, 60, 150], [480, 650, 60, 150], [580, 420, 60, 60]],
    bushes: [[120, 90, 120, 100], [120, 710, 120, 100], [420, 410, 90, 80]],
    centre: [[670, 250, 60, 110], [670, 540, 60, 110]],
    traps: { half: [ice(380, 450, 80), ice(620, 170, 75), sp(380, 700, 1), sp(620, 730, 2, 1.2)], centre: [ice(700, 450, 105)] },
    theme: { floor: '#35617a', outer: '#06131d', accent: '#9ff3ff', accent2: '#ffffff', wall: 0xd6f4ff, trim: 0x9ff3ff, bush: 0x86b7bd }, ambient: 'snow',
  },
  reactor: {
    name: 'Reactor Core', blurb: 'Timed beams around a live core. Count the beat before you cross.',
    half: [[300, 330, 60, 60], [300, 510, 60, 60], [460, 180, 140, 50], [460, 670, 140, 50], [540, 390, 50, 120]],
    bushes: [[130, 390, 100, 120], [360, 80, 100, 90], [360, 730, 100, 90]],
    centre: [],
    traps: { half: [las(420, 250, 420, 390), las(420, 510, 420, 650, 1, 2), gas(640, 100, 1, 60), sp(250, 200, 2)], centre: [las(610, 450, 790, 450, 0, 1), las(700, 80, 700, 300, 1, 3), las(700, 600, 700, 820, 1, 0.5)] },
    theme: { floor: '#4a3350', outer: '#12040f', accent: '#ff3d8b', accent2: '#ffd23f', wall: 0xffc4e4, trim: 0xff3d8b, bush: 0x9b7f9f }, ambient: 'embers',
  },
  jungle: {
    name: 'Overgrowth', blurb: 'A reclaimed server farm. Cover everywhere, sight lines nowhere.',
    half: [[330, 200, 70, 70], [330, 630, 70, 70], [520, 320, 50, 100], [520, 480, 50, 100]],
    bushes: [[140, 120, 150, 140], [140, 640, 150, 140], [230, 390, 150, 120], [420, 60, 120, 120], [420, 720, 120, 120], [430, 380, 80, 140], [610, 200, 90, 110], [610, 590, 90, 110]],
    centre: [[670, 415, 60, 70]],
    traps: { half: [gas(520, 220, 0, 65), gas(520, 690, 1, 65), sp(300, 450, 1)], centre: [gas(700, 250, 2, 70), gas(700, 650, 2, 70)] },
    theme: { floor: '#2f5142', outer: '#04120c', accent: '#57ffa0', accent2: '#d6ff5f', wall: 0xc4ffd0, trim: 0x57ffa0, bush: 0x6fd08a }, ambient: 'leaves',
  },
  docks: {
    name: 'Night Docks', blurb: 'Container lanes. Long shots rule, unless you take the long way round.',
    half: [[220, 270, 260, 55], [220, 575, 260, 55], [560, 130, 55, 200], [560, 570, 55, 200], [340, 90, 55, 90], [340, 720, 55, 90]],
    bushes: [[100, 130, 100, 120], [100, 650, 100, 120], [470, 420, 90, 60]],
    centre: [[660, 390, 80, 120]],
    traps: { half: [pad(250, 450, 1, 0), sp(470, 200, 1), sp(470, 700, 1, 1.5), pad(620, 440, -0.3, -1, 2)], centre: [las(700, 80, 700, 270, 2), las(700, 630, 700, 820, 2, 2)] },
    theme: { floor: '#2d3a52', outer: '#050912', accent: '#ffd23f', accent2: '#29e3ff', wall: 0xffe3a8, trim: 0xffb703, bush: 0x6f8f80 }, ambient: 'rain',
  },
  citadel: {
    name: 'Champion Citadel', blurb: 'The championship ring. Clean symmetry, nowhere to blame.',
    half: [[320, 250, 60, 60], [320, 590, 60, 60], [500, 140, 60, 60], [500, 700, 60, 60], [500, 420, 60, 60]],
    bushes: [[140, 370, 90, 160], [600, 60, 100, 100], [600, 740, 100, 100]],
    centre: [[670, 190, 60, 90], [670, 620, 60, 90]],
    traps: { half: [pad(420, 450, -1, 0), sp(420, 160, 1), sp(420, 740, 1, 1.5), gas(600, 600, 2, 55)], centre: [las(700, 330, 700, 570, 2, 1)] },
    theme: { floor: '#584a2c', outer: '#100c03', accent: '#ffd23f', accent2: '#ff3d8b', wall: 0xfff0c0, trim: 0xffd23f, bush: 0x9fae6a }, ambient: 'confetti',
  },
};
export const ARENA_IDS = Object.keys(ARENA_DATA);
