import type { KantoGymChronicleStory } from '../types'
import { battle, character, game, narration, scene, speech, trainer } from '../helpers'

const home = '/backgrounds/chronicle-brock-family-kitchen.avif'
const gym = '/backgrounds/chronicle-brock-neglected-gym.avif'
const quarry = '/backgrounds/chronicle-brock-quarry.avif'
const annex = '/backgrounds/chronicle-brock-neglected-gym.avif'

const brock = character('Brock', trainer('gym-kanto-brock'))
const forrest = character('Forrest', trainer('chronicle-forrest'))
const flint = character('Flint', trainer('chronicle-flint'))
const mara = character('Mara', trainer('chronicle-mara'))
const taro = character('Taro', trainer('youngster'))
const twins = character('The Twins', trainer('twins'))

export const brockChronicleStory: KantoGymChronicleStory = {
  sequence: [
    scene('backstory', 'the-cold-plate', 'One Place Set', 'Forrest wants to know whether to set a place for Flint.', home, [
      narration('Flint had been gone a week. Brock was making breakfast when Forrest took down a plate for him.'),
      speech(forrest, 'Do I set Dad\'s out?'),
      speech(brock, 'Leave it in the cupboard today.'),
      speech(forrest, 'But you said Thursday. It\'s Thursday.'),
      speech(brock, 'I know. Can you get the toast? Mine\'s burning.'),
    ]),
    scene('backstory', 'a-house-in-motion', 'The Morning List', 'There\'s time to get everyone out the door if Brock lets them help.', home, [
      speech(twins, 'Brock, Geodude\'s sitting on my schoolbag again.'),
      speech(brock, 'Forrest, can you move him? I\'ve still got to do lunches.'),
      speech(forrest, 'I can do those too. Which one doesn\'t want jam?'),
      speech(twins, 'Me. I wanted jam yesterday. Today I want cheese.'),
      speech(brock, 'All right. Forrest, you take lunches. I\'ll get the bag.'),
    ]),
    game('backstory', 'share-the-morning'),
    scene('backstory', 'the-sugar-bowl', 'No Return Date', 'Forrest finds the note Brock has hidden beneath the sugar bowl.', home, [
      narration('When the last kid finally went out the door, Brock lifted the sugar bowl. Flint\'s note was folded into quarters underneath it, soft at the creases from being read too many times.'),
      speech(forrest, 'The blue bag\'s still by the door. Is that Dad\'s note?'),
      speech(brock, 'He wrote that he needed a few days. No address. Nothing about coming back on Thursday.'),
      speech(forrest, 'Then why did you tell everyone Thursday?'),
      speech(brock, 'One of the twins wouldn\'t go to bed till I gave her a day. I picked one.'),
    ]),
    scene('backstory', 'onix-does-not-eat', 'The Other Empty Room', 'At Pewter Gym, Onix waits beside Flint\'s vacant chair and refuses food.', gym, [
      narration('The Gym smelled of cold dust. A crack ran from the upper viewing rail down to the battle floor. Onix had pushed his food dish next to Flint\'s chair and left it there.'),
      speech(forrest, 'Dad always fed him from that chair.'),
      speech(brock, 'I tried sitting there yesterday. He still wouldn\'t eat.'),
      speech(forrest, 'What happens when she asks who the Leader is?'),
      speech(brock, 'I\'ll tell her Dad\'s away and I\'ve been opening up.'),
    ]),

    scene('development', 'mara-at-the-door', 'Thirty Days', 'The Pewter inspection starts with a bucket under the viewing rail.', gym, [
      speech(mara, 'What\'s the bucket for?'),
      speech(brock, 'Rain comes through above the rail. I\'ve got it on the list.'),
      speech(mara, 'And Flint?'),
      speech(brock, 'I\'ve got the keys. Ask me whatever you need to ask him.'),
      speech(mara, 'All right. Say that wall gives with thirty kids in the gallery. Which door do they go out?'),
      narration('Brock looked at the west exit. The bucket was in front of it.'),
      speech(mara, 'Move the bucket first. I can give you thirty days to get that wall fixed. When I come back, show me how you\'d clear the gallery, then we can talk about an assessment.'),
    ]),
    scene('development', 'the-letter-in-the-ledger', 'A Different Future', 'Brock brings the Gym ledger to Mara, with his letter from Celadon still inside.', annex, [
      narration('Brock opened the Gym ledger to show Mara the repair estimates. His acceptance letter for the breeding course in Celadon slipped out.'),
      speech(mara, 'Sorry. Is that yours?'),
      speech(brock, 'Yeah. I was meant to start in six weeks.'),
      speech(mara, 'Here you go. I only need the estimate for the wall.'),
      narration('Brock tucked the letter back into the ledger without folding it along the old crease.'),
    ]),
    scene('development', 'taro-kept-his-ticket', 'The Promised Challenger', 'Taro arrives with a match ticket Flint signed.', gym, [
      speech(taro, 'Is Flint here? He told me to bring this back when Mankey could come when called.'),
      speech(brock, 'He\'s away. You came all the way here for this?'),
      speech(taro, 'On the train. Mum says it\'s the last time she\'s paying for it.'),
      speech(mara, 'The gallery\'s closed. I\'m not signing off on a public match today.'),
      speech(brock, 'Could we do a practice match on the east side? Just us and you.'),
      speech(mara, 'If I can stop it from the floor and your brother clears the gallery.'),
      speech(forrest, 'There\'s one kid up there. I\'ll get her.'),
    ]),
    scene('development', 'before-the-first-command', 'Inside the White Line', 'Mara clears the east practice strip for Taro\'s match.', gym, [
      narration('Forrest cleared the gallery. Mara checked the brace a second time and moved the rope two paces farther from the west wall.'),
      speech(mara, 'Stay this side of the rope. One long whistle from me and you both stop.'),
      speech(taro, 'Good. Mankey comes back on two short ones.'),
      speech(brock, 'Then I hope he makes me work for it. Ready?'),
    ]),
    battle('development', 'first-challenger'),
    scene('development', 'stone-dust', 'The Wall Answers', 'Onix is still inside when the west brace gives.', gym, [
      narration('Taro had one Poké Ball back on his belt when something cracked above them. Onix crossed the floor and wedged his shoulder under the beam.'),
      speech(brock, 'Taro, east door. Forrest, go with him.'),
      narration('Taro whistled twice. Mankey scrambled after him.'),
      speech(mara, 'Brock, get away from the beam. We can get Onix out from the doorway.'),
      speech(brock, 'Onix. Look at me. Back up when I call you.'),
      narration('From the doorway, Brock called Onix back into his Poké Ball. The beam dropped onto the empty floor.'),
    ]),

    scene('conflict', 'the-closure-notice', 'A Door With No Badge', 'The closure notice makes Brock\'s private crisis public.', gym, [
      narration('By evening, a League closure notice covered the Gym schedule. Brock sat on the front steps, wiping dust from Onix\'s shoulder.'),
      speech(forrest, 'The twins heard someone say Dad ran away because the Gym was failing.'),
      speech(brock, 'I\'ll talk to them as soon as I\'m done here.'),
      speech(forrest, 'They\'re at the gate. I told them you\'d come over.'),
      speech(brock, 'Oh. Can you finish his shoulder? There\'s a clean rag in the bucket.'),
    ]),
    scene('conflict', 'forrest-finds-the-course', 'The Letter Opens', 'Forrest finds the letter from Celadon and asks why Brock hasn\'t replied.', home, [
      speech(forrest, 'You got in? You said they hadn\'t written back.'),
      speech(brock, 'Put it back.'),
      speech(forrest, 'Did you tell them no?'),
      speech(brock, 'I haven\'t answered.'),
      speech(forrest, 'Right. So there\'s still time to ring them?'),
    ]),
    scene('conflict', 'flint-returns', 'The Key in Flint\'s Hand', 'Flint comes home after hearing the Gym has closed.', home, [
      narration('The twins hugged Flint before he got his coat off. Once they\'d gone upstairs, he put his Gym key on the table.'),
      speech(flint, 'A driver at the quarry told me about the wall. Is everybody all right?'),
      speech(brock, 'Yeah. What quarry?'),
      speech(flint, 'The one past the north road. I took a few shifts to pay for the repairs. I told myself I\'d come back when I had enough.'),
      speech(brock, 'You could\'ve told me that. I kept checking if you\'d left another note.'),
      speech(flint, 'There\'s a phone in the office. I walked past it every day. I didn\'t know what to say to you.'),
      speech(brock, 'You could\'ve just said where you were, Dad.'),
      speech(flint, 'Yeah. I\'m sorry.'),
    ]),
    scene('conflict', 'not-an-apology-yet', 'Saturday Breakfast', 'Flint wants to start on the Gym. Brock asks him to make breakfast first.', home, [
      speech(flint, 'I know where to get stone for the wall. We could go first thing Saturday.'),
      speech(brock, 'I can\'t leave till the twins have had breakfast.'),
      speech(flint, 'I can wait.'),
      speech(brock, 'Could you make it? I\'d like one morning where I don\'t have to get up before them.'),
      speech(flint, 'Yeah. What time do they get up these days?'),
      speech(brock, 'Six, if they sleep in. And could you leave me a number that works? I tried the one on the school calendar.'),
      narration('Flint took the pencil from beside the sugar bowl and wrote his number under the old one.'),
    ]),
    scene('conflict', 'the-quarry-price', 'Stone Is Not Free', 'The foreman offers them a block for the wall if they can get it to the loading bay.', quarry, [
      narration('Flint turned up for breakfast on Saturday. Afterwards he took Brock and Forrest to the quarry, where the foreman showed them a block they could have if they moved it to the loading bay.'),
      speech(brock, 'I could split it here. Take it up in bits.'),
      speech(flint, 'Mara will want a whole block for that gap. See the boards by the bay? We can slide it that far.'),
      speech(forrest, 'There\'s a way round those barriers. I can show you from up here.'),
      speech(brock, 'Can you see the stone from there too? I won\'t be able to see past it.'),
      speech(forrest, 'Yeah. I\'ll tell you when to turn.'),
      speech(brock, 'All right. Dad, give us a hand getting it moving?'),
    ]),
    game('conflict', 'bring-home-the-stone'),
    scene('conflict', 'repair-lines', 'The Salvage Pile', 'Flint needs three sound stones from the broken wall.', gym, [
      speech(flint, 'That block will fill the big gap. For the smaller ones, we can reuse three stones from this pile.'),
      speech(brock, 'What about that one by your boot?'),
      speech(flint, 'See the crack down the side? Leave that one. Clear some of the dirt first and you\'ll see which ones are sound.'),
      narration('Flint handed Brock the light pick. Forrest cleared a space for the stones that could go back in the wall.'),
    ]),
    game('conflict', 'repair-the-gym-wall'),
    scene('conflict', 'the-repaired-line', 'A Scar in the Stone', 'Mara checks the new wall and asks Forrest to show her the way out.', gym, [
      narration('The new stone left a pale line across the old crack. Onix was eating by the wall again.'),
      speech(mara, 'The wall passed. Forrest, if I have to stop a match, how do you get everybody out?'),
      speech(forrest, 'Down the east stairs and out that door. We practised with the twins. One ran back for her jumper.'),
      speech(mara, 'Where will you stand so nobody goes back up?'),
      speech(forrest, 'By the stairs. Dad can hold the door.'),
      speech(mara, 'Show me the door. I want to try it myself.'),
    ]),

    scene('contemplation', 'under-the-quarry-sky', 'The Deferred Place', 'Brock and Forrest read the course letter away from the kitchen.', quarry, [
      speech(brock, 'There\'s a room just for hatchlings. You have to warm the towels before you go in.'),
      speech(forrest, 'You read the whole booklet, then.'),
      speech(brock, 'Twice. The course still starts in a couple of weeks. I can\'t go that soon.'),
      speech(forrest, 'Can you ask for the next term?'),
      speech(brock, 'Maybe. But you\'re not doing all the mornings if I go.'),
      speech(forrest, 'I wasn\'t going to. Dad can do them. He managed Saturday.'),
    ]),
    scene('contemplation', 'flint-at-the-table', 'A Father Without the Chair', 'Flint checks what time to come over for the Monday school run.', home, [
      speech(flint, 'I put six down for Monday. That early enough for the school run?'),
      speech(brock, 'Half six on a school day. It takes them twenty minutes to find two shoes.'),
      speech(flint, 'Right. And when they open the Gym again, I can come by if you need me.'),
      speech(brock, 'Can we just do Monday first?'),
      speech(flint, 'Yeah. Half six.'),
    ]),
    scene('contemplation', 'the-deferral-call', 'The Call to Celadon', 'Brock uses the Gym office phone to call the breeding programme.', annex, [
      narration('Brock took the letter to the phone in the Gym office and shut the door.'),
      speech(brock, 'Brock Harrison. Yes, I\'ve got the letter. Is there any way I could start a term late?'),
      speech(brock, 'I understand. Yes, please put me down for the next intake. I can wait.'),
    ]),

    scene('resolution', 'mara-returns', 'The Assessment Begins', 'With the repairs signed off, Mara takes the challenger\'s side of the ring.', gym, [
      speech(mara, 'The wall\'s signed off. Who\'s watching the gallery while you battle?'),
      speech(forrest, 'I am. Dad\'s by the east door.'),
      speech(mara, 'Good. Brock, three Pokémon. I\'ll take the challenger\'s side. Start the way you would if I\'d just come in off the street.'),
      speech(brock, 'Right. Come on down when you\'re ready. Watch that last step. It\'s higher than it looks.'),
    ]),
    scene('resolution', 'before-mara', 'First Out', 'Flint expects Brock to start the assessment with Onix.', gym, [
      speech(flint, 'You putting Onix out first?'),
      speech(brock, 'Geodude. He\'s been staring at her Poké Ball since she came in.'),
      speech(flint, 'All right. I\'ll be by the door.'),
      speech(mara, 'Ready when you are, Brock.'),
    ]),
    battle('resolution', 'league-examiner'),
    scene('resolution', 'the-provisional-key', 'Leader of Pewter Gym', 'Mara hands Brock a provisional Gym licence.', gym, [
      speech(mara, 'You passed. I can give you a provisional licence today.'),
      speech(brock, 'If I need time off, can somebody else run matches?'),
      speech(mara, 'Once I\'ve signed them off. You need a deputy before the licence review. Send me a name when you have one.'),
      speech(forrest, 'Can I show them how to do the gallery check?'),
      speech(mara, 'Yes. You can start by writing down what you check. Make it short enough that somebody will actually read it.'),
    ]),
    scene('resolution', 'the-first-new-challenge', 'A Different Welcome', 'Taro returns to complete the challenge that exposed the Gym\'s weakness.', gym, [
      speech(taro, 'The scar is still there.'),
      speech(brock, 'It\'ll be there a while. Forrest can show you where your mum can sit this time.'),
      speech(taro, 'Do I get my battle this time?'),
      speech(brock, 'Yeah. I kept your ticket. How\'s Mankey?'),
    ]),

    scene('reflection', 'two-books-open', 'The New Term', 'Brock gets his new start date from Celadon.', gym, [
      narration('A letter from Celadon confirmed Brock\'s new start date. He had the course manual open next to the Gym ledger when Forrest came to lock up.'),
      speech(forrest, 'Are you bringing that home? Dad\'s on breakfast tomorrow. You could read it then.'),
      speech(brock, 'Did you tell him which one wants cheese?'),
      speech(forrest, 'She tells him herself now. She changes her mind every day.'),
      narration('Brock put the course manual in his bag and left the ledger on the desk.'),
    ]),
    scene('reflection', 'the-chair-is-just-a-chair', 'No Place Empty', 'Flint finally takes an early shift.', home, [
      narration('Brock came down with the course manual under his arm. Flint was at the table, tying a twin\'s shoelace. The pan was heating on the stove.'),
      speech(flint, 'Morning. Did we wake you?'),
      speech(brock, 'Nah. Hang on a sec.'),
      narration('Brock slid the pan off the heat. Flint finished the knot and got up.'),
      speech(brock, 'The eggs, Dad.'),
    ]),
  ],
}
