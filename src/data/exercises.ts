// Fiches des exercices : muscles ciblés, 3 consignes, erreur la plus fréquente,
// 2 alternatives si la machine est prise. Aucune image : les illustrations
// éventuelles sont dessinées en SVG dans l'app.

export type Equipment = 'haltères' | 'barre' | 'poulie' | 'machine' | 'poids du corps';
export type BodyPart = 'haut' | 'jambes';
export type MuscleGroup =
  | 'Pectoraux'
  | 'Dos'
  | 'Épaules'
  | 'Biceps'
  | 'Triceps'
  | 'Quadriceps'
  | 'Ischios'
  | 'Fessiers'
  | 'Mollets'
  | 'Abdos';

export interface ExerciseInfo {
  id: string;
  name: string;
  equipment: Equipment;
  bodyPart: BodyPart;
  /** Groupe principal, pour le compte des séries par muscle. */
  primary: MuscleGroup;
  /** Groupes secondaires (comptés pour moitié dans le bilan). */
  secondary: MuscleGroup[];
  muscles: string;
  cues: [string, string, string];
  mistake: string;
  alternatives: [string, string];
  /** Pas de charge par défaut (kg), réglable par exercice. */
  step: number;
  /** Pour les exercices au poids du corps : la charge saisie est le lest (négatif = assistance). */
  loadNote?: string;
}

