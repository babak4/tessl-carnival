import { theme } from '../carnival';

const { colors } = theme;

/**
 * The midway map's palette: a Blade Runner night, with a smog sky lit orange at
 * the horizon, wet asphalt for grass, concrete towers, rain, heaps of garbage
 * and police spinners. Neon pinks, pale cyans and ambers come from the carnival theme; the sky,
 * ground, paths, buildings and other scenery shades only the map uses live here. The keys keep their
 * daytime names (grass, hedge, cloud) so the drawing code stays the same.
 */
export const palette = {
  sky: '#5a2f3a',
  skyHigh: '#07080f',
  cloud: '#2b2536',
  cloudShade: '#1f1a29',
  haze: '#ff7a3d',

  grass: '#1c1f28',
  grassDark: '#3a4358',
  grassEdge: '#14161d',
  grassLight: '#242834',
  path: '#3b3f55',
  pathShade: '#2f3346',
  hedge: '#2e3240',
  hedgeDark: '#20232e',
  hedgeLight: '#3f4558',
  shadow: 'rgba(0, 0, 0, 0.4)',

  concrete: '#454a5a',
  concreteLight: '#5a6073',
  concreteShade: '#30333f',
  skylineFar: '#2a2233',
  skylineNear: '#15141f',
  windowDark: '#11121b',

  red: colors.stripeA,
  redShade: '#b81d50',
  cream: colors.stripeB,
  creamShade: '#9fc9d6',
  gold: colors.accent,
  goldShade: '#d98a2b',
  blue: '#3d5afe',
  blueShade: '#2a3fb8',
  sky2: colors.water,
  pink: '#ff6ec7',
  pinkShade: '#d14fa3',
  purple: '#b967ff',
  wood: colors.wood,
  woodDark: '#2f2833',
  woodLight: '#6b5d6e',
  board: '#5c5266',
  metal: '#a7adc4',
  metalShade: '#727a96',
  ink: colors.background,
  opening: '#120d18',
  closed: '#4d4a63',
  closedShade: '#3a374d',
  white: '#ffffff',

  rain: 'rgba(196, 226, 255, 0.35)',
  rainFar: 'rgba(160, 190, 230, 0.18)',
  puddle: '#2a3047',
  paper: '#a9a79c',
  bagBlack: '#121419',
  bagShade: '#1b1e26',
  bagShine: '#3c4254',
  bags: ['#121419', '#22302a', '#1d2436', '#2b2730'],
  cardboard: '#6b5440',
  cardboardLight: '#836a52',
  cardboardShade: '#4d3b2c',
  rust: '#7a3b22',
  rustLight: '#94502f',
  rustShade: '#552814',
  tyre: '#0d0e12',
  spinner: '#1f2638',
  spinnerLight: '#36405a',
  spinnerShade: '#141927',
  glass: '#2d4a63',
  glassLight: '#5b84a3',
  glassShade: '#1f3447',

  skins: ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#ffdbac'],
  hairs: ['#3b2219', '#1b1035', '#a55728', '#e6c35c', '#6b4429'],
  shirts: [colors.water, '#39ff14', '#b967ff', colors.danger, '#3d5afe', colors.stripeB],
  pants: ['#1e2236', '#2b2238', '#3a3530'],
  bunting: [colors.stripeA, colors.accent, '#3d5afe', colors.stripeB],
  balloons: [colors.stripeA, colors.accent, '#3d5afe', colors.water, '#ff6ec7'],
} as const;
