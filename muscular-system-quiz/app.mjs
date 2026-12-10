import { QUIZZES } from './core.mjs?v=1.4.1-pointers';
import { initDiagramQuiz } from '../assets/diagram-quiz/app.mjs';

initDiagramQuiz(QUIZZES[document.body.dataset.quiz], {
  excellent: 'Excellent muscular system recall.',
  practice: 'Keep practicing the marked muscle structures and try the missed items again.'
});
