import { CONFIG, type CafeTrack, type PhotoTableItem, type QaBubble } from '../config';

export type InsideMediaCategory =
  | 'hero_clips'
  | 'photo_table'
  | 'timeline'
  | 'carousel'
  | 'magazine'
  | 'chambers'
  | 'foodie'
  | 'cafe_menu'
  | 'qa_notes'
  | 'legal_fir';

export type InsideMediaKind = 'photo' | 'video' | 'text';

export interface InsideMediaEntry {
  slotId: string;
  category: InsideMediaCategory;
  kind: InsideMediaKind;
  mediaUrl: string;
  tag?: string;
  title?: string;
  caption?: string;
  extra?: string;
  isPublic: boolean;
  updatedAt: number;
}

export interface CafeWishSpecial {
  id: string;
  orderNo: string;
  name: string;
  pairing: string;
  badge: string;
  wishTitle: string;
  wishText: string;
  mysteryGift: string;
  chordHz: number[];
  tag?: string;
  imageUrl?: string;
}

export interface InsideMediaSlotMeta {
  slotId: string;
  category: InsideMediaCategory;
  kind: InsideMediaKind;
  sectionLabel: string;
  slotLabel: string;
  helperText: string;
  defaultMediaUrl: string;
  defaultTag?: string;
  defaultTitle: string;
  defaultCaption: string;
  defaultExtra?: string;
  tagFieldLabel?: string;
  titleFieldLabel?: string;
  captionFieldLabel?: string;
  extraFieldLabel?: string;
}

export interface InsideCustomSectionTarget {
  id: string;
  label: string;
  prefix: string;
  category: InsideMediaCategory;
  defaultKind: InsideMediaKind;
  allowedKinds: InsideMediaKind[];
  tagLabel: string;
  tagPlaceholder: string;
  titleLabel: string;
  titlePlaceholder: string;
  captionLabel: string;
  captionPlaceholder: string;
  extraLabel?: string;
  extraPlaceholder?: string;
  helperText: string;
}

export const DEFAULT_CAFE_WISH_SPECIALS: CafeWishSpecial[] = [
  {
    id: 'espresso-morning',
    orderNo: 'NO. 01',
    name: 'Espresso Morning',
    pairing: 'Double shot · Warm cinnamon toast',
    badge: 'First Light',
    wishTitle: 'May your mornings always start calm & fearless',
    wishText:
      'Before the briefs, calls, or traffic begin — wishing you quiet sunlit mornings with coffee poured just right and zero alarms rushing you.',
    mysteryGift:
      'Curated Mystery #01: Redeemable for a surprise morning coffee run anytime this month — passenger seat reserved.',
    chordHz: [261.63, 329.63, 392.0, 493.88],
  },
  {
    id: 'moonlight-pastry',
    orderNo: 'NO. 02',
    name: 'Moonlight Pastry',
    pairing: 'Flaky brioche · Honey glaze',
    badge: 'After Hours',
    wishTitle: 'For the nights you stay up laughing past midnight',
    wishText:
      'Here is to late-night bakery cravings, long drives under yellow streetlights, and never running out of stories worth repeating.',
    mysteryGift:
      'Curated Mystery #02: Secret dessert stop queued — pick any late-night sweet spot on your birthday weekend.',
    chordHz: [293.66, 369.99, 440.0, 554.37],
  },
  {
    id: 'courtroom-latte',
    orderNo: 'NO. 03',
    name: 'Courtroom Latte',
    pairing: 'Oat milk · Extra bold roast',
    badge: 'Counsel’s Pick',
    wishTitle: 'Sharpest mind in the room, warmest heart outside it',
    wishText:
      'Whether you are cross-examining a tough problem or defending your favourite snack, may every argument break in your favour this year.',
    mysteryGift:
      'Curated Mystery #03: Official decree — you win every debate about where we eat for the next 365 days.',
    chordHz: [220.0, 277.18, 329.63, 415.3],
  },
  {
    id: 'sunlit-croissant',
    orderNo: 'NO. 04',
    name: 'Sunlit Croissant',
    pairing: 'Salted butter · Pressed sunflower',
    badge: 'House Classic',
    wishTitle: 'Brighter than every sunflower on the desk',
    wishText:
      'Wishing you a year stacked with gentle wins, easy smiles, and the kind of joy that spills over onto everyone lucky enough to sit near you.',
    mysteryGift:
      'Curated Mystery #04: Keepsake Polaroid envelope waiting at Table No. 27 with a hidden handwritten card.',
    chordHz: [329.63, 415.3, 493.88, 622.25],
  },
  {
    id: 'velvet-cocoa',
    orderNo: 'NO. 05',
    name: 'Velvet Cocoa',
    pairing: 'Dark truffle · Toasted marshmallow',
    badge: 'Comfort Cup',
    wishTitle: 'Zero stress, maximum warmth',
    wishText:
      'On days when law notes pile too high, remember you always have a warm booth waiting where nobody asks you to be serious.',
    mysteryGift:
      'Curated Mystery #05: Free pass from chores, complaints, and sibling cross-examinations all birthday week.',
    chordHz: [246.94, 311.13, 369.99, 466.16],
  },
  {
    id: 'midnight-chai',
    orderNo: 'NO. 06',
    name: 'Midnight Chai',
    pairing: 'Cardamom spice · Ginger steam',
    badge: 'Signature',
    wishTitle: 'Still the best company on any road',
    wishText:
      'From checkpoint 12 all the way to today — thank you for being unforgettable, dramatic, brilliant, and unapologetically you.',
    mysteryGift:
      'Curated Mystery #06: Grand Birthday Pour — claim your first round of chai and favourite street bites right after the credits.',
    chordHz: [349.23, 440.0, 523.25, 659.25],
  },
];

export const INSIDE_MEDIA_CATEGORY_LABELS: Record<
  InsideMediaCategory,
  { label: string; badge: string; description: string }
> = {
  hero_clips: {
    label: 'Hero, Finale & Video Clips',
    badge: 'Scenes 03, 04, 07, 08, 09, 10',
    description:
      'Opening Polaroid, Site Settings, Recipient Name & Finale Letter, Handwritten P.S., plus Cooking, Dancing, Driving & Chef Reels.',
  },
  photo_table: {
    label: 'Photo Table Cards',
    badge: 'Scene 05',
    description:
      'Draggable Polaroids on the checkered tablecloth — edit built-in ones or add new tagged Polaroids.',
  },
  timeline: {
    label: 'Memory Timeline',
    badge: 'Scrapbook Spine',
    description:
      'Milestone chapters along the stitched timeline — edit existing chapters or add new tagged milestones.',
  },
  carousel: {
    label: '35mm Wall & Shared Album',
    badge: 'Contact Sheet & Album',
    description:
      'All Contact Sheet frames, Snapshot Carousel slides, plus bulk-uploaded Shared Album prints.',
  },
  magazine: {
    label: 'Print Magazine & Open Book',
    badge: 'The Birthday Edition',
    description:
      'Cover portrait, horizontal contact-sheet cards, and all Left/Right open book spreads.',
  },
  chambers: {
    label: 'Law Library & Law Locker',
    badge: 'Chambers & Lockers',
    description:
      'Photos & notes inside Counsel Library books plus interactive Law Locker doors (and custom volumes/doors).',
  },
  foodie: {
    label: 'Foodie Favorites',
    badge: 'Scene 07 Inhaler',
    description:
      'Photos, tags, and foodie notes that puff out whenever she taps the inhaler.',
  },
  cafe_menu: {
    label: 'Café Menu & Playlist',
    badge: 'Scene 04 & Special Board',
    description:
      'Interactive Receipt Playlist tracks and all Café Wish Menu specials & mystery perks.',
  },
  qa_notes: {
    label: 'Q&A, Butterflies & Hints',
    badge: 'Desk & Inside Notes',
    description:
      'Ask Her Q&A speech bubbles, flying Butterfly sweet notes, and Desk Sticky Note hints.',
  },
  legal_fir: {
    label: 'F.I.R. Docket & Grievances',
    badge: 'Court Filings',
    description:
      'Official Birthday F.I.R. header, charges, bail condition, and sibling/friend complaints.',
  },
};

