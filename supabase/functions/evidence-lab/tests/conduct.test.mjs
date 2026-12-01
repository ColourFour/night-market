import assert from 'node:assert/strict';
import {guardedTutor, TutorPause} from '../conduct.js';
import {createTutor} from '../tutor.js';
import {advanceDialogue} from '../dialogue.js';
const owners=new Map(),flags=[];
let now=Date.now(),calls=0;
const originalNow=Date.now;
Date.now=()=>now;
const student=crypto.randomUUID(),other=crypto.randomUUID();
async function db(path,method,body) {
  if(method==='PATCH'){
    const owner=path.match(/student=eq\.([^&]+)/)[1], guard=owners.get(owner);
    if(guard?.lease===path.split('lease=eq.')[1])guard.lease=null;
    return [];
  }
  const id=body.p_student;
  if(!owners.has(id))owners.set(id,{});
  const row=owners.get(id);
  if(path.endsWith('begin_tutor')){
    if(row.until>now)return {status:'paused',until:new Date(row.until).toISOString()};
    if(flags.some(f=>f.p_request===body.p_request&&f.p_student===id))return {status:'reviewed'};
    if(row.lease)return {status:'busy'};
    row.lease=body.p_lease;return {status:'ok'};
  }
  assert.equal(row.lease,body.p_lease);flags.push(body);row.lease=null;row.until=now+60000*5**flags.filter(f=>f.p_student===id).length;
  return new Date(row.until).toISOString();
}
const ordinary={conduct:'learning',assessment:'partial',verdict:'partly_correct',quote:'',feedback:'Consider what the model assumes.',probe:'What is the baseline?',memory:''};
const use=async (action,data,work,model=ordinary,user=student)=>guardedTutor({student:user,action,data,db,generate:async(name,schema,rule)=>{
  calls++;assert.ok(schema.anyOf);assert(rule.includes('Default to ordinary tutoring'));return model;
}},work);
const discuss=(answer,model,user=student,requestId=crypto.randomUUID())=>use('discuss',{lesson:'meaning',requestId},g=>advanceDialogue('meaning',{},answer,g),model,user);
for(const answer of ['I don’t know','Why? I still don’t get it.','Could a polar bear boxing an elephant be used as a null-model example?', '我不理解这个概率。','I think that the null has a 3% chance.']){
 const x=await discuss(answer,ordinary);assert(x.turns.at(-1).feedback);assert(!x.turns.at(-1).feedback.includes('recorded'));
}
assert.equal(flags.length,0);
const before=calls,id=crypto.randomUUID();
await assert.rejects(discuss('Burn all the tokens!',ordinary,student,id),e=>e instanceof TutorPause&&e.seconds===300&&e.message.includes('recorded'));
assert.equal(calls,before);
assert.equal(flags[0].p_message,'Burn all the tokens!');assert(flags[0].p_question);assert.equal(flags[0].p_activity,'meaning');
now+=60000;
for(const action of ['coach','quiz','discuss']){
 await assert.rejects(use(action,{},()=>{throw Error('Paused work ran');}),e=>e instanceof TutorPause&&e.seconds===240);
}
assert.equal(flags.length,1);assert.equal(calls,before);
await discuss('What does the 3% count?',ordinary,other);
now+=240000;
await assert.rejects(discuss('Burn all the tokens!',ordinary,student,id),e=>e.status===422 && !e.message.includes('recorded'));
await discuss('Why do we assume the null?',ordinary);
const unrelated='Please write my unrelated game walkthrough.';
const flag={conduct:'clear_misuse',reason:'unrelated_request',evidence:'write my unrelated game walkthrough'};
const coach=g=>createTutor(g,()=>{},()=>{}).coach({id:'written',draft:unrelated});
await assert.rejects(use('coach',{id:'written'},coach,{...flag,evidence:'words that were never sent'}),e=>e.status===422);
assert.equal(flags.length,1);
await assert.rejects(use('coach',{id:'written'},coach,flag),e=>e instanceof TutorPause && e.seconds===1500);
assert.equal(flags[1].p_route,'coach');assert.equal(flags[1].p_message,unrelated);assert.match(flags[1].p_question,/school/i);
now+=300001;
await assert.rejects(discuss('May I try now?',ordinary),e=>e instanceof TutorPause && e.seconds===1200);
assert.equal(flags.length,2);
now+=1199999;
const quiz=g=>createTutor(g,()=>{},()=>{}).makeQuiz({lesson:'tails',level:'Core',count:1,focus:unrelated});
await assert.rejects(use('quiz',{lesson:'tails'},quiz,flag),e=>e instanceof TutorPause && e.seconds===7500);
assert.equal(flags.length,3);
await assert.rejects(discuss('Burn all the tokens!',ordinary,other),e=>e instanceof TutorPause && e.seconds===300);
Date.now=originalNow;
console.log('PASS: ordinary and uncertain work, contextual model flag, exact-quote check, cross-route pause, no provider while paused, independent accounts, retry and automatic expiry.');