const list: ExerciseInfo[] = [
  // Lundi
  {
    id: 'incline-db-press',
    name: 'Développé incliné haltères',
    equipment: 'haltères', bodyPart: 'haut', primary: 'Pectoraux', secondary: ['Épaules', 'Triceps'],
    muscles: 'Haut des pectoraux, avant des épaules, triceps',
    cues: [
      'Banc à 30°, omoplates serrées et basses.',
      'Descends les haltères au niveau du haut des pecs, coudes à 45°.',
      'Pousse en rapprochant les haltères, sans les cogner.',
    ],
    mistake: 'Banc trop incliné : les épaules font le travail à la place des pecs.',
    alternatives: ['Développé incliné à la barre', 'Développé incliné à la machine guidée'],
    step: 2,
  },
  {
    id: 'cable-fly-high',
    name: 'Écarté poulie haute',
    equipment: 'poulie', bodyPart: 'haut', primary: 'Pectoraux', secondary: [],
    muscles: 'Bas des pectoraux',
    cues: [
      'Poulies en haut, un pied devant, buste légèrement penché.',
      'Coudes un peu fléchis et fixes du début à la fin.',
      'Ramène les mains devant le bas du ventre et serre une seconde.',
    ],
    mistake: 'Plier les coudes en cours de route : l’écarté devient une poussée.',
    alternatives: ['Dips buste penché', 'Écarté haltères sur banc décliné'],
    step: 2.5,
  },
  {
    id: 'cable-fly-mid',
    name: 'Écarté poulie au milieu',
    equipment: 'poulie', bodyPart: 'haut', primary: 'Pectoraux', secondary: [],
    muscles: 'Milieu des pectoraux',
    cues: [
      'Poulies à hauteur de poitrine, poitrine sortie.',
      'Bras en arc de cercle, comme pour enlacer un tronc.',
      'Les mains se rejoignent devant le sternum.',
    ],
    mistake: 'Charge trop lourde : les épaules s’enroulent vers l’avant.',
    alternatives: ['Pec deck (butterfly)', 'Écarté haltères à plat'],
    step: 2.5,
  },
  {
    id: 'cable-fly-low',
    name: 'Écarté poulie basse',
    equipment: 'poulie', bodyPart: 'haut', primary: 'Pectoraux', secondary: ['Épaules'],
    muscles: 'Haut des pectoraux',
    cues: [
      'Poulies en bas, paumes tournées vers le haut.',
      'Monte les mains vers l’avant jusqu’à hauteur du menton.',
      'Garde les coudes fixes et les épaules basses.',
    ],
    mistake: 'Hausser les épaules pour monter : ce sont les trapèzes qui travaillent.',
    alternatives: ['Écarté haltères sur banc incliné', 'Développé incliné à la machine'],
    step: 2.5,
  },
  {
    id: 'dips-or-cgbp',
    name: 'Dips ou développé couché prise serrée',
    equipment: 'barre', bodyPart: 'haut', primary: 'Triceps', secondary: ['Pectoraux', 'Épaules'],
    muscles: 'Triceps, bas des pectoraux, avant des épaules',
    cues: [
      'Dips : buste plutôt droit ; couché : mains à largeur d’épaules.',
      'Descends jusqu’à bras à 90°, pas plus bas si l’épaule tire.',
      'Coudes près du corps pendant tout le mouvement.',
    ],
    mistake: 'Descendre trop bas aux dips en laissant l’épaule partir vers l’avant.',
    alternatives: ['Dips à la machine assistée', 'Pompes mains serrées lestées'],
    step: 2.5,
    loadNote: 'Aux dips, note le lest ajouté (0 = poids du corps).',
  },
  {
    id: 'triceps-rope',
    name: 'Extension triceps corde à la poulie',
    equipment: 'poulie', bodyPart: 'haut', primary: 'Triceps', secondary: [],
    muscles: 'Triceps',
    cues: [
      'Coudes collés au corps et immobiles.',
      'Écarte la corde en bas, bras complètement tendus.',
      'Remonte lentement jusqu’à 90°.',
    ],
    mistake: 'Les coudes bougent et le buste se penche pour tirer avec le poids du corps.',
    alternatives: ['Extension à la poulie barre droite', 'Extension triceps à la machine'],
    step: 2.5,
  },
  {
    id: 'overhead-triceps',
    name: 'Extension triceps au-dessus de la tête',
    equipment: 'poulie', bodyPart: 'haut', primary: 'Triceps', secondary: [],
    muscles: 'Triceps, surtout la longue portion',
    cues: [
      'Coudes pointés vers l’avant, près de la tête.',
      'Descends derrière la tête jusqu’à un bon étirement.',
      'Gaine le ventre pour ne pas cambrer.',
    ],
    mistake: 'Les coudes s’écartent sur les côtés.',
    alternatives: ['Extension haltère à deux mains, assis', 'Barre au front (EZ)'],
    step: 2.5,
  },
  // Mercredi
  {
    id: 'pull-ups',
    name: 'Tractions',
    equipment: 'poids du corps', bodyPart: 'haut', primary: 'Dos', secondary: ['Biceps'],
    muscles: 'Grand dorsal, haut du dos, biceps',
    cues: [
      'Prise un peu plus large que les épaules.',
      'Tire la poitrine vers la barre, coudes vers les hanches.',
      'Redescends jusqu’à bras presque tendus.',
    ],
    mistake: 'Faire des demi-répétitions sans redescendre complètement.',
    alternatives: ['Tirage vertical', 'Tractions avec élastique'],
    step: 2.5,
    loadNote: 'Note le lest ajouté. En machine assistée, note l’assistance en négatif (−20 kg).',
  },
  {
    id: 'barbell-row',
    name: 'Rowing barre',
    equipment: 'barre', bodyPart: 'haut', primary: 'Dos', secondary: ['Biceps'],
    muscles: 'Grand dorsal, milieu du dos, biceps',
    cues: [
      'Buste penché à 45°, dos plat, genoux légèrement fléchis.',
      'Tire la barre vers le nombril.',
      'Contrôle la descente, sans te redresser.',
    ],
    mistake: 'Le dos s’arrondit ou le buste se redresse pour tricher.',
    alternatives: ['Rowing haltère à un bras', 'Rowing T-bar ou machine'],
    step: 2.5,
  },
  {
    id: 'lat-pulldown',
    name: 'Tirage vertical',
    equipment: 'poulie', bodyPart: 'haut', primary: 'Dos', secondary: ['Biceps'],
    muscles: 'Grand dorsal, biceps',
    cues: [
      'Poitrine sortie, léger recul du buste.',
      'Tire la barre vers le haut de la poitrine.',
      'Remonte bras tendus en contrôlant.',
    ],
    mistake: 'Balancer le buste en arrière pour faire descendre la barre.',
    alternatives: ['Tractions assistées', 'Tirage vertical unilatéral à la poulie'],
    step: 2.5,
  },
  {
    id: 'seated-cable-row',
    name: 'Rowing assis à la poulie',
    equipment: 'poulie', bodyPart: 'haut', primary: 'Dos', secondary: ['Biceps'],
    muscles: 'Milieu du dos, grand dorsal, biceps',
    cues: [
      'Dos droit, genoux légèrement fléchis.',
      'Tire la poignée vers le bas du ventre en serrant les omoplates.',
      'Laisse les bras s’allonger sans arrondir le dos.',
    ],
    mistake: 'Se balancer d’avant en arrière à chaque répétition.',
    alternatives: ['Rowing à la machine', 'Rowing haltère à un bras'],
    step: 2.5,
  },
  {
    id: 'face-pull',
    name: 'Face pull',
    equipment: 'poulie', bodyPart: 'haut', primary: 'Épaules', secondary: ['Dos'],
    muscles: 'Arrière des épaules, coiffe des rotateurs, haut du dos',
    cues: [
      'Poulie à hauteur du visage, corde en main.',
      'Tire vers les yeux en écartant les mains.',
      'Coudes hauts, finis pouces vers l’arrière.',
    ],
    mistake: 'Charge trop lourde : tu tires avec le dos en te penchant en arrière.',
    alternatives: ['Oiseau à la machine (reverse pec deck)', 'Face pull à l’élastique'],
    step: 2.5,
  },
  {
    id: 'ez-curl',
    name: 'Curl barre EZ',
    equipment: 'barre', bodyPart: 'haut', primary: 'Biceps', secondary: [],
    muscles: 'Biceps, brachial',
    cues: [
      'Coudes collés aux flancs.',
      'Monte sans balancer le buste.',
      'Redescends jusqu’à bras tendus.',
    ],
    mistake: 'Prendre de l’élan avec le dos.',
    alternatives: ['Curl barre droite', 'Curl à la poulie basse'],
    step: 2.5,
  },
  {
    id: 'incline-db-curl',
    name: 'Curl incliné haltères',
    equipment: 'haltères', bodyPart: 'haut', primary: 'Biceps', secondary: [],
    muscles: 'Biceps, surtout la longue portion',
    cues: [
      'Banc à 45-60°, bras pendants.',
      'Coudes immobiles, légèrement derrière le buste.',
      'Tourne les paumes vers le haut en montant.',
    ],
    mistake: 'Avancer les coudes pour finir le mouvement.',
    alternatives: ['Curl à la poulie, dos à la machine', 'Curl haltères debout'],
    step: 2,
  },
  {
    id: 'hammer-curl',
    name: 'Curl marteau',
    equipment: 'haltères', bodyPart: 'haut', primary: 'Biceps', secondary: [],
    muscles: 'Brachial, avant-bras, biceps',
    cues: [
      'Prise neutre, pouces vers le haut.',
      'Coudes fixes contre le corps.',
      'Monte et descends sans élan.',
    ],
    mistake: 'Balancer les haltères avec les épaules.',
    alternatives: ['Curl corde à la poulie', 'Curl prise inversée barre EZ'],
    step: 2,
  },
  // Jeudi
  {
    id: 'squat',
    name: 'Squat',
    equipment: 'barre', bodyPart: 'jambes', primary: 'Quadriceps', secondary: ['Fessiers'],
    muscles: 'Quadriceps, fessiers, adducteurs',
    cues: [
      'Pieds à largeur d’épaules, pointes légèrement ouvertes.',
      'Descends en poussant les genoux dans l’axe des pieds, dos neutre.',
      'Remonte en poussant le sol, poitrine haute.',
    ],
    mistake: 'Les talons décollent ou les genoux rentrent vers l’intérieur.',
    alternatives: ['Squat à la machine guidée', 'Hack squat'],
    step: 2.5,
  },
  {
    id: 'romanian-deadlift',
    name: 'Soulevé de terre roumain',
    equipment: 'barre', bodyPart: 'jambes', primary: 'Ischios', secondary: ['Fessiers'],
    muscles: 'Ischio-jambiers, fessiers, lombaires',
    cues: [
      'Genoux légèrement fléchis et fixes.',
      'Recule les hanches, barre collée aux cuisses.',
      'Descends jusqu’à l’étirement des ischios, dos plat.',
    ],
    mistake: 'Arrondir le dos ou plier les genoux comme un squat.',
    alternatives: ['Soulevé de terre roumain aux haltères', 'Good morning à la machine guidée'],
    step: 2.5,
  },
  {
    id: 'leg-press',
    name: 'Presse à cuisses',
    equipment: 'machine', bodyPart: 'jambes', primary: 'Quadriceps', secondary: ['Fessiers'],
    muscles: 'Quadriceps, fessiers',
    cues: [
      'Pieds à largeur d’épaules, au milieu de la plateforme.',
      'Descends tant que le bas du dos reste collé au dossier.',
      'Ne verrouille pas les genoux en haut.',
    ],
    mistake: 'Le bassin décolle du dossier en bas du mouvement.',
    alternatives: ['Hack squat', 'Squat bulgare aux haltères'],
    step: 5,
  },
  {
    id: 'leg-curl',
    name: 'Leg curl',
    equipment: 'machine', bodyPart: 'jambes', primary: 'Ischios', secondary: [],
    muscles: 'Ischio-jambiers',
    cues: [
      'Genou aligné avec l’axe de la machine.',
      'Serre une seconde en fin de flexion.',
      'Redescends lentement, en 2 à 3 secondes.',
    ],
    mistake: 'Soulever les hanches pour finir la répétition.',
    alternatives: ['Leg curl de l’autre type (assis ou allongé)', 'Soulevé de terre roumain aux haltères'],
    step: 2.5,
  },
  {
    id: 'leg-extension',
    name: 'Leg extension',
    equipment: 'machine', bodyPart: 'jambes', primary: 'Quadriceps', secondary: [],
    muscles: 'Quadriceps',
    cues: [
      'Dos bien calé, mains sur les poignées.',
      'Tends complètement et serre une seconde.',
      'Redescends en contrôlant.',
    ],
    mistake: 'Lancer la charge avec de l’élan.',
    alternatives: ['Sissy squat', 'Fentes bulgares aux haltères'],
    step: 2.5,
  },
  {
    id: 'calf-raise',
    name: 'Mollets',
    equipment: 'machine', bodyPart: 'jambes', primary: 'Mollets', secondary: [],
    muscles: 'Mollets (gastrocnémiens, soléaire)',
    cues: [
      'Étirement complet en bas, tiens une seconde.',
      'Monte sur la pointe le plus haut possible.',
      'Genoux tendus mais pas verrouillés.',
    ],
    mistake: 'Rebondir en bas avec une amplitude réduite.',
    alternatives: ['Mollets à la presse à cuisses', 'Mollets debout à la machine guidée'],
    step: 5,
  },
  // Vendredi
  {
    id: 'db-shoulder-press',
    name: 'Développé militaire haltères',
    equipment: 'haltères', bodyPart: 'haut', primary: 'Épaules', secondary: ['Triceps'],
    muscles: 'Avant et milieu des épaules, triceps',
    cues: [
      'Ventre gainé, côtes basses.',
      'Descends les haltères au niveau des oreilles.',
      'Pousse vers le haut en les rapprochant légèrement.',
    ],
    mistake: 'Cambrer le bas du dos pour pousser.',
    alternatives: ['Développé épaules à la machine', 'Développé militaire à la barre'],
    step: 2,
  },
  {
    id: 'lateral-raise',
    name: 'Élévations latérales',
    equipment: 'haltères', bodyPart: 'haut', primary: 'Épaules', secondary: [],
    muscles: 'Milieu des épaules',
    cues: [
      'Buste légèrement penché, coudes un peu fléchis.',
      'Monte jusqu’à hauteur d’épaules, les coudes mènent.',
      'Redescends lentement.',
    ],
    mistake: 'Prendre de l’élan et hausser les épaules.',
    alternatives: ['Élévation latérale à la poulie', 'Élévation latérale à la machine'],
    step: 1,
  },
  {
    id: 'rear-delt-fly',
    name: 'Oiseau',
    equipment: 'haltères', bodyPart: 'haut', primary: 'Épaules', secondary: ['Dos'],
    muscles: 'Arrière des épaules, haut du dos',
    cues: [
      'Buste penché presque à l’horizontale, dos plat.',
      'Écarte les bras en arc de cercle, petits doigts devant.',
      'Serre une seconde en haut sans hausser les épaules.',
    ],
    mistake: 'Charge trop lourde : le mouvement devient un rowing.',
    alternatives: ['Oiseau à la machine (reverse pec deck)', 'Oiseau aux poulies croisées'],
    step: 1,
  },
  {
    id: 'hanging-leg-raise',
    name: 'Relevé de jambes suspendu',
    equipment: 'poids du corps', bodyPart: 'haut', primary: 'Abdos', secondary: [],
    muscles: 'Abdominaux, fléchisseurs de hanche',
    cues: [
      'Enroule le bassin vers le haut en fin de mouvement.',
      'Pas de balancier : stabilise-toi avant chaque répétition.',
      'Redescends lentement.',
    ],
    mistake: 'Lever les jambes sans enrouler le bassin, avec du balancier.',
    alternatives: ['Relevé de jambes à la chaise romaine', 'Crunch inversé au sol'],
    step: 1,
    loadNote: 'Note le lest ajouté (0 = poids du corps).',
  },
  {
    id: 'cable-crunch',
    name: 'Crunch à la poulie',
    equipment: 'poulie', bodyPart: 'haut', primary: 'Abdos', secondary: [],
    muscles: 'Abdominaux',
    cues: [
      'À genoux, corde tenue près de la tête.',
      'Enroule le buste en rapprochant côtes et bassin.',
      'Les hanches restent fixes.',
    ],
    mistake: 'Tirer avec les bras ou s’asseoir sur les talons.',
    alternatives: ['Crunch à la machine', 'Crunch lesté au sol'],
    step: 2.5,
  },
  {
    id: 'pallof-press',
    name: 'Pallof press',
    equipment: 'poulie', bodyPart: 'haut', primary: 'Abdos', secondary: [],
    muscles: 'Obliques, sangle abdominale (anti-rotation)',
    cues: [
      'De profil à la poulie, poignée contre le sternum.',
      'Tends les bras sans laisser le buste tourner.',
      'Tiens deux secondes bras tendus.',
    ],
    mistake: 'Charge trop lourde : le buste pivote vers la poulie.',
    alternatives: ['Pallof press à l’élastique', 'Gainage latéral'],
    step: 2.5,
  },
];

export const EXERCISES: Record<string, ExerciseInfo> = Object.fromEntries(list.map((e) => [e.id, e]));

export function exerciseInfo(id: string): ExerciseInfo {
  const info = EXERCISES[id];
  if (!info) throw new Error(`Exercice inconnu : ${id}`);
  return info;
}

export const ALL_EXERCISES = list;
