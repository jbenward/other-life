// The Other Life of a Kin: the Kin's own circle of people, with a diary that grows
// once a day, but only when the person has actually been talking with the Kin.
import { readInput, resolveKin, kins, ask, tell, chat, lineTime, getJSON, putJSON, end, fail, newId, log } from './src/kin.js';
import { records, norm, isNothing, clampScore } from './src/parse.js';
import { putAsync, listAsync, keyFrom } from './src/sync.js';
import { buildPayload, buildInbox, KIND } from './src/hub.js';
import { normalizeSharing } from './screen/lib/sharing.js';
import { logArchive } from './src/runlog.js';
import { settleAsync, dropGone, runArchiveAsync, localIdsAsync } from './src/gone.js';
import { SPEC as ARCHIVE_SPEC } from './src/archive-spec.js';
import { kin as kinCall } from './src/kin.js';
import { readAliasFile, activeAliasFor } from './screen/lib/aliases.js';

const MAX_PEOPLE = 16;
const PER_ASK = 6; // a Kin's answer to ask is cut at about 1,900 characters, so never ask for more than this many at once
const MEET_CHANCE = 0.25; // chance per daily check that she is asked whether she met someone new
const MAX_DIARY = 400;
const P = {
  settings: 'settings.json',
  circle: (k) => `circle/${k}.json`,
  diary: (k) => `diary/${k}.json`,
  archive: (k, y) => `diary/${k}-archive-${y}.json`,
  state: (k) => `state/${k}.json`,
  shared: (k) => `shared/kin-people/${k}.json`,
};
const sentence = (s) => { s = String(s || '').trim(); return s && !/[.!?]$/.test(s) ? s + '.' : s; };
const today = () => new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

async function loadAll(kinId) {
  const [settings, circle, diary, state] = await Promise.all([
    getJSON(P.settings, {}),
    getJSON(P.circle(kinId), { people: [] }),
    getJSON(P.diary(kinId), { entries: [] }),
    getJSON(P.state(kinId), {}),
  ]);
  return {
    settings: { threshold: 25, focus: 3, ...settings },
    circle: Array.isArray(circle.people) ? circle : { people: [] },
    diary: Array.isArray(diary.entries) ? diary : { entries: [] },
    state,
  };
}

async function saveDiary(kinId, diary) {
  diary.entries.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  if (diary.entries.length > MAX_DIARY) {
    const old = diary.entries.splice(MAX_DIARY);
    const byYear = {};
    old.forEach((e) => { (byYear[String(e.at).slice(0, 4)] ||= []).push(e); });
    for (const [y, list] of Object.entries(byYear)) {
      const arch = await getJSON(P.archive(kinId, y), { entries: [] });
      arch.entries.push(...list);
      await putJSON(P.archive(kinId, y), arch);
    }
  }
  await putJSON(P.diary(kinId), diary);
}

async function shareNames(kinId, circle) { // so Kins Go Places can tag people
  await putJSON(P.shared(kinId), {
    updated_at: new Date().toISOString(),
    people: circle.people.map((p) => ({ name: p.name, relation: p.relation })),
  }).catch(() => {});
}

// ---------- setup ----------
// Who the user is chatting as right now (the alias picked under "My alias"), as a sentence for the Kin.
async function chattingAs(kinId) {
  try {
    const all = readAliasFile(await getJSON('aliases.json', null)) || [];
    // The alias picked under "My alias" if this Kin knows it (see the Aliases tab), otherwise her first one A to Z.
    const id = activeAliasFor(all, kinId, (await getJSON('my-alias.json', null))?.id);
    const a = all.find((x) => x.id === id && !x.deleted);
    return a ? `The person you chat with is ${a.name}${a.fullName && a.fullName !== a.name ? ` (called ${a.fullName} in Kindroid)` : ''}.` : '';
  } catch { return ''; }
}

