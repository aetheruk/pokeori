import { ALPH_OPPORTUNIST_ARTIST_TASK_ID, ALPH_RELIEVED_RESEARCHER_TASK_ID, ALPH_RESEARCH_RUINED_TASK_ID } from '../ruins-of-alph'
import { A_CHAT_WITH_FALKNER_TASK_ID, RETURNING_TO_VIOLET_GYM_TASK_ID } from '../johto-violet-gym'
import { cherrygroveGuideTaskId, exploreCherrygroveTaskId, roadToCherrygroveTaskId } from '../route-29'
import { ROCKET_BALL_EMBARGO_TASK_ID } from '../rocket-ball-embargo'
import {
  JOHTO_AQUATIC_MELODY_TASK_ID,
  JOHTO_DARK_CAVE_BAG_TASK_ID,
  JOHTO_DARK_CAVE_BOY_TASK_ID,
  JOHTO_DARK_CAVE_GOLEM_TASK_ID,
  JOHTO_DARK_CAVE_RETURN_TASK_ID,
  JOHTO_HARBOUR_BAG_RETURN_TASK_ID,
  JOHTO_IT_HATCHED_TASK_ID,
  JOHTO_PROFESSORS_IMPULSE_TASK_ID,
  JOHTO_RETURNING_WITH_CRYSTAL_TASK_ID,
} from '../johto-crystal-investigation'
import { JOHTO_BOY_AT_HARBOUR_TASK_ID, JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID, JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID, JOHTO_ON_HIS_TRAIL_TASK_ID, JOHTO_TRACING_STEPS_TASK_ID } from '../johto-crystal-investigation'
import { route30JohnPokemonTaskId, route30MrPokemonHouseTaskId } from '../route-30'
import { roadToVioletCityTaskId } from '../route-31'
import { EXPLORE_UNION_CAVE_TASK_ID } from '../route-32'
import { EXPLORE_AZALEA_TOWN_TASK_ID, AZALEA_SILVER_TASK_ID, AZALEA_IMPRESSED_ONLOOKER_TASK_ID, AZALEA_MYSTERIOUS_GIRL_TASK_ID } from '../route-33'
import { AZALEA_TALK_OF_THE_TOWN_TASK_ID } from '../johto-azalea-gym'
import { KURT_WORKSHOP_TASK_ID, KURT_MYTHICAL_BALL_TASK_ID } from '../kurt-workshop'
import { SLEEPY_SLOWPOKE_TASK_ID, WELL_WELL_WELL_TASK_ID, SLOWPOKE_SLEEP_TASK_ID, SLOWPOKE_CHASING_TAIL_TASK_ID, AZALEA_SLOWPOKE_SOLUTION_TASK_ID, AZALEA_SLOW_SUCCESS_TASK_ID } from '../slowpoke-well'
import { AZALEA_BOSS_MAN_TASK_ID } from '../tasks/entries/azalea-town'
import { UNION_CAVE_SHADY_SELLER_TASK_ID } from '../tasks/entries/union-cave'
import { UNION_CAVE_EXIT_TASK_ID } from '../union-cave'
import { SAGE_NICOS_TRIAL_TASK_ID, SUFFICIENTLY_SQUASHED_TASK_ID, SAGE_JINS_TRIAL_TASK_ID, SAGE_EDMONDS_TRIAL_TASK_ID, CLEANSING_THE_TOWER_TASK_ID, DETERMINATION_TASK_ID, LOSS_OF_AN_ONIX_TASK_ID, SAGE_NEALS_TRIAL_TASK_ID, SAGE_TROYS_TRIAL_TASK_ID, TRAINING_WITH_SIX_SAGES_TASK_ID, VIOLET_CITY_GYM_TASK_ID, VIOLET_SWAYING_SAGE_TASK_ID } from '../johto-sprout-tower'

import { LIS_LAST_STAND_TASK_ID, RETURNING_TO_SPROUT_TOWER_TASK_ID, SAGE_CHOWS_TRIAL_TASK_ID, SAGELY_SUPPLIES_TASK_ID } from '../johto-sprout-tower'

