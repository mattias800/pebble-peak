/**
 * Pixel art as text. Each sprite is a list of equal-length rows; every
 * character maps to a colour in {@link PALETTE} ('.' is transparent).
 * Kept free of DOM code so it can be validated in tests.
 */

export const PALETTE: Readonly<Record<string, string>> = {
  k: '#1a1c2c', // outline
  w: '#ffffff',
  e: '#1a1c2c', // eyes
  s: '#f4c29a', // skin
  r: '#f08c8c', // blush
  m: '#9a3b3b', // mouth
  h: '#2a9d8f', // beanie
  H: '#e9f5db', // beanie band
  c: '#c8553d', // coat
  C: '#8f3a2b', // coat shade
  p: '#2b2d42', // trousers
  b: '#6b4226', // boots
  y: '#ffcf3f', // gold
  Y: '#d99a1e', // gold shade
  o: '#ff9f1c', // orange
  O: '#e76f00', // orange shade
  g: '#5cbf4a', // green
  G: '#3a8a3a', // green shade
  L: '#8ee06a', // leaf
  f: '#8a6a52', // fur
  q: '#7a7f8c', // grey metal
  d: '#e0b04a', // door
  D: '#a8792a', // door shade
  u: '#5a3d6e', // moth body
  P: '#5e4b6e', // spiny shade
  R: '#e84a5f', // flag red
  B: '#2e86de', // switch shade
  a: '#5ad1e8', // crystal
  A: '#2a8fb0', // crystal shade
  n: '#7fc8f8', // bird blue
  W: '#fdf0d5', // bird belly
  x: '#b07cc6', // spiny body
};

export type SpriteData = readonly string[];

// ------------------------------------------------------------------ player
// Pim faces right. Legs are swapped per frame; the scarf is drawn in code.

const PIM_TOP = [
  '..kkkk..',
  '.khhhhk.',
  'khhhhhhk',
  'kHHHHHHk',
  '.kssesk.',
  '.kssssk.',
  '.kcccck.',
  'kcccccck',
  'kcCccCck',
];

const legs = (...rows: string[]) => [...PIM_TOP, ...rows];

export const PIM = {
  idle: legs('.kppppk.', '.kpkkpk.', '.bb..bb.'),
  run: [
    legs('.kppppk.', 'kpk..kpk', 'bb....bb'),
    legs('.kppppk.', '..kppk..', '..bbbb..'),
    legs('.kppppk.', '.kpkkpk.', '.bb..bb.'),
    legs('.kppppk.', '..kpkp..', '..bb.bb.'),
  ],
  jump: legs('.kppppk.', '.kpkkpk.', '..b..b..'),
  fall: legs('.kppppk.', 'kpk..kpk', 'b......b'),
  climb: [
    [
      '..kkkk..',
      '.khhhhk.',
      'khhhhhhk',
      'kHHHHHHk',
      '.kssssk.',
      '.kssssks',
      '.kcccck.',
      'kccccck.',
      'kcCccCk.',
      '.kppppk.',
      '.kpkkpk.',
      '.bb..bb.',
    ],
    [
      '..kkkk..',
      '.khhhhk.',
      'khhhhhhk',
      'kHHHHHHk',
      '.kssssk.',
      '.kssssk.',
      '.kcccck.',
      'kcccccks',
      'kcCccCk.',
      '.kppppk.',
      '..kpkpk.',
      '..bb.bb.',
    ],
  ],
  dash: legs('.kppppk.', 'kpkkkpk.', 'bb...bb.'),
} as const;

// ------------------------------------------------------------- portraits

export const PORTRAIT = {
  pim: [
    '.....kkkkkk.....',
    '...kkhhhhhhkk...',
    '..khhhhhhhhhhk..',
    '.khhhhhhhhhhhhk.',
    '.khhhhhhhhhhhhk.',
    '.kHHHHHHHHHHHHk.',
    '.kHHHHHHHHHHHHk.',
    '.kssssssssssssk.',
    '.ksseessssseesk.',
    '.ksseessssseesk.',
    '.krrssssssssrrk.',
    '..kssssmmssssk..',
    '...kksssssskk...',
    '..kyyyyyyyyyyk..',
    '.kcyyyyyyyyyyck.',
    '.kcccccccccccck.',
  ],
  flick: [
    '.......k........',
    '......kok.......',
    '......kok.......',
    '.....kooOk......',
    '....kooOOok.....',
    '...kooOOOOok....',
    '...koOOyyOOok...',
    '..koOOyyyyOOok..',
    '..koOyyyyyyOok..',
    '..koOyeyyeyOok..',
    '..koOyeyyeyOok..',
    '..koOyyyyyyOok..',
    '...koOyymyyOk...',
    '....koOyyyOk....',
    '.....kkOOOkk....',
    '.......kkk......',
  ],
  moss: [
    '................',
    '....kkkkkkkk....',
    '...kffffffffk...',
    '..kffffffffffk..',
    '.kffffffffffffk.',
    '.kffkkkffkkkffk.',
    '.kfkwwwkkwwwkfk.',
    '.kfkwewkkwewkfk.',
    '.kffkkkffkkkffk.',
    '.kffffffffffffk.',
    '.kfffffrrfffffk.',
    '..kfffrrrrfffk..',
    '..kffffmmffffk..',
    '...kffffffffk...',
    '..kggggggggggk..',
    '.kggggggggggggk.',
  ],
  wren: [
    '................',
    '......kkkk......',
    '....kknnnnkk....',
    '...knnnnnnnnk...',
    '..knnnnnnnnnnk..',
    '..knnwwnnnwwnk..',
    '..knnwennnwenk..',
    '..knnnnnnnnnnk..',
    '..knnnnooonnnk..',
    '...knnnnonnnk...',
    '...knWWWWWWnk...',
    '..knWWWWWWWWnk..',
    '..knWWWWWWWWnk..',
    '...knWWWWWWnk...',
    '....kknnnnkk....',
    '......k..k......',
  ],
} as const;

