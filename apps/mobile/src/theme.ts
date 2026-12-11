/**
 * Design tokens, read from the Figma file "mustree_blockchain" (Dev Mode values).
 * Frames are 390 × 844. Font: Pretendard.
 */
export const colors = {
  bg: '#17171C',
  surface: '#212129',
  surfaceRaised: '#2C2C35',
  surfaceSelected: '#2B2846',
  border: '#2E2E37',

  primary: '#6C66E4',
  primarySoft: '#AEAAF6',
  onPrimary: '#FFFFFF',

  text: '#F2F2F5',
  textSecondary: '#9E9EAA',
  textTertiary: '#8B8B97',
  textMuted: '#7D7D89',
  placeholder: '#6F6F7B',

  success: '#4FD8B4',
  successBright: '#57E3C3',
  /** "보내는 중" text. */
  warning: '#FFC35C',
  /** "실패" text and error messages. */
  danger: '#FF6F7D',
  /** "지우기" button on the reset screen. */
  dangerButton: '#FF6F7D',

  /** Activity row badges: send / receive / failed, with a 2.5px ring in the page color. */
  badgeSend: '#6C66E4',
  badgeReceive: '#2FBF9B',
  badgeFailed: '#FF5C6C',
} as const;

export const fontFamily = {
  400: 'Pretendard-Regular',
  500: 'Pretendard-Medium',
  600: 'Pretendard-SemiBold',
  700: 'Pretendard-Bold',
} as const;

export type FontWeight = keyof typeof fontFamily;

/** Text styles used across frames: size / line height / letter spacing. */
export const type = {
  balance: { fontSize: 32, letterSpacing: -0.8, weight: 700 },
  amount: { fontSize: 40, letterSpacing: -1, weight: 700 },
  title: { fontSize: 26, lineHeight: 35.88, letterSpacing: -0.6, weight: 700 },
  heading: { fontSize: 22, lineHeight: 30, letterSpacing: -0.5, weight: 700 },
  section: { fontSize: 18, letterSpacing: -0.3, weight: 700 },
  body: { fontSize: 16, lineHeight: 24.8, letterSpacing: -0.2, weight: 400 },
  bodyStrong: { fontSize: 17, letterSpacing: -0.2, weight: 600 },
  input: { fontSize: 22, letterSpacing: -0.3, weight: 400 },
  option: { fontSize: 18, letterSpacing: -0.2, weight: 600 },
  label: { fontSize: 14, letterSpacing: -0.2, weight: 500 },
  caption: { fontSize: 14, lineHeight: 22.4, letterSpacing: -0.2, weight: 400 },
  small: { fontSize: 13, letterSpacing: -0.2, weight: 400 },
  meta: { fontSize: 15, letterSpacing: -0.2, weight: 400 },
  button: { fontSize: 17, letterSpacing: -0.2, weight: 600 },
  tab: { fontSize: 11, letterSpacing: -0.1, weight: 500 },
} as const satisfies Record<string, { fontSize: number; lineHeight?: number; letterSpacing: number; weight: FontWeight }>;

export type TypeVariant = keyof typeof type;

export const radius = {
  button: 16,
  card: 20,
  field: 14,
  chip: 999,
} as const;

export const space = {
  screenX: 24,
  ctaX: 20,
  headerHeight: 56,
  buttonHeight: 56,
} as const;
