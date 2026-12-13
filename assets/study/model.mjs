// Keep the model viewers and their native session format independent of the
// study library. The library adds a run ID and tracks new graded answers.
import { exitStudyAction, newRunId, study, studyAction, studyReviewPool, trackQuizOpen } from './progress.mjs?v=3.2.0';
import { mountReviewPrompt } from './ui.mjs?v=3.2.0';

export function connectModelStudy(quizId, menu, questions, onFullQuiz) {
  trackQuizOpen(quizId);
  let runId = null;
  let starting = false;
  let review = false;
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

  function start(isReview = false) {
    review = isReview;
    runId = newRunId();
    starting = true;
  }

  function saved(restore, isReview = false) {
    if (!study.enabled()) return null;
    const session = study.get(quizId)[isReview ? 'reviewSession' : 'session'];
    const restored = typeof session?.runId === 'string' ? restore(session) : null;
    return restored ? { ...restored, review: isReview, runId: session.runId } : isReview ? null : restore(study.getLegacySession(quizId));
  }

  function resume(savedRun) {
    if (savedRun.runId) {
      review = savedRun.review;
      runId = savedRun.runId;
      starting = false;
    } else {
      start();
    }
    leaveReview();
  }

  function save(session, outcome) {
    if (!study.enabled()) return true;
    const successful = study.save(quizId, { ...session, runId, review }, { start: starting, outcome });
    if (successful) starting = false;
    return successful;
  }

  function clear(discard = false) {
    if (discard || (study.enabled() && runId)) return study.clearSession(quizId, discard ? undefined : runId, !discard && review);
    return true;
  }

  function sync(session) {
    const existing = study.get(quizId)[review ? 'reviewSession' : 'session'];
    if ((existing && existing.runId !== runId) || (!review && !existing && study.getLegacySession(quizId))) return true;
    if (!existing) starting = true;
    return save(session);
  }

  return { get review() { return review; }, get runId() { return runId; }, reviewPool, refreshReview, leaveReview, start, saved, resume, save, clear, sync };
}
