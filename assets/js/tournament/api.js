/* Data access layer for the Tournament module. Every database call of the Admin Panel goes through here.
 * Authorisation is enforced by PostgreSQL (RLS + guard triggers + SECURITY DEFINER functions); this file only
 * shapes requests and turns database errors into friendly messages. */
import { getClient } from './supabase.js';

/** Map a Supabase/PostgREST/Postgres error to a message an organiser can act on. */
export function friendly(err) {
  const m = String(err?.message || err || 'Unknown error');
  const c = err?.code;
  if (/Failed to fetch|NetworkError|network request failed|Load failed/i.test(m)) return 'Cannot reach Supabase. Check your internet connection and try again. Nothing was changed.';
  if (/JWT expired|invalid JWT/i.test(m)) return 'Your session expired. Please sign in again.';
  if (c === '42501' || /row-level security|permission denied/i.test(m)) {
    return /permission to publish/i.test(m) ? m : 'You do not have permission to do that.';
  }
  if (c === '23505') {
    if (/tournament_teams_name_uq/.test(m)) return 'A team with this name already exists in this category.';
    if (/tournament_categories_name_uq/.test(m)) return 'This tournament already has a category with that name.';
    if (/match_code/.test(m)) return 'Duplicate match identifier.';
    return /already|more than once|Duplicate pairings/i.test(m) ? m : 'That already exists.';
  }
  if (c === '23503') return /cannot be deleted|still has|already in/i.test(m) ? m : 'This item is used by other records (matches, qualification or results), so it cannot be removed.';
  if (c === '23514') return /tournament_matches_not_same_team/.test(m) ? 'A team cannot play against itself.'
    : /bye_shape/.test(m) ? 'A match needs two different teams.'
    : /check constraint/i.test(m) ? 'One of the values is not allowed. Please review the form.' : m;
  if (c === '22023' || c === 'P0001' || c === 'P0002') return m;
  return m.replace(/^.*?ERROR:\s*/, '');
}
const run = async (q) => {
  const { data, error, count } = await q;
  if (error) { const e = new Error(friendly(error)); e.code = error.code; e.raw = error; throw e; }
  return count != null ? { data, count } : data;
};
const db = async () => getClient();
const trim = (s) => String(s ?? '').trim();

/* ------------------------------------------------------------ tournaments ---- */
export async function listTournaments() {
  const c = await db();
  const [t, cats, teams, matches] = await Promise.all([
    run(c.from('tournaments').select('*').order('tournament_date', { ascending: false })),
    run(c.from('tournament_categories').select('id,tournament_id')),
    run(c.from('tournament_teams').select('id,category_id')),
    run(c.from('tournament_matches').select('id,category_id,status,stage')),
  ]);
  const catT = new Map(cats.map((x) => [x.id, x.tournament_id]));
  const agg = new Map(t.map((x) => [x.id, { categories: 0, teams: 0, matches: 0, completed: 0 }]));
  cats.forEach((x) => agg.get(x.tournament_id).categories++);
  teams.forEach((x) => { const a = agg.get(catT.get(x.category_id)); if (a) a.teams++; });
  matches.forEach((x) => { const a = agg.get(catT.get(x.category_id)); if (!a || x.status === 'bye') return; a.matches++; if (x.status === 'completed') a.completed++; });
  return t.map((x) => ({ ...x, ...agg.get(x.id) }));
}
export const getTournament = async (id) => run((await db()).from('tournaments').select('*').eq('id', id).single());

