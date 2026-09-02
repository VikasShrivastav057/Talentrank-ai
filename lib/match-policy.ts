export const STRONG_MATCH_SCORE = 80;

export function isStrongMatch(score: number) {
  return Number.isFinite(score) && score >= STRONG_MATCH_SCORE;
}

export const completedMatchCondition = (alias = 'scores') =>
  `${alias}.status = 'completed' AND ${alias}.overall_score IS NOT NULL`;

export const strongMatchCondition = (alias = 'scores') =>
  `${completedMatchCondition(alias)} AND ${alias}.overall_score >= ${STRONG_MATCH_SCORE}`;
