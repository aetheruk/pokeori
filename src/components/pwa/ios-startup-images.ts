// iOS uses exact device dimensions for Home Screen launch images.
const portraitDisplays = [
  [320, 568, 2],
  [375, 667, 2],
  [414, 736, 3],
  [375, 812, 3],
  [390, 844, 3],
  [402, 874, 3],
  [414, 896, 2],
  [414, 896, 3],
  [428, 926, 3],
  [393, 852, 3],
  [430, 932, 3],
  [420, 912, 3],
  [440, 956, 3],
] as const

export const iosStartupImages = portraitDisplays.map(([width, height, scale]) => ({
  url: `/pwa/ios-startup/${width * scale}x${height * scale}.png`,
  media: `screen and (device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${scale}) and (orientation: portrait)`,
}))
