// Offline smoke test: runs main.js against test/fake-kin.mjs. Usage: node test/smoke.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'kin-smoke-'));
const base = { ...process.env, OTHER_LIFE_REDO_HOURS: '0', FAKE_ROOT: root, KIN_BIN: join(here, 'fake-kin.mjs') };
const lastCall = () => JSON.parse(readFileSync(join(root, 'calls.log'), 'utf8').trim().split('\n').pop());
const run = (input, chat = 30) => { execFileSync('node', [join(here, '..', 'main.js')], { input: JSON.stringify(input), env: { ...base, FAKE_CHAT: String(chat) } }); return lastCall(); };
const file = (p) => JSON.parse(readFileSync(join(root, 'files', p), 'utf8'));
let failures = 0;
const check = (name, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`); if (!ok) failures++; };

run({ trigger: 'action', action: 'setup_circle', input: { kin_id: 'kin_ava' } });
check('one ask adds at most 6 people', file('circle/kin_ava.json').people.length === 6);
run({ trigger: 'action', action: 'setup_circle', input: { kin_id: 'kin_ava' } });
check('asking again adds the rest', file('circle/kin_ava.json').people.length === 11);
let end = run({ trigger: 'schedule', cron: '17 20 * * *' }, 10);
check('gate skips a quiet day', /skipped/.test(end[1]));
end = run({ trigger: 'schedule', cron: '17 20 * * *' }, 40);
check('busy day writes diary entries', file('diary/kin_ava.json').entries.length === 2);
check('cursor rotates', file('state/kin_ava.json').cursor === 3);
check('names shared for Kins Go Places', file('shared/kin-people/kin_ava.json').people.length === 11);
end = run({ trigger: 'action', action: 'my_people', input: { name: 'Maya' }, kin: 'kin_ava' });
check('my_people finds Maya', end[1].startsWith('Maya'));
end = run({ trigger: 'action', action: 'sync_now', input: {} });
check('sync without a key says so and does not fail', end[0] === 'end' && end[1] !== '--failed' && /sync key/.test(end[1]));
const appLog = file('sync/log.json').lines;
check('the log names the Kin on her lines and never holds what she said', appLog.some((l) => l.kin === 'Ava' && /^Asked a question/.test(l.t)) && !JSON.stringify(appLog).includes('letter I never sent'));
check('the log has a general line for the run', appLog.some((l) => /^Run started/.test(l.t) && !l.kin));
process.exit(failures ? 1 : 0);
