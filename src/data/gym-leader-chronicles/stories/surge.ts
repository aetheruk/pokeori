import type { KantoGymChronicleStory } from '../types'
import { battle, character, game, narration, scene, speech, trainer } from '../helpers'

const transport = '/backgrounds/chronicle-surge-storm-transport.avif'
const streets = '/backgrounds/chronicle-surge-blackout-streets.avif'
const shelter = '/backgrounds/chronicle-surge-gym-shelter.avif'

const surge = character('Lt. Surge', trainer('gym-kanto-ltsurge'))
const mako = character('Mako', trainer('chronicle-mako'))
const nurse = character('Nurse Hana', trainer('nurse'))
const steward = character('League Steward', trainer('chronicle-steward'))
const child = character('Niko', trainer('youngster'))

export const surgeChronicleStory: KantoGymChronicleStory = {
  sequence: [
    scene('backstory', 'storm-transport', 'The Last Transport', 'On a military hospital ship, Surge and his engineer race to keep the ward powered.', transport, [
      narration('Years before he ran Vermilion Gym, Surge was on a military transport bringing wounded people and Pokémon home. Mako was the ship’s engineer. Lightning struck during their watch and knocked out the main power.'),
      speech(mako, 'We’re on the backup now. It won’t run the bridge and the ward much longer.'),
      speech(surge, 'How long if we shut the bridge down?'),
      speech(mako, 'A couple of minutes if we send the backup straight to the ward. The switch is across the east passage.'),
      speech(surge, 'Find out how long the medics need. I’ll tell the bridge.'),
    ]),
    scene('backstory', 'voices-below-deck', 'The Voice Below', 'The medics need time to move the last patients, but the passage to the ward switch is flooding.', transport, [
      narration('The intercom cut out. Mako leaned into the old speaking tube and waited for the ward to shout back.'),
      speech(mako, 'Ninety seconds. They’ve got two more stretchers to get upstairs.'),
      speech(surge, 'Take Ellis and switch us over to the ward.'),
      speech(mako, 'There’s water halfway up the east ladder. Give me a minute to try the upper hatch.'),
      speech(surge, 'We haven’t got a minute. Here. Take my torch.'),
      narration('Mako clipped the torch to his jacket and followed Ellis down.'),
    ]),
    scene('backstory', 'the-cost-of-ninety-seconds', 'A Route Kept Alive', 'Mako reaches the ward switch. The way back is worse.', transport, [
      narration('Mako made it across and the shelter ward lights came back. On the way back, a wave hit the side of the ship. A loose cable fell across the ladder and caught Ellis. Mako dragged him free; the cable burned through Mako’s sleeve.'),
      narration('Both men were sitting on the ward steps when Surge found them. The last stretcher had gone upstairs.'),
      speech(surge, 'Let me see your hand.'),
      speech(mako, 'Get someone for Ellis first. He can’t stand.'),
      narration('The ship made port. Ellis went straight to the hospital. Mako let a medic wrap his arm, then went back aboard to help shut down the engines. Surge got a commendation for keeping the ward running.'),
    ]),
    scene('backstory', 'vermillion-contract', 'A Civilian Posting', 'Years later, the League asks Surge to reopen Vermilion Gym.', streets, [
      speech(steward, 'The old Leader’s retired. The city wants someone to reopen the Gym, and they need a storm shelter on this side of the harbour. You put both in your proposal.'),
      speech(surge, 'Biggest dry room in town. Seems daft to leave it locked half the year.'),
      speech(steward, 'You can start with a temporary licence. I’ll come back when you’re ready to show me both.'),
      speech(mako, 'I’ve got the harbour maintenance job. If you take the Gym, you’ll be seeing a lot of me.'),
      speech(surge, 'You all right with that?'),
      speech(mako, 'As long as I get a say in where the switches go this time.'),
    ]),

    scene('development', 'gym-and-shelter', 'Two Uses for One Building', 'Surge marks out a battle floor. Nurse Hana needs room for a shelter.', shelter, [
      narration('The old Gym had its own generator. Surge kept one side of the hall for battles and marked out lanes to the exits with yellow tape.'),
      speech(nurse, 'How wide is that gap? I need to get a cot through it.'),
      speech(surge, 'Wide enough if everyone stays behind the tape.'),
      speech(nurse, 'Come on, then. Take the other end.'),
      narration('They got the cot around the first corner. Its back wheel caught on a battle barrier.'),
      speech(mako, 'Want me to get the spanner, or are we moving the tape?'),
    ]),
    scene('development', 'makos-drill', 'The Drill as Written', 'Mako’s team will test Surge on the floor while Hana runs a mock power cut.', shelter, [
      speech(mako, 'I’ll run the match. Hana’s got a volunteer at the practice breaker.'),
      speech(nurse, 'I’ll start my clock when the ward light goes out. It stops when the light comes back.'),
      speech(surge, 'We can all stop when Voltorb goes down, can’t we?'),
      speech(nurse, 'Not if I’m still in the dark. Ready?'),
    ]),
    battle('development', 'makos-drill'),
    scene('development', 'after-the-drill', 'Four Minutes', 'Surge finishes the match before the shelter team gets its power back.', shelter, [
      speech(surge, 'Two minutes. How’d we do?'),
      speech(nurse, 'Two for the match. Four so far without power at the cots.'),
      speech(surge, 'Where’s the runner?'),
      speech(mako, 'At the taped-off stairs. She found a way round, but you told her to stick to the sheet.'),
      speech(surge, 'Tell her to take her route. I’ll go with her.'),
      narration('They’d barely got the ward light back on when the harbour siren started.'),
    ]),
    scene('development', 'warning-siren', 'Weather From the East', 'The shelter opens for real while the storm knocks out the east side.', streets, [
      narration('Wind came off the harbour hard enough to push empty market stalls along the road. People were already walking up to the Gym.'),
      speech(surge, 'Open both doors. Hana, I’ll get the cots out.'),
      speech(mako, 'East side’s just gone. I’ve got Magnemite at the junction, but I need a second pair of eyes on this board.'),
      speech(nurse, 'I can manage the doors. Go with him.'),
    ]),
    game('development', 'restore-the-east-grid'),

    scene('conflict', 'blackout', 'After the Thunder', 'The east lights come back, but another fault takes out the harbour.', streets, [
      narration('The east lights held for a few minutes. Then a transformer farther down the line went with a bang. At the Gym, the generator kept the cots powered, but the side rooms went dark.'),
      speech(child, 'Have you seen my Pikachu? He bolted when the lights went out. He knows the way to the loading ramp. We came in that way.'),
      speech(surge, 'Stay at the desk with Hana. We’ll look.'),
      speech(nurse, 'We’ve got Pokémon calling from the side rooms too. Listen at each door before you open it. I don’t want any more getting out.'),
    ]),
    game('conflict', 'voices-in-the-dark'),
    scene('conflict', 'mako-refuses-an-order', 'Not This Time', 'The cries inside are accounted for. The usual way to the outdoor cutoff is already flooding.', shelter, [
      narration('Pikachu wasn’t among the Pokémon inside. At the back door Mako spotted him crouched by the substation landing.'),
      speech(surge, 'Can you get to the cutoff from the east steps? Here, take my torch.'),
      speech(mako, 'Look through the grating. Water’s already over the bottom step.'),
      speech(surge, 'We need that switch off. Can you reach it another way?'),
      speech(mako, 'I know. I’m not going down those steps.'),
      narration('Surge looked down at the torch in his hand. Then he looked out at the steps.'),
    ]),
    scene('conflict', 'ask-the-room', 'The Loading Ramp', 'Niko knows a second way to the landing.', shelter, [
      speech(surge, 'All right. Niko, where did you come in?'),
      speech(child, 'The delivery door. You can get onto the ramp without going down the steps. Pikachu always stops by the yellow post.'),
      speech(nurse, 'Point it out from here, love. I’ll wait for him at the door.'),
      speech(mako, 'I can reach the cutoff from the landing. Magnemite can help clear the debris.'),
      speech(surge, 'Go ahead. I’ll bring Pikachu round to the delivery door.'),
    ]),
    game('conflict', 'cross-the-substation'),
    scene('conflict', 'magneton-at-the-bank', 'By the Cutoff', 'Pikachu is back inside, but Magneton is still blocking the cutoff.', streets, [
      narration('Surge caught Pikachu in his jacket at the yellow post and handed him to Hana at the delivery door. At the end of the ramp, a Magneton kept inching toward the buzzing panel, then jerking back.'),
      speech(mako, 'That’s the cutoff behind it. Can you draw it away from the panel?'),
      speech(surge, 'I can try. Tell me when you’ve got room.'),
      speech(mako, 'You’ll hear me.'),
    ]),
    battle('conflict', 'substation-magneton'),
    scene('conflict', 'lights-return', 'The First Circuit', 'Mako isolates the fault so the Gym can come off its generator.', streets, [
      narration('When Magneton moved clear, Mako reached the cutoff. The buzzing stopped. A strip of windows lit up across the harbour.'),
      speech(nurse, 'The Gym’s back on mains. Leave the generator ready in case it drops again.'),
      speech(child, 'Can I hold Pikachu now?'),
      speech(nurse, 'If you’ve got a dry towel. He’s soaked.'),
      speech(surge, 'Use mine. Mako, you all right?'),
      speech(mako, 'Yeah. That ramp could do with a handrail, though.'),
    ]),

    scene('contemplation', 'the-commendation', 'The Sentence in the Report', 'After the storm, Mako brings in the old transport report.', shelter, [
      narration('The next morning, Mako put a copy of the ship’s report on the desk beside Surge’s storm log. The old report mentioned the ward staying lit. It didn’t mention Ellis or Mako.'),
      speech(surge, 'Neither of you made it into the report?'),
      speech(mako, 'Ellis couldn’t put his boots on for a month. I told the officer mine was just a blister.'),
      speech(surge, 'I should’ve put both of you in my statement. I can ring the old office, if you want.'),
      speech(mako, 'Ask Ellis first. And put those flooded steps in this one. I don’t want to find them like that next winter.'),
    ]),
    scene('contemplation', 'nikos-question', 'Why Is the Gym a Shelter?', 'Niko comes back for Surge’s towel and wants a look at the battle floor.', shelter, [
      speech(child, 'Mum washed your towel. Can Pikachu and I come back for a match when you open?'),
      speech(surge, 'You can. First you’ve got to learn how to stop one.'),
      speech(child, 'Even if you’re winning?'),
      speech(surge, 'Especially then. The cots still come out if the siren goes.'),
    ]),
    scene('contemplation', 'civilian-protocol', 'The New Card', 'Hana and Mako help Surge replace the shelter instructions.', shelter, [
      narration('Hana laid the old instruction cards on the desk. Surge took a pencil to the line about following the posted route.'),
      speech(surge, 'If your way’s blocked, call hold and say where you are. That fit on the card?'),
      speech(nurse, 'Yes. Who waits for you to answer?'),
      speech(surge, 'Nobody. If you see it, you call it. I’ll stop too.'),
      speech(mako, 'Print that last bit extra large for the battle floor.'),
    ]),

    scene('resolution', 'league-assessment', 'Controlled Power', 'The steward comes back to test the shelter and the Gym separately.', shelter, [
      speech(steward, 'I watched the shelter drill with Hana this morning. Your runner found the blocked door and called it before I’d even started my watch.'),
      speech(surge, 'Good. We moved the cot rack too. You can get one all the way out now.'),
      speech(steward, 'I checked. That leaves the match. Is the floor free?'),
      speech(mako, 'It is until Hana needs it.'),
      speech(surge, 'You heard him. Let’s go.'),
    ]),
    battle('resolution', 'league-assessment'),
    scene('resolution', 'thunder-licence', 'Leader of Vermilion Gym', 'The League approves the Gym and keeps the storm shelter in the licence.', shelter, [
      speech(steward, 'I’m signing off on the permanent licence. The city wants the shelter written into it, with Hana and the harbour team reviewing it before storm season.'),
      speech(surge, 'Put them both down. They’ll tell you if I miss anything.'),
      speech(nurse, 'You’ve missed the cots by the north wall. Grab the other end?'),
      speech(surge, 'Yep. Leave the first two out. We’ve still got people coming back for their things.'),
    ]),
    scene('resolution', 'first-challenger', 'A Battle With a Stop Word', 'Niko and Pikachu are first on the floor when the Gym opens.', shelter, [
      speech(surge, 'One rule before we start. Either of us can call hold.'),
      speech(child, 'Hold.'),
      speech(surge, 'Ready to try it for real?'),
      speech(child, 'No, I mean hold. Pikachu’s still on my foot.'),
      narration('Surge lowered his Poké Ball and waited for Pikachu to hop down.'),
    ]),

    scene('reflection', 'when-thunder-returns', 'A Different Voice', 'A summer storm interrupts a Gym challenge.', shelter, [
      narration('The next summer, thunder rolled over Vermilion halfway through a match. Surge called hold and waited for the challenger to recall her Pokémon.'),
      speech(surge, 'Mako, how’s the east bank?'),
      speech(mako, 'Dry for now. I’d close that side before people start coming in.'),
      speech(surge, 'Do it. Hana, where do you want the first cots?'),
      speech(nurse, 'By the generator wall. I’ve got someone coming in who needs their nebuliser.'),
    ]),
    scene('reflection', 'after-the-thunder', 'Lights Along the Harbour', 'Surge and Mako wait for Hana to call the all-clear.', streets, [
      narration('The lights stayed on across the harbour. Mako set two mugs on the seawall and slid Surge’s away from the edge.'),
      speech(mako, 'Think we can put the cots away?'),
      speech(surge, 'Hana hasn’t called yet.'),
      narration('Mako took a sip. Neither of them moved.'),
    ]),
  ],
}
