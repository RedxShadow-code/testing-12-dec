import React, { useState } from 'react';
import {
  DEFAULT_COUNTDOWN_MODE,
  formatCheckpointPrefix,
  type CountdownMode,
} from '../lib/countdown';
import { soundEngine } from '../lib/sound';

interface DailyMysteryExperienceProps {
  day: number;
  countdownMode?: CountdownMode;
  customPrompt?: string;
  gateMode?: boolean;
  completed?: boolean;
  onComplete?: () => void;
}

const DAILY_RHYMES: Record<
  number,
  { badge: string; lines: [string, string, string, string] }
> = {
  12: {
    badge: 'Night I · Twelve Moons Out',
    lines: [
      'Twelve quiet nights still wait in line,',
      'Like little lanterns set to shine.',
      'Catch three bright stars before they roam—',
      'The countdown road now leads you home.',
    ],
  },
  11: {
    badge: 'Night II · Espresso Slip',
    lines: [
      'Two shots of laughter, light and sweet,',
      'A porcelain saucer warm and neat.',
      'Stamp every compliment below—',
      'Eleven suns till your candles glow.',
    ],
  },
  10: {
    badge: 'Night III · Brass-Foil Ticket',
    lines: [
      'Ten pages left upon the desk,',
      'A foil-sealed clue both bold and fresh.',
      'Rub off the brass with steady thumb',
      'To read what sweet surprise will come.',
    ],
  },
  9: {
    badge: 'Night IV · Sunflower Petals',
    lines: [
      'Nine days before the birthday noon,',
      'A paper bloom beneath the moon.',
      'Tap every golden petal wide',
      'To read the little notes inside.',
    ],
  },
  8: {
    badge: 'Night V · Paper Balloons',
    lines: [
      'Eight steps along the winding street,',
      'Three bobbing balloons, bright and neat.',
      'Pop one by one with gentle cheer—',
      'Your brightest day is drawing near.',
    ],
  },
  7: {
    badge: 'Night VI · Origami Fortune',
    lines: [
      'Seven nights left, a folded square',
      'Holds four small wishes waiting there.',
      'Pick any corner—red or gold—',
      'And let your café luck unfold.',
    ],
  },
  6: {
    badge: 'Night VII · Matchbox Whisper',
    lines: [
      'Six quiet sleeps till midnight chimes,',
      'A hidden note in faded lines.',
      'Strike one small match to warm the dark',
      'And read the secret in its spark.',
    ],
  },
  5: {
    badge: 'Night VIII · Missing Rhyme',
    lines: [
      'Five days to go, the table’s laid,',
      'With warm brioche and lemonade.',
      'Drop in the word that makes it ring,',
      'And hear the paper ledger sing.',
    ],
  },
  4: {
    badge: 'Night IX · Airmail Postcard',
    lines: [
      'Four evenings till the cake arrives,',
      'An airmail note the wind revives.',
      'Flip over stamp and postmark blue—',
      'The back side holds a line for you.',
    ],
  },
  3: {
    badge: 'Night X · Café Memory Match',
    lines: [
      'Three nights remain; pair cup with bloom,',
      'Like quiet laughter in a room.',
      'Match every twin upon the tray',
      'To toast the nearing birthday day.',
    ],
  },
  2: {
    badge: 'Night XI · Birthday-Eve Vote',
    lines: [
      'Two sleeps remain—pick how we dine,',
      'By candlelight or starlit sign.',
      'Lock in your mood before tomorrow,',
      'All warmth ahead and zero sorrow.',
    ],
  },
  1: {
    badge: 'Night XII · Golden Ticket',
    lines: [
      'One final sleep—the moon is round,',
      'Your golden seat is freshly found.',
      'Tear off the stub at Table Two-Seven—',
      'Tonight the sky feels close to heaven.',
    ],
  },
};

const HOURLY_RHYMES: Record<
  number,
  { badge: string; lines: [string, string, string, string] }
