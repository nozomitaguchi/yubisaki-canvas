// The six colours and the power each one gives a line.

export const PALETTE = ['#7b5cff', '#2f80ed', '#16b5a3', '#f2b705', '#ff5c8a', '#ff7a2e'];
export const WHITE = '#ffffff';
export const UIPAL = [WHITE, ...PALETTE];
export const POWER = {
  '#ffffff': 'normal',
  '#7b5cff': 'float',
  '#2f80ed': 'slide',
  '#16b5a3': 'flow',
  '#f2b705': 'bounce',
  '#ff5c8a': 'flower',
  '#ff7a2e': 'zap',
};
export const POWER_NAME = {
  normal: 'しろ（ふつう）',
  float: 'むらさき（ふわふわ）',
  slide: 'あお（すべりだい）',
  flow: 'みどり（うごくみち）',
  bounce: 'きいろ（トランポリン）',
  flower: 'ピンク（おはな）',
  zap: 'オレンジ（びりびり）',
};
export const WALKABLE = { normal: 1, flower: 1, flow: 1 };
