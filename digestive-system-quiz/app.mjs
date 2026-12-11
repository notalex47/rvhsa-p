import { initDiagramQuiz } from '../assets/diagram-quiz/app.mjs?v=2.1.0-settings';
import { QUIZ } from './data.mjs?v=2.1.0';

initDiagramQuiz(QUIZ, {
  excellent: 'Excellent digestive system recall.',
  practice: 'Try the missed structures again to strengthen your digestive system recall.'
});
