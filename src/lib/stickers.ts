export type StickerCraftStyle = 'diecut' | 'raw' | 'circle';

export interface CustomPngSticker {
  id: string;
  label: string;
  dataUrl: string;
  style?: StickerCraftStyle;
  createdAt: number;
}

const STORAGE_KEY_CUSTOM_STICKERS = 'tfy-custom-png-stickers-v1';
const STORAGE_KEY_SERVER_STICKERS_CACHE = 'tfy-server-png-stickers-cache-v1';
export const CUSTOM_STICKERS_EVENT = 'tfy-custom-stickers-updated';

let serverStickersCache: CustomPngSticker[] = [];

function readStoredStickerArray(key: string): CustomPngSticker[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CustomPngSticker[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function loadCustomStickers(): CustomPngSticker[] {
  try {
    const safeLocal = readStoredStickerArray(STORAGE_KEY_CUSTOM_STICKERS);
    const cachedServer = readStoredStickerArray(STORAGE_KEY_SERVER_STICKERS_CACHE);

    // Merge live server-published stickers first, then cached server, then host-local, avoiding duplicates by id
    const seen = new Set<string>();
    const merged: CustomPngSticker[] = [];
    for (const s of [...serverStickersCache, ...cachedServer, ...safeLocal]) {
      if (s && typeof s.id === 'string' && !seen.has(s.id)) {
        seen.add(s.id);
        merged.push(s);
      }
    }
    return merged;
  } catch {
    return [...serverStickersCache];
  }
}

export function setServerStickers(stickers: CustomPngSticker[]): void {
  const safe = Array.isArray(stickers) ? stickers : [];
  serverStickersCache = safe;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        STORAGE_KEY_SERVER_STICKERS_CACHE,
        JSON.stringify(safe)
      );
    } catch {
      // Ignore storage quota failure for mirror cache
    }
    window.dispatchEvent(new CustomEvent(CUSTOM_STICKERS_EVENT));
  }
}

export function saveCustomStickers(stickers: CustomPngSticker[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY_CUSTOM_STICKERS, JSON.stringify(stickers));
    window.dispatchEvent(new CustomEvent(CUSTOM_STICKERS_EVENT));
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads an uploaded PNG/image file and crafts it into a styled 240px PNG sticker
 * (die-cut paper border, circular badge, or transparent silhouette) while stripping metadata.
 */
export function fileToStickerDataUrl(
  file: File,
  style: StickerCraftStyle = 'diecut'
): Promise<string> {
  return new Promise((resolve, reject) => {
    const validTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (file.type && !validTypes.includes(file.type)) {
      reject(new Error('Only PNG, JPG, or WebP images are supported.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read sticker file.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Empty file data.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const size = 240;
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas rendering unavailable.'));
          return;
        }

        if (style === 'circle') {
          canvas.width = size;
          canvas.height = size;
          ctx.clearRect(0, 0, size, size);

          // Cream paper badge backing + crimson inner ring
          ctx.beginPath();
          ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
          ctx.fillStyle = '#fffefa';
          ctx.fill();
          ctx.lineWidth = 6;
          ctx.strokeStyle = '#0a0a0a';
          ctx.stroke();

          ctx.save();
          ctx.beginPath();
          ctx.arc(size / 2, size / 2, size / 2 - 14, 0, Math.PI * 2);
          ctx.clip();
          const coverScale = Math.max(
            (size - 24) / Math.max(1, img.width),
            (size - 24) / Math.max(1, img.height)
          );
          const dw = img.width * coverScale;
          const dh = img.height * coverScale;
          ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
          ctx.restore();

          ctx.beginPath();
          ctx.arc(size / 2, size / 2, size / 2 - 14, 0, Math.PI * 2);
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#dc2626';
          ctx.stroke();
          resolve(canvas.toDataURL('image/png'));
          return;
        }

        const scale = Math.min(1, 210 / Math.max(1, img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));

        if (style === 'raw') {
          canvas.width = w;
          canvas.height = h;
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/png'));
          return;
        }

        // 'diecut': crisp handmade white die-cut sticker outline around alpha silhouette
        const pad = 16;
        canvas.width = w + pad * 2;
        canvas.height = h + pad * 2;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Draw white silhouette halo by stamping tinted alpha offsets
        const sil = document.createElement('canvas');
        sil.width = w;
        sil.height = h;
        const sctx = sil.getContext('2d');
        if (sctx) {
          sctx.drawImage(img, 0, 0, w, h);
          sctx.globalCompositeOperation = 'source-in';
          sctx.fillStyle = '#fffefa';
          sctx.fillRect(0, 0, w, h);

          // Thin outer ink cut-line
          const inkSil = document.createElement('canvas');
          inkSil.width = w;
          inkSil.height = h;
          const ictx = inkSil.getContext('2d');
          if (ictx) {
            ictx.drawImage(img, 0, 0, w, h);
            ictx.globalCompositeOperation = 'source-in';
            ictx.fillStyle = '#0a0a0a';
            ictx.fillRect(0, 0, w, h);
            for (let a = 0; a < 16; a++) {
              const ang = (a / 16) * Math.PI * 2;
              ctx.drawImage(
                inkSil,
                pad + Math.cos(ang) * 9.5,
                pad + Math.sin(ang) * 9.5
              );
            }
          }

          for (let a = 0; a < 16; a++) {
            const ang = (a / 16) * Math.PI * 2;
            ctx.drawImage(sil, pad + Math.cos(ang) * 7, pad + Math.sin(ang) * 7);
          }
          ctx.drawImage(sil, pad, pad);
        }

        ctx.drawImage(img, pad, pad, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
