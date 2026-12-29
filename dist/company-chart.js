// الشارت المتقدم يجمع الشموع المعتمدة مع جلسة مؤقتة في الذاكرة فقط.
(() => {
  const LIB = 'vendor/lightweight-charts-5.4.0.js'; // نسخة محفوظة داخل الموقع (الرخصة في vendor/lightweight-charts-LICENSE.txt)
  const f2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const big = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
  const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  const longDate = iso => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
  const feed = window.ChartFeed;
  const dot = iso => typeof iso === 'number' ? dot(feed.day(iso)) + ' ' + feed.hm(iso) : iso.split('-').reverse().join('.');
  // تاريخ مؤشر الشارت بأسلوب TradingView: «الاثنين 16 نوفمبر '26»، والشهري «نوفمبر '26»
  const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const crosshairDate = (time, interval) => {
    if (typeof time === 'number' && feed?.steps[interval]) return dot(time);
    const d = typeof time === 'string' ? new Date(time + 'T00:00:00Z')
      : typeof time === 'number' ? new Date(time * 1000)
      : new Date(Date.UTC(time.year, time.month - 1, time.day));
    const yy = `'${String(d.getUTCFullYear()).slice(-2)}`;
    const month = MONTHS[d.getUTCMonth()];
    return interval === 'm' ? `${month} ${yy}` : `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${month} ${yy}`;
  };
  const TYPES = [['line', 'خطي'], ['candles', 'شموع']];
  // أيقونات نوع الشارت كما في TradingView: الشموع والخط
  const TYPE_ICONS = {
    candles: '<svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4.5v4M9 19.5v4M19 6v4M19 18v4"/><rect x="6.5" y="8.5" width="5" height="11" rx=".8"/><rect x="16.5" y="10" width="5" height="8" rx=".8"/></svg>',
    line: '<svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l6.5-6.5 4.5 3.5L24 7.5"/></svg>'
  };
  const BASIC = [['d', 'يوم'], ['w', 'أسبوع'], ['m', 'شهر']];
  const SHORT = [['1m','دقيقة'],['5m','\u2067\u20665\u2069 دقائق\u2069'],['15m','\u2067\u206615\u2069 دقيقة\u2069'],['1h','ساعة'],['4h','\u2067\u20664\u2069 ساعات\u2069']];
  const LONG = [['q','ربع سنوي'],['half','نصف سنوي'],['y','سنوي']];
  const INTERVALS = [...BASIC,...SHORT,...LONG];
  const MONTH_SPAN = {m:1,q:3,half:6,y:12};
  const MINUTE_RANGES = [['focus','مقرّب',null],['day','يوم',1],['5d','٥ أيام',5],['all','الكل',null]];
  const SHORT_RANGES = [['day','يوم',1],['5d','٥ أيام',5],['all','الكل',null]];
  const RANGES = [['3m', '3 أشهر', 3], ['6m', '6 أشهر', 6], ['1y', 'سنة', 12], ['3y', '3 سنوات', 36], ['5y', '5 سنوات', 60], ['all', 'الكل', null]];
  const DEFAULT_RANGE = { d: '1y', w: '3y', m: '5y', q:'all', half:'all', y:'all', '1m':'focus', '5m':'5d', '15m':'5d', '1h':'all', '4h':'all' };
  // المؤشرات: على الشارت نفسه (overlay) أو في لوحة تحته (pane)
  const INDICATORS = [
    { id: 'sma20', label: 'متوسط 20', title: 'متوسط متحرك بسيط 20', kind: 'overlay', color: '#3987e5' },
    { id: 'sma50', label: 'متوسط 50', title: 'متوسط متحرك بسيط 50', kind: 'overlay', color: '#d95926' },
    { id: 'sma200', label: 'متوسط 200', title: 'متوسط متحرك بسيط 200', kind: 'overlay', color: '#9085e9' },
    { id: 'ema20', label: 'متوسط أسي 20', title: 'متوسط متحرك أسي 20', kind: 'overlay', color: '#199e70' },
    { id: 'bb', label: 'بولنجر', title: 'نطاقات بولنجر (20، 2)', kind: 'overlay', color: '#c98500' },
    { id: 'vol', label: 'الحجم', title: 'حجم التداول', kind: 'volume' },
    { id: 'rsi', label: 'RSI', title: 'مؤشر القوة النسبية (14)', kind: 'pane', color: '#9085e9' },
    { id: 'macd', label: 'MACD', title: 'الماكد (12، 26، 9)', kind: 'pane', color: '#3987e5' }
  ];
  // إعدادات كل مؤشر كما في TradingView: المدخلات، والنمط (الألوان والسماكة وما يظهر من خطوط)،
  // والظهور (على أي فترة شمعة يظهر)، والإخفاء المؤقت. تُحفظ في هذا المتصفح، وcolor: null يعني لون الموقع.
  const SOURCES = [['close', 'إغلاق'], ['open', 'افتتاح'], ['high', 'أعلى'], ['low', 'أدنى'], ['hl2', '(أعلى+أدنى)/2'], ['hlc3', '(أعلى+أدنى+إغلاق)/3'], ['ohlc4', '(افتتاح+أعلى+أدنى+إغلاق)/4']];
  const srcOf = (b, key) => key === 'open' ? b.open : key === 'high' ? b.high : key === 'low' ? b.low : key === 'hl2' ? (b.high + b.low) / 2
    : key === 'hlc3' ? (b.high + b.low + b.close) / 3 : key === 'ohlc4' ? (b.open + b.high + b.low + b.close) / 4 : b.close;
  const plot = (color, width = 1.5) => ({ color, width, on: true });
  // نوع رسم الخط، ونمطه، ودقة الأرقام، وأنواع متوسط RSI كما في TradingView
  const PLOT_TYPES = [['line', 'خط'], ['step', 'خط درجات'], ['curve', 'منحنى']];
  const LINE_STYLES = ['solid', 'dotted', 'dashed'];
  const PRECISIONS = [0, 1, 2, 3, 4];
  const MA_TYPES = [['SMA', 'SMA'], ['EMA', 'EMA'], ['RMA', 'SMMA (RMA)'], ['WMA', 'WMA']];
  const maDefault = color => ({ inputs: { length: 0, source: 'close' }, plots: { ma: plot(color) } });
  const IND_DEFAULT = {
    sma20: { ...maDefault('#3987e5'), inputs: { length: 20, source: 'close' } },
    sma50: { ...maDefault('#d95926'), inputs: { length: 50, source: 'close' } },
    sma200: { ...maDefault('#9085e9'), inputs: { length: 200, source: 'close' } },
    ema20: { ...maDefault('#199e70'), inputs: { length: 20, source: 'close' } },
    bb: { inputs: { length: 20, mult: 2, source: 'close' }, plots: { basis: plot('#c98500', 1), upper: plot('#c98500'), lower: plot('#c98500') } },
    vol: { inputs: {}, plots: { up: plot(null), down: plot(null) } },
    // RSI كما في TradingView: الخط ومتوسطه، والحدود الثلاثة (70 و50 و30) بخط متقطع، وتعبئة الخلفية بين الحدين،
    // وتعبئة متدرجة فوق 70 (تشبع شرائي) وتحت 30 (تشبع بيعي). alpha هي العتامة من 0 إلى 100
    rsi: { inputs: { length: 14, source: 'close', maType: 'SMA', maLength: 14, upper: 70, middle: 50, lower: 30 },
      plots: { rsi: { ...plot('#9085e9'), type: 'line' }, ma: { ...plot('#f5c518', 1), type: 'line' },
        upper: { ...plot('#787b86', 1), line: 'dashed', alpha: 100 }, middle: { ...plot('#787b86', 1), line: 'dashed', alpha: 50 }, lower: { ...plot('#787b86', 1), line: 'dashed', alpha: 100 },
        bg: { on: true, colors: ['#9085e9'], alphas: [10] }, ob: { on: true, colors: ['#4caf50', '#4caf50'], alphas: [100, 0] }, os: { on: true, colors: ['#f23645', '#f23645'], alphas: [0, 100] } } },
    macd: { inputs: { source: 'close', fast: 12, slow: 26, signal: 9, osc: 'EMA', sig: 'EMA' }, plots: { hist: { on: true, colors: ['#26a69a', '#b2dfdb', '#ffcdd2', '#ff5252'] }, macd: plot('#3987e5'), signal: plot('#d95926'), zero: plot(null, 1) } }
  };
  for (const s of Object.values(IND_DEFAULT)) Object.assign(s, { hidden: false, vis: { d: true, w: true, m: true }, scaleLabels: true, statusValues: true, statusInputs: true, precision: null });
  // دمج المحفوظ مع الافتراضي حقلًا حقلًا، فلا يكسر إعدادٌ قديم أو تالف الشارت
  function mergeInd(def, saved) {
    const out = structuredClone(def);
    if (!saved || typeof saved !== 'object') return out;
    for (const k of ['hidden', 'scaleLabels', 'statusValues', 'statusInputs']) if (typeof saved[k] === 'boolean') out[k] = saved[k];
    for (const [k] of INTERVALS) if (typeof saved.vis?.[k] === 'boolean') out.vis[k] = saved.vis[k];
    if (saved.precision === null || PRECISIONS.includes(saved.precision)) out.precision = saved.precision ?? null;
    for (const k of Object.keys(out.inputs)) if (typeof saved.inputs?.[k] === typeof out.inputs[k]) out.inputs[k] = saved.inputs[k];
    for (const [k, p] of Object.entries(out.plots)) {
      const s = saved.plots?.[k]; if (!s) continue;
      if (typeof s.on === 'boolean') p.on = s.on;
      if ('color' in p && (s.color === null || /^#[0-9a-f]{6}$/i.test(s.color))) p.color = s.color;
      if ('width' in p && [1, 1.5, 2, 3, 4].includes(s.width)) p.width = s.width;
      if (p.colors && Array.isArray(s.colors) && s.colors.length === p.colors.length && s.colors.every(c => /^#[0-9a-f]{6}$/i.test(c))) p.colors = [...s.colors];
      if (p.alphas && Array.isArray(s.alphas) && s.alphas.length === p.alphas.length && s.alphas.every(a => Number.isInteger(a) && a >= 0 && a <= 100)) p.alphas = [...s.alphas];
      if ('alpha' in p && Number.isInteger(s.alpha) && s.alpha >= 0 && s.alpha <= 100) p.alpha = s.alpha;
      if ('line' in p && LINE_STYLES.includes(s.line)) p.line = s.line;
      if ('type' in p && PLOT_TYPES.some(([v]) => v === s.type)) p.type = s.type;
    }
    return out;
  }
  const loadInd = () => { let saved = {}; try { saved = JSON.parse(localStorage.getItem('cc-ind') || '{}') || {}; } catch { /* ignore */ } return Object.fromEntries(Object.entries(IND_DEFAULT).map(([id, def]) => [id, mergeInd(def, saved[id])])); };
  const saveInd = () => { try { localStorage.setItem('cc-ind', JSON.stringify(indCfg)); } catch { /* ignore */ } };
  let indCfg = loadInd();
  // اسم المؤشر ومدخلاته في سطر الحالة كما في TradingView: «MACD close 12 26 9»
  const IND_NAME = { sma20: 'SMA', sma50: 'SMA', sma200: 'SMA', ema20: 'EMA', bb: 'BB', vol: 'Vol', rsi: 'RSI', macd: 'MACD' };
  const indParams = (id, s = indCfg[id]) => {
    const i = s.inputs;
    if (id === 'vol') return [];
    if (id === 'bb') return [i.length, i.source, i.mult];
    if (id === 'macd') return [i.source, i.fast, i.slow, i.signal];
    return [i.length, i.source];
  };
  const indTitle = (id, s = indCfg[id]) => {
    const i = s.inputs;
    return { sma20: `متوسط متحرك بسيط ${i.length}`, sma50: `متوسط متحرك بسيط ${i.length}`, sma200: `متوسط متحرك بسيط ${i.length}`, ema20: `متوسط متحرك أسي ${i.length}`,
      bb: `نطاقات بولنجر (${i.length}، ${i.mult})`, vol: 'حجم التداول', rsi: `مؤشر القوة النسبية (${i.length})`, macd: `الماكد (${i.fast}، ${i.slow}، ${i.signal})` }[id];
  };
  const TOOLS = [['vline', 'خط عمودي'], ['hline', 'خط أفقي'], ['hray', 'شعاع أفقي'], ['trend', 'خط اتجاه'], ['ray', 'شعاع'], ['ext', 'خط ممتد'], ['channel', 'قناة متوازية'], ['arrow', 'سهم'], ['rect', 'مستطيل'], ['fib', 'فيبوناتشي'], ['range', 'نطاق السعر'], ['text', 'نص']];
  // شريط الأدوات الجانبي كما في TradingView: مجموعات، لكل منها قائمة جانبية بأقسام وأسماء واختصارات ونجمة للمفضلة.
  // تُعرض هنا الأدوات الموجودة في الشارت فقط؛ زر المجموعة يُشغّل آخر أداة استُخدمت منها، وسهمه الصغير يفتح قائمتها
  const TOOL_GROUPS = [
    { id: 'lines', label: 'أدوات الخطوط', sections: [['الخطوط', ['trend', 'ray', 'ext', 'hline', 'hray', 'vline']], ['القنوات', ['channel']]] },
    { id: 'fib', label: 'أدوات غان وفيبوناتشي', sections: [['فيبوناتشي', ['fib']]] },
    { id: 'measure', label: 'أدوات التنبؤ والقياس', sections: [['المقاييس', ['range']]] },
    { id: 'shapes', label: 'الأسهم والأشكال', sections: [['أسهم', ['arrow']], ['أشكال', ['rect']]] },
    { id: 'text', label: 'نص وملاحظات', sections: [['نص وملاحظات', ['text']]] }
  ].map(g => ({ ...g, tools: g.sections.flatMap(([, tools]) => tools) }));
  const groupOf = tool => TOOL_GROUPS.find(g => g.tools.includes(tool));
  const FLY_NAME = { fib: 'تصحيح فيبوناتشي', channel: 'قناة متوازية' };
  const DEFAULT_FAV = ['trend', 'hray', 'fib', 'range', 'rect'];
  // الاختصارات كما في TradingView: Alt/⌥ + حرف (بموضع المفتاح حتى تعمل مع لوحة المفاتيح العربية)، و Shift للمستطيل
  const IS_MAC = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform || globalThis.navigator?.userAgent || '');
  const SHORTCUTS = { trend: ['KeyT', 'T'], hline: ['KeyH', 'H'], hray: ['KeyJ', 'J'], vline: ['KeyV', 'V'], fib: ['KeyF', 'F'], rect: ['KeyR', 'R', true] };
  // نسخ الرسوم كما في TradingView: Ctrl/⌘ + C ثم Ctrl/⌘ + V، وسحب الرسم مع الضغط على Ctrl/⌘ ينسخه؛ والحافظة مشتركة بين الأسهم
  let drawClip = null;
  const COPY_KEY = key => IS_MAC ? `${key} + ⌘` : `Ctrl + ${key}`;
  const shortcutLabel = id => { const k = SHORTCUTS[id]; return !k ? '' : IS_MAC ? `${k[1]}${k[2] ? ' ⇧' : ''} ⌥` : `Alt + ${k[2] ? 'Shift + ' : ''}${k[1]}`; };
  // الألوان والسماكات الافتراضية كما في TradingView: الأزرق #2962FF، والخطوط الأفقية والعمودية رفيعة، وخط الاتجاه والسهم والشعاع أعرض
  const TV_BLUE = '#2962ff';
  const DRAW_DEFAULT = {
    vline: { color: TV_BLUE, width: 1, line: 'solid' },
    hline: { color: TV_BLUE, width: 1, line: 'solid' },
    hray: { color: TV_BLUE, width: 1, line: 'solid' },
    trend: { color: TV_BLUE, width: 2, line: 'solid', extL: false, extR: false },
    ray: { color: TV_BLUE, width: 2, line: 'solid', extL: false, extR: true },
    ext: { color: TV_BLUE, width: 2, line: 'solid', extL: true, extR: true },
    // القناة المتوازية كما في TradingView: خطان متوازيان بينهما تعبئة خفيفة وخط أوسط منقط
    channel: { color: TV_BLUE, width: 2, line: 'solid', extL: false, extR: false, fill: true, mid: true },
    arrow: { color: TV_BLUE, width: 2, line: 'solid' },
    rect: { color: TV_BLUE, width: 1, line: 'solid', fill: false },
    text: { size: 14 }
  };
  const LINE_OPTIONS = [['solid', 'متصل'], ['dotted', 'منقط'], ['dashed', 'متقطع']];
  const TEXT_SIZES = [10, 12, 14, 16, 20, 24, 32];
  // أدوات تُوضع بنقرة واحدة (لا بنقطتين)
  const SINGLE_CLICK_TOOLS = ['hline', 'hray', 'vline', 'text'];
  const DRAW_TITLE = { vline: 'خط عمودي', hline: 'خط أفقي', hray: 'شعاع أفقي', trend: 'خط اتجاه', ray: 'شعاع', ext: 'خط ممتد', channel: 'قناة متوازية', arrow: 'سهم', rect: 'مستطيل', fib: 'فيبوناتشي', range: 'نطاق السعر', text: 'نص' };
  // نمط الخط على الشاشة: المنقط والمتقطع يتناسبان مع السماكة
  const dashFor = (line, width) => { const u = Math.max(1, width || 1); return line === 'dotted' ? [u, 3 * u] : line === 'dashed' ? [6 * u, 4 * u] : []; };
  // المغناطيس كما في TradingView: يلصق نقطة الرسم بأقرب سعر من الشمعة (افتتاح، أعلى، أدنى، إغلاق)؛
  // «ضعيف» حين يقترب المؤشر منه فقط، و«قوي» دائمًا
  const MAGNETS = [['off', 'إيقاف'], ['weak', 'ضعيف'], ['strong', 'قوي']];
  const WEAK_MAGNET_PX = 14;
  function nearestPrice(prices, toY, y, mode) {
    if (mode === 'off') return null;
    let best = null;
    for (const price of prices) {
      const py = toY(price);
      if (py == null) continue;
      const distance = Math.abs(py - y);
      if (!best || distance < best.distance) best = { price, distance };
    }
    return best && (mode === 'strong' || best.distance <= WEAK_MAGNET_PX) ? best.price : null;
  }
  // نص نطاق السعر: الفرق ونسبته من النقطة الأولى
  function rangeLabel(from, to) {
    const diff = to - from, pct = from ? diff / from * 100 : 0, sign = diff > 0 ? '+' : diff < 0 ? '−' : '';
    const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${sign}${fmt.format(Math.abs(diff))} (${sign}${fmt.format(Math.abs(pct))}%)`;
  }
  // مستويات تصحيح فيبوناتشي كما في TradingView: 1 عند النقطة الأولى و0 عند الثانية
  // إعدادات فيبوناتشي الافتراضية على نمط TradingView (المستويات المفعّلة وألوانها وموضع العناوين)،
  // ويغيّرها الزائر من زر الإعدادات فتُحفظ في متصفحه
  const FIB_DEFAULT = {
    levels: [
      [-2.618, '#2962ff', true], [-0.618, '#00bcd4', true], [-0.27, '#f23645', true], [0, '#787b86', true], [0.236, '#f23645', false],
      [0.382, '#ff9800', true], [0.5, '#4caf50', true], [0.618, '#089981', true], [0.764, '#e91e63', true], [0.786, '#00bcd4', false],
      [1, '#787b86', true], [1.272, '#ff9800', true], [1.618, '#2962ff', true], [2, '#089981', true], [2.272, '#ff9800', true],
      [2.414, '#e91e63', true], [2.618, '#f23645', true], [3.272, '#434651', false], [3.618, '#089981', true], [4, '#b22833', false],
      [4.272, '#9c27b0', false], [4.618, '#a0522d', false]
    ].map(([value, color, on]) => ({ value, color, on })),
    trend: true,       // خط الاتجاه المنقط بين النقطتين
    background: false, // تظليل بين المستويات
    reverse: false,    // عكس اتجاه المستويات
    prices: true,      // السعر بين قوسين
    showLevels: true,  // اسم المستوى
    levelsAs: 'percent', // percent: 61.80%، values: 0.618
    labels: 'right',   // موضع العناوين: يمين أو يسار المستويات
    extend: 'none'     // none | right | left | both
  };
  const loadFib = () => { try { const saved = JSON.parse(localStorage.getItem('cc-fib') || 'null'); return saved?.levels?.length ? { ...FIB_DEFAULT, ...saved } : structuredClone(FIB_DEFAULT); } catch { return structuredClone(FIB_DEFAULT); } };
  const saveFib = () => { try { localStorage.setItem('cc-fib', JSON.stringify(fib)); } catch { /* ignore */ } };
  let fib = loadFib();
  // كما في TradingView: المستوى 1 عند النقطة الأولى و0 عند الثانية (والانعكاس يبدّلهما)
  const fibLevels = (a, b, settings = FIB_DEFAULT) => {
    const [p1, p0] = settings.reverse ? [b, a] : [a, b];
    return settings.levels.filter(level => level.on && Number.isFinite(level.value)).sort((x, y) => x.value - y.value)
      .map(level => ({ ratio: level.value, color: level.color, price: p0 + (p1 - p0) * level.value }));
  };
  // أيقونات أزرار العرض: إعادة تعيين العرض، وملء الشاشة والخروج منه
  const svg = d => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON_RESET = svg('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>');
  const ICON_FULL = svg('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>');
  const ICON_EXIT = svg('<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>');
  // أيقونات الشريط الجانبي مرسومة على شبكة TradingView (28×28): خط 1 موحّد، وعقد الارتكاز دوائر مفرغة نصف قطرها 2 (2.5 بالخارج)،
  // والخطوط تنتهي عند حافة الدائرة، والمقابض والأسهم بنفس السماكة والنهايات المدوّرة
  const icon = d => `<svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    cursor: icon('<path d="M14 4v7M14 17v7M4 14h7M17 14h7"/>'),
    vline: icon('<path d="M14 4v7.5M14 16.5V24"/><circle cx="14" cy="14" r="2"/>'),
    hline: icon('<path d="M4 14h7.5M16.5 14H24"/><circle cx="14" cy="14" r="2"/>'),
    hray: icon('<path d="M9.5 14H24"/><circle cx="7" cy="14" r="2"/>'),
    trend: icon('<path d="M9.8 18.2l8.4-8.4"/><circle cx="8" cy="20" r="2"/><circle cx="20" cy="8" r="2"/>'),
    ray: icon('<path d="M9.3 18.7L23.5 4.5"/><circle cx="7.5" cy="20.5" r="2"/>'),
    ext: icon('<path d="M4 24l5.2-5.2M12.8 15.2l2.4-2.4M18.8 9.2L24 4"/><circle cx="11" cy="17" r="2"/><circle cx="17" cy="11" r="2"/>'),
    channel: icon('<path d="M8.8 20.1L19.2 14.9M8.8 11.1L19.2 5.9"/><circle cx="7" cy="21" r="2"/><circle cx="21" cy="14" r="2"/><circle cx="7" cy="12" r="2"/><circle cx="21" cy="5" r="2"/>'),
    arrow: icon('<path d="M6 22L22 6M13 6h9v9"/>'),
    rect: icon('<rect x="5.5" y="8.5" width="17" height="11"/>'),
    fib: icon('<path d="M4 7h15.5M4 14h20M8.5 21H24"/><circle cx="22" cy="7" r="2"/><circle cx="6" cy="21" r="2"/>'),
    range: icon('<path d="M4 7h15.5M14 22.5V10M10.5 13.5L14 10l3.5 3.5M8.5 22.5H24"/><circle cx="22" cy="7" r="2"/><circle cx="6" cy="22.5" r="2"/>'),
    text: icon('<path d="M7.5 10.5v-3h13v3M14 7.5v14M11 21.5h6"/>'),
    magnet: icon('<path d="M6.5 22.5V14a7.5 7.5 0 0 1 15 0v8.5h-5V14a2.5 2.5 0 0 0-5 0v8.5z"/><path d="M6.5 18h5M16.5 18h5"/>'),
    ind: icon('<path d="M4 23.5h20"/><path d="M5 18c2.5-7 5-7 7.5-2.5S17.5 20 19.5 12 22.5 5 23.5 4.5"/>'),
    stay: icon('<path d="M16.5 5.5l4.5 4.5L10 21l-5.5 1 1-5.5z"/><path d="M14.5 7.5l4.5 4.5"/><rect x="16.5" y="17.5" width="8" height="6" rx="1.3"/><path d="M18.3 17.5V16a2.2 2.2 0 0 1 4.4 0v1.5"/>'),
    starBtn: icon('<path d="M14 4.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L14 19.3l-5.9 3.2 1.2-6.5-4.8-4.6 6.6-.9z"/>'),
    gear: icon('<path d="M14 4l8.7 5v10L14 24l-8.7-5V9z"/><circle cx="14" cy="14" r="3.5"/>'),
    undo: icon('<path d="M10.5 7.5L5.5 12.5l5 5M5.5 12.5H17a5.5 5.5 0 0 1 0 11h-4"/>'),
    redo: icon('<path d="M17.5 7.5l5 5-5 5M22.5 12.5H11a5.5 5.5 0 0 0 0 11h4"/>'),
    lock: icon('<rect x="7" y="13" width="14" height="10" rx="2"/><path d="M10 13V9.5a4 4 0 0 1 8 0V13"/><circle cx="14" cy="17.2" r="1.2"/><path d="M14 18.4v2"/>'),
    unlock: icon('<rect x="7" y="13" width="14" height="10" rx="2"/><path d="M10 13V9.5a4 4 0 0 1 7.6-1.7"/><circle cx="14" cy="17.2" r="1.2"/><path d="M14 18.4v2"/>'),
    eye: icon('<path d="M3.5 12.5C6 8.8 9.7 6.5 14 6.5s8 2.3 10.5 6C22 16.2 18.3 18.5 14 18.5s-8-2.3-10.5-6z"/><circle cx="14" cy="12.5" r="3"/><path d="M24 18l-4.2 4.5"/><path d="M19.6 22.4c-2 0-2.6 1.7-3.4 2.6 2.2.4 4.4-.2 4.6-2.2"/>'),
    eyeOff: icon('<path d="M3.5 12.5C6 8.8 9.7 6.5 14 6.5s8 2.3 10.5 6C22 16.2 18.3 18.5 14 18.5s-8-2.3-10.5-6z"/><circle cx="14" cy="12.5" r="3"/><path d="M24 18l-4.2 4.5"/><path d="M19.6 22.4c-2 0-2.6 1.7-3.4 2.6 2.2.4 4.4-.2 4.6-2.2"/><path d="M5 20.5L22 4.5"/>'),
    more: icon('<circle cx="5" cy="14" r="2.5"/><circle cx="14" cy="14" r="2.5"/><circle cx="23" cy="14" r="2.5"/>'),
    layers: icon('<path d="M14 4.5l10 5.5-10 5.5L4 10z"/><path d="M4 14.5l10 5.5 10-5.5"/><path d="M4 19l10 5.5L24 19"/>'),
    clone: icon('<rect x="9.5" y="9.5" width="14" height="14" rx="2.5"/><path d="M18.5 9.5V6.5a2 2 0 0 0-2-2h-9a3 3 0 0 0-3 3v9a2 2 0 0 0 2 2h3"/>'),
    hideEye: icon('<path d="M3.5 14C6 10 9.7 7.5 14 7.5s8 2.5 10.5 6.5C22 18 18.3 20.5 14 20.5S6 18 3.5 14z"/><circle cx="14" cy="14" r="3.2"/><path d="M5.5 23.5l17-19"/>'),
    trash: icon('<path d="M5.5 8.5h17M11 8.5V5.5h6v3M7.5 8.5l1.3 15h10.4l1.3-15M12 12.5v7M16 12.5v7"/>')
  };

  const ICON_CHEVRON = '<svg viewBox="0 0 10 16" width="8" height="12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3L3 8l4 5"/></svg>';
  const ICON_STAR = '<svg viewBox="0 0 18 18" width="18" height="18" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M9 1.8l2.2 4.8 5.2.6-3.9 3.6 1.1 5.2L9 13.3l-4.6 2.7 1.1-5.2L1.6 7.2l5.2-.6z"/></svg>';
  const LOCK_TIP = locked => locked ? 'فتح قفل الرسوم' : 'قفل الرسوم (يمنع تحريكها وتعديلها)';
  const HIDE_TIP = hidden => hidden ? 'إظهار الرسوم' : 'إخفاء الرسوم';
  // البحث عن سهم: كل أسهم الموقع من data.json، واختيار سهم يفتح صفحة نتائجه (صفحة قطاعه ?symbol=)
  const SECTOR_PAGES = {
    'البنوك': 'banks.html', 'التعدين والمعادن': 'mining.html', 'الاتصالات': 'telecom.html', 'المرافق والطاقة': 'utilities.html',
    'خدمات الرعاية الصحية': 'healthservices.html', 'المواد الاساسية': 'materials.html', 'البتروكيماويات': 'petrochem.html',
    'النفط و الغاز': 'oilgas.html', 'الاسمنت': 'cement.html', 'تجارة و تجزئة': 'retail.html', 'الأغذية والمشروبات': 'food.html',
    'الزراعة': 'agriculture.html', 'متعددة الأنشطة': 'multi.html', 'الصناعات التحويلية': 'industrial.html', 'العقارات': 'realestate.html',
    'النقل': 'transport.html', 'وسائل الاعلام': 'media.html', 'الفنادق و السياحة': 'hotels-tourism.html',
    'تقنية المعلومات': 'information-technology.html', 'خدمات الاعمال': 'business-services.html', 'التعليم و التدريب': 'education.html',
    'المراكز الرياضية': 'sports.html', 'موردي الادوية': 'pharma.html', 'الرعاية الصحية': 'health.html', 'المنتجات الزجاجية': 'glass.html',
    'السلع الاستهلاكية': 'consumer.html', 'أسواق الاوراق المالية': 'exchange.html', 'الخدمات المالية': 'financial-services.html',
    'التأمين': 'insurance.html', 'التمويل': 'finance.html', 'الصناديق العقارية المتداولة': 'reits.html'
  };
  // تطبيع البحث العربي كما في الصفحة الرئيسية: بلا تشكيل، والهمزات ألف، والتاء المربوطة هاء، والألف المقصورة ياء
  const norm = value => String(value ?? '').normalize('NFKD').replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase().trim();
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // مؤشر السوق السعودي في بحث الشارت كأنه سهم: رمزه TASI وشموعه في ohlc/TASI.json وشعاره في logos/TASI.svg
  const INDEX_ENTRY = { symbol: 'TASI', name: 'مؤشر السوق السعودي (تاسي)', sector: 'المؤشر', page: null };
  let stockListPromise = null;
  const loadStockList = () => stockListPromise ??= fetch('data.json').then(r => r.json())
    .then(d => [INDEX_ENTRY, ...d.sectors.flatMap(sector => SECTOR_PAGES[sector.name] ? sector.stocks.map(x => ({ symbol: String(x.symbol), name: x.name, sector: sector.name, page: SECTOR_PAGES[sector.name] })) : [])])
    .catch(() => { stockListPromise = null; return []; });
  // الرمز المطابق أولًا، ثم ما يبدأ به الرمز، ثم ما يبدأ به الاسم
  // الرمز يُقارن بحروف صغيرة لأن الاستعلام مُطبَّع هكذا (رمز المؤشر TASI حروف لا أرقام)
  const symbolOf = x => x.symbol.toLowerCase();
  const searchRank = (x, q) => symbolOf(x) === q ? 0 : symbolOf(x).startsWith(q) ? 1 : norm(x.name).startsWith(q) ? 2 : 3;
  function searchStocks(list, query) {
    const q = norm(query);
    if (!q) return list;
    return list.filter(x => symbolOf(x).includes(q) || norm(x.name).includes(q)).sort((a, b) => searchRank(a, q) - searchRank(b, q));
  }
  const ICON_SEARCH = svg('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/>');
  const RESET_KEY = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform || globalThis.navigator?.userAgent || '') ? '⌥ + R' : 'Alt + R';
  const bigJumps = file => (file.flags || []).filter(f => Math.abs(f.change) >= 15);

  // الشارت يعرض الأسعار كما تُداولت؛ تعديل التوزيعات (ADJ) اختياري. adjV: الإعداد المحفوظ قبل هذا التغيير كان مفعّلًا تلقائيًا فيُتجاهل مرة واحدة.
  const ADJ_V = 2;
  const state = { adj: false, divMarks: true, type: 'candles', interval: 'd', range: '1y', ind: new Set(['vol', 'sma50']), tool: null, magnet: 'off', locked: false, hidden: false, stay: false, favBar: false, fav: [...DEFAULT_FAV], last: {} };
  try { const saved = JSON.parse(localStorage.getItem('cc-settings') || 'null'); if (saved) { if (typeof saved.adj === 'boolean' && saved.adjV === ADJ_V) state.adj = saved.adj; if (typeof saved.divMarks === 'boolean') state.divMarks = saved.divMarks; if (saved.type) state.type = saved.type; if (Array.isArray(saved.ind)) state.ind = new Set(saved.ind); if (MAGNETS.some(([id]) => id === saved.magnet)) state.magnet = saved.magnet; state.locked = saved.locked === true; state.hidden = saved.hidden === true; state.stay = saved.stay === true; state.favBar = saved.favBar === true; if (Array.isArray(saved.fav)) state.fav = saved.fav.filter(id => TOOLS.some(([t]) => t === id)); if (saved.last && typeof saved.last === 'object') for (const g of TOOL_GROUPS) if (g.tools.includes(saved.last[g.id])) state.last[g.id] = saved.last[g.id]; } } catch { /* storage unavailable */ }
  const saveSettings = () => { try { localStorage.setItem('cc-settings', JSON.stringify({ adj: state.adj, adjV: ADJ_V, divMarks: state.divMarks, type: state.type, ind: [...state.ind], magnet: state.magnet, locked: state.locked, hidden: state.hidden, stay: state.stay, favBar: state.favBar, fav: state.fav, last: state.last })); } catch { /* ignore */ } };
  const loadDrawings = symbol => { try { return JSON.parse(localStorage.getItem(`cc-draw-${symbol}`) || '[]'); } catch { return []; } };
  const saveDrawings = (symbol, list) => { try { localStorage.setItem(`cc-draw-${symbol}`, JSON.stringify(list)); } catch { /* ignore */ } };

  let libPromise = null, current = null;
  const loadLib = () => libPromise ??= new Promise((resolve, reject) => {
    if (window.LightweightCharts) return resolve(window.LightweightCharts);
    const s = document.createElement('script'); s.src = LIB; s.async = true;
    s.onload = () => resolve(window.LightweightCharts); s.onerror = () => { libPromise = null; reject(new Error('chart library unavailable')); };
    document.head.append(s);
  });
  // المحفظة الافتراضية (portfolio-store.js): تُحمَّل مع الشارت لزرّي الشراء والبيع وعلامات العمليات على الشموع.
  // تعذّر تحميلها لا يوقف الشارت: يختفي الزران فقط.
  const PF_SCRIPT = 'portfolio-store.js?v=pf-20261130';
  let pfPromise = null;
  const loadPortfolio = () => pfPromise ??= new Promise(resolve => {
    if (window.Portfolio) return resolve(window.Portfolio);
    const s = document.createElement('script'); s.src = PF_SCRIPT; s.async = true;
    s.onload = () => resolve(window.Portfolio || null); s.onerror = () => { pfPromise = null; resolve(null); };
    document.head.append(s);
  });

  /* ---------- البيانات ---------- */
  const bars = file => file.d.map((d, i) => ({ time: d, open: file.o[i], high: file.h[i], low: file.l[i], close: file.c[i], volume: file.v[i] }));
  const weekStart = iso => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - d.getUTCDay()); return d.toISOString().slice(0, 10); };
  // تعديل التوزيعات النقدية كما في TradingView (ADJ): كل سعر قبل تاريخ الاستحقاق يُضرب في
  // (1 − التوزيع ÷ إغلاق الجلسة السابقة له). الحجم لا يتغير.
  // معامل التعديل لكل شمعة (1 = بلا تعديل). يستعمله التعديل نفسه ورسم مناطق الماسح حين يُطفأ ADJ.
  function dividendFactors(daily, dividends = []) {
    const factor = new Array(daily.length).fill(1);
    for (const [date, amount] of dividends) {
      const i = daily.findIndex(b => b.time >= date);
      if (i <= 0 || !(amount > 0) || !(daily[i - 1].close > amount)) continue;
      const f = 1 - amount / daily[i - 1].close;
      for (let j = 0; j < i; j++) factor[j] *= f;
    }
    return factor;
  }
  function adjustDividends(daily, dividends = []) {
    const factor = dividendFactors(daily, dividends);
    return daily.map((b, i) => factor[i] === 1 ? b : { ...b, open: b.open * factor[i], high: b.high * factor[i], low: b.low * factor[i], close: b.close * factor[i] });
  }
  function group(daily, interval) {
    if (interval === 'd') return daily;
    const key = interval === 'w' ? b => weekStart(b.time) : b => b.time.slice(0,4) + '-' + Math.floor((Number(b.time.slice(5,7))-1)/MONTH_SPAN[interval]);
    const out = [];
    for (const b of daily) {
      const last = out.at(-1);
      if (last && last.key === key(b)) { last.high = Math.max(last.high, b.high); last.low = Math.min(last.low, b.low); last.close = b.close; last.volume += b.volume; last.end = b.time; }
      else out.push({ key: key(b), time: b.time, end: b.time, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume });
    }
    return out;
  }
  // تواريخ بعد آخر شمعة (للرسم في المستقبل كما في TradingView): جلسات تداول الأحد – الخميس في اليومي،
  // وأسابيع في الأسبوعي، وأشهر في الشهري. لا تُحسب العطل الرسمية المقبلة.
  const isTradingDay = d => d.getUTCDay() !== 5 && d.getUTCDay() !== 6;
  function addPeriods(iso, n, interval) {
    if (!n) return iso;
    if (feed?.steps[interval]) return feed.advance(iso,n,feed.steps[interval]);
    const d = new Date(`${iso}T12:00:00Z`);
    if (interval === 'w') d.setUTCDate(d.getUTCDate() - d.getUTCDay() + 7 * n);
    else if (MONTH_SPAN[interval]) {
      const span = MONTH_SPAN[interval];
      d.setUTCMonth((Math.floor(d.getUTCMonth() / span) + n) * span, 1);
    }
    else for (let left = n; left > 0;) { d.setUTCDate(d.getUTCDate() + 1); if (isTradingDay(d)) left -= 1; }
    return d.toISOString().slice(0, 10);
  }
  function periodsBetween(fromIso, toIso, interval) {
    if (feed?.steps[interval]) return feed.distance(fromIso,toIso,feed.steps[interval]);
    const from = new Date(`${fromIso}T12:00:00Z`), to = new Date(`${toIso}T12:00:00Z`);
    if (to <= from) return 0;
    if (interval === 'w') return (Date.parse(weekStart(toIso)) - Date.parse(weekStart(fromIso))) / (7 * 864e5);
    if (MONTH_SPAN[interval]) {
      const span = MONTH_SPAN[interval];
      return (to.getUTCFullYear() - from.getUTCFullYear()) * (12/span) + Math.floor(to.getUTCMonth()/span) - Math.floor(from.getUTCMonth()/span);
    }
    let count = 0; for (const d = new Date(from); d < to;) { d.setUTCDate(d.getUTCDate() + 1); if (isTradingDay(d)) count += 1; }
    return count;
  }
  // نقاط زمنية فارغة لمحور الوقت فقط. لا تدخل في الشموع أو حساب المؤشرات.
  function futurePeriods(last, interval, count) {
    const points = [];
    for (let time = last; points.length < count;) {
      time = addPeriods(time, 1, interval);
      points.push({ time });
    }
    return points;
  }
  const fromDate = (lastIso, months) => { const d = new Date(`${lastIso}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - months); return d.toISOString().slice(0, 10); };

  /* ---------- المؤشرات (القيمة null حتى تكتمل الفترة) ---------- */
  // يتخطى القيم الفارغة في أول السلسلة (مثل خط الماكد قبل اكتماله)
  function sma(values, n) {
    const out = []; let sum = 0, run = 0;
    values.forEach((v, i) => {
      if (v == null) { sum = 0; run = 0; out.push(null); return; }
      sum += v; run += 1;
      if (run > n) { sum -= values[i - n]; run = n; }
      out.push(run === n ? sum / n : null);
    });
    return out;
  }
  function ema(values, n) {
    // تبدأ بمتوسط بسيط لأول n قيمة كاملة، كما في TradingView
    const k = 2 / (n + 1), out = []; let prev = null, run = [];
    for (const v of values) {
      if (v == null) { out.push(null); run = []; continue; }
      if (prev == null) { run.push(v); if (run.length === n) prev = run.reduce((a, b) => a + b, 0) / n; out.push(prev); continue; }
      prev = v * k + prev * (1 - k); out.push(prev);
    }
    return out;
  }
  function bollinger(values, n = 20, mult = 2) { const mid = sma(values, n); return values.map((_, i) => { if (mid[i] == null) return null; const w = values.slice(i - n + 1, i + 1), sd = Math.sqrt(w.reduce((a, v) => a + (v - mid[i]) ** 2, 0) / n); return { mid: mid[i], up: mid[i] + mult * sd, low: mid[i] - mult * sd }; }); }
  function rsi(values, n = 14) { // تنعيم وايلدر كما في TradingView
    const out = [null]; let gain = 0, loss = 0;
    for (let i = 1; i < values.length; i++) {
      const ch = values[i] - values[i - 1], g = Math.max(ch, 0), l = Math.max(-ch, 0);
      if (i <= n) { gain += g; loss += l; if (i === n) { gain /= n; loss /= n; out.push(loss === 0 ? 100 : 100 - 100 / (1 + gain / loss)); } else out.push(null); }
      else { gain = (gain * (n - 1) + g) / n; loss = (loss * (n - 1) + l) / n; out.push(loss === 0 ? 100 : 100 - 100 / (1 + gain / loss)); }
    }
    return out;
  }
  // متوسط وايلدر (RMA): يبدأ بمتوسط بسيط ثم (السابق × (n−1) + القيمة) ÷ n
  function rma(values, n) {
    const out = []; let prev = null, run = [];
    for (const v of values) {
      if (v == null) { out.push(null); prev = null; run = []; continue; }
      if (prev == null) { run.push(v); if (run.length === n) prev = run.reduce((a, b) => a + b, 0) / n; out.push(prev); continue; }
      prev = (prev * (n - 1) + v) / n; out.push(prev);
    }
    return out;
  }
  // المتوسط الموزون: أحدث قيمة وزنها n وأقدمها وزنها 1
  function wma(values, n) {
    const den = n * (n + 1) / 2;
    return values.map((_, i) => {
      if (i < n - 1) return null;
      let sum = 0;
      for (let k = 0; k < n; k++) { const v = values[i - k]; if (v == null) return null; sum += v * (n - k); }
      return sum / den;
    });
  }
  const maOf = (values, n, type) => type === 'SMA' ? sma(values, n) : type === 'RMA' ? rma(values, n) : type === 'WMA' ? wma(values, n) : ema(values, n);
  function macd(values, fastLen = 12, slowLen = 26, signalLen = 9, oscType = 'EMA', signalType = 'EMA') {
    const fast = maOf(values, fastLen, oscType), slow = maOf(values, slowLen, oscType);
    const line = values.map((_, i) => fast[i] != null && slow[i] != null ? fast[i] - slow[i] : null), signal = maOf(line, signalLen, signalType);
    return line.map((m, i) => m == null ? null : { macd: m, signal: signal[i], hist: signal[i] == null ? null : m - signal[i] });
  }
  // ألوان المدرج كما في TradingView: 0 فوق الصفر ويزيد، 1 فوق الصفر ويتراجع، 2 تحت الصفر ويرتفع، 3 تحت الصفر ويهبط
  const histColorIndex = (v, prev) => v >= 0 ? (prev == null || v >= prev ? 0 : 1) : (prev == null || v >= prev ? 2 : 3);

  /* ---------- الألوان من متغيرات الصفحة ---------- */
  function palette(el) {
    const css = getComputedStyle(el), v = name => css.getPropertyValue(name).trim();
    return { ink: v('--pf-ink') || '#eef2f5', muted: v('--pf-muted') || '#9da7b2', line: v('--pf-line') || '#27313b', up: v('--cq-up') || '#22c55e', down: v('--cq-down') || '#f05252', gold: v('--pf-gold') || '#f59e0b', bg: v('--pf-bg2') || '#11161c' };
  }
  // زر في الشريط الجانبي: أيقونة فقط، واسمه في تلميح يظهر بجانبه
  const side = (attrs, svgIcon, tip, pressed) => `<button type="button" ${attrs} aria-label="${tip}" data-tip="${tip}"${pressed == null ? '' : ` aria-pressed="${pressed}"`}>${svgIcon}</button>`;
  const chip = (attr, id, label, on, title = '') => `<button type="button" data-${attr}="${id}" aria-pressed="${on}"${title ? ` title="${title}"` : ''}>${label}</button>`;

  // Keep single-tick wicks legible even when hundreds of minutes trade in a narrow band.
  // This padding is display-only. Use observed price differences, never a guessed exchange tick.
  function minuteSpan(bars) {
    const levels = new Set();
    for (const b of bars.slice(-301)) {
      for (const price of [b.open,b.high,b.low,b.close]) levels.add(Math.round(price*100));
    }
    const prices = [...levels].sort((a,b)=>a-b);
    let gap = Infinity;
    for (let i=1; i<prices.length; i++) gap = Math.min(gap,prices[i]-prices[i-1]);
    const price = bars.at(-1)?.close || 0;
    if (!Number.isFinite(gap)) return price * 0.006;
    return Math.min(price*0.025, 12*gap/100);
  }
  function minuteScale(info, span) {
    const range = info?.priceRange;
    if (!range || range.maxValue-range.minValue >= span) return info;
    const center = (range.minValue+range.maxValue)/2;
    return {...info,priceRange:{minValue:center-span/2,maxValue:center+span/2}};
  }
  function minuteWindow(length, width) {
    const count = Math.min(length,Math.max(24,Math.floor(width/8)));
    return {from:length-count-0.5, to:length-0.5+Math.max(3,Math.round(count*0.075))};
  }

  // شموع الأسهم التي فُتحت من بحث الشارت (الملفات تتغير يوميًا، فلا تُؤخذ من ذاكرة المتصفح)
  // لكل سهم ملفان: ohlc/<الرمز>.json للجلسات الأخيرة (يتحدث يوميًا)، وohlc/history/<الرمز>.json لما قبلها منذ 2010
  function joinCandles(recent, history) {
    if (!history?.d?.length || !recent.historyThrough) return recent;
    const keep = history.d.map((d, i) => i).filter(i => history.d[i] < recent.d[0]);
    const full = { ...recent, est: [...(history.est || []), ...(recent.est || [])], flags: [...(history.flags || []), ...(recent.flags || [])] };
    for (const key of ['d', 'o', 'h', 'l', 'c', 'v']) full[key] = [...keep.map(i => history[key][i]), ...recent[key]];
    return full;
  }
  // خطأ الخادم المؤقت (5xx، يحدث لحظة نشر الموقع) أو انقطاع الشبكة يُعاد مرتين قبل الاستسلام؛ 404 يعني لا ملف فيُرجَع null فوراً
  const getJson = async url => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await fetch(url, { cache: 'no-cache' });
        if (r.ok) return await r.json();
        if (r.status < 500) return null;
      } catch { /* network error: retry */ }
      if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 700 * (attempt + 1)));
    }
    return null;
  };
  const candleFiles = new Map();
  const loadCandleFile = sym => {
    if (!candleFiles.has(sym)) candleFiles.set(sym, getJson(`ohlc/${encodeURIComponent(sym)}.json`)
      .then(async recent => recent?.historyThrough ? joinCandles(recent, await getJson(`ohlc/history/${encodeURIComponent(sym)}.json`)) : recent)
      .then(d => d?.d?.length > 1 ? d : null)
      .then(d => { if (!d) candleFiles.delete(sym); return d; }));
    return candleFiles.get(sym);
  };

  // home: سهم الصفحة. اختيار سهم آخر من البحث يغيّر الشارت وحده دون إعادة تحميل الصفحة، كما في TradingView
  // away: اسم السهم المعروض وصفحة قطاعه حين يختلف عن سهم الصفحة
  // levels: [{price, title, color}] أو [{zone: {low, high, since, side, title}, color}] للمناطق — خطوط سعر مرجعية (دخول/وقف/أهداف) من الماسح؛ لا تُحفظ ولا تُعدَّل كرسومات المستخدم
  function mount(panel, file, { home = null, away = {}, keepFull = false, levels = [] } = {}) {
    current?.destroy({ keepFull });
    home ??= { symbol: String(file.symbol), file };
    const symbol = String(file.symbol);
    let raw = bars(file), estimated = new Set(file.est || []), dividends = (file.div || []).filter(([d]) => d > raw[0]?.time && d <= raw.at(-1)?.time);
    let pendingBar = null, disposed = false, sequence = 0, controller, pollTimer, officialTimer, heartbeat;
    const snapshots = new Map();
    const intra = () => !!feed.steps[state.interval];
    const rangeButtons = () => (state.interval === '1m' ? MINUTE_RANGES : intra() ? SHORT_RANGES : RANGES).map(([id,t]) => chip('crange',id,t,id === state.range)).join('');
    const options = list => list.map(([id,t]) => `<option value="${id}">${t}</option>`).join('');
    const requested = panel.id === 'ta-chart' && !current ? new URLSearchParams(location.search).get('tf') : null;
    const preferred = requested === '1m' ? requested : state.interval;
    // Keep a valid daily chart visible while the first intraday series loads.
    if (intra()) { state.interval = 'd'; state.range = DEFAULT_RANGE.d; }

    let drawings = loadDrawings(symbol), pending = null, pending2 = null; // pending2: القناة المتوازية بعد نقطتيها، تنتظر النقرة الثالثة
    panel.innerHTML = `
      <div class="cc-toolbar">
        <div class="cc-search">
          <button type="button" class="cc-search-btn" data-search aria-haspopup="listbox" aria-expanded="false" title="البحث عن سهم">${ICON_SEARCH}<b>${esc(symbol)}</b><span class="cc-search-name"></span></button>
          <div class="cc-search-pop" hidden>
            <input type="search" placeholder="ابحث باسم الشركة أو الرمز" aria-label="ابحث عن سهم باسم الشركة أو الرمز" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="cc-search-list-${esc(symbol)}">
            <ul class="cc-search-list" id="cc-search-list-${esc(symbol)}" role="listbox" aria-label="الأسهم"></ul>
          </div>
        </div>
        <div class="cc-groups">
          <div class="cq-range cc-typegroup" role="group" aria-label="نوع الشارت">${TYPES.map(([id, t]) => `<button type="button" data-type="${id}" aria-pressed="${id === state.type}" aria-label="${t}" title="${t}">${TYPE_ICONS[id]}</button>`).join('')}</div>
          <div class="cq-range" role="group" aria-label="الفترة الزمنية للشمعة">${BASIC.map(([id, t]) => chip('interval', id, t, id === state.interval)).join('')}
            <select class="cc-resolution" aria-label="فواصل إضافية"><option value="" disabled>المزيد</option><optgroup label="داخل الجلسة">${options(SHORT)}</optgroup><optgroup label="فترات أطول">${options(LONG)}</optgroup></select></div>
          ${dividends.length ? `<div class="cq-range" role="group" aria-label="التوزيعات">${chip('adj', '1', 'ADJ', state.adj, 'تعديل الأسعار للتوزيعات النقدية، كما في زر ADJ في TradingView')}${chip('divmarks', '1', 'علامات D', state.divMarks, 'إظهار علامة D على شمعة استحقاق كل توزيع نقدي أو إخفاؤها')}</div>` : ''}
        </div>
        <div class="cc-end">
          <div class="cc-trade" role="group" aria-label="المحفظة الافتراضية" hidden></div>
          <span class="cq-range-change cc-change"></span>
          <button type="button" class="cc-full-btn" data-full aria-pressed="false" title="تكبير الرسم البياني ليملأ الشاشة (F)">${ICON_FULL}<span>ملء الشاشة</span></button>
        </div>
      </div>
      <div class="cc-fib-settings" hidden></div>
      <div class="cc-body" dir="ltr">
        <div class="cc-side" role="toolbar" aria-orientation="vertical" aria-label="أدوات الرسم والمؤشرات">
          ${side('data-cursor', ICONS.cursor, 'المؤشر (بدون أداة رسم)', !state.tool)}
          ${TOOL_GROUPS.map(g => { const last = state.last[g.id] ?? g.tools[0], name = TOOLS.find(([id]) => id === last)?.[1] ?? ''; return `<div class="cc-grp" data-group="${g.id}"${g.tools.includes(state.tool) ? ' data-active' : ''}>${side(`data-tool="${last}" data-grp-main="${g.id}"`, ICONS[last], name, state.tool === last)}<button type="button" class="cc-grp-arrow" data-menu="grp:${g.id}" aria-haspopup="true" aria-expanded="false" aria-label="${g.label}" data-tip="${g.label}">${ICON_CHEVRON}</button></div>`; }).join('')}
          <hr>
          ${side('data-menu="magnet" aria-haspopup="true" aria-expanded="false"', ICONS.magnet, 'المغناطيس', state.magnet !== 'off')}
          ${side('data-stay', ICONS.stay, 'البقاء في وضع الرسم (تبقى الأداة مفعّلة بعد كل رسم)', state.stay)}
          ${side('data-lock', state.locked ? ICONS.lock : ICONS.unlock, LOCK_TIP(state.locked), state.locked)}
          ${side('data-hide', state.hidden ? ICONS.eyeOff : ICONS.eye, HIDE_TIP(state.hidden), state.hidden)}
          <hr>
          ${side('data-menu="trash" aria-haspopup="true" aria-expanded="false"', ICONS.trash, 'حذف الرسوم')}
          <hr>
          ${side('data-menu="ind" aria-haspopup="true" aria-expanded="false"', ICONS.ind, 'المؤشرات الفنية')}
          ${side('data-fibset aria-expanded="false"', ICONS.gear, 'إعدادات فيبوناتشي')}
          ${side('data-undo', ICONS.undo, 'تراجع (Ctrl+Z)')}
          ${side('data-redo', ICONS.redo, 'إعادة (Ctrl+Shift+Z)')}
          ${side('data-favbar', ICONS.starBtn, 'شريط الأدوات المفضلة', state.favBar)}
        </div>
        <div class="cc-main" dir="rtl">
          <div class="cc-legend" aria-live="polite"></div>
          <div class="cc-head" dir="ltr"><img class="cc-head-logo" src="logos/${esc(symbol)}.svg" alt="" width="24" height="24" onerror="this.remove()"><b class="cc-head-sym">${esc(symbol)}</b><span class="cc-head-int">${INTERVALS.find(([id]) => id === state.interval)?.[1] ?? ''}</span><span class="cc-feed" dir="rtl"><span class="cc-status"></span><span class="cc-count"></span></span></div>
          <div class="cc-stage">
            <div class="cc-chart" dir="ltr"><p class="cq-empty">جار تحميل الشارت…</p></div><div class="cc-ftb" role="toolbar" aria-label="خيارات الرسم المحدد" hidden><button type="button" data-ftb="more" aria-haspopup="true" aria-expanded="false" aria-label="المزيد" title="المزيد">${ICONS.more}</button><span class="cc-ftb-sep"></span><input type="color" data-ftb="color" aria-label="لون الرسم" title="لون الرسم"><select data-ftb="width" aria-label="السماكة" title="السماكة">${[1, 2, 3, 4].map(w => `<option value="${w}">${w}px</option>`).join('')}</select><select data-ftb="line" aria-label="نمط الخط" title="نمط الخط">${LINE_OPTIONS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select><span class="cc-ftb-sep"></span><button type="button" data-ftb="lock" aria-pressed="false" aria-label="قفل الرسم" title="قفل الرسم">${ICONS.unlock}</button><button type="button" data-ftb="hide" aria-label="إخفاء الرسم" title="إخفاء الرسم">${ICONS.eye}</button><button type="button" data-ftb="settings" aria-label="إعدادات الرسم" title="إعدادات الرسم">${ICONS.gear}</button><button type="button" data-ftb="delete" aria-label="حذف الرسم" title="حذف الرسم (Delete)">${ICONS.trash}</button></div><div class="cc-more" dir="rtl" role="menu" aria-label="المزيد" hidden></div>
            <div class="cc-ilegend" dir="ltr"></div>
            <div class="cc-float"><button type="button" data-reset title="إعادة تعيين عرض الرسم البياني (${RESET_KEY})" aria-label="إعادة تعيين عرض الرسم البياني">${ICON_RESET}</button></div>
          </div>
        </div>
        <div class="cc-flyout" dir="rtl" role="menu" hidden></div>
        <div class="cc-tip" dir="rtl" role="tooltip" hidden></div>
        <div class="cc-favbar" dir="ltr" role="toolbar" aria-label="الأدوات المفضلة" hidden></div>
      </div>
      <div class="cc-bottom" role="group" aria-label="مدة العرض">${rangeButtons()}<span class="cc-clock" dir="ltr" aria-label="توقيت السعودية"></span></div>
      <p class="cc-hint" hidden></p>
      <div class="cc-dlg" hidden></div><div class="cc-dlg cc-ddlg" hidden></div>
      ${bigJumps(file).length ? `<p class="cq-source"><span class="cc-flag-note">▼ علامة على الشارت: قفزة تتجاوز 15% في جلسة واحدة، غالبًا إجراء على رأس المال.</span></p>` : ''}`;
    const box = panel.querySelector('.cc-chart'), legend = panel.querySelector('.cc-legend'), changeEl = panel.querySelector('.cc-change'), hint = panel.querySelector('.cc-hint'), fibPanel = panel.querySelector('.cc-fib-settings');
    const searchBtn = panel.querySelector('[data-search]'), searchPop = panel.querySelector('.cc-search-pop'), searchInput = searchPop.querySelector('input'), searchList = searchPop.querySelector('ul');
    const body = panel.querySelector('.cc-body'), sideBar = panel.querySelector('.cc-side'), flyout = panel.querySelector('.cc-flyout'), tip = panel.querySelector('.cc-tip');
    renderFavBar();
    const resolution = panel.querySelector('.cc-resolution'), status = panel.querySelector('.cc-status');
    const count = panel.querySelector('.cc-count');
    let message = '', cursor = null;
    // ساعة بتوقيت السعودية في الشريط السفلي كما في TradingView (UTC+3)
    const clock = panel.querySelector('.cc-clock');
    if (clock) {
      const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
      const tick = () => { if (!clock.isConnected || disposed) return clearInterval(heartbeat);
        updateStatus();
        clock.textContent = `UTC+3  ${fmt.format(new Date())}`; };
      heartbeat = setInterval(tick, 1000);
    }
    const ilegend = panel.querySelector('.cc-ilegend'), stage = panel.querySelector('.cc-stage'), dlg = panel.querySelector('.cc-dlg');
    let chart = null, LWC = null, colors = null, data = [], main = null, calc = {}, drawn = [], preview = null, markerApi = null, PF = window.Portfolio || null;
    // المؤشرات على الشارت: المؤشر المحدد، ولوحة كل مؤشر، وخطوطه (لتحديده بالضغط عليه)
    let selInd = null, paneIds = [null], indLines = [], selPrims = [];
    // تحرير الرسوم: الرسمة المحددة، والسحب الجاري، ونقطة المغناطيس تحت المؤشر قبل الضغطة الأولى
    let selected = -1, drag = null, hover = null;

    // سلسلة مستقلة حتى تقبل سلسلة السعر تحديث آخر شمعة ثم وصول شمعة جديدة.
    let calendar = null, slots = [], extendFrame = 0;
    function fillCalendar(count) {
      slots = futurePeriods(data.at(-1).time, state.interval, count);
      calendar.setData(slots);
    }
    function visibleChange() {
      const range = chart?.timeScale().getVisibleLogicalRange();
      if (!range) return;
      // مدد التقويم على دفعات عند السحب أو التصغير، وخارج دورة رسم المكتبة.
      const ahead = Math.ceil(range.to) - lastIndex();
      const limit = MONTH_SPAN[state.interval] ? 4096 : 32768;
      if (ahead > slots.length - 32 && !extendFrame && slots.length < limit) {
        extendFrame = requestAnimationFrame(() => {
          extendFrame = 0;
          if (!disposed && chart) fillCalendar(Math.min(limit, Math.max(slots.length * 2, ahead + 256)));
        });
      }
      const inView = data.slice(Math.max(0, Math.ceil(range.from)), Math.min(data.length, Math.floor(range.to) + 1));
      if (inView.length < 2) { changeEl.textContent = ''; return; }
      const ch = (inView.at(-1).close / inView[0].close - 1) * 100, dir = ch > 0 ? 'up' : ch < 0 ? 'down' : 'flat';
      changeEl.innerHTML = `<span class="cq-${dir}"><bdi>${ch > 0 ? '+' : ''}${f2.format(ch)}%</bdi></span> من <bdi>${dot(inView[0].time)}</bdi> إلى <bdi>${dot(inView.at(-1).end ?? inView.at(-1).time)}</bdi>`;
    }
    function showLegend(time) {
      if (time != null && time > data.at(-1).time) {
        showIndValues(-1);
        legend.innerHTML = '<b>\u2067فترة مستقبلية · \u2066' + dot(time) + '\u2069\u2069</b>';
        return;
      }
      const i = time == null ? data.length - 1 : data.findIndex(b => b.time === time);
      const b = data[i]; if (!b) return;
      const prev = data[i - 1], ch = prev ? (b.close / prev.close - 1) * 100 : null, dir = ch > 0 ? 'up' : ch < 0 ? 'down' : 'flat';
      const when = intra() ? (feed.hm(b.time)==='15:00' && !b.volume ? 'سعر الختام ' : '') + dot(b.time) : LONG.some(([id]) => id === state.interval)
        ? longDate(b.time) + ' – ' + longDate(b.end) : state.interval === 'd' ? longDate(b.time) : state.interval === 'w' ? `أسبوع ${longDate(b.time)} – ${longDate(b.end)}` : `${MONTHS[Number(b.time.slice(5, 7)) - 1]} ${b.time.slice(0, 4)}`;
      const cell = (k, v) => `<span>${k} <bdi>${v}</bdi></span>`;
      showIndValues(i);
      // جلسة لم تصل شمعتها من المصدر: الإغلاق رسمي، والافتتاح والأعلى والأدنى والحجم تقديرية
      const estNote = state.interval === 'd' && estimated.has(b.time) ? '<span class="cc-est">تقديرية</span>' : '';
      // التوزيع المستحق في هذه الجلسة يظهر في السطر نفسه (العلامة على الشارت حرف D فقط كما في TradingView)
      const paid = state.interval === 'd' ? dividends.find(([d]) => d === b.time || (d > (data[i - 1]?.time ?? '') && d <= b.time)) : null;
      const divNote = paid ? `<span class="cc-est">توزيع ${f2.format(paid[1])} ريال</span>` : '';
      legend.innerHTML = `<b>${when}</b>${estNote}${divNote}${cell('افتتاح', f2.format(b.open))}${cell('أعلى', f2.format(b.high))}${cell('أدنى', f2.format(b.low))}${cell('إغلاق', f2.format(b.close))}${ch == null ? '' : `<span class="cq-${dir}"><bdi>${ch > 0 ? '+' : ''}${f2.format(ch)}%</bdi></span>`}`;
    }

    /* ---------- سطر حالة كل مؤشر على الشارت، كما في TradingView: الاسم والمدخلات والقيم، وأزرار الإخفاء والإعدادات والحذف ---------- */
    const plotColor = (id, key) => indCfg[id].plots[key].color ?? (id === 'vol' ? colors[key] : colors.muted);
    const shownInd = id => state.ind.has(id) && indCfg[id].vis[state.interval] !== false;
    function renderIndRows() {
      const ids = INDICATORS.map(x => x.id).filter(shownInd);
      const groups = [['vol', 'sma20', 'sma50', 'sma200', 'ema20', 'bb'].filter(id => ids.includes(id)), ...paneIds.slice(1).map(id => [id])];
      const row = id => {
        const s = indCfg[id], params = s.statusInputs ? indParams(id).join(' ') : '';
        return `<div class="cc-irow${s.hidden ? ' cc-off' : ''}${selInd === id ? ' cc-sel' : ''}" data-irow="${id}">
          <button type="button" class="cc-iname" data-ipick="${id}" title="${esc(indTitle(id))}">${IND_NAME[id]}${params ? ` <span>${esc(params)}</span>` : ''}</button>
          <span class="cc-ivals"></span>
          <span class="cc-ibtns">
            <button type="button" data-ieye="${id}" title="${s.hidden ? 'إظهار' : 'إخفاء'}" aria-label="${s.hidden ? 'إظهار' : 'إخفاء'} ${esc(indTitle(id))}">${s.hidden ? ICONS.eyeOff : ICONS.eye}</button>
            <button type="button" data-iset="${id}" title="الإعدادات" aria-label="إعدادات ${esc(indTitle(id))}">${ICONS.gear}</button>
            <button type="button" data-idel="${id}" title="حذف" aria-label="حذف ${esc(indTitle(id))}">${ICONS.trash}</button>
          </span>
        </div>`;
      };
      ilegend.innerHTML = groups.map((list, pane) => list.length ? `<div class="cc-igroup" data-pane="${pane}">${list.map(row).join('')}</div>` : '').join('');
      rowsKey = '';
      positionIndRows();
    }
    // كل مجموعة أعلى لوحتها: لوحة السعر، ثم لوحة كل مؤشر
    let rowsKey = '';
    function positionIndRows() {
      if (!chart) return;
      // يُستدعى مع كل رسم للشارت، فلا يعيد الحساب إلا إن تغيرت أحجام اللوحات
      const key = `${chart.panes().map(p => p.getHeight()).join(',')}|${ilegend.childElementCount}`;
      if (key === rowsKey) return;
      rowsKey = key;
      const top0 = stage.getBoundingClientRect().top;
      let fallback = 0;
      chart.panes().forEach((p, i) => {
        const el = p.getHTMLElement?.(), top = el ? el.getBoundingClientRect().top - top0 : fallback;
        fallback += p.getHeight() + 1;
        const g = ilegend.querySelector(`[data-pane="${i}"]`);
        if (g) g.style.top = `${Math.round(top) + 4}px`;
      });
    }
    function showIndValues(i) {
      const b = data[i];
      for (const r of ilegend.querySelectorAll('[data-irow]')) {
        const id = r.dataset.irow, s = indCfg[id], out = r.querySelector('.cc-ivals');
        if (!s.statusValues || s.hidden || !b) { out.innerHTML = ''; continue; }
        const val = (v, color) => v == null ? '' : `<bdi style="color:${color}">${s.precision == null ? f2.format(v) : v.toFixed(s.precision)}</bdi>`;
        const v = calc[id]?.[i];
        if (id === 'vol') out.innerHTML = `<bdi style="color:${plotColor('vol', b.close >= b.open ? 'up' : 'down')}">${big.format(b.volume)}</bdi>`;
        else if (id === 'bb') out.innerHTML = v ? `${val(v.mid, plotColor(id, 'basis'))}${val(v.up, plotColor(id, 'upper'))}${val(v.low, plotColor(id, 'lower'))}` : '';
        else if (id === 'macd') {
          const prev = calc.macd[i - 1]?.hist, hist = v?.hist;
          out.innerHTML = v ? `${hist == null ? '' : val(hist, s.plots.hist.colors[histColorIndex(hist, prev)])}${val(v.macd, plotColor(id, 'macd'))}${val(v.signal, plotColor(id, 'signal'))}` : '';
        } else if (id === 'rsi') out.innerHTML = `${s.plots.rsi.on ? val(v, plotColor(id, 'rsi')) : ''}${s.plots.ma.on ? val(calc.rsiMa?.[i], plotColor(id, 'ma')) : ''}`;
        else out.innerHTML = val(v, plotColor(id, 'ma'));
      }
    }
    function selectInd(id) {
      selInd = id;
      ilegend.querySelectorAll('[data-irow]').forEach(r => r.classList.toggle('cc-sel', r.dataset.irow === id));
      for (const p of selPrims) p.request?.();
      if (id && selected >= 0) select(-1);
    }
    function removeInd(id) {
      state.ind.delete(id);
      if (selInd === id) selInd = null;
      panel.querySelectorAll(`[data-ind="${id}"]`).forEach(x => x.setAttribute('aria-pressed', 'false'));
      saveSettings(); build(true);
    }
    // أي مؤشر تحت الضغطة: لوحة المؤشر كلها له، وفي لوحة السعر الخط القريب من المؤشر (6px)
    function indAt(x, y) {
      if (!chart) return null;
      const panes = chart.panes();
      let top = 0, pane = -1;
      for (let i = 0; i < panes.length; i++) { const h = panes[i].getHeight(); if (y >= top && y < top + h) { pane = i; break; } top += h + 1; }
      if (pane > 0) return paneIds[pane] ?? null;
      if (pane < 0) return null;
      const logical = Math.round(chart.timeScale().coordinateToLogical(x) ?? -1);
      for (const { id, series, values } of indLines) {
        const v = values[logical]; if (v == null) continue;
        const py = series.priceToCoordinate(v);
        if (py != null && Math.abs(py - y) <= 6) return id;
      }
      return null;
    }
    // دوائر على خطوط المؤشر المحدد كما في TradingView
    function selectionMarks(id, values, color) {
      const p = {
        series: null, request: null,
        attached({ requestUpdate }) { this.request = requestUpdate; }, detached() { this.request = null; }, updateAllViews() {},
        paneViews() {
          return [{ zOrder: () => 'top', renderer: () => ({ draw: target => target.useMediaCoordinateSpace(({ context }) => {
            if (selInd !== id || !chart || !p.series) return;
            const ts = chart.timeScale(), r = ts.getVisibleLogicalRange(); if (!r) return;
            const from = Math.max(0, Math.ceil(r.from)), to = Math.min(values.length - 1, Math.floor(r.to)), step = Math.max(1, Math.round((to - from) / 7));
            for (let i = to; i >= from; i -= step) {
              const v = values[i]; if (v == null) continue;
              const x = ts.logicalToCoordinate(i), y = p.series.priceToCoordinate(v); if (x == null || y == null) continue;
              context.beginPath(); context.arc(x, y, 4, 0, Math.PI * 2); context.fillStyle = colors.bg; context.fill(); context.lineWidth = 1.5; context.strokeStyle = color; context.stroke();
            }
          }) }) }];
        }
      };
      selPrims.push(p);
      return p;
    }
    ilegend.addEventListener('click', event => {
      const b = event.target.closest('[data-ipick],[data-ieye],[data-iset],[data-idel]'); if (!b || !chart) return;
      if (b.dataset.ipick) { selectInd(selInd === b.dataset.ipick ? null : b.dataset.ipick); return; }
      if (b.dataset.ieye) { const s = indCfg[b.dataset.ieye]; s.hidden = !s.hidden; saveInd(); build(true); return; }
      if (b.dataset.iset) { openIndSettings(b.dataset.iset); return; }
      if (b.dataset.idel) removeInd(b.dataset.idel);
    });

    /* ---------- نافذة إعدادات المؤشر: مدخلات، نمط، الظهور ---------- */
    let dlgState = null, dlgFrame = 0;
    const toHex = color => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = '#000000'; c.fillStyle = color; return /^#[0-9a-f]{6}$/i.test(c.fillStyle) ? c.fillStyle : '#888888'; };
    const PLOT_LABELS = { ma: 'المتوسط', basis: 'الأساس', upper: 'الحد العلوي', lower: 'الحد السفلي', up: 'شمعة صاعدة', down: 'شمعة هابطة', rsi: 'RSI', hist: 'المدرج التكراري', macd: 'الماكد', signal: 'خط الإشارة', zero: 'خط الصفر' };
    const HIST_LABELS = ['فوق الصفر ويزيد', 'فوق الصفر ويتراجع', 'تحت الصفر ويرتفع', 'تحت الصفر ويهبط'];
    const INPUT_FIELDS = {
      ma: [['length', 'الطول', 'int'], ['source', 'المصدر', SOURCES]],
      bb: [['length', 'الطول', 'int'], ['source', 'المصدر', SOURCES], ['mult', 'الانحراف المعياري', 'num']],
      rsi: [['length', 'طول RSI', 'int'], ['source', 'المصدر', SOURCES], 'المتوسط المبني على RSI', ['maType', 'النوع', MA_TYPES], ['maLength', 'الطول', 'int']],
      macd: [['source', 'المصدر', SOURCES], ['fast', 'طول الخط السريع', 'int'], ['slow', 'طول الخط البطيء', 'int'], ['signal', 'طول خط الإشارة', 'int'], ['osc', 'نوع متوسط المذبذب', [['EMA', 'EMA'], ['SMA', 'SMA']]], ['sig', 'نوع متوسط الإشارة', [['EMA', 'EMA'], ['SMA', 'SMA']]]],
      vol: []
    };
    const fieldsOf = id => INPUT_FIELDS[id] ?? INPUT_FIELDS.ma;
    // أسماء خطوط RSI في تبويب النمط كما في TradingView
    const RSI_LABELS = { rsi: 'مؤشر القوة النسبية', ma: 'المتوسط المبني على RSI', upper: 'الحد العلوي', middle: 'الحد الأوسط', lower: 'الحد السفلي', bg: 'تعبئة خلفية RSI', ob: 'تعبئة تدرج التشبع الشرائي', os: 'تعبئة تدرج التشبع البيعي' };
    const rgba = (color, alpha = 100) => { const h = toHex(color); return `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${alpha / 100})`; };
    function renderIndSettings() {
      const { id, tab } = dlgState, s = indCfg[id];
      const check = (attr, on, label) => `<label class="cc-dlg-check"><input type="checkbox" ${attr}${on ? ' checked' : ''}><span>${label}</span></label>`;
      const color = (attr, value) => `<input type="color" ${attr} value="${toHex(value)}" aria-label="اللون">`;
      const widthSel = key => `<select data-dw="${key}" aria-label="السماكة">${[1, 1.5, 2, 3, 4].map(w => `<option value="${w}"${s.plots[key].width === w ? ' selected' : ''}>${w}px</option>`).join('')}</select>`;
      // قيم الإخراج كما في TradingView: الدقة (عدد الخانات العشرية)، والملصقات على المقياس، والقيم في سطر الحالة
      const outputOpts = () => `<h4>قيم الإخراج</h4><label class="cc-dlg-row"><span>الدقة</span><select data-dprec aria-label="الدقة"><option value=""${s.precision == null ? ' selected' : ''}>افتراضي</option>${PRECISIONS.map(n => `<option value="${n}"${s.precision === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`
        + `${check('data-dopt="scaleLabels"', s.scaleLabels, 'الملصقات على مقياس السعر')}${check('data-dopt="statusValues"', s.statusValues, 'القيم في سطر الحالة')}`
        + `<h4>قيم الإدخال</h4>${check('data-dopt="statusInputs"', s.statusInputs, 'المدخلات في سطر الحالة')}`;
      let content = '';
      if (tab === 'inputs') {
        const fields = fieldsOf(id);
        content = fields.length ? fields.map(f => typeof f === 'string' ? `<h4>${f}</h4>` : f).map(f => typeof f === 'string' ? f : (([key, label, kind]) => `<label class="cc-dlg-row"><span>${label}</span>${Array.isArray(kind)
          ? `<select data-din="${key}">${kind.map(([v, t]) => `<option value="${v}"${s.inputs[key] === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`
          : `<input type="number" data-din="${key}" value="${s.inputs[key]}" ${kind === 'int' ? 'min="1" max="1000" step="1"' : key === 'mult' ? 'min="0.1" max="10" step="0.1"' : 'min="0" max="100" step="1"'} dir="ltr">`}</label>`)(f)).join('')
          : '<p class="cc-dlg-note">لا توجد مدخلات لهذا المؤشر.</p>';
      } else if (tab === 'style' && id === 'rsi') {
        // مربع لون بالعتامة كما في TradingView: الشفاف يظهر مربعات، والشريط تحته للعتامة
        const sw = (attr, hex, alpha) => `<span class="cc-sw"><label class="cc-sw-box" style="--c:${rgba(hex, alpha)}" title="اللون"><input type="color" ${attr} value="${toHex(hex)}" aria-label="اللون"></label><input type="range" ${attr.replace('data-dc=', 'data-da=').replace('data-dfc=', 'data-dfa=')} min="0" max="100" step="5" value="${alpha}" aria-label="العتامة" title="العتامة ${alpha}%"></span>`;
        const typeSel = key => `<select data-dtype="${key}" aria-label="نوع الرسم" title="نوع الرسم">${PLOT_TYPES.map(([v, t]) => `<option value="${v}"${s.plots[key].type === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
        const lineSel = key => `<select data-dline="${key}" aria-label="نمط الخط" title="نمط الخط">${LINE_OPTIONS.map(([v, t]) => `<option value="${v}"${s.plots[key].line === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
        const band = key => `<div class="cc-dlg-plot">${check(`data-don="${key}"`, s.plots[key].on, RSI_LABELS[key])}<input type="number" data-din="${key}" value="${s.inputs[key]}" min="0" max="100" step="1" dir="ltr" aria-label="القيمة">${sw(`data-dc="${key}"`, plotColor(id, key), s.plots[key].alpha)}${widthSel(key)}${lineSel(key)}</div>`;
        const fill = key => `<div class="cc-dlg-plot cc-dlg-fill">${check(`data-don="${key}"`, s.plots[key].on, RSI_LABELS[key])}${s.plots[key].colors.map((c, k) => sw(`data-dfc="${key}:${k}"`, c, s.plots[key].alphas[k])).join('')}</div>`;
        content = ['rsi', 'ma'].map(key => `<div class="cc-dlg-plot">${check(`data-don="${key}"`, s.plots[key].on, RSI_LABELS[key])}${color(`data-dc="${key}"`, plotColor(id, key))}${widthSel(key)}${typeSel(key)}</div>`).join('')
          + ['upper', 'middle', 'lower'].map(band).join('') + ['bg', 'ob', 'os'].map(fill).join('') + outputOpts();
      } else if (tab === 'style') {
        content = Object.entries(s.plots).map(([key, p]) => key === 'hist'
          ? `<div class="cc-dlg-plot">${check(`data-don="hist"`, p.on, PLOT_LABELS.hist)}</div>${p.colors.map((c, k) => `<div class="cc-dlg-plot cc-dlg-sub"><span>لون ${k} <small>${HIST_LABELS[k]}</small></span>${color(`data-dhc="${k}"`, c)}</div>`).join('')}`
          : `<div class="cc-dlg-plot">${check(`data-don="${key}"`, p.on, PLOT_LABELS[key])}${color(`data-dc="${key}"`, plotColor(id, key))}${id === 'vol' ? '' : widthSel(key)}</div>`).join('')
          + outputOpts();
      } else {
        content = `<p class="cc-dlg-note">يظهر المؤشر على فترات الشموع المحددة فقط.</p>${INTERVALS.map(([k]) => check(`data-dvis="${k}"`, s.vis[k] !== false, INTERVALS.find(([id]) => id === k)[1])).join('')}`;
      }
      const tabBtn = (k, t) => `<button type="button" role="tab" data-dtab="${k}" aria-selected="${tab === k}">${t}</button>`;
      dlg.innerHTML = `<div class="cc-dlg-box" role="dialog" aria-modal="true" aria-label="إعدادات ${esc(indTitle(id))}" dir="rtl">
        <div class="cc-dlg-head"><b>${IND_NAME[id]}</b><small>${esc(indTitle(id))}</small><button type="button" data-dclose aria-label="إغلاق">✕</button></div>
        <div class="cc-dlg-tabs" role="tablist">${tabBtn('inputs', 'مدخلات')}${tabBtn('style', 'نمط')}${tabBtn('vis', 'الظهور')}</div>
        <div class="cc-dlg-body">${content}</div>
        <div class="cc-dlg-foot"><button type="button" data-dreset>الإعدادات الافتراضية</button><button type="button" data-dcancel>إلغاء</button><button type="button" data-dok class="cc-dlg-ok">موافق</button></div>
      </div>`;
    }
    function openIndSettings(id) {
      closeFlyout();
      dlgState = { id, tab: 'inputs', backup: structuredClone(indCfg[id]) };
      renderIndSettings(); dlg.hidden = false;
      dlg.querySelector('[data-dtab="inputs"]')?.focus();
    }
    function closeIndSettings(keep) {
      if (!dlgState) return;
      cancelAnimationFrame(dlgFrame);
      if (keep) saveInd(); else indCfg[dlgState.id] = dlgState.backup;
      build(true);
      dlgState = null; dlg.hidden = true; dlg.innerHTML = '';
    }
    // معاينة فورية: يُعاد رسم الشارت مع كل تعديل، ويُحفظ عند «موافق» فقط
    const previewInd = () => { cancelAnimationFrame(dlgFrame); dlgFrame = requestAnimationFrame(() => build(true)); };
    dlg.addEventListener('input', event => {
      if (!dlgState) return;
      const t = event.target, s = indCfg[dlgState.id];
      if (t.dataset.din) {
        const key = t.dataset.din, kind = fieldsOf(dlgState.id).find(f => Array.isArray(f) && f[0] === key)?.[2];
        if (Array.isArray(kind)) s.inputs[key] = t.value;
        else { const v = kind === 'int' ? Math.round(Number(t.value)) : Number(t.value); if (!Number.isFinite(v) || t.value === '' || v < Number(t.min) || v > Number(t.max)) return; s.inputs[key] = v; }
      } else if (t.dataset.don) s.plots[t.dataset.don].on = t.checked;
      else if (t.dataset.dc) s.plots[t.dataset.dc].color = t.value;
      else if (t.dataset.dhc) s.plots.hist.colors[Number(t.dataset.dhc)] = t.value;
      else if (t.dataset.dw) s.plots[t.dataset.dw].width = Number(t.value);
      else if (t.dataset.dline) s.plots[t.dataset.dline].line = t.value;
      else if (t.dataset.dtype) s.plots[t.dataset.dtype].type = t.value;
      else if (t.dataset.da) s.plots[t.dataset.da].alpha = Number(t.value);
      else if (t.dataset.dfc || t.dataset.dfa) { const [key, k] = (t.dataset.dfc || t.dataset.dfa).split(':'); s.plots[key][t.dataset.dfc ? 'colors' : 'alphas'][Number(k)] = t.dataset.dfc ? t.value : Number(t.value); }
      else if ('dprec' in t.dataset) s.precision = t.value === '' ? null : Number(t.value);
      else if (t.dataset.dopt) s[t.dataset.dopt] = t.checked;
      else if (t.dataset.dvis) s.vis[t.dataset.dvis] = t.checked;
      else return;
      const box = t.closest('.cc-sw');
      if (box) { const [c, a] = box.querySelectorAll('input'); box.querySelector('.cc-sw-box').style.setProperty('--c', rgba(c.value, Number(a.value))); a.title = `العتامة ${a.value}%`; }
      previewInd();
    });
    dlg.addEventListener('click', event => {
      if (!dlgState) return;
      if (event.target === dlg || event.target.closest('[data-dclose],[data-dcancel]')) { closeIndSettings(false); return; }
      if (event.target.closest('[data-dok]')) { closeIndSettings(true); return; }
      const tab = event.target.closest('[data-dtab]');
      if (tab) { dlgState.tab = tab.dataset.dtab; renderIndSettings(); dlg.querySelector(`[data-dtab="${dlgState.tab}"]`)?.focus(); return; }
      if (event.target.closest('[data-dreset]')) { indCfg[dlgState.id] = structuredClone(IND_DEFAULT[dlgState.id]); renderIndSettings(); previewInd(); }
    });
    dlg.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeIndSettings(false); }
      else if (event.key === 'Enter' && event.target.tagName === 'INPUT' && event.target.type === 'number') { event.preventDefault(); closeIndSettings(true); }
    });

    // الرسوم محفوظة بالسعر والتاريخ، فتظهر في اليومي والأسبوعي والشهري (على أقرب شمعة)
    const barIndex = iso => { let k = 0; for (let i = 0; i < data.length && data[i].time <= iso; i++) k = i; return k; };
    const lastIndex = () => data.length - 1;
    const logicalOf = anchor => {
      const iso = intra() ? (typeof anchor === 'number' ? anchor : feed.start(anchor)) : feed.day(anchor);
      return iso > data[lastIndex()].time ? lastIndex() + periodsBetween(data[lastIndex()].time, iso, state.interval) : barIndex(iso);
    };
    function timeAt(index) {
      if (index <= lastIndex()) return data[Math.max(0, index)].time;
      return slots[index - data.length]?.time ?? addPeriods(data.at(-1).time, index - lastIndex(), state.interval);
    }
    // نمط كل رسم: الافتراضي لنوعه، مع ما خصّصه المستخدم له
    const styleOf = d => ({ ...(DRAW_DEFAULT[d.type] || {}), ...(d.style || {}) });
    // لون الرسم؛ نطاق السعر أزرق للصعود وأحمر للهبوط إن لم يُخصَّص، وفيبوناتشي لونه من إعداداتها
    // الرسم يظهر ما لم يُخفَ، أو أُخفي على فاصل الشمعة الحالي (يومي/أسبوعي/شهري) من قائمة «الوضوح على الفواصل الزمنية»
    const shown = d => !d.hidden && !d.hideOn?.includes(state.interval);
    // القناة المتوازية: الخط الثاني يوازي الأول ويبعد عنه بفرق سعر ثابت off عند الطرفين
    const chanPts = (d, A, B) => { const off = d.off ?? 0, y1 = main.priceToCoordinate(d.a.price + off), y2 = main.priceToCoordinate(d.b.price + off); return y1 == null || y2 == null ? null : [{ x: A.x, y: y1 }, { x: B.x, y: y2 }]; };
    const chanOffsetAt = (a, b, point) => { const la = logicalOf(a.time), lb = logicalOf(b.time), t = lb === la ? 0 : (point.logical - la) / (lb - la); return point.price - (a.price + (b.price - a.price) * t); };
    const colorOf = d => styleOf(d).color ?? (d.type === 'range' ? (d.b.price >= d.a.price ? TV_BLUE : '#f23645') : colors.ink);
    const textFont = s => `${s.size ?? 14}px ${getComputedStyle(document.body).fontFamily}`;
    const measureCtx = document.createElement('canvas').getContext('2d');
    // مستطيل النص كما يُرسم، من أعلى يسار نقطته
    function textBox(d, A) {
      const s = styleOf(d);
      measureCtx.font = textFont(s);
      return { x: A.x, y: A.y, w: measureCtx.measureText(d.text || ' ').width, h: (s.size ?? 14) * 1.3 };
    }
    // الخط الأفقي يمتد بعرض الشارت كما في TradingView، ويُرسم كخط سعر على المحور؛ الشعاع الأفقي يُرسم على اللوحة من نقطته
    function paintDrawings() {
      for (const d of drawn) d.remove();
      drawn = [];
      if (!state.hidden) for (const d of drawings) {
        if (!shown(d) || (d.type !== 'hline' && d.type !== 'hray')) continue;
        const s = styleOf(d), isH = d.type === 'hline';
        const line = main.createPriceLine({ price: isH ? d.price : d.a.price, color: colorOf(d), lineWidth: Math.round(s.width) || 1, lineStyle: LWC.LineStyle[{ dotted: 'Dotted', dashed: 'Dashed' }[s.line] || 'Solid'], lineVisible: isH, axisLabelVisible: true, title: '' });
        drawn.push({ remove: () => main.removePriceLine(line) });
      }
      // المحور يتسع للمستويات المرجعية (وإلا خرجت الأهداف خارج النطاق المرئي)
      const lvPrices = levels.flatMap(lv => lv.zone ? [lv.zone.low, lv.zone.high] : [lv.price]).filter(p => p > 0);
      if (lvPrices.length) main.applyOptions({ autoscaleInfoProvider: base => { const r = base(); if (!r) return r; return { ...r, priceRange: { minValue: Math.min(r.priceRange.minValue, ...lvPrices), maxValue: Math.max(r.priceRange.maxValue, ...lvPrices) } }; } });
      for (const lv of levels) {
        if (lv.zone || !(lv.price > 0)) continue; // مناطق الدعم/المقاومة تُرسم نطاقاً مظللاً على اللوحة (drawShapes)، لا خطّين
        const line = main.createPriceLine({ price: lv.price, color: lv.color || colors.gold, lineWidth: 1, lineStyle: LWC.LineStyle.Dashed, lineVisible: true, axisLabelVisible: true, title: lv.title || '' });
        drawn.push({ remove: () => main.removePriceLine(line) });
      }
      overlay.redraw();
      syncFtb();
      positionFtb();
    }
    const xy = p => { const x = chart.timeScale().logicalToCoordinate(p.logical ?? logicalOf(p.time)), y = main.priceToCoordinate(p.price); return x == null || y == null ? null : { x, y }; };
    const paneH = () => chart.panes()[0].getHeight();
    // طرفا الخط بعد التمديد: يُمدّ إلى ما بعد حدود اللوحة، فيقصّه الرسم عند الحدّ
    function ends(A, B, left, right) {
      const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy);
      if (!len || (!left && !right)) return [A, B];
      const k = 2 * Math.max(chart.timeScale().width(), paneH()) / len;
      return [left ? { x: A.x - dx * k, y: A.y - dy * k } : A, right ? { x: B.x + dx * k, y: B.y + dy * k } : B];
    }
    function drawShapes(ctx) {
      const ts = chart.timeScale(), W = ts.width(), H = paneH();
      const font12 = `600 12px ${getComputedStyle(document.body).fontFamily}`;
      const handle = (pt, color) => { ctx.beginPath(); ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = color; ctx.stroke(); };
      const dotAt = (pt, color) => { ctx.beginPath(); ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); };
      const segment = (a, b, color, width, dash = []) => { ctx.beginPath(); ctx.setLineDash(dash); ctx.lineWidth = width; ctx.strokeStyle = color; ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]); };
      // رأس السهم عند النقطة الثانية
      const headAt = (from, to, color, width) => { const a = Math.atan2(to.y - from.y, to.x - from.x), s = 6 + width * 3; ctx.beginPath(); ctx.fillStyle = color; ctx.moveTo(to.x, to.y); ctx.lineTo(to.x - s * Math.cos(a - 0.45), to.y - s * Math.sin(a - 0.45)); ctx.lineTo(to.x - s * Math.cos(a + 0.45), to.y - s * Math.sin(a + 0.45)); ctx.closePath(); ctx.fill(); };
      const drawOne = d => {
        const s = styleOf(d), color = colorOf(d), dash = dashFor(s.line, s.width);
        ctx.font = font12; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        if (d.type === 'hline') return; // يُرسم على المحور في paintDrawings
        if (d.type === 'hray') { const A = xy(d.a); if (A && A.x < W) { segment(A, { x: W, y: A.y }, color, s.width, dash); dotAt(A, color); } return; }
        if (d.type === 'vline') { const x = ts.logicalToCoordinate(logicalOf(d.a.time)); if (x != null) segment({ x, y: 0 }, { x, y: H }, color, s.width, dash); return; }
        if (d.type === 'text') {
          const A = xy(d.a); if (!A) return;
          ctx.font = textFont(s); ctx.textBaseline = 'top'; ctx.fillStyle = color;
          ctx.fillText(d.text || '', A.x, A.y);
          return;
        }
        const A = xy(d.a), B = d.b ? xy(d.b) : null;
        if (!A || !B) return;
        if (d.type === 'channel') {
          const pts = chanPts(d, A, B); if (!pts) return;
          const [P, Q] = ends(A, B, !!s.extL, !!s.extR), [P2, Q2] = ends(pts[0], pts[1], !!s.extL, !!s.extR);
          if (s.fill !== false) { ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(Q.x, Q.y); ctx.lineTo(Q2.x, Q2.y); ctx.lineTo(P2.x, P2.y); ctx.closePath(); ctx.fillStyle = color + '1a'; ctx.fill(); }
          segment(P, Q, color, s.width, dash); segment(P2, Q2, color, s.width, dash);
          if (s.mid !== false) segment({ x: (P.x + P2.x) / 2, y: (P.y + P2.y) / 2 }, { x: (Q.x + Q2.x) / 2, y: (Q.y + Q2.y) / 2 }, color, 1, [6, 4]);
          return;
        }
        if (d.type === 'trend' || d.type === 'ray' || d.type === 'ext') { const [P, Q] = ends(A, B, !!s.extL, !!s.extR); segment(P, Q, color, s.width, dash); return; }
        if (d.type === 'arrow') { segment(A, B, color, s.width, dash); headAt(A, B, color, s.width); return; }
        if (d.type === 'rect') {
          const x = Math.min(A.x, B.x), y = Math.min(A.y, B.y), w = Math.abs(B.x - A.x), h = Math.abs(B.y - A.y);
          if (s.fill) { ctx.fillStyle = color + '26'; ctx.fillRect(x, y, w, h); }
          ctx.beginPath(); ctx.setLineDash(dash); ctx.lineWidth = s.width; ctx.strokeStyle = color; ctx.strokeRect(x, y, w, h); ctx.setLineDash([]);
          return;
        }
        if (d.type === 'range') {
          // نطاق السعر: مستطيل بين السعرين، وسهم من الأول إلى الثاني، والفرق ونسبته
          const x1 = Math.min(A.x, B.x), x2 = Math.max(A.x, B.x, x1 + 1), cx = (x1 + x2) / 2;
          ctx.fillStyle = color + '26'; ctx.fillRect(x1, Math.min(A.y, B.y), x2 - x1, Math.abs(B.y - A.y));
          segment({ x: x1, y: A.y }, { x: x2, y: A.y }, color, 1);
          segment({ x: x1, y: B.y }, { x: x2, y: B.y }, color, 1);
          segment({ x: cx, y: A.y }, { x: cx, y: B.y }, color, 1.5);
          const dir = B.y < A.y ? -1 : 1;
          if (Math.abs(B.y - A.y) > 8) { ctx.beginPath(); ctx.moveTo(cx, B.y); ctx.lineTo(cx - 5, B.y - dir * 7); ctx.lineTo(cx + 5, B.y - dir * 7); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); }
          const label = rangeLabel(d.a.price, d.b.price), w = ctx.measureText(label).width + 14, h = 20;
          const ly = dir < 0 ? B.y - h - 6 : B.y + 6;
          ctx.fillStyle = color; ctx.fillRect(cx - w / 2, ly, w, h);
          ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.fillText(label, cx, ly + h - 4);
          return;
        }
        // فيبوناتشي: المستويات بين نقطتي الموجة (أو ممتدة حسب الإعداد)، والعناوين على يمينها فوق الخط كما في TradingView
        const paneWidth = W;
        const x1 = ['left', 'both'].includes(fib.extend) ? 0 : Math.min(A.x, B.x);
        const x2 = ['right', 'both'].includes(fib.extend) ? paneWidth : Math.max(A.x, B.x);
        const levels = fibLevels(d.a.price, d.b.price, fib).map(level => ({ ...level, y: main.priceToCoordinate(level.price) })).filter(level => level.y != null);
        if (fib.background) for (let i = 1; i < levels.length; i++) { ctx.fillStyle = levels[i].color + '22'; ctx.fillRect(x1, Math.min(levels[i - 1].y, levels[i].y), Math.max(x2 - x1, 1), Math.abs(levels[i].y - levels[i - 1].y)); }
        for (const level of levels) {
          segment({ x: x1, y: level.y }, { x: x2, y: level.y }, level.color, 1);
          const name = fib.showLevels ? (fib.levelsAs === 'values' ? String(level.ratio) : `${(level.ratio * 100).toFixed(2)}%`) : '';
          const text = [name, fib.prices ? `(${f2.format(level.price)})` : ''].filter(Boolean).join(' ');
          if (!text) continue;
          ctx.fillStyle = level.color;
          // يمين نهاية المستوى (أو يساره) وفوق الخط؛ وإن امتد المستوى إلى طرف اللوحة يبقى العنوان داخلها
          let x, align;
          if (fib.labels === 'right') [x, align] = x2 >= paneWidth - 1 ? [paneWidth - 6, 'right'] : [x2 + 6, 'left'];
          else [x, align] = x1 <= 1 ? [6, 'left'] : [x1 - 6, 'right'];
          ctx.textAlign = align;
          ctx.fillText(text, x, level.y - 2);
        }
        if (fib.trend) segment(A, B, colors.muted, 1, [4, 4]);
        dotAt(A, colors.muted); dotAt(B, colors.muted);
      };
      // إطار التحديد: مقابض عند الطرفين، وللنص إطار منقط
      const drawSelection = d => {
        if (d.type === 'hline') { const y = main.priceToCoordinate(d.price); if (y != null) { handle({ x: 24, y }, colors.gold); handle({ x: W - 24, y }, colors.gold); } return; }
        if (d.type === 'vline') { const x = ts.logicalToCoordinate(logicalOf(d.a.time)); if (x != null) handle({ x, y: H / 2 }, colors.gold); return; }
        if (d.type === 'hray') { const A = xy(d.a); if (A) handle(A, colors.gold); return; }
        if (d.type === 'text') {
          const A = xy(d.a); if (!A) return;
          const bb = textBox(d, A);
          ctx.save(); ctx.setLineDash([3, 3]); ctx.lineWidth = 1; ctx.strokeStyle = colors.gold; ctx.strokeRect(bb.x - 3, bb.y - 3, bb.w + 6, bb.h + 6); ctx.restore();
          return;
        }
        const A = xy(d.a), B = d.b ? xy(d.b) : null;
        if (A && B) { handle(A, colors.gold); handle(B, colors.gold); if (d.type === 'channel') chanPts(d, A, B)?.forEach(pt => handle(pt, colors.gold)); }
      };
      // مناطق دعم/مقاومة مرجعية من الماسح: نطاق مظلل من أول لمسة حتى يمين الشارت مع عنوان واحد، فلا تتكدس الخطوط والعناوين
      for (const lv of levels) {
        const z = lv.zone; if (!z) continue;
        const y1 = main.priceToCoordinate(z.high), y2 = main.priceToCoordinate(z.low); if (y1 == null || y2 == null) continue;
        const sx = z.since ? ts.logicalToCoordinate(logicalOf(z.since)) : 0, x0 = Math.min(W, Math.max(0, sx ?? 0));
        const mid = (y1 + y2) / 2, h = Math.max(7, Math.abs(y2 - y1)), top = mid - h / 2, color = lv.color || colors.gold;
        const rgb = /^#([0-9a-f]{6})$/i.exec(color), tint = a => rgb ? `rgba(${parseInt(rgb[1].slice(0, 2), 16)},${parseInt(rgb[1].slice(2, 4), 16)},${parseInt(rgb[1].slice(4), 16)},${a})` : color;
        // مناطق الماسح محسوبة على الأسعار المعدّلة للتوزيعات (ADJ). حين يُطفأ ADJ تُرسم المنطقة درجات: في كل فترة بين استحقاقين
        // تُقسم حدودها على معامل التعديل فتبقى فوق الشموع نفسها التي بُنيت منها، لا عائمة بعيداً عنها.
        const paint = (xa, xb, yh, yl) => { const hh = Math.max(7, Math.abs(yl - yh)), tp = (yh + yl) / 2 - hh / 2; ctx.fillStyle = tint(0.16); ctx.fillRect(xa, tp, xb - xa, hh); ctx.fillStyle = tint(0.7); ctx.fillRect(xa, tp, xb - xa, 1); ctx.fillRect(xa, tp + hh - 1, xb - xa, 1); };
        if (!state.adj && dividends.length) {
          const f = dividendFactors(raw, dividends), from = Math.max(0, raw.findIndex(b => b.time >= (z.since || raw[0].time)));
          const cuts = [from]; for (let k = from + 1; k < raw.length; k++) if (f[k] !== f[k - 1]) cuts.push(k);
          cuts.forEach((k, n) => {
            const xa = n === 0 ? x0 : ts.logicalToCoordinate(logicalOf(raw[k].time)), xb = n + 1 < cuts.length ? ts.logicalToCoordinate(logicalOf(raw[cuts[n + 1]].time)) : W;
            const ya = main.priceToCoordinate(z.high / f[k]), yb = main.priceToCoordinate(z.low / f[k]);
            if (xa != null && xb != null && ya != null && yb != null) paint(Math.min(W, Math.max(0, xa)), Math.min(W, Math.max(0, xb)), ya, yb);
          });
        } else paint(x0, W, y1, y2);
        ctx.font = font12; ctx.textAlign = 'right'; ctx.textBaseline = z.side === 'resistance' ? 'bottom' : 'top';
        const label = z.title || '', ty = z.side === 'resistance' ? top - 3 : top + h + 3;
        ctx.lineWidth = 3; ctx.strokeStyle = colors.bg || '#11161d'; ctx.strokeText(label, W - 8, ty); ctx.fillStyle = color; ctx.fillText(label, W - 8, ty);
      }
      if (!state.hidden) for (const d of drawings) if (shown(d)) drawOne(d);
      if (preview) drawOne(preview);
      if (selected >= 0 && drawings[selected] && shown(drawings[selected])) drawSelection(drawings[selected]);
      // نقطة المغناطيس قبل الضغطة الأولى وأثناء الرسم: دائرة حيث ستقع النقطة فعلًا
      if (hover && (state.tool || drag)) { const h = xy(hover); if (h) handle(h, hover.snapped ? colors.gold : colors.muted); }
    }
    // طبقة رسم على الشارت (primitive): تُعاد رسمها مع كل تحريك أو تكبير
    const overlay = {
      request: null,
      redraw() { this.request?.(); },
      attached({ requestUpdate }) { this.request = requestUpdate; },
      detached() { this.request = null; },
      updateAllViews() {},
      paneViews() { return [{ zOrder: () => 'top', renderer: () => ({ draw: target => { target.useMediaCoordinateSpace(({ context }) => drawShapes(context)); queueMicrotask(() => { positionIndRows(); positionFtb(); }); } }) }]; }
    };

    // تعبئات RSI تحت الخطوط كما في TradingView: خلفية بين الحدين العلوي والسفلي،
    // وتدرج فوق الحد العلوي (من لون عند 100 إلى لون عند الحد) وتحت الحد السفلي (من لون عند الحد إلى لون عند 0)
    function rsiFills(series, values) {
      const s = indCfg.rsi, { upper, lower } = s.inputs, P = s.plots;
      const col = (key, k) => rgba(P[key].colors[k], P[key].alphas[k]);
      return {
        attached() {}, detached() {}, updateAllViews() {},
        paneViews() {
          return [{ zOrder: () => 'bottom', renderer: () => ({ draw: target => target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
            if (!chart) return;
            const yU = series.priceToCoordinate(upper), yL = series.priceToCoordinate(lower);
            if (yU == null || yL == null) return;
            const w = mediaSize.width, h = mediaSize.height;
            if (P.bg.on) { ctx.fillStyle = col('bg', 0); ctx.fillRect(0, Math.min(yU, yL), w, Math.abs(yL - yU)); }
            if (!P.ob.on && !P.os.on) return;
            const ts = chart.timeScale(), r = ts.getVisibleLogicalRange(); if (!r) return;
            const from = Math.max(0, Math.floor(r.from) - 1), to = Math.min(values.length - 1, Math.ceil(r.to) + 1);
            // منطقة بين خط RSI والحد، مقصوصة على ما فوقه (أو تحته)
            const area = (baseY, clipY, clipH, top, bottom, yTop, yBottom) => {
              ctx.save(); ctx.beginPath(); ctx.rect(0, clipY, w, clipH); ctx.clip();
              const g = ctx.createLinearGradient(0, yTop, 0, yBottom); g.addColorStop(0, top); g.addColorStop(1, bottom); ctx.fillStyle = g;
              ctx.beginPath();
              let open = false, lastX = 0;
              for (let i = from; i <= to; i++) {
                const v = values[i], x = ts.logicalToCoordinate(i), y = v == null ? null : series.priceToCoordinate(v);
                if (x == null || y == null) { if (open) { ctx.lineTo(lastX, baseY); ctx.closePath(); open = false; } continue; }
                if (!open) { ctx.moveTo(x, baseY); open = true; }
                ctx.lineTo(x, y); lastX = x;
              }
              if (open) { ctx.lineTo(lastX, baseY); ctx.closePath(); }
              ctx.fill(); ctx.restore();
            };
            const y100 = series.priceToCoordinate(100) ?? 0, y0 = series.priceToCoordinate(0) ?? h;
            if (P.ob.on) area(yU, 0, yU, col('ob', 0), col('ob', 1), y100, yU);
            if (P.os.on) area(yL, yL, h - yL, col('os', 0), col('os', 1), yL, y0);
          }) }) }];
        }
      };
    }
    // The archive is immutable. Only the independent overlay can change between official updates.
    function displayedBars() {
      const all = pendingBar ? [...raw,pendingBar] : raw;
      const daily = state.adj ? adjustDividends(all,dividends) : all;
      if (!intra()) return group(daily,state.interval);
      const list = feed.aggregate(snapshots.get(feed.base(state.interval)).bars,state.interval);
      if (!state.adj || !dividends.length) return list;
      const factors = dividendFactors(all,dividends);
      const byDate = new Map(all.map((b,i)=>[b.time,factors[i]]));
      return list.map(b => {
        const f = byDate.get(feed.day(b.time)) ?? 1;
        return {...b,open:b.open*f,high:b.high*f,low:b.low*f,close:b.close*f};
      });
    }
    function updateStatus() {
      const t = feed.now(), snapshot = snapshots.get(feed.base(state.interval));
      const date = raw.at(-1).time, official = file.officialThrough >= date;
      const quote = intra() || pendingBar;
      let label = (official ? 'إغلاق رسمي' : 'آخر جلسة') + ' ⁦' + dot(date) + '⁩';
      if (quote && snapshot) {
        const stamp = snapshot.asOf, age = Math.floor(Math.max(0,t-stamp)/60);
        const sameDay = feed.day(stamp) === feed.day(t);
        const when = (sameDay ? '' : dot(feed.day(stamp))+' ') + feed.hm(stamp);
        label = (snapshot.fallback ? 'آخر شمعة محفوظة' : 'آخر سعر') + ' ⁦' + when + '⁩';
        if (sameDay) label += ' · ' + (t-feed.start(feed.day(t)) < 19200 ? 'تأخر ' : 'منذ ') + '⁦' + age + '⁩ د';
        if (!intra()) label += ' · مؤقت';
        if (intra() && official && feed.day(stamp) === date) label += ' · الإغلاق الرسمي ⁦' + f2.format(raw.at(-1).close) + '⁩';
      }
      const text = '⁧' + (message ? message+' · ' : '') + label + '⁩';
      if (status.textContent !== text) status.textContent = text;
      status.parentElement.toggleAttribute('data-stale', !!message || !!(quote && snapshot?.fallback));
      count.title = 'بحسب مواعيد الجلسات المعتادة بتوقيت الرياض، دون العطلات الاستثنائية';
      status.title = quote ? 'بيانات متأخرة بتوقيت الرياض. التأخير محسوب من وقت آخر سعر، وقد يشمل توقف التداول. حجم الشموع داخل الجلسة لا يشمل بالضرورة صفقات مزاد الإغلاق.' : file.source;
      count.textContent = feed.countdown(state.interval,t);
    }
    function syncInterval() {
      resolution.value = BASIC.some(([id])=>id===state.interval) ? '' : state.interval;
      resolution.classList.toggle('active', !!resolution.value);
      panel.querySelectorAll('[data-interval]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.interval===state.interval)));
      panel.querySelector('.cc-head-int').textContent = INTERVALS.find(([id])=>id===state.interval)[1];
      const bottom = panel.querySelector('.cc-bottom');
      bottom.querySelectorAll('[data-crange]').forEach(b=>b.remove());
      bottom.insertAdjacentHTML('afterbegin',rangeButtons());
    }
    function switchTo(id) {
      if (state.interval !== id) {
        state.interval = id; state.range = DEFAULT_RANGE[id]; cursor = null;
        pending = pending2 = hover = preview = drag = null;
        syncInterval(); build(false);
      } else { syncInterval(); refreshSeries(); }
    }
    let desired = preferred;
    function chooseInterval(id) {
      if (!INTERVALS.some(([key])=>key === id) || disposed || !LWC) return;
      desired = id;
      message = '';
      controller?.abort(); clearTimeout(pollTimer);
      const token = ++sequence;
      if (!feed.steps[id] || snapshots.has(feed.base(id))) switchTo(id);
      else { message = 'جارٍ تحميل الفاصل'; resolution.value = id; }
      updateStatus();
      poll(token);
    }
    resolution.addEventListener('change',()=>chooseInterval(resolution.value));
    function chartIsActive() { return !disposed && box.isConnected && !document.hidden && panel.getClientRects().length > 0; }
    function schedule(token) {
      if (disposed || token !== sequence) return;
      const t = feed.now(), elapsed = t-feed.start(feed.day(t));
      const open = feed.workday(feed.day(t)) && elapsed >= 0 && elapsed < 20700;
      pollTimer = setTimeout(()=>poll(token), !chartIsActive() || open ? 15000 : 120000);
    }
    async function poll(token) {
      if (disposed || token !== sequence) return;
      if (!chartIsActive()) return schedule(token);
      const id = desired, source = feed.base(id);
      controller = new AbortController();
      try {
        const next = await feed.load(symbol,source,controller.signal);
        if (token !== sequence || disposed) return;
        const old = snapshots.get(source);
        if (old && (old.asOf > next.asOf || (next.fallback && !old.fallback && old.asOf === next.asOf))) throw Error('older snapshot');
        if (feed.steps[id] && !feed.aggregate(next.bars,id).length) throw Error('empty series');
        snapshots.set(source,next);
        if (source === '1d') pendingBar = feed.provisional(next,raw.at(-1).time);
        message = '';
        if (state.interval !== id) switchTo(id);
        else refreshSeries();
      } catch (err) {
        if (token !== sequence || disposed) return;
        message = state.interval !== id ? 'تعذّر تحميل الفاصل' : 'تعذّر التحديث';
        desired = state.interval; syncInterval();
      }
      updateStatus(); schedule(token);
    }
    // Only a newly dated official file may replace the archive in this tab.
    let checking = false;
    async function refreshOfficial() {
      if (disposed || checking) return;
      clearTimeout(officialTimer);
      checking = true;
      try {
        if (!chartIsActive() || raw.at(-1).time >= feed.day(feed.now())) return;
        const path = encodeURIComponent(symbol)+'.json';
        const recent = await getJson('ohlc/'+path+'?refresh='+Math.floor(Date.now()/120000));
        if (disposed || String(recent?.symbol) !== symbol || !recent?.d?.length ||
            recent.officialThrough !== recent.d.at(-1) || recent.officialThrough > feed.day(feed.now()) ||
            recent.officialThrough <= raw.at(-1).time) return;
        const history = recent.historyThrough ? await getJson('ohlc/history/'+path+'?through='+recent.officialThrough) : null;
        if (disposed || (recent.historyThrough && history?.d?.at(-1)!==recent.historyThrough)) return;
        const full = joinCandles(recent,history);
        if (full.d[0] > raw[0].time || !['o','h','l','c','v'].every(k=>full[k]?.length===full.d.length)) return;
        const next = bars(full);
        if (next.some((b,i)=> !(b.close>0) || (i && b.time<=next[i-1].time))) return;
        file = full; raw = next;
        if (String(home.symbol) === symbol) home.file = full;
        candleFiles.set(symbol,Promise.resolve(full));
        estimated = new Set(file.est || []);
        dividends = (file.div||[]).filter(([d])=>d>raw[0].time && d<=raw.at(-1).time);
        if (pendingBar?.time <= raw.at(-1).time) pendingBar = null;
        refreshSeries(); updateStatus();
      } finally {
        checking = false;
        if (!disposed) officialTimer = setTimeout(refreshOfficial,120000);
      }
    }
    function resume() {
      if (document.hidden || disposed) return;
      controller?.abort(); clearTimeout(pollTimer);
      poll(++sequence); refreshOfficial();
    }
    // Reuse the chart, all panes and the user's viewport. A historical correction
    // or a rolling intraday window needs setData, an ordinary tick only update().
    let bindings = [];
    function bind(series,point) {
      bindings.push({series,point});
      series.setData(data.map(point));
    }
    function refreshSeries() {
      if (!chart || disposed) return;
      const next = displayedBars(), old = data;
      if (!next.length) return;
      const same = (b,i) => ['time','open','high','low','close','volume'].every(k=>b[k]===next[i]?.[k]);
      const tail = next.length >= old.length && old.at(-1).time === next[old.length-1]?.time && old.slice(0,-1).every(same);
      if (tail && old.length===next.length && same(old.at(-1),old.length-1)) {
        markerApi?.setMarkers(chartMarks()); showLegend(cursor); return;
      }
      const viewport = chart.timeScale().getVisibleLogicalRange();
      data = next; calculate();
      for (const {series,point} of bindings) {
        if (tail) {
          for (let i=old.length-1; i<data.length; i++) series.update(point(data[i],i));
        } else series.setData(data.map(point));
      }
      if (old.at(-1).time !== data.at(-1).time) fillCalendar(slots.length);
      if (!tail && viewport) {
        const offset = data.findIndex(b=>b.time===old.at(-1).time) - old.length+1;
        const shift = offset > -old.length ? offset : 0;
        chart.timeScale().setVisibleLogicalRange({from:viewport.from+shift,to:viewport.to+shift});
      }
      markerApi?.setMarkers(chartMarks()); visibleChange(); showLegend(cursor); overlay.redraw();
    }
    function calculate() {
      const previous = calc;
      // كل مؤشر بمدخلاته، ولا يُحسب ما لا يظهر على فترة الشمعة الحالية
      const source = key => data.map(b => srcOf(b, key));
      calc = {};
      for (const id of INDICATORS.map(x => x.id).filter(shownInd)) {
        const i = indCfg[id].inputs;
        if (id === 'sma20' || id === 'sma50' || id === 'sma200') calc[id] = sma(source(i.source), i.length);
        else if (id === 'ema20') calc[id] = ema(source(i.source), i.length);
        else if (id === 'bb') calc[id] = bollinger(source(i.source), i.length, i.mult);
        else if (id === 'rsi') { calc[id] = rsi(source(i.source), i.length); calc.rsiMa = maOf(calc[id], i.maLength, i.maType); }
        else if (id === 'macd') calc[id] = macd(source(i.source), i.fast, i.slow, i.signal, i.osc, i.sig);
      }
      // Indicator primitives keep a reference to their value arrays.
      for (const [id,values] of Object.entries(calc)) {
        if (!previous[id]) continue;
        previous[id].splice(0,previous[id].length,...values);
        calc[id] = previous[id];
      }
    }
    function build(keepRange) {
      if (disposed || !LWC) return;
      const saved = keepRange && chart ? chart.timeScale().getVisibleLogicalRange() : null;
      cancelAnimationFrame(extendFrame); extendFrame = 0;
      chart?.remove();
      box.innerHTML = '';
      data = displayedBars();
      bindings = []; calc = {}; calculate();
      const panes = ['rsi', 'macd'].filter(shownInd);
      paneIds = [null, ...panes];
      box.style.setProperty('--cc-panes', panes.length);
      chart = LWC.createChart(box, {
        autoSize: true,
        layout: { background: { type: 'solid', color: 'transparent' }, textColor: colors.muted, fontFamily: getComputedStyle(document.body).fontFamily, fontSize: 11, panes: { separatorColor: colors.line, separatorHoverColor: colors.line } },
        grid: { vertLines: { visible: false }, horzLines: { visible: false } },
        rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: shownInd('vol') ? 0.24 : 0.06 } },
        timeScale: { borderVisible: false, rightOffset: 2, allowShiftVisibleRangeOnWhitespaceReplacement: true, minBarSpacing: 0.05, timeVisible:intra(), secondsVisible:false,
          ...(intra() ? {tickMarkFormatter:(t,kind) => kind >= 3 ? feed.hm(t) : null} : {}) },
        crosshair: { mode: LWC.CrosshairMode.Normal },
        localization: { locale: 'ar-SA-u-ca-gregory-nu-latn', priceFormatter: p => f2.format(p), timeFormatter: t => crosshairDate(t, state.interval) }
      });
      const { up, down } = colors;
      const minute = state.interval === '1m';
      const minimumSpan = minute ? minuteSpan(data) : 0;
      const minuteOptions = minute ? {
        wickUpColor: colors.muted, wickDownColor: colors.muted,
        autoscaleInfoProvider: original => minuteScale(original(),minimumSpan)
      } : {};
      main = state.type === 'candles'
        ? chart.addSeries(LWC.CandlestickSeries, { upColor: up, downColor: down, borderUpColor: up, borderDownColor: down, wickUpColor: up, wickDownColor: down, priceLineColor: colors.muted, ...minuteOptions })
        : chart.addSeries(LWC.AreaSeries, { lineColor: colors.gold, topColor: colors.gold + '55', bottomColor: colors.gold + '00', lineWidth: 2, priceLineColor: colors.muted });
      bind(main, ({time,open,high,low,close}) => {
        if (state.type !== 'candles') return {time,value:close};
        const bar = {time,open,high,low,close};
        if (minute && open === close) Object.assign(bar,{color:colors.ink,borderColor:colors.ink});
        return bar;
      });
      calendar = chart.addSeries(LWC.LineSeries, { visible: false, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
      fillCalendar(512);
      indLines = []; selPrims = [];
      if (shownInd('vol')) {
        const s = indCfg.vol, upC = plotColor('vol', 'up'), downC = plotColor('vol', 'down');
        const volume = chart.addSeries(LWC.HistogramSeries, { priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false, visible: !s.hidden });
        chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
        bind(volume, b => { const plotKey = b.close >= b.open ? 'up' : 'down'; return s.plots[plotKey].on ? { time: b.time, value: b.volume, color: (plotKey === 'up' ? upC : downC) + '66' } : { time: b.time }; });
      }
      // خط من خطوط المؤشر بلونه وسماكته؛ يُسجَّل لتحديد المؤشر بالضغط عليه ولدوائر التحديد
      const line = (id, key, values, pane = 0, opts = {}) => {
        const s = indCfg[id], p = s.plots[key];
        if (!p.on) return null;
        const color = plotColor(id, key);
        const fmt = s.precision == null ? {} : { priceFormat: { type: 'custom', minMove: 10 ** -s.precision, formatter: v => v.toFixed(s.precision) } };
        const type = p.type ? { lineType: { line: LWC.LineType.Simple, step: LWC.LineType.WithSteps, curve: LWC.LineType.Curved }[p.type] } : {};
        const series = chart.addSeries(LWC.LineSeries, { color, lineWidth: p.width, lastValueVisible: s.scaleLabels, priceLineVisible: false, crosshairMarkerVisible: false, visible: !s.hidden, ...opts, ...fmt, ...type }, pane);
        const field = id === 'bb' ? {upper:'up',basis:'mid',lower:'low'}[key] : id === 'macd' ? key : null;
        bind(series,(b,i)=>{
          if (field) values[i] = calc[id][i]?.[field] ?? null;
          return values[i] == null ? {time:b.time} : {time:b.time,value:values[i]};
        });
        const marks = selectionMarks(id, values, color); series.attachPrimitive(marks); marks.series = series;
        if (pane === 0) indLines.push({ id, series, values });
        return series;
      };
      for (const id of ['sma20', 'sma50', 'sma200', 'ema20']) if (calc[id]) line(id, 'ma', calc[id]);
      if (calc.bb) {
        line('bb', 'upper', calc.bb.map(v => v?.up ?? null), 0, { lineStyle: 2 });
        line('bb', 'basis', calc.bb.map(v => v?.mid ?? null));
        line('bb', 'lower', calc.bb.map(v => v?.low ?? null), 0, { lineStyle: 2 });
      }
      // خط ثابت (حدود RSI وخط صفر الماكد) على لوحة المؤشر
      const level = (series, id, key, price) => {
        const p = indCfg[id].plots[key]; if (!p.on || !series || indCfg[id].hidden) return;
        const lineStyle = { solid: LWC.LineStyle.Solid, dotted: LWC.LineStyle.Dotted, dashed: LWC.LineStyle.Dashed }[p.line ?? 'dashed'];
        series.createPriceLine({ price, color: rgba(plotColor(id, key), p.alpha ?? 100), lineWidth: Math.max(1, Math.round(p.width)), lineStyle, axisLabelVisible: false });
      };
      // سلسلة غير مرئية تثبّت لوحة المؤشر حتى لو أُطفئت كل خطوطه
      const anchor = (values, pane) => { const s = chart.addSeries(LWC.LineSeries, { visible: false, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false }, pane); bind(s,(b,i)=>{ const value = values === calc.rsi ? values[i] : calc.macd[i]?.macd; return value == null ? {time:b.time} : {time:b.time,value}; }); return s; };
      let pane = 1;
      if (calc.rsi) {
        const s = indCfg.rsi;
        const rsiLine = line('rsi', 'rsi', calc.rsi, pane, { priceFormat: { type: 'price', precision: 1, minMove: 0.1 } });
        const maLine = line('rsi', 'ma', calc.rsiMa, pane, { priceFormat: { type: 'price', precision: 1, minMove: 0.1 } });
        const base = rsiLine ?? maLine ?? anchor(calc.rsi, pane);
        level(base, 'rsi', 'upper', s.inputs.upper); level(base, 'rsi', 'middle', s.inputs.middle); level(base, 'rsi', 'lower', s.inputs.lower);
        if (!s.hidden) base.attachPrimitive(rsiFills(base, calc.rsi));
        pane += 1;
      }
      if (calc.macd) {
        const s = indCfg.macd;
        if (s.plots.hist.on) {
          const hist = chart.addSeries(LWC.HistogramSeries, { lastValueVisible: false, priceLineVisible: false, visible: !s.hidden }, pane);
          bind(hist, (b,i) => { const v = calc.macd[i]?.hist; return v == null ? { time: b.time } : { time: b.time, value: v, color: s.plots.hist.colors[histColorIndex(v, calc.macd[i - 1]?.hist)] }; });
        }
        const m = line('macd', 'macd', calc.macd.map(v => v?.macd ?? null), pane);
        const sig = line('macd', 'signal', calc.macd.map(v => v?.signal ?? null), pane);
        level(m ?? sig ?? anchor(calc.macd.map(v => v?.macd ?? null), pane), 'macd', 'zero', 0);
      }
      chart.panes().forEach((p, i) => p.setStretchFactor(i === 0 ? 3 : 1));
      if (selInd && !shownInd(selInd)) selInd = null;
      renderIndRows();
      requestAnimationFrame(positionIndRows); setTimeout(positionIndRows, 80); // بعد أن ترسم المكتبة اللوحات بأحجامها
      markerApi = LWC.createSeriesMarkers(main, chartMarks());
      main.attachPrimitive(overlay);
      drawn = []; paintDrawings();
      if (state.tool) chart.applyOptions({ handleScroll: false, handleScale: false });
      applyCrosshair();
      chart.subscribeCrosshairMove(p => { cursor = p?.time ?? null; showLegend(cursor); });
      chart.timeScale().subscribeVisibleLogicalRangeChange(visibleChange);
      // بعد أن تطبّق المكتبة البيانات (في الإطار التالي)، وإلا أعادت ضبط المدى
      const apply = saved ? () => chart.timeScale().setVisibleLogicalRange(saved) : fitRange;
      const instance = chart; apply(); requestAnimationFrame(() => requestAnimationFrame(() => { if (chart === instance) apply(); }));
      showLegend(null);
    }

    // علامات الشموع: في اليومي علامة D لكل توزيع وعلامة القفزات غير المفسَّرة، وفي كل الفترات عمليات المحفظة الافتراضية
    // (سهم أخضر تحت الشمعة للشراء وأحمر فوقها للبيع، على الشمعة التي تضم تاريخ العملية)
    const barAt = date => { let lo = 0, hi = data.length - 1, at = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (feed.day(data[m].time) <= date) { at = m; lo = m + 1; } else hi = m - 1; } return at < 0 ? null : data[at]; };
    function chartMarks() {
      const marks = [];
      if (state.interval === 'd') {
        marks.push(...bigJumps(file).filter(f => data.some(b => b.time === f.date)).map(f => ({ time: f.date, position: 'aboveBar', color: colors.gold, shape: 'arrowDown', text: `${f.change > 0 ? '+' : ''}${f2.format(f.change)}%` })));
        if (state.divMarks) for (const [date] of dividends) { const b = data.find(x => x.time >= date); if (b) marks.push({ time: b.time, position: 'belowBar', color: colors.gold, shape: 'circle', text: 'D', size: 0.6 }); }
      }
      if (PF) for (const t of PF.tradesFor(PF.load(), symbol)) {
        const b = intra() ? data.find(b => feed.day(b.time) === t.d) : barAt(t.d); if (!b) continue;
        marks.push(t.side === 'buy'
          ? { time: b.time, position: 'belowBar', color: colors.up, shape: 'arrowUp', text: `شراء ${t.qty}` }
          : { time: b.time, position: 'aboveBar', color: colors.down, shape: 'arrowDown', text: `بيع ${t.qty}` });
      }
      return marks.sort((a, b) => a.time < b.time ? -1 : a.time > b.time ? 1 : 0);
    }
    // زرّا الشراء والبيع في المحفظة الافتراضية (البيع يظهر حين تملك السهم). المؤشر TASI لا يُشترى.
    const tradeBox = panel.querySelector('.cc-trade');
    function renderTrade() {
      if (!tradeBox) return;
      const ok = !!PF && /^\d{4}$/.test(String(symbol));
      tradeBox.hidden = !ok;
      if (!ok) { tradeBox.innerHTML = ''; return; }
      PF.ensureCss();
      const held = PF.load().positions[String(symbol)];
      tradeBox.innerHTML = `${held ? `<a class="cc-trade-held" href="portfolio.html" title="فتح المحفظة الافتراضية">تملك <bdi>${held.qty}</bdi> سهم</a>` : ''}<button type="button" class="cc-trade-btn pf-trade-btn buy" data-trade="buy" title="شراء في المحفظة الافتراضية (رأس مال 20,000 ريال)">شراء</button>${held ? '<button type="button" class="cc-trade-btn pf-trade-btn sell" data-trade="sell" title="بيع من المحفظة الافتراضية">بيع</button>' : ''}`;
    }
    // عملية من هذا الشارت أو من تبويب آخر: تُحدَّث العلامات والزران دون إعادة بناء الشارت
    const onPortfolio = () => { renderTrade(); if (chart && markerApi) markerApi.setMarkers(chartMarks()); };
    const onPortfolioStorage = event => { if (event.key === PF?.KEY) onPortfolio(); };
    window.addEventListener('portfolio-change', onPortfolio);
    window.addEventListener('storage', onPortfolioStorage);

    // العرض الافتراضي لمدة العرض المختارة، مع مساحة فارغة بعد آخر شمعة (نحو 8% من العرض) للرسم في المستقبل كما في TradingView
    function fitRange() {
      if (!chart || !data.length) return;
      if (state.interval === '1m' && state.range === 'focus') {
        const axis = chart.timeScale();
        axis.setVisibleLogicalRange(minuteWindow(data.length,axis.width() || box.clientWidth));
        return;
      }
      const months = RANGES.find(r => r[0] === state.range)?.[2];
      const days = SHORT_RANGES.find(r => r[0] === state.range)?.[2];
      const from = intra() && days ? feed.start([...new Set(data.map(b => feed.day(b.time)))].at(-days) || feed.day(data[0].time))
        : months == null ? data[0].time : fromDate(data.at(-1).time, months);
      const start = Math.max(0, data.findIndex(b => b.time >= from)), room = Math.max(3, Math.round((data.length - start) * 0.08));
      chart.timeScale().setVisibleLogicalRange({ from: start - 0.5, to: data.length - 1 + room });
    }
    // إعادة تعيين عرض الرسم البياني كما في TradingView: يعيد المدى الزمني الافتراضي للمدة المختارة،
    // ويعيد مقياس السعر في كل اللوحات إلى الضبط التلقائي بعد سحبه أو تكبيره يدويًا. الرسوم لا تتأثر.
    function resetView() {
      if (!chart) return;
      for (const p of chart.panes()) for (const s of p.getSeries()) s.priceScale().applyOptions({ autoScale: true });
      fitRange();
    }

    /* ---------- ملء الشاشة: Fullscreen API إن توفّر، وإلا تغطية الصفحة بالـ CSS (آيفون) ---------- */
    // fullHost: إن كان الشارت داخل عنصر يحمل data-cc-full-host (مثل الشارت مع قائمة المراقبة في التحليل الفني)
    // يملأ ذلك العنصر كله الشاشة فتبقى القائمة بجوار الشارت، وإلا يملؤها الشارت وحده
    const fullHost = panel.closest('[data-cc-full-host]') || panel;
    const isFull = () => panel.classList.contains('cc-full');
    function setFull(on) {
      panel.classList.toggle('cc-full', on);
      if (fullHost !== panel) fullHost.classList.toggle('cc-full-host', on);
      document.documentElement.classList.toggle('cc-lock', on);
      const button = panel.querySelector('[data-full]');
      if (button) {
        button.setAttribute('aria-pressed', String(on));
        button.title = on ? 'الخروج من ملء الشاشة (F أو Esc)' : 'تكبير الرسم البياني ليملأ الشاشة (F)';
        button.innerHTML = `${on ? ICON_EXIT : ICON_FULL}<span>${on ? 'خروج من ملء الشاشة' : 'ملء الشاشة'}</span>`;
      }
      if (on && fullHost.requestFullscreen && !document.fullscreenElement) fullHost.requestFullscreen().catch(() => { /* تبقى التغطية بالـ CSS */ });
      if (!on && document.fullscreenElement === fullHost) document.exitFullscreen().catch(() => {});
      window.dispatchEvent(new Event('resize'));
    }
    // الخروج بزر المتصفح أو Esc في وضع ملء الشاشة الأصلي
    const onFullscreenChange = () => { if (!document.fullscreenElement && isFull()) setFull(false); };
    document.addEventListener('fullscreenchange', onFullscreenChange);

    // نقطة الرسم من موضع المؤشر: شمعة أقرب + السعر عند ذلك الارتفاع، داخل لوحة السعر فقط
    function pointFrom(event) {
      if (!chart || !main) return null;
      const rect = box.getBoundingClientRect(), x = event.clientX - rect.left, y = event.clientY - rect.top;
      if (y < 0 || y > chart.panes()[0].getHeight()) return null;
      const logical = chart.timeScale().coordinateToLogical(x), price = main.coordinateToPrice(y);
      if (logical == null || price == null) return null;
      const index = Math.max(0, Math.round(logical));
      // بعد آخر شمعة: لا شمعة يلتصق بها المغناطيس، فالنقطة حيث المؤشر
      if (index > lastIndex()) return { time: timeAt(index), price, logical: index, snapped: false };
      const b = data[index];
      const snapped = nearestPrice(state.type === 'candles' ? [b.open, b.high, b.low, b.close] : [b.close], value => main.priceToCoordinate(value), y, state.magnet);
      return { time: b.time, price: snapped ?? price, logical: index, snapped: snapped != null };
    }
    let press = null;
    // التراجع والإعادة: كل تعديل يحفظ نسخة من الرسوم قبله
    const past = [], future = [];
    let liveBefore = null; // نسخة قبل سلسلة تعديلات مباشرة (لون يُسحب في الشريط، أو نافذة إعدادات مفتوحة)
    const snap = () => structuredClone(drawings);
    function record(before) { past.push(before); if (past.length > 80) past.shift(); future.length = 0; }
    function commit(mutate) { const before = snap(); mutate(); record(before); saveDrawings(symbol, drawings); paintDrawings(); }
    function restoreDrawings(list) { drawings = list; select(-1); saveDrawings(symbol, drawings); paintDrawings(); }
    function undo() { if (!past.length) return; future.push(snap()); restoreDrawings(past.pop()); }
    function redo() { if (!future.length) return; past.push(snap()); restoreDrawings(future.pop()); }

    // الرسم بنقطتين: النقطة الثانية تُثبّت الرسم
    function finish(point) {
      if (point.logical === pending.logical) return; // النقطتان على الشمعة نفسها: انتظر نقطة أخرى
      const strip = p => ({ time: p.time, price: p.price });
      if (state.tool === 'channel') { // القناة: نقطتان للخط الأول ثم نقرة ثالثة تحدد بُعد الخط الموازي
        pending2 = { a: strip(pending), b: strip(point) }; pending = null;
        preview = { type: 'channel', a: pending2.a, b: pending2.b, off: 0 };
        overlay.redraw(); return;
      }
      const d = { type: state.tool, a: strip(pending), b: strip(point) };
      commit(() => drawings.push(d));
      setTool(state.stay ? state.tool : null); // «البقاء في وضع الرسم»
    }
    function finishChannel(point) {
      const d = { type: 'channel', a: pending2.a, b: pending2.b, off: chanOffsetAt(pending2.a, pending2.b, point) };
      commit(() => drawings.push(d));
      setTool(state.stay ? 'channel' : null);
    }
    // الرسم بنقرة واحدة: يُثبَّت الرسم في مكان النقرة، والنص يفتح نافذته فورًا ليُكتب
    function placeAt(point) {
      const type = state.tool, before = snap();
      let d;
      if (type === 'hline') d = { type, price: Math.round(point.price * 100) / 100 };
      else if (type === 'hray') { const a = { time: point.time, price: Math.round(point.price * 100) / 100 }; d = { type, a, b: { ...a } }; }
      else if (type === 'vline') d = { type, a: { time: point.time, price: point.price } };
      else d = { type, a: { time: point.time, price: point.price }, text: '' };
      drawings.push(d);
      setTool(state.stay ? type : null);
      if (type === 'text') { openDrawDialog(drawings.length - 1, before); return; }
      record(before); saveDrawings(symbol, drawings); paintDrawings();
    }
    box.addEventListener('pointerdown', event => {
      if (!state.tool || event.button !== 0) return;
      const point = pointFrom(event); if (!point) return;
      event.preventDefault();
      press = { x: event.clientX, y: event.clientY, point };
      if (SINGLE_CLICK_TOOLS.includes(state.tool)) return;
      if (pending2) { finishChannel(point); press = null; return; }
      if (pending) { finish(point); press = null; return; }
      pending = point; preview = { type: state.tool, a: point, b: point };
      try { box.setPointerCapture(event.pointerId); } catch { /* not capturable */ }
      overlay.redraw();
    });
    box.addEventListener('pointermove', event => {
      if (!state.tool) return;
      const point = pointFrom(event);
      hover = point;
      if (point && pending && preview) preview.b = point;
      if (point && pending2 && preview) preview.off = chanOffsetAt(pending2.a, pending2.b, point);
      overlay.redraw();
    });
    box.addEventListener('pointerleave', () => { if (hover) { hover = null; overlay.redraw(); } if (!drag) box.style.cursor = ''; });

    /* ---------- تحرير الرسوم بعد تثبيتها: تحديد، سحب الرسم كاملًا أو أحد طرفيه، قفل وإخفاء، حذف ---------- */
    const local = event => { const rect = box.getBoundingClientRect(); return { x: event.clientX - rect.left, y: event.clientY - rect.top }; };
    function distanceToSegment(x, y, A, B) {
      const dx = B.x - A.x, dy = B.y - A.y, len = dx * dx + dy * dy;
      const t = len ? Math.max(0, Math.min(1, ((x - A.x) * dx + (y - A.y) * dy) / len)) : 0;
      return Math.hypot(x - (A.x + t * dx), y - (A.y + t * dy));
    }
    // أي رسم تحت الضغطة: الطرف أولًا (مقبض)، ثم جسم الرسم. الرسوم المخفية لا تُحدَّد
    function hitTest(x, y) {
      if (state.hidden || state.locked) return null; // الرسوم المخفية أو المقفلة كلها لا تُحدَّد ولا تُسحب
      for (let i = drawings.length - 1; i >= 0; i--) {
        const d = drawings[i];
        if (!shown(d)) continue;
        if (d.type === 'hline') { const py = main.priceToCoordinate(d.price); if (py != null && Math.abs(py - y) <= 5) return { index: i, part: 'body' }; continue; }
        if (d.type === 'vline') { const px = chart.timeScale().logicalToCoordinate(logicalOf(d.a.time)); if (px != null && Math.abs(px - x) <= 5) return { index: i, part: 'body' }; continue; }
        if (d.type === 'hray') {
          const A = xy(d.a); if (!A) continue;
          if (Math.hypot(A.x - x, A.y - y) <= 9) return { index: i, part: 'a' };
          if (x >= A.x - 4 && Math.abs(A.y - y) <= 5) return { index: i, part: 'body' };
          continue;
        }
        if (d.type === 'text') {
          const A = xy(d.a); if (!A) continue;
          const bb = textBox(d, A);
          if (x >= bb.x - 4 && x <= bb.x + bb.w + 4 && y >= bb.y - 4 && y <= bb.y + bb.h + 4) return { index: i, part: 'body' };
          continue;
        }
        const A = xy(d.a), B = d.b ? xy(d.b) : null;
        if (!A || !B) continue;
        if (Math.hypot(A.x - x, A.y - y) <= 9) return { index: i, part: 'a' };
        if (Math.hypot(B.x - x, B.y - y) <= 9) return { index: i, part: 'b' };
        if (d.type === 'channel') {
          const pts = chanPts(d, A, B); if (!pts) continue;
          if (Math.hypot(pts[0].x - x, pts[0].y - y) <= 9) return { index: i, part: 'offA' };
          if (Math.hypot(pts[1].x - x, pts[1].y - y) <= 9) return { index: i, part: 'offB' };
          const s = styleOf(d), [P, Q] = ends(A, B, !!s.extL, !!s.extR), [P2, Q2] = ends(pts[0], pts[1], !!s.extL, !!s.extR);
          const mid = [{ x: (P.x + P2.x) / 2, y: (P.y + P2.y) / 2 }, { x: (Q.x + Q2.x) / 2, y: (Q.y + Q2.y) / 2 }];
          if (distanceToSegment(x, y, P, Q) <= 6 || distanceToSegment(x, y, P2, Q2) <= 6 || (s.mid !== false && distanceToSegment(x, y, mid[0], mid[1]) <= 6)) return { index: i, part: 'body' };
          continue;
        }
        const inBox = (x1, x2, y1, y2) => x >= x1 - 4 && x <= x2 + 4 && y >= y1 - 4 && y <= y2 + 4;
        if (['trend', 'ray', 'ext', 'arrow'].includes(d.type)) {
          const s = styleOf(d), [P, Q] = d.type === 'arrow' ? [A, B] : ends(A, B, !!s.extL, !!s.extR);
          if (distanceToSegment(x, y, P, Q) <= 6) return { index: i, part: 'body' };
          continue;
        }
        if (d.type === 'rect') {
          const x1 = Math.min(A.x, B.x), x2 = Math.max(A.x, B.x), y1 = Math.min(A.y, B.y), y2 = Math.max(A.y, B.y);
          const edges = [[{ x: x1, y: y1 }, { x: x2, y: y1 }], [{ x: x2, y: y1 }, { x: x2, y: y2 }], [{ x: x2, y: y2 }, { x: x1, y: y2 }], [{ x: x1, y: y2 }, { x: x1, y: y1 }]];
          const inside = x >= x1 && x <= x2 && y >= y1 && y <= y2;
          if ((styleOf(d).fill && inside) || edges.some(([P, Q]) => distanceToSegment(x, y, P, Q) <= 6)) return { index: i, part: 'body' };
          continue;
        }
        if (d.type === 'range' && inBox(Math.min(A.x, B.x), Math.max(A.x, B.x), Math.min(A.y, B.y), Math.max(A.y, B.y))) return { index: i, part: 'body' };
        if (d.type === 'fib') {
          const width = chart.timeScale().width();
          const x1 = ['left', 'both'].includes(fib.extend) ? 0 : Math.min(A.x, B.x), x2 = ['right', 'both'].includes(fib.extend) ? width : Math.max(A.x, B.x);
          if (x < x1 - 4 || x > x2 + 4) continue;
          const ys = fibLevels(d.a.price, d.b.price, fib).map(level => main.priceToCoordinate(level.price)).filter(v => v != null);
          if (ys.some(v => Math.abs(v - y) <= 5) || inBox(x1, x2, Math.min(A.y, B.y), Math.max(A.y, B.y))) return { index: i, part: 'body' };
        }
      }
      return null;
    }
    function select(index) {
      closeMore();
      selected = index;
      if (index >= 0 && selInd) selectInd(null);
      overlay.redraw();
      syncFtb();
      positionFtb();
    }
    function deleteSelected() {
      if (selected < 0 || !drawings[selected]) return;
      const index = selected;
      commit(() => drawings.splice(index, 1));
      select(-1);
    }
    // في مرحلة الالتقاط: قبل أن تبدأ المكتبة سحب الشارت
    box.addEventListener('pointerdown', event => {
      if (state.tool || event.button !== 0 || !chart || !main) return;
      const { x, y } = local(event);
      const hit = y <= chart.panes()[0].getHeight() ? hitTest(x, y) : null;
      if (!hit) { if (selected >= 0) select(-1); return; }
      event.preventDefault(); event.stopPropagation();
      let d = drawings[hit.index];
      chart.applyOptions({ handleScroll: false, handleScale: false });
      // Ctrl (⌘ في ماك) مع السحب ينسخ الرسم: تبقى الأصلية مكانها وتتحرك النسخة، كما في TradingView
      const before = snap(), source = hit.index, cloning = (IS_MAC ? event.metaKey : event.ctrlKey) && !d.locked;
      if (cloning) { d = structuredClone(d); drawings.push(d); hit.index = drawings.length - 1; }
      drag = { ...hit, logical: chart.timeScale().coordinateToLogical(x), price: main.coordinateToPrice(y), orig: structuredClone(d), before, locked: !!d.locked, moved: false, cloned: cloning, source };
      try { box.setPointerCapture(event.pointerId); } catch { /* not capturable */ }
      select(hit.index);
      applyCrosshair();
    }, true);
    // نقرتان على الرسم تفتحان نافذة إعداداته كما في TradingView
    box.addEventListener('dblclick', event => {
      if (state.tool || event.button !== 0 || !chart || !main) return;
      const { x, y } = local(event);
      const hit = y <= chart.panes()[0].getHeight() ? hitTest(x, y) : null;
      if (!hit) return;
      select(hit.index);
      openDrawDialog(hit.index);
    });
    box.addEventListener('pointermove', event => {
      if (state.tool) return;
      const { x, y } = local(event);
      if (!drag) {
        const hit = chart && main && y <= chart.panes()[0].getHeight() ? hitTest(x, y) : null;
        // المؤشر على الرسم يصير يدًا بإصبع مرفوع، كما يُعرف الرسم القابل للتحديد
        box.style.cursor = hit ? 'pointer' : '';
        return;
      }
      if (drag.locked) return; // الرسم المقفل يُحدَّد ولا يتحرك
      const d = drawings[drag.index];
      if (drag.part === 'body') {
        const dl = Math.round((chart.timeScale().coordinateToLogical(x) ?? drag.logical) - drag.logical);
        const dp = (main.coordinateToPrice(y) ?? drag.price) - drag.price;
        if (d.type === 'hline') d.price = Math.round((drag.orig.price + dp) * 100) / 100;
        else {
          const shift = p => ({ time: timeAt(Math.max(0, logicalOf(p.time) + dl)), price: p.price + dp });
          if (drag.orig.a) d.a = shift(drag.orig.a);
          if (drag.orig.b) d.b = shift(drag.orig.b);
        }
      } else if (drag.part === 'offA' || drag.part === 'offB') {
        // مقبض الخط الموازي في القناة: يغيّر بُعده عن الخط الأول فقط
        const point = pointFrom(event);
        if (point) { d.off = point.price - (drag.part === 'offA' ? d.a : d.b).price; hover = point; }
      } else {
        // طرف الرسم يتبع المؤشر، ويلتصق بالمغناطيس إن كان مفعّلًا
        const point = pointFrom(event);
        if (point) { d[drag.part] = { time: point.time, price: point.price }; if (d.type === 'hray') d.b = { ...d.a }; hover = point; }
      }
      drag.moved = true;
      if (d.type === 'hline' || d.type === 'hray') paintDrawings(); else overlay.redraw();
    });
    box.addEventListener('pointerup', () => {
      if (!drag) return;
      if (drag.moved) { record(drag.before); saveDrawings(symbol, drawings); }
      else if (drag.cloned) { drawings.splice(drag.index, 1); select(drag.source); } // نقرة بلا سحب: لا نسخة
      drag = null; hover = null;
      chart.applyOptions({ handleScroll: true, handleScale: true });
      applyCrosshair();
      paintDrawings();
    });
    // خط التقاطع يلتصق هو أيضًا بأسعار الشمعة مع المغناطيس القوي أثناء الرسم أو تعديل طرف
    function applyCrosshair() {
      if (!chart || !LWC) return;
      const snapping = state.magnet === 'strong' && (state.tool || (drag && drag.part !== 'body'));
      chart.applyOptions({ crosshair: { mode: snapping ? (state.type === 'candles' ? LWC.CrosshairMode.MagnetOHLC : LWC.CrosshairMode.Magnet) : LWC.CrosshairMode.Normal } });
    }
    box.addEventListener('pointerup', event => {
      if (!state.tool || !press) return;
      const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6;
      if (SINGLE_CLICK_TOOLS.includes(state.tool)) { if (!moved) placeAt(press.point); }
      else if (pending && moved) { const point = pointFrom(event) ?? preview?.b; if (point) finish(point); }
      press = null;
    });
    // الضغط على خط مؤشر (أو داخل لوحته) يحدده فتظهر أزراره، والضغط في مكان آخر يلغي التحديد
    let indPress = null;
    box.addEventListener('pointerdown', event => { indPress = state.tool || event.button !== 0 ? null : { x: event.clientX, y: event.clientY }; });
    box.addEventListener('pointerup', event => {
      positionIndRows(); // بعد سحب الفاصل بين اللوحات
      const p = indPress; indPress = null;
      if (!p || state.tool || selected >= 0 || Math.hypot(event.clientX - p.x, event.clientY - p.y) > 5) return;
      const { x, y } = local(event);
      selectInd(indAt(x, y));
    });
    const resizeWatch = new ResizeObserver(() => positionIndRows());
    resizeWatch.observe(box);

    /* ---------- الشريط العائم فوق الرسم المحدد: لون وسماكة ونمط وقفل وإخفاء وإعدادات وحذف ---------- */
    const ftb = panel.querySelector('.cc-ftb');
    const ftbInput = name => ftb.querySelector(`[data-ftb="${name}"]`);
    // تعديل نمط الرسم المحدد. الحي (سحب اللون) يُسجَّل تراجعًا واحدًا عند الانتهاء
    function styleSet(key, value, live = false) {
      const d = drawings[selected]; if (!d) return;
      const before = liveBefore ?? snap();
      liveBefore = live ? before : null;
      d.style = { ...(d.style || {}), [key]: value };
      if (!live) record(before);
      saveDrawings(symbol, drawings); paintDrawings();
    }
    function patchSelected(mutate) {
      const d = drawings[selected]; if (!d) return;
      commit(() => mutate(d));
      syncFtb();
    }
    ftb.addEventListener('input', event => { if (event.target.dataset.ftb === 'color') styleSet('color', event.target.value, true); });
    ftb.addEventListener('change', event => {
      const t = event.target.dataset.ftb;
      if (t === 'color') styleSet('color', event.target.value);
      else if (t === 'width') styleSet('width', Number(event.target.value));
      else if (t === 'line') styleSet('line', event.target.value);
    });
    ftb.addEventListener('click', event => {
      const b = event.target.closest('[data-ftb]'); if (!b) return;
      const t = b.dataset.ftb;
      if (t === 'more') toggleMore();
      else if (t === 'lock') patchSelected(d => { d.locked = !d.locked; });
      else if (t === 'hide') { patchSelected(d => { d.hidden = true; }); select(-1); }
      else if (t === 'settings') { if (selected >= 0) openDrawDialog(selected); }
      else if (t === 'delete') deleteSelected();
    });
    // قيم الشريط تتبع الرسم المحدد، ولا تُكتب فوق ما يختاره المستخدم الآن
    function syncFtb() {
      const d = drawings[selected];
      if (!ftb || !d) return;
      const s = styleOf(d), setVal = (el, v) => { if (el.value !== v) el.value = v; };
      const noStyle = d.type === 'fib', noLine = ['text', 'fib', 'range'].includes(d.type);
      ftbInput('color').hidden = noStyle;
      ftbInput('width').hidden = noLine;
      ftbInput('line').hidden = noLine;
      setVal(ftbInput('color'), toHex(colorOf(d)));
      setVal(ftbInput('width'), String(s.width ?? 1));
      setVal(ftbInput('line'), s.line ?? 'solid');
      const lock = ftbInput('lock');
      lock.innerHTML = d.locked ? ICONS.lock : ICONS.unlock;
      lock.setAttribute('aria-pressed', String(!!d.locked));
      lock.title = d.locked ? 'فتح قفل الرسم' : 'قفل الرسم (يمنع تحريكه وتعديله)';
    }
    // موضع الشريط: فوق منتصف الرسم، أو تحته إن لم يتسع الأعلى
    function selectedAnchor() {
      const d = drawings[selected];
      if (!d || !shown(d) || !chart || !main) return null;
      const ts = chart.timeScale();
      if (d.type === 'hline') { const y = main.priceToCoordinate(d.price); return y == null ? null : { x: ts.width() / 2, y }; }
      if (d.type === 'vline') { const x = ts.logicalToCoordinate(logicalOf(d.a.time)); return x == null ? null : { x, y: 40 }; }
      const A = xy(d.a), B = d.b ? xy(d.b) : A;
      if (!A || !B) return null;
      return { x: (A.x + B.x) / 2, y: Math.min(A.y, B.y) };
    }
    function positionFtb() {
      if (!ftb) return;
      const a = !state.tool && !state.hidden ? selectedAnchor() : null;
      ftb.hidden = !a;
      if (!a) return;
      const rect = box.getBoundingClientRect(), base = stage.getBoundingClientRect();
      const ox = rect.left - base.left, oy = rect.top - base.top, bw = ftb.offsetWidth, bh = ftb.offsetHeight;
      let top = oy + a.y - bh - 10;
      if (top < 0) top = oy + a.y + 12;
      const left = Math.max(4, Math.min(ox + a.x - bw / 2, base.width - bw - 4));
      ftb.style.left = `${Math.round(left)}px`;
      ftb.style.top = `${Math.round(top)}px`;
      positionMore();
    }

    /* ---------- قائمة «⋯» في الشريط العائم كما في TradingView: الترتيب المرئي، الوضوح على الفواصل، نسخة مكررة، نسخ، إخفاء ---------- */
    const more = panel.querySelector('.cc-more');
    let hintTimer = 0;
    function note(text) { hint.textContent = text; hint.hidden = false; clearTimeout(hintTimer); hintTimer = setTimeout(() => { hint.hidden = true; }, 2600); }
    // نقل الرسم أو نسخه: بالأعمدة (الشموع) وفرق السعر
    function shiftDrawing(d, dl, dp) {
      if (d.type === 'hline') d.price = Math.round((d.price + dp) * 100) / 100;
      else for (const k of ['a', 'b']) if (d[k]) d[k] = { time: timeAt(Math.max(0, logicalOf(d[k].time) + dl)), price: d.type === 'vline' ? d[k].price : d[k].price + dp };
      return d;
    }
    // إزاحة النسخة الافتراضية: أربع شموع إلى اليمين و28px إلى الأسفل
    const nudge = () => { const h = paneH(), p1 = main.coordinateToPrice(h / 2), p2 = main.coordinateToPrice(h / 2 + 28); return p1 != null && p2 != null ? p2 - p1 : 0; };
    function addCopy(source, dl, dp) {
      const before = snap(), d = structuredClone(source);
      delete d.locked; delete d.hidden;
      shiftDrawing(d, dl, dp);
      drawings.push(d);
      record(before); saveDrawings(symbol, drawings);
      select(drawings.length - 1); paintDrawings();
    }
    function cloneSelected() { const d = drawings[selected]; if (d) addCopy(d, 4, nudge()); }
    function copySelected() { const d = drawings[selected]; if (!d) return; drawClip = structuredClone(d); note(`تم نسخ الرسم، الصقه بالضغط على ${IS_MAC ? '⌘V' : 'Ctrl+V'}`); }
    // اللصق عند المؤشر إن كان فوق الشارت، وإلا بإزاحة عن الأصل
    let lastPos = null;
    box.addEventListener('pointermove', event => { lastPos = { clientX: event.clientX, clientY: event.clientY }; });
    box.addEventListener('pointerleave', () => { lastPos = null; });
    function pasteClip() {
      if (!drawClip || !chart || !main) return;
      const at = lastPos && pointFrom(lastPos), src = drawClip, a = src.a;
      let dl = 4, dp = nudge();
      if (at) { dl = a ? at.logical - logicalOf(a.time) : 0; dp = src.type === 'hline' ? at.price - src.price : a ? at.price - a.price : 0; }
      addCopy(src, dl, dp);
    }
    // الترتيب المرئي: آخر الرسوم في المصفوفة يُرسم فوق ما قبله
    function reorder(kind) {
      const i = selected; if (i < 0 || !drawings[i]) return;
      const before = snap(), [d] = drawings.splice(i, 1);
      const j = kind === 'front' ? drawings.length : kind === 'back' ? 0 : kind === 'forward' ? Math.min(i + 1, drawings.length) : Math.max(i - 1, 0);
      drawings.splice(j, 0, d);
      if (j !== i) { record(before); saveDrawings(symbol, drawings); }
      selected = j; paintDrawings();
    }
    const VIS_LABELS = { ...Object.fromEntries(INTERVALS), d: 'الأيام', w: 'الأسابيع', m: 'الأشهر' };
    function moreItems() {
      const d = drawings[selected]; if (!d) return '';
      const last = selected === drawings.length - 1, first = selected === 0;
      const item = (attrs, label, { icon = '', end = '', pressed = null, disabled = false } = {}) => `<button type="button" role="${pressed == null ? 'menuitem' : 'menuitemcheckbox'}" class="cc-mi" ${attrs}${pressed == null ? '' : ` aria-pressed="${pressed}"`}${disabled ? ' disabled' : ''}><span class="cc-mi-i">${icon}</span><span class="cc-mi-t">${label}</span>${end}</button>`;
      const sub = (id, icon, label, inner) => `<div class="cc-mi-wrap"><button type="button" role="menuitem" class="cc-mi" data-msub="${id}" aria-haspopup="true" aria-expanded="false"><span class="cc-mi-i">${icon}</span><span class="cc-mi-t">${label}</span><span class="cc-mi-arrow">${ICON_CHEVRON}</span></button><div class="cc-msub" role="menu">${inner}</div></div>`;
      const kb = text => `<kbd dir="ltr">${text}</kbd>`;
      return sub('order', ICONS.layers, 'الترتيب المرئي', item('data-mact="order:front"', 'إحضار إلى المقدمة', { disabled: last }) + item('data-mact="order:forward"', 'تقديم خطوة', { disabled: last }) + item('data-mact="order:backward"', 'تأخير خطوة', { disabled: first }) + item('data-mact="order:back"', 'إرسال إلى الخلف', { disabled: first }))
        + sub('vis', '', 'الوضوح على الفواصل الزمنية', INTERVALS.map(([k]) => item(`data-mact="vis:${k}"`, VIS_LABELS[k], { icon: '<i class="cc-chk"></i>', pressed: !d.hideOn?.includes(k) })).join(''))
        + '<hr>'
        + item('data-mact="clone"', 'نسخة مكررة', { icon: ICONS.clone, end: kb(`Drag + ${IS_MAC ? '⌘' : 'Ctrl'}`) })
        + item('data-mact="copy"', 'نسخ', { end: kb(COPY_KEY('C')) })
        + '<hr>'
        + item('data-mact="hide"', 'إخفاء', { icon: ICONS.hideEye });
    }
    function positionMore() {
      if (more.hidden) return;
      if (ftb.hidden) { closeMore(); return; }
      const base = stage.getBoundingClientRect(), f = ftb.getBoundingClientRect();
      const left = Math.max(4, Math.min(f.left - base.left, base.width - more.offsetWidth - 4));
      let top = f.bottom - base.top + 6;
      if (top + more.offsetHeight > base.height - 4 && f.top - base.top - more.offsetHeight - 6 >= 0) top = f.top - base.top - more.offsetHeight - 6;
      more.style.left = `${Math.round(left)}px`; more.style.top = `${Math.round(top)}px`;
      // القوائم الفرعية تفتح إلى يسار القائمة، وإلى يمينها إن لم يتسع اليسار
      more.dataset.flip = left < 224 ? '1' : '';
    }
    function closeMore() {
      if (!more || more.hidden) return;
      more.hidden = true; more.innerHTML = '';
      ftbInput('more')?.setAttribute('aria-expanded', 'false');
    }
    function toggleMore() {
      if (!more.hidden) { closeMore(); return; }
      if (selected < 0 || !drawings[selected]) return;
      more.innerHTML = moreItems(); more.hidden = false;
      ftbInput('more').setAttribute('aria-expanded', 'true');
      positionMore();
    }
    more.addEventListener('click', event => {
      const sub = event.target.closest('[data-msub]');
      if (sub) { const wrap = sub.parentElement, open = !wrap.hasAttribute('data-open'); more.querySelectorAll('.cc-mi-wrap[data-open]').forEach(w => w.removeAttribute('data-open')); if (open) wrap.setAttribute('data-open', ''); return; }
      const b = event.target.closest('[data-mact]'); if (!b || b.disabled) return;
      const [act, arg] = b.dataset.mact.split(':');
      if (act === 'vis') {
        patchSelected(d => { const off = new Set(d.hideOn || []); if (off.has(arg)) off.delete(arg); else off.add(arg); d.hideOn = [...off]; if (!d.hideOn.length) delete d.hideOn; });
        const on = !drawings[selected]?.hideOn?.includes(arg);
        b.setAttribute('aria-pressed', String(on));
        if (drawings[selected] && !shown(drawings[selected])) select(-1); // أُخفي على الفاصل الحالي
        return;
      }
      if (act === 'order') reorder(arg);
      else if (act === 'clone') cloneSelected();
      else if (act === 'copy') copySelected();
      else if (act === 'hide') { patchSelected(d => { d.hidden = true; }); select(-1); }
      closeMore();
    });
    document.addEventListener('pointerdown', event => {
      if (!more.hidden && more.isConnected && !more.contains(event.target) && !event.target.closest?.('[data-ftb="more"]')) closeMore();
    });

    /* ---------- حذف الرسوم: من القائمة المنسدلة لسلة المهملات، أو من الشريط العائم ---------- */
    function deleteAction(t) {
      closeFlyout();
      if (t === 'sel') deleteSelected();
      else if (t === 'all') { if (drawings.length && window.confirm('حذف كل الرسوم في هذا السهم؟ يمكن التراجع بـ Ctrl+Z.')) { commit(() => { drawings = []; }); select(-1); setTool(null); } }
      else if (t === 'show') commit(() => drawings.forEach(d => { d.hidden = false; }));
      else if (t === 'ind') { state.ind.clear(); panel.querySelectorAll('[data-ind]').forEach(x => x.setAttribute('aria-pressed', 'false')); if (selInd) selInd = null; saveSettings(); build(true); }
    }
    function trashMenu() {
      const hiddenCount = drawings.filter(d => d.hidden).length;
      const item = (attr, label, extra = '', disabled = false) => `<button type="button" role="menuitem" data-tdel="${attr}"${disabled ? ' disabled' : ''}>${label}${extra ? `<small>${extra}</small>` : ''}</button>`;
      return `<b>حذف الرسوم</b>`
        + item('sel', 'حذف الرسم المحدد', 'Delete', selected < 0)
        + item('all', 'حذف كل الرسوم في هذا السهم', '', drawings.length === 0)
        + (hiddenCount ? item('show', `إظهار الرسوم المخفية (${hiddenCount})`) : '')
        + item('ind', 'حذف كل المؤشرات', '', !state.ind.size);
    }

    /* ---------- نافذة إعدادات الرسم: نمط وإحداثيات، تُفتح بنقرتين أو من الشريط العائم ---------- */
    const ddlg = panel.querySelector('.cc-ddlg');
    let ddState = null;
    const drawColorRow = value => `<label class="cc-dlg-row"><span>اللون</span><input type="color" data-dd="color" value="${toHex(value)}" aria-label="لون الرسم"></label>`;
    function renderDrawDialog() {
      const { index, tab } = ddState, d = drawings[index];
      if (!d) return;
      const s = styleOf(d), t = d.type;
      const check = (key, on, label) => `<label class="cc-dlg-check"><input type="checkbox" data-dd="${key}"${on ? ' checked' : ''}><span>${label}</span></label>`;
      const widthRow = `<label class="cc-dlg-row"><span>السماكة</span><select data-dd="width">${[1, 2, 3, 4].map(w => `<option value="${w}"${s.width === w ? ' selected' : ''}>${w}px</option>`).join('')}</select></label>`;
      const lineRow = `<label class="cc-dlg-row"><span>نمط الخط</span><select data-dd="line">${LINE_OPTIONS.map(([v, l]) => `<option value="${v}"${(s.line ?? 'solid') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
      let content = '';
      if (tab === 'style') {
        if (t === 'fib') content = `<p class="cc-dlg-note">مستويات فيبوناتشي وألوانها تُضبط من زر الإعدادات في الشريط، وتنطبق على كل رسوم فيبوناتشي.</p><button type="button" class="cc-dlg-link" data-ddfib>فتح إعدادات فيبوناتشي</button>`;
        else if (t === 'text') content = `<label class="cc-dlg-row"><span>النص</span><input type="text" data-dd="text" value="${esc(d.text || '')}" maxlength="300"></label>${drawColorRow(colorOf(d))}<label class="cc-dlg-row"><span>حجم الخط</span><select data-dd="size">${TEXT_SIZES.map(v => `<option value="${v}"${s.size === v ? ' selected' : ''}>${v}px</option>`).join('')}</select></label>`;
        else if (t === 'range') content = drawColorRow(colorOf(d)) + `<p class="cc-dlg-note">يظهر الصعود بالأزرق والهبوط بالأحمر ما لم تختر لونًا.</p>`;
        else content = drawColorRow(colorOf(d)) + widthRow + lineRow
          + (t === 'trend' || t === 'ext' || t === 'channel' ? check('extL', s.extL, 'تمديد إلى اليسار') + check('extR', s.extR, 'تمديد إلى اليمين') : '')
          + (t === 'channel' ? check('fill', s.fill !== false, 'تعبئة الخلفية') + check('mid', s.mid !== false, 'الخط الأوسط') : '')
          + (t === 'rect' ? check('fill', s.fill, 'تعبئة داخلية') : '');
      } else {
        const rows = t === 'hline' ? [['السعر', 'price']] : t === 'vline' ? [['التاريخ', 'a']] : (t === 'hray' || t === 'text') ? [['النقطة', 'a']] : t === 'channel' ? [['النقطة الأولى', 'a'], ['النقطة الثانية', 'b'], ['سعر الخط الموازي', 'chan']] : [['النقطة الأولى', 'a'], ['النقطة الثانية', 'b']];
        content = rows.map(([label, key]) => key === 'price'
          ? `<label class="cc-dlg-row"><span>${label}</span><input type="number" step="0.01" min="0" data-dcp="price" value="${d.price}" dir="ltr"></label>`
          : key === 'chan' ? `<label class="cc-dlg-row"><span>${label}</span><input type="number" step="0.01" min="0" data-dcp="chan" value="${Math.round((d.a.price + (d.off ?? 0)) * 100) / 100}" dir="ltr"></label>`
          : `<div class="cc-dlg-row"><span>${label}</span><span class="cc-dd-pt">${t === 'vline' ? '' : `<input type="number" step="0.01" min="0" data-dcp="${key}" value="${d[key].price}" dir="ltr">`}<bdi dir="ltr">${dot(d[key].time)}</bdi></span></div>`).join('')
          + `<p class="cc-dlg-note">يمكن تعديل السعر مباشرة، والتاريخ يتغير بسحب الرسم في الشارت.</p>`;
      }
      const tabBtn = (k, label) => `<button type="button" role="tab" data-ddtab="${k}" aria-selected="${tab === k}">${label}</button>`;
      ddlg.innerHTML = `<div class="cc-dlg-box" role="dialog" aria-modal="true" aria-label="إعدادات ${esc(DRAW_TITLE[t])}" dir="rtl">
        <div class="cc-dlg-head"><b>${esc(DRAW_TITLE[t])}</b><button type="button" data-ddclose aria-label="إغلاق">✕</button></div>
        <div class="cc-dlg-tabs" role="tablist">${tabBtn('style', 'نمط')}${tabBtn('coords', 'إحداثيات')}</div>
        <div class="cc-dlg-body">${content}</div>
        <div class="cc-dlg-foot"><button type="button" data-ddreset>الإعدادات الافتراضية</button><button type="button" data-ddcancel>إلغاء</button><button type="button" data-ddok class="cc-dlg-ok">موافق</button></div>
      </div>`;
    }
    // backup: حالة الرسوم قبل الفتح. الرسم الجديد (نص) يمرّ به قبل أن يُكتب، فيُلغى إن أُغلقت النافذة فارغة
    function openDrawDialog(index, backup = null) {
      if (!drawings[index]) return;
      closeFlyout();
      ddState = { index, tab: 'style', backup: backup ?? snap(), fresh: backup !== null };
      renderDrawDialog(); ddlg.hidden = false;
      (ddlg.querySelector('[data-dd="text"]') || ddlg.querySelector('[data-ddtab="style"]'))?.focus();
    }
    function closeDrawDialog(keep) {
      if (!ddState) return;
      const { index, backup, fresh } = ddState;
      ddState = null; ddlg.hidden = true; ddlg.innerHTML = '';
      if (keep && !(fresh && !drawings[index]?.text)) {
        if (JSON.stringify(backup) !== JSON.stringify(drawings)) record(backup);
        saveDrawings(symbol, drawings);
        select(index < drawings.length ? index : -1);
      } else {
        drawings = backup;
        select(-1);
      }
      paintDrawings();
    }
    ddlg.addEventListener('input', event => {
      if (!ddState) return;
      const d = drawings[ddState.index], t = event.target;
      if (!d) return;
      const key = t.dataset.dd, cp = t.dataset.dcp;
      if (cp) {
        const v = Number(t.value);
        if (t.value === '' || !Number.isFinite(v) || v <= 0) return;
        if (cp === 'price') d.price = v; else if (cp === 'chan') d.off = v - d.a.price; else d[cp].price = v;
      } else if (key === 'text') d.text = t.value;
      else if (key) d.style = { ...(d.style || {}), [key]: t.type === 'checkbox' ? t.checked : (key === 'width' || key === 'size') ? Number(t.value) : t.value };
      else return;
      paintDrawings();
    });
    ddlg.addEventListener('click', event => {
      if (!ddState) return;
      if (event.target === ddlg || event.target.closest('[data-ddclose],[data-ddcancel]')) { closeDrawDialog(false); return; }
      if (event.target.closest('[data-ddok]')) { closeDrawDialog(true); return; }
      const tab = event.target.closest('[data-ddtab]');
      if (tab) { ddState.tab = tab.dataset.ddtab; renderDrawDialog(); ddlg.querySelector(`[data-ddtab="${ddState.tab}"]`)?.focus(); return; }
      if (event.target.closest('[data-ddfib]')) { closeDrawDialog(true); toggleFibSettings(true); return; }
      if (event.target.closest('[data-ddreset]')) { const d = drawings[ddState.index]; if (d) delete d.style; renderDrawDialog(); paintDrawings(); }
    });
    ddlg.addEventListener('keydown', event => {
      if (!ddState) return;
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeDrawDialog(false); }
      else if (event.key === 'Enter' && event.target.tagName === 'INPUT' && event.target.type !== 'color') { event.preventDefault(); closeDrawDialog(true); }
    });

    const SHORTCUT_MOD = event => event.ctrlKey || event.metaKey;
    document.addEventListener('keydown', event => {
      if (!box.isConnected || !dlg.hidden || !ddlg.hidden || /^(INPUT|SELECT|TEXTAREA)$/.test(event.target?.tagName)) return;
      if (event.key === 'Escape' && !flyout.hidden) { closeFlyout(); return; }
      if (event.key === 'Escape' && !more.hidden) { closeMore(); return; }
      if (event.key === 'Escape') { if (state.tool) setTool(null); else if (selected >= 0) select(-1); else if (selInd) selectInd(null); else if (isFull()) setFull(false); }
      if ((event.key === 'Delete' || event.key === 'Backspace') && selInd && selected < 0 && !state.tool) { event.preventDefault(); removeInd(selInd); return; }
      // التراجع والإعادة كما في TradingView: Ctrl+Z وCtrl+Shift+Z وCtrl+Y (وكذلك ⌘ على ماك)
      if (SHORTCUT_MOD(event) && !event.altKey && event.code === 'KeyZ') { event.preventDefault(); if (event.shiftKey) redo(); else undo(); return; }
      if (SHORTCUT_MOD(event) && !event.altKey && event.code === 'KeyY') { event.preventDefault(); redo(); return; }
      // نسخ ولصق الرسم: Ctrl/⌘ + C على الرسم المحدد، ثم Ctrl/⌘ + V (عند المؤشر)
      if (SHORTCUT_MOD(event) && !event.altKey && !event.shiftKey && !state.tool) {
        if (event.code === 'KeyC' && selected >= 0) { event.preventDefault(); copySelected(); return; }
        if (event.code === 'KeyV' && drawClip && chart) { event.preventDefault(); pasteClip(); return; }
      }
      // Alt/⌥ + R كما في TradingView (الحرف بالموضع حتى يعمل مع لوحة المفاتيح العربية و⌥ في ماك)
      if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.code === 'KeyR') { event.preventDefault(); resetView(); return; }
      // حرف F وحده يبدّل ملء الشاشة (بموضع المفتاح حتى يعمل مع لوحة المفاتيح العربية)، وAlt + F يبقى لفيبوناتشي
      if (!event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.repeat && event.code === 'KeyF') { event.preventDefault(); setFull(!isFull()); return; }
      // اختصارات أدوات الرسم (Alt/⌥ + T وH وJ وV وF، وAlt + Shift + R للمستطيل)
      if (event.altKey && !event.ctrlKey && !event.metaKey && chart) {
        const hit = Object.entries(SHORTCUTS).find(([, k]) => k[0] === event.code && !!k[2] === event.shiftKey);
        if (hit) { event.preventDefault(); setTool(state.tool === hit[0] ? null : hit[0]); return; }
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && selected >= 0 && !state.tool) { event.preventDefault(); deleteSelected(); }
    });

    /* ---------- إعدادات فيبوناتشي ---------- */
    function renderFibSettings() {
      const opt = (value, label, current) => `<option value="${value}"${value === current ? ' selected' : ''}>${label}</option>`;
      const check = (key, label) => `<label class="cc-fs-check"><input type="checkbox" data-fib-opt="${key}"${fib[key] ? ' checked' : ''}>${label}</label>`;
      fibPanel.innerHTML = `
        <div class="cc-fs-head"><b>إعدادات فيبوناتشي</b><span>تُطبّق على كل رسوم فيبوناتشي وتُحفظ في هذا المتصفح</span><button type="button" data-fib-reset>الإعدادات الافتراضية</button><button type="button" data-fib-close aria-label="إغلاق">✕</button></div>
        <div class="cc-fs-levels">${fib.levels.map((level, i) => `<div class="cc-fs-level"><input type="checkbox" data-fib-on="${i}"${level.on ? ' checked' : ''} aria-label="تفعيل المستوى"><input type="number" step="0.001" value="${level.value}" data-fib-value="${i}" aria-label="قيمة المستوى" dir="ltr"><input type="color" value="${level.color}" data-fib-color="${i}" aria-label="لون المستوى"></div>`).join('')}</div>
        <div class="cc-fs-options">
          ${check('trend', 'خط الاتجاه')}${check('background', 'الخلفية')}${check('reverse', 'انعكاس')}${check('prices', 'أسعار')}${check('showLevels', 'مستويات')}
          <label>عرض المستويات <select data-fib-opt="levelsAs">${opt('percent', 'نسب مئوية', fib.levelsAs)}${opt('values', 'قيم', fib.levelsAs)}</select></label>
          <label>العناوين <select data-fib-opt="labels">${opt('right', 'يمين', fib.labels)}${opt('left', 'يسار', fib.labels)}</select></label>
          <label>تمديد <select data-fib-opt="extend">${opt('none', 'لا تقم بالتمديد', fib.extend)}${opt('right', 'لليمين', fib.extend)}${opt('left', 'لليسار', fib.extend)}${opt('both', 'للجهتين', fib.extend)}</select></label>
        </div>`;
    }
    fibPanel.addEventListener('input', event => {
      const t = event.target, i = Number(t.dataset.fibOn ?? t.dataset.fibValue ?? t.dataset.fibColor);
      if (t.dataset.fibOn != null) fib.levels[i].on = t.checked;
      else if (t.dataset.fibValue != null) { const v = parseFloat(t.value); if (Number.isFinite(v)) fib.levels[i].value = v; }
      else if (t.dataset.fibColor != null) fib.levels[i].color = t.value;
      else if (t.dataset.fibOpt) fib[t.dataset.fibOpt] = t.type === 'checkbox' ? t.checked : t.value;
      else return;
      saveFib(); overlay.redraw();
    });
    fibPanel.addEventListener('click', event => {
      if (event.target.closest('[data-fib-close]')) toggleFibSettings(false);
      if (event.target.closest('[data-fib-reset]')) { fib = structuredClone(FIB_DEFAULT); saveFib(); renderFibSettings(); overlay.redraw(); }
    });
    function toggleFibSettings(open = fibPanel.hidden) {
      if (open) renderFibSettings();
      fibPanel.hidden = !open;
      panel.querySelector('[data-fibset]')?.setAttribute('aria-expanded', String(open));
    }

    /* ---------- الشريط الجانبي: قوائم المغناطيس والمؤشرات، والتلميحات، والقفل والإخفاء ---------- */
    // قائمة مجموعة أدوات: أقسام بعناوين، وفي كل صف أيقونة الأداة واسمها واختصارها ونجمة المفضلة
    function groupMenu(id) {
      const group = TOOL_GROUPS.find(g => g.id === id);
      const row = tool => `<div class="cc-row" role="none"><button type="button" role="menuitem" data-tool="${tool}" aria-pressed="${state.tool === tool}"><span class="cc-ri">${ICONS[tool]}</span><span class="cc-rn">${esc(FLY_NAME[tool] ?? TOOLS.find(([t]) => t === tool)?.[1])}</span><kbd dir="ltr">${shortcutLabel(tool)}</kbd></button><button type="button" class="cc-star" data-fav="${tool}" aria-pressed="${state.fav.includes(tool)}" aria-label="إضافة إلى المفضلة" title="إضافة إلى المفضلة أو إزالتها">${ICON_STAR}</button></div>`;
      return group.sections.map(([title, tools], i) => `${i ? '<hr>' : ''}<b class="cc-fl-title">${esc(title)}</b>${tools.map(row).join('')}`).join('');
    }
    // شريط الأدوات المفضلة العائم فوق الشارت (يُفتح من النجمة أسفل الشريط الجانبي)
    function renderFavBar() {
      const bar = panel.querySelector('.cc-favbar'); if (!bar) return;
      bar.innerHTML = state.fav.map(tool => `<button type="button" data-tool="${tool}" aria-pressed="${state.tool === tool}" aria-label="${esc(TOOLS.find(([t]) => t === tool)?.[1])}" title="${esc(TOOLS.find(([t]) => t === tool)?.[1])}">${ICONS[tool]}</button>`).join('');
      bar.hidden = !state.favBar || !state.fav.length;
      panel.querySelector('.cc-main').classList.toggle('cc-with-favorites', !bar.hidden);
    }
    function closeFlyout() {
      flyout.hidden = true; flyout.dataset.kind = '';
      sideBar.querySelectorAll('[data-menu]').forEach(x => x.setAttribute('aria-expanded', 'false'));
    }
    function openFlyout(kind, button) {
      if (!flyout.hidden && flyout.dataset.kind === kind) { closeFlyout(); return; }
      const row = (attr, id, on, inner) => `<button type="button" role="menuitemcheckbox" data-${attr}="${id}" aria-pressed="${on}">${inner}</button>`;
      flyout.innerHTML = kind.startsWith('grp:') ? groupMenu(kind.slice(4)) : kind === 'trash' ? trashMenu() : kind === 'magnet'
        ? `<b>المغناطيس</b>${MAGNETS.map(([id, t]) => row('magnet', id, state.magnet === id, `<span>${t}<small>${id === 'weak' ? 'يلصق النقطة بأقرب سعر في الشمعة حين يقترب المؤشر منه' : id === 'strong' ? 'يلصق النقطة دائمًا بأقرب سعر (افتتاح، أعلى، أدنى، إغلاق)' : 'النقطة حيث المؤشر تمامًا'}</small></span>`)).join('')}`
        : `<b>المؤشرات الفنية</b>${INDICATORS.map(x => { const p = Object.values(indCfg[x.id].plots)[0]; return row('ind', x.id, state.ind.has(x.id), `<i style="background:${p.color || p.colors?.[0] || colors?.muted || '#9da7b2'}"></i><span>${esc(indTitle(x.id))}</span>`); }).join('')}`;
      flyout.dataset.kind = kind; flyout.hidden = false; tip.hidden = true;
      sideBar.querySelectorAll('[data-menu]').forEach(x => x.setAttribute('aria-expanded', String(x === button)));
      // بجانب الزر، ولا تتجاوز أسفل منطقة الشارت
      const top = (button.closest('.cc-grp') || button).getBoundingClientRect().top - body.getBoundingClientRect().top;
      flyout.style.maxHeight = `${body.clientHeight}px`;
      flyout.style.top = `${Math.max(0, Math.min(top, body.clientHeight - flyout.offsetHeight))}px`;
    }
    document.addEventListener('pointerdown', event => {
      if (!flyout.hidden && body.isConnected && !flyout.contains(event.target) && !event.target.closest?.('[data-menu]')) closeFlyout();
    });
    sideBar.addEventListener('pointerover', event => {
      const b = event.target.closest('button[data-tip]');
      if (!b || event.pointerType !== 'mouse' || (!flyout.hidden && b.dataset.menu === flyout.dataset.kind)) { tip.hidden = true; return; }
      tip.textContent = b.dataset.tip; tip.hidden = false;
      tip.style.top = `${b.getBoundingClientRect().top - body.getBoundingClientRect().top + b.offsetHeight / 2}px`;
    });
    sideBar.addEventListener('pointerleave', () => { tip.hidden = true; });
    sideBar.addEventListener('scroll', () => { tip.hidden = true; });
    const setSide = (attr, svgIcon, label, on) => {
      const b = sideBar.querySelector(`[${attr}]`); if (!b) return;
      b.innerHTML = svgIcon; b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', label); b.dataset.tip = label;
      if (!tip.hidden) tip.textContent = label;
    };
    function setLocked(on) {
      state.locked = on; if (on && selected >= 0) select(-1);
      setSide('data-lock', on ? ICONS.lock : ICONS.unlock, LOCK_TIP(on), on); saveSettings();
    }
    function setHidden(on) {
      state.hidden = on; if (on && selected >= 0) select(-1);
      setSide('data-hide', on ? ICONS.eyeOff : ICONS.eye, HIDE_TIP(on), on); saveSettings();
      if (chart) paintDrawings();
    }

    /* ---------- البحث عن سهم ---------- */
    let stockList = [], matches = [], active = 0;
    loadStockList().then(list => { stockList = list; const me = list.find(x => x.symbol === String(symbol)); if (me) panel.querySelector('.cc-search-name').textContent = me.name; if (!home.name) home.name = list.find(x => x.symbol === home.symbol)?.name; });
    function markActive() {
      searchList.querySelectorAll('[data-pick]').forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
      const li = searchList.children[active];
      if (li?.dataset.pick) { li.scrollIntoView({ block: 'nearest' }); searchInput.setAttribute('aria-activedescendant', li.id); }
    }
    function renderMatches() {
      matches = searchStocks(stockList, searchInput.value); active = 0;
      searchList.innerHTML = matches.length
        ? matches.map(x => `<li role="option" id="cc-opt-${x.symbol}" data-pick="${esc(x.symbol)}" aria-selected="false"${x.symbol === String(symbol) ? ' class="cc-current"' : ''}><bdi class="cc-sym">${esc(x.symbol)}</bdi><span>${esc(x.name)}</span><small>${esc(x.sector)}</small></li>`).join('')
        : `<li class="cc-none">${stockList.length ? 'لا توجد نتائج مطابقة' : 'جار تحميل قائمة الأسهم…'}</li>`;
      markActive();
    }
    function openSearch(open) {
      searchPop.hidden = !open; searchBtn.setAttribute('aria-expanded', String(open));
      if (!open) return;
      searchInput.value = ''; renderMatches(); searchInput.focus();
      if (!stockList.length) loadStockList().then(list => { stockList = list; if (!searchPop.hidden) renderMatches(); });
    }
    function pick(sym) {
      const target = stockList.find(x => x.symbol === sym);
      if (!target) return;
      if (target.symbol === String(symbol)) { openSearch(false); return; }
      openSearch(false);
      show(target.symbol, { name: target.name, page: target.page });
    }
    // يبدّل الشارت إلى سهم آخر في المكان نفسه (مع ملء الشاشة إن كان مفعّلًا)، وبقية الصفحة لسهمها
    async function show(sym, away = {}) {
      const button = panel.querySelector('.cc-search-btn b'); if (button) button.textContent = sym;
      const next = sym === home.symbol ? home.file : await loadCandleFile(sym);
      if (!box.isConnected) return;
      if (!next) { if (button) button.textContent = String(symbol); hint.textContent = `لا تتوفر شموع للسهم ${sym} بعد`; hint.hidden = false; return; }
      mount(panel, next, { home, away, keepFull: isFull() });
    }
    searchInput.addEventListener('input', renderMatches);
    searchInput.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); if (matches.length) { active = (active + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length; markActive(); } }
      else if (event.key === 'Enter') { event.preventDefault(); if (matches[active]) pick(matches[active].symbol); }
      else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); openSearch(false); searchBtn.focus(); }
    });
    searchList.addEventListener('click', event => { const li = event.target.closest('[data-pick]'); if (li) pick(li.dataset.pick); });
    searchList.addEventListener('pointermove', event => { const li = event.target.closest('[data-pick]'); const i = li ? [...searchList.children].indexOf(li) : -1; if (i >= 0 && i !== active) { active = i; markActive(); } });
    document.addEventListener('pointerdown', event => {
      if (!searchPop.hidden && searchPop.isConnected && !searchPop.contains(event.target) && !searchBtn.contains(event.target)) openSearch(false);
    });

    function setTool(tool) {
      state.tool = tool; pending = null; pending2 = null; preview = null; hover = null;
      if (tool && selected >= 0) select(-1);
      // زر المجموعة يعرض آخر أداة استُخدمت منها ويُشغّلها بنقرة
      const group = tool && groupOf(tool);
      if (group && state.last[group.id] !== tool) { state.last[group.id] = tool; saveSettings(); }
      for (const g of TOOL_GROUPS) {
        const main = sideBar.querySelector(`[data-grp-main="${g.id}"]`), last = state.last[g.id] ?? g.tools[0], name = TOOLS.find(([id]) => id === last)?.[1] ?? '';
        if (main) { main.dataset.tool = last; main.innerHTML = ICONS[last]; main.setAttribute('aria-label', name); main.dataset.tip = name; }
        sideBar.querySelector(`[data-group="${g.id}"]`)?.toggleAttribute('data-active', g.tools.includes(tool));
      }
      // أثناء الرسم لا يتحرك الشارت بالسحب ولا يتكبّر، حتى لا يتعارض مع تحديد النقاط
      chart?.applyOptions({ handleScroll: !tool, handleScale: !tool });
      overlay.redraw();
      panel.querySelectorAll('[data-tool]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.tool === tool)));
      panel.querySelector('[data-cursor]')?.setAttribute('aria-pressed', String(!tool));
      renderFavBar();
      if (tool && state.hidden) setHidden(false); // الرسم الجديد يحتاج أن تكون الرسوم ظاهرة
      box.classList.toggle('cc-drawing', !!tool);
      applyCrosshair();
      positionFtb();
    }

    panel.addEventListener('click', event => {
      const b = event.target.closest('[data-trade],[data-home],[data-adj],[data-divmarks],[data-type],[data-interval],[data-crange],[data-ind],[data-tool],[data-tdel],[data-undo],[data-redo],[data-fibset],[data-magnet],[data-reset],[data-full],[data-cursor],[data-menu],[data-lock],[data-hide],[data-search],[data-fav],[data-stay],[data-favbar]'); if (!b) return;
      if (b.hasAttribute('data-search')) { openSearch(searchPop.hidden); return; }
      if (b.dataset.trade) { PF?.openTrade({ side: b.dataset.trade, symbol: String(symbol), fallback: raw.length ? { price: raw.at(-1).close, date: raw.at(-1).time } : null }); return; }
      if (b.hasAttribute('data-home')) { show(home.symbol); return; }
      if (!chart) return;
      if (b.dataset.menu) { openFlyout(b.dataset.menu, b); return; }
      if (b.dataset.fav) {
        const id = b.dataset.fav;
        state.fav = state.fav.includes(id) ? state.fav.filter(x => x !== id) : [...state.fav, id];
        panel.querySelectorAll(`[data-fav="${id}"]`).forEach(x => x.setAttribute('aria-pressed', String(state.fav.includes(id))));
        saveSettings(); renderFavBar(); return;
      }
      if (b.hasAttribute('data-stay')) { state.stay = !state.stay; b.setAttribute('aria-pressed', String(state.stay)); saveSettings(); return; }
      if (b.hasAttribute('data-favbar')) { state.favBar = !state.favBar; b.setAttribute('aria-pressed', String(state.favBar)); saveSettings(); renderFavBar(); return; }
      if (b.dataset.tdel) { deleteAction(b.dataset.tdel); return; }
      if (b.hasAttribute('data-cursor')) { setTool(null); return; }
      if (b.hasAttribute('data-lock')) { setLocked(!state.locked); return; }
      if (b.hasAttribute('data-hide')) { setHidden(!state.hidden); return; }
      if (b.hasAttribute('data-reset')) { resetView(); return; }
      if (b.hasAttribute('data-full')) { setFull(!isFull()); return; }
      if (b.hasAttribute('data-fibset')) { toggleFibSettings(); return; }
      if (b.hasAttribute('data-undo')) { undo(); return; }
      if (b.hasAttribute('data-redo')) { redo(); return; }
      if (b.dataset.magnet) { state.magnet = b.dataset.magnet; panel.querySelectorAll('[data-magnet]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.magnet === state.magnet))); sideBar.querySelector('[data-menu="magnet"]')?.setAttribute('aria-pressed', String(state.magnet !== 'off')); saveSettings(); applyCrosshair(); closeFlyout(); return; }
      let keep = true;
      if (b.dataset.tool) { closeFlyout(); setTool(state.tool === b.dataset.tool ? null : b.dataset.tool); return; }
      if (b.dataset.adj) { state.adj = !state.adj; b.setAttribute('aria-pressed', String(state.adj)); }
      if (b.dataset.divmarks) { state.divMarks = !state.divMarks; b.setAttribute('aria-pressed', String(state.divMarks)); }
      if (b.dataset.type) state.type = b.dataset.type;
      if (b.dataset.interval) { chooseInterval(b.dataset.interval); return; }
      if (b.dataset.crange) { state.range = b.dataset.crange; keep = false; }
      if (b.dataset.ind) { if (state.ind.has(b.dataset.ind)) state.ind.delete(b.dataset.ind); else state.ind.add(b.dataset.ind); }
      for (const [attr, key] of [['type', 'type'], ['interval', 'interval'], ['crange', 'range']]) panel.querySelectorAll(`[data-${attr}]`).forEach(x => x.setAttribute('aria-pressed', String(x.dataset[attr] === state[key])));
      panel.querySelectorAll('[data-ind]').forEach(x => x.setAttribute('aria-pressed', String(state.ind.has(x.dataset.ind))));
      saveSettings();
      { const head = panel.querySelector('.cc-head-int'); if (head) head.textContent = INTERVALS.find(([id]) => id === state.interval)?.[1] ?? ''; }
      build(keep);
    });

    const theme = new MutationObserver(() => { if (!chart) return; colors = palette(panel); build(true); });
    current = { destroy({ keepFull = false } = {}) {
      disposed = true; cancelAnimationFrame(extendFrame); controller?.abort(); clearInterval(heartbeat); clearTimeout(pollTimer); clearTimeout(officialTimer);
      document.removeEventListener('visibilitychange', resume);
      if (isFull() && !keepFull) setFull(false); document.removeEventListener('fullscreenchange', onFullscreenChange); theme.disconnect(); resizeWatch.disconnect(); window.removeEventListener('portfolio-change', onPortfolio); window.removeEventListener('storage', onPortfolioStorage); chart?.remove(); chart = null; } };
    Promise.all([loadLib(), loadPortfolio()]).then(([lib, pf]) => {
      if (disposed || !box.isConnected) return;
      LWC = lib; colors = palette(panel); PF = pf; renderTrade();
      setTool(null);
      build(false);
      document.addEventListener('visibilitychange', resume);
      chooseInterval(preferred);
      refreshOfficial();
      if (keepFull) setFull(true);
      try { if (sessionStorage.getItem('cc-full')) { sessionStorage.removeItem('cc-full'); setFull(true); } } catch { /* ignore */ }
      theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }).catch(() => { box.innerHTML = '<p class="cq-empty">تعذر تحميل مكتبة الشارت.</p>'; });
  }

  // الحسابات مكشوفة للاختبارات
  window.CompanyChart = { mount, load: loadCandleFile, portfolio: loadPortfolio, indexEntry: INDEX_ENTRY, calc: { minuteSpan, minuteScale, minuteWindow, joinCandles, adjustDividends, dividendFactors, group, sma, ema, rma, wma, maOf, bollinger, rsi, macd, fibLevels, FIB_DEFAULT, nearestPrice, IND_DEFAULT, mergeInd, indParams, srcOf, histColorIndex, crosshairDate, norm, searchStocks, SECTOR_PAGES, rangeLabel, addPeriods, periodsBetween, futurePeriods } };
})();
