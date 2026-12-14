// Run against a local static server with Playwright available to Node.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const baseURL = process.env.SITE_URL || 'http://127.0.0.1:3100/';
const finalReview = 'final-review-quiz/';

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
      const figure = get('quizFigure');
      if (figure && !figure.hidden) {
        await get('diagramImage').decode();
        await new Promise(requestAnimationFrame);
        if (get('figureImage').hidden || !get('diagramMarker').getBoundingClientRect().width) {
          throw Error('Missing final review diagram for ' + deck[i]);
        }
      }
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
  await page.route('**/study/home.mjs?v=3.2.0-1', route=>route.abort());
  await page.route('**/study/course.mjs?v=3.2.0-1', route=>route.abort());
  await page.goto('#progress');
  const counts = () => page.locator('#dashboard .meter small').allTextContents();
  const empty = [317,49,19,54,77,20,26,72].map(n=>'0/'+n+' practiced · 0 mastered');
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
  partial[0] = '1/317 practiced · 0 mastered';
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

async function checkFinalReview(browser) {
  const context = await browser.newContext({baseURL,viewport:{width:320,height:700},hasTouch:true,isMobile:true});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error=>errors.push(error.message));
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('rvhs-study-v1:quiz:final-review-quiz')));
  await page.goto('#unit-6');
  await page.click('#drawer');
  const finalTab = page.locator('#sidebar a[href="#final-review"]');
  assert.equal(await finalTab.evaluate(link=>link.previousElementSibling.hash),'#unit-6');
  await finalTab.click();
  await page.waitForSelector('#sidebar a[href="#final-review"][aria-current="page"]', {state:'attached'});
  assert.match(await page.innerText('#dashboard'),/Final Review.*72 questions/s);
  await page.click('#dashboard a.go');
  await page.waitForSelector('#mcAnswers button:enabled');
  const full = (await saved()).session;
  const correct = await page.evaluate(async id => {
    const { QUESTIONS } = await import('/final-review-quiz/data.mjs');
    return QUESTIONS.find(question => question.id === id).answer;
  },full.deck[0]);
  await page.keyboard.press(String(full.choices.findIndex(choice=>choice!==correct)+1));
  await page.waitForSelector('#feedback.wrong');
  const answered = (await saved()).session;
  assert.equal(answered.answers.length,1);
  assert.equal(answered.answers[0].correct,false);
  assert.equal(await page.locator('#mcAnswers .correct').getAttribute('data-choice'),correct);

  await page.reload();
  await page.click('#resumeFullButton');
  assert.equal(await page.locator('#questionCount').innerText(),'Question 1 of 72');
  assert.deepEqual(await page.locator('#mcAnswers button').evaluateAll(buttons=>buttons.map(button=>button.dataset.choice)), full.choices);
  assert.equal(await page.isEnabled('#nextButton'),true);
  await page.goto('#review');
  await page.click('.study-review-group summary');
  await page.click('.study-review-group a');
  await page.click('#startReviewButton');
  assert.deepEqual((await saved()).reviewSession.deck,[full.deck[0]]);
  await page.waitForSelector('#mcAnswers button:enabled');
  const correctButton = page.locator('#mcAnswers button').filter({hasText:correct});
  await correctButton.click();
  await page.click('#nextButton');
  assert.equal(await page.innerText('#rawScore'),'1 of 1 correct');
  assert.equal((await saved()).reviewSession,null);
  assert.deepEqual((await saved()).session,answered);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);

  await page.goto('#progress');
  assert.match(await page.innerText('#dashboard'),/1\/72 practiced · 0 mastered/);
  await page.goto('#version-3-3-0');
  await page.waitForSelector('#version-3-3-0:visible');
  assert.match(await page.innerText('#version-3-3-0'),/Final Review/);
  await page.goto('#version-2-1-0');
  await page.waitForSelector('.patch-history[open] #version-2-1-0');
  assert.deepEqual(errors,[]);
  await context.close();
  console.log('Final Review navigation, keyboard, and recovery checks passed');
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
    const modes = path === finalReview ? ['mc'] : ['mc','free'];
    for (const mode of modes) count += await page.evaluate(completeQuiz,{path,mode});
    console.log(path,count);
  }
  assert.equal(count,562);
  await page.goto('#progress');
  assert.match(await page.innerText('#dashboard'),/317\/317 practiced · 245 mastered/);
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
  try { await recovery(browser); await check(browser); await checkFinalReview(browser); } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
