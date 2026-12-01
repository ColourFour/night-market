function createTutorPause(onChange) {
  const listeners = new Set();
  let until = 0, timer;
  function notify() {
    onChange(until);
    listeners.forEach(fn => fn());
  }
  function schedule() {
    const remaining = until - Date.now();
    if (remaining > 0) timer = setTimeout(schedule, Math.min(remaining, 2147483647));
    else { until = 0; notify(); }
  }
  return {
    get active() { return until > Date.now(); },
    listen(fn) { listeners.add(fn); },
    set(seconds) {
      clearTimeout(timer);
      until = Number.isFinite(seconds) && seconds > 0 ? Date.now() + seconds * 1000 : 0;
      if (until) schedule();
      notify();
    }
  };
}
/* Each lesson opens with the same authored question. Supabase owns the saved conversation. */
function mountLessonDialogue(section, guide, api, signedIn) {
  const lesson = section.id;
  const node = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  const link = (label, id) => {
    const a = node('a', 'ai-jump', label);
    a.href = '#' + id;
    return a;
  };
  const panel = node('article', 'card guided-panel');
  panel.id = 'tutor-' + lesson;
  const intro = section.querySelector('.section-intro,.lead') || section.querySelector('h1,h2');
  intro.after(panel);
  const destinations = {};
  const headings = Array.from(section.querySelectorAll('summary,h3,.step-label,.eyebrow,strong'));
  for (const stage of ['core','stretch']) {
    const title = guide[stage];
    const target = headings.find(h => h.textContent.trim() === title);
    if (!target) continue;
    if (!target.id) target.id = 'read-' + lesson + '-' + stage;
    destinations[stage] = target.id;
    const block = target.closest('details,.worked-short,.card,.definition,.hyp-pair,.keypoint') || target.parentElement;
    if (!block.querySelector('.return-to-dialogue')) {
      const back = link('Back to your question ↑', panel.id);
      back.classList.add('return-to-dialogue');
      block.append(back);
    }
  }
  let thread = api.dialogues?.[lesson] || {revision:0,state:{}};
  let request = null, pending = false, needsRefresh = false;
  const title = node('h3', '', 'Talk it through');
  const stageLabel = node('span', 'ai-mode');
  const header = node('div', 'ai-head');
  header.append(title, stageLabel);
  const history = node('details', 'guided-history');
  const feedback = node('div', 'guided-feedback');
  feedback.tabIndex = -1;
  feedback.setAttribute('role','group');
  feedback.setAttribute('aria-label','Feedback on your answer');
  const question = node('p', 'guided-question');
  question.id = 'prompt-' + lesson;
  question.tabIndex = -1;
  const form = node('form', 'guided-form');
  const label = node('label', 'coach-label', 'Your reasoning');
  const input = node('textarea', 'coach-draft');
  input.id = 'reply-' + lesson;
  label.htmlFor = input.id;
  input.setAttribute('aria-describedby', question.id);
  input.rows = 3;
  input.maxLength = 1600;
  const actions = node('div', 'ai-controls');
  const send = node('button', 'button smallbtn', 'Send answer');
  send.type = 'submit';
  const refresh = node('button', 'button secondary smallbtn', 'Refresh conversation');
  refresh.type = 'button';
  refresh.hidden = true;
  const status = node('p', 'small ai-note');
  status.setAttribute('role','status');
  const privacy = node('p', 'small ai-note');
  actions.append(send, refresh);
  form.append(label, input, actions, privacy);
  panel.append(header, history, feedback, question, form, status);

  function controls(){
    input.disabled = pending || !signedIn || !api.live;
    send.disabled = input.disabled || !!api.pause?.active || needsRefresh || !input.value.trim();
    refresh.hidden = !needsRefresh;
    refresh.disabled = pending;
  }
  api.pause?.listen(()=>{
    if(!api.pause.active && status.dataset?.paused==='yes'){status.textContent='You can ask a lesson question again.';delete status.dataset.paused;}
    controls();
  });
  function paint(){
    const s = thread.state || {};
    const done = s.stage==='done';
    stageLabel.textContent = done?'Goals met':s.stage==='stretch'?'Stretch goal':'Core idea';
    const turns = s.turns || [];
    history.replaceChildren(node('summary','', 'Recent conversation'));
    turns.forEach(t => {
      const item=node('div','guided-exchange');
      item.append(node('p','',t.question),node('p','guided-answer','Your answer: '+t.answer),
        node('p','','Tutor: '+t.feedback));
      if(t.teaching)item.append(node('p','',t.teaching));
      history.append(item);
    });
    history.hidden = turns.length===0;
    feedback.replaceChildren();
    const last = turns.at(-1);
    feedback.hidden = !last;
    if(last){
      // Older saved turns contain prose only. Never assign them a retrospective verdict.
      const stop = last.verdict ? last.feedback.indexOf('. ') : -1;
      if(stop>0){
        feedback.className='guided-feedback guided-'+last.verdict;
        feedback.append(node('strong','guided-verdict',last.feedback.slice(0,stop+1)),
          node('p','',last.feedback.slice(stop+2)));
      }else{
        feedback.className='guided-feedback';
        feedback.append(node('p','',last.feedback));
      }
      if(last.teaching)feedback.append(node('p','guided-teaching',last.teaching));
      if(last.reading && destinations[last.reading])
        feedback.append(link('Reread “'+guide[last.reading]+'”',destinations[last.reading]));
    }
    question.textContent = done?'You’ve shown both ideas. Continue to the next lesson or try the saved practice below.':s.question||guide.opener;
    form.hidden = done;
    privacy.textContent = signedIn && api.live ? 'Your answer goes to DeepSeek for feedback. Leave out personal details.'
      : signedIn ? 'Live replies are unavailable. You can still read the lesson and use the saved practice.'
      : 'Sign in with your class login for a tutor reply.';
    controls();
  }
  input.addEventListener('input',controls);
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const answer=input.value.trim();
    if(!answer || pending || api.pause?.active || needsRefresh || !signedIn || !api.live || thread.state?.stage==='done')return;
    if(!request || request.answer!==answer || request.revision!==thread.revision)
      request={lesson,answer,revision:thread.revision,requestId:crypto.randomUUID()};
    pending=true;controls();status.textContent='Reading your reasoning…';
    try {
      thread=await api.post('discuss',request);
      api.dialogues[lesson]=thread;request=null;input.value='';status.textContent='Reply saved.';
      paint();feedback.focus();
    } catch(err) {
      needsRefresh=err.status===409;
      if(err.code==='tutor_pause')status.dataset.paused='yes';
      status.textContent=err.message||'Your answer is still here. Try again.';
    } finally {pending=false;controls();}
  });
  refresh.addEventListener('click',async()=>{
    pending=true;controls();
    try {
      const latest=await api.post('dialogue',{lesson});
      if(latest.revision!==thread.revision){
        if(input.value.trim()===latest.state?.turns?.at(-1)?.answer)input.value='';
        else if(input.value.trim())status.textContent='Another tab advanced this lesson. Review the new question before sending your draft.';
        thread=latest;api.dialogues[lesson]=latest;request=null;
      }
      needsRefresh=false;paint();
      if(!input.value.trim())status.textContent='Conversation refreshed.';
    } catch(err){status.textContent=err.message;}
    finally {pending=false;controls();}
  });
  paint();
  return panel;
}
