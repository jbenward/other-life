import * as A from './lib/aliases.js';
import * as AT from './lib/aliastab.js';
import * as CH from './lib/chrome.js';
import * as T from './lib/transfer.js';
import * as SP from './lib/syncpanel.js';

(function () {
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const fmt = (iso, withTime) => { try { return new Date(iso).toLocaleString(undefined, withTime ? { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric', year: 'numeric' }); } catch { return ''; } };

  let kinId = '';
  let attached = []; // the Kins this app is attached to
  let circle = { people: [] };
  let diary = { entries: [] };
  let state = {};
  let settings = { threshold: 25, focus: 3 };
  let selectedId = '';
  let canSave = false;
  let busy = false;

  const P = { circle: () => `circle/${kinId}.json`, diary: () => `diary/${kinId}.json`, state: () => `state/${kinId}.json`, settings: 'settings.json' };
  let gatePill = ['wait', 'Loading…'];
  function setStatus(text, kind) {
    $('statusText').textContent = text || ''; $('statusDot').className = 'dot ' + (kind || ''); $('status').classList.toggle('hidden', !text);
    if (text) chrome.setStatus({ good: 'ok', busy: 'busy', warn: 'wait', bad: 'bad' }[kind] || 'ok', text);
    else chrome.setStatus(...gatePill);
  }
  let myAlias = '';
  const chrome = CH.mountChrome({
    host: $('chrome'), title: 'The Other Life of a Kin', tab: 'circle',
    tabs: [['circle', 'Circle'], ['aliases', 'Aliases'], ['settings', 'Settings'], ['how', 'How to use']],
    onLog: (t) => panel.logger.add(t),
    onKin: (id) => { kinId = id; selectedId = ''; drawAliasPick(); load(); },
    onAlias: async (id) => { myAlias = id; try { await Kin.writeJSON(CH.MY_ALIAS_FILE, { id }); setStatus('Saved. The daily check will know who you are chatting as.', 'good'); } catch { setStatus('Could not save.', 'bad'); } },
    onTab: (t) => { CH.showPane(t); if (t === 'settings') drawSync(); if (t === 'aliases') drawAliasGrid(); },
  });
  let aliases = [];
  function drawAliasPick() { myAlias = chrome.setAliases(aliases, myAlias, kinId); }
  async function loadAliasPick() {
    aliases = A.readAliasFile(await Kin.readJSON('aliases.json', null).catch(() => null));
    try { myAlias = (await Kin.readJSON(CH.MY_ALIAS_FILE, null))?.id || myAlias; } catch { /* keep */ }
    drawAliasPick();
    drawAliasGrid();
  }
  // The grid of aliases against Kins, shared by every Kin app: which Kin knows which alias.
  const aliasCtx = {
    get aliases() { return aliases; },
    get kins() { return attached; },
    toast: (m) => setStatus(m, 'warn'),
    rerender: () => drawAliasGrid(),
    save: async (list) => { aliases = list; await Kin.writeJSON('aliases.json', A.aliasFile(list)); drawAliasPick(); },
  };
  function drawAliasGrid() { $('aliasGrid').innerHTML = AT.aliasTabHtml({ aliases, kins: attached, kinId }); }
  $('aliasGrid').addEventListener('click', (e) => AT.aliasTabEvent(e, aliasCtx));
  $('aliasGrid').addEventListener('change', (e) => AT.aliasTabEvent(e, aliasCtx));
  $('howHost').innerHTML = CH.howToHtml({ app: 'other-life', name: 'The Other Life of a Kin',
    basics: [
      'Pick your Kin (Working Kin) and who you are chatting as (My alias) at the top. The Aliases tab says which Kins know which alias.',
      'On Circle, press Ask who is in their life. Your Kin lists the people closest to her: family, friends, exes, coworkers.',
      'Tap a person to see and edit them. Pinned facts keep the daily updates from drifting.',
      'Every evening the app asks about each person and writes a diary entry. It only checks if you have chatted enough since the last time (see Settings).',
      'Check now runs it straight away. Add entry lets you write your own diary line.',
    ],
    tips: [
      'Pin facts like "older sister, nurse in Denver, calls on Sundays" so she stays consistent.',
      'Use "Going on right now" to start a storyline: a feud, a move, a wedding.',
      'Use Share news to pass an entry to your Kin so she can bring it up.',
      'People and aliases flow to Random Events, Secrets, Relationships and Intimacy Tracker through Copy everything or sync.',
      'Keep the message threshold low if you chat rarely, high if you want fewer updates.',
    ] });

  function setBusy(b) { busy = b; ['checkNow', 'setup'].forEach((id) => { $(id).disabled = b || !kinId; }); }

  function renderGate() {
    const t = Number(settings.threshold);
    if (!circle.people.length) { $('gateText').textContent = 'No circle yet. Ask the Kin who is in their life to start.'; $('gateDot').className = 'dot warn'; gatePill = ['wait', 'No circle yet']; chrome.setStatus(...gatePill); return; }
    const last = state.last_check ? `Last check ${fmt(state.last_check, true)}` : 'No check yet';
    const gate = state.last_count != null ? ` · ${state.last_count} messages counted at the last look (needs ${t})` : ` · needs ${t} messages`;
    $('gateText').textContent = `${last}${gate} · next check this evening`;
    const enough = state.last_count == null || state.last_count >= t;
    $('gateDot').className = 'dot ' + (enough ? 'good' : 'warn');
    gatePill = enough ? ['ok', 'Checks every evening'] : ['wait', 'Waiting for more chat'];
    chrome.setStatus(...gatePill);
  }

  function closenessText(p) {
    const c = p.closeness || [];
    if (!c.length) return '';
    const now = c[c.length - 1].score; const prev = c.length > 1 ? c[c.length - 2].score : null;
    return `Closeness ${now}/10${prev != null && prev !== now ? (now > prev ? ' ↑' : ' ↓') : ''}`;
  }

  function renderRoster() {
    const box = $('roster'); box.textContent = '';
    $('circleLabel').textContent = `Circle · ${circle.people.length} ${circle.people.length === 1 ? 'person' : 'people'}`;
    $('setup').classList.toggle('hidden', circle.people.length >= 16);
    $('setup').textContent = circle.people.length ? `Ask for more people (${circle.people.length} of 16)` : 'Ask who is in their life';
    if (!circle.people.length) box.appendChild(el('div', 'empty', 'The Kin will name the people closest to them: family, friends, exes, coworkers, pets.'));
    circle.people.forEach((p) => {
      const card = el('div', 'card person' + (p.id === selectedId ? ' sel' : ''));
      const left = el('div'); left.appendChild(el('b', null, p.name)); left.appendChild(el('span', 'muted', p.relation || ''));
      if (T.personTag(p)) left.appendChild(el('div', 'muted small', T.personTag(p))); // from Intimacy Tracker: who they are to her, and how she feels if shared
      card.appendChild(left);
      if (p.issue && (p.issue_status === 'open' || p.issue_status === 'simmering')) card.appendChild(el('span', 'badge b-warn', p.issue_status));
      card.addEventListener('click', () => { selectedId = p.id; renderRoster(); renderDetail(); });
      box.appendChild(card);
    });
  }

  function renderDetail() {
    const p = circle.people.find((x) => x.id === selectedId);
    $('detail').classList.toggle('hidden', !p);
    if (!p) return;
    $('pName').value = p.name || ''; $('pRel').value = p.relation || ''; $('pBlurb').value = p.blurb || '';
    $('pCanon').value = p.canon || ''; $('pIssue').value = p.issue || ''; $('pStatus').value = p.issue_status || 'none';
    $('pClose').textContent = closenessText(p); $('pClose').classList.toggle('hidden', !closenessText(p));
    const box = $('entries'); box.textContent = '';
    const list = diary.entries.filter((e) => e.person_id === p.id);
    if (!list.length) box.appendChild(el('div', 'empty', 'No diary entries yet.'));
    list.forEach((e) => {
      const card = el('div', 'card entry');
      const head = el('div', 'row');
      head.appendChild(el('b', null, fmt(e.at) + (e.by === 'you' ? ' · added by you' : '')));
      const acts = el('span', 'row');
      const share = el('button', 'link', 'Share news'); share.addEventListener('click', () => shareNews(e.id));
      const edit = el('button', 'link', 'Edit'); const del = el('button', 'link danger', 'Delete');
      acts.append(share, edit, del); head.appendChild(acts);
      const text = el('div', null, e.text);
      card.append(head, text);
      edit.addEventListener('click', () => {
        const ta = document.createElement('textarea'); ta.rows = 3; ta.value = e.text;
        const save = el('button', 'primary', 'Save'); const cancel = el('button', null, 'Cancel');
        const row = el('div', 'row'); row.append(save, cancel);
        text.replaceWith(ta); card.appendChild(row);
        cancel.addEventListener('click', renderDetail);
        save.addEventListener('click', async () => { e.text = ta.value.trim() || e.text; await saveDiary('Entry saved.'); renderDetail(); });
      });
      let armed = 0;
      del.addEventListener('click', async () => {
        if (Date.now() - armed > 4000) { armed = Date.now(); del.textContent = 'Press again'; return; }
        diary.entries = diary.entries.filter((x) => x.id !== e.id); await saveDiary('Entry deleted.'); renderDetail();
      });
      box.appendChild(card);
    });
  }

  async function saveCircle(msg) {
    if (!canSave) return setStatus('Saved data could not be read, so nothing is saved.', 'bad');
    try { await Kin.writeJSON(P.circle(), circle); setStatus(msg, 'good'); } catch { setStatus('Could not save.', 'bad'); }
  }
  async function saveDiary(msg) {
    if (!canSave) return setStatus('Saved data could not be read, so nothing is saved.', 'bad');
    diary.entries.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    try { await Kin.writeJSON(P.diary(), diary); setStatus(msg, 'good'); } catch { setStatus('Could not save.', 'bad'); }
  }

  async function load() {
    if (!kinId) return;
    try {
      [circle, diary, state, settings] = await Promise.all([
        Kin.readJSON(P.circle(), { people: [] }), Kin.readJSON(P.diary(), { entries: [] }),
        Kin.readJSON(P.state(), {}), Kin.readJSON(P.settings, {}),
      ]);
      if (!Array.isArray(circle.people)) circle = { people: [] };
      if (!Array.isArray(diary.entries)) diary = { entries: [] };
      settings = { threshold: 25, focus: 3, ...settings };
      canSave = true;
    } catch { canSave = false; setStatus('Could not read saved data. Nothing will be saved until it can.', 'bad'); }
    if (!circle.people.some((p) => p.id === selectedId)) selectedId = (circle.people[0] || {}).id || '';
    $('threshold').value = settings.threshold; $('focus').value = settings.focus;
    renderGate(); renderRoster(); renderDetail(); setBusy(busy);
  }

  async function runAction(name, label, input) {
    if (busy) return;
    setBusy(true); setStatus(label, 'busy');
    const r = await Kin.action(name, { kin_id: kinId, ...(input || {}) });
    setBusy(false);
    setStatus(r.summary || (r.ok ? 'Done.' : 'That did not work.'), r.ok ? 'good' : 'bad');
    await load();
  }
  const shareNews = (entryId) => runAction('share_news', 'Passing the news to the Kin…', { entry_id: entryId });

  async function initKins(msg) {
    const list = (msg && Array.isArray(msg.kins)) ? msg.kins.filter((k) => k && k.id) : [];
    const sigOf = (l) => JSON.stringify(l.map((k) => [k.id, k.name]));
    // The host re-sends 'kins' on other events; ignore empty or unchanged lists so the choice is never lost.
    if (!list.length && initKins.sig) return;
    if (initKins.sig && sigOf(list) === initKins.sig) return;
    initKins.sig = sigOf(list);
    attached = CH.sortKins(list);
    const current = msg && typeof msg.current === 'string' ? msg.current : '';
    kinId = (attached.find((k) => k.id === kinId) || attached.find((k) => k.id === current) || attached[0] || {}).id || '';
    chrome.setKins(attached, kinId);
    loadAliasPick();
    if (!list.length) { $('gateText').textContent = 'No Kin is attached yet. Open this app’s settings → Kins to add one.'; return; }
    await load();
  }


  // ---------- Copy and paste between Kin apps ----------

  const ALIASES = 'aliases.json';
  async function txCopy() {
    if (!canSave && kinId) return txStatus('Saved data could not be read, so nothing was copied.', 'bad');
    const circles = {};
    for (const k of attached) {
      const c = await Kin.readJSON(`circle/${k.id}.json`, { people: [] }).catch(() => ({ people: [] }));
      circles[k.id] = { kinName: k.name, people: Array.isArray(c.people) ? c.people : [] };
    }
    const aliases = A.readAliasFile(await Kin.readJSON(ALIASES, null).catch(() => null));
    const text = T.buildTransfer({ from: 'other-life', aliases, circles });
    txStatus((await T.copyText(text)) ? 'Copied. Open another Kin app and press Paste.' : "Couldn't copy here. Try again.", 'good');
  }
  async function txPaste() {
    const text = await T.readClipboard();
    if (text === null) { $('pasteHint').textContent = `This device won't let the app read the clipboard directly. ${T.pasteHint()}: it imports as soon as it lands.`; $('pasteBox').classList.remove('hidden'); $('pasteTarget').focus(); return; }
    await txImport(text);
  }
  async function txImport(text) {
    const r = T.parseTransfer(text);
    if (!r.ok) return txStatus(r.error, 'bad');
    const ours = new Set(attached.map((k) => k.id));
    const skipped = Object.keys(r.circles).filter((id) => !ours.has(id)).length;
    let added = 0; let updated = 0;
    try {
      for (const k of attached) {
        const inc = r.circles[k.id];
        if (!inc || !inc.people.length) continue;
        const cur = await Kin.readJSON(`circle/${k.id}.json`, { people: [] });
        if (!Array.isArray(cur.people)) cur.people = [];
        const m = T.mergeCircles({ [k.id]: { people: cur.people } }, { [k.id]: inc });
        if (!(m.added || m.updated)) continue;
        added += m.added; updated += m.updated;
        cur.people = m.circles[k.id].people.map((p) => {
          const old = cur.people.find((x) => x.name.trim().toLowerCase() === p.name.trim().toLowerCase());
          return { ...(old || {}), ...p, id: (old && old.id) || p.id || newId(), source: (old && old.source) || p.source || 'you' };
        });
        await Kin.writeJSON(`circle/${k.id}.json`, cur);
        // so Kins Go Places can tag them right away
        Kin.writeJSON(`shared/kin-people/${k.id}.json`, { updated_at: new Date().toISOString(), people: cur.people.map((p) => ({ name: p.name, relation: p.relation })) }).catch(() => {});
      }
      const have = A.readAliasFile(await Kin.readJSON(ALIASES, null).catch(() => null));
      const merged = A.mergeAliases(have, r.aliases);
      const before = new Map(have.map((a) => [a.id, JSON.stringify(a)]));
      const changed = A.liveAliases(merged.aliases).filter((a) => before.get(a.id) !== JSON.stringify(a)).length;
      if (!A.sameAliases(have, merged.aliases)) await Kin.writeJSON(ALIASES, A.aliasFile(merged.aliases));
      await loadAliasPick();
      $('pasteBox').classList.add('hidden'); $('pasteTarget').value = '';
      txStatus(T.describeImport({ aliasCount: changed, added, updated, skippedKins: skipped }), 'good');
    } catch { txStatus('Could not save everything. Try again.', 'bad'); }
    await load();
  }
  function txStatus(text, kind) { $('txInfo').textContent = text; setStatus(text, kind); }

  $('txCopy').addEventListener('click', txCopy);
  $('txPaste').addEventListener('click', txPaste);
  T.listenForPaste(txImport);
  $('setup').addEventListener('click', () => runAction('setup_circle', 'Asking the Kin who is in their life… this can take a few seconds.'));
  $('checkNow').addEventListener('click', () => runAction('check_now', 'Asking what has changed…'));
  $('savePerson').addEventListener('click', async () => {
    const p = circle.people.find((x) => x.id === selectedId); if (!p) return;
    Object.assign(p, { name: $('pName').value.trim() || p.name, relation: $('pRel').value.trim(), blurb: $('pBlurb').value.trim(),
      canon: $('pCanon').value.trim(), issue: $('pIssue').value.trim(), issue_status: $('pStatus').value, updated_at: new Date().toISOString() });
    await saveCircle('Saved.'); renderRoster();
  });
  let delArmed = 0;
  $('delPerson').addEventListener('click', async () => {
    if (Date.now() - delArmed > 4000) { delArmed = Date.now(); $('delPerson').textContent = 'Press again to delete'; setTimeout(() => { $('delPerson').textContent = 'Delete person'; }, 4100); return; }
    circle.people = circle.people.filter((x) => x.id !== selectedId);
    diary.entries = diary.entries.filter((e) => e.person_id !== selectedId);
    selectedId = (circle.people[0] || {}).id || '';
    await saveCircle('Person deleted.'); await saveDiary('Person deleted.'); renderRoster(); renderDetail(); renderGate();
  });
  $('addPerson').addEventListener('click', async () => {
    if (!kinId) return;
    const p = { id: newId(), name: 'New person', relation: '', blurb: '', canon: '', issue: '', issue_status: 'none', closeness: [], source: 'you', added_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    circle.people.push(p); selectedId = p.id;
    await saveCircle('Added. Fill in their details and press Save.'); renderRoster(); renderDetail(); renderGate();
    $('pName').select();
  });
  $('addEntry').addEventListener('click', async () => {
    const text = $('newEntry').value.trim(); if (!text || !selectedId) return;
    diary.entries.push({ id: newId(), person_id: selectedId, at: new Date().toISOString(), text, by: 'you' });
    $('newEntry').value = ''; await saveDiary('Entry added.'); renderDetail();
  });
  // Settings save as soon as a box is changed (the number once you leave the box).
  const saveSettings = async () => {
    settings = { threshold: Math.max(0, Number($('threshold').value) || 0), focus: Math.min(10, Math.max(1, Number($('focus').value) || 3)) };
    try { await Kin.writeJSON(P.settings, settings); setStatus('Settings saved.', 'good'); } catch { setStatus('Could not save settings.', 'bad'); }
    renderGate();
  };
  $('threshold').addEventListener('change', saveSettings);
  $('focus').addEventListener('change', saveSettings);

  // Sync between apps (the sync server): the card, the sharing boxes, and applying what other apps sent.
  const panel = SP.makePanel({
  syncWhat: 'your characters (aliases), which of your Kins know each one, the people in your Kins\' lives, and who each person is to her (one label like Parent or Colleague)',
    onChange: (on) => { const b = $('txBox'), n = $('txSyncNote'); if (b) b.classList.toggle('hidden', !!on); if (n) n.classList.toggle('hidden', !on); },
    read: (f, fb) => Kin.readJSON(f, fb).catch(() => fb), write: (f, v) => Kin.writeJSON(f, v).catch(() => {}),
    kins: () => attached, kinId: () => kinId, toast: (t) => txStatus(t, 'good'),
    runAction: (n) => Kin.action(n, {}).catch(() => ({ ok: false })), importText: (t) => txImport(t),
    replacedBy: async (inc) => {
      const base = {};
      for (const k of attached) base[k.id] = { people: ((await Kin.readJSON(`circle/${k.id}.json`, { people: [] }).catch(() => ({ people: [] }))).people) || [] };
      return SP.replacedBy(base, inc);
    },
  });
  const drawSync = () => SP.drawPanel(panel, $('syncHost'));
  const startSync = async () => { await SP.loadPanel(panel); drawSync(); if (panel.key && (await SP.applyInbox(panel))) drawSync(); };

  setStatus('');
  Kin.onKins(initKins);
  Kin.kins().then(initKins).then(startSync);
})();
