import test from 'node:test';
import assert from 'node:assert/strict';
import { accessSync } from 'node:fs';
import { QUESTIONS, SECTIONS } from './data.mjs';
import { getFigure } from './figures.mjs';

test('the final review has 72 distinct questions and four choices per question', () => {
  assert.deepEqual(SECTIONS.map(section => section.questions.length), [10, 11, 12, 12, 11, 16]);
  assert.equal(QUESTIONS.length, 72);
  assert.equal(new Set(QUESTIONS.map(question => question.id)).size, QUESTIONS.length);
  for (const { id, label, answer, choices, blurb } of QUESTIONS) {
    assert.ok(label.trim() && blurb.trim(), id);
    assert.equal(choices.length, 4, id);
    assert.equal(new Set(choices.map(choice => choice.trim().toLowerCase())).size, 4, id);
    assert.equal(choices.filter(choice => choice === answer).length, 1, id);
  }
});

test('all twelve visual questions use local figures with in-bounds markers and descriptive cues', () => {
  const totals = { digestive: 0, heart: 0, ekg: 0 };
  for (const { id, figure } of QUESTIONS.filter(question => question.figure)) {
    totals[figure[0]]++;
    const { src, alt, width, height, point, pointerFrom, marker } = getFigure(figure);
    accessSync(new URL(src, import.meta.url));
    assert.ok(alt.includes(figure[2]) && figure[2].trim(), id);
    assert.ok(marker || pointerFrom, id);
    for (const [x, y] of [point, pointerFrom].filter(Boolean)) {
      assert.ok(x >= 0 && x < width && y >= 0 && y < height, id);
    }
  }
  assert.deepEqual(totals, { digestive: 5, heart: 4, ekg: 3 });
});