> = {
  12: {
    badge: 'Hour 12 · Twelve Hours Out',
    lines: [
      'Twelve glowing hours on the clock,',
      'The café kettle starts to rock.',
      'Catch three bright stars before they roam—',
      'Your 12-hour road now leads you home.',
    ],
  },
  11: {
    badge: 'Hour 11 · Espresso Slip',
    lines: [
      'Eleven hours, bright and sweet,',
      'A porcelain saucer warm and neat.',
      'Stamp every compliment below—',
      'Each ticking hour starts to glow.',
    ],
  },
  10: {
    badge: 'Hour 10 · Brass-Foil Ticket',
    lines: [
      'Ten hours left upon the desk,',
      'A foil-sealed clue both bold and fresh.',
      'Rub off the brass with steady thumb',
      'To read what sweet surprise will come.',
    ],
  },
  9: {
    badge: 'Hour 9 · Sunflower Petals',
    lines: [
      'Nine hours till the candles gleam,',
      'A paper bloom inside a dream.',
      'Tap every golden petal wide',
      'To read the little notes inside.',
    ],
  },
  8: {
    badge: 'Hour 8 · Paper Balloons',
    lines: [
      'Eight hours down the winding street,',
      'Three bobbing balloons, bright and neat.',
      'Pop one by one with gentle cheer—',
      'Your celebration draws so near.',
    ],
  },
  7: {
    badge: 'Hour 7 · Origami Fortune',
    lines: [
      'Seven hours left, a folded square',
      'Holds four small wishes waiting there.',
      'Pick any corner—red or gold—',
      'And let your café luck unfold.',
    ],
  },
  6: {
    badge: 'Hour 6 · Matchbox Whisper',
    lines: [
      'Six quiet hours till the toast,',
      'A hidden note you love the most.',
      'Strike one small match to warm the dark',
      'And read the secret in its spark.',
    ],
  },
  5: {
    badge: 'Hour 5 · Missing Rhyme',
    lines: [
      'Five hours left, the table’s laid,',
      'With warm brioche and lemonade.',
      'Drop in the word that makes it ring,',
      'And hear the paper ledger sing.',
    ],
  },
  4: {
    badge: 'Hour 4 · Airmail Postcard',
    lines: [
      'Four golden hours till the cake,',
      'An airmail note the breezes wake.',
      'Flip over stamp and postmark blue—',
      'The back side holds a line for you.',
    ],
  },
  3: {
    badge: 'Hour 3 · Café Memory Match',
    lines: [
      'Three hours left; pair cup with bloom,',
      'Like quiet laughter in a room.',
      'Match every twin upon the tray',
      'To toast the nearing celebration.',
    ],
  },
  2: {
    badge: 'Hour 2 · Pre-Party Vote',
    lines: [
      'Two hours left—pick how we dine,',
      'By candlelight or starlit sign.',
      'Lock in your mood before the chime,',
      'Almost your birthday arrival time.',
    ],
  },
  1: {
    badge: 'Hour 1 · Golden Ticket',
    lines: [
      'One final hour—the moon is round,',
      'Your golden seat is freshly found.',
      'Tear off the stub at Table Two-Seven—',
      'This final hour feels close to heaven.',
    ],
  },
};

