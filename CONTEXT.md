# Hangman

An offline hangman word game published as a single self-contained HTML page: one engine that owns the rules, and three selectable looks that draw it.

## Language

**Engine**:
The shared core of the game (`src/engine.js`). It owns the words, the rules, settings, stats, storage and the keyboards, and never draws anything itself.
_Avoid_: core, model

**Skin**:
One of the three selectable looks ("Pen & paper", "Piggy Paradise", "Arcade run"). A skin draws the scene, plays the sounds and carries its own copy; it keeps no rules, settings or stats. The settings screen and the README call a skin a look.
_Avoid_: theme, template, scene

**Category**:
A named group of guessable words with a stable id (for example flowers, gemstones, birds). Settings choose which categories are in play, and at least one must stay on.
_Avoid_: topic, pack

**Entry**:
One guessable word taken from the shared word schema: an answer, an optional hint, a difficulty and the category it belongs to.
_Avoid_: word, question

**Difficulty**:
Who can play an entry: easy is a 6-year-old (Year 1/2), medium a 9-year-old (Year 4/5) and hard a stretch or an adult. `words/README.md` gives the rules for each.

**Word level**:
The setting that says who is playing: "Age 6+", "Age 9+" or "Grown-up". Each level plays its difficulty and every easier one, and picking a level presets the word lengths and lives.
_Avoid_: difficulty setting, mode

**Answer**:
The word or phrase a round is built on. Only A–Z letters are guessable; every other character shows from the start.
_Avoid_: solution

**Hint**:
Optional clue text carried by an entry. Revealing one flags the round, which costs the flawless bonus.

**Lives**:
How many wrong guesses a round allows, set in settings between 4 and 10. The round is lost when misses reach lives.
_Avoid_: health, attempts

**Hit**:
A guessed letter that appears in the answer.

**Miss**:
A guessed letter that does not appear in the answer. Every miss advances the skin's scene and counts against lives.

**Flawless**:
A round won with no misses and no hint used. It earns a score bonus that grows with the current win combo.
_Avoid_: perfect

**Streak**:
Consecutive wins in free play, tracked with its best value. Daily wins have their own daily streak; a lost daily puzzle leaves the free-play streak intact.

**Daily puzzle**:
The one deterministic word for the date, drawn from the word level's entries in the chosen categories. It ignores word length and phrases, so it is the same for everyone with the same level and categories, and it can be won once per day.
_Avoid_: challenge of the day

**Badge**:
An award a skin gives out for game facts such as wins, streaks or categories played. Each skin keeps its own badge album and names its own badges.
