import QR from './qr.js'
import {API_BASE} from '../config.js'
const $=id=>document.getElementById(id), endpoint=new URL('./gala27',API_BASE)
const args=new URLSearchParams(location.hash.slice(1)), student=args.has('join'), mod=args.has('review'), host=!student&&!mod
let room=args.get('join')||args.get('review')||args.get('room'),key='',token=null, state,offset=0,taps=0,round=0,busy=false,timer,ac,previous='',seen='',cursor=0,approved=[],row=0
const team=h=>h==='T'?'太行 Taihang':'昆仑 Kunlun'
const show=id=>{for(const el of document.querySelectorAll('main>section, main>form'))el.hidden=el.id!==id}
if(student){
 try{token=localStorage.gala27id||crypto.randomUUID();localStorage.gala27id=token}catch{token=crypto.randomUUID()}
}else{
 show('login');$('enter').textContent=room?'进入 · Enter':'新建活动 · Open room'
}
function gong(){
 try{
 ac??=new AudioContext();ac.resume()
 function ring(big){
 if(!ac)return
 const t=ac.currentTime
 ;(big?[128,186,271,362,545,819,1132,1642]:[760,1420]).forEach((hz,i)=>{
 const osc=ac.createOscillator(),g=ac.createGain(),d=big?3.5/(1+i*.25):.055
 osc.frequency.value=hz*1.09;osc.frequency.exponentialRampToValueAtTime(hz,t+d*.25)
 g.gain.value=.0001;g.gain.exponentialRampToValueAtTime((big?.18:.045)/(1+i*.4),t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+d)
 osc.connect(g).connect(ac.destination);osc.start();osc.stop(t+d)
 })
}

 ring(true)
 }catch{}
}
function qr(){
 const base=location.href.split('#')[0]
 $('mod').href=base+'#review='+room
 const q=new QR(0,0);q.addData(base+'#join='+room);q.make()
 const c=document.querySelector('canvas'),n=q.getModuleCount(),ctx=c.getContext('2d')
 c.height=c.width=(n+8)*8;ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.width);ctx.fillStyle='black'
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(q.isDark(i,j))ctx.fillRect((j+4)*8,(i+4)*8,8,8)
}
async function request(op,extra={}){
 const headers={'Content-Type':'application/json'}
 if(key)headers.Authorization='Bearer '+key
 const start=Date.now(),res=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify({op,r:room,p:token,...extra}),signal:AbortSignal.timeout(6500)})
 const x=await res.json()
 if(!res.ok)throw Error(x.error||'Connection error')
 if(x.now){
 const delta=x.now-(start+Date.now())/2
 if(!state||Date.now()-start<900)offset=state?offset*.65+delta*.35:delta
 }
 return x
}
let pending=null,active=false
async function run(op,extra){
 if(busy){if(op)pending=[op,extra];return}
 clearTimeout(timer);busy=true
 try{
 if(op==='new'){
 room=(await request('new')).code;history.replaceState(null,'','#room='+room);op='stage'
 }
 if(host&&!active)qr()
 const racing=student&&state?.start&&!state.result&&remaining()>0&&remaining()<=15000
 const x=await request(op||(student?racing&&taps>state.me.taps?'tap':'state':'stage'),op?extra:{count:taps,round})
 active=true;$('key').value='';$('notice').textContent=''
 if(x.round!==round){round=x.round;taps=0}
 state=x;taps=Math.max(taps,x.me.taps||0);render()
 }catch(e){$('notice').textContent=e.message;if(!active&&!student)show('login')}
 finally{
 busy=false
 if(pending){const next=pending;pending=null;run(...next)}
 else if((active||student)&&(!state?.result||state.result==='tie'))timer=setTimeout(()=>run(),state?.start&&!state?.result?(student?300:220):mod?2000:student?1600:1100)
 }
}
$('login').onsubmit=e=>{e.preventDefault();if(busy)return;key=$('key').value.trim();run(room?'stage':'new')}
for(const h of ['T','K'])$('team'+h).onclick=()=>run('join',{house:h})
$('send').onsubmit=e=>{e.preventDefault();run('wish',{wish:$('wish').value})}
$('go').onclick=()=>{gong();run('start')}
$('retry').onclick=()=>run('retry')
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
const remaining=()=>state.start+15000-Date.now()-offset
let lastTap=0
$('tap').onpointerdown=e=>{
 e.preventDefault()
 if(!state.me.id||state.result||remaining()>15000||remaining()<=0||!e.isPrimary||performance.now()-lastTap<65)return
 lastTap=performance.now();taps=Math.min(150,taps+1);if(remaining()<550&&!busy)run();$('tap').animate([{transform:'scale(.92)'},{transform:'scale(1)'}],130)
}
function tick(){
 if(!state?.start||state.result)return
 const t=remaining(),waiting=t>15000
 $('cue').textContent=waiting?'封盘 · GET READY':t>0?'全力冲刺 · TAP!':'计分中 · Final scores…'
 $('clock').textContent=waiting?Math.ceil((t-15000)/1000):(Math.max(0,t)/1000).toFixed(1)
 $('tap').hidden=!student||!state.me.id||waiting||t<=0
 $('count').textContent=student&&state.me.id?team(state.me.house)+' · '+taps+' taps':''
}
setInterval(tick,50)
function review(wishes){
 const sig=JSON.stringify(wishes);if(sig===seen)return;seen=sig
 const q=$('queue');q.replaceChildren()
 for(const w of wishes.slice().sort((a,b)=>Number(a.ok)-Number(b.ok))){
 const d=document.createElement('div');d.textContent=team(w.h)+' · '+w.msg
 const nav=document.createElement('nav')
 for(const ok of w.ok?[false]:[true,false]){
 const btn=document.createElement('button');btn.textContent=ok?'✓ 通过 Approve':'× 隐藏 Hide';btn.onclick=()=>run('review',{id:w.id,ok});nav.append(btn)
 }
 d.append(nav);q.append(d)
 }
 if(!wishes.length)q.textContent='等待心愿 · Waiting for wishes'
}
function render(){
 const {me,board:b,start,result,winner,prize}=state
 const phase=result?'final':start?'race':mod?'moderate':host?'stage':me.id?'player':'join'
 show(phase)
 $('title').textContent=result?'2027 · 新年大礼':start?'学院拔河 · Tap Race':'2027 心愿弹幕 · Wish Wall'
 if(result){
 if(previous!=='final'&&host)gong()
 $('win').textContent=result==='tie'?'平局 · Tie':team(result)+' 胜出 · Wins!'
 $('totals').textContent=b?'太行 '+b.ts+'  ·  '+b.ks+' 昆仑':''
 $('prize').textContent=prize?'“'+prize+'”':''
 $('lucky').textContent=winner?'大奖 · Grand prize #'+winner:''
 $('mine').textContent=me.id?(winner===me.id?'恭喜！请出示此页领奖 · Show this screen to claim your prize!':'你的号码 · Your ticket #'+me.id):''
 $('retry').hidden=!host||result!=='tie'
 }else if(start){
 $('board').hidden=student
 if(b){
 $('left').textContent='太行 '+b.ts;$('right').textContent=b.ks+' 昆仑'
 $('bar').style.width=(b.ts+b.ks?100*b.ts/(b.ts+b.ks):50)+'%'
 }
 tick()
 }else if(mod)review(b.wishes)
 else if(host){
 approved=b.wishes.filter(w=>w.ok)
 const ok=h=>approved.filter(w=>w.h===h).length
 $('stats').textContent='太行 '+b.T+' 人 / '+ok('T')+' 愿　✦　昆仑 '+b.K+' 人 / '+ok('K')+' 愿　·　待审核 '+(b.wishes.length-approved.length)
 $('go').disabled=!ok('T')||!ok('K');$('go').nextElementSibling.textContent=$('go').disabled?'每院至少一条已审核心愿 · Approve a wish per house to unlock':'校长鸣锣 · Freeze & start'
 for(const el of document.querySelectorAll('.bullet'))if(!approved.some(w=>w.id===Number(el.dataset.id)))el.remove()
 }else if(me.id){
 $('badge').textContent=team(me.house)+' · #'+me.id;$('send').hidden=me.sent
 $('status').textContent=!me.sent?'':me.ok===null?'待审核 · Awaiting review':me.ok?'已入围 · In the prize draw':'未入选 · You can still race'
 }
 previous=phase
}
setInterval(()=>{
 if(!host||!approved.length||$('stage').hidden)return
 const w=approved[cursor++%approved.length],el=document.createElement('div'),wall=$('wall')
 el.className='bullet '+w.h;el.dataset.id=w.id;el.textContent=(w.h==='T'?'太行':'昆仑')+'  ✦  '+w.msg
 el.style.top=(row++%5*20)+'%';wall.append(el);if(el.offsetWidth>wall.clientWidth*.55)el.style.fontSize='clamp(15px,1.45vw,27px)'
 const distance=wall.clientWidth+el.offsetWidth
 el.animate([{transform:'translateX(0)'},{transform:'translateX(-'+distance+'px)'}],{duration:distance/wall.clientWidth*11500}).onfinish=()=>el.remove()
},1350)
if(student)run()
