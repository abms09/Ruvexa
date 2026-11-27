/**
 * Ruvexa colour system — "Velvet Charcoal & Gold".
 * Light: warm ivory surfaces, charcoal text, deep antique gold accent.
 * Dark: velvet black-charcoal surfaces with bright gold.
 * Every screen reads colours from these tokens only, so both themes stay complete.
 */
export interface Palette {
  mode: 'light' | 'dark';
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  /** Brand gold: buttons, active tabs, links, highlights. */
  primary: string;
  primarySoft: string;
  /** Text/icons placed on a primary (gold) background. */
  onPrimary: string;
  /** Text/icons placed on income/expense or category-coloured backgrounds. */
  onAccent: string;
  income: string;
  incomeSoft: string;
  expense: string;
  expenseSoft: string;
  /** Budget nearly used — copper orange so it never looks like the gold brand colour. */
  warning: string;
  warningSoft: string;
  /** Charcoal "velvet" card used for the balance hero and logo. */
  heroStart: string;
  heroText: string;
  heroMuted: string;
  /** Bright gold for accents that sit on the charcoal hero in both themes. */
  gold: string;
  shadow: string;
  overlay: string;
  /* Glass finish (used selectively: dashboard cards, summary panels, tab bar). */
  glassFill: string;
  glassBorder: string;
  glassHighlight: string;
  /** Soft ambient glows painted behind screens so the glass has depth. */
  glowGold: string;
  glowVelvet: string;
  blurTint: 'light' | 'dark';
  /* Floating glass dock (bottom navigation). Charcoal glass in both themes. */
  dockFill: string;
  dockBorder: string;
  dockIcon: string;
  dockBubble: string;
  dockBubbleBorder: string;
  dockBubbleActive: string;
  dockBubbleActiveBorder: string;
}

export const lightPalette: Palette = {
  mode: 'light',
  background: '#F7F4EE',
  surface: '#FFFFFF',
  surfaceAlt: '#EFEAE1',
  border: '#E3DCCF',
  text: '#1E1B20',
  textMuted: '#625B66',
  textFaint: '#9C95A0',
  primary: '#8A6716',
  primarySoft: '#F5ECD6',
  onPrimary: '#FFFFFF',
  onAccent: '#FFFFFF',
  income: '#267A4B',
  incomeSoft: '#E5F2EA',
  expense: '#C0392B',
  expenseSoft: '#F8E6E3',
  warning: '#D9661F',
  warningSoft: '#FBE9DC',
  heroStart: '#221E26',
  heroText: '#F7F2E8',
  heroMuted: '#CDB77A',
  gold: '#D4AF37',
  shadow: '#1E1B20',
  overlay: 'rgba(20,17,22,0.5)',
  glassFill: 'rgba(255,255,255,0.62)',
  glassBorder: 'rgba(150,113,27,0.22)',
  glassHighlight: 'rgba(255,255,255,0.95)',
  glowGold: '#D4AF37',
  glowVelvet: '#7A5A8C',
  blurTint: 'light',
  dockFill: 'rgba(34,30,38,0.84)',
  dockBorder: 'rgba(212,175,55,0.30)',
  dockIcon: '#C9C0CE',
  dockBubble: 'rgba(255,255,255,0.07)',
  dockBubbleBorder: 'rgba(255,255,255,0.12)',
  dockBubbleActive: 'rgba(212,175,55,0.18)',
  dockBubbleActiveBorder: 'rgba(212,175,55,0.60)',
};

export const darkPalette: Palette = {
  mode: 'dark',
  background: '#121014',
  surface: '#1B181E',
  surfaceAlt: '#252128',
  border: '#302B34',
  text: '#F3EFE7',
  textMuted: '#B1A9B5',
  textFaint: '#776F7C',
  primary: '#D4AF37',
  primarySoft: '#2D2614',
  onPrimary: '#16130F',
  onAccent: '#16130F',
  income: '#4CC38A',
  incomeSoft: '#14301F',
  expense: '#EF6F6C',
  expenseSoft: '#3A1D1D',
  warning: '#F08A4B',
  warningSoft: '#3A2414',
  heroStart: '#231F28',
  heroText: '#F7F2E8',
  heroMuted: '#CDB77A',
  gold: '#D4AF37',
  shadow: '#000000',
  overlay: 'rgba(0,0,0,0.6)',
  glassFill: 'rgba(38,33,44,0.58)',
  glassBorder: 'rgba(212,175,55,0.22)',
  glassHighlight: 'rgba(255,255,255,0.08)',
  glowGold: '#D4AF37',
  glowVelvet: '#6E468C',
  blurTint: 'dark',
  dockFill: 'rgba(30,26,34,0.74)',
  dockBorder: 'rgba(212,175,55,0.28)',
  dockIcon: '#B9B0BE',
  dockBubble: 'rgba(255,255,255,0.06)',
  dockBubbleBorder: 'rgba(255,255,255,0.10)',
  dockBubbleActive: 'rgba(212,175,55,0.16)',
  dockBubbleActiveBorder: 'rgba(212,175,55,0.55)',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };
export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 };
export const font = {
  h1: { fontSize: 28, fontWeight: '700' as const, letterSpacing: -0.5 },
  h2: { fontSize: 20, fontWeight: '700' as const, letterSpacing: -0.3 },
  h3: { fontSize: 16, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  label: { fontSize: 13, fontWeight: '500' as const },
  small: { fontSize: 12, fontWeight: '400' as const },
};
