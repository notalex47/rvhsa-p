import test from 'node:test';
import assert from 'node:assert/strict';
import {activity, recommend, summarize} from './course.mjs';

const item = (time,session=null,missed=0)=>({time,session,missed,total:2,learned:0});
const unit = (...items)=>({...summarize(items),items});

test('new and returning students get different practice actions',()=>{
  assert.equal(recommend([unit(item(0))]).action,'Start learning');
  const latest=item(9,{index:1});
  assert.equal(recommend([unit(item(2,{})),unit(latest)]).quiz,latest);
  const fresh=item(0);
  assert.equal(recommend([unit(item(5,null,1),fresh)]).quiz,fresh);
});

test('review, advance and revisit follow the unit sequence',()=>{
  const second=unit(item(0));
  assert.equal(recommend([unit(item(2,null,1)),second]).action,'Review missed');
  assert.equal(recommend([unit(item(3)),second]).unit,second);
  assert.equal(recommend([unit(item(3))]).action,'Revisit unit');
});

test('mastery weights individual targets across units',()=>{
  assert.deepEqual(summarize([unit({...item(1),learned:2}),unit({...item(1),total:8})]),
    {total:10,practiced:0,learned:2,missed:0,percent:20});
});

test('disabled saving ignores saved data and legacy runs',()=>{
  assert.equal(activity({total:1},{enabled:()=>false}).status,'Not started');
});

test('unfinished attempts take priority over review status',()=>{
  const data={stats:{x:{attempts:1,correct:0,lastAnswered:12}}};
  const store={enabled:()=>true,get:()=>data,getLegacySession:()=>null};
  assert.equal(activity({total:1},store).status,'Needs review');
  data.session={mode:'mc',index:0,deck:['x'],updatedAt:13};
  assert.equal(activity({total:1},store).status,'In progress');
  delete data.session;
  Object.assign(data.stats.x,{attempts:2,correct:2});
  assert.equal(activity({total:1},store).status,'Mastered');
});

test('prioritize an unfinished review over a more recent completed quiz',()=>{
  const review=item(2,{review:true});
  assert.equal(recommend([unit(review,item(3))]).action,'Resume review');
});
