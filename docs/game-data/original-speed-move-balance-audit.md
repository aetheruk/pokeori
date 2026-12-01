# Original Speed TM balance and unlock audit

This audit covers all 120 original Speed TMs individually. It compares damage multipliers to existing Power, Tech, and Speed moves with similar effects, reviews multi-hit damage by its expected total, and checks each Research source against the move’s type, rank, and the source Pokémon’s BST.

## Method

- Move damage uses the shared 50 BP baseline. A 1.0× move is about 50 BP before stance, stats, type, accuracy, and other battle modifiers.
- For the new 2–3 hit moves, the average is 2.5 hits. Their unchanged 0.4× per-hit value averages 1.0× total (50 BP); Double Slap and Fury Attack each range from 0.6× to 1.5× total, averaging 1.05×.
- Damage bonuses for recoil, drains, status chances, stat changes, and conditional triggers were checked against existing moves with those effects. The table records the comparator and the decision for every move.
- Each TM has one Research reward row. Sources are selected independently, so a Pokémon can unlock several suitable TMs; the current 120 rewards use 95 researcher forms. No Legendary or Mythical Pokémon is used for a level 1 or 2 source.
- TM compatibility is separate from Research unlocks. Each list adds same-type Speed-TM learners, a matching effect analogue where available, and compatible same-type forms across evolution families.

## Move-by-move review

