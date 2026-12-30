const env=Deno.env.get, url=env('SUPABASE_URL')+'/rest/v1/', service=env('SUPABASE_SERVICE_ROLE_KEY')!
const headers={'Access-Control-Allow-Origin':'https://colourfour.github.io','Access-Control-Allow-Headers':'content-type,authorization','Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Max-Age':'600','Cache-Control':'no-store'}
const db={apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'}
const reply=(x:unknown,status=200)=>Response.json(x,{headers,status})
const bad=/fuck|shit|bitch|cunt|dick|pussy|nigg[ae]|asshole|faggot|retard|porn|killyourself|傻[逼比毕b]|操你|草你|妈的|你妈|他妈|去死|煞笔|狗日|滚蛋|脑残|鸡巴|艹|操|屌|废物|贱人|死妈|尼玛|nmsl|cnm|https?|www|[0-9]{7}/iu
// A projector pass grants only this room's final draw, never moderator access.
const bytes=new TextEncoder()
async function pass(room:string){
 const key=await crypto.subtle.importKey('raw',bytes.encode(service),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const sig=await crypto.subtle.sign('HMAC',key,bytes.encode('gala27-projector-v1/'+room))
 return Array.from(new Uint8Array(sig),b=>b.toString(16).padStart(2,'0')).join('')
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers})
 try{
 if(req.method!=='POST'||Number(req.headers.get('content-length'))>3000)return reply({error:'Invalid request'},400)
 const data=await req.json(), {op,r,p}=data
 if(['spin','stage','fresh','new','review','start','retry'].includes(op)){
 let key=env('NIGHT_MARKET_TEACHER_KEY')
 if(!key)key=(await (await fetch(url+'night_market_state?id=eq.1&select=key:game->>teacherKey',{headers:db})).json())[0]?.key
 if(!key||req.headers.get('authorization')!=='Bearer '+key)return reply({error:'Teacher key required · 请输入教师口令'},401)
 }else if(op!=='wall'&&(!['join','state','tap','wish'].includes(op)||!p))return reply({error:'Invalid request'},400)
 if(op==='wish'){
 const choices=["借松风送好梦","越千峰见知己","愿心中有青山","让山谷记住你","翻过山就是春","愿脚下有新路","听松涛忘烦恼","愿来年敢登高","把笑声种满山","摘颗星送给你","愿风雪皆成诗","等雪融看花开","借月光照归途","愿心愿越雪线","乘长风追日出","愿新雪覆旧愁","踏雪去见春天","向云端许个愿","昆仑雪润前程","玉脉长风送吉","雪峰福伴朝夕","昆仑朝阳照梦","雪山守你平安","昆仑星照归途","冰雪映出勇气","昆仑春到花开","雪岭清风解忧","玉峰见证成长","昆仑步步登高","雪融万事如愿","太行松立初心","山脊载福前行","丹花岁岁安康","太行晨光引路","青松伴你长青","太行云开见晴","峡谷回响欢笑","太行石坚志远","山泉送来清欢","红崖映照新程","太行春风送暖","山高一路有伴"]
 const name=String(data.name||'').normalize('NFKC').trim().replace(/\s+/gu,' ')
 const home=String(data.home||'').normalize('NFKC').trim()
 if(!choices.includes(data.wish)||!/^\p{L}[\p{L}\p{M} .’'·-]{0,31}$/u.test(name)||!/^([\p{L}\p{N}][\p{L}\p{N} ._-]{0,14})$/u.test(home)||bad.test((name+home).replace(/[^\p{L}\p{N}]/gu,'')))return reply({error:'Check wish, name and homeroom · 请核对心愿、姓名和班级'},400)
 data.name=name;data.home=home
 }
 let room=r
 if(op==='fresh'){
  const w=await fetch(url+'rpc/gala27_wall',{method:'POST',headers:db,body:JSON.stringify({fresh:op==='fresh'})})
  if(!w.ok)throw Error('room')
  room=(await w.json()).code
  if(op==='fresh')return reply({code:room})
 }
 const projector=op==='wall'&&typeof r==='string'&&/^[0-9a-f-]{36}$/i.test(r)&&typeof data.projector==='string'&&data.projector===await pass(r)
 const resp=await fetch(url+'rpc/gala27',{method:'POST',headers:db,body:JSON.stringify({op:op==='wall'?'display':op,r:room||null,p:op==='wall'?null:p||null,data})})
 let out=await resp.json()
 if(!resp.ok)return reply({error:out.code==='P0001'?out.message:'Check your QR code · 请检查二维码'},400)
 if(op==='wall'){
  let entries
  if(projector&&out.code===r&&out.result){
   const spin=data.draw===true&&data.round===out.round&&!out.winner
   const res=await fetch(url+'rpc/gala27',{method:'POST',headers:db,body:JSON.stringify({op:spin?'spin':'stage',r,p:null,data:{round:out.round}})})
   if(res.ok){
    const view=await res.json()
    if(view.round===out.round&&view.result===out.result){
     entries=view.entries.filter((e:any)=>e.ok&&(out.result==='tie'||e.h===out.result)).map(({id,name,h}:any)=>({id,name,h,ok:true}))
     out.winner=view.winner;out.prize=view.prize
    }
   }
  }
  const {T,K,ts,ks,wishes,active}=out.board
  return reply({entries,code:out.code,start:out.start,now:out.now,round:out.round,result:out.result,winner:out.winner,prize:out.prize,me:{},board:{T,K,ts,ks,active,wishes:wishes.filter((w:{ok:boolean})=>w.ok===true).map(({id,h,msg,ok}:any)=>({id,h,msg,ok}))}})
 }
 if(op==='stage'&&r)out.projectorPass=await pass(r)
 return reply(out)
 }catch{return reply({error:'Connection error · 请重试'},503)}
})