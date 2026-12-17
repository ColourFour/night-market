const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const table='scroll_study_results';
const digest=async value=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
async function matches(a,b){
  const [l,r]=await Promise.all([digest(a),digest(b)]);
  return l.reduce((diff,v,i)=>diff|(v^r[i]),0)===0;
}
export function handler({env,request,round,score}){
  const origin=new URL(env('NIGHT_MARKET_SITE_URL')||'https://colourfour.github.io/night-market/').origin;
  const base=env('SUPABASE_URL')+'/rest/v1/';
  const service=env('SUPABASE_SERVICE_ROLE_KEY');
  const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'OPTIONS, GET, POST','access-control-allow-headers':'content-type, authorization','cache-control':'no-store','vary':'Origin','content-type':'application/json','x-content-type-options':'nosniff'};
  const reply=(status,body)=>new Response(body===null?null:JSON.stringify(body),{status,headers});
  async function db(path,body,prefer){
    const r=await request(base+path,{headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json',...(prefer?{Prefer:prefer}:{})},method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(10000)});
    if(!r.ok)throw Error('Storage unavailable');
    if(!prefer)return r.json();
    await r.body?.cancel();
  }
  return async req=>{
    if(req.headers.has('origin') && req.headers.get('origin')!==origin)return reply(403,{error:'Wrong origin'});
    if(req.method==='OPTIONS')return reply(204,null);
    if(!service)return reply(503,{error:'Setup unavailable'});
    try{
      if(req.method==='GET'){
        const auth=req.headers.get('authorization')||'';
        const deny=()=>reply(401,{error:'Teacher access required'});
        if(!/^Bearer [a-f0-9]{48}$/.test(auth))return deny();
        // Same private key as the classroom. Only request the key field, never class records.
        const key=env('NIGHT_MARKET_TEACHER_KEY') || (await db('night_market_state?id=eq.1&select=key:game->>teacherKey'))[0]?.key;
        if(!key||!await matches(auth,'Bearer '+key))return deny();
        const after=new URL(req.url).searchParams.get('after');
        if(after&&!uuid.test(after))return reply(400,{error:'Invalid cursor'});
        const rows=await db(table+'?select=id,submitted_at,nickname,cohort,language,mode,variant,score,answers,metrics&order=id.asc&limit=250'+(after?'&id=gt.'+after:''));
        return reply(200,{rows,after:rows.length===250?rows.at(-1).id:null});
      }
      if(req.method!=='POST')return reply(405,{error:'Unsupported method'});
      if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return reply(415,{error:'Use JSON'});
      const reader=req.body?.getReader(),bytes=new Uint8Array(4096);
      let size=0,input;
      if(reader)while(true){
        const {done,value}=await reader.read();
        if(done)break;
        if(size+value.length>bytes.length){await reader.cancel();return reply(413,{error:'Response too long'});}
        bytes.set(value,size);size+=value.length;
      }
      const invalid=()=>reply(400,{error:'Invalid response'});
      try{input=JSON.parse(new TextDecoder().decode(bytes.subarray(0,size)));}catch{return invalid();}
      const {id,mode,variant,cohort,language,answers}=input||{};
      const nickname=typeof input?.nickname==='string'?input.nickname.trim().normalize('NFC'):'';
      if(typeof id!=='string'||!uuid.test(id)||!nickname||[...nickname].length>32||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(nickname)||
         !['quick','deep'].includes(mode)||!Number.isInteger(variant)||variant<0||variant>3||(mode==='quick'&&variant!==0)||
         !['unspecified','student','teacher','other'].includes(cohort)||!['en','zh'].includes(language)||input.version!==1)return invalid();
      let metrics;
      try{metrics=score(round(mode,variant),answers);}catch{return invalid();}
      const allowed=await db('rpc/night_market_limit',{bucket_key:Array.from(await digest('scroll-study:global:v1'),n=>n.toString(16).padStart(2,'0')).join(''),max_hits:240,window_seconds:60});
      if(!allowed)return reply(429,{error:'Retry shortly'});
      // Duplicate retries are safe. A public POST never reveals other rows or updates one.
      await db(table+'?on_conflict=id',{id,mode,variant,cohort,language,nickname,answers,metrics,score:metrics.value},'resolution=ignore-duplicates,return=minimal');
      return reply(200,{saved:true});
    }catch{return reply(503,{error:'Please retry'});}
  };
}
