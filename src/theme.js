// Design tokens: a calm forest-green palette with a lime accent, thin line icons and the Inter typeface.
// Dark: near-black with a soft green glow. Light: pale off-white with mint glow.

export const DARK = {
  dark: true,
  ink: '#eef5ef', mute: 'rgba(214,232,220,0.58)', faint: 'rgba(214,232,220,0.36)',
  line: 'rgba(190,255,210,0.10)', track: 'rgba(190,255,210,0.10)',
  accent: '#a6f39c', onAccent: '#07120b',           // lime: progress, active states
  button: '#eef5ef', buttonInk: '#07120b',          // light pill buttons, like the reference
  good: '#a6f39c', bad: '#ffb38a',
  exam: 'rgba(166,243,156,0.08)', examInk: '#a6f39c',
  chip: 'rgba(255,255,255,0.06)', card: 'rgba(10,22,15,0.92)',
  bg: ['#030604', '#07140d', '#040a06'], glow: ['#1f7a4a', '#0e4a2c', '#2f8f5a'],
  glassFill: 'rgba(255,255,255,0.035)', glassBorder: 'rgba(190,255,210,0.11)', sheen: 'rgba(255,255,255,0.04)',
};

export const LIGHT = {
  dark: false,
  ink: '#0c1d13', mute: '#5d7064', faint: '#8fa196',
  line: 'rgba(12,60,32,0.09)', track: 'rgba(12,60,32,0.08)',
  accent: '#1e8a4c', onAccent: '#ffffff',
  button: '#0c1d13', buttonInk: '#eef7f0',
  good: '#1e8a4c', bad: '#b4541a',
  exam: 'rgba(30,138,76,0.07)', examInk: '#1e8a4c',
  chip: 'rgba(12,60,32,0.05)', card: 'rgba(255,255,255,0.96)',
  bg: ['#f6f9f6', '#eef5ef', '#e8f2ea'], glow: ['#bfe9c7', '#d8f3d2', '#a9e2b6'],
  glassFill: 'rgba(255,255,255,0.62)', glassBorder: 'rgba(255,255,255,0.95)', sheen: 'rgba(255,255,255,0.35)',
};

export const FONTS = {
  300: 'Inter_300Light', 400: 'Inter_400Regular', 500: 'Inter_500Medium', 600: 'Inter_600SemiBold', 700: 'Inter_600SemiBold', 800: 'Inter_600SemiBold',
};

// Custom fonts need one font family per weight (fontWeight is ignored on Android),
// so turn every text style's fontWeight into the matching Inter family.
export function withFonts(styles, enabled = true) {
  if (!enabled) return styles;
  const out = {};
  for (const [k, st] of Object.entries(styles)) {
    if (st && (st.fontSize || st.fontWeight)) {
      const { fontWeight, ...rest } = st;
      out[k] = { ...rest, fontFamily: FONTS[String(fontWeight || 400)] || FONTS[400] };
    } else out[k] = st;
  }
  return out;
}