// My Journal checkpoints, oldest first. Add only main-story beats worth remembering.
// The final completed task in this order supplies the current entry.
export const journalEntries = [
  // Pallet Town and the road to Pewter
  {
    taskId: 'tutorial-1',
    message: "Oak gave me a Starter Ball and told me I could choose a partner from any of the nine regions. I thought picking one would be the easy bit.",
  },
  {
    taskId: 'tutorial-16',
    message: "I’ve made it through Oak’s orientation. He wants me to get to know the people at the lab and add a few more entries to my Pokédex. I can start with what’s right here in Pallet.",
  },
  {
    taskId: 'explore-1',
    message: "Oak reckons I should head north. Given that his other suggestion involved swimming, north it is. First stop: Viridian City.",
  },
  {
    taskId: 'explore-viridian',
    message: "Viridian has a Poké Mart and a Gym that looks like it hasn’t opened in a while. I’ll look around town before heading into the forest.",
  },
  {
    taskId: 'buggy-4-discovery',
    message: "The Buggy 4 know the way out of Viridian Forest. They’ll show me if I beat them. I suppose asking for directions was never going to be that easy.",
  },
  {
    taskId: 'viridian-exit',
    message: "The Buggy 4 kept their word. I’m out of the forest and headed for Pewter City.",
  },
  {
    taskId: 'explore-pewter',
    message: "That’s Brock in Pewter. Time to see how my team does against an actual Gym Leader.",
  },
  {
    taskId: 'pewter-roadblock',
    message: "I’ve got my Boulder Badge. The man blocking the road admitted there was never a landslide. I’m trying to be gracious about that. Route 3 and Mt. Moon are open now.",
  },
  // Mt. Moon, Cerulean and Vermilion
  {
    taskId: 'mt-moon-fossils',
    message: "I helped Miguel get Team Rocket off his back in Mt. Moon. He was there to study fossils for the museum; I still don’t know what they were after. Right now, I’d settle for daylight.",
  },
  {
    taskId: 'mt-moon-exit',
    message: "I’m out of Mt. Moon. Team Rocket were tearing the place apart looking for something. I’ve got a feeling that won’t be the last I see of them.",
  },
  {
    taskId: 'route-4-scared-scientist',
    message: "I ran into a researcher from Oak’s lab on Route 4. He needs data on Ekans and would rather be anywhere else. I’ll see what I can find before I head into Cerulean.",
  },
  {
    taskId: 'explore-cerulean-city',
    message: "Made it to Cerulean. I want to see what’s happening at Nugget Bridge and take on Misty while I’m here.",
  },
  {
    taskId: 'nugget-bridge-end',
    message: "I got through Nugget Bridge and Route 24 is open. That Rocket recruitment pitch was a bit much for a bridge crossing. I’ll see where the road north leads.",
  },
  {
    taskId: 'robbed-house',
    message: "I looked around the place that was robbed. There’s a tunnel straight through the wall. Whoever did it wasn’t worried about leaving a mess.",
  },
  {
    taskId: 'cerulean-city-complete',
    message: "I’ve got the Cascade Badge and I’m done in Cerulean for now. The road south runs past the Day Care and through the Underground Path. Vermilion next.",
  },
  {
    taskId: 'underground-path-route-5',
    message: "I’m through the Underground Path. It was almost suspiciously uneventful. Now for Route 6 and Vermilion.",
  },
  {
    taskId: 'explore-vermilion-city',
    message: "Made it to Vermilion. The docks are packed, and that ship is enormous. I should find Lt. Surge if I want a shot at the Gym.",
  },
  {
    taskId: 'chaos-at-the-coast',
    message: "The S.S. Anne has lost power and Surge can’t leave until it’s fixed. He wants me aboard to keep the restless Trainers busy while he finishes the repairs.",
  },
  {
    taskId: 'vermilion-gym-shrub',
    message: "The S.S. Anne is running again, and Cut got me past the shrub outside Surge’s Gym. I can finally take him up on that battle.",
  },
  {
    taskId: 'route-9-shrub',
    message: "Surge’s Thunder Badge let me use Cut to open the road east from Cerulean. Route 9 should take me towards Rock Tunnel.",
  },
  {
    taskId: 'route-9-hiker-warning',
    message: "I tried the mountain pass and ended up in a ditch. A Hiker offered me spare boots that need patching up. I’ll sort out the gear before I try that again.",
  },
  {
    taskId: 'route-9-assemble-hiker-outfit',
    message: "I’ve got the boots, trail clothes and gloves together. Time to try the Route 9 pass properly equipped.",
  },
  {
    taskId: 'route-10-rock-and-hard-place',
    message: "I made it over the pass, only to find a landslide on Route 10. The Hiker wants three Voltorb to clear it. I have questions. He specifically told me not to ask them.",
  },
  {
    taskId: 'reaching-rock-tunnel',
    message: "The road is clear and I’ve reached Rock Tunnel. I should stop by the Pokémon Center before going in. That entrance is dark enough from out here.",
  },
  {
    taskId: 'rock-tunnel-light-the-way',
    message: "Flash lit up the tunnel. I can see where I’m going now, which is an improvement. I still have to find the way through all these ladders.",
  },
  {
    taskId: 'rock-tunnel-exit',
    message: "I’m out of Rock Tunnel. There’s daylight, fresh air and a town ahead. Lavender looks like a good place to get my bearings.",
  },
  // Lavender and the first visit to Pokémon Tower
  {
    taskId: 'lavender-missing-mountain',
    message: "A youngster in Lavender asked me to find Mr. Fuji and gave me his spare glasses. I’ll ask around and start at Pokémon Tower.",
  },
  {
    taskId: 'pkmn-tower-channeling-2',
    message: "The girl at the Tower left me the Book of Channeling and some Memory Incense. I can try to bring out a memory from Fuji’s glasses. I’ll need a partner and the right offering.",
  },
  {
    taskId: 'fuji-glasses-memory-revealed',
    message: "The glasses answered the ritual. There’s a memory in there. I need to see it through before I go back to the youngster.",
  },
  {
    taskId: 'lavender-fuji-memory-debrief',
    message: "I told the youngster what I saw in Fuji’s memory: Team Rocket, a machine, and Fuji getting hurt. Nobody saw him on the road south. I’ll take what I know to Police HQ in Celadon.",
  },
  // Celadon and the Saffron turn
  {
    taskId: 'police-hq',
    message: "The officer at Celadon HQ didn’t believe a word about the Tower. I’m not going to find Fuji by trying to tell him the same story twice.",
  },
  {
    taskId: 'rocket-problem-wrapup',
    message: "Detective Ray Choo saw what happened at HQ. He’s been looking into Rocket himself, and we’ve agreed to work together. First he wants to see what my team can do.",
  },
  {
    taskId: 'tag-team',
    message: "Choo gave me four leads in Celadon. I can follow them in any order.\n\n• Department Store: Rocket owns it, and the stock has changed. I’ll see what they’re selling now.\n• The mansion up north: Choo thinks it might tell me where Rocket’s money comes from.\n• Erika: If something’s happening in Celadon, she’s probably heard about it.\n• Game Corner: If I play well enough, I might get into the high-stakes room and hear what the Rocket admins are saying.\n\nOnce I’ve followed all four, I’ll meet Choo again.",
  },
  {
    taskId: 'regroup-effort',
    message: "The leads fit together. Rocket is squeezing the supply of Evolution Stones and Poké Balls, and Game Corner money points towards Silph Co. We still don’t know what Shadow Force is. Before we move on, Choo wants me to make a Fire Stone for his Growlithe.",
  },
  {
    taskId: 'a-stone-for-a-friend',
    message: "I made a Fire Stone and Choo’s Growlithe evolved. We’re heading to Sabrina’s Gym in Saffron next. Choo thinks she can help us reach the Tower summit, and we can look into Silph Co while we’re there.",
  },
  {
    taskId: 'celadon-timeline-divergence',
    message: "I was in Saffron. Now I’m back in Celadon, and Choo hasn’t left yet. I told him about the ambush. We have a chance to get to the poison first, and I still need to go back to Pokémon Tower.",
  },
  {
    taskId: 'celadon-poison-dead-drop',
    message: "I took the sealed poison from the drop behind the Department Store. Choo thinks Koga can tell us what’s in it. We’ll have to find a way south to Fuchsia.",
  },
  {
    taskId: 'pokemon-tower-return-with-choo',
    message: "I went back to the Tower with Choo and called out to Kita. The mist parted towards the stairs. Whatever’s waiting, at least I’m not going up there alone.",
  },
  {
    taskId: 'pokemon-tower-summit-azure-flute',
    message: "Kita’s spirit is at peace. Someone left me an Azure Flute at the summit, and Choo reckons it can wake the Snorlax on the road south. I know where to try it.",
  },
  // The road south and Fuchsia
  {
    taskId: 'on-to-fuchsia-city',
    message: "We’re past the Snorlax on Silence Bridge and on the road to Fuchsia. There’s still a fair way to go. I hope Koga is there when we arrive.",
  },
  {
    taskId: 'route-14-biker-intro',
    message: "The Junkyard Crew won’t let me through Route 14. Talking didn’t get me far. I’ll have to deal with the crew if I want to reach Route 15.",
  },
  {
    taskId: 'route-14-bikers-cleared',
    message: "The Junkyard Crew packed up and cleared the road. Route 15 is open. Choo and I can finally get moving again.",
  },
  {
    taskId: 'explore-fuchsia-city',
    message: "We’ve made it to Fuchsia. I need to find Koga and get him to look at the poison. The Gym seems like the place to start.",
  },
  {
    taskId: 'fuchsia-gym-search-for-koga',
    message: "The Gym attendant says Koga and Janine left for the Safari Zone before sunrise. I’ll ask at the gate.",
  },
  {
    taskId: 'safari-zone-report-to-ray',
    message: "The Ranger can’t let me search without a Researcher’s Pass. Choo is staying to ask a few more questions while I find out how to join the Institute.",
  },
  {
    taskId: 'fuchsia-research-institute-membership',
    message: "I passed the Institute’s assessment and I’ve got my Researcher’s Pass. Back to the Safari gate. Maybe the Ranger can tell us where Koga and Janine started.",
  },
  {
    taskId: 'safari-clue-last-sign-out',
    message: "The sign-out record puts Koga and Janine in Safari Central before dawn. Neither signed out. We’ll start the survey there and follow whatever turns up.",
  },
  {
    taskId: 'safari-clue-reed-twice',
    message: "Someone tied a reed to the fence post on purpose. It points east. That’s where I’ll search next.",
  },
  {
    taskId: 'safari-clue-powder-boardwalk',
    message: "Antidote powder on the boardwalk. The trail runs west, so that’s where I’m going.",
  },
  {
    taskId: 'safari-clue-purple-thread',
    message: "I found purple training thread caught in the brush. The bent branch beside it points north. One more habitat to check.",
  },
  {
    taskId: 'safari-zone-cant-find-them',
    message: "The trail ended at an empty observation blind. No Koga, no Janine, and no tracks going out. Choo wants to check the Gym again.",
  },
  {
    taskId: 'fuchsia-gym-trial-ready',
    message: "They’d been back for hours. Ninjas. Janine says Koga will hear me out if I make it through his Gym, invisible walls, poison and all.",
  },
  {
    taskId: 'fuchsia-koga-study-toxin',
    message: "Koga took the sealed vial to study. Janine gave me a Safari Catching Permit while we wait. I can join the Grand Expedition, then come back to see what he’s found.",
  },
  {
    taskId: 'safari-strength-check-on-koga',
    message: "I’ve come back from the Safari expedition. It’s time to check in with Koga and see what he found in the vial.",
  },
  {
    taskId: 'fuchsia-koga-unknown-compound',
    message: "Koga found Toxicroak toxin and another compound that twists Pokémon energy. He can make an antidote for the toxin, but he needs a fresh Chansey egg. I’ll ask the Institute where to look.",
  },
  {
    taskId: 'fuchsia-research-institute-chansey-request',
    message: "The Institute says Chansey has been visiting the central reeds. I’ll take it slow, keep my camera ready and try to earn its trust.",
  },
  {
    taskId: 'safari-chansey-makes-friends',
    message: "Chansey trusted me enough to give me an egg, then slipped back into the reeds. I’ll take the egg straight to Koga’s lab.",
  },
  {
    taskId: 'safari-catch-partner-chansey',
    message: "I drank Koga’s antidote. At least the Toxicroak toxin can’t catch me out again. We still don’t know what Rocket is doing to Pokémon, and the antidote won’t help them.",
  },
  {
    taskId: 'fuchsia-what-now',
    message: "Choo told me why he’s been chasing Rocket for so long. His wife went missing while working for them. Our leads are starting to fit together, but we need someone we can trust. We’re going back to Pallet to find Oak.",
  },
  // Back to Pallet and across to Johto
  {
    taskId: 'pallet-an-acorn-to-an-oak',
    message: "Oak left in a hurry to see Professor Elm in New Bark Town. Choo asked me to meet him by the pier, outside the house with the turquoise fence.",
  },
  {
    taskId: 'pallet-catching-up-with-choo',
    message: "Choo has been fixing up a boat in his garden. He says it’s seaworthy. Mostly. We’ve loaded the supplies, and we’re taking it to Johto.",
  },
  {
    taskId: 'new-bark-a-whole-new-world',
    message: "We made it to New Bark Town. A red-haired lad at the harbour pointed us past the Pokémon Center to Elm’s Lab. That’s where we’ll look for Oak.",
  },
  {
    taskId: 'new-bark-the-pokemon-professor',
    message: "Elm says Oak is visiting Mr. Pokémon. We can take Route 29 west to Cherrygrove, then look for his house just north of town.",
  },
  {
    taskId: roadToCherrygroveTaskId,
    message: "We’re through Route 29. Cherrygrove is just ahead. I’ll have a look around before we head north to find Oak.",
  },
  {
    taskId: exploreCherrygroveTaskId,
    message: "Cherrygrove’s quiet, but an old man looks like he’s about to stop us. Why does this feel so familiar?",
  },
  {
    taskId: cherrygroveGuideTaskId,
    message: "Cherrygrove’s guide saw Oak take the north road a few minutes ago. Mr. Pokémon’s house is that way. We might still catch him there.",
  },
  {
    taskId: route30JohnPokemonTaskId,
    message: "We’ve made it to Mr. Pokémon’s house on Route 30. I’ll see if Oak’s still here. We’ve got a lot to tell him.",
  },
  {
    taskId: route30MrPokemonHouseTaskId,
    message: "We found Oak at Mr. Pokémon’s house. He knew what colour Koga’s Crystals turned before Ray even said it. He wants us to come back to Elm’s Lab in New Bark Town.",
  },
  {
    taskId: 'new-bark-a-common-frequency',
    message: "Oak says every Pokémon gives off the same kind of energy, even the Legendary ones he’s studied. He thinks that’s why what we told him matters. He’s about to show us what he brought back from Mr. Pokémon’s house.",
  },
  {
    taskId: ROCKET_BALL_EMBARGO_TASK_ID,
    message: "John’s egg gives off the wrong kind of energy. Oak thinks Koga’s tainted Crystal might give the same reading, but someone cut into my bag and took it. We need to find out who.",
  },
  {
    taskId: JOHTO_TRACING_STEPS_TASK_ID,
    message: "We still had the Crystal when we landed. Ray and I are going back over what we did in Johto to work out when it could have gone missing.",
  },
  {
    taskId: JOHTO_BOY_AT_HARBOUR_TASK_ID,
    message: "Elm recognised the red-haired lad who gave us directions. He’s stolen from the lab before. Ray and I should ask at the harbour if anyone’s seen him since.",
  },
  {
    taskId: JOHTO_ON_HIS_TRAIL_TASK_ID,
    message: "A Trainer at the harbour saw the red-haired lad run into a cave off Route 31 with their bag. Ray and I should look for him in there. We’ll need a light.",
  },
  {
    taskId: JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID,
    message: "There’s movement behind the crumbling wall in the west tunnels. My Pokémon might be able to break it open.",
  },
  {
    taskId: JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID,
    message: "The rock gave way and there’s a passage behind it. We’ll need Flash again if we’re going to follow it east.",
  },
  {
    taskId: JOHTO_AQUATIC_MELODY_TASK_ID,
    message: "Something’s singing beyond the deep pools. We can’t see it from here, but a dry ledge leads further into the cave.",
  },
  {
    taskId: JOHTO_DARK_CAVE_GOLEM_TASK_ID,
    message: "Flash woke a Golem, and now it’s blocking the passage. We’ll need to get past it to keep looking for the boy.",
  },
  {
    taskId: JOHTO_DARK_CAVE_BAG_TASK_ID,
    message: "We found the camper’s bag between some rocks. I heard a stone skid further in. Someone might still be down there.",
  },
  {
    taskId: JOHTO_DARK_CAVE_BOY_TASK_ID,
    message: "We found the boy. He has the Crystal, and he won’t give it back unless I beat him in a battle.",
  },
  {
    taskId: JOHTO_DARK_CAVE_RETURN_TASK_ID,
    message: "We got the Crystal back. We promised to return the camper’s bag at New Bark harbour before heading to Elm’s Lab.",
  },
  {
    taskId: JOHTO_HARBOUR_BAG_RETURN_TASK_ID,
    message: "The camper has their bag back. Now we can take the Crystal to Oak at Elm’s Lab.",
  },
  {
    taskId: JOHTO_RETURNING_WITH_CRYSTAL_TASK_ID,
    message: "I brought the Crystal back to Elm’s Lab. Oak thinks it might be connected to the egg and wants to try something.",
  },
  {
    taskId: JOHTO_PROFESSORS_IMPULSE_TASK_ID,
    message: "The Crystal made the egg hatch. Oak and Elm are looking at the Dedenne that came out.",
  },
  {
    taskId: JOHTO_IT_HATCHED_TASK_ID,
    message: "The Dedenne looked like the Mankey I saw on Nugget Bridge. Ray’s staying to help Oak, and I’ll call them when I get a Pokégear. For now I’m heading to Violet City, where I’m pretty sure there’s a Gym.",
  },
  {
    taskId: roadToVioletCityTaskId,
    message: "I took on Bug Catcher Wade on Route 31 and made it to Violet City. I wonder what the Gym here is like.",
  },
  {
    taskId: VIOLET_CITY_GYM_TASK_ID,
    message: "Falkner’s gone fishing. I’ll have a look around Violet City while I wait for him to come back.",
  },
  {
    taskId: VIOLET_SWAYING_SAGE_TASK_ID,
    message: "A Kimono Girl said the spirit of the forest was still with me. Before I could make much of that, a very wobbly Sage led me to Sprout Tower.",
  },
  {
    taskId: TRAINING_WITH_SIX_SAGES_TASK_ID,
    message: "Turns out I paid for the tourist pass. Sage Troy signed me up for six trials and a final test with the Master of the Tower. I hope the training’s worth the fee.",
  },
  {
    taskId: SAGE_TROYS_TRIAL_TASK_ID,
    message: "Sage Troy wants me to learn about loss by giving him an Onix. So much for battling a Bellsprout.",
  },
  {
    taskId: LOSS_OF_AN_ONIX_TASK_ID,
    message: "I’m down 5,500 Pokédollars and an Onix. One trial down, five to go.",
  },
  {
    taskId: SAGE_NEALS_TRIAL_TASK_ID,
    message: "Sage Neal wants me to win 25 battles on the second floor. He calls it determination training. I call it pest control.",
  },
  {
    taskId: DETERMINATION_TASK_ID,
    message: "I cleared out the second floor for Sage Neal. I’m not sure I feel any more determined, but that’s two trials down.",
  },
  {
    taskId: SAGE_JINS_TRIAL_TASK_ID,
    message: "Sage Jin wants me to embrace nature by filling the bowl upstairs with 20 Cheri Berries.",
  },
  {
    taskId: SAGE_EDMONDS_TRIAL_TASK_ID,
    message: "Sage Edmond sent me down to the basement. I need to catch 10 Pokémon down there to clean up the place.",
  },
  {
    taskId: CLEANSING_THE_TOWER_TASK_ID,
    message: "Four trials down. Sage Edmond says I’ve cleansed myself, but my clothes would disagree.",
  },
  {
    taskId: SAGE_NICOS_TRIAL_TASK_ID,
    message: "Sage Nico wants me to crush the Cheri Berries with the Onix I brought. I need 200 points without doing any renovations.",
  },
  {
    taskId: SUFFICIENTLY_SQUASHED_TASK_ID,
    message: "The berries are squashed and Sprout Tower is still standing. One trial left.",
  },
  {
    taskId: SAGE_CHOWS_TRIAL_TASK_ID,
    message: "For my final trial, Sage Chow wants me to collect a delivery from the Cherrygrove Poké Mart. Apparently it builds resolve.",
  },
  {
    taskId: SAGELY_SUPPLIES_TASK_ID,
    message: "I’ve got the delivery. The clerk says the sages brew Cheri Wine. Time to head back to Sprout Tower and ask what’s going on.",
  },
  {
    taskId: RETURNING_TO_SPROUT_TOWER_TASK_ID,
    message: "Li says the real trial is just a battle. I can challenge him at Sprout Tower.",
  },
  {
    taskId: LIS_LAST_STAND_TASK_ID,
    message: "I’ve finished the Sprout Tower trial. Time to see if the Violet City Gym is open.",
  },
  {
    taskId: RETURNING_TO_VIOLET_GYM_TASK_ID,
    message: "Falkner’s back. I’ll need a Flying-type Battle Team to take on Abe, Rod and Falkner in a row at Violet City Gym.",
  },
  {
    taskId: A_CHAT_WITH_FALKNER_TASK_ID,
    message: "I’ve got the Zephyr Badge. Route 32 leads south towards Azalea Town, where Falkner says I should take on my next Gym. Goldenrod City is my best bet for a PokéGear. I wonder if the professors have found anything yet.",
  },
  {
    taskId: ALPH_RESEARCH_RUINED_TASK_ID,
    message: "A researcher on Route 32 asked me to catch a Smeargle that's been painting graffiti at the Ruins of Alph. I should investigate the grounds and find the culprit.",
  },
  {
    taskId: ALPH_OPPORTUNIST_ARTIST_TASK_ID,
    message: "I've spotted the graffiti artist at the Ruins of Alph. Time to catch that Smeargle and report back to the researcher.",
  },
  {
    taskId: ALPH_RELIEVED_RESEARCHER_TASK_ID,
    message: "The researcher gave me 5,000 Pokédollars for catching Smeargle. I can get back to Route 32 now and continue south.",
  },
  {
    taskId: EXPLORE_UNION_CAVE_TASK_ID,
    message: 'I made it past the trainers on Route 32. Looks like I’ll have to find my way through Union Cave to reach the next Gym.',
  },
  {
    taskId: UNION_CAVE_SHADY_SELLER_TASK_ID,
    message: 'I met a former Team Rocket member at the Pokémon Center outside Union Cave. He left after the boss man did and mentioned Slowpoke tails. I wonder if he meant Giovanni.',
  },
  {
    taskId: UNION_CAVE_EXIT_TASK_ID,
    message: 'I made it through Union Cave. There’s another passage below the water, but for now Azalea Town should be just ahead.',
  },
  {
    taskId: EXPLORE_AZALEA_TOWN_TASK_ID,
    message: 'I made it to Azalea Town after a short walk from Union Cave. It feels like stepping back in time, with trees everywhere and Slowpoke just wandering around. Something caught my eye…',
  },
  {
    taskId: AZALEA_SILVER_TASK_ID,
    message: 'I ran into the red-haired boy again. He’s called Silver, and he’s looking for his dad. He was arguing with a man who claims to be out of whatever he used to do. Silver challenged me again and promised he won’t lose next time.',
  },
  {
    taskId: AZALEA_IMPRESSED_ONLOOKER_TASK_ID,
    message: 'Kurt, a craftsman in Azalea Town, was impressed by my battle. The Slowpoke have been unusually sprightly lately, so he asked me to investigate Slowpoke Well. He’s promised something better than a Poké Ball if I help.',
  },
  {
    taskId: SLEEPY_SLOWPOKE_TASK_ID,
    message: 'I went down into Slowpoke Well, but the Slowpoke here are as sleepy as ever. I’ll need to move them out of the way to investigate deeper into the well.',
  },
  {
    taskId: WELL_WELL_WELL_TASK_ID,
    message: 'I found my way past the sleeping Slowpoke and reached a surprisingly large cavern. Still nothing particularly unusual down here, but I ought to keep looking.',
  },
  {
    taskId: SLOWPOKE_SLEEP_TASK_ID,
    message: 'I must have nodded off down in the well. I woke up soaking wet, and I still haven’t worked out what is making the Slowpoke act differently. Time to head even deeper.',
  },
  {
    taskId: SLOWPOKE_CHASING_TAIL_TASK_ID,
    message: 'I confronted three trainers collecting Slowpoke Tails. Turns out Slowpoke shed their tails naturally, and the Shellder in the well are helping them along. The trainers are raising money for their former boss and have offered to introduce me to him.',
  },
  {
    taskId: AZALEA_SLOWPOKE_SOLUTION_TASK_ID,
    message: 'I explained the Shellder situation to Kurt. Apparently Slowpoke Tails are delicious, and he’s not concerned about the trainers collecting them. He asked me to round up the Slowpoke and move them away from the Shellder pools.',
  },
  {
    taskId: AZALEA_SLOW_SUCCESS_TASK_ID,
    message: 'I rounded up 30 Slowpoke and got them away from the Shellder and Cloyster. Kurt invited me to his workshop to thank me, and those trainers from the well are looking for me too.',
  },
  {
    taskId: AZALEA_TALK_OF_THE_TOWN_TASK_ID,
    message: 'I met Bugsy, who was impressed by my help at Slowpoke Well. His Gym Trial only allows Bug-type Pokémon, and he gave me a life-size Spinarak costume to wear. This should be interesting.',
  },
  {
    taskId: KURT_WORKSHOP_TASK_ID,
    message: 'Kurt taught me the old masters’ approach to crafting Poké Balls. He’ll exchange Apricorns for lessons, and promised to make something extraordinary if I ever find the legendary golden and silver Apricorns.',
  },
  {
    taskId: KURT_MYTHICAL_BALL_TASK_ID,
    message: 'The golden and silver Apricorns really exist! Kurt turned them into the GS Ball, a mysterious ball he says can capture a Pokémon of myth. I wonder where I’ll need it.',
  },
  {
    taskId: AZALEA_BOSS_MAN_TASK_ID,
    message: 'Proton, the trainers’ ex-boss, confirmed he left Team Rocket. Giovanni is gone and Ariana is running things now. He offered me food and stories, but I’m keeping Shadow Pokémon, the poison and the Saffron incident to myself.',
  },
  {
    taskId: AZALEA_MYSTERIOUS_GIRL_TASK_ID,
    message: 'That mysterious Kimono Girl from Violet City appeared again. She said the same things about my aura and the spirit of the forest, then walked off towards Ilex Forest. This time I’m going to follow her.',
  },
] as const
