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
  scene('backstory', 'the-copied-step', 'The Inherited Course', 'Koga helps teach at Master Ren’s school, where Janine questions the marked way back.', court, [
    narration('Before Fuchsia had a Gym, Master Ren ran a school behind his dispensary. Koga, one of Ren’s former pupils, helped teach there. Koga’s daughter Janine often ran the course with the younger students.'),
    speech(ren, 'Third stone. Name the Pokémon in the shadow, then take the chalk line back.'),
    speech(janine, 'That takes us under the vent again. Didn’t you see where the practice powder landed yesterday?'),
    speech(koga, 'Finish this run. Show me after.'),
    narration('Ren raised the screen just enough for the first Pokémon’s shadow to fall across the wall.'),
  ]),
  game('backstory','read-the-shadow-marks'),
  scene('backstory', 'janines-mark', 'A Question in Chalk', 'Janine chalks a way out that avoids the west gate.', court, [
    speech(janine, 'See the white dust by the west gate? That came out of the vent. If it’s blowing that way, we could go over the low wall instead.'),
    speech(koga, 'Ren’s got the younger class coming out in five minutes. Two sets of marks will confuse them.'),
    speech(janine, 'Then come and try it with me before they get here.'),
    narration('Koga heard Ren unlock the yard. He rubbed out Janine’s arrow with his heel.'),
  ]),
  scene('backstory', 'the-succession-scroll', 'A Name Already Written', 'Ren wants Koga to run a Gym on the school grounds and keep the dispensary open.', shop, [
    speech(ren, 'The League will help keep the dispensary open if we put a Gym on the same site. Here’s the application.'),
    speech(koga, 'You’ve already put my name down.'),
    speech(ren, 'I’d like you to take over. I can’t teach all morning and see patients all afternoon anymore.'),
    speech(koga, 'Janine could run the course with me.'),
    speech(ren, 'When she can get eight children through the same gate without losing one, we’ll talk.'),
  ]),

  scene('development', 'missing-case', 'The Empty Cabinet', 'Ren sends Koga after a missing case from the dispensary.', shop, [
    narration('A locked case of concentrated Pokémon medicine was missing from the dispensary. The cabinet seal had been cut and replaced with a copy.'),
    speech(ren, 'Follow the marked route. I don’t want anyone going off on their own.'),
    speech(janine, 'Whoever took it managed not to leave a mark here. Then they left a footprint on every other tile outside.'),
    speech(koga, 'Let’s see where they want us to go.'),
  ]),
  scene('development', 'rooftop-signs', 'The Trail Designed to Be Seen', 'Janine shows Koga a route to the bell tower that avoids the obvious approach.', roofs, [
    speech(koga, 'Broken tile, purple thread, another heel mark. All the way to the bridge.'),
    speech(janine, 'And you can see the whole bridge from the bell tower. Come around the other side with me.'),
    speech(koga, 'Can you get us there without crossing it?'),
    speech(janine, 'Yes. Watch where I put my feet.'),
  ]),
  game('development','cross-the-unmarked-roofs'),
  scene('development', 'jiro-in-the-bell-tower', 'The Perfect Decoy', 'Jiro has the case, but the bottles aren’t inside.', roofs, [
    speech(jiro, 'I stole it. I was going to sell what was inside.'),
    speech(janine, 'The bottles aren’t here. Where did you leave them?'),
    speech(jiro, 'I’m not supposed to let you go back yet.'),
    speech(koga, 'Who told you that?'),
    narration('Jiro backed into the stairwell and reached for a Poké Ball.'),
  ]),
  battle('development','decoy-thief'),
  scene('development', 'the-paid-decoy', 'A Debt Forgiven', 'Jiro explains why he agreed to lead them away from the dispensary.', shop, [
    speech(jiro, 'My dad runs the ferry. Missed three weeks with his leg. Ren said he’d cross the medicine off our bill if I did this.'),
    speech(janine, 'Did he say where the bottles were?'),
    speech(jiro, 'I never saw them. He gave me the case like this.'),
    speech(koga, 'Go home, Jiro. You don’t have to wait for him. I’ll talk to him about the bill.'),
  ]),

  scene('conflict', 'rens-explanation', 'The Planted Mistake', 'Koga confronts Ren, who finally tells him where he put the bottles.', court, [
    speech(ren, 'My teacher sent me after a stolen ledger before he put my name forward. I wanted to see if you’d spot a planted trail.'),
    speech(koga, 'I just battled a boy on a roof who thinks his father’s medicine depends on keeping me there.'),
    speech(ren, 'I paid for the medicine before I gave him the case.'),
    speech(janine, 'Did you tell him?'),
    speech(ren, 'The bottles are in the cupboard behind the dispensary’s false wall. I’ll show you.'),
    narration('Ren held the dispensary door open. Koga waited for Janine before he followed.'),
  ]),
  scene('conflict', 'the-sealed-bottles', 'Behind the Wall', 'The hidden samples have leaked. The pictures on their labels are still readable.', shop, [
    narration('When Ren slid the false wall back, Koga saw two cracked bottles in the tray. A haze was rising toward the courtyard vent.'),
    speech(koga, 'Back from the cupboard. Masks on.'),
    speech(ren, 'I need to tell the medics which bottles broke.'),
    speech(janine, 'The names have washed off. The Pokémon pictures are still there.'),
    speech(koga, 'Read me what you can see. I’ll check the cabinet list.'),
  ]),
  game('conflict','separate-the-toxins'),
  scene('conflict', 'courtyard-exposure', 'The Chalk Route', 'Janine gets the students out before testing her alternate route with Koga.', court, [
    narration('Ren gave the sample list to the medics. Outside, the younger class had already lined up under the vent at the west gate.'),
    speech(janine, 'Not the gate. Over the low wall, one at a time. I’ll count you.'),
    speech(ren, 'Stay in formation!'),
    speech(koga, 'Go with Janine. I’ll check the back.'),
    narration('Later that evening, once the medics said it was safe to go back, Janine put out the practice flags. Two of the students came to watch.'),
    speech(janine, 'We got lucky the other side was empty. Think you can get through with me in the way?'),
  ]),
  battle('conflict','tunnel-culprit'),
  scene('conflict', 'after-the-evacuation', 'Second Run', 'Janine resets a flag after her practice match with Koga.', court, [
    speech(janine, 'You got through. Took you two turns longer than I thought.'),
    speech(koga, 'I kept looking for the old marker.'),
    narration('Janine handed him the chalk. The spot where he\'d wiped it away was still pale.'),
    speech(koga, 'Next time you make a mark, leave it there. Even if I tell you to rub it out.'),
  ]),
  scene('conflict', 'ren-closes-the-school', 'The Property Page', 'Ren takes his property off the Gym application. Koga decides to apply anyway.', shop, [
    speech(ren, 'The League wants a statement from me before it’ll look at the application. I’m taking the yard off it. I’m not putting the dispensary up for inspection with the school.'),
    speech(koga, 'You can keep the building. I’m still applying.'),
    speech(ren, 'Where are you going to teach?'),
    speech(janine, 'Somewhere we don’t have to draw the exit under a vent.'),
    narration('Ren took the property page out of the folder and pushed the rest across the table.'),
  ]),

  scene('contemplation', 'unwritten-route', 'Where the Map Ends', 'Koga asks Janine to test the new course instead of taking his word for it.', roofs, [
    speech(koga, 'I knew you were right about the vent. I didn’t want to be the one to tell Ren. I’m sorry I rubbed it out.'),
    speech(janine, 'Next time, come round with me. It takes about ten seconds.'),
    speech(koga, 'Will you help me draw up the new course?'),
    speech(janine, 'You draw it. I’ll take the younger group round it and see where they get stuck.'),
  ]),
  scene('contemplation', 'jiros-statement', 'The Boy from the Ferry', 'Jiro decides what he wants the League to put in writing.', shop, [
    speech(jiro, 'They\'ll read it at the dispensary, won\'t they?'),
    speech(koga, 'The examiner said she\'d take your statement sealed. I can wait outside.'),
    speech(jiro, 'Will you stay till I get to the part about the bill?'),
    speech(koga, 'Yes.'),
    narration('Jiro took the pen. Koga turned the paper so they could both reach it.'),
  ]),
  scene('contemplation', 'koga-before-ren', 'One More Match', 'The League has inspected Koga’s new yard. He asks Ren to face him in the old ring.', court, [
    speech(koga, 'I’ve rented the courtyard by the tannery. The junior class starts Monday.'),
    speech(ren, 'The stones there are uneven.'),
    speech(koga, 'The examiner’s seen the new yard. For the battle assessment, I asked if we could use this ring one last time. Will you face me?'),
    speech(ren, 'I’ll open it. I won’t stand at the gate and wave you through.'),
    speech(koga, 'I didn’t ask you to.'),
  ]),

  scene('resolution', 'succession-match', 'The Unwritten Path', 'Before the match, Ren takes away Koga’s usual opening.', court, [
    narration('With the League examiner watching, Ren took the corner he always left open. Koga had practised his first move a dozen times. It wouldn’t work from there.'),
    speech(janine, 'The low wall’s clear. I checked it on the way in.'),
    speech(koga, 'I see it.'),
    speech(ren, 'Ready when you are.'),
  ]),
  battle('resolution','ren-succession'),
  scene('resolution', 'soul-licence', 'Leader of Fuchsia Gym', 'The League grants Koga a licence for the new site, not Ren’s courtyard.', court, [
    speech(ren, 'You used a retreat I never taught you.'),
    speech(koga, 'Janine marked it weeks ago.'),
    speech(janine, 'Took him a while.'),
    narration('The League licensed the new site with an independent safety board. Ren signed as a witness.'),
    speech(koga, 'Can you be there Monday, Janine? I’ve got eight names on the list.'),
    speech(janine, 'I’ll bring the chalk.'),
  ]),
  scene('resolution', 'janines-first-class', 'A Course With Erasers', 'Janine leaves the last section of the course unmarked.', court, [
    speech(student, 'You missed one at the end.'),
    speech(janine, 'I did. How would you get back from there?'),
    narration('The student leaned across the chalk line to look. Koga set a piece of chalk on the near wall.'),
    speech(student, 'Can I go round twice?'),
    speech(janine, 'If you tell us why the second time.'),
  ]),

  scene('reflection', 'rens-last-lesson', 'What Is Preserved', 'Ren visits the school a year later and tries the new course with the students.', shop, [
    speech(ren, 'You’ve got a loud lot on Mondays.'),
    speech(koga, 'Wait till they get hold of a piece of chalk.'),
    speech(ren, 'The little one by the gate made me go round twice. Said I’d left somebody behind.'),
    speech(koga, 'Had you?'),
    speech(ren, 'Yes. Left my shopping there, too. I’ll be back next week.'),
  ]),
  scene('reflection', 'chalk-in-the-rain', 'The Daughter\'s Method', 'Janine brings Koga out to the courtyard after the rain.', court, [
    narration('Rain had taken most of the chalk with it. Janine left one white mark at the eastern landing.'),
    speech(koga, 'That one will go as soon as the wind changes.'),
    speech(janine, 'Good. Now try it without the mark.'),
    narration('Koga took the chalk out of his sleeve, set it on the wall and climbed.'),
  ]),
] }
