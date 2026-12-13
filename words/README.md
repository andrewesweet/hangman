# Word list

`words.json` is the only source of categories, answers, hints and difficulty for every hangman page in this repository. Pages never hold their own lists: `tools/inline-words.py` copies this file into each page.

## Schema

```json
{"version": 1, "categories": [
  {"id": "animals", "name": "Animals", "words": [
    {"answer": "HEDGEHOG", "hint": "A spiky animal that curls into a ball", "difficulty": "easy"}
  ]}
]}
```

- `id` is one of `animals`, `mythology`, `plants`, `gemstones`, `birds`, `food-and-drink`, `geography`, `netflix-kids`, `henry-danger`, `minecraft`, `uk-number-ones`.
- `answer` is upper case, in British spelling. Spaces separate the words of a phrase. Digits and punctuation are shown to the player already filled in, so only A-Z are guessed. Outside `uk-number-ones`, an answer has 3-14 letters in total, which matches the word-length range the games offer.
- `hint` is one line and never contains the answer or an obvious stem of it. In `uk-number-ones` the answer is the single's title and the hint is exactly `Artist, YEAR`.
- `difficulty` is `easy`, `medium` or `hard`, graded for a child in England as described in the next section. The music list has its own rule.

## Difficulty

The game's word level picks which difficulties are in play: "Age 6+" plays easy entries, "Age 9+" plays easy and medium, and "Grown-up" plays all three. So a difficulty says who can play an entry:

- `easy` is a typical 6-year-old in Year 1 or 2. The child knows the thing and can sound out the answer with the phonics taught in Year 1 plus the Year 1 and 2 common exception words. The answer has at most 8 letters, the longest word in the Year 1 phonics screening check. The hint has at most 8 words in one clause, says what kind of thing the answer is, and gives concrete clues such as colour, size, sound or what it does. No hint word is over 7 letters, unless it is a capitalised name after the first word.
- `medium` is a typical 9-year-old in Year 4 or 5. The answer uses spellings up to the Year 3 and 4 statutory word list and has at most 10 letters, the longest word on that list. The hint has at most 12 words and no grown-up references such as anniversaries or pop history.
- `hard` is a stretch for a child, or an adult. It also takes every answer over 10 letters, however well known.

Grade an entry by the hardest of the three tests: length, spelling and knowledge. Each category except `uk-number-ones` needs at least 25 easy entries, so a child can play one category alone at Age 6+. With the game's pick rule, which avoids only the previous answer, a pool of 25 meets its first repeat at about the eighth round on average (simulated).

## The music list

`uk-number-ones` holds every UK number-one single from 1990 to 2009 as listed by the Official Charts Company ([All the Number 1 singles](https://www.officialcharts.com/chart-news/all-the-number-1-singles__7931/)), with titles as that list prints them. Artist names are in their usual form, so the list's "VERVE" becomes "The Verve" and its "FEDDE LE GRANDE" becomes "Fedde le Grand". Accents are dropped because answers are ASCII. Each title appears once; when a title reached number one more than once in that period, the hint gives the artist and year of the first time. Five titles are left out under the family-friendly rule: "Because I Got High", "Chocolate Salty Balls", "F**k It (I Don't Want You Back)", "F.U.R.B. (F U Right Back)" and "I Wanna Sex You Up". Difficulty follows the total weeks spent at number one: 3 or more weeks is easy, 2 weeks is medium and 1 week is hard.

## The Netflix list

`netflix-kids` holds titles, characters and places from the children's films and series that reached Netflix's UK weekly top 10 between December 2025 and December 2026 or sit on its UK children's pages, all rated U or PG in the UK. Titles rated 12 or above are left out, and so are PG titles that are scary or have mature themes. A title over 14 letters appears as its characters instead. When the answer is a character, the hint names the show, as in `{"answer": "CAKEY", "hint": "A cat who bakes treats in Gabby's Dollhouse"}`. Character names follow Netflix's own synopses where they give them. Netflix's catalogue changes, so check the list against the UK top 10 once a year.

## The Henry Danger list

`henry-danger` holds the characters, places, gadgets and catchphrases of Nickelodeon's *Henry Danger* (2014-2020) and its spin-offs *Danger Force* and *The Adventures of Kid Danger*, plus the superhero words the show uses, such as SIDEKICK, VILLAIN and FORCE FIELD. Names and facts follow Wikipedia's [Characters of Henry Danger and Danger Force](https://en.wikipedia.org/wiki/Characters_of_Henry_Danger_and_Danger_Force); anything that page could not confirm is left out. When the answer is a character, the hint names the show (*Henry Danger* or *Danger Force*), or names the character's hero or friend when the show's name would give the answer away, as for HENRY. The list serves both children: the easy entries are the names and words a 6-year-old fan knows, and the medium ones are for a 9-year-old.

## The Minecraft list

`minecraft` holds Minecraft's mobs, blocks, items, tools, biomes, structures, enchantments and game words, as named in the game, with British spellings such as ARMOUR. It leans to medium for a 9-year-old player. It includes only things in the released Java and Bedrock game up to the 2025 drops, such as the happy ghast and the Pale Garden.

## Adding a word

Add an object to the right category's `words` array, then run the check:

```sh
python3 tools/inline-words.py --check
```

The check prints each problem and exits non-zero if the file breaks the schema, uses an unknown id or difficulty, puts a character other than A-Z, a digit, punctuation or a single space in an answer, repeats an answer within a category, lets a hint give away its answer, or drops a category below its minimum count. The minimum is 180 words for each category and 400 for `uk-number-ones`. Outside `uk-number-ones` it also enforces the length and hint limits for easy and medium entries in [Difficulty](#difficulty) and the minimum of 25 easy entries. It cannot judge whether a child can sound out an answer or read a hint, so read each new easy entry as a 6-year-old would. When the file is valid, the check prints each category's count per difficulty.

## Putting the words into a page

A page holds the data in exactly one block:

```html
<!-- words:begin --><script id="hangman-words" type="application/json">...</script><!-- words:end -->
```

and reads it only with `JSON.parse(document.getElementById('hangman-words').textContent)`. The game, `play.html`, gets its block from `python3 tools/build.py`, which reuses the inliner's validation (see the [README](../README.md#building)). To refresh any other page after editing `words.json`, run:

```sh
python3 tools/inline-words.py path/to/page.html
```

The inliner validates `words.json` first. It refuses every page if any page has no marker pair or more than one, and in that case it writes nothing. `python3 tools/inline-words.py --selftest` runs its own tests.
