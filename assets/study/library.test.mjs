import assert from 'node:assert/strict';
import test from 'node:test';
import { launchLabel, matchesQuiz } from './library.mjs';
import { gradeAnswer, pointerPaths } from '../diagram-quiz/core.mjs';
import { restoreDiagramSession } from '../diagram-quiz/session.mjs';

test('unit numbers match the unit, ignoring question counts and quiz numbers', () => {
  const quiz = {unit:'3', terms:'unit 3 quiz 1 skeletal 42 structures tibia'};
  for (const query of ['Unit 1', 'unit 4', 'unit 3 heart']) assert.equal(matchesQuiz(quiz,query),false);
  for (const query of ['Unit 03', 'unit 3 tibia', 'tibia', 'skeletal']) assert.ok(matchesQuiz(quiz,query));
});

test('both quiz types show Resume only for a usable position and mode', () => {
  for (const mode of ['mc','free']) {
    const saved = {deck:['a','b'],index:1,mode};
    assert.equal(launchLabel(saved),'Resume');
    assert.equal(launchLabel({...saved,index:2}),'Start quiz');
  }
  assert.equal(launchLabel(null),'Start quiz');
});

test('skipping counts as a miss and survives a session restore', () => {
  const target = {answer:'heart', aliases:['cor']};
  for (const mode of ['mc','free']) {
    const record = gradeAnswer(target,mode,'',true);
    assert.equal(record.correct,false);
    const run = {runId:'test',deck:['a'],mode,answers:[record],index:0,answered:true,choices:[]};
    assert.equal(restoreDiagramSession(run,new Map([['a',target]]),()=>true).answers[0].skipped,true);
    assert.ok(gradeAnswer(target,mode,mode==='mc'?'heart':'Cor').correct);
  }
});

test('changing the displayed arrow size keeps the exact tip', () => {
  for (const scale of [0.5,1,4]) {
    const paths = pointerPaths({point:[30,20],pointerFrom:[0,0]},scale);
    assert.match(paths.head,/ L 30 20 L /);
    assert.match(paths.stem,/ L 30 20$/);
  }
});

test('single-letter structures match as phrases',()=>{
  const quiz={unit:'4',terms:'sarcomere i band a band z line'};
  assert.ok(matchesQuiz(quiz,'Unit 04 Z-line'));
  assert.equal(matchesQuiz(quiz,'M line'),false);
  assert.equal(matchesQuiz({terms:'cardiac conduction bachmann band'},'A band'),false);
});
