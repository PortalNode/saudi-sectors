// Company navigation shared across sector pages, the market table and the chart.
(() => {
  const bar = document.querySelector('.site-bar');
  if (!bar) return;
  const pages = window.SaudiSectorPages || window.CompanyChart?.calc.SECTOR_PAGES;
  const chartUrl = symbol => 'technical-analysis.html?symbol=' + encodeURIComponent(symbol);
  const resultsUrl = stock => pages?.[stock.sector] ? pages[stock.sector] + '?symbol=' + encodeURIComponent(stock.symbol) : null;
  const norm = text => String(text).normalize('NFKD').toLowerCase()
    .replace(/[\u064b-\u065f\u0670ـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي')
    .replace(/[٠-٩]/g,n => String(n.charCodeAt(0)-1632)).replace(/\s+/g,' ').trim();
  const make = (tag,cls,text) => {
    const node = document.createElement(tag);
    node.className = cls;
    if (text) node.textContent = text;
    return node;
  };
  const action = (stock,type,short = false) => {
    const chart = type === 'chart', title = chart ? 'التحليل الفني' : 'النتائج المالية';
    const link = make('a','co-action co-'+type,short ? (chart ? 'الشارت' : 'النتائج') : title);
    link.href = chart ? chartUrl(stock.symbol) : resultsUrl(stock);
    link.title = title + ' · ' + stock.name;
    link.setAttribute('aria-label',link.title);
    return link;
  };

  const topChart = bar.querySelector('a[href^="technical-analysis"]');
  const topResults = bar.querySelector('[data-results-link]');
  const regular = [topChart,topResults].map(a=>a?.getAttribute('href'));
  const heading = document.querySelector('.bank-heading h2');
  const table = document.getElementById('sectors');
  const ta = document.getElementById('ta-chart');
  let current = '', catalog, loading;
  async function stocks() {
    if (catalog) return catalog;
    if (!loading) loading = (async () => {
      const data = await (window.TA?.dataReady || fetch('data.json').then(r => {
        if (!r.ok) throw Error('stock directory');
        return r.json();
      }));
      const entries = data.sectors.flatMap(sector=>sector.stocks.map(stock=>({
        symbol:String(stock.symbol),name:stock.name,sector:sector.name,key:norm(stock.name)
      })));
      catalog = entries.filter(s=>resultsUrl(s));
      return catalog;
    })().finally(()=>{ loading = null; });
    return loading;
  }

  // Existing company pickers replace their heading. Read the actual displayed symbol,
  // including after browser history navigation and chart search.
  function sync() {
    const only = table?.querySelectorAll('tbody .symbol-badge');
    const symbol = heading?.querySelector('.symbol-badge')?.textContent.trim()
      || (ta && document.body.dataset.tab === 'chart' ? ta.querySelector('.cc-head-sym')?.textContent.trim() : '')
      || (only?.length === 1 ? only[0].textContent.trim() : '');
    current = symbol || '';
    if (topChart) topChart.setAttribute('href', current && !ta ? chartUrl(current) : regular[0]);
    if (topResults) topResults.setAttribute('href',regular[1]);
    if (heading && current) {
      const name = [...heading.childNodes].find(node=>node.nodeType===3)?.textContent.trim() || current;
      const host = heading.parentElement;
      host.classList.add('co-heading');
      host.querySelector('.co-chart')?.remove();
      host.append(action({symbol:current,name},'chart'));
      if (topResults) topResults.href = location.pathname+location.search;
    }
    if (table && current && topResults) {
      const url = table.querySelector('.company-results-link')?.getAttribute('href');
      if (url) topResults.href = url;
    }
    if (ta && current) {
      // Keep reload and browser Back on the company selected in the chart or watchlist.
      const url = new URL(location.href);
      if (url.searchParams.get('symbol') !== current) {
        url.searchParams.set('symbol',current);
        try { history.replaceState(history.state,'',url); } catch { /* local preview */ }
      }
      const head = ta.querySelector('.cc-search');
      if (!head) return;
      if (current === 'TASI') {
        document.title = 'مؤشر السوق السعودي · التحليل الفني | السوق السعودي';
        return;
      }
      stocks().then(list=>{
        const item = list.find(s=>s.symbol===symbol);
        if (!item || !head.isConnected || symbol!==current) return;
        document.title = item.name + ' · التحليل الفني | السوق السعودي';
        if (topResults) topResults.href = resultsUrl(item);
        if (!ta.querySelector('.co-results')) head.after(action(item,'results'));
      }).catch(()=>{});
    }
  }
  if (heading) new MutationObserver(sync).observe(heading,{childList:true});
  if (table) new MutationObserver(sync).observe(table,{childList:true});
  if (ta) {
    new MutationObserver(sync).observe(ta,{childList:true});
    new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-tab']});
  }
  sync();

  const trigger = make('button','co-jump');
  trigger.type='button';
  trigger.title='انتقال سريع إلى شركة';
  trigger.setAttribute('aria-label',trigger.title);
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.setAttribute('aria-keyshortcuts','/');
  trigger.append(make('span','','انتقال سريع'));
  bar.querySelector('.site-name').after(trigger);
  const dialog = make('dialog','co-picker');
  dialog.setAttribute('aria-labelledby','co-picker-title');
  dialog.innerHTML = `<div class="co-top"><h2 id="co-picker-title">انتقال سريع</h2>
    <button type="button" aria-label="إغلاق">×</button></div>
    <input type="search" aria-label="اسم الشركة أو رمز السهم" placeholder="ابحث باسم الشركة أو رمز السهم" autofocus autocomplete="off">
    <div class="co-info" role="status"></div><div class="co-list"></div>`;
  document.body.append(dialog);
  const input = dialog.querySelector('input'), list = dialog.querySelector('.co-list'), info = dialog.querySelector('.co-info');
  function render() {
    const q = norm(input.value);
    const items = catalog.filter(s=>!q || s.key.includes(q) || s.symbol.includes(q));
    const rank = s => !q ? (s.symbol===current ? 0 : 1) : s.symbol===q || s.key===q ? 0 : s.key.startsWith(q) || s.symbol.startsWith(q) ? 1 : 2;
    items.sort((a,b)=>rank(a)-rank(b) || a.name.localeCompare(b.name,'ar'));
    info.textContent = !items.length ? 'لا توجد شركة مطابقة. جرّب اسمًا آخر أو رمز السهم.' :
      q ? 'نتائج البحث' : 'اختر الشركة والصفحة التي تريد فتحها';
    const fragment = document.createDocumentFragment();
    for (const stock of items) {
      const row = make('div','co-option');
      const logo = make('img','co-avatar');
      logo.loading='lazy'; logo.alt=''; logo.src='logos/'+stock.symbol+'.svg';
      logo.onerror = ()=>logo.replaceWith(make('span','co-avatar',stock.name.charAt(0)));
      const id = make('div','co-company');
      id.append(make('strong','',stock.name), make('small','', '⁧⁦'+stock.symbol+'⁩ · '+stock.sector+'⁩'));
      if (stock.symbol===current) row.classList.add('co-current');
      row.append(logo,id,action(stock,'results',true),action(stock,'chart',true));
      fragment.append(row);
    }
    list.replaceChildren(fragment);
    list.scrollTop=0;
  }
  function open() {
    if (dialog.open) return;
    input.value=''; list.replaceChildren(); info.textContent='جار تحميل الشركات…';
    // A native fullscreen chart only renders its own descendants.
    const host = document.fullscreenElement || document.body;
    if (dialog.parentElement !== host) host.append(dialog);
    dialog.showModal(); input.focus();
    stocks().then(render).catch(()=>{info.textContent='تعذّر تحميل الشركات. أعد فتح البحث للمحاولة.';});
  }
  dialog.addEventListener('close',()=>{ if(dialog.parentElement!==document.body) document.body.append(dialog); });
  trigger.addEventListener('click',open);
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{
    if (e.target.closest('a')) { if (!e.metaKey && !e.ctrlKey) dialog.close(); return; }
    if (e.target!==dialog) return;
    const r=dialog.getBoundingClientRect();
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) dialog.close();
  });
  input.addEventListener('input',()=>{ if(catalog) render(); });
  document.addEventListener('keydown',e=>{
    if (dialog.open) {
      e.stopPropagation();
      if (e.key==='Escape') { e.preventDefault(); dialog.close(); return; }
      if (e.target===input && (e.key==='ArrowDown' || e.key==='Enter') && !e.isComposing) {
        const link = list.querySelector('a');
        if (link) { e.preventDefault(); link.focus(); }
      }
      return;
    }
    if (e.key!=='/' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing ||
        e.target.closest('input,textarea,select,[contenteditable]') || document.querySelector('dialog[open]')) return;
    e.preventDefault(); open();
  },true);
})();
