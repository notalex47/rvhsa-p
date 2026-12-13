import { fitAnswers, assetStatus, finishStudy, saveWarning, studyButton, studyElement } from '../assets/study/ui.mjs?v=3.2.0';
import { connectModelStudy } from '../assets/study/model.mjs?v=3.2.0';
import { accuracy, launchFromLibrary, mastered, study, studyAction } from '../assets/study/progress.mjs?v=3.2.0';
import {QUESTIONS,REGIONS,makeChoices,Quiz,serializeSession,restoreSession} from './core.mjs?v=3.2.0';
import {decodeModel,buildAnatomy,Viewer} from './model.mjs?v=3.2.0';
const $=id=>document.getElementById(id);
const screens={menu:$('menuScreen'),quiz:$('quizScreen'),results:$('resultsScreen')};
let viewer=null,quiz=null,lastPool=QUESTIONS,lastMode='mc',currentChoices=[];
const quizId='muscular-system-3d-quiz';
const progress=connectModelStudy(quizId,screens.menu,QUESTIONS,refreshSavedSession);
const PREFS_KEY='rvhs-muscular-preferences-v1';
function readLocal(key){try {return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
function writeLocal(key,data){try {localStorage.setItem(key,JSON.stringify(data));return true;}catch{$('storageStatus').textContent='Progress saving is unavailable in this browser. You can still use the quiz normally.';return false;}}
const preferences=readLocal(PREFS_KEY);
if(preferences&&typeof preferences==='object'){
 if(typeof preferences.autoFocus==='boolean')$('autoFocus').checked=preferences.autoFocus;
 if(typeof preferences.ghost==='boolean')$('ghostToggle').checked=preferences.ghost;
}
function savePreferences(){writeLocal(PREFS_KEY,{...preferences,autoFocus:$('autoFocus').checked,ghost:$('ghostToggle').checked});}
const resumeReview = studyButton('Resume review', () => resume(true));
const loading = studyElement('p','Loading 3D model…','study-status');
loading.setAttribute('role','status');
screens.menu.querySelector('.mode-grid').before(loading, resumeReview);
$('resumeButton').textContent = 'Resume full quiz';
$('clearSavedButton').textContent = 'Clear full quiz';
let failed = false;
function getSavedSession(review = false){
 return progress.saved(restoreSession,review);
}
function refreshSavedSession(){
 const saved=getSavedSession();
 resumeReview.hidden = !getSavedSession(true);
 resumeReview.disabled = !viewer || failed;
 const reviewEmpty=progress.refreshReview();
 for(const button of [$('mcModeButton'),$('freeModeButton')]) button.disabled=!viewer||failed||reviewEmpty;
 $('savedSession').hidden=!saved;$('resumeButton').disabled=!saved||!viewer||failed;
 if(saved)$('savedSummary').textContent='Saved '+(saved.quiz.mode==='mc'?'multiple-choice':'free-response')+' quiz · question '+(saved.quiz.index+1)+' of '+saved.quiz.deck.length+' · '+saved.quiz.score+' correct';
}
function saveSession(outcome){
 if(quiz&&quiz.current){
  const snapshot=serializeSession(quiz,currentChoices);
  if(!progress.save(snapshot,outcome))saveWarning();
 }
 refreshSavedSession();
}
function clearSavedSession(discard=false){
 progress.clear(discard);
 refreshSavedSession();
}
const labels={front:'Front view',back:'Back view',side:'Left-side view',otherSide:'Right-side view'};
const noteFor=id=>['temporalis','orbicularisOculi','parsPeripheralis','occipitofrontalis','rectusAbdominis','latissimusDorsi'].includes(id)?'This target uses a simplified original teaching model. See About the model for details.':'';
for(const region of REGIONS){const option=document.createElement('option');option.value=region;option.textContent=region+' · '+QUESTIONS.filter(q=>q.region===region).length+' structures';$('regionSelect').append(option);}
function show(screen){for(const [name,element] of Object.entries(screens))element.hidden=name!==screen;$('scoreChip').hidden=screen==='menu';$('backToQuestion').hidden=screen!=='quiz';}
function setView(view){viewer.setView(view);$('orientation').textContent=labels[view];}
function showMenu(){requestAnimationFrame(()=>screens.menu.scrollIntoView({block:'start'}));saveSession();show('menu');quiz=null;currentChoices=[];for(const t of viewer.anatomy.targets.values()){t.bones.forEach(m=>m.material=m.userData.baseMaterial||viewer.anatomy.boneMaterial);t.overlays.forEach(m=>m.visible=false);}viewer.current=null;viewer.whole();$('focusButton').disabled=true;$('targetHint').textContent='Explore the model';$('studySelect').value='';$('studyNote').hidden=true;refreshSavedSession();$('modeHeading').setAttribute('tabindex','-1');$('modeHeading').focus({preventScroll:true});}
function start(mode,pool=null,review=false){
 if(!viewer||failed)return;
 const priority=pool?null:progress.reviewPool();
 if(priority&&!priority.length)return;
 review = review || !!priority;
 if(getSavedSession(review)?.quiz.records.length&&!window.confirm(review ? 'Replace your unfinished review?' : 'Replace your unfinished full quiz?'))return;
 $('studyNote').hidden=true;
 $('studySelect').value='';
 lastMode=mode;
 lastPool=pool||priority||QUESTIONS.filter(q=>$('regionSelect').value==='all'||q.region===$('regionSelect').value);
 quiz=new Quiz(mode,lastPool);
 if(priority)quiz.deck=[...priority];
 progress.start(review);
 progress.leaveReview();
 show('quiz');
 renderQuestion();
}
function renderQuestion(savedChoices=null){
 if(innerWidth<=900) $('viewer').scrollIntoView({block:'nearest'});
 const q=quiz.current;$('questionCount').textContent='Question '+(quiz.index+1)+' of '+quiz.deck.length;$('modeLabel').textContent=quiz.mode==='mc'?'Multiple choice':'Free response';$('progressBar').max=quiz.deck.length;$('progressBar').value=quiz.index;$('scoreChip').textContent=quiz.score+' / '+quiz.records.length+' correct';
 $('feedback').hidden=true;$('factBox').hidden=true;$('landmarkNote').hidden=true;$('nextButton').disabled=true;$('nextButton').textContent=quiz.index===quiz.deck.length-1?'See results →':'Next question →';$('skipButton').disabled=false;
 $('choices').replaceChildren();$('choices').hidden=quiz.mode!=='mc';$('freeForm').hidden=quiz.mode!=='free';$('freeAnswer').disabled=false;$('submitButton').disabled=false;$('freeAnswer').value='';
 currentChoices=quiz.mode==='mc'?(savedChoices||makeChoices(q)):[];
 if(quiz.mode==='mc')currentChoices.forEach((choice,i)=>{const button=document.createElement('button');button.type='button';button.className='answer-button';button.dataset.answer=choice.answer;const n=document.createElement('span');n.className='choice-number';n.textContent=i+1;const label=document.createElement('span');label.textContent=choice.answer;button.append(n,label);button.addEventListener('click',()=>answer(choice.answer));$('choices').append(button);});
 if(quiz.mode==='mc')fitAnswers($('choices'));
 viewer.highlight(q.id,q.view,$('autoFocus').checked);$('focusButton').disabled=false;$('orientation').textContent=labels[q.view];$('targetHint').textContent='Orange = the structure to identify';
 saveSession();
 if(quiz.mode==='free'&&!quiz.answered)$('freeAnswer').focus({preventScroll:true});
}
function answer(text,skip=false){
 if(failed)return;
 if(!quiz||quiz.answered)return;
 if(quiz.mode==='mc'&&!skip){const selected=[...$('choices').querySelectorAll('button')].find(button=>button.dataset.answer===text);if(selected){selected.classList.add('selected');selected.setAttribute('aria-pressed','true');}}
 if(!skip&&!String(text).trim()){$('feedback').hidden=false;$('feedback').className='feedback wrong';$('feedback').textContent='Type a structure name, or choose “I don’t know.”';$('freeAnswer').focus({preventScroll:true});return;}
 const record=quiz.answer(text,skip);if(!record)return;presentAnswer(record);
 saveSession({id:record.question.id,label:record.question.answer,correct:record.correct});
}
function presentAnswer(record){
 const q=record.question,text=record.provided,skip=record.skipped;
 $('feedback').className='feedback '+(record.correct?'correct':'wrong');$('feedback').textContent=record.correct?'Correct — '+q.answer+'.':(skip?'Answer: ':'Incorrect. The correct answer is ')+q.answer+'.';$('feedback').hidden=false;
 if(!record.correct&&!skip){const provided=document.createElement('span');provided.className='user-answer';provided.textContent='Your answer: '+text;$('feedback').append(provided);}
 $('factTitle').textContent=q.answer;$('factText').textContent=q.note;const extra=noteFor(q.id);$('landmarkNote').textContent=extra;$('landmarkNote').hidden=!extra;$('factBox').hidden=false;
 for(const button of $('choices').querySelectorAll('button')){button.disabled=true;if(button.dataset.answer===q.answer)button.classList.add('correct');else if(button.dataset.answer===text&&!record.correct)button.classList.add('wrong');else button.classList.add('faded');}
 $('freeAnswer').disabled=true;$('submitButton').disabled=true;$('skipButton').disabled=true;$('nextButton').disabled=false;$('scoreChip').textContent=quiz.score+' / '+quiz.records.length+' correct';$('progressBar').value=quiz.records.length;$('nextButton').focus({preventScroll:true});
 $('nextButton').scrollIntoView({block:'nearest'});
}
function next(){if(failed||!quiz||!quiz.answered)return;if(quiz.next())renderQuestion();else showResults();}
function resume(review=false){
 const saved=getSavedSession(review);if(!saved||!viewer||failed){refreshSavedSession();return;}
 progress.resume(saved);
 quiz=saved.quiz;lastMode=quiz.mode;lastPool=[...quiz.deck];
 const regions=new Set(quiz.deck.map(q=>q.region));$('regionSelect').value=regions.size===1?[...regions][0]:'all';
 show('quiz');renderQuestion(saved.choices);
 if(quiz.answered){const record=quiz.records.at(-1);$('freeAnswer').value=record.provided;presentAnswer(record);}
}
function showResults(){
 requestAnimationFrame(()=>screens.results.scrollIntoView({block:'start'}));
 finishStudy(quizId,progress.runId,progress.review,serializeSession(quiz,currentChoices).records);
 $('retryButton').textContent = progress.review ? 'Repeat review' : 'Try another shuffle';
 show('results');const percent=Math.round(100*quiz.score/quiz.deck.length);$('percentScore').textContent=percent+'%';$('percentScore').style.setProperty('--score',percent);$('rawScore').textContent=quiz.score+' of '+quiz.deck.length+' correct';$('resultSummary').textContent=percent>=90?'Excellent recall — your muscular anatomy is looking strong.':percent>=70?'Strong work — practice the missed structures to sharpen your recall.':'Keep building momentum — a focused round on missed structures will help.';$('missedButton').hidden=!quiz.missed.length;$('reviewHeading').textContent=quiz.missed.length?'Missed structures · '+quiz.missed.length:'All structures identified';$('reviewList').replaceChildren();
 for(const q of quiz.missed){const card=document.createElement('details');card.className='review-item';const title=document.createElement('summary');title.textContent=q.answer;const p=document.createElement('p');p.textContent=q.note;const record=quiz.records.find(r=>r.question.id===q.id);if(record&&!record.skipped)p.textContent+=' Your answer: '+record.provided;const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent='Show on model';button.addEventListener('click',()=>{viewer.highlight(q.id,q.view,true);$('focusButton').disabled=false;$('targetHint').textContent=q.answer;$('orientation').textContent=labels[q.view];if(innerWidth<=900)$('viewer').scrollIntoView({behavior:scrollBehavior(),block:'center'});});card.append(title,p,button);$('reviewList').append(card);}
 const stats=study.enabled()?study.get(quizId).stats:{};
 for(const [index,q] of quiz.missed.entries()){
  const result=stats[q.id];
  if(!result)continue;
  const line=document.createElement('p');
  line.textContent=`${accuracy(result)}% accuracy · ${result.correct}/${result.attempts} correct · ${mastered(result)?'Mastered':'Needs practice'}`;
  $('reviewList').children[index].append(line);
 }
 $('scoreChip').textContent=quiz.score+' / '+quiz.deck.length+' correct';$('resultsHeading').setAttribute('tabindex','-1');$('resultsHeading').focus({preventScroll:true});
}
$('mcModeButton').addEventListener('click',()=>start('mc'));$('freeModeButton').addEventListener('click',()=>start('free'));
$('resumeButton').addEventListener('click',()=>resume());$('clearSavedButton').addEventListener('click',()=>clearSavedSession(true));
$('autoFocus').addEventListener('change',savePreferences);
window.addEventListener('study-settings-change',event=>{
 if(event.detail?.enabledChanged&&study.enabled()&&quiz?.current&&
    !progress.sync(serializeSession(quiz,currentChoices)))saveWarning();
 refreshSavedSession();
});
const scrollBehavior=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
$('jumpToModel').addEventListener('click',()=>$('viewer').scrollIntoView({behavior:scrollBehavior(),block:'center'}));
$('backToQuestion').addEventListener('click',()=>{$('quizScreen').scrollIntoView({behavior:scrollBehavior(),block:'start'});if(quiz?.mode==='free'&&!quiz.answered)$('freeAnswer').focus({preventScroll:true});else $('questionTitle').focus({preventScroll:true});});
$('freeForm').addEventListener('submit',event=>{event.preventDefault();answer($('freeAnswer').value);});$('skipButton').addEventListener('click',()=>answer('',true));$('nextButton').addEventListener('click',next);$('changeMode').addEventListener('click',showMenu);$('menuButton').addEventListener('click',showMenu);$('retryButton').addEventListener('click',()=>start(lastMode,lastPool,progress.review));$('missedButton').addEventListener('click',()=>start(lastMode,quiz.missed,true));
for(const button of document.querySelectorAll('[data-view]'))button.addEventListener('click',()=>setView(button.dataset.view));
$('focusButton').addEventListener('click',()=>{if(viewer.current)viewer.focus();});$('wholeButton').addEventListener('click',()=>viewer.whole());$('resetView').addEventListener('click',()=>{viewer.reset();$('ghostToggle').checked=false;$('orientation').textContent=labels[viewer.view||'front'];savePreferences();});$('rotateLeft').addEventListener('click',()=>{viewer.rotate(-Math.PI/8);$('orientation').textContent='Rotated view';});$('rotateRight').addEventListener('click',()=>{viewer.rotate(Math.PI/8);$('orientation').textContent='Rotated view';});$('zoomIn').addEventListener('click',()=>viewer.zoom(.8));$('zoomOut').addEventListener('click',()=>viewer.zoom(1.25));$('ghostToggle').addEventListener('change',()=>{viewer.setGhost($('ghostToggle').checked);savePreferences();});
$('viewer').addEventListener('keydown',event=>{if(!viewer||failed)return;if(['ArrowLeft','ArrowRight','+','=','-'].includes(event.key))event.preventDefault();if(event.key==='ArrowLeft')viewer.rotate(-Math.PI/12);if(event.key==='ArrowRight')viewer.rotate(Math.PI/12);if(event.key==='+'||event.key==='=')viewer.zoom(.85);if(event.key==='-')viewer.zoom(1.18);});
document.addEventListener('keydown',event=>{if(!quiz||screens.quiz.hidden||event.repeat||event.altKey||event.ctrlKey||event.metaKey)return;if(event.target.closest('input,select,textarea,.settings-trigger,.settings-dialog'))return;if(quiz.answered&&event.key==='Enter'&&!event.target.closest('a,button,summary')){event.preventDefault();next();}else if(quiz.mode==='mc'&&!quiz.answered&&/^[1-4]$/.test(event.key)){event.preventDefault();$('choices').querySelectorAll('button')[Number(event.key)-1]?.click();}});
function showLoadError(message){
 if(failed)return;
 failed=true;
 loading.hidden=true;
 screens.quiz.inert=true;
 screens.menu.inert=true;
 const warning=assetStatus(screens.menu,message);
 warning.scrollIntoView({block:'nearest'});
 $('loadMessage').setAttribute('role','alert');$('loadMessage').hidden=false;$('loadMessage').className='load-message error';$('loadMessage').textContent=message;document.querySelectorAll('.viewer-controls button,.viewer-controls input,#mcModeButton,#freeModeButton').forEach(b=>b.disabled=true);}
$('viewer').addEventListener('viewerError',event=>showLoadError(event.detail));
refreshSavedSession();
try {
 const files=await Promise.all(['muscles.json','muscles.bin','../skeletal-system-quiz/skeleton.json','../skeletal-system-quiz/skeleton.bin'].map(async path=>{const r=await fetch(new URL(path+(path.startsWith('muscles.')?'?v=1.0.1':''),import.meta.url));if(!r.ok)throw Error('Model files could not be loaded.');return path.endsWith('.json')?r.json():r.arrayBuffer();}));
 const anatomy=buildAnatomy(decodeModel(files[0],files[1]),decodeModel(files[2],files[3]));
 for(const q of QUESTIONS)if(!anatomy.targets.has(q.id))throw Error('A target is missing from the muscle model.');
 viewer=new Viewer($('viewer'),anatomy);
 loading.hidden=true;
 viewer.controls.addEventListener('change',()=>{
   const direction=viewer.camera.position.clone().sub(viewer.controls.target).normalize();
   const angle=direction.z>.9999?'front':direction.z<-.9999?'back':direction.x>.9999?'side':direction.x<-.9999?'otherSide':null;
   $('orientation').textContent=labels[angle] || 'Rotated view';
 });
 viewer.setGhost($('ghostToggle').checked);$('loadMessage').hidden=true;document.querySelectorAll('.viewer-controls button,.viewer-controls input,#mcModeButton,#freeModeButton').forEach(b=>b.disabled=false);$('focusButton').disabled=true;refreshSavedSession();
 if(studyAction()==='resume-review' && getSavedSession(true))resume(true);
 else launchFromLibrary(studyAction(), { hasSavedRun: getSavedSession, resume, start });
} catch(error){console.error(error);showLoadError(location.protocol==='file:'?'Open this quiz through GitHub Pages or a local web server. See README.md in the download for local preview instructions.':'The 3D muscle model could not load. Refresh the page and check that WebGL is enabled and all quiz files were uploaded.');}

for(const q of QUESTIONS){const option=document.createElement('option');option.value=q.id;option.textContent=q.answer;$('studySelect').append(option);}
$('studySelect').disabled=!viewer;
$('studySelect').addEventListener('change',()=>{if(!viewer||failed)return;const q=QUESTIONS.find(q=>q.id===$('studySelect').value);if(!q){showMenu();return;}viewer.highlight(q.id,q.view,true);$('focusButton').disabled=false;$('orientation').textContent=labels[q.view];$('targetHint').textContent=q.answer;$('studyTitle').textContent=q.answer;$('studyText').textContent=q.note+(noteFor(q.id)?' '+noteFor(q.id):'');$('studyNote').hidden=false;});
