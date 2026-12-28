const columns = [
  ['symbol','رمز السهم','symbol'],['name','اسم الشركة','name'],['price','سعر السهم','price'],['day','تغير اليوم','day'],
  ['eps','ربحية السهم','eps'],['pe','مكرر الأرباح','pe'],['bookValue','القيمة الدفترية','bv'],
  ['pb','مكرر القيمة الدفترية','pb'],['dividendYield','عائد التوزيع','yield'],['week52Position','آخر 52 أسبوع','week52'],['marketCap','القيمة السوقية','mcap'],['tradedValue','القيمة المتداولة (مليون)','tval'],['ytd','الأداء منذ بداية السنة','ytd'],['month3','تغير 3 أشهر','3m'],
  ['month6','تغير 6 أشهر','6m'],['year1','تغير سنة','1y']
];
// «موعد النتائج»: تصفية الجدول حسب الموعد المتوقع لإعلان النتائج (earnings-calendar/index.json،
// scripts/build-earnings-calendar.py). عند التصفية يظهر عمود «موعد النتائج» ويُرتب الجدول بالأقرب.
const EARN_COL = ['earnDate','موعد النتائج','earn'];
// «كل المواعيد» يعرض كل شركة لها سجل مرتبة بموعدها، فلا تختفي شركة موعدها بعيد (مجموعة تداول مثلًا).
const EARN_FILTERS = [['all','الكل'],['d7','خلال 7 أيام'],['d30','خلال 30 يومًا'],['d90','خلال 90 يومًا'],['upcoming','كل المواعيد'],['recent','أعلنت آخر 30 يومًا'],['late','متأخرة']];
let earnFilter = 'all', earnings = new Map();
const riyadhToday = () => new Date(Date.now()+3*3600e3).toISOString().slice(0,10);
const earnDays = (a,b) => Math.round((Date.parse(`${b}T00:00:00Z`)-Date.parse(`${a}T00:00:00Z`))/864e5);
const earnDmy = s => `${s.slice(8,10)}/${s.slice(5,7)}/${s.slice(0,4)}`;
const earnPeriod = e => e.q===4?`السنوية ${e.fy}`:`الربع ${e.q} ${e.fy}`;
function earnMatch(stock,filter=earnFilter){
  if(filter==='all')return true;
  const e=earnings.get(stock.symbol);if(!e)return false;
  const today=riyadhToday(),toNext=earnDays(today,e.d);
  if(filter==='upcoming')return true;
  if(filter==='recent'){const ago=earnDays(e.last,today);return ago>=0&&ago<=30;}
  if(filter==='late')return earnDays(today,e.hi)<0;
  return toNext>=0&&toNext<=({d7:7,d30:30,d90:90})[filter];
}
const viewColumns = () => earnFilter==='all'?columns:[...columns,EARN_COL];
function earnCell(stock){
  const e=earnings.get(stock.symbol);
  if(!e)return '<td class="earn-cell"><span class="missing">—</span></td>';
  const today=riyadhToday(),n=earnDays(today,e.d),title=`الموعد المتوقع لنتائج ${earnPeriod(e)}: ${earnDmy(e.d)} · النطاق ${earnDmy(e.lo)} إلى ${earnDmy(e.hi)} · ثقة ${e.conf} · آخر إعلان ${earnDmy(e.last)}. تقدير من سجل الشركة وليس موعدًا رسميًا.`;
  if(earnFilter==='recent')return `<td class="earn-cell" title="${escapeHtml(title)}"><span class="num">${earnDmy(e.last)}</span><small>أعلنت قبل ${earnDays(e.last,today)} يوم</small></td>`;
  const late=earnDays(today,e.hi)<0;
  return `<td class="earn-cell" title="${escapeHtml(title)}"><span class="num${late?' down':''}">${earnDmy(e.d)}</span><small>${late?`متأخرة ${-n} يوم`:n===0?'اليوم':`بعد ${n} يوم`} · ${earnPeriod(e)} · <i class="earn-conf c-${e.conf==='عالية'?3:e.conf==='متوسطة'?2:1}"></i>${e.conf}</small></td>`;
}
function earnButtons(){
  const el=$('earn-filter');if(!el)return;
  const all=allStocks();
  el.innerHTML=EARN_FILTERS.map(([id,label])=>{const n=id==='all'?null:all.filter(s=>earnMatch(s,id)).length;return `<button type="button" data-earn="${id}" aria-pressed="${earnFilter===id}"${n===0?' class="empty"':''}>${label}${n==null?'':` <b>${n}</b>`}</button>`;}).join('');
}
async function loadEarnings(){
  try{
    const r=await fetch('earnings-calendar/index.json',{cache:'no-cache'});
    if(!r.ok)return;
    const doc=await r.json();
    earnings=new Map((doc.companies||[]).map(c=>[c.s,c]));
    if(data)render();
  }catch{}
}
const numberFormat = new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const integerFormat = new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
const epsFormat = new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const timeFormat = new Intl.DateTimeFormat('ar-SA',{timeZone:'Asia/Riyadh',hour:'2-digit',minute:'2-digit'});
let data, financialMap, activeSector = null, query = '', sortBySector = new Map([['all',{key:'marketCap',dir:-1}]]), epsMode = 'recurring', refreshRunning = false, pricesRefreshRunning = false, priceRefreshError = '';
const financials = new Map();
// Main groups for the two-level sector picker. Sectors not listed fall under «أخرى».
const SECTOR_GROUPS = [
  ['المالية',['البنوك','التمويل','التأمين','الخدمات المالية','أسواق الاوراق المالية']],
  ['الطاقة والمواد',['النفط و الغاز','البتروكيماويات','المرافق والطاقة','المواد الاساسية','الاسمنت','التعدين والمعادن','المنتجات الزجاجية']],
  ['الصناعة والخدمات',['الصناعات التحويلية','متعددة الأنشطة','النقل','خدمات الاعمال']],
  ['الاستهلاك',['تجارة و تجزئة','السلع الاستهلاكية','الأغذية والمشروبات','الزراعة','الفنادق و السياحة','المراكز الرياضية','التعليم و التدريب','وسائل الاعلام']],
  ['الصحة',['الرعاية الصحية','خدمات الرعاية الصحية','موردي الادوية']],
  ['العقار',['العقارات','الصناديق العقارية المتداولة']],
  ['التقنية والاتصالات',['الاتصالات','تقنية المعلومات']]
];
let sectorGroup = null;
// Favourites (watchlist): symbols kept in this browser only.
const FAVORITES_KEY = 'saudi-sectors-favorites';
function loadFavorites(){
  try{const list=JSON.parse(localStorage.getItem(FAVORITES_KEY)||'[]');return new Set(Array.isArray(list)?list.map(String):[]);}
  catch{return new Set();}
}
let favorites = loadFavorites(), favoritesView = false;
function saveFavorites(){try{localStorage.setItem(FAVORITES_KEY,JSON.stringify([...favorites]));}catch{/* storage unavailable */}}
function favoriteButton(stock){
  const on=favorites.has(stock.symbol);
  return `<button type="button" class="fav-toggle${on?' on':''}" data-fav="${escapeHtml(stock.symbol)}" aria-pressed="${on}" aria-label="${on?'إزالة':'إضافة'} ${escapeHtml(stock.name)} ${on?'من':'إلى'} المفضلة" title="${on?'إزالة من المفضلة':'إضافة إلى المفضلة'}">${on?'★':'☆'}</button>`;
}
function toggleFavorite(symbol){
  if(favorites.has(symbol))favorites.delete(symbol);else favorites.add(symbol);
  saveFavorites();
  if(favoritesView){
    const wrap=document.querySelector('#sector-fav .table-wrap'),scroll=wrap?.scrollLeft;
    render();
    const next=document.querySelector('#sector-fav .table-wrap');if(next&&scroll!=null)next.scrollLeft=scroll;
    return;
  }
  // Elsewhere, update the stars in place so the table keeps its scroll position.
  const stock=allStocks().find(s=>s.symbol===symbol);
  for(const button of document.querySelectorAll('[data-fav]'))if(button.dataset.fav===symbol&&stock)button.outerHTML=favoriteButton(stock);
  nav();
}
globalThis.addEventListener?.('storage',event=>{if(event.key===FAVORITES_KEY){favorites=loadFavorites();if(data)render();}});
function sectorGroups(){
  const known=new Set(SECTOR_GROUPS.flatMap(group=>group[1]));
  const groups=SECTOR_GROUPS.map(([label,names])=>({label,indexes:names.map(name=>data.sectors.findIndex(sector=>sector.name===name)).filter(index=>index>=0)})).filter(group=>group.indexes.length);
  const rest=data.sectors.map((sector,index)=>known.has(sector.name)?-1:index).filter(index=>index>=0);
  if(rest.length)groups.push({label:'أخرى',indexes:rest});
  return groups;
}
function groupOfSector(index){return sectorGroups().findIndex(group=>group.indexes.includes(index));}
const $ = id => document.getElementById(id);
const escapeHtml = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalized = value => String(value ?? '').normalize('NFKD').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase().trim();
const numeric = (n, digits=2) => n == null ? '<span class="missing">—</span>' : `<span class="num">${digits===3?epsFormat.format(n):numberFormat.format(n)}</span>`;
const percent = (n, signed=true) => n == null ? '<span class="missing">—</span>' : `<span class="num ${signed?(n>0?'up':n<0?'down':'flat'):'dividend-yield'}">${signed&&n>0?'+':''}${numberFormat.format(n)}%</span>`;
const pe = stock => stock.pe != null ? numeric(stock.pe) : stock.eps != null && stock.eps < 0 ? '<span class="loss">خاسرة</span>' : '<span class="missing">—</span>';
const allStocks = () => data.sectors.flatMap(s => s.stocks);
const safeNumber = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);

