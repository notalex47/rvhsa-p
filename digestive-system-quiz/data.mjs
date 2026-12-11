import { largeIntestineRegion, smallIntestineRegion } from './regions.mjs';

const ORGAN = 'Organs';
const INTESTINAL_PART = 'Intestinal parts';

function question(id, answer, point, pointerFrom, group, aliases, blurb) {
  const category = group === INTESTINAL_PART ? 'INTESTINAL PART' : group.toUpperCase();
  return { id, answer, point, pointerFrom, group, category, aliases, blurb };
}

function wholeIntestine(id, answer, point, marker, aliases, blurb) {
  return { ...question(id, answer, point, null, ORGAN, aliases, blurb), marker, category: 'WHOLE ORGAN' };
}

export function getQuestionPrompt(question) {
  if (question.marker) {
    return {
      title: 'Which whole organ is highlighted?',
      instruction: 'Name the entire intestine shown in orange.'
    };
  }
  if (question.group === INTESTINAL_PART) {
    return {
      title: 'Which part of the intestine is marked?',
      instruction: 'Name only the specific part at the orange arrow tip.'
    };
  }
  return {
    title: 'Which structure is marked?',
    instruction: 'Identify the structure at the orange arrow tip. Use zoom for small details.'
  };
}

export const QUIZ = {
  width: 590,
  height: 780,
  minDiagramWidth: 0,
  getQuestionPrompt,
  questions: [
    question('mouth', 'Mouth', [238, 183], [173, 126], 'Head and throat', ['oral cavity', 'buccal cavity'],
      'Food enters the digestive tract here. Chewing and saliva start breaking it down.'),
    question('tongue', 'Tongue', [237, 205], [155, 223], 'Head and throat', [],
      'Moves food during chewing, shapes it into a bolus, and pushes it toward the pharynx to start swallowing.'),
    question('parotid-gland', 'Parotid gland', [312, 178], [375, 156], 'Salivary glands', ['parotid', 'parotid salivary gland'],
      'The largest salivary gland sits near the ear and sends watery, enzyme-rich saliva into the cheek.'),
    question('sublingual-gland', 'Sublingual gland', [235, 223], [164, 246], 'Salivary glands', ['sublingual', 'sublingual salivary gland'],
      'This salivary gland lies under the tongue and releases saliva into the floor of the mouth.'),
    question('submandibular-gland', 'Submandibular gland', [267, 234], [235, 278], 'Salivary glands', ['submandibular', 'submandibular salivary gland', 'submaxillary gland'],
      'This salivary gland sits beneath the lower jaw and contributes much of the saliva produced at rest.'),
    question('pharynx', 'Pharynx', [296, 211], [369, 224], 'Head and throat', ['throat'],
      'This part of the throat channels a swallowed bolus from the mouth into the esophagus.'),
    question('esophagus', 'Esophagus', [289, 301], [349, 300], ORGAN, ['oesophagus', 'food pipe'],
      'A muscular tube that moves swallowed food to the stomach by peristalsis.'),
    question('liver', 'Liver', [212, 364], [151, 325], ORGAN, [],
      'Produces bile, which helps emulsify fats in the small intestine.'),
    question('gallbladder', 'Gallbladder', [235, 410], [191, 473], ORGAN, ['gall bladder'],
      'Stores and concentrates bile, then releases it into the duodenum.'),
    question('stomach', 'Stomach', [366, 409], [472, 394], ORGAN, [],
      'Mixes food with acid and enzymes and releases the resulting chyme into the duodenum.'),
    question('spleen', 'Spleen', [419, 421], [480, 449], ORGAN, [],
      'A lymphatic organ next to the stomach. It filters blood and helps coordinate immune responses.'),
    question('pancreas', 'Pancreas', [372, 461], [469, 470], ORGAN, [],
      'Releases digestive enzymes and bicarbonate into the duodenum. It also makes hormones that regulate blood glucose.'),
    wholeIntestine('small-intestine', 'Small intestine', [305, 556], smallIntestineRegion, ['small bowel'],
      'The entire small intestine includes the duodenum, jejunum, and ileum. Most digestion and nutrient absorption occur here.'),
    question('duodenum', 'Duodenum', [295, 478], [252, 448], INTESTINAL_PART, [],
      'The first section of the small intestine receives chyme from the stomach and secretions from the liver and pancreas.'),
    question('jejunum', 'Jejunum', [296, 554], [329, 577], INTESTINAL_PART, [],
      'The middle section of the small intestine, where much nutrient absorption occurs.'),
    question('ileum', 'Ileum', [226, 643], [246, 691], INTESTINAL_PART, [],
      'The last section of the small intestine joins the cecum. It absorbs bile salts and vitamin B12.'),
    wholeIntestine('large-intestine', 'Large intestine', [305, 616], largeIntestineRegion, ['large bowel'],
      'Includes the cecum and its appendix, the colon, the rectum, and the anal canal. It absorbs water and electrolytes and forms stool.'),
    question('transverse-colon', 'Transverse colon', [308, 505], [300, 455], INTESTINAL_PART, ['transverse'],
      'Runs across the upper abdomen between the ascending and descending colon.'),
    question('ascending-colon', 'Ascending colon', [188, 562], [133, 551], INTESTINAL_PART, ['ascending'],
      'Runs upward from the cecum on the right side of the body.'),
    question('descending-colon', 'Descending colon', [420, 575], [467, 551], INTESTINAL_PART, ['descending'],
      'Runs downward on the left side of the body and continues into the sigmoid colon.'),
    question('cecum', 'Cecum', [190, 624], [140, 639], INTESTINAL_PART, ['caecum'],
      'The first pouch of the large intestine receives material from the ileum and gives rise to the appendix.'),
    question('sigmoid-colon', 'Sigmoid colon', [370, 669], [422, 710], INTESTINAL_PART, ['sigmoid'],
      'The curved section of colon that connects the descending colon to the rectum.'),
    question('appendix', 'Appendix', [218, 672], [168, 699], INTESTINAL_PART, ['vermiform appendix'],
      'A narrow, blind-ended tube attached to the cecum that contains lymphatic tissue.'),
    question('rectum', 'Rectum', [309, 709], [369, 727], INTESTINAL_PART, [],
      'The straight section after the sigmoid colon stores stool before elimination.'),
    question('anal-canal', 'Anal canal', [307, 739], [252, 719], INTESTINAL_PART, [],
      'The short passage from the rectum to the external opening. Its sphincters help control elimination.'),
    question('anus', 'Anus', [308, 751], [360, 768], INTESTINAL_PART, ['anal opening'],
      'The external opening at the end of the anal canal.')
  ]
};
