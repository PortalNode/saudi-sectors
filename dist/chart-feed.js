// Market timestamps are Unix seconds. Only calendar calculations use the Riyadh offset.
(() => {
  const endpoint = 'https://saudi-sectors-charts.aaltaleedi42.workers.dev/bars';
  const steps = { '1m':60, '5m':300, '15m':900, '1h':3600, '4h':14400 };
  const local = t => new Date((t + 10800) * 1000).toISOString();
  const day = t => typeof t === 'number' ? local(t).slice(0,10) : t;
  const hm = t => local(t).slice(11,16);
  const start = date => Date.parse(date + 'T10:00:00+03:00') / 1000;
  const workday = date => new Date(date).getUTCDay() < 5;
  const now = () => Math.floor(Date.now()/1000);
  const base = id => !steps[id] ? '1d' : id === '1m' ? '1m' : '5m';
  const valid = ([t,o,h,l,c,v]) => Number.isInteger(t) && t > 0 && t <= now()+60 &&
    [o,h,l,c,v].every(Number.isFinite) && v >= 0 && l > 0 && h >= Math.max(o,c) && l <= Math.min(o,c);
  // Anchor at 10:00 Riyadh. A 15:00 closing print must never rewrite the 14:59 bar.
  // Preserve the supplied zero volume rather than inferring auction volume from daily totals.
  function aggregate(rows, id) {
    const step = steps[id], out = [];
    let prev = 0;
    for (const row of rows) {
      if (!valid(row)) continue;
      const [t,open,high,low,close,volume] = row, first = start(day(t));
      if (t <= prev || t < first || t > first+19200 || !workday(day(t))) continue;
      prev = t;
      const time = first + Math.floor(Math.min(t-first,18000)/step)*step;
      const last = out.at(-1);
      if (time === last?.time) {
        last.high = Math.max(last.high,high);
        last.low = Math.min(last.low,low);
        last.close = close;
        last.volume += volume;
      } else out.push({time,open,high,low,close,volume});
    }
    return out;
  }
  function provisional(snapshot, through, today = day(now())) {
    const row = snapshot?.bars?.at(-1);
    if (!row || !valid(row)) return null;
    const [t,open,high,low,close,volume] = row, time = day(t);
    if (time <= through || time !== day(snapshot.asOf) || time > today || !workday(time)) return null;
    return {time,open,high,low,close,volume};
  }
  // Future drawing anchors follow trading sessions, skipping Friday and Saturday.
  function advance(t,n,step) {
    const first = start(day(t)), count = Math.floor(18000/step)+1;
    let slot = Math.floor((t-first)/step)+n, open = first;
    while (slot >= count) {
      slot -= count;
      do { open += 86400; } while (!workday(day(open)));
    }
    return open + slot*step;
  }
  function distance(a,b,step) {
    if (b <= a) return 0;
    let open = start(day(a)), end = start(day(b)), total = -Math.floor((a-open)/step);
    for (; open < end; open += 86400) if (workday(day(open))) total += Math.floor(18000/step)+1;
    return Math.max(0,total + Math.floor((b-end)/step));
  }
  function countdown(id,t) {
    const date = day(t), open = start(date), elapsed = t-open;
    if (!workday(date) || elapsed < 0 || elapsed >= 19200) return '';
    const step = steps[id];
    let remaining = step && elapsed < 18000 ? Math.min(step-elapsed%step,18000-elapsed) : 19200-elapsed;
    if (!step && id !== 'd') {
      const end = new Date(date);
      if (id === 'w') end.setUTCDate(end.getUTCDate()+4-end.getUTCDay());
      else {
        const span = {m:1,q:3,half:6,y:12}[id];
        end.setUTCMonth((Math.floor(end.getUTCMonth()/span)+1)*span,0);
        while (end.getUTCDay() >= 5) end.setUTCDate(end.getUTCDate()-1);
      }
      remaining += (end.getTime()-Date.parse(date))/1000;
    }
    const days = Math.floor(remaining/86400);
    remaining %= 86400;
    const label = (elapsed >= 18000 && step ? 'نهاية الجلسة' : 'إغلاق الشمعة') + (days ? ' ⁦'+days+'⁩ يوم' : '');
    const clock = [Math.floor(remaining/3600),Math.floor(remaining/60)%60,remaining%60].map(x=>String(x).padStart(2,'0')).join(':');
    return label + ' ⁦' + clock + '⁩';
  }
  async function get(url,signal) {
    const res = await fetch(url, {cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(11500)])});
    if (!res.ok) throw Error('HTTP '+res.status);
    return res.json();
  }
  async function load(symbol, interval, signal) {
    const path = '?symbol='+encodeURIComponent(symbol)+'&interval='+interval;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const result = await get(endpoint+path,signal);
        if (result.symbol === String(symbol) && result.interval === interval && Number.isInteger(result.asOf)
            && result.asOf <= now()+60 && result.bars?.length && result.bars.every(valid)) return result;
      } catch (error) { if (signal.aborted) throw error; }
    }
    // Never rebuild one-minute candles from a coarser series.
    if (interval === '1m' || symbol === 'TASI') throw Error('no fallback');
    const f = await get('intraday/'+encodeURIComponent(symbol)+'.json',signal);
    if (String(f.symbol) !== String(symbol)) throw Error('symbol mismatch');
    const bars = f.t.map((t,i)=>[t,f.o[i],f.h[i],f.l[i],f.c[i],f.v[i]]).filter(valid);
    if (!bars.length) throw Error('empty');
    const asOf = bars.at(-1)[0];
    if (interval === '1d') {
      const session = aggregate(bars,'4h').filter(b=>day(b.time) === day(asOf));
      if (!session.length || session[0].time !== start(day(asOf))) throw Error('incomplete');
      return {asOf, fallback:true, bars:[[asOf,session[0].open,Math.max(...session.map(b=>b.high)),
        Math.min(...session.map(b=>b.low)),session.at(-1).close,session.reduce((v,b)=>v+b.volume,0)]]};
    }
    return {asOf,fallback:true,bars};
  }
  window.ChartFeed = {steps,day,hm,start,workday,now,base,aggregate,provisional,advance,distance,countdown,load};
})();
