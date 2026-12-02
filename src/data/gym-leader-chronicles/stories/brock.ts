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
      narration('Brock had two pans going and five lunches on the table. At the window, yesterday\'s clean plate was still upside down.'),
      speech(forrest, 'Do I set Dad\'s out?'),
      speech(brock, 'Put it back in the cupboard. Under the big ones, or the twins won\'t reach theirs.'),
      speech(forrest, 'I can reach all the plates, Brock. Is he coming back?'),
      speech(brock, 'I don\'t know. Turn the one on the left.'),
    ]),
    scene('backstory', 'a-house-in-motion', 'The Morning List', 'There\'s time to get everyone out the door if Brock lets them help.', home, [
      speech(twins, 'We\'ve lost the blue bag. Geodude\'s sitting on something, but he won\'t say what.'),
      speech(brock, 'Forrest, can you get him up? Don\'t lift him from the bottom. He hates that.'),
      speech(forrest, 'I can do the lunches too.'),
      speech(brock, 'You never remember which one can\'t have jam.'),
      speech(twins, 'Me. I can remember.'),
    ]),
    game('backstory', 'share-the-morning'),
    scene('backstory', 'the-sugar-bowl', 'No Return Date', 'Forrest finds the note Brock has hidden beneath the sugar bowl.', home, [
      narration('When the last kid finally went out the door, Brock lifted the sugar bowl. Flint\'s note was folded into quarters underneath it, soft at the creases from being read too many times.'),
      speech(forrest, 'I came back for the blue bag. Is that from Dad?'),
      speech(brock, 'It says he needs time. It does not say where he went or when he is coming back.'),
      speech(forrest, 'Then why did you tell everyone Thursday?'),
      speech(brock, 'Because Thursday was close enough for them to sleep. I thought I would have a better answer by then.'),
    ]),
    scene('backstory', 'onix-does-not-eat', 'The Other Empty Room', 'At Pewter Gym, Onix waits beside Flint\'s vacant chair and refuses food.', gym, [
      narration('The Gym smelled of cold dust. A crack ran from the upper viewing rail down to the battle floor. Onix had pushed his food dish next to Flint\'s chair and left it there.'),
      speech(forrest, 'He knows. You can tell people whatever you like, but Onix knows Dad left.'),
      speech(brock, 'Then help me move the dish. The League inspector gets here at ten.'),
      speech(forrest, 'What happens when she asks who the Leader is?'),
      speech(brock, 'I stand in the ring and make sure she does not have to ask twice.'),
    ]),

    scene('development', 'mara-at-the-door', 'Thirty Days', 'The Pewter inspection starts with a bucket under the viewing rail.', gym, [
      speech(mara, 'What\'s the bucket for?'),
      speech(brock, 'Rain comes through above the rail. I\'ve got it on the list.'),
      speech(mara, 'And Flint?'),
      speech(brock, 'I\'ve got the keys. Ask me whatever you need to ask him.'),
      speech(mara, 'Fine. If that wall moves with thirty children in the gallery, where do they go?'),
      narration('Brock looked at the west exit. The bucket was in front of it.'),
      speech(mara, 'I\'ll give you thirty days to bring me a safe floor and an adult\'s name on that house rota. Then you can show me your team.'),
    ]),
    scene('development', 'the-letter-in-the-ledger', 'A Different Future', 'Brock\'s breeding-course offer sits unread beside the Gym accounts.', annex, [
      narration('The League annex kept copies of every application. Mara handed Brock a letter he had sent months earlier: admission to a Pokemon breeding programme in Celadon, starting in six weeks.'),
      speech(mara, 'You applied before your father left. Do you still want this?'),
      speech(brock, 'It does not matter what I want. I have to make breakfast every morning, and I cannot take care of five kids from Celadon.'),
      speech(mara, 'That is what you have to do. I asked what you want.'),
      speech(brock, 'Right now, what I want is to keep this family fed and under a roof.'),
    ]),
    scene('development', 'taro-kept-his-ticket', 'The Promised Challenger', 'Taro has a paid ticket and no way to get the train fare back.', gym, [
      speech(taro, 'It\'s got today\'s date. Mum said if I come home with another voucher she\'s coming next time.'),
      speech(brock, 'It\'s Flint\'s handwriting, all right.'),
      speech(mara, 'No public challenge while the inspection\'s open.'),
      speech(taro, 'I spent six weeks getting Mankey to come back when I call. I don\'t even mind if nobody sees.'),
      speech(brock, 'Would you sign off on a practice match? Empty gallery. East side only.'),
      speech(mara, 'If I can stop it from the floor and your brother clears the gallery.'),
      speech(forrest, 'There\'s one kid up there. I\'ll get her.'),
    ]),
    scene('development', 'before-the-first-command', 'Inside the White Line', 'Mara clears the east practice strip for Taro\'s match.', gym, [
      narration('Forrest cleared the gallery. Mara checked the brace a second time and moved the rope two paces farther from the west wall.'),
      speech(mara, 'Here. Nothing beyond this rope. If you hear me whistle, recall your team.'),
      speech(taro, 'Mankey comes on a double whistle. Will that be a problem?'),
      speech(brock, 'No. I\'d like to hear it when we\'re done. Ready?'),
    ]),
    battle('development', 'first-challenger'),
    scene('development', 'stone-dust', 'The Wall Answers', 'Onix is still inside when the west brace gives.', gym, [
      narration('Taro had one Poké Ball back on his belt when something cracked above them. Onix crossed the floor and wedged his shoulder under the beam.'),
      speech(brock, 'Taro, east door. Forrest, count them outside.'),
      speech(taro, 'Mankey. Here. Here!'),
      speech(mara, 'Brock. Hands off the beam. I need a clear way out before he moves.'),
      speech(brock, 'He\'s looking at me.'),
      speech(mara, 'Talk to him from here, then. He can hear you.'),
    ]),

    scene('conflict', 'the-closure-notice', 'A Door With No Badge', 'The closure notice makes Brock\'s private crisis public.', gym, [
      narration('By evening, an ochre League notice covered the Gym schedule. Parents crossed the road to read it. Brock scrubbed stone dust off Onix while every whisper outside came through the broken wall.'),
      speech(forrest, 'The twins heard someone say Dad ran away because the Gym was failing.'),
      speech(brock, 'I will talk to them after I get Onix settled.'),
      speech(forrest, 'You said that about the note. You said it about school. You keep putting us after the next emergency.'),
      speech(brock, 'I know. I am trying to get ahead of it.'),
    ]),
    scene('conflict', 'forrest-finds-the-course', 'The Letter Opens', 'Forrest discovers what Brock has silently decided to surrender.', home, [
      speech(forrest, 'This says they chose you. It says you could study breeding with people who know more than a kitchen full of injured Geodude.'),
      speech(brock, 'Put it back.'),
      speech(forrest, 'Did you tell them no?'),
      speech(brock, 'I did not answer.'),
      speech(forrest, 'If you ignore the letter, they give the spot to someone else. You are just letting it slip away.'),
    ]),
    scene('conflict', 'flint-returns', 'The Key in Flint\'s Hand', 'Flint comes to the kitchen after dark.', home, [
      narration('The twins reached Flint before he got his coat off. He put the old Gym key on the table. It left a ring of quarry dust.'),
      speech(flint, 'I can open up tomorrow.'),
      speech(brock, 'No, you can\'t. The League\'s put a notice on it.'),
      speech(flint, 'You could\'ve sent for me.'),
      speech(brock, 'Where?'),
      narration('Flint picked the key up again.'),
    ]),
    scene('conflict', 'not-an-apology-yet', 'Saturday Breakfast', 'Flint reaches for the keys. Brock hands him the school calendar.', home, [
      speech(flint, 'I\'ll sort the wall. You can tell Mara I\'m back.'),
      speech(brock, 'Saturday. Can you be here for breakfast?'),
      speech(flint, 'All right. What about the Gym?'),
      speech(brock, 'The school calendar\'s got the days the twins are off. Put your number on the back before you go.'),
      narration('Flint turned the calendar over. There was still a number there, crossed out once in pencil and twice in pen.'),
    ]),
    scene('conflict', 'the-quarry-price', 'Stone Is Not Free', 'The quarry foreman will donate stone only if the family can safely move it.', quarry, [
      narration('The quarry had the right stone and no spare cart. Brock was counting how many pieces he could carry alone when Flint quietly put his shoulder under the first block.'),
      speech(flint, 'You do not have to trust me with the Gym. Trust me with one end of this.'),
      speech(brock, 'Forrest marks the route. The twins stay outside the cutting line. Nobody improvises around a suspended stone.'),
      speech(forrest, 'That almost sounded like a plan for more than one person.'),
    ]),
    game('conflict', 'bring-home-the-stone'),
    scene('conflict', 'repair-lines', 'The Salvage Pile', 'Flint needs three sound stones from the broken wall.', gym, [
      speech(flint, 'Three of these blocks are still good. See the clean edges? Brush the dust off first so you don\'t hit one blind.'),
      speech(brock, 'I can get them.'),
      narration('Flint handed him the light pick and took the weight of the screen over the rubble.'),
      speech(forrest, 'I\'ve got three piles. Good stone, scrap, and stuff Dad says is meant to look like that.'),
    ]),
    game('conflict', 'repair-the-gym-wall'),
    scene('conflict', 'the-repaired-line', 'A Scar in the Stone', 'The wall is safe, but Brock chooses not to hide where it failed.', gym, [
      narration('New stone crossed the old fracture in a pale diagonal. Brock refused the plaster that would have hidden it. Onix ate beside the repaired wall, watching Flint from across the room.'),
      speech(mara, 'The load test passes. That scar will draw questions.'),
      speech(brock, 'Good. A challenger should know this building can fail and still be made safe.'),
      speech(mara, 'Your household plan?'),
      speech(forrest, 'Signed by everyone. Including the part where Brock is not allowed to volunteer for an empty space.'),
    ]),

    scene('contemplation', 'under-the-quarry-sky', 'The Deferred Place', 'Brock and Forrest read the course letter away from the kitchen.', quarry, [
      speech(brock, 'There\'s a room just for hatchlings. You have to warm the towels before you go in.'),
      speech(forrest, 'You read the whole booklet, then.'),
      speech(brock, 'Twice. I still put it in the drawer.'),
      speech(forrest, 'Well, ring them. If they say yes, we\'ll work out the towels here.'),
      speech(brock, 'I don\'t want you doing my shifts.'),
      speech(forrest, 'Neither do I. Dad can have the twins before seven. They don\'t like me before seven anyway.'),
    ]),
    scene('contemplation', 'flint-at-the-table', 'A Father Without the Chair', 'Flint accepts that helping does not restore his authority.', home, [
      speech(flint, 'Mara says the League might license you. I thought I would feel replaced.'),
      speech(brock, 'Are you asking me to make you feel better about it?'),
      speech(flint, 'No. I am trying to notice when I do that. I can fix the roof and take the little ones to school. I do not need the chair back to do that.'),
      speech(brock, 'Then show up for the early shifts you said you would.'),
    ]),
    scene('contemplation', 'the-deferral-call', 'Not No', 'Brock calls the breeding programme from Mara\'s office.', annex, [
      narration('The programme had a different number from the one on the letter. Brock had written the new one on his hand in case he changed his mind walking over.'),
      speech(brock, 'Brock Harrison. Yes, I\'ve got the letter. Is there any way I could start a term late?'),
      narration('Mara reached for the ledger, then thought better of it and went outside.'),
      speech(brock, 'I still want the place. I just can\'t make the sixth.'),
    ]),

    scene('resolution', 'mara-returns', 'The Assessment Begins', 'Mara inspects not only Brock\'s team but the structure around him.', gym, [
      speech(mara, 'The wall is safe. The household plan has names beside every duty. Flint is present as a guardian, not as acting Leader. Now I need to see what kind of challenge you plan to run.'),
      speech(brock, 'One that tests patience before force. One where stopping for safety counts as good judgment.'),
      speech(forrest, 'And one with a closing time. That clause is mine.'),
      speech(mara, 'Then show me. Three Pokemon, League rules, no special allowances for a moving personal story.'),
    ]),
    scene('resolution', 'before-mara', 'What the Gym Teaches', 'Brock enters his assessment with a team that reflects the work behind it.', gym, [
      speech(brock, 'Geodude, you lead. Rhyhorn follows if she presses the centre. Onix holds until we understand her rhythm.'),
      speech(flint, 'That is not how I would order them.'),
      speech(brock, 'I know.'),
      speech(mara, 'Examiner ready. Candidate, begin when your whole team is prepared.'),
    ]),
    battle('resolution', 'league-examiner'),
    scene('resolution', 'the-provisional-key', 'Leader of Pewter Gym', 'Mara grants Brock the key without pretending it solves his family.', gym, [
      speech(mara, 'Brock Harrison, the League grants you a provisional Gym licence. It will be reviewed when your deferred course begins.'),
      speech(brock, 'So the licence allows a deputy?'),
      speech(mara, 'It requires one. Nobody should have to run a Gym completely on their own.'),
      speech(forrest, 'I volunteer for deputy training, not deputy parenting.'),
      speech(flint, 'And I volunteer to earn the jobs I used to assume were mine.'),
    ]),
    scene('resolution', 'the-first-new-challenge', 'A Different Welcome', 'Taro returns to complete the challenge that exposed the Gym\'s weakness.', gym, [
      speech(taro, 'The scar is still there.'),
      speech(brock, 'It is part of the Gym now. So are the stop signal, the clear line, and the person responsible for each rail.'),
      speech(taro, 'Do I get my battle this time?'),
      speech(brock, 'You get a safe one. If you find another weak spot, tell me before the wall does.'),
    ]),

    scene('reflection', 'two-books-open', 'The Work That Remains', 'Brock\'s two futures occupy the same desk.', gym, [
      narration('Months later, the breeder programme approved Brock\'s deferral. His manual lay open beside the Gym ledger, both marked in the same careful hand. The repaired wall had weathered to almost the same colour as the old stone.'),
      speech(forrest, 'Breakfast rota says you are off tomorrow.'),
      speech(brock, 'I have reading.'),
      speech(forrest, 'Reading is not a household emergency. You are still off.'),
      speech(brock, 'All right. But wake me if the roof moves.'),
    ]),
    scene('reflection', 'the-chair-is-just-a-chair', 'No Place Empty', 'Flint finally takes an early shift.', home, [
      narration('A twin\'s schoolbooks were on Flint\'s old chair. He slid them onto the bench and sat down.'),
      speech(flint, 'Is this all right?'),
      speech(brock, 'You\'re going to have to get up again in a minute.'),
      narration('Flint reached for the books. Brock slid the pan across the stove.'),
      speech(brock, 'The eggs, Dad.'),
    ]),
  ],
}
