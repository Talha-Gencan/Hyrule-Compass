'use strict';

// ---------- the app's own words ----------
// In the same language as the game text (Settings -> Language; follows Savage Wind by default). The server
// merges web/i18n/<code>.json over English (USen.json), the source and the fallback for anything missing.
const I18N = (() => {
  try {
    const x = new XMLHttpRequest();
    x.open('GET', '/api/i18n', false);
    x.send();
    if (x.status === 200) return JSON.parse(x.responseText);
  } catch {}
  return { lang: 'USen', locale: 'en-US', strings: {} };
})();
const LOCALE = I18N.locale || 'en-US';
const STR = I18N.strings || {};
const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s);
// t('key', {n: 3}): the text for `key` with {n} filled in. Values may hold markup (only from our own files);
// callers escape what they fill in when the result goes into innerHTML.
const t = (key, vars) => fill(typeof STR[key] === 'string' ? STR[key] : key, vars);
// tn('badge.slots', 2): the plural form for that number (`key.one`, `key.few`, ... `key.other`)
const plural = new Intl.PluralRules(LOCALE);
const tn = (key, n, vars) => {
  const k = `${key}.${plural.select(n)}`;
  return t(k in STR ? k : `${key}.other`, { n, ...vars });
};
// Messages the server sends in English (setup notes, progress, errors): looked up by their English text.
const SERVER_PATTERNS = [
  [/^Drawing the (\w+) map… (\d+)\/(\d+)$/, m => t('msg.drawing', { layer: t('layer.' + m[1]), i: m[2], n: m[3] })],
  [/^Quest list not built: (.*)$/s, m => t('msg.noQuests', { error: m[1] })],
  [/^Could not open port (\d+) on ([^:]+): (.*)$/s, m => t('msg.port', { port: m[1], ip: m[2], error: m[3] })],
  [/^RuntimeError: (.*)$/s, m => tMsg(m[1])],
  [/^map data: /, () => tMsg('Finding shrines, Koroks and everything else in your game files…')],
  [/^outfits: /, () => tMsg('Finding every outfit and where to get it…')],
  [/^could not read slot (\d+): (.*)$/s, m => t('msg.slot', { n: m[1], error: m[2] })],
];
function tMsg(s) {
  if (!s) return s;
  const table = STR.server || {};
  if (typeof table[s] === 'string') return table[s];
  for (const [rx, f] of SERVER_PATTERNS) { const m = rx.exec(s); if (m) return f(m); }
  return s;
}
// Labels the map data has in English (Korok hints, fallback names): see build_mapdata.py.
function tData(s) {
  if (!s) return s;
  const table = STR.data || {};
  return typeof table[s] === 'string' ? table[s] : s;
}
function applyI18n() {
  document.documentElement.lang = LOCALE;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  for (const a of ['title', 'placeholder', 'aria-label']) {
    document.querySelectorAll(`[data-i18n-${a}]`).forEach(el => el.setAttribute(a, t(el.getAttribute(`data-i18n-${a}`))));
  }
}
applyI18n();
const layerName = l => t('layer.' + l);

// key must match savefile.CATEGORIES; data = map_data.json key. `on`: shown the first time (all ~2,500
// markers at once are slow); the rest is a click away in the legend, or "Show all". `phone`: the even smaller
// first set on phones and tablets opening the map over the network.
const CATS = [
  { key: 'korok', data: 'koroks', label: t('cat.korok'), icon: 'korok', group: t('group.collectibles'), size: 20, on: true },
  { key: 'shrine', data: 'shrines', label: t('cat.shrine'), icon: 'shrine', group: t('group.collectibles'), on: true, phone: true },
  { key: 'tower', data: 'towers', label: t('cat.tower'), icon: 'tower', group: t('group.places'), on: true, phone: true },
  { key: 'divine_beast', data: 'divine_beasts', label: t('cat.divine_beast'), icon: 'divine_beast', group: t('group.places'), on: true, phone: true },
  { key: 'great_fairy', data: 'great_fairies', label: t('cat.great_fairy'), icon: 'great_fairy', group: t('group.places'), on: true },
  { key: 'location', data: 'locations', label: t('cat.location'), icon: 'location', group: t('group.places') },
  { key: 'hinox', data: 'hinoxes', label: t('cat.hinox'), icon: 'hinox', group: t('group.bosses') },
  { key: 'talus', data: 'taluses', label: t('cat.talus'), icon: 'talus', group: t('group.bosses') },
  { key: 'molduga', data: 'moldugas', label: t('cat.molduga'), icon: 'molduga', group: t('group.bosses') },
  // Lynels come back after every Blood Moon, so the game keeps no lasting record: where they are, not tracked
  { key: 'lynel', data: 'lynels', label: t('cat.lynel'), icon: 'lynel', group: t('group.bosses'), track: false },
  { key: 'armor_chest', data: 'armor_chests', label: t('cat.armor_chest'), icon: 'armor_chest', group: t('group.chests'), on: true },
  // ~1,300 chests: off unless asked for
  { key: 'treasure_chest', data: 'treasure_chests', label: t('cat.treasure_chest'), icon: 'treasure_chest', group: t('group.chests'), size: 20 },
  // Places to use, not to find (from the game's map files, see MAP_EXTRAS): nothing to track, never a ? marker
  { key: 'goddess_statue', data: 'goddess_statues', label: 'Goddess Statues', icon: 'goddess_statue', group: 'Services', track: false, service: true },
  { key: 'stable', data: 'stables', label: 'Stables', icon: 'stable', group: 'Services', track: false, service: true },
  { key: 'cooking_pot', data: 'cooking_pots', label: 'Cooking Pots', icon: 'cooking_pot', group: 'Services', size: 20, track: false, service: true },
  { key: 'tech_lab', data: 'tech_labs', label: 'Ancient Tech Labs', icon: 'tech_lab', group: 'Services', track: false, service: true },
  { key: 'horse_god', data: 'horse_gods', label: 'Malanya', icon: 'horse_god', group: 'Services', track: false, service: true },
  // this fork's layers from the game files (fork_extras.py): recalled / read in the save
  { key: 'memory', data: 'memories', label: 'Captured Memories', icon: 'memory', group: 'Memories & monuments', on: true },
  { key: 'zora_monument', data: 'zora_monuments', label: 'Zora Stone Monuments', icon: 'zora_monument', group: 'Memories & monuments' },
];
// Not a marker layer, but switched on and off in the legend the same way (its key in state.off): place names
const NAMES = 'names';
const LEGEND = [...CATS, { key: NAMES, on: true, phone: true }];
const SIZE = 1500;
const POLL_MS = 4000;

