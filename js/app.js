/* Thai Lost Territories. Plain JavaScript, no build step. Data comes from js/claims.js and data/*.js. */
(() => {
const $ = id => document.getElementById(id), fmt = n => n.toLocaleString('en-US');
const COLOURS = {penang:'#d978c0',tenasserim:'#f4a3c4',cambodia_1867:'#9aa2e0',sip_song_chau_tai:'#ef7fa5',laos_1893:'#8fcf6e',west_bank_1904:'#f5a052',west_cambodia_1907:'#4fb58c',malay_1909:'#c3d94e',hsenwi:'#d9a66b',salween_1890s:'#b08be0',sipsong_panna:'#f07a63',perak:'#6fb1de',pahang:'#d6b3ea',ha_tien:'#c08a5e',preah_vihear:'#ffffff'};
const LIVE = 'https://tiles.openfreemap.org/styles/';           // free, no key: https://openfreemap.org
const VIEW = [[94.2, 1.2], [109.9, 24.9]], TEMPLE = [104.680, 14.391];
const SCAN_CORNERS = [[93, 25.2], [110, 25.2], [110, .5], [93, .5]];
const core = new Set(CLAIMS.filter(c => c.map === 'rtsd_1940').map(c => c.t));
const st = {map:'crma_2013', cmp:'rtsd_1940', ver:'snap', base:document.body.dataset.base || 'liberty', op:60, scan:0, sheet:'rtsd_1940', sel:null};
const mapOf = id => MAPS.find(m => m.id === id), claimsOf = id => CLAIMS.filter(c => c.map === id);
const EMPTY = {type:'FeatureCollection', features:[]};
const THAILAND = {type:'FeatureCollection', features:BASEMAP.land.features.filter(f => f.properties.id === 'THA')};
let shown = null, markers = [], popup = null, ready = false, ticket = 0, labelLayers = [];

// ---------- map ----------
const colour = name => { const e = document.createElement('i'); e.style.color = `var(--${name})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; };
function simpleStyle() {
  const c = Object.fromEntries(['sea','land','line','ink','bg','soft'].map(k => [k, colour(k)])), text = {'text-color':c.ink,'text-halo-color':c.bg,'text-halo-width':1.4};
  return {version:8, sources:{
      land:{type:'geojson',data:BASEMAP.land,attribution:'Natural Earth'}, prov:{type:'geojson',data:BASEMAP.provinces}, provn:{type:'geojson',data:BASEMAP.provinceNames}, riv:{type:'geojson',data:BASEMAP.rivers}, city:{type:'geojson',data:BASEMAP.cities}},
    layers:[
      {id:'sea',type:'background',paint:{'background-color':c.sea}},
      {id:'land',type:'fill',source:'land',paint:{'fill-color':c.land}},
      {id:'rivers',type:'line',source:'riv',paint:{'line-color':'#4aa5bb','line-width':1}},
      {id:'boundary-province',type:'line',source:'prov',minzoom:4.6,paint:{'line-color':c.line,'line-width':.6,'line-dasharray':[3,2]}},
      {id:'boundary-country',type:'line',source:'land',paint:{'line-color':c.line,'line-width':1.2}},
      {id:'city-dot',type:'circle',source:'city',filter:['<=',['get','rank'],['step',['zoom'],2,5.4,4,6.4,10]],paint:{'circle-radius':2.6,'circle-color':c.ink,'circle-stroke-color':c.bg,'circle-stroke-width':1}},
      {id:'province-name',type:'symbol',source:'provn',minzoom:5.9,layout:{'text-field':['get','name'],'text-font':['Noto Sans Regular'],'text-size':12,'symbol-sort-key':['get','a'],'text-letter-spacing':.04},paint:{...text,'text-color':c.soft}},
      {id:'city-name',type:'symbol',source:'city',filter:['<=',['get','rank'],['step',['zoom'],2,5.4,4,6.4,10]],layout:{'text-field':['get','name'],'text-font':['Noto Sans Regular'],'text-size':13,'text-variable-anchor':['bottom','left','right','top'],'text-radial-offset':.45,'symbol-sort-key':['get','rank']},paint:text}]};
}
// The map library can't join the letters of Khmer, Burmese and similar scripts, so those labels use the Latin name only.
function readable(l) {
  const f = l.layout?.['text-field']; if (!f || !/name/.test(JSON.stringify(f))) return l;
  const ok = x => ['is-supported-script', ['to-string', x]], latin = ['coalesce', ['get','name_en'], ['get','name:latin'], ['get','name']];
  return {...l, layout:{...l.layout, 'text-field':['case', ok(f), f, ok(latin), latin, '']}};
}
// Put our layers between the modern map's shapes and its borders and place names.
function compose(base) {
  const isBorder = l => /^boundary/.test(l.id), under = [], borders = [], labels = [];
  for (const l of base.layers) l.type === 'symbol' ? labels.push(readable(l)) : (isBorder(l) ? borders : under).push(l);
  labelLayers = labels.filter(l => l.layout?.visibility !== 'none').map(l => l.id);
  const fill = ['match', ['get','t'], ...Object.entries(COLOURS).flat(), '#ccc'];
  return {...base, sources:{...base.sources, zones:{type:'geojson',data:EMPTY}, compare:{type:'geojson',data:EMPTY}, thailand:{type:'geojson',data:THAILAND}},
    layers:[...under,
      {id:'x-thailand',type:'fill',source:'thailand',paint:{'fill-color':'#f7dc4a','fill-opacity':.6}},
      {id:'x-fill',type:'fill',source:'zones',paint:{'fill-color':fill,'fill-opacity':.6}},
      ...borders,
      {id:'x-thailand-line',type:'line',source:'thailand',layout:{'line-join':'round'},paint:{'line-color':'#17202a','line-width':1.3}},
      {id:'x-line',type:'line',source:'zones',layout:{'line-join':'round'},paint:{'line-color':'#17202a','line-width':1.3}},
      {id:'x-on',type:'line',source:'zones',filter:['==',['get','t'],''],layout:{'line-join':'round'},paint:{'line-color':'#17202a','line-width':3.4}},
      {id:'x-compare-halo',type:'line',source:'compare',layout:{'line-join':'round'},paint:{'line-color':'#ffffff','line-width':5,'line-opacity':.85}},
      {id:'x-compare',type:'line',source:'compare',layout:{'line-join':'round'},paint:{'line-color':'#c4161c','line-width':2.2,'line-dasharray':[3,1.6]}},
      ...labels]};
}
const map = new maplibregl.Map({container:'map', style:compose(simpleStyle()), bounds:VIEW, fitBoundsOptions:{padding:8}, minZoom:3, maxZoom:10, maxBounds:[[80,-9],[125,33]], dragRotate:false, pitchWithRotate:false, touchPitch:false, cooperativeGestures:true, attributionControl:{compact:true}});
map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();
map.addControl(new maplibregl.NavigationControl({showCompass:false}), 'top-right');
class Home { onAdd(m) { const d = this.el = document.createElement('div'); d.className = 'maplibregl-ctrl maplibregl-ctrl-group'; d.innerHTML = '<button type="button" title="Reset view" aria-label="Reset view" style="font-size:20px;color:#222">⟲</button>'; d.firstChild.onclick = () => m.fitBounds(VIEW, {padding:8}); return d; } onRemove() { this.el.remove(); } }
map.addControl(new Home(), 'top-right');
if (document.fullscreenEnabled) map.addControl(new maplibregl.FullscreenControl({container:document.querySelector('.map')}), 'top-right');
map.addControl(new maplibregl.ScaleControl({maxWidth:110}), 'bottom-left');

map.on('style.load', () => {
  ready = true; paint();
});

// ---------- live modern map, with the simple one as backup ----------
function say(text, retry) { const n = $('note'); n.hidden = !text; n.textContent = text || ''; if (text && retry) { const b = document.createElement('button'); b.textContent = 'Try again'; b.onclick = setBase; n.append(' ', b); } }
let tilesOk = false, tilesBad = 0, watch = 0;
async function setBase() {
  const mine = ++ticket; say('');
  if (st.base === 'simple') { if (shown !== 'simple') swap(simpleStyle(), 'simple'); return; }
  try {
    const r = await fetch(LIVE + st.base, {signal:AbortSignal.timeout(9000)}); if (!r.ok) throw r.status;
    const s = await r.json(); if (mine !== ticket) return; if (!Array.isArray(s.layers)) throw 'style';
    tilesOk = false; tilesBad = 0; swap(s, st.base);
    clearTimeout(watch); watch = setTimeout(() => { if (mine === ticket && shown !== 'simple' && !tilesOk) backup(); }, 12000);
  } catch { if (mine === ticket) backup(); }
}
function swap(style, name) { ready = false; shown = name; map.setStyle(compose(style), {diff:false}); }
function backup() { clearTimeout(watch); if (shown !== 'simple') swap(simpleStyle(), 'simple'); say('The live map isn’t available, so this is the simple one.', true); }
map.on('sourcedata', e => { if (e.sourceId === 'openmaptiles' && e.tile?.state === 'loaded') tilesOk = true; });
// Give up on the live map if its tile index fails, or several tiles do, before anything has loaded.
map.on('error', e => { if (shown !== 'simple' && !tilesOk && e.sourceId === 'openmaptiles' && (!e.tile || ++tilesBad >= 3)) backup(); });
addEventListener('online', () => { if (st.base !== 'simple' && shown === 'simple') setBase(); });

// ---------- scans: stored as text so they also load when the page is opened straight from disk ----------
const waiting = {};
const loadScan = id => document.body.dataset.scans === 'files' ? Promise.resolve(new URL(`data/scans/${id}.webp`, document.baseURI).href) : window.SCANS?.[id] ? Promise.resolve(SCANS[id]) : waiting[id] ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = `data/scans/${id}.js`; s.onload = () => ok(SCANS[id]); s.onerror = () => { delete waiting[id]; no(); }; document.head.append(s); });
async function paintScan() {
  const id = st.map === 'rtsd_1940' ? st.sheet : st.map, on = st.scan > 0;
  if (on) { let url; try { url = await loadScan(id); } catch { say('That scan didn’t load.'); return; }
    if (!ready || id !== (st.map === 'rtsd_1940' ? st.sheet : st.map)) return;
    const src = map.getSource('scan');
    if (!src) { map.addSource('scan', {type:'image', url, coordinates:SCAN_CORNERS}); map.addLayer({id:'x-scan',type:'raster',source:'scan',paint:{'raster-fade-duration':0}}, 'x-thailand'); }
    else if (src.xid !== id) src.updateImage({url}); map.getSource('scan').xid = id; }
  if (map.getLayer('x-scan')) { map.setPaintProperty('x-scan', 'raster-opacity', st.scan / 100); map.setLayoutProperty('x-scan', 'visibility', on ? 'visible' : 'none'); }
  for (const l of labelLayers) if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', st.scan >= 50 ? 'none' : 'visible');
}

// ---------- draw the chosen map ----------
const pick = (id, ver) => ({type:'FeatureCollection', features:ZONES.features.filter(f => f.properties.map === id && f.properties.version === ver)});
function paint() {
  if (!ready) return;
  const zs = pick(st.map, st.ver);
  map.getSource('zones').setData(zs); map.getSource('compare').setData(st.cmp && st.cmp !== st.map ? {type:'FeatureCollection', features:OUTLINES.features.filter(f => f.properties.map === st.cmp && f.properties.version === st.ver)} : EMPTY);
  markers.forEach(m => m.remove()); markers = [];
  const put = (cls, text, at, offset) => { const e = document.createElement('div'); e.className = 'mk'; e.innerHTML = `<div class="${cls}"></div>`; e.firstChild.textContent = text; e.style.pointerEvents = 'none'; markers.push(new maplibregl.Marker({element:e, offset}).setLngLat(at).addTo(map)); };
  for (const f of zs.features) for (const at of f.properties.labels) put('num', f.properties.n, at, f.properties.t === 'penang' ? [-18, 0] : [0, 0]);
  const pv = claimsOf(st.map).find(c => c.t === 'preah_vihear'); if (pv) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'temple'; b.title = 'Preah Vihear temple'; b.setAttribute('aria-label', `${pv.n}. Preah Vihear temple`); b.innerHTML = '<span class="dia"></span>';
    b.onclick = e => { e.stopPropagation(); st.sel = st.sel === 'preah_vihear' ? null : 'preah_vihear'; mark(); open(st.sel, TEMPLE); };
    put('num', pv.n, TEMPLE, [0, -18]); markers.push(new maplibregl.Marker({element:b}).setLngLat(TEMPLE).addTo(map));
  }
  tune(); mark(); paintScan();
}
function tune() { if (!ready) return; map.setPaintProperty('x-fill', 'fill-opacity', fillOpacity()); map.setPaintProperty('x-thailand', 'fill-opacity', st.op / 100); for (const m of markers) if (!m.getElement().matches('.temple')) m.getElement().style.visibility = st.scan >= 50 && st.op < 50 ? 'hidden' : ''; }
const fillOpacity = () => st.sel ? ['case', ['==', ['get','t'], st.sel], Math.min(1, st.op / 100 + .15), st.op / 100 * .35] : st.op / 100;
function mark() { if (ready) { map.setPaintProperty('x-fill', 'fill-opacity', fillOpacity()); map.setFilter('x-on', ['==', ['get','t'], st.sel || '']); } document.querySelector('.temple')?.classList.toggle('on', st.sel === 'preah_vihear'); for (const b of $('leg').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.t === st.sel); }
const area = (label, v) => v == null ? '' : `<small>${label}: ${fmt(v)} km²</small>`;
function open(t, at) {
  popup?.remove(); popup = null; if (!t) return;
  const c = claimsOf(st.map).find(c => c.t === t); if (!c) return;
  popup = new maplibregl.Popup({maxWidth:'260px', focusAfterOpen:false}).setLngLat(at).setHTML(`<b>${c.n}. ${TERRITORIES[t][0]}</b><small lang="th">${TERRITORIES[t][1]}</small><small>${c.ce}${c.be ? ' · พ.ศ. ' + c.be : ''} · ${c.to}</small>${area('Stated', c.stated)}${area('Traced', c.traced)}`).addTo(map);
}
map.on('click', e => { const f = map.getLayer('x-fill') && map.queryRenderedFeatures(e.point, {layers:['x-fill']})[0]; st.sel = f ? f.properties.t : null; mark(); open(st.sel, e.lngLat); });
map.on('mousemove', e => { map.getCanvas().style.cursor = map.getLayer('x-fill') && map.queryRenderedFeatures(e.point, {layers:['x-fill']}).length ? 'pointer' : ''; });

// ---------- page ----------
const chip = (t, n) => `<i class="${t === 'preah_vihear' ? 'pt' : ''}" style="background:${COLOURS[t]}">${n}</i>`;
function draw() {
  const m = mapOf(st.map), cs = claimsOf(st.map);
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.m === st.map);
  $('mh').textContent = `${m.author}, ${m.year}`;
  $('mw').innerHTML = `${m.th ? `<span lang="th">${m.th}</span><br>` : ''}<b>${m.work}</b>${m.en ? ` (${m.en})` : ''}${m.military ? '<br><span class="mil">Made by a military body</span>' : ''}`;
  $('ms').textContent = `${m.losses} losses, about ${fmt(m.drawn)} km² drawn` + (m.beyond1940 > 500 ? `, ${fmt(m.beyond1940)} km² of it outside the 1940 outline.` : '.');
  for (const k of ['base','cmp','ver','op','scan','sheet']) $(k).value = st[k];
  $('shl').style.display = st.map === 'rtsd_1940' ? '' : 'none';
  $('leg').innerHTML = cs.map(c => `<li><button data-t="${c.t}" aria-pressed="false">${chip(c.t, c.n)}<span>${TERRITORIES[c.t][0]}<small lang="th">${TERRITORIES[c.t][1]}</small>${core.has(c.t) ? '' : '<small><em>Not on the 1940 map</em></small>'}</span><span>${c.ce}${c.be ? ' · พ.ศ. ' + c.be : ''}<small>${c.to}</small></span></button></li>`).join('');
  popup?.remove(); popup = null; paint(); mark();
  const h = '#' + st.map.replace('_', '-'); if (location.hash !== h) history.replaceState(null, '', h);
}
function choose(id) { st.map = id; if (!claimsOf(id).some(c => c.t === st.sel)) st.sel = null; draw(); }
$('tabs').innerHTML = MAPS.map(m => `<button data-m="${m.id}"><b>${m.year}</b>${m.losses} losses${m.military ? '<br><span class="mil">Military</span>' : ''}</button>`).join('');
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) choose(b.dataset.m); };
$('cmp').innerHTML = '<option value="">None</option><option value="modern">Modern borders</option>' + MAPS.map(m => `<option value="${m.id}">${m.year}, ${m.losses} losses</option>`).join('');
$('leg').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.sel = st.sel === b.dataset.t ? null : b.dataset.t; mark(); const f = ZONES.features.find(f => f.properties.map === st.map && f.properties.version === st.ver && f.properties.t === st.sel); open(st.sel, f ? f.properties.labels[0] : TEMPLE); };
$('base').onchange = e => { st.base = e.target.value; setBase(); };
$('cmp').onchange = e => { st.cmp = e.target.value; paint(); }; $('ver').onchange = e => { st.ver = e.target.value; paint(); };
$('sheet').onchange = e => { st.sheet = e.target.value; if (!st.scan) { st.scan = 100; $('scan').value = 100; } tune(); paintScan(); };
$('op').oninput = e => { st.op = +e.target.value; tune(); }; $('scan').oninput = e => { st.scan = +e.target.value; tune(); paintScan(); };
$('both').onclick = () => { st.cmp = 'crma_2013'; st.sel = null; choose('video_2008'); map.fitBounds(VIEW, {padding:8}); $('atlas').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); };
addEventListener('hashchange', () => { const h = location.hash.slice(1).replace('-', '_'); if (mapOf(h) && h !== st.map) choose(h); });

// area comparison: the video against the 2013 poster
const A = claimsOf('video_2008'), C = claimsOf('crma_2013'), top = Math.max(...[...A, ...C].flatMap(c => [c.stated || 0, c.traced || 0]));
const bar = (v, col, none) => v == null ? `<s class="no">${none}</s>` : `<s style="--c:var(--${col});--w:${(v / top).toFixed(4)}">${fmt(v)}</s>`;
const cell = (c, l) => `<td data-l="${l}">${bar(c.stated, 'pale', 'No figure stated')}${bar(c.traced, 'deep', 'Shown as a point')}</td>`, sum = (cs, k) => cs.reduce((a, c) => a + (c[k] || 0), 0);
const total = (cs, l) => `<td data-l="${l}"><s style="--c:var(--pale)">${fmt(sum(cs, 'stated'))}</s><s style="--c:var(--deep)">about ${fmt(Math.round(sum(cs, 'traced') / 1000) * 1000)}</s></td>`;
$('ab').innerHTML = `<thead><tr><th>Territory</th><th>Video, c. 2008–11</th><th>CRMA, 2013</th></tr></thead><tbody>${C.map(c => `<tr><th scope="row">${TERRITORIES[c.t][0]}</th>${cell(A.find(a => a.t === c.t), 'Video')}${cell(c, 'CRMA')}</tr>`).join('')}</tbody><tfoot><tr><th scope="row">Total</th>${total(A, 'Video')}${total(C, 'CRMA')}</tr></tfoot>`;

// which map counts which loss, in order of the event
const order = ['penang','tenasserim','ha_tien','hsenwi','perak','sipsong_panna','cambodia_1867','sip_song_chau_tai','salween_1890s','laos_1893','pahang','west_bank_1904','west_cambodia_1907','malay_1909','preah_vihear'];
const years = t => { const y = CLAIMS.filter(c => c.t === t).flatMap(c => c.ce.split('–')).map(Number), a = Math.min(...y), b = Math.max(...y); return a === b ? a : `${a}–${b}`; };
$('mx').innerHTML = `<thead><tr><th>Claimed loss</th>${MAPS.map(m => `<th>${m.year}</th>`).join('')}</tr></thead><tbody>${order.map(t => `<tr class="${core.has(t) ? '' : 'add'}"><th scope="row">${TERRITORIES[t][0]}<br><small>${years(t)}</small></th>${MAPS.map(m => { const c = CLAIMS.find(c => c.map === m.id && c.t === t); return `<td>${c ? chip(t, c.n) : ''}</td>`; }).join('')}</tr>`).join('')}</tbody>`;

// graph: claims and area against year of publication, two panels on one time axis
const NS = 'http://www.w3.org/2000/svg';
function graph() {
  const w = $('graph').clientWidth, narrow = w < 560, L = narrow ? 48 : 60, R = narrow ? 52 : 78, H = 606, X = y => L + (y - 1937) / (2016 - 1937) * (w - L - R);
  const P1 = {top:58, bot:236, max:15, ticks:[0,5,10,15], f:v => v}, P2 = {top:336, bot:536, max:1200, ticks:[0,400,800,1200], f:v => v ? fmt(v) + 'K' : 0};
  const Y = (p, v) => p.bot - v / p.max * (p.bot - p.top), area = m => m.drawn / 1000, stated = {video_2008:sum(A, 'stated') / 1000, crma_2013:sum(C, 'stated') / 1000};
  const grid = p => p.ticks.map(t => `<line x1="${L}" x2="${w - R + 6}" y1="${Y(p,t)}" y2="${Y(p,t)}" stroke="var(--rule)"/><text x="${L - 7}" y="${Y(p,t) + 5}" text-anchor="end">${p.f(t)}</text>`).join('');
  const path = (p, v) => `<path d="M${MAPS.map(m => X(m.x) + ' ' + Y(p, v(m))).join('L')}" fill="none" stroke="var(--deep)" stroke-width="2" stroke-linejoin="round"/>`;
  // where each label sits, so neighbours never touch: above, below, left or right of its mark
  const spot = {phunphon_1957:['below','above'], thongbai_1963:['above','below'], rtsd_1940:['above', narrow ? 'below' : 'above'], wyatt_1984:['below','below'], rtsd_2003:['left','left'], crma_2013:['right','right']};
  const label = (m, i, x, y, v) => { const s = (spot[m.id] || ['above','above'])[i], at = {above:[0,-27,'middle'], below:[0,22,'middle'], left:[-10,-14,'end'], right:[11,-3,'start']}[s];
    return `<text x="${x + at[0]}" y="${y + at[1]}" text-anchor="${at[2]}" class="${m.military ? 'm' : 'n'}">${m.short}</text><text class="v" x="${x + at[0]}" y="${y + at[1] + 16}" text-anchor="${at[2]}">${v}</text>`; };
  const shape = (m, x, y) => m.military ? `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" fill="var(--army)" stroke="var(--alt)" stroke-width="2"/>` : `<circle cx="${x}" cy="${y}" r="5.5" fill="var(--deep)" stroke="var(--alt)" stroke-width="2"/>`;
  const dash = (x, y) => `<rect x="${x - 8}" y="${y - 2}" width="16" height="4" fill="var(--pale)"/>`;
  const mark = m => { const x = X(m.x), y1 = Y(P1, m.losses), y2 = Y(P2, area(m)), s = stated[m.id];
    const tip = `${m.author}, ${m.year}${m.military ? ' (military)' : ''}: ${m.losses} losses, about ${fmt(m.drawn)} km² traced${s ? `, ${fmt(Math.round(s * 1000))} km² stated` : ''}`, half = m.x > 2005 ? (X(2013) - X(2009.5)) / 2 : Math.min(17, (X(1963) - X(1957)) / 2);
    return `<a href="#${m.id.replace('_','-')}" data-m="${m.id}" aria-label="${tip}"><title>${tip}</title><rect class="hit" x="${x - half}" y="${P1.top - 14}" width="${half * 2}" height="${P2.bot - P1.top + 14}"/>${s ? dash(x, Y(P2, s)) : ''}${shape(m, x, y1)}${label(m, 0, x, y1, m.losses)}${shape(m, x, y2)}${label(m, 1, x, y2, fmt(area(m)) + 'K')}</a>`; };
  // the axis marks the years the maps came out; crowded ones drop to a second row
  const low = {video_2008:1, thongbai_1963:narrow}, year = m => { const x = X(m.x), d = low[m.id] ? 17 : 0; return `<line x1="${x}" x2="${x}" y1="${P1.top}" y2="${P1.bot}" stroke="var(--rule)" stroke-dasharray="2 4"/><line x1="${x}" x2="${x}" y1="${P2.top}" y2="${P2.bot + 7 + d}" stroke="var(--rule)" stroke-dasharray="2 4"/><text x="${x + (narrow ? ({rtsd_2003:-7, crma_2013:9})[m.id] || 0 : 0)}" y="${P2.bot + 22 + d}" text-anchor="middle">${m.year.replace('c. ', narrow ? '' : 'c. ')}</text>`; };
  $('graph').innerHTML = `<svg xmlns="${NS}" viewBox="0 0 ${w} ${H}" height="${H}" role="group" aria-label="Claims and area by year of publication">` +
    `<text class="t" x="0" y="16">Losses claimed</text><rect x="${narrow ? 120 : 140}" y="4" width="14" height="14" fill="var(--army)"/><text x="${narrow ? 140 : 160}" y="16">Military body</text><circle cx="${narrow ? 240 : 268}" cy="11" r="5.5" fill="var(--deep)"/><text x="${narrow ? 251 : 279}" y="16">Anyone else</text>${grid(P1)}` +
    `<text class="t" x="0" y="292">Area in km²</text>${dash(narrow ? 128 : 148, 287)}<text x="${narrow ? 142 : 162}" y="292">Total stated by the map</text>${grid(P2)}` +
    MAPS.map(year).join('') + path(P1, m => m.losses) + path(P2, area) + `<path d="M${X(2008)} ${P2.bot}H${X(2011)}" stroke="var(--deep)" stroke-width="3"/><text x="${(L + w - R) / 2}" y="${H - 4}" text-anchor="middle">Year the map was published</text>` + MAPS.map(mark).join('') + '</svg>';
}
graph(); new ResizeObserver(graph).observe($('graph'));
$('graph').onclick = e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); choose(a.dataset.m); $('atlas').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); };
$('refs').innerHTML = REFERENCES.map(([t, u]) => `<p>${t}${u ? ` <a href="${u}">${decodeURI(u)}</a>` : ''}</p>`).join('');

const h0 = location.hash.slice(1).replace('-', '_'); if (mapOf(h0)) st.map = h0;
shown = 'simple'; draw(); setBase();
window.ATLAS = {map, state:st, draw, setBase};
})();
