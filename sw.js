// Doppel offline cache. Every file of one version is cached together and served
// together, so a page can never mix old and new code. VERSION is a content hash
// written by `npm run release:sw`; the build tests fail if it is stale.
const VERSION = 'doppel-b49a5706da';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css', 'vendor/phaser.min.js',
  'fonts/LilitaOne.woff2',
  'icons/favicon-64.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'assets/bg_home.jpg', 'assets/logo.png',
  'assets/ic_coin.png', 'assets/ic_energy.png', 'assets/ic_gear.png', 'assets/ic_lock.png',
  'assets/ic_quest.png', 'assets/ic_trophy.png',
  'assets/frame_common.png', 'assets/frame_rare.png', 'assets/frame_epic.png', 'assets/frame_legendary.png',
  'assets/tile_floor.png', 'assets/tile_wall.png', 'assets/tile_bush.png', 'assets/tile_spawn.png',
  ...['blaster', 'lancer', 'brute', 'volt', 'phantom', 'medic', 'guardian', 'duelist', 'engineer', 'berserker', 'trapper', 'elementalist'].flatMap((b) => [`assets/br_${b}.png`, `assets/por_${b}.png`]),
  'js/main.js', 'js/game.js', 'js/ai.js', 'js/clone.js', 'js/cards.js', 'js/progress.js',
  'js/data.js', 'js/input.js', 'js/audio.js', 'js/textures.js',
  'js/fx.js', 'js/anim.js', 'js/looks.js', 'js/nav.js', 'js/insight.js',
  'js/roster.js', 'js/arenas.js', 'js/abilities.js', 'js/difficulty.js', 'js/rig.js', 'js/campaign.js', 'js/modes.js', 'js/settle.js', 'js/ui.js', 'js/weapons.js',
];
const PREFIX = 'doppel-';
const SHELL = new URL('./', self.location).pathname; // the folder the game is hosted in

self.addEventListener('install', (e) => {
  // 'reload' skips the HTTP cache; addAll is all-or-nothing, so a failed update leaves the old version running
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// the page asks for this when the player accepts an update
self.addEventListener('message', (e) => { if (e.data === 'update') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // only the game itself; /landscape/ and /preview/ are separate pages and go to the network
    if (url.pathname !== SHELL && url.pathname !== SHELL + 'index.html') return;
    e.respondWith(caches.open(VERSION).then((c) => c.match('index.html')).then((hit) => hit || fetch(req)));
    return;
  }
  e.respondWith(caches.open(VERSION).then((c) => c.match(req)).then((hit) => hit || fetch(req)));
});
