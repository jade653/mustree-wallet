import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

/**
 * Mustree logo (three overlapping circles and a small tree). In Figma it is a raster image,
 * so this is a vector redraw at the same 112 × 117 proportions. Swap in the exported
 * artwork when the designer provides an SVG.
 */
export function MustreeLogo({ width = 112 }: { width?: number }) {
  const height = (width * 117) / 112;
  return (
    <Svg width={width} height={height} viewBox="0 0 112 117" fill="none" accessibilityLabel="Mustree">
      <Circle cx={81} cy={44} r={30} fill="#8D87EE" />
      <Circle cx={38} cy={37} r={37} fill="#EEEDFA" />
      <Circle cx={49} cy={75} r={32} fill="#57E3C3" />
      <Path
        d="M56 115C56.5 101 55.5 90 53 81M53 81C50.5 73 45.5 66.5 40 62.5M53.5 83C57.5 76.5 62 71 67 67"
        stroke="#1F1C3B"
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** MST coin mark: hexagon with an M. Also a raster in Figma; redrawn here. */
export function MstMark({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <Defs>
        <LinearGradient id="mst-grad" x1={6} y1={4} x2={34} y2={36} gradientUnits="userSpaceOnUse">
          <Stop stopColor="#2FD5C0" />
          <Stop offset={1} stopColor="#1FA8C9" />
        </LinearGradient>
      </Defs>
      <Path d="M20 4.5L33.4 12.25V27.75L20 35.5L6.6 27.75V12.25L20 4.5Z" stroke="url(#mst-grad)" strokeWidth={3} strokeLinejoin="round" />
      <Path d="M14.2 26V14.6L20 21L25.8 14.6V26" stroke="url(#mst-grad)" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
