// Fork-owned solo tuning. Upstream gameplay should not contain these values.
export const soloSpeedPolicy = Object.freeze({
  gameSpeeds: Object.freeze([1, 2, 3, 4, 5]),
  originalGameSpeeds: Object.freeze([1, 2, 3]),
  enemySpeeds: Object.freeze([1, 1.5, 1.75, 2, 3, 4, 5]),
  maxEnemySpeed: 5,
  spawnThreshold: 1.75,
  originalStepBudget: 5,
});
