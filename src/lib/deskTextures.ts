export type DeskPresetId = 'classic' | 'wood' | 'velvet' | 'parchment' | 'custom';

export interface DeskBackgroundConfig {
  presetId: DeskPresetId;
  label: string;
  baseColor: string;
  tileDataUrl?: string;
  cssSize?: string;
  updatedAt: number;
}

export interface DeskPresetMeta {
  id: Exclude<DeskPresetId, 'custom'>;
  name: string;
  subtitle: string;
  lightColor: string;
  darkColor: string;
}

export const DESK_PRESETS: DeskPresetMeta[] = [
  {
    id: 'classic',
    name: 'Starry Night Sky',
    subtitle: 'Pure black sky with twinkling stars & warm light glow (#000000)',
    lightColor: '#000000',
    darkColor: '#000000',
  },
  {
    id: 'wood',
    name: 'Oak Wood Grain',
    subtitle: 'Warm study desk timber lines',
    lightColor: '#d4bd9b',
    darkColor: '#36271b',
  },
  {
    id: 'velvet',
    name: 'Crushed Velvet',
    subtitle: 'Soft woven courtroom baize texture',
    lightColor: '#d8cbce',
    darkColor: '#3a1a21',
  },
  {
    id: 'parchment',
    name: 'Aged Parchment',
    subtitle: 'Warm tea-stained archival vellum',
    lightColor: '#e9dfc4',
    darkColor: '#2d281e',
  },
];

const SAFE_HEX_RE = /^#[0-9a-fA-F]{6}$/;
const SAFE_PNG_DATA_URL_RE = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;

export function buildDeskCssValue(
  config: DeskBackgroundConfig | null | undefined,
  darkMode: boolean
): { deskBg: string; deskTint: string } {
  const defaultColor = '#000000';

  if (!config || config.presetId === 'classic') {
    return { deskBg: defaultColor, deskTint: defaultColor };
  }

  if (config.presetId === 'wood') {
    const tint = darkMode ? '#36271b' : '#d4bd9b';
    const streakA = darkMode ? 'rgba(18, 10, 4, 0.24)' : 'rgba(116, 74, 38, 0.11)';
    const streakB = darkMode ? 'rgba(255, 224, 178, 0.05)' : 'rgba(255, 250, 238, 0.18)';
    const knot = darkMode ? 'rgba(20, 12, 6, 0.28)' : 'rgba(104, 65, 32, 0.1)';
    const deskBg = [
      `repeating-linear-gradient(92deg, transparent 0px, transparent 14px, ${streakA} 14px, ${streakA} 16px, transparent 16px, transparent 38px, ${streakB} 38px, ${streakB} 41px)`,
      `repeating-linear-gradient(88deg, transparent 0px, transparent 26px, ${streakA} 26px, ${streakA} 28px, transparent 28px, transparent 74px)`,
      `radial-gradient(ellipse at 24% 35%, ${knot} 0%, transparent 55%)`,
      `radial-gradient(ellipse at 78% 68%, ${knot} 0%, transparent 52%)`,
      tint,
    ].join(', ');
    return { deskBg, deskTint: tint };
  }

  if (config.presetId === 'velvet') {
    const tint = darkMode ? '#3a1a21' : '#d8cbce';
    const sheenA = darkMode ? 'rgba(255, 228, 230, 0.06)' : 'rgba(127, 29, 29, 0.08)';
    const sheenB = darkMode ? 'rgba(0, 0, 0, 0.28)' : 'rgba(255, 254, 250, 0.22)';
    const deskBg = [
      `radial-gradient(circle at 22% 18%, ${sheenB} 0%, transparent 48%)`,
      `radial-gradient(circle at 76% 80%, ${sheenA} 0%, transparent 52%)`,
      `repeating-linear-gradient(45deg, ${sheenA} 0px, ${sheenA} 2px, transparent 2px, transparent 7px)`,
      `repeating-linear-gradient(-45deg, ${sheenA} 0px, ${sheenA} 2px, transparent 2px, transparent 7px)`,
      tint,
    ].join(', ');
    return { deskBg, deskTint: tint };
  }

  if (config.presetId === 'parchment') {
    const tint = darkMode ? '#2d281e' : '#e9dfc4';
    const stainA = darkMode ? 'rgba(250, 204, 21, 0.06)' : 'rgba(154, 108, 52, 0.11)';
    const stainB = darkMode ? 'rgba(0, 0, 0, 0.26)' : 'rgba(255, 254, 250, 0.35)';
    const grain = darkMode ? 'rgba(255, 255, 255, 0.03)' : 'rgba(120, 84, 42, 0.05)';
    const deskBg = [
      `radial-gradient(ellipse at 18% 22%, ${stainA} 0%, transparent 56%)`,
      `radial-gradient(ellipse at 82% 76%, ${stainA} 0%, transparent 52%)`,
      `radial-gradient(circle at 52% 46%, ${stainB} 0%, transparent 65%)`,
      `repeating-linear-gradient(0deg, transparent 0px, transparent 5px, ${grain} 5px, ${grain} 6px)`,
      tint,
    ].join(', ');
    return { deskBg, deskTint: tint };
  }

  if (
    config.presetId === 'custom' &&
    typeof config.tileDataUrl === 'string' &&
    SAFE_PNG_DATA_URL_RE.test(config.tileDataUrl)
  ) {
    const safeColor = SAFE_HEX_RE.test(config.baseColor)
      ? config.baseColor
      : defaultColor;
    const size =
      typeof config.cssSize === 'string' &&
      /^(\d{2,4}px|cover|auto)(\s+(\d{2,4}px|cover|auto))?$/.test(config.cssSize)
        ? config.cssSize
        : '280px 280px';
    const scrim = darkMode
      ? 'linear-gradient(rgba(16, 15, 13, 0.42), rgba(16, 15, 13, 0.42)), '
      : '';
    const deskBg = `${scrim}url("${config.tileDataUrl}") repeat top left / ${size}, ${safeColor}`;
    return { deskBg, deskTint: safeColor };
  }

  return { deskBg: defaultColor, deskTint: defaultColor };
}

/**
 * Reads an uploaded texture/pattern image (PNG, JPG, or WebP) and normalizes it
 * into a clean tileable PNG data URL (max 420px edge) via canvas to strip metadata.
 */
export function fileToDeskTextureDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const validTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (file.type && !validTypes.includes(file.type)) {
      reject(new Error('Only PNG, JPG, or WebP texture images are supported.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read texture image.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Empty texture file.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxEdge = 420;
        const scale = Math.min(1, maxEdge / Math.max(1, img.width, img.height));
        const w = Math.max(32, Math.round(img.width * scale));
        const h = Math.max(32, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas rendering unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
