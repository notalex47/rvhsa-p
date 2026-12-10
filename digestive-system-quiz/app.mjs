import { initDiagramQuiz } from '../assets/diagram-quiz/app.mjs?v=1.5.1';
import { QUIZ } from './data.mjs';

initDiagramQuiz(QUIZ, {
  excellent: 'Excellent digestive system recall.',
  practice: 'Try the missed structures again to strengthen your digestive system recall.'
});
