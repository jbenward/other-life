# Handoff: The Other Life of a Kin

A Kindroid App (program) for Ben Ward's Kins. Read this whole file before changing anything.

## Status (Dec 8, 2026)

- **Sent to Kindroid 2026-12-08** (Kindroid was reachable from the cloud, Path A) and Allowed by Ben. Offline tests pass. Manifest schema keywords (`maxLength`, `enum`, etc.) are accepted by `kin send`.
- **Fixed 2026-12-08:** the screen's Kin picker reset to nothing when the host re-sent the `kins` message; `initKins` now ignores empty or unchanged lists. Fixed in all three sister apps.
- **Still open:** the numbered questions below that need a real run (no runs recorded yet when this was written).
- **First job:** send it in, then confirm the open questions below against real behavior.
- **GitHub:** `jbenward/other-life` (public), branch `main`.
- **Kindroid program name:** `other-life`.
- **Sister apps:** `jbenward/secrets-secrets` and `jbenward/kins-go-places`. They share `src/kin.js`, `src/parse.js` (Places only), `screen/bridge.js`, `screen/style.css` and the test kit, so if you fix one of those, fix it in all.
- **Platform reference:** https://downloads.kinusercontent.com/workshop/GUIDE.md. Read it before changing anything.
- **Original design:** the user's Claude Doc "Kindroid App Proposals", https://claude.ai/artifact/Y7RgatdWSTV5ToSpQAguLZ.

## Rules

- **The key:** never write `KIN_TOKEN` (starts `kk_`) to any file, commit or log. Ask the user for it and set it only in the environment.
- **Program name:** always `KIN_PROGRAM=other-life`. **Never use `random-events`.** That is the user's separate, existing app, and sending to it replaces its code.
- **Order of work:** commit, push to GitHub `main`, then `kin send .`.
- **Allow step:** the app reads the Kin and its chat, so each new version waits for the user to press Allow. That is in Kindroid → Apps → "Waiting for you".
- **Cost:** keep the daily schedule daily. Every run costs the user credits, so don't add frequent timers.

## Step 0: can you reach Kindroid?

```sh
curl -fsSO https://downloads.kinusercontent.com/workshop/kin.mjs && node kin.mjs programs
```

`kin.mjs` is the CLI; don't commit it.

- **If it lists programs: use Path A.**
- **If the download fails, or `kin` says it could not reach the platform: use Path B.** Tell the user, and that they'll need to send it from their PC.

### Path A: real Kindroid

1. **Rehearse locally:** pipe a trigger into `node main.js` with `KIN_MOCK=/tmp/try.jsonl`. Add `KIN_MOCK_ASK="…"` to stand in for the Kin. You need a `kin` executable on PATH, or set `KIN_BIN`, which `src/kin.js` honors; point it at a wrapper that runs `node kin.mjs "$@"`. Inspect `/tmp/try.jsonl`.
2. **Send it:** `export KIN_TOKEN=... KIN_PROGRAM=other-life`, then `kin send .`. Expect `pending`; ask the user to press Allow.
3. **Run it for real.** Have the user open the screen and press "Ask who is in their life", then "Check now". Then run `kin runs other-life`. The 20:17 schedule will also fire on its own.
4. **Settle the open questions** below, fix what's wrong, and repeat.

### Path B: offline

- **Logic:** `node test/smoke.mjs` runs `main.js` against `test/fake-kin.mjs`. All checks should print `ok`.
- **Chat volume:** `FAKE_CHAT=<n>` sets how many chat lines the fake returns, to test the gate.
- **Screen:** run `python3 -m http.server 8765` from the repo root and open `/test/host.html`. Messages are in `LOG`. Use Playwright for screenshots.
- **Limits:** the fake proves the logic, not the platform. Say so when you report.

## What the app does

The Kin names the 10 people (or pets, or other Kins) closest to it besides the user. Each becomes a card: relationship, blurb, what's going on, pinned facts and a closeness trend.

Every evening, if enough messages passed between the user and the Kin, the app asks about 3 of them in rotation and logs what changed as dated diary entries. It then tells the Kin its own news for the next 30 hours, so the Kin stays consistent.

Everything is editable. The user can add people and entries, or delete them. "Share news" has the Kin bring an entry up in chat. The Kin can look its circle up itself with `my_people`.

