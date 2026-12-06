const BEST_SCORE_KEY = 'arkanoid-best-score';

export function getBestScore() {
  const savedScore = Number(localStorage.getItem(BEST_SCORE_KEY));
  return Number.isFinite(savedScore) ? savedScore : 0;
}

export function saveBestScore(score) {
  const bestScore = Math.max(getBestScore(), score);
  localStorage.setItem(BEST_SCORE_KEY, String(bestScore));
  return bestScore;
}
