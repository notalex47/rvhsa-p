import { QUIZ as digestive } from '../digestive-system-quiz/data.mjs';
import { QUIZZES } from '../cardiovascular-system-quiz/data.mjs';

const figures = {
  digestive: {
    src: '../digestive-system-quiz/images/digestive-anatomy.webp',
    name: 'Digestive system diagram',
    ...digestive
  },
  heart: {
    src: '../cardiovascular-system-quiz/images/heart-anatomy.webp',
    name: 'Heart anatomy diagram',
    ...QUIZZES['heart-anatomy']
  },
  ekg: {
    src: 'ekg.svg',
    name: 'Single-heartbeat EKG tracing',
    width: 640,
    height: 250,
    questions: [
      { id: 'p', point: [127, 134], pointerFrom: [80, 73] },
      { id: 'qrs', point: [256, 56], pointerFrom: [339, 30] },
      { id: 't', point: [407, 117], pointerFrom: [475, 60] }
    ]
  }
};

export function getFigure([kind, id, cue]) {
  const { src, name, width, height, questions } = figures[kind];
  const { point, pointerFrom, marker } = questions.find(question => question.id === id);
  return { src, alt: name + '. ' + cue, width, height, point, pointerFrom, marker };
}