export const INSIDE_CUSTOM_SECTION_TARGETS: InsideCustomSectionTarget[] = [
  {
    id: 'photo_table_item',
    label: 'Photo Table Polaroid (Scene 05)',
    prefix: 'table-custom-',
    category: 'photo_table',
    defaultKind: 'photo',
    allowedKinds: ['photo', 'text'],
    tagLabel: 'Era / Vibe Tag (Optional)',
    tagPlaceholder: 'e.g. Road Trip · 2025',
    titleLabel: 'Polaroid Label',
    titlePlaceholder: 'e.g. evening coffee',
    captionLabel: 'Polaroid Caption / Note',
    captionPlaceholder: 'Short memory printed below or behind the frame...',
    helperText: 'Drops directly onto the draggable checkered Photo Table.',
  },
  {
    id: 'timeline_chapter',
    label: 'Memory Timeline Chapter',
    prefix: 'timeline-custom-',
    category: 'timeline',
    defaultKind: 'photo',
    allowedKinds: ['photo', 'text'],
    tagLabel: 'Scrapbook Tag (Optional)',
    tagPlaceholder: 'e.g. Milestone · Verified',
    titleLabel: 'Chapter Title',
    titlePlaceholder: 'e.g. First Moot Win',
    captionLabel: 'Scrapbook Story',
    captionPlaceholder: 'Write what happened in this chapter...',
    extraLabel: 'Chapter Badge / Year',
    extraPlaceholder: 'e.g. Chapter 06 · 2026',
    helperText: 'Appends a new pinned card along the Memory Timeline spine.',
  },
  {
    id: 'carousel_frame',
    label: '35mm Contact Sheet & Snapshot Slide',
    prefix: 'cf-custom-',
    category: 'carousel',
    defaultKind: 'photo',
    allowedKinds: ['photo'],
    tagLabel: 'Film Tag (Optional)',
    tagPlaceholder: 'e.g. KODAK PORTRA 400',
    titleLabel: 'Frame Label',
    titlePlaceholder: 'e.g. Frame 13 · Sunset Drive',
    captionLabel: 'Frame Caption',
    captionPlaceholder: 'Caption shown inside the gallery & lightbox...',
    helperText: 'Adds a new frame to the 35mm Wall and Homepage Snapshot Carousel.',
  },
  {
    id: 'shared_album_photo',
    label: 'Shared Interactive Album Print',
    prefix: 'album-',
    category: 'carousel',
    defaultKind: 'photo',
    allowedKinds: ['photo'],
    tagLabel: 'Album Tag (Optional)',
    tagPlaceholder: 'e.g. Shared Print',
    titleLabel: 'Polaroid Title',
    titlePlaceholder: 'e.g. Midnight Chai Stop',
    captionLabel: 'Memory Caption',
    captionPlaceholder: 'Added to our keepsake wall...',
    helperText: 'Appears in the Shared Interactive Album and Snapshot Carousel.',
  },
  {
    id: 'cooking_reel',
    label: 'Cooking Video Reel (Chef Gallery)',
    prefix: 'cook-custom-',
    category: 'hero_clips',
    defaultKind: 'video',
    allowedKinds: ['video'],
    tagLabel: 'Reel Tag (Optional)',
    tagPlaceholder: 'e.g. CHEF SPECIAL',
    titleLabel: 'Reel Title',
    titlePlaceholder: 'e.g. Homemade Tiramisu Night',
    captionLabel: 'Reel Caption',
    captionPlaceholder: 'Note shown below the video card...',
    extraLabel: 'Duration Label',
    extraPlaceholder: 'e.g. 0:18',
    helperText: 'Upload an MP4/WebM clip or paste a URL to add a new reel to the Chef Gallery.',
  },
  {
    id: 'foodie_card',
    label: 'Foodie Favorite Bite Card (Scene 07)',
    prefix: 'food-custom-',
    category: 'foodie',
    defaultKind: 'photo',
    allowedKinds: ['photo', 'text'],
    tagLabel: 'Craving Tag (Optional)',
    tagPlaceholder: 'e.g. Late Night Pick',
    titleLabel: 'Dish Name',
    titlePlaceholder: 'e.g. Truffle Fries',
    captionLabel: 'Side Note / Reaction',
    captionPlaceholder: 'Always gone in 3 minutes...',
    extraLabel: 'Emoji Icon (e.g. 🍟)',
    extraPlaceholder: '🍟',
    helperText: 'Puffs right out of the inhaler tray when she taps it.',
  },
  {
    id: 'magazine_card',
    label: 'Magazine Gallery Strip Card',
    prefix: 'mag-sp-custom-',
    category: 'magazine',
    defaultKind: 'photo',
    allowedKinds: ['photo', 'text'],
    tagLabel: 'Magazine Tag / Section',
    tagPlaceholder: 'e.g. 05 · Candid',
    titleLabel: 'Feature Title',
    titlePlaceholder: 'e.g. Golden Hour Espresso',
    captionLabel: 'Editorial Write-Up',
    captionPlaceholder: '2–3 lines printed underneath the photo...',
    helperText: 'Adds a new glossy print card into the Issue Contact Sheet strip.',
  },
  {
    id: 'law_book',
    label: 'Law Library Book Volume',
    prefix: 'book-custom-',
    category: 'chambers',
    defaultKind: 'photo',
    allowedKinds: ['photo', 'text'],
    tagLabel: 'Volume / Exhibit Tag',
    tagPlaceholder: 'e.g. VOL. VI · EXHIBIT F',
    titleLabel: 'Spine & Dossier Title',
    titlePlaceholder: 'e.g. MIDNIGHT BRIEFS',
    captionLabel: 'Written Dedication (Right Page)',
    captionPlaceholder: 'Write the dedicated message printed inside this book...',
    extraLabel: 'Photo Label | Category (Optional)',
    extraPlaceholder: 'e.g. Court Steps | Chambers',
    helperText: 'Adds a brand new upright volume on Counsel’s Bookshelf.',
  },
  {
    id: 'law_locker',
    label: 'Law Locker Door (Advocate’s Chambers)',
    prefix: 'locker-custom-',
    category: 'chambers',
    defaultKind: 'photo',
    allowedKinds: ['photo', 'text'],
    tagLabel: 'Seal Stamp Tag',
    tagPlaceholder: 'e.g. EXHIBIT · ARCHIVE',
    titleLabel: 'Locker Heading',
    titlePlaceholder: 'e.g. Secret Evidence Photo',
    captionLabel: 'Case Note / Photo Caption',
    captionPlaceholder: 'Hidden note revealed when she unlocks this locker door...',
    extraLabel: 'Locker Badge Title (Optional)',
    extraPlaceholder: 'e.g. LOCKER 07 · Bonus Exhibit',
    helperText: 'Adds a new interactive unlockable door to Her Law Locker cabinet.',
  },
  {
    id: 'cafe_special',
    label: 'Café Menu Special & Mystery',
    prefix: 'menu-custom-',
    category: 'cafe_menu',
    defaultKind: 'text',
    allowedKinds: ['text', 'photo'],
    tagLabel: 'Badge Tag',
    tagPlaceholder: 'e.g. Secret Brew',
    titleLabel: 'Drink or Pastry Name',
    titlePlaceholder: 'e.g. Saffron Pistachio Latte',
    captionLabel: 'Wish Headline (Line 1) & Wish Message (Line 2)',
    captionPlaceholder: 'Wish headline on line 1\nFull warm birthday wish on line 2...',
    extraLabel: 'Pairing (Line 1) & Mystery Gift (Line 2)',
    extraPlaceholder: 'Iced espresso · Cardamom shortbread\nMystery Perk: Redeemable anytime this weekend.',
    helperText: 'Adds a selectable special onto The Birthday Café Menu board.',
  },
  {
    id: 'cafe_track',
    label: 'Café Receipt Playlist Track',
    prefix: 'track-custom-',
    category: 'cafe_menu',
    defaultKind: 'text',
    allowedKinds: ['text'],
    tagLabel: 'Track Vibe Tag (Optional)',
    tagPlaceholder: 'e.g. Track 06',
    titleLabel: 'Track Title',
    titlePlaceholder: 'e.g. Highway Windows Down',
    captionLabel: 'Reason Behind the Track',
    captionPlaceholder: 'Revealed when she taps this track on the café receipt...',
    extraLabel: 'Duration (e.g. 3:08)',
    extraPlaceholder: '3:08',
    helperText: 'Adds another playable chord & sweet reason onto the Receipt Playlist.',
  },
  {
    id: 'qa_bubble',
    label: 'Ask Her Q&A Speech Bubble (Scene 06)',
    prefix: 'qa-custom-',
    category: 'qa_notes',
    defaultKind: 'text',
    allowedKinds: ['text'],
    tagLabel: 'Bubble Role ("Question" or "Answer")',
    tagPlaceholder: 'Question (or type Answer for black bubble)',
    titleLabel: 'Short Reference Label',
    titlePlaceholder: 'e.g. Bonus Q4',
    captionLabel: 'Bubble Message Text',
    captionPlaceholder: 'Type the question or her exact quote reply...',
    helperText: 'Appears in the animated Ask Her chat transcript.',
  },
  {
    id: 'butterfly_note',
    label: 'Flying Butterfly Sweet Note',
    prefix: 'butterfly-custom-',
    category: 'qa_notes',
    defaultKind: 'text',
    allowedKinds: ['text'],
    tagLabel: 'Ribbon Tag (Optional)',
    tagPlaceholder: 'e.g. Secret Wing',
    titleLabel: 'Note Heading',
    titlePlaceholder: 'e.g. Butterfly Note #5',
    captionLabel: 'Sweet Note Text',
    captionPlaceholder: 'Revealed whenever she catches a butterfly across the Photo Table...',
    helperText: 'Cycles alongside the butterfly pop-up messages.',
  },
  {
    id: 'desk_hint',
    label: 'Desk Sticky Note Hint (Lock Screen)',
    prefix: 'hint-custom-',
    category: 'qa_notes',
    defaultKind: 'text',
    allowedKinds: ['text'],
    tagLabel: 'Sticky Tag (Optional)',
    tagPlaceholder: 'e.g. Clue',
    titleLabel: 'Hint Label',
    titlePlaceholder: 'e.g. Extra Sticky Hint',
    captionLabel: 'Hint Line',
    captionPlaceholder: 'e.g. Hint: check behind the wax seal.',
    helperText: 'Cycles when clicking the yellow sticky note on the opening desk.',
  },
  {
    id: 'fir_complaint',
    label: 'Sibling & Squad Grievance Petition',
    prefix: 'fir-complaint-custom-',
    category: 'legal_fir',
    defaultKind: 'text',
    allowedKinds: ['text'],
    tagLabel: 'Exhibit Badge',
    tagPlaceholder: 'e.g. EXHIBIT F-05 · BESTIE',
    titleLabel: 'Filed By (Author)',
    titlePlaceholder: 'e.g. Childhood Best Friend',
    captionLabel: 'Sworn Statement / Quote',
    captionPlaceholder: 'Write the funny affectionate grievance here...',
    extraLabel: 'Charge (Line 1) & Relief / Verdict (Line 2)',
    extraPlaceholder: 'Sec. 99 · Stealing Everyone’s Fries\nVerdict: Guilty of iconic energy',
    helperText: 'Appends a numbered formal petition to the Grievances Court Filing.',
  },
  {
    id: 'fir_charge',
    label: 'F.I.R. Section Charge (Docket)',
    prefix: 'fir-charge-custom-',
    category: 'legal_fir',
    defaultKind: 'text',
    allowedKinds: ['text'],
    tagLabel: 'Count Tag (Optional)',
    tagPlaceholder: 'e.g. Count IV',
    titleLabel: 'Legal Section Title',
    titlePlaceholder: 'e.g. Sec. 402 (Caffeine Clause)',
    captionLabel: 'Offence Description',
    captionPlaceholder: 'e.g. Ordering iced coffee even in freezing weather.',
    helperText: 'Appends another playful legal charge to Counsel’s F.I.R. docket.',
  },
  {
    id: 'mag_book_spread',
    label: 'Magazine Open-Book Two-Page Spread',
    prefix: 'mag-book-custom-',
    category: 'magazine',
    defaultKind: 'photo',
    allowedKinds: ['photo', 'text'],
    tagLabel: 'Spread Page Badge',
    tagPlaceholder: 'e.g. SPECIAL SPREAD · BONUS PAGE',
    titleLabel: 'Spread Story Heading',
    titlePlaceholder: 'e.g. Midnight Café Sketchbook',
    captionLabel: 'Photo Caption',
    captionPlaceholder: 'Shot in warm streetlight outside the corner café.',
    extraLabel: 'Right-Page Editorial Story',
    extraPlaceholder: 'Write a dedicated magazine story printed on the right page...',
    helperText: 'Appends an extra glossy two-page spread to The Birthday Edition Open Book reader.',
  },
  {
    id: 'stereo_station',
    label: 'Midnight Drive Car Stereo Preset (Scene 08)',
    prefix: 'stereo-custom-',
    category: 'hero_clips',
    defaultKind: 'text',
    allowedKinds: ['text'],
    tagLabel: 'Station Code (e.g. FM 104.7)',
    tagPlaceholder: 'FM 104.7',
    titleLabel: 'Station Name',
    titlePlaceholder: 'Late Night Synth',
    captionLabel: 'Co-Driver Track / Vibe Note',
    captionPlaceholder: 'Windows cracked open, yellow streetlights passing by.',
    helperText: 'Adds another playable preset button to the Scene 08 Car Stereo dashboard.',
  },
];

export const CUSTOM_PREFIXES = INSIDE_CUSTOM_SECTION_TARGETS.map((t) => t.prefix);

export function isAlbumUploadSlotId(slotId: string): boolean {
  return /^album-[a-zA-Z0-9_-]{3,70}$/.test(slotId);
}

export function isCustomInsideSlotId(slotId: string): boolean {
  return CUSTOM_PREFIXES.some((prefix) => slotId.startsWith(prefix));
}

export function getCustomTargetBySlotId(
  slotId: string
): InsideCustomSectionTarget | undefined {
  return INSIDE_CUSTOM_SECTION_TARGETS.find((t) => slotId.startsWith(t.prefix));
}

