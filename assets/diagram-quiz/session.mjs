export function restoreDiagramSession(session, byId, validateChoices) {
  if (!session || typeof session.runId !== 'string' || !['mc', 'free'].includes(session.mode)) return null;
  const { deck, index, answers, answered, choices } = session;
  if (!Array.isArray(deck) || !deck.length || new Set(deck).size !== deck.length ||
      deck.some(id => !byId.has(id)) || !Number.isInteger(index) || index < 0 || index >= deck.length ||
      typeof answered !== 'boolean' || !Array.isArray(answers) || answers.length !== index + Number(answered) ||
      answers.some(answer => typeof answer?.correct !== 'boolean' || typeof answer.provided !== 'string') ||
      !Array.isArray(choices)) return null;
  if (session.mode === 'mc' ? !validateChoices(byId.get(deck[index]), choices) : choices.length !== 0) return null;
  return session;
}
