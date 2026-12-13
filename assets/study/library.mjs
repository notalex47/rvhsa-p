export const normalize = value => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim();

export function matchesQuiz({unit, terms}, query) {
  const text = normalize(query);
  const requested = text.match(/\bunit 0*(\d+)\b/);
  if (requested && Number(requested[1]) !== Number(unit)) return false;
  const phrase = text.replace(requested?.[0] ?? '', '').trim();
  if (/^[a-z] /.test(phrase)) return (' ' + terms + ' ').includes(' ' + phrase + ' ');
  return phrase.split(/ +/).every(word => terms.includes(word));
}

export function launchLabel(session) {
  return Array.isArray(session?.deck) && Number.isInteger(session.index) &&
    session.index >= 0 && session.index < session.deck.length && ['free','mc'].includes(session.mode)
    ? 'Resume' : 'Start quiz';
}