export const INSIDE_MEDIA_SLOTS: InsideMediaSlotMeta[] = [
  // ── Hero, Site Behavior, Finale & Video Clips ───────────────────────────────
  {
    slotId: 'opening-polaroid',
    category: 'hero_clips',
    kind: 'photo',
    sectionLabel: 'Hero & Desk Lock Screen',
    slotLabel: 'Opening Polaroid Photo',
    helperText:
      'Shown both on the Landing Desk Polaroid and Curtain Up hero inside the film.',
    defaultMediaUrl: CONFIG.OPENING_PHOTO_URL,
    defaultTag: 'you, soon',
    defaultTitle: 'Opening Polaroid',
    defaultCaption: CONFIG.OPENING_PHOTO_CAPTION,
    tagFieldLabel: 'Desk Lock Screen Polaroid Caption (while developing)',
    titleFieldLabel: 'Slot Label',
    captionFieldLabel: 'Revealed Curtain-Up Caption',
  },
  {
    slotId: 'handwritten-note',
    category: 'hero_clips',
    kind: 'photo',
    sectionLabel: 'Scene 10 · Post-Credits',
    slotLabel: 'Handwritten Note Photo',
    helperText:
      'Upload a photo of a real handwritten letter/P.S. card (or edit the fallback P.S. note).',
    defaultMediaUrl: CONFIG.HANDWRITTEN_NOTE_URL,
    defaultTag: 'POST-CREDITS P.S.',
    defaultTitle: 'Handwritten Note',
    defaultCaption: CONFIG.POST_CREDITS_TEXT,
    tagFieldLabel: 'Epilogue Badge Tag',
    captionFieldLabel: 'Fallback Handwritten P.S. Text',
  },
  {
    slotId: 'recipient-profile',
    category: 'hero_clips',
    kind: 'text',
    sectionLabel: 'Scenes 03, 09 & 10',
    slotLabel: 'Birthday Star Name & Finale Message',
    helperText:
      'Updates her name across Hero/Book/Credits, Story Cards, your sender signature, and the Scene 09 sealed cake letter.',
    defaultMediaUrl: '',
    defaultTag: 'BIRTHDAY EDITION',
    defaultTitle: CONFIG.NAME,
    defaultCaption: CONFIG.OWNER_NAME,
    defaultExtra: CONFIG.FINAL_MESSAGE.join('\n'),
    tagFieldLabel: 'Nickname / Subtitle Tag (Optional)',
    titleFieldLabel: 'Birthday Star Name',
    captionFieldLabel: 'Host / Sender Name',
    extraFieldLabel: 'Finale Birthday Letter (one paragraph per line)',
  },
  {
    slotId: 'site-settings',
    category: 'hero_clips',
    kind: 'text',
    sectionLabel: 'Global Inside Behavior & Finale Invite',
    slotLabel: 'Coffee Invite & Photo Table Toggle',
    helperText:
      'Control the Scene 09 Coffee Invite lines and toggle visibility of Family Photo Table items.',
    defaultMediaUrl: '',
    defaultTag: CONFIG.SHOW_FAMILY_PHOTOS ? 'family:show' : 'family:hide',
    defaultTitle: CONFIG.COFFEE_INVITE_LINE,
    defaultCaption: CONFIG.NO_PRESSURE_LINE,
    defaultExtra: `showFamilyPhotos=${CONFIG.SHOW_FAMILY_PHOTOS}\nincludeCoffeeInvite=${CONFIG.INCLUDE_COFFEE_INVITE}`,
    tagFieldLabel: 'Quick Flag Note (Optional)',
    titleFieldLabel: 'Coffee Invite Question',
    captionFieldLabel: 'No-Pressure Footnote',
    extraFieldLabel:
      'Toggles (keep lines showFamilyPhotos=true/false & includeCoffeeInvite=true/false)',
  },
  {
    slotId: 'clip-cooking',
    category: 'hero_clips',
    kind: 'video',
    sectionLabel: 'Scene 04 · Café & Kitchen',
    slotLabel: 'Cooking Video Clip',
    helperText:
      'Upload an MP4/MOV/WebM clip (or paste a public video URL) for the kitchen card.',
    defaultMediaUrl: CONFIG.COOKING_VIDEO_URL,
    defaultTag: 'CHEF MODE',
    defaultTitle: 'Cooking Clip',
    defaultCaption: CONFIG.COOKING_VIDEO_CAPTION,
    tagFieldLabel: 'Clip Tag (Optional)',
    captionFieldLabel: 'Clip Caption',
  },
  {
    slotId: 'clip-dancing',
    category: 'hero_clips',
    kind: 'video',
    sectionLabel: 'Scene 04 · Café & Kitchen',
    slotLabel: 'Dancing Video Clip',
    helperText:
      'Upload an MP4/MOV/WebM clip (or paste a public video URL) for the dance floor card.',
    defaultMediaUrl: CONFIG.DANCING_VIDEO_URL,
    defaultTag: 'DANCE FLOOR',
    defaultTitle: 'Dancing Clip',
    defaultCaption: CONFIG.DANCING_VIDEO_CAPTION,
    tagFieldLabel: 'Clip Tag (Optional)',
    captionFieldLabel: 'Clip Caption',
  },
  {
    slotId: 'clip-driving',
    category: 'hero_clips',
    kind: 'video',
    sectionLabel: 'Scene 08 · Midnight Highway',
    slotLabel: 'Dashcam Driving Video Clip',
    helperText:
      'Upload an MP4/MOV/WebM driving clip for the Route 27 Polaroid frame.',
    defaultMediaUrl: CONFIG.DRIVING_VIDEO_URL,
    defaultTag: 'ROUTE 27',
    defaultTitle: 'Driving Clip',
    defaultCaption: CONFIG.DRIVING_VIDEO_CAPTION,
    tagFieldLabel: 'Clip Tag (Optional)',
    captionFieldLabel: 'Clip Caption',
  },
  {
    slotId: 'hero-copy',
    category: 'hero_clips',
    kind: 'text',
    sectionLabel: 'Scene 03 · Curtain Up Hero Copy',
    slotLabel: 'Hero Greeting, Case Tag & Doorbell Prompt',
    helperText:
      'Customizes the hero eyebrow, big greeting line, and scroll button copy inside Curtain Up.',
    defaultMediaUrl: '',
    defaultTag: 'Table for You presents · Case No. 27',
    defaultTitle: 'Happy birthday,',
    defaultCaption: 'door bell · step inside ↓',
    tagFieldLabel: 'Top Kicker Line',
    titleFieldLabel: 'Main Greeting Headline (appears above her name)',
    captionFieldLabel: 'Step-Inside Button Label',
  },
  {
    slotId: 'cafe-header',
    category: 'hero_clips',
    kind: 'text',
    sectionLabel: 'Scene 04 · Café & Kitchen Header',
    slotLabel: 'Café Section Heading & Subtitle',
    helperText: 'Edits the headline and subtitle above the Café video cards & Receipt Playlist.',
    defaultMediaUrl: '',
    defaultTag: 'THE CAFÉ & KITCHEN',
    defaultTitle: 'The café & kitchen',
    defaultCaption: 'Good tunes, great food, and even better dancing — what more do you need?',
    tagFieldLabel: 'Section Eyebrow Tag',
    titleFieldLabel: 'Section Headline',
    captionFieldLabel: 'Subtitle Line',
  },
  {
    slotId: 'photo-table-header',
    category: 'photo_table',
    kind: 'text',
    sectionLabel: 'Scene 05 · Photo Table Prompt',
    slotLabel: 'Photo Table Pause & Table Header',
    helperText: 'Controls the headline and quiet pause note shown around the checkered tablecloth.',
    defaultMediaUrl: '',
    defaultTag: 'PHOTO TABLE · DRAG TO ARRANGE',
    defaultTitle: 'A quiet table of snapshots',
    defaultCaption: 'Just a quiet second to look through the table.',
    tagFieldLabel: 'Table Eyebrow Tag',
    titleFieldLabel: 'Table Heading',
    captionFieldLabel: 'Pause / Subtitle Note',
  },
  {
    slotId: 'interactive-album-header',
    category: 'carousel',
    kind: 'text',
    sectionLabel: 'Shared Keepsake Album Wall',
    slotLabel: 'Interactive Album Title & Subtitle',
    helperText: 'Updates the heading and caption above the Shared Interactive Photo Album.',
    defaultMediaUrl: '',
    defaultTag: 'SHARED KEEPSAKE WALL',
    defaultTitle: 'Pin Your Own Memories',
    defaultCaption: 'Every print pinned here becomes part of her permanent birthday table.',
    tagFieldLabel: 'Album Badge',
    titleFieldLabel: 'Album Headline',
    captionFieldLabel: 'Album Subtitle',
  },
  {
    slotId: 'mag-meta',
    category: 'magazine',
    kind: 'text',
    sectionLabel: 'The Birthday Edition · Masthead',
    slotLabel: 'Magazine Title & Subtitle',
    helperText: 'Edits the top print masthead title and subtitle above the Magazine cover & Open Book.',
    defaultMediaUrl: '',
    defaultTag: CONFIG.MAGAZINE_ISSUE.issueNo,
    defaultTitle: CONFIG.MAGAZINE_ISSUE.title,
    defaultCaption: CONFIG.MAGAZINE_ISSUE.subtitle,
    tagFieldLabel: 'Issue Stamp Badge',
    titleFieldLabel: 'Magazine Title',
    captionFieldLabel: 'Magazine Subtitle',
  },
  {
    slotId: 'drive-header',
    category: 'hero_clips',
    kind: 'text',
    sectionLabel: 'Scene 08 · Midnight Highway Copy',
    slotLabel: 'Highway Headline, Badge & Glovebox Title',
    helperText: 'Edits the Scene 08 midnight drive headline, route badge, and stereo card title.',
    defaultMediaUrl: '',
    defaultTag: 'ROUTE 27 · BIRTHDAY EXPRESS',
    defaultTitle: 'Her keys, open highway.',
    defaultCaption: 'Windows down, zero destination, all the best songs queued up',
    defaultExtra: 'Glovebox Log · Co-Driver Notes',
    tagFieldLabel: 'Route Badge Label',
    titleFieldLabel: 'Highway Headline',
    captionFieldLabel: 'Highway Subtitle',
    extraFieldLabel: 'Glovebox Card Header',
  },
  {
    slotId: 'stereo-fm983',
    category: 'hero_clips',
    kind: 'text',
    sectionLabel: 'Scene 08 · Car Stereo Station #1',
    slotLabel: 'FM 98.3 Midnight Cruise',
    helperText: 'First clickable radio station button inside the Scene 08 Highway dashboard.',
    defaultMediaUrl: '',
    defaultTag: 'FM 98.3',
    defaultTitle: 'Midnight Cruise',
    defaultCaption: 'Low bass hum, open stretch, and zero traffic lights ahead.',
    tagFieldLabel: 'Frequency / Code',
    titleFieldLabel: 'Station Name',
    captionFieldLabel: 'Track / Atmosphere Note',
  },
  {
    slotId: 'stereo-aux02',
    category: 'hero_clips',
    kind: 'text',
    sectionLabel: 'Scene 08 · Car Stereo Station #2',
    slotLabel: 'AUX 02 Songs She Hums',
    helperText: 'Second clickable radio station button inside the Scene 08 Highway dashboard.',
    defaultMediaUrl: '',
    defaultTag: 'AUX 02',
    defaultTitle: 'Songs She Hums',
    defaultCaption: 'Queue stacked with your favorite sing-along verses.',
    tagFieldLabel: 'Frequency / Code',
    titleFieldLabel: 'Station Name',
    captionFieldLabel: 'Track / Atmosphere Note',
  },
  {
    slotId: 'stereo-am270',
    category: 'hero_clips',
    kind: 'text',
    sectionLabel: 'Scene 08 · Car Stereo Station #3',
    slotLabel: 'AM 270 Coffee Stop Ahead',
    helperText: 'Third clickable radio station button inside the Scene 08 Highway dashboard.',
    defaultMediaUrl: '',
    defaultTag: 'AM 270',
    defaultTitle: 'Coffee Stop Ahead',
    defaultCaption: 'Pulling over for late-night espresso & fries at mile marker 27.',
    tagFieldLabel: 'Frequency / Code',
    titleFieldLabel: 'Station Name',
    captionFieldLabel: 'Track / Atmosphere Note',
  },
  {
    slotId: 'cake-finale-header',
    category: 'hero_clips',
    kind: 'text',
    sectionLabel: 'Scene 09 · Birthday Cake Candle Reveal',
    slotLabel: 'Cake Section Kicker, Title & Blow Prompt',
    helperText: 'Edits text on the interactive candle cake finale before opening the letter.',
    defaultMediaUrl: '',
    defaultTag: 'MAKE A WISH',
    defaultTitle: 'Happy birthday,',
    defaultCaption: 'Wish made — open your cake letter',
    defaultExtra: 'Tap every candle flame to blow them out.',
    tagFieldLabel: 'Cake Kicker Label',
    titleFieldLabel: 'Birthday Greeting Title',
    captionFieldLabel: 'Candles-Out Win Prompt',
    extraFieldLabel: 'Candle Prompt Instruction',
  },
  {
    slotId: 'credits-playbill',
    category: 'hero_clips',
    kind: 'text',
    sectionLabel: 'Scene 10 · Playbill Credits & Reply Card',
    slotLabel: 'Closing Credits Playbill & Postcard Reply',
    helperText:
      'Customizes closing credits cast lines and the optional Reply Postcard heading & quick buttons.',
    defaultMediaUrl: '',
    defaultTag: 'Directed & baked with affection',
    defaultTitle: 'Want to send a quick note back? (totally optional)',
    defaultCaption: 'Thank you! | Loved this! | Texting you right now',
    defaultExtra:
      'Cast: a sunflower, a rose, a car\nMusic: songs she hums\nKitchen: her recipes\nChambers: future advocate',
    tagFieldLabel: 'Playbill Top Role Line',
    titleFieldLabel: 'Postcard Heading',
    captionFieldLabel: 'Quick Reply Chips (separated by |)',
    extraFieldLabel: 'Credit Rows (Label: Value, one per line)',
  },
  {
    slotId: 'chambers-header',
    category: 'chambers',
    kind: 'text',
    sectionLabel: 'Advocate’s Library & Lockers Header',
    slotLabel: 'Counsel Chambers Intro & Mascot Welcome',
    helperText: 'Updates the section heading and Owl/Cap mascot welcome note in Lawyer Library.',
    defaultMediaUrl: '',
    defaultTag: 'ADVOCATE’S CHAMBERS · CASE FILES',
    defaultTitle: 'Counsel’s Library & Briefs',
    defaultCaption: 'Pull any bound volume off the shelf to read its exhibit card.',
    defaultExtra: 'Counsel is in chambers — every memory here is admitted into permanent evidence.',
    tagFieldLabel: 'Chambers Eyebrow Tag',
    titleFieldLabel: 'Library Headline',
    captionFieldLabel: 'Library Subtitle',
    extraFieldLabel: 'Owl Mascot Welcome Toast',
  },
  {
    slotId: 'fir-preamble',
    category: 'legal_fir',
    kind: 'text',
    sectionLabel: 'The Grievances Section Copy',
    slotLabel: 'Grievances Petition Masthead & Decree',
    helperText: 'Customizes the Grievances Petition Court banner above the sibling/squad petitions.',
    defaultMediaUrl: '',
    defaultTag: 'OFFICIAL BIRTHDAY COURT FILING',
    defaultTitle: 'The Grievances Docket',
    defaultCaption: 'Sworn affectionate affidavits submitted by friends & family before midnight.',
    defaultExtra: 'By Order of Table No. 27 · No Objections Sustained',
    tagFieldLabel: 'Court Filing Badge',
    titleFieldLabel: 'Grievances Title',
    captionFieldLabel: 'Preamble / Intro Line',
    extraFieldLabel: 'Closing Court Decree',
  },
  ...CONFIG.COOKING_GALLERY.map((clip, i) => ({
    slotId: clip.id,
    category: 'hero_clips' as const,
    kind: 'video' as const,
    sectionLabel: `Scene 07 · Cooking Reel #${i + 1}`,
    slotLabel: clip.title,
    helperText:
      'Upload an MP4/MOV/WebM reel or paste a video URL for the Foodie Cooking Gallery.',
    defaultMediaUrl: clip.videoUrl,
    defaultTag: `REEL #${i + 1}`,
    defaultTitle: clip.title,
    defaultCaption: clip.caption,
    defaultExtra: clip.duration,
    tagFieldLabel: 'Reel Tag (Optional)',
    titleFieldLabel: 'Reel Title',
    captionFieldLabel: 'Reel Caption',
    extraFieldLabel: 'Duration Label (e.g. 0:14)',
  })),

  // ── Scene 05 · Photo Table (6 draggable Polaroids) ──────────────────────────
  ...CONFIG.PHOTO_TABLE_ITEMS.map((item) => ({
    slotId: `table-${item.id}`,
    category: 'photo_table' as const,
    kind: 'photo' as const,
    sectionLabel: 'Scene 05 · Photo Table',
    slotLabel: `Table Polaroid · ${item.label}`,
    helperText: 'Appears on the interactive draggable Photo Table.',
    defaultMediaUrl: item.imageUrl || '',
    defaultTag: item.era.toUpperCase(),
    defaultTitle: item.label,
    defaultCaption: item.caption,
    tagFieldLabel: 'Tag / Era Sticker (Optional)',
    titleFieldLabel: 'Polaroid Label',
    captionFieldLabel: 'Polaroid Note',
  })),

  // ── Memory Timeline (5 scrapbook chapters) ──────────────────────────────────
  ...CONFIG.MEMORY_TIMELINE.map((m, idx) => ({
    slotId: `timeline-${m.id}`,
    category: 'timeline' as const,
    kind: 'photo' as const,
    sectionLabel: `Chapter #${String(idx + 1).padStart(2, '0')} · Memory Timeline`,
    slotLabel: m.year,
    helperText: 'Pinned along the vertical stitched Scrapbook Memory Timeline.',
    defaultMediaUrl: m.imageUrl,
    defaultTag: '',
    defaultTitle: m.title,
    defaultCaption: m.caption,
    defaultExtra: m.year,
    tagFieldLabel: 'Tag Pill / Location (Optional)',
    titleFieldLabel: 'Chapter Title',
    captionFieldLabel: 'Scrapbook Memory',
    extraFieldLabel: 'Chapter Badge / Era',
  })),

  // ── Carousel Contact Sheet (12 frames) ──────────────────────────────────────
  ...CONFIG.CAROUSEL_FEED_PHOTOS.map((cf, idx) => ({
    slotId: `cf-${cf.id}`,
    category: 'carousel' as const,
    kind: 'photo' as const,
    sectionLabel: `35mm Contact Sheet · #${String(idx + 1).padStart(2, '0')}`,
    slotLabel: cf.label,
    helperText:
      idx === 0
        ? 'Centerpiece frame in the Contact Sheet wall, filmstrip marquee, and Interactive Album.'
        : 'Surrounding frame in the Contact Sheet wall & filmstrip marquee.',
    defaultMediaUrl: cf.imageUrl,
    defaultTag: '',
    defaultTitle: cf.label,
    defaultCaption: cf.caption,
    tagFieldLabel: 'Tag Badge (Optional)',
    titleFieldLabel: 'Frame Label',
    captionFieldLabel: 'Frame Caption',
  })),

  // ── Print Zine / Magazine & Open Book ───────────────────────────────────────
  {
    slotId: 'mag-cover',
    category: 'magazine',
    kind: 'photo',
    sectionLabel: 'The Birthday Edition · Cover',
    slotLabel: 'Magazine Cover Portrait',
    helperText:
      'Lead portrait shown when she opens The Birthday Edition magazine.',
    defaultMediaUrl: CONFIG.MAGAZINE_ISSUE.coverImageUrl,
    defaultTag: CONFIG.MAGAZINE_ISSUE.issueNo,
    defaultTitle: CONFIG.MAGAZINE_ISSUE.coverCaption,
    defaultCaption: CONFIG.MAGAZINE_ISSUE.coverNote,
    defaultExtra: CONFIG.MAGAZINE_ISSUE.pullQuote,
    tagFieldLabel: 'Issue Badge Tag',
    titleFieldLabel: 'Cover Photo Caption',
    captionFieldLabel: 'Cover Editorial Story',
    extraFieldLabel: 'Pull Quote',
  },
  ...CONFIG.MAGAZINE_ISSUE.spreads.map((sp) => ({
    slotId: `mag-sp-${sp.id}`,
    category: 'magazine' as const,
    kind: 'photo' as const,
    sectionLabel: `Magazine Contact Strip · ${sp.tag}`,
    slotLabel: sp.title,
    helperText: 'Displayed in the horizontally scrollable magazine gallery strip.',
    defaultMediaUrl: sp.imageUrl,
    defaultTag: sp.tag,
    defaultTitle: sp.title,
    defaultCaption: sp.body,
    defaultExtra: sp.tag,
    tagFieldLabel: 'Section Tag',
    titleFieldLabel: 'Card Title',
    captionFieldLabel: 'Write-up',
  })),
  ...CONFIG.MAGAZINE_ISSUE.bookSpreads.flatMap((sp) => [
    {
      slotId: `mag-${sp.id}-left`,
      category: 'magazine' as const,
      kind: 'photo' as const,
      sectionLabel: `Open Book Pages ${sp.leftPageNo}–${sp.rightPageNo} · Left`,
      slotLabel: `Page ${sp.leftPageNo} · ${sp.left.heading}`,
      helperText: 'Left page portrait & note inside the Open Book reader.',
      defaultMediaUrl: sp.left.imageUrl,
      defaultTag: sp.left.tag,
      defaultTitle: sp.left.heading,
      defaultCaption: sp.left.caption,
      defaultExtra: sp.left.note,
      tagFieldLabel: 'Page Tag',
      titleFieldLabel: 'Page Heading',
      captionFieldLabel: 'Photo Caption',
      extraFieldLabel: 'Left Page Story',
    },
    {
      slotId: `mag-${sp.id}-right`,
      category: 'magazine' as const,
      kind: 'photo' as const,
      sectionLabel: `Open Book Pages ${sp.leftPageNo}–${sp.rightPageNo} · Right`,
      slotLabel: `Page ${sp.rightPageNo} · ${sp.right.heading}`,
      helperText: 'Right page photo & editorial note inside the Open Book reader.',
      defaultMediaUrl: sp.right.imageUrl,
      defaultTag: sp.right.tag,
      defaultTitle: sp.right.heading,
      defaultCaption: sp.right.caption,
      defaultExtra: sp.right.note,
      tagFieldLabel: 'Page Tag',
      titleFieldLabel: 'Page Heading',
      captionFieldLabel: 'Photo Caption',
      extraFieldLabel: 'Right Page Editorial',
    },
  ]),

  // ── Counsel's Library Books & Law Lockers ───────────────────────────────────
  ...CONFIG.LAWYER_BOOKS.flatMap((book) => [
    ...book.photos.map((ph, idx) => ({
      slotId: `chambers-${book.id}-${idx}`,
      category: 'chambers' as const,
      kind: 'photo' as const,
      sectionLabel: `${book.volume} · ${book.category}`,
      slotLabel: `${book.spineTitle} — ${ph.label}`,
      helperText:
        'Pasted inside the left page when she pulls this volume off the shelf.',
      defaultMediaUrl: ph.imageUrl,
      defaultTag: '',
      defaultTitle: ph.label,
      defaultCaption: ph.caption,
      tagFieldLabel: 'Exhibit Tag (Optional)',
      titleFieldLabel: 'Snapshot Label',
      captionFieldLabel: 'Photo Caption',
    })),
    {
      slotId: `chambers-msg-${book.id}`,
      category: 'chambers' as const,
      kind: 'text' as const,
      sectionLabel: `${book.volume} · ${book.category} Note`,
      slotLabel: `${book.spineTitle} — Written Dossier`,
      helperText:
        'Right-page written dedication when she pulls this volume off the shelf.',
      defaultMediaUrl: '',
      defaultTag: book.exhibitCode,
      defaultTitle: book.title,
      defaultCaption: book.message,
      tagFieldLabel: 'Exhibit Stamp Tag',
      titleFieldLabel: 'Dossier Title',
      captionFieldLabel: 'Written Message',
    },
  ]),
  ...CONFIG.LAW_LOCKER_COMPARTMENTS.map((comp) => ({
    slotId: `locker-${comp.id}`,
    category: 'chambers' as const,
    kind: comp.kind === 'photo' ? ('photo' as const) : ('text' as const),
    sectionLabel: `${comp.lockerNo} · ${comp.title}`,
    slotLabel: `Law Locker — ${comp.heading}`,
    helperText:
      comp.kind === 'photo'
        ? 'Hidden Polaroid & note revealed inside this steel locker door.'
        : 'Case note card revealed inside this steel locker door.',
    defaultMediaUrl: comp.imageUrl || '',
    defaultTag: comp.sealText,
    defaultTitle: comp.heading,
    defaultCaption: comp.body,
    tagFieldLabel: 'Locker Seal Tag',
    titleFieldLabel: 'Compartment Heading',
    captionFieldLabel: 'Note / Photo Caption',
  })),

  // ── Foodie Favorites (6 cards) ──────────────────────────────────────────────
  ...CONFIG.FAVORITE_FOODS.map((food, idx) => ({
    slotId: `food-${idx}`,
    category: 'foodie' as const,
    kind: 'photo' as const,
    sectionLabel: `Foodie Card #${idx + 1}`,
    slotLabel: `${food.icon} ${food.label}`,
    helperText: 'Puffs out from the inhaler in Scene 07 (Foodie).',
    defaultMediaUrl: food.imageUrl || '',
    defaultTag: '',
    defaultTitle: food.label,
    defaultCaption: food.note,
    defaultExtra: food.icon,
    tagFieldLabel: 'Craving Tag (Optional)',
    titleFieldLabel: 'Dish Name',
    captionFieldLabel: 'Side Note',
    extraFieldLabel: 'Emoji Icon (when no photo)',
  })),

  // ── Café Receipt Playlist & Wish Menu ───────────────────────────────────────
  ...CONFIG.CAFE_TRACKS.map((track, idx) => ({
    slotId: `track-${track.id}`,
    category: 'cafe_menu' as const,
    kind: 'text' as const,
    sectionLabel: `Café Receipt Track #${idx + 1}`,
    slotLabel: track.title,
    helperText: 'Displayed on the interactive Receipt Menu Playlist in Scene 04.',
    defaultMediaUrl: '',
    defaultTag: `Track 0${idx + 1}`,
    defaultTitle: track.title,
    defaultCaption: track.reason,
    defaultExtra: track.duration,
    tagFieldLabel: 'Track Tag (Optional)',
    titleFieldLabel: 'Track Title',
    captionFieldLabel: 'Reason Behind the Track',
    extraFieldLabel: 'Duration (e.g. 3:14)',
  })),
  ...DEFAULT_CAFE_WISH_SPECIALS.map((sp) => ({
    slotId: `menu-${sp.id}`,
    category: 'cafe_menu' as const,
    kind: 'text' as const,
    sectionLabel: `Café Wish Menu · ${sp.orderNo}`,
    slotLabel: sp.name,
    helperText: 'Interactive cup or pastry special on The Birthday Café Menu board.',
    defaultMediaUrl: '',
    defaultTag: sp.badge,
    defaultTitle: sp.name,
    defaultCaption: `${sp.wishTitle}\n${sp.wishText}`,
    defaultExtra: `${sp.pairing}\n${sp.mysteryGift}`,
    tagFieldLabel: 'Menu Badge Tag',
    titleFieldLabel: 'Item Name',
    captionFieldLabel: 'Wish Title (Line 1) & Wish Text (Line 2)',
    extraFieldLabel: 'Pairing Subtitle (Line 1) & Mystery Gift (Line 2)',
  })),

  // ── Ask Her Q&A, Butterflies & Desk Sticky Hints ────────────────────────────
  ...CONFIG.QA_ITEMS.map((msg, idx) => ({
    slotId: `qa-${msg.id}`,
    category: 'qa_notes' as const,
    kind: 'text' as const,
    sectionLabel: `Scene 06 · Ask Her #${idx + 1}`,
    slotLabel: msg.kind === 'a' ? `Her Reply Bubble (${msg.id})` : `Question Bubble (${msg.id})`,
    helperText: 'Speech bubble revealed in Scene 06 (Ask Her). Tag "Answer" makes it black.',
    defaultMediaUrl: '',
    defaultTag: msg.kind === 'a' ? 'Answer' : 'Question',
    defaultTitle: msg.kind === 'a' ? `Answer ${msg.id}` : `Question ${msg.id}`,
    defaultCaption: msg.text,
    tagFieldLabel: 'Bubble Style ("Question" or "Answer")',
    titleFieldLabel: 'Internal Label',
    captionFieldLabel: 'Speech Bubble Text',
  })),
  ...CONFIG.BUTTERFLY_NOTES.map((note, idx) => ({
    slotId: `butterfly-${idx}`,
    category: 'qa_notes' as const,
    kind: 'text' as const,
    sectionLabel: `Scene 05 · Butterfly #${idx + 1}`,
    slotLabel: `Butterfly Sweet Note #${idx + 1}`,
    helperText: 'Pop-up note shown when catching butterflies above the Photo Table.',
    defaultMediaUrl: '',
    defaultTag: `Butterfly #${idx + 1}`,
    defaultTitle: `Butterfly Note #${idx + 1}`,
    defaultCaption: note,
    tagFieldLabel: 'Ribbon Tag (Optional)',
    titleFieldLabel: 'Modal Sub-Header',
    captionFieldLabel: 'Sweet Note Message',
  })),
  ...CONFIG.HINT_LINES.map((hint, idx) => ({
    slotId: `hint-${idx}`,
    category: 'qa_notes' as const,
    kind: 'text' as const,
    sectionLabel: `Lock Screen · Sticky Hint #${idx + 1}`,
    slotLabel: `Desk Sticky Note Line #${idx + 1}`,
    helperText: 'Hint shown when she taps the yellow sticky note on the opening Desk.',
    defaultMediaUrl: '',
    defaultTag: `Hint #${idx + 1}`,
    defaultTitle: `Sticky Hint #${idx + 1}`,
    defaultCaption: hint,
    tagFieldLabel: 'Tag (Optional)',
    titleFieldLabel: 'Label',
    captionFieldLabel: 'Sticky Note Hint Text',
  })),

  // ── Lawyer F.I.R. Docket & Grievances ───────────────────────────────────────
  {
    slotId: 'fir-header',
    category: 'legal_fir',
    kind: 'text',
    sectionLabel: 'Counsel Docket · Header & Bail',
    slotLabel: 'F.I.R. Number, Complainant & Bail Condition',
    helperText: 'Updates the official First Information Report docket & Grievances date.',
    defaultMediaUrl: '',
    defaultTag: CONFIG.FIR_REPORT.firNo,
    defaultTitle: CONFIG.FIR_REPORT.complainant,
    defaultCaption: CONFIG.FIR_REPORT.bailCondition,
    defaultExtra: `${CONFIG.FIR_REPORT.dateFiled}\n${CONFIG.FIR_REPORT.officerNote}`,
    tagFieldLabel: 'F.I.R. Number',
    titleFieldLabel: 'Complainant Line',
    captionFieldLabel: 'Mandatory Bail Condition',
    extraFieldLabel: 'Date Filed (Line 1) & Officer Note (Line 2)',
  },
  ...CONFIG.FIR_REPORT.charges.map((ch, idx) => ({
    slotId: `fir-charge-${idx}`,
    category: 'legal_fir' as const,
    kind: 'text' as const,
    sectionLabel: `F.I.R. Count #${idx + 1}`,
    slotLabel: ch.section,
    helperText: 'Legal offence line listed inside Counsel’s F.I.R. docket.',
    defaultMediaUrl: '',
    defaultTag: `Count 0${idx + 1}`,
    defaultTitle: ch.section,
    defaultCaption: ch.offence,
    tagFieldLabel: 'Count Tag (Optional)',
    titleFieldLabel: 'Section Title',
    captionFieldLabel: 'Offence Statement',
  })),
  ...CONFIG.FIR_REPORT.witnessComplaints.map((cmp, idx) => ({
    slotId: `fir-complaint-${cmp.id}`,
    category: 'legal_fir' as const,
    kind: 'text' as const,
    sectionLabel: `Grievance Petition #${idx + 1}`,
    slotLabel: `${cmp.filedBy} (${cmp.caseNo})`,
    helperText: 'Formal affectionate complaint rendered inside The Grievances & Sibling F.I.R.',
    defaultMediaUrl: '',
    defaultTag: cmp.badge,
    defaultTitle: cmp.filedBy,
    defaultCaption: cmp.statement,
    defaultExtra: `${cmp.charge}\n${cmp.verdict}`,
    tagFieldLabel: 'Exhibit Badge',
    titleFieldLabel: 'Petitioner / Filed By',
    captionFieldLabel: 'Sworn Statement / Quote',
    extraFieldLabel: 'Charge Under (Line 1) & Relief / Verdict (Line 2)',
  })),
];

