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
let armed=0
function disarm(){
 armed=0;$('strike').hidden=true
 if(mod)channel?.postMessage({op:'off',room})
}
if(channel)channel.onmessage=({data})=>{
 if(data.room!==room||!state)return
 if(data.op==='needList'&&mod&&state.result){present();return}
 if(data.op==='wheel'&&host&&state.result===data.side){
  paired=data.list;if(data.winner){state.winner=data.winner;state.prize=data.prize}present();return
 }
 if(data.op==='spin'&&mod&&state.result&&!state.winner){run('spin');return}
 if(state.start)return
 if(host){
  $('strike').hidden=data.op!=='arm'
  if(data.op==='arm'){armed=Date.now()+60000;setTimeout(()=>{if(Date.now()>=armed)disarm()},60100)}
 }else if(mod&&data.op==='fire'&&Date.now()<armed){disarm();run('start')}
}
$('strike').onclick=()=>{if(Date.now()<armed){gong();channel.postMessage({op:'fire',room})}disarm()}
$('arm').onclick=()=>{
 if(Date.now()<armed)disarm()
 else{armed=Date.now()+60000;channel.postMessage({op:'arm',room})}
 render()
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

 const q=new QR(0,0);q.addData(demo?base.split('?')[0]+'?demo=student':base+'#join='+room);q.make()
 const c=document.querySelector('canvas'),n=q.getModuleCount(),ctx=c.getContext('2d')
 c.height=c.width=(n+8)*8;ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.width);ctx.fillStyle='black'
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(q.isDark(i,j))ctx.fillRect((j+4)*8,(i+4)*8,8,8)
}
async function request(op,extra={}){
 if(demo)throw Error('Rehearsal is offline')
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
 if(op==='fresh'){
 room=(await request('fresh')).code;history.replaceState(null,'','?moderate=1');op='stage';seen=''
 }
 if((student||mod)&&!room)room=(await request('wall')).code
 const racing=student&&state?.start&&!state.result&&remaining()>0&&remaining()<=15000
 const x=await request(op||(student?racing&&taps>state.me.taps?'tap':'state':host?'wall':'stage'),op?extra:{count:taps,round})
 if(host&&(!active||room!==x.code)){paired=[];drawKey="";room=x.code;disarm();qr();cursor=0}
 active=true;$('key').value='';$('notice').textContent=''
 if(x.round!==round){round=x.round;taps=0}
 state=x;taps=Math.max(taps,x.me.taps||0);render()
 }catch(e){$('notice').textContent=e.message;if(!active&&mod)show('login')}
 finally{
 busy=false
 if(pending){const next=pending;pending=null;run(...next)}
 else if(host||(active||student)&&(!state?.winner||state.result==='tie'))timer=setTimeout(()=>run(),state?.result?(state.winner?3000:900):state?.start?(student?300:220):mod?2000:student?1600:1100)
 }
}
$('login').onsubmit=e=>{e.preventDefault();if(busy)return;key=$('key').value.trim();run('stage')}
for(const h of ['T','K'])$('team'+h).onclick=()=>{
 if(demo){state.me={house:h,id:101};render()}else run('join',{house:h})
}
$('send').onsubmit=e=>{
 e.preventDefault()
 const data={wish:new FormData(e.target).get('wish'),name:$('studentName').value.trim(),home:$('home').value.trim()}
 if(!data.name||!data.home)return
 if(demo){state.me.sent=state.me.ok=true;render();$('status').textContent='模拟报名成功 · Preview only, no data saved';return}
 run('wish',data)
}
$('go').onclick=()=>{disarm();gong();run('start')}
$('fresh').onclick=()=>{if(confirm('Start a new room with a new QR code? 新建活动并更换二维码？'))run('fresh')}
$('retry').onclick=()=>run('retry')
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
const remaining=()=>state.start+15000-Date.now()-offset
let lastTap=0
$('tap').onpointerdown=e=>{
 e.preventDefault()
 if(!state.me.ok||state.result||remaining()>15000||remaining()<=0||!e.isPrimary||performance.now()-lastTap<65)return
 lastTap=performance.now();taps=Math.min(150,taps+1);if(remaining()<550&&!busy)run();$('tap').animate([{transform:'scale(.92)'},{transform:'scale(1)'}],130)
}
function tick(){
 if(!state?.start||state.result)return
 const t=remaining(),waiting=t>15000
 $('cue').textContent=waiting?'封盘 · GET READY':t>0?'全力冲刺 · TAP!':'计分中 · Final scores…'
 $('clock').textContent=waiting?Math.ceil((t-15000)/1000):(Math.max(0,t)/1000).toFixed(1)
 $('tap').hidden=!student||!state.me.ok||waiting||t<=0
 $('count').textContent=student&&state.me.id?team(state.me.house)+' · '+taps+' taps':''
}
setInterval(tick,50)
function review(wishes){
 const sig=JSON.stringify(wishes);if(sig===seen)return;seen=sig
 const q=$('queue');q.replaceChildren()
 for(const w of wishes.slice().sort((a,b)=>Number(a.ok)-Number(b.ok))){
 const d=document.createElement('div');d.textContent=team(w.h)+' · '+w.name+' / '+w.home+' · '+w.msg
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
 if(previous!=='final'){drawKey='';spun=false}
 $('win').textContent=result==='tie'?'平局 · Tie':team(result)+' 胜出 · Wins!'
 $('totals').textContent=b?'太行 '+b.ts+'  ·  '+b.ks+' 昆仑':''
 present()
  $('retry').hidden=!mod||result!=='tie';$('fresh').hidden=!mod;$('endNav').hidden=!host
 }else if(start){
 $('board').hidden=student
 if(host&&previous!=='race')disarm()
 if(b){
 $('left').textContent='太行 '+b.ts;$('right').textContent=b.ks+' 昆仑'
 const lead=(b.ks-b.ts)/Math.max(8,b.ts+b.ks)
 $('pull').style.transform='translateX('+(lead*10)+'%)'
 $('bar').style.width=(b.ts+b.ks?100*b.ts/(b.ts+b.ks):50)+'%'
 }
 tick()
 }else if(mod||host){
 approved=b.wishes.filter(w=>w.ok)
 if(host)$('qr').style.setProperty('--size',(35-Math.min(1,approved.length/16)*13)+'vh')
 const ok=h=>approved.filter(w=>w.h===h).length;
 $(mod?'statsMod':'stats').textContent='太行 '+b.T+' 人 / '+ok('T')+' 愿　✦　昆仑 '+b.K+' 人 / '+ok('K')+' 愿'+(mod?'　·　待审核 '+(b.wishes.length-approved.length):'')
 if(mod){
  const locked=!ok('T')||!ok('K')
  $('go').disabled=$('arm').disabled=locked
  $('arm').hidden=!channel
  $('arm').textContent=Date.now()<armed?'关闭铜锣 · Disable gong':'启用大屏铜锣 · Enable gong'
  $('ready').textContent=locked?'每院至少一条心愿 · One sign-up per house required':Date.now()<armed?'大屏已就绪 · Switch to the original wall. Keep this tab open for 60s.':'鸣锣后封盘 · Starting freezes entries'
  review(state.entries||[])
 }
 for(const el of document.querySelectorAll('.bullet'))if(!approved.some(w=>w.id===Number(el.dataset.id)))el.remove()
 }else if(me.id){
 if(!me.sent&&!$('choices').childElementCount){
 for(const [i,line] of wishes[me.house].entries()){
 const [zh,en]=line.split('|'),label=document.createElement('label')
 const radio=document.createElement('input');radio.type='radio';radio.name='wish';radio.value=zh;radio.required=true
 const desc=document.createElement('span');desc.textContent=en
 label.append(radio,zh,desc);$('choices').append(label)
 }
 }
 $('badge').textContent=team(me.house)+' · #'+me.id;$('send').hidden=me.sent
 $('status').textContent=!me.sent?'':me.ok===null?'待审核 · Awaiting review':me.ok?'报名成功 · Registered':'已移除 · Contact your teacher'
 }
 previous=phase
}
setInterval(()=>{
 if(!host||!approved.length||$('stage').hidden)return
 const w=approved[cursor%approved.length],el=document.createElement('div'),wall=$('wall')
 el.className='bullet '+w.h;el.dataset.id=w.id;el.textContent=(w.h==='T'?'太行':'昆仑')+'  ✦  '+w.msg
 wall.append(el);if(el.offsetWidth>wall.clientWidth*.55)el.style.fontSize='clamp(15px,1.45vw,27px)'
 const gap=(wall.clientHeight-$('qr').offsetHeight)/2
 const laneHeight=el.offsetHeight+4,lanes=Math.max(1,Math.floor(gap/laneHeight))
 const i=row%(2*lanes)
 el.style.top=(i%2?wall.clientHeight-el.offsetHeight:0)+(i%2?-1:1)*Math.floor(i/2)*laneHeight+'px'
 const bounds=el.getBoundingClientRect()
 if([...wall.querySelectorAll('.bullet')].some(other=>{
  if(other===el)return false
  const rect=other.getBoundingClientRect()
  return rect.bottom>bounds.top&&rect.top<bounds.bottom&&rect.right+26>bounds.left
 })){el.remove();return}
 cursor++;row++
 const distance=wall.clientWidth+el.offsetWidth
 el.animate([{transform:'translateX(0)'},{transform:'translateX(-'+distance+'px)'}],{duration:distance/wall.clientWidth*9000}).onfinish=()=>el.remove()
},900)
const wishes={"K":["昆仑雪润前程|May Kunlun snow bless your journey","玉脉长风送吉|May jade peaks send good fortune","雪峰福伴朝夕|May joy stay from dawn to dusk","昆仑朝阳照梦|May sunrise light your dreams","雪山守你平安|May snowy peaks keep you safe","昆仑星照归途|May Kunlun stars guide you home","冰雪映出勇气|May the ice reflect your courage","昆仑春到花开|May spring bring you into bloom","雪岭清风解忧|May mountain winds lift your worries","玉峰见证成长|May jade peaks see you grow","昆仑步步登高|May you climb higher with each step","雪融万事如愿|May your wishes bloom with the thaw"],"T":["太行松立初心|May Taihang pines keep you true","山脊载福前行|May blessings travel with you","丹花岁岁安康|May red blooms bring lasting health","太行晨光引路|May Taihang dawn guide your way","青松伴你长青|May you flourish like the pines","太行云开见晴|May clear skies follow the clouds","峡谷回响欢笑|May laughter fill the valley","太行石坚志远|May your resolve stand like stone","山泉送来清欢|May spring water bring simple joys","红崖映照新程|May red cliffs light your next step","太行春风送暖|May spring winds bring you warmth","山高一路有伴|May friends share every climb"]}
let paired=[],drawKey='',spun=false,animation=null
function wheel(list){
 const c=$('disc'),ctx=c.getContext('2d'),step=2*Math.PI/list.length
 ctx.setTransform(1,0,0,1,900,900);ctx.clearRect(-900,-900,1800,1800)
 for(let i=0;i<list.length;i++){
  ctx.save();ctx.rotate(i*step-Math.PI/2)
  ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,894,-step/2,step/2);ctx.closePath()
  ctx.fillStyle=['#84101a','#b13119','#630912','#a52218'][i%4];ctx.fill()
  ctx.lineWidth=3;ctx.strokeStyle='#efc677';ctx.stroke()
  ctx.translate(562,0);if(Math.sin(i*step)<0)ctx.rotate(Math.PI)
  ctx.fillStyle='#fff1ca';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+Math.min(84,370*step)+'px Georgia'
  ctx.fillText(list[i].name,0,0,555);ctx.restore()
 }
}
function present(){
 const {result,winner,me,entries}=state
 const list=entries?entries.filter(e=>e.h===result&&e.ok):paired
 const index=list.findIndex(e=>e.id===winner)
 if(mod&&channel&&list.length)channel.postMessage({op:'wheel',room,side:result,winner,prize:state.prize,list:list.map(({name,id})=>({name,id}))})
 if(host&&!demo&&!list.length&&result!=='tie')channel?.postMessage({op:'needList',room})
 $('lottery').hidden=!list.length
 $('mine').textContent=me.id?'你的号码 · Ticket #'+me.id:''
 if(result==='tie'){$('lucky').textContent='准备再战 · Rematch';$('prize').textContent='';return}
 const signature=room+'-'+result+'-'+list.map(e=>e.id).join(',')
 if(signature!==drawKey){
  drawKey=signature;animation?.cancel();spun=false
  if(list.length)wheel(list)
 }
 $('spin').disabled=!!winner
 $('spinNote').textContent=winner?'':list.length+' 人 · Principal, press SPIN'
 if(!winner){
  $('prize').textContent=''
  $('lucky').textContent=list.length?'':'等待校长抽奖 · Waiting for the principal'
  return
 }
 const reveal=()=>{
  $('lucky').textContent='大奖 · Grand prize #'+winner
  $('prize').textContent=(index>=0?list[index].name+(mod?' · '+list[index].home:'')+'  ':'')+'“'+state.prize+'”'
  if(winner===me.id)$('mine').textContent='恭喜！请出示此页领奖 · Show your teacher this ticket!'
 }
 if(index<0){if(!spun){spun=true;setTimeout(()=>{if(drawKey===signature)reveal()},5200)}return}
 if(spun)return
 spun=true;$('lucky').textContent='';$('prize').textContent=''
 const angle=2520-360*index/list.length
 animation=$('disc').animate([{transform:'rotate(0deg)'},{transform:'rotate('+angle+'deg)'}],{duration:matchMedia('(prefers-reduced-motion: reduce)').matches?100:4800,easing:'cubic-bezier(.12,.62,.18,1)',fill:'forwards'})
 animation.onfinish=reveal
}
$('spin').onclick=()=>{
 if(!state.result||state.winner)return
 if(demo){
  const list=state.entries.filter(x=>x.h===state.result)
  const lucky=list[Math.floor(Math.random()*list.length)]
  state.winner=lucky.id;state.prize=lucky.msg;present()
 }else if(mod)run('spin')
 else channel?.postMessage({op:'spin',room})
}
if(demo&&student){
 $('demoFlag').hidden=false;state={me:{}};render()
}else if(demo)rehearse()
else if(!mod)run()
function rehearse(){
 const names='依依 子墨 嘉宁 浩然 若溪 安琪 明轩 星宇 思远 乐乐 小雨 子涵 凯文 佳怡 明月 博文'.split(' ')
 const b={T:0,K:0,ts:0,ks:0,wishes:[]}
 state={me:{},board:b,start:null,result:null,entries:b.wishes}
 $('demoFlag').hidden=false
 $('again').hidden=false
 $('again').onclick=()=>location.reload()
 $('scan').textContent='彩排 · Demo QR'
 $('hint').textContent='结束报名，开始拔河 · Press END to begin the race'
 $('strike').innerHTML='结束<br>END';$('strike').hidden=false
 qr()
 function arrive(){
  const i=b.wishes.length,h=i%2?'K':'T'
  b[h]++;b.wishes.push({h,id:101+i,name:names[i],msg:wishes[h][Math.floor(i/2)].split('|')[0],ok:true});render()
 }
 arrive();arrive()
 const arrivals=setInterval(()=>{arrive();if(b.wishes.length===names.length)clearInterval(arrivals)},850)
 for(const h of ['T','K'])$('boost'+h).onclick=()=>{
  if(remaining()<=15000&&remaining()>0&&!state.result){b[h==='T'?'ts':'ks']++;render()}
 }
 $('strike').onclick=()=>{
  if(state.start)return
  clearInterval(arrivals);gong()
  state.start=Date.now()+6000;render()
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
