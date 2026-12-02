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
    scene('backstory', 'storm-transport', 'The Last Transport', 'Lightning knocks out every instrument on the transport, and Surge has to keep the medical deck powered.', transport, [
      narration('Years before Vermilion knew him as a Gym Leader, Surge worked aboard a storm transport that carried field medics and wounded Pokemon. Lightning turned the sea white. Then every instrument on the bridge failed at once.'),
      speech(mako, 'Main power is gone. I am trying to isolate the backup cells, but they are flooding faster than I can keep up.'),
      speech(surge, 'Then stop trying to save the whole board. Give me one live route to the medical deck and kill everything else.'),
      speech(mako, 'That means we lose navigation.'),
      speech(surge, 'For ninety seconds. The people below do not have ninety seconds to spare.'),
    ]),
    scene('backstory', 'voices-below-deck', 'The Voice Below', 'Mako can still hear the medical deck through the failed intercom.', transport, [
      narration('The intercom died mid-word. Mako put his ear against the speaking tube instead.'),
      speech(mako, 'They\'re asking for ninety seconds. Enough to move the patients off the wet deck.'),
      speech(surge, 'They get ninety. What\'s still on the second feed?'),
      speech(mako, 'The lights and the hatch winch. I won\'t have either if you send me now.'),
      speech(surge, 'Take my torch. Go.'),
    ]),
    scene('backstory', 'the-cost-of-ninety-seconds', 'A Route Kept Alive', 'The transport makes port, but the burns Mako carries show what those commands cost.', transport, [
      narration('The medical deck kept its power. Navigation came back one hundred and twelve seconds later. Two crewmen were burned crossing the conduit, including Mako, who followed the order before he could question it.'),
      speech(mako, 'We made port. That is what the report will say.'),
      speech(surge, 'That is what matters.'),
      speech(mako, 'We made port, sure. But two of us ended up in the burn ward to do it.'),
      narration('Surge received a commendation. He kept it in a drawer, and kept giving orders in exactly the same voice.'),
    ]),
    scene('backstory', 'vermillion-contract', 'A Civilian Posting', 'Vermilion hires the decorated veteran to modernise its unreliable grid.', streets, [
      speech(steward, 'The harbour needs someone who understands electricity. The League also needs someone to reopen Vermilion Gym after the last Leader retired.'),
      speech(surge, 'You want a soldier running a gym.'),
      speech(steward, 'I want someone who can control power. Whether you can handle civilians is part of the test.'),
      speech(mako, 'I have taken the harbour maintenance contract. If you take the gym, we work together again.'),
      speech(surge, 'This time nobody has to cross a burning deck.'),
      speech(mako, 'That almost sounds like hope. I will take it.'),
    ]),

    scene('development', 'gym-and-shelter', 'Two Uses for One Building', 'Surge turns the old Gym into both a challenge hall and a storm shelter.', shelter, [
      narration('The old Gym had thick walls, its own generator, and enough open floor for cots. Surge drew a battle circuit on one side and marked emergency lanes on the other.'),
      speech(surge, 'Clear weather, trainers learn to handle Electric types. When a storm warning goes out, we fold the barriers back and this floor becomes a shelter.'),
      speech(nurse, 'People will come in with babies, medication, frightened Pokemon, and no interest in military lines.'),
      speech(surge, 'Lines keep the exits clear.'),
      speech(mako, 'Panicking people ignore lines on a floor, Surge. They need to know where they are going.'),
    ]),
    scene('development', 'makos-drill', 'The Drill as Written', 'Mako is running the opposition while Hana takes the shelter clock.', shelter, [
      speech(mako, 'Two score sheets. I run the opposing team. Hana times the mock outage.'),
      speech(surge, 'If I put your Voltorb down, the exercise ends.'),
      narration('Hana set a second stopwatch beside the one on the referee\'s table.'),
      speech(nurse, 'This one doesn\'t.'),
    ]),
    battle('development', 'makos-drill'),
    scene('development', 'after-the-drill', 'Four Minutes', 'The battle is over. Hana\'s clock is still running.', shelter, [
      speech(surge, 'Match. How long?'),
      speech(nurse, 'Two minutes for the match. Four without medical power.'),
      speech(surge, 'That can\'t be right.'),
      speech(mako, 'The runner changed routes. She saw the marked stairs were blocked. You sent her back.'),
      speech(nurse, 'She\'s still out there, by the way. Can I tell her she can stop?'),
    ]),
    scene('development', 'warning-siren', 'Weather From the East', 'A real storm arrives before the disputed shelter plan is revised.', streets, [
      narration('The siren went off that same afternoon. A storm crossed the harbour faster than anyone predicted, shoving cranes into their locks and sending market stalls skidding down the street.'),
      speech(surge, 'Open the shelter. Mako, generator. Hana, medical against the north wall.'),
      speech(mako, 'The east substation is already reporting unstable frequency.'),
      speech(surge, 'It can wait until everyone is inside.'),
      speech(mako, 'If it drops, the whole east side goes dark on us.'),
    ]),
    game('development', 'restore-the-east-grid'),

    scene('conflict', 'blackout', 'After the Thunder', 'The repaired circuit fails elsewhere and Vermilion goes dark.', streets, [
      narration('The east grid came back for eleven minutes. Then a transformer blew past the repaired section. The darkness rolled block by block toward the harbour, with alarms and Pokemon cries following it.'),
      speech(surge, 'Shelter team, blackout protocol. Yellow lane to the west wall. Nobody stops in the entrance.'),
      speech(child, 'My Pikachu ran toward the substation! It hates thunder, and it thinks the wires are calling it!'),
      speech(surge, 'You stay here. I will send someone.'),
      speech(child, 'Who? Everyone you send already has a job.'),
    ]),
    game('conflict', 'voices-in-the-dark'),
    scene('conflict', 'mako-refuses-an-order', 'Not This Time', 'The trench is already under water when Surge reaches for the old plan.', shelter, [
      speech(surge, 'Mako, east bank. Take my torch.'),
      speech(mako, 'No. Look at the water coming up through the grating.'),
      speech(surge, 'I need someone on that switch.'),
      speech(mako, 'Then give me somewhere dry to stand. I\'m not crossing on a ladder again.'),
      narration('Surge had the torch halfway out of its clip. Mako didn\'t put his hand out for it.'),
    ]),
    scene('conflict', 'ask-the-room', 'The Loading Ramp', 'Niko knows a way around the flooded approach.', shelter, [
      speech(surge, 'All right. What can we reach from here?'),
      speech(nurse, 'The loading ramp, if we can get someone through the back. I need the dry socket for medical.'),
      speech(child, 'Pikachu and I came in that way. The bottom\'s wet. The handrail isn\'t.'),
      speech(mako, 'I can work from the landing. Give me a clear path and keep Pikachu away from the field.'),
      speech(surge, 'Show me where you turned, Niko.'),
    ]),
    game('conflict', 'cross-the-substation'),
    scene('conflict', 'magneton-at-the-bank', 'The Living Fault', 'Magneton is between the dry landing and the last switch.', streets, [
      narration('Magneton spun low over the landing. Each time it floated toward the bank its magnets snapped back toward the live field.'),
      speech(mako, 'I can get to the switch if you pull it off the landing.'),
      speech(surge, 'I\'ll take it from here. Stay where I can see you.'),
      speech(mako, 'I was planning to.'),
    ]),
    battle('conflict', 'substation-magneton'),
    scene('conflict', 'lights-return', 'The First Circuit', 'Hana checks the medical socket before anyone calls the grid fixed.', streets, [
      narration('Magneton dropped onto the rubber mat. Mako got to the switch and cut the field. A strip of windows lit up across the harbour.'),
      speech(nurse, 'Medical\'s back. Leave the other sockets alone a minute.'),
      speech(child, 'Can Pikachu come off the shelf yet?'),
      speech(surge, 'Yeah. Give him my dry towel. Mako?'),
      speech(mako, 'I\'m here.'),
      speech(surge, 'I know. I was going to hand you that bloody torch again.'),
    ]),

    scene('contemplation', 'the-commendation', 'The Sentence in the Report', 'Mako has kept a copy of the transport paperwork.', shelter, [
      narration('Mako unfolded the report where the commendation cut across the page. The medical deck was marked restored. The box for injuries was empty.'),
      speech(surge, 'They didn\'t put you in.'),
      speech(mako, 'I told them it was a blister. I wanted to get off the ship.'),
      speech(surge, 'Want me to ring the old office?'),
      speech(mako, 'I want you to buy a ramp that doesn\'t flood.'),
    ]),
    scene('contemplation', 'nikos-question', 'Why Is the Gym a Shelter?', 'A child asks for an explanation no regulation required.', shelter, [
      speech(child, 'If this is a Pokemon Gym, why are there cots behind the battle wall?'),
      speech(surge, 'Because when a hurricane hits, people need a roof, not a battle arena.'),
      speech(child, 'Then why make challengers practise switches and warning calls?'),
      speech(surge, 'Because out in a real storm, quick reflexes and clear calls keep you alive.'),
      speech(child, 'That sounds like something you would put on a sign.'),
      speech(surge, 'You may have a future in regulations, kid.'),
    ]),
    scene('contemplation', 'civilian-protocol', 'The New Card', 'Hana crosses a line off the shelter instructions.', shelter, [
      narration('Hana brought the new call sheet to the cot rack. The first draft still said follow the posted route.'),
      speech(nurse, 'It\'s wrong as soon as the first stair floods. Where do I write that?'),
      speech(surge, 'Top line. If it floods, call hold and tell us where you are.'),
      speech(mako, 'Do they need your permission to call hold?'),
      speech(surge, 'No. Put that on the card before we print it.'),
    ]),

    scene('resolution', 'league-assessment', 'Controlled Power', 'The League tests the Gym Surge rebuilt from the blackout.', shelter, [
      speech(steward, 'Your assessment covers battle command and a simulated shelter fault. I am told your staff are allowed to contradict you.'),
      speech(surge, 'They are required to when the situation calls for it.'),
      speech(mako, 'For the record, we were doing that before it was required.'),
      speech(steward, 'Then the candidate may have learned something.'),
      speech(surge, 'Do not write that down until after the battle.'),
    ]),
    battle('resolution', 'league-assessment'),
    scene('resolution', 'thunder-licence', 'Leader of Vermilion Gym', 'Surge receives a licence conditioned on the shelter remaining part of the Gym.', shelter, [
      speech(steward, 'The League recognises Vermilion Gym under Leader Surge. The shelter and the civilian review board stay part of the licence.'),
      speech(surge, 'They were never bargaining pieces.'),
      speech(mako, 'He means yes.'),
      speech(steward, 'I am learning the dialect.'),
      speech(nurse, 'Then your first official duty is helping put thirty cots back in storage without shouting at the volunteers.'),
    ]),
    scene('resolution', 'first-challenger', 'A Battle With a Stop Word', 'Vermilion\'s first challenger is taught how to interrupt the Leader.', shelter, [
      speech(surge, 'Before we start, either of us can call hold. Say the word back so I know you heard it.'),
      speech(child, 'Hold.'),
      speech(surge, 'Louder.'),
      speech(child, 'Hold!'),
      speech(mako, 'There. You have learned the first technique Surge never mastered in the service.'),
      speech(surge, 'The second is surviving his commentary.'),
    ]),

    scene('reflection', 'when-thunder-returns', 'A Different Voice', 'A summer storm rolls in during a full Gym challenge, and the shelter opens before the siren.', shelter, [
      narration('The next summer, thunder rolled over Vermilion in the middle of a full Gym challenge. Surge stopped the match before the siren and opened the shelter partitions.'),
      speech(surge, 'Mako, what do you see on the east bank?'),
      speech(mako, 'Stable for now. I would isolate it before the first people arrive.'),
      speech(surge, 'Agreed. Hana, what does medical need?'),
      narration('His voice still carried across the room. The difference was that it made room for answers.'),
    ]),
    scene('reflection', 'after-the-thunder', 'Lights Along the Harbour', 'Surge and Mako wait for Hana to call the all-clear.', streets, [
      narration('Across the harbour, the lights stayed on. Mako set two mugs on the seawall and slid Surge\'s away from the edge.'),
      speech(mako, 'Think we can take the cots down?'),
      speech(surge, 'Hana hasn\'t called.'),
      narration('Mako took a sip. Neither of them moved to the door.'),
    ]),
  ],
}