export const INSIDE_SLOT_META_MAP: Record<string, InsideMediaSlotMeta> =
  Object.fromEntries(INSIDE_MEDIA_SLOTS.map((slot) => [slot.slotId, slot]));

export function customEntryToSlotMeta(
  entry: InsideMediaEntry
): InsideMediaSlotMeta {
  const target = getCustomTargetBySlotId(entry.slotId);
  return {
    slotId: entry.slotId,
    category: entry.category,
    kind: entry.kind,
    sectionLabel: target ? `Custom · ${target.label}` : 'Custom Entry',
    slotLabel: entry.title?.trim() || entry.tag?.trim() || entry.slotId,
    helperText: target?.helperText || 'Custom item added from Host Studio.',
    defaultMediaUrl: '',
    defaultTag: entry.tag ?? '',
    defaultTitle: entry.title ?? '',
    defaultCaption: entry.caption ?? '',
    defaultExtra: entry.extra ?? '',
    tagFieldLabel: target?.tagLabel || 'Tag / Badge (Optional)',
    titleFieldLabel: target?.titleLabel || 'Title',
    captionFieldLabel: target?.captionLabel || 'Text / Caption',
    extraFieldLabel: target?.extraLabel || 'Extra Details (Optional)',
  };
}

export function sanitizeInsideSlotId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{2,80}$/.test(trimmed)) return null;
  return trimmed;
}