## Files

| File | Role |
| --- | --- |
| `kin.json` | Manifest. Schedule `17 20 * * *` (tz user); actions `my_people` (by kin), `setup_circle`, `check_now`, `share_news` (by user); grants `kin:read`, `chat:read:2`. |
| `main.js` | Entry: `setupCircle`, `dailyCheck` (with the activity gate), `myPeople`, `shareNews`. |
| `src/kin.js` | Wrapper around `kin`. Shared. |
| `src/parse.js` | Parses the Kin's compact answers: records split by `;;`, fields by `|`. |
| `screen/` | Roster plus detail editor, diary, gate status, settings (threshold, people per check). |
| `test/` | Offline kit. |

## How the daily check works

1. **Schedule fires.** The app checks every Kin from `kin kins`.
2. **Gate.** It counts `kin chat --days 2` lines after `state.last_check`, using timestamps if the lines have them. Otherwise it counts the whole window. If the count is below `settings.threshold` (default 25), it saves `last_count` and skips.
3. **Rotation.** It takes `settings.focus` people (default 3), starting at `state.cursor`.
4. **Ask.** One `kin ask` sends each person's relation, blurb, pinned facts, current issue and last 2 diary lines. It asks for `NAME | what happened | issue now | open/simmering/resolved/none | closeness 1-10 ;; …`.
5. **Update and tell.** It updates cards, appends diary entries, advances the cursor, and writes `shared/kin-people/<kin>.json`. Then it runs `kin tell --key otherlife-latest --ttl 30` with the news.

## Data (program files)

- **`circle/<kin>.json`:** `{ people: [{ id, name, relation, blurb, canon, issue, issue_status, closeness: [{at, score}], source: "kin|you", added_at, updated_at }] }`
- **`diary/<kin>.json`:** `{ entries: [{ id, person_id, at, text, by: "kin|you" }] }`. Newest first, capped at 400; older entries move to `diary/<kin>-archive-<year>.json`.
- **`state/<kin>.json`:** `{ last_check, cursor, last_count, last_gate_at }`
- **`settings.json`:** `{ threshold, focus }`. This is global, not per Kin.
- **`shared/kin-people/<kin>.json`:** names and relations, read by Kins Go Places.

## Open questions: confirm on the first real run

1. **`kin files put`:** stdin, or a path argument? See `putJSON`. Also, does `get` print to stdout?
2. **`kin chat --days N` output:** what is the JSON shape, and do lines carry a timestamp field? `lineTime()` tries `at`, `time`, `ts`, `timestamp`, `created_at` and `date`. The gate is only accurate with timestamps, so fix `lineTime` to the real field.
3. **`chat:read:2`:** is it enough? Two days was chosen to cover one day since the last check.
4. **`kin kins --json` shape**, and whether `--kin <id>` works on `ask`, `tell` and `chat` as written.
5. **Kin-used actions:** does a `my_people` call arrive with the top-level `kin` field? Kin id resolution is `input.kin_id`, else top-level `kin`, else the first Kin.
6. **Schema keywords:** are `maxLength` and the others accepted?
7. **Answer quality:** does the Kin reliably follow the `;;` and `|` format within the ~1,900-character answer limit for 10 people? If not, ask for fewer fields or split setup into two asks of 5.

## Ideas not built yet

- **Storyline threads:** each issue could keep its own history beyond status, and closeness could be shown as a small chart.
- **New people:** the circle is fixed at 10 unless the user adds someone. The check could occasionally ask whether anyone new matters.
- **Journal entries:** a "Journal" button for important people, drafting entries the way Secrets, Secrets does.

## Copy and paste (2026-12-27)

`screen/lib/aliases.js` and `screen/lib/transfer.js` are the same files as in Random Events and Secrets, Secrets (keep them identical). The screen's Copy builds one headed, delimited block with every attached Kin's circle (all person fields) and `aliases.json`; Paste merges people by name (newer `updated_at` wins) into `circle/<kin>.json` for attached Kins, rewrites `shared/kin-people/<kin>.json` for Kins Go Places, and merges aliases into `aliases.json`. Diary entries are not included. Unverified on the platform: clipboard reads from a screen button press; the fallback is a paste box that imports on paste.
