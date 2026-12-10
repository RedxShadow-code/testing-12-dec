import React, { useEffect, useMemo, useState } from 'react';
import { Check, Film, Image as ImageIcon, Search, Tag, X } from 'lucide-react';
import { soundEngine } from '../lib/sound';
import {
  MEDIA_USAGE_TAGS,
  type GlobalMediaAsset,
  type MediaAssetKind,
  type MediaUsageTag,
} from '../lib/mediaLibrary';

interface GlobalMediaPickerModalProps {
  open: boolean;
  onClose: () => void;
  assets: GlobalMediaAsset[];
  allowedKinds?: MediaAssetKind[];
  defaultUsageFilter?: MediaUsageTag | 'ALL';
  heading?: string;
  onSelectAsset: (asset: GlobalMediaAsset) => void;
}

export function GlobalMediaPickerModal({
  open,
  onClose,
  assets,
  allowedKinds,
  defaultUsageFilter = 'ALL',
  heading = 'Select from Global Media Library',
  onSelectAsset,
}: GlobalMediaPickerModalProps) {
  const [usageFilter, setUsageFilter] = useState<MediaUsageTag | 'ALL'>(
    defaultUsageFilter
  );
  const [kindFilter, setKindFilter] = useState<'all' | MediaAssetKind>('all');
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    if (open) {
      setUsageFilter(defaultUsageFilter);
      setKindFilter('all');
      setSearchText('');
    }
  }, [open, defaultUsageFilter]);

  const effectiveAllowedKinds = useMemo(
    () =>
      allowedKinds && allowedKinds.length > 0
        ? new Set<MediaAssetKind>(allowedKinds)
        : new Set<MediaAssetKind>(['photo', 'video']),
    [allowedKinds]
  );

  const kindAvailableCount = useMemo(
    () => assets.filter((a) => effectiveAllowedKinds.has(a.kind)).length,
    [assets, effectiveAllowedKinds]
  );

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return assets.filter((asset) => {
      if (!effectiveAllowedKinds.has(asset.kind)) return false;
      if (kindFilter !== 'all' && asset.kind !== kindFilter) return false;
      if (usageFilter !== 'ALL' && !asset.usageTags.includes(usageFilter)) {
        return false;
      }
      if (!q) return true;
      const hay = `${asset.title} ${asset.notes || ''} ${asset.customTag || ''} ${asset.usageTags.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [assets, effectiveAllowedKinds, kindFilter, usageFilter, searchText]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={heading}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundEngine.playPaperTap();
          onClose();
        }
      }}
      className="fixed inset-0 z-[70] bg-[#0a0a0a]/80 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-3xl bg-[#fffefa] border-[3px] border-[#0a0a0a] shadow-[6px_8px_0_#facc15] p-4 sm:p-5 text-[#0a0a0a] max-h-[88vh] flex flex-col">
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#0a0a0a] pb-3 mb-3">
          <div>
            <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#991b1b] block">
              Global Media Library Picker
            </span>
            <h3 className="font-hand font-bold text-3xl leading-none mt-0.5 m-0">
              {heading}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              onClose();
            }}
            aria-label="Close Media Picker"
            className="bg-[#0a0a0a] text-white font-type text-xs uppercase px-3 py-1.5 border-0 cursor-pointer flex items-center gap-1"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>

        {/* Filters */}
        <div className="space-y-2.5 pb-3 border-b border-dashed border-[#0a0a0a]/30 mb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                setUsageFilter('ALL');
              }}
              className={`font-type text-[10px] font-bold uppercase px-2.5 py-1 border border-[#0a0a0a] cursor-pointer ${
                usageFilter === 'ALL'
                  ? 'bg-[#0a0a0a] text-[#facc15]'
                  : 'bg-white text-[#0a0a0a] hover:bg-[#fefce8]'
              }`}
            >
              All Usage Tags
            </button>
            {MEDIA_USAGE_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setUsageFilter(tag);
                }}
                className={`font-type text-[10px] font-bold uppercase px-2.5 py-1 border border-[#0a0a0a] cursor-pointer flex items-center gap-1 ${
                  usageFilter === tag
                    ? 'bg-[#facc15] text-[#0a0a0a]'
                    : 'bg-white text-[#0a0a0a] hover:bg-[#fefce8]'
                }`}
              >
                <Tag className="w-2.5 h-2.5" />
                <span>{tag}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-[#737373] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search title, tag, or notes..."
                className="w-full bg-white border border-[#0a0a0a] pl-8 pr-2.5 py-1.5 font-type text-xs"
              />
            </div>

            {effectiveAllowedKinds.size > 1 && (
              <div className="flex items-center gap-1">
                {(['all', 'photo', 'video'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setKindFilter(k);
                    }}
                    className={`font-type text-[10px] font-bold uppercase px-2.5 py-1.5 border border-[#0a0a0a] cursor-pointer ${
                      kindFilter === k
                        ? 'bg-[#0a0a0a] text-white'
                        : 'bg-white text-[#0a0a0a]'
                    }`}
                  >
                    {k === 'all' ? 'All Media' : k === 'photo' ? 'Photos' : 'Videos'}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="bg-[#f5f3ed] border-2 border-dashed border-[#0a0a0a]/40 p-8 text-center space-y-2.5">
              <p className="font-hand font-bold text-2xl text-[#0a0a0a] m-0">
                {kindAvailableCount > 0
                  ? `No matches under "${usageFilter}" filter`
                  : 'No matching media in Global Media Library yet'}
              </p>
              <p className="font-type text-xs text-[#525252] m-0">
                {kindAvailableCount > 0
                  ? `You have ${kindAvailableCount} compatible ${
                      effectiveAllowedKinds.size === 1
                        ? allowedKinds?.[0] === 'video'
                          ? 'video(s)'
                          : 'photo(s)'
                        : 'asset(s)'
                    } under other usage tags or searches.`
                  : 'Open the Global Media Library tab in the Admin Panel to upload photos or videos and tag them.'}
              </p>
              {kindAvailableCount > 0 &&
                (usageFilter !== 'ALL' ||
                  kindFilter !== 'all' ||
                  searchText.trim() !== '') && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setUsageFilter('ALL');
                      setKindFilter('all');
                      setSearchText('');
                    }}
                    className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-xs font-bold uppercase tracking-wider px-4 py-2 cursor-pointer"
                  >
                    Show All Usage Tags ({kindAvailableCount})
                  </button>
                )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {filtered.map((asset) => (
                <div
                  key={asset.id}
                  className="bg-white border-2 border-[#0a0a0a] flex flex-col justify-between overflow-hidden shadow-[2px_3px_0_#0a0a0a]"
                >
                  <div>
                    <div className="aspect-[4/3] bg-[#171717] relative overflow-hidden border-b-2 border-[#0a0a0a]">
                      {asset.kind === 'video' ? (
                        <video
                          src={asset.mediaUrl}
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <img
                          src={asset.mediaUrl}
                          alt={asset.title}
                          className="w-full h-full object-cover"
                        />
                      )}
                      <span className="absolute top-1.5 left-1.5 bg-[#0a0a0a]/90 text-[#facc15] font-type text-[9px] font-bold uppercase px-1.5 py-0.5 flex items-center gap-1">
                        {asset.kind === 'video' ? (
                          <Film className="w-2.5 h-2.5" />
                        ) : (
                          <ImageIcon className="w-2.5 h-2.5" />
                        )}
                        <span>{asset.kind}</span>
                      </span>
                    </div>

                    <div className="p-2.5 space-y-1.5">
                      <p className="font-type text-xs font-bold text-[#0a0a0a] truncate m-0">
                        {asset.title}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {asset.usageTags.length > 0 ? (
                          asset.usageTags.map((t) => (
                            <span
                              key={t}
                              className="bg-[#fef08a] border border-[#0a0a0a] font-type text-[9px] font-bold uppercase px-1.5 py-0.5"
                            >
                              {t}
                            </span>
                          ))
                        ) : (
                          <span className="font-type text-[9px] text-[#737373] uppercase">
                            Untagged
                          </span>
                        )}
                        {asset.customTag && (
                          <span className="bg-[#f5f3ed] border border-[#0a0a0a]/50 font-type text-[9px] font-bold px-1.5 py-0.5">
                            {asset.customTag}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUnlockChime();
                      onSelectAsset(asset);
                      onClose();
                    }}
                    className="w-full bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-t-2 border-[#0a0a0a] font-ui font-extrabold text-[11px] uppercase tracking-wider py-2 px-3 cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Use This Asset →</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