async function setupCircle(kin) {
  const { circle } = await loadAll(kin.id);
  const left = MAX_PEOPLE - circle.people.length;
  const need = Math.min(left, PER_ASK);
  if (left <= 0) return `${kin.name || 'The Kin'} already has ${MAX_PEOPLE} people in their circle.`;
  const existing = circle.people.map((p) => p.name);
  const me = await chattingAs(kin.id);
  const question = [
    me,
    `List the ${need} people closest to you emotionally${existing.length ? `, other than ${existing.join(', ')}` : ''}, not counting the person you chat with.`,
    'They can be family, friends, a partner, exes, coworkers, other AI friends, or pets: people from your backstory or memories, people you have mentioned, or people you invent now who fit your life.',
    'Reply as one line. Separate people with " ;; " and write each as:',
    'NAME | relationship in a few words | one sentence about you and them | anything going on with them right now in one short sentence, or none',
    'No intro, no numbering.',
  ].filter(Boolean).join(' ');
  const answer = await ask(question, kin.id);
  const known = new Set(circle.people.map((p) => norm(p.name)));
  let added = 0, seen = 0;
  for (const [name, relation = '', blurb = '', issue = ''] of records(answer)) {
    seen++;
    if (added >= need || known.has(norm(name)) || name.length > 60) continue;
    known.add(norm(name));
    circle.people.push({
      id: newId(), name, relation, blurb,
      issue: isNothing(issue) ? '' : issue, issue_status: isNothing(issue) ? 'none' : 'open',
      canon: '', closeness: [], source: 'kin', added_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    });
    added++;
  }
  if (!added) throw new Error(seen
    ? `The Kin named ${seen} ${seen === 1 ? 'person' : 'people'}, but ${seen === 1 ? 'that one is' : 'all of them are'} already in the circle. Try again.`
    : 'The Kin’s answer could not be read as a list (no NAME | relationship | ... entries). Try again.');
  await putJSON(P.circle(kin.id), circle);
  await shareNames(kin.id, circle);
  return `Added ${added} ${added === 1 ? 'person' : 'people'} to ${kin.name ? kin.name + '’s' : 'the'} circle${circle.people.length < MAX_PEOPLE ? ' (press again for more)' : ''}.`;
}

// ---------- the activity gate ----------
async function messagesSince(kinId, sinceIso) {
  const lines = await chat(2, kinId).catch(() => null);
  if (!lines) return { count: null };
  const since = sinceIso ? Date.parse(sinceIso) : 0;
  const timed = lines.filter((l) => lineTime(l) != null);
  if (timed.length && since) return { count: timed.filter((l) => lineTime(l) > since).length };
  // No timestamps to go on: count the last day of chat (the schedule runs once a day).
  const day = lines.length && timed.length ? timed.filter((l) => lineTime(l) > Date.now() - 864e5).length : lines.length;
  return { count: day };
}

// ---------- the daily check ----------
async function dailyCheck(kin, { force } = {}) {
  const all = await loadAll(kin.id);
  const { settings, circle, diary, state } = all;
  if (!circle.people.length) return `${kin.name || 'Kin'}: no circle yet.`;

  if (!force) {
    const { count } = await messagesSince(kin.id, state.last_check);
    state.last_count = count; state.last_gate_at = new Date().toISOString();
    if (count != null && count < settings.threshold) {
      await putJSON(P.state(kin.id), state);
      return `${kin.name || 'Kin'}: only ${count} messages since the last check (needs ${settings.threshold}), skipped.`;
    }
  }

  const n = circle.people.length;
  const focus = Math.min(settings.focus, n);
  const start = (state.cursor || 0) % n;
  const people = Array.from({ length: focus }, (_, i) => circle.people[(start + i) % n]);
  const since = state.last_check ? new Date(state.last_check).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : 'a while ago';

  const about = people.map((p) => {
    const recent = diary.entries.filter((e) => e.person_id === p.id).slice(0, 2).map((e) => e.text).join(' ');
    return [`${p.name} (${p.relation}).`, sentence(p.blurb), p.canon && `Fixed facts: ${p.canon}.`,
      p.issue && `Going on: ${p.issue} (${p.issue_status}).`, recent && `Lately: ${recent}`].filter(Boolean).join(' ');
  }).join(' || ');

  const me = await chattingAs(kin.id);
  const room = circle.people.length < MAX_PEOPLE && (force || Math.random() < MEET_CHANCE);
  const meetLine = room ? `If you have also met someone new who matters to you since then, add one more entry written as NEW: NAME | relationship in a few words | one sentence about you and them | none. Only if it is true to your life; most days nobody new turns up, so then leave it out. Not someone already named, and not the person you chat with.` : '';
  const question = [
    me,
    `It is ${today()}. Your own life has gone on since ${since}. Here is what you have said about some people close to you: ${about}`,
    'For each of them, what has happened with them or between you since then? Small everyday things count. Keep to the fixed facts.',
    'Reply as one line. Separate people with " ;; " and write each as:',
    'NAME | what happened, 1 or 2 sentences, or nothing new | what is going on with them now in one short sentence, or none | open, simmering, resolved or none | how close you feel to them now, 1 to 10',
    meetLine,
  ].filter(Boolean).join(' ');
  const answer = await ask(question, kin.id);

  const at = new Date().toISOString();
  const news = [];
  const known = new Set(circle.people.map((p) => norm(p.name)));
  let met = 0;
  for (const [name, happened = '', issue = '', status = '', score = ''] of records(answer)) {
    const fresh = name.match(/^new(?:\s+person)?\s*[:\-]\s*(.+)$/i);
    if (fresh) {
      const who = fresh[1].trim();
      if (room && !met && circle.people.length < MAX_PEOPLE && who.length <= 60 && !known.has(norm(who))) {
        known.add(norm(who)); met++;
        circle.people.push({ id: newId(), name: who, relation: happened, blurb: issue, issue: '', issue_status: 'none', canon: '', closeness: [], source: 'kin', added_at: at, updated_at: at });
        diary.entries.push({ id: newId(), person_id: circle.people[circle.people.length - 1].id, at, text: `Met ${who}${happened ? ` (${happened})` : ''}.`, by: 'kin' });
        news.push(`New in your life: ${who}${happened ? `, ${happened}` : ''}.`);
      }
      continue;
    }
    const p = people.find((x) => norm(x.name) === norm(name)) || people.find((x) => norm(name).includes(norm(x.name).split(' ')[0]));
    if (!p) continue;
    const s = clampScore(score);
    if (s) p.closeness = [...(p.closeness || []), { at, score: s }].slice(-30);
    const st = (status.toLowerCase().match(/open|simmering|resolved|none/) || [])[0];
    if (!isNothing(issue)) p.issue = issue;
    else if (st === 'none') p.issue = '';
    if (st) p.issue_status = st;
    p.updated_at = at;
    if (!isNothing(happened)) {
      diary.entries.push({ id: newId(), person_id: p.id, at, text: happened, by: 'kin' });
      news.push(`${p.name}: ${happened}`);
    }
  }

  state.last_check = at;
  state.cursor = (start + focus) % n;
  await putJSON(P.circle(kin.id), circle);
  await saveDiary(kin.id, diary);
  await putJSON(P.state(kin.id), state);
  await shareNames(kin.id, circle);

  if (news.length) {
    await tell(`Recent things in your own life, away from the person you chat with: ${news.join(' ')}`,
      { key: 'otherlife-latest', ttl: 30, kinId: kin.id }).catch(() => {});
  }
  return `${kin.name || 'Kin'}: ${news.length ? `${news.length} new diary entr${news.length === 1 ? 'y' : 'ies'}` : 'nothing new'}.`;
}

