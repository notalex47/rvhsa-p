import { accuracy, mastered, reviewOrder, study } from './progress.mjs?v=2.1.0-recent';
import { studyElement as el } from './ui.mjs?v=3.0.0';
import { matchesQuiz, normalize, launchLabel } from './library.mjs';

const get = id => document.getElementById(id);
const search = get('quizSearch');
const resume = get('continueStudy');
const links = [...get('sidebar').querySelectorAll('nav a')];
const quizzes = Array.from(document.querySelectorAll('.quiz-card'), card => {
  const href = card.querySelector('.choose').getAttribute('href');
  return {
    card, href, id: href.slice(0,-1), unit: card.dataset.unit,
    title: card.querySelector('h3').textContent,
    terms: normalize(card.textContent + ' ' + card.dataset.description)
  };
});

let searchIndex;
async function addStructureTerms(quiz) {
  const [folder, variant] = quiz.id.split('/');
  const file = ['skeletal-system-quiz', 'muscular-system-3d-quiz', 'long-bone-quiz'].includes(folder)
    ? 'core.mjs' : 'data.mjs';
  const url = new URL(`../../${folder}/${file}?v=2.1.0`, import.meta.url);
  const data = await import(url.href);
  const questions = variant ? data.QUIZZES[variant].questions : (data.QUIZ?.questions ?? data.QUESTIONS);
  const names = questions.flatMap(question => [question.answer, ...(question.aliases ?? [])]);
  quiz.terms += ' ' + normalize(names.join(' '));
}

function filter() {
  const query = normalize(search.value);
  const hash = location.hash;
  const selected = links.find(link => link.hash === hash) ?? links[0];
  const notes = !query && /^#(patch-notes|version-)/.test(hash);
  const review = !query && hash === '#review';
  const unit = selected.hash.match(/^#unit-(\d)$/)?.[1];
  for (const link of links) {
    if (link === (query ? links[0] : selected) && !notes) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  get('catalog').hidden = notes || review;
  get('patch-notes').hidden = !notes;
  get('studyReview').hidden = !review;
  resume.hidden = !!(query || unit || notes || review || !resume.children.length);
  get('library-heading').textContent = query ? 'Search results' : unit ? selected.getAttribute('aria-label') : 'All quizzes';
  get('clearQuizSearch').hidden = !search.value;
  let count = 0;
  for (const quiz of quizzes) {
    quiz.card.hidden = query ? !matchesQuiz(quiz, query) : !!unit && unit !== quiz.unit;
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

function refresh() {
  const groups = get('reviewGroups');
  groups.replaceChildren();
  resume.replaceChildren();
  let missed = 0;
  let latest;
  for (const {card,id,href,title} of quizzes) {
    const data = study.enabled() ? study.get(id) : {stats:{}};
    const session = data.session ?? study.getLegacySession(id);
    const action = launchLabel(session);
    const button = card.querySelector('.quiz-link');
    button.querySelector('span').textContent = action;
    button.setAttribute('aria-label', action + ' · ' + title);
    const history = card.querySelector('.history');
    history.replaceChildren();
    const results = Object.values(data.stats);
    if (action === 'Resume') {
      const done = session.index + Number(!!session.answered);
      const total = session.deck.length;
      history.append(progress('Answered', done,total), done + '/' + total + ' answered');
      if (!latest || (session.updatedAt ?? 0) > (latest.updatedAt ?? 0)) {
        latest = session;
        resume.href = href + '?study=resume';
        resume.replaceChildren(el('strong','Continue studying'),el('span',title + ' · ' + done + '/' + total),
          progress('Answered', done,total),el('b','Resume →'));
      }
    } else if (results.length) {
      const masteredCount = results.filter(mastered).length;
      history.append(progress('Mastered', masteredCount,card.dataset.count),masteredCount + '/' + card.dataset.count + ' mastered');
    }
    history.hidden = !history.children.length;
    const ids = reviewOrder(data.stats);
    if (!ids.length) continue;
    missed += ids.length;
    const group = el('article','','study-review-group');
    const link = el('a','Review ' + title + ' →');
    link.href = href + '?study=review';
    const list = el('ul');
    for (const key of ids) {
      const result = data.stats[key];
      list.append(el('li',result.label + ' · ' + accuracy(result) + '% accuracy'));
    }
    group.append(link,list);
    groups.append(group);
  }
  get('missedCount').textContent = missed;
  if (!missed) groups.append(el('p', study.enabled() ? 'No missed structures to review.' : 'Turn on progress saving in Settings to build your review list.'));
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
  get('quiz-library').inert = open;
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
  if (location.hash.startsWith('#version-')) get(location.hash.slice(1))?.scrollIntoView();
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
  if (e.target.closest('main a[href]')) {
    const state = {hash:location.hash, y:scrollY, query:search.value};
    history.replaceState({library:state},'');
    try {
      sessionStorage.setItem('rvhs-return', JSON.stringify(state));
    } catch { /* Native links still return to the quiz unit. */ }
  }
});
function restoreLibrary(state) {
  search.value = state?.query || '';
  searchLibrary().then(() => requestAnimationFrame(() => scrollTo(0,state?.y || 0)));
}
if (location.hash === '#return') {
  try {
    const state = JSON.parse(sessionStorage.getItem('rvhs-return'));
    history.replaceState(null,'',location.pathname + (state?.hash || '#quiz-library'));
    restoreLibrary(state);
  } catch { filter(); }
} else if (history.state?.library) {
  restoreLibrary(history.state.library);
}
