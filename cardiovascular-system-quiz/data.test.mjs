import assert from 'node:assert/strict';
import test from 'node:test';
import { acceptsAnswer, choicesFor } from '../assets/diagram-quiz/core.mjs';
import { QUIZZES } from './data.mjs';

test('heart anatomy displays Bicuspid valve and grades either name as correct', () => {
  const { questions } = QUIZZES['heart-anatomy'];
  const question = questions.find(item => item.answer === 'Bicuspid valve');

  for (const answer of ['Bicuspid valve', 'mitral valve', 'mitrial valve', ' The Mitral-Valve! ']) {
    assert.ok(acceptsAnswer(question, answer), answer);
  }
  for (const answer of ['valve', 'tricuspid valve', 'aortic valve', 'bicuspid aortic valve']) {
    assert.equal(acceptsAnswer(question, answer), false, answer);
  }
  const choices = choicesFor(question, questions);
  assert.equal(new Set(choices).size, 4);
  assert.deepEqual(choices.filter(choice => acceptsAnswer(question, choice)), ['Bicuspid valve']);
});
