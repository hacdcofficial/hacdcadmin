/*
 * Tournament schedule generator — pure functions, no DOM, no network.
 * Output shape matches the payload of the SQL function tournament_apply_schedule():
 *   { groups: [{ name, team_ids }], rounds: [{ round_number, matches: [{ match_code, group, team_a, team_b|null }] }] }
 * A match with team_b === null is a BYE.
 * Ranking is NOT computed here: standings come only from the database (tournament_standings).
 */

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const groupName = (i) => `Group ${String.fromCharCode(65 + i)}`;
export const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/**
 * Group sizes for the automatic "with groups" mode.
 * Odd team count -> one group. Even team count -> `evenGroups` (default 2) equal groups
 * (sizes differ by at most one when the number does not divide evenly; never fewer than 2 teams per group).
 */
export function splitSizes(n, evenGroups = 2) {
  if (!Number.isInteger(n) || n < 2) throw new Error('At least 2 teams are required.');
  if (n % 2 === 1) return [n];
  const k = Math.max(1, Math.min(Number(evenGroups) || 2, Math.floor(n / 2)));
  const base = Math.floor(n / k), rem = n % k;
  return Array.from({ length: k }, (_, i) => base + (i < rem ? 1 : 0));
}

/** Circle-method round robin. Returns [{ pairs: [[a,b],...], bye: id|null }]. Odd n gets one bye per round. */
export function roundRobin(ids) {
  if (ids.length < 2) return [];
  const list = ids.slice();
  if (list.length % 2 === 1) list.push(null);
  const n = list.length, rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs = []; let bye = null;
    for (let i = 0; i < n / 2; i++) {
      const a = list[i], b = list[n - 1 - i];
      if (a === null) bye = b; else if (b === null) bye = a; else pairs.push([a, b]);
    }
    rounds.push({ pairs, bye });
    list.splice(1, 0, list.pop()); // rotate everything except the first element
  }
  return rounds;
}

function toMatches(rr, { group = null, prefix = '' }) {
  return rr.map((rd, ri) => {
    const matches = rd.pairs.map(([a, b], mi) => ({
      match_code: `${prefix}R${ri + 1}-M${mi + 1}`, group, team_a: a, team_b: b,
    }));
    if (rd.bye) matches.push({ match_code: `${prefix}R${ri + 1}-BYE`, group, team_a: rd.bye, team_b: null });
    return matches;
  });
}

/** AUTOMATIC — WITH GROUPS: shuffle, split, full round robin inside each group. */
export function generateGrouped(teamIds, { evenGroups = 2, rng = Math.random } = {}) {
  const sizes = splitSizes(teamIds.length, evenGroups);
  const mixed = shuffle(teamIds, rng);
  const groups = []; let at = 0;
  sizes.forEach((sz, i) => { groups.push({ name: groupName(i), team_ids: mixed.slice(at, at + sz) }); at += sz; });
  const perGroup = groups.map((g, i) => toMatches(roundRobin(g.team_ids), { group: g.name, prefix: `G${i + 1}-` }));
  const total = Math.max(...perGroup.map((p) => p.length));
  const rounds = Array.from({ length: total }, (_, r) => ({
    round_number: r + 1,
    matches: perGroup.flatMap((p) => p[r] || []),
  }));
  return { groups, rounds };
}

/**
 * AUTOMATIC — WITHOUT GROUPS: one pool, admin-chosen number of rounds.
 * Rounds are taken from a full round robin (zero repeated opponents) for as long as it lasts;
 * only when more rounds than a full round robin are requested do opponents repeat (teams are re-mixed each cycle).
 */
export function generateUngrouped(teamIds, roundsCount, { rng = Math.random } = {}) {
  if (!Number.isInteger(roundsCount) || roundsCount < 1 || roundsCount > 60) throw new Error('Rounds must be a whole number between 1 and 60.');
  if (teamIds.length < 2) throw new Error('At least 2 teams are required.');
  const out = [];
  while (out.length < roundsCount) out.push(...toMatches(roundRobin(shuffle(teamIds, rng)), {}).map((m) => m));
  const rounds = out.slice(0, roundsCount).map((matches, i) => ({
    round_number: i + 1,
    matches: matches.map((m, mi) => ({ ...m, match_code: m.match_code.replace(/^R\d+/, `R${i + 1}`) })),
  }));
  return { groups: [], rounds };
}

