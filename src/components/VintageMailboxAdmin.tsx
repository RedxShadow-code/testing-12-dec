import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Printer } from 'lucide-react';
import { CONFIG } from '../config';
import { adminFetch } from '../lib/adminAuth';
import { isVerifiedHostFirebaseUser } from '../lib/firebase';
import {
  deleteGuestbookNoteFromFirestore,
  deleteMailboxMessageFromFirestore,
  saveMailboxMessageToFirestore,
} from '../lib/firestoreStore';
import {
  formatGuestbookOpenedTime,
  type GuestbookActivityRecord,
  type GuestbookNote,
} from '../lib/guestbook';
import type { MailboxMessage } from '../lib/mailbox';
import { soundEngine } from '../lib/sound';

const GuestbookPrintModal = lazy(() =>
  import('./GuestbookPrintModal').then((m) => ({
    default: m.GuestbookPrintModal,
  }))
);

interface VintageMailboxAdminProps {
  sessionToken: string | null;
  hasServerAuth?: boolean;
  firebaseUser?: User | null;
  messages: MailboxMessage[];
  guestbookNotes: GuestbookNote[];
  guestbookActivity?: Record<string, GuestbookActivityRecord>;
  guestbookLocked?: boolean;
  guestbookLockBusy?: boolean;
  onToggleGuestbookLock?: () => void;
  onHostViewedNote?: (note: GuestbookNote) => void;
  onMessagesChanged: (nextAll: MailboxMessage[], nextPublic: MailboxMessage[]) => void;
  onGuestbookChanged: (nextNotes: GuestbookNote[]) => void;
  onSessionExpired: () => void;
  onBanner: (msg: string) => void;
}