export function normalizeInsideMediaEntry(
  raw: Partial<InsideMediaEntry> | null | undefined
): InsideMediaEntry | null {
  if (!raw) return null;
  const slotId = sanitizeInsideSlotId(raw.slotId);
  if (!slotId) return null;

  const meta = INSIDE_SLOT_META_MAP[slotId];
  const target = getCustomTargetBySlotId(slotId);
  const validCategories: InsideMediaCategory[] = [
    'hero_clips',
    'photo_table',
    'timeline',
    'carousel',
    'magazine',
    'chambers',
    'foodie',
    'cafe_menu',
    'qa_notes',
    'legal_fir',
  ];
  const category: InsideMediaCategory =
    typeof raw.category === 'string' &&
    validCategories.includes(raw.category as InsideMediaCategory)
      ? (raw.category as InsideMediaCategory)
      : meta?.category ??
        target?.category ??
        (isAlbumUploadSlotId(slotId) ? 'carousel' : 'hero_clips');

  const kind: InsideMediaKind =
    raw.kind === 'video' || raw.kind === 'text' || raw.kind === 'photo'
      ? raw.kind
      : meta?.kind ?? target?.defaultKind ?? 'photo';

  const mediaUrl = typeof raw.mediaUrl === 'string' ? raw.mediaUrl.trim() : '';

  return {
    slotId,
    category,
    kind,
    mediaUrl,
    ...(typeof raw.tag === 'string' ? { tag: raw.tag.slice(0, 120) } : {}),
    ...(typeof raw.title === 'string' ? { title: raw.title.slice(0, 180) } : {}),
    ...(typeof raw.caption === 'string'
      ? { caption: raw.caption.slice(0, 2000) }
      : {}),
    ...(typeof raw.extra === 'string' ? { extra: raw.extra.slice(0, 3000) } : {}),
    isPublic: raw.isPublic !== false,
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : Date.now(),
  };
}

export function insideMediaListToMap(
  list: Array<Partial<InsideMediaEntry>> | null | undefined
): Record<string, InsideMediaEntry> {
  const out: Record<string, InsideMediaEntry> = {};
  if (!Array.isArray(list)) return out;
  for (const item of list) {
    const normalized = normalizeInsideMediaEntry(item);
    if (!normalized) continue;
    const prev = out[normalized.slotId];
    if (!prev || normalized.updatedAt >= prev.updatedAt) {
      out[normalized.slotId] = normalized;
    }
  }
  return out;
}

export function mergeInsideMediaMaps(
  base: Record<string, InsideMediaEntry>,
  incoming: Record<string, InsideMediaEntry>
): Record<string, InsideMediaEntry> {
  const out: Record<string, InsideMediaEntry> = { ...base };
  for (const [k, v] of Object.entries(incoming)) {
    const prev = out[k];
    if (!prev || v.updatedAt >= prev.updatedAt) {
      out[k] = v;
    }
  }
  return out;
}

