import { accuracy, study } from './progress.mjs?v=3.2.0';
import { studyElement as el } from './ui.mjs?v=3.2.0';
import { matchesQuiz, normalize, launchLabel } from './library.mjs?v=3.2.0';
import { syllabus, activity, summarize, recommend } from './course.mjs?v=3.3.0';

const get = id => document.getElementById(id);
const search = get('quizSearch');
document.querySelector('.skip-link').onclick = event => {
  event.preventDefault();
  get('main').focus();
};
const launch = session => session?.review ? '?study=resume-review' : '?study=start';
const expanded = new Set();
const links = [...get('sidebar').querySelectorAll('nav a')];
const quizzes = Array.from(document.querySelectorAll('.quiz-card'), card => {
  const href = card.querySelector('.choose').getAttribute('href');
  return {
    card, href, total:Number(card.dataset.count), id: href.slice(0,-1), unit: card.dataset.unit,
    title: card.querySelector('h3').textContent,
    format: card.dataset.format,
    optionsLabel: card.querySelector('.choose').textContent,
    terms: normalize(card.textContent + ' ' + card.dataset.description)
  };
});

let searchIndex;
async function addStructureTerms(quiz) {
  const [folder, variant] = quiz.id.split('/');
  const file = ['skeletal-system-quiz', 'muscular-system-3d-quiz', 'long-bone-quiz'].includes(folder)
    ? 'core.mjs' : 'data.mjs';
  const url = new URL(`../../${folder}/${file}?v=3.2.0`, import.meta.url);
  const data = await import(url.href);
  const questions = variant ? data.QUIZZES[variant].questions : (data.QUIZ?.questions ?? data.QUESTIONS);
  const names = questions.flatMap(question => [question.answer, ...(question.aliases ?? [])]);
  quiz.names = names.map(normalize);
  quiz.terms += ' ' + normalize(names.join(' ') + (quiz.format
    ? ' ' + questions.map(question => question.label).join(' ') : ''));
}