function cleanTournament(v) {
  const name = trim(v.name);
  if (name.length < 2) throw new Error('Tournament name must be at least 2 characters.');
  if (!v.tournament_date) throw new Error('Tournament date is required.');
  if (v.end_date && v.end_date < v.tournament_date) throw new Error('End date cannot be before the start date.');
  const pts = ['points_win', 'points_draw', 'points_loss'].map((k) => Number(v[k]));
  if (pts.some((n) => !Number.isInteger(n) || n < 0 || n > 20)) throw new Error('Points must be whole numbers between 0 and 20.');
  return {
    name, description: trim(v.description) || null, tournament_date: v.tournament_date, end_date: v.end_date || null,
    competition_info: trim(v.competition_info) || null, status: v.status || 'draft',
    points_win: pts[0], points_draw: pts[1], points_loss: pts[2], allow_draws: !!v.allow_draws,
  };
}
export async function createTournament(v, categoryNames = []) {
  const c = await db();
  const row = cleanTournament(v);
  const names = [...new Set(categoryNames.map(trim).filter(Boolean))];
  const t = await run(c.from('tournaments').insert(row).select().single());
  if (names.length) {
    try { await run(c.from('tournament_categories').insert(names.map((name, i) => ({ tournament_id: t.id, name, sort_order: i })))); }
    catch (e) { e.message = `Tournament created, but categories failed: ${e.message}`; throw e; }
  }
  return t;
}
export const updateTournament = async (id, v) => run((await db()).from('tournaments').update(cleanTournament(v)).eq('id', id).select().single());
export const setPublished = async (id, on) => run((await db()).from('tournaments').update({ is_published: !!on }).eq('id', id).select().single());
export const setStatus = async (id, status) => run((await db()).from('tournaments').update({ status }).eq('id', id).select().single());
export const archiveTournament = async (id) => run((await db()).from('tournaments').update({ status: 'archived', is_published: false }).eq('id', id).select().single());
export const deleteTournament = async (id) => { const r = await run((await db()).from('tournaments').delete().eq('id', id).select()); if (!r.length) throw new Error('Only a super admin can delete a tournament.'); };

/* -------------------------------------------------------------- categories ---- */
export const listCategories = async (tid) => run((await db()).from('tournament_categories').select('*').eq('tournament_id', tid).order('sort_order').order('created_at'));
function cleanCategory(v) {
  const name = trim(v.name); if (!name) throw new Error('Category name is required.');
  const mode = v.mode === 'automatic' ? 'automatic' : 'manual';
  const rounds = v.rounds_requested === '' || v.rounds_requested == null ? null : Number(v.rounds_requested);
  if (mode === 'automatic' && !v.use_groups && (!Number.isInteger(rounds) || rounds < 1 || rounds > 60)) throw new Error('Automatic mode without groups needs a number of rounds (1–60).');
  const eg = Number(v.even_group_count || 2);
  if (!Number.isInteger(eg) || eg < 1 || eg > 8) throw new Error('Even-team group count must be between 1 and 8.');
  return { name, mode, use_groups: mode === 'automatic' ? !!v.use_groups : false, even_group_count: eg, rounds_requested: rounds, allow_rematch: mode === 'manual' && !!v.allow_rematch };
}
export const createCategory = async (tid, v) => run((await db()).from('tournament_categories').insert({ tournament_id: tid, ...cleanCategory(v) }).select().single());
export const updateCategory = async (id, v) => run((await db()).from('tournament_categories').update(cleanCategory(v)).eq('id', id).select().single());
export const deleteCategory = async (id) => { const r = await run((await db()).from('tournament_categories').delete().eq('id', id).select()); if (!r.length) throw new Error('Could not delete the category.'); };
export const setQualificationsPublished = async (id, on) => run((await db()).from('tournament_categories').update({ qualifications_published: !!on }).eq('id', id).select().single());