// View settings (legend, filters, layer, tab, ...) are kept by the app in config.json (/api/prefs), so they
// survive restarts and a port change, and are the same in the app window and the browser. Read once,
// synchronously, before the page sets itself up; localStorage is only a fallback.
// Opened from another device on the network (Settings -> Open on your phone): a read-only view.
const REMOTE = !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const PREFS = REMOTE ? {} : (() => {
  try {
    const x = new XMLHttpRequest();
    x.open('GET', '/api/prefs', false);
    x.send();
    return x.status === 200 ? JSON.parse(x.responseText) || {} : {};
  } catch { return {}; }
})();
let prefsTimer = null, prefsPending = {};
// A phone keeps its own settings in its browser, under their own names (never mixed with the PC's).
const LS = REMOTE ? 'botwp.phone.' : 'botwp.';
const store = {
  get(k, d) {
    if (k in PREFS) return PREFS[k];
    try { const v = localStorage.getItem(LS + k); return v == null ? d : JSON.parse(v); } catch { return d; }
  },
  set(k, v) {
    PREFS[k] = v;
    try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch {}
    if (REMOTE) return;   // a phone keeps its own view settings
    prefsPending[k] = v;
    clearTimeout(prefsTimer);
    prefsTimer = setTimeout(() => {
      const body = JSON.stringify(prefsPending);
      prefsPending = {};
      fetch('/api/prefs', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-BotW-Progress': '1' }, body, keepalive: true })
        .catch(() => {});
    }, 300);
  },
  flush() {   // closing the window right after a click: send what's still waiting
    if (!Object.keys(prefsPending).length) return;
    clearTimeout(prefsTimer);
    const body = JSON.stringify(prefsPending);
    prefsPending = {};
    fetch('/api/prefs', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-BotW-Progress': '1' }, body, keepalive: true })
      .catch(() => {});
  },
};
addEventListener('pagehide', () => store.flush());

const state = {
  data: null,
  progress: null,
  slot: store.get('slot', 'latest'),
  layer: 'surface',
  mode: store.get('mode', 'missing'),
  off: new Set(store.get('off', LEGEND.filter(c => !(REMOTE ? c.phone : c.on)).map(c => c.key))),
  known: new Set(store.get('known', LEGEND.filter(c => !c.added).map(c => c.key))),
  search: '',
  lastMtime: null,
  tab: store.get('tab', 'map'),
  qmode: store.get('qmode', 'active'),
  qtargets: store.get('qtargets', true),
  qstarts: store.get('qstarts', false),
  qhidden: store.get('qhidden', false),
  // Spoiler-free: everything not found yet is a plain "?" (no type, name or Korok route), see render()
  mystery: store.get('mystery', false),
  quests: null,      // definitions from /data/quests.json
  openQuest: null,
  omode: store.get('omode', 'missing'),
  outfits: null,     // definitions from /data/outfits.json
  openOutfit: null,
};
// Layers added after the legend was saved start the way a new user would see them (most are on, the
// ~1,200 treasure chests are off), instead of all showing because they aren't in the saved "off" list.
if (LEGEND.some(c => !state.known.has(c.key))) {
  for (const c of LEGEND) if (!state.known.has(c.key) && !(REMOTE ? c.phone : c.on)) state.off.add(c.key);
  store.set('off', [...state.off]);
  store.set('known', LEGEND.map(c => c.key));
}
const QCATS = ['main', 'side_quest', 'shrine'].map(k => [k, t('qcat.' + k)]);
const QSTATUS = Object.fromEntries(['active', 'available', 'queued', 'locked', 'done'].map(k => [k, t('qs.' + k)]));

const $ = s => document.querySelector(s);
const layerOf = () => 'surface';   // BotW's Hyrule is one map (shrine interiors aren't on it)
const toLatLng = p => [-(SIZE / 2 + p.z / 8), SIZE / 2 + p.x / 8];
const fmtTime = s => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? t('time.hm', { h, m }) : t('time.m', { m }); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- map ----------
const map = L.map('map', { crs: L.CRS.Simple, minZoom: -1.5, maxZoom: 4, zoomSnap: 0.25, attributionControl: false, zoomControl: true });
const bounds = [[-SIZE, 0], [0, SIZE]];
const overlays = {};
// Map built from the game's own map tiles: 12 x 10 tiles of 1000 world units = 125 units in this 1500 px space,
// rows start 125 px down (z -5000). Two detail levels: 300 px tiles zoomed out, 840 px tiles zoomed in.
const GameTiles = L.TileLayer.extend({
  // ?v=: a new URL after the tiles are redrawn, so the browser doesn't keep showing cached old tiles
  getTileUrl(c) { return `/assets/tiles/${this.options.layerName}/${this.options.lod}/${c.x}-${c.y - 1}.webp?v=${state.tileStamp}`; },
});
// The 840 px tiles are added on top from this zoom on. Switched here, not with the layers' minZoom/maxZoom:
// Leaflet rounds the zoom before checking those, so with quarter-step zooms both layers could be off at
// once (e.g. 1.25 rounds to 1) and the map went black in places. The 300 px layer always stays underneath,
// so there's no gap while detailed tiles load.
const DETAIL_ZOOM = 1.25;
function gameTileLayer(name) {
  const common = { layerName: name, tileSize: 125, minNativeZoom: 0, maxNativeZoom: 0, minZoom: -10, maxZoom: 10,
    noWrap: true, bounds: L.latLngBounds([[-1375, 0], [-125, 1500]]), keepBuffer: 4 };
  const far = new GameTiles('', { ...common, lod: '02', zIndex: 1 });
  const near = new GameTiles('', { ...common, lod: '01', zIndex: 2 });
  const group = L.layerGroup([far]);
  group.syncDetail = () => {
    const want = map.getZoom() >= DETAIL_ZOOM;
    if (want && !group.hasLayer(near)) group.addLayer(near);
    else if (!want && group.hasLayer(near)) group.removeLayer(near);
  };
  return group;
}
map.on('zoomend', () => { const o = overlays[state.layer]; if (o && o.syncDetail) o.syncDetail(); });
async function setupBaseMaps() {
  let meta = null;
  try { meta = await getJSON('/assets/tiles/meta.json'); } catch {}
  state.tileStamp = meta ? (meta.built || meta.version || 1) : 1;
  // tiles drawn from the player's game files at setup; without them the map stays blank but markers still work
  for (const l of ['surface']) overlays[l] = gameTileLayer(l);
  state.mapSource = meta ? 'game' : 'none';
  // Icons taken from the player's own game files (build_icons.py); the app's own SVGs otherwise.
  try {
    const m = await getJSON('/assets/gameicons/meta.json');
    state.gameIcons = new Set(m.icons);
    state.iconStamp = m.built || 0;   // new URL after a rebuild, so the browser doesn't keep old cached icons
  } catch {}
  document.querySelectorAll('#layers img[data-icon]').forEach(img => { img.src = iconSrc(img.dataset.icon); });
}
// icons for the layers this app's own set has none for, drawn in the same style as icons/*.svg
const svgIcon = (fill, glyph) => 'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="${fill}" stroke="#141414" stroke-width="1.5"/><g fill="#fff8e6">${glyph}</g></svg>`);
const EXTRA_ICONS = {
  // an album photo with a mountain in it
  memory: svgIcon('#b8893a', '<rect x="7" y="9" width="18" height="14" rx="1.5"/><path d="M9.5 20.5l4.5-6 3 4 2-2.5 3.5 4.5z" fill="#b8893a"/><circle cx="20.5" cy="13" r="1.6" fill="#b8893a"/>'),
  // a stone tablet with lines of writing
  zora_monument: svgIcon('#3f8f9e', '<path d="M9 25V11a7 7 0 0 1 14 0v14z"/><path d="M12 13h8M12 16.5h8M12 20h6" stroke="#3f8f9e" stroke-width="1.6" stroke-linecap="round"/>'),
  // the Sheikah eye
  tech_lab: svgIcon('#2f6db0', '<path d="M5 16c3-5 7-7 11-7s8 2 11 7c-3 5-7 7-11 7s-8-2-11-7z"/><circle cx="16" cy="16" r="3.6" fill="#2f6db0"/><path d="M16 23v4" stroke="#fff8e6" stroke-width="2"/>'),
  // a horse's head
  horse_god: svgIcon('#7c5aa6', '<path d="M11 25l1.5-7-3.5-1.5 2-5.5 5-4 2.5 1 4 6-2 1.5-3-2-1 4 2.5 7.5z"/>'),
  goddess_statue: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMiAzMiI+PGNpcmNsZSBjeD0iMTYiIGN5PSIxNiIgcj0iMTUiIGZpbGw9IiM1Zjg2YjgiIHN0cm9rZT0iIzE0MTQxNCIgc3Ryb2tlLXdpZHRoPSIxLjUiLz48ZyBmaWxsPSIjZmZmOGU2Ij48Y2lyY2xlIGN4PSIxNiIgY3k9IjguNSIgcj0iMyIvPjxwYXRoIGQ9Ik0xNiAxMmMtMyAwLTUgMi01LjUgNWwtMS41IDloMTRsLTEuNS05Yy0uNS0zLTIuNS01LTUuNS01eiIvPjxwYXRoIGQ9Ik05IDE0LjVjLTItMS41LTMuNS0zLjUtMy41LTYgMi41LjUgNC41IDIgNS41IDR6Ii8+PHBhdGggZD0iTTIzIDE0LjVjMi0xLjUgMy41LTMuNSAzLjUtNi0yLjUuNS00LjUgMi01LjUgNHoiLz48L2c+PC9zdmc+',
  stable: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMiAzMiI+PGNpcmNsZSBjeD0iMTYiIGN5PSIxNiIgcj0iMTUiIGZpbGw9IiM5YTc0NDIiIHN0cm9rZT0iIzE0MTQxNCIgc3Ryb2tlLXdpZHRoPSIxLjUiLz48ZyBmaWxsPSIjZmZmOGU2Ij48cGF0aCBkPSJNNS41IDE2IDE2IDdsMTAuNSA5aC0yLjV2OWgtMTV2LTl6Ii8+PHBhdGggZD0iTTEzIDI1di02YTMgMyAwIDAgMSA2IDB2NnoiIGZpbGw9IiM5YTc0NDIiLz48L2c+PC9zdmc+',
  cooking_pot: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMiAzMiI+PGNpcmNsZSBjeD0iMTYiIGN5PSIxNiIgcj0iMTUiIGZpbGw9IiNjNDZhMzIiIHN0cm9rZT0iIzE0MTQxNCIgc3Ryb2tlLXdpZHRoPSIxLjUiLz48ZyBmaWxsPSIjZmZmOGU2Ij48cGF0aCBkPSJNNyAxM2gxOGMwIDYtMy41IDEwLTkgMTBzLTktNC05LTEweiIvPjxyZWN0IHg9IjUiIHk9IjExIiB3aWR0aD0iMjIiIGhlaWdodD0iMi40IiByeD0iMS4yIi8+PHBhdGggZD0iTTEyIDkuNWMwLTIgMS41LTIgMS41LTRNMTYgOS41YzAtMiAxLjUtMiAxLjUtNE0yMCA5LjVjMC0yIDEuNS0yIDEuNS00IiBzdHJva2U9IiNmZmY4ZTYiIHN0cm9rZS13aWR0aD0iMS40IiBmaWxsPSJub25lIiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48L2c+PC9zdmc+',
};
const iconSrc = name => EXTRA_ICONS[name] || (state.gameIcons && state.gameIcons.has(name)
  ? `/assets/gameicons/${name}.png?v=${state.iconStamp}` : `/icons/${name}.svg`);
map.fitBounds(bounds);
map.setMaxBounds(L.latLngBounds(bounds).pad(0.2));
const markerLayer = L.layerGroup().addTo(map);
const questLayer = L.layerGroup().addTo(map);
const scaleIcons = () => {
  const z = map.getZoom(); // -1.5 (whole map) .. 3
  const s = z <= -1 ? 0.5 : z <= 0 ? 0.65 : z <= 1 ? 0.85 : z <= 2 ? 1 : 1.15;
  map.getContainer().style.setProperty('--s', s);
  // which place names show (style.css: #map.lt<n> shows .place.t<n>)
  LABEL_ZOOM.forEach((from, i) => map.getContainer().classList.toggle('lt' + (i + 1), z >= from));
  declutterLabels();
};
// ---------- place names ----------
// Text on the map, like the game's own map: the big places from mid zoom, the rest as you zoom in (tier n shows from
// LABEL_ZOOM[n - 1] on). Locations by their kind (build_mapdata.place_kind), plus shrines, towers and Divine Beasts.
const LABEL_ZOOM = [-0.75, 0.5, 1.5, 2.5];
const LABEL_TIER = { Village: 1, Castle: 1, Hatago: 2, Labo: 2, CheckPoint: 2, StartPoint: 2, Spot: 3, Detail: 4 };
const LABEL_CATS = { divine_beast: 1, tower: 2, shrine: 3, location: o => LABEL_TIER[o.kind] || 0 };
// Under the markers and never clickable: a click goes through to the marker (and the stacked-marker list) below.
map.createPane('labels').style.zIndex = 550;
const labelLayer = L.layerGroup().addTo(map);
let labelKey = null;
function renderLabels() {
  const on = !!state.data && !state.off.has(NAMES);
  const key = on ? `${state.mystery}|${state.progress ? `${state.progress.slot}:${state.progress.mtime}` : ''}` : 'off';
  if (key === labelKey) return;
  labelKey = key;
  labelLayer.clearLayers();
  if (!on) return;
  const done = state.progress ? state.progress.done : {};
  const found = (state.progress && state.progress.found) || {};
  for (const cat of CATS) {
    const tier = LABEL_CATS[cat.key];
    if (!tier) continue;
    const d = done[cat.key] || [], f = found[cat.key] || [];
    (state.data[cat.data] || []).forEach((o, i) => {
      const n = typeof tier === 'function' ? tier(o) : tier;
      // spoiler-free: a place not visited or found yet keeps its name to itself, like its ? marker
      if (!n || !o.display_name || (state.mystery && !d[i] && !f[i])) return;
      const m = L.marker(toLatLng(o.position), { pane: 'labels', interactive: false, keyboard: false,
        icon: L.divIcon({ className: `place t${n}`, html: `<span>${esc(tData(o.display_name))}</span>`, iconSize: [0, 0] }) });
      m._tier = n;
      labelLayer.addLayer(m);
    });
  }
  declutterLabels();
}
// Places close together (Rito Village and its stable, Voo Lota Shrine by Warbler's Nest) would print their names on
// top of each other: at each zoom, a name that overlaps one of a bigger tier (or an earlier one of its own) is left out.
function declutterLabels() {
  const z = map.getZoom(), shown = [];
  labelLayer.eachLayer(m => {
    if (!m._icon) return;
    m._icon.classList.remove('hid');
    if (z >= LABEL_ZOOM[m._tier - 1]) shown.push(m);
  });
  if (!shown.length) return;
  shown.sort((a, b) => a._tier - b._tier);
  const top = 11 * (parseFloat(map.getContainer().style.getPropertyValue('--s')) || 1) + 1;
  const boxes = shown.map(m => {   // all reads first, then all writes: one layout
    const sp = m._icon.firstChild, p = map.latLngToLayerPoint(m.getLatLng()), w = sp.offsetWidth / 2;
    return [p.x - w, p.y + top, p.x + w, p.y + top + sp.offsetHeight];
  });
  const kept = [];
  shown.forEach((m, i) => {
    const b = boxes[i];
    if (kept.some(k => b[0] < k[2] && b[2] > k[0] && b[1] < k[3] && b[3] > k[1])) m._icon.classList.add('hid');
    else kept.push(b);
  });
}
map.on('zoomend', scaleIcons);
scaleIcons();
const pathLayer = L.layerGroup().addTo(map);
// In spoiler-free mode all ? markers are shown or hidden together, under this key in state.off: one filter per
// category would tell which ? is a Korok and which a chest. The category filters then only apply to what's found.
const UNK = 'undiscovered';
// All map markers (icons and ? alike) are drawn on one canvas, not as HTML elements: with every category on, the
// thousands of markers as HTML made the map lag on every pan and zoom. Above the place names, under the quest and
// Link markers (still HTML, and few).
map.createPane('icons').style.zIndex = 560;
const markerRenderer = L.canvas({ padding: 0.3, pane: 'icons' });
const iconScale = () => parseFloat(map.getContainer().style.getPropertyValue('--s')) || 1;
const unkRadius = () => 10 * iconScale();
// the size markers grow to under the mouse or when lit up from a stacked-marker list
const HOVER = 1.35;
// icon pictures, loaded once; the canvas is redrawn when one arrives
const iconImgs = {};
let imgRedraw = 0;
function iconImg(name) {
  const src = iconSrc(name);
  let im = iconImgs[src];
  if (!im) {
    im = iconImgs[src] = new Image();
    im.onload = () => {
      if (!imgRedraw) imgRedraw = requestAnimationFrame(() => { imgRedraw = 0; if (markerRenderer._map) markerRenderer._redraw(); });
    };
    im.src = src;
  }
  return im;
}
// One marker on the canvas: the category's icon at its size times the zoom's scale, faded with a ✓ when done, a …
// when found; clicks and hovers within the icon (Leaflet's canvas hit test uses the radius, half the icon).
const IconMarker = L.CircleMarker.extend({
  options: { stroke: false, fill: false },
  initialize(latlng, options) {
    L.CircleMarker.prototype.initialize.call(this, latlng, { ...options, radius: options.size / 2 * iconScale() });
    this.on('mouseover', () => { this._hover = true; this.bringToFront(); this.redraw(); });
    this.on('mouseout', () => { this._hover = false; this.redraw(); });
  },
  // room for the hover size and the badge, so the canvas clears and redraws all of it
  _updateBounds() {
    const r = this._radius * HOVER + 8;
    this._pxBounds = new L.Bounds(this._point.subtract([r, r]), this._point.add([r, r]));
  },
  _updatePath() {
    const rd = this._renderer;
    if (!rd._drawing || this._empty()) return;
    const ctx = rd._ctx, p = this._point, o = this.options;
    const big = this._hover || this._lit;
    const s = this._radius * 2 * (big ? HOVER : 1);
    const im = iconImg(o.icon);
    if (this._lit) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, s / 2 + 3, 0, 2 * Math.PI);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (im.complete && im.naturalWidth) {
      ctx.globalAlpha = o.done ? 0.5 : 1;
      ctx.drawImage(im, p.x - s / 2, p.y - s / 2, s, s);
      ctx.globalAlpha = 1;
    }
    if (o.done || o.found) {
      const br = 6, c = p.add([s / 2 - 2, s / 2 - 2]);
      ctx.beginPath();
      ctx.arc(c.x, c.y, br, 0, 2 * Math.PI);
      ctx.fillStyle = o.done ? DONE_COLOR : '#6fd3c2';
      ctx.fill();
      ctx.fillStyle = '#0b1a0b';
      ctx.font = `700 ${o.done ? 9 : 10}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(o.done ? '✓' : '…', c.x, o.done ? c.y + 0.5 : c.y - 2);
    }
  },
});
const DONE_COLOR = getComputedStyle(document.documentElement).getPropertyValue('--done').trim() || '#7ccf7a';
const iconMarker = (cat, latlng, done, found) => new IconMarker(latlng, { renderer: markerRenderer, icon: cat.icon,
  size: cat.size || 24, done, found });
// icons and ? markers follow the zoom's scale (scaleIcons sets --s on zoomend, before this): set the sizes, then one redraw
map.on('zoomend', () => {
  const s = iconScale(), r = unkRadius();
  markerLayer.eachLayer(m => {
    m._radius = m.options.radius = m instanceof IconMarker ? m.options.size / 2 * s : r;
    if (m._map) m._project();
  });
  if (markerRenderer._map) markerRenderer._redraw();
});
const UnkMarker = L.CircleMarker.extend({
  _updatePath() {
    const r = this._renderer;
    r._updateCircle(this);
    if (!r._drawing || this._empty()) return;
    const ctx = r._ctx, p = this._point;
    ctx.fillStyle = '#f1ead6';
    ctx.font = `800 ${Math.round(this._radius * 1.25)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', p.x, p.y + 1);
  },
});
const unkMarker = latlng => new UnkMarker(latlng, { renderer: markerRenderer, radius: unkRadius(), color: '#c9c2ae', weight: 1.5,
  fillColor: '#3a3f46', fillOpacity: 1 });
const unkRows = o => `<div class="row">${esc(t('mystery.pop'))}</div>
  <div class="row">x ${Math.round(o.position.x)} · y ${Math.round(o.position.y)} · z ${Math.round(o.position.z)}</div>`;

// one of a kind, for names of markers without one of their own (Korok seed: Lift the rock, ...)
const SINGULAR = Object.fromEntries(['korok', 'hinox', 'talus', 'molduga', 'lynel', 'armor_chest', 'treasure_chest']
  .map(k => [k, t('one.' + k)]));
// what "done" means, per layer (default: Done / Not yet)
const DONE_WORDS = Object.fromEntries(['korok', 'tower', 'divine_beast', 'location', 'great_fairy', 'hinox', 'talus', 'molduga',
  'armor_chest', 'treasure_chest'].map(k => [k, [t(`done.${k}.yes`), t(`done.${k}.no`)]]));
Object.assign(DONE_WORDS, { memory: ['Recalled', 'Not recalled yet'], zora_monument: ['Read', 'Not read yet'] });
function objName(cat, o) {
  if (o.number && (cat.key === 'memory' || cat.key === 'zora_monument')) return `${o.number}. ${o.display_name}`;
  if (o.drop) return SINGULAR[cat.key] || cat.label;   // chests: named by what's inside, in the popup
  if (o.display_name) return tData(o.display_name);
  const one = SINGULAR[cat.key] || cat.label;
  return o.type ? t('name.typed', { name: one, type: tData(o.type) }) : one;
}

// what tells a marker apart from another of its kind in the same spot: a chest's contents, else its height
const stackNote = o => o.drop ? o.display_name || o.drop : t('stack.height', { h: Math.round(o.position.y) });

function popupRows(cat, o, done, found) {
  const p = o.position;
  const [yes, no] = DONE_WORDS[cat.key] || [t('done.yes'), t('done.no')];
  const status = cat.service ? ''
    : cat.track === false
    ? `<div class="row">${esc(t('pop.lynel'))}</div>`
    : `<div class="row">${esc(t('pop.status'))} <span class="st ${done ? 'yes' : found ? 'found' : 'no'}">${esc(done ? yes : found ? t('pop.found') : no)}</span></div>`;
  const extra = (o.drop ? `<div class="row">${esc(t('pop.contains', { item: o.display_name || o.drop }))}</div>` : '')
    + (o.subtitle ? `<div class="row"><i>${esc(o.subtitle)}</i></div>` : '')
    + (o.hint ? `<div class="row"><i>${esc(o.hint)}</i></div>` : '')
    + (o.photo != null ? `<div class="row"><img class="memphoto" src="/assets/memories/pict_${String(o.photo).padStart(3, '0')}.jpg?v=${state.tileStamp}" alt=""></div>` : '');
  return `<div class="row">${esc(cat.label)}</div>${extra}
    ${status}
    <div class="row">x ${Math.round(p.x)} · y ${Math.round(p.y)} · z ${Math.round(p.z)}</div>`;
}

// How each chest is hidden, what keeps some shrines hidden or sealed, the weapons on each Hinox's necklace, and the
// Stables, Goddess Statues and cooking pots: read from the game's map files (the actors linked to each one, their
// parameters, the save flags a shrine's entrance waits for). Keyed by the completion flag; positions as [x, y, z, ...].
const CHEST_HINTS_TEXT = ["A dog knows where it is buried","Behind a cracked wall","Buried: pull it out with Magnesis","Frozen in ice","Locked until the camp is cleared","On top of the lookout tower","Under breakable rocks"];
const CHEST_HINTS = {"2244991373":4,"3646608307":1,"4224632160":4,"425096536":3,"2660374300":3,"686100972":3,"2855345143":1,"2041387151":1,"1779696489":2,"1458448898":6,"1874567037":4,"2099750185":2,"2870727761":2,"539956684":2,"2510272983":2,"1972929003":4,"175369124":4,"2173140401":2,"736764447":4,"1397087310":2,"1789429521":2,"653783137":2,"2915568503":2,"1175424447":2,"1618553478":2,"1272688900":2,"2222255925":2,"2165764250":2,"2054097401":2,"3693301091":2,"1188448247":2,"436564500":2,"3167944229":2,"519155218":2,"1660352066":2,"2561097559":2,"918609434":2,"1905225330":2,"1883995837":2,"1740447537":2,"56158994":2,"2460452832":2,"1046399491":2,"661079288":2,"294693357":2,"1225115313":2,"1604665392":4,"4079347984":4,"4146331192":3,"1965817285":3,"372739339":2,"3206837016":2,"2420539152":2,"927390312":2,"3488488142":2,"2636933354":2,"2247554438":2,"1413575857":2,"3341408411":2,"2214014992":2,"210467097":2,"3275416476":2,"506725578":2,"285566773":2,"3932308978":2,"996886866":2,"3723067466":2,"2735204272":2,"590642181":2,"2749385318":2,"2201410151":2,"293577516":2,"3173002179":2,"3590883557":2,"1074862130":2,"1429800192":2,"2517189977":2,"1640230965":2,"3242482854":4,"892266927":4,"3997938524":4,"1456133897":1,"3920787245":1,"3759262360":1,"4192475758":2,"3025675448":2,"2022792439":2,"3750697928":2,"4225961789":2,"2156827635":2,"3985378118":2,"3412266353":2,"4087421280":2,"2313371166":2,"3268138448":3,"644000806":4,"3816512236":3,"3877632939":3,"2652719413":3,"672904267":1,"2841174982":2,"982095876":2,"2990539358":2,"4178216580":1,"944397985":4,"4150947630":4,"3295882543":2,"1280172911":2,"1771311218":2,"1102738639":2,"1174051398":2,"3110817522":2,"1919713342":2,"3269643264":2,"2960411651":2,"3022156977":2,"168344540":2,"1182223596":2,"3778409223":2,"3793800854":2,"3265470076":2,"1564786499":2,"4111096525":2,"2469810112":2,"1583371473":6,"567203360":2,"3878189482":3,"3539347077":2,"3608865597":2,"1570945887":2,"1952432590":2,"809414863":2,"157829684":2,"1708196217":2,"52424007":2,"38845697":2,"883733827":2,"2364265265":2,"2276604400":2,"4136580028":2,"4207864855":2,"3322632800":2,"3257162835":2,"2173290422":2,"3299264528":2,"1213511674":2,"998007408":2,"3570733670":2,"3715543254":2,"3671511389":2,"2251422581":2,"2803853575":2,"4188282775":2,"3441668687":2,"3590001384":2,"2294602024":2,"1774761002":2,"2337514034":2,"1845476836":2,"3106678968":2,"2712301349":2,"3483689514":2,"2617481657":2,"1433688558":4,"340128959":0,"358761567":2,"4013180008":2,"3105832481":2,"2339989797":2,"449994392":2,"2613492550":2,"871515004":2,"788639076":2,"3594627251":2,"4154909263":2,"2940038446":3,"2650382387":3,"3425774011":1,"2936826777":2,"2610811597":2,"4176887747":2,"159699268":2,"2908149375":1,"403814894":4,"169689484":3,"676876436":3,"898251556":3,"641517443":1,"3497705264":1,"2060941154":1,"347063033":2,"3289055559":2,"574684489":2,"3732669261":1,"1122210723":1,"3759889681":4,"1789239495":1,"1623992724":2,"755703781":2,"180322224":4,"238298664":6,"3141783711":2,"1204392267":1,"3472759384":2,"4016033311":6,"537238739":1,"3327603988":1,"690459961":2,"3293193306":2,"3804762598":2,"210935306":4,"843934582":2,"3946086543":2,"3287768304":2,"3057973963":2,"1313446494":2,"3160137947":2,"1728216834":2,"1282550574":2,"1583138460":4,"971236685":6,"1984056692":0,"2408334891":2,"944939831":2,"1096178185":2,"3746770439":2,"3127886880":2,"266141336":1,"2351117562":1,"1208325578":1,"1613442105":2,"3382678147":0,"1814714452":0,"1291786336":2,"1571859005":0,"1242518452":4,"832274906":2,"2830271236":4,"373328934":2,"1204749396":2,"1095285035":2,"1122024300":0,"65218965":1,"1946626289":4,"1652587563":4,"992812220":6,"939254154":4,"3885280931":2,"2715081966":2,"697661824":2,"3579528108":2,"3186906323":2,"2836752129":2,"903548949":2,"1045354023":1,"4091586406":2,"350835378":2,"2947334668":1,"3739475364":4,"2582576082":4,"1942813509":4,"1490936012":4,"2619153765":2,"1046109837":4,"4283196148":2,"2407510601":2,"3196835393":2,"2963142776":1,"3069276075":1,"3195015009":2,"327881550":2,"1428237084":4,"2696134504":2,"3964502216":2,"1841452697":2,"129959818":2,"1168543988":0,"3245763218":4,"3989738882":4,"1868555055":4,"735618614":1,"1751559684":4,"3895103065":2,"666041683":2,"4088398334":2,"4012637902":5,"94743202":5,"3074824687":2,"3492886733":0,"223101085":2,"498200618":0,"1400712566":4,"1483271728":2,"2512343077":2,"983599752":0,"1570214874":6,"85902241":1,"182439207":6,"1586136148":4,"598663391":4,"2961130182":1,"3281081990":2,"3595909324":2,"257183539":2,"1077082031":5,"966071301":5,"132558061":5,"3621871312":0,"2084870878":2,"1899667599":2,"1685563934":1,"2798950696":4,"1742299163":4,"3191092627":4,"986576753":2,"1147735227":4,"2967676338":6,"1576376520":4,"2380792165":6,"3281367146":6,"4263193710":1,"236556998":4,"3877652113":6,"938479812":4,"799351296":2,"787093963":0,"1206931098":4,"2240848201":2,"1757965552":2,"4084390104":2,"160182138":2,"3634842263":0,"3054787343":4,"2758454204":0,"1194414999":6,"1994102693":6,"2519658353":2,"4154439032":2,"101761388":4,"2257625004":6,"2616053240":4,"3226830309":1,"1674604447":1,"1012002335":2,"813055345":2,"4200353385":1,"3540464642":2,"122611328":0,"3054881171":4,"379255633":2,"206092112":2,"3022662153":2,"3104118677":0,"4234810740":2,"431001520":4,"4065985927":4,"3042381412":1,"3324684821":2,"3953116992":4,"3388297003":2,"1512767457":2,"1803206564":2,"3622345513":2,"1426834548":4,"1128829067":2};
const SHRINE_HINTS = {"682688031":"Sealed until you finish: The Lost Pilgrimage","2171377605":"Appears after the shrine quest: The Ceremonial Song","1442939554":"Appears after the shrine quest: Trial of Second Sight","3894235659":"Appears after the shrine quest: Master of the Wind","3270667263":"Appears after the shrine quest: The Crowned Beast","1185742792":"Hidden until you uncover it","1897137073":"Sealed until you solve the spring nearby","12360969":"Appears after the shrine quest: Recital at Warbler's Nest","4185015638":"Appears after the shrine quest: The Ancient Rito Song","3923720252":"Appears after the shrine quest: The Cursed Statue","2996346736":"Appears after the shrine quest: Trial of Thunder","25098046":"Appears after the shrine quest: The Stolen Heirloom","3315576806":"Appears after the shrine quest: The Two Rings","2557978244":"Appears after the shrine quest: The Three Giant Brothers","3088049038":"Appears after the shrine quest: Stranded on Eventide","3056849809":"Appears after the shrine quest: Under a Red Moon","3689503422":"Appears after the shrine quest: A Fragmented Monument","4134250323":"Appears after the shrine quest: Cliffside Etchings","1987692456":"Sealed until you solve the spring nearby","3699678887":"Appears after the shrine quest: Test of Will","181164506":"Sealed in ice: melt it","1368129174":"Appears after the shrine quest: Sign of the Shadow","904346514":"Hidden until you uncover it","1064322924":"Appears after the shrine quest: Guardian Slideshow","4017133074":"Appears after the shrine quest: The Seven Heroines","644576813":"Appears after the shrine quest: Secret of the Snowy Peaks","554086964":"Appears after you defeat the Molduga","1745826544":"Sealed until you finish: The Perfect Drink","3210880919":"Appears after the shrine quest: The Undefeated Champ","1366050491":"Sealed until you finish: The Gut Check Challenge","2411143159":"Hidden until you uncover it","941458293":"Sealed until you solve the spring nearby","4172296033":"Appears after the shrine quest: Shrouded Shrine","3052755817":"Sealed until you finish: A Brother's Roast","520618598":"Sealed until you finish: The Test of Wood"};
const HINOX_NECKLACES = {"1918493637":"Knight's Broadsword, Great Frostblade, Knight's Halberd","1888931412":"Royal Broadsword, Royal Bow, Soldier's Claymore","494219540":"Royal Broadsword, Royal Bow, Knight's Halberd","2899735353":"Traveler's Sword, Traveler's Bow, Soldier's Spear","3625309152":"Giant Boomerang, Flameblade, Knight's Halberd","54615756":"Giant Boomerang, Thunderspear, Knight's Broadsword","1329786124":"Traveler's Sword, Traveler's Bow, Knight's Halberd","1040261666":"Traveler's Sword, Traveler's Bow, Knight's Halberd","942329650":"Moonlight Scimitar, Soldier\u2019s Bow, Soldier's Spear","78071696":"Moonlight Scimitar, Great Thunderblade, Knight's Halberd","2726075961":"Traveler's Sword, Traveler's Bow, Knight's Claymore","140684444":"Traveler's Sword, Traveler's Bow, Soldier's Spear","85906988":"Royal Broadsword, Great Thunderblade, Royal Halberd","3149310269":"Knight's Broadsword, Knight's Bow","988782675":"Giant Boomerang, Flamespear, Knight's Broadsword","1507688503":"Soldier's Broadsword, Soldier\u2019s Bow, Soldier's Spear","679518904":"Soldier's Broadsword, Soldier\u2019s Bow, Soldier's Claymore","4001440551":"Giant Boomerang, Frostspear, Knight's Broadsword","3609344324":"Traveler's Sword, Traveler's Bow, Soldier's Claymore","2153574898":"Giant Boomerang, Thunderblade, Knight's Halberd","2757271489":"Knight's Broadsword, Knight's Bow, Knight's Halberd","57503303":"Royal Broadsword, Royal Bow, Soldier's Claymore","2546906721":"Knight's Broadsword, Knight's Bow, Knight's Claymore","1812663512":"Traveler's Sword, Traveler's Bow, Knight's Halberd","1223030688":"Knight's Broadsword, Knight's Bow, Knight's Halberd","3915384453":"Knight's Broadsword, Knight's Bow, Soldier's Claymore","4013402558":"Knight's Broadsword, Knight's Bow, Knight's Halberd","2374392696":"Traveler's Sword, Traveler's Bow, Traveler's Claymore","1268630106":"Dragonbone Boko Spear, Dragonbone Boko Club","623159863":"Spiked Boko Bat, Spiked Boko Bow","3541827809":"Knight's Halberd, Knight's Bow","3000404406":"Knight's Broadsword, Great Flameblade, Knight's Halberd","3906085158":"Traveler's Sword, Traveler's Bow, Knight's Claymore","1131766327":"Traveler's Sword, Traveler's Bow, Knight's Halberd","3120075864":"Knight's Broadsword, Knight's Bow, Soldier's Claymore","1048870366":"Traveler's Sword, Traveler's Bow, Traveler's Spear","1741794887":"Traveler's Sword, Traveler's Bow, Traveler's Claymore","531839701":"Giant Boomerang, Frostblade, Knight's Halberd","1136214603":"Royal Broadsword, Royal Bow, Knight's Halberd","3454343999":"Dragonbone Boko Club, Dragon Bone Boko Bow"};
const MAP_EXTRAS = {
  stables: [[2613.33,253.36,-1143.51,"Foothill Stable"],[1065.67,127.57,-1141.58,"Woodland Stable"],[-1654.88,339.29,-2572.16,"Snowfield Stable"],[-1559.37,212.32,-1799.05,"Serenne Stable"],[-3255.57,224.47,-1757.63,"Rito Stable"],[888.06,131.29,173.67,"Wetland Stable"],[-2931.57,274.78,-547.6,"Tabantha Bridge Stable"],[1761.31,115.57,1926.24,"Dueling Peaks Stable"],[339.23,115.31,1095.3,"Riverside Stable"],[-1449.49,137.75,1269.01,"Outskirt Stable"],[1552.02,166.02,3537.84,"Lakeside Stable"],[529.6,152.92,3450.88,"Highland Stable"],[-2803.81,134.95,2225.77,"Gerudo Canyon Stable"],[4227.58,231.44,-2749.13,"East Akkala Stable"],[3149.83,306.78,-1692.65,"South Akkala Stable"]],
  goddess_statues: [[3316.89,256.04,-503.94,"Zora's Domain"],[1840.12,218.54,997.89,"Kakariko Village"],[3910.78,574.69,1328.3,"Spring of Wisdom"],[-3610.42,286.45,-1805.15,"Rito Village"],[3439.16,236.02,2098.46,"Hateno Village"],[-823.26,225.44,2031.48,"Temple of Time"],[874.84,125.34,2359.0,"Spring of Courage"],[2923.36,106.25,3444.56,"Lurelin Village"],[-3769.63,148.98,2944.35,"Gerudo Town"],[3760.55,111.16,-2679.37,"Spring of Power"],[1722.25,498.86,-2456.24,"Goron City"],[3966.27,233.84,-1611.22,"Tarrey Town"],[415.74,258.73,-2179.85,"Korok Forest"]],
  cooking_pots: [[-4275.55,473.9,-3478.62],[-3567.68,247.66,-2257.15],[-3266.05,224.58,-1775.64],[-3113.95,30.74,-602.79],[-3278.02,129.01,2569.66],[-3747.68,150.81,3607.15],[-2913.39,274.74,-561.13],[-2043.2,395.88,299.7],[-2034.82,157.75,1870.99],[-2813.86,625.49,1558.21],[-2811.31,134.87,2239.89],[-2077.65,391.23,-2076.58],[-1540.9,212.22,-1794.44],[-1620.78,254.38,-853.1],[-1352.14,115.13,768.62],[-1461.76,252.84,1770.28],[-1035.5,251.35,2001.5],[-413.8,118.61,-754.63],[-78.5,133.95,-417.0],[-72.58,137.09,-982.68],[-153.58,210.72,-812.6],[-333.0,128.18,-443.0],[-330.55,192.35,-834.53],[-882.38,145.31,216.65],[-901.5,181.19,1678.0],[-956.54,238.26,1960.49],[-210.74,128.7,3486.39],[795.35,194.83,-1452.76],[977.21,190.78,-1390.18],[704.84,115.07,-74.87],[873.58,131.28,164.93],[621.49,153.74,79.81],[930.97,131.43,1944.04],[698.51,115.35,1745.03],[962.19,142.57,1626.74],[702.15,121.22,1891.65],[318.6,115.3,1099.87],[170.04,115.49,1547.72],[507.66,153.07,3453.87],[107.97,109.26,3816.8],[1710.05,500.9,-2408.52],[1652.27,489.92,-2461.24],[1653.77,430.17,-1964.32],[1039.32,127.57,-1137.81],[1041.57,122.01,286.46],[1463.96,116.34,1929.62],[1039.23,116.52,1887.94],[1364.21,325.59,1668.59],[1800.25,219.63,1012.57],[1784.5,115.93,1555.13],[1746.73,115.59,1944.97],[1573.26,165.96,3530.55],[2682.92,469.68,-3472.12],[2035.16,522.92,-2035.6],[2612.34,253.42,-1124.44],[2730.56,207.2,-230.26],[2191.13,119.69,-235.96],[2243.44,184.96,-30.17],[2000.1,117.0,-20.6],[2344.29,116.75,1846.99],[2668.51,245.07,2164.65],[2929.08,228.32,2501.44],[3332.7,520.12,-1481.1],[3219.03,333.08,95.02],[3333.19,235.33,2283.12],[3357.76,215.82,2095.69],[4476.28,139.85,3738.47],[-2949.0,677.58,-3144.72],[-3659.63,335.57,-3801.94],[-1663.08,339.2,-2555.2],[909.25,122.31,-1210.09],[2853.5,188.65,-23.0],[4322.45,158.88,609.57],[4509.16,156.5,225.87],[-1940.6,211.65,-1536.1],[-3573.35,246.01,-1496.24],[-1292.5,135.8,-518.5],[2071.17,121.86,1797.81],[-3623.59,290.57,-872.21],[288.12,115.04,1666.54],[4651.11,163.03,3740.15],[-2739.49,115.1,433.28],[-564.09,173.04,1592.09],[-117.68,127.15,1171.04],[-317.4,127.02,1286.31],[-1442.0,137.73,1254.0],[-1278.18,289.66,1673.19],[790.74,116.82,2672.01],[2896.54,112.44,3410.98],[-4398.61,625.02,713.74],[-804.5,193.24,2262.8],[-45.94,202.58,2984.11],[-3871.43,599.01,1174.69],[-3597.98,220.9,2037.7],[-4131.87,159.28,2592.84],[-4593.46,139.31,2653.0],[2714.73,344.78,-3344.73],[4248.03,231.44,-2749.17],[3055.35,382.41,-1133.65],[3145.79,306.77,-1672.57],[3981.65,233.41,-1599.11],[3946.69,233.67,-1603.18],[-1281.09,507.27,-3127.44]],
};
function addMapExtras(data) {
  if (!data) return;
  for (const key of ['treasure_chests', 'armor_chests'])
    for (const c of data[key] || []) if (!c.subtitle && c.completion_hash in CHEST_HINTS) c.subtitle = CHEST_HINTS_TEXT[CHEST_HINTS[c.completion_hash]];
  for (const s of data.shrines || []) if (s.completion_hash in SHRINE_HINTS) s.hint = SHRINE_HINTS[s.completion_hash];
  for (const h of data.hinoxes || []) {
    if (h.completion_hash in HINOX_NECKLACES) h.hint = 'Necklace: ' + HINOX_NECKLACES[h.completion_hash];
    if (h.display_name === 'Enemy_Giant_Bone_AllDay') h.display_name = 'Stalnox';   // (the one out by day too had no name)
  }
  const at = p => ({ x: p[0], y: p[1], z: p[2] });
  data.stables = MAP_EXTRAS.stables.map(p => ({ display_name: p[3], position: at(p) }));
  data.goddess_statues = MAP_EXTRAS.goddess_statues.map(p => ({ display_name: 'Goddess Statue', subtitle: p[3], position: at(p) }));
  data.cooking_pots = MAP_EXTRAS.cooking_pots.map(p => ({ display_name: 'Cooking Pot', position: at(p) }));
}

// ---------- stacked markers ----------
// Markers that sit on top of each other (a chest on a Korok's rock, a side quest next to a shrine) can't all be
// clicked. So a click looks for every marker drawn near the clicked one: one alone opens its own popup, several open
// one list, a row per marker that expands to that marker's details. Each marker carries what the list needs in _st:
// { icon: html, name, st: 'yes' | 'found' | 'no' | '' (status dot), body: () => html (details), pop?: () => html,
//   kind?: what it is (Treasure chest), note?: what sets it apart from others of its kind (Bomb Arrow x5) }.
const stackLayers = () => [markerLayer, questLayer, outfitLayer];
function stackable(m, st) {
  m._st = st;
  return m.on('click', stackClick);
}
function popAnchor(m) {
  if (m instanceof L.CircleMarker) return L.point(0, -m.getRadius());
  const o = m.options.icon.options;
  return L.point(o.popupAnchor && (o.popupAnchor[0] || o.popupAnchor[1]) ? o.popupAnchor : [0, -(o.iconSize ? o.iconSize[1] / 2 : 11)]);
}
const openAt = (m, content, opts) =>
  L.popup({ offset: L.point(0, 7).add(popAnchor(m)), ...opts }).setLatLng(m.getLatLng()).setContent(content).openOn(map);
function stackClick(e) {
  const m = e.target;
  const c = map.latLngToContainerPoint(m.getLatLng());
  const r = 16 * (parseFloat(map.getContainer().style.getPropertyValue('--s')) || 1);
  const hits = [];
  for (const g of stackLayers()) g.eachLayer(o => {
    if (!o._st) return;
    const d = map.latLngToContainerPoint(o.getLatLng()).distanceTo(c);
    if (d <= r) hits.push([o === m ? -1 : d, o]);
  });
  if (hits.length < 2) return openAt(m, m._st.pop ? m._st.pop() : `<div class="pop"><h3>${esc(m._st.name)}</h3>${m._st.body()}</div>`);
  hits.sort((a, b) => a[0] - b[0]);
  openAt(m, stackList(hits.map(h => h[1])), { maxHeight: 360, minWidth: 220, className: 'stack-popup' });
}
// Hover a row (or open it) and its marker lights up on the map, so it's clear which icon the row is.
let stackLit = null;
function lightMarker(m) {
  if (stackLit === m) return;
  if (stackLit) {
    if (stackLit instanceof IconMarker) { stackLit._lit = false; stackLit.redraw(); }
    else if (stackLit instanceof L.CircleMarker) stackLit.setStyle({ color: '#c9c2ae', weight: 1.5 });
    else { stackLit.setZIndexOffset(stackLit._stZ || 0); stackLit._icon && stackLit._icon.classList.remove('stack-hl'); }
  }
  stackLit = m;
  if (!m) return;
  if (m instanceof IconMarker) { m._lit = true; m.bringToFront(); m.redraw(); }
  else if (m instanceof L.CircleMarker) { m.setStyle({ color: '#fff', weight: 3 }); m.bringToFront(); }
  else { m._stZ = m.options.zIndexOffset; m.setZIndexOffset(20000); m._icon && m._icon.classList.add('stack-hl'); }
}
map.on('popupclose', () => lightMarker(null));
// Rows that would read the same (two chests, two Koroks of one puzzle type) get a word after the name: the kind
// when the look-alikes are different kinds of thing, else the note (a chest's contents, a Korok's height), else a
// number. Rows with a name of their own get nothing.
function stackQualifiers(ms) {
  const out = ms.map(() => '');
  const groups = {};
  ms.forEach((m, i) => (groups[m._st.name] = groups[m._st.name] || []).push(i));
  for (const g of Object.values(groups)) {
    if (g.length < 2) continue;
    const kinds = new Set(g.map(i => ms[i]._st.kind || ''));
    for (const i of g) out[i] = (kinds.size > 1 ? ms[i]._st.kind : ms[i]._st.note) || '';
    const seen = {};
    for (const i of g) seen[out[i]] = (seen[out[i]] || 0) + 1;
    const n = {};
    for (const i of g) if (seen[out[i]] > 1) { n[out[i]] = (n[out[i]] || 0) + 1; out[i] = `${out[i]} #${n[out[i]]}`.trim(); }
  }
  return out;
}
function stackList(ms) {
  const el = document.createElement('div');
  const qual = stackQualifiers(ms);
  el.className = 'pop stack';
  el.innerHTML = `<h3>${esc(t('stack.title', { n: ms.length }))}</h3>` + ms.map((m, i) => `<details data-i="${i}">
    <summary><span class="si">${m._st.icon}</span><span class="nm">${esc(m._st.name)}${qual[i] ? ` <span class="nq">· ${esc(qual[i])}</span>` : ''}</span>${m._st.st ? `<i class="sd ${m._st.st}"></i>` : ''}</summary>
    <div class="sb"></div></details>`).join('');
  const rows = [...el.querySelectorAll('details')];
  const openRow = () => rows.find(d => d.open);
  rows.forEach(d => {
    const m = ms[d.dataset.i];
    d.addEventListener('toggle', () => {
      if (!d.open) { if (!openRow()) lightMarker(null); return; }
      d.querySelector('.sb').innerHTML = m._st.body();
      rows.forEach(o => o !== d && (o.open = false));   // one open at a time
      lightMarker(m);
    });
    d.querySelector('summary').addEventListener('mouseenter', () => lightMarker(m));
  });
  el.addEventListener('mouseleave', () => { const o = openRow(); lightMarker(o ? ms[o.dataset.i] : null); });
  return el;
}

// ---------- render ----------
function render() {
  markerLayer.clearLayers();
  pathLayer.clearLayers();
  if (!state.data) return;
  const q = state.tab === 'map' ? state.search.trim().toLowerCase() : '';
  const done = state.progress ? state.progress.done : {};
  const foundAll = (state.progress && state.progress.found) || {};
  const unkOff = state.off.has(UNK);
  const ms = [];
  for (const cat of CATS) {
    const catOff = state.off.has(cat.key);
    if (catOff && (!state.mystery || unkOff)) continue;
    const list = state.data[cat.data] || [];
    const flags = done[cat.key] || [];
    const found = foundAll[cat.key] || [];
    // the 13th memory's spot is shown once the twelve photos' memories are recalled (no spoiler before)
    const twelve = cat.key === 'memory' && list.every((o, i) => o.last || flags[i]);
    list.forEach((o, i) => {
      if (o.last && !twelve && !flags[i]) return;
      const isDone = !!flags[i];
      const isFound = !isDone && !!found[i];
      const hidden = state.mystery && !cat.service && !isDone && !isFound;
      if (hidden ? unkOff : catOff) return;
      if (state.mode === 'missing' && isDone) return;
      if (state.mode === 'done' && !isDone) return;
      if (layerOf(o.position.y) !== state.layer) return;
      // a ? never matches a search: typing "Korok" would show which ones are Koroks
      if (q && (hidden || !`${objName(cat, o)} ${o.display_name || ''}`.toLowerCase().includes(q))) return;
      const m = hidden ? unkMarker(toLatLng(o.position)) : iconMarker(cat, toLatLng(o.position), isDone, isFound);
      stackable(m, hidden
        ? { icon: '<b class="unk">?</b>', name: t('mystery.label'), st: '', body: () => unkRows(o) }
        : { icon: `<img src="${iconSrc(cat.icon)}" alt="">`, name: objName(cat, o), st: cat.track === false ? '' : isDone ? 'yes' : isFound ? 'found' : 'no',
            body: () => popupRows(cat, o, isDone, isFound), kind: SINGULAR[cat.key] || cat.label, note: stackNote(o) });
      ms.push(m);
      const path = o.path && (o.path.flowers ? o.path.flowers.map(f => f.position) : o.path.loop ? o.path.loop.map(f => f.position)
        : o.path.start && [o.path.start, o.path.end]);
      if (path && !isDone && !hidden) {
        pathLayer.addLayer(L.polyline(path.map(toLatLng), { color: cat.key === 'carry_korok' ? '#e3c27a' : '#6fd3c2', weight: 2, opacity: 0.8, dashArray: '4 4', interactive: false }));
        if (o.path.flowers) for (const f of path) pathLayer.addLayer(L.circleMarker(toLatLng(f), { radius: 2.5, color: '#f5a3d0', weight: 1, fillOpacity: 1, interactive: false }));
      }
    });
  }
  // drawn north to south, so a marker further down the map is on top, as HTML markers were
  ms.sort((a, b) => b.getLatLng().lat - a.getLatLng().lat).forEach(m => markerLayer.addLayer(m));
  renderLabels();
  renderPlayer();
}

// Link's position: live from a running Savage Wind when its control port answers (/api/live, see pollLive), else
// where the game last saved (PlayerStatus.SavePos).
const playerLayer = L.layerGroup().addTo(map);
let playerMarker = null, playerMarkerKey = '';
const playerPos = () => state.live || (state.progress && state.progress.player) || null;
function playerPopup(p) {
  const when = !state.live && state.progress && state.progress.mtime ? new Date(state.progress.mtime * 1000).toLocaleString(LOCALE) : '';
  return `<div class="pop"><h3>${esc(t('link'))}</h3><div class="row">${esc(t(state.live ? 'player.whereLive' : 'player.where'))}</div>
    ${when ? `<div class="row">${esc(t('player.saved', { when }))}</div>` : ''}<div class="row">x ${Math.round(p.x)} · y ${Math.round(p.y)} · z ${Math.round(p.z)}</div></div>`;
}
function renderPlayer() {
  renderTarget();
  const p = playerPos();
  $('#find-link').hidden = !p;
  const key = p && layerOf(p.y) === state.layer ? (state.live ? 'live' : 'saved') : '';
  if (!state.live) setFollow(false);
  if (key && key === playerMarkerKey && playerMarker) {   // same marker: just move it (live updates, 4 a second)
    playerMarker.setLatLng(toLatLng(p));
    playerMarker.setPopupContent(playerPopup(p));
    turnPlayer(p);
    if (state.follow) map.panTo(toLatLng(p), { animate: true, duration: 0.25, easeLinearity: 1, noMoveStart: true });
    return;
  }
  playerLayer.clearLayers();
  playerMarker = null;
  playerMarkerKey = key;
  if (!key) return;
  const s = 30;
  playerMarker = L.marker(toLatLng(p), {
    icon: L.divIcon({ className: 'mk player' + (state.live ? ' live' : ''), html: `<img src="${iconSrc('player')}" alt="">`,
      iconSize: [s, s], iconAnchor: [s / 2, s / 2], popupAnchor: [0, -s / 2] }),
    zIndexOffset: 10000, keyboard: false,
  });
  playerMarker.bindPopup(playerPopup(p));
  playerLayer.addLayer(playerMarker);
  playerTurn = null;
  turnPlayer(p);
}
// The arrow points up (north) in the icon. Live, it turns the way the camera looks (heading: degrees clockwise from
// north, from the yaw of Savage Wind's `pos`), which while playing is the way Link goes. The angle is kept unwrapped
// so the short glide between updates never spins the long way round (359 -> 1 turns by 2 degrees). A save has no
// facing: the arrow then points north.
let playerTurn = null;
function turnPlayer(p) {
  const img = playerMarker && playerMarker.getElement() && playerMarker.getElement().querySelector('img');
  if (!img) return;
  if (typeof p.heading !== 'number') { img.style.transform = ''; playerTurn = null; return; }
  if (playerTurn === null) playerTurn = p.heading;
  else playerTurn += ((p.heading - playerTurn) % 360 + 540) % 360 - 180;
  img.style.transform = `rotate(${playerTurn}deg)`;
}

// Live position. Savage Wind started with SAVAGEWIND_CONTROL=7777 answers `pos` on a local port; the server asks it
// four times a second for /api/live. Fast polls here while it answers, slow ones while it doesn't (game closed or
// started without the variable), and none while switched off.
const LIVE_MS = 250, LIVE_IDLE_MS = 2000;
state.liveOn = store.get('live', true);
state.live = null;
state.liveReason = 'missing';
let liveTimer = null;
function setLive(p, reason) {
  const was = state.live;
  state.live = p;
  state.liveReason = p ? 'live' : reason || 'missing';
  if (!!was !== !!p || (was && p && (was.x !== p.x || was.y !== p.y || was.z !== p.z || was.heading !== p.heading))) renderPlayer();
  if (p && !was && isMini()) miniFollow();   // the game came up while the mini map is open
  renderLiveStatus();
}
async function pollLive() {
  clearTimeout(liveTimer);
  if (!state.liveOn) { setLive(null, 'off'); return; }
  try {
    const r = await getJSON('/api/live');
    setLive(r.live ? { x: r.x, y: r.y, z: r.z, heading: r.heading } : null, r.reason);
  } catch { setLive(null, 'missing'); }
  if (state.liveOn) liveTimer = setTimeout(pollLive, state.live ? LIVE_MS : LIVE_IDLE_MS);
}
function renderLiveStatus() {
  const el = $('#live-msg');
  if (el) el.textContent = t('live.status.' + state.liveReason);
  if (state.live) state.gameStarting = false;
  if (typeof renderGame === 'function') renderGame();
}

function renderLegend() {
  const done = state.progress ? state.progress.done : {};
  const el = $('#legend');
  el.innerHTML = `<label class="check mystery" title="${esc(t('mystery.hint'))}"><input type="checkbox" id="mystery" ${state.mystery ? 'checked' : ''}>
    <span>${esc(t('mystery.toggle'))}</span></label>`;
  el.querySelector('#mystery').onchange = e => { state.mystery = e.target.checked; store.set('mystery', state.mystery); renderLegend(); render(); };
  if (state.mystery) {
    const found = (state.progress && state.progress.found) || {};
    let left = 0;
    for (const cat of CATS) {
      if (cat.service) continue;
      const d = done[cat.key] || [], f = found[cat.key] || [];
      (state.data[cat.data] || []).forEach((o, i) => { if (!d[i] && !f[i]) left++; });
    }
    const b = document.createElement('button');
    b.className = 'cat' + (state.off.has(UNK) ? ' off' : '');
    b.title = state.off.has(UNK) ? t('legend.show') : t('legend.hide');
    b.innerHTML = `<span class="unk-ico">?</span><span>${esc(t('mystery.label'))}</span><span class="n">${left}</span>`;
    b.onclick = () => { state.off.has(UNK) ? state.off.delete(UNK) : state.off.add(UNK); store.set('off', [...state.off]); renderLegend(); render(); };
    el.appendChild(b);
    el.insertAdjacentHTML('beforeend', `<p class="mystery-note">${esc(t('mystery.note'))}</p>`);
  }
  let group = null;
  for (const cat of CATS) {
    if (cat.group !== group) {
      group = cat.group;
      el.insertAdjacentHTML('beforeend', `<h2>${esc(group)}</h2>`);
      if (cat.key === 'tower') el.appendChild(namesButton());   // first row of "Places"
    }
    const total = (state.data[cat.data] || []).length;
    const n = (done[cat.key] || []).filter(Boolean).length;
    const b = document.createElement('button');
    b.className = 'cat' + (state.off.has(cat.key) ? ' off' : '') + (total && n === total ? ' complete' : '');
    b.title = state.off.has(cat.key) ? t('legend.show') : t('legend.hide');
    b.innerHTML = cat.track === false
      ? `<img src="${iconSrc(cat.icon)}" alt=""><span>${esc(cat.label)}</span><span class="n">${total}</span>`
      : `<img src="${iconSrc(cat.icon)}" alt=""><span>${esc(cat.label)}</span><span class="n">${n} / ${total}</span>
      <span class="bar"><i style="width:${total ? (100 * n / total).toFixed(1) : 0}%"></i></span>`;
    b.onclick = () => { state.off.has(cat.key) ? state.off.delete(cat.key) : state.off.add(cat.key); store.set('off', [...state.off]); renderLegend(); render(); };
    el.appendChild(b);
  }
}

function namesButton() {
  const off = state.off.has(NAMES);
  const b = document.createElement('button');
  b.className = 'cat' + (off ? ' off' : '');
  b.title = off ? t('legend.show') : t('legend.hide');
  b.innerHTML = `<span class="names-ico">Aa</span><span>${esc(t('legend.names'))}</span>`;
  b.onclick = () => { off ? state.off.delete(NAMES) : state.off.add(NAMES); store.set('off', [...state.off]); renderLegend(); renderLabels(); };
  return b;
}

function renderSummary() {
  const d = state.progress ? state.progress.done : {};
  const cnt = k => (d[k] || []).filter(Boolean).length;
  const all = k => ((state.data && state.data[k]) || []).length;
  const items = [
    [t('sum.korokSeeds'), cnt('korok'), all('koroks') || 900],
    [t('sum.shrines'), cnt('shrine'), all('shrines') || 120],
    [t('sum.towers'), cnt('tower'), all('towers') || 15],
    [t('sum.beasts'), cnt('divine_beast'), all('divine_beasts') || 4],
    [t('sum.playtime'), state.progress ? fmtTime(state.progress.playtime) : '–', null],
  ];
  $('#summary').innerHTML = items.map(([l, n, t]) =>
    `<div class="big"><b>${t == null ? esc(n) : `${n}<small style="color:var(--muted);font-size:12px"> / ${t}</small>`}</b><span>${esc(l)}</span></div>`).join('');
}

// ---------- quests ----------
const ptLatLng = p => toLatLng({ x: p[0], z: p[2] });
const rawStatus = q => (state.progress && state.progress.quests && state.progress.quests[q.id]) || ['locked', 'NotReady'];
// "queued": unlocked, but its giver hands out the previous quest of the series first
function qStatus(q) {
  const s = rawStatus(q);
  if (s[0] === 'available' && q.after) {
    const prev = state.quests.find(x => x.id === q.after);
    if (prev && rawStatus(prev)[0] !== 'done') return ['queued', s[1], false];
  }
  return s;
}
const qStep = (q, name) => q.steps.find(s => s.name === name);
// where to go for an active quest: the places of the step after the one reached
const targetPoints = q => { const s = qStep(q, rawStatus(q)[3]); return (s && s.points) || []; };
const humanize = s => s.replace(/_/g, ' ').replace(/([a-z])([A-Z0-9])/g, '$1 $2');

const questName = id => (state.quests.find(q => q.id === id) || {}).name || humanize(id);
const startPoints = q => (q.start && q.start.points) || [];
// "To start: talk to <giver> in <region>." (either part may be missing)
const startText = q => (q.giver && q.region ? t('quest.startBoth', { who: q.giver, region: q.region })
  : q.giver ? t('quest.startWho', { who: q.giver }) : q.region ? t('quest.startWhere', { region: q.region }) : '');

function questText(q) {
  const [st, step] = qStatus(q);
  const sp = startPoints(q), approx = q.start && !q.start.exact;
  if (st === 'locked') {
    const needs = ((q.requires && q.requires.quests) || []).filter(id => id !== q.id)
      .filter(id => { const s = state.quests.find(x => x.id === id); return !s || qStatus(s)[0] !== 'done'; });
    return {
      label: t('qs.locked'),
      need: needs.length ? t('quest.needs', { list: needs.map(questName).join(t('list.sep')) }) : t('quest.later'),
      points: sp, goto: sp.length ? (approx ? t('goto.area') : t('goto.giver')) : '', kind: 'start',
    };
  }
  if (st === 'queued') {
    return {
      label: t('qs.queued'),
      need: t('quest.queuedBy', { who: q.giver || t('quest.theGiver'), quest: questName(q.after) }),
      points: sp, goto: sp.length ? (approx ? t('goto.area') : t('goto.giver')) : '', kind: 'start',
    };
  }
  if (st === 'available') {
    return {
      label: q.category === 'main' ? t('quest.mainNotStarted') : t('qs.available'),
      need: startText(q),
      hint: q.category === 'main' ? '' : t('quest.appearHint'),
      points: sp, goto: sp.length ? (approx ? t('goto.startArea') : t('goto.giver')) : '', kind: 'start',
    };
  }
  const s = qStep(q, step);
  if (st === 'done') return { label: t('quest.completed'), text: s ? s.text : '' };
  const pts = targetPoints(q);
  return { label: t('quest.inProgress'), text: (s && s.text) || '', points: pts, goto: pts.length ? t('goto.step') : '', kind: 'target' };
}

function renderQuests() {
  const el = $('#quests');
  if (!state.quests) { el.innerHTML = `<div class="empty">${t('quests.noData')}</div>`; return; }
  const q = state.search.trim().toLowerCase();
  const counts = { active: 0, available: 0, queued: 0, done: 0, locked: 0 };
  for (const x of state.quests) counts[qStatus(x)[0]]++;
  $('#qsummary').innerHTML = [[t('qs.active'), counts.active], [t('qs.done'), `${counts.done}<small style="color:var(--muted);font-size:12px"> / ${state.quests.length}</small>`],
    [t('qsum.ready'), counts.available], [t('qsum.waiting'), `${counts.queued + counts.locked}`]]
    .map(([l, n]) => `<div class="big"><b>${n}</b><span>${esc(l)}</span></div>`).join('');
  const open = store.get('qopen', { main: true, side_quest: true, shrine: true });
  let html = '', shown = 0;
  for (const [cat, label] of QCATS) {
    const all = state.quests.filter(x => x.category === cat);
    const list = all.filter(x => {
      const st = qStatus(x)[0];
      if (state.qmode === 'active' && st !== 'active') return false;
      if (state.qmode === 'available' && !['available', 'queued', 'locked'].includes(st)) return false;
      if (state.qmode === 'done' && st !== 'done') return false;
      return !q || `${x.name} ${x.giver} ${x.region}`.toLowerCase().includes(q);
    });
    if (!list.length) continue;
    shown += list.length;
    const done = all.filter(x => qStatus(x)[0] === 'done').length;
    html += `<details class="qgroup" data-cat="${cat}" ${open[cat] !== false ? 'open' : ''}><summary>${esc(label)}<span class="n">${esc(t('quests.groupDone', { done, all: all.length }))}</span></summary>`;
    for (const x of list) {
      const [st] = qStatus(x);
      const t = questText(x);
      html += `<div class="quest ${state.openQuest === x.id ? 'open' : ''}" data-id="${esc(x.id)}">
        <div class="t"><b>${esc(x.name)}</b><span class="chip ${st}">${QSTATUS[st]}</span></div>
        <div class="meta">${esc([x.giver, x.region].filter(Boolean).join(' · '))}</div>
        <div class="body"><div class="step">${esc(t.label)}</div>
        ${t.need ? `<div class="need">${esc(t.need)}</div>` : ''}${t.text ? `<div class="txt">${esc(t.text)}</div>` : ''}
        ${t.hint ? `<div class="hint">${esc(t.hint)}</div>` : ''}
        ${t.goto ? `<button class="goto" data-id="${esc(x.id)}">${esc(t.goto)}</button>` : ''}</div></div>`;
    }
    html += '</details>';
  }
  el.innerHTML = shown ? html : `<div class="empty">${esc(q ? t('quests.noneSearch') : t('quests.none'))}</div>`;
}

// Hidden goals (this fork, fork_quests.py): where a quest that only pins its giver really wants you to go. Off by
// default (spoilers); a violet ? while the quest is active.
function hiddenGoals(x) {
  const s = qStep(x, rawStatus(x)[3]);
  return [...((s && s.hidden) || []), ...(x.hidden || [])];
}
function renderQuestTargets(focusId) {
  questLayer.clearLayers();
  if (!state.quests || !state.progress) return;
  for (const x of state.quests) {
    const [st, step] = qStatus(x);
    const focus = x.id === focusId;
    if (st === 'active' && state.qhidden) {
      for (const p of hiddenGoals(x)) {
        if (layerOf(p[1]) !== state.layer) continue;
        const m = L.marker(ptLatLng(p), { icon: L.divIcon({ className: 'hmk', html: '?', iconSize: [24, 24] }), zIndexOffset: 950 });
        stackable(m, { icon: '<b class="h">?</b>', name: x.name, st: '', body: () => `<div class="row">Hidden goal of an active quest</div>
          <div class="row">The quest's own marker only points to who to report to; this is where the game sets the quest's
          progress when you get there.</div>` });
        questLayer.addLayer(m);
      }
    }
    if (st === 'active' && (state.qtargets || focus)) {
      for (const p of targetPoints(x)) {
        if (layerOf(p[1]) !== state.layer) continue;
        const m = L.marker(ptLatLng(p), { icon: L.divIcon({ className: 'qmk' + (focus ? ' focus' : ''), iconSize: [26, 26] }), zIndexOffset: 1000 });
        stackable(m, { icon: '<b class="q"></b>', name: x.name, st: '', body: () => `<div class="row">${esc(t('quest.inProgress'))}</div>
          <div class="row">${esc([x.giver, x.region].filter(Boolean).join(' · '))}</div>` });
        questLayer.addLayer(m);
      }
    } else if ((st === 'available' && state.qstarts) || (['available', 'queued', 'locked'].includes(st) && focus)) {
      const approx = x.start && !x.start.exact;
      for (const p of startPoints(x).slice(0, approx ? 1 : 4)) {
        if (layerOf(p[1]) !== state.layer) continue;
        const m = L.marker(ptLatLng(p), { icon: L.divIcon({ className: 'smk' + (approx ? ' approx' : '') + (focus ? ' focus' : ''), html: '!', iconSize: [22, 22] }), zIndexOffset: 900 });
        stackable(m, { icon: '<b class="s">!</b>', name: x.name, st: '', body: () => `
          <div class="row">${QSTATUS[st]}${x.giver ? ` · ${esc(x.giver)}` : ''}${x.region ? ` · ${esc(x.region)}` : ''}</div>
          <div class="row">${esc(approx ? t('quest.approx') : t('quest.giverSpot'))}</div>` });
        questLayer.addLayer(m);
      }
    }
  }
}

function showQuestOnMap(id) {
  const x = state.quests.find(q => q.id === id);
  const t = x && questText(x);
  if (!t || !t.points || !t.points.length) return;
  const p = t.points[0];
  if (layerOf(p[1]) !== state.layer) setLayer(layerOf(p[1]));
  renderQuestTargets(id);
  map.flyTo(ptLatLng(p), Math.max(map.getZoom(), 1.5), { duration: 0.6 });
  if (window.innerWidth <= 760) document.body.classList.remove('panel-open');
}

$('#quests').addEventListener('click', e => {
  const go = e.target.closest('.goto');
  if (go) { e.stopPropagation(); showQuestOnMap(go.dataset.id); return; }
  const card = e.target.closest('.quest');
  if (card) { state.openQuest = state.openQuest === card.dataset.id ? null : card.dataset.id; renderQuests(); }
});
$('#quests').addEventListener('toggle', e => {
  const d = e.target.closest('.qgroup');
  if (!d) return;
  const open = store.get('qopen', {}); open[d.dataset.cat] = d.open; store.set('qopen', open);
}, true);

// ---------- outfits ----------
// Definitions from /data/outfits.json (build_outfits.py): sets of pieces, each with its upgrade levels (one actor
// and IsGet_ flag per level, the materials each takes) and where to get it. The save gives, per piece,
// [best level ever had, level carried now] (-1: none) and the material counts in the inventory.
const outfitLayer = L.layerGroup().addTo(map);
const pieces = () => (state.outfits || []).flatMap(s => s.pieces);
const oState = p => (state.progress && state.progress.outfits && state.progress.outfits[p.id]) || [-1, -1];
const maxLevel = p => p.levels.length - 1;
const fairiesRestored = () => ((state.progress && state.progress.done.great_fairy) || []).filter(Boolean).length;
function oStatus(p) {
  const [ever, now] = oState(p);
  if (ever < 0) return 'missing';
  if (ever >= maxLevel(p) && maxLevel(p) > 0) return 'max';
  return now < 0 ? 'stored' : 'have';
}
const OSTATUS = Object.fromEntries(['missing', 'have', 'stored', 'max'].map(k => [k, t('ost.' + k)]));
const stars = (n, max) => max > 0 ? `<span class="stars">${'★'.repeat(Math.max(n, 0))}<i>${'★'.repeat(max - Math.max(n, 0))}</i></span>` : '';
// The Adventure Log quest named after the piece (the DLC's EX treasure quests), if there is one
// the piece's inventory picture from the game files (build_outfits.write_icons); ?v= changes after a rebuild
const outfitImg = (p, cls) => p.icon ? `<img class="${cls}" src="/assets/outfiticons/${encodeURIComponent(p.id)}.webp?v=${state.outfitStamp || 0}" alt="" loading="lazy">` : `<span class="${cls} noimg"></span>`;
const outfitQuest = p => (state.quests || []).find(q => q.name.includes(p.name) && q.category === 'side_quest');

function sourceHtml(p, s, i) {
  const go = s.points && s.points.length ? `<button class="goto" data-id="${esc(p.id)}" data-src="${i}">${esc(t('goto.outfit'))}</button>` : '';
  let main = '', sub = [];
  if (s.type === 'shop') {
    main = s.place ? t('outfit.shop', { who: s.who, place: s.place }) : t('outfit.shopNoPlace', { who: s.who });
    if (s.price) sub.push(t('outfit.price', { n: s.price.toLocaleString(LOCALE) }));
    if (s.rebuy) sub.push(t('outfit.rebuy'));
  } else if (s.type === 'chest') main = t('outfit.chest', { place: s.place });
  else if (s.type === 'shrine') main = t('outfit.shrine', { place: s.place });
  else if (s.type === 'amiibo') main = t('outfit.amiibo', { name: s.text });
  else main = s.text;
  return `<div class="src"><span>${esc(main)}${sub.length ? `<br><span class="sub">${esc(sub.join(' · '))}</span>` : ''}</span>${go}</div>`;
}

function upgradesHtml(p) {
  if (maxLevel(p) < 1) return '';
  const [ever] = oState(p);
  const have = (state.progress && state.progress.materials) || {};
  const fairies = fairiesRestored();
  let html = `<div class="sec">${esc(t('outfit.upgrades'))}</div>`;
  p.levels.forEach((lv, i) => {
    if (!i) return;
    const done = ever >= i;
    const mats = lv.mats.map(([id, name, n]) => {
      const c = have[id] || 0;
      return done ? `${esc(name)} ×${n}` : `<span class="${c >= n ? 'ok' : 'short'}">${esc(name)} ${c}/${n}</span>`;
    }).join(', ');
    const fairy = done ? '' : `<span class="fairy">${esc(tn('outfit.fairiesNeeded', i, { have: fairies }))}</span>`;
    html += `<div class="lv ${done ? 'done' : ''}"><b>${esc(t('outfit.level', { n: i }))}</b>${done ? `${esc(t('outfit.levelDone'))} · ` : ''}${mats}${fairy}</div>`;
  });
  return html;
}

function renderOutfits() {
  const el = $('#outfits');
  if (!state.outfits) { el.innerHTML = `<div class="empty">${t('outfits.noData')}</div>`; $('#osummary').innerHTML = ''; return; }
  const all = pieces();
  const q = state.tab === 'outfits' ? state.search.trim().toLowerCase() : '';
  const haveN = all.filter(p => oState(p)[0] >= 0).length;
  const upg = all.filter(p => maxLevel(p) > 0);
  const setsDone = state.outfits.filter(s => s.pieces.every(p => oState(p)[0] >= 0)).length;
  const small = n => `<small style="color:var(--muted);font-size:12px"> / ${n}</small>`;
  $('#osummary').innerHTML = [[t('osum.have'), `${haveN}${small(all.length)}`], [t('osum.sets'), `${setsDone}${small(state.outfits.length)}`],
    [t('osum.max'), `${upg.filter(p => oStatus(p) === 'max').length}${small(upg.length)}`], [t('osum.fairies'), `${fairiesRestored()}${small(4)}`]]
    .map(([l, n]) => `<div class="big"><b>${n}</b><span>${esc(l)}</span></div>`).join('');
  const open = store.get('oopen', {});
  let html = '', shown = 0;
  for (const set of state.outfits) {
    const list = set.pieces.filter(p => {
      const st = oStatus(p);
      if (state.omode === 'missing' && st !== 'missing') return false;
      if (state.omode === 'have' && st === 'missing') return false;
      if (state.omode === 'upgrade' && !((st === 'have' || st === 'stored') && maxLevel(p) > 0)) return false;
      if (!q) return true;
      const hay = [p.name, set.name, p.effect, ...p.sources.map(s => `${s.who || ''} ${s.place || ''} ${s.text || ''}`)].join(' ');
      return hay.toLowerCase().includes(q);
    });
    if (!list.length) continue;
    shown += list.length;
    const got = set.pieces.filter(p => oState(p)[0] >= 0).length;
    html += `<details class="qgroup" data-set="${esc(set.name)}" ${open[set.name] !== false ? 'open' : ''}><summary>${esc(set.name)}<span class="n">${esc(t('outfits.groupHave', { have: got, all: set.pieces.length }))}</span></summary>`;
    for (const p of list) {
      const st = oStatus(p), [ever, now] = oState(p);
      const quest = outfitQuest(p);
      const meta = [t('oslot.' + p.slot), p.effect, p.bonus ? t('outfit.bonus') : ''].filter(Boolean).join(' · ');
      const carried = now > 0 ? t('outfit.carried', { n: now }) : st === 'stored' && maxLevel(p) > 0 ? t('outfit.everHad', { n: ever }) : '';
      html += `<div class="quest outfit ${st} ${state.openOutfit === p.id ? 'open' : ''}" data-id="${esc(p.id)}">
        <div class="orow">${outfitImg(p, 'oimg')}<div class="ocol">
        <div class="t"><b>${esc(p.name)}</b>${stars(Math.max(ever, 0), maxLevel(p))}<span class="chip ${st}">${esc(OSTATUS[st])}</span></div>
        <div class="meta">${esc(meta)}</div></div></div>
        <div class="body">${p.icon ? outfitImg(p, 'obig') : ''}${carried ? `<div class="need">${esc(carried)}</div>` : ''}
          <div class="sec">${esc(t('outfit.howTo'))}</div>
          ${p.sources.length ? p.sources.map((s, i) => sourceHtml(p, s, i)).join('') : `<div class="src">${esc(t('outfit.unknown'))}</div>`}
          ${quest ? `<div class="src">${esc(t('outfit.quest', { quest: quest.name, status: QSTATUS[qStatus(quest)[0]] }))}</div>` : ''}
          ${upgradesHtml(p)}</div></div>`;
    }
    html += '</details>';
  }
  el.innerHTML = shown ? html : `<div class="empty">${esc(q ? t('outfits.noneSearch') : t('outfits.none'))}</div>`;
}

function showOutfitSource(id, i) {
  const p = pieces().find(x => x.id === id);
  const s = p && p.sources[i];
  if (!s || !s.points || !s.points.length) return;
  outfitLayer.clearLayers();
  const where = s.type === 'shop' ? (s.place ? t('outfit.shop', { who: s.who, place: s.place }) : t('outfit.shopNoPlace', { who: s.who }))
    : s.type === 'chest' ? t('outfit.chest', { place: s.place }) : s.type === 'shrine' ? t('outfit.shrine', { place: s.place }) : (s.place || s.text || '');
  for (const pt of s.points) {
    const m = L.marker(ptLatLng(pt), { icon: L.divIcon({ className: 'omk', html: '★', iconSize: [22, 22] }), zIndexOffset: 1100 });
    stackable(m, { icon: '<b class="o">★</b>', name: p.name, st: '', body: () => `<div class="row">${esc(where)}</div>`,
      pop: () => `<div class="pop opop">${outfitImg(p, 'pimg')}<div><h3>${esc(p.name)}</h3><div class="row">${esc(where)}</div></div></div>` });
    outfitLayer.addLayer(m);
  }
  if (s.points.length === 1) map.flyTo(ptLatLng(s.points[0]), Math.max(map.getZoom(), 1.5), { duration: 0.6 });
  else map.flyToBounds(L.latLngBounds(s.points.map(ptLatLng)).pad(0.3), { duration: 0.6, maxZoom: 1.5 });
  if (window.innerWidth <= 760) document.body.classList.remove('panel-open');
}

$('#outfits').addEventListener('click', e => {
  const go = e.target.closest('.goto');
  if (go) { e.stopPropagation(); showOutfitSource(go.dataset.id, Number(go.dataset.src)); return; }
  const card = e.target.closest('.outfit');
  if (card) { state.openOutfit = state.openOutfit === card.dataset.id ? null : card.dataset.id; renderOutfits(); }
});
$('#outfits').addEventListener('toggle', e => {
  const d = e.target.closest('.qgroup');
  if (!d) return;
  const open = store.get('oopen', {}); open[d.dataset.set] = d.open; store.set('oopen', open);
}, true);

function setTab(tab) {
  state.tab = tab; store.set('tab', tab);
  document.body.classList.toggle('tab-quests', tab === 'quests');
  document.body.classList.toggle('tab-outfits', tab === 'outfits');
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#search').placeholder = t(tab === 'quests' ? 'search.quests' : tab === 'outfits' ? 'search.outfits' : 'search.map');
  $('#search').value = '';
  state.search = '';
  render();
  renderQuests();
  renderOutfits();
}

function setStatus(text, cls) { const s = $('#status'); s.textContent = text; s.className = 'status' + (cls ? ' ' + cls : ''); }

// ---------- data ----------
async function getJSON(url) {
  const r = await fetch(url, { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || r.statusText);
  return j;
}

async function loadSlots() {
  const s = await getJSON('/api/slots');
  const sel = $('#slot');
  const cur = state.slot;
  sel.innerHTML = `<option value="latest">${esc(t('slot.latest', { n: s.latest ?? '–' }))}</option>` +
    s.slots.map(x => `<option value="${x.slot}" ${x.error ? 'disabled' : ''}>${esc(t('slot.item', { n: x.slot,
      info: x.error ? t('slot.unreadable') : fmtTime(x.playtime), date: new Date(x.mtime * 1000).toLocaleString(LOCALE) }))}</option>`).join('');
  sel.value = [...sel.options].some(o => o.value === String(cur)) ? String(cur) : 'latest';
  state.slot = sel.value;
  return s;
}

async function loadProgress() {
  const p = await getJSON('/api/progress?slot=' + encodeURIComponent(state.slot));
  state.progress = p;
  state.lastMtime = p.mtime;
  renderSummary(); renderLegend(); render(); renderQuests(); renderQuestTargets(); renderOutfits();
  setStatus(t('status.live', { n: p.slot, time: new Date(p.mtime * 1000).toLocaleTimeString(LOCALE) }), 'live');
}

async function poll() {
  let again = true;
  try {
    const s = await loadSlots();
    const slotNo = state.slot === 'latest' ? s.latest : Number(state.slot);
    const info = s.slots.find(x => x.slot === slotNo);
    if (info && (info.mtime !== state.lastMtime || !state.progress || state.progress.slot !== slotNo)) await loadProgress();
    // background update of the map data (e.g. first start after an app update)
    if (s.job && s.job.upgrade) {
      if (s.job.running) setStatus(`${tMsg(s.job.message)} ${Math.round(s.job.progress * 100)}%`);
      else if (state.upgrading && s.job.done) { location.reload(); return; }
      state.upgrading = s.job.running;
    }
  } catch (e) {
    if (e instanceof TypeError) setStatus(t('status.notRunning'), 'err');
    else if (/setup required/.test(e.message)) { again = false; setStatus(t('status.setup')); openSetup(true); }
    else setStatus(t('status.cannotRead', { error: tMsg(e.message) }), 'err');
  } finally {
    if (again) setTimeout(poll, POLL_MS);
  }
}

// ---------- UI wiring ----------
function setLayer(l) {
  state.layer = l; store.set('layer', l);
  for (const k in overlays) map.hasLayer(overlays[k]) && map.removeLayer(overlays[k]);
  overlays[l].addTo(map);
  if (overlays[l].syncDetail) overlays[l].syncDetail();
  if (overlays[l].bringToBack) overlays[l].bringToBack();
  document.querySelectorAll('#layers button[data-layer]').forEach(b => b.classList.toggle('on', b.dataset.layer === l));
  render();
  renderQuestTargets();
}

document.querySelectorAll('#layers button[data-layer]').forEach(b => b.onclick = () => setLayer(b.dataset.layer));
// Link button: fly to Link. While the game is live it also keeps the map on him as he moves (the button stays lit),
// until it is clicked again, the map is dragged, or the live position ends.
function setFollow(on) {
  state.follow = on;
  $('#find-link').classList.toggle('on', on);
  $('#find-link').title = t(on ? 'link.following' : state.live ? 'link.titleLive' : 'link.title');
}
function focusLink() {
  const p = playerPos();
  if (!p) return;
  if (state.follow) { setFollow(false); return; }
  if (layerOf(p.y) !== state.layer) setLayer(layerOf(p.y));
  map.flyTo(toLatLng(p), Math.max(map.getZoom(), 1.5), { duration: 0.8 });
  if (state.live) map.once('moveend', () => { if (state.live) setFollow(true); });
  else setTimeout(() => playerMarker && playerMarker.openPopup(), 900);
}
$('#find-link').onclick = focusLink;
map.on('dragstart', () => setFollow(false));
// (style.css: the live arrow's glide is off while the map moves, so it doesn't trail behind during a fly or zoom;
// follow mode's own pans pass noMoveStart and keep it)
map.on('movestart zoomstart', () => map.getContainer().classList.add('map-moving'));
map.on('moveend zoomend', () => map.getContainer().classList.remove('map-moving'));
document.querySelectorAll('#mode button').forEach(b => {
  b.classList.toggle('on', b.dataset.mode === state.mode);
  b.onclick = () => {
    state.mode = b.dataset.mode; store.set('mode', state.mode);
    document.querySelectorAll('#mode button').forEach(x => x.classList.toggle('on', x === b));
    render();
  };
});
$('#slot').onchange = e => { state.slot = e.target.value; store.set('slot', state.slot); loadProgress().catch(err => setStatus(tMsg(err.message), 'err')); };
let searchTimer;
$('#search').oninput = e => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { state.search = e.target.value; render(); renderQuests(); renderOutfits(); }, 150); };
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
document.querySelectorAll('#qmode button').forEach(b => {
  b.classList.toggle('on', b.dataset.q === state.qmode);
  b.onclick = () => {
    state.qmode = b.dataset.q; store.set('qmode', state.qmode);
    document.querySelectorAll('#qmode button').forEach(x => x.classList.toggle('on', x === b));
    renderQuests();
  };
});
document.querySelectorAll('#omode button').forEach(b => {
  b.classList.toggle('on', b.dataset.o === state.omode);
  b.onclick = () => {
    state.omode = b.dataset.o; store.set('omode', state.omode);
    document.querySelectorAll('#omode button').forEach(x => x.classList.toggle('on', x === b));
    renderOutfits();
  };
});
$('#qtargets').checked = state.qtargets;
$('#qtargets').onchange = e => { state.qtargets = e.target.checked; store.set('qtargets', state.qtargets); renderQuestTargets(); };
$('#qstarts').checked = state.qstarts;
$('#qstarts').onchange = e => { state.qstarts = e.target.checked; store.set('qstarts', state.qstarts); renderQuestTargets(); };
$('#qhidden').checked = state.qhidden;
$('#qhidden').onchange = e => { state.qhidden = e.target.checked; store.set('qhidden', state.qhidden); renderQuestTargets(); };
$('#all-on').onclick = () => { state.off.clear(); store.set('off', []); renderLegend(); render(); };
$('#all-off').onclick = () => { LEGEND.forEach(c => state.off.add(c.key)); state.off.add(UNK); store.set('off', [...state.off]); renderLegend(); render(); };
$('#panel-toggle').onclick = () => document.body.classList.toggle('panel-open');
// On small screens the open panel covers the ☰ button: close with ×, by tapping the map beside it, or Esc.
const closePanel = () => document.body.classList.remove('panel-open');
$('#panel-close').onclick = closePanel;
$('#panel-scrim').onclick = closePanel;
addEventListener('keydown', e => { if (e.key === 'Escape') closePanel(); });

// ---------- setup / settings ----------
async function post(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-BotW-Progress': '1' }, body: JSON.stringify(body || {}) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || r.statusText);
  return j;
}

const setup = { selected: null, candidates: [], firstRun: false, polling: null };

function badgeHtml(info) {
  const b = [];
  b.push(info.exe || info.game ? '<span class="badge ok">Savage Wind</span>' : `<span class="badge warn">${esc(t('badge.saveOnly'))}</span>`);
  b.push(info.slots ? `<span class="badge ok">${esc(tn('badge.slots', info.slots))}</span>` : `<span class="badge warn">${esc(t('badge.noSaves'))}</span>`);
  b.push(info.game ? `<span class="badge ok">${esc(t('badge.quests'))}</span>` : `<span class="badge warn">${esc(t('badge.noQuests'))}</span>`);
  return `<div class="badges">${b.join('')}</div>`;
}

function renderCandidates() {
  const el = $('#cands');
  const list = [...setup.candidates];
  if (setup.selected && !list.some(c => c.path.toLowerCase() === setup.selected.path.toLowerCase())) list.unshift(setup.selected);
  if (!list.length) {
    el.innerHTML = `<div class="muted">${t('setup.noneFound')}</div>`;
  } else {
    el.innerHTML = list.map((c, i) => `<button class="cand ${setup.selected && setup.selected.path === c.path ? 'sel' : ''}" data-i="${i}">
      <span class="radio"></span><span><div class="p">${esc(c.path)}</div>${badgeHtml(c)}</span></button>`).join('');
    el.querySelectorAll('.cand').forEach(b => b.onclick = () => { selectFolder(list[+b.dataset.i]); });
  }
}

function selectFolder(info) {
  setup.selected = info;
  renderCandidates();
  const ch = $('#choice');
  ch.hidden = !(info && info.notes && info.notes.length);
  ch.innerHTML = info && info.notes ? info.notes.map(n => `<div class="note">${esc(tMsg(n))}</div>`).join('') : '';
  $('#setup-go').disabled = !(info && info.ok);
}

// ---------- new versions (the server asks GitHub; see server.Updates)
function renderUpdate(u) {
  const v = u.latest && u.latest.version;
  $('#update').hidden = !(u.newer && store.get('updateSkip', null) !== v);
  if (v) {
    $('#update-text').textContent = t('update.available', { v });
    $('#update-link').href = u.latest.url;
  }
  $('#update-on').checked = !!u.enabled;
  $('#update-msg').textContent = !u.enabled ? ''
    : u.newer ? t('update.available', { v }) + ' ' + t('update.current', { v: u.current })
    : v ? t('update.latest', { v: u.current })
    : u.error ? t('update.failed') : t('update.checking');
}
async function checkUpdate() {
  if (REMOTE) return;
  try { renderUpdate(await getJSON('/api/update')); } catch {}
}
$('#update-skip').onclick = () => {   // hidden until a version newer than this one
  getJSON('/api/update').then(u => { if (u.latest) store.set('updateSkip', u.latest.version); $('#update').hidden = true; }).catch(() => {});
};
$('#update-on').onchange = async e => {
  try { renderUpdate(await post('/api/update', { enabled: e.target.checked })); } catch {}
  setTimeout(checkUpdate, 4000);   // the check itself runs in the background
};
if (!REMOTE) { setTimeout(checkUpdate, 4000); setInterval(checkUpdate, 30 * 60 * 1000); }

// ---------- Play: start Savage Wind with its control port (server.Game); the page never says which file
state.game = null;
async function loadGame() {
  if (REMOTE) return;
  try { state.game = await getJSON('/api/game'); } catch { state.game = null; }
  renderGame();
}
// The game chip at the top of the map, next to Link: ▶ Play (asks for savagewind.exe first when it isn't known yet),
// Starting…, Load a save (the game answers, no save loaded) or Live (following; a click centres on Link).
function gameChip() {
  if (state.live) return 'live';
  if (state.liveOn && state.liveReason === 'not_in_world') return 'open';
  if (state.gameStarting) return 'starting';
  return 'play';
}
function renderGame() {
  const g = state.game;
  const chip = gameChip(), b = $('#play-game');
  b.hidden = REMOTE;
  b.dataset.state = chip;
  b.disabled = chip === 'starting';
  b.querySelector('span').textContent = t('game.chip.' + chip);
  b.title = t('game.chipTitle.' + chip);
  $('#game-play').disabled = !g || !!state.gameStarting;
  if (state.gameMsg) $('#game-msg').textContent = state.gameMsg;
  else $('#game-msg').textContent = !g ? '' : g.exe ? t('game.exe', { path: g.exe }) : t('game.none');
}
let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 8000);
}
async function chooseGame() {
  state.gameMsg = t('setup.browseNote'); renderGame();
  try { state.game = await post('/api/game/choose', {}); state.gameMsg = ''; }
  catch (e) { state.gameMsg = tMsg(e.message); toast(state.gameMsg); }
  renderGame();
  return state.game && state.game.exe;
}
async function playGame() {
  if (!state.game) await loadGame();
  if (!(state.game && state.game.exe)) {   // not known yet: pick it once, then start
    toast(t('game.pickFirst'));
    if (!await chooseGame()) return;
  }
  state.gameStarting = true; state.gameMsg = t('game.starting'); renderGame();
  try {
    state.game = await post('/api/game/start', {});
    if (!state.liveOn) { state.liveOn = true; store.set('live', true); $('#live-on').checked = true; }
    toast(t('game.starting'));
    pollLive();
    setTimeout(() => { state.gameStarting = false; state.gameMsg = ''; renderGame(); }, 20000);   // time to load
  } catch (e) {
    state.gameStarting = false; state.gameMsg = tMsg(e.message); toast(state.gameMsg);
  }
  renderGame();
}
$('#play-game').onclick = () => {
  const chip = gameChip();
  if (chip === 'live') { if (!state.follow) focusLink(); }
  else if (chip === 'open') toast(t('game.chipTitle.open'));
  else if (chip === 'play') playGame();
};
$('#game-play').onclick = playGame;
$('#game-choose').onclick = chooseGame;
if (REMOTE) $('#game-play').closest('.game-row').hidden = true;

