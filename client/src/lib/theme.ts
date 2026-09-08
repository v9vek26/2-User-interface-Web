export const themePresets = {
  ANVI: { label: 'ANVI', description: 'Pastel pink · strawberry editorial' },
  Strawberry: { label: 'Strawberry Picnic', description: 'Cream · berry · picnic scrapbook' },
  BowCafe: { label: 'Bow Café', description: 'Baby blue · pink · cute café luxury' },
  VIV: { label: 'VIV', description: 'Black + gold · football luxury' },
  Stadium: { label: 'Stadium Night', description: 'Graphite · floodlights · trophy gold' },
  Portugal: { label: 'Portugal No. 7', description: 'Deep red · forest green · athletic editorial' },
  Shared: { label: 'Shared', description: 'Warm neutral · editorial' },
  Midnight: { label: 'Midnight', description: 'Deep berry · cinematic' },
} as const;

export type ThemeName = keyof typeof themePresets;

export function isThemeName(value: string | null | undefined): value is ThemeName {
  return Boolean(value && value in themePresets);
}

type Tokens = {
  accent: string;
  accentSoft: string;
  ink: string;
  muted: string;
  panel: string;
  line: string;
  page: string;
  chrome: string;
};

function tokensFor(mode: ThemeName, dark: boolean): Tokens {
  if (mode === 'VIV') {
    return dark
      ? { accent: '#d6b564', accentSoft: '#2d271b', ink: '#fbf6eb', muted: '#bfb49c', panel: 'rgba(24,23,20,.92)', line: 'rgba(214,181,100,.22)', page: '#0d0c0b', chrome: 'rgba(13,12,11,.90)' }
      : { accent: '#9b762e', accentSoft: '#f4ecd9', ink: '#211d17', muted: '#6f6758', panel: 'rgba(255,255,255,.88)', line: 'rgba(155,118,46,.22)', page: '#f7f4ed', chrome: 'rgba(250,248,242,.92)' };
  }

  if (mode === 'Stadium') {
    return dark
      ? { accent: '#e1bd6b', accentSoft: '#29261f', ink: '#f7f5ef', muted: '#aaa69b', panel: 'rgba(22,23,24,.92)', line: 'rgba(225,189,107,.18)', page: '#090a0b', chrome: 'rgba(9,10,11,.92)' }
      : { accent: '#a17c32', accentSoft: '#f2ecdf', ink: '#222426', muted: '#6d706f', panel: 'rgba(255,255,255,.88)', line: 'rgba(161,124,50,.18)', page: '#f2f1ed', chrome: 'rgba(247,246,242,.92)' };
  }

  if (mode === 'Portugal') {
    return dark
      ? { accent: '#d8b15b', accentSoft: '#302118', ink: '#fff6eb', muted: '#c3afa6', panel: 'rgba(43,20,24,.92)', line: 'rgba(216,177,91,.20)', page: '#160a0d', chrome: 'rgba(22,10,13,.92)' }
      : { accent: '#a6273f', accentSoft: '#f9e7e9', ink: '#3b1720', muted: '#786268', panel: 'rgba(255,255,255,.88)', line: 'rgba(166,39,63,.20)', page: '#faf5f2', chrome: 'rgba(250,245,242,.92)' };
  }

  if (mode === 'Strawberry') {
    return dark
      ? { accent: '#ef7897', accentSoft: '#3b2028', ink: '#fff3f5', muted: '#d1b0b9', panel: 'rgba(48,29,34,.92)', line: 'rgba(239,120,151,.18)', page: '#211217', chrome: 'rgba(33,18,23,.92)' }
      : { accent: '#d9486d', accentSoft: '#ffe9ee', ink: '#55303a', muted: '#876d74', panel: 'rgba(255,252,248,.90)', line: 'rgba(217,72,109,.20)', page: '#fff8f1', chrome: 'rgba(255,248,241,.92)' };
  }

  if (mode === 'BowCafe') {
    return dark
      ? { accent: '#d994ad', accentSoft: '#2c2530', ink: '#f9f2f7', muted: '#bdb0ba', panel: 'rgba(31,32,43,.92)', line: 'rgba(174,194,229,.18)', page: '#151722', chrome: 'rgba(21,23,34,.92)' }
      : { accent: '#b95c82', accentSoft: '#fcecf4', ink: '#433342', muted: '#766a78', panel: 'rgba(255,255,255,.88)', line: 'rgba(141,170,218,.22)', page: '#f7fbff', chrome: 'rgba(247,251,255,.92)' };
  }

  if (mode === 'Shared') {
    return dark
      ? { accent: '#d29ab0', accentSoft: '#31242a', ink: '#f5eef0', muted: '#bdb0b5', panel: 'rgba(35,29,32,.90)', line: 'rgba(255,255,255,.10)', page: '#1b1719', chrome: 'rgba(27,23,25,.90)' }
      : { accent: '#9c5c72', accentSoft: '#f6eaf0', ink: '#44383c', muted: '#796d71', panel: 'rgba(255,255,255,.84)', line: 'rgba(156,92,114,.20)', page: '#faf7f5', chrome: 'rgba(250,247,245,.92)' };
  }

  if (mode === 'Midnight') {
    return { accent: '#d88eaa', accentSoft: '#321c26', ink: '#faeef3', muted: '#c4acb5', panel: 'rgba(38,24,31,.92)', line: 'rgba(216,142,170,.18)', page: dark ? '#160f13' : '#21151b', chrome: 'rgba(22,15,19,.92)' };
  }

  return dark
    ? { accent: '#e68dac', accentSoft: '#36202a', ink: '#fff0f5', muted: '#c8adb7', panel: 'rgba(43,29,35,.92)', line: 'rgba(230,141,172,.16)', page: '#1b1116', chrome: 'rgba(27,17,22,.90)' }
    : { accent: '#c95176', accentSoft: '#fff0f4', ink: '#4b303a', muted: '#806b73', panel: 'rgba(255,255,255,.82)', line: 'rgba(226,171,190,.30)', page: '#fff8fa', chrome: 'rgba(255,250,252,.90)' };
}

