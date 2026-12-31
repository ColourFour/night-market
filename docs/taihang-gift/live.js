import QR from './qr.js'
import {API_BASE} from '../config.js'
const $=id=>document.getElementById(id), endpoint=new URL('./gala27',API_BASE)
const args=new URLSearchParams(location.hash.slice(1)), params=new URLSearchParams(location.search)
const demo=params.has('demo'), student=params.get('demo')==='student'||(!demo&&(args.has('join')||params.has('student'))), mod=!demo&&!student&&(params.has('moderate')||args.has('review')), host=!student&&!mod
let room=args.get('join')||args.get('review')||args.get('room'),key='',token=null, state,offset=0,taps=0,round=0,busy=false,timer,ac,previous='',seen='',cursor=0,approved=[],row=0
const team=h=>h==='T'?'太行 Taihang':'昆仑 Kunlun'
const show=id=>{for(const el of document.querySelectorAll('main>section, main>form'))el.hidden=el.id!==id}
if(student&&!demo){
 try{token=localStorage.gala27id||crypto.randomUUID();localStorage.gala27id=token}catch{token=crypto.randomUUID()}
}else if(mod){
 show('login');$('enter').textContent='进入 · Enter'
}
const pair=!demo&&!student?'projector-v4':null
const channel=pair&&window.BroadcastChannel?new BroadcastChannel('gala27-'+pair):null
const passKey='gala27.projector'
let savedPass=null,autoAt=0,waitSpin=null
function rememberPass(code,pass){
 savedPass={code,pass,expires:Date.now()+86400000}
 try{localStorage.setItem(passKey,JSON.stringify(savedPass))}catch{}
}
function projectorPass(){
 if(!host||demo||!room)return
 if(savedPass?.code!==room){
  try{savedPass=JSON.parse(localStorage.getItem(passKey))}catch{}
 }
 if(savedPass?.code===room&&savedPass.expires>Date.now())return savedPass.pass
}
if(host&&!demo&&args.has('screen')){
 const [code,pass]=args.get('screen').split('.')
 if(code&&pass){room=code;rememberPass(code,pass)}
 history.replaceState(null,'',location.pathname+location.search)
}
let armed=0
function disarm(){
 armed=0;$('strike').hidden=true
 if(mod)channel?.postMessage({op:'off',room})
}
if(channel)channel.onmessage=({data})=>{
 if(data.room!==room||!state||(['needList','wheel','spin','replay'].includes(data.op)&&data.round!==round))return
 if(data.op==='needList'&&mod&&state.result){sentWheel='';sendRoster();return}
 if(data.op==='replay'&&mod&&state.result&&data.round===round){run('retry',{round});return}
 if(data.op==='wheel'&&host&&state.result===data.side){
  paired=data.list
  if(data.winner){state.winner=data.winner;state.prize=data.prize}
  if(previous==='final')present(true)
  return
 }
 if(data.op==='spin'&&mod&&state.result&&!state.winner){run('spin',{round});return}
 if(state.start)return
 if(host){
  $('strike').hidden=data.op!=='arm'
  if(data.op==='arm'){armed=Date.now()+60000;setTimeout(()=>{if(Date.now()>=armed)disarm()},60100)}
 }else if(mod&&data.op==='fire'&&Date.now()<armed){disarm();run('start')}
}
$('strike').onclick=()=>{if(Date.now()<armed){celebrate();channel.postMessage({op:'fire',room})}disarm()}
$('arm').onclick=()=>{
 if(Date.now()<armed)disarm()
 else{armed=Date.now()+60000;channel.postMessage({op:'arm',room})}
 render()
}
let celebratedAt=-Infinity
function celebrate(sound=true){
 if(performance.now()-celebratedAt<4000)return
 celebratedAt=performance.now()
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const layer=document.createElement('div')
  layer.style.cssText='position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:99'
  document.body.append(layer)
  for(let i=0;i<116;i++){
   const side=i%2?1:-1, travel=side*(12+Math.random()*68),peak=40+Math.random()*63
   const paper=document.createElement('i')
   paper.style.cssText='position:absolute;top:79%;left:'+(side>0?0:100)+'%;width:clamp(5px,.68vw,14px);height:clamp(9px,1.18vw,24px);background:'+['#ffdb54','#fff4c0','#ff5965','#7cdcff','#ff9c37'][i%5]
   layer.append(paper)
   const frames=[]
   for(let k=0;k<=28;k++){
    const t=k/28,x=travel*(1-Math.pow(1-t,2.5))+1.5*Math.sin(i+t*14),y=-4*peak*t*(1-t)+29*t*t
    frames.push({transform:'translate('+x+'vw,'+y+'vh) rotate('+(i+t*740*side)+'deg) rotateX('+(t*1350+i)+'deg)',opacity:Math.min(1,(1-t)*5)})
   }
   paper.animate(frames,{duration:1350+Math.random()*880,delay:Math.random()*120,fill:'both'})
  }
  setTimeout(()=>layer.remove(),2500)
 }
 if(!sound)return
 try{
  ac??=new AudioContext();ac.resume()
  const start=ac.currentTime+.012
  // Short rising air-bubble transients with no resonant tail.
  for(const [offset,hz,volume] of [[0,570,.15],[.088,780,.115],[.204,660,.13]]){
   const at=start+offset,osc=ac.createOscillator(),gain=ac.createGain()
   osc.type='sine'
   osc.frequency.setValueAtTime(hz,at)
   osc.frequency.exponentialRampToValueAtTime(hz*2.15,at+.031)
   gain.gain.setValueAtTime(0,at)
   gain.gain.linearRampToValueAtTime(volume,at+.004)
   gain.gain.exponentialRampToValueAtTime(.0001,at+.048)
   gain.gain.linearRampToValueAtTime(0,at+.052)
   osc.connect(gain).connect(ac.destination)
   osc.onended=()=>{osc.disconnect();gain.disconnect()}
   osc.start(at);osc.stop(at+.053)
  }
 }catch{}
}
function qr(){
 const base=location.href.split('#')[0]

 const q=new QR(0,0);q.addData(demo?base.split('?')[0]+'?demo=student':base+'#join='+room);q.make()
 const c=document.querySelector('canvas'),n=q.getModuleCount(),ctx=c.getContext('2d')
 c.height=c.width=(n+8)*8;ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.width);ctx.fillStyle='black'
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(q.isDark(i,j))ctx.fillRect((j+4)*8,(i+4)*8,8,8)
}
async function request(op,extra={}){
 if(demo)throw Error('Rehearsal is offline')
 const headers={'Content-Type':'application/json'}
 if(key)headers.Authorization='Bearer '+key
 const start=Date.now(),res=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify({op,r:room,p:token,projector:projectorPass(),...extra}),signal:AbortSignal.timeout(6500)})
 const x=await res.json()
 if(!res.ok)throw Error(x.error||'Connection error')
 if(x.now){
 lastLatency=Date.now()-start
 latencySamples.push(lastLatency);if(latencySamples.length>7)latencySamples.shift()
 const delta=x.now-(start+Date.now())/2
 if(!state||(lastLatency<=Math.min(...latencySamples)+150&&(!state.start||remaining()>15500||state.result)))offset=state?offset*.65+delta*.35:delta
 }
 return x
}
const latencySamples=[]
function latencyLabel(){
 const sorted=latencySamples.slice().sort((a,b)=>a-b)
 return 'API '+lastLatency+' ms'+(sorted.length>=3?' · median '+sorted[Math.floor(sorted.length/2)]+' ms':'')
}
let failures=0,choice='',sentFinal='',lastLatency=0
const jitter=(min,range)=>min+Math.random()*range
function nextPoll(){
 if(failures)return state?.start&&!state.result?jitter(500,700):jitter(Math.min(24000,1000*2**failures),1500)
 if(!student){
  if(state?.result)return state.winner?3200:1100
  if(!state?.start)return mod?2400:1800
  return remaining()>15300?1300:mod?800:300
 }
 if(!state)return jitter(2000,1500)
 if(!state.me.sent)return state.full&&!state.start?jitter(13000,4000):null
 if(state.result)return state.winner?jitter(6500,2600):jitter(2400,1400)
 if(!state.start)return jitter(6800,2600)
 const left=remaining()
 // One clock correction before kickoff, then a randomized first batch.
 if(left>20500)return left-15000-jitter(1200,3500)
 if(left>15000)return left-15000+jitter(180,950)
 if(left>1400)return Math.max(120,jitter(910,330)-Math.min(400,lastLatency))
 return Math.max(0,left+2110)+jitter(40,1150)
}
function schedule(){
 clearTimeout(timer)
 const delay=nextPoll()
 if(delay!==null)timer=setTimeout(()=>run(),delay)
}
// Flush independently of a slow batch. The server takes the highest total once per ticket.
function finishBatch(){
 if(!student||demo||!state?.me.ok||state.result||!state.start||!taps)return
 const tag=room+'-'+round
 if(sentFinal===tag||remaining()>0||remaining()<-1700)return
 sentFinal=tag
 const packet={count:taps,round,final:true}
 const flush=async retry=>{
  if(state?.result||room+'-'+round!==tag||remaining()<-1800)return
  try{
   const x=await request('tap',packet)
   if(!retry&&x.me.taps<packet.count)setTimeout(()=>flush(true),170)
  }catch{if(!retry)setTimeout(()=>flush(true),160)}
 }
 setTimeout(()=>flush(false),jitter(30,730))
}
function resumeSync(){
 if(!demo&&!busy&&(student||host||active)&&!document.hidden){
  finishBatch()
  clearTimeout(timer)
  timer=setTimeout(()=>run(),jitter(40,480))
 }
}
window.addEventListener('online',resumeSync)
document.addEventListener('visibilitychange',resumeSync)
let pending=null,active=false
async function run(op,extra){
 if(busy){if(op)pending=[op,extra];return}
 clearTimeout(timer);busy=true
 try{
 if(op==='fresh'){
 room=(await request('fresh')).code;history.replaceState(null,'','?moderate=1');op='stage';seen=''
 }
 if((student||mod)&&!room)room=(await request('wall')).code
 const racing=student&&state?.start&&!state.result&&remaining()>0&&remaining()<=15000
 const x=await request(op||(student?racing&&taps>state.me.taps?'tap':'state':host?'wall':'stage'),op?extra:{count:taps,round})
 if(host&&(!active||room!==x.code)){paired=[];drawKey="";room=x.code;disarm();qr();cursor=0}
 failures=0;active=true;$('key').value='';$('notice').textContent=''
 if(x.round!==round||op==='fresh'||(state&&state.code!==x.code)){previous='';stopWaiting();round=x.round;taps=0;paired=[];animation?.cancel();animation=null;spun=false;drawKey=''}
 if(host&&state?.winner&&x.code===state.code&&x.round===state.round&&x.result===state.result&&!x.winner){x.winner=state.winner;x.prize=state.prize}
 if(mod&&x.projectorPass){
  if(savedPass?.code!==room||savedPass.pass!==x.projectorPass)rememberPass(room,x.projectorPass)
  $('resultLink').href=$('projectorLink').href='./live.html?v=24#screen='+room+'.'+x.projectorPass
 }
 if(host&&x.entries?.length)paired=x.entries
 state=x;if(x.me.sent)choice='';taps=Math.max(taps,x.me.taps||0);render()
  }catch(e){
  failures++
  if(student&&state&&e.message.includes('200 spots')){state.full=true;render()}
  $('notice').textContent=e.message
  if(!active&&mod)show('login')
 }
 finally{
 busy=false
 if(pending){const next=pending;pending=null;run(...next)}
 else if(host||active||student)schedule()
 }
}
$('login').onsubmit=e=>{e.preventDefault();if(busy)return;key=$('key').value.trim();run('stage')}
for(const h of ['T','K'])$('team'+h).onclick=()=>{
 if(demo){state.me={house:h,id:101};render()}else{choice=h;render()}
}
$('send').onsubmit=e=>{
 e.preventDefault()
 const data={house:state.me.house||choice,wish:new FormData(e.target).get('wish'),name:$('studentName').value.trim(),home:$('home').value.trim()}
 if(!data.name||!data.home)return
 if(demo){state.me.sent=state.me.ok=true;practice();return}
 run('wish',data)
}
$('go').onclick=()=>{disarm();celebrate();run('start')}
$('fresh').onclick=()=>{if(confirm('Reset all signups and issue a new QR code? Students must register again. 重置后所有人需重新扫码报名。'))run('fresh')}
$('retry').onclick=()=>{celebrate();run('retry',{round})}
$('again').onclick=()=>{if(host&&state?.result){celebrate();channel?.postMessage({op:'replay',room,round})}}
$('full').hidden=!host||!document.fullscreenEnabled
$('full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('notice').textContent='Fullscreen unavailable'}
}
const remaining=()=>state.start+15000-Date.now()-offset
let lastTap=-Infinity
$('tap').onpointerdown=e=>{
 e.preventDefault()
 if(demo&&student&&!state.start){practice();return}
 if(!state.me.ok||state.result||remaining()>15000||remaining()<=0||!e.isPrimary||performance.now()-lastTap<100)return
 lastTap=performance.now();taps=Math.min(150,taps+1);$('tap').animate([{transform:'scale(.92)'},{transform:'scale(1)'}],130)
}
function positionRope(taihang,kunlun){
 const total=taihang+kunlun
 const share=total?taihang/total:.5
 const tenths=Math.round(share*1000)
 $('bar').style.width=(share*100)+'%'
 $('pctT').textContent=(tenths/10).toFixed(1)+'%'
 $('pctK').textContent=((1000-tenths)/10).toFixed(1)+'%'
 const group=$('pull')
 const travel=Math.max(0,($('board').clientWidth-group.offsetWidth)/2-6)
 group.style.transform='translateX('+(travel*(1-2*share)).toFixed(2)+'px)'
}
window.addEventListener('resize',()=>{if(state?.board&&!$('race').hidden)positionRope(state.board.ts,state.board.ks)})
function tick(){
 if(host&&previous==='final'&&state?.result&&!state.winner&&requestedUntil&&Date.now()>=requestedUntil){
  stopWaiting();autoAt=0;present()
 }
 if(host&&previous==='final'&&state?.result&&!state.winner&&autoAt&&!$('spin').disabled){
  const left=Math.ceil((autoAt-Date.now())/1000)
  if(left>0)$('lucky').textContent='自动抽奖 · Auto spin in '+left+'s'
  else if(Date.now()>=requestedUntil&&!$('spin').disabled)$('spin').onclick()
 }
 if(previous==='scores'&&Date.now()>=scoreUntil){render();return}
 if(!state?.start||state.result)return
 const t=remaining(),waiting=t>15000
 if(t<=0&&student&&demo){
  state.start=null
  $('cue').textContent='练习结束 · Practice complete'
  $('clock').textContent=taps+(taps===1?' tap':' taps')
  $('count').textContent=team(state.me.house)
  $('tap').hidden=false
  $('tap').style.fontSize='min(5vw,24px)'
  $('tap').textContent='再来一次 · Retry'
  return
 }
 if(t<=0)finishBatch()
 $('duel').classList.toggle('pulling',!waiting&&t>0&&!student)
 $('cue').textContent=waiting?'拔河倒计时 · Race starts in':t>0?'全力冲刺 · TAP!':'计分中 · Final scores…'
 $('clock').textContent=waiting?Math.min(25,Math.ceil((t-15000)/1000)):(Math.max(0,t)/1000).toFixed(1)
 $('tap').hidden=!student||!state.me.ok||waiting||t<=0
 $('count').textContent=student&&state.me.id?team(state.me.house)+' · '+(state.totals?state.me.taps:taps)+' taps':''
}
setInterval(tick,50)
function review(wishes){
 const sig=JSON.stringify(wishes);if(sig===seen)return;seen=sig
 const q=$('queue');q.replaceChildren()
 for(const w of wishes.slice().sort((a,b)=>Number(a.ok)-Number(b.ok))){
 const d=document.createElement('div');d.textContent=team(w.h)+' · '+w.name+' / '+w.home+' · '+displayWish(w.msg)
 const nav=document.createElement('nav')
 for(const ok of w.ok?[false]:[true,false]){
 const btn=document.createElement('button');btn.textContent=ok?'✓ 通过 Approve':'× 隐藏 Hide';btn.onclick=()=>run('review',{id:w.id,ok});nav.append(btn)
 }
 d.append(nav);q.append(d)
 }
 if(!wishes.length)q.textContent='等待心愿 · Waiting for wishes'
}
let scoreRound='', scoreUntil=0
function showTotals(board){
 for(const [h,k] of [['T','ts'],['K','ks']]){
  const value=board?.[k]
  const el=$('total'+h)
  el.textContent=value==null?'…':Number(value).toLocaleString('en-US')
  el.style.fontSize=value>=10000?'min(6.4vw,10vh)':''
 }
}
function render(){
 const {me,board:b,start,result,winner,prize}=state
 const id=room+'-'+round+'-'+start
 if(mod&&result)sendRoster()
 if(result&&scoreRound!==id){
  scoreRound=id
  scoreUntil=winner?0:Math.min(Date.now()+7000,start+24000-offset)
  showTotals(b||state.totals)
 }
 if(result&&Date.now()<scoreUntil){
  if(previous!=='scores'){
   show('scores');previous='scores';$('fresh').hidden=true
   $('title').textContent='拔河成绩 · Final scores'
   $('scores').dataset.side=result
   $('champion').textContent=result==='tie'?'平局 · Tie':team(result)+' 胜出 · Wins!'
  }
  return
 }
 if(student&&!demo&&!me.sent&&(state.full||start)){
  show('closed')
  $('closedText').textContent=start?'报名已截止 · Entries closed':'报名已满 · All 200 spots are taken'
  return
 }
 if(!result){autoAt=0;stopWaiting()}
 const phase=result?'final':start?'race':mod?'moderate':host?'stage':(me.id||choice)?'player':'join'
 show(phase)
 $('fresh').hidden=!mod
 $('title').textContent=result?'2027 · 新年大礼':start?'学院拔河 · Tap Race':'2027 山间心愿 · Wish Wall'
 if(result){
 if(previous!=='final'){autoAt=host?Date.now()+8000:0;drawKey='';spun=false;requestedUntil=0;$('prize').textContent='';$('lucky').textContent='';$('final').classList.remove('revealed')}
 $('win').textContent=result==='tie'?'平局 · Tie':team(result)+' 胜出 · Wins!'
 $('totals').textContent=b?'太行 Taihang '+b.ts+'  ·  '+b.ks+' Kunlun 昆仑':''
 $('retry').hidden=!mod;$('endNav').hidden=!host
 $('resultLink').hidden=!mod
 $('connect').hidden=true
 $('again').hidden=!demo&&!(host&&channel&&(paired.length||result==='tie'))
 if(mod){
  $('lottery').hidden=true
  $('title').textContent='拔河成绩 · Final scores'
  $('mine').textContent=winner?'抽奖结束 · Draw complete':'大屏自动抽奖 · Automatic draw on screen'
  $('resultLink').textContent=winner?'大屏查看获奖者 · Show winner on projector ↗':'打开抽奖大屏 · Open prize wheel ↗'
 }else present()
 }else if(start){
 $('board').hidden=student
 if(student&&previous!=='race')window.scrollTo(0,0)
 if(host&&previous!=='race'){disarm();if(remaining()>15000&&!demo)celebrate(false)}
 if(b){
 $('left').textContent='太行 Taihang '+b.ts;$('right').textContent=b.ks+' Kunlun 昆仑'
 positionRope(b.ts,b.ks)
 if(mod)$('diagnostics').textContent=(b.active||0)+' tapping · '+latencyLabel()
 }
 tick()
 }else if(mod||host){
 approved=b.wishes.filter(w=>w.ok)
 if(host)$('qr').style.setProperty('--size',(35-Math.min(1,approved.length/16)*13)+'vh')
 const ok=h=>approved.filter(w=>w.h===h).length;
 const stats=$(mod?'statsMod':'stats')
 stats.replaceChildren()
 for(const h of ['T','K']){
  const label=document.createElement('span');label.className=h
  label.textContent=team(h)+' · '+ok(h)+' 愿'
  if(h==='K')stats.append('　✦　')
  stats.append(label)
 }
 if(host&&!demo){
  $('hint').textContent=approved.length>=200?'报名已满 · All 200 spots are taken':'扫码报名赢大奖！ · Sign up to win a prize!'
  $('scan').textContent=approved.length>=200?'已满 · Full':'扫码报名 · Scan to sign up'
 }
 if(mod){
  $('health').textContent=approved.length+' / 200 · '+(200-approved.length)+' spots left · '+latencyLabel()
  const locked=!ok('T')||!ok('K')
  $('go').disabled=$('arm').disabled=locked
  $('arm').hidden=!channel
  $('arm').textContent=Date.now()<armed?'关闭大屏按钮 · Disable End':'启用大屏按钮 · Enable End'
  $('ready').textContent=locked?'每院至少一条心愿 · One sign-up per house required':Date.now()<armed?'大屏已就绪 · Switch to the original wall. Keep this tab open for 60s.':'点击结束后停止报名 · Starting freezes entries'
  review(state.entries||[])
 }
 for(const el of document.querySelectorAll('.bubble'))if(!approved.some(w=>w.id===Number(el.dataset.id)))el.remove()
 }else if(me.id||choice){
 if(!me.sent&&!$('choices').childElementCount){
 for(const [i,line] of wishes[me.house||choice].entries()){
 const [zh,en]=line.split('|'),label=document.createElement('label')
 const radio=document.createElement('input');radio.type='radio';radio.name='wish';radio.value=zh;radio.required=true
 const desc=document.createElement('span');desc.textContent=englishWishes[zh]?zh:en
 label.append(radio,displayWish(zh),desc);$('choices').append(label)
 }
 }
 $('badge').textContent=team(me.house||choice)+(me.id?' · #'+me.id:'');$('send').hidden=me.sent
 $('status').textContent=!me.sent?'':me.ok===null?'待审核 · Awaiting review':me.ok?'报名成功 · Registered':'已移除 · Contact your teacher'
 }
 previous=phase
}
const field=$('wall'), still=matchMedia('(prefers-reduced-motion: reduce)').matches
let nextPop=0,placeAfter=0
function burst(el){
 if(!el.isConnected||el.disabled)return
 el.disabled=true
 const x=el.offsetLeft+el.offsetWidth/2,y=el.offsetTop+el.offsetHeight/2
 const tint=el.classList.contains('T')?'#bef1ff':'#ffe098'
 if(still){el.remove();return}
 for(let n=0;n<10;n++){
  const a=Math.PI*n/5+.12,r=el.offsetWidth*(.49+Math.random()*.32)
  const bit=document.createElement('span')
  bit.className='foam';bit.textContent=n%3?'•':'✦'
  bit.style.cssText='left:'+x+'px;top:'+y+'px;--tint:'+tint+';font-size:'+(8+Math.random()*11)+'px'
  field.append(bit)
  bit.animate([{transform:'translate(-50%,-50%) scale(.3)'},{opacity:1,offset:.38},{transform:'translate('+Math.cos(a)*r+'px,'+Math.sin(a)*r+'px) scale(.4)',opacity:0}],{duration:510+Math.random()*300,easing:'ease-out'}).onfinish=()=>bit.remove()
 }
 el.animate([{scale:1},{scale:1.13,opacity:1,offset:.4},{scale:1.28,opacity:0}],{duration:260,fill:'forwards'}).onfinish=()=>el.remove()
 placeAfter=performance.now()+360
}
function fillWall(){
 if(!host||document.hidden||$('stage').hidden||!approved.length)return
 const now=performance.now(),width=field.clientWidth,height=field.clientHeight
 if(width<100||height<100||now<placeAfter)return
 const nodes=[...field.querySelectorAll('.bubble')]
 const live=new Set(nodes.map(el=>+el.dataset.id))
 const q=$('qr'),qx=q.offsetWidth/2,qy=q.offsetHeight/2
 const circles=nodes.map(el=>({x:el.offsetLeft+el.offsetWidth/2,y:el.offsetTop+el.offsetHeight/2,r:el.offsetWidth/2}))
 const clear=(x,y,r)=>Math.hypot(Math.max(0,Math.abs(x-width/2)-qx),Math.max(0,Math.abs(y-height/2)-qy))>r+10
 for(let i=0;i<circles.length;i++){
  const {x,y,r}=circles[i]
  if(!clear(x,y,r)){nodes[i].remove();return}
 }
 if(!nextPop)nextPop=now+4900
 if(nodes.length>=2&&now>=nextPop&&!still){
  nextPop=now+1950+Math.random()*2150
  burst(nodes[Math.floor(Math.random()*Math.ceil(nodes.length*.55))]);return
 }
 if(nodes.length>=Math.min(60,approved.length))return
 let w
 for(let i=0;i<approved.length;i++){
  const item=approved[(cursor+i)%approved.length]
  if(!live.has(item.id)){w=item;break}
 }
 if(!w)return
 const english=englishWishes[w.msg]
 const base=Math.max(62,Math.min(118,width*.068,height*.255))*(english?1.32:1)
 let best=null
 for(let n=0;n<150;n++){
  const r=Math.round(Math.max(30,base*(n<80?.44+Math.random()*.12:.39)))
  const x=r+7+Math.random()*(width-2*r-14),y=r+7+Math.random()*(height-2*r-14)
  if(!clear(x,y,r))continue
  const space=circles.reduce((d,o)=>Math.min(d,Math.hypot(x-o.x,y-o.y)-o.r-r),width)
  if(space<12)continue
  const rank=Math.min(space,base*.83)+Math.random()*base*.45+r
  if(!best||rank>best.rank)best={x,y,r,rank}
 }
 if(!best){
  if(still&&nodes.length&&now>=nextPop){nodes[0].remove();nextPop=now+4000}
  placeAfter=now+550;return
 }
 const {x,y,r}=best
 cursor=(approved.indexOf(w)+1)%approved.length
 const el=document.createElement('button')
 el.type='button';el.className='bubble '+w.h;el.dataset.id=w.id
 const split=/^(太行|昆仑|玉脉|雪峰|山脊|丹花)/.test(w.msg)?2:3
 el.textContent=w.msg.slice(0,split)+'\n'+w.msg.slice(split)
 el.setAttribute('aria-label',team(w.h)+' · '+displayWish(w.msg))
 el.style.cssText='width:'+2*r+'px;left:'+(x-r)+'px;top:'+(y-r)+'px;--font:'+Math.max(11,Math.floor(r*(split===2?.395:.45)))+'px'
 if(english){
  const words=english.split(' ')
  const lines=[0,2,4].map(i=>words.slice(i,i+2).join(' '))
  el.textContent=lines.join('\n')
  el.style.letterSpacing='normal'
  el.style.fontFamily='Georgia, serif'
  el.style.textAlign='center'
  el.style.fontSize=Math.floor(r*.26)+'px'
 }
 field.append(el)
 if(english){
  const content=document.createRange()
  content.selectNodeContents(el)
  const rect=content.getBoundingClientRect()
  const factor=Math.min(1,r*1.61/rect.width,r*1.15/rect.height)
  if(factor<1)el.style.fontSize=(Math.floor(r*.26)*factor)+'px'
 }
 el.onclick=()=>burst(el)
 if(!still){
  el.animate([{scale:.35,opacity:0},{scale:1.06,opacity:1,offset:.72},{scale:1}],{duration:510,easing:'ease-out'})
  el.animate([{transform:'translate(-3px,4px)'},{transform:'translate(3px,-4px)'}],{duration:2400+Math.random()*2000,iterations:Infinity,direction:'alternate',easing:'ease-in-out',delay:-Math.random()*3000})
 }
}
if(host){
 new ResizeObserver(()=>{field.querySelectorAll('.bubble').forEach(el=>el.remove())}).observe(field)
 setInterval(fillWall,165)
}
// Retain the server-approved preset keys across old and new clients.
const englishWishes={
 "山脊载福前行": "May luck follow every Taihang trail",
 "借松风送好梦": "May pine winds bring sweet dreams",
 "愿心中有青山": "Carry green hills in your heart",
 "翻过山就是春": "Spring waits beyond the next ridge",
 "听松涛忘烦恼": "Let tall pines hush your worries",
 "把笑声种满山": "May our laughter fill the hills",
 "昆仑雪润前程": "May Kunlun snow bless your journey",
 "摘颗星送给你": "A summit star shines for you",
 "等雪融看花开": "May flowers follow every winter thaw",
 "愿心愿越雪线": "May your dreams cross the snowline",
 "愿新雪覆旧愁": "Let fresh snow bury old worries",
 "向云端许个愿": "Send a wish above the clouds"
}
const displayWish=key=>englishWishes[key]||key
const wishes={"T":["太行松立初心|May Taihang pines keep you true","山脊载福前行|May blessings travel with you","丹花岁岁安康|May red blooms bring lasting health","借松风送好梦|Let the pines sing you to sleep","越千峰见知己|Find a friend beyond the peaks","愿心中有青山|Carry a mountain in your heart","让山谷记住你|Leave your echo in the valley","翻过山就是春|Spring is one ridge away","愿脚下有新路|Find a new trail this year","听松涛忘烦恼|Lose your worries in the pines","愿来年敢登高|Dare to climb higher this year","把笑声种满山|Fill the hills with laughter"],"K":["昆仑雪润前程|May Kunlun snow bless your journey","玉脉长风送吉|May jade peaks send good fortune","雪峰福伴朝夕|May joy stay from dawn to dusk","摘颗星送给你|A star from the summit for you","愿风雪皆成诗|Turn every snowstorm into a poem","等雪融看花开|Stay for the flowers after the thaw","借月光照归途|Let moonlight guide you home","愿心愿越雪线|Let your wish cross the snowline","乘长风追日出|Ride the wind to sunrise","愿新雪覆旧愁|Let fresh snow bury old worries","踏雪去见春天|Walk through snow to meet spring","向云端许个愿|Send a wish above the clouds"]}
let sentWheel='',paired=[],drawKey='',spun=false,animation=null
function wheel(list){
 const counts=new Map()
 const key=e=>e.name.trim().normalize().toLowerCase()
 for(const e of list)counts.set(key(e),(counts.get(key(e))||0)+1)
 const labels=list.map(e=>e.name+(counts.get(key(e))>1?' #'+e.id:''))
 $('rosterCount').textContent='抽奖名单 · '+labels.length+' '+(labels.length===1?'name':'names')
 $('namesList').replaceChildren(...labels.map(label=>{
  const li=document.createElement('li');li.textContent=label;return li
 }))
 $('wheelNames').open=false
 const c=$('disc'),ctx=c.getContext('2d'),step=2*Math.PI/list.length
 ctx.setTransform(1,0,0,1,900,900);ctx.clearRect(-900,-900,1800,1800)
 for(let i=0;i<list.length;i++){
  ctx.save();ctx.rotate(i*step-Math.PI/2)
  ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,894,-step/2,step/2);ctx.closePath()
  ctx.fillStyle=['#84101a','#b13119','#630912','#a52218'][i%4];ctx.fill()
  ctx.lineWidth=3;ctx.strokeStyle='#efc677';ctx.stroke()
  ctx.translate(562,0);if(Math.sin(i*step)<0)ctx.rotate(Math.PI)
  ctx.fillStyle='#fff1ca';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+Math.min(94,410*step)+'px Georgia'
  ctx.fillText(labels[i],0,0,555);ctx.restore()
 }
}
let requestedUntil=0
function stopWaiting(){
 waitSpin?.cancel();waitSpin=null;requestedUntil=0
}
function eligible(e){return e.ok&&(state.result==='tie'||e.h===state.result)}
function sendRoster(){
 if(!mod||!channel||!state.result)return
 const {result,winner,prize,entries}=state
 const list=entries?.filter(eligible).map(({name,id})=>({name,id}))
 const updateKey=[room,round,result,winner].join('/')
 if(!list?.length||updateKey===sentWheel)return
 sentWheel=updateKey
 channel.postMessage({op:'wheel',room,round,side:result,winner,prize,list})
}
function present(fromRelay=false){
 if(mod)return
 const {result,winner,me,entries}=state
 const candidates=entries?entries.filter(eligible):paired
 const expected=state.board?.wishes?.filter(eligible)
 const ids=new Set(candidates.map(e=>e.id))
 const complete=expected?.length>0&&ids.size===expected.length&&expected.every(e=>ids.has(e.id))&&candidates.length===ids.size
 // Show tickets until the private roster arrives. Never draw from a partial list.
 const list=complete?candidates:host?(expected||[]).map(e=>({id:e.id,name:'#'+e.id})):[]
 const index=list.findIndex(e=>e.id===winner)
 if(host&&!fromRelay&&!demo&&!complete)channel?.postMessage({op:'needList',room,round})
 const panel=$('final')
 // Unpaired screens may show public ticket numbers only. Upgrade an
 // already-revealed ticket in place when the private roster arrives.
 $('connect').hidden=!host||complete
 if(host&&panel.classList.contains('revealed')&&complete&&index>=0)$('prize').textContent=list[index].name
 $('lottery').hidden=!host||!list.length||panel.classList.contains('revealed')
 if(host&&list.length)$('again').hidden=false
 if(host&&$('final').classList.contains('revealed')){$('title').textContent='恭喜获奖 · Congratulations!';return}
 $('mine').textContent=me.id?'你的号码 · Ticket #'+me.id+' · 请勿关闭 · Keep open for replay':''
 const signature=JSON.stringify([room,round,result,list.map(e=>[e.id,e.name])])
 if(signature!==drawKey){
  drawKey=signature;animation?.cancel();spun=false
  if(list.length)wheel(list)
 }
 $('spin').disabled=!complete||!!winner||Date.now()<requestedUntil
 $('again').disabled=!!winner||Date.now()<requestedUntil
 const spinTitle=result==='tie'?'TAIHANG × KUNLUN GIFT SPIN':result==='T'?'TAIHANG GIFT SPIN':'KUNLUN GIFT SPIN'
 $('spinNote').textContent=!winner&&Date.now()<requestedUntil?'正在抽奖 · Drawing…':spinTitle
 $('spin').setAttribute('aria-label',spinTitle)
 if(host&&!complete&&!winner){
  $('spinNote').textContent='自动抽奖 · Automatic ticket draw'
  $('lucky').textContent='显示姓名请连接教师端 · Connect to show names'
  return
 }
 if(!winner){
  $('prize').textContent=''
  if(!host)$('lucky').textContent='等待抽奖 · Draw coming up'
  else if(!autoAt&&!requestedUntil)$('lucky').textContent='等待结果 · Tap SPIN to retry'
  else if(Date.now()>=autoAt)$('lucky').textContent=''
  return
 }
 autoAt=0
 const reveal=()=>{
  if(drawKey!==signature||state.winner!==winner||previous!=='final'||(host&&panel.classList.contains('revealed')))return
  if(host){
   $('lottery').hidden=true
   $('final').classList.add('revealed')
   $('prize').textContent=complete&&index>=0?list[index].name:'Ticket #'+winner
   $('title').textContent='恭喜获奖 · Congratulations!'
   $('lucky').textContent='新年大奖 · Grand prize #'+winner
   $('mine').textContent=state.prize?'“'+displayWish(state.prize)+'”':''
   $('again').disabled=false
   celebrate(false)
   return
  }
  $('lucky').textContent='大奖 · Grand prize #'+winner
  $('prize').textContent=(index>=0?list[index].name+(mod?' · '+list[index].home:'')+'  ':'')+'“'+displayWish(state.prize)+'”'
  if(winner===me.id)$('mine').textContent='恭喜！请出示此页领奖 · Show your teacher this ticket!'
 }
 if(host&&index<0){stopWaiting();setTimeout(reveal,0);return}
 if(index<0){if(!spun){spun=true;setTimeout(()=>{if(drawKey===signature)reveal()},5200)}else if($('lucky').textContent.includes('Grand prize'))reveal();return}
 if(spun){if(winner===me.id)$('mine').textContent='恭喜！请出示此页领奖 · Show your teacher this ticket!';return}
 spun=true;$('lucky').textContent='';$('prize').textContent=''
 const initial=waitSpin?((waitSpin.currentTime||0)%900)*.4:0
 stopWaiting()
 const angle=2520-360*index/list.length
 const duration=still?100:4800
 setTimeout(reveal,duration+350)
 if(typeof $('disc').animate!=='function')return
 animation=$('disc').animate([{transform:'rotate('+initial+'deg)'},{transform:'rotate('+angle+'deg)'}],{duration,easing:'cubic-bezier(.12,.62,.18,1)',fill:'forwards'})
 animation.onfinish=reveal
}
$('spin').onclick=()=>{
 if(!host||!state.result||state.winner||$('lottery').hidden||$('spin').disabled)return
 $('wheelNames').open=false
 if(demo){
  const list=state.entries.filter(eligible)
  const lucky=list[Math.floor(Math.random()*list.length)]
  state.winner=lucky.id;state.prize=lucky.msg;present()
 }else{
  autoAt=0
  requestedUntil=Date.now()+8000
  if(!waitSpin&&!still&&typeof $('disc').animate==='function')waitSpin=$('disc').animate([{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}],{duration:900,iterations:Infinity})
  present()
  if(projectorPass())run('wall',{draw:true,round})
  else channel?.postMessage({op:'spin',room,round})
 }
}
function practice(){
 taps=0;lastTap=-Infinity;state.start=Date.now()+3000
 $('tap').style.fontSize=''
 $('tap').textContent='加油 TAP'
 render()
}
if(demo&&student){
 $('demoFlag').hidden=false
 $('demoFlag').textContent='单机练习 · Solo practice · Not linked to screen'
 $('player').querySelector('p:last-child').textContent='报名后倒计时 3 秒 · Practice starts 3 seconds after signup.'
 state={me:{}};render()
}else if(demo)rehearse()
else if(!mod)run()
function rehearse(){
 const names='依依 子墨 嘉宁 浩然 若溪 安琪 明轩 星宇 思远 乐乐 小雨 子涵 凯文 佳怡 明月 博文 安然 梓萱 嘉禾 亦辰 林溪 晨曦 沐阳 诗涵'.split(' ')
 const crowd=params.get('demo')==='200'
 if(crowd){
  const given=names.slice(),family='林陈赵王李周吴宋张杨'
  names.length=0
  for(let i=0;i<200;i++)names.push(family[Math.floor(i/20)]+given[i%20])
  $('demoFlag').textContent='200 人彩排 · 200 PLAYER SIMULATION'
 }
 const b={T:0,K:0,ts:0,ks:0,wishes:[]}
 state={me:{},board:b,start:null,result:null,entries:b.wishes}
 $('demoFlag').hidden=false
 $('again').hidden=false
 $('again').onclick=()=>{
  if(!state.result)return
  animation?.cancel();animation=null;drawKey='';spun=false
  b.ts=b.ks=0
  Object.assign(state,{start:null,result:null,winner:null,prize:null})
  beginRace(25000)
 }
 $('scan').textContent='彩排 · Demo QR'
 $('strike').innerHTML='结束<br>END';$('strike').hidden=false
 qr()
 function arrive(paint=true){
  const i=b.wishes.length,h=i%2?'K':'T'
  b[h]++;b.wishes.push({h,id:101+i,name:names[i],msg:wishes[h][Math.floor(i/2)%wishes[h].length].split('|')[0],ok:true});if(paint)render()
 }
 arrive();arrive()
 const arrivals=setInterval(()=>{arrive();if(b.wishes.length===names.length)clearInterval(arrivals)},crowd?70:560)
 for(const h of ['T','K'])$('boost'+h).onclick=()=>{
  if(remaining()<=15000&&remaining()>0&&!state.result){b[h==='T'?'ts':'ks']++;render()}
 }
 if(params.get('demo')==='tie'){
  clearInterval(arrivals)
  while(b.wishes.length<names.length)arrive(false)
  state.start=Date.now()-17000;state.result='tie'
  $('demoFlag').textContent='平局彩排 · 0–0 DEMO'
  render()
 }
 $('strike').onclick=()=>beginRace(25000)
 function beginRace(delay){
  if(state.start)return
  clearInterval(arrivals)
  while(b.wishes.length<names.length)arrive(false)
  if(delay)celebrate()
  state.start=Date.now()+delay;render()
  $('demoTaps').hidden=delay>0
  const bias=Math.random()<.5?-1:1
  const race=setInterval(()=>{
   const t=remaining()
   if(t>15000)return
   if(t<=0){
    clearInterval(race);$('demoTaps').hidden=true
    state.result=b.ts===b.ks?'tie':b.ts>b.ks?'T':'K'
   }else{
    $('demoTaps').hidden=false
    const swing=bias*Math.cos((15000-t)/1300)*.24
    for(let i=0;i<Math.max(2,b.T+b.K);i++){
     if(Math.random()<.55)b[Math.random()<.5+swing?'ts':'ks']++
    }
   }
   render()
  },160)
 }
}