/** Rows in each portrait that hold the eyes / mouth, for mood variants. */
export const PORTRAIT_FACE = {
  pim: { eyes: [8, 9], mouth: 11 },
  flick: { eyes: [9, 10], mouth: 12 },
  moss: { eyes: [7], mouth: 12 },
  wren: { eyes: [6], mouth: 9 },
} as const;

// ------------------------------------------------------------- characters

export const WREN_SMALL = [
  [
    '...kkk..',
    '..knnnk.',
    '.knnenok',
    '.knnnnk.',
    'knWWWnk.',
    'knWWWnk.',
    '.knnnk..',
    '..k.k...',
  ],
  [
    '........',
    '...kkk..',
    '..knnnk.',
    '.knnenok',
    'knnnnnnk',
    'knWWWnk.',
    '.knnnk..',
    '..k.k...',
  ],
] as const;

export const MOSS_SMALL = [
  [
    '..kkkkkk..',
    '.kffffffk.',
    'kffkwfkwfk',
    'kfffffrffk',
    '.kffffffk.',
    'kggggggggk',
    'kgggggggk.',
    '.kffkkffk.',
    '.kk....kk.',
  ],
  [
    '..kkkkkk..',
    '.kffffffk.',
    'kffkwfkwfk',
    'kfffffrffk',
    '.kffffffk.',
    'kggggggggk',
    '.kgggggggk',
    '.kffkkffk.',
    '..kk..kk..',
  ],
] as const;

// ---------------------------------------------------------------- critters

const WALKER_BODY = [
  '......kk....',
  '.....kLLk...',
  '...kkkLkkk..',
  '..kgggggggk.',
  '.kgggggggggk',
  '.kgwegggwegk',
  '.kgggggggggk',
  '.kGgggggggGk',
  '..kGGGGGGGk.',
];

export const WALKER = [
  [...WALKER_BODY, '..kk....kk..'],
  [...WALKER_BODY, '...kk..kk...'],
] as const;

export const WALKER_FLAT = [
  '..kkkkkkkk..',
  '.kgggggggggk',
  '.kgkgggggkgk',
  'kkkkkkkkkkkk',
] as const;

const SPINY_BODY = [
  '...k...k....',
  '..kwk.kwk...',
  '.kwwwkwwwk..',
  '.kxxxxxxxxxk',
  'kxxxxxxxxxxk',
  'kxwexxxxxxxk',
  'kxxxxxxxxxxk',
  '.kPxxxxxxPk.',
  '..kPPPPPPk..',
];

export const SPINY = [
  [...SPINY_BODY, '..kk....kk..'],
  [...SPINY_BODY, '...kk..kk...'],
] as const;

export const FLYER = [
  [
    '...k....k...',
    '....k..k....',
    '.k..kkkk..k.',
    '.kmmkuukmmk.',
    'kmmmkuukmmmk',
    '..kmkuukmk..',
    '..kkkuukkk..',
    '....kuuk....',
    '.....kk.....',
    '............',
  ],
  [
    '...k....k...',
    '....k..k....',
    '....kkkk....',
    '...kkuukk...',
    '.kkmkuukmkk.',
    'kmmmkuukmmmk',
    'kmmkkuukkmmk',
    '.kk.kuuk.kk.',
    '.....kk.....',
    '............',
  ],
] as const;

// ------------------------------------------------------------------- items