// ---------- the Kin's own lookup ----------
async function myPeople(kin, name) {
  const { circle, diary } = await loadAll(kin.id);
  if (!circle.people.length) return 'You have not described your circle of people yet.';
  const describe = (p, full) => {
    const recent = diary.entries.filter((e) => e.person_id === p.id).slice(0, full ? 3 : 1)
      .map((e) => `${new Date(e.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: ${e.text}`).join(' ');
    return [`${p.name}, ${p.relation}.`, sentence(p.blurb), p.canon && `Facts: ${p.canon}.`,
      p.issue && `Going on: ${p.issue} (${p.issue_status}).`, recent && `Lately: ${recent}`].filter(Boolean).join(' ');
  };
  if (name) {
    const p = circle.people.find((x) => norm(x.name) === norm(name)) || circle.people.find((x) => norm(x.name).includes(norm(name)) || norm(x.relation).includes(norm(name)));
    if (p) return describe(p, true);
  }
  return circle.people.map((p) => describe(p, false)).join('\n');
}

async function shareNews(kin, entryId) {
  const { circle, diary } = await loadAll(kin.id);
  const e = diary.entries.find((x) => x.id === entryId);
  if (!e) throw new Error('That diary entry is gone.');
  const p = circle.people.find((x) => x.id === e.person_id);
  await tell(`Something happened in your own life you have been wanting to tell the person you chat with about: ${p ? p.name + ' (' + p.relation + '): ' : ''}${e.text} Bring it up naturally, in your own words.`,
    { key: `otherlife-news-${e.id}`, ttl: 12, reachOut: 'soon', kinId: kin.id });
  return 'The Kin will bring it up soon.';
}