/** Facts for the preview + confirmation modal. */
export function summarize(schedule, teamCount) {
  const real = schedule.rounds.map((r) => r.matches.filter((m) => m.team_b));
  const byes = schedule.rounds.flatMap((r) => r.matches.filter((m) => !m.team_b).map((m) => ({ round: r.round_number, team: m.team_a })));
  const played = new Map();
  real.flat().forEach((m) => { played.set(m.team_a, (played.get(m.team_a) || 0) + 1); played.set(m.team_b, (played.get(m.team_b) || 0) + 1); });
  const counts = [...played.values()];
  const perGroup = (schedule.groups.length ? schedule.groups : [{ name: null, team_ids: [] }]).map((g) => {
    const rs = schedule.rounds.map((r) => r.matches.filter((m) => (m.group || null) === (g.name || null)));
    const rounds = rs.filter((x) => x.length).length;
    const matches = rs.flat().filter((m) => m.team_b).length;
    return {
      name: g.name, teams: g.team_ids.length || teamCount, rounds, matches,
      matchesPerRound: Math.max(0, ...rs.map((x) => x.filter((m) => m.team_b).length)),
      byesPerRound: Math.max(0, ...rs.map((x) => x.filter((m) => !m.team_b).length)),
    };
  });
  return {
    totalTeams: teamCount,
    totalGroups: schedule.groups.length,
    groupSizes: schedule.groups.map((g) => g.team_ids.length),
    totalRounds: schedule.rounds.length,
    totalMatches: real.flat().length,
    matchesPerRound: Math.max(0, ...real.map((x) => x.length)),
    matchesPerTeamMin: counts.length ? Math.min(...counts) : 0,
    matchesPerTeamMax: counts.length ? Math.max(...counts) : 0,
    byesPerRound: Math.max(0, ...schedule.rounds.map((r) => r.matches.filter((m) => !m.team_b).length)),
    totalByes: byes.length,
    byes,
    perGroup,
  };
}

/**
 * Independent checker (used before saving and by the tests).
 * options.fullRoundRobin: inside each group every pair must meet exactly once.
 * options.allowRepeats:   duplicate pairings are tolerated (ungrouped schedules longer than a full round robin).
 */
export function validateSchedule(schedule, teamIds, { fullRoundRobin = false, allowRepeats = false } = {}) {
  const errors = [], known = new Set(teamIds), codes = new Set(), pairs = new Map();
  const groupOf = new Map(); schedule.groups.forEach((g) => g.team_ids.forEach((t) => groupOf.set(t, g.name)));
  if (schedule.groups.length) {
    const assigned = schedule.groups.flatMap((g) => g.team_ids);
    if (new Set(assigned).size !== assigned.length) errors.push('A team is in more than one group.');
    if (assigned.length !== teamIds.length || !teamIds.every((t) => groupOf.has(t))) errors.push('Every team must be in exactly one group.');
  }
  for (const r of schedule.rounds) {
    const seen = new Set();
    for (const m of r.matches) {
      if (codes.has(m.match_code)) errors.push(`Duplicate match id ${m.match_code}.`); codes.add(m.match_code);
      if (!known.has(m.team_a) || (m.team_b && !known.has(m.team_b))) errors.push(`${m.match_code}: unknown team.`);
      if (m.team_b && m.team_a === m.team_b) errors.push(`${m.match_code}: a team cannot play itself.`);
      for (const t of [m.team_a, m.team_b].filter(Boolean)) {
        if (seen.has(t)) errors.push(`Round ${r.round_number}: a team appears more than once.`); seen.add(t);
      }
      if (m.group && (groupOf.get(m.team_a) !== m.group || (m.team_b && groupOf.get(m.team_b) !== m.group))) errors.push(`${m.match_code}: teams are not in group ${m.group}.`);
      if (m.team_b) { const k = pairKey(m.team_a, m.team_b); pairs.set(k, (pairs.get(k) || 0) + 1); }
    }
  }
  if (!allowRepeats) for (const [k, c] of pairs) if (c > 1) errors.push(`Pairing ${k} occurs ${c} times.`);
  if (fullRoundRobin) {
    const sets = schedule.groups.length ? schedule.groups.map((g) => g.team_ids) : [teamIds];
    for (const ids of sets) for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) if (pairs.get(pairKey(ids[i], ids[j])) !== 1) errors.push('A pair does not meet exactly once.');
  }
  return { ok: errors.length === 0, errors: [...new Set(errors)] };
}
