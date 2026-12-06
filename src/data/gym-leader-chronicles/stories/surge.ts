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
    scene('backstory', 'storm-transport', 'Below Deck', 'A storm knocks out the power on a hospital transport. Two patients are still below deck.', transport, [
      narration('Years before he ran Vermilion Gym, Surge was on a hospital ship bringing wounded people and Pokémon home. One night, a wave knocked him off his feet. By the time he got up, the ward lights were out.'),
      speech(mako, 'Two stretchers still down there. They can’t get either one up the ladder in the dark.'),
      speech(surge, 'Can you get the lights back on?'),
      speech(mako, 'From the switch at the bottom of the east stairs. Not much of those stairs left above water.'),
    ]),
    scene('backstory', 'voices-below-deck', 'The East Stairs', 'Mako wants to try the upper hatch. Surge sends him down the stairs.', transport, [
      speech(mako, 'Give me a minute. I can get at the switch from the upper hatch.'),
      speech(surge, 'Is it clear?'),
      speech(mako, 'I don’t know yet.'),
      narration('Below them, somebody yelled for a light. Surge turned his torch towards the sound. It barely reached the bottom of the stairs.'),
      speech(surge, 'Take Ellis. Go down the stairs. I’ll be here when you come back.'),
    ]),
    scene('backstory', 'the-cost-of-ninety-seconds', 'Both of Them', 'The ward lights come back. The men Surge sent down don’t come back with the stretchers.', transport, [
      narration('The switch worked. Both stretchers came up. Mako and Ellis didn’t.'),
      narration('Surge found them on the bottom landing. A cable had come loose and hit Ellis on the way back. Mako had pulled him out from under it. His sleeve was burned to his arm.'),
      speech(surge, 'Mako. Can you stand?'),
      speech(mako, 'I can walk. You’ll have to carry him.'),
      narration('The commendation came in the post three months later. It thanked Surge for saving everyone in the ward. He read it twice, then put it in a drawer.'),
    ]),
    scene('backstory', 'vermillion-contract', 'A Place to Go', 'Nurse Hana needs somewhere to take her patients when the harbour floods.', streets, [
      narration('Years later, the League was looking for someone to reopen Vermilion Gym. Surge asked Mako, who worked on the harbour now, to look over the building with him. Mako brought Nurse Hana.'),
      speech(nurse, 'Last winter I had to carry three patients upstairs when the water came in. Two of them couldn’t walk. This place is uphill. Does the generator work?'),
      speech(mako, 'It will by Thursday.'),
      speech(steward, 'I can give you a temporary Gym licence. If you’re offering Hana the building in a storm, I need to see that work before I make it permanent.'),
      speech(surge, 'You’ve got the building, Hana. Come show me where you want the beds.'),
    ]),

    scene('development', 'gym-and-shelter', 'Try It With a Cot', 'Hana and Surge try moving a cot across the new battle floor.', shelter, [
      speech(nurse, 'This is where we’d bring anyone who can’t walk. Can you take the other end?'),
      narration('They got the cot halfway around the battle barrier. The back wheel stuck.'),
      speech(surge, 'Hang on. I measured that gap.'),
      speech(nurse, 'I bet you did. Lift your end a bit higher.'),
      narration('They got it through. Surge pulled the barrier out of its sockets and left it against the wall.'),
    ]),
    scene('development', 'makos-drill', 'While the Match Is On', 'Mako helps test how fast they can clear the floor during a match.', shelter, [
      speech(mako, 'You want to tell me when the practice siren goes off?'),
      speech(nurse, 'No. I want you both looking at your Pokémon when you hear it. I’ll be at the doors with a cot.'),
      speech(surge, 'All right. You’re up, Mako. Give me a match worth interrupting.'),
    ]),
    battle('development', 'makos-drill'),
    scene('development', 'after-the-drill', 'The Door Is Shut', 'The floor clears, but the keys are at the wrong door.', shelter, [
      speech(nurse, 'Floor’s clear. Why isn’t anyone opening the delivery door?'),
      speech(surge, 'I sent the runner round to the front with the keys.'),
      speech(mako, 'The front door’s meant to be flooded. That was your bit of tape.'),
      narration('Through the glass he could see the runner trying to get his attention. One hand was pointing at the tape. The other held the keys.'),
      speech(surge, 'Right. Let her in. Hana, show us where you’d have gone.'),
    ]),
    scene('development', 'warning-siren', 'Come Up to the Gym', 'This time the siren is real. The clinic needs a lit route up the hill.', streets, [
      narration('Rain filled the gutters before they’d put the practice cot away. Then came the real siren. The streetlights went out all the way down to the harbour.'),
      speech(nurse, 'The clinic’s taking in water. They’re bringing my patients up, but they can’t see the steps.'),
      speech(mako, 'I can get the lights on the hill running from the upper line. Come help me with the board.'),
      speech(surge, 'Hana, keep a bed by the door. We’ll light the way up.'),
    ]),
    game('development', 'restore-the-east-grid'),

    scene('conflict', 'blackout', 'No Power in the Ward', 'The patients make it inside, but their beds have no power.', shelter, [
      narration('The lights came on up the hill. Hana wheeled the last cot across the battle floor herself. She plugged in Growlithe’s oxygen machine. Nothing happened.'),
      speech(nurse, 'He’s still got the portable tank. I need that machine running before it runs out.'),
      narration('The Gym’s generator had lit the battle floor, but the ward and the side rooms were still dark. Someone opened a door and a spooked Voltorb rolled between the cots.'),
      speech(nurse, 'Close the doors. We’ll get them out a room at a time. Listen first so we know what we’re walking into.'),
    ]),
    game('conflict', 'voices-in-the-dark'),
    scene('conflict', 'mako-refuses-an-order', 'Not Down There', 'Hana has the side rooms clear. The generator won’t reach the ward until Mako gets to the panel outside.', shelter, [
      narration('Hana cleared the side rooms and got the patients settled. Mako came up from the generator room with rainwater dripping off his boots.'),
      speech(mako, 'The generator’s only feeding the hall. The switch for the ward’s stuck. I have to get to the panel outside.'),
      speech(surge, 'East stairs. Here, take my torch.'),
      speech(mako, 'Shine it down there yourself.'),
      narration('The beam caught water where the steps should have been. Surge kept looking for the bottom step. He couldn’t see it.'),
      speech(surge, 'All right. We’re not going down there.'),
    ]),
    scene('conflict', 'ask-the-room', 'The Way We Came In', 'Niko knows another way to the landing.', shelter, [
      speech(child, 'We came over a ramp. Mum had the buggy. Is that the same place?'),
      speech(surge, 'Where did you come in?'),
      speech(child, 'The big door in the back. Pikachu didn’t want to walk over the metal bit. I had to carry him.'),
      speech(mako, 'The loading ramp. That puts us on the landing without touching the stairs.'),
      speech(surge, 'Show me from here, kid. Mako, you tell me where to put my feet.'),
      speech(child, 'Take Pikachu. He knows the ramp. He can show Magnemite where to go.'),
    ]),
    game('conflict', 'cross-the-substation'),
    scene('conflict', 'magneton-at-the-bank', 'Off the Panel', 'A frightened Magneton won’t let Mako near the panel.', streets, [
      narration('Pikachu and Magnemite made it past the debris. At the far end of the ramp, a Magneton was clamped to the cabinet, trembling. It threw sparks every time Mako took a step.'),
      speech(mako, 'I can’t even get the door open with it there.'),
      speech(surge, 'I’ll get it to look at me. You stay back till we’ve made some room.'),
      speech(mako, 'Don’t chase it over the rail. Give it somewhere dry to land.'),
    ]),
    battle('conflict', 'substation-magneton'),
    scene('conflict', 'lights-return', 'Take Your Time', 'Mako restores power to the ward. Hana can put Growlithe back on the machine.', streets, [
      narration('Magneton let go and floated down the ramp. Mako got the ward back on the generator. Inside the Gym, the lights came on one row at a time.'),
      speech(nurse, 'There we go. Easy, boy.'),
      narration('Growlithe stopped trying to sit up. He put his chin on the blanket.'),
      speech(surge, 'How close was it?'),
      speech(nurse, 'Close enough. Hold this while I get him a fresh blanket.'),
    ]),

    scene('contemplation', 'the-commendation', 'The Names on the Page', 'Surge asks Mako to look over the storm report.', shelter, [
      narration('Surge brought Mako the storm report the next morning. Mako read as far as the line about the east stairs and put the page down.'),
      speech(mako, 'You could’ve left that out. We didn’t go down them.'),
      speech(surge, 'I told you to. I left that part out of my report on the ship.'),
      speech(mako, 'I remember.'),
      speech(surge, 'I know. I’m sorry I sent you down there. I’m sorry I left you and Ellis out of it.'),
      narration('Mako picked up the report again. Surge waited while he finished reading.'),
    ]),
    scene('contemplation', 'nikos-question', 'Can We Come Back?', 'Niko wants to know whether the Gym will still open.', shelter, [
      speech(child, 'Mum says they’re keeping the cots. Does that mean there’s no Gym?'),
      speech(surge, 'There’s a Gym. Mako’s already asking for a rematch.'),
      speech(child, 'Can I go after him?'),
      speech(surge, 'Sure. Bring Pikachu. He can use the front door this time.'),
    ]),
    scene('contemplation', 'civilian-protocol', 'Move the Keys', 'Hana moves the shelter keys somewhere she can reach them herself.', shelter, [
      speech(nurse, 'I’m moving the keys to the desk. I don’t want to send a runner looking for them again.'),
      speech(surge, 'Want a spare cut?'),
      speech(nurse, 'Two. One for the clinic and one for whoever closes up at night.'),
      speech(mako, 'And take the stair route off the card. The ramp’s quicker even when it’s dry.'),
      speech(surge, 'Done. Want to walk it once before the steward gets here?'),
    ]),

    scene('resolution', 'league-assessment', 'The League Comes Back', 'The steward has seen Hana run the shelter. Now she wants to see the Gym.', shelter, [
      speech(steward, 'Hana got a cot from the ramp to the ward without me having to ask anyone to move. It didn’t look like that last time.'),
      speech(surge, 'No. I was very proud of those barriers.'),
      speech(steward, 'I’m glad you’re over it. I’ve brought my team. Have you got time for a match?'),
      speech(surge, 'Hana?'),
      speech(nurse, 'I’ve got my keys. Go on.'),
    ]),
    battle('resolution', 'league-assessment'),
    scene('resolution', 'thunder-licence', 'Leader of Vermilion Gym', 'The Gym gets its permanent licence. It stays open as a storm shelter.', shelter, [
      speech(steward, 'You’re cleared to open. Hana keeps a key. That’s in writing.'),
      speech(surge, 'Good. Put Mako down for a copy, too.'),
      speech(nurse, 'Surge, I need you by the door a minute.'),
      speech(surge, 'Another cot?'),
      speech(nurse, 'Growlithe’s walking out. Thought you might want to see.'),
    ]),
    scene('resolution', 'first-challenger', 'Just a Second', 'Niko and Pikachu come back for their match.', shelter, [
      speech(surge, 'You ready, Niko?'),
      speech(child, 'Pikachu isn’t.'),
      narration('Pikachu was sitting on Niko’s shoe, rubbing his face with both paws. Surge put his Poké Ball back in his pocket.'),
      speech(surge, 'Let me know when he is.'),
    ]),

    scene('reflection', 'when-thunder-returns', 'The Next Storm', 'Months later, a siren interrupts a Gym match.', shelter, [
      narration('The next storm blew in during a match. The siren went just as Surge’s Raichu had the other Pokémon backed up against the line.'),
      speech(surge, 'That’s the siren. Pick up where we left off tomorrow?'),
      narration('The challenger recalled her Pokémon. Hana was already at the delivery door with her keys.'),
      speech(surge, 'Where do you need me?'),
      speech(nurse, 'Other end of the cot.'),
    ]),
    scene('reflection', 'after-the-thunder', 'A Seat by the Door', 'Mako and Surge take a breather when the last patient goes home.', streets, [
      narration('The lights stayed on that night. After the last patient went home, Mako sat down by the delivery door. Surge came over with two mugs.'),
      speech(mako, 'You can sit, you know. I’ll hear the door if it goes.'),
      narration('Surge handed him a mug and sat down.'),
    ]),
  ],
}
