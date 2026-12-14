import { pointerPaths, shuffle } from '../assets/diagram-quiz/core.mjs';
import { restoreDiagramSession } from '../assets/diagram-quiz/session.mjs';
import {
  exitStudyAction, launchFromLibrary, newRunId, study, studyAction, studyReviewPool, trackQuizOpen
} from '../assets/study/progress.mjs?v=3.2.0';
import {
  finishStudy, saveWarning, showMissedStructures, studyButton, studyElement
} from '../assets/study/ui.mjs?v=3.2.0';
import { QUESTIONS } from './data.mjs?v=3.3.0';
import { getFigure } from './figures.mjs?v=3.3.0';

const quizId = 'final-review-quiz';
const byId = new Map(QUESTIONS.map(question => [question.id, question]));
const get = id => document.getElementById(id);
const menu = get('menuScreen');
const quiz = get('quizScreen');
const results = get('resultsScreen');
const questionTitle = get('questionTitle');
const choiceList = get('mcAnswers');
const skip = get('skipButton');
const next = get('nextButton');
const scoreChip = get('scoreChip');
const diagram = get('quizFigure');
const figureImage = get('figureImage');
const image = get('diagramImage');
const marker = get('diagramMarker');
const figureStatus = get('figureStatus');
const retryFigure = get('retryFigure');
const fullSummary = get('savedFullSummary');
const reviewPanel = get('reviewPanel');
const action = studyAction();
let run;
let figureReady = true;
const keepReviewPanel = action === 'review' || action === 'resume-review';
let reviewPool = [];

trackQuizOpen(quizId);
get('quizSize').textContent = QUESTIONS.length;

function currentQuestion() {
  return byId.get(run.deck[run.index]);
}

function correctCount() {
  return run.answers.filter(answer => answer.correct).length;
}

function updateProgress() {
  get('progressFill').style.width = (100 * run.answers.length / run.deck.length) + '%';
  scoreChip.textContent = correctCount() + '/' + run.answers.length + ' correct';
}

function save(options) {
  if (study.enabled() && !study.save(quizId, run, options)) saveWarning();
}

function savedRun(review = false) {
  if (!study.enabled()) return null;
  const session = study.get(quizId)[review ? 'reviewSession' : 'session'];
  if (session?.mode !== 'mc' || session.review !== review) return null;
  return restoreDiagramSession(session, byId, (question, choices) =>
    choices.length === 4 && new Set(choices).size === 4 && choices.every(choice => question.choices.includes(choice)));
}

function show(screen) {
  for (const section of [menu, quiz, results]) section.hidden = section !== screen;
  scoreChip.hidden = screen !== quiz;
  window.scrollTo(0, 0);
}

function refreshMenu() {
  const full = savedRun();
  const review = savedRun(true);
  reviewPool = studyReviewPool(quizId, QUESTIONS);
  get('savedFull').hidden = !full;
  fullSummary.textContent = full ? 'Saved full quiz · Question ' + (full.index + 1) + ' of ' + full.deck.length : '';
  reviewPanel.hidden = !keepReviewPanel && !reviewPool.length && !review;
  get('resumeReviewButton').hidden = !review;
  get('startReviewButton').hidden = !reviewPool.length;
  get('reviewSummary').textContent = reviewPool.length
    ? reviewPool.length + (reviewPool.length === 1 ? ' question to review' : ' questions to review')
    : review ? 'You have a saved review.' : 'No questions need review from this quiz.';
}

function showMenu() {
  refreshMenu();
  show(menu);
  get('menuTitle').focus({ preventScroll: true });
}

function begin(pool, review, ordered = false) {
  if (!pool.length) return;
  if (savedRun(review)?.answers.length &&
      !window.confirm(review ? 'Replace your unfinished review?' : 'Replace your unfinished full quiz?')) return;
  run = {
    runId: newRunId(), review, mode: 'mc', deck: (ordered ? pool : shuffle(pool)).map(question => question.id),
    index: 0, answers: [], answered: false, choices: []
  };
  exitStudyAction();
  show(quiz);
  renderQuestion();
  save({ start: true });
}

function resume(review = false) {
  const saved = savedRun(review);
  if (!saved) {
    showMenu();
    return;
  }
  run = saved;
  exitStudyAction();
  show(quiz);
  renderQuestion(true);
}

function updateAnswerControls() {
  for (const button of choiceList.children) button.disabled = run.answered || !figureReady;
  skip.hidden = run.answered;
  skip.disabled = !figureReady || run.answered;
}

async function renderFigure(question, retry = false) {
  diagram.hidden = !question.figure;
  figureReady = !question.figure;
  updateAnswerControls();
  if (!question.figure) return;

  const { src, alt, width, height, point, pointerFrom, marker: region } = getFigure(question.figure);
  figureImage.hidden = true;
  retryFigure.hidden = true;
  figureStatus.hidden = false;
  figureStatus.textContent = 'Loading diagram…';
  const url = new URL(src, location.href);
  if (retry) url.searchParams.set('retry', Date.now());
  image.alt = alt;
  image.width = width;
  image.height = height;
  image.src = url.href;
  marker.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  marker.classList.toggle('region', !!region);
  const path = region || Object.values(pointerPaths({ point, pointerFrom }, 1.25)).join(' ');
  get('markerHalo').setAttribute('d', path);
  get('markerLine').setAttribute('d', path);

  try {
    await image.decode();
  } catch {
    if (question !== currentQuestion()) return;
    figureStatus.textContent = 'Diagram unavailable. Answers are paused.';
    retryFigure.hidden = false;
    return;
  }
  if (question !== currentQuestion()) return;
  figureReady = true;
  figureStatus.hidden = true;
  figureImage.hidden = false;
  updateAnswerControls();
}

