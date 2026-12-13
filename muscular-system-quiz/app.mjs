import { QUIZZES } from './data.mjs?v=3.2.0';
import { initDiagramQuiz } from '../assets/diagram-quiz/app.mjs?v=3.2.0';

initDiagramQuiz(QUIZZES[document.body.dataset.quiz], {
  excellent: 'Excellent muscular system recall.',
  practice: 'Keep practicing the marked muscle structures and try the missed items again.'
});