// ---------- Live position switch (Settings)
$('#live-on').checked = state.liveOn;
$('#live-on').onchange = e => {
  state.liveOn = e.target.checked;
  store.set('live', state.liveOn);
  pollLive();
};
renderLiveStatus();

// ---------- Open on your phone
function renderLan(st) {
  // Settings section and the floating phone button's popup show the same thing
  $('#share-btn').classList.toggle('on', !!st.enabled);
  $('#share-off').hidden = !!st.enabled;
  $('#share-box').hidden = !st.enabled;
  $('#share-qr').innerHTML = st.qr || '';
  $('#share-url').textContent = st.url || '';
  $('#share-msg').hidden = !st.error;
  $('#share-msg').textContent = tMsg(st.error) || '';
  $('#lan-on').checked = !!st.enabled;
  $('#lan-box').hidden = !st.enabled;
  $('#lan-qr').innerHTML = st.qr || '';
  $('#lan-url').textContent = st.url || '';
  $('#lan-msg').hidden = !st.error;
  $('#lan-msg').textContent = tMsg(st.error) || '';
}
async function setLan(enabled) {
  const btn = enabled ? $('#share-on') : $('#share-stop'), label = btn.textContent;
  btn.disabled = true;
  btn.textContent = enabled ? t('share.turningOn') : t('share.turningOff');
  try { renderLan(await post('/api/lan', { enabled })); }
  catch (err) { renderLan({ enabled: false, error: err.message }); }
  finally { btn.disabled = false; btn.textContent = label; }
}
$('#lan-on').onchange = e => setLan(e.target.checked);
$('#share-on').onclick = () => setLan(true);
$('#share-stop').onclick = () => setLan(false);
function showShare(open) {
  $('#share-pop').hidden = !open;
  $('#share-btn').setAttribute('aria-expanded', String(open));
  if (open) getJSON('/api/lan').then(renderLan).catch(e => renderLan({ enabled: false, error: e.message }));
}
$('#share-btn').onclick = () => showShare($('#share-pop').hidden);
$('#share-close').onclick = () => showShare(false);
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#share-pop').hidden) showShare(false); });
$('#share-btn').hidden = REMOTE;   // the phone itself doesn't need it
if (!REMOTE) getJSON('/api/lan').then(st => $('#share-btn').classList.toggle('on', !!st.enabled)).catch(() => {});

