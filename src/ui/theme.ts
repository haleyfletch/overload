import { useColorScheme } from 'react-native';

const light = {
  bg: '#efefeb',
  card: '#ffffff',
  ink: '#151515',
  mute: '#6b6b66',
  line: '#e3e3de',
  field: '#f1f1ed',
  red: '#e5383b',
  onRed: '#ffffff',
  green: '#178a4a',
  greenBg: '#e3f4e9',
  done: '#e9f6ee',
  warm: '#b86a00',
  scrim: 'rgba(0,0,0,0.45)',
};

const dark: typeof light = {
  bg: '#0f1010',
  card: '#1b1c1d',
  ink: '#f1f1ee',
  mute: '#9a9a94',
  line: '#2b2c2d',
  field: '#262729',
  red: '#e5383b',
  onRed: '#ffffff',
  green: '#3fd07f',
  greenBg: '#16301f',
  done: '#14261b',
  warm: '#f0a63a',
  scrim: 'rgba(0,0,0,0.6)',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export const radius = { sm: 9, md: 12, lg: 16 };
export const font = {
  title: 30,
  h2: 21,
  body: 16,
  small: 14,
  tiny: 12,
};
