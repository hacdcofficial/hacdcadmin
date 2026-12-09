import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, splitSizes, roundRobin, generateGrouped, generateUngrouped, summarize, validateSchedule } from '../assets/js/tournament/scheduler.js';

const ids = (n) => Array.from({ length: n }, (_, i) => `T${i + 1}`);
const rng = (s = 1) => mulberry32(s);

test('group split rule: odd -> 1 group, even -> 2 equal groups', () => {
  assert.deepEqual(splitSizes(5), [5]);
  assert.deepEqual(splitSizes(6), [3, 3]);
  assert.deepEqual(splitSizes(8), [4, 4]);
  assert.deepEqual(splitSizes(10), [5, 5]);
  assert.deepEqual(splitSizes(12), [6, 6]);
});
test('group split rule is configurable (3 groups; never fewer than 2 teams/group; uneven sizes differ by <=1)', () => {
  assert.deepEqual(splitSizes(12, 3), [4, 4, 4]);
  assert.deepEqual(splitSizes(10, 4), [3, 3, 2, 2]);
  assert.deepEqual(splitSizes(4, 8), [2, 2]);
  assert.deepEqual(splitSizes(12, 1), [12]);
  assert.throws(() => splitSizes(1));
});

test('4-team round robin: 6 matches, 3 rounds, 2 per round, no byes', () => {
  const s = generateGrouped(ids(4), { evenGroups: 1, rng: rng() }); // one group of 4
  const m = summarize(s, 4);
  assert.equal(m.totalMatches, 6); assert.equal(m.totalRounds, 3); assert.equal(m.matchesPerRound, 2); assert.equal(m.totalByes, 0);
  assert.equal(m.matchesPerTeamMin, 3);
  assert.ok(validateSchedule(s, ids(4), { fullRoundRobin: true }).ok);
});
test('5-team round robin: 10 matches, 4 each, 5 scheduling rounds, 2 per round, 1 bye per round', () => {
  const s = generateGrouped(ids(5), { rng: rng() });
  const m = summarize(s, 5);
  assert.equal(m.totalGroups, 1);
  assert.equal(m.totalMatches, 10); assert.equal(m.matchesPerTeamMin, 4); assert.equal(m.matchesPerTeamMax, 4);
  assert.equal(m.totalRounds, 5); assert.equal(m.matchesPerRound, 2); assert.equal(m.byesPerRound, 1); assert.equal(m.totalByes, 5);
  assert.ok(validateSchedule(s, ids(5), { fullRoundRobin: true }).ok);
});
test('odd-team bye rotation: every team gets exactly one bye', () => {
  for (const n of [3, 5, 7, 9]) {
    const m = summarize(generateGrouped(ids(n), { rng: rng(n) }), n);
    const per = new Map(); m.byes.forEach((b) => per.set(b.team, (per.get(b.team) || 0) + 1));
    assert.equal(per.size, n); assert.ok([...per.values()].every((c) => c === 1));
  }
});
test('6-team: two groups of 3 (3 matches, 3 rounds, 1 bye per round each)', () => {
  const s = generateGrouped(ids(6), { rng: rng() }); const m = summarize(s, 6);
  assert.deepEqual(m.groupSizes, [3, 3]); assert.equal(m.totalMatches, 6);
  m.perGroup.forEach((g) => { assert.equal(g.matches, 3); assert.equal(g.rounds, 3); assert.equal(g.byesPerRound, 1); });
  assert.ok(validateSchedule(s, ids(6), { fullRoundRobin: true }).ok);
});
test('8-team two groups: 4+4, 3 rounds, 6 matches per group (12 total)', () => {
  const s = generateGrouped(ids(8), { rng: rng() }); const m = summarize(s, 8);
  assert.deepEqual(m.groupSizes, [4, 4]); assert.equal(m.totalRounds, 3); assert.equal(m.totalMatches, 12);
  m.perGroup.forEach((g) => { assert.equal(g.matches, 6); assert.equal(g.rounds, 3); assert.equal(g.matchesPerRound, 2); });
  assert.ok(validateSchedule(s, ids(8), { fullRoundRobin: true }).ok);
});
test('10-team two groups: 5+5, 10 matches and 5 rounds per group', () => {
  const s = generateGrouped(ids(10), { rng: rng() }); const m = summarize(s, 10);
  assert.deepEqual(m.groupSizes, [5, 5]); assert.equal(m.totalRounds, 5); assert.equal(m.totalMatches, 20);
  m.perGroup.forEach((g) => { assert.equal(g.matches, 10); assert.equal(g.byesPerRound, 1); });
  assert.ok(validateSchedule(s, ids(10), { fullRoundRobin: true }).ok);
});
test('12 teams with 3 groups (configurable rule) is valid', () => {
  const s = generateGrouped(ids(12), { evenGroups: 3, rng: rng() });
  assert.deepEqual(s.groups.map((g) => g.team_ids.length), [4, 4, 4]);
  assert.ok(validateSchedule(s, ids(12), { fullRoundRobin: true }).ok);
});
test('property: every size 2..30, many seeds -> no duplicate opponents, no self match, no team twice per round, unique ids', () => {
  for (let n = 2; n <= 30; n++) for (let seed = 1; seed <= 12; seed++) {
    const s = generateGrouped(ids(n), { evenGroups: 1 + (seed % 3), rng: rng(seed) });
    const v = validateSchedule(s, ids(n), { fullRoundRobin: true });
    assert.ok(v.ok, `n=${n} seed=${seed}: ${v.errors}`);
  }
});
test('ungrouped: no groups, requested rounds respected, no repeat opponents within a round robin length', () => {
  for (const [n, r] of [[6, 3], [6, 5], [7, 7], [8, 4], [5, 5]]) {
    const s = generateUngrouped(ids(n), r, { rng: rng(n * r) });
    assert.equal(s.groups.length, 0); assert.equal(s.rounds.length, r);
    assert.ok(validateSchedule(s, ids(n)).ok, `n=${n} r=${r}`);
  }
});
test('ungrouped odd team count: exactly one bye per round', () => {
  const m = summarize(generateUngrouped(ids(7), 6, { rng: rng(3) }), 7);
  assert.equal(m.totalByes, 6); assert.equal(m.byesPerRound, 1);
});
test('ungrouped: more rounds than a full round robin -> repeats only, never same team twice in a round', () => {
  const s = generateUngrouped(ids(4), 7, { rng: rng(9) });
  assert.equal(s.rounds.length, 7);
  const v = validateSchedule(s, ids(4), { allowRepeats: true }); assert.ok(v.ok, v.errors.join());
  assert.equal(validateSchedule(s, ids(4)).ok, false); // repeats are detected when not allowed
});
test('ungrouped: invalid round numbers rejected', () => {
  assert.throws(() => generateUngrouped(ids(6), 0)); assert.throws(() => generateUngrouped(ids(6), 2.5)); assert.throws(() => generateUngrouped(ids(1), 3));
});
test('match ids are unique, deterministic with a seed, and random without', () => {
  const a = generateGrouped(ids(8), { rng: rng(5) }), b = generateGrouped(ids(8), { rng: rng(5) }), c = generateGrouped(ids(8), { rng: rng(6) });
  assert.deepEqual(a, b); assert.notDeepEqual(a, c);
  const codes = a.rounds.flatMap((r) => r.matches.map((m) => m.match_code)); assert.equal(new Set(codes).size, codes.length);
});
test('validator catches corrupted schedules', () => {
  const s = generateGrouped(ids(4), { evenGroups: 1, rng: rng() });
  const bad = structuredClone(s); bad.rounds[0].matches[0].team_b = bad.rounds[0].matches[0].team_a;
  assert.equal(validateSchedule(bad, ids(4)).ok, false);
  const dup = structuredClone(s); dup.rounds[1].matches[0] = { ...dup.rounds[0].matches[0], match_code: 'X' };
  assert.equal(validateSchedule(dup, ids(4)).ok, false);
});
test('manual-mode regression: roundRobin of 2 teams = one match', () => {
  assert.deepEqual(roundRobin(['a', 'b']), [{ pairs: [['a', 'b']], bye: null }]);
});
