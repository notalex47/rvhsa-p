import { shuffle, choicesFor, acceptsAnswer, pointerPaths } from './core.mjs?v=2.1.0';
import { restoreDiagramSession } from './session.mjs';
import { exitStudyAction, launchFromLibrary, newRunId, study, studyAction, studyReviewPool, trackQuizOpen } from '../study/progress.mjs?v=2.1.0-recent';
import { mountReviewPrompt, showMissedStructures, studyButton, studyElement } from '../study/ui.mjs?v=2.1.0-recent';

export function initDiagramQuiz(quiz, resultMessages = {}) {
  const { width, height, questions, minDiagramWidth = 520 } = quiz;
  const quizId = document.body.dataset.studyQuiz;
  trackQuizOpen(quizId);
  const byId = new Map(questions.map(question => [question.id, question]));
  const get = id => document.getElementById(id);
  const menu = get('menuScreen');
  const quizScreen = get('quizScreen');
  const results = get('resultsScreen');
  const diagram = quizScreen.querySelector('.diagram-panel');
  const wrap = diagram.querySelector('.diagram-wrap');
  const image = wrap.querySelector('img');
  const choiceList = get('mcAnswers');
  const form = get('freeForm');
  const input = get('freeAnswer');
  const submit = get('submitButton');
  const next = get('nextButton');
  const feedback = get('feedback');
  const blurb = get('structureBlurb');
  const scoreChip = get('scoreChip');
  const zoomLevels = [1, 1.5, 2, 3];
  let zoomIndex = 0;
  let run = null;
  let review = studyAction() === 'review';
  let reviewPool = [];

  const missedList = studyElement('section', '', 'study-misses');
  results.querySelector('.results-actions').before(missedList);
  const savedPanel = studyElement('div', '', 'study-saved');
  const savedSummary = studyElement('p');
  const notice = studyElement('p');
  notice.setAttribute('role', 'status');
  savedPanel.append(savedSummary, studyButton('Resume quiz', resume), notice);
  menu.querySelector('.mode-grid').before(savedPanel);
  const updateReviewPrompt = mountReviewPrompt(menu, () => {
    review = false;
    exitStudyAction();
    showMenu();
  });

  function validChoices(question, choices) {
    return choices.length === 4 && new Set(choices).size === 4 && choices.includes(question.answer) &&
      choices.every(choice => questions.some(item => item.answer === choice));
  }

  function savedRun() {
    if (!study.enabled()) return null;
    return restoreDiagramSession(study.get(quizId).session, byId, validChoices);
  }

  function currentQuestion() {
    return byId.get(run?.deck[run.index]);
  }

  function missedQuestions() {
    return run.answers.flatMap((answer, index) => answer.correct ? [] : [byId.get(run.deck[index])]);
  }

  function score() {
    return run.answers.filter(answer => answer.correct).length;
  }

  function show(screen) {
    for (const item of [menu, quizScreen, results]) item.classList.toggle('hidden', item !== screen);
    scoreChip.classList.toggle('hidden', screen !== quizScreen);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function refreshMenu() {
    reviewPool = review ? studyReviewPool(quizId, questions) : [];
    updateReviewPrompt(review ? reviewPool.length : null);
    const saved = savedRun();
    savedPanel.hidden = !saved;
    savedSummary.textContent = saved ? `Saved quiz · Question ${saved.index + 1} of ${saved.deck.length}` : '';
    const disable = review && !reviewPool.length;
    get('mcModeButton').disabled = disable;
    get('freeModeButton').disabled = disable;
  }

  function showMenu() {
    refreshMenu();
    show(menu);
    get('menuTitle').focus({ preventScroll: true });
  }

  function begin(mode, pool = review ? reviewPool : questions, ordered = review) {
    if (!pool.length) return;
    if (savedRun()?.answers.length && !window.confirm('Replace the unfinished quiz saved on this device?')) return;
    run = {
      runId: newRunId(), mode, deck: (ordered ? pool : shuffle(pool)).map(question => question.id),
      index: 0, answers: [], answered: false, choices: []
    };
    review = false;
    exitStudyAction();
    zoomIndex = 0;
    show(quizScreen);
    renderQuestion({ start: true });
  }

  function resume() {
    const saved = savedRun();
    if (!saved) { showMenu(); return; }
    run = saved;
    review = false;
    exitStudyAction();
    zoomIndex = 0;
    show(quizScreen);
    renderQuestion({ restoring: true });
  }

  function positionDiagram() {
    if (quizScreen.classList.contains('hidden') || !currentQuestion()) return;
    wrap.style.width = `${Math.max(minDiagramWidth, diagram.clientWidth - 12) * zoomLevels[zoomIndex]}px`;
    const [x, y] = currentQuestion().point;
    diagram.scrollLeft = x / width * wrap.clientWidth - diagram.clientWidth / 2 + 6;
    diagram.scrollTop = y / height * wrap.clientHeight - diagram.clientHeight / 2 + 6;
    get('zoomLabel').textContent = `${zoomLevels[zoomIndex]}×`;
    get('zoomOut').disabled = zoomIndex === 0;
    get('zoomIn').disabled = zoomIndex === zoomLevels.length - 1;
  }

  get('zoomIn').addEventListener('click', () => { zoomIndex++; positionDiagram(); });
  get('zoomOut').addEventListener('click', () => { zoomIndex--; positionDiagram(); });
  get('resetView').addEventListener('click', () => { zoomIndex = 0; positionDiagram(); });
  let panelWidth = 0;
  new ResizeObserver(([entry]) => {
    if (entry.contentRect.width === panelWidth) return;
    panelWidth = entry.contentRect.width;
    positionDiagram();
  }).observe(diagram);
  image.addEventListener('load', positionDiagram);

  function mark(question) {
    get('targetPointer').classList.toggle('hidden', !!question.marker);
    get('regionBracket').classList.toggle('hidden', !question.marker);
    if (question.marker) {
      get('bracketPath').setAttribute('d', question.marker);
      wrap.querySelector('.marker-halo').setAttribute('d', question.marker);
      return;
    }
    const { stem, head } = pointerPaths(question, width / 1000);
    get('pointerStem').setAttribute('d', stem);
    get('pointerHead').setAttribute('d', head);
    wrap.querySelector('.pointer-stem-halo').setAttribute('d', stem);
    wrap.querySelector('.pointer-head-halo').setAttribute('d', head);
  }

  function save(options) {
    if (study.enabled() && !study.save(quizId, run, options)) {
      notice.textContent = 'Progress could not be saved on this device.';
      const status = get('studyStatus');
      if (status) status.textContent = notice.textContent;
    }
  }

  function renderQuestion({ restoring = false, start = false } = {}) {
    const question = currentQuestion();
    const multipleChoice = run.mode === 'mc';
    if (!restoring) run.choices = multipleChoice ? choicesFor(question, questions) : [];
    get('questionCount').textContent = `QUESTION ${run.index + 1} OF ${run.deck.length}`;
    get('modeLabel').textContent = multipleChoice ? 'Multiple choice' : 'Free response';
    get('categoryLabel').textContent = question.category ?? '';
    const prompt = quiz.getQuestionPrompt?.(question);
    if (prompt) {
      get('questionTitle').textContent = prompt.title;
      get('questionInstruction').textContent = prompt.instruction;
    }
    get('progressFill').style.width = `${((run.index + 1) / run.deck.length) * 100}%`;
    scoreChip.textContent = run.answers.length ? `${score()}/${run.answers.length}` : '0';
    mark(question);
    requestAnimationFrame(positionDiagram);

    setFeedback('', '');
    blurb.textContent = '';
    next.disabled = true;
    next.textContent = run.index === run.deck.length - 1 ? 'See Results ↵' : 'Next Question ↵';
    form.classList.toggle('hidden', multipleChoice);
    choiceList.classList.toggle('hidden', !multipleChoice);
    choiceList.replaceChildren(...run.choices.map((choice, i) => {
      const button = studyButton('', () => answer(choice), 'rounded-button answer-button');
      button.dataset.choice = choice;
      button.setAttribute('aria-label', `Answer ${i + 1}: ${choice}`);
      const badge = studyElement('span', String(i + 1), 'key-badge');
      badge.setAttribute('aria-hidden', 'true');
      button.append(badge, studyElement('span', choice));
      return button;
    }));
    input.disabled = false;
    submit.disabled = false;
    input.value = '';
    if (run.answered) {
      presentAnswer(run.answers[run.index]);
    } else {
      (choiceList.firstElementChild ?? input).focus({ preventScroll: true });
    }
    if (!restoring) save({ start });
  }

  function setFeedback(message, kind) {
    feedback.textContent = message;
    feedback.className = `feedback ${kind}`.trim();
  }

  function answer(provided) {
    if (run.answered) return;
    if (!provided.trim()) {
      setFeedback('Type an answer before submitting.', 'neutral');
      input.focus({ preventScroll: true });
      return;
    }
    const question = currentQuestion();
    const correct = run.mode === 'mc' ? provided === question.answer : acceptsAnswer(question, provided);
    const record = { provided: provided.slice(0, 160), correct };
    run.answers.push(record);
    run.answered = true;
    save({ outcome: { id: question.id, label: question.label ?? question.answer, correct } });
    presentAnswer(record);
  }

  function presentAnswer({ provided, correct }) {
    const question = currentQuestion();
    if (question.blurb) blurb.textContent = `${question.answer}: ${question.blurb}`;
    setFeedback(correct ? `Correct — ${question.answer}. Press Enter to continue.`
      : `Incorrect. The correct answer is ${question.answer}. Press Enter to continue.`, correct ? 'correct' : 'wrong');
    for (const button of choiceList.children) {
      const selected = button.dataset.choice === provided;
      button.disabled = true;
      button.classList.toggle('selected', selected);
      button.classList.toggle('correct', button.dataset.choice === question.answer);
      button.classList.toggle('wrong', selected && !correct);
      if (selected) button.setAttribute('aria-pressed', 'true');
    }
    if (run.mode === 'free') input.value = provided;
    input.disabled = true;
    submit.disabled = true;
    scoreChip.textContent = `${score()}/${run.answers.length}`;
    next.disabled = false;
    next.focus({ preventScroll: true });
  }

  function showResults() {
    if (study.enabled()) study.clearSession(quizId, run.runId);
    show(results);
    const correct = score();
    const pct = Math.round(correct / run.deck.length * 100);
    get('percentScore').textContent = `${pct}%`;
    get('percentScore').style.setProperty('--score', pct);
    get('rawScore').textContent = `${correct} of ${run.deck.length} correct`;
    const missed = missedQuestions();
    get('practiceMissedButton').disabled = !missed.length;
    get('resultMessage').textContent = pct >= 90
      ? (resultMessages.excellent ?? 'Excellent recall.')
      : pct >= 70 ? 'Strong run. Review the structures you missed and try another shuffle.'
        : (resultMessages.practice ?? 'Try the missed structures again to strengthen your recall.');
    showMissedStructures(missedList, missed, quizId);
    get('resultsTitle').focus({ preventScroll: true });
  }

  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat ||
        event.target.closest('.settings-trigger, .settings-dialog')) return;
    if (!quizScreen.classList.contains('hidden') && run.mode === 'mc' && !run.answered && /^[1-4]$/.test(event.key)) {
      event.preventDefault();
      choiceList.children[Number(event.key) - 1]?.click();
    }
  });
  form.addEventListener('submit', event => { event.preventDefault(); answer(input.value); });
  get('mcModeButton').addEventListener('click', () => begin('mc'));
  get('freeModeButton').addEventListener('click', () => begin('free'));
  get('changeModeButton').addEventListener('click', showMenu);
  get('resultsModeButton').addEventListener('click', showMenu);
  get('practiceMissedButton').addEventListener('click', () => begin(run.mode, missedQuestions(), false));
  get('playAgainButton').addEventListener('click', () => begin(run.mode, questions, false));
  next.addEventListener('click', () => {
    if (!run.answered) return;
    if (run.index + 1 === run.deck.length) { showResults(); return; }
    run.index++;
    run.answered = false;
    renderQuestion();
  });
  window.addEventListener('study-settings-change', event => {
    if (!menu.classList.contains('hidden')) refreshMenu();
    if (event.detail?.enabledChanged && !quizScreen.classList.contains('hidden') && study.enabled()) {
      const existing = study.get(quizId).session;
      if (!existing || existing.runId === run.runId) save({ start: !existing });
    }
  });
  if (!launchFromLibrary(studyAction(), { hasSavedRun: savedRun, resume, start: begin })) showMenu();
}
