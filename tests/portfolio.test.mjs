import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { buildMarketPack, SYSTEM_PROMPT, PORTFOLIO_PROMPT } from '../scripts/build-ai-packs.mjs';

const dist = new URL('../dist/', import.meta.url);
const read = name => readFileSync(new URL(name, dist), 'utf8');

// portfolio-store.js في بيئة معزولة بتخزين في الذاكرة
function store(stored = {}) {
  const data = new Map(Object.entries(stored));
  const events = [];
  const context = {
    console, Intl, Date, Math, JSON, Map, Set, Number, String, Array, Object, Promise, Error,
    localStorage: { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
    dispatchEvent: e => events.push(e.type),
  };
  vm.runInNewContext(read('portfolio-store.js'), context);
  // الكائنات من بيئة أخرى: نقارن نسخًا عادية
  const plain = v => JSON.parse(JSON.stringify(v));
  return { P: context.Portfolio, data, events, plain };
}
const prices = entries => new Map(entries.map(([symbol, price, sector = 'الطاقة', name = `شركة ${symbol}`]) => [symbol, { symbol, name, price, sector, priceDate: '2026-11-30' }]));

test('a new portfolio starts with 20,000 riyals in cash and survives bad storage', () => {
  const { P, plain } = store({ 'saudi-sectors-portfolio': '{broken' });
  assert.equal(P.START, 20000);
  const s = plain(P.load());
  assert.equal(s.cash, 20000);
  assert.deepEqual(s.positions, {});
  assert.deepEqual(s.trades, []);
  assert.equal(plain(P.normalize({ v: 1, cash: 500, positions: { 2222: { qty: 1.5, cost: 10 }, TASI: { qty: 1, cost: 1 } } })).positions['2222'], undefined, 'whole shares and real symbols only');
});

test('buying spends cash, averages the cost, and is refused when the cash is not enough', () => {
  const { P, plain } = store();
  let s = P.fresh();
  let r = P.buy(s, { symbol: '2222', name: 'أرامكو', price: 25.5, qty: 100, date: '2026-11-29' });
  assert.ok(r.ok); s = r.state;
  r = P.buy(s, { symbol: '2222', name: 'أرامكو', price: 26.5, qty: 100, date: '2026-11-30' });
  assert.ok(r.ok); s = r.state;
  assert.equal(s.cash, 20000 - 2550 - 2650);
  assert.deepEqual(plain(s.positions['2222']), { symbol: '2222', name: 'أرامكو', qty: 200, cost: 5200 });
  assert.equal(s.trades.length, 2);
  assert.equal(s.trades[0].d, '2026-11-29');
  // النقد المتبقي 14,800 لا يكفي 600 سهم بسعر 25
  const refused = P.buy(s, { symbol: '1120', price: 25, qty: 600 });
  assert.equal(refused.ok, false);
  assert.match(refused.error, /لا يكفي/);
  assert.equal(s.cash, 14800, 'the original portfolio is untouched');
  assert.equal(P.buy(s, { symbol: '1120', price: 25, qty: 0 }).ok, false);
  assert.equal(P.buy(s, { symbol: '1120', price: 25, qty: 2.5 }).ok, false, 'whole shares only');
  assert.equal(P.buy(s, { symbol: 'TASI', price: 25, qty: 1 }).ok, false, 'the index is not a stock');
  // بالمبلغ: أسهم كاملة لا تتجاوزه، وكل النقد بالضبط مسموح
  assert.equal(P.qtyFor(1000, 26.3), 38);
  assert.equal(P.maxBuy(s, 25), 592);
  assert.ok(P.buy(s, { symbol: '1120', price: 25, qty: 592 }).ok);
});

test('selling books the realised profit at the average cost and closes the position when all is sold', () => {
  const { P } = store();
  let s = P.buy(P.fresh(), { symbol: '1120', name: 'الراجحي', price: 100, qty: 30 }).state;
  let r = P.sell(s, { symbol: '1120', price: 110, qty: 10 });
  assert.ok(r.ok); s = r.state;
  assert.equal(s.positions['1120'].qty, 20);
  assert.equal(s.positions['1120'].cost, 2000);
  assert.equal(s.trades.at(-1).pnl, 100);
  assert.equal(s.cash, 20000 - 3000 + 1100);
  assert.equal(P.sell(s, { symbol: '1120', price: 110, qty: 21 }).ok, false, 'cannot sell more than held');
  assert.equal(P.sell(s, { symbol: '2222', price: 10, qty: 1 }).ok, false, 'cannot sell what is not held');
  r = P.sell(s, { symbol: '1120', price: 90, qty: 20 });
  s = r.state;
  assert.equal(s.positions['1120'], undefined);
  assert.equal(s.trades.at(-1).pnl, -200);
  assert.equal(s.cash, 20000 + 100 - 200);
});

test('the summary values positions at the site price, with weights, P/L and return against 20,000', () => {
  const { P } = store();
  let s = P.buy(P.fresh(), { symbol: '2222', name: 'أرامكو', price: 25, qty: 200 }).state;
  s = P.buy(s, { symbol: '1120', name: 'الراجحي', price: 100, qty: 50 }).state;
  s = P.sell(s, { symbol: '1120', price: 110, qty: 10 }).state;
  const sum = P.summary(s, prices([['2222', 26, 'الطاقة', 'أرامكو'], ['1120', 95, 'البنوك', 'الراجحي']]));
  assert.equal(sum.cash, 20000 - 5000 - 5000 + 1100);
  assert.equal(sum.stocksValue, 26 * 200 + 95 * 40);
  assert.equal(sum.total, sum.cash + sum.stocksValue);
  assert.equal(sum.pnl, sum.total - 20000);
  assert.equal(sum.realized, 100);
  assert.equal(sum.unrealized, 200 + -200);
  const aramco = sum.rows.find(r => r.symbol === '2222');
  assert.equal(aramco.avg, 25);
  assert.equal(aramco.pnl, 200);
  assert.equal(aramco.pnlPct, 4);
  assert.ok(Math.abs(sum.rows.reduce((a, r) => a + r.weight, 0) + sum.cash / sum.total * 100 - 100) < 1e-9);
  // سهم بلا سعر يُقيَّم بمتوسط تكلفته
  assert.equal(P.summary(s, new Map()).stocksValue, 5000 + 4000);
});

test('the analyst text lists cash, return, every position and the latest trades', () => {
  const { P } = store();
  let s = P.buy(P.fresh(), { symbol: '2222', name: 'أرامكو', price: 25, qty: 200, date: '2026-11-30' }).state;
  const text = P.aiText(s, prices([['2222', 26, 'الطاقة', 'أرامكو السعودية']]), { asOf: '2026-11-30' });
  assert.match(text, /المحفظة الافتراضية للسائل \(تجريبية، محفوظة في متصفحه، رأس مالها الابتدائي 20,000\.00 ريال/);
  assert.match(text, /القيمة الإجمالية 20,200\.00 ريال · العائد \+200\.00 ريال \(\+1\.00%\) · النقد 15,000\.00 ريال/);
  assert.match(text, /^2222 \| أرامكو السعودية \| الطاقة \| 200 \| 25\.00 \| 26\.00 \| 5,200\.00 \| \+200\.00 \| \+4\.00% \| 25\.74$/m);
  assert.match(text, /^2026-11-30 \| شراء \| 2222 \| أرامكو \| 200 \| 25\.00 \| 5,000\.00 \| —$/m);
  assert.match(P.aiText(P.fresh(), new Map()), /لا توجد مراكز مفتوحة/);
  const exported = JSON.parse(P.exportJSON(s));
  assert.deepEqual(exported.positions, [{ symbol: '2222', name: 'أرامكو', qty: 200, avgCost: 25 }]);
});

test('orders use the latest close, or the delayed price with the official close beside it', () => {
  const { P, plain } = store();
  const closed = plain(P.priceOptions({ price: 26.3, priceDate: '2026-11-30', priceStatus: 'official_close', lastOfficialClose: { price: 26.3, date: '2026-11-30' } }));
  assert.deepEqual(closed, [{ id: 'current', price: 26.3, date: '2026-11-30', label: 'آخر إغلاق' }]);
  const live = plain(P.priceOptions({ price: 26.5, priceDate: '2026-12-01', priceStatus: 'delayed', lastOfficialClose: { price: 26.3, date: '2026-11-30' } }));
  assert.deepEqual(live.map(o => [o.id, o.price, o.label]), [['current', 26.5, 'السعر الحالي (متأخر)'], ['close', 26.3, 'آخر إغلاق رسمي']]);
  assert.deepEqual(plain(P.priceOptions({ price: 10, suspended: true })), [], 'a suspended stock cannot be traded at a live price');
});

test('saving keeps the portfolio in this browser and tells the page and chart', () => {
  const { P, data, events } = store();
  const s = P.buy(P.fresh(), { symbol: '2222', price: 25, qty: 10 }).state;
  assert.equal(P.save(s), true);
  assert.equal(JSON.parse(data.get('saudi-sectors-portfolio')).positions['2222'].qty, 10);
  assert.deepEqual(events, ['portfolio-change']);
  assert.equal(P.load().cash, 19750);
});

test('the portfolio page follows the site look and has a tab in every top bar', () => {
  const html = read('portfolio.html');
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  for (const asset of [/el7-theme\.css\?v=20261123d/, /theme\.js\?v=/, /layout\.js\?v=statements-20261125/, /e7-bars\.js\?v=/, /portfolio-store\.js\?v=pf-/, /portfolio-page\.js\?v=pf-/, /portfolio\.css\?v=pf-/]) assert.match(html, asset);
  for (const id of ['pf-total', 'pf-kpis', 'pf-positions', 'pf-trades']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(html, /data-pf-reset/);
  assert.match(html, /data-pf-buy/);
  const pages = readdirSync(dist).filter(n => n.endsWith('.html') && !n.startsWith('preview'));
  for (const name of pages) {
    const nav = read(name).match(/<nav class="site-nav"[^>]*>(.*?)<\/nav>/)?.[1];
    if (!nav) continue;
    assert.match(nav, /<a href="ai-analyst\.html"[^>]*>المحلل الذكي<\/a><a href="portfolio\.html"[^>]*>المحفظة<\/a>$/, name);
    assert.equal(/<a href="portfolio\.html" aria-current="page">/.test(nav), name === 'portfolio.html', name);
  }
  const page = read('portfolio-page.js');
  assert.match(page, /data-sell/);
  assert.match(page, /window\.confirm\('إعادة تعيين المحفظة؟/);
  assert.match(page, /addEventListener\('storage'/, 'a buy from the chart in another tab shows at once');
  assert.match(read('el7-theme.css'), /\.site-nav a\[href\^="portfolio"\]\{--ico:var\(--i-wallet\)\}/);
});

test('the stock chart has buy and sell buttons for the portfolio and marks every trade on its candle', () => {
  const chart = read('company-chart.js');
  assert.match(chart, /const PF_SCRIPT = 'portfolio-store\.js\?v=pf-/);
  assert.match(chart, /Promise\.all\(\[loadLib\(\), loadPortfolio\(\)\]\)/);
  assert.match(chart, /data-trade="buy"/);
  assert.match(chart, /\$\{held \? '<button type="button" class="cc-trade-btn pf-trade-btn sell" data-trade="sell"/, 'sell shows only for a held stock');
  assert.match(chart, /\/\^\\d\{4\}\$\/\.test\(String\(symbol\)\)/, 'no trading the TASI index');
  assert.match(chart, /PF\?\.openTrade\(\{ side: b\.dataset\.trade, symbol: String\(symbol\)/);
  assert.match(chart, /shape: 'arrowUp', text: `شراء \$\{t\.qty\}`/);
  assert.match(chart, /shape: 'arrowDown', text: `بيع \$\{t\.qty\}`/);
  assert.match(chart, /markerApi\.setMarkers\(chartMarks\(\)\)/, 'markers update without rebuilding the chart');
  const store = read('portfolio-store.js');
  assert.match(store, /value > round2\(state\.cash\) \+ 1e-9\) return \{ ok: false/, 'a buy the cash cannot cover is refused');
  assert.match(store, /document\.fullscreenElement \|\| document\.body/, 'the order window shows over a full-screen chart');
  assert.match(store, /data-mode="amount"/, 'by quantity or by amount');
  // بطاقة السهم في صفحات الشركات: الزران نفسهما، والمحفظة يحمّلها الشارت
  const quote = read('company-quote.js');
  assert.match(quote, /data-cq-trade="buy"/);
  assert.match(quote, /window\.CompanyChart\?\.portfolio\?\.\(\)\.then\(paintTrade\)/);
  assert.match(chart, /window\.CompanyChart = \{ mount, load: loadCandleFile, portfolio: loadPortfolio,/);
  // الصفحات التي فيها الشارت تحمّل نسخته الجديدة
  for (const name of readdirSync(dist).filter(n => n.endsWith('.html'))) {
    for (const file of ['company-chart', 'company-quote']) {
      const src = read(name).match(new RegExp(`${file}\\.js\\?v=([^"]+)"`))?.[1];
      if (src) assert.match(src, /-pf$/, `${name} ${file}`);
    }
  }
});

test('the AI analyst can read the portfolio: prompt, «محفظتي» scope, quick questions, proxy and MCP', () => {
  assert.match(SYSTEM_PROMPT, /المحفظة الافتراضية: إذا أُرفقت «المحفظة الافتراضية للسائل»/);
  assert.match(PORTFOLIO_PROMPT, /مقابل رأس المال 20,000 ريال/);
  assert.equal(buildMarketPack({ asOf: '2026-11-30', sectors: [] }, [], {}).portfolio, PORTFOLIO_PROMPT);
  const page = read('ai-analyst.html');
  assert.match(page, /data-scope="portfolio"/);
  assert.match(page, /<script src="portfolio-store\.js\?v=pf-[^"]+"><\/script>\s*<script type="module">/);
  for (const label of ['تقييم محفظتي', 'التنويع والمخاطر', 'بناء محفظة 20 ألف']) assert.match(page, new RegExp(`\\["${label}","`));
  assert.match(page, /PF\.aiText\(PF\.load\(\), priceMap\)/);
  assert.match(page, /\/محفظت\/\.test\(question\)/, 'any scope attaches the portfolio when the question mentions it');
  assert.match(page, /params\.get\("scope"\) === "portfolio"/);
  const proxy = readFileSync(new URL('../worker/ai-proxy.js', import.meta.url), 'utf8');
  assert.match(proxy, /\['market', 'sector', 'company', 'portfolio'\]/);
  assert.match(proxy, /body\.portfolio\.slice\(0, 6000\)/);
  const mcp = readFileSync(new URL('../mcp/saudi_sectors_mcp.py', import.meta.url), 'utf8');
  assert.match(mcp, /"value_portfolio": \(tool_portfolio,/);
});
