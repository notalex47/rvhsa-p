// Arrow tips and tails use the 620 × 610 reference grid of the diagrams.
function question(id, answer, point, pointerFrom, group, aliases, blurb) {
  return { id, answer, point, pointerFrom, group, category: group.toUpperCase(), aliases, blurb };
}

export const QUIZZES = {
  'heart-anatomy': {
    width: 620,
    height: 610,
    questions: [
      question('superior-vena-cava', 'Superior vena cava', [130, 98], [63, 84], 'Great vessels', ['SVC'],
        'Returns oxygen-poor blood from the upper body to the right atrium.'),
      question('inferior-vena-cava', 'Inferior vena cava', [124, 488], [53, 470], 'Great vessels', ['IVC'],
        'Returns oxygen-poor blood from the lower body to the right atrium.'),
      question('aorta', 'Aorta', [291, 112], [282, 27], 'Great vessels', [],
        'Carries oxygen-rich blood from the left ventricle into the systemic circulation.'),
      question('pulmonary-artery', 'Pulmonary artery', [251, 222], [178, 180], 'Great vessels', ['pulmonary trunk', 'main pulmonary artery'],
        'The pulmonary trunk carries oxygen-poor blood from the right ventricle and divides into the arteries to each lung.'),
      question('pulmonary-veins', 'Pulmonary veins', [526, 257], [579, 225], 'Great vessels', ['pulmonary vein'],
        'Return oxygen-rich blood from the lungs to the left atrium.'),
      question('right-atrium', 'Right atrium', [153, 273], [62, 319], 'Chambers', ['RA'],
        'Receives blood from the body and passes it through the tricuspid valve to the right ventricle.'),
      question('right-ventricle', 'Right ventricle', [253, 433], [200, 531], 'Chambers', ['RV'],
        'Pumps blood through the pulmonary valve toward the lungs.'),
      question('left-atrium', 'Left atrium', [395, 245], [456, 203], 'Chambers', ['LA'],
        'Receives blood from the pulmonary veins and passes it through the bicuspid valve to the left ventricle.'),
      question('left-ventricle', 'Left ventricle', [457, 422], [560, 423], 'Chambers', ['LV'],
        'Pumps blood through the aortic valve into the aorta. Its thick wall generates pressure for systemic circulation.'),
      question('tricuspid-valve', 'Tricuspid valve', [147, 352], [77, 394], 'Valves', ['right atrioventricular valve', 'right AV valve'],
        'Sits between the right atrium and right ventricle and closes to prevent blood from flowing back into the atrium.'),
      question('pulmonary-valve', 'Pulmonary valve', [246, 326], [249, 378], 'Valves', ['pulmonic valve', 'pulmonary semilunar valve', 'pulmonic semilunar valve'],
        'Sits between the right ventricle and pulmonary trunk and prevents blood from returning to the ventricle.'),
      question('bicuspid-valve', 'Bicuspid valve', [408, 319], [452, 363], 'Valves', ['mitral valve', 'mitrial valve', 'bicuspid', 'mitral', 'mitrial', 'left atrioventricular valve', 'left AV valve'],
        'Also called the mitral valve. It opens from the left atrium into the left ventricle and closes during ventricular contraction.'),
      question('aortic-valve', 'Aortic valve', [293, 309], [300, 366], 'Valves', ['aortic semilunar valve'],
        'Sits between the left ventricle and aorta and prevents blood from returning to the ventricle.')
    ]
  },
  'cardiac-conduction': {
    width: 620,
    height: 610,
    questions: [
      question('sinoatrial-sa-node', 'Sinoatrial (SA) node', [135, 222], [72, 208], 'Nodes', ['sinoatrial node', 'sino atrial node', 'SA node', 'SA', 'sinus node'],
        'The heart’s normal pacemaker initiates the electrical impulse that spreads across the atria.'),
      question('atrioventricular-av-node', 'Atrioventricular (AV) node', [242, 310], [209, 364], 'Nodes', ['atrioventricular node', 'atrio ventricular node', 'AV node', 'AV'],
        'Delays conduction briefly so the ventricles can fill before they contract.'),
      question('bachmann-s-bundle', 'Bachmann’s bundle', [326, 210], [335, 163], 'Conduction pathways', ['Bachmann bundle', 'Bachmanns bundle', 'interatrial band'],
        'Carries the impulse from the right atrium to the left atrium so both atria can activate in close succession.'),
      question('bundle-of-his', 'Bundle of His', [273, 331], [308, 289], 'Conduction pathways', ['His bundle', 'atrioventricular bundle', 'AV bundle'],
        'Carries the impulse from the AV node into the interventricular septum, where it divides into right and left bundle branches.'),
      question('right-bundle-branch', 'Right bundle branch', [328, 440], [278, 417], 'Conduction pathways', ['right bundle', 'RBB', 'right branch of the bundle of His'],
        'Conducts the impulse down the right side of the interventricular septum toward the right ventricle.'),
      question('left-bundle-branch', 'Left bundle branch', [357, 431], [410, 404], 'Conduction pathways', ['left bundle', 'LBB', 'left branch of the bundle of His'],
        'Conducts the impulse down the left side of the interventricular septum toward the left ventricle.'),
      question('purkinje-fibers', 'Purkinje fibers', [492, 458], [550, 480], 'Conduction pathways', ['Purkinje fiber', 'Purkinje fibres', 'Purkinje fibre', 'Purkinje network'],
        'Distribute the impulse through the ventricular walls so the ventricles contract in a coordinated pattern.')
    ]
  }
};
