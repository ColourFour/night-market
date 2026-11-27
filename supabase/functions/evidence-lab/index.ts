// All database calls use the caller's verified Supabase Auth token and RLS.
// This endpoint has no account-provisioning or paid-model operation.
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
   return json(200,{member,progress:p,policy:{live:false,maxSpendUsd:0}});
  }
  if(action==='save'){
   const d=await read(req);
   if(!Number.isInteger(d.version)||d.version<0||!d.state||typeof d.state!=='object'||Array.isArray(d.state))return json(400,{error:'Invalid progress.'});
   const [out]=await api(path+'?user_id=eq.'+user.id+'&version=eq.'+d.version+'&select=version','PATCH',
     {state:d.state,version:d.version+1,updated_at:new Date().toISOString()},'return=representation');
   if(!out)return json(409,{error:'Another session saved newer progress. Sign in again to load it.'});
   return json(200,out);
  }
  if(['quiz','coach'].includes(action||''))return json(503,{error:'Paid tutoring is paused. Use the saved questions.',policy:{maxSpendUsd:0,live:false}});
  return json(404,{error:'Unknown action.'});
 }catch(e){return json(e instanceof Problem?e.status:503,{error:e instanceof Problem?e.message:'The class service is temporarily unavailable.'});}
});
