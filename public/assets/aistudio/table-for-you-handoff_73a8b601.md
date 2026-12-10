# TABLE FOR YOU: Project handoff for AI Studio

Paste or upload this file as the first message. Ask AI Studio to build in phases (see section 10).

## 1. What this is
A birthday website for a crush / someone new. The owner (Satyam) gives her the link in advance. Until her birthday the site shows a locked "Not yet" countdown. For the 12 days before, one small mystery opens each day (unlocked with a code he sends her). On her birthday the full "film" unlocks.
Tone: warm, specific, never heavy, no pressure. Small and true beats big and dramatic.

## 2. LOCKED decisions (do not change)
- **Project name: "Table for You".** A small café that opens for one night, one guest, one birthday.
- **Look: handmade paper.** Flat paper objects with hard 3 to 4px offset shadows, yellow tape strips, handwriting (Caveat), typewriter labels (Courier Prime), clean UI text (Inter Tight). Square corners. No glow, no neon, no blur, no film-grain overlay, no vignette.
- **Motion: chunky stepped frames** (CSS `steps()`), like stop-motion, plus scroll-driven animation. Respect `prefers-reduced-motion`.
- **Palette: black, red, yellow, white**, shades 50 to 900:
  - Red: 50 #fef2f2, 100 #fee2e2, 200 #fecaca, 300 #fca5a5, 400 #f87171, 500 #ef4444, 600 #dc2626, 700 #b91c1c, 800 #991b1b, 900 #7f1d1d
  - Yellow: 50 #fefce8, 100 #fef9c3, 200 #fef08a, 300 #fde047, 400 #facc15, 500 #eab308, 600 #ca8a04, 700 #a16207, 800 #854d0e, 900 #713f12
  - Black: 50 #fafafa, 100 #f5f5f5, 200 #e5e5e5, 300 #d4d4d4, 400 #a3a3a3, 500 #737373, 600 #525252, 700 #404040, 800 #262626, 900 #0a0a0a
  - White/paper: #ffffff and #fffefa; desk #e4e2dd (dark mode #1c1b19)
- **Her flowers: sunflower (yellow) and rose (red)** appear as motifs.
- **Lock screen ("the desk")**: a ruled-notebook note reading "Not yet." with a hand-drawn red underline; a red ticket ("Admit one birthday") with the live countdown; a polaroid that "develops" (blur and brightness sharpen as the day nears) with a film-style date stamp of her birthday; a yellow sticky note that gives hints when tapped; a coffee-ring stain on the desk; every paper object is draggable; desk objects drift at different speeds on scroll.
- **12-day road**: a vertical road with a gentle sine wiggle, top to bottom. Numbered signposts (paper card on a stick, tape on locked ones) alternate left and right. A paper car drives to today's checkpoint, which has a red flag. Future signs are taped shut. Dashed yellow centre line moves with scroll.
- **Daily code gate**: tapping an open sign: sign swings, its card flies out to the centre, a padlock and code box appear. Wrong code: lock rattles. Right code: shackle pops open, paper confetti, an "UNLOCKED" stamp slams down, the sign pops with a check mark. Unlocked days are remembered on her device.
- **Day 0 is a film in one continuous scroll** (see section 4).

## 3. What he DISLIKES (avoid)
- "AI flashy": neon glows, gradient washes, stacked effects, grain plus vignette plus petals together.
- Static, plain pages with no motion.
- Zigzag or hairpin roads, and jagged "weird" roads. He prefers the straight vertical road.
- Long, wordy explanations and long concept pages. Keep updates short.
- Generic template look. Use her real photos, voice and words wherever possible.

## 4. Story map: 10 screens, one connected scroll
Act I Build-up (before birthday)
1. The desk: "Not yet." note, ticket countdown, developing polaroid. Transition: desk slides away to the road.
2. The road: 12 checkpoints with codes. Day 1 mystery is a 15-second trailer of her photos. Transition: car reaches the gate and red curtains open.

Act II The journey (birthday)
3. Curtain up: title "Happy birthday, [Name]", polaroid fully sharp. Transition: door bell, warm light.
4. The café: menu as a playlist (tracks are reasons), plus her cooking clip with her own voice. Transition: checkered tablecloth slides off.
5. The photo table: childhood, school, college, now (family photos only if she would be happy to see them). Photos are draggable. One quiet moment of stillness. Transition: chat bubbles pop from the table.
6. Ask her: her Instagram story Q&A as chat bubbles, then frequent questions about her. Transition: the host asks "Hungry?"
7. The kitchen: tap the inhaler and food bursts out; then a short forgiving game catching ingredients to bake the cake. Transition: "Let's take it for a ride."

