/**
 * TABLE FOR YOU — Configuration
 * Replace clearly marked placeholders with real details, photos, and clips.
 */

export interface CafeTrack {
  id: string;
  title: string;
  reason: string;
  duration: string;
  /** Optional audio clip URL in /public/media/... (leave empty for gentle synth chime) */
  audioUrl?: string;
  chordHz: number[];
}

export interface PhotoTableItem {
  id: string;
  era: 'childhood' | 'school' | 'college' | 'now' | 'family' | 'car';
  label: string;
  caption: string;
  /** Drop real photo path here e.g. "/media/childhood-1.jpg" */
  imageUrl?: string;
  xPercent: number;
  yPercent: number;
  rotateDeg: number;
}

export interface QaBubble {
  id: string;
  kind: 'q' | 'a';
  text: string;
  source?: string;
}

export const CONFIG = {
  /** Her first name & optional nickname */
  NAME: 'Her Name',
  NICKNAME: 'Her Nickname',
  /** Who is making this for her */
  OWNER_NAME: 'Satyam',
  /** Local midnight on her birthday (YYYY-MM-DDTHH:mm:ss) */
  BIRTHDAY: '2026-12-12T00:00:00',

  /** Set to false when sharing the live link; use ?preview=1 or Host Admin to test preview controls */
  DEMO_MODE: false,

  /** Toggle family photos card on the photo table (only if she will be happy to see them) */
  SHOW_FAMILY_PHOTOS: true,

  /** Include the low-pressure coffee invite on the cake screen */
  INCLUDE_COFFEE_INVITE: true,

  /** Sticky note hints on the desk lock screen */
  HINT_LINES: [
    'Hint: it has candles.',
    'Hint: come hungry.',
    'Hint: a sunflower is involved.',
    'No more hints. Wait for midnight!',
  ],

  /** Opening polaroid photo on Curtain Up & developing polaroid on the desk */
  OPENING_PHOTO_URL: '',
  OPENING_PHOTO_CAPTION: 'you, finally',

  /** Cooking video clip (plays muted until tapped; drop 10-15s MP4 path here) */
  COOKING_VIDEO_URL: '',
  COOKING_VIDEO_CAPTION: 'her kitchen, her voice',

  /** Dancing video clip (plays muted until tapped; drop 10-15s MP4 path here) */
  DANCING_VIDEO_URL: '',
  DANCING_VIDEO_CAPTION: 'her on the dance floor',

  /** Driving video clip (plays muted until tapped; drop 10-15s MP4 path here) */
  DRIVING_VIDEO_URL: '',
  DRIVING_VIDEO_CAPTION: 'let’s take it for a ride',

  /** Photo of your real handwritten note for the post-credits scene */
  HANDWRITTEN_NOTE_URL: '',

  /** Café menu playlist: tracks are songs + things he likes about her */
  CAFE_TRACKS: [
    {
      id: 't1',
      title: 'Cappuccino Mornings',
      reason: '[Placeholder: Reason 1 — how she starts her mornings / coffee habit]',
      duration: '3:14',
      chordHz: [261.63, 329.63, 392.0, 493.88],
    },
    {
      id: 't2',
      title: 'Sunflower Season',
      reason: '[Placeholder: Reason 2 — something bright about the way she walks into a room]',
      duration: '2:48',
      chordHz: [293.66, 369.99, 440.0, 554.37],
    },
    {
      id: 't3',
      title: 'Red Rose, Slow Song',
      reason: '[Placeholder: Reason 3 — her favourite song she hums]',
      duration: '3:30',
      chordHz: [220.0, 277.18, 329.63, 415.3],
    },
    {
      id: 't4',
      title: 'Objection, Sustained',
      reason: '[Placeholder: Reason 4 — a lawyer moment or sharp wit he admires]',
      duration: '2:15',
      chordHz: [329.63, 415.3, 493.88, 622.25],
    },
    {
      id: 't5',
      title: 'Late Night Kitchen',
      reason: '[Placeholder: Reason 5 — how well she cooks and talks about food]',
      duration: '3:02',
      chordHz: [246.94, 311.13, 369.99, 466.16],
    },
  ] as CafeTrack[],

  /** Her six favourite foods (dummy items for now; add imageUrl: "/media/..." when ready) */
  FAVORITE_FOODS: [
    {
      label: 'Wood-Fired Pizza',
      note: 'Extra cheese, zero regrets',
      icon: '🍕',
      bg: '#fef9c3',
      imageUrl: '',
    },
    {
      label: 'Spicy Ramen',
      note: 'Late-night comfort bowl',
      icon: '🍜',
      bg: '#fee2e2',
      imageUrl: '',
    },
    {
      label: 'Butter Croissant',
      note: 'Warm from the oven',
      icon: '🥐',
      bg: '#fefce8',
      imageUrl: '',
    },
    {
      label: 'Street Tacos',
      note: 'With extra lime',
      icon: '🌮',
      bg: '#fef08a',
      imageUrl: '',
    },
    {
      label: 'Birthday Cake',
      note: 'Saved room for dessert',
      icon: '🍰',
      bg: '#fee2e2',
      imageUrl: '',
    },
    {
      label: 'Fresh Strawberries',
      note: 'Sweetest snack',
      icon: '🍓',
      bg: '#fffefa',
      imageUrl: '',
    },
  ],

  /** Draggable photos on the Photo Table */
  PHOTO_TABLE_ITEMS: [
    {
      id: 'childhood',
      era: 'childhood',
      label: 'childhood',
      caption: '[Placeholder: Childhood photo]',
      xPercent: 6,
      yPercent: 7,
      rotateDeg: -6,
    },
    {
      id: 'school',
      era: 'school',
      label: 'school',
      caption: '[Placeholder: School photo]',
      xPercent: 39,
      yPercent: 34,
      rotateDeg: 4,
    },
    {
      id: 'college',
      era: 'college',
      label: 'college',
      caption: '[Placeholder: College photo]',
      xPercent: 10,
      yPercent: 54,
      rotateDeg: -3,
    },
    {
      id: 'now',
      era: 'now',
      label: 'now',
      caption: '[Placeholder: Current photo]',
      xPercent: 56,
      yPercent: 12,
      rotateDeg: 6,
    },
    {
      id: 'family',
      era: 'family',
      label: 'family',
      caption: '[Placeholder: Family photo]',
      xPercent: 44,
      yPercent: 56,
      rotateDeg: -4,
    },
    {
      id: 'car',
      era: 'car',
      label: 'her car',
      caption: '[Placeholder: Photo with her car]',
      xPercent: 68,
      yPercent: 48,
      rotateDeg: 5,
    },
  ] as PhotoTableItem[],

  /** Instagram Story Q&A + Frequent Questions */
  QA_ITEMS: [
    {
      id: 'q1',
      kind: 'q',
      text: '[Placeholder Q1: From her Instagram Story Q&A]',
    },
    {
      id: 'a1',
      kind: 'a',
      text: '[Placeholder A1: Her real answer]',
    },
    {
      id: 'q2',
      kind: 'q',
      text: '[Placeholder Q2: What do people always ask you?]',
    },
    {
      id: 'a2',
      kind: 'a',
      text: '[Placeholder A2: Her real reply]',
    },
    {
      id: 'q3',
      kind: 'q',
      text: 'The host asks: Hungry?',
    },
  ] as QaBubble[],

  /** Final birthday message & celebratory hangout invite */
  FINAL_MESSAGE: [
    '[Placeholder: Your warm birthday message to a very close friend — funny, honest, and heartfelt.]',
    'Thank you for being one of the best people in my corner.',
  ],
  COFFEE_INVITE_LINE: 'Coffee, cake, and catching up this week?',
  NO_PRESSURE_LINE: 'Whenever you are free — birthday treat is on me.',

  /** Post-credits handwritten P.S. fallback text if no photo of handwriting is set */
  POST_CREDITS_TEXT: 'P.S. Grateful for our friendship, always.',

  /** Small randomized pop-up slips shown when clicking an unlocked day on the 12-day road */
  UNLOCKED_POPUP_TREATS: [
    {
      kind: 'wish' as const,
      header: 'Birthday Wish',
      text: 'May your coffee always be the right temperature and your mornings unhurried.',
    },
    {
      kind: 'menu' as const,
      header: 'Café Menu · Special',
      text: 'Sunflower Iced Latte — brewed slow, served with extra warmth.',
    },
    {
      kind: 'wish' as const,
      header: 'Birthday Wish',
      text: 'Here is to another year of winning every argument and still smiling first.',
    },
    {
      kind: 'menu' as const,
      header: 'Café Menu · Pastry',
      text: 'Warm Cinnamon Brioche — on the house for guest no. 27.',
    },
    {
      kind: 'wish' as const,
      header: 'Birthday Wish',
      text: 'May every green light catch you right on time this year.',
    },
    {
      kind: 'menu' as const,
      header: 'Café Menu · Evening',
      text: 'Red Rose Hibiscus Tea — steep 3 minutes, zero rush.',
    },
    {
      kind: 'wish' as const,
      header: 'Birthday Wish',
      text: 'Wishing you a table full of your favourite food and zero alarms tomorrow.',
    },
    {
      kind: 'menu' as const,
      header: 'Café Menu · Late Night',
      text: 'Dark Chocolate & Sea Salt Tart — reserved for the birthday table.',
    },
  ],

  /** Sweet note messages shown when clicking butterflies flying across the Photo Table */
  BUTTERFLY_NOTES: [
    '[Placeholder Note 1: You make every ordinary day feel lighter just by showing up.]',
    '[Placeholder Note 2: Still my favourite person to grab coffee and talk about nothing with.]',
    '[Placeholder Note 3: Nobody cooks, drives, and argues a point quite like you do.]',
    '[Placeholder Note 4: Keep shining like a sunflower — the world is better with you in it.]',
  ],

  /** Cooking Video Gallery inside the Foodie section (add real MP4 paths in videoUrl) */
  COOKING_GALLERY: [
    {
      id: 'cook-1',
      title: 'Midnight Kitchen Special',
      duration: '0:14',
      caption: '[Placeholder: Cooking clip 1 — her voice & favourite dish]',
      videoUrl: '',
    },
    {
      id: 'cook-2',
      title: 'Chef Mode On',
      duration: '0:12',
      caption: '[Placeholder: Cooking clip 2 — plating & tasting]',
      videoUrl: '',
    },
    {
      id: 'cook-3',
      title: 'Sunday Brunch Vibes',
      duration: '0:15',
      caption: '[Placeholder: Cooking clip 3 — kitchen laughs]',
      videoUrl: '',
    },
  ],

  /** Scrapbook Memory Timeline milestones */
  MEMORY_TIMELINE: [
    {
      id: 'm1',
      year: 'Chapter 01 · Kid Time',
      title: 'Tiny & Fearless',
      caption: '[Placeholder: Childhood photo & short scrapbook memory about her kid days.]',
      imageUrl: '',
      tiltDeg: -2,
    },
    {
      id: 'm2',
      year: 'Chapter 02 · School Days',
      title: 'Uniforms & Best Friends',
      caption: '[Placeholder: School time photo & funny memory from back then.]',
      imageUrl: '',
      tiltDeg: 1.8,
    },
    {
      id: 'm3',
      year: 'Chapter 03 · College & Law',
      title: 'Case Files & Late Coffee',
      caption: '[Placeholder: College photo & milestone on her journey to becoming a lawyer.]',
      imageUrl: '',
      tiltDeg: -1.5,
    },
    {
      id: 'm4',
      year: 'Chapter 04 · Family & Home',
      title: 'The People Who Made Her',
      caption: '[Placeholder: Warm family photo with Mom, Dad & Brother.]',
      imageUrl: '',
      tiltDeg: 2.2,
    },
    {
      id: 'm5',
      year: 'Chapter 05 · Right Now',
      title: 'Own Car, Own Pace',
      caption: '[Placeholder: Current photo with her car & celebrating who she is today.]',
      imageUrl: '',
      tiltDeg: -1.2,
    },
  ],

  /** Handmade Zine / Magazine Spread ("The Birthday Issue") for lots of photos + write-ups */
  MAGAZINE_ISSUE: {
    issueNo: 'ISSUE NO. 27',
    title: 'The Birthday Edition',
    subtitle: 'Portraits, stories & little things worth putting in print',
    coverCaption: '[Placeholder Cover Photo: Her best portrait]',
    coverImageUrl: '',
    coverNote:
      '[Placeholder Lead Story: Write a short, genuine editorial paragraph here about why she deserves her own magazine issue.]',
    pullQuote:
      '“Small and true always beats big and dramatic — grateful to have you in my corner.”',
    spreads: [
      {
        id: 'sp1',
        tag: '01 · Portrait',
        title: 'The Sunflower Energy',
        body: '[Placeholder write-up 1: Write 2–3 lines about this specific photo of her.]',
        imageUrl: '',
      },
      {
        id: 'sp2',
        tag: '02 · On Wheels',
        title: 'Passenger Seat Chronicles',
        body: '[Placeholder write-up 2: Write 2–3 lines about her driving / car photo.]',
        imageUrl: '',
      },
      {
        id: 'sp3',
        tag: '03 · Off Duty',
        title: 'Dancing & Laughing',
        body: '[Placeholder write-up 3: Write 2–3 lines about a candid or dance photo.]',
        imageUrl: '',
      },
      {
        id: 'sp4',
        tag: '04 · Always',
        title: 'Close Friend Forever',
        body: '[Placeholder write-up 4: Write 2–3 lines about one of your favourite photos together or of her.]',
        imageUrl: '',
      },
    ],
    /** Interactive open two-page magazine/book spreads (Left page + Right page) */
    bookSpreads: [
      {
        id: 'book-1',
        leftPageNo: '01',
        rightPageNo: '02',
        left: {
          tag: 'Left Page · Portrait',
          heading: 'The Sunflower Energy',
          imageUrl: '',
          caption: '[Placeholder: Left page photo]',
          note: '[Placeholder: Write a short caption or story for the left page.]',
          sticker: 'sunflower' as const,
        },
        right: {
          tag: 'Right Page · Editorial',
          heading: 'Why she has her own issue',
          imageUrl: '',
          caption: '[Placeholder: Optional second photo on right page]',
          note: '[Placeholder: Write your personal editorial note or memory here for the right page of the book.]',
          sticker: 'star' as const,
        },
      },
      {
        id: 'book-2',
        leftPageNo: '03',
        rightPageNo: '04',
        left: {
          tag: 'Left Page · On Wheels',
          heading: 'Passenger Seat Chronicles',
          imageUrl: '',
          caption: '[Placeholder: Car / driving photo]',
          note: '[Placeholder: Side note about her driving or highway playlists.]',
          sticker: 'gavel' as const,
        },
        right: {
          tag: 'Right Page · Off Duty',
          heading: 'Dancing & Laughing',
          imageUrl: '',
          caption: '[Placeholder: Candid dance or laugh photo]',
          note: '[Placeholder: Write a favourite memory together for the right page.]',
          sticker: 'owl' as const,
        },
      },
      {
        id: 'book-3',
        leftPageNo: '05',
        rightPageNo: '06',
        left: {
          tag: 'Left Page · Kitchen Table',
          heading: 'Worth Every Bite',
          imageUrl: '',
          caption: '[Placeholder: Her cooking / food photo]',
          note: '[Placeholder: Short note about her cooking or foodie moments.]',
          sticker: 'rose' as const,
        },
        right: {
          tag: 'Right Page · Always',
          heading: 'In Her Corner',
          imageUrl: '',
          caption: '[Placeholder: Favourite photo together]',
          note: '[Placeholder: Closing magazine column wishing her the happiest year ahead.]',
          sticker: 'cap' as const,
        },
      },
    ],
  },

  /** Lawyer Chambers Bookshelf — books on Family, Study, Food, Drives & School/Childhood */
  LAWYER_BOOKS: [
    {
      id: 'book-family',
      volume: 'VOL. I',
      spineTitle: 'FAMILY & HOME',
      category: 'Family',
      exhibitCode: 'EXHIBIT A · ROOTS',
      coverBg: '#7f1d1d',
      accentColor: '#facc15',
      title: 'The People in Her Corner',
      message:
        '[Placeholder Message: Write a heartfelt paragraph about her family — Mom, Dad, Brother — and how much warmth she carries from home.]',
      photos: [
        { label: 'Family Snapshot 01', imageUrl: '', caption: '[Placeholder: Family photo 1]' },
        { label: 'Family Snapshot 02', imageUrl: '', caption: '[Placeholder: Family photo 2]' },
      ],
    },
    {
      id: 'book-study',
      volume: 'VOL. II',
      spineTitle: 'LAW & STUDY',
      category: 'Study & Counsel',
      exhibitCode: 'EXHIBIT B · COUNSEL',
      coverBg: '#0a0a0a',
      accentColor: '#facc15',
      title: 'Case Files, Late Nights & Grit',
      message:
        '[Placeholder Message: Write about her journey as a law student, her bare acts & notes, sharp mind, and how proud you are of the lawyer she is becoming.]',
      photos: [
        { label: 'Study / College 01', imageUrl: '', caption: '[Placeholder: Law college / study photo]' },
        { label: 'Moot & Books 02', imageUrl: '', caption: '[Placeholder: Books / coat photo]' },
      ],
    },
    {
      id: 'book-food',
      volume: 'VOL. III',
      spineTitle: 'FOOD & RECIPES',
      category: 'Food',
      exhibitCode: 'EXHIBIT C · KITCHEN',
      coverBg: '#991b1b',
      accentColor: '#fde047',
      title: 'The Official Kitchen Docket',
      message:
        '[Placeholder Message: Write about how well she cooks, her favourite cravings, and why nobody can cross-examine her taste in food.]',
      photos: [
        { label: 'Chef Mode 01', imageUrl: '', caption: '[Placeholder: Dish she cooked]' },
        { label: 'Foodie Moment 02', imageUrl: '', caption: '[Placeholder: Café or dessert photo]' },
      ],
    },
    {
      id: 'book-drives',
      volume: 'VOL. IV',
      spineTitle: 'OPEN ROADS',
      category: 'Drives',
      exhibitCode: 'EXHIBIT D · WHEELS',
      coverBg: '#171717',
      accentColor: '#facc15',
      title: 'Own Keys, Own Pace',
      message:
        '[Placeholder Message: Write about her car, her love for driving, and all the miles still waiting for her.]',
      photos: [
        { label: 'Her Car 01', imageUrl: '', caption: '[Placeholder: Photo with her car]' },
        { label: 'Window Down 02', imageUrl: '', caption: '[Placeholder: Sunset drive photo]' },
      ],
    },
    {
      id: 'book-school',
      volume: 'VOL. V',
      spineTitle: 'SCHOOL & KID ERA',
      category: 'School & Childhood',
      exhibitCode: 'EXHIBIT E · ARCHIVE',
      coverBg: '#b91c1c',
      accentColor: '#fef08a',
      title: 'Before the Courtroom',
      message:
        '[Placeholder Message: Write about her school & childhood photos — how the tiny fearless kid grew into someone truly remarkable.]',
      photos: [
        { label: 'Kid Time 01', imageUrl: '', caption: '[Placeholder: Childhood photo]' },
        { label: 'School Days 02', imageUrl: '', caption: '[Placeholder: School uniform photo]' },
      ],
    },
  ],

  /** Playful Law-Student F.I.R. (First Information Report) Case Sheet */
  FIR_REPORT: {
    firNo: 'F.I.R. NO. 027 / BDAY',
    station: 'Table for You Special Chambers',
    complainant: 'Satyam (Close Friend & Co-Conspirator)',
    dateFiled: 'Midnight · Birthday Edition',
    charges: [
      {
        section: 'Sec. 101 (Birthday Act)',
        offence: 'Unlawfully brightening every room she walks into without prior warning.',
      },
      {
        section: 'Sec. 204 (Kitchen Code)',
        offence: 'Cooking dangerously good food and making everyone else look amateur.',
      },
      {
        section: 'Sec. 307 (Counsel Clause)',
        offence: 'Winning every argument with a calm smile and undefeated logic.',
      },
    ],
    bailCondition:
      'Mandatory birthday cake, one unhurried coffee catch-up, and zero exam stress tonight.',
    officerNote:
      '[Placeholder Officer Note: Add a funny or sweet inside joke here for your future advocate.]',
    /** Additional F.I.R. complaints filed by her Little Sister, Little Brother, and Friends */
    witnessComplaints: [
      {
        id: 'cmp-sister',
        filedBy: 'Little Sister',
        badge: 'EXHIBIT S-01 · SISTER',
        caseNo: 'COMPLAINT #01',
        charge: 'Sec. 12 · Sisterly Cross-Examination',
        statement:
          '[Placeholder Little Sister Complaint: e.g. "She lectures me like a High Court judge whenever I borrow her things — and somehow she is always right, so Happy Birthday!"]',
        verdict: 'Guilty of being the best elder sister',
      },
      {
        id: 'cmp-brother',
        filedBy: 'Little Brother',
        badge: 'EXHIBIT B-02 · BROTHER',
        caseNo: 'COMPLAINT #02',
        charge: 'Sec. 24 · Snack & Remote Monopoly',
        statement:
          '[Placeholder Little Brother Complaint: e.g. "Wins every house debate using law logic, takes the front seat in her car, and still saves me the best food she cooks."]',
        verdict: 'Bail denied without birthday cake',
      },
      {
        id: 'cmp-friend-1',
        filedBy: 'College & Law Friends',
        badge: 'EXHIBIT F-03 · FRIENDS',
        caseNo: 'COMPLAINT #03',
        charge: 'Sec. 45 · Unofficial Squad Lawyer',
        statement:
          '[Placeholder Friend Complaint 1: e.g. "Gives the sharpest advice in 2 minutes, never lets her friends settle for less, and makes every hangout ten times louder and warmer."]',
        verdict: 'Mandatory group treat ordered',
      },
      {
        id: 'cmp-friend-2',
        filedBy: 'Close Friends',
        badge: 'EXHIBIT F-04 · SQUAD',
        caseNo: 'COMPLAINT #04',
        charge: 'Sec. 88 · Late-Night Cravings Conspiracy',
        statement:
          '[Placeholder Friend Complaint 2: e.g. "Convinces everyone to go for late drives and food runs — and nobody has ever regretted saying yes."]',
        verdict: 'Sustained with zero objections',
      },
    ],
  },

  /** Interactive Law Locker Compartments (Legal Stickers, Case Study Notes, Hidden Photos) */
  LAW_LOCKER_COMPARTMENTS: [
    {
      id: 'lk-1',
      lockerNo: 'LOCKER 01',
      title: 'Case Study Notes',
      sealText: 'CONFIDENTIAL · STUDY',
      kind: 'notes' as const,
      tabColor: '#facc15',
      heading: 'Late Night Bare Acts & Tea',
      body: '[Placeholder Case Study Note: Write a warm note about her discipline, late-night study sessions, highlighters, and how inspiring her focus is.]',
      imageUrl: '',
      sticker: 'book' as const,
    },
    {
      id: 'lk-2',
      lockerNo: 'LOCKER 02',
      title: 'Hidden Polaroid Exhibit',
      sealText: 'EVIDENCE · PHOTO',
      kind: 'photo' as const,
      tabColor: '#dc2626',
      heading: 'Found Inside Her File',
      body: '[Placeholder Hidden Photo Caption: A favourite candid photo you tucked inside her locker.]',
      imageUrl: '',
      sticker: 'scales' as const,
    },
    {
      id: 'lk-3',
      lockerNo: 'LOCKER 03',
      title: 'Legal Stickers Vault',
      sealText: 'MASCOT KIT',
      kind: 'stickers' as const,
      tabColor: '#fffefa',
      heading: 'Drag & Stick Anywhere',
      body: 'Grab any animated mascot sticker from the tray below and stick it onto this locker or your Memory Timeline!',
      imageUrl: '',
      sticker: 'gavel' as const,
    },
    {
      id: 'lk-4',
      lockerNo: 'LOCKER 04',
      title: 'School Nostalgia Locker',
      sealText: 'CLASS ARCHIVE',
      kind: 'photo' as const,
      tabColor: '#facc15',
      heading: 'Before the Black Coat',
      body: '[Placeholder School Photo Note: Drop a funny school-era photo and memory here.]',
      imageUrl: '',
      sticker: 'owl' as const,
    },
    {
      id: 'lk-5',
      lockerNo: 'LOCKER 05',
      title: 'Family Evidence Folder',
      sealText: 'HOME · WARMTH',
      kind: 'photo' as const,
      tabColor: '#dc2626',
      heading: 'Sibling & Family Exhibit',
      body: '[Placeholder Family Note: Hidden photo with her little sister, little brother, or parents.]',
      imageUrl: '',
      sticker: 'star' as const,
    },
    {
      id: 'lk-6',
      lockerNo: 'LOCKER 06',
      title: 'Chambers Verdict',
      sealText: 'TOP SECRET',
      kind: 'notes' as const,
      tabColor: '#fffefa',
      heading: 'Final Closing Argument',
      body: '[Placeholder Note: "In every court and every year ahead, you already have people rooting for you."]',
      imageUrl: '',
      sticker: 'cap' as const,
    },
  ],

  /** Scroll-driven Center-Out Photo Reveal (1 center photo first, others glide in from left/right/up/down) */
  CAROUSEL_FEED_PHOTOS: [
    {
      id: 'cf1',
      label: 'Frame 01 · Centerpiece',
      caption: '[Placeholder: Hero photo visible alone at first]',
      imageUrl: '',
      bg: '#fef9c3',
    },
    {
      id: 'cf2',
      label: 'Frame 02 · Kid Smiles',
      caption: '[Placeholder: Childhood snapshot]',
      imageUrl: '',
      bg: '#fee2e2',
    },
    {
      id: 'cf3',
      label: 'Frame 03 · School Bench',
      caption: '[Placeholder: School era photo]',
      imageUrl: '',
      bg: '#fffefa',
    },
    {
      id: 'cf4',
      label: 'Frame 04 · Courtroom Ready',
      caption: '[Placeholder: Lawyer / college look]',
      imageUrl: '',
      bg: '#fef08a',
    },
    {
      id: 'cf5',
      label: 'Frame 05 · Kitchen Joy',
      caption: '[Placeholder: Cooking moment]',
      imageUrl: '',
      bg: '#fee2e2',
    },
    {
      id: 'cf6',
      label: 'Frame 06 · Highway Sunset',
      caption: '[Placeholder: With her car]',
      imageUrl: '',
      bg: '#f5f5f5',
    },
    {
      id: 'cf7',
      label: 'Frame 07 · Black Coat',
      caption: '[Placeholder: Law college / moot court look]',
      imageUrl: '',
      bg: '#fef9c3',
    },
    {
      id: 'cf8',
      label: 'Frame 08 · Coffee Table',
      caption: '[Placeholder: Morning coffee snap]',
      imageUrl: '',
      bg: '#fee2e2',
    },
    {
      id: 'cf9',
      label: 'Frame 09 · Sibling Chaos',
      caption: '[Placeholder: With little sister & brother]',
      imageUrl: '',
      bg: '#fffefa',
    },
    {
      id: 'cf10',
      label: 'Frame 10 · Dance Floor',
      caption: '[Placeholder: Mid-laugh dancing photo]',
      imageUrl: '',
      bg: '#fef08a',
    },
    {
      id: 'cf11',
      label: 'Frame 11 · Sunflower Mood',
      caption: '[Placeholder: Yellow outfit or sunny day]',
      imageUrl: '',
      bg: '#fee2e2',
    },
    {
      id: 'cf12',
      label: 'Frame 12 · Always Smiling',
      caption: '[Placeholder: Favourite candid portrait]',
      imageUrl: '',
      bg: '#e4e2dd',
    },
  ],

  /**
   * Draggable Sticker Pack (Built-in handmade SVG stickers + optional transparent PNG overrides!)
   * Drop any transparent PNG path (e.g. "/stickers/my-gavel.png") into pngUrl to use your own PNG stickers.
   */
  CUSTOM_STICKERS: [
    { kind: 'gavel' as const, label: 'Gavel', pngUrl: '' },
    { kind: 'book' as const, label: 'Law Book', pngUrl: '' },
    { kind: 'scales' as const, label: 'Scales', pngUrl: '' },
    { kind: 'briefcase' as const, label: 'Briefcase', pngUrl: '' },
    { kind: 'owl' as const, label: 'School Owl', pngUrl: '' },
    { kind: 'cap' as const, label: 'Grad Cap', pngUrl: '' },
    { kind: 'star' as const, label: 'A+ Star', pngUrl: '' },
    { kind: 'coffee' as const, label: 'Coffee', pngUrl: '' },
    { kind: 'car' as const, label: 'Her Car', pngUrl: '' },
  ],
};
