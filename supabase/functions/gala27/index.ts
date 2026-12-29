const env=Deno.env.get, url=env('SUPABASE_URL')+'/rest/v1/', service=env('SUPABASE_SERVICE_ROLE_KEY')!
const headers={'Access-Control-Allow-Origin':'https://colourfour.github.io','Access-Control-Allow-Headers':'content-type,authorization','Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store'}
const db={apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'}
const reply=(x:unknown,status=200)=>Response.json(x,{headers,status})
const bad=/fuck|shit|bitch|cunt|dick|pussy|nigg[ae]|asshole|faggot|retard|porn|killyourself|傻[逼比毕b]|操你|草你|妈的|你妈|他妈|去死|煞笔|狗日|滚蛋|脑残|鸡巴|艹|操|屌|废物|贱人|死妈|尼玛|nmsl|cnm|https?|www|[0-9]{7}/iu
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers})
 try{
 if(req.method!=='POST'||Number(req.headers.get('content-length'))>3000)return reply({error:'Invalid request'},400)
 const data=await req.json(), {op,r,p}=data
 if(['stage','fresh','new','review','start','retry'].includes(op)){
 let key=env('NIGHT_MARKET_TEACHER_KEY')
 if(!key)key=(await (await fetch(url+'night_market_state?id=eq.1&select=key:game->>teacherKey',{headers:db})).json())[0]?.key
 if(!key||req.headers.get('authorization')!=='Bearer '+key)return reply({error:'Teacher key required · 请输入教师口令'},401)
 }else if(op!=='wall'&&(!['join','state','tap','wish'].includes(op)||!p))return reply({error:'Invalid request'},400)
 if(op==='wish'){
 const w=String(data.wish||'').normalize('NFKC').trim().replace(/\s+/gu,' ')
 if(!w||[...w].length>60||bad.test(w.replace(/[^\p{L}\p{N}]/gu,''))||/[<>@\p{Cc}\p{Cf}]/u.test(w))return reply({error:'Please rephrase · 请换个说法（60字以内，不含联系方式）'},400)
 data.wish=w
 }
 let room=r
 if(op==='wall'||op==='fresh'){
  const w=await fetch(url+'rpc/gala27_wall',{method:'POST',headers:db,body:JSON.stringify({fresh:op==='fresh'})})
  if(!w.ok)throw Error('room')
  room=(await w.json()).code
  if(op==='fresh')return reply({code:room})
 }
 const resp=await fetch(url+'rpc/gala27',{method:'POST',headers:db,body:JSON.stringify({op:op==='wall'?'stage':op,r:room||null,p:op==='wall'?null:p||null,data})})
 const out=await resp.json()
 if(!resp.ok)return reply({error:out.code==='P0001'?out.message:'Check your QR code · 请检查二维码'},400)
 if(op==='wall'){
  const {T,K,ts,ks,wishes}=out.board
  return reply({code:room,start:out.start,now:out.now,round:out.round,result:out.result,winner:out.winner,prize:out.prize,me:{},board:{T,K,ts,ks,wishes:wishes.filter((w:{ok:boolean})=>w.ok===true)}})
 }
 return reply(out)
 }catch{return reply({error:'Connection error · 请重试'},503)}
})