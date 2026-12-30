# The Other Life of a Kin

> Your Kin has a life when you're not looking. It names up to 16 people and pets closest to it, and now and then meets someone new,, from family and friends to exes and coworkers, and each gets a card. Every evening you've been chatting, a few of them change: a promotion, a breakup, a sick dog, a feud. The diary keeps score and the Kin remembers its own news. Use it for worldbuilding, richer small talk, gossip, drama and storylines. Edit anything, add people, or have your Kin bring news up.

## Basic usage

1. Open the app, pick a Kin and press the setup button. The Kin names up to 6 closest people at a time (press again for more, up to 16) from its backstory, memories and past chats, or invents some.
2. Just keep chatting. Every evening (20:17 your time), if you have exchanged enough messages (25 by default), 3 people from the circle get an update that lands in the diary.
3. Open the app any time to read the diary, edit people, or press **Share news** to have the Kin bring an entry up in chat.

## Features

- **Same header in every app.** Working Kin (listed A to Z, opens on the Kin you came from), My alias, a coloured status pill (green fine, purple working, amber waiting for you, red needs attention), and a **How to use** tab with the basics and tips for getting the most out of the app together with the others.
- **Aliases tab: which Kin knows you as whom.** A grid with one row per alias and one column per Kin. Tick the Kins that know an alias (All and None tick a whole row). A Kin is only told about, and only matches names to, the aliases ticked for her, so if several Bens exist and only one is ticked for Abella, "Ben" means that one. Every alias starts ticked for every Kin (and so does a Kin you add later) until you untick, so nothing changes by itself. The ticks sync with your aliases by Kin id, scrambled with your sync key like everything else.
- **A log of everything the app does** (bottom of Settings; tap the status pill at the top to jump there). Runs, questions and tells to your Kins (sizes only, never what was said), saves, problems and what it says to the sync server, newest at the bottom. A line about one Kin starts with her name: type a name in the filter box (top right of the log) to see only her lines. Anything touching something hidden or secret starts with a lock, is logged in full so you can find faults, and shows its names and text as dots while **Cover hidden info** is ticked (it ticks itself again each time the app opens; the filter and Copy use what is on screen, so a covered name can't be searched for). Options under the log: Problems only, how many lines to keep (500 by default), Copy, Clear log. Moving a Kin to her backup and putting her back are logged too.
- **Sync between your apps (optional)**: make a sync key in the app (or paste the one from another app) and your characters (aliases, and which Kins know each) and the people in your Kins' lives follow you between your Kin apps through the sync server, kin-sync.kinapps-sync.workers.dev. It is scrambled with your key before it leaves, so the server can't read it, and it keeps items 7 days. Set it for all Kins, or override one Kin. The server only counts, anonymously, how many people and Kins use these apps, how often, which app version, and whether a sync failed. Off until you make a key. Once a key is set it also syncs by itself in the background, and the server sees which app, Kin id and version is talking. Only names, relations and short descriptions of people go; your diary never does. If every copy of the key is lost it can't be recovered; make a new one. People also carry one label for who they are to her (Parent, Colleague...) from Intimacy Tracker; how she feels about them is never sent from this app.
- **Circle of 10**: each person or pet has a card with relationship, a line about them, and what's going on.
- **Diary**: dated entries, rotating through the circle so nobody is forgotten. The Kin is told its own news for the next day so it stays consistent.
- **Activity gate**: no chat, no updates, and no wasted runs. The message threshold is in Settings.
- **Edit everything**: names, relationships, pinned facts (updates keep to these), status, and diary entries. Add or delete people and entries.
- **Share news**: the Kin mentions a diary entry in chat.
- **my_people**: an action the Kin itself can use to remember who is in its life.
- **Copy and paste between your Kin apps**: one button copies every person in every Kin's circle, with all their details, plus your aliases. Paste in Random Events or Secrets, Secrets and they can use those people (Random Events offers them in suggestions and recaps; Secrets in its Who boxes). Paste here brings people in from the others. Diary entries are not copied.
- **Feeds Kins Go Places**: the circle's names are shared so that app can say who the Kin goes places with.

## How you might use it

Worldbuilding and continuity, a Kin with gossip to share, side plots (an ex who keeps turning up), or ammunition for conversations that feel less about only the two of you.

## Technical notes

Uses `kin:read` and `chat:read:2` (only to count messages for the activity gate). One run a day, plus whatever you press. Data: `circle/<kin>.json`, `diary/<kin>.json`, `state/<kin>.json`, `settings.json`, plus `shared/kin-people/<kin>.json` for Kins Go Places. See `dev/HANDOFF.md` for design details.

## Sending to Kindroid

`kin send .` uploads everything committed in a repo, every branch included, so don't send this repo directly. `dev/publish.mjs` copies only the files the app runs from (`kin.json`, `main.js`, `package.json`, `README.md`, `src/`, `screen/`) into a fresh one-commit repo and sends that. `dev/` and `test/` stay on GitHub only.

```
node dev/publish.mjs --dry-run        # list what would be sent
KIN_TOKEN=... node dev/publish.mjs    # send (needs kin.mjs in the repo root, /tmp/kincli, or KIN_CLI)
```
