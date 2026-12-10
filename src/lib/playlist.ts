export interface CuratedPlaylistPreset {
  id: string;
  title: string;
  subtitle: string;
  vibeTag: string;
  spotifyId: string;
  spotifyType: 'playlist' | 'album' | 'track';
  trackNote: string;
}

export const CURATED_BIRTHDAY_PLAYLISTS: readonly CuratedPlaylistPreset[] = [
  {
    id: 'lofi-birthday-desk',
    title: 'Midnight Cafe Lo-Fi',
    subtitle: 'Lofi Girl · Beats to Relax & Study To',
    vibeTag: 'Rainy Cafe Pair',
    spotifyType: 'playlist',
    spotifyId: '0vvXsWCC9xrXsKd4FyS8kM',
    trackNote:
      'Warm vinyl crackle, muffled upright piano, and late-night espresso warmth for reading your sealed notes.',
  },
  {
    id: 'chill-lofi-drive',
    title: 'Golden Hour Lo-Fi',
    subtitle: 'Chill Lofi Study Beats · Soft Rhodes & Tape',
    vibeTag: 'Golden Drive Pair',
    spotifyType: 'playlist',
    spotifyId: '37i9dQZF1DX8Uebhn9wzrS',
    trackNote:
      'Unrushed Rhodes chords and nostalgic cassette hiss made for flipping through polaroids at Table No. 27.',
  },
  {
    id: 'birthday-evening-hits',
    title: 'Table No. 27 Evening Mix',
    subtitle: 'Chill Hits · Acoustic & Warm Pop',
    vibeTag: 'Birthday Toast Pair',
    spotifyType: 'playlist',
    spotifyId: '37i9dQZF1DX4WYpdgoIcn6',
    trackNote:
      'Gentle acoustic sing-alongs and soft-lit birthday evening melodies when the countdown nears zero.',
  },
];

export const PLAYLIST_PRESET_STORAGE_KEY = 'tfy-curated-playlist-v1';
export const PLAYLIST_CUSTOM_URL_STORAGE_KEY = 'tfy-custom-spotify-url-v1';

export interface ParsedSpotifyLink {
  embedUrl: string;
  externalUrl: string;
  kind: 'playlist' | 'album' | 'track';
  id: string;
}

/**
 * Strictly validates and converts a Spotify URL (`open.spotify.com/...` or
 * `open.spotify.com/embed/...`) into a safe embed URL + external URL.
 * Rejects non-HTTPS, non-Spotify domains, or malformed paths.
 */
export function parseSafeSpotifyUrl(raw: string): ParsedSpotifyLink | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' || parsed.hostname !== 'open.spotify.com') {
    return null;
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  let idx = 0;
  if (segments[idx] && /^intl-[a-z]{2}(-[a-z]{2})?$/i.test(segments[idx])) {
    idx += 1;
  }
  if (segments[idx] === 'embed') {
    idx += 1;
  }

  const kind = segments[idx];
  const id = segments[idx + 1];
  if (
    (kind !== 'playlist' && kind !== 'album' && kind !== 'track') ||
    !id ||
    !/^[a-zA-Z0-9]{10,40}$/.test(id)
  ) {
    return null;
  }

  return {
    kind,
    id,
    embedUrl: `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator&theme=0`,
    externalUrl: `https://open.spotify.com/${kind}/${id}`,
  };
}

export function buildPresetSpotifyUrls(
  preset: CuratedPlaylistPreset
): ParsedSpotifyLink {
  return {
    kind: preset.spotifyType,
    id: preset.spotifyId,
    embedUrl: `https://open.spotify.com/embed/${preset.spotifyType}/${preset.spotifyId}?utm_source=generator&theme=0`,
    externalUrl: `https://open.spotify.com/${preset.spotifyType}/${preset.spotifyId}`,
  };
}

export function loadSavedPlaylistId(): string {
  try {
    const saved = window.localStorage.getItem(PLAYLIST_PRESET_STORAGE_KEY);
    if (!saved) return CURATED_BIRTHDAY_PLAYLISTS[0].id;
    if (saved === 'custom') return 'custom';
    if (CURATED_BIRTHDAY_PLAYLISTS.some((p) => p.id === saved)) {
      return saved;
    }
    return CURATED_BIRTHDAY_PLAYLISTS[0].id;
  } catch {
    return CURATED_BIRTHDAY_PLAYLISTS[0].id;
  }
}

export function savePlaylistId(id: string): void {
  try {
    window.localStorage.setItem(PLAYLIST_PRESET_STORAGE_KEY, id);
  } catch {
    // Ignore storage failure
  }
}

export function loadSavedCustomSpotifyUrl(): string {
  try {
    const saved = window.localStorage.getItem(PLAYLIST_CUSTOM_URL_STORAGE_KEY);
    if (saved && parseSafeSpotifyUrl(saved)) {
      return saved;
    }
    return '';
  } catch {
    return '';
  }
}

export function saveCustomSpotifyUrl(url: string): void {
  try {
    if (!url.trim()) {
      window.localStorage.removeItem(PLAYLIST_CUSTOM_URL_STORAGE_KEY);
    } else {
      window.localStorage.setItem(PLAYLIST_CUSTOM_URL_STORAGE_KEY, url.trim());
    }
  } catch {
    // Ignore storage failure
  }
}