// The range is displayed high on the left and low on the right, as in the
// reference. Sorting uses the current price's position from low to high.
function range52Position(stock){
  const low=safeNumber(stock.week52Low),high=safeNumber(stock.week52High),price=safeNumber(stock.price);
  if(low==null||high==null||price==null||low<=0||high<low||price<=0)return null;
  if(high===low)return price===low?0.5:price>high?1:0;
  return Math.max(0,Math.min(1,(price-low)/(high-low)));
}
function range52(stock){
  const low=safeNumber(stock.week52Low),high=safeNumber(stock.week52High);
  if(low==null||high==null||low<=0||high<low)return '<span class="missing" title="نطاق آخر 52 أسبوعًا غير متاح">—</span>';
  const price=safeNumber(stock.price),position=range52Position(stock);
  const checked=stock.week52CheckedAt?new Date(stock.week52CheckedAt):null;
  const checkedLabel=checked&&!Number.isNaN(checked.getTime())?new Intl.DateTimeFormat('ar-SA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(checked):null;
  const title=`أعلى سعر: ${numberFormat.format(high)}، أدنى سعر: ${numberFormat.format(low)}${position==null?'؛ السعر الحالي غير متاح':`، السعر الحالي: ${numberFormat.format(price)}`}${stock.week52Source?`؛ المصدر: ${stock.week52Source}`:''}${checkedLabel?`؛ آخر فحص: ${checkedLabel}`:''}`;
  const marker=position==null?'':`<span class="range52-marker" style="left:${((1-position)*100).toFixed(2)}%"></span>`;
  return `<div class="range52" role="img" aria-label="${escapeHtml(title)}" title="${escapeHtml(title)}"><div class="range52-track">${marker}</div><div class="range52-labels" aria-hidden="true"><span>${numberFormat.format(high)}</span><span>${numberFormat.format(low)}</span></div></div>`;
}

function periodValid(period){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(period || ''))return false;
  const day=new Date(`${period}T12:00:00`);
  return !Number.isNaN(day.getTime()) && day <= new Date() && day >= new Date('2020-01-01T00:00:00');
}
function today(){
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
}
const sourceDate = record=>{
  return record.dateKind==='checked' ? `فُحصت بيانات الشركة في ${record.period}؛ تاريخ تحديث القطاع لدى أرقام غير صالح` : `آخر تحديث للقطاع ${record.period}`;
}
const displayDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value||'') ? value.split('-').reverse().join('.') : /^\d{2}\.\d{2}\.\d{4}$/.test(value||'') ? value : null;
const providerLabel = value => value==='Saudi Exchange'?'تداول السعودية':value==='TradingView'?'تريدينغ فيو':value==='Yahoo Finance'?'Yahoo Finance':value==='Argaam'?'أرقام':value||'مصدر غير محدد';
const snapshotLabel = () => displayDate(data.priceSource?.mode==='close' ? data.priceSource.officialDate || data.priceDate : data.priceSource?.observedDate || data.priceDate) || '—';
const timestamp = value => value ? new Date(value).getTime() : NaN;
const updateTime = value => {if(!value)return null;const date=new Date(value);return Number.isNaN(date.getTime())?null:timeFormat.format(date)};
const checkedLabel = value => {const date=new Date(value);return !value||Number.isNaN(date.getTime())?null:`${new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(date)} ${timeFormat.format(date)} بتوقيت الرياض`};
// Usual Saudi cash-equity hours, including the closing auction / trade-at-last.
// This is a freshness warning, not a claim that a session is currently open.
function isMarketHours(now=new Date()){
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Riyadh',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
  const part=type=>parts.find(p=>p.type===type)?.value;
  const minutes=Number(part('hour'))*60+Number(part('minute'));
  return !['Fri','Sat'].includes(part('weekday')) && minutes>=10*60 && minutes<15*60+20;
}
function paintPriceStatus(){
  const source=data?.priceSource||{},messages=[];
  if(source.warning)messages.push(source.warning);
  if(source.unavailableSymbols>0)messages.push(`السعر غير متاح لـ ${source.unavailableSymbols} سهمًا.`);
  const checked=checkedLabel(source.checkedAt);
  messages.push(checked?`آخر فحص لنسخة الأسعار: ${checked}.`:'وقت آخر فحص لنسخة الأسعار غير متاح.');
  if(isMarketHours() && Number.isFinite(timestamp(source.checkedAt)) && Date.now()-timestamp(source.checkedAt)>35*60*1000)messages.push('نسخة الأسعار قديمة: مضى أكثر من 35 دقيقة على آخر فحص خلال ساعات التداول المعتادة.');
  if(priceRefreshError)messages.push(priceRefreshError);
  const node=$('price-status');if(node)node.textContent=messages.join(' ');
}
function paintSnapshot(){
  const date=snapshotLabel();
  for(const id of ['price-date','price-date-note','price-date-footer']){
    const node=$(id);
    if(node) node.textContent=date;
  }
  const mode=$('price-mode');
  const official=data.priceSource?.mode==='close';
  const delay=safeNumber(data.priceSource?.delayMinutes);
  if(mode)mode.textContent=official?(date==='—'?'إغلاق رسمي · آخر إغلاق متاح':'إغلاق رسمي'):`أسعار متأخرة · غير مؤكدة رسميًا${delay!=null&&delay>0?` · تأخير المصدر ${delay} دقيقة`:''}`;
  const source=$('price-source');
  if(source)source.textContent=providerLabel(data.priceSource?.provider);
  paintPriceStatus();
}
function stockPriceLabel(stock){
  const date=displayDate(stock.priceDate);
  const status=stock.priceStatus==='official_close'?'إغلاق رسمي':stock.priceStatus==='unavailable'||stock.price==null?'السعر غير متاح':'سعر متأخر · غير مؤكد رسميًا';
  return `${status} · ${date||'تاريخ السعر غير متاح'} · المصدر: ${providerLabel(stock.priceSource || data.priceSource?.provider)}`;
}
function applyFinancials(){
  for(const stock of allStocks()){
    const fallback=stock._fallback || (stock._fallback={eps:safeNumber(stock.eps),bookValue:safeNumber(stock.bookValue),dividendYield:safeNumber(stock.dividendYield)});
    const record=financials.get(stock.symbol);
    const preferred=record && safeNumber(record[epsMode]);
    const reportedFallback=record && epsMode==='recurring' ? safeNumber(record.reported) : null;
    const chosen=preferred ?? reportedFallback;
    const epsKind=preferred != null ? (epsMode==='recurring'?'متكررة':'معلنة') : reportedFallback != null ? 'معلنة' : null;
    stock.eps=chosen ?? fallback.eps;
    const price=safeNumber(stock.price);
    stock.pe=stock.eps > 0 && price != null && price > 0 ? price/stock.eps : null;
    stock.bookValue=record?.book == null ? fallback.bookValue : safeNumber(record.book);
    stock.pb=stock.bookValue > 0 && price != null && price > 0 ? price/stock.bookValue : null;
    // data.json's last-year yield has a different definition from sector ratios.
    // Never replace it with the quarterly sector endpoint's DividendYield field.
    stock.dividendYield=fallback.dividendYield;
    const fallbackSource=`تداول السعودية${data.financialPeriod?` · ${data.financialPeriod}`:''}`;
    stock._epsSource=chosen == null ? fallbackSource : `أرقام · ربحية ${epsKind} · ${sourceDate(record)}`;
    stock._bookSource=record?.book == null ? fallbackSource : `أرقام · ${sourceDate(record)}`;
    stock._hasCurrentEps=chosen != null;
    stock._epsPeriod=chosen == null ? null : record.period;
    stock._epsDateKind=chosen == null ? null : record.dateKind;
    stock._epsKind=epsKind;
  }
  stats();render();
}
function stats(){
  const stocks=allStocks();
  const updated=stocks.filter(s=>s._hasCurrentEps).length;
  const values=[['القطاعات',data.sectors.length],['الشركات',stocks.length],['ربحية من أرقام',updated],['تاريخ السعر',snapshotLabel()]];
  const statsNode=$('stats');if(statsNode)statsNode.innerHTML=values.map(([label,value])=>`<div class="stat"><span class="stat-label">${label}</span><strong class="stat-value">${value}</strong></div>`).join('');
}
function marketDailyChange(summary){
  const day=safeNumber(summary.day),points=safeNumber(summary.pointChange);
  if(day==null)return '—';
  const direction=day>0?'ارتفاع':day<0?'انخفاض':'دون تغيير';
  const arrow=day>0?'▲':day<0?'▼':'';
  const amount=points==null?'—':numberFormat.format(Math.abs(points));
  const rate=numberFormat.format(Math.abs(day));
  const label=`${direction}؛ ${points==null?'التغيير بالنقاط غير متاح':`${amount} نقطة`}؛ ${rate} بالمئة`;
  return `<span class="market-daily-change" role="img" aria-label="${escapeHtml(label)}"><span class="market-direction" aria-hidden="true">${arrow}</span><bdi class="market-points" aria-hidden="true">${amount}</bdi><span class="market-percent" aria-hidden="true"><bdi>${rate}</bdi> %</span></span>`;
}
function paintMarketSummary(){
  const m=data.marketSummary||{};
  const breadth=allStocks().reduce((counts,stock)=>{const change=safeNumber(stock.day);if(change>0)counts.up++;else if(change<0)counts.down++;else if(change===0)counts.flat++;return counts;},{up:0,down:0,flat:0});
  const mode=m.mode || (m.isIntraday?'delayed':null);
  const source=providerLabel(!m.mode&&m.quoteSource?m.quoteSource:m.source);
  const date=displayDate(m.date);
  const daily=marketDailyChange(m);
  const items=[
    {label:'قيمة المؤشر',value:m.value==null?'—':numberFormat.format(m.value)},
    {label:'التغيير اليومي',value:daily,trend:m.day},
    {label:'الشركات المرتفعة',value:integerFormat.format(breadth.up),trend:1},
    {label:'الشركات المنخفضة',value:integerFormat.format(breadth.down),trend:-1},
    {label:'دون تغيير',value:integerFormat.format(breadth.flat),trend:0},
    {label:'القيمة المتداولة',value:m.turnover==null?'—':integerFormat.format(m.turnover),source:m.turnoverSource,estimated:m.turnoverEstimated===true},
    {label:'منذ بداية السنة',value:m.ytd,percent:true},
    {label:'3 أشهر',value:m.month3,percent:true},
    {label:'6 أشهر',value:m.month6,percent:true},
    {label:'سنة',value:m.year1,percent:true}
  ];
  const cards=items.map(item=>{
    const trend=item.trend ?? (item.percent?item.value:null);
    const display=item.percent?(item.value==null?'—':`${item.value>0?'+':''}${numberFormat.format(item.value)}%`):item.value;
    const cls=typeof trend==='number'?(trend>0?'up':trend<0?'down':'flat'):'';
    const estimatedMark=item.estimated&&item.value!=='—'?' <small>(تقديري)</small>':'';
    const itemSource=item.percent?providerLabel(m.performanceSource):item.source?providerLabel(item.source):source;
    const title=item.label.startsWith('الشركات')||item.label==='دون تغيير'?`محسوب من بيانات أسهم الجدول · ${providerLabel(data.priceSource?.provider)} · ${snapshotLabel()}`:`المصدر: ${itemSource} · ${item.percent?'تاريخ بيانات الأداء':'تاريخ المؤشر'}: ${item.percent?m.performanceDate||'غير متاح':date||'غير متاح'}${item.estimated?' · تقدير من أحجام الأسهم المتأخرة ويُستبدل بالقيمة الرسمية عند الإغلاق':''}`;
    return `<div class="market-card" title="${escapeHtml(title)}"><span>${item.label}</span><strong class="${cls}">${display}${estimatedMark}</strong></div>`;
  });
  const indexLogo='<img class="co-logo co-logo-md market-group-logo" src="logos/TASI.svg" alt="" width="32" height="32" decoding="async" onerror="this.remove()">';
  const group=(label,body,kind)=>`<div class="market-group market-group-${kind}">${kind==='index'?indexLogo:''}<span class="market-group-label">${label}</span><div class="market-group-cards">${body}</div></div>`;
  const breadthBar=`<div class="breadth-bar" aria-hidden="true"><i class="breadth-up" style="flex:${breadth.up}"></i><i class="breadth-flat" style="flex:${breadth.flat}"></i><i class="breadth-down" style="flex:${breadth.down}"></i></div>`;
  $('market-stats').innerHTML=group('المؤشر العام',cards[0]+cards[1],'index')+group('اتساع السوق',breadthBar+cards[2]+cards[4]+cards[3],'breadth')+group('القيمة المتداولة (ريال)',cards[5],'turnover')+group('أداء المؤشر',cards.slice(6).join(''),'performance');
  const checked=checkedLabel(m.updatedAt);
  const label=mode==='close'?'إغلاق رسمي':mode==='delayed'?'بيانات متأخرة · غير مؤكدة رسميًا':'بيانات المؤشر';
  $('market-date').textContent=m.date||m.value!=null?`${label} · ${date||(mode==='close'?'آخر إغلاق متاح':'تاريخ غير متاح')} · ${source}${checked?` · آخر فحص ${checked}`:''}`:'بانتظار تحديث المؤشر';
}
function sectorChange(stocks){
  let weighted=0,total=0;
  for(const stock of stocks){const change=safeNumber(stock.day),cap=safeNumber(stock.marketCap);if(change==null||cap==null||cap<=0)continue;weighted+=change*cap;total+=cap;}
  return total?weighted/total:null;
}
function nav(){
  const groups=sectorGroups();
  if(activeSector!==null)sectorGroup=groupOfSector(activeSector);
  if(sectorGroup!==null&&!groups[sectorGroup])sectorGroup=null;
  const allActive=!favoritesView&&activeSector===null&&sectorGroup===null;
  const favoriteCount=allStocks().filter(s=>favorites.has(s.symbol)).length;
  const groupButtons=`<button class="group-button favorites-button ${favoritesView?'active':''}" data-favorites type="button" aria-pressed="${favoritesView}" title="الأسهم التي أضفتها إلى المفضلة · تُحفظ في هذا المتصفح"><span class="fav-icon" aria-hidden="true">★</span><span>المفضلة</span><span class="count">${favoriteCount}</span></button>`+
    `<button class="group-button ${allActive?'active':''}" data-sector="all" type="button" aria-pressed="${allActive}" title="جميع القطاعات · ${allStocks().length} شركة"><span>جميع القطاعات</span><span class="count">${allStocks().length}</span></button>`+
    groups.map((group,gi)=>`<button class="group-button ${sectorGroup===gi?'active':''}" data-group="${gi}" type="button" aria-pressed="${sectorGroup===gi}"><span>${escapeHtml(group.label)}</span><span class="count">${group.indexes.reduce((total,index)=>total+data.sectors[index].stocks.length,0)}</span></button>`).join('');
  const chips=sectorGroup===null?'':groups[sectorGroup].indexes.map(i=>{
    const sector=data.sectors[i],change=sectorChange(sector.stocks),changeClass=change==null?'flat':change>0?'up':change<0?'down':'flat',changeText=change==null?'—':`${change>0?'+':''}${numberFormat.format(change)}%`;
    return `<button class="sector-button ${activeSector===i?'active':''}" data-sector="${i}" type="button" aria-pressed="${activeSector===i}" title="${escapeHtml(sector.name)} · ${sector.stocks.length} شركة · تغير مرجح محسوب"><span>${escapeHtml(sector.name)}</span><span class="count">${sector.stocks.length}</span><span class="sector-chip-change ${changeClass}">${changeText}</span></button>`;
  }).join('');
  $('sector-nav').innerHTML=`<div class="sector-groups" role="group" aria-label="مجموعات القطاعات">${groupButtons}</div>${chips?`<div class="sector-chips" role="group" aria-label="قطاعات ${escapeHtml(groups[sectorGroup].label)}">${chips}</div>`:''}`;
}
function row(stock){
  const dividendTitle=stock.dividendYield==null?'عائد التوزيع (آخر سنة) غير متاح في ملف البيانات':stock.dividendYieldSource==='Argaam Dividend Yield (%) (Last Year)'?'أرقام: عائد التوزيع (%) (آخر سنة)':`عائد التوزيع · المصدر: ${stock.dividendYieldSource||'ملف البيانات؛ المصدر غير محدد'}`;
  const priceTitle=stockPriceLabel(stock);
  const performanceTitle=`تاريخ بيانات الأداء: ${stock.performanceDate||'غير متاح'}`;
  const isBank=data?.sectors.some(sector=>sector.name==='البنوك'&&sector.stocks.some(bank=>bank.symbol===stock.symbol));
  const isMining=data?.sectors.some(sector=>sector.name==='التعدين والمعادن'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isTelecom=data?.sectors.some(sector=>sector.name==='الاتصالات'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isUtilities=data?.sectors.some(sector=>sector.name==='المرافق والطاقة'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isHealthServices=data?.sectors.some(sector=>sector.name==='خدمات الرعاية الصحية'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isMaterials=data?.sectors.some(sector=>sector.name==='المواد الاساسية'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isPetrochem=data?.sectors.some(sector=>sector.name==='البتروكيماويات'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isOilgas=data?.sectors.some(sector=>sector.name==='النفط و الغاز'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isCement=data?.sectors.some(sector=>sector.name==='الاسمنت'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isRetail=data?.sectors.some(sector=>sector.name==='تجارة و تجزئة'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isPharma=data?.sectors.some(sector=>sector.name==='موردي الادوية'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isSports=data?.sectors.some(sector=>sector.name==='المراكز الرياضية'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isEducation=data?.sectors.some(sector=>sector.name==='التعليم و التدريب'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isFood=data?.sectors.some(sector=>sector.name==='الأغذية والمشروبات'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isAgriculture=data?.sectors.some(sector=>sector.name==='الزراعة'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isMulti=data?.sectors.some(sector=>sector.name==='متعددة الأنشطة'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isIndustrial=data?.sectors.some(sector=>sector.name==='الصناعات التحويلية'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isRealEstate=data?.sectors.some(sector=>sector.name==='العقارات'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isTransport=data?.sectors.some(sector=>sector.name==='النقل'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isMedia=data?.sectors.some(sector=>sector.name==='وسائل الاعلام'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isHotelsTourism=data?.sectors.some(sector=>sector.name==='الفنادق و السياحة'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isInformationTechnology=data?.sectors.some(sector=>sector.name==='تقنية المعلومات'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isBusinessServices=data?.sectors.some(sector=>sector.name==='خدمات الاعمال'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isHealth=data?.sectors.some(sector=>sector.name==='الرعاية الصحية'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isGlass=data?.sectors.some(sector=>sector.name==='المنتجات الزجاجية'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isConsumer=data?.sectors.some(sector=>sector.name==='السلع الاستهلاكية'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isExchange=data?.sectors.some(sector=>sector.name==='أسواق الاوراق المالية'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isFinancialServices=data?.sectors.some(sector=>sector.name==='الخدمات المالية'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isInsurance=data?.sectors.some(sector=>sector.name==='التأمين'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isFinance=data?.sectors.some(sector=>sector.name==='التمويل'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const isReits=data?.sectors.some(sector=>sector.name==='الصناديق العقارية المتداولة'&&sector.stocks.some(company=>company.symbol===stock.symbol));
  const chartHref = `technical-analysis.html?symbol=${encodeURIComponent(stock.symbol)}`;
  const companyLabel=isBank?`<a class="company-results-link" href="banks.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isMining?`<a class="company-results-link" href="mining.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2020–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isTelecom?`<a class="company-results-link" href="telecom.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isUtilities?`<a class="company-results-link" href="utilities.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isHealthServices?`<a class="company-results-link" href="healthservices.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isMaterials?`<a class="company-results-link" href="materials.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isPetrochem?`<a class="company-results-link" href="petrochem.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isOilgas?`<a class="company-results-link" href="oilgas.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isCement?`<a class="company-results-link" href="cement.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isRetail?`<a class="company-results-link" href="retail.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isFood?`<a class="company-results-link" href="food.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isAgriculture?`<a class="company-results-link" href="agriculture.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isMulti?`<a class="company-results-link" href="multi.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isIndustrial?`<a class="company-results-link" href="industrial.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isRealEstate?`<a class="company-results-link" href="realestate.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isTransport?`<a class="company-results-link" href="transport.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isMedia?`<a class="company-results-link" href="media.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isHotelsTourism?`<a class="company-results-link" href="hotels-tourism.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isInformationTechnology?`<a class="company-results-link" href="information-technology.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isBusinessServices?`<a class="company-results-link" href="business-services.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isEducation?`<a class="company-results-link" href="education.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isSports?`<a class="company-results-link" href="sports.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isPharma?`<a class="company-results-link" href="pharma.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isHealth?`<a class="company-results-link" href="health.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isGlass?`<a class="company-results-link" href="glass.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isConsumer?`<a class="company-results-link" href="consumer.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isExchange?`<a class="company-results-link" href="exchange.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isFinancialServices?`<a class="company-results-link" href="financial-services.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية والربعية لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isInsurance?`<a class="company-results-link" href="insurance.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2022–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isFinance?`<a class="company-results-link" href="finance.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:isReits?`<a class="company-results-link" href="reits.html?symbol=${encodeURIComponent(stock.symbol)}" title="النتائج السنوية 2021–2025 لـ ${escapeHtml(stock.name)}">${escapeHtml(stock.name)}</a>`:escapeHtml(stock.name);
  return `<tr><td class="sticky-1"><span class="symbol-cell">${favoriteButton(stock)}<a class="co-symbol" href="${chartHref}" title="التحليل الفني · ${escapeHtml(stock.name)}" aria-label="التحليل الفني · ${escapeHtml(stock.name)} ⁦${escapeHtml(stock.symbol)}⁩"><span class="symbol-badge">${escapeHtml(stock.symbol)}</span></a></span></td><td class="sticky-2 company-name">${companyLabel}</td><td title="${escapeHtml(priceTitle)}">${stock.price==null?'<span class="missing">—</span>':`<span class="num price">${numberFormat.format(stock.price)}</span>`}</td><td>${percent(stock.day)}</td><td title="${escapeHtml(stock._epsSource)}">${numeric(stock.eps,2)}</td><td>${pe(stock)}</td><td title="${escapeHtml(stock._bookSource)}">${numeric(stock.bookValue)}</td><td>${numeric(stock.pb)}</td><td title="${escapeHtml(dividendTitle)}">${percent(stock.dividendYield,false)}</td><td>${range52(stock)}</td><td title="${escapeHtml(`القيمة السوقية · ${priceTitle}`)}">${numeric(stock.marketCap)}</td><td title="${escapeHtml(`القيمة المتداولة بالمليون ريال · ${priceTitle}`)}">${stock.tradedValue==null?'<span class="missing">—</span>':`<span class="num">${numberFormat.format(stock.tradedValue/1e6)}</span>`}</td><td title="${escapeHtml(performanceTitle)}">${percent(stock.ytd)}</td><td title="${escapeHtml(performanceTitle)}">${percent(stock.month3)}</td><td title="${escapeHtml(performanceTitle)}">${percent(stock.month6)}</td><td title="${escapeHtml(performanceTitle)}">${percent(stock.year1)}</td>${earnFilter==='all'?'':earnCell(stock)}</tr>`;
}
function render(){
  nav();
  const favoriteStocks=favoritesView?allStocks().filter(s=>favorites.has(s.symbol)):[];
  const selected=favoritesView
    ? [{index:'fav',name:'المفضلة',stocks:favoriteStocks}]
    : activeSector===null
    ? [{index:'all',name:sectorGroup===null?'جميع الشركات':sectorGroups()[sectorGroup]?.label||'جميع الشركات',stocks:sectorGroup===null?allStocks():(sectorGroups()[sectorGroup]?.indexes||[]).flatMap(i=>data.sectors[i].stocks)}]
    : [{index:activeSector,name:data.sectors[activeSector].name,stocks:data.sectors[activeSector].stocks}];
  const filtered=selected.map(group=>({...group,stocks:group.stocks.filter(s=>(normalized(s.name).includes(query)||s.symbol.includes(query))&&earnMatch(s))})).filter(group=>group.stocks.length);
  const count=filtered.reduce((n,group)=>n+group.stocks.length,0);
  $('view-title').textContent=favoritesView?'المفضلة':activeSector===null?(sectorGroup===null?'جميع القطاعات':sectorGroups()[sectorGroup]?.label||'جميع القطاعات'):data.sectors[activeSector].name;
  const allSort=sortBySector.get('all');
  $('result-count').textContent=favoritesView?`${count} ${count===1?'سهم':'أسهم'} في المفضلة · تُحفظ في هذا المتصفح`:activeSector===null&&sectorGroup!==null?`${count} شركة في مجموعة ${sectorGroups()[sectorGroup]?.label||''}`:activeSector===null?`${count} شركة في جدول واحد${allSort?.key==='marketCap'&&allSort.dir===-1?' · الأكبر قيمة سوقية أولًا':''}`:`${count} شركة في قطاع ${data.sectors[activeSector].name}`;
  if(earnFilter!=='all')$('result-count').textContent+=` · موعد النتائج: ${EARN_FILTERS.find(f=>f[0]===earnFilter)[1]}`;
  earnButtons();
  $('clear').hidden=!query;
  $('empty').hidden=filtered.length!==0;
  const noFavorites=favoritesView&&!favoriteStocks.length;
  $('empty').querySelector('.empty-icon').textContent=noFavorites?'☆':'⌕';
  $('empty').querySelector('h3').textContent=noFavorites?'لم تضف أي سهم إلى المفضلة بعد':'لا توجد نتائج مطابقة';
  $('empty').querySelector('p').textContent=noFavorites?'اضغط النجمة ☆ بجانب رمز أي سهم في الجدول لإضافته هنا.':'جرّب البحث باسم آخر أو برمز السهم.';
  $('sectors').innerHTML=filtered.map(({name,index,stocks})=>{
    const sort=sortBySector.get(index);
    if(sort){stocks=[...stocks].sort((a,b)=>{
      const val=s=>sort.key==='week52Position'?range52Position(s):sort.key==='earnDate'?(earnings.get(s.symbol)?.d??null):s[sort.key],av=val(a),bv=val(b);
      if(av==null) return 1;if(bv==null)return -1;
      return (typeof av==='string'?av.localeCompare(bv,'ar'):av-bv)*sort.dir || a.symbol.localeCompare(b.symbol,'en');
    });}
    const change=sectorChange(index==='all'?allStocks():index==='fav'?stocks:data.sectors[index].stocks),changeClass=change==null?'':change>0?'up':change<0?'down':'flat',changeText=change==null?'—':`${change>0?'+':''}${numberFormat.format(change)}%`;
    const annualResultsLink=name==='البنوك'?'<a class="bank-results-link" href="banks.html">النتائج السنوية 2021–2025</a>':name==='التعدين والمعادن'?'<a class="bank-results-link" href="mining.html">النتائج السنوية 2020–2025</a>':name==='الاتصالات'?'<a class="bank-results-link" href="telecom.html">النتائج السنوية 2021–2025</a>':name==='المرافق والطاقة'?'<a class="bank-results-link" href="utilities.html">النتائج السنوية 2021–2025</a>':name==='خدمات الرعاية الصحية'?'<a class="bank-results-link" href="healthservices.html">النتائج السنوية 2021–2025</a>':name==='المواد الاساسية'?'<a class="bank-results-link" href="materials.html">النتائج السنوية 2021–2025</a>':name==='البتروكيماويات'?'<a class="bank-results-link" href="petrochem.html">النتائج السنوية 2021–2025</a>':name==='النفط و الغاز'?'<a class="bank-results-link" href="oilgas.html">النتائج السنوية 2021–2025</a>':name==='الاسمنت'?'<a class="bank-results-link" href="cement.html">النتائج السنوية 2021–2025</a>':name==='تجارة و تجزئة'?'<a class="bank-results-link" href="retail.html">النتائج السنوية 2021–2025</a>':name==='الأغذية والمشروبات'?'<a class="bank-results-link" href="food.html">النتائج السنوية 2021–2025</a>':name==='الزراعة'?'<a class="bank-results-link" href="agriculture.html">النتائج السنوية 2021–2025</a>':name==='متعددة الأنشطة'?'<a class="bank-results-link" href="multi.html">النتائج السنوية 2021–2025</a>':name==='الصناعات التحويلية'?'<a class="bank-results-link" href="industrial.html">النتائج السنوية 2021–2025</a>':name==='العقارات'?'<a class="bank-results-link" href="realestate.html">النتائج السنوية 2021–2025</a>':name==='النقل'?'<a class="bank-results-link" href="transport.html">النتائج السنوية 2021–2025</a>':name==='وسائل الاعلام'?'<a class="bank-results-link" href="media.html">النتائج السنوية 2021–2025</a>':name==='الفنادق و السياحة'?'<a class="bank-results-link" href="hotels-tourism.html">النتائج السنوية 2021–2025</a>':name==='تقنية المعلومات'?'<a class="bank-results-link" href="information-technology.html">النتائج السنوية 2021–2025</a>':name==='خدمات الاعمال'?'<a class="bank-results-link" href="business-services.html">النتائج السنوية 2021–2025</a>':name==='التعليم و التدريب'?'<a class="bank-results-link" href="education.html">النتائج السنوية 2021–2025</a>':name==='المراكز الرياضية'?'<a class="bank-results-link" href="sports.html">النتائج السنوية 2021–2025</a>':name==='موردي الادوية'?'<a class="bank-results-link" href="pharma.html">النتائج السنوية 2021–2025</a>':name==='الرعاية الصحية'?'<a class="bank-results-link" href="health.html">النتائج السنوية 2021–2025</a>':name==='المنتجات الزجاجية'?'<a class="bank-results-link" href="glass.html">النتائج السنوية 2021–2025</a>':name==='السلع الاستهلاكية'?'<a class="bank-results-link" href="consumer.html">النتائج السنوية 2021–2025</a>':name==='أسواق الاوراق المالية'?'<a class="bank-results-link" href="exchange.html">النتائج السنوية 2021–2025</a>':name==='الخدمات المالية'?'<a class="bank-results-link" href="financial-services.html">النتائج السنوية 2021–2025</a>':name==='التأمين'?'<a class="bank-results-link" href="insurance.html">النتائج السنوية 2022–2025</a>':name==='التمويل'?'<a class="bank-results-link" href="finance.html">النتائج السنوية 2021–2025</a>':name==='الصناديق العقارية المتداولة'?'<a class="bank-results-link" href="reits.html">النتائج السنوية 2021–2025</a>':'';
    return `<section class="sector-section" id="sector-${index}" aria-labelledby="heading-${index}"><div class="sector-heading"><div class="sector-title-wrap">${index==='all'||index==='fav'?'':`<span class="sector-index">${String(index+1).padStart(2,'0')}</span>`}<h3 id="heading-${index}">${escapeHtml(name)}</h3></div><div class="sector-meta">${annualResultsLink}<span class="sector-pill">${stocks.length} ${index==='all'||stocks.length===1?'شركة':'شركات'}</span>${index==='all'||index==='fav'?'':`<span class="sector-performance ${changeClass}" title="تغير محسوب مرجح بالقيمة السوقية لجميع شركات القطاع؛ ليس مؤشر قطاع رسميًا">تغير مرجح محسوب <strong>${changeText}</strong></span>`}</div></div><div class="table-wrap" tabindex="0" aria-label="جدول ${escapeHtml(name)}؛ مرر أفقيًا لرؤية كل الأعمدة"><table><colgroup>${viewColumns().map(c=>`<col class="col-${c[2]}">`).join('')}</colgroup><thead><tr>${viewColumns().map(([key,label],ci)=>`<th class="${ci===0?'sticky-1':ci===1?'sticky-2':''}" scope="col"><button type="button" data-sort="${key}" data-index="${index}" class="${sort?.key===key?'sorted':''}" aria-label="ترتيب حسب ${label}">${label}<span class="sort-glyph">${sort?.key===key?(sort.dir===1?'↑':'↓'):'↕'}</span></button></th>`).join('')}</tr></thead><tbody>${stocks.map(row).join('')}</tbody></table></div></section>`;
  }).join('');
}
function updateStatus(message){$('financial-status').textContent=message;}
function updateMode(mode){
  epsMode=mode;
  $('recurring-mode').classList.toggle('selected',mode==='recurring');
  $('reported-mode').classList.toggle('selected',mode==='reported');
  $('recurring-mode').setAttribute('aria-pressed',String(mode==='recurring'));
  $('reported-mode').setAttribute('aria-pressed',String(mode==='reported'));
  applyFinancials();
  const updated=allStocks().filter(s=>s._hasCurrentEps).length;
  updateStatus(`ربحية ${updated} سهمًا من أرقام؛ ${allStocks().length-updated} سهمًا تعرض بيانات أقدم. عائد التوزيع محفوظ من ملف الأسعار وفق مصدره، وليس من نسب القطاع الفصلية.`);
}
function readSector(html,sectorId){
  const documentHtml=new DOMParser().parseFromString(html,'text/html');
  const rawDate=documentHtml.querySelector('.update-info span')?.textContent.trim() || '';
  const m=rawDate.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if(!m)return {reason:'missing-date'};
  const period=`${m[3]}-${m[2]}-${m[1]}`;
  const futureSectorDate=new Date(`${period}T12:00:00`) > new Date();
  if(!periodValid(period) && !futureSectorDate)return {reason:'invalid-date'};
  const recordPeriod=futureSectorDate?today():period;
  const dateKind=futureSectorDate?'checked':'sector';
  const records=[];
  for(const cell of documentHtml.querySelectorAll('td[compid]')){
    const symbol=financialMap.companyIds[cell.getAttribute('compid')];
    if(!symbol)continue;
    const row=cell.closest('tr');
    const field=key=>safeNumber(row.querySelector(`td[field-column="${key}"]`)?.getAttribute('data-order'));
    const recurring=field('EPSBeforeXOItems'),reported=field('EarningsPerShare'),book=field('BookValue'),dividendYield=field('DividendYield');
    if(recurring == null && reported == null && book == null && dividendYield == null)continue;
    records.push({symbol,sector:sectorId,period:recordPeriod,dateKind,recurring,reported,book,dividendYield});
  }
  return {records,futureSectorDate};
}
async function getSector(sectorId){
  const url=`https://www.argaam.com/en/financialratios-sector/${sectorId}/quarter/per-share-data/${sectorId}`;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  try{
    const response=await fetch(url,{mode:'cors',cache:'no-store',signal:controller.signal});
    if(!response.ok)throw Error(`HTTP ${response.status}`);
    return readSector(await response.text(),sectorId);
  }finally{clearTimeout(timer);}
}
async function refreshFinancials(){
  if(refreshRunning||!data||!financialMap)return;
  refreshRunning=true;
  updateStatus('جار فحص الأرباح المعلنة لدى أرقام…');
  const ids=[...financialMap.sectorIds];
  const results=[];
  async function worker(){while(ids.length){const id=ids.shift();try{results.push(await getSector(id));}catch(error){results.push({reason:error.name==='AbortError'?'timeout':'network'});}}}
  await Promise.all(Array.from({length:Math.min(4,ids.length)},worker));
  let changed=0,invalid=0,failed=0,futureHeaders=0;
  for(const result of results){
    if(result.reason){if(result.reason==='invalid-date')invalid++;else failed++;continue;}
    if(result.futureSectorDate)futureHeaders++;
    for(const record of result.records){
      const previous=financials.get(record.symbol);
      if(!previous || record.period>=previous.period){financials.set(record.symbol,record);changed++;}
    }
  }
  applyFinancials();
  const updated=allStocks().filter(s=>s._hasCurrentEps).length;
  let message=`ربحية ${updated} سهمًا من أرقام؛ ${allStocks().length-updated} سهمًا تعرض بيانات أقدم. آخر فحص ${new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit'}).format(new Date())}.`;
  if(invalid)message+=` استُبعدت ${invalid} قطاعات بسبب تاريخ غير صالح.`;
  if(futureHeaders)message+=` تاريخ تحديث ${futureHeaders} قطاع لدى أرقام يقع في المستقبل؛ استُخدمت قيم الشركات مع إظهار تاريخ الفحص بدلًا منه.`;
  if(failed)message+=` تعذر فحص ${failed} قطاعات؛ ستُعاد المحاولة تلقائيًا.`;
  updateStatus(message);
  refreshRunning=false;
}

/*
 * تحديث مباشر أثناء جلسة السوق.
 *
 * ملف data.json يبقى المرجع الرسمي المنشور، لكن GitHub Actions قد يتأخر.
 * لذلك نستخدم Yahoo Finance داخل المتصفح أثناء الجلسة فقط، ونضع الأسعار
 * في الذاكرة مع وسم واضح بأنها متأخرة وغير مؤكدة كإغلاق رسمي. عند انتهاء
 * الجلسة أو إعادة فتح الصفحة يعود الموقع تلقائياً إلى لقطة data.json الرسمية.
 */
const yahooProxies = [
  url => 'https://r.jina.ai/' + url,
  url => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(url),
  url => 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(url)
];
let yahooWorkingProxy = null;
const fetchTimed = (input, options, milliseconds) => Promise.race([
  fetch(input, options),
  new Promise((_, reject) => setTimeout(() => reject(Error('انتهت مهلة الطلب')), milliseconds))
]);
const yahooPayload = text => {
  const value = String(text || '').trim();
  if (value.startsWith('{')) return JSON.parse(value);
  const marker = 'Markdown Content:';
  const start = value.indexOf(marker);
  const payload = start >= 0 ? value.slice(start + marker.length).trim() : value;
  const first = payload.indexOf('{'), last = payload.lastIndexOf('}');
  if (first < 0 || last < first) throw Error('استجابة Yahoo غير صالحة');
  return JSON.parse(payload.slice(first, last + 1));
};
async function fetchYahooJson(url){
  const order = yahooWorkingProxy == null
    ? yahooProxies
    : [yahooProxies[yahooWorkingProxy], ...yahooProxies.filter((_, index) => index !== yahooWorkingProxy)];
  for (const proxy of order) {
    try {
      const response = await fetchTimed(proxy(url), {cache:'no-store'}, 8000);
      if (!response.ok) continue;
      const payload = yahooPayload(await response.text());
      if (payload && (payload.spark || payload.chart)) {
        yahooWorkingProxy = yahooProxies.indexOf(proxy);
        return payload;
      }
    } catch (error) { /* تجربة المسار التالي */ }
  }
  throw Error('تعذر الوصول إلى Yahoo Finance');
}
function yahooQuote(meta){
  const price=Number(meta?.regularMarketPrice), previous=Number(meta?.chartPreviousClose ?? meta?.previousClose);
  if (!(price > 0) || !(previous > 0)) return null;
  const timestamp=Number(meta?.regularMarketTime);
  return {price, previous, timestamp:Number.isFinite(timestamp)&&timestamp>0?timestamp:null,
    currency:meta?.currency||null};
}
async function getYahooLiveQuotes(symbols){
  const unique=[...new Set(symbols.filter(Boolean))], result=new Map();
  for(let i=0;i<unique.length;i+=40){
    const chunk=unique.slice(i,i+40), encoded=chunk.map(encodeURIComponent).join('%2C');
    const url=`https://query2.finance.yahoo.com/v7/finance/spark?symbols=${encoded}&range=1d&interval=1d`;
    try{
      const payload=await fetchYahooJson(url);
      for(const item of payload.spark?.result||[]){
        const quote=yahooQuote(item.response?.[0]?.meta);
        if(quote) result.set(item.symbol,quote);
      }
    }catch(error){ /* الدفعات الأخرى قد تنجح */ }
  }
  return result;
}
function liveDate(){
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
}
// The published snapshot depends on GitHub's scheduler, which can skip or
// delay runs for hours. Whenever the snapshot is not an official close for the
// latest session, the page reads that session's dated TradingView quotes itself
// (during the session and after it), labelled delayed and never official.
// Most recent Sunday–Thursday session that has opened (10:00 Riyadh). Public
// holidays are not modelled; on one, no newer quote exists and nothing changes.
function latestSessionDate(now=new Date()){
  for(let back=0;back<8;back++){
    const day=new Date(now.getTime()-back*864e5);
    const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Riyadh',weekday:'short',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(day);
    const part=type=>parts.find(p=>p.type===type)?.value;
    if(['Fri','Sat'].includes(part('weekday')) || (back===0 && Number(part('hour'))<10)) continue;
    return `${part('year')}-${part('month')}-${part('day')}`;
  }
  return liveDate();
}
function snapshotNeedsLiveQuotes(snapshot){
  return isMarketHours() || snapshot?.priceSource?.mode!=='close' || !(String(snapshot?.asOf||'')>=latestSessionDate());
}
function acceptsLiveDate(snapshot, observedDate){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(observedDate||'') || observedDate>liveDate()) return false;
  const asOf=String(snapshot?.asOf||'');
  if(isMarketHours() && observedDate===liveDate()) return true;
  return observedDate>asOf || (observedDate===asOf && snapshot?.priceSource?.mode!=='close');
}
async function getTradingViewLiveQuotes(symbols, accept=date=>date===liveDate()){
  const unique=[...new Set(symbols.filter(Boolean))], result=new Map();
  const columns=['close','change','currency','time','update_mode','market_cap_basic','Value.Traded','change_abs','volume'];
  for(let i=0;i<unique.length;i+=300){
    const tickers=unique.slice(i,i+300).map(symbol=>`TADAWUL:${symbol}`);
    try{
      const response=await fetchTimed('https://scanner.tradingview.com/ksa/scan',{
        method:'POST', mode:'cors', cache:'no-store',
        headers:{'Content-Type':'text/plain;charset=UTF-8',Accept:'application/json'},
        body:JSON.stringify({symbols:{tickers,query:{types:[]}},columns}),
      }, 12000);
      if(!response.ok) continue;
      const payload=await response.json();
      for(const row of payload.data||[]){
        const symbol=String(row.s||'').replace(/^TADAWUL:/,'');
        const [price,day,currency,barTime,updateMode,marketCap,tradedValue,pointChange,volume]=row.d||[];
        const observedDate=barTime!=null && barTime!=='' && Number.isFinite(Number(barTime))
          ? new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Number(barTime)*1000)) : null;
        if(!unique.includes(symbol) || !(Number(price)>0) || !Number.isFinite(Number(day)) ||
           (currency && currency!=='SAR') || !accept(observedDate)) continue;
        result.set(symbol,{price:Number(price),day:Number(day),marketCap:Number(marketCap),
          updateMode: String(updateMode||'delayed'), tradedValue:Number(tradedValue), volume:volume==null||volume===''?NaN:Number(volume), date:observedDate,
          pointChange:pointChange==null||pointChange===''||!Number.isFinite(Number(pointChange))?null:Number(pointChange)});
      }
    }catch(error){ /* انتقل إلى Yahoo إذا لم يتوفر TradingView */ }
  }
  return result;
}
async function applyTradingViewLivePrices(snapshot){
  if(!snapshotNeedsLiveQuotes(snapshot) || !snapshot?.sectors?.length) return false;
  const stocks=snapshot.sectors.flatMap(sector=>sector.stocks);
  const symbols=['TASI',...stocks.map(stock=>stock.symbol)];
  const all=await getTradingViewLiveQuotes(symbols, observed=>acceptsLiveDate(snapshot, observed));
  // One session only: never mix quotes from two different trading days.
  const date=[...all.values()].map(quote=>quote.date).sort().at(-1);
  const quotes=new Map([...all].filter(([,quote])=>quote.date===date));
  const index=quotes.get('TASI');
  let changed=0, turnover=0, turnoverStocks=0;
  const checkedAt=new Date().toISOString(), inSession=isMarketHours() && date===liveDate();
  for(const stock of stocks){
    const quote=quotes.get(stock.symbol);
    if(!quote) continue;
    stock.price=quote.price;
    stock.day=quote.day;
    if(Number.isFinite(quote.marketCap) && quote.marketCap>0) stock.marketCap=quote.marketCap/1e6;
    if(Number.isFinite(quote.tradedValue) && quote.tradedValue>=0){ stock.tradedValue=quote.tradedValue; turnover+=quote.tradedValue; turnoverStocks++; }
    if(Number.isFinite(quote.volume) && quote.volume>=0) stock.volume=Math.round(quote.volume);
    stock.priceDate=date;
    stock.priceCheckedAt=checkedAt;
    stock.priceTimestamp=null;
    stock.priceSource='TradingView';
    stock.priceStatus='delayed';
    stock._livePrice=true;
    changed++;
  }
  if(index){
    // The snapshot's index value may be from an older session or an earlier
    // intraday check, so the point change comes from the provider itself.
    snapshot.marketSummary={...snapshot.marketSummary,
      value:index.price,
      pointChange:index.pointChange,
      day:index.day, date, source:'TradingView', mode:'delayed',
      isIntraday:inSession, updatedAt:checkedAt};
  }
  if(turnoverStocks){
    snapshot.marketSummary={...snapshot.marketSummary, turnover, turnoverSource:'TradingView',
      turnoverEstimated:turnoverStocks<stocks.length, turnoverStocks, turnoverUpdatedAt:checkedAt};
  }
  if(changed || index){
    snapshot.priceSource={...snapshot.priceSource, provider:'TradingView', mode:'delayed',
      observedDate:date, checkedAt, live:true, liveSymbols:changed, liveTurnover:turnover, liveTurnoverStocks:turnoverStocks,
      warning:inSession
        ? 'الأسعار المتأخرة من TradingView مؤرخة بجلسة اليوم وغير مؤكدة رسميًا كإغلاق؛ سيُستبدل بها الإغلاق الرسمي بعد تحديث المصدر.'
        : `أسعار نهاية جلسة ${displayDate(date)} من TradingView، متأخرة وغير مؤكدة رسميًا كإغلاق؛ سيحل محلها الإغلاق الرسمي من تداول عند تحديث المصدر.`};
    snapshot.priceDate=date;
    return true;
  }
  return false;
}
async function applyYahooLivePrices(snapshot){
  if(!isMarketHours() || !snapshot?.sectors?.length) return false;
  const stocks=snapshot.sectors.flatMap(sector=>sector.stocks);
  const symbols=stocks.map(stock=>`${stock.symbol}.SR`);
  const quotes=await getYahooLiveQuotes(['^TASI.SR',...symbols]);
  const index=quotes.get('^TASI.SR');
  let changed=0;
  const checkedAt=new Date().toISOString(), date=liveDate();
  for(const stock of stocks){
    const quote=quotes.get(`${stock.symbol}.SR`);
    if(!quote || (quote.currency && quote.currency!=='SAR')) continue;
    stock.price=quote.price;
    stock.day=(quote.price/quote.previous-1)*100;
    if(Number.isFinite(stock.shares) && stock.shares>0) stock.marketCap=quote.price*stock.shares/1e6;
    stock.priceDate=date;
    stock.priceCheckedAt=checkedAt;
    stock.priceTimestamp=quote.timestamp ? new Date(quote.timestamp*1000).toISOString() : null;
    stock.priceSource='Yahoo Finance';
    stock.priceStatus='delayed';
    stock._livePrice=true;
    changed++;
  }
  if(index){
    snapshot.marketSummary={...snapshot.marketSummary,
      value:index.price, pointChange:index.price-index.previous,
      day:(index.price/index.previous-1)*100, date, source:'Yahoo Finance',
      mode:'delayed', isIntraday:true, updatedAt:checkedAt};
  }
  if(changed || index){
    snapshot.priceSource={...snapshot.priceSource, provider:'Yahoo Finance', mode:'delayed',
      observedDate:date, checkedAt, live:true, liveSymbols:changed,
      warning:'الأسعار المباشرة من Yahoo Finance متأخرة وغير مؤكدة رسميًا؛ سيُستبدل بها الإغلاق الرسمي بعد تحديث المصدر.'};
    snapshot.priceDate=date;
    return true;
  }
  return false;
}
async function refreshPrices(){
  if(pricesRefreshRunning)return false;
  pricesRefreshRunning=true;
  try{
    const response=await fetch(`data.json?v=${Date.now()}`,{cache:'no-store'});
    if(!response.ok)throw Error(`HTTP ${response.status}`);
    const result=await response.json();
    if(!result||!Array.isArray(result.sectors)||result.sectors.some(sector=>!Array.isArray(sector.stocks)))throw Error('invalid price data');
    const current=timestamp(data?.priceSource?.checkedAt),incoming=timestamp(result.priceSource?.checkedAt);
    if(data && Number.isFinite(current) && (!Number.isFinite(incoming)||incoming<current)){
      priceRefreshError='رُفضت نسخة أسعار أقدم أو بلا وقت فحص صالح؛ احتُفظ بالقيم المعروضة.';
      paintPriceStatus();
      return false;
    }
    const initial=!data;
    data=result;
    priceRefreshError='';
    // لا نستخدم Yahoo إلا داخل جلسة السوق. فشل المسار المباشر لا يمنع
    // عرض آخر لقطة موثوقة من data.json ولا يغيّرها.
    if(snapshotNeedsLiveQuotes(data)){
      try{
        const liveUpdated=await applyTradingViewLivePrices(data);
        // Outside the session an absent newer quote is normal (holiday, weekend).
        if(!liveUpdated && isMarketHours()) priceRefreshError='تعذر الحصول على أسعار مباشرة من TradingView؛ احتُفظ بلقطة المصدر المنشورة.';
      }
      catch(error){ if(isMarketHours()) priceRefreshError='تعذر تحديث السعر المباشر؛ احتُفظ بلقطة المصدر المنشورة.'; }
    }
    if(initial)$('empty').querySelector('h3').textContent='لا توجد نتائج مطابقة';
    paintSnapshot();paintMarketSummary();globalThis.MarketMovers?.paint(data);applyFinancials();
    if(initial&&financialMap)refreshFinancials();
    return true;
  }catch(error){
    priceRefreshError=data?'تعذر تحديث الأسعار؛ احتُفظ بالقيم المعروضة وستُعاد المحاولة تلقائيًا.':'تعذر تحميل الأسعار؛ ستُعاد المحاولة تلقائيًا.';
    paintPriceStatus();
    if(!data){$('result-count').textContent='تعذر تحميل البيانات';$('empty').hidden=false;$('empty').querySelector('h3').textContent='تعذر تحميل البيانات';}
    return false;
  }finally{pricesRefreshRunning=false;}
}
async function loadFinancialMap(){
  try{
    const response=await fetch('financial-map.json?v=live-20261104',{cache:'no-store'});
    if(!response.ok)throw Error('map unavailable');
    const map=await response.json();
    if(!map||!Array.isArray(map.sectorIds))throw Error('invalid map');
    financialMap=map;
    for(const [symbol,record] of Object.entries(map.snapshot||{}))if(periodValid(record.period))financials.set(symbol,record);
    if(data){applyFinancials();refreshFinancials();}
  }catch(error){updateStatus('تعذر تحميل بيانات الأرباح المحدثة؛ تُعرض القيم المتاحة في ملف الأسعار.');}
}

document.addEventListener('click',event=>{
  const earnButton=event.target.closest('[data-earn]');
  if(earnButton){
    // الفلتر يرتب بالموعد الأقرب أولًا؛ «الكل» و«أعلنت مؤخرًا» بالأكبر قيمة سوقية.
    earnFilter=earnButton.dataset.earn;
    const order=earnFilter==='all'||earnFilter==='recent'?{key:'marketCap',dir:-1}:{key:'earnDate',dir:1};
    for(const key of ['all','fav',activeSector])if(key!=null){if(typeof key==='number'&&earnFilter==='all')sortBySector.delete(key);else sortBySector.set(key,order);}
    render();return;}
  const favButton=event.target.closest('[data-fav]');
  if(favButton){event.preventDefault();toggleFavorite(favButton.dataset.fav);return;}
  const favoritesButton=event.target.closest('[data-favorites]');
  if(favoritesButton){favoritesView=true;activeSector=null;sectorGroup=null;if(!sortBySector.has('fav'))sortBySector.set('fav',{key:'marketCap',dir:-1});render();return;}
  const groupButton=event.target.closest('[data-group]');
  if(groupButton){favoritesView=false;sectorGroup=Number(groupButton.dataset.group);activeSector=null;sortBySector.set('all',{key:'marketCap',dir:-1});render();return;}
  const sectorButton=event.target.closest('[data-sector]');
  if(sectorButton){favoritesView=false;activeSector=sectorButton.dataset.sector==='all'?null:Number(sectorButton.dataset.sector);if(activeSector===null){sectorGroup=null;sortBySector.set('all',{key:'marketCap',dir:-1});}render();return;}
  const sortButton=event.target.closest('[data-sort]');
  if(sortButton){const index=['all','fav'].includes(sortButton.dataset.index)?sortButton.dataset.index:Number(sortButton.dataset.index),key=sortButton.dataset.sort,current=sortBySector.get(index);sortBySector.set(index,{key,dir:current?.key===key?-current.dir:1});const section=document.getElementById(`sector-${index}`);const scroll=section.querySelector('.table-wrap').scrollLeft;render();document.getElementById(`sector-${index}`).querySelector('.table-wrap').scrollLeft=scroll;}
});
$('search').addEventListener('input',event=>{query=normalized(event.target.value);render();});
$('clear').addEventListener('click',()=>{$('search').value='';query='';render();$('search').focus();});
$('recurring-mode').addEventListener('click',()=>updateMode('recurring'));
$('reported-mode').addEventListener('click',()=>updateMode('reported'));
refreshPrices();
loadFinancialMap();
loadEarnings();
setInterval(refreshPrices,60*1000);
setInterval(refreshFinancials,60*60*1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshPrices();refreshFinancials();}});