Act III Climax
8. The drive: her driving clip, soft engine sound, a car crossing a road. Transition: headlights fade into candlelight.
9. The cake: candles with a sunflower on top, "Make a wish" typed wish that floats away, tap to blow candles, page dims, confetti, then his message and a coffee invite with a no-pressure line. Transition: lights dim, credits.
10. Credits: "Starring: her. Cast: a sunflower, a rose, a car. Directed by: you." Then a post-credits handwritten note (photo of his real handwriting) and a no-pressure reply button.

## 5. The 12 daily mysteries (placeholders)
12 childhood photo and a line; 11 favourite food line; 10 a song she hums (title only); 9 school photo; 8 one of her Instagram answers; 7 sunflower fact; 6 college photo; 5 five seconds of her voice; 4 photo with her car and a plate clue; 3 another Q&A or common question; 2 then-and-now photos; 1 a riddle or the trailer. Day 0 unlocks the film.

## 6. Data inventory
HAVE (from the owner): she is a lawyer; owns a car; cooks well; loves food; favourite colours black, red, yellow; favourite flowers sunflower and rose; lots of photos (childhood, school, college, current, with her car); photos of her mother, father, brother; a video of her cooking with her voice; a video of her driving; screenshots of Instagram story Q&A; a reference zip (remix-event-landing-page.zip).
NEED: her name and nickname; her birthday date; her six favourite foods; one song; five things he likes about her; extra FAQs; photo counts and which era each belongs to; the opening photo; his final message; whether to include the coffee invite; the hint lines; which mystery goes on which day; the 12 daily codes; a photo of his handwritten note; a trimmed 10 to 15 second clip of each video (about 3 MB each).
Never invent personal facts about her. Use clearly marked placeholders.

## 7. Reference zip (RASTER/27 event page) traits to reuse
Stepped, stop-motion style animation; pixel portrait that resolves in steps; hairline grid and small "(label)" captions; countdown row; poster wall (which became the photo table). Reuse the motion language, not the brutalist look.

## 8. Technical requirements
- Mobile first. Respect safe-area insets. Dark and light mode both fine (desk colour changes).
- **Lock until her birthday** and open the film automatically at local midnight. The 12 doors open by date.
- **Real secrecy**: do not ship secrets in plain page source. Encrypt each day's content (AES-GCM, key from the day code with PBKDF2) and encrypt the film's media, so the code genuinely unlocks it. A hash check alone only deters casual peeking.
- Demo codes used in prototypes (SHA-256 of "tfy:" + lowercase code): day 12 CHAI, 11 MANGO, 10 PEPPER, 9 SUNNY, 8 BUTTER, 7 CLOUD, 6 MAPLE, 5 CARAMEL, 4 SPARK, 3 COCOA, 2 LEMON, 1 CAKE. Replace with his real codes.
- Remember unlocked days in localStorage (wrap in try/catch).
- Videos play muted until tapped; sound only after a tap.
- Placeholder config at the top of the file: NAME = "Her Name", BIRTHDAY = 2026-12-15 (not real).

## 9. Honest status of the prototypes
Prototype 4 (desk + 12-day road) and Prototype 5 (day-0 film) are included as visual and interaction references only. Prototype 4 was patched in several layers and should be rebuilt cleanly. Neither was tested on a real phone. Placeholders everywhere: photos, videos, name, date, answers.

## 10. Prompt to paste into AI Studio
"Read the attached handoff file. Build 'Table for You' in phases, one phase per reply, mobile-first, no frameworks beyond what's needed. Phase 1: the desk lock screen and the 12-day vertical road with signposts, the car, and the daily code gate with all the click animations. Phase 2: the day-0 film chapters 3 to 7. Phase 3: chapters 8 to 10 and the unlock-at-birthday logic. Phase 4: encrypted content so codes truly unlock it. Keep the locked look: handmade paper, stepped motion, black/red/yellow/white palette, no glow or neon. Use placeholders and a config block at the top. After each phase, list what you need from me."