async function openSetup(firstRun) {
  setup.firstRun = firstRun;
  $('#setup').hidden = false;
  $('#setup-close').hidden = firstRun;
  $('#setup-go').textContent = firstRun ? t('setup.go') : t('setup.save');
  $('#setup-title').textContent = firstRun ? t('setup.title') : t('settings');
  $('#setup-error').hidden = true;
  $('#job').hidden = true;
  $('#cands').innerHTML = `<div class="muted">${esc(t('setup.looking'))}</div>`;
  const dataNote = (dir, portable) => { $('#data-note').innerHTML = t('setup.dataNote', { dir: `<code id="data-dir">${esc(dir)}</code>` + (portable ? ' ' + esc(t('setup.portable')) : '') }); };
  dataNote('');
  try {
    const st = await getJSON('/api/setup?scan=1');
    dataNote(st.data_dir, st.portable);
    $('#setup-foot').textContent = t('setup.version', { v: st.version }) + (st.install ? t('setup.folder', { path: st.install.path }) : '');
    setup.candidates = st.candidates || [];
    setup.current = st.ready && st.install ? st.install.path : null;
    $('#lan-step').hidden = firstRun;
    $('#live-step').hidden = firstRun;
    if (!firstRun) loadGame();
    if (!firstRun) getJSON('/api/lan').then(renderLan).catch(() => {});
    checkUpdate();
    renderLang(st.lang);
    selectFolder(st.install && st.install.ok ? st.install : (setup.candidates[0] || null));
    if (st.job.running) watchJob();
  } catch (e) {
    $('#cands').innerHTML = `<div class="err">${esc(tMsg(e.message))}</div>`;
  }
}

