// Functional probe of the interactive lesson: node ux-audit/probe.mjs <url> [shots-dir]
// Keys on the data-* contract, not on visible copy.
import { chromium } from '/home/andrzey/.hermes/hermes-office/node_modules/playwright/index.mjs';
const url = process.argv[2], shots = process.argv[3];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const results = []; const errors = [];
const ok = (name, cond, info = '') => results.push({ name, pass: !!cond, info: String(info) });
async function open(w, h, q = '', seed) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  if (seed !== undefined) await ctx.addInitScript(v => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('jf3o-progress-v2', v); sessionStorage.setItem('seeded', '1'); } }, seed);
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.goto(url + q); await page.waitForSelector('html.app-ready');
  return page;
}
const stage = page => page.$eval('#stage', e => ({ ...e.dataset }));
const tasks = page => page.$$eval('#guide [data-task]', e => Object.fromEntries(e.map(x => [x.dataset.task, x.dataset.done === 'true'])));
const click = (page, sel) => page.click(sel);
const lit = page => page.$$eval('[data-row="shipment"]', e => e.filter(x => x.dataset.lit === 'true').map(x => x.dataset.shipment).join());
const cons = page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-consumer]')].map(e => [e.dataset.consumer, { ...e.dataset }])));
const setRange = (page, v) => page.$eval('#cursor', (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, v);
const DONE = JSON.stringify({ scene: 0, question: { opened: ['cans-ordered', 'cans-shipped', 'cans-delivered'], answer: 'all' }, answers: { eom: true, tiles: ['ordered', 'shipped', 'delivered'], diffs: ['transit', 'pending'] },
  platform: { links: ['nip', 'ord', 'trk'], units: true }, ontology: { meaning: true, rels: ['placed', 'fulfils', 'confirms', 'place'], assign: true, month: true },
  api: { dash: true, ask: true, agent: true, trace: true }, finale: { connected: true, pod: 'confirmedDelivery', second: true, closed: 'unknown', asked: true, agent: true },
  arch: { called: ['analytics', 'finance', 'assistant', 'agent', 'mobile'], systems: ['erp', 'wms', 'carrier'] }, practice: { opened: ['uses', 'api', 'ontology', 'platform', 'sources', 'gov'] } });
try {
  const page = await open(1280, 720, '', 'null');
  let s = await stage(page);
  ok('starts at step 1 with nothing done', s.scene === 'question' && s.tasksDone === '0' && +s.tasksTotal === 22, JSON.stringify(s));
  ok('no autoplay: nothing changes on its own', await (async () => { await page.waitForTimeout(1500); return (await stage(page)).scene === 'question' && !(await page.$('#playBtn')); })());

  // ── step 1: question ──
  ok('numbers hidden until a report is opened', await page.$$eval('[data-measure]', e => e.every(x => x.dataset.open === 'false' && x.dataset.value === '')) && !(await page.$('#quiz')));
  await page.keyboard.press('2'); ok('answer key ignored before the quiz exists', (await tasks(page)).answer === false);
  for (const k of ['ordered', 'shipped', 'delivered']) await click(page, `[data-act="open"][data-arg="cans-${k}"]`);
  ok('three reports give 1200 / 960 / 720', await page.$$eval('[data-measure]', e => e.map(x => x.dataset.value).join()) === '1200,960,720');
  await click(page, '[data-act="answer"][data-arg="shipped"]');
  ok('wrong pick: feedback, task stays open', await page.$eval('#msg', e => e.dataset.kind) === 'bad' && (await tasks(page)).answer === false);
  await page.keyboard.press('9'); ok('out-of-range answer key ignored', (await tasks(page)).answer === false);
  await page.keyboard.press('4');
  ok('key 4 picks the right answer, step done', (await tasks(page)).answer === true && (await stage(page)).done === 'true' && !!(await page.$('#guideDone')));
  ok('"Dalej" becomes the primary button', await page.$eval('#nextBtn', e => e.classList.contains('edu-btn')));
  await click(page, '#nextBtn');

  // ── step 2: current systems ──
  s = await stage(page); ok('step 2 = current systems, layer strip marks sources', s.scene === 'answers' && await page.$eval('#layers [data-state="current"]', e => e.dataset.layer) === 'sources');
  ok('"Dalej" is a ghost button while tasks are open', await page.$eval('#nextBtn', e => e.classList.contains('btn-ghost')));
  const snap = () => page.$eval('#snap', e => ({ ...e.dataset }));
  let a = await snap(); await setRange(page, 9); let b = await snap();
  ok('date slider changes the counters', a.issued !== b.issued, `${a.issued} -> ${b.issued}`);
  ok('28 Nov: 960 issued, 0 received', b.issued === '960' && b.received === '0' && b.transit === '960');
  await setRange(page, 11); b = await snap();
  ok('30 Nov: 960 issued, 720 received, 240 in transit, 240 waiting', b.issued === '960' && b.received === '720' && b.transit === '240' && b.waiting === '240' && (await tasks(page)).eom);
  await setRange(page, 14); b = await snap(); ok('3 Dec: everything issued is received', b.received === '960' && b.transit === '0');
  for (const k of ['ordered', 'shipped', 'delivered']) await click(page, `[data-act="tile"][data-arg="${k}"]`);
  ok('each number explained after its click', await page.$$eval('[data-measure]', e => e.every(x => x.dataset.explained === 'true')));
  await click(page, '[data-diff="transit"]'); ok('gap 960-720 lights exactly shipment 2', await lit(page) === 'PRZ-70502' && await page.$eval('[data-diff="transit"]', e => e.dataset.value) === '240');
  await click(page, '[data-diff="pending"]'); ok('gap 1200-960 lights the waiting row', await page.$eval('[data-row="pending"]', e => e.dataset.lit + e.dataset.cartons) === 'true20');
  await click(page, '.mk[data-arg="d:PRZ-70431"]'); ok('event click opens its source record', await page.$eval('#inspector', e => e.dataset.inspect) === 'd:PRZ-70431');
  ok('step 2 done', (await stage(page)).done === 'true');
  await page.keyboard.press('ArrowRight');

  // ── step 3: data platform ──
  ok('step 3 = platform', (await stage(page)).scene === 'platform');
  const fld = (sys, tag) => `[data-act="field"][data-arg="${sys}|${tag}"]`;
  await click(page, fld('crm', 'name')); await click(page, fld('erp', 'name'));
  ok('names do not link records', await page.$eval('#msg', e => e.dataset.kind) === 'bad' && await page.$eval('#records', e => e.dataset.links) === '');
  await click(page, fld('carrier', 'place')); await click(page, fld('crm', 'name')); ok('delivery place is not a customer id', await page.$eval('#msg', e => e.dataset.kind) === 'bad');
  await click(page, fld('crm', 'nip')); await click(page, fld('erp', 'nip'));
  await click(page, fld('erp', 'ord')); await click(page, fld('wms', 'ord'));
  ok('no delivery story before all links exist', !(await page.$('#chain')));
  await click(page, fld('wms', 'trk')); await click(page, fld('carrier', 'trk'));
  ok('three links found, story assembled', await page.$eval('#records', e => e.dataset.links) === 'nip ord trk' && !!(await page.$('#chain')));
  await page.fill('#unitsInput', '60'); await click(page, '[data-act="units"]'); ok('wrong conversion rejected', (await tasks(page)).units === false && await page.$eval('#msg', e => e.dataset.kind) === 'bad');
  await page.fill('#unitsInput', '720'); await page.press('#unitsInput', 'Enter');
  ok('60 x 12 = 720 accepted with Enter', (await tasks(page)).units && await page.$eval('#formula', e => `${e.dataset.cartons}x${e.dataset.per}=${e.dataset.cans}`) === '60x12=720');
  await click(page, '#nextBtn');

  // ── step 4: ontology ──
  ok('concepts hidden until the layer is switched on', await page.$eval('#onto', e => e.dataset.meaning) === 'false');
  await click(page, '#meaningBtn');
  for (const r of ['placed', 'fulfils', 'confirms', 'place']) await click(page, `[data-act="rel"][data-arg="${r}"]`);
  await click(page, '[data-act="rel"][data-arg="confirms"]'); ok('relation lights its real example', await lit(page) === 'PRZ-70431');
  const mv = () => page.$eval('#measure', e => +e.dataset.value);
  ok('measure, November by receipt = 720', await mv() === 720);
  await click(page, '[data-act="assign"][data-arg="issuedAt"]'); ok('by issue date = 960', await mv() === 960);
  await click(page, '[data-act="assign"][data-arg="receivedAt"]'); await click(page, '[data-act="month"][data-arg="2026-12"]'); ok('December = 240', await mv() === 240);
  ok('step 4 done', (await stage(page)).done === 'true');
  await click(page, '#nextBtn');

  // ── step 5: API and uses ──
  let c = await cons(page);
  ok('dashboard 720, assistant and agent idle', c.dash.value === '720' && c.asst.question === '' && c.agent.ran === 'false');
  await click(page, '[data-act="dashOpen"]'); await click(page, '[data-act="ask"][data-arg="gap"]'); await click(page, '[data-act="agentRun"]'); c = await cons(page);
  ok('assistant points to PRZ-70502', c.asst.evidence === 'd:PRZ-70502');
  ok('agent: one open shipment, no message sent', c.agent.open === 'PRZ-70502' && c.agent.messages === '0' && c.agent.escalations === '0');
  for (const w of ['dash', 'asst', 'agent']) await click(page, `[data-act="queries"][data-arg="${w}"]`);
  const q = await page.$$eval('[data-queries]', e => e.map(x => x.textContent));
  ok('all three show real API calls for the same customer', q.length === 3 && q.every(x => x.includes('GET /api/') && x.includes('customer=C-017')));
  ok('no trace before a query is clicked', !(await page.$('#trace')) && (await tasks(page)).trace === false);
  await click(page, '[data-act="trace"][data-arg="dash|0"]');
  const tr = await page.$eval('#trace', e => ({ layers: [...e.querySelectorAll('[data-layer]')].map(x => x.dataset.layer).join(), txt: e.textContent, n: +e.dataset.sources }));
  ok('trace passes uses > api > ontology > platform > sources', tr.layers === 'uses,api,ontology,platform,sources');
  ok('trace reaches the source records', tr.txt.includes('PRZ-70431') && tr.txt.includes('C-017') && tr.txt.includes('N-884') && tr.n >= 3, tr.n);
  ok('trace lights its events on the timeline', await lit(page) === 'PRZ-70431');
  await click(page, '[data-act="trace"][data-arg="agent|1"]');
  ok('another call gives another trace', (await page.$eval('#trace', e => e.textContent)) !== tr.txt && await lit(page) === 'PRZ-70502');
  ok('step 5 done', (await stage(page)).done === 'true');
  await click(page, '#nextBtn');

  // ── step 6: new carrier ──
  c = await cons(page); ok('before connecting: 720, one mapping only', c.dash.value === '720' && await page.$eval('#maps', e => e.dataset.connected) === 'false');
  await click(page, '[data-act="connect"]'); c = await cons(page);
  ok('connected, unmapped POD_OK is not counted', c.dash.value === '720' && c.dash.excluded === '1');
  ok('second record blocked until POD_OK is decided', await (async () => { await page.$eval('[data-act="second"]', e => e.click()); return !(await page.$('.map[data-status="CLOSED"]')); })());
  await click(page, '[data-act="map"][data-arg="POD_OK|unknown"]'); c = await cons(page); ok('POD_OK = needs confirmation keeps 720', c.dash.value === '720' && (await tasks(page)).pod === false);
  await click(page, '[data-act="map"][data-arg="POD_OK|confirmedDelivery"]'); await click(page, '[data-act="ask"][data-arg="growth"]'); await click(page, '[data-act="agentRun"]'); c = await cons(page);
  ok('POD_OK mapped: 840 in dashboard, agent knows NK-5521', c.dash.value === '840' && c.agent.done.includes('NK-5521'));
  ok('assistant explains 720 + 120 = 840', (await page.$eval('[data-consumer="asst"] .bubble', e => e.textContent)).includes('720 + 120 = 840'));
  await click(page, '[data-act="second"]'); c = await cons(page);
  ok('CLOSED arrives: still 840, shown as unclear', c.dash.value === '840' && c.dash.excluded === '1' && await page.$eval('[data-shipment="NK-5530"]', e => e.dataset.state) === 'unclear');
  await click(page, '[data-act="map"][data-arg="CLOSED|confirmedDelivery"]'); await click(page, '[data-act="ask"][data-arg="closed"]'); c = await cons(page);
  ok('guessing CLOSED inflates all three to 960 with a warning', c.dash.value === '960' && c.dash.guessed === '1' && c.asst.warn === 'true' && await page.$eval('#msg', e => e.dataset.kind) === 'warn' && (await tasks(page)).closed === false);
  await click(page, '[data-act="map"][data-arg="CLOSED|unknown"]'); await click(page, '[data-act="agentRun"]'); c = await cons(page);
  ok('needs confirmation: 840, same limit in all three', c.dash.value === '840' && c.dash.excluded === '1' && c.asst.question === 'closed' && c.asst.warn === 'false' && c.agent.escalations === '1' && c.agent.messages === '0');
  // ── step 7: architecture ──
  await click(page, '[data-act="scene"][data-arg="6"]');
  s = await stage(page); ok('step 7 = architecture, no timeline, all layers current', s.scene === 'arch' && !(await page.$('#timeline')) && await page.$$eval('#layers [data-state="current"]', e => e.length) === 5);
  const arch = () => page.$eval('#arch', e => ({ ...e.dataset }));
  const order = await page.$$eval('#arch [data-layer], #arch .arch-uses', e => e.map(x => x.dataset.layer || 'uses').join('>'));
  ok('layers stacked: uses > api > platform > ontology > sources', order === 'uses>api>platform>ontology>sources', order);
  ok('ontology sits inside the platform box', await page.$eval('.arch-plat', e => !!e.querySelector('.arch-onto')));
  ok('three systems side by side', await page.$$eval('.arch-sys', e => e.length === 3 && new Set(e.map(x => Math.round(x.getBoundingClientRect().top))).size === 1 && e[0].getBoundingClientRect().left < e[1].getBoundingClientRect().left));
  ok('five services with icons', await page.$$eval('.svc', e => e.length === 5 && e.every(x => x.querySelector('.svc-ic svg'))) && !(await page.$('#arch i[data-lucide]')));
  const want = { analytics: ['measure', 'erp carrier', '720'], finance: ['measure', 'erp', '1200'], assistant: ['shipments', 'erp wms carrier', 'inTransit'], agent: ['shipment', 'wms carrier', 'delivered'], mobile: ['measure', 'erp wms', '960'] };
  for (const [id, [ep, sys, res]] of Object.entries(want)) {
    await click(page, `[data-act="svc"][data-arg="${id}"]`); const a = await arch();
    const hits = await page.$$eval('.arch-sys li[data-hit="true"]', e => e.length);
    ok(`service ${id}: endpoint, systems and result come from the API call`, a.service === id && a.endpoint === ep && a.systems === sys && a.result.includes(res) && hits > 0 && !!(await page.$('#archPlat li')), JSON.stringify(a) + ' hits ' + hits);
  }
  ok('finance touches ERP records only', await page.$$eval('.arch-sys', e => e.map(x => x.dataset.sys + ':' + x.dataset.hit).join()) !== '' && (await (async () => { await click(page, '[data-act="svc"][data-arg="finance"]'); return page.$$eval('.arch-sys li[data-hit="true"]', e => e.map(x => x.closest('.arch-sys').dataset.sys).every(k => k === 'erp')); })()));
  ok('calls task done 5/5', (await tasks(page)).calls === true && (await tasks(page)).systems === false);
  for (const [k, n] of [['erp', 4], ['wms', 3], ['carrier', 3]]) {
    await click(page, `[data-act="archSys"][data-arg="${k}"]`);
    const used = await page.$$eval('.svc.uses', e => e.length);
    ok(`system ${k}: ${n} services use it`, used === n && (await arch()).sys === k && (await arch()).service === '', String(used));
  }
  ok('step 7 done', (await stage(page)).done === 'true' && !!(await page.$('#guideDone')));
  // ── step 8: in practice ──
  await click(page, '[data-act="scene"][data-arg="7"]');
  s = await stage(page); ok('step 8 = in practice, six building steps, no timeline', s.scene === 'practice' && await page.$$eval('.build li', e => e.length) === 6 && !(await page.$('#timeline')));
  for (const id of ['uses', 'api', 'ontology', 'platform', 'sources', 'gov']) {
    await click(page, `[data-act="tech"][data-arg="${id}"]`);
    const d = await page.$eval('#techDetail', e => ({ id: e.dataset.tech, tools: e.querySelectorAll('.tool').length, groups: e.querySelectorAll('dt').length, q: !!e.querySelector('.tech-q') }));
    ok(`technology map: ${id} lists real tools`, d.id === id && d.tools >= 4 && d.groups >= 2 && d.q, JSON.stringify(d));
  }
  ok('step 8 done', (await stage(page)).done === 'true' && !!(await page.$('#guideDone')));
  ok('explanation present in PL on the last step', await page.$$eval('#explain .ex-text p', e => e.length >= 2));
  await click(page, '#explainBtn'); ok('explanation collapses', !(await page.$('#explain .ex-text')) && await page.$eval('#explainBtn', e => e.getAttribute('aria-expanded')) === 'false');
  await page.reload(); await page.waitForSelector('html.app-ready'); ok('collapsed state survives a reload', !(await page.$('#explain .ex-text')));
  await click(page, '#explainBtn'); ok('explanation opens again', !!(await page.$('#explain .ex-text')));
  await click(page, '[data-act="scene"][data-arg="5"]');
  s = await stage(page); ok('whole lesson done: 22/22', s.done === 'true' && s.tasksDone === '22' && s.tasksTotal === '22', `${s.tasksDone}/${s.tasksTotal}`);

  // ── persistence, language, reset ──
  await page.reload(); await page.waitForSelector('html.app-ready'); s = await stage(page);
  ok('progress and step survive a reload', s.scene === 'finale' && s.tasksDone === '22' && (await cons(page)).dash.value === '840');
  await click(page, '[data-act="lang"][data-arg="en"]'); s = await stage(page);
  ok('language switch mid-lesson keeps state', s.lang === 'en' && s.tasksDone === '22' && await page.$eval('html', e => e.lang) === 'en');
  for (let i = 0; i < 8; i++) {
    await click(page, `[data-act="scene"][data-arg="${i}"]`);
    const r = await page.evaluate(() => ({ raw: /\{\w+\}|undefined|NaN|\b(task|lead|done|msg|tr|scene|layer|ex|tg|bs|tech|nav|svc|arch|way|ways|build)_\w+/.test(document.getElementById('stage').textContent), over: document.documentElement.scrollWidth - innerWidth }));
    ok(`EN step ${i + 1}: no missing strings, no overflow`, !r.raw && r.over <= 0, JSON.stringify(r));
    ok(`EN step ${i + 1}: explanation with real-life note`, await page.$$eval('#explain .ex-text p', e => e.length >= 2 && e.every(x => x.textContent.length > 60)) && await page.$eval('#explain .ex-real', e => e.textContent.length > 80));
  }
  await click(page, '[data-act="lang"][data-arg="pl"]');
  await click(page, '#resetBtn'); ok('reset needs a second click', (await stage(page)).tasksDone === '22' && await page.$eval('#resetBtn', e => e.dataset.armed) === 'true');
  await click(page, '#resetBtn'); s = await stage(page); ok('reset clears everything', s.tasksDone === '0' && s.scene === 'question');
  await page.context().close();

  // ── corrupted storage must not break the app ──
  for (const bad of ['{not json', '[1,2,3]', JSON.stringify({ scene: 99, question: { opened: 'x', answer: 7 }, answers: null, platform: { links: [1, 'nip', 'nip'], units: 'yes' }, finale: { connected: false, pod: 'confirmedDelivery', second: true, closed: 'x' } })]) {
    const p2 = await open(1280, 720, '', bad); const st = await stage(p2);
    ok(`corrupted progress tolerated (${bad.slice(0, 12)})`, st.scene === 'question' && +st.tasksTotal === 22 && +st.tasksDone === 0, JSON.stringify(st));
    await p2.context().close();
  }

  // ── layout: finished state of every step ──
  for (const [w, h] of [[1280, 720], [1920, 1080], [390, 800]]) {
    const p = await open(w, h, '', DONE);
    for (let i = 0; i < 8; i++) {
      await click(p, `[data-act="scene"][data-arg="${i}"]`);
      if (i === 4) { await click(p, '[data-act="dashOpen"]'); await click(p, '[data-act="ask"][data-arg="gap"]'); await click(p, '[data-act="queries"][data-arg="dash"]'); await click(p, '[data-act="trace"][data-arg="dash|0"]'); }
      if (i === 5) { await click(p, '[data-act="ask"][data-arg="closed"]'); }
      if (i === 6) { await click(p, '[data-act="svc"][data-arg="assistant"]'); }
      if (i === 7) { await click(p, '[data-act="tech"][data-arg="platform"]'); }
      await p.waitForTimeout(shots ? 3600 : 50);
      const m = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, bar: document.querySelector('.stepbar').offsetHeight, h: document.getElementById('stage').scrollHeight }));
      ok(`no horizontal scroll ${w} step ${i + 1}`, m.over <= 0, m.over);
      // every event mark sits exactly above the label of its own day on the axis (1px tolerance)
      const mis = await p.evaluate(() => [...document.querySelectorAll('#timeline button.mk[data-ts]')].map(el => {
        const lab = document.querySelector(`.tl-axis [data-day="${el.dataset.ts.slice(0, 10)}"]`); if (!lab) return 'no label for ' + el.dataset.ts;
        const a = el.getBoundingClientRect(), b = lab.getBoundingClientRect(); if (!a.width) return null;
        const dx = Math.abs((a.left + a.right) / 2 - (b.left + b.right) / 2);
        return dx > 1 ? `${el.dataset.arg} dx=${dx.toFixed(1)}` : null; }).filter(Boolean));
      if (i > 0 && i < 6) ok(`events aligned with axis dates ${w} step ${i + 1}`, mis.length === 0 && await p.$$eval('#timeline button.mk[data-ts]', e => e.length) >= 5, mis.slice(0, 4).join(' | '));
      // every icon sits in the middle of its circle or badge (1px tolerance)
      const off = await p.evaluate(() => [...document.querySelectorAll('.mk, .badge, .tick')].map(el => {
        const k = el.querySelector('svg'); if (!k) return null;
        const a = el.getBoundingClientRect(), b = k.getBoundingClientRect(); if (!a.width || !b.width) return null;
        const dx = Math.abs((a.left + a.right) / 2 - (b.left + b.right) / 2), dy = Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2);
        return dx > 1 || dy > 1 ? `${el.className.trim().split(' ').slice(0, 2).join('.')} dx=${dx.toFixed(1)} dy=${dy.toFixed(1)}` : null; }).filter(Boolean));
      ok(`icons centred ${w} step ${i + 1}`, off.length === 0, off.slice(0, 4).join(' | '));
      if (w === 390) ok(`mobile step nav compact, step ${i + 1}`, m.bar < 110, m.bar);
      else console.log(`info ${w}x${h} step ${i + 1}: content ${m.h}px`);
      if (shots) { await p.screenshot({ path: `${shots}/${w}-${i + 1}.png` }); if (w === 1280) await p.screenshot({ path: `${shots}/${w}-${i + 1}-full.png`, fullPage: true }); }
    }
    await p.context().close();
  }
} catch (e) { ok('probe ran to the end', false, e.message.slice(0, 400)); }
ok('no console errors', errors.length === 0, errors.join(' | ').slice(0, 300));
await browser.close();
const bad = results.filter(r => !r.pass);
for (const r of results) if (!r.pass) console.log('FAIL', r.name, r.info);
console.log(`${results.length - bad.length}/${results.length} passed`);
process.exit(bad.length ? 1 : 0);