export async function compressInsidePhotoImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose a PNG, JPG, or WebP image file.');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = objectUrl;
    });

    const attempts = [
      { maxDim: 900, quality: 0.84 },
      { maxDim: 760, quality: 0.74 },
      { maxDim: 620, quality: 0.62 },
    ];

    for (const attempt of attempts) {
      const scale = Math.min(
        1,
        attempt.maxDim / Math.max(img.width || 1, img.height || 1)
      );
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
      if (dataUrl.length <= 320_000) {
        return dataUrl;
      }
    }

    throw new Error(
      'Image is still over 320 KB after compression. Try a smaller photo.'
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function splitLines(
  raw: string | undefined,
  fallbackFirst: string,
  fallbackSecond: string
): [string, string] {
  if (!raw || !raw.trim()) return [fallbackFirst, fallbackSecond];
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return [fallbackFirst, fallbackSecond];
  if (lines.length === 1) return [lines[0], fallbackSecond];
  return [lines[0], lines.slice(1).join(' ')];
}

function listCustomEntries(
  map: Record<string, InsideMediaEntry>,
  prefix: string
): InsideMediaEntry[] {
  return Object.values(map)
    .filter((e) => e.slotId.startsWith(prefix))
    .sort((a, b) => a.updatedAt - b.updatedAt);
}

// ── Resolvers (merge CONFIG defaults + insideMedia overrides + custom items) ───

export function resolveOpeningPolaroid(
  map: Record<string, InsideMediaEntry> = {},
  fallbackOpeningPhotoUrl?: string | null
): { imageUrl: string; caption: string; deskCaption: string } {
  const entry = map['opening-polaroid'];
  const imageUrl =
    (entry?.mediaUrl && entry.mediaUrl.trim()) ||
    (fallbackOpeningPhotoUrl && fallbackOpeningPhotoUrl.trim()) ||
    CONFIG.OPENING_PHOTO_URL;
  const caption =
    entry?.caption && entry.caption.trim()
      ? entry.caption.trim()
      : CONFIG.OPENING_PHOTO_CAPTION;
  const deskCaption =
    entry?.tag && entry.tag.trim() ? entry.tag.trim() : 'you, soon';
  return { imageUrl, caption, deskCaption };
}

export interface SiteBehaviorSettings {
  showFamilyPhotos: boolean;
  includeCoffeeInvite: boolean;
  showHero: boolean;
  showCafeAndMenu: boolean;
  showPhotoTable: boolean;
  showMemoryTimeline: boolean;
  showLawLocker: boolean;
  showAskHer: boolean;
  showCarousel: boolean;
  showMagazine: boolean;
  showInteractiveAlbum: boolean;
  showLawyerChambers: boolean;
  showGrievances: boolean;
  showFoodie: boolean;
  showDrive: boolean;
  showCakeAndCredits: boolean;
  coffeeInviteLine: string;
  noPressureLine: string;
}

export const MAIN_SECTION_VISIBILITY_KEYS = [
  { key: 'showHero', label: 'Scene 03 · Curtain Up Hero' },
  { key: 'showCafeAndMenu', label: 'Scene 04 · Café, Playlist & Menu' },
  { key: 'showPhotoTable', label: 'Scene 05 · Photo Table Polaroids' },
  { key: 'showMemoryTimeline', label: 'Scrapbook Memory Timeline' },
  { key: 'showLawLocker', label: 'Steel Law Locker Cabinets' },
  { key: 'showAskHer', label: 'Scene 06 · Ask Her Q&A Transcript' },
  { key: 'showCarousel', label: '35mm Contact Sheet & Carousel' },
  { key: 'showMagazine', label: 'The Birthday Edition Magazine & Book' },
  { key: 'showInteractiveAlbum', label: 'Shared Interactive Keepsake Album' },
  { key: 'showLawyerChambers', label: 'Advocate’s Bookshelf & F.I.R.' },
  { key: 'showGrievances', label: 'The Grievances Petitions' },
  { key: 'showFoodie', label: 'Scene 07 · Foodie Inhaler & Reels' },
  { key: 'showDrive', label: 'Scene 08 · Midnight Highway & Stereo' },
  { key: 'showCakeAndCredits', label: 'Scenes 09–10 · Cake Finale & Credits' },
] as const;

function parseBoolFlag(rawExtra: string, key: string, defaultVal: boolean): boolean {
  const re = new RegExp(`${key}\\s*=\\s*(true|false)`, 'i');
  const m = re.exec(rawExtra);
  if (!m) return defaultVal;
  return m[1].toLowerCase() === 'true';
}

export function serializeSiteBehaviorExtra(settings: SiteBehaviorSettings): string {
  return [
    `showFamilyPhotos=${settings.showFamilyPhotos}`,
    `includeCoffeeInvite=${settings.includeCoffeeInvite}`,
    ...MAIN_SECTION_VISIBILITY_KEYS.map(({ key }) => `${key}=${settings[key]}`),
  ].join('\n');
}

export function resolveSiteBehaviorSettings(
  map: Record<string, InsideMediaEntry> = {}
): SiteBehaviorSettings {
  const entry = map['site-settings'];
  const rawExtra = entry?.extra ?? '';

  return {
    showFamilyPhotos: parseBoolFlag(rawExtra, 'showFamilyPhotos', CONFIG.SHOW_FAMILY_PHOTOS),
    includeCoffeeInvite: parseBoolFlag(
      rawExtra,
      'includeCoffeeInvite',
      CONFIG.INCLUDE_COFFEE_INVITE
    ),
    showHero: parseBoolFlag(rawExtra, 'showHero', true),
    showCafeAndMenu: parseBoolFlag(rawExtra, 'showCafeAndMenu', true),
    showPhotoTable: parseBoolFlag(rawExtra, 'showPhotoTable', true),
    showMemoryTimeline: parseBoolFlag(rawExtra, 'showMemoryTimeline', true),
    showLawLocker: parseBoolFlag(rawExtra, 'showLawLocker', true),
    showAskHer: parseBoolFlag(rawExtra, 'showAskHer', true),
    showCarousel: parseBoolFlag(rawExtra, 'showCarousel', true),
    showMagazine: parseBoolFlag(rawExtra, 'showMagazine', true),
    showInteractiveAlbum: parseBoolFlag(rawExtra, 'showInteractiveAlbum', true),
    showLawyerChambers: parseBoolFlag(rawExtra, 'showLawyerChambers', true),
    showGrievances: parseBoolFlag(rawExtra, 'showGrievances', true),
    showFoodie: parseBoolFlag(rawExtra, 'showFoodie', true),
    showDrive: parseBoolFlag(rawExtra, 'showDrive', true),
    showCakeAndCredits: parseBoolFlag(rawExtra, 'showCakeAndCredits', true),
    coffeeInviteLine: entry?.title?.trim() || CONFIG.COFFEE_INVITE_LINE,
    noPressureLine: entry?.caption?.trim() || CONFIG.NO_PRESSURE_LINE,
  };
}

export function resolveInsideProfileAndFinale(
  map: Record<string, InsideMediaEntry> = {}
) {
  const prof = map['recipient-profile'];
  const handwritten = map['handwritten-note'];
  const name = prof?.title?.trim() || CONFIG.NAME;
  const ownerName = prof?.caption?.trim() || CONFIG.OWNER_NAME;
  const finalMessage = prof?.extra?.trim()
    ? prof.extra
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
    : CONFIG.FINAL_MESSAGE;

  const handwrittenNoteUrl =
    handwritten?.mediaUrl?.trim() || CONFIG.HANDWRITTEN_NOTE_URL;
  const postCreditsText =
    handwritten?.caption?.trim() || CONFIG.POST_CREDITS_TEXT;

  const cookEntry = map['clip-cooking'];
  const danceEntry = map['clip-dancing'];
  const driveEntry = map['clip-driving'];

  return {
    name,
    ownerName,
    tag: prof?.tag?.trim() || '',
    finalMessage,
    handwrittenNoteUrl,
    handwrittenTag: handwritten?.tag?.trim() || '',
    postCreditsText,
    cookingVideoUrl: cookEntry?.mediaUrl?.trim() || CONFIG.COOKING_VIDEO_URL,
    cookingVideoCaption:
      cookEntry?.caption?.trim() || CONFIG.COOKING_VIDEO_CAPTION,
    cookingVideoTag: cookEntry?.tag?.trim() || '',
    dancingVideoUrl: danceEntry?.mediaUrl?.trim() || CONFIG.DANCING_VIDEO_URL,
    dancingVideoCaption:
      danceEntry?.caption?.trim() || CONFIG.DANCING_VIDEO_CAPTION,
    dancingVideoTag: danceEntry?.tag?.trim() || '',
    drivingVideoUrl: driveEntry?.mediaUrl?.trim() || CONFIG.DRIVING_VIDEO_URL,
    drivingVideoCaption:
      driveEntry?.caption?.trim() || CONFIG.DRIVING_VIDEO_CAPTION,
    drivingVideoTag: driveEntry?.tag?.trim() || '',
  };
}

export function resolveCookingGallery(
  map: Record<string, InsideMediaEntry> = {}
) {
  const base = CONFIG.COOKING_GALLERY.map((clip) => {
    const entry = map[clip.id];
    return {
      ...clip,
      tag: entry?.tag?.trim() || '',
      title: entry?.title?.trim() || clip.title,
      caption: entry?.caption?.trim() || clip.caption,
      duration: entry?.extra?.trim() || clip.duration,
      videoUrl: entry?.mediaUrl?.trim() || clip.videoUrl,
    };
  });
  const custom = listCustomEntries(map, 'cook-custom-').map((e, i) => ({
    id: e.slotId,
    tag: e.tag?.trim() || '',
    title: e.title?.trim() || `Chef Reel #${base.length + i + 1}`,
    caption: e.caption?.trim() || 'Added in Host Studio',
    duration: e.extra?.trim() || '0:15',
    videoUrl: e.mediaUrl.trim(),
  }));
  return [...base, ...custom];
}

export function resolvePhotoTableItems(
  map: Record<string, InsideMediaEntry> = {}
): Array<PhotoTableItem & { tag?: string }> {
  const base = CONFIG.PHOTO_TABLE_ITEMS.map((item) => {
    const entry = map[`table-${item.id}`];
    return {
      ...item,
      tag: entry?.tag?.trim() || undefined,
      label: entry?.title?.trim() || item.label,
      caption: entry?.caption?.trim() || item.caption,
      imageUrl: entry?.mediaUrl?.trim() || item.imageUrl,
    };
  });
  const custom = listCustomEntries(map, 'table-custom-').map((e, idx) => ({
    id: e.slotId,
    era: 'now' as const,
    tag: e.tag?.trim() || undefined,
    label: e.title?.trim() || 'keepsake',
    caption: e.caption?.trim() || 'Pinned memory',
    imageUrl: e.mediaUrl.trim() || undefined,
    xPercent: 18 + ((idx * 19) % 52),
    yPercent: 20 + ((idx * 23) % 44),
    rotateDeg: idx % 2 === 0 ? -4 : 5,
  }));
  return [...base, ...custom];
}

export function resolveFavoriteFoods(
  map: Record<string, InsideMediaEntry> = {}
) {
  const palette = ['#fef9c3', '#fee2e2', '#fefce8', '#fef08a', '#fffefa'];
  const base = CONFIG.FAVORITE_FOODS.map((food, idx) => {
    const entry = map[`food-${idx}`];
    return {
      ...food,
      tag: entry?.tag?.trim() || '',
      label: entry?.title?.trim() || food.label,
      note: entry?.caption?.trim() || food.note,
      icon: entry?.extra?.trim() || food.icon,
      imageUrl: entry?.mediaUrl?.trim() || food.imageUrl,
    };
  });
  const custom = listCustomEntries(map, 'food-custom-').map((e, idx) => ({
    tag: e.tag?.trim() || '',
    label: e.title?.trim() || 'Chef Craving',
    note: e.caption?.trim() || 'Favourite treat',
    icon: e.extra?.trim() || '🍽️',
    bg: palette[idx % palette.length],
    imageUrl: e.mediaUrl.trim(),
  }));
  return [...base, ...custom];
}

export function resolveMemoryTimeline(
  map: Record<string, InsideMediaEntry> = {}
) {
  const base = CONFIG.MEMORY_TIMELINE.map((item) => {
    const entry = map[`timeline-${item.id}`];
    return {
      ...item,
      tag: entry?.tag?.trim() || '',
      year: entry?.extra?.trim() || item.year,
      title: entry?.title?.trim() || item.title,
      caption: entry?.caption?.trim() || item.caption,
      imageUrl: entry?.mediaUrl?.trim() || item.imageUrl,
    };
  });
  const custom = listCustomEntries(map, 'timeline-custom-').map((e, idx) => ({
    id: e.slotId,
    tag: e.tag?.trim() || '',
    year: e.extra?.trim() || `Chapter ${String(base.length + idx + 1).padStart(2, '0')}`,
    title: e.title?.trim() || 'New Chapter',
    caption: e.caption?.trim() || 'Added in Host Studio.',
    imageUrl: e.mediaUrl.trim(),
    tiltDeg: idx % 2 === 0 ? -1.6 : 1.8,
  }));
  return [...base, ...custom];
}

export function resolveCarouselFeedPhotos(
  map: Record<string, InsideMediaEntry> = {}
) {
  const bgs = ['#fef9c3', '#fee2e2', '#fffefa', '#fef08a'];
  const base = CONFIG.CAROUSEL_FEED_PHOTOS.map((photo) => {
    const entry = map[`cf-${photo.id}`];
    return {
      ...photo,
      tag: entry?.tag?.trim() || '',
      label: entry?.title?.trim() || photo.label,
      caption: entry?.caption?.trim() || photo.caption,
      imageUrl: entry?.mediaUrl?.trim() || photo.imageUrl,
    };
  });
  const custom = listCustomEntries(map, 'cf-custom-').map((e, idx) => ({
    id: e.slotId,
    tag: e.tag?.trim() || '',
    label:
      e.title?.trim() || `Frame ${String(base.length + idx + 1).padStart(2, '0')}`,
    caption: e.caption?.trim() || '35mm Archive Print',
    imageUrl: e.mediaUrl.trim(),
    bg: bgs[idx % bgs.length],
  }));
  return [...base, ...custom];
}

export function resolveHostAlbumPhotos(
  map: Record<string, InsideMediaEntry> = {}
): Array<{
  id: string;
  label: string;
  caption: string;
  tag?: string;
  imageUrl: string;
  bg: string;
  updatedAt: number;
}> {
  return Object.values(map)
    .filter(
      (entry) =>
        isAlbumUploadSlotId(entry.slotId) &&
        entry.kind === 'photo' &&
        Boolean(entry.mediaUrl?.trim())
    )
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((entry) => ({
      id: entry.slotId,
      label: entry.title?.trim() || 'Shared Memory',
      caption: entry.caption?.trim() || 'Added by host to the keepsake wall',
      tag: entry.tag?.trim() || undefined,
      imageUrl: entry.mediaUrl.trim(),
      bg: '#fefce8',
      updatedAt: entry.updatedAt,
    }));
}

export function resolveMagazineIssue(
  map: Record<string, InsideMediaEntry> = {}
) {
  const base = CONFIG.MAGAZINE_ISSUE;
  const cover = map['mag-cover'];
  const meta = map['mag-meta'];

  const presetSpreads = base.spreads.map((sp) => {
    const entry = map[`mag-sp-${sp.id}`];
    return {
      ...sp,
      tag: entry?.tag?.trim() || entry?.extra?.trim() || sp.tag,
      title: entry?.title?.trim() || sp.title,
      body: entry?.caption?.trim() || sp.body,
      imageUrl: entry?.mediaUrl?.trim() || sp.imageUrl,
    };
  });

  const customSpreads = listCustomEntries(map, 'mag-sp-custom-').map((e, idx) => ({
    id: e.slotId,
    tag: e.tag?.trim() || e.extra?.trim() || `0${presetSpreads.length + idx + 1} · Special`,
    title: e.title?.trim() || 'Portrait Feature',
    body: e.caption?.trim() || 'Printed in The Birthday Edition.',
    imageUrl: e.mediaUrl.trim(),
  }));

  const presetBookSpreads = base.bookSpreads.map((sp) => {
    const leftEntry = map[`mag-${sp.id}-left`];
    const rightEntry = map[`mag-${sp.id}-right`];
    return {
      ...sp,
      left: {
        ...sp.left,
        tag: leftEntry?.tag?.trim() || sp.left.tag,
        heading: leftEntry?.title?.trim() || sp.left.heading,
        caption: leftEntry?.caption?.trim() || sp.left.caption,
        note: leftEntry?.extra?.trim() || sp.left.note,
        imageUrl: leftEntry?.mediaUrl?.trim() || sp.left.imageUrl,
      },
      right: {
        ...sp.right,
        tag: rightEntry?.tag?.trim() || sp.right.tag,
        heading: rightEntry?.title?.trim() || sp.right.heading,
        caption: rightEntry?.caption?.trim() || sp.right.caption,
        note: rightEntry?.extra?.trim() || sp.right.note,
        imageUrl: rightEntry?.mediaUrl?.trim() || sp.right.imageUrl,
      },
    };
  });

  const customBookSpreads = listCustomEntries(map, 'mag-book-custom-').map((e, idx) => {
    const leftPage = presetBookSpreads.length * 2 + idx * 2 + 2;
    const rightPage = leftPage + 1;
    const heading = e.title?.trim() || `Special Spread ${idx + 1}`;
    const caption = e.caption?.trim() || 'A folded birthday keepsake.';
    const story = e.extra?.trim() || caption;
    return {
      id: e.slotId,
      leftPageNo: leftPage,
      rightPageNo: rightPage,
      left: {
        sticker: (idx % 2 === 0 ? 'sunflower' : 'gavel') as 'sunflower' | 'gavel',
        tag: e.tag?.trim() || `PAGE ${String(leftPage).padStart(2, '0')}`,
        heading,
        imageUrl: e.mediaUrl.trim(),
        caption,
        note: caption,
      },
      right: {
        sticker: (idx % 2 === 0 ? 'rose' : 'star') as 'rose' | 'star',
        tag: `PAGE ${String(rightPage).padStart(2, '0')} · EDITORIAL`,
        heading: 'Feature Note',
        imageUrl: e.mediaUrl.trim(),
        caption: e.tag?.trim() || 'The Birthday Edition',
        note: story,
      },
    };
  });

  return {
    ...base,
    title: meta?.title?.trim() || base.title,
    subtitle: meta?.caption?.trim() || base.subtitle,
    issueNo: meta?.tag?.trim() || cover?.tag?.trim() || base.issueNo,
    coverImageUrl: cover?.mediaUrl?.trim() || base.coverImageUrl,
    coverCaption: cover?.title?.trim() || base.coverCaption,
    coverNote: cover?.caption?.trim() || base.coverNote,
    pullQuote: cover?.extra?.trim() || base.pullQuote,
    spreads: [...presetSpreads, ...customSpreads],
    bookSpreads: [...presetBookSpreads, ...customBookSpreads],
  };
}

export interface StereoStationItem {
  id: string;
  code: string;
  label: string;
  note: string;
}

export function resolveMainSectionCopy(map: Record<string, InsideMediaEntry> = {}) {
  const hero = map['hero-copy'];
  const cafe = map['cafe-header'];
  const table = map['photo-table-header'];
  const album = map['interactive-album-header'];
  const drive = map['drive-header'];
  const cake = map['cake-finale-header'];
  const credits = map['credits-playbill'];
  const chambers = map['chambers-header'];
  const firPreamble = map['fir-preamble'];

  const creditRows = (
    credits?.extra?.trim() ||
    'Cast: a sunflower, a rose, a car\nMusic: songs she hums\nKitchen: her recipes\nChambers: future advocate'
  )
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const idx = line.indexOf(':');
      if (idx <= 0) return { label: 'Note', value: line };
      return {
        label: line.slice(0, idx).trim(),
        value: line.slice(idx + 1).trim(),
      };
    });

  const rawReplyChips = (
    credits?.caption?.trim() || 'Thank you! | Loved this! | Texting you right now'
  )
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5);

  const stereoPresets: StereoStationItem[] = [
    {
      id: 'fm983',
      code: map['stereo-fm983']?.tag?.trim() || 'FM 98.3',
      label: map['stereo-fm983']?.title?.trim() || 'Midnight Cruise',
      note:
        map['stereo-fm983']?.caption?.trim() ||
        'Low bass hum, open stretch, and zero traffic lights ahead.',
    },
    {
      id: 'aux02',
      code: map['stereo-aux02']?.tag?.trim() || 'AUX 02',
      label: map['stereo-aux02']?.title?.trim() || 'Songs She Hums',
      note:
        map['stereo-aux02']?.caption?.trim() ||
        'Queue stacked with your favorite sing-along verses.',
    },
    {
      id: 'am270',
      code: map['stereo-am270']?.tag?.trim() || 'AM 270',
      label: map['stereo-am270']?.title?.trim() || 'Coffee Stop Ahead',
      note:
        map['stereo-am270']?.caption?.trim() ||
        'Pulling over for late-night espresso & fries at mile marker 27.',
    },
    ...listCustomEntries(map, 'stereo-custom-').map((e, idx) => ({
      id: e.slotId,
      code: e.tag?.trim() || `CH 0${4 + idx}`,
      label: e.title?.trim() || 'Custom Preset',
      note: e.caption?.trim() || 'Windows down, singing along.',
    })),
  ];

  return {
    heroKicker: hero?.tag?.trim() || 'Table for You presents · Case No. 27',
    heroGreeting: hero?.title?.trim() || 'Happy birthday,',
    heroEnterLabel: hero?.caption?.trim() || 'door bell · step inside ↓',
    cafeEyebrow: cafe?.tag?.trim() || 'THE CAFÉ & KITCHEN',
    cafeTitle: cafe?.title?.trim() || 'The café & kitchen',
    cafeSubtitle:
      cafe?.caption?.trim() ||
      'Good tunes, great food, and even better dancing — what more do you need?',
    tableEyebrow: table?.tag?.trim() || 'PHOTO TABLE · DRAG TO ARRANGE',
    tableTitle: table?.title?.trim() || 'A quiet table of snapshots',
    tablePauseNote:
      table?.caption?.trim() || 'Just a quiet second to look through the table.',
    albumBadge: album?.tag?.trim() || 'SHARED KEEPSAKE WALL',
    albumTitle: album?.title?.trim() || 'Pin Your Own Memories',
    albumSubtitle:
      album?.caption?.trim() ||
      'Every print pinned here becomes part of her permanent birthday table.',
    driveBadge: drive?.tag?.trim() || 'ROUTE 27 · BIRTHDAY EXPRESS',
    driveTitle: drive?.title?.trim() || 'Her keys, open highway.',
    driveSubtitle:
      drive?.caption?.trim() ||
      'Windows down, zero destination, all the best songs queued up',
    driveGloveboxTitle:
      drive?.extra?.trim() || 'Glovebox Log · Co-Driver Notes',
    stereoPresets,
    cakeKicker: cake?.tag?.trim() || 'MAKE A WISH',
    cakeTitle: cake?.title?.trim() || 'Happy birthday,',
    cakeWinPrompt:
      cake?.caption?.trim() || 'Wish made — open your cake letter',
    cakeCandlePrompt:
      cake?.extra?.trim() || 'Tap every candle flame to blow them out.',
    creditsRoleLine: credits?.tag?.trim() || 'Directed & baked with affection',
    creditRows,
    postcardHeading:
      credits?.title?.trim() || 'Want to send a quick note back? (totally optional)',
    postcardReplyChips: rawReplyChips,
    chambersEyebrow: chambers?.tag?.trim() || 'ADVOCATE’S CHAMBERS · CASE FILES',
    chambersTitle: chambers?.title?.trim() || 'Counsel’s Library & Briefs',
    chambersSubtitle:
      chambers?.caption?.trim() ||
      'Pull any bound volume off the shelf to read its exhibit card.',
    chambersMascotToast:
      chambers?.extra?.trim() ||
      'Counsel is in chambers — every memory here is admitted into permanent evidence.',
    firBadge: firPreamble?.tag?.trim() || 'OFFICIAL BIRTHDAY COURT FILING',
    firTitle: firPreamble?.title?.trim() || 'The Grievances Docket',
    firIntro:
      firPreamble?.caption?.trim() ||
      'Sworn affectionate affidavits submitted by friends & family before midnight.',
    firDecree:
      firPreamble?.extra?.trim() || 'By Order of Table No. 27 · No Objections Sustained',
  };
}

