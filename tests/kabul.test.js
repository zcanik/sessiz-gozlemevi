const test = require('node:test');
const assert = require('node:assert/strict');
const SG = require(process.env.ENGINE || require('node:path').join(__dirname, '..', 'oyun', 'engine.js'));
const memStore = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≈ ${b}`);

test('Kapı/ışık açık süresi doğru tüketir', () => {
  const g = SG.newGame(1, 7, { ai: false });
  const d = SG.CFG.drain;
  SG.tick(g, 10); near(g.power, 100 - d.base * 10);
  SG.toggle(g, 'hatchL', 0); SG.toggle(g, 'lightR', 0);
  SG.tick(g, 12.5); near(g.power, 100 - d.base * 22.5 - (d.hatch + d.light) * 12.5);
  SG.toggle(g, 'hatchL', 1000); SG.toggle(g, 'cam', 1000);
  assert.equal(g.lightR, false, 'kamera açılınca ışık söner');
  SG.tick(g, 4); near(g.power, 100 - d.base * 26.5 - (d.hatch + d.light) * 12.5 - d.cam * 4);
});

test('Sıfır güçte kontroller güvenli kilitlenir', () => {
  const g = SG.newGame(1, 3, { ai: false });
  ['hatchL', 'hatchR', 'lightL', 'lightR', 'cam'].forEach(c => SG.toggle(g, c, 0));
  const ev = SG.tick(g, 200);
  assert.ok(ev.some(e => e.type === 'powerOut'));
  assert.equal(g.power, 0); assert.equal(g.out, true);
  ['hatchL', 'hatchR', 'lightL', 'lightR', 'cam'].forEach(c => {
    assert.equal(g[c], false);
    assert.equal(SG.toggle(g, c, 99999), false);
    assert.equal(g[c], false);
  });
  assert.equal(SG.drainRate(g), 0);
});

test('Çift dokunuş tek değişim', () => {
  const g = SG.newGame(1, 1, { ai: false });
  assert.equal(SG.toggle(g, 'hatchR', 1000), true);
  assert.equal(SG.toggle(g, 'hatchR', 1120), false);
  assert.equal(g.hatchR, true);
  assert.equal(SG.toggle(g, 'hatchR', 1300), true);
  assert.equal(g.hatchR, false);
  assert.equal(SG.toggle(g, 'hatchL', 1310), true, 'başka kontrol etkilenmez');
});

test('Arka planda saat politikası açık: duraklatınca saat ve güç durur', () => {
  const g = SG.newGame(2, 9);
  SG.tick(g, 5); const t = g.t, p = g.power;
  SG.setPaused(g, true);
  assert.deepEqual(SG.tick(g, 600), []);
  assert.equal(g.t, t); assert.equal(g.power, p);
  assert.equal(SG.toggle(g, 'hatchL', 1e6), false);
  SG.setPaused(g, false); SG.tick(g, 1); near(g.t, t + 1);
});

test('Başarılı gece bir kez kaydedilir', () => {
  const save = SG.createSave(memStore(), 'k');
  const g = SG.newGame(1, 5, { ai: false });
  assert.equal(save.recordNight(g), false, 'bitmemiş gece kaydedilmez');
  const ev = SG.tick(g, SG.CFG.hourSec * SG.CFG.hours + 1);
  assert.ok(ev.some(e => e.type === 'win'));
  assert.equal(save.recordNight(g), true);
  assert.equal(save.recordNight(g), false);
  const copy = JSON.parse(JSON.stringify(g)); copy.recorded = false;
  assert.equal(save.recordNight(copy), false, 'aynı runId ikinci kez yazılmaz');
  assert.equal(save.data.plates, 1); assert.equal(save.data.next, 2);
});

test('Normal tekrar ücretsiz: kaybetmek hiçbir kaynağı azaltmaz', () => {
  const store = memStore(); const save = SG.createSave(store, 'k');
  save.data.plates = 3; save.persist();
  const before = JSON.stringify(save.data);
  let g = SG.newGame(5, 11);
  let n = 0; while (!g.over && n++ < 2000) SG.tick(g, 1);
  assert.equal(g.over, 'lose');
  assert.equal(save.recordNight(g), false);
  g = SG.newGame(5, 12);
  assert.equal(JSON.stringify(save.data), before);
});

test('Ödeme iptali hak vermez, geri yükleme çoğaltmaz', () => {
  const save = SG.createSave(memStore(), 'k'); const st = SG.createStore(save);
  const tx = st.begin('uydu'); st.cancel(tx);
  assert.equal(st.owns('uydu'), false);
  assert.equal(st.confirm(tx), false, 'iptal edilen işlem sonradan onaylanamaz');
  assert.equal(st.restore(), 0);
  const tx2 = st.begin('uydu');
  assert.equal(st.begin('uydu'), null, 'aynı anda ikinci işlem yok');
  assert.equal(st.confirm(tx2), true); assert.equal(st.confirm(tx2), false);
  assert.equal(st.restore(), 0); st.restore();
  assert.deepEqual(save.data.ent, ['uydu']);
});

test('Kapalı kapak makineyi geri gönderir, açık kapak yakalatır', () => {
  let g = SG.newGame(5, 21);
  let ev = []; let n = 0;
  while (!ev.some(e => e.type === 'door') && n++ < 4000) ev = SG.tick(g, 0.1);
  const door = ev.find(e => e.type === 'door');
  assert.ok(door);
  const h = door.side === 'L' ? 'hatchL' : 'hatchR';
  SG.toggle(g, h, 0);
  const ev2 = SG.tick(g, SG.CFG.hatchHold + 0.1);
  assert.ok(ev2.some(e => e.type === 'retreat' && e.who === door.who));
});

test('Işık basılı tutulunca yanar, bırakınca söner, aynı anda tek ışık', () => {
  const g = SG.newGame(1, 2, { ai: false });
  assert.equal(SG.hold(g, 'lightL', true), true); assert.equal(g.lightL, true);
  assert.equal(SG.hold(g, 'lightR', true), true);
  assert.equal(g.lightL, false); assert.equal(g.lightR, true);
  SG.hold(g, 'lightR', false); assert.equal(g.lightR, false);
  SG.tick(g, 10); near(g.power, 100 - SG.CFG.drain.base * 10);
});

test('Kamera açıkken kapak ve ışık kilitli; kalkış/iniş sırasında hiçbir kontrol çalışmaz', () => {
  const g = SG.newGame(1, 4, { ai: false });
  assert.equal(SG.toggle(g, 'cam', 0), true);
  assert.equal(SG.toggle(g, 'cam', 400), false, 'kamera kalkarken indirilemez');
  SG.tick(g, SG.CFG.camFlip + 0.05);
  assert.equal(SG.toggle(g, 'hatchL', 500), false);
  assert.equal(SG.hold(g, 'lightL', true), false);
  assert.equal(SG.toggle(g, 'cam', 600), true);
  assert.equal(SG.toggle(g, 'hatchL', 700), false, 'kamera inerken kapak yok');
  SG.tick(g, SG.CFG.camFlip + 0.05);
  assert.equal(SG.toggle(g, 'hatchL', 1200), true);
});

test('Kamera açıkken saldırı kamera inene kadar bekler', () => {
  const g = SG.newGame(5, 33);
  let n = 0, ev = [];
  while (!ev.some(e => e.type === 'door') && n++ < 4000) ev = SG.tick(g, 0.1);
  const who = ev.find(e => e.type === 'door').who;
  SG.toggle(g, 'cam', 0);
  SG.tick(g, SG.CFG.attack[who] + 0.5);
  assert.equal(g.over, null, 'kamera açıkken henüz yakalamadı');
  SG.toggle(g, 'cam', 10000);
  const ev2 = SG.tick(g, 0.2);
  assert.ok(ev2.some(e => e.type === 'caught' && e.who === who));
});

test('Güç bitince sekans sırası: sessizlik, melodi, karanlık, yakalanma', () => {
  const g = SG.newGame(1, 8, { ai: false });
  g.power = 0.01;
  const order = []; let n = 0;
  while (!g.over && n++ < 2000) SG.tick(g, 0.1).forEach(e => order.push(e.type));
  assert.deepEqual(order.filter(t => t !== 'hour'), ['powerOut', 'outMelody', 'outDark', 'caught']);
});

test('6. gece ve özel gece: seviyeler, sınırlar ve kayıt', () => {
  const c = SG.newGame(7, 1, { levels: { kepce: 25, orgu: -3, lens: 7 } });
  assert.deepEqual([c.drones.kepce.level, c.drones.orgu.level, c.drones.lens.level], [20, 0, 7]);
  assert.equal(SG.newGame(6, 1).drones.lens.level, SG.CFG.ai.lens[5]);
  const save = SG.createSave(memStore(), 'k');
  const g6 = SG.newGame(6, 2, { ai: false }); SG.tick(g6, 9999);
  assert.equal(save.recordNight(g6), true); assert.equal(save.data.next, 6); assert.equal(save.data.best, 6);
  const g7 = SG.newGame(7, 3, { ai: false }); SG.tick(g7, 9999);
  assert.equal(save.recordNight(g7), true); assert.equal(save.data.next, 6); assert.equal(save.data.best, 6);
  assert.equal(save.data.customWins, 1);
});
