# Changelog

## 0.8.0

- A circle can hold up to 16 people (was 10). People from the other apps via sync, Paste or typing in by hand were never capped; only the "ask who is in their life" button was.
- That button asks for at most 6 people per press (press again for more): a Kin's reply is cut at about 1,900 characters, which a long list could pass. Its error now says whether the answer had no readable list or only people already in the circle.
- While a circle has room, about one daily check in four also asks whether she has met someone new. If she has, the person is added with a diary entry and she is told as news.



## 0.7.1

- Log: "Cover hidden info" (and the filter and Problems only) now stay as you set them while the app redraws Settings. Before, any redraw ticked the cover box again. It still ticks itself when the app is opened.

## 0.7.0

- A log of everything the app does, in Settings: runs, asks and tells (sizes only), saves, problems and server calls, with a filter box (a Kin's name shows only her lines), Problems only, Copy, Clear log and a Keep N lines box (500 by default). Lines that touch something hidden start with a lock, carry full detail, and are covered by default (Cover hidden info). Kins moved to or back from the backup are logged. Replaces the old 50-line server log.

## 0.6.4

- Everything this app keeps about a cleared Kin (log, storylines, secrets, events, settings, her saved people) now moves out of the main files into a backup (archive/<id>.json), written and read back before anything is removed, so a run that stops half-way loses nothing. A Kin is cleared only after all four other apps have shared their Kin lists and she has been missing everywhere for a full day. When the same Kin id is attached again, the Sync settings offer "Put her back" or "Leave her out". Leaving her out keeps the backup untouched; nothing is ever deleted.

## 0.6.3

- Kins deleted from your account are cleared out of sync. Each app now shares which Kins it is attached to; a Kin that none of your apps lists, for a full day, counts as deleted. Her people leave the sync (kept in sync/forgotten.json, and brought back if she returns) and you are told once. A Kin only unticked in one app is never touched, and nothing is cleared if a Kin list failed to load or an app has not updated yet.

## 0.6.2

- Labels show under each person's name in the circle, next to the free-text Relationship you already have (which is not replaced).
- A label (relation, and feeling when shared) arriving on a person you already have is taken; nothing else about them changes.

## 0.6.1

- People can carry two short labels, sent as plain text by Intimacy Tracker: who they are to the Kin (relation) and, only when its private-details box is ticked, how she feels. This app keeps them with the person when syncing and pasting so they are not lost; it does not show them yet.

## 0.6.0

- Every app now looks and behaves the same at the top: the status pill is capped at 40 characters (longer text is cut with … and kept in the log), never pushes the Kin and alias pickers onto a second row on a wide screen, and on a narrow screen the pickers sit under the title and pill. Tapping the pill opens the server log at the bottom of Settings.
- New Server log card at the bottom of Settings: the last 10 lines of what this app said to the sync server (scroll for up to 50; older lines drop off).
- Tab underline is flat in every app; the page is wider on computers (same width in every app); a hidden tab can no longer show under another one.
- Settings save as you change them (no Save settings button). Sync and Copy/Paste live in Settings.
- "People & sync" is now part of Settings.