export function resolveLawyerBooks(map: Record<string, InsideMediaEntry> = {}) {
  const base = CONFIG.LAWYER_BOOKS.map((book) => {
    const msgEntry = map[`chambers-msg-${book.id}`];
    return {
      ...book,
      exhibitCode: msgEntry?.tag?.trim() || book.exhibitCode,
      title: msgEntry?.title?.trim() || book.title,
      message: msgEntry?.caption?.trim() || book.message,
      photos: book.photos.map((ph, idx) => {
        const pEntry = map[`chambers-${book.id}-${idx}`];
        return {
          ...ph,
          tag: pEntry?.tag?.trim() || '',
          label: pEntry?.title?.trim() || ph.label,
          caption: pEntry?.caption?.trim() || ph.caption,
          imageUrl: pEntry?.mediaUrl?.trim() || ph.imageUrl,
        };
      }),
    };
  });

  const roman = ['VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const coverColors = ['#7f1d1d', '#0a0a0a', '#991b1b', '#171717'];
  const customBooks = listCustomEntries(map, 'book-custom-').map((e, idx) => {
    const extraParts = (e.extra || '')
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      id: e.slotId,
      volume: `VOL. ${roman[idx] ?? base.length + idx + 1}`,
      spineTitle: (e.title?.trim() || 'SPECIAL BRIEF').toUpperCase(),
      category: extraParts[1] || 'Special Exhibit',
      exhibitCode: e.tag?.trim() || `EXHIBIT ${String.fromCharCode(70 + idx)}`,
      coverBg: coverColors[idx % coverColors.length],
      accentColor: '#facc15',
      title: e.title?.trim() || 'Special Chambers Dossier',
      message: e.caption?.trim() || 'Added to Counsel’s Chambers.',
      photos: e.mediaUrl.trim()
        ? [
            {
              tag: e.tag?.trim() || '',
              label: extraParts[0] || e.title?.trim() || 'Snapshot',
              imageUrl: e.mediaUrl.trim(),
              caption: e.caption?.trim() || '',
            },
          ]
        : [
            {
              tag: e.tag?.trim() || '',
              label: extraParts[0] || 'Chambers Record',
              imageUrl: '',
              caption: e.caption?.trim() || '',
            },
          ],
    };
  });

  return [...base, ...customBooks];
}

