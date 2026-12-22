// Builds tours in Node, without a browser, and checks what they say.
//   node test/tours.mjs                              every city, every month, twice a day
//   node test/tours.mjs all 0 4                      the first quarter of that, to split the work
//   node test/tours.mjs "New Delhi" 2026-12-22T13:00Z   print one tour in full
import fs from 'node:fs'; import vm from 'node:vm';
const root = new URL('../', import.meta.url);
globalThis.window = globalThis;
vm.runInThisContext(fs.readFileSync(new URL('lib/astronomy.browser.min.js', root), 'utf8'));
const S = await import('../js/sky.js'), F = await import('../js/facts.js'), T = await import('../js/tour.js');
let bad = 0; const fail = (...x) => { bad++; console.log(...x); };
const named=JSON.parse(fs.readFileSync(new URL('data/named.json', root)));
const idx={};for(const n of named)if(n.n)idx[n.n]={...n,v:S.unit(n.ra,n.d)};for(const d of F.DSO)idx[d.id]=d;
const find=n=>{if(!idx[n])throw Error('no '+n);return idx[n]};
const args=process.argv.slice(2);const show=!!args[0]&&args[0]!=='all';
const run=(city,iso,print)=>{const sky=new S.Sky();sky.setPlace(S.CITIES.find(c=>c.name===city));const now=+new Date(iso);sky.setTime(now);const t0=performance.now();const n=sky.night(now);const t=T.buildTour({sky,night:n,now,find});const ms=performance.now()-t0;
 if(print){const f=x=>x?S.clock(x,sky.place.tz):'-';console.log('\n##',city,iso,'set',f(n.set),'dark',f(n.dark),'show',f(n.show),'last',f(n.last),'rise',f(n.rise),t.minutes,'min',ms.toFixed(0)+'ms');console.log(T.summary(t,sky,n));
 for(const s of t.stops)console.log(`\n[${f(s.t)}] ${s.title} az${s.view.az.toFixed(0)} alt${s.view.alt.toFixed(0)}\n  `+s.s.map(x=>x[0]+(x[2]?.to?' {→'+f(x[2].to)+'}':'')).join('\n  '))}
 for(const s of t.stops)for(const x of s.s){if(/undefined|NaN|null/.test(x[0]))fail('BAD',city,iso,x[0]);if(typeof x[1]==='string')find(x[1])}
 let p=0;for(const s of t.stops){if(s.t<p-1)fail('ORDER',city,iso,s.title);p=s.t}
 return [t,ms]};
if(show)run(args[0],args[1]||new Date().toISOString(),true);
else{let mx=0,c=0,L=[];const [ci,cn]=[+args[1]||0,+args[2]||1];for(const city of S.CITIES.filter((_,i)=>i%cn===ci))for(let m=0;m<12;m++)for(const h of [3,15]){try{const [t,ms]=run(city.name,`2027-${String(m+1).padStart(2,'0')}-11T${String(h).padStart(2,'0')}:00:00Z`);mx=Math.max(mx,ms);c++;L.push(t.stops.length)}catch(e){fail('ERR',city.name,m,h,e.stack.split('\n').slice(0,3).join('|'))}}console.log(c,'tours built,',bad,'problems; slowest',mx.toFixed(0),'ms; stops',Math.min(...L),Math.max(...L))}
process.exit(bad ? 1 : 0);
