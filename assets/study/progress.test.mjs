import assert from 'node:assert/strict';
import test from 'node:test';
import { createStudyStore, accuracy, mastered, reviewOrder, legacySessions, launchFromLibrary } from './progress.mjs';
import { restoreDiagramSession } from '../diagram-quiz/session.mjs';

const quiz = 'anatomy-regions-quiz';
const firstId = 'femoral_anterior';
const otherId = 'femoral_posterior';
const initial = { runId: 'run', deck: [firstId, otherId], index: 0, answered: false };
function memoryStore() {
  const entries = new Map();
  const storage = {
    get length() { return entries.size; },
    key: index => [...entries.keys()][index],
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: key => entries.delete(key)
  };
  let time = 0;
  return { storage, store: createStudyStore(() => storage, () => ++time) };
}

test('mastery requires at least two correct answers and the exact accuracy cutoff', () => {
  for (const [correct, attempts, expected] of [
    [0, 0, false], [1, 1, false], [2, 2, true], [2, 3, false], [3, 4, true], [3, 5, false], [749, 1000, false]
  ]) assert.equal(mastered({ correct, attempts }), expected, `${correct}/${attempts}`);
  assert.equal(accuracy({ correct: 749, attempts: 1000 }), 74);
});

test('review sorts by lowest accuracy and then least recently practiced', () => {
  const stats = {
    mastered: { correct: 3, attempts: 4, lastAnswered: 1 },
    neverMissed: { correct: 1, attempts: 1, lastAnswered: 2 },
    oldestTie: { correct: 1, attempts: 3, lastAnswered: 4 },
    newestTie: { correct: 2, attempts: 6, lastAnswered: 6 },
    lowest: { correct: 0, attempts: 2, lastAnswered: 9 }
  };
  assert.deepEqual(reviewOrder(stats), ['lowest', 'oldestTie', 'newestTie']);
});

test('every question is recorded once and duplicate labels have separate histories', () => {
  const { store } = memoryStore();
  const first = { id: firstId, correct: false, label: 'Femoral (anterior view)' };
  const second = { id: otherId, correct: true, label: 'Femoral (posterior view)' };
  const answered = { ...initial, answered: true, answers: [{ correct: false }] };
  assert.equal(store.enabled(), true);
  assert.equal(store.save(quiz, initial, { start: true }), true);
  store.save(quiz, answered, { outcome: first });
  store.save(quiz, { ...answered, answers: [{ correct: true }] }, { outcome: { ...first, correct: true } });
  assert.deepEqual(store.get(quiz).session.answers, answered.answers);
  assert.equal(store.get(quiz).stats[firstId].attempts, 1);
  const advanced = { ...answered, index: 1, answered: false };
  store.save(quiz, advanced);
  store.save(quiz, { ...advanced, answered: true }, { outcome: second });
  assert.equal(store.get(quiz).stats[otherId].correct, 1);
  assert.deepEqual(reviewOrder(store.get(quiz).stats), [firstId]);
  store.clearSession(quiz, initial.runId);
  assert.equal(store.get(quiz).session, null);
  assert.equal(store.get(quiz).stats[firstId].attempts, 1);
});

test('stale sessions cannot overwrite a newer run, and clear preserves settings', () => {
  const { storage, store } = memoryStore();
  store.setEnabled(true);
  store.save(quiz, initial, { start: true });
  const current = { ...initial, runId: 'new' };
  store.save(quiz, current, { start: true });
  assert.equal(store.save(quiz, { ...initial, index: 1 }), false);
  store.clearSession(quiz, initial.runId);
  assert.equal(store.get(quiz).session.runId, 'new');
  const legacy = legacySessions['skeletal-system-quiz'];
  storage.setItem(legacy.preferences, JSON.stringify({ remember: true, ghost: false }));
  storage.setItem(legacy.session, JSON.stringify({ schema: 1 }));
  assert.ok(store.getLegacySession('skeletal-system-quiz'));
  store.clearAll();
  assert.equal(store.getLegacySession('skeletal-system-quiz'), null);
  assert.equal(store.get(quiz).session, null);
  assert.equal(store.enabled(), true);
  assert.ok(storage.getItem(legacy.preferences));
});

test('explicit opt-out stops writes and hides legacy sessions until saving is enabled again', () => {
  const { storage, store } = memoryStore();
  const model = 'muscular-system-3d-quiz';
  const legacy = legacySessions[model];
  storage.setItem(legacy.session, JSON.stringify({ schema: 1 }));
  assert.ok(store.getLegacySession(model));

  store.save(quiz, initial, { start: true });
  store.setEnabled(false);
  const reopened = createStudyStore(() => storage);
  assert.equal(reopened.enabled(), false);
  assert.equal(reopened.getLegacySession(model), null);
  assert.equal(reopened.save(quiz, { ...initial, index: 1 }), false);
  assert.equal(reopened.get(quiz).session.index, 0);
  assert.ok(storage.getItem(legacy.session));

  reopened.setEnabled(true);
  assert.ok(reopened.getLegacySession(model));
  reopened.save(model, initial, { start: true });
  assert.equal(reopened.get(model).session.runId, initial.runId);
  assert.equal(storage.getItem(legacy.session), null);
});

