/* Sessiz Gözlemevi — oyun motoru (saf mantık, DOM yok). Tarayıcıda window.SG, Node'da module.exports. */
(function (root) {
  'use strict';
  const CFG = {
    hourSec: 45, hours: 6, moveEvery: 4.6, debounceMs: 250, step: 0.05,
    // Elektrik kullanım tablosu: saniyede yüzde puan
    drain: { base: 0.10, hatch: 0.38, light: 0.24, cam: 0.12 },
    hatchHold: 3.2,                       // kapalı kapak bu kadar tutarsa makine geri çekilir
    attack: { kepce: 4.5, orgu: 4.0, lens: 2.6 }, // açık kapakta bu kadar kalırsa saldırır
    ai: { kepce: [3, 5, 8, 11, 15], orgu: [1, 4, 7, 11, 15], lens: [0, 2, 5, 9, 13] },
    outMin: 7, outMax: 18
  };
  const CTRL = ['hatchL', 'hatchR', 'lightL', 'lightR', 'cam'];
  const CAMS = ['hangar', 'ayna', 'sogutma', 'kablo', 'bati', 'dogu'];
  const PATHS = { kepce: ['hangar', 'ayna', 'bati', 'L'], orgu: ['sogutma', 'kablo', 'dogu', 'R'] };
  const DRONES = ['kepce', 'orgu', 'lens'];

  function rand(g) {
    let t = (g.rs = (g.rs + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function newGame(night, seed, opts) {
    opts = opts || {};
    night = Math.max(1, Math.min(5, night | 0 || 1));
    seed = (seed >>> 0) || 1;
    const g = {
      night, runId: 'n' + night + '-' + seed, rs: seed, t: 0, hour: 0, power: 100,
      hatchL: false, hatchR: false, lightL: false, lightR: false, cam: false, camId: 'hangar',
      paused: false, out: false, outAt: 0, over: null, by: null, lastTap: {}, recorded: false, drones: {}
    };
    DRONES.forEach((k, i) => {
      g.drones[k] = {
        path: k === 'lens' ? ['ayna'] : PATHS[k].slice(), i: 0, side: k === 'kepce' ? 'L' : k === 'orgu' ? 'R' : null,
        clock: CFG.moveEvery * (0.4 + 0.27 * i), block: 0, expose: 0,
        level: opts.ai === false ? 0 : CFG.ai[k][night - 1]
      };
    });
    return g;
  }

  const pos = d => d.path[d.i];
  const atDoor = d => pos(d) === 'L' || pos(d) === 'R';
  const locked = g => g.out || !!g.over || g.paused;

  function drainRate(g) {
    if (g.out || g.over) return 0;
    const d = CFG.drain;
    return d.base + (g.hatchL + g.hatchR) * d.hatch + (g.lightL + g.lightR) * d.light + (g.cam ? d.cam : 0);
  }

  // Çift dokunuş korumalı: aynı kontrole debounceMs içinde ikinci dokunuş yok sayılır.
  function toggle(g, c, nowMs) {
    if (CTRL.indexOf(c) < 0 || locked(g)) return false;
    const last = g.lastTap[c];
    if (last != null && nowMs - last < CFG.debounceMs) return false;
    g.lastTap[c] = nowMs;
    g[c] = !g[c];
    return true;
  }

  function setCamera(g, id) { if (CAMS.indexOf(id) >= 0 && !locked(g)) g.camId = id; }
  function setPaused(g, p) { if (!g.over) g.paused = !!p; }

  function powerOut(g, ev) {
    g.power = 0; g.out = true;
    CTRL.forEach(c => { g[c] = false; });
    g.outAt = CFG.outMin + rand(g) * (CFG.outMax - CFG.outMin);
    ev.push({ type: 'powerOut' });
  }

  function step(g, s, ev) {
    g.t += s;
    const h = Math.min(CFG.hours, Math.floor(g.t / CFG.hourSec));
    if (h !== g.hour) { g.hour = h; ev.push({ type: 'hour', hour: h }); }
    if (g.t >= CFG.hourSec * CFG.hours) { g.over = 'win'; ev.push({ type: 'win' }); return; }
    if (!g.out) {
      g.power -= drainRate(g) * s;
      if (g.power <= 0) powerOut(g, ev);
    } else {
      g.outAt -= s;
      if (g.outAt <= 0) { g.over = 'lose'; g.by = 'kepce'; ev.push({ type: 'caught', who: 'kepce', dark: true }); return; }
    }
    for (const k of DRONES) {
      const d = g.drones[k];
      if (!d.level) continue;
      if (atDoor(d)) {
        const closed = pos(d) === 'L' ? g.hatchL : g.hatchR;
        if (closed) d.block += s; else d.expose += s;
        if (d.block >= CFG.hatchHold) {
          ev.push({ type: 'retreat', who: k, side: pos(d) });
          d.i = 0; d.block = d.expose = 0; d.clock = CFG.moveEvery;
          if (k === 'lens') { d.path = ['ayna']; d.side = null; }
        } else if (d.expose >= CFG.attack[k] && !g.out) {
          g.over = 'lose'; g.by = k; ev.push({ type: 'caught', who: k }); return;
        }
        continue;
      }
      d.clock -= s;
      if (d.clock > 0) continue;
      d.clock += CFG.moveEvery;
      if (k === 'lens' && g.cam) continue;      // Lens izlenirken donar
      if (rand(g) * 20 >= d.level) continue;
      if (k === 'lens' && d.path.length === 1) {
        d.side = rand(g) < 0.5 ? 'L' : 'R';
        d.path = ['ayna', d.side === 'L' ? 'bati' : 'dogu', d.side];
      }
      const from = pos(d); d.i++;
      ev.push({ type: 'move', who: k, from, to: pos(d) });
      if (atDoor(d)) ev.push({ type: 'door', who: k, side: pos(d) });
    }
  }

  function tick(g, dt) {
    const ev = [];
    if (g.paused || g.over || !(dt > 0)) return ev;
    while (dt > 1e-9 && !g.over) { const s = Math.min(dt, CFG.step); step(g, s, ev); dt -= s; }
    return ev;
  }

  function where(g) {
    const o = {};
    DRONES.forEach(k => { if (g.drones[k].level) o[k] = pos(g.drones[k]); });
    return o;
  }

  /* Kayıt: başarılı gece runId ile bir kez yazılır. */
  function createSave(store, key, initial) {
    const def = { next: 1, best: 0, plates: 0, runs: [], receipts: [], ent: [], settings: { scare: 1, vol: 0.7, contrast: false, calm: false } };
    let data = initial;
    if (!data) { try { data = JSON.parse((store && store.getItem(key)) || '{}'); } catch (e) { data = {}; } }
    data = Object.assign({}, def, data, { settings: Object.assign({}, def.settings, data && data.settings) });
    const api = {
      data,
      persist() { try { store && store.setItem(key, JSON.stringify(api.data)); } catch (e) { /* depolama yoksa bellek yeter */ } },
      recordNight(g) {
        if (!g || g.over !== 'win' || g.recorded || api.data.runs.indexOf(g.runId) >= 0) return false;
        g.recorded = true;
        api.data.runs = api.data.runs.concat(g.runId).slice(-60);
        api.data.plates++;
        api.data.best = Math.max(api.data.best, g.night);
        api.data.next = Math.min(5, Math.max(api.data.next, g.night + 1));
        api.persist();
        return true;
      },
      reset() { api.data = Object.assign({}, def, { settings: api.data.settings, receipts: api.data.receipts, ent: api.data.ent }); api.persist(); }
    };
    return api;
  }

  /* Sahte mağaza: gerçek ödeme yok. İptal hak vermez, geri yükleme çoğaltmaz. */
  const CATALOG = { uydu: { kind: 'kozmetik' } };
  function createStore(save) {
    let pending = null, n = 0;
    const grant = sku => { if (save.data.ent.indexOf(sku) < 0) { save.data.ent = save.data.ent.concat(sku); return 1; } return 0; };
    return {
      begin(sku) { if (!CATALOG[sku] || pending) return null; pending = { id: 'tx' + (++n), sku, state: 'open' }; return pending; },
      confirm(tx) {
        if (!tx || tx !== pending || tx.state !== 'open') return false;
        tx.state = 'done'; pending = null;
        if (save.data.receipts.indexOf(tx.sku) < 0) save.data.receipts = save.data.receipts.concat(tx.sku);
        grant(tx.sku); save.persist(); return true;
      },
      cancel(tx) { if (tx && tx === pending && tx.state === 'open') { tx.state = 'cancelled'; pending = null; } return false; },
      restore() { let added = 0; save.data.receipts.forEach(s => { if (CATALOG[s]) added += grant(s); }); save.persist(); return added; },
      owns: sku => save.data.ent.indexOf(sku) >= 0
    };
  }

  const SG = { CFG, CTRL, CAMS, DRONES, newGame, tick, toggle, setCamera, setPaused, drainRate, where, createSave, createStore };
  if (typeof module === 'object' && module.exports) module.exports = SG; else root.SG = SG;
})(typeof self !== 'undefined' ? self : this);
