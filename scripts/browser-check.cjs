// Run against a local static server with Playwright available to Node.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const baseURL = process.env.SITE_URL || 'http://127.0.0.1:3100/';

async function completeQuiz({path, mode}) {
  const [folder, variant] = path.split('/');
  const model = !!document.querySelector('#viewer');
  const data = await import('/' + folder + (model || folder === 'long-bone-quiz' ? '/core.mjs' : '/data.mjs'));
  const questions = variant ? data.QUIZZES[variant].questions : data.QUIZ?.questions ?? data.QUESTIONS;
  const read = () => JSON.parse(localStorage.getItem('rvhs-study-v1:quiz:' + path.slice(0,-1)));
  const get = id => document.getElementById(id);
  get(mode + 'ModeButton').click();
  for (let i=0; i<questions.length; i++) {
    const {deck,index} = read().session;
    if (index !== i) throw Error('Wrong question on ' + path);
    const {answer} = questions.find(q=>q.id === deck[i]);
    if (mode === 'mc') {
      const buttons = [...document.querySelectorAll('#choices button, #mcAnswers button')];
      if (buttons.length !== 4) throw Error('Missing choices');
      buttons.find(b=>(b.dataset.answer ?? b.dataset.choice) === answer).click();
    } else {
      get('freeAnswer').value = answer;
      get('submitButton').click();
    }
    if (!get('feedback').classList.contains('correct')) throw Error(path + answer);
    get('nextButton').click();
  }
  if (read().session || get('rawScore').innerText !== questions.length + ' of ' + questions.length + ' correct')
    throw Error('Incorrect results on ' + path);
  get(model ? 'menuButton' : 'resultsModeButton').click();
  return questions.length;
}

async function recovery(browser) {
  const context = await browser.newContext({baseURL,viewport:{width:375,height:667},hasTouch:true,isMobile:true});
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const quiz='limbic-system-quiz/';
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('rvhs-study-v1:quiz:limbic-system-quiz')));
  // Simulate a returning browser with the previous dashboard files cached.
  await page.route('**/study/home.mjs?v=3.2.0', route=>route.abort());
  await page.route('**/study/course.mjs', route=>route.abort());
  await page.goto('#progress');
  const counts = () => page.locator('#dashboard .meter small').allTextContents();
  const empty = [245,49,19,54,77,20,26].map(n=>'0/'+n+' practiced · 0 mastered');
  assert.deepEqual(await counts(),empty);
  await page.goto(quiz+'?study=start');
  const other=await context.newPage();
  await other.goto(quiz+'?study=start');
  await page.click('#skipButton');
  const full=(await saved()).session;
  await other.keyboard.press('1');
  await other.waitForSelector('#saveWarning');
  assert.deepEqual((await saved()).session,full);
  await other.close();
  await page.goto('#progress');
  const partial = [...empty];
  partial[0] = '1/245 practiced · 0 mastered';
  partial[2] = '1/19 practiced · 0 mastered';
  assert.deepEqual(await counts(),partial);
  await page.goto('#review');
  await page.click('.study-review-group summary');
  await page.click('.study-review-group a');
  await page.waitForSelector('.study-review-prompt:visible');
  assert.equal(await page.isVisible('#menuScreen > .muted'),false);
  await page.click('#freeModeButton');
  assert.match(await page.innerText('#questionCount'),/1 OF 1/i);
  assert.deepEqual((await saved()).session,full);
  await page.click('#skipButton');
  const review=(await saved()).reviewSession;
  await page.click('.all-quizzes-link');
  await page.waitForSelector('.study-review-group[open]');
  await page.goto('#unit-2');
  const lesson = page.locator('.lesson').filter({hasText:'Limbic System'});
  assert.match(await lesson.innerText(),/1 question · Diagram/);
  await lesson.locator('.go').click();
  await page.waitForSelector('#nextButton:enabled');
  assert.equal((await saved()).reviewSession.runId,review.runId);
  await page.click('#nextButton');
  assert.deepEqual((await saved()).session,full);
  assert.equal((await saved()).reviewSession,null);
  await page.goto(quiz+'?study=start');
  await page.waitForSelector('#nextButton:enabled');
  await page.click('.settings-trigger');
  page.once('dialog',d=>d.accept());
  await page.click('#clearStudyProgress');
  await page.waitForSelector('#mcModeButton:visible');
  assert.equal(await saved(),null);
  await page.click('#mcModeButton');
  await page.click('#skipButton');
  assert.equal((await saved()).session.answers.length,1);
  await page.route(/\.png($|\?)/,route=>route.abort());
  await page.goto('anatomy-regions-quiz/?study=start');
  await page.waitForSelector('.answer-panel[inert]');
  await page.keyboard.press('1');
  assert.equal(await page.isEnabled('#nextButton'),false);
  await page.route(/\.bin($|\?)/,route=>route.abort());
  await page.goto('skeletal-system-quiz/?study=start');
  await page.waitForSelector('#menuScreen[inert]');
  assert.ok(await page.isVisible('.study-saved[role=alert]'));
  await context.close();
  console.log('Recovery checks passed');
}

async function check(browser) {
  const context = await browser.newContext({baseURL, viewport:{width:1024,height:600}});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('#unit-4');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  assert.equal(new URL(page.url()).hash, '#unit-4');
  const paths = await page.locator('.quiz-card .choose').evaluateAll(links=>links.map(l=>l.getAttribute('href')));
  await page.fill('#quizSearch','A band');
  await page.waitForSelector('.quiz-card:visible');
  assert.deepEqual(await page.locator('.quiz-card:visible h3').allTextContents(), ['Sarcomere and Filaments']);
  let count = 0;
  for (const path of paths) {
    await page.goto(path);
    await page.waitForSelector('#mcModeButton:enabled');
    for (const mode of ['mc','free']) count += await page.evaluate(completeQuiz,{path,mode});
    console.log(path,count);
  }
  assert.equal(count,490);
  await page.goto('#progress');
  assert.match(await page.innerText('#dashboard'),/245\/245 practiced · 245 mastered/);
  await page.evaluate(()=>localStorage.clear());
  for (const path of ['skeletal-system-quiz/','muscular-system-3d-quiz/']) {
      await page.goto(path);
      await page.waitForSelector('#mcModeButton:enabled');
      await page.evaluate(()=>document.getElementById('mcModeButton').click());
      await page.evaluate(()=>{
        document.getElementById('skipButton').click();
        document.getElementById('changeMode').click();
      });
      const key='rvhs-study-v1:quiz:'+path.slice(0,-1);
      const read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      const full=(await read()).session;
      await page.goto(path+'?study=review');
      await page.waitForSelector('#freeModeButton:enabled');
      assert.equal(await page.isVisible('#regionSelect'),false);
      await page.evaluate(()=>document.getElementById('freeModeButton').click());
      assert.equal((await read()).reviewSession.deck.length,1);
      assert.deepEqual((await read()).session,full);
      await page.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
      await page.waitForSelector('#quizScreen[inert]');
      await page.keyboard.press('1');
      assert.equal(await page.isEnabled('#nextButton'),false);
  }
  assert.deepEqual(errors,[]);
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',args:['--enable-unsafe-swiftshader']});
  try { await recovery(browser); await check(browser); } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
