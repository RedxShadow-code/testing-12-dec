import React, { useEffect, useRef, useState } from 'react';
import { CONFIG } from '../config';
import type { SecretTelegramMessage } from '../lib/mailbox';
import { soundEngine } from '../lib/sound';
import { VintageMailboxSvg } from './VintageMailboxAdmin';

export interface StoryShareInput {
  title: string;
  quote: string;
  sender?: string;
  badge?: string;
  photoUrl?: string;
  signatureDataUrl?: string;
  dateLabel?: string;
}

interface FloatingInkReaction {
  uid: number;
  targetId: string;
  emoji: string;
  ix: number;
  iy: number;
  ir: number;
}

interface SecretTelegramToastProps {
  activeDispatch: SecretTelegramMessage | null;
  history: SecretTelegramMessage[];
  unreadCount: number;
  hasBottomBar?: boolean;
  onDismissActive: () => void;
  onOpenMailboxThread: () => void;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
  onShareToStory: (item: StoryShareInput) => void;
}

const QUICK_REACTION_EMOJIS = ['🌻', '❤️', '🥐', '⚖️', '🎂', '✨'];

export function SecretTelegramToast({
  activeDispatch,
  history,
  unreadCount,
  hasBottomBar = false,
  onDismissActive,
  onOpenMailboxThread,
  drawerOpen,
  onCloseDrawer,
  onShareToStory,
}: SecretTelegramToastProps) {
  const [seenState, setSeenState] = useState<'delivered' | 'seen'>('delivered');
  const [reactions, setReactions] = useState<Record<string, string>>({});
  const [holdPickerId, setHoldPickerId] = useState<string | null>(null);
  const [holdingId, setHoldingId] = useState<string | null>(null);
  const [floatingStamps, setFloatingStamps] = useState<FloatingInkReaction[]>(
    []
  );
  const holdTimerRef = useRef<number | null>(null);
  const seqRef = useRef(0);

  // Automatically transition receipt status from '✓ Delivered' to '✓✓ Seen just now'
  useEffect(() => {
    if (!activeDispatch) return;
    setSeenState('delivered');
    setHoldPickerId(null);
    const tid = window.setTimeout(() => {
      setSeenState('seen');
    }, 2400);
    return () => window.clearTimeout(tid);
  }, [activeDispatch?.id]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    };
  }, []);

  const formatTime = (ms: number) =>
    new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const spawnFloatingInkStamps = (targetId: string, emoji: string) => {
    const batch: FloatingInkReaction[] = Array.from({ length: 4 }, (_, idx) => {
      const uid = ++seqRef.current;
      return {
        uid,
        targetId,
        emoji,
        ix: (idx - 1.5) * 24 + (Math.random() - 0.5) * 16,
        iy: -74 - idx * 14 - Math.random() * 20,
        ir: ((idx % 2 === 0 ? -1 : 1) * (8 + Math.random() * 14)),
      };
    });

    setFloatingStamps((prev) => [...prev.slice(-16), ...batch]);
    window.setTimeout(() => {
      const ids = new Set(batch.map((b) => b.uid));
      setFloatingStamps((prev) => prev.filter((item) => !ids.has(item.uid)));
    }, 1450);
  };

  const handleReact = (id: string, emoji: string) => {
    soundEngine.playPaperTap();
    setReactions((prev) => ({
      ...prev,
      [id]: emoji,
    }));
    setHoldPickerId(null);
    spawnFloatingInkStamps(id, emoji);
  };

  const startHoldTimer = (msgId: string) => {
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    setHoldingId(msgId);
    holdTimerRef.current = window.setTimeout(() => {
      setHoldingId(null);
      soundEngine.playPaperTap();
      setHoldPickerId(msgId);
    }, 360);
  };

  const cancelHoldTimer = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldingId(null);
  };

  const renderFloatingStampsFor = (msgId: string) => {
    const mine = floatingStamps.filter((f) => f.targetId === msgId);
    if (mine.length === 0) return null;
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-30 flex justify-center overflow-visible"
      >
        {mine.map((stamp) => (
          <span
            key={stamp.uid}
            style={
              {
                '--ix': `${stamp.ix}px`,
                '--iy': `${stamp.iy}px`,
                '--ir': `${stamp.ir}deg`,
              } as React.CSSProperties
            }
            className="anim-ink-emoji absolute top-2 inline-flex items-center gap-1 px-2 py-0.5 border-2 border-[#991b1b] bg-[#fffefa]/95 text-[#991b1b] shadow-[2px_2px_0_rgba(153,27,27,0.32)] select-none"
          >
            <span className="text-base leading-none">{stamp.emoji}</span>
            <span className="font-type text-[8px] font-bold uppercase tracking-widest">
              INKED
            </span>
          </span>
        ))}
      </div>
    );
  };

  const renderHoldQuickTray = (msgId: string) => {
    if (holdPickerId !== msgId) return null;
    return (
      <div
        role="toolbar"
        aria-label="Quick ink-stamp reactions"
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute -top-12 left-1/2 -translate-x-1/2 z-30 bg-[#fffefa] border-2 border-[#0a0a0a] shadow-[3px_4px_0_#0a0a0a] px-2 py-1 flex items-center gap-1.5 anim-treat-pop"
      >
        {QUICK_REACTION_EMOJIS.map((em) => (
          <button
            key={em}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleReact(msgId, em);
            }}
            aria-label={`Ink stamp reaction ${em}`}
            className="w-8 h-8 flex items-center justify-center text-lg border border-transparent hover:border-[#991b1b] hover:bg-[#fef08a] cursor-pointer transition-transform hover:scale-110"
          >
            {em}
          </button>
        ))}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setHoldPickerId(null);
          }}
          aria-label="Close reaction picker"
          className="font-type text-[10px] px-1.5 text-[#525252] hover:text-[#0a0a0a] bg-transparent border-0 cursor-pointer"
        >
          ✕
        </button>
      </div>
    );
  };

  return (
    <>
      {/* Live Floating Vintage-Telegram Notification Bubble */}
      {activeDispatch && (
        <aside
          role="status"
          aria-live="polite"
          aria-label="Incoming Secret Telegram"
          className="fixed top-20 right-4 z-40 w-[calc(100vw-2rem)] max-w-[356px] anim-treat-pop"
        >
          <div className="paper-card-strong bg-[#fffefa] border-[3px] border-[#0a0a0a] p-3.5 text-left text-[#0a0a0a] relative overflow-visible">
            <i className="paper-tape" style={{ width: 58, marginLeft: -29 }} />

            {/* TG / Telegram Wire Header */}
            <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-[#0a0a0a]/25 pb-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 bg-[#dc2626] text-[#fef9c3] border-2 border-[#0a0a0a] font-type font-bold text-xs flex items-center justify-center shrink-0">
                  TG
                </span>
                <div className="min-w-0">
                  <span className="font-type text-[10px] font-bold uppercase tracking-[0.14em] text-[#dc2626] block truncate">
                    Secret Telegram · {activeDispatch.sender}
                  </span>
                  <span className="font-type text-[10px] text-[#525252] block truncate">
                    {activeDispatch.title}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  onDismissActive();
                }}
                aria-label="Dismiss Telegram bubble"
                className="bg-transparent border-0 text-[#525252] hover:text-[#0a0a0a] font-type text-xs p-1 cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            {/* Tap-and-Hold Telegram Bubble Content */}
            <div
              onPointerDown={() => startHoldTimer(activeDispatch.id)}
              onPointerUp={cancelHoldTimer}
              onPointerCancel={cancelHoldTimer}
              onPointerLeave={cancelHoldTimer}
              onContextMenu={(e) => {
                e.preventDefault();
                soundEngine.playPaperTap();
                setHoldPickerId(activeDispatch.id);
              }}
              className={`mt-2.5 bg-[#fefce8] border-2 border-[#0a0a0a] p-3 relative select-none cursor-pointer transition-transform ${
                holdingId === activeDispatch.id ? 'scale-[0.98]' : ''
              }`}
              title="Tap and hold bubble for vintage ink-stamped reactions"
            >
              {renderHoldQuickTray(activeDispatch.id)}
              {renderFloatingStampsFor(activeDispatch.id)}

              {/* Stamped Reaction Badge pinned on corner */}
              {reactions[activeDispatch.id] && (
                <span
                  aria-label={`Ink stamped reaction ${reactions[activeDispatch.id]}`}
                  className="absolute -bottom-2.5 -right-2 z-20 inline-flex items-center gap-1 px-2 py-0.5 border-2 border-[#991b1b] bg-[#fffefa] text-[#991b1b] font-type text-[11px] font-bold -rotate-6 shadow-[1px_2px_0_rgba(153,27,27,0.28)] anim-stamp-slam"
                >
                  <span>{reactions[activeDispatch.id]}</span>
                  <span className="text-[8px] tracking-widest">STAMP</span>
                </span>
              )}

              <p className="font-hand font-bold text-[1.45rem] leading-[1.15] text-[#0a0a0a]">
                {activeDispatch.body}
              </p>

              <div className="mt-2 flex items-center justify-between gap-2 pt-1.5 border-t border-dashed border-[#0a0a0a]/20">
                <div className="flex items-center gap-1">
                  {QUICK_REACTION_EMOJIS.slice(0, 4).map((em) => {
                    const active = reactions[activeDispatch.id] === em;
                    return (
                      <button
                        key={em}
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => handleReact(activeDispatch.id, em)}
                        className={`text-xs px-1.5 py-0.5 border cursor-pointer ${
                          active
                            ? 'bg-[#facc15] border-[#0a0a0a] scale-105'
                            : 'bg-white/70 border-[#0a0a0a]/25 hover:border-[#0a0a0a]'
                        }`}
                      >
                        {em}
                      </button>
                    );
                  })}
                  <span className="font-type text-[9px] text-[#737373] hidden sm:inline ml-1">
                    hold msg
                  </span>
                </div>

                {/* Live 'Delivered -> Seen' Telegram Indicator */}
                <span
                  className={`font-type text-[10px] font-bold uppercase tracking-wider transition-colors ${
                    seenState === 'seen' ? 'text-[#047857]' : 'text-[#737373]'
                  }`}
                >
                  {seenState === 'seen'
                    ? `✓✓ Seen · ${formatTime(activeDispatch.receivedAt)}`
                    : `✓ Delivered · ${formatTime(activeDispatch.receivedAt)}`}
                </span>
              </div>
            </div>

            {/* Share to Story & Dispatch Thread Footer */}
            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  onShareToStory({
                    title: activeDispatch.title,
                    quote: activeDispatch.body,
                    sender: activeDispatch.sender,
                    badge: activeDispatch.badge || 'SECRET TELEGRAM',
                    photoUrl: activeDispatch.photoUrl,
                  });
                }}
                className="flex-1 bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 cursor-pointer hover:bg-[#fde047]"
              >
                ↗ Share to Story
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  onOpenMailboxThread();
                }}
                className="bg-[#0a0a0a] text-white border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 cursor-pointer"
              >
                Inbox ({history.length})
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Floating Animated Mail-Flag Dispatch Dock (Bottom-Right, separate from Sky HUD & Dock) */}
      {(history.length > 0 || unreadCount > 0) && (
        <button
          type="button"
          onClick={() => {
            soundEngine.playPaperTap();
            onOpenMailboxThread();
          }}
          aria-label={`Open Secret Telegram & Mailbox (${unreadCount} unread)`}
          className={`fixed right-4 z-30 bg-[#fffefa] dark:bg-[#171717] text-[#0a0a0a] dark:text-[#fafafa] border-2 border-[#0a0a0a] dark:border-[#fafafa]/70 px-3 py-1.5 shadow-[3px_4px_0_#0a0a0a] flex items-center gap-2 cursor-pointer hover:bg-[#fef08a] dark:hover:bg-[#262626] min-h-[44px] ${
            hasBottomBar
              ? 'bottom-[74px] sm:bottom-[56px]'
              : 'bottom-4'
          }`}
        >
          <VintageMailboxSvg
            flagUp={unreadCount > 0}
            className="w-8 h-8 shrink-0"
          />
          <div className="text-left">
            <span className="font-type text-[10px] font-bold uppercase tracking-wider block leading-none text-[#dc2626]">
              {unreadCount > 0
                ? `${unreadCount} New Dispatch!`
                : 'Secret Telegrams'}
            </span>
            <span className="font-hand font-bold text-lg leading-none block mt-0.5">
              {history.length} {history.length === 1 ? 'letter' : 'letters'}
            </span>
          </div>
        </button>
      )}

      {/* TG-Style Chat Dispatch History Modal with Tap-and-Hold Reactions */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Secret Telegram Dispatch Box"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              soundEngine.playPaperTap();
              onCloseDrawer();
            }
          }}
          className="fixed inset-0 z-50 bg-[#0a0a0a]/75 flex items-center justify-center p-4 anim-modal-bg"
        >
          <div className="paper-card-strong w-full max-w-lg bg-[#fffefa] border-[3px] border-[#0a0a0a] p-5 text-[#0a0a0a] text-left relative max-h-[88vh] flex flex-col">
            <i className="paper-tape" />

            <div className="flex items-center justify-between gap-3 border-b-2 border-dashed border-[#0a0a0a]/30 pb-3">
              <div className="flex items-center gap-3">
                <VintageMailboxSvg
                  flagUp={history.length > 0}
                  className="w-11 h-11 shrink-0"
                />
                <div>
                  <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#dc2626] block">
                    Table No. 27 · Tap &amp; Hold to Ink-Stamp
                  </span>
                  <h2 className="font-hand font-bold text-3xl leading-none mt-0.5">
                    Secret Telegrams for {CONFIG.NAME}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  onCloseDrawer();
                }}
                aria-label="Close Telegram thread"
                className="bg-[#0a0a0a] text-white font-type text-xs uppercase px-3 py-1.5 border-0 cursor-pointer min-h-[36px]"
              >
                ✕ Close
              </button>
            </div>

            <div className="mt-4 space-y-4 overflow-y-auto pt-3 pr-1 flex-1">
              {history.length === 0 ? (
                <p className="font-type text-xs text-[#737373] py-8 text-center">
                  No telegram dispatches received yet. Unlock a checkpoint or check back when the mail flag rises!
                </p>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    onPointerDown={() => startHoldTimer(item.id)}
                    onPointerUp={cancelHoldTimer}
                    onPointerCancel={cancelHoldTimer}
                    onPointerLeave={cancelHoldTimer}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      soundEngine.playPaperTap();
                      setHoldPickerId(item.id);
                    }}
                    className={`bg-[#fefce8] border-2 border-[#0a0a0a] p-3.5 shadow-[2px_3px_0_rgba(0,0,0,0.18)] relative select-none cursor-pointer transition-transform ${
                      holdingId === item.id ? 'scale-[0.985]' : ''
                    }`}
                  >
                    {renderHoldQuickTray(item.id)}
                    {renderFloatingStampsFor(item.id)}

                    {reactions[item.id] && (
                      <span className="absolute -top-3 right-3 z-20 inline-flex items-center gap-1 px-2 py-0.5 border-2 border-[#991b1b] bg-[#fffefa] text-[#991b1b] font-type text-[11px] font-bold rotate-3 shadow-[1px_2px_0_rgba(153,27,27,0.28)] anim-stamp-slam">
                        <span>{reactions[item.id]}</span>
                        <span className="text-[8px] tracking-widest">INKED</span>
                      </span>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#dc2626]">
                        {item.sender} · {item.title}
                      </span>
                      <span className="font-type text-[10px] text-[#047857] font-bold">
                        ✓✓ Seen · {formatTime(item.receivedAt)}
                      </span>
                    </div>

                    <p className="font-hand font-bold text-2xl leading-snug text-[#0a0a0a]">
                      {item.body}
                    </p>

                    <div className="mt-2.5 pt-2 border-t border-dashed border-[#0a0a0a]/20 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {QUICK_REACTION_EMOJIS.map((em) => (
                          <button
                            key={em}
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={() => handleReact(item.id, em)}
                            className={`text-xs px-1.5 py-0.5 border cursor-pointer ${
                              reactions[item.id] === em
                                ? 'bg-[#facc15] border-[#0a0a0a]'
                                : 'bg-white border-[#0a0a0a]/25 hover:border-[#0a0a0a]'
                            }`}
                          >
                            {em}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => {
                          soundEngine.playPaperTap();
                          onShareToStory({
                            title: item.title,
                            quote: item.body,
                            sender: item.sender,
                            badge: item.badge || 'TG SECRET MEMORY',
                            photoUrl: item.photoUrl,
                          });
                        }}
                        className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1 cursor-pointer"
                      >
                        ↗ Share to Story Card
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
