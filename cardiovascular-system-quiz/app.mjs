import { initDiagramQuiz } from '../assets/diagram-quiz/app.mjs?v=2.1.0-settings';
import { QUIZZES } from './data.mjs?v=2.1.0';

initDiagramQuiz({
  ...QUIZZES[document.body.dataset.quiz],
  minDiagramWidth: 0
}, {
  excellent: 'Excellent cardiovascular system recall.',
  practice: 'Try the missed structures again to strengthen your cardiovascular system recall.'
});
