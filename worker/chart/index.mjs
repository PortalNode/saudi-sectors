// Read-only, fixed Saudi instruments and resolutions. No client-provided upstream URL.
const ranges = { '1m': '5d', '5m': '1mo', '1d': '5d' };
const site = 'https://portalnode.github.io';
const local = /^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/;
const day = t => new Date((t + 10800) * 1000).toISOString().slice(0, 10);
const r2 = n => Math.round(n * 100) / 100;
const positive = n => Number.isFinite(n) && n > 0;
const listing = symbol => symbol === 'TASI' ? '^TASI.SR' : symbol + '.SR';

export function normalize(json, symbol, interval, now) {
  const result = json?.chart?.result?.[0], m = result?.meta;
  if (m?.symbol !== listing(symbol) || m.currency !== 'SAR' || m.dataGranularity !== interval ||
      !Number.isInteger(m.regularMarketTime) || m.regularMarketTime <= 0 || m.regularMarketTime > now + 60) throw Error('invalid market');
  const q = result.indicators.quote[0], asOf = m.regularMarketTime;
  const bars = [];
  for (const [i, t] of result.timestamp.entries()) {
    const row = [q.open[i], q.high[i], q.low[i], q.close[i]], v = q.volume[i];
    if (!Number.isInteger(t) || t > asOf || t <= (bars.at(-1)?.[0] ?? 0) || !row.every(positive)) continue;
    const [o,h,l,c] = row.map(r2);
    if (h < Math.max(o,c) || l > Math.min(o,c) || !Number.isFinite(v) || v < 0) continue;
    bars.push([t,o,h,l,c,v]);
  }
  if (!bars.length || day(bars.at(-1)[0]) !== day(asOf)) throw Error('no current bars');
  if (interval === '1d') {
    const b = bars.at(-1);
    if (positive(m.regularMarketPrice)) b[4] = r2(m.regularMarketPrice);
    b[2] = Math.max(b[2], b[4], positive(m.regularMarketDayHigh) ? r2(m.regularMarketDayHigh) : b[2]);
    b[3] = Math.min(b[3], b[4], positive(m.regularMarketDayLow) ? r2(m.regularMarketDayLow) : b[3]);
    if (positive(m.regularMarketVolume)) b[5] = m.regularMarketVolume;
    return { symbol, interval, asOf, bars: [b] };
  }
  return { symbol, interval, asOf, bars };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), symbol = url.searchParams.get('symbol'), interval = url.searchParams.get('interval');
    const origin = request.headers.get('Origin');
    if (origin && origin !== site && !local.test(origin)) return new Response(null, {status:403});
    const headers = {'Access-Control-Allow-Origin': origin || site, Vary:'Origin', 'Cache-Control':'no-store'};
    if (request.method !== 'GET' || url.pathname !== '/bars' || !/^(?:\d{4}|TASI)$/.test(symbol) || !Object.hasOwn(ranges,interval))
      return Response.json({error:'invalid request'}, {status:400,headers});
    const key = new Request(url.origin + '/v1/' + symbol + '/' + interval);
    const cache = caches.default;
    const cached = await cache.match(key);
    if (cached) return new Response(cached.body, {headers:{...headers,'Content-Type':'application/json'}});
    const path = '/v8/finance/chart/' + encodeURIComponent(listing(symbol)) + '?interval=' + interval + '&range=' + ranges[interval];
    for (const host of ['query1.finance.yahoo.com','query2.finance.yahoo.com']) {
      try {
        const upstream = await fetch('https://' + host + path, {headers:{'User-Agent':'Mozilla/5.0',Accept:'application/json'}, signal:AbortSignal.timeout(4500)});
        if (!upstream.ok) continue;
        const data = normalize(await upstream.json(), symbol, interval, Math.floor(Date.now()/1000));
        ctx.waitUntil(cache.put(key, Response.json(data, {headers:{'Cache-Control':'public, max-age=14'}})));
        return Response.json(data, {headers});
      } catch { /* try the secondary public endpoint */ }
    }
    return Response.json({error:'feed unavailable'}, {status:503,headers});
  }
};