export function VintageMailboxSvg({
  flagUp,
  className = 'w-14 h-14',
}: {
  flagUp: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 88 88" className={className} aria-hidden="true">
      {/* Wooden Post */}
      <rect x="38" y="54" width="12" height="28" fill="#78350f" stroke="#0a0a0a" strokeWidth="2.4" />
      {/* Mailbox Body */}
      <path
        d="M16 32 C16 20, 32 18, 44 18 L62 18 C72 18, 76 26, 76 34 L76 54 L16 54 Z"
        fill="#dc2626"
        stroke="#0a0a0a"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Front Arch Door */}
      <path
        d="M16 34 C16 22, 28 20, 34 28 C38 34, 38 42, 38 54 L16 54 Z"
        fill="#991b1b"
        stroke="#0a0a0a"
        strokeWidth="2.4"
      />
      {/* Brass Nameplate */}
      <rect x="44" y="34" width="24" height="10" fill="#facc15" stroke="#0a0a0a" strokeWidth="1.8" />
      <line x1="48" y1="39" x2="64" y2="39" stroke="#0a0a0a" strokeWidth="1.6" />
      {/* Animated Mail Flag (Flips up when new/revealed dispatch exists) */}
      <g
        style={{
          transformOrigin: '60px 30px',
          transition: 'transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)',
          transform: flagUp ? 'rotate(0deg)' : 'rotate(88deg)',
        }}
        className={flagUp ? 'anim-mail-flag' : ''}
      >
        <rect x="58" y="8" width="4" height="22" fill="#0a0a0a" />
        <polygon
          points="62,8 78,12 62,19"
          fill="#facc15"
          stroke="#0a0a0a"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>
      {/* Letter peeking out when flag is up */}
      {flagUp && (
        <g transform="translate(12, 24) rotate(-12)">
          <rect x="0" y="0" width="18" height="12" fill="#fffefa" stroke="#0a0a0a" strokeWidth="1.8" />
          <polyline points="0,0 9,7 18,0" fill="none" stroke="#dc2626" strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
}

export function VintageMailboxAdmin({
  sessionToken,
  hasServerAuth = false,
  firebaseUser = null,
  messages,
  guestbookNotes,
  guestbookActivity = {},
  guestbookLocked = true,
  guestbookLockBusy = false,
  onToggleGuestbookLock,
  onHostViewedNote,
  onMessagesChanged,
  onGuestbookChanged,
  onSessionExpired,
  onBanner,
}: VintageMailboxAdminProps) {
  const [sender, setSender] = useState(CONFIG.OWNER_NAME);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [revealNow, setRevealNow] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const guestbookListRef = useRef<HTMLDivElement | null>(null);

  const revealedCount = messages.filter((m) => m.revealed).length;
  const draftCount = messages.length - revealedCount;
  const flagUp = messages.length > 0 || guestbookNotes.length > 0;

  const cloudReady = isVerifiedHostFirebaseUser(firebaseUser);

  // Mark individual signed guestbook notes as Seen by Host when visible inside the Mailbox Admin list
  useEffect(() => {
    if (!onHostViewedNote || guestbookNotes.length === 0) return;
    const container = guestbookListRef.current;
    if (!container) return;

    const noteById = new Map(guestbookNotes.map((n) => [n.id, n]));
    const markIfUnseen = (id: string | null) => {
      if (!id) return;
      const target = noteById.get(id);
      if (target && !target.seenByHost) {
        onHostViewedNote(target);
      }
    };

    const cards = Array.from(
      container.querySelectorAll<HTMLElement>('[data-host-guestbook-id]')
    );
    if (typeof IntersectionObserver === 'undefined') {
      guestbookNotes.forEach((n) => {
        if (!n.seenByHost) onHostViewedNote(n);
      });
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = (entry.target as HTMLElement).dataset.hostGuestbookId ?? null;
            markIfUnseen(id);
          }
        }
      },
      { root: container, threshold: 0.35 }
    );
    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [guestbookNotes, onHostViewedNote]);

  const handleStoreMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !body.trim()) return;
    setBusy(true);
    setError('');
    const cleanSender = sender.trim() || CONFIG.OWNER_NAME;
    const cleanTitle = title.trim() || 'Secret Dispatch';
    const cleanBody = body.trim();
    const now = Date.now();
    const fallbackMsg: MailboxMessage = {
      id: `mail-${now}-${Math.random().toString(36).slice(2, 7)}`,
      sender: cleanSender,
      title: cleanTitle,
      body: cleanBody,
      revealed: revealNow,
      createdAt: now,
      updatedAt: now,
    };

    try {
      let nextAll: MailboxMessage[] | null = null;
      let nextPublic: MailboxMessage[] | null = null;
      let msgForCloud: MailboxMessage = fallbackMsg;

      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch('/api/admin/mailbox', sessionToken, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sender: cleanSender,
            title: cleanTitle,
            body: cleanBody,
            revealed: revealNow,
          }),
        });
        const data = (await res.json()) as {
          mailboxMessages?: MailboxMessage[];
          publicMailbox?: MailboxMessage[];
          error?: string;
        };
        if (!res.ok) {
          if (res.status === 401 && !cloudReady) {
            onSessionExpired();
          }
          if (!cloudReady) {
            setError(data.error || 'Could not save secret letter.');
            return;
          }
        } else {
          nextAll = Array.isArray(data.mailboxMessages) ? data.mailboxMessages : [];
          nextPublic = Array.isArray(data.publicMailbox) ? data.publicMailbox : [];
          if (nextAll[0]) {
            msgForCloud = nextAll[0];
          }
        }
      }

      if (cloudReady) {
        await saveMailboxMessageToFirestore(firebaseUser, msgForCloud);
        if (!nextAll) {
          nextAll = [msgForCloud, ...messages];
          nextPublic = nextAll.filter((m) => m.revealed);
        }
      }

      if (revealNow) {
        soundEngine.playTelegramTicker();
      } else {
        soundEngine.playPaperTap();
      }

      onMessagesChanged(nextAll ?? [], nextPublic ?? []);
      setTitle('');
      setBody('');
      onBanner(
        revealNow
          ? 'Secret letter sent as Telegram dispatch to guest!'
          : 'Secret letter stored sealed in mailbox vault.'
      );
    } catch {
      setError('Network error while storing secret message.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleReveal = async (msg: MailboxMessage) => {
    if (busy) return;
    setBusy(true);
    setError('');
    const nextRevealed = !msg.revealed;
    try {
      let nextAll: MailboxMessage[] | null = null;
      let nextPublic: MailboxMessage[] | null = null;

      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch(
          `/api/admin/mailbox/${encodeURIComponent(msg.id)}/reveal`,
          sessionToken,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ revealed: nextRevealed }),
          }
        );
        const data = (await res.json()) as {
          mailboxMessages?: MailboxMessage[];
          publicMailbox?: MailboxMessage[];
          error?: string;
        };
        if (!res.ok) {
          if (res.status === 401 && !cloudReady) {
            onSessionExpired();
          }
          if (!cloudReady) {
            setError(data.error || 'Could not update letter status.');
            return;
          }
        } else {
          nextAll = Array.isArray(data.mailboxMessages) ? data.mailboxMessages : [];
          nextPublic = Array.isArray(data.publicMailbox) ? data.publicMailbox : [];
        }
      }

      if (cloudReady) {
        const updatedMsg: MailboxMessage = {
          ...msg,
          revealed: nextRevealed,
          updatedAt: Date.now(),
        };
        await saveMailboxMessageToFirestore(firebaseUser, updatedMsg);
        if (!nextAll) {
          nextAll = messages.map((m) => (m.id === msg.id ? updatedMsg : m));
          nextPublic = nextAll.filter((m) => m.revealed);
        }
      }

      if (nextRevealed) {
        soundEngine.playTelegramTicker();
        onBanner(`Revealed “${msg.title}” — live Telegram dispatched!`);
      } else {
        soundEngine.playPaperTap();
        onBanner(`Sealed “${msg.title}” back inside the mailbox.`);
      }
      onMessagesChanged(nextAll ?? [], nextPublic ?? []);
    } catch {
      setError('Network error while toggling letter reveal.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      let nextAll: MailboxMessage[] | null = null;
      let nextPublic: MailboxMessage[] | null = null;

      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch(
          `/api/admin/mailbox/${encodeURIComponent(id)}`,
          sessionToken,
          {
            method: 'DELETE',
          }
        );
        const data = (await res.json()) as {
          mailboxMessages?: MailboxMessage[];
          publicMailbox?: MailboxMessage[];
          error?: string;
        };
        if (!res.ok) {
          if (res.status === 401 && !cloudReady) {
            onSessionExpired();
          }
          if (!cloudReady) {
            setError(data.error || 'Could not delete letter.');
            return;
          }
        } else {
          nextAll = Array.isArray(data.mailboxMessages) ? data.mailboxMessages : [];
          nextPublic = Array.isArray(data.publicMailbox) ? data.publicMailbox : [];
        }
      }

      if (cloudReady) {
        await deleteMailboxMessageFromFirestore(firebaseUser, id);
        if (!nextAll) {
          nextAll = messages.filter((m) => m.id !== id);
          nextPublic = nextAll.filter((m) => m.revealed);
        }
      }

      soundEngine.playPaperTap();
      onMessagesChanged(nextAll ?? [], nextPublic ?? []);
    } catch {
      setError('Network error while deleting letter.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteGuestbookNote = async (id: string) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      let nextNotes: GuestbookNote[] | null = null;

      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch(
          `/api/admin/guestbook/${encodeURIComponent(id)}`,
          sessionToken,
          {
            method: 'DELETE',
          }
        );
        const data = (await res.json()) as {
          guestbookNotes?: GuestbookNote[];
          error?: string;
        };
        if (!res.ok) {
          if (res.status === 401 && !cloudReady) {
            onSessionExpired();
          }
          if (!cloudReady) {
            setError(data.error || 'Could not remove signed guestbook card.');
            return;
          }
        } else {
          nextNotes = Array.isArray(data.guestbookNotes) ? data.guestbookNotes : [];
        }
      }

      if (cloudReady) {
        await deleteGuestbookNoteFromFirestore(firebaseUser, id);
        if (!nextNotes) {
          nextNotes = guestbookNotes.filter((g) => g.id !== id);
        }
      }

      soundEngine.playPaperTap();
      onGuestbookChanged(nextNotes ?? []);
      onBanner('Removed signed guestbook card from mailbox.');
    } catch {
      setError('Network error while deleting guestbook card.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Mailbox Header with Animated Mail-Flag Indicator */}
      <div className="bg-[#fefce8] border-2 border-[#0a0a0a] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <VintageMailboxSvg flagUp={flagUp} className="w-16 h-16 shrink-0" />
          <div>
            <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#dc2626] block">
              {flagUp
                ? 'Flag Up · Mailbox Active'
                : 'Mailbox Empty · Flag Down'}
            </span>
            <h3 className="font-hand font-bold text-3xl leading-none mt-0.5 text-[#0a0a0a]">
              Vintage Mailbox &amp; TG Dispatches
            </h3>
            <p className="font-type text-[11px] text-[#525252] mt-1">
              Store sealed letters here and reveal them anytime — guests get an instant Secret Telegram bubble &amp; ticker chime.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 font-type text-[10px] font-bold uppercase">
          <span className="bg-[#dc2626] text-white px-2.5 py-1 border border-[#0a0a0a]">
            {revealedCount} Live
          </span>
          <span className="bg-white text-[#0a0a0a] px-2.5 py-1 border border-[#0a0a0a]">
            {draftCount} Sealed
          </span>
        </div>
      </div>

      {/* Compose Form */}
      <form
        onSubmit={handleStoreMessage}
        className="bg-[#f5f3ed] border-2 border-[#0a0a0a] p-4 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block font-type text-xs font-bold">
            From (Sender Label)
            <input
              type="text"
              value={sender}
              onChange={(e) => setSender(e.target.value)}
              maxLength={32}
              placeholder="Satyam"
              className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-1.5"
            />
          </label>
          <label className="block font-type text-xs font-bold">
            Telegram / Letter Subject
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={64}
              placeholder="e.g. Midnight Glovebox Clue"
              className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-1.5"
            />
          </label>
        </div>

        <label className="block font-type text-xs font-bold">
          Short Secret Message *
          <textarea
            rows={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={400}
            required
            placeholder="Write a secret birthday note or telegram stop..."
            className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2"
          />
        </label>

        {/* Quick Preset Chips */}
        <div className="flex flex-wrap gap-1.5">
          {[
            {
              title: 'Café Dispatch',
              body: 'Order your favourite pastry right now — today’s treat is already settled at Table No. 27.',
            },
            {
              title: 'Glovebox Note',
              body: 'Check inside the car glovebox before we head home tonight — left a birthday Polaroid there.',
            },
            {
              title: 'Future Advocate',
              body: 'Cross-examination pause: you are officially declared undefeated on your birthday.',
            },
          ].map((preset) => (
            <button
              key={preset.title}
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                setTitle(preset.title);
                setBody(preset.body);
              }}
              className="bg-white border border-[#0a0a0a] font-type text-[10px] px-2 py-1 cursor-pointer hover:bg-[#fef08a]"
            >
              + {preset.title}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 font-type text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={revealNow}
              onChange={(e) => setRevealNow(e.target.checked)}
              className="w-4 h-4 accent-[#dc2626]"
            />
            Reveal immediately as Telegram alert
          </label>

          <button
            type="submit"
            disabled={busy || !body.trim()}
            className="bg-[#dc2626] text-white border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-2.5 cursor-pointer disabled:opacity-50 min-h-[42px]"
          >
            {busy
              ? 'Saving...'
              : revealNow
              ? 'Send Secret Telegram →'
              : 'Store Sealed Letter'}
          </button>
        </div>

        {error && (
          <p className="font-type text-xs font-bold text-[#dc2626]">{error}</p>
        )}
      </form>

      {/* Stored Letters Vault */}
      <div>
        <span className="font-type text-[11px] font-bold uppercase tracking-wider block mb-2">
          Stored Letters in Mailbox ({messages.length})
        </span>
        {messages.length === 0 ? (
          <p className="font-type text-xs text-[#737373] border border-dashed border-[#0a0a0a]/30 p-3 text-center">
            No letters inside the mailbox yet. Compose one above to raise the flag!
          </p>
        ) : (
          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`border-2 border-[#0a0a0a] p-3 flex flex-wrap items-start justify-between gap-3 ${
                  m.revealed ? 'bg-[#fefce8]' : 'bg-white'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`font-type text-[9px] font-bold uppercase px-1.5 py-0.5 border border-[#0a0a0a] ${
                        m.revealed
                          ? 'bg-[#dc2626] text-white'
                          : 'bg-[#f5f5f5] text-[#525252]'
                      }`}
                    >
                      {m.revealed ? 'LIVE DISPATCH ✓✓' : 'SEALED IN VAULT'}
                    </span>
                    <span className="font-type text-[11px] font-bold text-[#0a0a0a]">
                      {m.title}
                    </span>
                    <span className="font-type text-[10px] text-[#737373]">
                      from {m.sender}
                    </span>
                  </div>
                  <p className="font-hand font-bold text-xl text-[#0a0a0a] leading-snug mt-1 break-words">
                    {m.body}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleReveal(m)}
                    className={`border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1.5 cursor-pointer ${
                      m.revealed
                        ? 'bg-white text-[#0a0a0a]'
                        : 'bg-[#facc15] text-[#0a0a0a]'
                    }`}
                  >
                    {m.revealed ? 'Seal Back' : 'Reveal Now'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDelete(m.id)}
                    aria-label={`Delete ${m.title}`}
                    className="bg-[#0a0a0a] text-white border-2 border-[#0a0a0a] font-type text-[10px] px-2 py-1.5 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Special Signed Guestbook Cards Received from Visitors */}
      <div className="pt-3 border-t-2 border-dashed border-[#0a0a0a]/25 space-y-3">
        {onToggleGuestbookLock && (
          <div
            className={`border-2 border-[#0a0a0a] p-3.5 flex flex-wrap items-center justify-between gap-3 ${
              guestbookLocked ? 'bg-[#fef2f2]' : 'bg-[#fefce8]'
            }`}
          >
            <div className="min-w-0 flex-1">
              <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#991b1b] block">
                Chapter III · Guestbook Section Control
              </span>
              <p className="font-hand font-bold text-2xl leading-none text-[#0a0a0a] mt-0.5 mb-0">
                {guestbookLocked
                  ? 'Guestbook is Currently Sealed 🔒'
                  : 'Guestbook is Open for Signing ✒️'}
              </p>
              <p className="font-type text-[11px] text-[#525252] mt-1 mb-0">
                {guestbookLocked
                  ? 'Visitors see a sealed notice until the final hour — click the button to open it anytime.'
                  : 'Visitors can currently sign and read cards in The Guestbook Table.'}
              </p>
            </div>
            <button
              type="button"
              disabled={guestbookLockBusy}
              onClick={onToggleGuestbookLock}
              className={`border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-2 cursor-pointer min-h-[42px] shrink-0 ${
                guestbookLocked
                  ? 'bg-[#facc15] text-[#0a0a0a] hover:bg-[#fde047]'
                  : 'bg-[#0a0a0a] text-white hover:bg-[#262626]'
              }`}
            >
              {guestbookLockBusy
                ? 'Updating...'
                : guestbookLocked
                ? 'Remove Guestbook Lock →'
                : 'Lock Guestbook Again 🔒'}
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-type text-[11px] font-bold uppercase tracking-wider text-[#991b1b]">
            Signed Guestbook Cards ({guestbookNotes.length})
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                setPrintModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 bg-[#0a0a0a] hover:bg-[#262626] text-[#fef08a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 cursor-pointer shadow-[2px_2px_0_rgba(0,0,0,0.22)] whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Guestbook</span>
            </button>
            <span className="font-type text-[9px] uppercase tracking-widest bg-[#facc15] border border-[#0a0a0a] px-2 py-0.5 font-bold">
              Visitor Ink Signatures
            </span>
          </div>
        </div>

        {guestbookNotes.length === 0 ? (
          <p className="font-type text-xs text-[#737373] border border-dashed border-[#0a0a0a]/30 p-3 text-center">
            No handwritten guestbook cards yet — visitors can sign the Guestbook pad on the main page.
          </p>
        ) : (
          <div
            ref={guestbookListRef}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1"
          >
            {guestbookNotes.map((g) => {
              const act = guestbookActivity[g.id];
              const isSeen = Boolean(act?.seenByVisitor);
              const isHostSeen = Boolean(g.seenByHost);
              const lastSeenStr = isSeen
                ? formatGuestbookOpenedTime(act?.lastSeenAt)
                : '';
              const hostSeenStr = isHostSeen
                ? formatGuestbookOpenedTime(g.hostSeenAt)
                : '';
              return (
                <div
                  key={g.id}
                  data-host-guestbook-id={g.id}
                  onClick={() => {
                    if (!isHostSeen) onHostViewedNote?.(g);
                  }}
                  className="ruled-paper border-2 border-[#0a0a0a] bg-[#fffefa] p-3 relative shadow-[3px_3px_0_rgba(0,0,0,0.2)] flex flex-col justify-between gap-2 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 bg-[#991b1b] text-[#fffefa] font-type text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 border border-[#0a0a0a]">
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full border border-white"
                        style={{ backgroundColor: g.inkColor || '#0a0a0a' }}
                      />
                      SIGNED CARD
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeleteGuestbookNote(g.id);
                      }}
                      aria-label={`Delete signed card from ${g.author}`}
                      className="bg-[#fef2f2] text-[#991b1b] border border-[#0a0a0a] font-type text-[10px] font-bold px-1.5 py-0.5 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="bg-[#fefce8] border border-[#0a0a0a]/20 p-1.5 h-24 flex items-center justify-center">
                    {g.signatureDataUrl?.trim() ? (
                      <img
                        src={g.signatureDataUrl.trim()}
                        alt={`Signed card by ${g.author}`}
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="font-hand font-bold text-lg text-[#737373]">
                        {g.author}
                      </span>
                    )}
                  </div>

                  {g.note && (
                    <p className="font-hand font-bold text-xl leading-snug text-[#0a0a0a] m-0">
                      “{g.note}”
                    </p>
                  )}

                  <div className="space-y-1 pt-1 border-t border-dashed border-[#0a0a0a]/25 font-type text-[10px] text-[#525252]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0a0a0a] truncate">
                        Signed: {g.author}
                      </span>
                      <span className="shrink-0">
                        {new Date(g.createdAt).toLocaleString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span
                        className={`font-bold uppercase text-[9px] tracking-wider px-1.5 py-0.5 border ${
                          isSeen
                            ? 'bg-[#dcfce7] border-[#166534] text-[#14532d]'
                            : 'bg-[#f5f3ed] border-[#0a0a0a]/30 text-[#525252]'
                        }`}
                      >
                        {isSeen
                          ? `● Visitor Seen${lastSeenStr ? ` · ${lastSeenStr}` : ''} (${act?.viewCount ?? 1}×)`
                          : '○ Visitor Unopened'}
                      </span>
                      <span
                        className={`font-bold uppercase text-[9px] tracking-wider px-1.5 py-0.5 border ${
                          isHostSeen
                            ? 'bg-[#fef08a] border-[#0a0a0a] text-[#0a0a0a]'
                            : 'bg-[#f5f3ed] border-[#0a0a0a]/25 text-[#525252]'
                        }`}
                      >
                        {isHostSeen
                          ? `✓ Seen by Host${hostSeenStr ? ` · ${hostSeenStr}` : ''}`
                          : '○ Host Unseen'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {printModalOpen && (
        <Suspense fallback={null}>
          <GuestbookPrintModal
            open={printModalOpen}
            onClose={() => setPrintModalOpen(false)}
            notes={guestbookNotes}
            onBanner={onBanner}
          />
        </Suspense>
      )}
    </div>
  );
}
