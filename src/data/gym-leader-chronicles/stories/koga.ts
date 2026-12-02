import type { KantoGymChronicleStory } from '../types'
import { battle, character, game, narration, scene, speech, trainer } from '../helpers'

const court = '/backgrounds/chronicle-koga-training-courtyard.avif'
const roofs = '/backgrounds/chronicle-koga-fuchsia-rooftops.avif'
const shop = '/backgrounds/chronicle-koga-apothecary.avif'
const koga = character('Koga', trainer('gym-kanto-koga'))
const janine = character('Janine', trainer('chronicle-janine'))
const ren = character('Master Ren', trainer('chronicle-ren'))
const jiro = character('Jiro', trainer('super-nerd'))
const student = character('Student', trainer('ninja-boy'))

export const kogaChronicleStory: KantoGymChronicleStory = { sequence: [
  scene('backstory', 'the-copied-step', 'The Inherited Course', 'Janine notices a shortcut Ren\'s marked course doesn\'t allow.', court, [
    narration('Ren reset the chalk after every run. Koga could tell which step he\'d missed by how long it took him to put the mark back.'),
    speech(ren, 'Again. At the third stone, leave the opening.'),
    speech(janine, 'Why? I can see the gate from there.'),
    speech(koga, 'So can whoever\'s waiting at the gate.'),
    speech(janine, 'Then why have you put the retreat right under the window?'),
    narration('Ren held out the chalk to Koga. He didn\'t look toward the window.'),
  ]),
  game('backstory','read-the-shadow-marks'),
  scene('backstory', 'janines-mark', 'A Question in Chalk', 'Janine draws a route on the sheltered side of the courtyard.', court, [
    speech(janine, 'Look where the last powder landed. The same thing\'ll happen today if we start on that side.'),
    speech(koga, 'The assessment starts in five minutes. Get back to your marker.'),
    speech(janine, 'I\'ll leave this one here for after.'),
    narration('When Ren came out, Koga rubbed away the extra mark with the side of his foot.'),
  ]),
  scene('backstory', 'the-succession-scroll', 'A Name Already Written', 'Ren brings Koga an application with half the boxes already filled.', shop, [
    speech(ren, 'The League form. I\'ve filled in the bits that don\'t change.'),
    speech(koga, 'You\'ve filled in the next Leader.'),
    speech(ren, 'I had to put somebody. If they grant the licence, it\'ll keep the dispensary open another year.'),
    speech(koga, 'Janine could run the course.'),
    speech(ren, 'Janine can run anything. Can she teach eight children to come back by the same gate before I have to count them in the dark?'),
  ]),

  scene('development','missing-case','The Empty Cabinet','A case of restricted antidote precursors disappears from the apothecary.',shop,[
    narration('The missing case held no dramatic poison, only concentrated antidote precursors that were dangerous in the wrong proportions. The inventory seal had been cut and replaced with a copy good enough to fool a hurried glance.'),
    speech(ren,'Follow the marked route. I don\'t want anyone going off on their own.'),
    speech(janine,'The footprints start after the lock was opened. Someone laid a trail for us.'),
    speech(koga,'We follow it until we know why it was laid.'),
    speech(janine,'Good. At least you are not trusting it yet.'),
  ]),
  scene('development','rooftop-signs','The Trail Designed to Be Seen','Koga and Janine work out that the rooftop signs were placed there to be followed.',roofs,[
    speech(koga,'Broken tile, purple thread, heel mark. Too regular.'),
    speech(janine,'And all on the bright side of the roof. A real escape uses the shaded gutter.'),
    speech(koga,'Ren\'s course uses the marked bridge.'),
    speech(janine,'The marked bridge is where the footprints go.'),
    speech(koga,'Then we cross far enough to see who is waiting, not far enough to walk into them.'),
  ]),
  game('development','cross-the-unmarked-roofs'),
  scene('development', 'jiro-in-the-bell-tower', 'The Perfect Decoy', 'Jiro has an empty case and an order to keep Koga where he is.', roofs, [
    speech(jiro, 'I took it to sell the formula. There. That\'s the line.'),
    speech(janine, 'The lining\'s clean. There weren\'t any bottles in that case.'),
    speech(koga, 'Who are you expecting?'),
    speech(jiro, 'I\'m supposed to keep you here until the bell.'),
    narration('Jiro grabbed a ball before Koga could reach the stairs.'),
  ]),
  battle('development','decoy-thief'),
  scene('development', 'the-paid-decoy', 'A Debt Forgiven', 'The case was empty long before Jiro climbed the stairs.', shop, [
    speech(jiro, 'My dad runs the ferry. Missed three weeks with his leg. Ren said he\'d cross the medicine off our bill if I did this.'),
    speech(janine, 'Did he say where the bottles were?'),
    speech(jiro, 'I never saw them. He gave me the case like this.'),
    speech(koga, 'Go home. Don\'t take the main gate. He\'ll be watching the main gate.'),
  ]),

  scene('conflict', 'rens-explanation', 'The Planted Mistake', 'Ren expects Koga to finish the same test he once took himself.', court, [
    speech(ren, 'I was sent after a stolen ledger. When I got back, my teacher handed me the actual one. No harm done.'),
    speech(koga, 'I just battled a boy on a roof who thinks his father\'s medicine depends on keeping me there.'),
    speech(ren, 'I paid for the medicine before I gave him the case.'),
    speech(janine, 'Did you tell him?'),
    narration('Ren tucked the succession form back into his sleeve.'),
  ]),
  scene('conflict','the-sealed-bottles','The Wrong Mixture','One of the hidden bottles has cracked and the contents are mixing.',shop,[
    narration('Behind the false wall, one bottle had cracked against its brace. Two clear precursors ran together across the tray, releasing a sweet vapour that numbed Koga\'s tongue.'),
    speech(koga,'Masks on. Do not use the standard neutraliser until we identify both components.'),
    speech(ren,'The labels are coded. I know the sequence.'),
    speech(janine,'The lower label is gone. Your sequence is missing a step.'),
    speech(koga,'Tell me the components from the top. I will work backwards from the reaction.'),
  ]),
  game('conflict','separate-the-toxins'),
  scene('conflict', 'courtyard-exposure', 'The Chalk Route', 'Janine leads the students off the western line.', court, [
    narration('The shutters vented into the courtyard. The students turned for the western line before anyone gave the order.'),
    speech(janine, 'Over the low wall! Get down to the gutter. I\'ll count you.'),
    speech(ren, 'Stay in formation.'),
    speech(koga, 'With Janine. Now.'),
    narration('By dusk the courtyard was clear. Janine reset the practice flags on her route. Two of the students came back to watch.'),
    speech(janine, 'Show me what happens if someone\'s in the gutter already. You take the chalk line. I\'ll try to cut you off.'),
  ]),
  battle('conflict','tunnel-culprit'),
  scene('conflict', 'after-the-evacuation', 'Second Run', 'Janine resets a flag after her practice match with Koga.', court, [
    speech(janine, 'You got through. Took you two turns longer than I thought.'),
    speech(koga, 'I kept looking for the old marker.'),
    narration('Janine handed him the chalk. The spot where he\'d wiped it away was still pale.'),
    speech(koga, 'Next time you make a mark, leave it there. Even if I tell you to rub it out.'),
  ]),
  scene('conflict','ren-closes-the-school','The Blank Scroll','Ren revokes Koga\'s succession and says the school has no future without his name behind it.',shop,[
    speech(ren,'Without our family method, the League will reject this Gym. I am withdrawing the property, the curriculum, and the name.'),
    speech(koga,'The League doesn\'t care about the family name. They care about the safety record.'),
    speech(ren,'And what will you teach instead?'),
    speech(janine,'How to check conditions before committing to a route.'),
    narration('Ren tore Koga\'s name from the succession scroll and set it back on the table.'),
  ]),

  scene('contemplation','unwritten-route','Where the Map Ends','Koga and Janine build a lesson that changes based on conditions rather than a fixed route.',roofs,[
    speech(koga,'I erased your chalk because I did not want to explain to Ren why I let a student change the route.'),
    speech(janine,'If the conditions change and you freeze up waiting for the fixed answer, the students are stuck.'),
    speech(koga,'You will help design the League course.'),
    speech(janine,'Put me on review, not design. If I help build it I will not spot what is wrong with it.'),
  ]),
  scene('contemplation', 'jiros-statement', 'The Boy from the Ferry', 'Jiro decides what he wants the League to put in writing.', shop, [
    speech(jiro, 'They\'ll read it at the dispensary, won\'t they?'),
    speech(koga, 'The examiner said she\'d take your statement sealed. I can wait outside.'),
    speech(jiro, 'Will you stay till I get to the part about the bill?'),
    speech(koga, 'Yes.'),
    narration('Jiro took the pen. Koga turned the paper so they could both reach it.'),
  ]),
  scene('contemplation', 'koga-before-ren', 'The Ring Key', 'Koga asks Ren to officiate the old school\'s last match.', court, [
    speech(koga, 'I\'ve rented the courtyard by the tannery. The junior class starts Monday.'),
    speech(ren, 'The stones there are uneven.'),
    speech(koga, 'They\'ve been out to measure them. I came for the ring key. The League wants to see the course we both know before we hand this one back.'),
    speech(ren, 'I\'ll open it. I won\'t stand at the gate and wave you through.'),
    speech(koga, 'I didn\'t ask you to.'),
  ]),

  scene('resolution','succession-match','The Unwritten Path','Ren changes his opening formation and the League watches as Koga has to abandon his prepared sequence.',court,[
    narration('Ren changed his opening formation for the first time Koga could remember. The familiar counters became traps. Janine stood outside the ring and offered no rescue.'),
    speech(janine,'Stop standing there. Decide.'),
    speech(koga,'I was hoping for something more specific.'),
    speech(janine,'The wind is west. That is all you get.'),
    speech(ren,'Candidate, begin.'),
  ]),
  battle('resolution','ren-succession'),
  scene('resolution','soul-licence','Leader of Fuchsia Gym','Koga wins and earns the Gym licence without inheriting Ren\'s ownership of it.',court,[
    speech(ren,'You used a retreat I never taught you.'),
    speech(koga,'Janine marked it weeks ago.'),
    speech(janine,'Took him a while.'),
    narration('The League licence named Koga as Leader and required an independent safety board. Ren signed as witness, not master.'),
    speech(koga,'The first course starts tomorrow. Every route gets reviewed against the actual conditions before anyone calls it correct.'),
  ]),
  scene('resolution', 'janines-first-class', 'A Course With Erasers', 'Janine leaves the last section of the course unmarked.', court, [
    speech(student, 'You missed one at the end.'),
    speech(janine, 'I did. How would you get back from there?'),
    narration('The student leaned across the chalk line to look. Koga set a piece of chalk on the near wall.'),
    speech(student, 'Can I go round twice?'),
    speech(janine, 'If you tell us why the second time.'),
  ]),

  scene('reflection','rens-last-lesson','What Is Preserved','Ren visits the school a year later and asks whether the new approach made the students stronger.',shop,[
    speech(ren,'The school is noisier now.'),
    speech(koga,'Yes. They ask a lot of questions.'),
    speech(ren,'And has it made them stronger?'),
    speech(koga,'They argue more. But when they commit to a route they can explain why.'),
    speech(ren,'That sounds like what I used to say.'),
    speech(koga,'Probably. Ask me in ten years.'),
  ]),
  scene('reflection', 'chalk-in-the-rain', 'The Daughter\'s Method', 'Janine brings Koga out to the courtyard after the rain.', court, [
    narration('Rain had taken most of the chalk with it. Janine left one white mark at the eastern landing.'),
    speech(koga, 'That one will go as soon as the wind changes.'),
    speech(janine, 'Good. Now try it without the mark.'),
    narration('Koga took the chalk out of his sleeve, set it on the wall and climbed.'),
  ]),
] }
