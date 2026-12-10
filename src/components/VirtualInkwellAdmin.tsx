import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { adminFetch } from '../lib/adminAuth';
import { isVerifiedHostFirebaseUser } from '../lib/firebase';
import { savePublicSiteConfigToFirestore } from '../lib/firestoreStore';
import {
  DEFAULT_CUSTOM_INK_COLOR,
  INKWELL_PRESETS,
} from '../lib/guestbook';
import { soundEngine } from '../lib/sound';

interface VirtualInkwellAdminProps {
  sessionToken: string | null;
  hasServerAuth?: boolean;
  firebaseUser?: User | null;
  activeInkColor: string;
  onInkColorChanged: (nextColor: string) => void;
  onSessionExpired: () => void;
  onBanner: (msg: string) => void;
}

function InkBottleSvg({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 88 88" className="w-16 h-16 shrink-0" aria-hidden="true">
      {/* Brass Cap */}
      <rect
        x="30"
        y="10"
        width="28"
        height="11"
        fill="#facc15"
        stroke="#0a0a0a"
        strokeWidth="2.4"
      />
      <rect
        x="34"
        y="21"
        width="20"
        height="7"
        fill="#e5e5e5"
        stroke="#0a0a0a"
        strokeWidth="2.2"
      />
      {/* Glass Bottle Silhouette */}
      <path
        d="M28 28 L60 28 L72 44 L72 74 L16 74 L16 44 Z"
        fill="#fffefa"
        stroke="#0a0a0a"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Liquid Ink Level inside bottle */}
      <path
        d="M19 48 L69 48 L69 71 L19 71 Z"
        fill={color}
        opacity="0.92"
      />
      {/* Paper Label on Ink Bottle */}
      <rect
        x="26"
        y="50"
        width="36"
        height="16"
        fill="#fefce8"
        stroke="#0a0a0a"
        strokeWidth="1.6"
      />
      <line x1="31" y1="56" x2="57" y2="56" stroke="#0a0a0a" strokeWidth="1.6" />
      <line x1="35" y1="61" x2="53" y2="61" stroke={color} strokeWidth="2" />
      {/* Fountain Nib resting on top */}
      <path
        d="M66 12 L78 24 L69 29 L62 21 Z"
        fill="#facc15"
        stroke="#0a0a0a"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function VirtualInkwellAdmin({
  sessionToken,
  hasServerAuth = false,
  firebaseUser = null,
  activeInkColor,
  onInkColorChanged,
  onSessionExpired,
  onBanner,
}: VirtualInkwellAdminProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const cloudReady = isVerifiedHostFirebaseUser(firebaseUser);

  const activePreset =
    INKWELL_PRESETS.find(
      (p) => p.hex.toLowerCase() === activeInkColor.toLowerCase()
    ) ?? INKWELL_PRESETS[0];

  const handleSelectInk = async (hex: string, label: string) => {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      let savedHex = hex;
      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch('/api/admin/ink-color', sessionToken, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ inkColor: hex }),
        });
        const data = (await res.json()) as {
          customInkColor?: string;
          error?: string;
        };
        if (!res.ok) {
          if (res.status === 401 && !cloudReady) onSessionExpired();
          if (!cloudReady) {
            setError(data.error || 'Could not update inkwell color.');
            return;
          }
        } else if (data.customInkColor) {
          savedHex = data.customInkColor;
        }
      }
      if (cloudReady) {
        await savePublicSiteConfigToFirestore(firebaseUser, {
          customInkColor: savedHex,
        });
      }
      soundEngine.playTeaDrip();
      onInkColorChanged(savedHex);
      onBanner(`Dipped fountain pen into ${label} (${savedHex})!`);
    } catch {
      setError('Network error while changing inkwell.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#fefce8] border-2 border-[#0a0a0a] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <InkBottleSvg color={activeInkColor} />
          <div>
            <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#dc2626] block">
              CSS Variable · --custom-ink-color
            </span>
            <h3 className="font-hand font-bold text-3xl leading-none mt-0.5">
              Virtual Inkwell
            </h3>
            <p className="font-type text-[11px] text-[#525252] mt-1">
              Dip the site’s fountain pen into a signature ink color — updates all handwritten text, guestbook pens &amp; hand-drawn lines live.
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-2 bg-[#0a0a0a] text-[#fffefa] px-3 py-1.5 font-type text-[11px] font-bold uppercase">
          <span
            aria-hidden="true"
            className="w-3 h-3 rounded-full border border-white"
            style={{ backgroundColor: activeInkColor }}
          />
          {activePreset.name} ({activeInkColor})
        </span>
      </div>

      {/* Curated Inkwell Bottles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {INKWELL_PRESETS.map((ink) => {
          const isSelected =
            ink.hex.toLowerCase() === activeInkColor.toLowerCase();
          return (
            <button
              key={ink.id}
              type="button"
              disabled={saving}
              onClick={() => handleSelectInk(ink.hex, ink.name)}
              className={`p-3 border-2 border-[#0a0a0a] text-left cursor-pointer flex items-center gap-3 transition-transform hover:-translate-y-0.5 ${
                isSelected
                  ? 'bg-[#fef08a] shadow-[2px_3px_0_#0a0a0a]'
                  : 'bg-white hover:bg-[#fefce8]'
              }`}
            >
              <span
                aria-hidden="true"
                className="w-10 h-10 shrink-0 rounded-full border-2 border-[#0a0a0a] shadow-[inset_0_-3px_0_rgba(0,0,0,0.28)]"
                style={{ backgroundColor: ink.hex }}
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span
                    className="font-hand font-bold text-2xl leading-none"
                    style={{ color: ink.hex }}
                  >
                    {ink.name}
                  </span>
                  <span className="font-type text-[10px] text-[#525252]">
                    {ink.hex}
                  </span>
                </span>
                <span className="block font-type text-[10px] text-[#525252] mt-1">
                  {ink.subtitle}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Live Handwritten Inkwell Preview Card */}
      <div className="ruled-paper border-2 border-[#0a0a0a] p-4 sm:p-5 bg-[#fffefa] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#525252]">
            Live Nib Sample on Paper
          </span>
          <button
            type="button"
            disabled={saving || activeInkColor.toLowerCase() === DEFAULT_CUSTOM_INK_COLOR}
            onClick={() => handleSelectInk(DEFAULT_CUSTOM_INK_COLOR, 'Obsidian Quill')}
            className="bg-white border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1 cursor-pointer disabled:opacity-40"
          >
            Reset to Classic Black
          </button>
        </div>
        <p
          className="font-hand font-bold text-3xl leading-snug m-0"
          style={{ color: activeInkColor }}
        >
          “Table No. 27 is waiting — written in {activePreset.name.toLowerCase()}.”
        </p>
        <svg viewBox="0 0 240 16" className="w-48 h-3" aria-hidden="true">
          <path
            d="M4 11 Q 70 3, 130 9 T 236 7"
            fill="none"
            stroke={activeInkColor}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {error && (
        <p className="font-type text-xs font-bold text-[#dc2626]">{error}</p>
      )}
    </div>
  );
}
