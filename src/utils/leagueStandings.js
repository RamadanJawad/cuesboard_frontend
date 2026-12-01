function readPoints(pointsSystem = '') {
  const values = { win: 0, draw: 0, loss: 0 };
  for (const [, label, value] of String(pointsSystem).matchAll(/([^,،]+?)\s*=\s*(-?\d+)/g)) {
    const normalizedLabel = label.trim().toLowerCase();
    const key = /win|فوز/.test(normalizedLabel) ? 'win'
      : /draw|tie|تعادل/.test(normalizedLabel) ? 'draw'
        : /loss|خسار/.test(normalizedLabel) ? 'loss' : null;
    if (key) values[key] = Number(value);
  }
  return values;
}

export function deriveLeagueStandings(registrations = [], matches = [], pointsSystem = '') {
  const points = readPoints(pointsSystem);
  const table = new Map(registrations
    .filter((registration) => registration.approvalStatus === 'approved')
    .map((registration) => [registration.playerId, {
      playerId: registration.playerId,
      name: registration.playerName,
      club: registration.club || '',
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      scored: 0,
      conceded: 0,
      points: 0,
    }]));

  for (const match of matches) {
    if (match.status !== 'completed' || !match.score) continue;
    const [leftId, rightId] = match.playerIds || [];
    const left = table.get(leftId);
    const right = table.get(rightId);
    const scores = match.score.split(/\s*[-–:]\s*/).map(Number);
    if (!left || !right || scores.length !== 2 || scores.some((score) => !Number.isFinite(score))) continue;
    const [leftScore, rightScore] = scores;
    left.played += 1;
    right.played += 1;
    left.scored += leftScore;
    right.scored += rightScore;
    left.conceded += rightScore;
    right.conceded += leftScore;
    if (leftScore > rightScore) {
      left.won += 1;
      right.lost += 1;
      left.points += points.win;
      right.points += points.loss;
    } else if (rightScore > leftScore) {
      right.won += 1;
      left.lost += 1;
      right.points += points.win;
      left.points += points.loss;
    } else {
      left.drawn += 1;
      right.drawn += 1;
      left.points += points.draw;
      right.points += points.draw;
    }
  }

  return [...table.values()]
    .map((row) => ({ ...row, difference: row.scored - row.conceded }))
    .sort((left, right) => right.points - left.points || right.won - left.won || right.difference - left.difference || left.name.localeCompare(right.name))
    .map((row, index) => ({ ...row, position: index + 1 }));
}