function StarCatcherGame({
  onDone,
  isHourly = true,
}: {
  onDone?: () => void;
  isHourly?: boolean;
}) {
  const [caught, setCaught] = useState<number[]>([]);
  const stars = [
    { id: 1, x: '18%', y: '38%', label: 'Warm smile' },
    { id: 2, x: '50%', y: '24%', label: 'Loud laugh' },
    { id: 3, x: '80%', y: '44%', label: 'Good tea' },
  ];
  const done = caught.length === stars.length;

  return (
    <div className="bg-[#0a0a0a] text-[#fffefa] border-2 border-[#0a0a0a] p-3 relative overflow-hidden">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#facc15]">
          ★ Mini-Game: Catch 3 Shooting Stars ({caught.length}/3)
        </span>
      </div>
      <div className="relative h-20 border border-white/15 bg-black">
        {stars.map((s) => {
          const isHit = caught.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                if (isHit) return;
                soundEngine.playStarNote(caught.length);
                const next = [...caught, s.id];
                setCaught(next);
                if (next.length === stars.length) onDone?.();
              }}
              style={{ left: s.x, top: s.y }}
              className={`-translate-x-1/2 -translate-y-1/2 absolute px-2 py-0.5 font-type text-[10px] border cursor-pointer transition-all ${
                isHit
                  ? 'bg-[#facc15] text-[#0a0a0a] border-[#facc15] scale-95'
                  : 'bg-black text-[#fef08a] border-[#fef08a]/60 hover:scale-110 animate-pulse'
              }`}
            >
              {isHit ? `✓ ${s.label}` : '✦ Catch'}
            </button>
          );
        })}
      </div>
      {done && (
        <p className="font-hand font-bold text-lg text-[#fef08a] mt-2 mb-0 text-center">
          ✦ All three wishes tucked into your pocket for {isHourly ? 'Hour 1' : 'Day 1'}!
        </p>
      )}
    </div>
  );
}

