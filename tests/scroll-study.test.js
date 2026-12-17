import {test} from 'node:test';
import assert from 'node:assert/strict';
import {round,score,text} from '../docs/study/quiz.js';
import {handler} from '../supabase/functions/scroll-study/service.js';
const quick=round('quick');
test('Study forms and translations are complete and counterbalanced',()=>{
 const orders=new Set();
 for(let v=0;v<4;v++){
  const form=round('deep',v);
  assert.equal(form.length,60);assert.deepEqual(form.slice(0,12),quick);
  orders.add(form.filter(x=>x.kind==='predict').map(x=>x.condition+x.scenario).join('-'));
  for(const q of form){
   for(const lang of ['en','zh']){
    assert(text(q.question,lang).length);
    const a=q.options.map(x=>text(x,lang));
    assert(a.every(x=>x.length));assert.equal(a.length,new Set(a).size);
   }
  }
  const a=score(form,form.map(q=>q.kind==='habit'?3:0));
  assert.equal(a.value,100);assert.equal(a.busy,5);assert.equal(a.quiet,5);assert.equal(a.culture,8);assert.equal(a.evidence,20);
  assert.throws(()=>score(form,[]));assert.throws(()=>score(form,form.map(()=>4)));
 }
 assert.equal(orders.size,4);
});
test('Shared score depends only on the first twelve items',()=>{
 for(let h=0;h<=18;h++)for(let k=0;k<=6;k++){
  const picks=quick.map((_,i)=>i%2?Number(i>2*k):Math.min(3,Math.max(h-i*1.5,0)));
  const result=score(quick,picks);
  assert.equal(result.habits,h);assert.equal(result.hits,k);assert.equal(result.value,Math.round((h+2*k)*100/30));
  for(const v of [0,1,2,3])assert.equal(score(round('deep',v),picks.concat(Array(48).fill(2))).value,result.value);
 }
});
test('Public entry, teacher read, bad credentials, retries, malicious fields and failure modes',async()=>{
 const key=crypto.randomUUID().replaceAll('-','')+'0'.repeat(16);
 const values={SUPABASE_URL:'https://example.org',SUPABASE_SERVICE_ROLE_KEY:'test'};
 const store=new Map();let limited=false;
 const run=handler({env:k=>values[k],round,score,request:async(url,opts)=>{
  const p=new URL(url).pathname;
  if(p.endsWith('night_market_state'))return Response.json([{key}]);
  if(p.includes('night_market_limit'))return Response.json(!limited);
  if(opts.method==='POST'){
   const b=JSON.parse(opts.body);assert.equal(opts.headers.Prefer,'resolution=ignore-duplicates,return=minimal');
   if(!store.has(b.id))store.set(b.id,b);return new Response(null,{status:201});
  }
  return Response.json([...store.values()]);
 }});
 const get=(token='')=>run(new Request('https://example.org',{headers:{authorization:'Bearer '+token}}));
 const post=(v,origin='https://colourfour.github.io')=>run(new Request('https://example.org',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(v)}));
 const item={id:crypto.randomUUID(),version:1,language:'zh',cohort:'student',nickname:'星星',mode:'quick',variant:0,answers:quick.map(()=>0),score:99,secret:'bad'};
 assert.equal((await post(item,'https://elsewhere.invalid')).status,403);
 assert.equal((await post({...item,answers:[1,2]})).status,400);
 assert.equal((await post({...item,nickname:'x'.repeat(5000)})).status,413);
 assert.equal((await post(item)).status,200);
 assert.equal((await post({...item,nickname:'retry'})).status,200);
 assert.equal((await get()).status,401);assert.equal((await get('b'.repeat(48))).status,401);
 const {rows}=await (await get(key)).json();assert.equal(rows.length,1);
 assert.equal(rows[0].score,40);assert.equal(rows[0].nickname,'星星');assert.equal(rows[0].secret,undefined);
 values.NIGHT_MARKET_TEACHER_KEY='f'.repeat(48);
 assert.equal((await get(key)).status,401);assert.equal((await get(values.NIGHT_MARKET_TEACHER_KEY)).status,200);
 limited=true;assert.equal((await post(item)).status,429);
});
