import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import worker, { normalize } from '../worker/chart/index.mjs';

const read = name => readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
const ctx = vm.createContext({window:{},structuredClone,localStorage:{getItem:()=>null},Date,console,AbortSignal});
for (const name of ['chart-feed.js','company-chart.js']) vm.runInContext(read(name),ctx);
const feed = ctx.window.ChartFeed, calc = ctx.window.CompanyChart.calc;
const open = feed.start('2025-01-02');
const bar = (t,c=10,v=8)=>[t,10,Math.max(11,c),9,c,v];
const plain = v=>JSON.parse(JSON.stringify(v));

test('all chart entry points load the same feed first and the library is local',()=>{
  const pages = readdirSync(new URL('../dist/',import.meta.url)).filter(n=>n.endsWith('.html') && read(n).includes('company-chart.js?'));
  assert.ok(pages.length>=32);
  for(const name of pages) assert.match(read(name),/chart-feed\.js\?v=live\d+[\s\S]+company-chart\.js\?v=[^"]+live\d+-pf"/);
});
test('provider data must match market, instrument, resolution, date and price',()=>{
  const result = {meta:{symbol:'2222.SR',currency:'SAR',regularMarketTime:open+40,dataGranularity:'1d',regularMarketPrice:12,regularMarketVolume:100},
    timestamp:[open],indicators:{quote:[{open:[10],high:[11],low:[9],close:[11],volume:[25]}]}};
  const data = {chart:{result:[result]}};
  assert.deepEqual(normalize(data,'2222','1d',open+60).bars,[[open,10,12,9,12,100]]);
  assert.throws(()=>normalize(data,'1120','1d',open+60));
  assert.throws(()=>normalize(data,'2222','1m',open+60));
  assert.throws(()=>normalize(data,'2222','1d',open-200));
  result.meta.currency='USD';
  assert.throws(()=>normalize(data,'2222','1d',open+60));
});
test('worker rejects arbitrary destinations, origins, unexpected symbols and unsupported intervals',async()=>{
  for(const query of ['symbol=https://example.org&interval=1m','symbol=2222&interval=constructor','symbol=NVDA&interval=5m']) {
    assert.equal((await worker.fetch(new Request('https://example.org/bars?'+query))).status,400);
  }
  assert.equal((await worker.fetch(new Request('https://example.org/bars?symbol=2222&interval=1d',{headers:{Origin:'https://example.org'}}))).status,403);
});
test('no provisional quote can overwrite an official session, move backward or arrive from the future',()=>{
  const q = {asOf:open+100,bars:[bar(open)]};
  assert.equal(feed.provisional(q,'2025-01-02'),null);
  assert.equal(feed.provisional(q,'2025-01-05'),null);
  assert.equal(feed.provisional(q,'2024-12-30','2025-01-01'),null);
  assert.equal(feed.provisional(q,'2024-12-30').time,'2025-01-02');
  assert.equal(feed.provisional({...q,bars:[[open,10,11,9,12,0]]},'2024-12-30'),null);
});
test('intraday OHLCV aligns to 10:00, deduplicates, respects sessions and keeps closing prints separate',()=>{
  const rows=[bar(open-30),bar(open),bar(open,15),bar(open+300,12,12),bar(open+900),bar(open+14400),bar(open+17940,10),bar(open+18000,13,0),bar(open+86400),bar(open+3*86400)];
  const list=feed.aggregate(rows,'15m');
  assert.deepEqual(plain(list[0]),{time:open,open:10,high:12,low:9,close:12,volume:20});
  assert.equal(list.length,6);
  assert.equal(feed.aggregate(rows,'4h').length,3);
  assert.equal(feed.aggregate(rows,'1h').at(-2).time,open+18000);
  const minute=feed.aggregate(rows,'1m');
  assert.equal(minute.at(-3).close,10);
  assert.equal(minute.at(-2).volume,0);
  assert.equal(feed.hm(minute.at(-2).time),'15:00');
  assert.equal(feed.aggregate(rows,'5m').at(-1).time,open+3*86400);
});
test('calendar grouping and projection for quarter, half and year preserve OHLCV and originals',()=>{
  const bars=['2025-01-02','2025-03-30','2025-04-01','2025-07-02','2026-01-01'].map((time,i)=>({time,open:10,high:12+i,low:9-i,close:10+i,volume:10}));
  const before=structuredClone(bars);
  for(const [id,n] of [['q',4],['half',3],['y',2]]) {
    const grouped=calc.group(bars,id);
    assert.equal(grouped.length,n);
    assert.equal(grouped.reduce((a,b)=>a+b.volume,0),50);
    assert.equal(calc.periodsBetween(bars[0].time,calc.addPeriods(bars[0].time,3,id),id),3);
  }
  const first = calc.group(bars,'q')[0];
  assert.deepEqual([first.open,first.high,first.low,first.close,first.volume],[10,13,8,11,20]);
  assert.deepEqual(bars,before);
});
test('countdown, crosshair and future intraday drawings are in Riyadh and skip weekends',()=>{
  assert.match(feed.countdown('5m',open+210),/00:01:30/);
  assert.match(feed.countdown('4h',open+14400),/01:00:00/);
  assert.equal(feed.countdown('1m',open+86400),'');
  assert.equal(feed.countdown('d',open+19200),'');
  assert.match(calc.crosshairDate(open,'1m'),/10:00/);
  for (const [id,step] of Object.entries(feed.steps)) {
    const n=Math.floor(18000/step)+1;
    assert.equal(calc.addPeriods(open,n,id),open+3*86400);
    assert.equal(calc.periodsBetween(open,open+3*86400,id),n);
  }
});
test('a one-minute outage never falls back to five-minute bars',async()=>{
  const urls=[];
  ctx.fetch=async url=>{urls.push(url);return {ok:false,status:503}};
  await assert.rejects(feed.load('2222','1m',new AbortController().signal));
  assert.equal(urls.length,2);
  assert.ok(urls.every(u=>u.includes('interval=1m')));
});

test('one-minute focus gives candles room on desktop and mobile without discarding data',()=>{
  for (const width of [312,812,1600]) {
    const range = calc.minuteWindow(1501,width);
    assert.ok(range.from > 1200 && range.to > 1500);
    assert.ok(width/(range.to-range.from) > 7);
  }
  assert.equal(calc.minuteWindow(12,810).from,-0.5);
});

test('minute scale pads a narrow market without editing OHLC or clipping wide changes',()=>{
  const series = [{open:26.08, high:26.12,low:26.06,close:26.1,volume:100}];
  const original = structuredClone(series);
  const span = calc.minuteSpan(series);
  assert.equal(span,0.24);
  const info={priceRange:{minValue:26.06,maxValue:26.12},margins:{above:2,below:3}};
  const padded=calc.minuteScale(info,span);
  assert.ok(Math.abs(padded.priceRange.maxValue-padded.priceRange.minValue-span)<1e-6);
  assert.equal(padded.margins,info.margins);
  assert.equal(info.priceRange.minValue,26.06);
  assert.equal(calc.minuteScale(null,span),null);
  assert.equal(calc.minuteScale(info,0.04),info);
  assert.deepEqual(series,original);
  assert.ok(calc.minuteSpan([{open:101,high:101,low:101,close:101}])>0);
});

test('future axis has time only and matches saved drawing dates across period boundaries',()=>{
  for (const [id,last,first] of [
    ['d','2026-12-31','2027-01-03'],
    ['w','2026-12-29','2027-01-03'],
    ['m','2026-12-03','2027-01-01'],
    ['q','2026-11-01','2027-01-01'],
    ['half','2026-08-01','2027-01-01'],
    ['y','2026-02-01','2027-01-01']
  ]) {
    const slots=calc.futurePeriods(last,id,520);
    assert.deepEqual(plain(slots[0]),{time:first});
    for(const n of [1,2,12,520]){
      const t=slots[n-1].time;
      assert.equal(t,calc.addPeriods(last,n,id));
      assert.equal(calc.periodsBetween(last,t,id),n);
    }
  }
  assert.equal(calc.periodsBetween('2026-12-27','2026-12-31','w'),0);
});

test('intraday time slots follow Riyadh sessions and roll forward when a new bar replaces a slot',()=>{
  for (const [id,step] of Object.entries(feed.steps)) {
    const last=open+Math.floor(18000/step)*step;
    const slots=calc.futurePeriods(last,id,520);
    assert.deepEqual(plain(slots[0]),{time:open+3*86400});
    assert.deepEqual(plain(slots[1]),{time:open+3*86400+step});
    assert.deepEqual(slots.slice(1),calc.futurePeriods(slots[0].time,id,519));
    assert.equal(calc.periodsBetween(last,slots.at(-1).time,id),520);
    assert.ok(slots.every(({time})=>feed.workday(feed.day(time)) && feed.hm(time)>='10:00' && feed.hm(time)<='15:00'));
  }
});