export function resolveLawLockers(map: Record<string, InsideMediaEntry> = {}) {
  const base = CONFIG.LAW_LOCKER_COMPARTMENTS.map((comp) => {
    const entry = map[`locker-${comp.id}`];
    return {
      ...comp,
      sealText: entry?.tag?.trim() || comp.sealText,
      heading: entry?.title?.trim() || comp.heading,
      body: entry?.caption?.trim() || comp.body,
      imageUrl: entry?.mediaUrl?.trim() || comp.imageUrl,
    };
  });

  const custom = listCustomEntries(map, 'locker-custom-').map((e, idx) => {
    const num = String(base.length + idx + 1).padStart(2, '0');
    const isPhoto = e.kind === 'photo' || Boolean(e.mediaUrl.trim());
    return {
      id: e.slotId,
      lockerNo: `LOCKER ${num}`,
      title: e.extra?.trim() || `Custom Exhibit ${num}`,
      sealText: e.tag?.trim() || 'NEW EVIDENCE',
      kind: (isPhoto ? 'photo' : 'notes') as 'photo' | 'notes',
      tabColor: idx % 2 === 0 ? '#facc15' : '#dc2626',
      heading: e.title?.trim() || 'Saved Locker Exhibit',
      body: e.caption?.trim() || 'Opened from Host Studio.',
      imageUrl: e.mediaUrl.trim(),
      sticker: (idx % 2 === 0 ? 'scales' : 'gavel') as 'scales' | 'gavel',
    };
  });

  return [...base, ...custom];
}

export function resolveCafeTracks(
  map: Record<string, InsideMediaEntry> = {}
): Array<CafeTrack & { tag?: string }> {
  const chords = [
    [261.63, 329.63, 392.0, 493.88],
    [293.66, 369.99, 440.0, 554.37],
    [220.0, 277.18, 329.63, 415.3],
    [329.63, 415.3, 493.88, 622.25],
  ];
  const base = CONFIG.CAFE_TRACKS.map((track) => {
    const entry = map[`track-${track.id}`];
    return {
      ...track,
      tag: entry?.tag?.trim() || undefined,
      title: entry?.title?.trim() || track.title,
      reason: entry?.caption?.trim() || track.reason,
      duration: entry?.extra?.trim() || track.duration,
    };
  });
  const custom = listCustomEntries(map, 'track-custom-').map((e, idx) => ({
    id: e.slotId,
    tag: e.tag?.trim() || undefined,
    title: e.title?.trim() || `Bonus Track #${base.length + idx + 1}`,
    reason: e.caption?.trim() || 'Added to the café receipt.',
    duration: e.extra?.trim() || '3:00',
    chordHz: chords[idx % chords.length],
  }));
  return [...base, ...custom];
}

export function resolveCafeWishMenu(
  map: Record<string, InsideMediaEntry> = {}
): CafeWishSpecial[] {
  const chords = [
    [261.63, 329.63, 392.0, 493.88],
    [293.66, 369.99, 440.0, 554.37],
    [329.63, 415.3, 493.88, 622.25],
  ];
  const base = DEFAULT_CAFE_WISH_SPECIALS.map((sp) => {
    const entry = map[`menu-${sp.id}`];
    const [wishTitle, wishText] = splitLines(
      entry?.caption,
      sp.wishTitle,
      sp.wishText
    );
    const [pairing, mysteryGift] = splitLines(
      entry?.extra,
      sp.pairing,
      sp.mysteryGift
    );
    return {
      ...sp,
      badge: entry?.tag?.trim() || sp.badge,
      tag: entry?.tag?.trim() || undefined,
      name: entry?.title?.trim() || sp.name,
      wishTitle,
      wishText,
      pairing,
      mysteryGift,
      imageUrl: entry?.mediaUrl?.trim() || undefined,
    };
  });

  const custom = listCustomEntries(map, 'menu-custom-').map((e, idx) => {
    const num = String(base.length + idx + 1).padStart(2, '0');
    const [wishTitle, wishText] = splitLines(
      e.caption,
      e.title?.trim() || 'House Special Wish',
      'Brewed fresh for your birthday table.'
    );
    const [pairing, mysteryGift] = splitLines(
      e.extra,
      'House Pour · Fresh Pastry',
      'Bonus surprise unlocked at Table No. 27.'
    );
    return {
      id: e.slotId,
      orderNo: `NO. ${num}`,
      name: e.title?.trim() || `House Special ${num}`,
      pairing,
      badge: e.tag?.trim() || 'Chef Special',
      tag: e.tag?.trim() || undefined,
      wishTitle,
      wishText,
      mysteryGift,
      chordHz: chords[idx % chords.length],
      imageUrl: e.mediaUrl.trim() || undefined,
    };
  });

  return [...base, ...custom];
}

export function resolveQaItems(
  map: Record<string, InsideMediaEntry> = {}
): Array<QaBubble & { tag?: string }> {
  const parseKind = (tag: string | undefined, fallback: 'q' | 'a'): 'q' | 'a' => {
    if (!tag) return fallback;
    const lower = tag.trim().toLowerCase();
    if (lower.startsWith('a') || lower.includes('reply') || lower.includes('her')) {
      return 'a';
    }
    if (lower.startsWith('q') || lower.includes('question') || lower.includes('ask')) {
      return 'q';
    }
    return fallback;
  };

  const base = CONFIG.QA_ITEMS.map((item) => {
    const entry = map[`qa-${item.id}`];
    return {
      ...item,
      kind: parseKind(entry?.tag, item.kind),
      tag: entry?.tag?.trim() || undefined,
      text: entry?.caption?.trim() || item.text,
    };
  });

  const custom = listCustomEntries(map, 'qa-custom-').map((e) => ({
    id: e.slotId,
    kind: parseKind(e.tag, 'q'),
    tag: e.tag?.trim() || undefined,
    text: e.caption?.trim() || e.title?.trim() || 'New Q&A Note',
  }));

  return [...base, ...custom];
}

export function resolveButterflyNotes(
  map: Record<string, InsideMediaEntry> = {}
): Array<{ text: string; tag?: string }> {
  const base = CONFIG.BUTTERFLY_NOTES.map((note, idx) => {
    const entry = map[`butterfly-${idx}`];
    return {
      text: entry?.caption?.trim() || note,
      tag: entry?.tag?.trim() || undefined,
    };
  });
  const custom = listCustomEntries(map, 'butterfly-custom-').map((e) => ({
    text: e.caption?.trim() || e.title?.trim() || 'Sweet butterfly note.',
    tag: e.tag?.trim() || undefined,
  }));
  return [...base, ...custom];
}

export function resolveHintLines(
  map: Record<string, InsideMediaEntry> = {}
): string[] {
  const base = CONFIG.HINT_LINES.map((hint, idx) => {
    const entry = map[`hint-${idx}`];
    return entry?.caption?.trim() || hint;
  });
  const custom = listCustomEntries(map, 'hint-custom-')
    .map((e) => e.caption?.trim() || e.title?.trim() || '')
    .filter(Boolean);
  return [...base, ...custom];
}

export function resolveFirReport(map: Record<string, InsideMediaEntry> = {}) {
  const fir = CONFIG.FIR_REPORT;
  const header = map['fir-header'];
  const [dateFiled, officerNote] = splitLines(
    header?.extra,
    fir.dateFiled,
    fir.officerNote
  );

  const presetCharges = fir.charges.map((ch, idx) => {
    const entry = map[`fir-charge-${idx}`];
    return {
      section: entry?.title?.trim() || ch.section,
      offence: entry?.caption?.trim() || ch.offence,
      tag: entry?.tag?.trim() || undefined,
    };
  });
  const customCharges = listCustomEntries(map, 'fir-charge-custom-').map((e) => ({
    section: e.title?.trim() || 'Sec. Bonus (Birthday Act)',
    offence: e.caption?.trim() || 'Guilty of good vibes.',
    tag: e.tag?.trim() || undefined,
  }));

  const presetComplaints = fir.witnessComplaints.map((cmp) => {
    const entry = map[`fir-complaint-${cmp.id}`];
    const [charge, verdict] = splitLines(entry?.extra, cmp.charge, cmp.verdict);
    return {
      ...cmp,
      badge: entry?.tag?.trim() || cmp.badge,
      filedBy: entry?.title?.trim() || cmp.filedBy,
      statement: entry?.caption?.trim() || cmp.statement,
      charge,
      verdict,
    };
  });
  const customComplaints = listCustomEntries(map, 'fir-complaint-custom-').map(
    (e, idx) => {
      const num = presetComplaints.length + idx + 1;
      const [charge, verdict] = splitLines(
        e.extra,
        'Sec. 99 · Birthday Docket Addition',
        'Mandatory extra slice ordered'
      );
      return {
        id: e.slotId,
        filedBy: e.title?.trim() || 'Squad Member',
        badge: e.tag?.trim() || `EXHIBIT C-0${num}`,
        caseNo: `COMPLAINT #${String(num).padStart(2, '0')}`,
        charge,
        statement: e.caption?.trim() || 'Always making every day brighter.',
        verdict,
      };
    }
  );

  return {
    ...fir,
    firNo: header?.tag?.trim() || fir.firNo,
    complainant: header?.title?.trim() || fir.complainant,
    bailCondition: header?.caption?.trim() || fir.bailCondition,
    dateFiled,
    officerNote,
    charges: [...presetCharges, ...customCharges],
    witnessComplaints: [...presetComplaints, ...customComplaints],
  };
}
