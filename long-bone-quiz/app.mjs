import { initDiagramQuiz } from '../assets/diagram-quiz/app.mjs?v=3.2.0';
import { IMAGE_WIDTH, IMAGE_HEIGHT, QUESTIONS } from './core.mjs?v=3.2.0';

initDiagramQuiz({ width: IMAGE_WIDTH, height: IMAGE_HEIGHT, questions: QUESTIONS, minDiagramWidth: 0 });
