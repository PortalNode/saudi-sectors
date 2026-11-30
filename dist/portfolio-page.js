// صفحة المحفظة الافتراضية (portfolio.html): تعرض ما في portfolio-store.js بأسعار data.json.
(() => {
  const P = window.Portfolio;
  const $ = id => document.getElementById(id);
  const f2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const f0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tone = v => (v > 0 ? 'pf-up' : v < 0 ? 'pf-down' : '');
  const chip = (v, suffix = '') => `<span class="pf-chip ${tone(v)}"><bdi>${v > 0 ? '+' : ''}${f2.format(v)}${suffix}</bdi></span>`;
  const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const longDate = iso => (/^\d{4}-\d\d-\d\d/.test(iso || '') ? `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}` : '—');
  let prices = new Map();
  // زرّا الشراء والبيع لكل مركز: في عمود أخير على الشاشات الواسعة، وتحت اسم السهم على الجوال
  const actions = (r, cls = 'pf-act pf-act-m') => `${cls ? `<span class="${cls}">` : ''}<button type="button" class="pf-mini buy" data-buy="${esc(r.symbol)}" aria-label="شراء المزيد من ${esc(r.name)}">شراء</button><button type="button" class="pf-mini sell" data-sell="${esc(r.symbol)}" aria-label="بيع ${esc(r.name)}">بيع</button>${cls ? '</span>' : ''}`;

  function render() {
    const state = P.load(), s = P.summary(state, prices);
    $('pf-total').textContent = f2.format(s.total);
    $('pf-pills').innerHTML = `<span class="pf-chip ${tone(s.pnl)}">العائد <bdi>${s.pnl > 0 ? '+' : ''}${f2.format(s.pnlPct)}%</bdi></span>`
      + `<span class="pf-chip ${tone(s.pnl)}">الربح/الخسارة <bdi>${s.pnl > 0 ? '+' : ''}${f2.format(s.pnl)}</bdi> ريال</span>`
      + `<span class="pf-chip">مقابل رأس المال <bdi>${f2.format(s.start)}</bdi></span>`;
    const stocksPct = s.total ? s.stocksValue / s.total * 100 : 0;
    $('pf-alloc').innerHTML = `<div class="pf-alloc-bar" role="img" aria-label="الأسهم ${f2.format(stocksPct)}% والنقد ${f2.format(100 - stocksPct)}%"><i style="width:${Math.min(100, Math.max(0, stocksPct)).toFixed(2)}%"></i></div>`
      + `<div class="pf-alloc-legend"><span><i class="s"></i>الأسهم <bdi>${f2.format(stocksPct)}%</bdi></span><span><i class="c"></i>النقد <bdi>${f2.format(100 - stocksPct)}%</bdi></span></div>`;

    $('pf-kpis').innerHTML = [
      ['cash', 'النقد المتبقي', f2.format(s.cash), 'ريال متاح للشراء'],
      ['total', 'قيمة الأسهم', f2.format(s.stocksValue), `${s.rows.length} مركز مفتوح`],
      ['unrealized', 'ربح غير محقق', `${s.unrealized > 0 ? '+' : ''}${f2.format(s.unrealized)}`, 'في المراكز المفتوحة', tone(s.unrealized)],
      ['realized', 'ربح محقق', `${s.realized > 0 ? '+' : ''}${f2.format(s.realized)}`, 'من عمليات البيع', tone(s.realized)],
    ].map(([k, label, value, sub, cls = '']) => `<div class="pf-card" data-k="${k}"><span>${label}</span><b class="${cls}">${value}</b><small>${sub}</small></div>`).join('');

    $('pf-pos-count').textContent = s.rows.length;
    $('pf-positions').innerHTML = s.rows.length ? `<div class="pf-table-wrap"><table class="pf-table">
      <thead><tr><th>السهم</th><th class="pf-n">الكمية</th><th class="pf-n">متوسط التكلفة</th><th class="pf-n">السعر الحالي</th><th class="pf-n">القيمة</th><th class="pf-n">الربح/الخسارة</th><th class="pf-n">الوزن</th><th class="pf-act-col"><span class="sr-only">إجراءات</span></th></tr></thead>
      <tbody>${s.rows.map(r => `<tr>
        <td><a class="sym" href="technical-analysis.html?symbol=${esc(r.symbol)}" title="فتح الشارت"><span class="symbol-badge">${esc(r.symbol)}</span><span><b>${esc(r.name)}</b><span class="pf-sub pf-muted">${esc(r.sector)}</span></span></a>${actions(r)}</td>
        <td class="pf-n"><b>${f0.format(r.qty)}</b></td>
        <td class="pf-n">${f2.format(r.avg)}</td>
        <td class="pf-n">${r.price == null ? '<span class="pf-muted" title="لا يتوفر سعر؛ القيمة بمتوسط التكلفة">—</span>' : f2.format(r.price)}${r.day == null ? '' : `<span class="pf-sub ${tone(r.day)}">${r.day > 0 ? '+' : ''}${f2.format(r.day)}% اليوم</span>`}</td>
        <td class="pf-n">${f2.format(r.value)}</td>
        <td class="pf-n">${chip(r.pnl)}<span class="pf-sub ${tone(r.pnl)}">${r.pnl > 0 ? '+' : ''}${f2.format(r.pnlPct)}%</span></td>
        <td class="pf-n"><span class="pf-w" aria-hidden="true"><i style="width:${Math.min(100, r.weight).toFixed(1)}%"></i></span><span class="pf-sub">${f2.format(r.weight)}%</span></td>
        <td class="pf-act pf-act-col">${actions(r, '')}</td>
      </tr>`).join('')}</tbody></table></div>`
      : `<div class="pf-empty"><b>لا توجد مراكز بعد</b><p>اضغط «شراء سهم» أعلاه، أو افتح شارت أي سهم من <a href="technical-analysis.html">التحليل الفني</a> أو صفحة شركته واضغط «شراء».</p></div>`;

    const trades = [...state.trades].reverse();
    $('pf-trades-count').textContent = trades.length;
    $('pf-trades').innerHTML = trades.length ? `<div class="pf-table-wrap"><table class="pf-table">
      <thead><tr><th>التاريخ</th><th>النوع</th><th>السهم</th><th class="pf-n">الكمية</th><th class="pf-n">السعر</th><th class="pf-n">القيمة</th><th class="pf-n">الربح المحقق</th></tr></thead>
      <tbody>${trades.map(t => `<tr>
        <td class="pf-time" title="${esc(t.at || '')}">${longDate(t.d)}</td>
        <td><span class="pf-side ${t.side}">${t.side === 'buy' ? 'شراء' : 'بيع'}</span></td>
        <td><a class="sym" href="technical-analysis.html?symbol=${esc(t.symbol)}"><span class="symbol-badge">${esc(t.symbol)}</span><span>${esc(t.name)}</span></a></td>
        <td class="pf-n">${f0.format(t.qty)}</td>
        <td class="pf-n">${f2.format(t.price)}</td>
        <td class="pf-n">${f2.format(t.value)}</td>
        <td class="pf-n">${t.side === 'sell' ? chip(t.pnl) : '<span class="pf-muted">—</span>'}</td>
      </tr>`).join('')}</tbody></table></div>`
      : '<p class="pf-muted">لا توجد عمليات بعد.</p>';
    $('pf-status').textContent = prices.asOf ? `الأسعار حتى ${longDate(prices.asOf)}.` : '';
  }

  const status = text => { $('pf-status').textContent = text; };
  document.addEventListener('click', async event => {
    const b = event.target.closest('[data-pf-buy],[data-buy],[data-sell],[data-pf-export],[data-pf-reset]'); if (!b) return;
    if (b.hasAttribute('data-pf-buy')) P.openTrade({ side: 'buy', onDone: render });
    else if (b.dataset.buy) P.openTrade({ side: 'buy', symbol: b.dataset.buy, onDone: render });
    else if (b.dataset.sell) P.openTrade({ side: 'sell', symbol: b.dataset.sell, onDone: render });
    else if (b.hasAttribute('data-pf-export')) {
      // للصق في Claude مع أداة value_portfolio (mcp/saudi_sectors_mcp.py) أو للاحتفاظ بنسخة
      const text = P.exportJSON(P.load());
      try { await navigator.clipboard.writeText(text); status('نُسخت المحفظة (JSON) إلى الحافظة.'); } catch { window.prompt('انسخ المحفظة:', text); }
    } else if (b.hasAttribute('data-pf-reset')) {
      if (!window.confirm('إعادة تعيين المحفظة؟ ستُحذف كل المراكز والعمليات ويعود النقد إلى 20,000 ريال. لا يمكن التراجع.')) return;
      P.save(P.fresh()); render(); status('أُعيد تعيين المحفظة إلى 20,000 ريال نقدًا.');
    }
  });
  // تحديث فوري عند الشراء من تبويب آخر (الشارت مثلًا)
  window.addEventListener('storage', event => { if (event.key === P.KEY) render(); });
  window.addEventListener('portfolio-change', render);
  const refresh = async () => { prices = await P.loadPrices(); render(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { P.refreshPrices(); refresh(); } });
  render();
  refresh();
})();