// Language of the game text (names, quests): built from the game files in that language.
function renderLang(l) {
  if (!l) return;
  const name = code => (l.options.find(o => o[0] === code) || [code, code])[1];
  $('#lang-sel').innerHTML = [`<option value="auto">${esc(t('lang.auto', { name: name(l.game) }))}</option>`,
    ...l.options.map(([code, label]) => `<option value="${esc(code)}">${esc(label)}</option>`)].join('');
  $('#lang-sel').value = l.setting;
  $('#lang-msg').hidden = true;
}
$('#lang-sel').onchange = async e => {
  $('#lang-msg').hidden = true;
  try {
    await post('/api/lang', { lang: e.target.value });
    const st = await getJSON('/api/setup');
    if (st.job.running) watchJob();   // rebuilding names and quests in the new language, then reloads
    else if (st.lang && st.lang.effective !== I18N.lang) location.reload();   // nothing to rebuild (e.g. not set up yet)
  } catch (err) {
    $('#lang-msg').hidden = false;
    $('#lang-msg').textContent = tMsg(err.message);
  }
};

$('#browse').onclick = async () => {
  $('#browse-note').textContent = t('setup.browseNote');
  try {
    const r = await post('/api/setup/browse', { initial: setup.selected && setup.selected.path });
    if (r.info) selectFolder(r.info);
  } catch (e) {
    $('#browse-note').textContent = tMsg(e.message);
    return;
  }
  $('#browse-note').textContent = '';
};

