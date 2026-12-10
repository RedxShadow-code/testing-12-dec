import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CONFIG } from '../config';
import { saveGuestbookNoteToFirestore } from '../lib/firestoreStore';
import {
  formatGuestbookOpenedTime,
  loadGuestbookOpenMeta,
  loadSeenGuestbookIds,
  loadSeenGuestbookMap,
  markGuestbookIdsSeen,
  recordGuestbookOpened,
  type GuestbookNote,
  type GuestbookOpenMeta,
  type GuestbookSortMode,
} from '../lib/guestbook';
import { soundEngine } from '../lib/sound';
import {
  DEFAULT_COUNTDOWN_MODE,
  formatCountdownUnit,
  type CountdownMode,
} from '../lib/countdown';
import { useSceneReveal } from '../lib/useSceneReveal';
import { GuestbookReadTimeBadge } from './GuestbookReadTimeBadge';
import { triggerGuestbookCoffeeRing } from './PaperStainDripLayer';
import { PaperTearPadlockCard } from './PaperMotifs';
import type { StoryShareInput } from './SecretTelegramToast';

interface GuestbookSectionProps {
  notes: GuestbookNote[];
  sealedCount?: number;
  inkColor: string;
  locked?: boolean;
  daysLeft?: number;
  countdownMode?: CountdownMode;
  hostUnlockAll?: boolean;
  hostActuallySealed?: boolean;
  onNoteSubmitted: (nextNotes: GuestbookNote[]) => void;
  onNoteSeen?: (note: GuestbookNote) => void;
  onShareToStory?: (payload: StoryShareInput) => void;
}

interface StrokeSegment {
  points: Array<{ x: number; y: number }>;
  color: string;
}

