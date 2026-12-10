import React, { useState } from 'react';
import { encryptMystery, type MysteryPayload } from '../lib/crypto';
import { DEFAULT_COUNTDOWN_MODE, type CountdownMode } from '../lib/countdown';

interface CreatorBarProps {
  daysLeft: number;
  countdownMode?: CountdownMode;
  onChangeDaysLeft: (val: number) => void;
  previewFilm: boolean;
  onToggleFilm: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
  highContrastMode: boolean;
  onToggleHighContrast: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenAdmin: () => void;
  onHideBar: () => void;
}

export function CreatorBar({
  daysLeft,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  onChangeDaysLeft,
  previewFilm,
  onToggleFilm,
  darkMode,
  onToggleDark,
  highContrastMode,
  onToggleHighContrast,
  muted,
  onToggleMute,
  onOpenAdmin,
  onHideBar,
}: CreatorBarProps) {
  const [encryptorOpen, setEncryptorOpen] = useState(false);
  const [day, setDay] = useState(12);
  const [code, setCode] = useState('');
  const [type, setType] = useState<MysteryPayload['type']>('photo');
  const [title, setTitle] = useState('Childhood photo');
  const [caption, setCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [outputJson, setOutputJson] = useState('');

  const sliderMax = countdownMode === '12-hour' ? 24 : 30;
  const sliderUnitLabel = countdownMode === '12-hour' ? 'Hours left' : 'Days left';

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    const encrypted = await encryptMystery(code, {
      day,
      type,
      label: `${countdownMode === '12-hour' ? 'Hour' : 'Day'} ${day}`,
      title: title.trim() || `${countdownMode === '12-hour' ? 'Hour' : 'Day'} ${day}`,
      caption: caption.trim() || 'A small memory.',
      ...(mediaUrl.trim() ? { mediaUrl: mediaUrl.trim() } : {}),
    });
    setOutputJson(JSON.stringify(encrypted, null, 2));
  };

  return (
    <>
      <div
        role="region"
        aria-label="Creator preview controls"
        className="fixed left-0 right-0 bottom-0 z-50 bg-[#0a0a0a] text-white border-t border-white/15 px-3 py-2 flex flex-wrap items-center gap-2.5 text-xs"
        style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <span className="font-type uppercase tracking-widest text-[#a3a3a3] hidden sm:inline">
          Preview
        </span>

        <label className="flex items-center gap-2 flex-1 min-w-[155px] font-type">
          <span className="whitespace-nowrap">{sliderUnitLabel}</span>
          <input
            type="range"
            min={0}
            max={sliderMax}
            value={Math.max(0, Math.min(sliderMax, daysLeft))}
            onChange={(e) => onChangeDaysLeft(Number(e.target.value))}
            aria-label={`Simulate ${sliderUnitLabel.toLowerCase()} until birthday`}
            className="flex-1 min-w-[90px] accent-[#facc15] cursor-pointer"
          />
          <b className="w-5 text-right tabular-nums text-[#facc15]">{daysLeft}</b>
        </label>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={onToggleFilm}
            className="bg-[#facc15] text-[#0a0a0a] font-ui font-extrabold px-2.5 py-1.5 border-0 cursor-pointer whitespace-nowrap"
          >
            {previewFilm ? 'Back to countdown' : 'Open main surprise'}
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            className="bg-[#262626] text-white font-type px-2.5 py-1.5 border border-white/20 cursor-pointer whitespace-nowrap"
          >
            {darkMode ? 'Light desk' : 'Dark desk'}
          </button>

          <button
            type="button"
            onClick={onToggleHighContrast}
            aria-pressed={highContrastMode}
            className={`font-type font-bold px-2.5 py-1.5 border cursor-pointer whitespace-nowrap ${
              highContrastMode
                ? 'bg-[#facc15] text-[#0a0a0a] border-white'
                : 'bg-[#000000] text-white border-[#facc15]'
            }`}
          >
            {highContrastMode ? 'High Contrast: ON' : 'High Contrast'}
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="bg-[#262626] text-white font-type px-2.5 py-1.5 border border-white/20 cursor-pointer whitespace-nowrap"
          >
            {muted ? 'Sound: OFF' : 'Sound: ON'}
          </button>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="bg-[#dc2626] text-white font-type font-bold px-2.5 py-1.5 border-0 cursor-pointer whitespace-nowrap"
          >
            Host Admin
          </button>

          <button
            type="button"
            onClick={() => setEncryptorOpen(true)}
            className="bg-[#262626] text-white font-type px-2.5 py-1.5 border border-white/20 cursor-pointer whitespace-nowrap"
          >
            Encrypt JSON
          </button>

          <button
            type="button"
            onClick={onHideBar}
            aria-label="Hide preview bar"
            className="bg-transparent text-[#a3a3a3] font-type px-2 py-1.5 border-0 cursor-pointer"
          >
            ✕
          </button>
        </div>
      </div>

      {/* AES-GCM Encryptor Modal for Satyam */}
      {encryptorOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Encrypt a daily mystery"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEncryptorOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div className="paper-card-strong w-full max-w-md p-5 text-[#0a0a0a] max-h-[90vh] overflow-y-auto">
            <h3 className="font-hand font-bold text-3xl leading-none">
              AES-GCM Mystery Encryptor
            </h3>
            <p className="font-type text-xs text-[#525252] mt-1">
              Generates encrypted JSON for any custom checkpoint payload.
            </p>

            <form onSubmit={handleGenerate} className="mt-4 space-y-3 text-left">
              <div className="grid grid-cols-2 gap-3">
                <label className="font-type text-xs block">
                  Day (1–12)
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={day}
                    onChange={(e) => setDay(Number(e.target.value))}
                    className="mt-1 w-full border-2 border-[#0a0a0a] px-2 py-1.5 bg-white"
                  />
                </label>
                <label className="font-type text-xs block">
                  Secret code
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="MYCODE"
                    className="mt-1 w-full border-2 border-[#0a0a0a] px-2 py-1.5 bg-white uppercase"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="font-type text-xs block">
                  Type
                  <select
                    value={type}
                    onChange={(e) =>
                      setType(e.target.value as MysteryPayload['type'])
                    }
                    className="mt-1 w-full border-2 border-[#0a0a0a] px-2 py-1.5 bg-white"
                  >
                    <option value="photo">photo</option>
                    <option value="line">line</option>
                    <option value="voice">voice</option>
                    <option value="trailer">trailer</option>
                    <option value="reel">reel (9:16 video)</option>
                    <option value="letter">letter (wax envelope)</option>
                    <option value="quiz">quiz (memory trivia)</option>
                  </select>
                </label>
                <label className="font-type text-xs block">
                  Title
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-1 w-full border-2 border-[#0a0a0a] px-2 py-1.5 bg-white"
                  />
                </label>
              </div>

              <label className="font-type text-xs block">
                Caption / Message
                <textarea
                  rows={2}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Write her real memory or answer..."
                  className="mt-1 w-full border-2 border-[#0a0a0a] px-2 py-1.5 bg-white"
                />
              </label>

              <label className="font-type text-xs block">
                Media URL (optional, e.g. /media/day12.jpg)
                <input
                  type="text"
                  value={mediaUrl}
                  onChange={(e) => setMediaUrl(e.target.value)}
                  placeholder="/media/..."
                  className="mt-1 w-full border-2 border-[#0a0a0a] px-2 py-1.5 bg-white"
                />
              </label>

              <button
                type="submit"
                className="w-full bg-[#facc15] text-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-2.5 border-0 cursor-pointer"
              >
                Encrypt payload
              </button>
            </form>

            {outputJson && (
              <div className="mt-3">
                <textarea
                  readOnly
                  rows={5}
                  value={outputJson}
                  className="w-full font-type text-[11px] bg-[#f5f5f5] border border-[#0a0a0a] p-2"
                />
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(outputJson)}
                  className="mt-1.5 bg-[#0a0a0a] text-white font-type text-xs px-3 py-1.5 border-0 cursor-pointer"
                >
                  Copy encrypted JSON
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setEncryptorOpen(false)}
              className="mt-4 bg-[#f5f5f5] border border-[#0a0a0a]/25 text-[#0a0a0a] font-ui font-bold text-xs uppercase px-4 py-2 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
