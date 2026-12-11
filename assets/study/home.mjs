import { accuracy, reviewOrder, study } from './progress.mjs?v=2.1.0-recent';
import { studyElement } from './ui.mjs?v=2.1.0-recent';

const get = id => document.getElementById(id);
const normalize = value => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim();
const units = Array.from(document.querySelectorAll('.unit-section'), unit => {
  const title = unit.querySelector('h2').textContent;
  const cards = Array.from(unit.querySelectorAll('.quiz-card'), card => {
    const [href] = card.querySelector('.quiz-link').getAttribute('href').split('?');
    return {
      card, href, id: href.replace(/\/$/, ''),
      label: card.querySelector('.label').textContent,
      description: card.querySelector('p').textContent.trim().replace(/\s+/g, ' '),
      preview: card.dataset.preview,
      title: card.querySelector('h3').textContent,
      terms: normalize(`${title} ${card.textContent}`)
    };
  });
  return { unit, cards };
});
const quizzes = units.flatMap(unit => unit.cards);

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

const search = get('quizSearch');
const searchStatus = get('quizSearchStatus');
const resetSearch = get('clearQuizSearch');
function filterQuizzes() {
  const query = normalize(search.value);
  const words = query ? query.split(' ') : [];
  document.body.classList.toggle('is-searching', words.length > 0);
  let shown = 0;
  for (const { unit, cards } of units) {
    let unitMatches = 0;
    for (const { card, terms } of cards) {
      const matches = words.every(word => terms.includes(word));
      card.hidden = !matches;
      unitMatches += Number(matches);
    }
    unit.hidden = unitMatches === 0;
    shown += unitMatches;
  }
  resetSearch.disabled = !search.value;
  searchStatus.textContent = !query ? '' : shown === 0 ? 'No quizzes match. Try a quiz title, unit, or structure.'
    : `${shown} ${shown === 1 ? 'quiz' : 'quizzes'} found.`;
}
search.addEventListener('input', async () => {
  if (normalize(search.value)) {
    searchStatus.textContent = 'Searching quizzes…';
    searchIndex ??= Promise.allSettled(quizzes.map(addStructureTerms));
    await searchIndex;
  }
  filterQuizzes();
});
function clearSearch() {
  search.value = '';
  filterQuizzes();
  search.focus();
}
resetSearch.addEventListener('click', clearSearch);
search.addEventListener('keydown', event => {
  if (event.key === 'Escape' && search.value) {
    event.preventDefault();
    clearSearch();
  }
});
for (const link of document.querySelectorAll('a[href^="#unit-"]')) {
  link.addEventListener('click', () => {
    if (!search.value) return;
    search.value = '';
    filterQuizzes();
  });
}
get('quizSearchControls').hidden = false;
filterQuizzes();

const continueStudy = get('continueStudy');
const reviewPanel = get('studyReview');
const reviewGroups = get('reviewGroups');

const practiceTitle = get('practiceTitle');
const practiceDescription = get('practiceDescription');
const practiceContext = get('practiceContext');
const practiceUnit = get('practiceUnit');
const practiceLink = get('practiceLink');
const practicePreview = get('practicePreview');

function updatePracticeCard(entries, lastId) {
  const last = entries.find(quiz => quiz.id === lastId);
  const selected = last ?? entries[0];
  practiceTitle.textContent = selected.title;
  practiceDescription.textContent = selected.description;
  practiceUnit.textContent = selected.label;
  practiceContext.textContent = last ? 'Last opened' : 'Start here';
  practiceLink.href = selected.href + '?study=start';
  const action = selected.session ? 'Resume' : 'Start';
  practiceLink.querySelector('span').textContent = action + ' quiz';
  practiceLink.setAttribute('aria-label', action + ' ' + selected.title);
  practicePreview.parentElement.hidden = !selected.preview;
  if (selected.preview && practicePreview.getAttribute('src') !== selected.preview) {
    practicePreview.src = selected.preview;
  }
  return selected.id;
}

function hasQuizSession(session) {
  return Array.isArray(session?.deck) && Number.isInteger(session.index) &&
    session.index >= 0 && session.index < session.deck.length && ['free', 'mc'].includes(session.mode);
}

function updateStudyPanel() {
  const enabled = study.enabled();
  const entries = quizzes.map(quiz => {
    const data = enabled ? study.get(quiz.id) : { session: null, stats: {} };
    const session = data.session ?? study.getLegacySession(quiz.id);
    return { ...quiz, ...data, session: hasQuizSession(session) ? session : null };
  });
  const latest = entries
    .filter(({ session }) => session)
    .sort((a, b) => (b.session.updatedAt ?? 0) - (a.session.updatedAt ?? 0))[0];
  const practiceId = updatePracticeCard(entries, study.recentQuiz());
  continueStudy.hidden = !latest || latest.id === practiceId;
  if (latest) {
    continueStudy.href = latest.href + '?study=resume';
    continueStudy.textContent = 'Continue studying · ' + latest.title;
  }

  reviewGroups.replaceChildren();
  for (const entry of entries) {
    const ids = reviewOrder(entry.stats);
    if (!ids.length) continue;
    const group = studyElement('article', '', 'study-review-group');
    const link = studyElement('a', 'Review ' + entry.title);
    link.href = entry.href + '?study=review';
    group.append(studyElement('h3', entry.title), link);
    const list = studyElement('ul');
    for (const id of ids) {
      const result = entry.stats[id];
      list.append(studyElement('li', `${result.label} · ${accuracy(result)}% accuracy (${result.correct}/${result.attempts} correct)`));
    }
    group.append(list);
    reviewGroups.append(group);
  }
  reviewPanel.hidden = reviewGroups.children.length === 0;
}

window.addEventListener('pageshow', updateStudyPanel);
window.addEventListener('storage', updateStudyPanel);
window.addEventListener('study-settings-change', updateStudyPanel);
updateStudyPanel();