export function GuestbookSection({
  notes,
  sealedCount,
  inkColor,
  locked = true,
  daysLeft = 12,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  hostUnlockAll = false,
  hostActuallySealed = false,
  onNoteSubmitted,
  onNoteSeen,
  onShareToStory,
}: GuestbookSectionProps) {
  const { ref: stageRef, entered } = useSceneReveal<HTMLElement>(0.06);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const strokesRef = useRef<StrokeSegment[]>([]);
  const activeStrokeRef = useRef<StrokeSegment | null>(null);

  const [author, setAuthor] = useState('');
  const [note, setNote] = useState('');
  const [hasInk, setHasInk] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [guestbookOpened, setGuestbookOpened] = useState(false);
  const openedRecordedRef = useRef(false);
  const [seenNoteIds, setSeenNoteIds] = useState<string[]>(() =>
    loadSeenGuestbookIds()
  );
  const [seenNoteMap, setSeenNoteMap] = useState<Record<string, number>>(() =>
    loadSeenGuestbookMap()
  );
  const [openMeta, setOpenMeta] = useState<GuestbookOpenMeta>(() =>
    loadGuestbookOpenMeta()
  );
  const [showAllNotes, setShowAllNotes] = useState(false);
  const [sortBy, setSortBy] = useState<GuestbookSortMode>('newest');
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});

  // Detect once the visitor has unlocked & opened/scrolled into the guestbook
  useEffect(() => {
    if (locked) {
      setGuestbookOpened(false);
      return;
    }
    if (entered) {
      setGuestbookOpened(true);
      return;
    }
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setGuestbookOpened(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setGuestbookOpened(true);
          obs.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [locked, entered, stageRef]);

  // Record when the visitor opened the guestbook (preserving previousOpenedAt for display)
  useEffect(() => {
    if (locked || !guestbookOpened || openedRecordedRef.current) return;
    openedRecordedRef.current = true;
    setOpenMeta(recordGuestbookOpened());
  }, [locked, guestbookOpened]);

  const seenSet = useMemo(() => new Set(seenNoteIds), [seenNoteIds]);

  const ledgerNumberById = useMemo(() => {
    const newestFirst = [...notes].sort((a, b) => b.createdAt - a.createdAt);
    const map = new Map<string, number>();
    newestFirst.forEach((item, index) => {
      map.set(item.id, newestFirst.length - index);
    });
    return map;
  }, [notes]);

  const filteredSortedNotes = useMemo(() => {
    if (sortBy === 'oldest') {
      return [...notes].sort((a, b) => a.createdAt - b.createdAt);
    }
    if (sortBy === 'unread') {
      return notes
        .filter((item) => !seenSet.has(item.id))
        .sort((a, b) => b.createdAt - a.createdAt);
    }
    return [...notes].sort((a, b) => b.createdAt - a.createdAt);
  }, [notes, sortBy, seenSet]);

  const displayedNotes = showAllNotes
    ? filteredSortedNotes
    : filteredSortedNotes.slice(0, 6);
  const unreadTotalCount = notes.filter((item) => !seenSet.has(item.id)).length;
  const lastOpenedDisplayTs = openMeta.previousOpenedAt ?? openMeta.lastOpenedAt;
  const lastOpenedLabel = formatGuestbookOpenedTime(lastOpenedDisplayTs);

  const handleMarkOneRead = useCallback(
    (item: GuestbookNote) => {
      setSeenNoteIds((prev) => {
        if (prev.includes(item.id)) return prev;
        return markGuestbookIdsSeen([item.id]);
      });
      setSeenNoteMap(loadSeenGuestbookMap());
      onNoteSeen?.(item);
    },
    [onNoteSeen]
  );

  const handleMarkAllRead = useCallback(() => {
    if (notes.length === 0) return;
    soundEngine.playPaperTap();
    const prevSet = new Set(seenNoteIds);
    const newlySeen = notes.filter((n) => !prevSet.has(n.id));
    setSeenNoteIds(markGuestbookIdsSeen(notes.map((n) => n.id)));
    setSeenNoteMap(loadSeenGuestbookMap());
    const targets = newlySeen.length > 0 ? newlySeen : notes;
    targets.forEach((n) => onNoteSeen?.(n));
  }, [notes, seenNoteIds, onNoteSeen]);

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.clientWidth || 560;
    const cssH = canvas.clientHeight || 176;
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    // Subtle ruled baseline across the signature pad
    ctx.save();
    ctx.strokeStyle = 'rgba(10, 10, 10, 0.12)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(18, cssH - 36);
    ctx.lineTo(cssW - 18, cssH - 36);
    ctx.stroke();
    ctx.restore();

    const drawSegment = (seg: StrokeSegment) => {
      if (seg.points.length === 0) return;
      ctx.save();
      ctx.strokeStyle = seg.color;
      ctx.fillStyle = seg.color;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (seg.points.length === 1) {
        ctx.beginPath();
        ctx.arc(seg.points[0].x, seg.points[0].y, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      ctx.beginPath();
      ctx.moveTo(seg.points[0].x, seg.points[0].y);
      for (let i = 1; i < seg.points.length - 1; i++) {
        const midX = (seg.points[i].x + seg.points[i + 1].x) / 2;
        const midY = (seg.points[i].y + seg.points[i + 1].y) / 2;
        ctx.quadraticCurveTo(seg.points[i].x, seg.points[i].y, midX, midY);
      }
      const last = seg.points[seg.points.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
      ctx.restore();
    };

    for (const seg of strokesRef.current) {
      drawSegment(seg);
    }
    if (activeStrokeRef.current) {
      drawSegment(activeStrokeRef.current);
    }
  }, []);

  useEffect(() => {
    redrawCanvas();
    const onResize = () => redrawCanvas();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [redrawCanvas]);

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getLocalPoint(e);
    activeStrokeRef.current = { points: [pt], color: inkColor };
    setHasInk(true);
    setErrorMsg('');
    setStatusMsg('');
    redrawCanvas();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !activeStrokeRef.current) return;
    const pt = getLocalPoint(e);
    const pts = activeStrokeRef.current.points;
    const prev = pts[pts.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 1.5) {
      pts.push(pt);
      redrawCanvas();
    }
  };

  const finishStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (activeStrokeRef.current && activeStrokeRef.current.points.length > 0) {
      strokesRef.current.push(activeStrokeRef.current);
    }
    activeStrokeRef.current = null;
    redrawCanvas();
  };

  const handleUndo = () => {
    soundEngine.playPaperTap();
    strokesRef.current.pop();
    setHasInk(strokesRef.current.length > 0);
    redrawCanvas();
  };

  const handleClear = () => {
    soundEngine.playPaperTap();
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setHasInk(false);
    redrawCanvas();
  };

  /** Exports pure transparent PNG of strokes (without background rule line) so signed cards look hand-inked on any ledger */
  const exportCleanSignaturePng = (): string | null => {
    const source = canvasRef.current;
    if (!source || strokesRef.current.length === 0) return null;

    const cssW = source.clientWidth || 560;
    const cssH = source.clientHeight || 176;
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = 560;
    exportCanvas.height = 176;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return null;

    const scaleX = 560 / cssW;
    const scaleY = 176 / cssH;

    for (const seg of strokesRef.current) {
      if (seg.points.length === 0) continue;
      ctx.save();
      ctx.strokeStyle = seg.color;
      ctx.fillStyle = seg.color;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (seg.points.length === 1) {
        ctx.beginPath();
        ctx.arc(seg.points[0].x * scaleX, seg.points[0].y * scaleY, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(seg.points[0].x * scaleX, seg.points[0].y * scaleY);
        for (let i = 1; i < seg.points.length - 1; i++) {
          const midX = ((seg.points[i].x + seg.points[i + 1].x) / 2) * scaleX;
          const midY = ((seg.points[i].y + seg.points[i + 1].y) / 2) * scaleY;
          ctx.quadraticCurveTo(
            seg.points[i].x * scaleX,
            seg.points[i].y * scaleY,
            midX,
            midY
          );
        }
        const last = seg.points[seg.points.length - 1];
        ctx.lineTo(last.x * scaleX, last.y * scaleY);
        ctx.stroke();
      }
      ctx.restore();
    }

    return exportCanvas.toDataURL('image/png');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!hasInk || strokesRef.current.length === 0) {
      soundEngine.playLockRattle();
      setErrorMsg('Draw your handwritten signature or sketch on the pad first.');
      return;
    }

    const signatureDataUrl = exportCleanSignaturePng();
    if (!signatureDataUrl) {
      setErrorMsg('Could not capture signature pad.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const cleanAuthor = author.trim() || 'A Friend at Table 27';
      const cleanNote = note.trim();
      const res = await fetch('/api/guestbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author: cleanAuthor,
          note: cleanNote,
          signatureDataUrl,
          inkColor,
        }),
      });
      const data = (await res.json()) as {
        guestbookNotes?: GuestbookNote[];
        error?: string;
      };

      let savedList: GuestbookNote[] | null = null;
      let noteToCloud: GuestbookNote = {
        id: `gb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        author: cleanAuthor,
        note: cleanNote,
        signatureDataUrl,
        inkColor,
        createdAt: Date.now(),
      };

      if (res.ok && Array.isArray(data.guestbookNotes)) {
        savedList = data.guestbookNotes;
        if (data.guestbookNotes[0]) {
          noteToCloud = data.guestbookNotes[0];
        }
      } else if (res.status !== 403 && !locked) {
        setErrorMsg(data.error || 'Could not save your guestbook note.');
        return;
      }

      if (!locked) {
        try {
          await saveGuestbookNoteToFirestore(noteToCloud);
          if (!savedList) {
            savedList = [noteToCloud, ...notes];
          }
        } catch (cloudErr) {
          if (!savedList) {
            setErrorMsg(
              cloudErr instanceof Error
                ? cloudErr.message
                : 'Could not save your guestbook note.'
            );
            return;
          }
        }
      }

      if (!savedList) {
        setErrorMsg(data.error || 'Guestbook is sealed by host.');
        return;
      }

      soundEngine.playUnlockChime();
      soundEngine.playTelegramTicker();
      setSeenNoteIds(markGuestbookIdsSeen([noteToCloud.id]));
      setSeenNoteMap(loadSeenGuestbookMap());
      onNoteSubmitted(savedList);
      triggerGuestbookCoffeeRing({ author: cleanAuthor });
      setAuthor('');
      setNote('');
      strokesRef.current = [];
      setHasInk(false);
      redrawCanvas();
      setStatusMsg('Signed & tucked into the host’s Vintage Mailbox!');
    } catch {
      setErrorMsg('Network error while posting to the guestbook.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      ref={stageRef}
      data-quill-zone="guestbook"
      aria-label="Birthday Guestbook"
      className={`scene-stage ${
        entered ? 'is-entered' : ''
      } relative z-10 max-w-[960px] mx-auto px-5 pt-6 pb-14`}
    >
      <div className="text-center mb-6">
        <span className="font-type text-[11px] font-bold uppercase tracking-[0.22em] text-[#fef08a] drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
          Table No. 27 · Visitor Ledger
        </span>
        <h2 className="font-hand font-bold text-[clamp(2.6rem,9vw,4.3rem)] leading-none text-[#ffffff] drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] mt-1">
          Sign the Guestbook
        </h2>
        <p className="font-hand font-bold text-2xl text-[#fffefa] drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] mt-1">
          {locked
            ? 'Sealed with a brass clasp until the final birthday celebration.'
            : 'Leave a handwritten note or scribble — it lands straight in the host’s Vintage Mailbox.'}
        </p>
        {!locked && notes.length === 0 && (
          <div className="mt-2 flex justify-center">
            <GuestbookReadTimeBadge notes={notes} variant="ledger-inline" />
          </div>
        )}
      </div>

      {locked ? (
        <PaperTearPadlockCard
          eyebrow="Visitor Ledger · Sealed by Host"
          title="This Guestbook Opens When Unsealed"
          description={`The fountain pen and signature ledger are tucked safely behind a padlock${
            daysLeft > 0
              ? ` (${daysLeft} ${formatCountdownUnit(daysLeft, countdownMode)} on the road)`
              : ''
          }. This seal lifts only when the host unlocks it from the Admin Panel.`}
          sealLabel="Padlock Active · Host Controlled"
          secondaryMeta={
            (sealedCount ?? notes.length) > 0
              ? `${sealedCount ?? notes.length} Sealed Note${(sealedCount ?? notes.length) === 1 ? '' : 's'} Stored Inside`
              : 'Tap Padlock to Test Clasp'
          }
          onRattle={() => soundEngine.playLockRattle()}
        />
      ) : (
        <>
          {hostUnlockAll && hostActuallySealed && (
            <div className="mb-4 bg-[#fef08a] border-2 border-[#0a0a0a] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 font-type text-[10.5px] font-bold text-[#0a0a0a]">
              <span>✦ HOST WORK MODE · GUESTBOOK UNLOCKED FOR YOUR INSPECTION</span>
              <span className="bg-[#0a0a0a] text-[#facc15] px-2 py-0.5 text-[9px] uppercase">
                Visitors Still See Brass Padlock 🔒
              </span>
            </div>
          )}
          {/* Signature Pad Ledger Card */}
          <form
            onSubmit={handleSubmit}
            className="paper-card-strong ruled-paper border-[3px] border-[#0a0a0a] p-5 sm:p-7 text-left text-[#0a0a0a] relative"
          >
        <i className="paper-tape" />

        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-2 border-b border-dashed border-[#0a0a0a]/25">
          <div className="flex items-center gap-2">
            <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#991b1b]">
              Handwritten Signature Pad
            </span>
            <span
              className="inline-flex items-center gap-1.5 border border-[#0a0a0a] bg-[#fefce8] px-2 py-0.5 font-type text-[10px] font-bold"
              title="Current Virtual Inkwell color"
            >
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full border border-[#0a0a0a]"
                style={{ backgroundColor: inkColor }}
              />
              <span>Ink Ready</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!hasInk || submitting}
              className="bg-white border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1 cursor-pointer disabled:opacity-40 hover:bg-[#fefce8]"
            >
              ↶ Undo
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={!hasInk || submitting}
              className="bg-white border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1 cursor-pointer disabled:opacity-40 hover:bg-[#fef2f2]"
            >
              Clear Pad
            </button>
          </div>
        </div>

        {/* Minimal Canvas Signature Pad */}
        <div className="relative bg-[#fffefa] border-2 border-[#0a0a0a] shadow-[inset_0_2px_6px_rgba(0,0,0,0.06)]">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            style={{ touchAction: 'none' }}
            aria-label="Handwritten guestbook signature canvas"
            className="w-full h-[176px] block cursor-crosshair"
          />
          {!hasInk && (
            <span className="pointer-events-none absolute left-1/2 bottom-10 -translate-x-1/2 font-hand font-bold text-2xl text-[#525252] select-none whitespace-nowrap">
              sign or write your note here…
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mt-4">
          <label className="sm:col-span-4 block font-type text-xs font-bold">
            Your Name
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              maxLength={40}
              placeholder="e.g. Ananya"
              className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2 font-hand font-bold text-xl text-[#0a0a0a]"
            />
          </label>
          <label className="sm:col-span-8 block font-type text-xs font-bold">
            Short Note / Birthday Wish (optional)
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={280}
              placeholder="Happy birthday! Save me a pastry at Table 27…"
              className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2 font-hand font-bold text-xl text-[#0a0a0a]"
            />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-h-[20px]">
            {errorMsg && (
              <span className="font-type text-xs font-bold text-[#dc2626]">
                {errorMsg}
              </span>
            )}
            {statusMsg && (
              <span className="font-type text-xs font-bold text-[#166534]">
                ✓ {statusMsg}
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-5 py-2.5 cursor-pointer shadow-[2px_3px_0_#0a0a0a] hover:bg-[#fde047] disabled:opacity-55 min-h-[44px]"
          >
            {submitting ? 'Sealing Signature…' : 'Sign & Send to Mailbox →'}
          </button>
        </div>
      </form>

      {/* Public Gallery of Signed Guestbook Cards */}
      {notes.length > 0 && (
        <div
          className="mt-8"
          onPointerDown={() => {
            if (!guestbookOpened) setGuestbookOpened(true);
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-type text-[11px] font-bold uppercase tracking-[0.16em] text-[#fef08a] drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
                Signed Cards ({notes.length})
              </span>
              <GuestbookReadTimeBadge
                notes={notes}
                variant="ledger-inline"
                align="left"
              />
              <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#fffefa]/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
                {unreadTotalCount > 0
                  ? `· ${unreadTotalCount} new · ${notes.length - unreadTotalCount} seen`
                  : `· All ${notes.length} seen`}
                {lastOpenedLabel ? ` · Last opened ${lastOpenedLabel}` : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 bg-[#fffefa] border border-[#0a0a0a] px-2 py-0.5 shadow-[1px_2px_0_#0a0a0a]">
                <label
                  htmlFor="guestbook-sort-select"
                  className="font-type text-[9.5px] font-bold uppercase tracking-wider text-[#525252] whitespace-nowrap"
                >
                  Sort
                </label>
                <select
                  id="guestbook-sort-select"
                  aria-label="Sort guestbook notes"
                  value={sortBy}
                  onChange={(e) => {
                    soundEngine.playPaperTap();
                    setSortBy(e.target.value as GuestbookSortMode);
                    setShowAllNotes(false);
                  }}
                  className="bg-transparent font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a] py-1 pr-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#facc15] min-h-[30px]"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="unread">Unread Only</option>
                </select>
              </div>
              {unreadTotalCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="bg-[#fffefa] hover:bg-[#fef08a] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 cursor-pointer whitespace-nowrap min-h-[38px]"
                >
                  Mark all seen
                </button>
              )}
              <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#fffefa] drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
                Stored in Host Mailbox
              </span>
            </div>
          </div>

          {sortBy === 'unread' && filteredSortedNotes.length === 0 ? (
            <div className="paper-card bg-[#fffefa] border-2 border-[#0a0a0a] p-6 text-center space-y-2.5">
              <p className="font-hand font-bold text-2xl text-[#0a0a0a] m-0">
                Every signed guestbook card has already been read.
              </p>
              <p className="font-type text-[11px] text-[#525252] m-0">
                Switch back to view all {notes.length} note{notes.length === 1 ? '' : 's'} in chronological order.
              </p>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setSortBy('newest');
                }}
                className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-4 py-2 cursor-pointer min-h-[40px]"
              >
                Show Newest First
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {displayedNotes.map((item, idx) => {
                const isSeen = seenSet.has(item.id);
                const isHostSeen = Boolean(item.seenByHost);
                const ledgerNumber = ledgerNumberById.get(item.id) ?? notes.length - idx;
                const noteSeenAtLabel = formatGuestbookOpenedTime(
                  seenNoteMap[item.id] ?? lastOpenedDisplayTs
                );
                const hostSeenAtLabel = isHostSeen
                  ? formatGuestbookOpenedTime(item.hostSeenAt)
                  : '';
                const formattedStampDate = new Date(item.createdAt)
                  .toLocaleDateString('en-US', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })
                  .toUpperCase();

                return (
                  <article
                    key={item.id}
                    onClick={() => handleMarkOneRead(item)}
                    style={{
                      transform: `rotate(${idx % 2 === 0 ? '-0.8deg' : '0.9deg'})`,
                    }}
                    className={`paper-card bg-[#fffefa] border-2 border-[#0a0a0a] p-3.5 text-left relative flex flex-col justify-between gap-2.5 cursor-pointer ${
                      !isSeen ? 'hover:bg-[#fefce8]' : 'hover:bg-[#faf8f0]'
                    }`}
                  >
                    <i
                      className="paper-tape"
                      style={{ width: 52, height: 16, top: -8, marginLeft: -26 }}
                    />

                    {/* Subtle Ink-Blot Corner Seal on Unseen Guestbook Entries */}
                    {!isSeen && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-2 -right-2 w-6 h-6 pointer-events-none z-10 drop-shadow-[1px_1px_0_rgba(255,254,250,0.95)]"
                      >
                        <svg viewBox="0 0 28 28" className="w-full h-full">
                          <path
                            d="M14 4 C16.5 4, 18.2 5.9, 19.6 6.8 C21.4 8, 23.6 9.1, 23.1 12.1 C22.7 14.5, 24.4 16.4, 22.8 18.7 C21.2 21, 19 22.8, 16.2 22.7 C13.5 22.6, 11.7 24.1, 9.2 22.6 C6.7 21.1, 5.2 19, 5.5 15.8 C5.8 13.1, 4.2 10.8, 6.2 8.7 C8.1 6.7, 10.8 4, 14 4 Z"
                            fill="#1e1b4b"
                            stroke="#fffefa"
                            strokeWidth="1.6"
                          />
                          <circle cx="23.5" cy="6.5" r="2.1" fill="#991b1b" stroke="#fffefa" strokeWidth="1" />
                          <circle cx="5.2" cy="21.5" r="1.4" fill="#1e1b4b" />
                        </svg>
                      </span>
                    )}

                    {/* Top Note Meta + Subtle Ink-Blot New Badge or Seen + Timestamp Label */}
                    <div className="flex items-center justify-between gap-2 min-h-[18px]">
                      <span className="font-type text-[9px] font-bold uppercase tracking-[0.14em] text-[#737373] shrink-0">
                        Ledger #{ledgerNumber}
                      </span>

                      {!isSeen ? (
                        <span
                          aria-label="New unseen guestbook note — click to mark seen"
                          title="New — click this guestbook note to mark as seen"
                          className="inline-flex items-center gap-1 border border-[#1e1b4b]/40 bg-[#f5f3ff] px-1.5 py-0.5 font-type text-[8.5px] font-bold uppercase tracking-wider text-[#1e1b4b] select-none"
                        >
                          <svg
                            viewBox="0 0 18 18"
                            aria-hidden="true"
                            className="w-3 h-3 shrink-0"
                          >
                            <path
                              d="M9 2.5 C10.8 2.5, 11.8 4.1, 13.2 4.8 C14.6 5.6, 15.4 7.4, 14.8 9.2 C14.3 10.7, 15.1 12.6, 13.6 13.9 C12.2 15.2, 10.3 14.8, 8.7 15.3 C7.1 15.8, 5.2 14.7, 4.3 13.1 C3.4 11.5, 2.8 9.6, 3.8 7.8 C4.7 6.1, 6.7 2.5, 9 2.5 Z"
                              fill="#1e1b4b"
                            />
                            <circle cx="15.2" cy="4.2" r="1.4" fill="#991b1b" />
                          </svg>
                          <span>New</span>
                        </span>
                      ) : (
                        <span
                          aria-label={`Seen${noteSeenAtLabel ? ` · Guestbook last opened ${noteSeenAtLabel}` : ''}`}
                          title={
                            noteSeenAtLabel
                              ? `Seen · Guestbook last opened ${noteSeenAtLabel}`
                              : 'Seen — you have viewed this guestbook note'
                          }
                          className="inline-flex items-center gap-1 font-type text-[8.5px] font-bold uppercase tracking-wider text-[#525252] select-none text-right"
                        >
                          <svg
                            viewBox="0 0 16 16"
                            fill="none"
                            aria-hidden="true"
                            className="w-3 h-3 shrink-0 text-[#525252]"
                          >
                            <path
                              d="M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4-6.5-4-6.5-4Z"
                              stroke="currentColor"
                              strokeWidth="1.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            <circle cx="8" cy="8" r="1.75" fill="currentColor" />
                          </svg>
                          <span>
                            Seen{noteSeenAtLabel ? ` · ${noteSeenAtLabel}` : ''}
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="bg-[#fefce8] border border-[#0a0a0a]/15 p-2 flex items-center justify-center h-24 overflow-hidden">
                      {item.signatureDataUrl?.trim() ? (
                        <img
                          src={item.signatureDataUrl.trim()}
                          alt={`Handwritten signature by ${item.author}`}
                          loading="lazy"
                          decoding="async"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <span className="font-hand font-bold text-xl text-[#737373]">
                          {item.author}
                        </span>
                      )}
                    </div>

                    {item.note && (() => {
                      const isLong = item.note.length > 200;
                      const isExpanded = Boolean(expandedNotes[item.id]);
                      const displayNote =
                        isLong && !isExpanded
                          ? `${item.note.slice(0, 200).trimEnd()}…`
                          : item.note;
                      return (
                        <div className="space-y-1">
                          <p className="font-hand font-bold text-xl leading-snug text-[#0a0a0a] m-0">
                            “{displayNote}”
                          </p>
                          {isLong && (
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMarkOneRead(item);
                                soundEngine.playPaperTap();
                                setExpandedNotes((prev) => ({
                                  ...prev,
                                  [item.id]: !isExpanded,
                                }));
                              }}
                              className="inline-block font-type text-[10.5px] font-bold uppercase tracking-wider text-[#991b1b] hover:text-[#dc2626] underline underline-offset-2 bg-transparent border-0 p-0 cursor-pointer"
                            >
                              {isExpanded ? 'Show Less' : 'Read More'}
                            </button>
                          )}
                        </div>
                      );
                    })()}

                    <div className="pt-1.5 border-t border-dashed border-[#0a0a0a]/20 space-y-2">
                      <div className="flex items-center justify-between gap-2 font-type text-[10px] text-[#262626]">
                        <span className="font-bold text-[#0a0a0a] truncate">
                          — {item.author}
                        </span>
                        <span className="shrink-0">
                          {new Date(item.createdAt).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </span>
                      </div>

                      {/* Seen by Host Indicator — shifts color & icon once host opens Admin Panel and views this entry */}
                      <div className="flex items-center justify-between gap-2">
                        <span
                          data-host-seen={isHostSeen ? 'true' : 'false'}
                          aria-label={
                            isHostSeen
                              ? `Seen by Host${hostSeenAtLabel ? ` on ${hostSeenAtLabel}` : ''}`
                              : 'Seen by Host status: pending host view in Admin Panel'
                          }
                          title={
                            isHostSeen
                              ? `Host opened the Admin Panel and viewed this entry${hostSeenAtLabel ? ` (${hostSeenAtLabel})` : ''}`
                              : 'Pending — turns green once the host opens the Admin Panel and views this entry'
                          }
                          className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-type text-[9px] font-bold uppercase tracking-wider select-none transition-colors duration-200 ${
                            isHostSeen
                              ? 'bg-[#dcfce7] border-[#166534] text-[#14532d]'
                              : 'bg-[#f5f3ed] border-[#0a0a0a]/25 text-[#525252]'
                          }`}
                        >
                          {isHostSeen ? (
                            <svg
                              viewBox="0 0 16 16"
                              fill="none"
                              aria-hidden="true"
                              className="w-3 h-3 shrink-0 text-[#15803d]"
                            >
                              <circle
                                cx="8"
                                cy="8"
                                r="6.5"
                                stroke="currentColor"
                                strokeWidth="1.5"
                              />
                              <path
                                d="M5 8.2 L7.1 10.3 L11.2 5.8"
                                stroke="currentColor"
                                strokeWidth="1.6"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          ) : (
                            <svg
                              viewBox="0 0 16 16"
                              fill="none"
                              aria-hidden="true"
                              className="w-3 h-3 shrink-0 text-[#737373]"
                            >
                              <circle
                                cx="8"
                                cy="8"
                                r="6.25"
                                stroke="currentColor"
                                strokeWidth="1.4"
                                strokeDasharray="2.5 2"
                              />
                            </svg>
                          )}
                          <span>
                            {isHostSeen ? 'Seen by Host' : 'Seen by Host · Pending'}
                          </span>
                        </span>
                        {isHostSeen && hostSeenAtLabel && (
                          <span className="font-type text-[8.5px] font-bold text-[#166534] shrink-0">
                            {hostSeenAtLabel}
                          </span>
                        )}
                      </div>

                      {onShareToStory && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMarkOneRead(item);
                            soundEngine.playPaperTap();
                            onShareToStory({
                              title: `Guestbook · ${item.author}`,
                              quote:
                                item.note.trim() ||
                                `Signed with ink & birthday wishes for ${CONFIG.NAME} at Table No. 27.`,
                              sender: item.author,
                              badge: 'GUESTBOOK LEDGER',
                              signatureDataUrl: item.signatureDataUrl || undefined,
                              dateLabel: formattedStampDate,
                            });
                          }}
                          aria-label={`Share ${item.author}'s guestbook note`}
                          className="w-full inline-flex items-center justify-center gap-1.5 bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 cursor-pointer whitespace-nowrap min-h-[34px] shadow-[1px_2px_0_#0a0a0a]"
                        >
                          <span aria-hidden="true">↗</span>
                          <span>Share</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {filteredSortedNotes.length > 6 && (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setShowAllNotes((v) => !v);
                }}
                className="bg-[#fffefa] hover:bg-[#fef08a] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase tracking-wider px-4 py-2 cursor-pointer shadow-[2px_3px_0_#0a0a0a] min-h-[40px]"
              >
                {showAllNotes
                  ? 'Show Recent 6 Notes'
                  : `View All ${filteredSortedNotes.length} Guestbook Notes →`}
              </button>
            </div>
          )}
        </div>
      )}
        </>
      )}
    </section>
  );
}
