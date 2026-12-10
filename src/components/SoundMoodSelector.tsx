import React, { useEffect, useRef, useState } from 'react';
import { Music, VolumeX } from 'lucide-react';
import { soundEngine, type SoundMood } from '../lib/sound';
import {
  buildPresetSpotifyUrls,
  CURATED_BIRTHDAY_PLAYLISTS,
  loadSavedCustomSpotifyUrl,
  loadSavedPlaylistId,
  parseSafeSpotifyUrl,
  savePlaylistId,
} from '../lib/playlist';

interface SoundMoodOption {
  id: SoundMood;
  label: string;
  vibe: string;
}

const SOUND_MOOD_OPTIONS: readonly SoundMoodOption[] = [
  {
    id: 'rainy-cafe',
    label: 'Rainy Cafe',
    vibe: 'Windowpane rain patter & warm espresso murmur',
  },
  {
    id: 'morning-garden',
    label: 'Morning Garden',
    vibe: 'Sunlit leaf rustle & gentle dawn birdsong',
  },
  {
    id: 'night-library',
    label: 'Night Library',
    vibe: 'Hushed study hearth & antique clock tick',
  },
];

interface SoundMoodSelectorProps {
  soundMood: SoundMood;
  muted: boolean;
  onSelectMood: (mood: SoundMood) => void;
  onToggleMute: () => void;
  onOpenPlaylistHub?: () => void;
}

