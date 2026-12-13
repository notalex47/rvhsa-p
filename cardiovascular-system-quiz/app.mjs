import { initDiagramQuiz } from '../assets/diagram-quiz/app.mjs?v=3.2.0';
import { QUIZZES } from './data.mjs?v=3.2.0';

initDiagramQuiz({
  ...QUIZZES[document.body.dataset.quiz],
  minDiagramWidth: 0
}, {
  excellent: 'Excellent cardiovascular system recall.',
  practice: 'Try the missed structures again to strengthen your cardiovascular system recall.'
});
