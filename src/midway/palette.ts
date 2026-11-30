import { theme } from '../carnival';

const { colors } = theme;

/**
 * The midway map's palette: a Blade Runner night, with a smog sky lit orange at
 * the horizon, wet asphalt for grass, concrete towers and neon on the tents.
 * Tent pinks, pale cyans and ambers come from the carnival theme; the sky,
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

  skins: ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#ffdbac'],
  hairs: ['#3b2219', '#1b1035', '#a55728', '#e6c35c', '#6b4429'],
  shirts: [colors.water, '#39ff14', '#b967ff', colors.danger, '#3d5afe', colors.stripeB],
  pants: ['#1e2236', '#2b2238', '#3a3530'],
  bunting: [colors.stripeA, colors.accent, '#3d5afe', colors.stripeB],
  balloons: [colors.stripeA, colors.accent, '#3d5afe', colors.water, '#ff6ec7'],
} as const;