function watchJob() {
  $('#job').hidden = false;
  $('#setup-go').disabled = true;
  clearInterval(setup.polling);
  setup.polling = setInterval(async () => {
    let st;
    try { st = await getJSON('/api/setup'); } catch { return; }
    const j = st.job;
    $('#job-bar').style.width = `${Math.round(j.progress * 100)}%`;
    $('#job-msg').textContent = tMsg(j.message) || '';
    if (j.running) return;
    clearInterval(setup.polling);
    if (j.error) {
      $('#setup-error').hidden = false;
      $('#setup-error').textContent = tMsg(j.error);
      $('#setup-go').disabled = false;
      $('#setup-go').textContent = t('setup.retry');
    } else if (j.done) {
      $('#job-msg').textContent = j.warning ? t('setup.readyWarn', { warning: tMsg(j.warning) }) : t('setup.ready');
      setTimeout(() => location.reload(), j.warning ? 2500 : 700);
    }
  }, 500);
}

$('#setup-go').onclick = async () => {
  if (!setup.selected) return;
  // Settings with the same, already set up folder: nothing to rebuild, just close.
  if (!setup.firstRun && setup.current && setup.selected.path === setup.current) { $('#setup').hidden = true; return; }
  $('#setup-error').hidden = true;
  try {
    await post('/api/setup/apply', { path: setup.selected.path });
    watchJob();
  } catch (e) {
    $('#setup-error').hidden = false;
    $('#setup-error').textContent = tMsg(e.message);
  }
};
$('#setup-close').onclick = () => { $('#setup').hidden = true; };
$('#open-settings').onclick = () => openSetup(false);
$('#open-settings').hidden = REMOTE;   // settings stay on the PC
// Inside the app's own window (server.run_window opens /?app=1) closing the window quits, so there's no
// Quit button; "Open in browser" shows the same map in the browser (e.g. on a second screen).
const IN_APP = new URLSearchParams(location.search).has('app');
$('#quit').hidden = IN_APP;
$('#open-browser').hidden = !IN_APP;
$('#open-browser').onclick = () => post('/api/open-browser').catch(() => {});
$('#quit').onclick = async () => {
  try { await post('/api/quit'); } catch {}
  document.body.insertAdjacentHTML('beforeend', `<div class="bye"><div><h2>${esc(t('bye.title'))}</h2><p>${esc(t('bye.text'))}</p></div></div>`);
};