/* ------------------------------------------------------------------- teams ---- */
export const listTeams = async (catId) => run((await db()).from('tournament_teams').select('*').eq('category_id', catId).order('name'));
export const listTeamsForCategories = async (ids) => (ids.length ? run((await db()).from('tournament_teams').select('*').in('category_id', ids).order('name')) : []);
function cleanTeam(v) {
  const name = trim(v.name); if (!name) throw new Error('Team name cannot be empty.');
  const logo = trim(v.logo_url);
  if (logo && !/^https:\/\//i.test(logo)) throw new Error('Team logo must be an https:// image link (or leave it empty).');
  return { name, logo_url: logo || null };
}
export const addTeam = async (catId, v) => run((await db()).from('tournament_teams').insert({ category_id: catId, ...cleanTeam(v) }).select().single());
export async function addTeams(catId, names) {
  const list = names.map(trim).filter(Boolean);
  const lower = list.map((n) => n.toLowerCase());
  if (new Set(lower).size !== lower.length) throw new Error('The list contains the same team name twice.');
  if (!list.length) throw new Error('Enter at least one team name.');
  return run((await db()).from('tournament_teams').insert(list.map((name) => ({ category_id: catId, name }))).select());
}
export const updateTeam = async (id, v) => run((await db()).from('tournament_teams').update(cleanTeam(v)).eq('id', id).select().single());
export const deleteTeam = async (id) => { const r = await run((await db()).from('tournament_teams').delete().eq('id', id).select()); if (!r.length) throw new Error('Could not delete the team.'); };

/* -------------------------------------------- groups, rounds, matches, marks ---- */
export async function loadStructure(catId) {
  const c = await db();
  const [groups, groupTeams, rounds, matches] = await Promise.all([
    run(c.from('tournament_groups').select('*').eq('category_id', catId).order('sort_order')),
    run(c.from('tournament_group_teams').select('*').eq('category_id', catId)),
    run(c.from('tournament_rounds').select('*').eq('category_id', catId).order('round_number')),
    run(c.from('tournament_matches').select('*').eq('category_id', catId).order('created_at')),
  ]);
  const ids = matches.map((m) => m.id);
  const scores = ids.length ? await run(c.from('tournament_match_scores').select('*').in('match_id', ids)) : [];
  const sc = new Map(scores.map((s) => [s.match_id, s]));
  return { groups, groupTeams, rounds, matches: matches.map((m) => ({ ...m, score: sc.get(m.id) || null })) };
}
export async function addGroup(catId, name, sort) { return run((await db()).from('tournament_groups').insert({ category_id: catId, name: trim(name), sort_order: sort }).select().single()); }
export async function deleteGroup(id) { return run((await db()).from('tournament_groups').delete().eq('id', id).select()); }
export async function setGroupTeams(catId, groupId, teamIds) {
  const c = await db();
  const cur = await run(c.from('tournament_group_teams').select('team_id').eq('group_id', groupId));
  const drop = cur.map((x) => x.team_id).filter((id) => !teamIds.includes(id));
  if (drop.length) await run(c.from('tournament_group_teams').delete().in('team_id', drop));
  if (teamIds.length) await run(c.from('tournament_group_teams').upsert(teamIds.map((team_id) => ({ team_id, group_id: groupId, category_id: catId })), { onConflict: 'team_id' }));
}
export async function ensureRounds(catId, count, existing) {
  const have = new Set(existing.map((r) => r.round_number)), add = [];
  for (let n = 1; n <= count; n++) if (!have.has(n)) add.push({ category_id: catId, stage: 'league', round_number: n, name: `Round ${n}` });
  if (add.length) await run((await db()).from('tournament_rounds').insert(add));
  return add.length;
}
export async function addRound(catId, stage, number) { return run((await db()).from('tournament_rounds').insert({ category_id: catId, stage, round_number: number, name: stage === 'league' ? `Round ${number}` : stage === 'semi_final' ? `Semi-final ${number}` : 'Final' }).select().single()); }
export async function deleteRound(id) { return run((await db()).from('tournament_rounds').delete().eq('id', id).select()); }

function cleanMatch(v) {
  if (!v.team_a_id) throw new Error('Choose Team A.');
  if (!v.team_b_id) throw new Error('Choose Team B (a match needs two teams).');
  if (v.team_a_id === v.team_b_id) throw new Error('A team cannot play against itself.');
  return {
    round_id: v.round_id, group_id: v.group_id || null, stage: v.stage || 'league', match_code: trim(v.match_code),
    team_a_id: v.team_a_id, team_b_id: v.team_b_id, scheduled_at: v.scheduled_at ? new Date(v.scheduled_at).toISOString() : null,
  };
}
export async function addMatch(catId, v) { return run((await db()).from('tournament_matches').insert({ category_id: catId, ...cleanMatch(v) }).select().single()); }
export async function addBye(catId, v) {
  if (!v.team_a_id) throw new Error('Choose the team that has the bye.');
  return run((await db()).from('tournament_matches').insert({ category_id: catId, round_id: v.round_id, group_id: v.group_id || null, stage: 'league', match_code: trim(v.match_code), team_a_id: v.team_a_id, team_b_id: null, status: 'bye' }).select().single());
}
export async function updateMatchPairing(id, v) { const r = cleanMatch(v); delete r.match_code; return run((await db()).from('tournament_matches').update(r).eq('id', id).select().single()); }
export async function deleteMatch(id) { const r = await run((await db()).from('tournament_matches').delete().eq('id', id).select()); if (!r.length) throw new Error('Could not delete the match.'); }
export async function rescheduleMatch(id, when) { return run((await db()).from('tournament_matches').update({ scheduled_at: when ? new Date(when).toISOString() : null }).eq('id', id).select().single()); }
export async function setMatchCancelled(id, cancelled) { return run((await db()).from('tournament_matches').update({ status: cancelled ? 'cancelled' : 'upcoming' }).eq('id', id).select().single()); }

export async function saveResult(matchId, a, b) {
  const x = Number(a), y = Number(b);
  if (a === '' || b === '' || a == null || b == null || Number.isNaN(x) || Number.isNaN(y)) throw new Error('Enter marks for both teams.');
  if (x < 0 || y < 0) throw new Error('Marks cannot be negative.');
  return run((await db()).rpc('tournament_save_result', { p_match_id: matchId, p_score_a: x, p_score_b: y }));
}
export const clearResult = async (matchId) => run((await db()).rpc('tournament_clear_result', { p_match_id: matchId }));

/* --------------------------------------------------------------- scheduling ---- */
export const applySchedule = async (catId, payload, finalize) => run((await db()).rpc('tournament_apply_schedule', { p_category_id: catId, p_payload: payload, p_finalize: !!finalize }));
export const finalizeSchedule = async (catId) => run((await db()).rpc('tournament_finalize_schedule', { p_category_id: catId }));
export const resetSchedule = async (catId) => run((await db()).rpc('tournament_reset_schedule', { p_category_id: catId, p_confirm: true }));

/* ---------------------------------------------------- standings (DB only!) ---- */
export const standings = async (catId) => run((await db()).rpc('tournament_standings', { p_category_id: catId }));

/* ------------------------------------------- qualification & final results ---- */
export const listQualifications = async (catId) => run((await db()).from('tournament_qualifications').select('*').eq('category_id', catId));
export async function saveQualification(catId, stage, teamIds) {
  const c = await db();
  const cur = await run(c.from('tournament_qualifications').select('*').eq('category_id', catId).eq('stage', stage));
  const have = new Set(cur.map((q) => q.team_id));
  const drop = cur.filter((q) => !teamIds.includes(q.team_id)).map((q) => q.id);
  const add = teamIds.filter((t) => !have.has(t));
  if (drop.length) await run(c.from('tournament_qualifications').delete().in('id', drop));
  if (add.length) await run(c.from('tournament_qualifications').insert(add.map((team_id, i) => ({ category_id: catId, stage, team_id, position: cur.length - drop.length + i + 1 }))));
}
export const getFinalResult = async (catId) => run((await db()).from('tournament_final_results').select('*').eq('category_id', catId).maybeSingle());
export async function saveFinalResult(catId, v) {
  if (v.champion_team_id && v.champion_team_id === v.runner_up_team_id) throw new Error('Champion and runner-up must be different teams.');
  return run((await db()).from('tournament_final_results').upsert({
    category_id: catId, champion_team_id: v.champion_team_id || null, runner_up_team_id: v.runner_up_team_id || null,
    final_match_id: v.final_match_id || null, notes: trim(v.notes) || null,
  }, { onConflict: 'category_id' }).select().single());
}
export const setFinalPublished = async (catId, on) => run((await db()).from('tournament_final_results').update({ is_published: !!on }).eq('category_id', catId).select().single());

/* --------------------------------------------------------------- audit log ---- */
export const listAudit = async (tid, limit = 100) => run((await db()).from('tournament_audit_logs').select('*').eq('tournament_id', tid).order('at', { ascending: false }).limit(limit));
