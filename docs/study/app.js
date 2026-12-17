import {API_BASE} from '../config.js';
import {round,score,text,ranks,roles,names,isScale,notices,buzz,cases} from './quiz.js';
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const node = (tag, str, cls) => {
    const el = document.createElement(tag);
    if (str !== undefined) el.textContent = str;
    if (cls) el.className = cls;
    return el;
  };
  const words = ['Skibidi','Rizz','Delulu','Aura','No cap','Sigma','Cooked','Fanum tax','Ohio','Touch grass','Bet','Doomscroll'];
  const strip = node('div',undefined,'strip');
  words.forEach(word => {
    const span = node('span');
    span.innerHTML = '<b>'+word+'</b><svg viewBox="0 0 32 32"><use href="#burst"/></svg>';
    strip.append(span);
  });
  $('ticker').append(strip,strip.cloneNode(true),strip.cloneNode(true));

  let step = 0, picks = [], items = [], finished = null;
  let screen = 'landing', busy = false, audio, sound = false, toastTimer;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function chirp(notes) {
    if (!sound) return;
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume().catch(()=>{});
      notes.forEach((hz,i) => {
        const oscillator = audio.createOscillator(), g = audio.createGain();
        const start = audio.currentTime + i*.083;
        oscillator.type = 'triangle';
        oscillator.frequency.setValueAtTime(hz,start);
        g.gain.setValueAtTime(.001,start);
        g.gain.exponentialRampToValueAtTime(.15,start+.009);
        g.gain.exponentialRampToValueAtTime(.001,start+.145);
        oscillator.connect(g).connect(audio.destination);
        oscillator.start(start); oscillator.stop(start+.16);
      });
    } catch { setAudio(false); toast('This browser can’t play sounds.'); }
  }
  function setAudio(enabled) {
    sound = enabled;
    const btn = $('soundBtn');
    btn.setAttribute('aria-pressed',String(sound));
    btn.title = sound ? 'Turn sound off' : 'Turn sound on';
    btn.querySelector('use').setAttribute('href',sound?'#sound':'#mute');
    try { localStorage.setItem('rotcheck.sound',sound?'1':'0'); } catch {}
  }
  try {setAudio(localStorage.getItem('rotcheck.sound')==='1');} catch {}
  $('soundBtn').onclick = () => {setAudio(!sound);chirp([523,784]);};
  function toast(str) {
    clearTimeout(toastTimer);
    $('toast').textContent = str;
    toastTimer = setTimeout(()=> $('toast').textContent='',2400);
  }
  const modal = $('modal');
  function open(title,actions=[]) {
    $('modalTitle').textContent=title;
    $('footer').replaceChildren(...actions.map(([label,run,cls])=>{
      const b = node('button',label,cls || 'action');
      b.onclick = () => {modal.close();if(run)run();};
      return b;
    }));
    modal.showModal();
    modal.scrollTop = 0;
  }
  $('close').onclick=()=>modal.close();
  modal.onclick = e => {
    if (e.target !== modal) return;
    const r = modal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close();
  };
  const endpoint=new URL('scroll-study',API_BASE).href;
  const practiceOnly=new URLSearchParams(location.search).get('practice')==='1';
  const shareURL=new URL('./',location.href);
  if(practiceOnly)shareURL.searchParams.set('practice','1');
  const draftKey='rotcheck-v1'+(practiceOnly?'-practice':'');
  const getDraft=()=>{try{return JSON.parse(sessionStorage.getItem(draftKey));}catch{return null;}};
  let language=getDraft()?.data?.language==='zh'?'zh':'en', data, order=[], reading=false, uploading=false, sync='', practice=false;
  const t=s=>text(s,language);
  const toggleLabels=()=>{
    document.documentElement.lang=language==='zh'?'zh-Hans':'en';
    const labels={
      lang:'中文|English',lab:'Strategy Lab · 05 / Statistics|策略实验室 · 05 / 统计研究',helpLabel:'How it works|玩法说明',
      hook:'Do you scroll more or just know more memes?|你是刷得多，还是懂梗多？',
      shortLabel:'Quick test|快速测试',longLabel:'Deep dive|深入研究',shortTime:'2 min|2 分钟',longTime:'20 min|20 分钟',
      resume:'Resume this tab’s study|继续本页未完成的测试',memeLabel:names.meme,habitLabel:names.habit,
      saveLabel:'Save card|保存英文卡片',copyLabel:'Copy score|复制成绩',review:'Review answers|查看答案',again:'Replay for fun|练习重玩',restart:'New participant|下一位'
    };
    for(const [id,str] of Object.entries(labels))$(id).textContent=t(str);
    document.querySelector('.eyebrow').textContent=t('Your brain rot score|你的刷屏指数');
    $('helpBtn').setAttribute('aria-label',t(labels.helpLabel));
    if(practiceOnly){$('lab').textContent=t('05 · Practice only · No submissions|05 · 仅练习 · 不提交');$('lab').removeAttribute('href');}
    $('resume').hidden=!getDraft();
  };
  function checkpoint() {
    try{sessionStorage.setItem(draftKey,JSON.stringify({step,picks,data,practice,reading,order}));}
    catch{if(!step)toast(t('Keep this tab open. Resume is unavailable.|请保持页面打开，当前无法恢复进度。'));}
  }
  function clear(){try{sessionStorage.removeItem(draftKey);}catch{}}
  function show(next) {
    for(const id of ['landing','quiz','results'])$(id).hidden=id!==next;
    screen=next;window.scrollTo(0,0);
  }
  function leave(){
    if(busy||uploading||screen==='landing')return;
    const reset=()=>{clear();data=null;sync='';show('landing');toggleLabels();};
    if(screen==='quiz'||sync==='retry'){
      $('content').replaceChildren(node('p',t('Leaving clears this attempt. You can also stay and resume by reloading this tab.|离开会清除本次进度。也可以留在此页，刷新后继续。')));
      open(t('Leave the study?|离开研究？'),[[t('Stay|继续')],[t('Discard|放弃'),reset,'text-btn']]);
    }else reset();
  }
  $('restart').onclick=$('home').onclick=leave;
  $('lang').onclick=()=>{
    if(busy)return;
    language=language==='en'?'zh':'en';toggleLabels();
    if(screen==='quiz'){data.language=language;checkpoint();draw();}
    if(screen==='results')renderResult();
  };
  $('helpBtn').onclick=()=>{
    if(busy)return;
    const parts=[
      'Do people who scroll more recognize more memes? Both versions start with the same 12 questions. Choose the version that fits your time.|刷得更多的人是否更懂梗？两种版本开头的 12 道题相同。请选择适合你的时长。',
      'Quick test · Six habits over the past seven days contribute 60 points. Six meme questions contribute 40. The total is rounded. This is a joke score, not a health or intelligence test.|快速测试 · 过去七天的六个习惯占 60 分，六道梗题占 40 分，总分四舍五入。仅供娱乐，不能衡量健康或智力。',
      'Deep dive · 60 questions including two memory rounds, international internet culture and five fictional posts to investigate. The extra results stay separate. Take your time.|深入研究 · 60 道题，包括两轮记忆任务、各地网络文化和五则虚构帖子的分析。额外项目单独计分，不限时。',
      'A study entry saves only when finished. Your progress is kept in this tab when supported. Practice skips submission.|正式答卷只在完成时提交。浏览器支持时会在本标签页保留进度。练习不会提交。'
    ];
    $('content').replaceChildren(...parts.map(s=>node('p',t(s))));
    open(t('The Scroll Study|刷屏研究'),[[t('Got it|知道了')]]);
  };
  function setup(mode){
    if(getDraft()){
      $('content').replaceChildren(node('p',t('This tab has an unfinished attempt. Starting over will discard it.|本页有未完成的答卷。重新开始将放弃旧进度。')));
      open(t('Resume?|继续吗？'),[[t('Resume|继续'),resume],[t('Start over|重新开始'),()=>{clear();toggleLabels();setup(mode);},'text-btn']]);return;
    }
    const nickname=node('input'),group=node('select'),intro=node('p',mode==='deep'?t('60 questions · Two memory rounds, global memes and five evidence puzzles. Allow about 20 minutes.|60 道题 · 两轮记忆任务、世界各地的网络梗和五个推理案例。建议预留约 20 分钟。'):t('12 questions · Six about your week and six about memes. About two minutes.|12 道题 · 六道日常习惯题和六道网络梗题，约两分钟。'));
    nickname.maxLength=32;nickname.autocomplete='off';nickname.placeholder=t('Leave blank for a random code|留空则自动生成代号');
    const l=node('label',t('Nickname or code · no real name|昵称或代号 · 请勿填写真实姓名'));
    l.append(nickname);
    const g=node('label',t('Group · optional|组别 · 可选'));
    roles.forEach((label,i)=>group.append(new Option(t(label),['unspecified','student','teacher','other'][i])));
    g.append(group);
    const note=node('small',t('Joining saves your code, optional group, version, language, answers, scores and submission time in Supabase in Singapore for the teacher to review. Entries have no automatic expiry. Ask the teacher to remove yours using your code. Join once per version. Practice submits nothing.|参加后，代号、可选组别、版本、语言、答案、成绩和提交时间将保存至新加坡的 Supabase，供老师查看。记录不会自动过期，可凭代号请老师删除。每个版本请只参加一次。练习不提交。'));
    const begin=local=>start(mode,local,nickname.value.trim()||'RC-'+crypto.randomUUID().slice(0,8).toUpperCase(),group.value);
    if(practiceOnly){begin(true);return;}
    $('content').replaceChildren(intro,l,g,note);
    open(t(mode==='deep'?'Deep dive|深入研究':'Quick test|快速测试'),[[t('Join study|参加研究'),()=>begin(false)],[t('Practice only|仅练习'),()=>begin(true),'text-btn']]);
  }
  $('start').onclick=()=>setup('quick');$('long').onclick=()=>setup('deep');
  $('again').onclick=()=>{if(!uploading&&sync!=='retry')start(data.mode,true,'Practice','unspecified');};
  function start(mode,local,nickname,cohort){
    data={version:1,id:crypto.randomUUID(),mode,variant:mode==='deep'?Math.floor(Math.random()*4):0,language,nickname,cohort};
    practice=local;items=round(mode,data.variant);step=0;picks=[];order=[];finished=null;sync='';reading=false;
    chirp([392,523,784]);show('quiz');draw();
  }
  function resume(){
    const saved=getDraft();if(!saved)return;
    ({step,picks,data,practice,reading,order}=saved);
    items=round(data.mode,data.variant);language=data.language;toggleLabels();
    if(step===items.length){finish();return;}
    show('quiz');draw();
  }
  $('resume').onclick=resume;
  function answerOrder(q){
    const indices=q.options.map((_,i)=>i);
    if(!isScale(q)&&q.kind!=='predict'){
      for(let i=indices.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[indices[i],indices[j]]=[indices[j],indices[i]];}
    }
    return indices;
  }
  function renderNotice(q){
    const n=notices[q.scenario];
    $('prompt').textContent=t(n.title);
    $('context').append(node('strong',t('Read once. The next five questions use this notice. Take as long as you need.|只读一次。接下来五道题根据这则通知作答，阅读不限时。')));
    const feed=node('div',undefined,'feed');
    n.posts.forEach(([time,post],i)=>{
      const article=node('article');article.append(node('b',time),node('p',t(post)));feed.append(article);
      if(q.condition==='busy')feed.append(node('div',t(buzz[i]),'buzz'));
    });
    const ready=node('button',t('Hide notice and continue|隐藏通知并继续'),'action');
    ready.onclick=()=>{reading=false;draw();};
    $('choices').append(feed,ready);$('hint').textContent='';
  }
  function draw(){
    const q=items[step];
    const label=reading?t('Read once|阅读任务'):t(names[q.kind]);
    $('count').textContent=(practice?t('Practice · |练习 · '):'')+label+'  '+(step+1)+' / '+items.length;
    $('back').textContent=step===0?t('Exit|退出'):t('Back|上题');
    $('back').hidden=(step>0&&[12,34].includes(step)&&!reading);
    $('progress').replaceChildren(...items.map((_,i)=>node('i',undefined,i<step?'past':i===step?'current':'')));
    $('context').replaceChildren();$('choices').replaceChildren();
    $('quiz').classList.toggle('dense',reading||q.kind==='evidence'||q.kind==='culture');
    $('quip').textContent=reading?t('You’re in charge of the plans.|安排全靠你了。'):isScale(q)?t('Think back over the last seven days.|回想过去七天。'):q.kind==='evidence'?t('Check the claim. Count the people.|核对说法，数清人数。'):q.scenario!==undefined?t('Trust your memory.|相信你的记忆。'):t('No searching. Go with your gut.|别搜索，凭直觉。');
    if(reading)renderNotice(q);
    else{
      if(isScale(q))$('context').append(node('strong',t('In the last 7 days, on how many days did this happen?|过去七天中，有几天出现以下情况？')));
      if(q.kind==='evidence'){
        const [title,body]=cases[q.caseIndex];
        const snippet=node('article',undefined,'claim');
        snippet.append(node('small',t('Fictional post|虚构帖子')+' '+(q.caseIndex+1)+' / 5'),node('b',t(title)),node('p',t(body)));
        $('context').append(snippet);
      }
      if(q.scenario!==undefined)$('context').append(node('strong',t(notices[q.scenario].title)));
      $('prompt').textContent=t(q.question);
      order[step]??=answerOrder(q);
      order[step].forEach((key,i)=>{
        const b=node('button',undefined,'option');
        b.append(node('span','ABCDEF'[i]),t(q.options[key]));
        b.setAttribute('aria-pressed',String(key===picks[step]));
        if(key===picks[step])b.classList.add('selected');
        b.onclick=()=>choose(i);
        $('choices').append(b);
      });
      $('hint').textContent=t('Pick an answer or press A–|点选答案，或按 A–')+'ABCDEF'[q.options.length-1];
    }
    checkpoint();$('prompt').focus({preventScroll:true});window.scrollTo(0,0);
  }
  function choose(i){
    if(busy||modal.open||reading||screen!=='quiz'||order[step][i]===undefined)return;
    busy=true;picks[step]=order[step][i];
    [...$('choices').children].forEach((b,k)=>{b.classList.toggle('selected',i===k);b.setAttribute('aria-pressed',String(i===k));});
    chirp([440+(step%12)*22,660+(step%12)*22]);
    setTimeout(()=>{
      busy=false;step++;
      if(step===items.length){checkpoint();finish();}
      else{reading=items[step].kind==='predict';draw();}
    },reduced.matches?150:230);
  }
  function back(){
    if(busy||$('back').hidden)return;
    if(step===0){leave();return;}
    step--;reading=false;draw();
  }
  $('back').onclick=back;
  document.addEventListener('keydown',e=>{
    if(modal.open||e.repeat||e.altKey||e.ctrlKey||e.metaKey||screen!=='quiz')return;
    if(e.key==='Backspace'){e.preventDefault();back();return;}
    if(!reading&&/^[a-f1-6]$/i.test(e.key)){e.preventDefault();choose('abcdef123456'.indexOf(e.key.toLowerCase())%6);}
  });
  function finish(){
    finished=score(items,picks);show('results');sync=practice?'local':'saving';renderResult();
    $('score').focus({preventScroll:true});chirp([523,659,784,1047,784,1047]);
    if(practice||practiceOnly)clear();else submit();
  }
  function displaySync(){
    $('again').disabled=uploading||sync==='retry';$('restart').disabled=uploading;
    const msg={
      saving:'Saving your study response…|正在保存答卷……',local:'Practice · Nothing submitted.|练习 · 未提交。',
      saved:'Saved for the teacher · |已提交给老师 · ',retry:'Save not confirmed. Keep this tab open.|尚未确认保存，请保留此页面。'
    };
    $('sync').replaceChildren(node('span',t(msg[sync])+(sync==='saved'?data.nickname:'')));
    if(sync==='retry'){
      const retry=node('button',t('Try again|重新提交'),'text-btn');retry.onclick=submit;$('sync').append(retry);
    }
  }
  async function submit(){
    if(uploading||practiceOnly||practice)return;
    uploading=true;sync='saving';displaySync();
    try{
      const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},referrerPolicy:'no-referrer',body:JSON.stringify({...data,answers:picks}),signal:AbortSignal.timeout(20000)});
      if(!res.ok||!(await res.json()).saved)throw Error();
      sync='saved';clear();
    }catch{sync='retry';}
    finally{uploading=false;displaySync();}
  }
  function renderResult(){
    const f=finished;finished.rank=t(ranks[f.rankIndex][0]);finished.roast=t(ranks[f.rankIndex][1]);
    $('score').replaceChildren(String(f.value),node('span',' / 100'));
    $('rank').textContent=f.rank;$('roast').textContent=f.roast;
    $('memes').textContent=f.hits+' / 6';$('habits').textContent=f.habits+' / 18';
    $('detail').replaceChildren();displaySync();
    if(data.mode==='deep'){
      const d=node('article',undefined,'breakdown');
      d.append(node('h3',t('Beyond the joke score|娱乐分数之外')));
      for(const [key,max] of [['quiet',5],['busy',5],['evidence',20],['culture',8],['detail',24]]){
        const line=node('div');line.append(node('span',t(names[key])),node('b',f[key]+' / '+max));
        if(max===5)line.firstChild.append(node('small',t('Predicted |预测 ')+f[key+'Prediction']+' / 5'));
        d.append(line);
      }
      d.append(node('p',t('Only the first 12 questions affect your score. Digital routines measure frequency. The other four rows count correct answers. Two short stories can’t establish how well you concentrate.|只有前 12 题影响总分。日常习惯衡量频率，其余四项统计答对题数。两则短故事无法判定你的专注能力。')));
      $('detail').append(d);
    }
  }
  $('review').onclick=()=>{
    const list=node('ol');
    items.forEach((q,i)=>{
      const answer=picks[i],li=node('li');
      if(q.kind==='evidence'&&i%4===0)li.append(node('p',t(cases[q.caseIndex][1])));
      li.append(node('strong',(i+1)+'. '+t(q.question)),node('span',t('You picked · |你的选择 · ')+t(q.options[answer])));
      li.append(node('small',isScale(q)?t(q.tag)+' · '+answer+' / 3':q.kind==='predict'?t(names[q.condition])+' · '+finished[q.condition]+' / 5':(answer===0?t('Correct. |正确。'):t('Answer · |答案 · ')+t(q.options[0])+' · ')+t(q.note)));
      list.append(li);
    });
    $('content').replaceChildren(node('p',t('Shared score = 60 × habits / 18 + 40 × memes / 6, rounded.|共同分数 = 60 × 习惯分 / 18 + 40 × 梗题分 / 6，四舍五入。')),list);
    open(t('Your answers|你的答案'),[[t('Back to score|返回分数')]]);
  };
  $('copy').onclick=async()=>{
    const f=finished;
    const str='Brain Rot Test · '+f.value+'/100 · '+f.rank+'\n'+t(names.meme)+' '+f.hits+'/6 · '+t(names.habit)+' '+f.habits+'/18\n'+(practice?new URL('?practice=1',shareURL).href:shareURL.href);
    try{await navigator.clipboard.writeText(str);toast(t('Score copied!|已复制！'));}
    catch{const area=node('textarea');area.readOnly=true;area.value=str;$('content').replaceChildren(area);open(t('Copy score|复制成绩'));area.focus();area.select();}
  };
  toggleLabels();

  // Render a fresh, high-resolution 4:5 card. No upload or account needed.
  async function card(data) {
    const img=$('mascot');
    await Promise.all([document.fonts.ready,img.decode()]);
    const canvas=node('canvas');canvas.width=1080;canvas.height=1350;
    const ctx=canvas.getContext('2d');
    const ink='#101012',paper='#fff9e8',lime='#c5ff29',yellow='#fff41f';
    function box(x,y,w,h,r,color){
      ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=color;ctx.fill();
    }
    function label(text,x,y,size,color,align='left',max=950){
      ctx.fillStyle=color;ctx.font='700 '+size+'px Rubik, Arial, sans-serif';ctx.textAlign=align;
      ctx.fillText(text,x,y,max);
    }
    box(0,0,1080,1350,0,'#394bf6');
    ctx.fillStyle='#2838dc';
    for(let i=0;i<1080;i+=20)for(let j=0;j<1350;j+=20){
      ctx.beginPath();ctx.arc(i,j,4,0,Math.PI*2);ctx.fill();
    }
    label('ROTCHECK',65,107,51,lime);
    label('BRAIN ROT TEST',1015,107,51,paper,'right');
    box(65,164,968,1127,50,ink);box(52,149,968,1127,50,ink);box(62,159,948,1107,42,paper);
    label('MY BRAIN ROT SCORE',118,270,48,ink);
    ctx.save();ctx.translate(112,577);ctx.rotate(-.055);
    ctx.font='700 262px Rubik, Arial, sans-serif';ctx.lineJoin='round';ctx.lineWidth=20;ctx.strokeStyle=ink;ctx.textAlign='left';
    ctx.strokeText(String(data.value),4,12,443);ctx.strokeText(String(data.value),0,0,443);
    label(String(data.value),0,0,262,yellow,'left',443);ctx.restore();
    label('OUT OF 100',122,665,45,ink);
    ctx.drawImage(img,536,257,465,465);
    box(110,745,850,123,21,ink);
    label(data.rank.toUpperCase(),535,831,73,lime,'center',790);
    ctx.font='700 41px Rubik, Arial, sans-serif';
    const lines=[''];
    for(const w of data.roast.split(' ')){
      const s=(lines[lines.length-1]+' '+w).trim();
      if (ctx.measureText(s).width>820) lines.push(w);
      else lines[lines.length-1]=s;
    }
    lines.forEach((l,i)=>label(l,535,943+i*52,41,ink,'center'));
    box(110,1119,850,6,0,ink);
    label('Meme lore  '+data.hits+'/6',110,1207,41,ink);
    label('Scroll habits  '+data.habits+'/18',960,1207,41,ink,'right');
    return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('No image')),'image/png'));
  }
  $('save').onclick=async()=>{
    const data={...finished,rank:ranks[finished.rankIndex][0].split('|')[0],roast:ranks[finished.rankIndex][1].split('|')[0]};
    const btn=$('save');
    if(btn.disabled)return;
    btn.disabled=true;
    try {
      const blob=await card(data);
      const link=node('a');link.href=URL.createObjectURL(blob);
      link.download='brain-rot-'+data.value+'.png';document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
      toast(t('Scorecard ready!|成绩卡已生成！'));
    } catch {
      toast(t('Image unavailable. Try Copy score.|无法生成图片，请复制分数。'));
    } finally {btn.disabled=false;}
  };
})();