export const COIN = [
  ['..kkkk..', '.kyyyyk.', 'kywyyyYk', 'kywyyyYk', 'kywyyyYk', 'kyyyyyYk', '.kYYYYk.', '..kkkk..'],
  ['...kk...', '..kyyk..', '.kwyyYk.', '.kwyyYk.', '.kwyyYk.', '.kyyyYk.', '..kYYk..', '...kk...'],
  ['...kk...', '...yk...', '...yk...', '...yk...', '...yk...', '...yk...', '...yk...', '...kk...'],
] as const;

export const STARFRUIT = ['...gk...', '...kk...', '..koOk..', 'kkoooOkk', 'kowoooOk', '.koooOk.', '.kok.kok', '.kk...kk'] as const;

export const KEY = ['.kkkk...', 'kyyyyk..', 'kykkyk..', 'kyyyyk..', '.kyyk...', '..kyk...', '..kyyk..', '..kyk...'] as const;

export const CRYSTAL = ['...kk...', '..kwak..', '.kwaaak.', 'kwaaaAAk', 'kaaaaAAk', '.kaaAAk.', '..kaAk..', '...kk...'] as const;

export const SPRING = ['........', '........', 'kkkkkkkk', 'kRRRRRRk', '.kkkkkk.', '..kwwk..', '.kwkkwk.', 'kkkkkkkk'] as const;

export const SPRING_PRESSED = ['........', '........', '........', '........', 'kkkkkkkk', 'kRRRRRRk', '.kwkkwk.', 'kkkkkkkk'] as const;

export const KEYHOLE = [
  '....kkkkkkkk....',
  '..kkddddddddkk..',
  '.kddddddddddddk.',
  '.kddddddddddddk.',
  'kdddddkkkkdddddk',
  'kddddkkkkkkddddk',
  'kddddkkkkkkddddk',
  'kdddddkkkkdddddk',
  'kddddddkkddddddk',
  'kdddddkkkkdddddk',
  'kdddddkkkkdddddk',
  'kddddddddddddddk',
  'kddddddddddddddk',
  'kDDDDDDDDDDDDDDk',
  'kDDDDDDDDDDDDDDk',
  'kkkkkkkkkkkkkkkk',
] as const;

export const SWITCH_UP = [
  '...kkkkkkkkkk...',
  '..knnwwnnnnnnk..',
  '.knnwnnnnnnnnnk.',
  '.knnnnnnnnnnnnk.',
  '.kBBBBBBBBBBBBk.',
  'kkkkkkkkkkkkkkkk',
  'kqqqqqqqqqqqqqqk',
  'kkkkkkkkkkkkkkkk',
] as const;

export const SWITCH_DOWN = ['.kBBBBBBBBBBBBk.', 'kkkkkkkkkkkkkkkk', 'kqqqqqqqqqqqqqqk', 'kkkkkkkkkkkkkkkk'] as const;

export const FLAG = [
  ['yyyyy...', 'yyRyyyy.', 'yRRRyyyy', 'yyRyyyy.', 'yyyy....'],
  ['yyyyyy..', 'yyRyyyyy', 'yRRRyyy.', 'yyRyyy..', 'yyyyy...'],
] as const;

export const TALK_PROMPT = ['...k...', '..kwk..', '.kwwwk.', 'kwwwwwk', '..kwk..', '..kkk..'] as const;

/** All sprite data, for validation. */
export const ALL_SPRITES: Readonly<Record<string, SpriteData>> = {
  'pim.idle': PIM.idle,
  ...Object.fromEntries(PIM.run.map((f, i) => [`pim.run${i}`, f])),
  'pim.jump': PIM.jump,
  'pim.fall': PIM.fall,
  ...Object.fromEntries(PIM.climb.map((f, i) => [`pim.climb${i}`, f])),
  'pim.dash': PIM.dash,
  ...Object.fromEntries(Object.entries(PORTRAIT).map(([k, v]) => [`portrait.${k}`, v])),
  ...Object.fromEntries(WREN_SMALL.map((f, i) => [`wren${i}`, f])),
  ...Object.fromEntries(MOSS_SMALL.map((f, i) => [`moss${i}`, f])),
  ...Object.fromEntries(WALKER.map((f, i) => [`walker${i}`, f])),
  walkerFlat: WALKER_FLAT,
  ...Object.fromEntries(SPINY.map((f, i) => [`spiny${i}`, f])),
  ...Object.fromEntries(FLYER.map((f, i) => [`flyer${i}`, f])),
  ...Object.fromEntries(COIN.map((f, i) => [`coin${i}`, f])),
  starfruit: STARFRUIT,
  key: KEY,
  crystal: CRYSTAL,
  spring: SPRING,
  springPressed: SPRING_PRESSED,
  keyhole: KEYHOLE,
  switchUp: SWITCH_UP,
  switchDown: SWITCH_DOWN,
  ...Object.fromEntries(FLAG.map((f, i) => [`flag${i}`, f])),
  talkPrompt: TALK_PROMPT,
};
