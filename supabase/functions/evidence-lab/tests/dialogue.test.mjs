import assert from 'node:assert/strict';
import {advanceDialogue,submitDialogue} from '../dialogue.js';
import guides from '../goals.json' with {type:'json'};
let calls=0;
function reply(assessment,quote='',probe='What outcomes count under the null?'){
  return async(name,schema,instructions,src)=>{
    calls++;assert.equal(name,'guided_lesson_turn');assert.ok(src.passage.passage);
    assert.ok(src.currentQuestion);assert.ok(src.studentAnswer);
    const verdict={secure:'correct',partial:'partly_correct',gap:'incorrect',core_gap:'incorrect',stuck:'no_answer'}[assessment];
    assert(schema.required.includes('verdict'));
    return {assessment,verdict,quote,feedback:'Think about which model defines the repetitions.',probe,memory:'Checking conditioning.'};
  };
}
let state={};
const turn=async(answer,assessment,quote,probe)=>state=await advanceDialogue('meaning',state,answer,reply(assessment,quote,probe));
await turn('No, because 0.03 < 0.05.','partial');assert.equal(state.stage,'core');assert.equal(state.turns[0].question,guides.meaning.opener);
assert.equal(state.turns[0].teaching,'');
await turn('I compare it with 0.05.','gap','','Which events occur in 3% of null repetitions?');
assert.equal(state.turns.at(-1).reading,'core');assert.ok(state.turns.at(-1).teaching);
await turn('I assume the null and count outcomes as extreme or more extreme.','secure','assume the null');
assert.equal(state.stage,'core');assert(state.checking);assert.equal(state.question,guides.meaning.core.check);
await turn('About 80 sets would be at least as extreme as ours if the null model is true.','secure','at least as extreme');
assert.equal(state.stage,'stretch');assert.equal(state.question,guides.meaning.stretch.opener);
await turn('The null has a 3% chance.','core_gap');assert.equal(state.stage,'core');assert.ok(state.turns.at(-1).teaching);
state={};await turn('The 3% counts results this extreme or more if the null is true.','secure','if the null is true');
assert.equal(state.stage,'stretch');
await turn('A large sample makes the standard error small, even for a tiny effect.','secure','standard error small');
assert.equal(state.stage,'done');assert.equal(state.question,'');
await assert.rejects(turn('more','secure','more'),e=>e.status===409);
state={};await turn('No idea','partial');assert(state.turns.at(-1).teaching);assert.equal(state.turns.at(-1).reading,'core');
state={};await turn('yes','secure','yes');assert.equal(state.stage,'core');
state={};await turn('I reject at five percent.','secure','under a true null');assert.equal(state.stage,'core');
for(let i=0;i<9;i++)await turn('Can you explain?','stuck','','Which results would count in a repeated run?');
assert.equal(state.turns.length,6);assert.equal(state.stage,'core');

// Mark the immediate reply independently from mastery of the broader lesson goal.
const nextProbe='Which outcomes would you count in those repetitions?';
async function assess(answer, assessment, verdict, feedback, prior={}, quote=answer) {
  return advanceDialogue('meaning',prior,answer,async()=>({assessment,verdict,feedback,probe:nextProbe,quote,memory:''}));
}
const mixedReason='You correctly compared 0.03 with 0.05. That tells you which decision to make, but leaves open what the 3% counts.';
const mixed=await assess('No, because 0.03 is below 0.05.','secure','partly_correct',mixedReason);
assert.equal(mixed.stage,'core');
assert.equal(mixed.turns[0].feedback,'Partly correct. '+mixedReason);
assert.equal(mixed.question,nextProbe);
const wrong=await assess('There is a 3% chance the null is true.','secure','incorrect','The probability describes results under the null model. You applied it to the model itself.');
assert.equal(wrong.stage,'core');
assert.match(wrong.turns[0].feedback,/^Incorrect\./);
const narrow=await assess('The null model.','partial','correct','The null model supplies the baseline for the repetitions.',{question:'Which model supplies the baseline?'});
assert.equal(narrow.stage,'core');
assert.match(narrow.turns[0].feedback,/^Correct\. The null model/);
const complete=await assess('Assuming the null, 3% of repetitions give a statistic this extreme or more.','secure','correct','You specified both the model and which statistics count.');
assert.equal(complete.stage,'stretch');
assert.match(complete.turns[0].feedback,/^Correct\. You specified/);
const stuck=await assess('I don’t know','secure','incorrect','The wrong event was counted.');
assert.equal(stuck.turns[0].verdict,'no_answer');
assert.ok(stuck.turns[0].teaching);
assert.match(stuck.turns[0].feedback,/^More reasoning needed\./);
const tentative=await assess('I don’t know, but I think we assume the coin is fair.','partial','correct','Fair tosses match the assumption in the question.',{question:'What should the simulation assume?'});
assert.equal(tentative.turns[0].verdict,'correct');
await assert.rejects(assess('A guess','gap','pass','Some prose.'),e=>e.status===502);

const id=crypto.randomUUID(),user=crypto.randomUUID();let cached=null,locked=false,issued=0;
const db=async(path,method,body)=>{
 if(path.includes('claim_turn')){
   if(cached && cached.request===body.p_request)return {status:'cached',state:cached.state,revision:cached.revision};
   if(locked)return {status:'busy'};
   locked=true;return {status:'claimed',token:id,state:{}};
 }
 if(body.state){cached={...body,request:body.last_request};return [{state:body.state,revision:body.revision}];}
 locked=false;
};
const input={answer:'I am stuck',lesson:'meaning',revision:0,requestId:crypto.randomUUID()};
const generate=async(...args)=>{issued++;return reply('stuck')(...args)};
let a=await submitDialogue(input,user,db,generate);let b=await submitDialogue(input,user,db,generate);
assert.deepEqual(a,b);assert.equal(issued,1);
await assert.rejects(submitDialogue({...input,requestId:crypto.randomUUID()},user,db,generate),e=>e.status===409);
await assert.rejects(submitDialogue({...input,lesson:'nope'},user,db,generate),e=>e.status===400);
assert.equal(issued,1);
for(const [lesson,g] of Object.entries(guides)){
 const seen=await advanceDialogue(lesson,{},'I cannot begin.',reply('stuck'));
 assert.equal(seen.turns[0].question,g.opener);assert.equal(seen.turns[0].teaching,g.core.teaching);
}
console.log('PASS: ten fixed openers, specific probes, rereading, teaching, independent transfer, stretch, regression, completion, bounded continuity, uncertainty, duplicate and concurrent submissions.');