| Move ID | Final power | Comparator | Review decision | One Research source | Compatible forms |
| --- | --- | --- | --- | --- | ---: |
| quickstep-jab | 1.1× (~55 BP) | Flame Charge 1.1×, Trailblaze 1× | Raised to 1.1× to match direct Speed-boosting attacks | Trumbeak (732), BST 355 — Research 1 | 104 |
| whirring-pounce | 1.2× (~60 BP) | Headbutt 1.2×, Rolling Kick 1.2×, Bite 1.2× | Set to 1.2× to match other attacks with a flinch chance | Furfrou (676-dandy), BST 472 — Research 2 | 165 |
| skittering-combo | 0.42× per hit; ~1.05× average total | Double Slap 0.6–1.5×, Fury Attack 0.6–1.5× | Retained 0.42× per hit; the 2.5-hit average is 1.05× total | Vigoroth (288), BST 440 — Research 2 | 162 |
| fleet-foot-feint | 1.25× (~62.5 BP) | Electro Ball 1×, Gyro Ball 1× | Retained at 1.25× after review against its effect and Research rank | Oinkologne (916), BST 489 — Research 3 | 95 |
| ribbon-rush | 1.4× (~70 BP) | Flip Turn 1.2×, U-turn 1.4×, Volt Switch 1.4× | Retained at 1.4× after review against its effect and Research rank | Ambipom (424), BST 482 — Research 4 | 114 |
| windup-whirl | 0× (status only) | Setup utility; zero immediate damage is intentional, and the next attack gets a 25% boost. | Retained as a status-only move with no direct damage | Delcatty (301), BST 400 — Research 1 | 265 |
| cinder-skate | 1.1× (~55 BP) | Flame Charge 1.1×, Trailblaze 1× | Raised to 1.1× to match direct Speed-boosting attacks | Larvesta (636), BST 360 — Research 1 | 113 |
| flare-dart | 1.2× (~60 BP) | Ember 1.1×, Flame Wheel 1.2× | Adjusted from 1.15× to 1.2× after comparing the effect and damage band | Camerupt (323), BST 460 — Research 2 | 119 |
| sparkcoal-flurry | 1.1× (~55 BP) | Ember 1.1×, Flame Wheel 1.2× | Adjusted from 0.38× after its effect changed from multi-hit; it is now a single-hit move | Ponyta (77), BST 410 — Research 2 | 119 |
| blazebreaker-dash | 1.4× (~70 BP) | No close legacy TM match; the 1.5× bonus only triggers after the user takes damage, so base damage stays below the unconditional heavy-attack band. | Retained at 1.4× after review against its effect and Research rank | Simisear (514), BST 498 — Research 3 | 116 |
| hearthrush | 2× (~100 BP) | Wild Charge 1.8×, Brave Bird 2.4× | Raised to 2× because its 1/8 recoil cost is lower than the recoil on existing heavy attacks | Flareon (136), BST 525 — Research 5 | 141 |
| flashforge-kick | 1.2× (~60 BP) | Power-Up Punch 0.8× | Retained at 1.2× after review against its effect and Research rank | Simisear (514), BST 498 — Research 3 | 116 |
| banked-embers | 0× (status only) | Setup utility; zero immediate damage is intentional, and the next attack cannot miss. | Retained as a status-only move with no direct damage | Fletchinder (662), BST 382 — Research 1 | 113 |
| ripple-skip | 1.1× (~55 BP) | Assurance 1.2×, Brine 1.3× | Adjusted from 0.8× to 1.1× after comparing the effect and damage band | Palpitoad (536), BST 384 — Research 1 | 100 |
| undertow-flick | 1.2× (~60 BP) | Energy Ball 1.8×, Bug Buzz 1.8× | Adjusted from 1.05× to 1.2× after comparing the effect and damage band | Tatsugiri (10258), BST 475 — Research 2 | 103 |
| sprayline-barrage | 0.4× per hit; ~1× average total | Double Slap 0.6–1.5×, Fury Attack 0.6–1.5× | Retained 0.4× per hit; the 2.5-hit average is 1× total | Lumineon (457), BST 460 — Research 2 | 102 |
| current-cutter | 1.25× (~62.5 BP) | Electro Ball 1×, Gyro Ball 1× | Retained at 1.25× after review against its effect and Research rank | Golduck (55), BST 500 — Research 3 | 104 |
| breakwater-sprint | 1.4× (~70 BP) | Flip Turn 1.2×, U-turn 1.4×, Volt Switch 1.4× | Retained at 1.4× after review against its effect and Research rank | Politoed (186), BST 500 — Research 4 | 123 |
| tideline-recovery | 1.2× (~60 BP) | Mega Drain 0.8×, Horn Leech 1.5× | Adjusted from 1.05× to 1.2× after comparing the effect and damage band | Clawitzer (693), BST 500 — Research 3 | 99 |
| voltskip | 1.1× (~55 BP) | Flame Charge 1.1×, Trailblaze 1× | Raised to 1.1× to match direct Speed-boosting attacks | Alolan Graveler (10110), BST 390 — Research 1 | 93 |
| arc-snap | 1.2× (~60 BP) | Nuzzle 0.4×, Body Slam 1.7×, Thunderbolt 1.8× | Adjusted from 1.05× to 1.2× after comparing the effect and damage band | Magneton (82), BST 465 — Research 2 | 98 |
| coilflash-rattle | 1× (~50 BP) | Nuzzle 0.4×, Body Slam 1.7×, Thunderbolt 1.8× | Adjusted from 0.4× after its effect changed from multi-hit; it is now a single-hit move | Emolga (587), BST 428 — Research 2 | 99 |
| switchback-spark | 1.4× (~70 BP) | Flip Turn 1.2×, U-turn 1.4×, Volt Switch 1.4× | Adjusted from 1.3× to 1.4× after comparing the effect and damage band | Ampharos (181), BST 510 — Research 3 | 124 |
| thunderclap-lunge | 1.5× (~75 BP) | Nuzzle 0.4×, Body Slam 1.7×, Thunderbolt 1.8× | Retained at 1.5× after review against its effect and Research rank | Zebstrika (523), BST 497 — Research 4 | 99 |
| livewire-rhythm | 0× (status only) | Setup utility; zero immediate damage is intentional. | Retained as a status-only move with no direct damage | Pachirisu (417), BST 405 — Research 1 | 93 |
| leafskip | 1.05× (~52.5 BP) | Venoshock 1.3× | Adjusted from 0.8× to 1.05× after comparing the effect and damage band | Swadloon (541), BST 380 — Research 1 | 97 |
| briar-flick | 1.2× (~60 BP) | Crush Claw 1.5×, Fire Lash 1.6×, Liquidation 1.7× | Adjusted from 1.05× to 1.2× after comparing the effect and damage band | Whimsicott (547), BST 480 — Research 2 | 94 |
| tendril-tap-dance | 1.1× (~55 BP) | Confusion 1×, Water Pulse 1.2×, Psybeam 1.3× | Adjusted from 0.38× after its effect changed from multi-hit; it is now a single-hit move | Eldegoss (830), BST 460 — Research 2 | 83 |
| sunfleck-swerve | 1.2× (~60 BP) | Stored Power 0.4× | Retained at 1.2× after review against its effect and Research rank | Leafeon (470), BST 525 — Research 3 | 93 |
| thorntrail-dash | 1.4× (~70 BP) | Flip Turn 1.2×, U-turn 1.4×, Volt Switch 1.4× | Retained at 1.4× after review against its effect and Research rank | Leavanny (542), BST 500 — Research 4 | 88 |
| pollen-pulse | 1.2× (~60 BP) | Mega Drain 0.8×, Horn Leech 1.5× | Adjusted from 1.05× to 1.2× after comparing the effect and damage band | Ferrothorn (598), BST 489 — Research 3 | 103 |
| snowheel | 1.1× (~55 BP) | Crush Claw 1.5×, Fire Lash 1.6×, Liquidation 1.7× | Adjusted from 0.8× to 1.1× after comparing the effect and damage band | Vanillish (583), BST 395 — Research 1 | 53 |
| frostline-cut | 1.2× (~60 BP) | No existing TM applies the same frostbite chance; damage sits in the 1.2–1.5× status-bearing attack band. | Adjusted from 1.1× to 1.2× after comparing the effect and damage band | Noice Eiscue (10185), BST 470 — Research 2 | 50 |
| hailpin-swarm | 0.4× per hit; ~1× average total | Double Slap 0.6–1.5×, Fury Attack 0.6–1.5× | Retained 0.4× per hit; the 2.5-hit average is 1× total | Sealeo (364), BST 410 — Research 2 | 99 |
| glacier-skate | 1.25× (~62.5 BP) | Electro Ball 1×, Gyro Ball 1× | Retained at 1.25× after review against its effect and Research rank | Glaceon (471), BST 525 — Research 3 | 51 |
| whiteout-ricochet | 1.5× (~75 BP) | No existing TM applies the same frostbite chance; damage sits in the 1.2–1.5× status-bearing attack band. | Adjusted from 1.45× to 1.5× after comparing the effect and damage band | Glaceon (471), BST 525 — Research 4 | 53 |
| snowmelt-siphon | 1.2× (~60 BP) | Mega Drain 0.8×, Horn Leech 1.5× | Adjusted from 1.05× to 1.2× after comparing the effect and damage band | Weavile (461), BST 510 — Research 3 | 55 |
| stillwinter-focus | 0× (status only) | Clear Smog 1×, Freezy Frost 1.8×, Haze 0×. Utility effect; zero damage for Haze is the baseline, while damaging reset moves were compared against Clear Smog and Freezy Frost. | Retained as a status-only move with no direct damage | Vanillish (583), BST 395 — Research 1 | 163 |
| heel-turn-strike | 1.1× (~55 BP) | Chilling Water 1×, Snarl 1.1×, Lunge 1.6× | Adjusted from 0.85× to 1.1× after comparing the effect and damage band | Combusken (256), BST 405 — Research 1 | 92 |
| crossstep-blow | 1.2× (~60 BP) | Headbutt 1.2×, Rolling Kick 1.2×, Bite 1.2× | Set to 1.2× to match other attacks with a flinch chance | Sawk (539), BST 465 — Research 2 | 144 |
| rapid-reprisal | 1.2× (~60 BP) | No close legacy TM match; the 1.5× bonus only triggers after the user takes damage, so base damage stays below the unconditional heavy-attack band. | Retained at 1.2× after review against its effect and Research rank | Flamigo (973), BST 500 — Research 3 | 89 |
| sash-breaker | 1.4× (~70 BP) | Crush Claw 1.5×, Fire Lash 1.6×, Liquidation 1.7× | Retained at 1.4× after review against its effect and Research rank | Flamigo (973), BST 500 — Research 4 | 89 |
| ringstep-combination | 0.4× per hit; ~1× average total | Double Slap 0.6–1.5×, Fury Attack 0.6–1.5× | Retained 0.4× per hit; the 2.5-hit average is 1× total | Hitmonlee (106), BST 455 — Research 2 | 103 |
| corner-cut-palm | 1.4× (~70 BP) | Crush Claw 1.5×, Fire Lash 1.6×, Liquidation 1.7× | Adjusted from 1.25× to 1.4× after comparing the effect and damage band | Flamigo (973), BST 500 — Research 3 | 94 |
| breath-before-impact | 0× (status only) | Setup utility; zero immediate damage is intentional. | Retained as a status-only move with no direct damage | Hakamo-o (783), BST 420 — Research 1 | 93 |
| venom-skip | 1× (~50 BP) | Poison Sting 0.3×, Swift Poison 0.2×, Venoshock 1.3× | Adjusted from 0.8× to 1× after comparing the effect and damage band | Nidorina (30), BST 365 — Research 1 | 81 |
| needle-drift | 1.1× (~55 BP) | Poison Sting 0.3×, Swift Poison 0.2×, Venoshock 1.3× | Adjusted from 1.05× to 1.1× after comparing the effect and damage band | Amoonguss (591), BST 464 — Research 2 | 86 |
| toxin-tick-tock | 1× (~50 BP) | Poison Sting 0.3×, Swift Poison 0.2×, Venoshock 1.3× | Adjusted from 0.4× after its effect changed from multi-hit; it is now a single-hit move | Amoonguss (591), BST 464 — Research 2 | 83 |
| caustic-cutback | 1.2× (~60 BP) | Venoshock 1.3× | Retained at 1.2× after review against its effect and Research rank | Sneasler (903), BST 510 — Research 3 | 143 |
| spiteful-sidestep | 1.4× (~70 BP) | Venoshock 1.3× | Retained at 1.4× after review against its effect and Research rank | Dragalge (691), BST 494 — Research 4 | 143 |
| alkaloid-ambush | 1.5× (~75 BP) | Slash 1.4×, Aqua Cutter 1.4×, Attack Order 1.8× | Adjusted from 1.3× to 1.5× after comparing the effect and damage band | Dragalge (691), BST 494 — Research 3 | 111 |
| venomous-vigil | 0× (status only) | Purify 0×. Support utility; zero immediate damage is intentional. | Retained as a status-only move with no direct damage | Haunter (93), BST 405 — Research 1 | 67 |
| dust-devil-dart | 1× (~50 BP) | Mud Bomb 1.3×, Muddy Water 1.8× | Adjusted from 0.8× to 1× after comparing the effect and damage band | Graveler (75), BST 390 — Research 1 | 66 |
| scree-skipper | 1.1× (~55 BP) | Mud Bomb 1.3×, Muddy Water 1.8× | Adjusted from 1.05× to 1.1× after comparing the effect and damage band | Dugtrio (51), BST 425 — Research 2 | 59 |
| sandspur-scramble | 1× (~50 BP) | Punishment 1×. Punishment is the nearest analogue: damage rises when the target has boosted stats. | Adjusted from 0.4× after its effect changed from multi-hit; it is now a single-hit move | Dugtrio (51), BST 425 — Research 2 | 61 |
| faultline-feint | 1.4× (~70 BP) | Assurance 1.2×, Brine 1.3× | Adjusted from 1.25× to 1.4× after comparing the effect and damage band | Gliscor (472), BST 510 — Research 3 | 59 |
| grit-runner | 1.4× (~70 BP) | Punishment 1×. Punishment is the nearest analogue: damage rises when the target has boosted stats. | Retained at 1.4× after review against its effect and Research rank | Hippowdon (450), BST 525 — Research 4 | 62 |
| shifting-scree | 1.2× (~60 BP) | Power-Up Punch 0.8× | Retained at 1.2× after review against its effect and Research rank | Hippowdon (450), BST 525 — Research 3 | 60 |
| quiet-before-quake | 0× (status only) | Setup utility; zero immediate damage is intentional. | Retained as a status-only move with no direct damage | Gabite (444), BST 410 — Research 1 | 61 |
| updraft-flick | 1.1× (~55 BP) | Flame Charge 1.1×, Trailblaze 1× | Raised to 1.1× to match direct Speed-boosting attacks | Fletchinder (662), BST 382 — Research 1 | 227 |
| tailwind-tap | 1.2× (~60 BP) | Headbutt 1.2×, Rolling Kick 1.2×, Bite 1.2× | Set to 1.2× to match other attacks with a flinch chance | Skarmory (227), BST 465 — Research 2 | 230 |
| featherline-flurry | 0.4× per hit; ~1× average total | Double Slap 0.6–1.5×, Fury Attack 0.6–1.5× | Retained 0.4× per hit; the 2.5-hit average is 1× total | Minior (774), BST 440 — Research 2 | 165 |
| crosswind-cutover | 1.4× (~70 BP) | Flip Turn 1.2×, U-turn 1.4×, Volt Switch 1.4× | Adjusted from 1.3× to 1.4× after comparing the effect and damage band | Flamigo (973), BST 500 — Research 3 | 79 |
| cloudbreak-dive | 1.6× (~80 BP) | Aerial Ace 1.2×, False Surrender 1.6× | Adjusted from 1.55× to 1.6× after comparing the effect and damage band | Green Core Minior (10139), BST 500 — Research 5 | 77 |
| featherweight-focus | 0× (status only) | Agility 0×, Tailwind 0×. Setup utility; zero immediate damage is intentional. | Retained as a status-only move with no direct damage | Togetic (176), BST 405 — Research 1 | 227 |
| galehook | 1.25× (~62.5 BP) | Pursuit 0.8×. Pursuit is the nearest analogue: it gains damage when the target switches. | Retained at 1.25× after review against its effect and Research rank | Red Core Minior (10136), BST 500 — Research 3 | 78 |
| mindskip | 1.1× (~55 BP) | Confusion 1×, Water Pulse 1.2×, Psybeam 1.3× | Adjusted from 0.8× to 1.1× after comparing the effect and damage band | Wobbuffet (202), BST 405 — Research 1 | 212 |
| thought-thread | 1.2× (~60 BP) | Snarl 1.1×, Mist Ball 1.9× | Adjusted from 1.05× to 1.2× after comparing the effect and damage band | Grumpig (326), BST 470 — Research 2 | 156 |
| afterimage-orbit | 1.25× (~62.5 BP) | Electro Ball 1×, Gyro Ball 1× | Retained at 1.25× after review against its effect and Research rank | Gardevoir (282), BST 518 — Research 3 | 158 |
| lucid-lunge | 1.4× (~70 BP) | Stored Power 0.4× | Retained at 1.4× after review against its effect and Research rank | Orbeetle (826), BST 505 — Research 4 | 233 |
| synapse-skipper | 1.2× (~60 BP) | Mega Drain 0.8×, Horn Leech 1.5× | Adjusted from 1.05× to 1.2× after comparing the effect and damage band | Espeon (196), BST 525 — Research 3 | 285 |
| still-mind-surge | 0× (status only) | Snarl 1.1×, Mist Ball 1.9× | Retained as a status-only move with no direct damage | Galarian Ponyta (10162), BST 410 — Research 1 | 155 |
| wingcase-wink | 1.2× (~60 BP) | No close legacy TM match; the 1.5× bonus only triggers after the user takes damage, so base damage stays below the unconditional heavy-attack band. | Adjusted from 0.8× to 1.2× after comparing the effect and damage band | Illumise (314), BST 430 — Research 1 | 79 |
| silkline-sting | 1.05× (~52.5 BP) | Poison Sting 0.3×, Swift Poison 0.2×, Venoshock 1.3× | Retained at 1.05× after review against its effect and Research rank | Forretress (205), BST 465 — Research 2 | 95 |
| chitin-chatter | 0.4× per hit; ~1× average total | Double Slap 0.6–1.5×, Fury Attack 0.6–1.5× | Retained 0.4× per hit; the 2.5-hit average is 1× total | Wormadam (413), BST 424 — Research 2 | 75 |
| nectar-nudge | 1.1× (~55 BP) | Mega Drain 0.8×, Horn Leech 1.5× | Retained at 1.1× after review against its effect and Research rank | Scolipede (545), BST 485 — Research 3 | 142 |
| molt-and-move | 1.35× (~67.5 BP) | Slash 1.4×, Aqua Cutter 1.4×, Attack Order 1.8× | Retained at 1.35× after review against its effect and Research rank | Escavalier (589), BST 495 — Research 3 | 97 |
| needlewing-surge | 2× (~100 BP) | Wild Charge 1.8×, Brave Bird 2.4× | Raised to 2× because its 1/8 recoil cost is lower than the recoil on existing heavy attacks | Slither Wing (988), BST 570 — Research 5 | 83 |
| pupal-poise | 0× (status only) | Iron Defense 0×. Setup utility; zero immediate damage is intentional. | Retained as a status-only move with no direct damage | Trash Wormadam (10005), BST 424 — Research 1 | 164 |
| pebble-skip | 1.1× (~55 BP) | Chip Away 1.4×, Sacred Sword 1.8×, Darkest Lariat 1.7× | Adjusted from 0.8× to 1.1× after comparing the effect and damage band | Omanyte (138), BST 355 — Research 1 | 147 |
| shard-swerve | 1.05× (~52.5 BP) | Assurance 1.2×, Brine 1.3× | Retained at 1.05× after review against its effect and Research rank | Minior (774), BST 440 — Research 2 | 147 |
| gravel-gallop | 0.4× per hit; ~1× average total | Double Slap 0.6–1.5×, Fury Attack 0.6–1.5× | Retained 0.4× per hit; the 2.5-hit average is 1× total | Minior (774), BST 440 — Research 2 | 147 |
| strata-switch | 1.4× (~70 BP) | Assurance 1.2×, Brine 1.3× | Adjusted from 1.25× to 1.4× after comparing the effect and damage band | Red Core Minior (10136), BST 500 — Research 3 | 147 |
| basalt-breakdance | 1.45× (~72.5 BP) | Venoshock 1.3× | Retained at 1.45× after review against its effect and Research rank | Indigo Core Minior (10141), BST 500 — Research 4 | 147 |
| quartz-quickdraw | 1.5× (~75 BP) | Slash 1.4×, Aqua Cutter 1.4×, Attack Order 1.8× | Adjusted from 1.2× to 1.5× after comparing the effect and damage band | Carbink (703), BST 500 — Research 3 | 147 |
| stone-skip-stance | 0× (status only) | Setup utility; zero immediate damage is intentional, and the next attack gets a 25% boost. | Retained as a status-only move with no direct damage | Boldore (525), BST 390 — Research 1 | 147 |
| phantom-prance | 1.1× (~55 BP) | Sleep attacks use status-only comparators; this move trades a 10% sleep chance against a low 1.1× hit. | Adjusted from 0.8× to 1.1× after comparing the effect and damage band | Sableye (302), BST 380 — Research 1 | 60 |
| wisp-whip | 1.2× (~60 BP) | Confusion 1×, Water Pulse 1.2×, Psybeam 1.3× | Adjusted from 1.05× to 1.2× after comparing the effect and damage band | Mismagius (429), BST 495 — Research 2 | 232 |
| afterglow-flurry | 0.4× per hit; ~1× average total | Double Slap 0.6–1.5×, Fury Attack 0.6–1.5× | Retained 0.4× per hit; the 2.5-hit average is 1× total | Misdreavus (200), BST 435 — Research 2 | 56 |
| haunt-and-hasten | 1.4× (~70 BP) | Flip Turn 1.2×, U-turn 1.4×, Volt Switch 1.4× | Adjusted from 1.3× to 1.4× after comparing the effect and damage band | Mismagius (429), BST 495 — Research 3 | 56 |
| shade-step-siphon | 1.2× (~60 BP) | Mega Drain 0.8×, Horn Leech 1.5× | Adjusted from 1.05× to 1.2× after comparing the effect and damage band | Mismagius (429), BST 495 — Research 3 | 59 |
| graveyard-gallop | 2× (~100 BP) | Wild Charge 1.8×, Brave Bird 2.4× | Raised to 2× because its 1/8 recoil cost is lower than the recoil on existing heavy attacks | Flutter Mane (987), BST 570 — Research 5 | 59 |
| lantern-lull | 0× (status only) | Mud Bomb 1.3×, Muddy Water 1.8× | Retained as a status-only move with no direct damage | Drakloak (886), BST 410 — Research 1 | 59 |
| scale-skip | 1× (~50 BP) | Stored Power 0.4× | Adjusted from 0.85× to 1× after comparing the effect and damage band | Tyrunt (696), BST 362 — Research 1 | 127 |
| ripplewing-rapier | 1.2× (~60 BP) | Headbutt 1.2×, Rolling Kick 1.2×, Bite 1.2× | Set to 1.2× to match other attacks with a flinch chance | Tatsugiri (978), BST 475 — Research 2 | 151 |
| coilcrest-flurry | 1.4× (~70 BP) | Foul Play 1.9× | Adjusted from 0.4× after its effect changed from multi-hit; it is now a single-hit move | Tatsugiri (978), BST 475 — Research 2 | 128 |
| skyline-serpent | 1.25× (~62.5 BP) | Electro Ball 1×, Gyro Ball 1× | Retained at 1.25× after review against its effect and Research rank | Druddigon (621), BST 485 — Research 3 | 124 |
| dragonfly-cutback | 1.4× (~70 BP) | Pursuit 0.8×. Pursuit is the nearest analogue: it gains damage when the target switches. | Retained at 1.4× after review against its effect and Research rank | Cyclizar (967), BST 501 — Research 4 | 127 |
| tailwind-talon | 1.2× (~60 BP) | Power-Up Punch 0.8× | Retained at 1.2× after review against its effect and Research rank | Cyclizar (967), BST 501 — Research 3 | 122 |
| hatchling-haste | 0× (status only) | Dragon Dance 0×. Setup utility; zero immediate damage is intentional. | Retained as a status-only move with no direct damage | Gabite (444), BST 410 — Research 1 | 179 |
| shadow-skip | 1× (~50 BP) | Assurance 1.2×, Brine 1.3× | Adjusted from 0.8× to 1× after comparing the effect and damage band | Vullaby (629), BST 370 — Research 1 | 289 |
| blindside-bite | 1.2× (~60 BP) | Headbutt 1.2×, Rolling Kick 1.2×, Bite 1.2× | Set to 1.2× to match other attacks with a flinch chance | Thievul (828), BST 455 — Research 2 | 190 |
| nightfall-flicker | 1.25× (~62.5 BP) | Assurance 1.2×, Brine 1.3× | Retained at 1.25× after review against its effect and Research rank | Honchkrow (430), BST 505 — Research 3 | 289 |
| moonless-cutover | 1.6× (~80 BP) | Chip Away 1.4×, Sacred Sword 1.8×, Darkest Lariat 1.7× | Adjusted from 1.4× to 1.6× after comparing the effect and damage band | Umbreon (197), BST 525 — Research 4 | 159 |
| blackout-barrage | 1.1× (~55 BP) | Venoshock 1.3× | Adjusted from 0.4× after its effect changed from multi-hit; it is now a single-hit move | Liepard (510), BST 446 — Research 2 | 138 |
| last-light-lunge | 2× (~100 BP) | Wild Charge 1.8×, Brave Bird 2.4× | Raised to 2× because its 1/8 recoil cost is lower than the recoil on existing heavy attacks | Umbreon (197), BST 525 — Research 5 | 141 |
| quiet-ambition | 0× (status only) | Clear Smog 1×, Freezy Frost 1.8×, Haze 0×. Utility effect; zero damage for Haze is the baseline, while damaging reset moves were compared against Clear Smog and Freezy Frost. | Retained as a status-only move with no direct damage | Zweilous (634), BST 420 — Research 1 | 139 |
| tin-toe-tackle | 1.1× (~55 BP) | Energy Ball 1.8×, Bug Buzz 1.8× | Adjusted from 0.8× to 1.1× after comparing the effect and damage band | Tinkatuff (958), BST 380 — Research 1 | 118 |
| hinge-hustle | 1.2× (~60 BP) | Chilling Water 1×, Snarl 1.1×, Lunge 1.6× | Adjusted from 1.05× to 1.2× after comparing the effect and damage band | Ferrothorn (598), BST 489 — Research 2 | 37 |
| needle-nut-rush | 1.1× (~55 BP) | Chip Away 1.4×, Sacred Sword 1.8×, Darkest Lariat 1.7× | Adjusted from 0.4× after its effect changed from multi-hit; it is now a single-hit move | Perrserker (863), BST 440 — Research 2 | 32 |
| alloy-arcade | 1.25× (~62.5 BP) | Electro Ball 1×, Gyro Ball 1× | Retained at 1.25× after review against its effect and Research rank | Escavalier (589), BST 495 — Research 3 | 181 |
| magnet-ricochet | 1.4× (~70 BP) | Energy Ball 1.8×, Bug Buzz 1.8× | Retained at 1.4× after review against its effect and Research rank | Escavalier (589), BST 495 — Research 4 | 115 |
| gearshift-glint | 1.4× (~70 BP) | Slash 1.4×, Aqua Cutter 1.4×, Attack Order 1.8× | Adjusted from 1.1× to 1.4× after comparing the effect and damage band | Escavalier (589), BST 495 — Research 3 | 37 |
| polished-patience | 0× (status only) | Setup utility; zero immediate damage is intentional. | Retained as a status-only move with no direct damage | Alolan Dugtrio (10106), BST 425 — Research 1 | 34 |
| glimmer-skip | 1.1× (~55 BP) | Assurance 1.2×, Brine 1.3× | Adjusted from 0.8× to 1.1× after comparing the effect and damage band | Mawile (303), BST 380 — Research 1 | 135 |
| petal-prism-poke | 1.2× (~60 BP) | Nuzzle 0.4×, Body Slam 1.7×, Thunderbolt 1.8× | Adjusted from 1.05× to 1.2× after comparing the effect and damage band | Dachsbun (927), BST 477 — Research 2 | 135 |
| wishwhirl | 1× (~50 BP) | Mud Bomb 1.3×, Muddy Water 1.8× | Adjusted from 0.4× after its effect changed from multi-hit; it is now a single-hit move | Wigglytuff (40), BST 435 — Research 2 | 137 |
| moonbeam-misdirect | 1.25× (~62.5 BP) | Venoshock 1.3× | Retained at 1.25× after review against its effect and Research rank | Gardevoir (282), BST 518 — Research 3 | 135 |
| sugarplum-switch | 1.35× (~67.5 BP) | Acrobatics 1.1×. Acrobatics gains power when the user has no item; these new moves use a smaller 1.5× condition. | Retained at 1.35× after review against its effect and Research rank | Sylveon (700), BST 525 — Research 3 | 135 |
| softglow-salve | 0× (status only) | Purify 0×. Support utility; zero immediate damage is intentional. | Retained as a status-only move with no direct damage | Shiinotic (756), BST 405 — Research 1 | 140 |
