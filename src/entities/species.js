// Body size, speed and voice of each creature.

export const SPECIES = {
  mame: { fig: 'mame', r: 7, h: 30, sp: 24, climb: true, carry: true, hop: true, voice: 'heart' },
  ant: { fig: 'ant', r: 6, h: 14, sp: 34, k: 1.5, carry: true, nest: true, carryKinds: ['candy', 'donut'], voice: 'hup' },
  elephant: { fig: 'elephant', r: 20, h: 48, sp: 32, k: 1.12, voice: 'voice' },
  giraffe: { fig: 'giraffe', r: 15, h: 92, sp: 40, voice: 'voice' },
  lion: { fig: 'lion', r: 14, h: 44, sp: 48, voice: 'voice' },
  zebra: { fig: 'zebra', r: 14, h: 60, sp: 50, voice: 'voice' },
  penguin: { fig: 'penguin', r: 12, h: 38, sp: 26, waddle: true, voice: 'voice' },
  monkey: { fig: 'monkey', r: 12, h: 48, sp: 45, climb: true, voice: 'voice' },
  rabbit: { fig: 'rabbit', r: 10, h: 38, sp: 55, hop: true, voice: 'boing' },
  bear: { fig: 'bear', r: 17, h: 46, sp: 34, voice: 'voice' },
  flamingo: { fig: 'flamingo', r: 11, h: 78, sp: 36, voice: 'voice' },
  trex: { fig: 'trex', r: 20, h: 56, sp: 45, k: 1.35, voice: 'voice' },
  tricera: { fig: 'tricera', r: 18, h: 44, sp: 32, k: 1.25, voice: 'voice' },
  brachio: { fig: 'brachio', r: 20, h: 100, sp: 26, k: 1.3, voice: 'voice' },
  stego: { fig: 'stego', r: 18, h: 42, sp: 30, k: 1.25, voice: 'voice' },
  crab: { fig: 'crab', r: 10, h: 26, sp: 30, voice: 'voice' },
  astronaut: { fig: 'astronaut', r: 13, h: 48, sp: 30, voice: 'heart' },
  alien: { fig: 'alien', r: 11, h: 48, sp: 34, voice: 'voice' },
};
export const ZOO = ['elephant', 'giraffe', 'lion', 'zebra', 'penguin', 'monkey', 'rabbit', 'bear', 'flamingo'];
export const DINOS = ['trex', 'tricera', 'brachio', 'stego'];
