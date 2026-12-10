import { initDiagramQuiz } from '../assets/diagram-quiz/app.mjs';
import { QUIZZES } from './data.mjs';

initDiagramQuiz({
  ...QUIZZES[document.body.dataset.quiz],
  minDiagramWidth: 0
}, {
  excellent: 'Excellent cardiovascular system recall.',
  practice: 'Try the missed structures again to strengthen your cardiovascular system recall.'
});
