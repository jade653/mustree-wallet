/**
 * Icons copied from the Figma file's SVG (Dev Mode). Stroke icons take a color and size;
 * paths are drawn on the original viewBox so they scale cleanly.
 */
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { colors } from '../theme';

interface IconProps {
  size?: number;
  color?: string;
}

export function BackIcon({ size = 26, color = colors.text }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 26 26" fill="none">
      <Path d="M16.25 19.5L9.75 13L16.25 6.5" stroke={color} strokeWidth={2.16667} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function CheckIcon({ size = 22, color = colors.primarySoft }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22" fill="none">
      <Path d="M4.58337 11L9.16671 15.5833L17.4167 6.41666" stroke={color} strokeWidth={2.29167} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function PlusIcon({ size = 20, color = colors.primarySoft }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path d="M10 4.5V15.5M4.5 10H15.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function ChevronDownIcon({ size = 16, color = colors.text }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path d="M4 6L8 10L12 6" stroke={color} strokeWidth={1.33333} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ChevronRightIcon({ size = 16, color = colors.textSecondary }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path d="M6 4L10 8L6 12" stroke={color} strokeWidth={1.33333} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function LockIcon({ size = 24, color = colors.textSecondary }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 11H17C18.1046 11 19 11.8954 19 13V18C19 19.1046 18.1046 20 17 20H7C5.89543 20 5 19.1046 5 18V13C5 11.8954 5.89543 11 7 11Z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M8 11V8C8 6.93913 8.42143 5.92172 9.17157 5.17157C9.92172 4.42143 10.9391 4 12 4C13.0609 4 14.0783 4.42143 14.8284 5.17157C15.5786 5.92172 16 6.93913 16 8V11"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ClipboardIcon({ size = 16, color = colors.primarySoft }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path
        d="M6.00004 2H10C10.3682 2 10.6667 2.29848 10.6667 2.66667V4C10.6667 4.36819 10.3682 4.66667 10 4.66667H6.00004C5.63185 4.66667 5.33337 4.36819 5.33337 4V2.66667C5.33337 2.29848 5.63185 2 6.00004 2Z"
        stroke={color}
        strokeWidth={1.33333}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M10.6666 3.33334H12C12.3536 3.33334 12.6927 3.47382 12.9428 3.72387C13.1928 3.97392 13.3333 4.31305 13.3333 4.66668V12.6667C13.3333 13.0203 13.1928 13.3594 12.9428 13.6095C12.6927 13.8595 12.3536 14 12 14H3.99996C3.64634 14 3.3072 13.8595 3.05715 13.6095C2.8071 13.3594 2.66663 13.0203 2.66663 12.6667V4.66668C2.66663 4.31305 2.8071 3.97392 3.05715 3.72387C3.3072 3.47382 3.64634 3.33334 3.99996 3.33334H5.33329"
        stroke={color}
        strokeWidth={1.33333}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function CopyIcon({ size = 16, color = colors.primarySoft }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Rect x={5.33} y={5.33} width={8} height={8} rx={1.33} stroke={color} strokeWidth={1.33333} />
      <Path d="M10.67 5.33V3.33C10.67 2.6 10.07 2 9.33 2H3.33C2.6 2 2 2.6 2 3.33V9.33C2 10.07 2.6 10.67 3.33 10.67H5.33" stroke={color} strokeWidth={1.33333} strokeLinecap="round" />
    </Svg>
  );
}

export function HomeIcon({ size = 24, color = colors.textTertiary }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 11L12 4L20 11V20C20 20.2652 19.8946 20.5196 19.7071 20.7071C19.5196 20.8946 19.2652 21 19 21H14V15H10V21H5C4.73478 21 4.48043 20.8946 4.29289 20.7071C4.10536 20.5196 4 20.2652 4 20V11Z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ActivityIcon({ size = 24, color = colors.textTertiary }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 6H20M4 12H20M4 18H14" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function SettingsIcon({ size = 24, color = colors.textTertiary }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <G clipPath="url(#settings-clip)">
        <Path
          d="M15 12C15 13.6569 13.6569 15 12 15C10.3431 15 9 13.6569 9 12C9 10.3431 10.3431 9 12 9C13.6569 9 15 10.3431 15 12Z"
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M19.4 15C19.2737 15.2975 19.2349 15.6249 19.288 15.9437C19.3411 16.2625 19.4841 16.5595 19.7 16.8L19.8 16.9C20.0292 17.0719 20.2189 17.2911 20.356 17.5427C20.4932 17.7943 20.5747 18.0724 20.595 18.3582C20.6153 18.644 20.5739 18.9309 20.4737 19.1994C20.3735 19.4678 20.2168 19.7116 20.0142 19.9142C19.8116 20.1168 19.5678 20.2735 19.2994 20.3737C19.0309 20.4739 18.744 20.5153 18.4582 20.495C18.1724 20.4747 17.8943 20.3932 17.6427 20.256C17.3911 20.1189 17.1719 19.9292 17 19.7L16.9 19.6C16.6595 19.3841 16.3625 19.2411 16.0437 19.188C15.7249 19.1349 15.3975 19.1737 15.1 19.3C14.8094 19.4311 14.5616 19.6413 14.3848 19.9065C14.208 20.1718 14.1093 20.4814 14.1 20.8V21C14.1 21.5304 13.8893 22.0391 13.5142 22.4142C13.1391 22.7893 12.6304 23 12.1 23C11.5696 23 11.0609 22.7893 10.6858 22.4142C10.3107 22.0391 10.1 21.5304 10.1 21V20.9C10.0822 20.5701 9.96871 20.2526 9.77335 19.9862C9.578 19.7198 9.30927 19.5161 9 19.4C8.70249 19.2737 8.37514 19.2349 8.05634 19.288C7.73753 19.3411 7.44048 19.4841 7.2 19.7L7.1 19.8C6.92807 20.0292 6.7089 20.2189 6.45731 20.356C6.20572 20.4932 5.9276 20.5747 5.64178 20.595C5.35595 20.6153 5.0691 20.5739 4.80065 20.4737C4.53219 20.3735 4.2884 20.2168 4.08579 20.0142C3.88317 19.8116 3.72646 19.5678 3.62626 19.2994C3.52606 19.0309 3.48472 18.744 3.50503 18.4582C3.52534 18.1724 3.60684 17.8943 3.74399 17.6427C3.88115 17.3911 4.07076 17.1719 4.3 17L4.4 16.9C4.61594 16.6595 4.75885 16.3625 4.81199 16.0437C4.86512 15.7249 4.82627 15.3975 4.7 15.1C4.56888 14.8094 4.3587 14.5616 4.09347 14.3848C3.82824 14.208 3.51863 14.1093 3.2 14.1H3C2.46957 14.1 1.96086 13.8893 1.58579 13.5142C1.21071 13.1391 1 12.6304 1 12.1C1 11.5696 1.21071 11.0609 1.58579 10.6858C1.96086 10.3107 2.46957 10.1 3 10.1H3.1C3.42986 10.0822 3.7474 9.96871 4.01379 9.77335C4.28018 9.578 4.48389 9.30927 4.6 9C4.72627 8.70249 4.76512 8.37514 4.71199 8.05634C4.65885 7.73753 4.51594 7.44048 4.3 7.2L4.2 7.1C3.97076 6.92807 3.78115 6.7089 3.64399 6.45731C3.50684 6.20572 3.42534 5.9276 3.40503 5.64178C3.38472 5.35595 3.42606 5.0691 3.52626 4.80065C3.62646 4.53219 3.78317 4.2884 3.98579 4.08579C4.1884 3.88317 4.43219 3.72646 4.70065 3.62626C4.9691 3.52606 5.25595 3.48472 5.54178 3.50503C5.8276 3.52534 6.10572 3.60684 6.35731 3.74399C6.6089 3.88115 6.82807 4.07076 7 4.3L7.1 4.4C7.34048 4.61594 7.63753 4.75885 7.95634 4.81199C8.27514 4.86512 8.60249 4.82627 8.9 4.7H9C9.29055 4.56888 9.53839 4.3587 9.71521 4.09347C9.89203 3.82824 9.99071 3.51863 10 3.2V3C10 2.46957 10.2107 1.96086 10.5858 1.58579C10.9609 1.21071 11.4696 1 12 1C12.5304 1 13.0391 1.21071 13.4142 1.58579C13.7893 1.96086 14 2.46957 14 3V3.1C14.0093 3.41863 14.108 3.72824 14.2848 3.99347C14.4616 4.2587 14.7094 4.46888 15 4.6C15.2975 4.72627 15.6249 4.76512 15.9437 4.71199C16.2625 4.65885 16.5595 4.51594 16.8 4.3L16.9 4.2C17.0719 3.97076 17.2911 3.78115 17.5427 3.64399C17.7943 3.50684 18.0724 3.42534 18.3582 3.40503C18.644 3.38472 18.9309 3.42606 19.1994 3.52626C19.4678 3.62646 19.7116 3.78317 19.9142 3.98579C20.1168 4.1884 20.2735 4.43219 20.3737 4.70065C20.4739 4.9691 20.5153 5.25595 20.495 5.54178C20.4747 5.8276 20.3932 6.10572 20.256 6.35731C20.1189 6.6089 19.9292 6.82807 19.7 7L19.6 7.1C19.3841 7.34048 19.2411 7.63753 19.188 7.95634C19.1349 8.27514 19.1737 8.60249 19.3 8.9V9C19.4311 9.29055 19.6413 9.53839 19.9065 9.71521C20.1718 9.89203 20.4814 9.99071 20.8 10H21C21.5304 10 22.0391 10.2107 22.4142 10.5858C22.7893 10.9609 23 11.4696 23 12C23 12.5304 22.7893 13.0391 22.4142 13.4142C22.0391 13.7893 21.5304 14 21 14H20.9C20.5814 14.0093 20.2718 14.108 20.0065 14.2848C19.7413 14.4616 19.5311 14.7094 19.4 15Z"
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </G>
      <Defs>
        <ClipPath id="settings-clip">
          <Rect width={24} height={24} fill="white" />
        </ClipPath>
      </Defs>
    </Svg>
  );
}

export type BadgeKind = 'send' | 'receive' | 'failed' | 'approve';

const BADGE_BG: Record<BadgeKind, string> = {
  send: colors.badgeSend,
  receive: colors.badgeReceive,
  failed: colors.badgeFailed,
  approve: colors.surfaceRaised,
};

/**
 * 20px status badge on activity rows: bottom-right of the 40px token icon (right/bottom -3),
 * with a 2.5px ring in the page color. Send / receive glyphs are the Figma paths.
 */
export function ActivityBadge({ kind }: { kind: BadgeKind }) {
  return (
    <Svg width={25} height={25} viewBox="-2.5 -2.5 25 25" fill="none">
      <Circle cx={10} cy={10} r={11.25} fill={colors.bg} />
      <Circle cx={10} cy={10} r={10} fill={BADGE_BG[kind]} />
      {kind === 'send' && (
        <G transform="translate(4.5 4.5)">
          <Path
            d="M1.55833 9.34997L9.55625 5.92164C9.63893 5.88642 9.70943 5.82767 9.75898 5.7527C9.80854 5.67773 9.83496 5.58984 9.83496 5.49997C9.83496 5.41011 9.80854 5.32222 9.75898 5.24725C9.70943 5.17228 9.63893 5.11353 9.55625 5.07831L1.55833 1.64997C1.48932 1.62039 1.41403 1.6084 1.33924 1.61508C1.26445 1.62175 1.19248 1.64689 1.12979 1.68823C1.0671 1.72956 1.01566 1.78581 0.980059 1.85193C0.944462 1.91805 0.92583 1.99197 0.925835 2.06706L0.916668 4.17997C0.916668 4.40914 1.08625 4.60622 1.31542 4.63372L7.79167 5.49997L1.31542 6.36164C1.08625 6.39372 0.916668 6.59081 0.916668 6.81997L0.921251 8.93289C0.921251 9.25831 1.25583 9.48289 1.55833 9.34997Z"
            fill="white"
          />
        </G>
      )}
      {kind === 'receive' && (
        <G transform="translate(4 4)">
          <Path d="M6 2.5V9.5M9 6.5L6 9.5L3 6.5" stroke="white" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
        </G>
      )}
      {kind === 'failed' && <Path d="M7.5 7.5L12.5 12.5M12.5 7.5L7.5 12.5" stroke="white" strokeWidth={1.5} strokeLinecap="round" />}
      {kind === 'approve' && <Path d="M6.5 10.2L8.8 12.5L13.5 7.5" stroke={colors.text} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />}
    </Svg>
  );
}

/** 24px round check used on the reset screen's confirmation rows. */
export function RoundCheck({ checked }: { checked: boolean }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      {checked ? (
        <>
          <Circle cx={12} cy={12} r={12} fill={colors.primary} />
          <Path d="M7 12.2L10.4 15.5L17 8.5" stroke="white" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <Circle cx={12} cy={12} r={11} stroke={colors.textMuted} strokeWidth={2} />
      )}
    </Svg>
  );
}

/** Chevron used by settings rows (18px) and the pending card (20px). */
export function RowChevron({ size = 18, color = colors.textTertiary }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18" fill="none">
      <Path d="M6.75 4.5L11.25 9L6.75 13.5" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Keypad backspace (send amount screen). */
export function BackspaceIcon({ size = 24, color = colors.text }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M15 18L9 12L15 6" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Big check in the 72px circle on the send result screen. */
export function ResultCheckIcon({ size = 38 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 38 38" fill="none">
      <Path d="M7.91675 19L15.8334 26.9167L30.0834 11.0834" stroke="white" strokeWidth={4.75} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Pending (clock) and failed (cross) marks for the result screen's states Figma does not draw. */
export function ResultPendingIcon({ size = 38 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 38 38" fill="none">
      <Circle cx={19} cy={19} r={12} stroke="white" strokeWidth={3.5} />
      <Path d="M19 12.5V19L23 22" stroke="white" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ResultFailedIcon({ size = 38 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 38 38" fill="none">
      <Path d="M11 11L27 27M27 11L11 27" stroke="white" strokeWidth={4.75} strokeLinecap="round" />
    </Svg>
  );
}

/** The "W" token mark from the Figma file (wMST). */
export function WTokenMark({ size = 40, id = 'w' }: { size?: number; id?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <Defs>
        <LinearGradient id={`${id}-grad`} x1={6} y1={4} x2={34} y2={38} gradientUnits="userSpaceOnUse">
          <Stop stopColor={colors.successBright} />
          <Stop offset={1} stopColor={colors.primary} />
        </LinearGradient>
      </Defs>
      <Circle cx={20} cy={20} r={20} fill={`url(#${id}-grad)`} />
      <Circle cx={20} cy={20} r={15.5} stroke="white" strokeOpacity={0.28} strokeWidth={1.2} />
      <Path d="M11 14L15.3 26.5L20 16.5L24.7 26.5L29 14" stroke="white" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Not in Figma: QR scan button in the recipient field. Corners of a viewfinder around a small QR. */
export function ScanIcon({ size = 20, color = colors.primarySoft }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x={7.5} y={7.5} width={3.5} height={3.5} rx={0.6} stroke={color} strokeWidth={1.6} />
      <Rect x={13} y={7.5} width={3.5} height={3.5} rx={0.6} stroke={color} strokeWidth={1.6} />
      <Rect x={7.5} y={13} width={3.5} height={3.5} rx={0.6} stroke={color} strokeWidth={1.6} />
      <Path d="M13 13h1.5v1.5H13zM15.5 15.5H17V17h-1.5z" fill={color} />
    </Svg>
  );
}

export function CloseIcon({ size = 20, color = colors.text }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="m6 6 12 12M6 18 18 6" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function ImageIcon({ size = 24, color = colors.text }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={3} y={3} width={18} height={18} rx={4} stroke={color} strokeWidth={1.7} />
      <Circle cx={8.5} cy={8.5} r={1.5} stroke={color} strokeWidth={1.5} />
      <Path d="m3 16 5-5 4 4 4-4 5 5" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function KeyboardIcon({ size = 24, color = colors.text }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={2} y={5} width={20} height={14} rx={3} stroke={color} strokeWidth={1.7} />
      <Path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 12h.01M10 12h.01M14 12h.01M18 12h.01M8 15h8" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}
