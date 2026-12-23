# Field Research question audit

Ordinary Observation asks about the scene the player just watched. Type questions also use Pokémon knowledge, not hidden encounter metadata. The server constructs the question and keeps its accepted answer ID or count report private. Button position remains random. These rules apply to new rounds; rounds already underway keep their saved question and correct answer.

| Family | Player sees | Server scores |
| --- | --- | --- |
| Count Survey | Form sprites on counters, available during observation and answer time | Number of appearances by form. Unseen options stay at zero. |
| Totals, frequency, and matching counts | Sprites enter the scene; species and pair answers include sprites | One count per appearance; species-level questions combine forms. Equal-count pairs must both have appeared, so two zeroes cannot win. Extremes must be unique. Where several species meet a condition, only one is offered as a choice. |
| Named sightings, including Rare Trace's rarest-species prompt | The question names the Pokémon to remember | Whether it appeared. The roll can select a rare species as the subject, but the player is not asked to know its encounter weight. |
| Shiny, gender, unusual size, alternate form, and obscured | Sprite art, scale and obscuring effects, without labels or chips over Pokémon | The same spawn attributes shown in the scene. Shiny art prefers the correct form over a placeholder where assets permit. |
| First, last, immediately after, and twice in a row | The order sprites enter | Uses appearance timestamps. Near-simultaneous arrivals do not decide the answer. |
| Longest and shortest appearance | How long a sprite stays on screen | A different species must finish at least 500 ms away from the winning duration; visually tiny differences do not decide these questions. |
| Left, top, and which lane | The sprite entering the left, centre, right or top third; no guides or markers | Uses the same entry coordinates as playback, not the centre of the sprite's journey. Near-boundary positions do not decide the answer. |
| Movement | The sprite's actual travel direction | Direction, not speed or full-board crossing. |
| Type | Recognisable Pokémon forms without type labels. | Observed form types, counting both types on a dual-type appearance. |
| Together | Two species visibly overlap in time | The correct pair needs at least 400 ms of shared screen time. Distractors never overlap; tiny overlaps are neither used as the answer nor treated as a distractor. |
| Rustle or flash | A pulse centred on the Pokémon when it appears, without a text label | The event attached to that Pokémon, not an earlier event. |
| Kid Mode | Tappable Pokémon sprite tiles | Same appearance counts as standard Observation, with a single most-seen species. |

Retired from Observation: hidden rarity rankings, invisible wave boundaries, closest-to-camera guesses based on sprite scale, the ambiguous “never alone” and foreground cover prompts, and trivia about base stats, catch rates and evolutions. **Compare** remains the explicitly stat-based mode: targets are selected from the habitat, published form IDs are the ones compared, and distractors have strictly higher or lower values so ties cannot score. **Cry** checks the distinct species choices against the one cry and only rolls with audio enabled. **Snap** checks the target and its shared visibility window, with submission tolerance for latency. **360 Investigation** checks the same loop and collision simulation seen by the player. No rotation, item or progression changes are part of this audit.

## Gather bonus round

Gather has one equally weighted slot in the new field research rotation: seven modes with sound (1/7 each), six without Cry (1/6 each). The server builds the normal Observation reward pool once; the shared Gather board staggers those exact drops with eligible local Pokémon hazards, without another roll or new rewards. A 30-second ready window allows the game to load. Holding the basket starts a 15-second round, with pointer capture preventing accidental scroll; release, cancellation, hidden page, first Pokémon contact, or expiry ends it. The entire board remains visible with the normal timer, heart and collection count, and the standard result overlay. A bounded horizontal input transcript replays the same basket and falling-object collision logic on the server. Items collected before the end are retained, a positive item count is a normal win, and no bubble-claim or answer action can bypass the replay. Ordinary research variants and their scoring are unchanged.
