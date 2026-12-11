// Keep the model viewers and their native session format independent of the
// study library. The library adds a run ID and tracks new graded answers.
import { exitStudyAction, newRunId, study, studyAction, studyReviewPool } from './progress.mjs';
import { mountReviewPrompt } from './ui.mjs';

export function connectModelStudy(quizId, menu, questions, onFullQuiz) {
  let runId = null;
  let starting = false;
  let reviewing = studyAction() === 'review';
  const updatePrompt = mountReviewPrompt(menu, () => {
    leaveReview();
    onFullQuiz();
  });

  function reviewPool() {
    return reviewing ? studyReviewPool(quizId, questions) : null;
  }

  function refreshReview() {
    const pool = reviewPool();
    updatePrompt(pool?.length ?? null);
    return pool !== null && pool.length === 0;
  }

  function leaveReview() {
    reviewing = false;
    exitStudyAction();
    refreshReview();
  }

  function start() {
    runId = newRunId();
    starting = true;
  }

  function saved(restore) {
    if (!study.enabled()) return null;
    const session = study.get(quizId).session;
    if (typeof session?.runId !== 'string') return null;
    const restored = restore(session);
    return restored ? { ...restored, runId: session.runId } : null;
  }

  function resume(savedRun) {
    if (savedRun.runId) {
      runId = savedRun.runId;
      starting = false;
    } else {
      start();
    }
    leaveReview();
  }

  function save(session, outcome) {
    if (!study.enabled()) return true;
    const successful = study.save(quizId, { ...session, runId }, { start: starting, outcome });
    if (successful) starting = false;
    return successful;
  }

  function clear(discard = false) {
    if (discard || runId) return study.clearSession(quizId, discard ? undefined : runId);
    return true;
  }

  return { reviewPool, refreshReview, leaveReview, start, saved, resume, save, clear };
}