export function applyTheme(mode: ThemeName, dark: boolean, persist = true): void {
  const t = tokensFor(mode, dark);
  const root = document.documentElement;
  root.style.setProperty('--accent', t.accent);
  root.style.setProperty('--accent-soft', t.accentSoft);
  root.style.setProperty('--ink', t.ink);
  root.style.setProperty('--muted', t.muted);
  root.style.setProperty('--panel', t.panel);
  root.style.setProperty('--line', t.line);
  root.style.setProperty('--page-bg', t.page);
  root.style.setProperty('--chrome', t.chrome);
  root.dataset.theme = mode.toLowerCase();
  root.dataset.colorMode = dark ? 'dark' : 'light';
  document.body.style.background = t.page;
  document.body.style.color = t.ink;

  if (persist) {
    localStorage.setItem('anvivv_theme', mode);
    localStorage.setItem('anvivv_dark', dark ? '1' : '0');
  }
}

export function readStoredTheme(): { mode: ThemeName; dark: boolean } {
  const saved = localStorage.getItem('anvivv_theme');
  return {
    mode: isThemeName(saved) ? saved : 'ANVI',
    dark: localStorage.getItem('anvivv_dark') === '1',
  };
}

export type DecorationLevel = 'minimal' | 'balanced' | 'extra';
export type CardStyle = 'editorial' | 'soft' | 'polaroid';
export type MotionLevel = 'calm' | 'alive' | 'cinematic';
export type ChatWallpaper = 'neutral' | 'hearts' | 'strawberry' | 'stadium';

export type ExperiencePreferences = {
  decorations: DecorationLevel;
  cardStyle: CardStyle;
  motion: MotionLevel;
  chatWallpaper: ChatWallpaper;
};

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? value as T : fallback;
}

export function normalizeExperiencePreferences(preferences: Record<string, unknown> | null | undefined): ExperiencePreferences {
  return {
    decorations: pick(preferences?.decorations, ['minimal', 'balanced', 'extra'] as const, 'balanced'),
    cardStyle: pick(preferences?.cardStyle, ['editorial', 'soft', 'polaroid'] as const, 'editorial'),
    motion: pick(preferences?.motion, ['calm', 'alive', 'cinematic'] as const, 'cinematic'),
    chatWallpaper: pick(preferences?.chatWallpaper, ['neutral', 'hearts', 'strawberry', 'stadium'] as const, 'neutral'),
  };
}

export function applyExperiencePreferences(preferences: Record<string, unknown> | ExperiencePreferences, persist = true): ExperiencePreferences {
  const normalized = normalizeExperiencePreferences(preferences as Record<string, unknown>);
  const root = document.documentElement;
  root.dataset.decorations = normalized.decorations;
  root.dataset.cardStyle = normalized.cardStyle;
  root.dataset.motion = normalized.motion;
  root.dataset.chatWallpaper = normalized.chatWallpaper;
  if (persist) localStorage.setItem('anvivv_experience', JSON.stringify(normalized));
  return normalized;
}

export function readStoredExperiencePreferences(): ExperiencePreferences {
  try {
    const raw = localStorage.getItem('anvivv_experience');
    return normalizeExperiencePreferences(raw ? JSON.parse(raw) as Record<string, unknown> : {});
  } catch {
    return normalizeExperiencePreferences({});
  }
}
