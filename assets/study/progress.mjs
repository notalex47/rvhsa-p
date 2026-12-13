// Store each quiz separately so activity in one quiz cannot overwrite another.
const PREFIX = 'rvhs-study-v1:';
export const preferenceKey = PREFIX + 'enabled';
const recentQuizKey = PREFIX + 'recent-quiz';

export const legacySessions = {
  'skeletal-system-quiz': { session: 'rvhs-skeletal-session-v1', preferences: 'rvhs-skeletal-preferences-v1' },
  'muscular-system-3d-quiz': { session: 'rvhs-muscular-session-v1', preferences: 'rvhs-muscular-preferences-v1' }
};

export function mastered({ correct, attempts }) {
  return correct >= 2 && correct * 4 >= attempts * 3;
}

export function accuracy({ correct, attempts }) {
  return attempts ? Math.floor(correct * 100 / attempts) : 0;
}

export function reviewOrder(stats) {
  return Object.entries(stats)
    .filter(([, result]) => result.correct < result.attempts && !mastered(result))
    .sort(([idA, a], [idB, b]) =>
      a.correct / a.attempts - b.correct / b.attempts || a.lastAnswered - b.lastAnswered || idA.localeCompare(idB))
    .map(([id]) => id);
}

export function newRunId() {
  return globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
}

export function createStudyStore(getStorage = () => globalThis.localStorage, now = Date.now) {
  function read(key) {
    try { return JSON.parse(getStorage().getItem(key)); }
    catch { return null; }
  }

  function write(key, value) {
    try {
      getStorage().setItem(key, JSON.stringify(value));
      return true;
    } catch { return false; }
  }

  const keyFor = quizId => PREFIX + 'quiz:' + quizId;
  function enabled() {
    try {
      return getStorage().getItem(preferenceKey) !== 'false';
    } catch { return false; }
  }
  const setEnabled = value => write(preferenceKey, value);

  function get(quizId) {
    const data = read(keyFor(quizId));
    if (data?.version !== 1) return { session: null, stats: {} };
    const stats = Object.fromEntries(Object.entries(data.stats ?? {}).filter(([, result]) =>
      Number.isSafeInteger(result?.attempts) && result.attempts > 0 &&
      Number.isSafeInteger(result.correct) && result.correct >= 0 && result.correct <= result.attempts &&
      Number.isFinite(result.lastAnswered) && typeof result.label === 'string'));
    return { session: data.session ?? null, reviewSession: data.reviewSession ?? null, stats };
  }

  function save(quizId, session, { start = false, outcome } = {}) {
    if (!enabled()) return false;
    const data = get(quizId);
    const slot = session.review ? 'reviewSession' : 'session';
    const prior = data[slot];
    if (!start) {
      if (prior?.runId !== session.runId || prior.index > session.index) return false;
      // A second tab may have answered the same question differently.
      const history = prior.answers ?? prior.records ?? [];
      const incoming = session.answers ?? session.records ?? [];
      if (JSON.stringify(history) !== JSON.stringify(incoming.slice(0, history.length))) return false;
      if (prior.index === session.index && prior.answered) return session.answered;
    }
    const newAnswer = prior?.runId === session.runId
      ? prior.index === session.index && !prior.answered
      : start;
    const gained = new Set(!start && Array.isArray(prior.gained) ? prior.gained : []);
    if (outcome && newAnswer && session.answered && session.deck[session.index] === outcome.id) {
      const previous = Object.hasOwn(data.stats, outcome.id) ? data.stats[outcome.id] : null;
      data.stats = {
        ...data.stats,
        [outcome.id]: {
          label: outcome.label,
          attempts: (previous?.attempts ?? 0) + 1,
          correct: (previous?.correct ?? 0) + Number(outcome.correct),
          lastAnswered: now()
        }
      };
      if (mastered(data.stats[outcome.id]) && (!previous || !mastered(previous))) gained.add(outcome.id);
    }
    const saved = write(keyFor(quizId), { version: 1, ...data,
      [slot]: { ...session, ...(gained.size ? {gained:[...gained]} : {}), updatedAt: now() } });
    if (saved && start && !session.review) removeLegacySession(quizId);
    return saved;
  }

  function removeLegacySession(quizId) {
    const legacy = legacySessions[quizId];
    if (!legacy) return true;
    try {
      getStorage().removeItem(legacy.session);
      return true;
    } catch { return false; }
  }

  function clearSession(quizId, runId, review = false, completed) {
    const slot = review ? "reviewSession" : "session";
    const data = get(quizId);
    const saved = data[slot];
    if (runId && saved?.runId !== runId) return !completed;
    if (completed && JSON.stringify(saved.answers ?? saved.records) !== JSON.stringify(completed)) return false;
    if (data[slot] && !write(keyFor(quizId), { version: 1, ...data, [slot]: null })) return false;
    return review || removeLegacySession(quizId);
  }

  function getLegacySession(quizId) {
    const keys = legacySessions[quizId];
    if (!enabled() || !keys || read(keys.preferences)?.remember === false) return null;
    const session = read(keys.session);
    return session?.schema === 1 ? session : null;
  }

  function recentQuiz() {
    if (!enabled()) return null;
    const quizId = read(recentQuizKey);
    return typeof quizId === 'string' ? quizId : null;
  }

  function recordQuizOpen(quizId) {
    return enabled() && write(recentQuizKey, quizId);
  }

  function clearAll() {
    try {
      const storage = getStorage();
      const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i));
      const legacyKeys = Object.values(legacySessions).map(entry => entry.session);
      for (const key of keys) {
        if (key === recentQuizKey || key?.startsWith(PREFIX + 'quiz:') || legacyKeys.includes(key)) storage.removeItem(key);
      }
      return true;
    } catch { return false; }
  }

  return { enabled, setEnabled, get, save, clearSession, clearAll, getLegacySession, recentQuiz, recordQuizOpen };
}

export const study = createStudyStore();

export function studyAction() {
  return new URLSearchParams(location.search).get('study');
}

export function trackQuizOpen(quizId) {
  study.recordQuizOpen(quizId);
  window.addEventListener('pageshow', event => {
    if (event.persisted) study.recordQuizOpen(quizId);
  });
}

export function launchFromLibrary(action, { hasSavedRun, resume, start }) {
  if (action !== 'start' && action !== 'resume') return false;
  if (hasSavedRun()) resume();
  else if (action === 'start') start('mc');
  else return false;
  return true;
}

export function exitStudyAction() {
  const url = new URL(location.href);
  url.searchParams.delete('study');
  history.replaceState(history.state, '', url);
}

export function studyReviewPool(quizId, questions) {
  if (!study.enabled()) return [];
  const byId = new Map(questions.map(question => [question.id, question]));
  return reviewOrder(study.get(quizId).stats).map(id => byId.get(id)).filter(Boolean);
}
