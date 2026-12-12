import { accuracy, mastered, study } from './progress.mjs?v=2.1.0-recent';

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
  return count => {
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
