// Keep the model viewers and their native session format independent of the
// study library. The library adds a run ID and tracks new graded answers.
import { exitStudyAction, newRunId, study, studyAction, studyReviewPool, trackQuizOpen } from './progress.mjs?v=2.1.0-recent';
import { mountReviewPrompt } from './ui.mjs?v=2.1.0-recent';

export function connectModelStudy(quizId, menu, questions, onFullQuiz) {
  trackQuizOpen(quizId);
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
    const restored = typeof session?.runId === 'string' ? restore(session) : null;
    return restored ? { ...restored, runId: session.runId } : restore(study.getLegacySession(quizId));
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
    if (discard || (study.enabled() && runId)) return study.clearSession(quizId, discard ? undefined : runId);
    return true;
  }

  function sync(session) {
    const existing = study.get(quizId).session;
    if ((existing && existing.runId !== runId) || (!existing && study.getLegacySession(quizId))) return true;
    if (!existing) starting = true;
    return save(session);
  }

  return { reviewPool, refreshReview, leaveReview, start, saved, resume, save, clear, sync };
}
