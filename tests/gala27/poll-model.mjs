// Simulate 200 active phones, 10 minutes of arrivals/waiting, then a 25s countdown and a 15s race.
// No network calls. Time includes a simulated 100–400ms round trip per poll.
const student=true,failures=0
let time,lastLatency,state
const remaining=()=>40000-time
const jitter=(min,range)=>min+Math.random()*range
function nextPoll(){
 if(failures)return state?.start&&!state.result?jitter(500,700):jitter(Math.min(24000,1000*2**failures),1500)
 if(!student){
  if(state?.result)return state.winner?3200:1100
  if(!state?.start)return mod?2400:1800
  return remaining()>15300?1300:mod?800:300
 }
 if(!state)return jitter(2000,1500)
 if(!state.me.sent)return state.full?jitter(13000,4000):null
 if(state.result)return state.winner||state.result==='tie'?jitter(6500,2600):jitter(2400,1400)
 if(!state.start)return jitter(6800,2600)
 const left=remaining()
 // One clock correction before kickoff, then a randomized first batch.
 if(left>20500)return left-15000-jitter(1200,3500)
 if(left>15000)return left-15000+jitter(180,950)
 if(left>1400)return Math.max(120,jitter(910,330)-Math.min(400,lastLatency))
 return Math.max(0,left+2110)+jitter(40,1150)
}

const buckets=new Map()
function add(t){const s=Math.floor(t/1000);buckets.set(s,(buckets.get(s)||0)+1)}
for(let i=0;i<200;i++){
 state={me:{sent:true}}
 time=-600000
 while(time<15000+25000){
  lastLatency=jitter(100,300)
  time+=nextPoll()
  add(time)
  time+=lastLatency
  if(time>=0)state.start=1
 }
 add(40000+jitter(30,730))
}
for(const [phase,start,end] of [['waiting',-590,0],['countdown',0,25],['race',25,40],['final batches',40,41]]){
 const n=Array.from({length:end-start},(_,i)=>buckets.get(i+start)||0)
 console.log(phase,'mean',Math.round(n.reduce((a,b)=>a+b,0)/n.length),'max',Math.max(...n))
}