test('diagram restore keeps the deck and answer choices and rejects old target IDs', () => {
  const byId = new Map(initial.deck.map(id => [id, { answer: 'Femoral' }]));
  const stored = { ...initial, mode: 'mc', choices: ['Femoral', 'Nasal', 'Sternal', 'Gluteal'], answers: [] };
  const validateChoices = (question, choices) => choices[0] === question.answer;
  assert.deepEqual(restoreDiagramSession(stored, byId, validateChoices), stored);
  assert.equal(restoreDiagramSession({ ...stored, deck: ['elsewhere'] }, byId, validateChoices), null);
  assert.equal(restoreDiagramSession({ ...stored, answered: true }, byId, validateChoices), null);
});

test('recently opened quiz is available without a saved attempt and respects opt-out and clearing', () => {
  const { store, storage } = memoryStore();
  assert.equal(store.recentQuiz(), null);
  assert.equal(store.recordQuizOpen(quiz), true);
  assert.equal(store.get(quiz).session, null);
  assert.equal(createStudyStore(() => storage).recentQuiz(), quiz);
  store.setEnabled(false);
  assert.equal(store.recordQuizOpen('skeletal-system-quiz'), false);
  assert.equal(store.recentQuiz(), null);
  store.setEnabled(true);
  assert.equal(store.recentQuiz(), quiz);
  store.clearAll();
  assert.equal(store.recentQuiz(), null);
});

test('one-click launch resumes saved work or starts a new multiple-choice round', () => {
  for (const [action, saved, expected] of [
    ['start', true, ['resume']], ['start', false, ['mc']],
    ['resume', true, ['resume']], ['resume', false, []],
    [null, true, []], ['review', true, []]
  ]) {
    const calls = [];
    const launched = launchFromLibrary(action, {
      hasSavedRun: () => saved,
      resume: () => calls.push('resume'),
      start: mode => calls.push(mode)
    });
    assert.deepEqual(calls, expected);
    assert.equal(launched, expected.length > 0);
  }
});

test('unavailable browser storage leaves study saving disabled', () => {
  const store = createStudyStore(() => { throw Error('unavailable'); });
  assert.equal(store.enabled(), false);
  assert.equal(store.setEnabled(true), false);
  assert.equal(store.recordQuizOpen(quiz), false);
  assert.equal(store.recentQuiz(), null);
  assert.equal(store.clearAll(), false);
  assert.deepEqual(store.get(quiz), { session: null, stats: {} });
});

test('review and full saves advance independently and share mastery',()=>{
  const {store}=memoryStore();
  const review={...initial,review:true,runId:'review'};
  const outcome={id:firstId,label:'Femoral',correct:true};
  for(const run of [initial,review]){
    assert.ok(store.save(quiz,run,{start:true}));
    assert.ok(store.save(quiz,{...run,answered:true},{outcome}));
  }
  const data=store.get(quiz);
  assert.deepEqual(data.reviewSession.gained,[firstId]);
  assert.equal(data.stats[firstId].attempts,2);
  store.clearSession(quiz,review.runId,true);
  assert.deepEqual(store.get(quiz).session,data.session);
  assert.equal(store.get(quiz).reviewSession,null);
  store.clearAll();
  assert.equal(store.save(quiz,{...initial,index:1}),false);
  assert.ok(store.save(quiz,{...initial,runId:'fresh'},{start:true}));
});

test('a conflicting answer cannot overwrite the first tab on Next',()=>{
  for(const field of ['answers','records']){
    const {store}=memoryStore();
    store.save(quiz,initial,{start:true});
    const answered={...initial,answered:true,[field]:[{provided:'wrong'}]};
    const outcome={id:firstId,label:'Femoral',correct:false};
    store.save(quiz,answered,{outcome});
    const stale={...answered,[field]:[{provided:'Femoral'}]};
    assert.equal(store.save(quiz,stale,{outcome:{...outcome,correct:true}}),false);
    assert.equal(store.save(quiz,{...stale,index:1,answered:false}),false);
    assert.equal(store.clearSession(quiz,stale.runId,false,stale[field]),false);
    assert.equal(store.get(quiz).stats[firstId].correct,0);
    assert.deepEqual(store.get(quiz).session[field],answered[field]);
  }
});
