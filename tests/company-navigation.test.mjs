import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const dist = new URL('../dist/', import.meta.url);
const read = name => readFileSync(new URL(name,dist),'utf8');
const all = JSON.parse(read('data.json')).sectors;
const pages = Object.fromEntries([...read('layout.js').matchAll(/\['([a-z-]+)', '([؀-ۿ][^']*)'\]/g)].map(([,path,name])=>[name,path+'.html']));
const ctx = {window:{},structuredClone,localStorage:{getItem:()=>null}};
vm.runInNewContext(read('company-chart.js'),ctx);
const chartPages = ctx.window.CompanyChart.calc.SECTOR_PAGES;
const helpers = {};
const source = read('company-nav.js');
vm.runInNewContext(source.slice(source.indexOf('  const chartUrl'),source.indexOf('  const make ='))+
  '\nObject.assign(helpers,{norm,resultsUrl,chartUrl});',{pages,helpers});

test('every listed symbol opens the matching company on both routes, across all sectors',()=>{
  for (const sector of all) {
    const page=pages[sector.name];
    assert.ok(page,sector.name);
    assert.equal(page,chartPages[sector.name]);
    const data=JSON.parse(read(page.replace('.html','-financials.json')));
    const known=new Set((data.banks||data.companies).map(s=>s.symbol));
    for (const stock of sector.stocks) {
      const symbol=stock.symbol;
      assert.ok(known.has(symbol),symbol);
      assert.equal(helpers.resultsUrl({symbol,sector:sector.name}),page+'?symbol='+symbol);
      assert.equal(helpers.chartUrl(symbol),'technical-analysis.html?symbol='+symbol);
    }
  }
  assert.equal(helpers.resultsUrl({symbol:'TASI',sector:'المؤشر'}),null);
});

test('quick navigation recognizes Arabic spellings, Arabic numerals and Latin symbols',()=>{
  assert.equal(helpers.norm('  أرَامكـو '),'ارامكو');
  assert.equal(helpers.norm('مجموعة تداول'),helpers.norm('مجموعه تداول'));
  assert.equal(helpers.norm('٢٢٢٢'),'2222');
  assert.equal(helpers.norm('ABC'),'abc');
});

test('the shared picker loads once per page after the sector directory',()=>{
  for(const name of readdirSync(dist).filter(s=>s.endsWith('.html'))) {
    const html=read(name);
    assert.equal(html.match(/src="company-nav\.js\?/g)?.length,1,name);
    assert.match(html,/href="company-nav\.css\?/,name);
    const directory=html.indexOf(name==='technical-analysis.html'?'company-chart.js?':'layout.js?');
    assert.ok(directory>=0 && directory<html.indexOf('company-nav.js?'),name);
  }
});
