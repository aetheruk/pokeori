import type { KantoGymChronicleStory } from '../types'
import { battle, character, game, narration, scene, speech, trainer } from '../helpers'

const room = '/backgrounds/chronicle-sabrina-childhood-room.avif'
const mind = '/backgrounds/chronicle-sabrina-quiet-mindscape.avif'
const lab = '/backgrounds/chronicle-sabrina-teleport-lab.avif'
const dojo = '/backgrounds/gym-fighting.avif'
const sabrina = character('Sabrina', trainer('gym-kanto-sabrina'))
const young = character('Younger Sabrina', trainer('chronicle-young-sabrina'))
const mother = character('Mother', trainer('chronicle-sabrina-mother'))
const father = character('Father', trainer('chronicle-sabrina-father'))
const orla = character('Dr Orla', trainer('chronicle-orla'))
const venn = character('Director Venn', trainer('chronicle-venn'))
const koichi = character('Koichi', trainer('chronicle-koichi'))

export const sabrinaChronicleStory: KantoGymChronicleStory = { sequence: [
  scene('backstory', 'the-spoon-before-it-falls', 'Before the Sound', 'At breakfast, Sabrina answers something nobody has said aloud.', room, [
    speech(young, 'The handle\'s hot.'),
    speech(father, 'I know. I haven\'t touched it yet.'),
    speech(young, 'I can move the spoon if you like.'),
    narration('The spoon slid off the saucer. Her father\'s chair scraped back before it hit the floor.'),
    speech(mother, 'Could you hear me just then?'),
    speech(young, 'Yes. I\'m sorry about the tea.'),
  ]),
  scene('backstory', 'the-quiet-room', 'A Room Made Empty', 'Sabrina\'s parents clear a room for her at the end of the hall.', mind, [
    narration('They took out the clock first. Then the mirror, the coat hooks and the chair with the metal legs. The light still buzzed.'),
    speech(mother, 'Would you like the door a little way open?'),
    speech(father, 'It\'ll be quieter shut.'),
    speech(young, 'Can I keep the square cushion? I can look at the corners.'),
  ]),
  game('backstory','hold-the-focus-pattern'),
  scene('backstory','orlas-visit','The Researcher Who Asks','Dr Orla is the first adult to ask permission before running any test.',room,[
    speech(orla,'I study psychic perception. I have three exercises, and you can refuse any or all of them.'),
    speech(young,'If I say no, will you think I wasted your trip?'),
    speech(orla,'Probably. You are allowed to disappoint me.'),
    speech(young,'Nobody says that.'),
    speech(orla,'Then that is a problem with adults.'),
  ]),
  scene('backstory', 'the-silph-offer', 'An Extra Socket', 'Silph can let Sabrina use a receiver she couldn\'t get at home.', lab, [
    speech(venn, 'The small room is yours on Tuesdays. Nobody else needs it after four.'),
    speech(sabrina, 'Who has the key?'),
    speech(venn, 'Security. And me, of course.'),
    speech(orla, 'I\'ll stay during the sessions. Put that in the booking.'),
    narration('Venn wrote her name in pencil.'),
  ]),

  scene('development', 'signals-and-shapes', 'The Second Shadow', 'Orla asks Sabrina to identify the shapes on the lab monitor.', lab, [
    speech(orla, 'Say what you see. If you hear somebody guess, wait until you can see it for yourself.'),
    speech(sabrina, 'Kadabra. Gastly. The one behind it keeps doubling.'),
    speech(venn, 'It\'s a Porygon. The system uses it to check the transfer.'),
    speech(sabrina, 'Then why are there two shadows?'),
    speech(orla, 'Let\'s finish this set. Then you can show me which one moved.'),
  ]),
  game('development','find-the-true-shape'),
  scene('development','porygon-between-terminals','The First Split Signal','Sabrina detects a Porygon that has not finished arriving at either terminal.',lab,[
    narration('The receiver showed a successful transfer. Sabrina heard the same thought coming from both terminals: a simple request to finish becoming somewhere.'),
    speech(sabrina,'Porygon is still in the signal.'),
    speech(venn,'Both terminals report empty.'),
    speech(orla,'The instruments only see what they\'re calibrated for. Sabrina, where does it feel strongest?'),
    speech(sabrina,'It\'s not an echo. It\'s the same. It hasn\'t finished going anywhere.'),
  ]),
  game('development','enter-the-quiet-room'),
  scene('development', 'the-extraction-plan', 'A Door Held Open', 'Sabrina asks Orla to keep the nearer terminal open.', mind, [
    speech(sabrina, 'It keeps trying to come through both. Shut the far receiver. Leave this one lit.'),
    speech(venn, 'Will it come out here?'),
    speech(sabrina, 'I don\'t know. Put the staff behind the glass. If it comes out fighting, I\'ll keep it away from the cable.'),
    speech(orla, 'If you want out, say my name. I\'ll cut the feed from here.'),
  ]),
  battle('development','unstable-porygon'),

  scene('conflict', 'the-successful-demonstration', 'Porygon at the Near Terminal', 'Porygon emerges, and Venn asks whether anyone filmed it.', lab, [
    narration('Porygon\'s outline settled at the near terminal. It backed away from Kadabra and bumped against the warm case. Orla unplugged the far receiver.'),
    speech(venn, 'Did we capture the last thirty seconds?'),
    speech(orla, 'I\'m getting her some water.'),
    speech(sabrina, 'Leave the light on where it came through. It keeps looking there.'),
    narration('Venn was already outside, asking someone to find the camera tape.'),
  ]),
  scene('conflict', 'the-locked-session', 'Thursday\'s Booking', 'Sabrina notices that the new appointment was made without her.', room, [
    narration('Someone had put Thursday\'s appointment beside Sabrina\'s dinner plate. Her father\'s signature was in the box marked AUTHORISED.'),
    speech(sabrina, 'I said Tuesday only.'),
    speech(father, 'They\'re bringing the engineers in. They can\'t all do Tuesday.'),
    speech(sabrina, 'Then ask me. They know my number.'),
    narration('Her father put the paper back in the envelope. He didn\'t pick up the phone.'),
  ]),
  scene('conflict', 'orla-removed', 'Outside the Lab', 'Orla\'s badge doesn\'t work at Sabrina\'s next appointment.', lab, [
    narration('Orla tried her badge twice. The reader flashed red.'),
    speech(orla, 'You took me off the booking.'),
    speech(venn, 'We moved things around. Her father is with her.'),
    speech(orla, 'Did you leave my chair?'),
    narration('Venn looked through the window. Someone had wheeled the chair into the equipment bay.'),
  ]),
  scene('conflict','every-thought-at-once','The Room Breaks Open','The lab activates before Sabrina gives permission and every thought in the room arrives at once.',mind,[
    narration('The receivers activated before Sabrina gave permission. Every thought in the lab arrived at once: Venn\'s fear of losing the contract, her father\'s shame, her mother\'s desperate wish for an ordinary daughter, Orla\'s plan to cut the power.'),
    speech(sabrina,'Everyone stop-'),
    speech(father,'Sabrina, we are here.'),
    speech(sabrina,'I know. That\'s the problem.'),
    narration('Glass rose from the consoles and hung in the air. Porygon cried from the inactive terminal.'),
  ]),
  scene('conflict', 'the-stop-word', 'Koichi in the Hall', 'Koichi waits at the lab door until Sabrina can answer him.', lab, [
    speech(koichi, 'Sabrina? It\'s me. Can I come as far as the table?'),
    narration('She nodded. He stayed in the doorway.'),
    speech(koichi, 'I can\'t see you from here.'),
    speech(sabrina, 'Yes. The table. Don\'t touch the receiver.'),
    narration('He came as far as the table and set both hands down where she could see them.'),
  ]),
  scene('conflict','silph-door-closes','A Contract Refused','Sabrina ends the research relationship and tells her father he can come if he stops deciding for her.',lab,[
    speech(venn,'Without Silph equipment, episodes like this will come back.'),
    speech(sabrina,'This episode happened because you switched it on.'),
    speech(father,'We are leaving.'),
    speech(sabrina,'Don\'t say \'we.\' You can come if you want, but I\'m making my own decisions from here.'),
    speech(orla,'I have copied the consent records. Silph will answer for the breach.'),
  ]),

  scene('contemplation', 'family-in-the-dojo', 'Three Cups', 'Sabrina lets her parents come as far as the dojo.', dojo, [
    speech(father, 'They asked if they\'d be able to put the receiver in our house. I thought if you could sleep again, the rest could wait.'),
    speech(sabrina, 'Did you ask them what it would do when I said stop?'),
    speech(father, 'No.'),
    narration('Her mother set down three cups. The third landed well within Sabrina\'s reach.'),
    speech(mother, 'May I sit?'),
    speech(sabrina, 'There, by the door.'),
  ]),
  scene('contemplation','koichis-offer','Rules for a Focus Battle','Koichi offers to train with Sabrina and gives her control over every condition.',dojo,[
    speech(koichi,'The Fighting Dojo cannot quiet other minds. We can give you one opponent who says what he is going to do before he does it.'),
    speech(sabrina,'You announce your attacks?'),
    speech(koichi,'Until you ask me not to. You control the distance, the length, and the stop word.'),
    speech(sabrina,'And if I hear you worrying that I am dangerous?'),
    speech(koichi,'Then that is my problem to deal with, not yours.'),
  ]),
  battle('contemplation','koichis-focus-test'),
  scene('contemplation','not-cured','A Mind Still Crowded','The training helps Sabrina hold focus longer but does not stop her hearing the crowd.',dojo,[
    speech(koichi,'You held focus longer today.'),
    speech(sabrina,'I also heard every spectator wondering if I would lose control.'),
    speech(koichi,'You don\'t have to feel fine about it yet.'),
    speech(sabrina,'People want to hear it\'s fixed.'),
    speech(orla,'So we build something that works over time, not something with a tidy finish.'),
  ]),

  scene('resolution', 'saffron-proposal', 'The Spare Key', 'Sabrina shows Orla the floor plan for the new Gym.', mind, [
    speech(orla, 'You\'ve got two doors on this room.'),
    speech(sabrina, 'If there\'s only one, people stand in it.'),
    speech(orla, 'And who gets the spare key?'),
    narration('Sabrina drew a line through the lock on the plan.'),
  ]),
  scene('resolution', 'league-hearing', 'The Hearing', 'Sabrina catches herself answering before the panel asks.', lab, [
    speech(sabrina, 'No, I don\'t expect the League to pay for Silph\'s equipment.'),
    narration('The examiner looked up. His question was still halfway down the page.'),
    speech(orla, 'Let him ask it, Sabrina.'),
    speech(sabrina, 'Sorry. Start again.'),
    narration('The examiner put a line through the question and asked a different one.'),
  ]),
  scene('resolution','the-marsh-licence','Leader of Saffron Gym','Sabrina receives the licence and adds a clause that she herself can be corrected.',mind,[
    narration('The licence required independent review, documented consent, and a permanent right for challengers to end psychic exercises. Sabrina added a fourth clause in her own hand: the Leader may be corrected.'),
    speech(mother,'Are you happy?'),
    speech(sabrina,'I\'m tired. And relieved. The anger is still there but it\'s quieter.'),
    speech(father,'Can we visit tomorrow?'),
    speech(sabrina,'Ask me tomorrow.'),
  ]),
  scene('resolution','first-session','The Door Stays Open','Sabrina opens her first session by asking the challenger whether they consent to her reading their moves.',mind,[
    speech(sabrina,'I can sense the shape of your next move. Do you consent to that being part of the battle?'),
    speech(koichi,'The challenger may say no.'),
    speech(sabrina,'Koichi, they know. Give them time.'),
    narration('The challenger considered the open door, then set a limit. Sabrina repeated it back before the first command.'),
  ]),

  scene('reflection','orlas-charter','The Rules Remain After the People','Orla tells Sabrina the consent charter has been adopted by Silph.',lab,[
    speech(orla,'Silph adopted the charter after the inquiry. Venn calls it administratively burdensome.'),
    speech(sabrina,'Then it is probably doing work.'),
    speech(orla,'Your name is not on it, as you asked.'),
    speech(sabrina,'Good. The policy should protect people whether they know who I am or not.'),
  ]),
  scene('reflection', 'a-quieter-room', 'Not Empty', 'Koichi waits outside the room Sabrina built at the Gym.', mind, [
    narration('There was no lock on the quiet room door. Koichi knocked on the frame.'),
    speech(koichi, 'Would you like me to stay?'),
    speech(sabrina, 'Outside\'s fine. And stop trying to think about turnips.'),
    speech(koichi, 'I\'ve moved on to carrots.'),
    narration('Sabrina pulled the door almost shut. She left enough of a gap to see his shoe.'),
  ]),
] }
