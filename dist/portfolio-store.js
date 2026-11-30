// المحفظة الافتراضية: رأس مال 20,000 ريال يتداول به الزائر تجريبيًا من شارت السهم أو من صفحة المحفظة.
// الموقع ثابت على GitHub Pages بلا خادم، فالمحفظة كلها في localStorage في هذا المتصفح فقط.
// الأسعار من data.json (آخر إغلاق رسمي أو السعر المتأخر أثناء الجلسة)، والكمية أسهم كاملة، وبلا عمولات.
// يُستعمل في: portfolio.html، وشارت السهم (company-chart.js يحمّل هذا الملف عند الحاجة)، والمحلل الذكي.
(() => {
  const KEY = 'saudi-sectors-portfolio';
  const START = 20000;
  const CSS = 'portfolio.css?v=pf-20261130';
  const MAX_TRADES = 500;
  const round2 = v => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : null; };
  const f2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const f0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  const money = v => f2.format(v ?? 0);
  const signed = v => `${v > 0 ? '+' : ''}${f2.format(v ?? 0)}`;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); // بتوقيت الرياض

  /* ---------- الحالة ---------- */
  const fresh = (now = new Date().toISOString()) => ({ v: 1, start: START, cash: START, positions: {}, trades: [], created: now });

  // يقبل ما في التخزين بعد التحقق منه؛ أي تلف يعيد محفظة جديدة بدل أن يكسر الصفحة
  function normalize(raw) {
    if (!raw || typeof raw !== 'object' || raw.v !== 1) return fresh();
    const s = fresh(typeof raw.created === 'string' ? raw.created : undefined);
    s.start = num(raw.start) > 0 ? raw.start : START;
    s.cash = num(raw.cash) ?? s.start;
    for (const [sym, p] of Object.entries(raw.positions || {})) {
      const qty = num(p?.qty), cost = num(p?.cost);
      if (/^\d{4}$/.test(sym) && qty > 0 && Number.isInteger(qty) && cost >= 0) s.positions[sym] = { symbol: sym, name: String(p.name || sym), qty, cost: round2(cost) };
    }
    s.trades = (Array.isArray(raw.trades) ? raw.trades : []).filter(t => t && (t.side === 'buy' || t.side === 'sell') && /^\d{4}$/.test(t.symbol) && num(t.qty) > 0 && num(t.price) > 0).slice(-MAX_TRADES);
    return s;
  }
  function load(storage = globalThis.localStorage) {
    try { return normalize(JSON.parse(storage?.getItem(KEY) || 'null')); } catch { return fresh(); }
  }
  function save(state, storage = globalThis.localStorage) {
    try { storage?.setItem(KEY, JSON.stringify(state)); } catch { return false; }
    try { globalThis.dispatchEvent?.(new CustomEvent('portfolio-change', { detail: state })); } catch { /* بيئة بلا أحداث */ }
    return true;
  }
  const clone = s => JSON.parse(JSON.stringify(s));
  const tradeId = s => `${Date.now().toString(36)}-${s.trades.length}`;

  // الكمية من مبلغ: أسهم كاملة لا تتجاوز المبلغ
  const qtyFor = (amount, price) => (num(amount) > 0 && num(price) > 0 ? Math.floor(round2(amount) / price + 1e-9) : 0);
  // أقصى كمية يسمح بها النقد
  const maxBuy = (state, price) => qtyFor(state.cash, price);

  /** شراء: يرجع { ok, state } أو { ok: false, error } دون تعديل المحفظة الأصلية. */
  function buy(state, { symbol, name, price, qty, date = today(), at = new Date().toISOString() }) {
    symbol = String(symbol); price = num(price); qty = num(qty);
    if (!/^\d{4}$/.test(symbol)) return { ok: false, error: 'هذا الرمز لا يُتداول في المحفظة.' };
    if (!(price > 0)) return { ok: false, error: 'السعر غير متاح الآن.' };
    if (!(qty > 0) || !Number.isInteger(qty)) return { ok: false, error: 'أدخل كمية صحيحة من سهم واحد فأكثر.' };
    const value = round2(price * qty);
    if (value > round2(state.cash) + 1e-9) return { ok: false, error: `النقد المتاح ${money(state.cash)} ريال لا يكفي لشراء ${f0.format(qty)} سهم بقيمة ${money(value)} ريال.` };
    const s = clone(state);
    const p = s.positions[symbol] ??= { symbol, name: String(name || symbol), qty: 0, cost: 0 };
    p.qty += qty; p.cost = round2(p.cost + value); if (name) p.name = String(name);
    s.cash = round2(s.cash - value);
    s.trades.push({ id: tradeId(s), side: 'buy', symbol, name: p.name, qty, price, value, d: date, at });
    s.trades = s.trades.slice(-MAX_TRADES);
    return { ok: true, state: s };
  }

  /** بيع: الربح المحقق = (سعر البيع − متوسط التكلفة) × الكمية، والتكلفة الباقية تنقص بالنسبة نفسها. */
  function sell(state, { symbol, price, qty, date = today(), at = new Date().toISOString() }) {
    symbol = String(symbol); price = num(price); qty = num(qty);
    const held = state.positions[symbol];
    if (!held) return { ok: false, error: 'لا تملك هذا السهم في المحفظة.' };
    if (!(price > 0)) return { ok: false, error: 'السعر غير متاح الآن.' };
    if (!(qty > 0) || !Number.isInteger(qty)) return { ok: false, error: 'أدخل كمية صحيحة من سهم واحد فأكثر.' };
    if (qty > held.qty) return { ok: false, error: `تملك ${f0.format(held.qty)} سهم فقط.` };
    const s = clone(state), p = s.positions[symbol];
    const value = round2(price * qty), costOut = qty === p.qty ? p.cost : round2(p.cost * qty / p.qty), pnl = round2(value - costOut);
    p.qty -= qty; p.cost = round2(p.cost - costOut);
    if (!p.qty) delete s.positions[symbol];
    s.cash = round2(s.cash + value);
    s.trades.push({ id: tradeId(s), side: 'sell', symbol, name: p.name, qty, price, value, pnl, d: date, at });
    s.trades = s.trades.slice(-MAX_TRADES);
    return { ok: true, state: s };
  }

  /* ---------- الأسعار من data.json ---------- */
  // السعر الذي يُنفّذ به الأمر: السعر الحالي (متأخر أثناء الجلسة) أو آخر إغلاق رسمي
  function priceOptions(stock) {
    if (!stock) return [];
    const out = [], price = num(stock.price), close = stock.lastOfficialClose;
    if (price > 0 && !stock.suspended) out.push({ id: 'current', price, date: stock.priceDate || today(), label: stock.priceStatus === 'official_close' ? 'آخر إغلاق' : 'السعر الحالي (متأخر)' });
    if (num(close?.price) > 0 && (!out.length || close.price !== price || (close.date && close.date !== out[0].date))) out.push({ id: 'close', price: close.price, date: close.date || stock.priceDate || today(), label: 'آخر إغلاق رسمي' });
    return out;
  }
  let pricesPromise = null;
  // خريطة الرمز ← بيانات السهم مع قطاعه (تُجلب مرة لكل صفحة)
  const loadPrices = (url = 'data.json') => pricesPromise ??= fetch(url, { cache: 'no-cache' }).then(r => r.json()).then(d => {
    const map = new Map();
    for (const sector of d.sectors || []) for (const st of sector.stocks || []) map.set(String(st.symbol), { ...st, sector: sector.name });
    map.asOf = d.asOf; map.priceDate = d.priceDate;
    return map;
  }).catch(() => { pricesPromise = null; return new Map(); });
  const refreshPrices = () => { pricesPromise = null; };

  /* ---------- الملخص ---------- */
  /** prices: Map رمز ← سهم من data.json. المركز بلا سعر يُقيَّم بمتوسط تكلفته. */
  function summary(state, prices = new Map()) {
    const rows = Object.values(state.positions).map(p => {
      const st = prices.get?.(p.symbol), price = num(st?.price) > 0 ? st.price : null;
      const avg = p.qty ? p.cost / p.qty : 0, value = round2((price ?? avg) * p.qty), pnl = round2(value - p.cost);
      return { symbol: p.symbol, name: st?.name || p.name, sector: st?.sector || '', qty: p.qty, avg, cost: p.cost, price, priceDate: st?.priceDate || null, day: num(st?.day), value, pnl, pnlPct: p.cost ? pnl / p.cost * 100 : 0 };
    });
    const stocksValue = round2(rows.reduce((a, r) => a + r.value, 0));
    const total = round2(state.cash + stocksValue);
    for (const r of rows) r.weight = total ? r.value / total * 100 : 0;
    rows.sort((a, b) => b.value - a.value);
    const realized = round2(state.trades.reduce((a, t) => a + (t.side === 'sell' ? num(t.pnl) || 0 : 0), 0));
    const unrealized = round2(rows.reduce((a, r) => a + r.pnl, 0));
    const sectors = {};
    for (const r of rows) sectors[r.sector || 'غير معروف'] = (sectors[r.sector || 'غير معروف'] || 0) + r.weight;
    return { start: state.start, cash: state.cash, stocksValue, total, pnl: round2(total - state.start), pnlPct: (total / state.start - 1) * 100, realized, unrealized, rows, sectors, trades: state.trades.length };
  }

  /** نص مختصر للمحلل الذكي: المحفظة كما هي في متصفح السائل الآن. */
  function aiText(state, prices = new Map(), { asOf = prices.asOf } = {}) {
    const s = summary(state, prices);
    const L = [`المحفظة الافتراضية للسائل (تجريبية، محفوظة في متصفحه، رأس مالها الابتدائي ${money(s.start)} ريال، بلا عمولات، الأسعار حتى ${asOf || today()}):`];
    L.push(`القيمة الإجمالية ${money(s.total)} ريال · العائد ${signed(s.pnl)} ريال (${signed(s.pnlPct)}%) · النقد ${money(s.cash)} ريال (${f2.format(s.total ? s.cash / s.total * 100 : 100)}%) · قيمة الأسهم ${money(s.stocksValue)} · الربح المحقق ${signed(s.realized)} · غير المحقق ${signed(s.unrealized)} · عدد العمليات ${s.trades}`);
    if (s.rows.length) {
      L.push('', 'المراكز: الرمز | الشركة | القطاع | الكمية | متوسط التكلفة | السعر الحالي | القيمة | الربح/الخسارة ريال | % | الوزن%');
      for (const r of s.rows) L.push([r.symbol, r.name, r.sector || '—', f0.format(r.qty), f2.format(r.avg), r.price == null ? '—' : f2.format(r.price), money(r.value), signed(r.pnl), `${signed(r.pnlPct)}%`, f2.format(r.weight)].join(' | '));
      L.push(`التوزيع القطاعي: ${Object.entries(s.sectors).sort((a, b) => b[1] - a[1]).map(([k, w]) => `${k} ${f2.format(w)}%`).join(' · ')} · نقد ${f2.format(s.total ? s.cash / s.total * 100 : 100)}%`);
    } else L.push('لا توجد مراكز مفتوحة، المحفظة كلها نقد.');
    const recent = state.trades.slice(-10);
    if (recent.length) {
      L.push('', `آخر ${recent.length} عمليات: التاريخ | النوع | الرمز | الشركة | الكمية | السعر | القيمة | الربح المحقق`);
      for (const t of recent) L.push([t.d, t.side === 'buy' ? 'شراء' : 'بيع', t.symbol, t.name, f0.format(t.qty), f2.format(t.price), money(t.value), t.side === 'sell' ? signed(t.pnl) : '—'].join(' | '));
    }
    return L.join('\n');
  }

  /** تصدير للمحلل في Claude (أداة value_portfolio في mcp/saudi_sectors_mcp.py). */
  const exportJSON = state => JSON.stringify({ start: state.start, cash: state.cash, positions: Object.values(state.positions).map(p => ({ symbol: p.symbol, name: p.name, qty: p.qty, avgCost: round2(p.cost / p.qty) })), trades: state.trades.length }, null, 1);

  const tradesFor = (state, symbol) => state.trades.filter(t => t.symbol === String(symbol));

  /* ---------- نافذة الشراء والبيع (تُستعمل في الشارت وصفحة المحفظة) ---------- */
  function ensureCss() {
    if (typeof document === 'undefined' || document.querySelector('link[data-pf-css]')) return;
    if ([...document.querySelectorAll('link[rel="stylesheet"]')].some(l => /portfolio\.css/.test(l.getAttribute('href') || ''))) return;
    const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = CSS; link.dataset.pfCss = '';
    document.head.append(link);
  }

  let openDialog = null;
  /**
   * side: 'buy' | 'sell'، symbol اختياري (بدونه يظهر بحث عن السهم)، fallback: { price, date } من الشارت إن لم يتوفر السعر في data.json.
   * onDone(state, trade) بعد التنفيذ.
   */
  async function openTrade({ side = 'buy', symbol = null, fallback = null, onDone = null } = {}) {
    ensureCss();
    openDialog?.close();
    const prices = await loadPrices();
    let state = load(), sym = symbol ? String(symbol) : null, priceId = 'current', mode = 'qty';
    const back = document.activeElement;
    const wrap = document.createElement('div');
    wrap.className = 'pf-modal';
    wrap.innerHTML = `<form class="pf-dialog" role="dialog" aria-modal="true" aria-labelledby="pf-dlg-title" dir="rtl" novalidate>
      <header class="pf-dlg-head"><h3 id="pf-dlg-title"></h3><button type="button" class="pf-x" data-close aria-label="إغلاق">×</button></header>
      <div class="pf-search" ${sym ? 'hidden' : ''}><input type="search" placeholder="ابحث باسم الشركة أو الرمز" aria-label="ابحث عن سهم" autocomplete="off" spellcheck="false"><ul class="pf-search-list" role="listbox" aria-label="الأسهم"></ul></div>
      <div class="pf-dlg-body"></div>
    </form>`;
    // في ملء الشاشة الأصلي لا يظهر إلا العنصر المكبَّر، فتوضع النافذة داخله
    (document.fullscreenElement || document.body).append(wrap);
    document.documentElement.classList.add('pf-lock');
    const form = wrap.querySelector('form'), title = wrap.querySelector('h3'), body = wrap.querySelector('.pf-dlg-body');
    const search = wrap.querySelector('.pf-search'), searchInput = search.querySelector('input'), searchList = search.querySelector('ul');
    const norm = v => String(v ?? '').normalize('NFKD').replace(/[ً-ٰٟ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase().trim();

    function close() {
      wrap.remove(); document.documentElement.classList.remove('pf-lock');
      document.removeEventListener('keydown', onKey, true);
      openDialog = null;
      try { back?.focus?.({ preventScroll: true }); } catch { /* ignore */ }
    }
    const onKey = event => { if (event.key === 'Escape') { event.stopPropagation(); event.preventDefault(); close(); } };
    document.addEventListener('keydown', onKey, true);
    openDialog = { close };

    function renderSearch() {
      const q = norm(searchInput.value);
      const list = [...prices.values()].filter(st => !q || String(st.symbol).startsWith(q) || norm(st.name).includes(q)).slice(0, 8);
      searchList.innerHTML = list.map(st => `<li role="option" data-sym="${esc(st.symbol)}"><span>${esc(st.name)} <small class="pf-n">${esc(st.symbol)}</small></span><small>${esc(st.sector)}</small></li>`).join('') || '<li class="pf-muted">لا نتائج</li>';
    }
    searchInput.addEventListener('input', renderSearch);
    searchList.addEventListener('click', event => { const li = event.target.closest('[data-sym]'); if (li) { sym = li.dataset.sym; search.hidden = true; render(); } });

    function current() {
      const st = prices.get(sym), opts = priceOptions(st);
      if (!opts.length && num(fallback?.price) > 0) opts.push({ id: 'current', price: fallback.price, date: fallback.date || today(), label: 'آخر إغلاق في الشارت' });
      const chosen = opts.find(o => o.id === priceId) || opts[0] || null;
      return { st, opts, chosen, held: state.positions[sym] || null, name: st?.name || state.positions[sym]?.name || sym };
    }
    function qtyValue() {
      const { chosen } = current(), raw = num(body.querySelector('[data-amount]')?.value);
      if (!chosen || raw == null) return 0;
      return mode === 'qty' ? Math.floor(raw) : qtyFor(raw, chosen.price);
    }
    function render() {
      if (!sym) { title.textContent = 'شراء سهم'; body.innerHTML = '<p class="pf-muted pf-hint">اختر السهم أولًا.</p>'; renderSearch(); searchInput.focus(); return; }
      const { opts, chosen, held, name } = current();
      if (side === 'sell' && !held) side = 'buy';
      title.innerHTML = `${side === 'buy' ? 'شراء' : 'بيع'} ${esc(name)} <small class="pf-n">${esc(sym)}</small>`;
      body.innerHTML = `
        <div class="pf-tabs" role="group" aria-label="نوع العملية">
          <button type="button" data-side="buy" aria-pressed="${side === 'buy'}">شراء</button>
          <button type="button" data-side="sell" aria-pressed="${side === 'sell'}" ${held ? '' : 'disabled title="لا تملك هذا السهم"'}>بيع</button>
        </div>
        ${opts.length ? `<div class="pf-prices" role="radiogroup" aria-label="سعر التنفيذ">${opts.map(o => `<label class="pf-price-opt"><input type="radio" name="pf-price" value="${o.id}" ${o === chosen ? 'checked' : ''}><span>${esc(o.label)}</span><b class="pf-n">${f2.format(o.price)}</b><small class="pf-n">${esc(o.date)}</small></label>`).join('')}</div>` : '<p class="pf-err">لا يتوفر سعر لهذا السهم الآن (قد يكون موقوفًا عن التداول).</p>'}
        <div class="pf-mode" role="group" aria-label="طريقة الإدخال">
          <button type="button" data-mode="qty" aria-pressed="${mode === 'qty'}">بالكمية</button>
          <button type="button" data-mode="amount" aria-pressed="${mode === 'amount'}">بالمبلغ</button>
        </div>
        <label class="pf-field"><span>${mode === 'qty' ? 'الكمية (سهم)' : 'المبلغ (ريال)'}</span><input data-amount type="number" inputmode="${mode === 'qty' ? 'numeric' : 'decimal'}" min="${mode === 'qty' ? 1 : 0}" step="${mode === 'qty' ? 1 : 0.01}" placeholder="${mode === 'qty' ? '0' : '0.00'}" dir="ltr"></label>
        <div class="pf-quick" role="group" aria-label="نسبة سريعة">${[25, 50, 75, 100].map(p => `<button type="button" data-pct="${p}">${p === 100 ? (side === 'buy' ? 'كل النقد' : 'الكل') : `${p}%`}</button>`).join('')}</div>
        <dl class="pf-calc"></dl>
        <p class="pf-err" role="alert" hidden></p>
        <button type="submit" class="pf-confirm ${side}" ${chosen ? '' : 'disabled'}>${side === 'buy' ? 'تأكيد الشراء' : 'تأكيد البيع'}</button>
        <p class="pf-note">محفظة افتراضية للتجربة: لا تُنفَّذ أي عملية حقيقية، وبلا عمولات، وتُحفظ في هذا المتصفح فقط.</p>`;
      update();
      body.querySelector('[data-amount]')?.focus({ preventScroll: true });
    }
    function update() {
      const calc = body.querySelector('.pf-calc'); if (!calc) return;
      const { chosen, held } = current(), qty = qtyValue(), value = chosen ? round2(qty * chosen.price) : 0;
      const n = v => `<bdi class="pf-n">${v}</bdi>`;
      const rows = [['الكمية', `${n(f0.format(qty))} سهم`], ['القيمة', `${n(money(value))} ريال`]];
      if (side === 'buy') rows.push(['النقد المتاح', `${n(money(state.cash))} ريال`], ['النقد بعد الشراء', `${n(money(round2(state.cash - value)))} ريال`]);
      else {
        const avg = held ? held.cost / held.qty : 0;
        rows.push(['تملك', `${n(f0.format(held?.qty ?? 0))} سهم بمتوسط ${n(f2.format(avg))}`], ['الربح أو الخسارة المحققة', `${n(signed(round2(value - avg * qty)))} ريال`]);
      }
      calc.innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
      const err = body.querySelector('.pf-err[role="alert"]');
      const short = side === 'buy' && value > state.cash + 1e-9;
      err.hidden = !short; err.textContent = short ? `النقد المتاح ${money(state.cash)} ريال لا يكفي لهذه الكمية.` : '';
      body.querySelector('.pf-confirm').disabled = !chosen || !qty || short || (side === 'sell' && qty > (held?.qty ?? 0));
    }
    body.addEventListener('input', update);
    body.addEventListener('click', event => {
      const b = event.target.closest('button'); if (!b) return;
      if (b.dataset.side && !b.disabled) { side = b.dataset.side; render(); }
      else if (b.dataset.mode) { mode = b.dataset.mode; render(); }
      else if (b.dataset.pct) {
        const { chosen, held } = current(), input = body.querySelector('[data-amount]'); if (!chosen || !input) return;
        const pct = Number(b.dataset.pct) / 100;
        const q = side === 'buy' ? Math.floor(maxBuy(state, chosen.price) * pct) : Math.max(pct === 1 ? held.qty : Math.floor(held.qty * pct), 0);
        input.value = mode === 'qty' ? String(q) : String(round2(q * chosen.price));
        update();
      }
    });
    body.addEventListener('change', event => { if (event.target.name === 'pf-price') { priceId = event.target.value; update(); } });
    wrap.addEventListener('click', event => { if (event.target === wrap || event.target.closest('[data-close]')) close(); });
    form.addEventListener('submit', event => {
      event.preventDefault();
      state = load(); // قد تتغير المحفظة من تبويب آخر
      const { chosen, name } = current(), qty = qtyValue();
      if (!chosen) return;
      const result = side === 'buy' ? buy(state, { symbol: sym, name, price: chosen.price, qty, date: chosen.date }) : sell(state, { symbol: sym, price: chosen.price, qty, date: chosen.date });
      const err = body.querySelector('.pf-err[role="alert"]');
      if (!result.ok) { err.hidden = false; err.textContent = result.error; return; }
      if (!save(result.state)) { err.hidden = false; err.textContent = 'تعذّر الحفظ في هذا المتصفح (قد يكون التخزين معطّلًا أو في وضع التصفح الخاص).'; return; }
      const trade = result.state.trades.at(-1);
      body.innerHTML = `<div class="pf-done ${trade.side}"><b>${trade.side === 'buy' ? 'تم الشراء' : 'تم البيع'}</b><p>${f0.format(trade.qty)} سهم من ${esc(trade.name)} بسعر <span class="pf-n">${f2.format(trade.price)}</span> بقيمة <span class="pf-n">${money(trade.value)}</span> ريال${trade.side === 'sell' ? ` · الربح المحقق <span class="pf-n">${signed(trade.pnl)}</span>` : ''}.</p><p class="pf-muted">النقد المتبقي <span class="pf-n">${money(result.state.cash)}</span> ريال.</p><div class="pf-done-actions"><a class="pf-btn primary" href="portfolio.html">عرض المحفظة</a><button type="button" class="pf-btn" data-close>إغلاق</button></div></div>`;
      body.querySelector('[data-close]')?.focus();
      onDone?.(result.state, trade);
    });
    render();
    return { close };
  }

  const api = { KEY, START, fresh, normalize, load, save, buy, sell, qtyFor, maxBuy, priceOptions, loadPrices, refreshPrices, summary, aiText, exportJSON, tradesFor, openTrade, ensureCss, round2 };
  globalThis.Portfolio = api;
})();
