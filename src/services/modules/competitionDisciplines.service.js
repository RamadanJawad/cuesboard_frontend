import { apiClient } from '../api/client.js';

const ALIASES = Object.freeze({
  '8ball': '8ball',
  'eightball': '8ball',
  '8balleightball': '8ball',
  'nineball': '9ball',
  '9ball': '9ball',
  '10ball': '10ball',
  'tenball': '10ball',
  '7ball': '7ball',
  'sevenball': '7ball',
  'blackball': 'blackball',
  'straightpool': 'straightpool141',
  '141continuous': 'straightpool141',
  '141continuousstraightpool': 'straightpool141',
  'straightpool141continuous': 'straightpool141',
  'onepocket': 'onepocket',
  'bankpool': 'bankpool',
  'heyball': 'heyball',
  'chinese8ball': 'heyball',
  'chinese8ballheyball': 'heyball',
  'snooker': '15redsnooker',
  '15redsnooker': '15redsnooker',
  'fifteenredsnooker': '15redsnooker',
  '6redsnooker': '6redsnooker',
  '6redssnooker': '6redsnooker',
  'sixredsnooker': '6redsnooker',
  'sixredssnooker': '6redsnooker',
  '10redsnooker': '10redsnooker',
  '10redssnooker': '10redsnooker',
  'tenredsnooker': '10redsnooker',
  'tenredssnooker': '10redsnooker',
  'shootoutsnooker': 'shootoutsnooker',
  'snookershootout': 'shootoutsnooker',
  'snookershootoutsnooker': 'shootoutsnooker',
});

function normalizedDisciplineKey(value) {
  const name = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[–—]/g, '-')
    .replace(/[^a-z0-9]+/g, '');
  return ALIASES[name] || name;
}

export function normalizeCompetitionDisciplines(rows) {
  if (!Array.isArray(rows)) throw new Error('The disciplines response was invalid.');

  const seen = new Set();
  return rows.flatMap((row) => {
    const name = String(row?.name || '').trim();
    const gameType = String(row?.game_type || '').trim();
    if (row?.id == null || !name || !gameType) return [];

    const key = `${gameType.toLowerCase()}::${normalizedDisciplineKey(name)}`;
    if (seen.has(key)) return [];
    seen.add(key);

    return [{
      id: row.id,
      name,
      slug: String(row.slug || ''),
      gameType,
      ruleset: String(row.ruleset || row.scoring_profile?.ruleset || ''),
      scoringProfile: row.scoring_profile && typeof row.scoring_profile === 'object'
        ? { ...row.scoring_profile }
        : null,
    }];
  });
}

export const competitionDisciplinesService = {
  async list() {
    // This public endpoint is the backend catalog and validation source of truth.
    const response = await apiClient.get('/api/disciplines', {}, { token: '' });
    return normalizeCompetitionDisciplines(response?.data);
  },
};
