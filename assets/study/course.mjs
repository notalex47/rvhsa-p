import { mastered, reviewOrder } from './progress.mjs?v=3.2.0';
import { launchLabel } from './library.mjs?v=3.2.0';

export const syllabus = [
  ['Foundations','Learn the language of anatomy. Identify body regions and explore the major cavities.','#58c7bb'],
  ['Nervous System','Locate brain structures and explore how they support memory, movement and emotion.','#b29be8'],
  ['Skeletal System','Explore the skeleton in 3D and look inside a long bone.','#deb982'],
  ['Muscular System','Trace a muscle down to its filaments, then identify major muscles in 3D.','#f29882'],
  ['Cardiovascular System','Follow blood through the heart and trace its electrical signals.','#ed7992'],
  ['Digestive System','Follow the digestive tract and identify the organs along the way.','#f2b653']
];

export function summarize(items) {
  const sum = field => items.reduce((n,item) => n + (item[field] ?? 0),0);
  const total = sum('total'), learned = sum('learned');
  return {total, learned, practiced:sum('practiced'), missed:sum('missed'), percent:total ? Math.floor(100*learned/total) : 0};
}

export function activity(quiz, store) {
  const data = store.enabled() ? store.get(quiz.id) : {stats:{}};
  const saved = data.session ?? (store.enabled() && store.getLegacySession(quiz.id));
  const session = [saved, data.reviewSession].filter(s=>launchLabel(s)==='Resume')
    .sort((a,b)=>(b.updatedAt ?? 0)-(a.updatedAt ?? 0))[0] ?? null;
  const stats = Object.values(data.stats);
  const learned = stats.filter(mastered).length;
  const misses = reviewOrder(data.stats).map(id=>data.stats[id]);
  const status = session ? 'In progress' : misses.length ? 'Needs review' :
    learned === quiz.total ? 'Mastered' : stats.length ? 'Practiced' : 'Not started';
  const time = Math.max(session ? (Number.isFinite(session.updatedAt) ? session.updatedAt : 1) : 0,...stats.map(s=>s.lastAnswered));
  return {...quiz,session,practiced:stats.length,learned,misses,missed:misses.length,status,time};
}

export function recommend(units) {
  const latest = units.flatMap(u=>u.items).sort((a,b)=>Number(!!b.session)-Number(!!a.session) || b.time-a.time)[0];
  if (!latest.time) return {unit:units[0],quiz:units[0].items[0],action:'Start learning'};
  const unit = units.find(u=>u.items.includes(latest));
  if (latest.session) return {unit,quiz:latest,action:latest.session.review?'Resume review':'Resume quiz'};
  const next = unit.items.find(q=>!q.time);
  if (next) return {unit,quiz:next,action:'Start next quiz'};
  if (unit.missed) return {unit,action:'Review missed'};
  const following = units[units.indexOf(unit)+1];
  if (following) return {unit:following,action:following.id === 'final-review' ? 'Explore Final Review' : 'Explore next unit'};
  const review = units.find(u=>u.missed);
  if (review) return {unit:review,action:'Review missed'};
  const revisit = units.reduce((a,b)=>a.percent<=b.percent?a:b);
  return {unit:revisit,action:revisit.id === 'final-review' ? 'Revisit Final Review' : 'Revisit unit'};
}
