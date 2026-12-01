import {guardedTutor,TutorPause} from './conduct.js';
import {currentDialogue,hasGuide,submitDialogue} from './dialogue.js';
import {createTutor} from './tutor.js';
import {cost,createProvider,TutorError} from './provider.js';
const base=Deno.env.get('SUPABASE_URL')!;
const anon=Deno.env.get('SUPABASE_ANON_KEY')!;
const origin='https://colourfour.github.io';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type',
  'Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Content-Type':'application/json','Cache-Control':'no-store'};
const json=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers});
class Problem extends Error {constructor(public status:number,msg:string){super(msg)}}
async function read(req:Request){
  const reader=req.body?.getReader();if(!reader)return {};
  let length=0;const chunks:Uint8Array[]=[];
  for(;;){const r=await reader.read();if(r.done)break;length+=r.value.length;if(length>63000){await reader.cancel();throw new Problem(413,'Progress exceeds the profile size limit.');}chunks.push(r.value);}
  let p=0;const content=new Uint8Array(length);for(const chunk of chunks){content.set(chunk,p);p+=chunk.length;}
  try{const obj=JSON.parse(new TextDecoder().decode(content));if(obj&&typeof obj==='object'&&!Array.isArray(obj))return obj;}catch{}
  throw new Problem(400,'Invalid request.');
}
// Profile reads/writes use the caller's JWT. Tutor accounting and conduct controls are server-only.
const key=Deno.env.get('EVIDENCE_LAB_DEEPSEEK_API_KEY')?.trim();
const serverKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
async function tutorDB(path:string,method='GET',body?:unknown,prefer?:string){
  if(!serverKey)throw new Problem(503,'The class tutor is unavailable.');
  const result=await fetch(base+'/rest/v1/'+path,{method,headers:{apikey:serverKey,Authorization:'Bearer '+serverKey,
    'Content-Type':'application/json',...(prefer?{Prefer:prefer}:{})},body:body===undefined?undefined:JSON.stringify(body),
    redirect:'error',signal:AbortSignal.timeout(9000)});
  if(!result.ok)throw new Problem(503,'The class tutor could not confirm its budget or question.');
  const raw=await result.text();return raw?JSON.parse(raw):null;
}
async function policy(){
  if(!key)return {live:false};
  const [trial]=await tutorDB('evidence_lab_trial?select=enabled,started_at,used_microusd,cap_microusd&id=eq.true');
  const expires=trial?.started_at?Date.parse(trial.started_at)+7*86400000:null;
  return {live:!!trial?.enabled && (!expires||Date.now()<expires) && trial.cap_microusd-trial.used_microusd>=cost(1100000,450)};
}
Deno.serve(async req=>{
 try{
  if(req.headers.has('origin')&&req.headers.get('origin')!==origin)return json(403,{error:'Open the class link to continue.'});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST')return json(405,{error:'Use the class app.'});
  const token=req.headers.get('Authorization');
  if(!token?.startsWith('Bearer '))return json(401,{error:'Sign in again.'});
  const api=async(path:string,method='GET',body?:unknown,prefer?:string)=>{
    const r=await fetch(base+path,{method,headers:{Authorization:token,apikey:anon,'Content-Type':'application/json',...(prefer?{Prefer:prefer}:{})},
      body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000),redirect:'error'});
    if(!r.ok)throw new Problem(r.status===401?401:503,r.status===401?'Sign in again.':'Profile storage is temporarily unavailable.');
    if(r.status===204||prefer?.includes('return=minimal'))return null;
    return await r.json();
  };
  const user=await api('/auth/v1/user');
  if(!user.id||!/^[-a-f0-9]{36}$/i.test(user.id))return json(401,{error:'Sign in again.'});
  const [member]=await api('/rest/v1/evidence_lab_members?select=display_name,seat&user_id=eq.'+user.id+'&active=eq.true');
  if(!member)return json(403,{error:'This account is not enrolled in Evidence Lab.'});
  const action=new URL(req.url).pathname.split('/').pop();
  const path='/rest/v1/evidence_lab_progress';
  if(action==='me'){
   await api(path+'?on_conflict=user_id','POST',{user_id:user.id},'resolution=ignore-duplicates,return=minimal');
   const [p]=await api(path+'?select=version,state&user_id=eq.'+user.id);
   if(!p)throw new Problem(503,'Profile could not be loaded.');
   const [trial,threads,access]=await Promise.all([policy().catch(()=>({live:false})),
     api('/rest/v1/evidence_lab_dialogues?select=lesson,revision,state&student=eq.'+user.id+'&revision=gt.0'),
     tutorDB('evidence_lab_tutor_access?select=paused_until&student=eq.'+user.id)]);
   const until=access[0]?.paused_until;
   const pause=until && Date.parse(until)>Date.now()?new TutorPause(until):null;
   return json(200,{member,progress:p,policy:trial,pauseSeconds:pause?.seconds||0,dialogues:Object.fromEntries(threads.map((t:any)=>[t.lesson,{revision:t.revision,state:currentDialogue(t.state)}]))});
  }
  if(action==='save'){
   const d=await read(req);
   if(!Number.isInteger(d.version)||d.version<0||!d.state||typeof d.state!=='object'||Array.isArray(d.state))return json(400,{error:'Invalid progress.'});
   const [out]=await api(path+'?user_id=eq.'+user.id+'&version=eq.'+d.version+'&select=version','PATCH',
     {state:d.state,version:d.version+1,updated_at:new Date().toISOString()},'return=representation');
   if(!out)return json(409,{error:'Another session saved newer progress. Sign in again to load it.'});
   return json(200,out);
  }
  if(action==='dialogue'){
    const data=await read(req);
    if(!hasGuide(data.lesson))return json(400,{error:'Unknown lesson.'});
    const [row]=await api('/rest/v1/evidence_lab_dialogues?select=revision,state&student=eq.'+user.id+'&lesson=eq.'+data.lesson);
    return json(200,row?{revision:row.revision,state:currentDialogue(row.state)}:{revision:0,state:{}});
  }
  if(action==='discuss'||action==='quiz'||action==='coach'){
    if(!key)return json(503,{error:'Live tutoring is unavailable. You can use the reading and saved questions.'});
    const data=await read(req);
    const result=await guardedTutor({student:user.id,action,data,db:tutorDB,generate:createProvider(key,tutorDB,user.id)},async (generate:any)=>{
      if(action==='discuss')return submitDialogue(data,user.id,tutorDB,generate);
      const tutor=createTutor(generate,
        async (items:Array<{id:string}>)=>{await tutorDB('evidence_lab_questions','POST',items.map(item=>({id:item.id,student:user.id,item})));},
        async (id:string)=>{
          if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))return undefined;
          const [row]=await tutorDB('evidence_lab_questions?select=item&id=eq.'+id+'&student=eq.'+user.id);
          return row?.item;
        });
      return action==='quiz'?{questions:await tutor.makeQuiz(data)}:tutor.coach(data);
    });
    return json(200,result);
  }
  return json(404,{error:'Unknown action.'});
 }catch(e){
   if(e instanceof TutorPause)return json(429,{error:e.message,code:'tutor_pause',retryAfterSeconds:e.seconds});
   return json(e instanceof Problem||e instanceof TutorError?e.status:503,{error:e instanceof Problem||e instanceof TutorError?e.message:'The class service is temporarily unavailable.'});}
});