function CafeReceiptGame({ onDone }: { onDone?: () => void }) {
  const items = [
    { id: 'shot', label: '1x Morning Espresso Laugh', tag: 'SWEET' },
    { id: 'toast', label: '1x Warm Brioche Kindness', tag: 'FRESH' },
    { id: 'spark', label: '1x Sharp Courtroom Wit', tag: 'BOLD' },
  ];
  const [stamped, setStamped] = useState<string[]>([]);
  return (
    <div className="bg-[#fefce8] border-2 border-dashed border-[#0a0a0a] p-3 text-left space-y-1.5">
      <span className="block font-type text-[10px] font-bold uppercase tracking-wider text-[#991b1b]">
        Tap Each Slip Line to Stamp ({stamped.length}/3)
      </span>
      {items.map((item) => {
        const active = stamped.includes(item.id);
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              if (active) return;
              soundEngine.playPaperTap();
              const next = [...stamped, item.id];
              setStamped(next);
              if (next.length === items.length) onDone?.();
            }}
            className="w-full flex items-center justify-between gap-2 bg-white border border-[#0a0a0a]/25 px-2.5 py-1.5 font-type text-[11px] cursor-pointer hover:bg-[#fef08a]/50"
          >
            <span>{item.label}</span>
            <span
              className={`px-1.5 py-0.5 text-[9px] font-bold border ${
                active
                  ? 'border-[#dc2626] text-[#dc2626] -rotate-3'
                  : 'border-[#0a0a0a]/30 text-[#737373]'
              }`}
            >
              {active ? `${item.tag} ✓` : 'TAP'}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function ScratchFoilGame({ onDone }: { onDone?: () => void }) {
  const tiles = ['Two chairs', 'by the', 'window', 'waiting', 'just for', 'you ✦'];
  const [scratched, setScratched] = useState<number[]>([]);
  const scratchIdx = (idx: number) => {
    if (scratched.includes(idx)) return;
    soundEngine.playPaperTap();
    const next = [...scratched, idx];
    setScratched(next);
    if (next.length === tiles.length) onDone?.();
  };
  return (
    <div className="bg-[#f5f3ed] border-2 border-[#0a0a0a] p-3">
      <span className="block font-type text-[10px] font-bold uppercase tracking-wider text-[#525252] mb-2">
        Rub / Click Brass Foil Squares ({scratched.length}/{tiles.length})
      </span>
      <div className="grid grid-cols-3 gap-1.5">
        {tiles.map((word, idx) => {
          const open = scratched.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              onMouseEnter={() => scratchIdx(idx)}
              onClick={() => scratchIdx(idx)}
              className={`h-10 border border-[#0a0a0a] font-hand font-bold text-lg cursor-pointer transition-all ${
                open
                  ? 'bg-[#fef08a] text-[#0a0a0a]'
                  : 'bg-[#b45309] text-[#fef9c3] hover:bg-[#d97706]'
              }`}
            >
              {open ? word : '▓ Foil'}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SunflowerPetalGame({ onDone }: { onDone?: () => void }) {
  const notes = [
    'Brighter than noon',
    'Warmest laugh',
    'Never dull',
    'Kindest heart',
    'Pure sunshine',
  ];
  const [flipped, setFlipped] = useState<number[]>([]);
  return (
    <div className="bg-[#fefce8] border-2 border-[#0a0a0a] p-3">
      <span className="block font-type text-[10px] font-bold uppercase tracking-wider text-[#991b1b] mb-2">
        Tap All 5 Sunflower Petals ({flipped.length}/5)
      </span>
      <div className="flex flex-wrap justify-center gap-1.5">
        {notes.map((n, i) => {
          const open = flipped.includes(i);
          return (
            <button
              key={i}
              type="button"
              onClick={() => {
                if (!open) {
                  soundEngine.playCatchNote(i);
                  const next = [...flipped, i];
                  setFlipped(next);
                  if (next.length === notes.length) onDone?.();
                }
              }}
              className={`px-2.5 py-1 border border-[#0a0a0a] font-hand font-bold text-base cursor-pointer transition-transform ${
                open
                  ? 'bg-[#facc15] text-[#0a0a0a] -rotate-2'
                  : 'bg-white text-[#525252] hover:scale-105'
              }`}
            >
              {open ? `🌻 ${n}` : `Petal ${i + 1}`}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BalloonPopGame({ onDone }: { onDone?: () => void }) {
  const balloons = [
    { id: 0, color: '#dc2626', msg: 'Cheers to you!' },
    { id: 1, color: '#facc15', msg: 'Cake soon!' },
    { id: 2, color: '#0a0a0a', msg: 'Big hugs!' },
  ];
  const [popped, setPopped] = useState<number[]>([]);
  return (
    <div className="bg-white border-2 border-[#0a0a0a] p-3">
      <span className="block font-type text-[10px] font-bold uppercase tracking-wider text-[#525252] mb-2">
        Pop the 3 Birthday Balloons ({popped.length}/3)
      </span>
      <div className="flex items-center justify-center gap-3">
        {balloons.map((b) => {
          const isPopped = popped.includes(b.id);
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                if (isPopped) return;
                soundEngine.playPuff();
                const next = [...popped, b.id];
                setPopped(next);
                if (next.length === balloons.length) onDone?.();
              }}
              className="cursor-pointer bg-transparent border-0 p-1"
            >
              {isPopped ? (
                <span className="inline-block bg-[#fef08a] border border-[#0a0a0a] px-2 py-1 font-hand font-bold text-base text-[#0a0a0a] anim-treat-pop">
                  ✦ {b.msg}
                </span>
              ) : (
                <span
                  style={{ backgroundColor: b.color }}
                  className="inline-flex w-10 h-12 rounded-full border-2 border-[#0a0a0a] items-center justify-center text-white font-type text-[10px] font-bold shadow-[2px_2px_0_#0a0a0a] hover:-translate-y-1 transition-transform"
                >
                  POP
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function OrigamiFortuneGame({ onDone }: { onDone?: () => void }) {
  const choices = [
    { label: 'Crimson', fortune: 'An unexpected dessert arrives first!' },
    { label: 'Gold', fortune: 'Your favorite song plays right on cue.' },
    { label: 'Midnight', fortune: 'A long laugh turns 10 PM into 1 AM.' },
    { label: 'Rose', fortune: 'A small wrapped box makes you grin.' },
  ];
  const [picked, setPicked] = useState<string | null>(null);
  const selected = choices.find((c) => c.label === picked);

  return (
    <div className="bg-[#fefce8] border-2 border-[#0a0a0a] p-3">
      <span className="block font-type text-[10px] font-bold uppercase tracking-wider text-[#991b1b] mb-2">
        Pick an Origami Corner
      </span>
      <div className="grid grid-cols-2 gap-1.5">
        {choices.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              setPicked(c.label);
              onDone?.();
            }}
            className={`border border-[#0a0a0a] py-1 px-2 font-type text-[10px] font-bold uppercase cursor-pointer ${
              picked === c.label
                ? 'bg-[#0a0a0a] text-[#facc15]'
                : 'bg-white text-[#0a0a0a] hover:bg-[#facc15]/50'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      {selected && (
        <p className="font-hand font-bold text-lg text-[#0a0a0a] mt-2 mb-0">
          ✦ {selected.fortune}
        </p>
      )}
    </div>
  );
}

function MatchboxEmberGame({ onDone }: { onDone?: () => void }) {
  const [lit, setLit] = useState(false);
  return (
    <div className="bg-[#121212] text-[#fffefa] border-2 border-[#0a0a0a] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-type text-[10px] uppercase tracking-wider text-[#d4d4d4]">
          Strike Match for Secret Ink
        </span>
        <button
          type="button"
          onClick={() => {
            soundEngine.playPuff();
            setLit(true);
            onDone?.();
            window.setTimeout(() => setLit(false), 4000);
          }}
          className="bg-[#dc2626] text-white border border-white/60 font-type text-[10px] font-bold uppercase px-2.5 py-1 cursor-pointer"
        >
          {lit ? '🔥 Burning…' : 'Strike Match'}
        </button>
      </div>
      <p
        className={`font-hand font-bold text-xl mt-2 mb-0 transition-all duration-500 ${
          lit ? 'text-[#fef08a] opacity-100 blur-0' : 'text-[#262626] opacity-25 blur-[2px] select-none'
        }`}
      >
        “Bring your appetite—candlelight &amp; sweet crust await you!”
      </p>
    </div>
  );
}

function MissingRhymeGame({ onDone }: { onDone?: () => void }) {
  const options = ['bright', 'ring', 'tea'];
  const [choice, setChoice] = useState<string | null>(null);
  const solved = choice === 'ring';
  return (
    <div className="bg-[#fefce8] border-2 border-[#0a0a0a] p-3">
      <span className="block font-type text-[10px] font-bold uppercase tracking-wider text-[#525252] mb-1.5">
        Complete the Rhyme: “Drop in the word that makes it ___”
      </span>
      <div className="flex items-center justify-center gap-2">
        {options.map((w) => (
          <button
            key={w}
            type="button"
            onClick={() => {
              setChoice(w);
              if (w === 'ring') {
                soundEngine.playUnlockChime();
                onDone?.();
              } else {
                soundEngine.playLockRattle();
              }
            }}
            className={`border border-[#0a0a0a] px-3 py-1 font-hand font-bold text-lg cursor-pointer ${
              choice === w && w === 'ring'
                ? 'bg-[#facc15] text-[#0a0a0a]'
                : choice === w
                ? 'bg-[#fecaca] text-[#991b1b]'
                : 'bg-white hover:bg-[#fef08a]'
            }`}
          >
            {w}
          </button>
        ))}
      </div>
      {solved && (
        <span className="block font-type text-[10px] font-bold text-[#166534] uppercase mt-1.5">
          ✓ POEM COMPLETE!
        </span>
      )}
    </div>
  );
}

function FlipPostcardGame({ onDone }: { onDone?: () => void }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <div className="border-2 border-[#0a0a0a] bg-white p-3">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="font-type text-[9px] font-bold uppercase tracking-wider text-[#991b1b]">
          {flipped ? 'Postcard Back · Airmail' : 'Postcard Front'}
        </span>
        <button
          type="button"
          onClick={() => {
            soundEngine.playPaperTap();
            setFlipped((f) => {
              const next = !f;
              if (next) onDone?.();
              return next;
            });
          }}
          className="bg-[#fefce8] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2 py-0.5 cursor-pointer"
        >
          ↻ Flip Card
        </button>
      </div>
      {flipped ? (
        <p className="font-hand font-bold text-lg text-[#0a0a0a] m-0">
          Stamped in red from Table 27: “No matter how many miles, every road brings me back to celebrating you.”
        </p>
      ) : (
        <p className="font-type text-[11px] text-[#525252] m-0">
          ✉ Tap “Flip Card” to read the hand-inked note stamped on the back.
        </p>
      )}
    </div>
  );
}

function MemoryPairGame({ onDone }: { onDone?: () => void }) {
  const cards = ['☕', '🌻', '🎂', '☕', '🌻', '🎂'];
  const [openIdx, setOpenIdx] = useState<number[]>([]);
  const [matched, setMatched] = useState<string[]>([]);

  const handleTap = (idx: number) => {
    const sym = cards[idx];
    if (matched.includes(sym) || openIdx.includes(idx) || openIdx.length >= 2) {
      return;
    }
    soundEngine.playPaperTap();
    const next = [...openIdx, idx];
    setOpenIdx(next);
    if (next.length === 2) {
      const [a, b] = next;
      if (cards[a] === cards[b]) {
        soundEngine.playCatchNote(matched.length + 1);
        const nextMatched = [...matched, cards[a]];
        setMatched(nextMatched);
        setOpenIdx([]);
        if (nextMatched.length === 3) onDone?.();
      } else {
        window.setTimeout(() => setOpenIdx([]), 550);
      }
    }
  };

  return (
    <div className="bg-[#f5f3ed] border-2 border-[#0a0a0a] p-3">
      <span className="block font-type text-[10px] font-bold uppercase tracking-wider text-[#525252] mb-2">
        Match the 3 Café Pairs ({matched.length}/3)
      </span>
      <div className="grid grid-cols-6 gap-1.5">
        {cards.map((sym, idx) => {
          const isUp = openIdx.includes(idx) || matched.includes(sym);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleTap(idx)}
              className={`h-9 border border-[#0a0a0a] text-sm cursor-pointer ${
                matched.includes(sym)
                  ? 'bg-[#fef08a]'
                  : isUp
                  ? 'bg-white'
                  : 'bg-[#0a0a0a] text-[#facc15]'
              }`}
            >
              {isUp ? sym : '?'}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function EveVoteGame({ onDone }: { onDone?: () => void }) {
  const [mood, setMood] = useState<string | null>(null);
  return (
    <div className="bg-[#fefce8] border-2 border-[#0a0a0a] p-3">
      <span className="block font-type text-[10px] font-bold uppercase tracking-wider text-[#991b1b] mb-2">
        Birthday-Eve Table Mood
      </span>
      <div className="flex flex-wrap justify-center gap-2">
        {['Starlit Corner ☕', 'Candlelit Feast 🕯'].map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => {
              soundEngine.playUnlockChime();
              setMood(opt);
              onDone?.();
            }}
            className={`border border-[#0a0a0a] px-2.5 py-1 font-type text-[10px] font-bold cursor-pointer ${
              mood === opt ? 'bg-[#facc15]' : 'bg-white hover:bg-[#fef08a]'
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
      {mood && (
        <p className="font-hand font-bold text-lg text-[#0a0a0a] mt-1.5 mb-0">
          Reserved: {mood}!
        </p>
      )}
    </div>
  );
}

function GoldenTicketGame({ onDone }: { onDone?: () => void }) {
  const [torn, setTorn] = useState(false);
  return (
    <div className="bg-[#facc15] border-2 border-[#0a0a0a] p-3 flex items-center justify-between gap-2">
      <div className="text-left">
        <span className="block font-type text-[9px] font-bold uppercase tracking-wider text-[#991b1b]">
          Admit One · Table No. 27
        </span>
        <span className="font-hand font-bold text-xl text-[#0a0a0a]">
          {torn ? 'Ticket Validated — See You at Midnight!' : 'Golden Birthday Pass'}
        </span>
      </div>
      <button
        type="button"
        onClick={() => {
          soundEngine.playWaxCrack();
          setTorn(true);
          onDone?.();
        }}
        className={`shrink-0 border-2 border-dashed border-[#0a0a0a] px-2.5 py-1.5 font-type text-[10px] font-bold uppercase cursor-pointer ${
          torn ? 'bg-[#0a0a0a] text-[#facc15]' : 'bg-white text-[#0a0a0a]'
        }`}
      >
        {torn ? 'TEAR ✓' : 'Tear Stub'}
      </button>
    </div>
  );
}

export function DailyMysteryExperience({
  day,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  customPrompt,
  gateMode = false,
  completed = false,
  onComplete,
}: DailyMysteryExperienceProps) {
  const isHourly = countdownMode === '12-hour';
  const unitPrefix = formatCheckpointPrefix(countdownMode);
  const rhyme =
    (isHourly ? HOURLY_RHYMES[day] ?? HOURLY_RHYMES[1] : DAILY_RHYMES[day] ?? DAILY_RHYMES[1]);
  const [localDone, setLocalDone] = useState(completed);

  const handleDone = () => {
    if (!localDone) {
      setLocalDone(true);
      onComplete?.();
    }
  };

  return (
    <div className="mt-3 pt-3 border-t border-dashed border-[#0a0a0a]/25 text-left space-y-2.5">
      {gateMode && (
        <div className="bg-[#fef08a] border-2 border-[#0a0a0a] px-3 py-2 flex items-center justify-between gap-2">
          <span className="font-type text-[10px] font-bold uppercase tracking-[0.14em] text-[#0a0a0a]">
            {customPrompt?.trim() ||
              `Play ${unitPrefix} ${day}’s mini-game to unseal ${
                isHourly ? 'this hour’s' : 'today’s'
              } surprise`}
          </span>
          <span className="font-type text-[9px] font-bold uppercase text-[#991b1b]">
            {localDone ? 'Done ✓' : 'Required'}
          </span>
        </div>
      )}

      {/* Playful daily rhyming stanza */}
      <div className="bg-[#fefce8] border-l-[3px] border-[#dc2626] px-3 py-2">
        <span className="block font-type text-[9px] font-bold uppercase tracking-[0.16em] text-[#dc2626]">
          {rhyme.badge}
        </span>
        {!gateMode && customPrompt?.trim() && (
          <p className="font-type text-[10.5px] font-bold text-[#991b1b] mt-1 mb-0">
            {customPrompt.trim()}
          </p>
        )}
        <p className="font-hand font-bold text-[1.16rem] leading-snug text-[#0a0a0a] mt-1 mb-0">
          {rhyme.lines.map((line, i) => (
            <React.Fragment key={i}>
              {line}
              {i < rhyme.lines.length - 1 && <br />}
            </React.Fragment>
          ))}
        </p>
      </div>

      {/* Distinct hourly/daily interactive mini-game / tactile card experience */}
      {day === 12 && <StarCatcherGame onDone={handleDone} isHourly={isHourly} />}
      {day === 11 && <CafeReceiptGame onDone={handleDone} />}
      {day === 10 && <ScratchFoilGame onDone={handleDone} />}
      {day === 9 && <SunflowerPetalGame onDone={handleDone} />}
      {day === 8 && <BalloonPopGame onDone={handleDone} />}
      {day === 7 && <OrigamiFortuneGame onDone={handleDone} />}
      {day === 6 && <MatchboxEmberGame onDone={handleDone} />}
      {day === 5 && <MissingRhymeGame onDone={handleDone} />}
      {day === 4 && <FlipPostcardGame onDone={handleDone} />}
      {day === 3 && <MemoryPairGame onDone={handleDone} />}
      {day === 2 && <EveVoteGame onDone={handleDone} />}
      {day === 1 && <GoldenTicketGame onDone={handleDone} />}
    </div>
  );
}