function renderQuestion(restoring = false) {
  const question = currentQuestion();
  if (!restoring) run.choices = shuffle(question.choices);
  questionTitle.textContent = question.label;
  get('questionCount').textContent = 'Question ' + (run.index + 1) + ' of ' + run.deck.length;
  get('topicLabel').textContent = question.category;
  get('roundLabel').textContent = run.review ? 'Missed-question review' : 'Multiple choice';
  get('feedback').textContent = '';
  get('structureBlurb').textContent = '';
  next.textContent = run.index + 1 === run.deck.length ? 'See results ↵' : 'Next question ↵';
  next.disabled = true;
  choiceList.replaceChildren(...run.choices.map((choice, index) => {
    const button = studyButton('', () => answer(choice), 'rounded-button answer-button');
    button.dataset.choice = choice;
    button.setAttribute('aria-keyshortcuts', String(index + 1));
    const badge = studyElement('span', String(index + 1), 'key-badge');
    badge.setAttribute('aria-hidden', 'true');
    button.append(badge, studyElement('span', choice));
    return button;
  }));
  renderFigure(question);
  updateProgress();
  if (run.answered) presentAnswer(run.answers[run.index], false);
  else {
    window.scrollTo(0, 0);
    questionTitle.focus({ preventScroll: true });
  }
}

function answer(provided, skipped = false) {
  if (run.answered || !figureReady) return;
  const { id, label, answer: correctAnswer } = currentQuestion();
  const correct = !skipped && provided === correctAnswer;
  const record = { provided, correct, skipped };
  run.answers.push(record);
  run.answered = true;
  save({ outcome: { id, label, correct } });
  presentAnswer(record);
}

function presentAnswer({ provided, correct, skipped }, scroll = true) {
  const question = currentQuestion();
  const feedback = get('feedback');
  feedback.textContent = correct ? 'Correct.' : (skipped ? '' : 'Incorrect. ') + 'The correct answer is ' + question.answer;
  feedback.className = 'feedback ' + (correct ? 'correct' : 'wrong');
  get('structureBlurb').textContent = question.blurb;
  for (const button of choiceList.children) {
    const choice = button.dataset.choice;
    button.classList.toggle('selected', choice === provided);
    button.classList.toggle('correct', choice === question.answer);
    button.classList.toggle('wrong', choice === provided && !correct);
    if (choice === provided) button.setAttribute('aria-pressed', 'true');
  }
  updateAnswerControls();
  updateProgress();
  next.disabled = false;
  next.focus({ preventScroll: true });
  if (scroll) next.scrollIntoView({ block: 'nearest' });
}

function missedQuestions() {
  return run.answers.flatMap((answer, index) => answer.correct ? [] : [byId.get(run.deck[index])]);
}

function showResults() {
  finishStudy(quizId, run.runId, run.review, run.answers);
  show(results);
  const percent = Math.round(100 * correctCount() / run.deck.length);
  get('percentScore').textContent = percent + '%';
  get('percentScore').style.setProperty('--score', percent);
  get('rawScore').textContent = correctCount() + ' of ' + run.deck.length + ' correct';
  get('resultsTitle').textContent = run.review ? 'Review Complete' : 'Quiz Complete';
  get('playAgainButton').textContent = run.review ? 'Repeat review' : 'Shuffle & play again';
  const missed = missedQuestions();
  get('practiceMissedButton').hidden = !missed.length;
  showMissedStructures(get('missedList'), missed.map(question => ({
    ...question, blurb: question.answer + ' — ' + question.blurb
  })), quizId);
  get('resultsTitle').focus({ preventScroll: true });
}

const startFull = () => begin(QUESTIONS, false);
get('mcModeButton').onclick = startFull;
get('resumeFullButton').onclick = () => resume();
get('resumeReviewButton').onclick = () => resume(true);
get('startReviewButton').onclick = () => begin(reviewPool, true, true);
get('changeModeButton').onclick = showMenu;
get('resultsModeButton').onclick = showMenu;
get('practiceMissedButton').onclick = () => begin(missedQuestions(), true);
get('playAgainButton').onclick = () => run.review ? begin(run.deck.map(id => byId.get(id)), true) : startFull();
retryFigure.onclick = () => renderFigure(currentQuestion(), true);
skip.onclick = () => answer('', true);
next.onclick = () => {
  if (!run.answered) return;
  if (run.index + 1 === run.deck.length) {
    showResults();
    return;
  }
  run.index++;
  run.answered = false;
  renderQuestion();
  save();
};

document.addEventListener('keydown', event => {
  if (quiz.hidden || run.answered || !figureReady || event.ctrlKey || event.metaKey ||
      event.altKey || event.repeat || event.target.closest('.settings-trigger, .settings-dialog') ||
      !/^[1-4]$/.test(event.key)) return;
  event.preventDefault();
  choiceList.children[Number(event.key) - 1].click();
});

window.addEventListener('study-settings-change', event => {
  if (!menu.hidden) refreshMenu();
  if (event.detail?.enabledChanged && !quiz.hidden && study.enabled()) {
    const existing = study.get(quizId)[run.review ? 'reviewSession' : 'session'];
    if (!existing || existing.runId === run.runId) save({ start: !existing });
  }
});

if (action === 'resume-review' && savedRun(true)) resume(true);
else if (!launchFromLibrary(action, { hasSavedRun: () => savedRun(), resume, start: startFull })) showMenu();