export function SoundMoodSelector({
  soundMood,
  muted,
  onSelectMood,
  onToggleMute,
  onOpenPlaylistHub,
}: SoundMoodSelectorProps) {
  const [open, setOpen] = useState(false);
  const [showPlaylistEmbed, setShowPlaylistEmbed] = useState(false);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>(() =>
    loadSavedPlaylistId()
  );
  const [customSpotifyUrl, setCustomSpotifyUrl] = useState<string>(() =>
    loadSavedCustomSpotifyUrl()
  );
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedPlaylistId(loadSavedPlaylistId());
    setCustomSpotifyUrl(loadSavedCustomSpotifyUrl());
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const activeOption =
    SOUND_MOOD_OPTIONS.find((m) => m.id === soundMood) ?? SOUND_MOOD_OPTIONS[0];
  const activePreset =
    CURATED_BIRTHDAY_PLAYLISTS.find((p) => p.id === selectedPlaylistId) ??
    CURATED_BIRTHDAY_PLAYLISTS[0];
  const customParsed =
    selectedPlaylistId === 'custom'
      ? parseSafeSpotifyUrl(customSpotifyUrl)
      : null;
  const activeSpotifyUrls =
    customParsed ?? buildPresetSpotifyUrls(activePreset);

  return (
    <div
      ref={rootRef}
      className="fixed top-8 left-3 sm:left-5 z-40"
    >
      <button
        type="button"
        onClick={() => {
          soundEngine.playPaperTap();
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Soundscape mood: ${activeOption.label}${muted ? ' (muted)' : ''}`}
        title={`Music & Soundscape: ${muted ? 'Muted' : activeOption.label}`}
        className={`w-11 h-11 rounded-full border-2 flex items-center justify-center cursor-pointer transition-colors shadow-[2px_3px_0_rgba(0,0,0,0.85)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#facc15] ${
          open
            ? 'bg-[#facc15] text-[#0a0a0a] border-white'
            : muted
              ? 'bg-[#000000]/92 text-[#f87171] border-white/40 hover:border-[#facc15] hover:text-[#facc15]'
              : 'bg-[#000000]/92 text-[#facc15] border-white/40 hover:border-[#facc15] hover:bg-[#141414]'
        }`}
      >
        {muted ? (
          <VolumeX className="w-[18px] h-[18px]" strokeWidth={2.2} aria-hidden="true" />
        ) : (
          <Music className="w-[18px] h-[18px]" strokeWidth={2.2} aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Desk Soundscape & Birthday Playlist Selector"
          className="mt-2 w-[min(calc(100vw-1.5rem),320px)] max-h-[80vh] overflow-y-auto paper-card-strong ruled-paper bg-[#fffefa] border-[2.5px] border-[#0a0a0a] shadow-[4px_5px_0_rgba(0,0,0,0.8)] p-3.5 text-left text-[#0a0a0a] anim-treat-pop"
        >
          <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-dashed border-[#0a0a0a]/30">
            <div>
              <span className="block font-type text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#991b1b]">
                Desk Soundscape
              </span>
              <span className="block font-hand font-bold text-xl leading-none text-[#0a0a0a] mt-0.5">
                Choose Room Atmosphere
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                onToggleMute();
              }}
              aria-pressed={!muted}
              className={`min-h-[34px] px-2.5 py-1 border border-[#0a0a0a] font-type text-[9.5px] font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                muted
                  ? 'bg-[#dc2626] text-white'
                  : 'bg-[#fefce8] text-[#0a0a0a] hover:bg-[#facc15]'
              }`}
            >
              {muted ? 'Unmute' : 'Mute'}
            </button>
          </div>

          <div role="listbox" aria-label="Soundscape moods" className="grid grid-cols-1 gap-2">
            {SOUND_MOOD_OPTIONS.map((option) => {
              const isSelected = soundMood === option.id && !muted;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="option"
                  aria-selected={soundMood === option.id}
                  onClick={() => {
                    onSelectMood(option.id);
                    soundEngine.playPaperTap();
                  }}
                  className={`w-full text-left p-2.5 border-2 cursor-pointer transition-all active:scale-[0.97] ${
                    isSelected
                      ? 'bg-[#0a0a0a] text-white border-[#0a0a0a] shadow-[2px_3px_0_#dc2626]'
                      : 'bg-[#fffefa] text-[#0a0a0a] border-[#0a0a0a]/45 hover:border-[#0a0a0a] hover:bg-[#fefce8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-hand font-bold text-[1.35rem] leading-none ${
                        isSelected ? 'text-[#facc15]' : 'text-[#0a0a0a]'
                      }`}
                    >
                      {option.label}
                    </span>
                    <span
                      className={`font-type text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 border ${
                        isSelected
                          ? 'bg-[#facc15] text-[#0a0a0a] border-[#facc15]'
                          : 'bg-[#f5f3ec] text-[#0a0a0a] border-[#0a0a0a]/30'
                      }`}
                    >
                      {isSelected ? 'Playing' : 'Select'}
                    </span>
                  </div>
                  <span
                    className={`block font-type text-[10px] leading-snug mt-1 ${
                      isSelected ? 'text-white/90' : 'text-[#171717]'
                    }`}
                  >
                    {option.vibe}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Curated Birthday Spotify / Lo-Fi Mixtape Section */}
          <div className="mt-3 pt-2.5 border-t border-dashed border-[#0a0a0a]/30">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="font-type text-[9.5px] font-bold uppercase tracking-[0.15em] text-[#991b1b]">
                ♫ Birthday Lo-Fi Mixtape
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setShowPlaylistEmbed((v) => !v);
                }}
                aria-expanded={showPlaylistEmbed}
                className={`font-type text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 border cursor-pointer transition-colors ${
                  showPlaylistEmbed
                    ? 'bg-[#0a0a0a] text-[#facc15] border-[#0a0a0a]'
                    : 'bg-[#fefce8] text-[#0a0a0a] border-[#0a0a0a]/60 hover:bg-[#facc15]'
                }`}
              >
                {showPlaylistEmbed ? 'Hide Player' : 'Show Player'}
              </button>
            </div>

            {showPlaylistEmbed && (
              <div className="mb-2 space-y-2">
                <div className="grid grid-cols-3 gap-1">
                  {CURATED_BIRTHDAY_PLAYLISTS.map((preset, idx) => {
                    const isPicked =
                      !customParsed && selectedPlaylistId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playPaperTap();
                          setSelectedPlaylistId(preset.id);
                          savePlaylistId(preset.id);
                        }}
                        className={`px-1.5 py-1 border font-type text-[8.5px] font-bold uppercase tracking-wider cursor-pointer truncate ${
                          isPicked
                            ? 'bg-[#0a0a0a] text-[#facc15] border-[#0a0a0a]'
                            : 'bg-[#fffefa] text-[#0a0a0a] border-[#0a0a0a]/45 hover:bg-[#fefce8]'
                        }`}
                        title={preset.title}
                      >
                        Mix 0{idx + 1}
                      </button>
                    );
                  })}
                </div>
                <div className="bg-[#0a0a0a] border border-[#0a0a0a] p-1.5">
                  <iframe
                    title={`${activePreset.title} Mini Spotify Player`}
                    src={activeSpotifyUrls.embedUrl}
                    width="100%"
                    height="152"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    loading="lazy"
                    className="w-full block border-0"
                  />
                </div>
              </div>
            )}

            {onOpenPlaylistHub && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playInkThump();
                  setOpen(false);
                  onOpenPlaylistHub();
                }}
                className="w-full bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[9.5px] font-bold uppercase tracking-wider px-2.5 py-1.5 cursor-pointer shadow-[2px_2px_0_#0a0a0a] text-center"
              >
                Open Full Mixtape in Keepsake Hub →
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

