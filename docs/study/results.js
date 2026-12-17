import {API_BASE} from '../config.js';
import {round,text,ranks,names,isScale,notices,cases} from './quiz.js';
const $=id=>document.getElementById(id);
const el=(tag,content)=>{const n=document.createElement(tag);if(content!==undefined)n.textContent=content;return n;};
const endpoint=new URL('scroll-study',API_BASE);
const date=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
const mean=(arr,f)=>arr.length?arr.reduce((s,x)=>s+f(x),0)/arr.length:null;
const fmt=(n,d=1)=>n==null?'—':n.toFixed(d);
const avg=(a,key)=>mean(a,r=>r.metrics[key]);
let all=[],filtered=[],key='',generation=0;
try{key=sessionStorage.getItem('night-teacher')||'';}catch{}
function lock(message){
  generation++;key='';all=[];filtered=[];
  try{sessionStorage.removeItem('night-teacher');}catch{}
  $('person').close();
  for(const id of ['rows','groups','answers','overview','scatter','recall','who','correlation','difference'])$(id).replaceChildren();
  $('query').value='';$('report').hidden=$('lock').hidden=true;$('login').hidden=false;
  $('status').textContent=message;$('refresh').disabled=false;
}
$('lock').onclick=()=>lock('Results locked for this tab.');
$('login').onsubmit=e=>{
  e.preventDefault();key=$('login').elements.key.value.trim();$('login').reset();load();
};
async function load(){
  if(!key)return lock('Sign in to see private submissions.');
  const g=++generation;
  $('refresh').disabled=true;$('status').textContent='Loading study entries…';$('lock').hidden=false;
  try{
    const list=[];let after=null;
    do {
      const url=new URL(endpoint);
      if(after)url.searchParams.set('after',after);
      const response=await fetch(url,{headers:{Authorization:'Bearer '+key},cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
      if(g!==generation)return;
      if([401,403].includes(response.status))return lock('Check your private Night Market teacher key.');
      if(!response.ok)throw Error();
      const page=await response.json();if(g!==generation)return;
      list.push(...page.rows);after=page.after;
    }while(after);
    all=list.sort((a,b)=>Date.parse(b.submitted_at)-Date.parse(a.submitted_at));
    $('login').hidden=true;$('report').hidden=false;
    $('status').textContent='Private results · '+all.length+' entries · Updated '+date.format(new Date())+' Beijing time';
    render();
  }catch{
    if(g!==generation)return;
    $('status').textContent='Could not refresh results. Check your connection and retry.';
    if($('report').hidden)$('login').hidden=false;
  }finally{if(g===generation)$('refresh').disabled=false;}
}
$('refresh').onclick=load;
function tr(values){
  const row=el('tr');
  for(const value of values){
    const td=el('td');td.append(value instanceof Node?value:String(value));row.append(td);
  }
  return row;
}
function scatter(rows){
  const counts=new Map();let xx=0,xy=0,yy=0;
  const mx=avg(rows,'habits'),my=avg(rows,'hits');
  for(const {metrics:m} of rows){
    const key=m.habits+','+m.hits;
    counts.set(key,1+(counts.get(key)||0));
    xx+=(m.habits-mx)**2;yy+=(m.hits-my)**2;xy+=(m.habits-mx)*(m.hits-my);
  }
  const r=xx&&yy?xy/Math.sqrt(xx*yy):null;
  $('correlation').textContent=r==null?'Pearson’s r needs variation in both scores.':'Pearson’s r = '+fmt(r,2)+' across '+rows.length+' entries.';
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 490 245');svg.setAttribute('role','img');svg.setAttribute('aria-label','Habits on horizontal axis, meme recognition on vertical axis. '+$('correlation').textContent);
  function mark(tag,attrs,str){
    const n=document.createElementNS(svg.namespaceURI,tag);
    for(const k in attrs)n.setAttribute(k,String(attrs[k]));
    if(str!=null)n.textContent=str;svg.append(n);return n;
  }
  const label=(x,y,s)=>mark('text',{x,y,fill:'#d3dfed','font-size':15,'text-anchor':'middle'},s);
  for(let y=0;y<=6;y++){
    const py=182-25*y;
    mark('line',{x1:45,x2:468,y1:py,y2:py,stroke:'#415266'});label(28,py+5,y);
  }
  label(106,14,'Memes / 6');
  for(let x=0;x<=18;x+=3)label(54+x*22.5,207,x);
  label(250,237,'Scrolling habits / 18');
  for(const [pair,n] of counts){
    const [x,y]=pair.split(',').map(Number);
    const dot=mark('circle',{cx:54+x*22.5,cy:182-y*25,r:Math.min(11,5*Math.sqrt(n)),fill:'#8ee0bf'});
    const title=document.createElementNS(svg.namespaceURI,'title');title.textContent=n+' submissions · Habits '+x+' · Memes '+y;dot.append(title);
    if(n>1)mark('text',{x:54+x*22.5,y:186-y*25,'text-anchor':'middle','font-size':11,'font-weight':700,fill:'#101827','pointer-events':'none'},n);
  }
  $('scatter').replaceChildren(svg);
}
function render(){
  const term=$('query').value.trim().toLocaleLowerCase();
  filtered=all.filter(r=>r.nickname.toLocaleLowerCase().includes(term)&&(!$('group').value||$('group').value===r.cohort)&&(!$('mode').value||r.mode===$('mode').value)&&(!$('language').value||r.language===$('language').value));
  const deep=filtered.filter(r=>r.mode==='deep'),scores=filtered.map(r=>r.score).sort((a,b)=>a-b),n=scores.length;
  const med=n?(scores[Math.floor((n-1)/2)]+scores[Math.floor(n/2)])/2:null;
  $('overview').replaceChildren();
  for(const [label,value] of [['Entries',n],['Mean score',fmt(mean(filtered,r=>r.score))],['Median score',fmt(med)],['Deep tests',deep.length]]){
    const box=el('div',label);box.append(el('b',value));$('overview').append(box);
  }
  scatter(filtered);
  const delta=mean(deep,r=>r.metrics.quiet-r.metrics.busy);
  $('difference').textContent=delta===null?'Waiting for deep tests.':'Mean paired difference (quiet minus busy) = '+fmt(delta,2)+' / 5.';
  $('recall').replaceChildren();
  if(deep.length){
    for(const k of ['quiet','busy']){
      const v=avg(deep,k),bar=el('div'),fill=el('i');fill.style.width=(v*20)+'%';bar.append(fill);
      $('recall').append(el('b',text(names[k])+' · '+fmt(v,2)+' / 5'),bar);
    }
    $('recall').append(el('p','Average prediction · Quiet '+fmt(avg(deep,'quietPrediction'))+' / 5 · Busy '+fmt(avg(deep,'busyPrediction'))+' / 5'));
    $('recall').append(el('p','Mean evidence score · '+fmt(avg(deep,'evidence'))+' / 20'));
  }
  $('groups').replaceChildren();
  for(const who of ['All','student','teacher','other','unspecified']){
    const a=filtered.filter(r=>who==='All'||r.cohort===who),b=a.filter(r=>r.mode==='deep');
    if(a.length||who==='All')$('groups').append(tr([who,a.length,fmt(avg(a,'value')),fmt(avg(a,'habits')),fmt(avg(a,'hits')),b.length,fmt(avg(b,'evidence'))]));
  }
  $('export').disabled=!n;$('empty').hidden=!!n;$('rows').replaceChildren();
  for(const r of filtered){
    const b=el('button',r.nickname);b.onclick=()=>review(r);
    const m=r.metrics,d=r.mode==='deep';
    $('rows').append(tr([b,r.cohort,date.format(new Date(r.submitted_at)),(d?'20':'2')+' min · '+r.language,r.score,m.habits+'/18',m.hits+'/6',d?m.quiet+' quiet · '+m.busy+' busy':'—',d?m.evidence+'/20':'—']));
  }
}
function review(r){
  const m=r.metrics;
  $('who').textContent=r.nickname;
  $('answers').replaceChildren(el('h3',r.score+'/100 · '+text(ranks[m.rankIndex][0])),el('p',r.cohort+' · '+date.format(new Date(r.submitted_at))+' · '+r.language));
  if(r.mode==='deep')$('answers').append(el('p','Quiet '+m.quiet+'/5 (predicted '+m.quietPrediction+'), busy '+m.busy+'/5 (predicted '+m.busyPrediction+'). Culture '+m.culture+'/8 · Routines '+m.detail+'/24 · Evidence '+m.evidence+'/20.'));
  round(r.mode,r.variant).forEach((q,i)=>{
    const block=el('article'),a=r.answers[i];
    if(q.kind==='predict'){
      const story=notices[q.scenario];
      block.append(el('h3',text(story.title)+' · '+text(names[q.condition])),el('p',story.posts.map(p=>text(p[1])).join(' ')));
    }
    if(q.kind==='evidence'&&i%4===0)block.append(el('h3',text(cases[q.caseIndex][0])),el('p',text(cases[q.caseIndex][1])));
    block.append(el('small',(i+1)+' · '+text(names[q.kind])),el('b',text(q.question)));
    const answer=el('p',text(q.options[a]));
    if(isScale(q))answer.append(' · '+a+'/3');
    else if(q.kind!=='predict'&&a!==0){answer.className='miss';answer.append(' · Correct answer: '+text(q.options[0]));}
    block.append(answer);
    if(r.language==='zh')block.append(el('small',text(q.question,'zh')+' · '+text(q.options[a],'zh')));
    $('answers').append(block);
  });
  $('person').showModal();$('person').scrollTop=0;
}
function csvCell(value){
  let s=String(value??'');
  if(/^[\s\uFEFF]*[=+@-]/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
$('export').onclick=()=>{
  const fixed=['Submitted UTC','Nickname','Group','Test','Language','Score','Verdict','Habits /18','Memes /6','Quiet /5','Busy /5','Predicted quiet','Predicted busy','World /8','Routines /24','Evidence /20','First notice','Busy notice'];
  // Stable columns by story rather than by randomized presentation order.
  const column=q=>[q.scenario==null?'':text(notices[q.scenario].title),q.caseIndex==null?'':'Post '+(q.caseIndex+1),text(q.question)].filter(Boolean).join(' · ');
  const columns=round('deep',0).map(column);
  const rows=[fixed.concat(columns)];
  for(const r of filtered){
    const m=r.metrics,items=round(r.mode,r.variant),deep=r.mode==='deep';
    const answers=new Map(items.map((q,i)=>[column(q),text(q.options[r.answers[i]])]));
    const extra=deep?[m.quiet,m.busy,m.quietPrediction,m.busyPrediction,m.culture,m.detail,m.evidence,text(notices[r.variant%2].title),text(notices[items.find(q=>q.kind==='busy').scenario].title)]:Array(9).fill('');
    rows.push([r.submitted_at,r.nickname,r.cohort,r.mode,r.language,r.score,text(ranks[m.rankIndex][0]),m.habits,m.hits,...extra,...columns.map(k=>answers.get(k))]);
  }
  const blob=new Blob(['\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const link=el('a');link.download='scroll-study-'+new Date().toISOString().slice(0,10)+'.csv';link.href=URL.createObjectURL(blob);document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
};
for(const id of ['group','language','mode','query'])$(id).addEventListener('input',render);
window.addEventListener('pagehide',()=>{generation++;key='';all=[];filtered=[];$('report').hidden=true;$('person').close();});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
load();
