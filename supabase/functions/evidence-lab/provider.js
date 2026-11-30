export class TutorError extends Error {
  constructor(status,message) { super(message); this.status=status; }
}

// Peak uncached Flash prices, USD per million tokens. Use peak prices even for cache hits.
// Reserve enough for the provider's entire 1M context before each call, then settle using usage.
const promptRate=0.30, outputRate=1.20, maxContext=1100000;
export const cost=(input,output)=>Math.ceil(input*promptRate+output*outputRate);
const unavailable='Live tutoring is unavailable. You can still use the saved questions.';
export function createProvider(key,db,student,transport=fetch) {
  return async function generate(name,schema,instructions,source,maxTokens) {
    if(!key) throw new TutorError(503,'The class tutor is waiting for its provider key. Saved practice is ready.');
    const hold=cost(maxContext,maxTokens);
    const ticket=await db('rpc/evidence_lab_reserve','POST',{p_student:student,p_hold:hold});
    if(!ticket) throw new TutorError(429,'The class trial has ended or its remaining budget is reserved. Try the saved questions.');
    let response;
    try {
      response=await transport('https://api.deepseek.com/chat/completions',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(45000),
        headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
        body:JSON.stringify({model:'deepseek-flash',thinking:{type:'disabled'},response_format:{type:'json_object'},
          max_tokens:maxTokens,stream:false,messages:[
            {role:'system',content:instructions+' Use p for a population proportion, p₀ for its hypothesized null value and p̂ for the sample proportion. Always spell out “p-value” for the test probability, including in equations, diagrams and feedback. Accept equivalent notation in student work. Return one JSON object matching this JSON schema: '+JSON.stringify(schema)},
            {role:'user',content:JSON.stringify(source)}]})
      });
    } catch { throw new TutorError(503,unavailable); } // Unknown billing retains the full hold.
    if(!response.ok) throw new TutorError(response.status===429?429:502,unavailable);
    const data=await response.json();
    const usage=data.usage;
    if(!Number.isSafeInteger(usage?.prompt_tokens)||usage.prompt_tokens<1||
       !Number.isSafeInteger(usage?.completion_tokens)||usage.completion_tokens<0) throw new TutorError(502,unavailable);
    await db('rpc/evidence_lab_settle','POST',{p_ticket:ticket,p_cost:cost(usage.prompt_tokens,usage.completion_tokens)});
    if(data.choices?.[0]?.finish_reason!=='stop') throw new TutorError(502,'The tutor response was incomplete. Try saved practice.');
    try { const parsed=JSON.parse(data.choices[0].message.content);if(parsed && typeof parsed==='object')return parsed; }
    catch { /* The class receives an actionable message instead of upstream output. */ }
    throw new TutorError(502,'The tutor returned an unreadable response. Try saved practice.');
  };
}