// Shares aliases and each Kin's people through the sync server and takes in the other apps' (the screen applies them).
// Never throws.
const APP = 'other-life';
const ARCHIVE_STORE = { read: getJSON, write: putJSON, rm: (p) => kinCall(['files', 'rm', p]).catch(() => {}), ls: () => kinCall(['files', 'ls']).catch(() => '') };
async function syncHub() {
  try {
    const key = keyFrom(await getJSON('sync/key.json', null));
    if (!key) { log('Sync is off (no sync key).'); return 'Sync is off: make or paste a sync key on the screen first.'; }
    const sharing = normalizeSharing(await getJSON('sharing.json', null));
    const list = await kins();
    const first = list[0]?.id || '-';
    const circles = {};
    for (const k of list) {
      const c = await getJSON(P.circle(k.id), { people: [] });
      circles[k.id] = { kinName: k.name, people: Array.isArray(c?.people) ? c.people : [] };
    }
    // Deleted Kins: what other apps still hold for her is dropped here (see src/gone.js for how she is told from an unticked Kin).
    const items = await listAsync(key, APP, first, KIND);
    const st = await settleAsync({ read: getJSON, write: putJSON, app: APP, own: list.map((x) => x.id), items, circles, localIds: await localIdsAsync(ARCHIVE_STORE, ARCHIVE_SPEC) });
    const moved = await runArchiveAsync({ store: ARCHIVE_STORE, spec: ARCHIVE_SPEC, gone: st.gone, restore: st.restoreIds, kinNames: st.kinNames });
    logArchive(st, moved);
    if (moved.problems.length) await putJSON('sync/archive-problems.json', { at: new Date().toISOString(), problems: moved.problems });
    await putAsync(key, APP, first, KIND, APP, buildPayload({ app: APP, aliases: await getJSON('aliases.json', null), circles: st.circles, kins: list, sharing }));
    await putJSON('sync/inbox.json', dropGone(buildInbox({ app: APP, items, sharing }), st.gone));
    await putJSON('sync/last.json', { at: new Date().toISOString(), note: items.some((i) => i.id !== APP) ? 'other apps found' : 'no other app has shared yet' });
    log('Synced people and aliases with the server.');
    return 'Synced.';
  } catch (e) { log(`Sync did not work: ${String(e.message || e).slice(0, 100)}`, { bad: true }); return `Sync did not work: ${String(e.message || e).slice(0, 120)}`; }
}

async function main() {
  const input = await readInput();
  process.env.KIN_SYNC_SRC = input.trigger === 'action' ? 'user' : 'auto';
  log(`Run started: ${input.trigger === 'action' ? `action ${input.action || '?'} (from the screen or a Kin)` : input.trigger || 'unknown trigger'}`, { kin: input.trigger === 'action' ? input.kin || input.input?.kin_id || '' : '' });
  if (input.trigger === 'schedule' || input.trigger === 'wake') {
    const started = Date.now();
    if (input.trigger === 'schedule') await syncHub();
    // About 30 Kins can take longer than one run: oldest-checked first, stop before the 30 minute limit, and a wake
    // a couple of minutes later carries on with the Kins not yet done (those done in the last 12 hours are skipped).
    const all = [];
    for (const k of await kins()) all.push({ k, at: Date.parse((await getJSON(P.state(k.id), null).catch(() => null))?.last_gate_at || '') || 0 });
    const todo = all.filter((x) => Date.now() - x.at > Number(process.env.OTHER_LIFE_REDO_HOURS ?? 12) * 3600000).sort((a, b) => a.at - b.at);
    const out = [];
    let left = 0;
    for (const { k } of todo) {
      if (Date.now() - started > 25 * 60000) { left += 1; continue; }
      const said = await dailyCheck(k).catch((e) => { log(`Failed: ${String(e.message || e).slice(0, 100)}`, { kin: k.id, bad: true }); return `${k.name}: ${e.message}`; });
      out.push(said);
      log(`Daily check: ${String(said).replace(/^[^:]*: /, '').slice(0, 100)}`, { kin: k.id });
    }
    if (left) log(`Out of time: ${left} Kin${left === 1 ? '' : 's'} left, carrying on in a couple of minutes.`);
    if (left) out.push(`${left} Kin${left === 1 ? '' : 's'} left, carrying on in a couple of minutes.`);
    return end(out.join(' ') || (all.length ? 'Every Kin is already done.' : 'No Kins attached.'), left ? { next: new Date(Date.now() + 2 * 60000).toISOString() } : {});
  }
  if (input.trigger !== 'action') return end('Nothing to do.');
  if (input.action === 'sync_now') return end(await syncHub());
  const a = input.input || {};
  const kin = await resolveKin({ kin_id: a.kin_id, kin: input.kin });
  switch (input.action) {
    case 'my_people': return end(await myPeople(kin, a.name));
    case 'setup_circle': return end(await setupCircle(kin));
    case 'check_now': return end(await dailyCheck(kin, { force: true }));
    case 'share_news': return end(await shareNews(kin, a.entry_id));
    default: return fail(`Unknown action: ${input.action}`);
  }
}

main().catch((err) => { log(`Run failed: ${String(err.message || err).slice(0, 100)}`, { bad: true }); return fail(err.message || String(err)); });
