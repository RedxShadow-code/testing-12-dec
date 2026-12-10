import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CONFIG } from '../config';
import { inspectAttrs } from '../lib/adminInspect';
import {
  type CafeWishSpecial,
  type InsideMediaEntry,
  resolveCafeWishMenu,
} from '../lib/insideMedia';
import { soundEngine } from '../lib/sound';
import { useSceneReveal } from '../lib/useSceneReveal';
import { CoffeeCupStickerSvg, RoseSvg, SunflowerSvg, VintageDateStamp } from './PaperMotifs';
import { type StoryShareInput } from './SecretTelegramToast';

export type { CafeWishSpecial };

export function CafeMenuSection({
  onShareToStory,
  insideMedia = {},
  name,
  ownerName,
  onHighlight,
}: {
  onShareToStory?: (payload: StoryShareInput) => void;
  insideMedia?: Record<string, InsideMediaEntry>;
  name?: string;
  ownerName?: string;
  onHighlight?: (note: string) => void;
}) {
  const { ref: revealRef, entered } = useSceneReveal<HTMLDivElement>(0.08);
  const specials = useMemo(() => resolveCafeWishMenu(insideMedia), [insideMedia]);
  const displayName = name?.trim() || CONFIG.NAME;
  const displayOwner = ownerName?.trim() || CONFIG.OWNER_NAME;
  const [selectedId, setSelectedId] = useState<string>(specials[0]?.id ?? 'espresso-morning');
  const [stampedOrders, setStampedOrders] = useState<Record<string, boolean>>({});
  const cancelTypewriterRef = useRef<(() => void) | null>(null);
  const cancelTickerRef = useRef<(() => void) | null>(null);

  const selectedItem =
    specials.find((item) => item.id === selectedId) ?? specials[0];

  useEffect(() => {
    return () => {
      cancelTypewriterRef.current?.();
      cancelTickerRef.current?.();
    };
  }, []);

  const handleSelectWish = (item: CafeWishSpecial) => {
    setSelectedId(item.id);
    soundEngine.playChord(item.chordHz);
    cancelTickerRef.current?.();
    cancelTickerRef.current = soundEngine.playTelegramTicker();
    cancelTypewriterRef.current?.();
    cancelTypewriterRef.current = soundEngine.playTypewriterBurst(12);
    onHighlight?.(`Tasted: ${item.name}`);
  };

  const handleToggleStamp = (id: string) => {
    soundEngine.playGavelThump();
    const wasStamped = Boolean(stampedOrders[id]);
    setStampedOrders((prev) => ({ ...prev, [id]: !prev[id] }));
    if (!wasStamped) {
      const item = specials.find((i) => i.id === id);
      onHighlight?.(`Ordered: ${item?.name ?? 'Café Special'}`);
    }
  };

  return (
    <section
      aria-label="The Birthday Café Menu"
      className="py-20 px-5 border-y-4 border-[#0a0a0a]"
      style={{ background: 'var(--desk)' }}
    >
      <div
        ref={revealRef}
        className={`max-w-5xl mx-auto scene-stage ${
          entered ? 'is-entered' : ''
        }`}
      >
        <div className="text-center mb-10">
          <span className="font-type text-xs uppercase tracking-[0.18em] text-[#dc2626] font-bold">
            Table No. 27 · Special Order Board
          </span>
          <h2 className="font-hand font-bold text-[clamp(2.8rem,10vw,4.6rem)] leading-none text-[#0a0a0a] dark:text-[#fafafa] mt-1">
            The Birthday Café Menu
          </h2>
          <p className="font-hand font-bold text-2xl text-[#525252] dark:text-[#d4d4d4] mt-1">
            Pick any cup or pastry on the menu to reveal its curated birthday mystery
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
          {/* Left Column: Selectable Thematic Wish Menu Card */}
          <div className="lg:col-span-6 paper-card-strong bg-[#fffefa] border-[3px] border-[#0a0a0a] p-5 sm:p-6 text-left flex flex-col justify-between">
            <i className="paper-tape" />
            <div>
              <div className="flex items-center justify-between border-b-2 border-[#0a0a0a] pb-3 mb-3">
                <div>
                  <span className="font-type text-[10px] font-bold uppercase tracking-[0.2em] text-[#dc2626] block">
                    Patisserie &amp; Pour
                  </span>
                  <h3 className="font-hand font-bold text-3xl leading-none text-[#0a0a0a]">
                    Curated Wishes &amp; Surprises
                  </h3>
                </div>
                <CoffeeCupStickerSvg className="w-11 h-11 shrink-0" />
              </div>

              <div className="divide-y divide-dashed divide-[#0a0a0a]/30">
                {specials.map((item) => {
                  const isActive = item.id === selectedItem.id;
                  const isClaimed = Boolean(stampedOrders[item.id]);
                  const slotId = item.id.startsWith('menu-custom-')
                    ? item.id
                    : `menu-${item.id}`;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      {...inspectAttrs({
                        tab: 'inside',
                        label: `Café Menu · ${item.name}`,
                        insideSlotId: slotId,
                        insideCategory: 'cafe_menu',
                      })}
                      onClick={() => handleSelectWish(item)}
                      className={`w-full py-3 px-3 text-left flex items-center justify-between gap-3 cursor-pointer border-0 transition-colors min-h-[54px] ${
                        isActive
                          ? 'bg-[#facc15] text-[#0a0a0a]'
                          : 'bg-transparent text-[#0a0a0a] hover:bg-[#fefce8]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-type text-[10px] font-bold text-[#991b1b] tabular-nums">
                            {item.orderNo}
                          </span>
                          <span className="font-hand font-bold text-2xl leading-none truncate">
                            {item.name}
                          </span>
                        </div>
                        <span className="font-type text-[10px] text-[#525252] block mt-0.5 truncate">
                          {item.pairing}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isClaimed && (
                          <span className="border border-[#dc2626] text-[#dc2626] font-type text-[9px] font-bold uppercase px-1.5 py-0.5 -rotate-6">
                            ORDERED ✓
                          </span>
                        )}
                        <span
                          className={`font-type text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 border border-[#0a0a0a] ${
                            isActive
                              ? 'bg-[#0a0a0a] text-[#facc15]'
                              : 'bg-[#fffefa] text-[#0a0a0a]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t-2 border-[#0a0a0a] flex items-center justify-between font-type text-[11px] text-[#525252]">
              <span>ALL WISHES ON THE HOUSE</span>
              <span>FOR {displayName.toUpperCase()}</span>
            </div>
          </div>

          {/* Right Column: Revealed Mystery Ticket & Wish Slip */}
          <div
            key={selectedItem.id}
            {...inspectAttrs({
              tab: 'inside',
              label: `Café Wish · ${selectedItem.name}`,
              insideSlotId: selectedItem.id.startsWith('menu-custom-')
                ? selectedItem.id
                : `menu-${selectedItem.id}`,
              insideCategory: 'cafe_menu',
            })}
            className="lg:col-span-6 paper-card-strong ruled-paper border-[3px] border-[#0a0a0a] p-6 pl-10 text-left relative flex flex-col justify-between gap-4 anim-treat-pop"
          >
            <i className="paper-tape" />
            <span
              aria-hidden="true"
              className="absolute top-0 bottom-0 left-7 w-[2px] bg-[#f2a1a1]"
            />

            <div>
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <span className="bg-[#dc2626] text-white font-type text-[10px] font-bold uppercase tracking-[0.18em] px-2 py-0.5 inline-block">
                    {selectedItem.orderNo} · {selectedItem.name}
                  </span>
                  <h3 className="font-hand font-bold text-3xl sm:text-4xl leading-[1.05] text-[#0a0a0a] mt-2">
                    {selectedItem.wishTitle}
                  </h3>
                </div>
                <div className="shrink-0 hidden sm:block">
                  <VintageDateStamp label="SERVED" />
                </div>
              </div>

              <p className="font-hand font-bold text-2xl leading-snug text-[#404040] mt-2">
                {selectedItem.wishText}
              </p>

              {selectedItem.imageUrl && (
                <div className="mt-4 border-2 border-[#0a0a0a] bg-[#e4e2dd] aspect-[16/9] overflow-hidden">
                  <img
                    src={selectedItem.imageUrl}
                    alt={selectedItem.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Curated Mystery Surprise Box */}
              <div className="mt-5 bg-[#fefce8] border-2 border-[#0a0a0a] p-4 shadow-[3px_3px_0_rgba(0,0,0,0.2)] relative">
                <div className="flex items-center gap-2 mb-1">
                  {selectedItem.id.length % 2 === 0 ? (
                    <SunflowerSvg className="w-7 h-7 shrink-0" />
                  ) : (
                    <RoseSvg className="w-7 h-7 shrink-0" />
                  )}
                  <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#dc2626]">
                    Unlocked Menu Mystery
                  </span>
                </div>
                <p className="font-type text-xs leading-relaxed text-[#0a0a0a]">
                  {selectedItem.mysteryGift}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-dashed border-[#0a0a0a]/30">
              <button
                type="button"
                onClick={() => handleToggleStamp(selectedItem.id)}
                className={`border-2 border-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-4 py-2.5 cursor-pointer min-h-[42px] ${
                  stampedOrders[selectedItem.id]
                    ? 'bg-[#dc2626] text-white'
                    : 'bg-[#facc15] text-[#0a0a0a]'
                }`}
              >
                {stampedOrders[selectedItem.id]
                  ? 'Order Stamped ✓'
                  : 'Stamp & Claim Order →'}
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {onShareToStory && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      onShareToStory({
                        title: `${selectedItem.orderNo} · ${selectedItem.name}`,
                        quote: `${selectedItem.wishTitle} — ${selectedItem.mysteryGift}`,
                        sender: displayOwner,
                        badge: 'CAFÉ WISH MENU',
                      });
                    }}
                    className="bg-white text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-xs font-bold uppercase tracking-wider px-3 py-2.5 cursor-pointer min-h-[42px]"
                  >
                    ↗ Story
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const idx = specials.findIndex((i) => i.id === selectedItem.id);
                    const next = specials[(idx + 1) % specials.length];
                    if (next) handleSelectWish(next);
                  }}
                  className="bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-xs font-bold uppercase tracking-wider px-3.5 py-2.5 cursor-pointer min-h-[42px]"
                >
                  Next Special →
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
