/**
 * @file 持续接吻「一有破绽就接吻」文本数据总汇出口。
 */
'use strict';

const { NARRATION_POOL, SCENE_KEYS } = require('#/data/continuous-kiss/narration');
const { HEROINE_VOICE_LINES } = require('#/data/continuous-kiss/voices-heroines');
const { BOSS_VOICE_LINES } = require('#/data/continuous-kiss/voices-bosses');
const { GENERIC_VOICE_LINES } = require('#/data/continuous-kiss/voices-generics');

const HEROINE_KEYS = Object.freeze([
  'k5',
  'k7',
  'k8',
  'k9',
  'k10',
  'k11',
  'k901',
  'k902',
  'k903',
  'k34',
  'k904',
  'k905',
]);

const BOSS_KEYS = Object.freeze(
  Array.from({ length: 10 }, (_, i) => `boss_${i + 1}`),
);

const GENERIC_PERSONALITY_KEYS = Object.freeze([
  'k0',
  'k1',
  'k2',
  'k3',
  'k4',
  'k6',
  'k12',
  'k13',
  'k14',
  'k15',
  'k16',
  'k17',
  'k18',
  'k20',
  'k21',
  'k22',
  'k23',
]);

const ALL_VOICE_KEYS = Object.freeze([
  ...HEROINE_KEYS,
  ...BOSS_KEYS,
  ...GENERIC_PERSONALITY_KEYS,
]);

const VOICE_LINES = Object.assign(
  {},
  GENERIC_VOICE_LINES,
  HEROINE_VOICE_LINES,
  BOSS_VOICE_LINES,
);

module.exports = {
  ALL_VOICE_KEYS,
  BOSS_KEYS,
  BOSS_VOICE_LINES,
  GENERIC_PERSONALITY_KEYS,
  GENERIC_VOICE_LINES,
  HEROINE_KEYS,
  HEROINE_VOICE_LINES,
  NARRATION_POOL,
  SCENE_KEYS,
  VOICE_LINES,
};
