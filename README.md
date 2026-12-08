# The Other Life of a Kin

Your Kin's own circle: the 10 people (and pets) closest to it besides you, with a diary of what's going on with them.

- **Setup**: the Kin names its 10 closest people from its backstory, memories, past chats, or ones it invents on the spot. Each gets a card: relationship, a line about them, and anything going on.
- **Every evening (20:17 your time)**: if you and the Kin have exchanged at least 25 messages since the last check (changeable in Settings), the app asks the Kin what has changed with 3 of its people, rotating through the circle. Changes become dated diary entries, and the Kin is told its own news for the next day so it stays consistent.
- **Edit anything**: names, relationships, pinned facts (updates keep to these), what's going on and its status, diary entries. Add people or entries yourself; delete any of them.
- **Share news**: the Kin brings a diary entry up with you in chat.
- **my_people**: an action the Kin itself can use to remember who is in its life.

Uses `kin:read` and `chat:read:2` (only to count messages for the activity gate). One run a day, plus whatever you press.

Data: `circle/<kin>.json`, `diary/<kin>.json`, `state/<kin>.json`, `settings.json`. It also writes the circle's names to `shared/kin-people/<kin>.json` so Kins Go Places can tag who the Kin goes places with.
