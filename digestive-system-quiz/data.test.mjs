import assert from 'node:assert/strict';
import test from 'node:test';
import { acceptsAnswer, choicesFor } from '../assets/diagram-quiz/core.mjs';
import { QUIZ } from './data.mjs';

const { questions, getQuestionPrompt } = QUIZ;
const find = name => questions.find(question => question.answer === name);

test('whole-intestine questions highlight an organ and require its full identity', () => {
  const wholeOrgans = questions.filter(question => question.marker);
  assert.deepEqual(wholeOrgans.map(question => question.answer), ['Small intestine', 'Large intestine']);
  assert.notEqual(wholeOrgans[0].marker, wholeOrgans[1].marker);
  for (const question of wholeOrgans) {
    assert.equal(question.pointerFrom, null);
    assert.match(getQuestionPrompt(question).title, /whole organ/i);
    assert.match(getQuestionPrompt(question).instruction, /entire intestine/i);
    assert.equal(acceptsAnswer(question, 'intestine'), false);
    const choices = choicesFor(question, questions);
    assert.equal(new Set(choices).size, 4);
    assert.ok(choices.every(answer => find(answer).group === question.group));
  }
  assert.ok(acceptsAnswer(find('Small intestine'), 'small bowel'));
  assert.ok(acceptsAnswer(find('Large intestine'), 'large bowel'));
  assert.equal(acceptsAnswer(find('Small intestine'), 'duodenum'), false);
  assert.equal(acceptsAnswer(find('Large intestine'), 'colon'), false);
});

test('intestinal parts use pointers and reject whole-intestine answers', () => {
  const parts = questions.filter(question => question.category === 'INTESTINAL PART');
  assert.equal(parts.length, 12);
  for (const question of parts) {
    assert.equal(question.marker, undefined);
    assert.ok(question.pointerFrom);
    assert.match(getQuestionPrompt(question).title, /which part/i);
    assert.match(getQuestionPrompt(question).instruction, /only the specific part/i);
    assert.ok(acceptsAnswer(question, question.answer));
    assert.equal(acceptsAnswer(question, 'small intestine'), false);
    assert.equal(acceptsAnswer(question, 'large intestine'), false);
  }
  assert.equal(questions.length, 26);
  assert.equal(new Set(questions.map(question => question.answer)).size, 26);
});
