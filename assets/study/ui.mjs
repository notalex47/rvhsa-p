import { accuracy, mastered, study } from './progress.mjs?v=3.2.0';

export function studyElement(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function studyButton(label, action, className = 'study-button') {
  const button = studyElement('button', label, className);
  button.type = 'button';
  button.addEventListener('click', action);
  return button;
}

export function mountReviewPrompt(menu, onFullQuiz) {
  const panel = studyElement('div', '', 'study-review-prompt');
  const summary = studyElement('p');
  panel.append(summary, studyButton('Full quiz instead', onFullQuiz));
  panel.hidden = true;
  menu.prepend(panel);
  const fullOnly = menu.querySelectorAll(':scope > .muted, .features, #regionSelect, label[for="regionSelect"], .study-tools');
  return count => {
    fullOnly.forEach(item => item.hidden = count !== null);
    panel.hidden = count === null;
    summary.textContent = count
      ? `Reviewing ${count} previously missed ${count === 1 ? 'structure' : 'structures'}. Choose an answer mode.`
      : 'No structures need review from this quiz.';
  };
}

export function showMissedStructures(container, questions, quizId) {
  const { stats } = study.enabled() ? study.get(quizId) : { stats: {} };
  container.hidden = questions.length === 0;
  container.replaceChildren();
  if (!questions.length) return;
  const list = studyElement('ul');
  for (const question of questions) {
    const item = studyElement('li');
    const details = studyElement('details');
    item.append(details);
    details.append(studyElement('summary', question.label ?? question.answer));
    if (question.blurb) details.append(studyElement('p', question.blurb));
    const result = Object.hasOwn(stats, question.id) ? stats[question.id] : null;
    if (result) {
      details.append(studyElement('p',
        `${accuracy(result)}% accuracy · ${result.correct}/${result.attempts} correct · ${mastered(result) ? 'Mastered' : 'Needs practice'}`));
    }
    list.append(item);
  }
  container.append(studyElement('h3', 'Missed this round · ' + questions.length), list);
}

export function saveWarning() {
  if (document.getElementById('saveWarning')) return;
  const warning = studyElement('div', 'Progress could not be saved. Another tab may have changed this quiz. ', 'study-saved');
  warning.id = 'saveWarning';
  warning.setAttribute('role','alert');
  warning.append(studyButton('Reload saved work', () => location.reload()));
  document.querySelector('main').prepend(warning);
  warning.scrollIntoView({block:'nearest'});
}

export function finishStudy(quizId, runId, review, completed) {
  const summary = document.getElementById('roundProgress') ?? studyElement('p');
  summary.id = 'roundProgress';
  document.getElementById('rawScore').after(summary);
  summary.replaceChildren();
  if (!study.enabled()) return;
  const data = study.get(quizId);
  const saved = review ? data.reviewSession : data.session;
  if (saved?.runId !== runId || !study.clearSession(quizId, runId, review, completed)) {
    saveWarning();
    return;
  }
  const remaining = Object.values(data.stats).filter(s => s.correct < s.attempts && !mastered(s)).length;
  summary.textContent = (Array.isArray(saved.gained) ? saved.gained.length : 0) + ' newly mastered · ' + remaining + ' to review in this quiz ';
  if (remaining) {
    const link = studyElement('a','Practice remaining misses');
    link.href = '?study=review';
    summary.append(link);
  }
}

export function assetStatus(screen, message) {
  const box = studyElement('div', message + ' ', 'study-saved');
  box.setAttribute('role','alert');
  const library = document.querySelector('.all-quizzes-link').cloneNode(true);
  library.className = '';
  box.append(studyButton('Retry', () => location.reload()), library);
  screen.before(box);
  return box;
}

export function fitAnswers(list) {
  list.classList.add('compact');
  if ([...list.children].some(button => button.scrollWidth > button.clientWidth ||
      button.lastElementChild.getBoundingClientRect().height > 26)) list.classList.remove('compact');
}