// ---------- Target (this fork): pick any place (a popup's "Set as target", or a right-click on the map) and a
// line on the map plus an arrow at the top (also over the game in the mini map) show the way and the distance from
// Link. While the game is live the arrow turns with the camera: straight up means straight ahead. Reached (within
// TARGET_REACHED m): gone, with a note.
const TARGET_REACHED = 15;
const targetLayer = L.layerGroup().addTo(map);
state.target = store.get('target', null);
const fromLatLng = ll => ({ x: (ll.lng - SIZE / 2) * 8, z: (-ll.lat - SIZE / 2) * 8 });
function setTarget(t) {
  state.target = t;
  store.set('target', t);
  map.closePopup();
  renderTarget();
}
function renderTarget() {
  targetLayer.clearLayers();
  const hud = $('#target-hud');
  const tg = state.target;
  if (!tg) { hud.hidden = true; return; }
  const p = playerPos();
  const ring = L.marker(toLatLng(tg), { icon: L.divIcon({ className: 'tgt', html: '<i></i>', iconSize: [34, 34] }),
    zIndexOffset: 9000, keyboard: false, interactive: false });
  targetLayer.addLayer(ring);
  hud.hidden = false;
  $('#target-name').textContent = tg.name || 'Target';
  if (!p) { $('#target-dist').textContent = ''; $('#target-arrow').style.transform = ''; return; }
  targetLayer.addLayer(L.polyline([toLatLng(p), toLatLng(tg)], { color: '#ffd23f', weight: 3, opacity: .9, dashArray: '8 7', interactive: false }));
  const dx = tg.x - p.x, dz = tg.z - p.z, d = Math.hypot(dx, dz);
  if (state.live && d < TARGET_REACHED) { toast(`Arrived: ${tg.name || 'target'}`); setTarget(null); return; }
  const bearing = Math.atan2(dx, -dz) * 180 / Math.PI;          // clockwise from north (-z)
  const live = state.live && typeof p.heading === 'number';
  const turn = live ? bearing - p.heading : bearing;
  $('#target-arrow').style.transform = `rotate(${turn}deg)`;
  $('#target-dist').textContent = d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d)} m`;
  const dy = (tg.y != null && p.y != null) ? Math.round(tg.y - p.y) : 0;
  $('#target-dy').textContent = Math.abs(dy) >= 15 ? (dy > 0 ? `▲ ${dy} m` : `▼ ${-dy} m`) : '';
  hud.title = live ? 'The arrow turns with the camera: straight up is straight ahead' : 'The arrow points on the map (north is up)';
}
$('#target-clear').onclick = () => setTarget(null);
// "Set as target" in every popup except Link's own
map.on('popupopen', e => {
  const el = e.popup.getElement && e.popup.getElement();
  const box = el && el.querySelector('.leaflet-popup-content');
  if (!box || box.querySelector('.tgt-btn') || (playerMarker && e.popup._source === playerMarker)) return;
  const h = box.querySelector('h3');
  if (h && h.textContent === t('link')) return;
  const ll = e.popup.getLatLng();
  const b = document.createElement('button');
  b.className = 'tgt-btn'; b.textContent = '⌖ Set as target';
  b.onclick = ev => {
    ev.stopPropagation();
    const g = fromLatLng(ll), y = e.popup._tgtY;
    setTarget({ x: g.x, z: g.z, y: y != null ? y : null, name: h ? h.textContent.replace(/^\d+\.\s*/, '') : 'Target' });
  };
  box.appendChild(b);
  e.popup._updateLayout(); e.popup._updatePosition(); e.popup._adjustPan && e.popup._adjustPan();   // not update(): it redraws the content
});
// right-click anywhere: a target right there
map.on('contextmenu', e => {
  const g = fromLatLng(e.latlng);
  setTarget({ x: g.x, z: g.z, y: null, name: 'Marked spot' });
});
renderTarget();

// ---------- Mini map (#5, app window only): the window shrinks to a corner of the screen and stays on top of the
// game (server.Ui.set_view: size, place, on top), showing only the map following Link and the zoom buttons. Back to
// the full window with the button at the top right, or Esc. The browser (and the packaged Linux build, which always
// uses it) has no window to shrink: no button there.
const MINI_REFOLLOW_MS = 5000;   // dragged away in the mini map while live: back on Link after this long
let miniBusy = false, miniTimer = null;
$('#mini-btn').hidden = !IN_APP || REMOTE;
function isMini() { return document.body.classList.contains('mini'); }
function showMini(on) {
  document.body.classList.toggle('mini', on);
  if (on) { closePanel(); showShare(false); }
}
async function setMini(on) {
  if (miniBusy || isMini() === on) return;
  miniBusy = true;
  clearTimeout(miniTimer);
  map.closePopup();
  showMini(on);
  try { await post('/api/window', { mode: on ? 'mini' : 'normal' }); }
  catch (e) { showMini(!on); toast(tMsg(e.message)); }
  finally { miniBusy = false; }
  // the window has its new size now: let the map fill it, then go to Link
  setTimeout(() => { map.invalidateSize(); if (isMini()) miniFollow(); }, 200);
}
// Centre on Link (live, or where the game last saved) and, while the game is live, keep following him.
function miniFollow() {
  const p = playerPos();
  if (!isMini() || !p) return;
  if (layerOf(p.y) !== state.layer) setLayer(layerOf(p.y));
  map.setView(toLatLng(p), Math.max(map.getZoom(), 1), { animate: false });
  if (state.live) setFollow(true);
}
map.on('dragend', () => {
  clearTimeout(miniTimer);
  if (isMini() && state.live) miniTimer = setTimeout(() => { if (isMini() && state.live && !state.follow) miniFollow(); }, MINI_REFOLLOW_MS);
});
$('#mini-btn').onclick = () => setMini(true);
$('#mini-back').onclick = () => setMini(false);
$('#mini-back').ondblclick = () => setMini(false);
addEventListener('keydown', e => { if (e.key === 'Escape' && isMini()) setMini(false); });

(async function init() {
  try {
    const st = await getJSON('/api/setup');
    if (!st.ready && REMOTE) { setStatus(t('status.remoteNotSetUp'), 'err'); return; }
    if (!st.ready) { setStatus(t('status.setup')); await openSetup(true); return; }
    await setupBaseMaps();
    state.data = await getJSON('/data/map_data.json');
    addMapExtras(state.data);
    try { state.quests = (await getJSON('/data/quests.json')).quests; } catch { state.quests = null; }
    try { const o = await getJSON('/data/outfits.json'); state.outfits = o.sets; state.outfitStamp = o.built || 0; } catch { state.outfits = null; }
    setTab(state.tab);
    setLayer(state.layer);
    renderLegend(); renderSummary();
    await loadSlots();
    await loadProgress();
    // reloaded while mini (e.g. a language change): stay mini
    if (IN_APP && !REMOTE && (await getJSON('/api/window')).view === 'mini') { showMini(true); miniFollow(); }
  } catch (e) {
    setStatus(t('status.error', { error: tMsg(e.message) }), 'err');
  }
  setTimeout(poll, POLL_MS);
  pollLive();
  loadGame();
})();