let groups;
function filter() {
  const query = normalize(search.value);
  const hash = query ? '#quiz-library' : location.hash || '#home';
  const notes = /^#(patch-notes|version-)/.test(hash);
  const catalog = hash === '#quiz-library';
  for (const link of links) {
    if (link.hash === hash) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  get('catalog').hidden = !catalog;
  get('patch-notes').hidden = !notes;
  const dash = get('dashboard');
  dash.hidden = notes || catalog;
  if (!dash.hidden) renderCourse(dash,hash);
  get('library-heading').textContent = query ? 'Search results' : 'All quizzes';
  get('clearQuizSearch').hidden = !search.value;
  const exact = quiz => query && (quiz.names?.includes(query) || normalize(quiz.title) === query);
  const ranked = [...quizzes].sort((a,b)=>Number(!!exact(b))-Number(!!exact(a)));
  const grid = get('catalog').querySelector('.quiz-grid');
  ranked.forEach(({card},i)=>{ if(grid.children[i]!==card) grid.insertBefore(card,grid.children[i]); });
  let count = 0;
  for (const quiz of quizzes) {
    quiz.card.hidden = !!query && !matchesQuiz(quiz, query);
    if (!quiz.card.hidden) count++;
  }
  get('quizSearchStatus').textContent = count ? count + (count === 1 ? ' quiz' : ' quizzes') : 'No matches. Try another structure or unit.';
}

async function searchLibrary() {
  filter();
  if (normalize(search.value)) {
    searchIndex ??= Promise.allSettled(quizzes.map(addStructureTerms));
    await searchIndex;
    filter();
  }
}
search.oninput = searchLibrary;
get('clearQuizSearch').onclick = () => {
  search.value = '';
  filter();
  search.focus();
};

function progress(label, value, max) {
  const bar = el('progress');
  bar.max = max;
  bar.value = value;
  bar.setAttribute('aria-label',label);
  return bar;
}

// Only fixed course metadata and numeric summaries enter these templates.
function meter(item) {
  return `<div class="meter"><small>${item.practiced}/${item.total} practiced · ${item.learned} mastered</small><progress max="${item.total}" value="${item.learned}" aria-label="Mastery"></progress>${item.percent}% mastery</div>`;
}
function art(u) {
  return `<div class="plate" style="--accent:${u.color}"><img src="assets/units/${u.id}.svg" alt=""></div>`;
}
function row(q) {
  const size = q.session?.deck.length ?? q.total;
  const label = q.session ? (q.session.review ? 'Resume review' : 'Resume quiz') : q.time ? 'Practice again' : 'Start';
  return `<article class="lesson">
    <img src="${q.card.querySelector('img').getAttribute('src')}" alt="">
    <div><h3>${q.title}</h3><small>${size} ${size === 1 ? 'question' : 'questions'} · ${q.format ?? (q.title.includes('3D')?'3D model':'Diagram')} · ${q.status}</small></div>
    <a href="${q.href}${launch(q.session)}" class="go">${label} →</a>
    <a href="${q.href}">${q.optionsLabel}</a></article>`;
}
const reviewLink = u => `<a class="review-link" href="#review-${u.id}">Review missed ${u.number ? 'structures' : 'questions'} (${u.missed}) →</a>`;

function renderCourse(dash,hash) {
  const unit = groups.find(u=>hash===u.href);
  const all = summarize(groups);
  const back = '<a href="#home">← Course overview</a>';
  if (unit) {
    if (!unit.number) {
      const [quiz] = unit.items;
      const label = quiz.session?.review ? 'Resume review' : launchLabel(quiz.session);
      dash.innerHTML = `${back}<section class="feature"><div>
        <h2>${unit.name}</h2><p>${unit.description}</p>
        <small>${unit.total} questions · Multiple choice</small>${meter(unit)}
        <a class="go" href="${quiz.href}${launch(quiz.session)}">${label} →</a>
        <a href="${quiz.href}">${quiz.optionsLabel}</a></div></section>
        ${unit.missed ? reviewLink(unit) : ''}`;
      return;
    }
    const following = groups[groups.indexOf(unit) + 1];
    const headings = {0:'Muscle organization',3:'Microscopic anatomy',5:'Applied anatomy'};
    dash.innerHTML = `${back}<section class="feature"><div><span class="label">Unit 0${unit.id}</span>
      <h2>${unit.name}</h2><p>${unit.description}</p>
      <small>${unit.items.length} ${unit.items.length===1?'quiz':'quizzes'} · ${unit.total} structures</small>${meter(unit)}</div>${art(unit)}</section>
      ${unit.items.map((q,i)=>(unit.id===4 && headings[i] ? '<h2>'+headings[i]+'</h2>' : '')+row(q)).join('')}
      ${unit.missed ? reviewLink(unit):''}
      ${following ? `<a class="next-unit" href="${following.href}">${following.number ? 'Next unit · ' : ''}${following.name} →</a>`:''}`;
    return;
  }
  if (hash.startsWith('#review')) {
    const missedGroups = groups.filter(u=>u.missed && (hash==='#review'||hash==='#review-'+u.id));
    dash.innerHTML = `${back}<h2>Review missed</h2><p>Master each item with at least two correct answers and 75% accuracy.</p>`;
    if (!missedGroups.length) dash.append(el('p',study.enabled()?'No items need review here.':'Enable progress saving in Settings to build a review list.'));
    for (const u of missedGroups) {
      dash.append(el('h3',u.name));
      for (const q of u.items.filter(q=>q.missed)) {
        const group = el('details','','study-review-group');
        group.open = expanded.has(q.id);
        group.ontoggle = () => {
          if (group.isConnected) group.open ? expanded.add(q.id) : expanded.delete(q.id);
        };
        const link = el('a','Review '+q.title+' →');
        link.href=q.href+'?study=review';
        group.append(el('summary',q.title+' · '+q.missed),link);
        for (const result of q.misses) group.append(el('p',result.label+' · '+accuracy(result)+'% accuracy'));
        dash.append(group);
      }
    }
    return;
  }
  if (hash==='#progress') {
    const recent = groups.flatMap(u=>u.items).filter(q=>q.time).sort((a,b)=>b.time-a.time);
    dash.innerHTML = `${back}<h2>My progress</h2>
      <p>Master an item with at least two correct answers and 75% accuracy.</p><p> <a href="#review">${all.missed} to review</a></p>${meter(all)}
      ${recent.length?'':study.enabled()?'<p>Start a quiz to see your progress here.</p>':'<p>Enable progress saving in Settings to track your practice.</p>'}
      ${groups.map(u=>`<a class="lesson" href="${u.href}">${u.name}${meter(u)}</a>`).join('')}
      ${recent.length?'<h2>Recently practiced</h2>'+recent.slice(0,3).map(row).join(''):''}`;
    return;
  }
  const cards = groups.filter(u=>u.number).map(u=>`<a class="chapter" href="${u.href}">${art(u)}
    <div class="content"><span class="label">Unit 0${u.id} · ${u.items.length} ${u.items.length===1?'quiz':'quizzes'}</span>
    <h3>${u.name} <span>→</span></h3><small>${u.total} structures</small>${meter(u)}</div></a>`).join('');
  const {unit:u,quiz,action} = recommend(groups);
  const first = action==='Start learning';
  const target = quiz ? quiz.href+launch(quiz.session) : u.missed && action==='Review missed' ? '#review-'+u.id : u.href;
  const caption = first ? 'Start your anatomy journey' : quiz?.session ? 'Pick up where you left off' : 'Keep the momentum going';
  const detail = quiz && !first ? quiz.title + (quiz.session ? ' · Question '+(quiz.session.index+1)+' of '+quiz.session.deck.length : '') : u.description;
  dash.innerHTML = `<section class="feature"><div><span class="label">${caption}</span>
    <h2>${u.number ? 'Unit '+u.id+' · ' : ''}${u.name}</h2><p>${detail}</p>${first?'':meter(u)}
    <a class="go" href="${target}">${action} →</a>
    ${target === u.href ? '' : `<a href="${u.href}">${u.number ? 'View unit' : 'View Final Review'}</a>`}</div>${u.number ? art(u) : ''}</section>
    <h2>Course units</h2><div class="chapters">${cards}</div>`;
}

function refresh() {
  groups = [...syllabus, ['Final Review','Practice the topics from all five units on the final review guide.']].map(([name,description,color], index)=>{
    const number = index < syllabus.length ? index + 1 : null;
    const id = number ?? 'final-review';
    const href = number ? '#unit-' + id : '#final-review';
    const items=quizzes.filter(q=>q.unit===String(id)).map(q=>activity(q,study));
    const totals=summarize(items);
    const link=links.find(a=>a.hash===href);
    if (number) link.querySelector('small').textContent=totals.percent===100?'✓':items.some(q=>q.time)?totals.percent+'%':'0'+id;
    link.setAttribute('aria-label',name+' · '+totals.percent+'% mastery');
    return {id,number,href,name,description,color,items,...totals};
  });
  get('missedCount').textContent=summarize(groups).missed;
  for (const {card,session,title,learned,total,time,href} of groups.flatMap(u=>u.items)) {
    const button=card.querySelector('.quiz-link');
    button.href=href+launch(session);
    const labelText=session?.review?'Resume review':launchLabel(session);
    button.querySelector('span').textContent=labelText;
    button.setAttribute('aria-label',labelText+' · '+title);
    const history=card.querySelector('.history');
    history.hidden=!time;
    const value=session ? session.index+Number(!!session.answered) : learned;
    const max=session?.deck.length ?? total;
    const label=session?'answered':'mastered';
    history.replaceChildren(progress(label,value,max),value+'/'+max+' '+label);
  }
  filter();
}

const sidebar = get('sidebar');
const drawer = get('drawer');
const mobile = matchMedia('(max-width: 900px)');
function toggleDrawer(open) {
  const focusInside = sidebar.contains(document.activeElement);
  sidebar.inert = mobile.matches && !open;
  sidebar.classList.toggle('open',open);
  drawer.setAttribute('aria-expanded', String(open));
  get('dismiss').hidden = !open;
  get('main').inert = open;
  if (open) links[0].focus();
  else if (mobile.matches && focusInside) drawer.focus();
}
toggleDrawer(false);
mobile.onchange = () => toggleDrawer(false);
drawer.onclick = () => toggleDrawer(true);
get('dismiss').onclick = () => { toggleDrawer(false); drawer.focus(); };
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && sidebar.classList.contains('open')) {
    toggleDrawer(false);
    drawer.focus();
  }
});
function navigate() {
  search.value = '';
  toggleDrawer(false);
  filter();
  scrollTo(0,0);
  if (location.hash.startsWith('#version-')) {
    const entry = get(location.hash.slice(1));
    const archive = entry?.closest('.patch-history');
    if (archive) archive.open = true;
    entry?.scrollIntoView();
  }
}
sidebar.addEventListener('click', e => {
  const link = e.target.closest('a[href^="#"]');
  if (link && link.hash === location.hash) navigate();
});
window.addEventListener('hashchange',navigate);
window.addEventListener('storage',refresh);
window.addEventListener('study-settings-change',refresh);
window.addEventListener('pageshow',refresh);
refresh();
navigate();
document.addEventListener('click', e => {
  if (e.target.closest('main a[href]:not([href^="#"])')) {
    const state = {hash:location.hash || '#home', y:scrollY, query:search.value, expanded:[...expanded]};
    history.replaceState({library:state},'');
    try {
      sessionStorage.setItem('rvhs-return', JSON.stringify(state));
    } catch { /* Native links still return to the quiz unit. */ }
  }
});
function restoreLibrary(state) {
  for (const id of state?.expanded ?? []) expanded.add(id);
  search.value = state?.query || '';
  searchLibrary().then(() => requestAnimationFrame(() => scrollTo(0,state?.y || 0)));
}
if (location.hash === '#return') {
  try {
    const state = JSON.parse(sessionStorage.getItem('rvhs-return'));
    history.replaceState(null,'',location.pathname + (state?.hash || '#home'));
    restoreLibrary(state);
  } catch { filter(); }
} else if (history.state?.library) {
  restoreLibrary(history.state.library);
}
