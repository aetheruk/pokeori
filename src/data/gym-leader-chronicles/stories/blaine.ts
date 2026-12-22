import type { KantoGymChronicleStory } from '../types'
import { battle, character, game, narration, scene, speech, trainer, local } from '../helpers'

const lab = '/backgrounds/chronicle-blaine-cinnabar-lab.avif'
const quiz = '/backgrounds/chronicle-blaine-abandoned-quiz-room.avif'
const blaine = character('Blaine', trainer('gym-kanto-blaine'))
const fuji = character('Dr Fuji', local('/sprites/trainers/special/fuji.avif'))
const nami = character('Nami', trainer('chronicle-nami'))
const orin = character('Orin', trainer('chronicle-orin'))
const steward = character('League Examiner', trainer('chronicle-steward'))

export const blaineChronicleStory: KantoGymChronicleStory = { sequence: [
  scene('backstory','the-first-question','What Is the Heat For?','Blaine, Fuji and Nami build Cinnabar\'s first recovery chamber and agree on when the heat stops.',lab,[
    narration('Cinnabar\'s first recovery chamber was built for Fire Pokémon pulled half-frozen from winter seas. Blaine designed the heater, Nami designed the evacuation path, and Fuji asked the question they wrote above the door.'),
    speech(fuji,'What is the heat for?'),
    speech(blaine,'Restoring circulation without burning already-injured tissue.'),
    speech(nami,'And when that purpose is met?'),
    speech(blaine,'We shut it down.'),
  ]),
  scene('backstory', 'baseline-morning', 'Three Sets of Numbers', 'Nami asks Blaine to read the patient as well as his instruments.', lab, [
    narration('Nami moved the pulse clip from Magmar\'s thumb to a finger. The reading steadied.'),
    speech(blaine, 'That puts it four points above the model.'),
    speech(nami, 'It\'s glaring at you. That usually puts it four points above the model.'),
    speech(blaine, 'My model does not have a pulse.'),
    speech(fuji, 'Yes. We\'ve noticed. Put the old reading next to the new one.'),
  ]),
  game('backstory','compare-the-baselines'),
  scene('backstory','the-funded-wing','A Larger Question','The League offers funding for a Gym attached to the institute.',lab,[
    speech(steward,'Cinnabar needs a League facility. A Fire Gym attached to a recovery institute would justify the grant.'),
    speech(blaine,'Battles are not clinical trials.'),
    speech(steward,'No, but a Leader who teaches control could make this island a centre for safe Fire training.'),
    speech(nami,'The funding buys the second evacuation stair.'),
    speech(fuji,'It comes with expectations. We should be clear about which ones we won\'t meet before we sign anything.'),
  ]),
  scene('backstory', 'one-more-degree', 'One Degree Over', 'Blaine runs longer than the agreed test and files the result.', lab, [
    narration('The timer sounded. Nami had gone to fetch the next patient. Blaine waited for one more reading before he let the chamber cool.'),
    speech(fuji, 'Anything I should know before I sign?'),
    speech(blaine, 'Recovery was quicker. I put it in the right column.'),
    narration('The space for elapsed time was still blank. Blaine closed the book on the pen.'),
  ]),

  scene('development', 'orins-demonstration', 'Twelve Percent', 'Orin wants Blaine to test the regulator under the load of a practice battle.', lab, [
    speech(orin, 'It came in twelve percent under on the bench. I\'d like to see what it does when Magneton actually has something to draw.'),
    speech(blaine, 'Get it out on the floor, then. I\'ll give it the same opening twice so you can compare.'),
    speech(nami, 'And I\'ll have a look at the actual readings. One of you is bound to forget.'),
  ]),
  battle('development','orins-demonstration'),
  scene('development','the-anomaly','A Result Worth Repeating','During Orin\'s test, a Magmar produces a rare thermal response that could transform recovery times.',lab,[
    narration('During Orin\'s demonstration, Magmar\'s body temperature synchronised with the chamber instead of fighting it. The effect could cut difficult recoveries from hours to minutes.'),
    speech(blaine,'Run it again at the same baseline.'),
    speech(nami,'Tomorrow. Magmar has completed its safe exposure.'),
    speech(orin,'The response might be gone after rest.'),
    speech(fuji,'Then we log that it stopped. We are not keeping an injured Pokémon in a hot chamber just because we are curious.'),
  ]),
  scene('development','the-hidden-override','A Switch Without a Label','Blaine installs a manual extension to the chamber regulator without getting it reviewed.',lab,[
    speech(blaine,'The regulator shuts down before a clinician can tell stress from breakthrough. I added a sixty-second override.'),
    speech(nami,'Who authorised it?'),
    speech(blaine,'I am the lead researcher.'),
    speech(nami,'That tells me who installed it. I asked who reviewed it.'),
    speech(blaine,'You are reviewing it now.'),
  ]),
  scene('development','fuji-withdraws','The Protocol Divides','Fuji refuses to put his name on the public demonstration while the override is installed.',lab,[
    speech(fuji,'Remove the override or declare it as an experimental deviation. I will not put my name on a protocol with a hidden exit.'),
    speech(blaine,'The League visit is in two days. If we cancel, the recovery wing loses its funding.'),
    speech(fuji,'The funding deadline is not a patient. It won\'t die if we push the date.'),
    speech(nami,'Delay the demonstration, Blaine.'),
  ]),

  scene('conflict','demonstration-day','One More Trial','The League observers arrive. Fuji\'s station is empty. Nami makes Blaine repeat the shutdown order before they start.',lab,[
    narration('Fuji\'s station stayed empty. Nami checked both exits and made Blaine repeat the shutdown order before the League observers came in.'),
    speech(nami,'At the first unstable split, I call stop. Not pause. Not evaluate. Stop.'),
    speech(blaine,'Agreed.'),
    speech(orin,'Magmar is calm. Baseline is clean.'),
    speech(steward,'Proceed when ready.'),
  ]),
  scene('conflict', 'the-rising-line', 'The Rising Line', 'Nami calls for shutdown when the chamber stops tracking Magmar\'s readings.', lab, [
    speech(orin, 'There. It did that yesterday at the lower setting.'),
    speech(nami, 'Look at the wall sensor. Blaine, stop it now.'),
    speech(blaine, 'The two readings might come back together.'),
    narration('Nami reached across him for the panel. The chamber seal whistled.'),
    speech(blaine, 'Orin, help her. I\'ll get the passage clear.'),
  ]),
  game('conflict','emergency-shutdown'),
  scene('conflict', 'the-failed-door', 'The Fire Door', 'The shutdown buys time to reach the exit, but the fire door jams.', lab, [
    narration('The chamber went quiet for a beat. Then the glass blew into the corridor. Blaine heard the fire door catch before he saw it buckle.'),
    speech(nami, 'Take Magmar with you. I\'ll go round.'),
    speech(blaine, 'Nami?'),
    narration('There was a knock from the other side of the door. Fuji pulled Blaine toward the clear passage. Magmar was still on the floor behind them.'),
  ]),
  game('conflict','evacuate-the-lab'),
  scene('conflict', 'the-inquiry', 'Every Missing Line', 'The inquiry compares the sign-off sheet with Nami\'s notes.', quiz, [
    speech(steward, 'The closed sign was up when the rescue crew arrived. What time did you go back in?'),
    speech(blaine, 'I didn\'t. They pulled me off the front step.'),
    speech(steward, 'You wrote that there was no problem with the door.'),
    speech(blaine, 'Nami did not sign that. Her note\'s in the back.'),
    narration('The examiner turned past two blank pages to find it.'),
  ]),
  scene('conflict', 'magmar-escapes', 'The Transfer', 'After the inquiry, Magmar breaks away from the recovery crew moving it off-site.', lab, [
    narration('The recovery crew came back the following morning for Magmar. Its carrier scraped the bent door frame. It broke from its handler and backed into the scorched passage.'),
    speech(fuji, 'I\'ll keep the stretcher here. Don\'t drive it deeper into the wing.'),
    speech(blaine, 'Bring it a blanket. A clean one this time.'),
    narration('Magmar struck the floor with both fists. Blaine sent Growlithe between it and the wreckage.'),
  ]),
  battle('conflict','escaped-magmar'),
  scene('conflict', 'lab-closed', 'Collection Day', 'The crew takes Magmar out and Fuji posts the closure notice.', quiz, [
    narration('Fuji brought the stretcher across while Growlithe held the passage. This time the crew carried Magmar through the wide doors.'),
    speech(fuji, 'The last patients go at three. The staff will still be paid Friday.'),
    speech(blaine, 'Do you need me to put the notice up?'),
    speech(fuji, 'It\'s up. Nami\'s sister is coming for her coat.'),
    narration('Blaine took the coat down, then put it back on its hook.'),
  ]),

  scene('contemplation','years-of-questions','The Abandoned Quiz Room','Blaine fills the empty Gym wing with questions he should have asked before the demonstration.',quiz,[
    narration('The proposed Gym wing gathered dust. Blaine came back alone to write questions on its walls: Who can stop this? Who benefits if it continues? What evidence would make us abandon the result?'),
    speech(orin,'You have written the same question twelve ways.'),
    speech(blaine,'I am trying to find one I actually believe.'),
    speech(orin,'There\'s a letter from the League. Another application.'),
    speech(blaine,'Tell them it\'s too soon.'),
  ]),
  scene('contemplation', 'fujis-condition', 'The Public Copy', 'Fuji reads Blaine\'s application for the replacement facility.', quiz, [
    speech(fuji, 'You left the inquiry out of the visitor packet.'),
    speech(blaine, 'There\'s a copy at the League office. I can ask for another.'),
    speech(fuji, 'Put it beside the quiz forms. If somebody asks where the door came from, I\'d like the person on the desk to be able to show them.'),
    speech(blaine, 'How many copies?'),
    speech(fuji, 'Start with twenty.'),
  ]),
  scene('contemplation','magmars-choice','The Patient Returns','Magmar comes back to the rebuilt chamber but stops at the threshold.',lab,[
    narration('Magmar came back to the rebuilt chamber but stopped at the threshold. Blaine sat outside with the controls powered down.'),
    speech(orin,'We could run the assessment with Rapidash.'),
    speech(blaine,'We don\'t use Magmar to get a passing grade. If it won\'t go in, that\'s our answer.'),
    narration('After an hour, Magmar put one foot across the line, then left. Blaine recorded both movements.'),
  ]),

  scene('resolution','conditional-assessment','The Last Question','The League assesses a Gym designed to stop itself. Blaine names who can end the challenge before it starts.',quiz,[
    speech(steward,'Your suspension is over. That does not entitle you to a licence.'),
    speech(blaine,'I understand.'),
    speech(steward,'During this assessment, Orin may halt the match. Fuji may halt the chamber. Your Pokémon may refuse an exercise.'),
    speech(blaine,'And I may halt it before any of them has to.'),
    speech(fuji,'That is the answer we are testing.'),
  ]),
  battle('resolution','league-assessment'),
  scene('resolution','volcano-licence','Leader of Cinnabar Gym','Blaine receives his licence with the inquiry permanently attached to the public record.',quiz,[
    speech(steward,'Cinnabar Gym is licensed for one year under independent safety review. The inquiry stays attached to the public record.'),
    speech(blaine,'Good.'),
    speech(orin,'You could sound a little happier.'),
    speech(blaine,'I am. But we got lucky with the results more than once. The system wasn\'t safe.'),
    speech(fuji,'That\'s almost what Nami used to say. We\'ll see tomorrow.'),
  ]),
  scene('resolution', 'first-quiz', 'Questions Before Fire', 'The first visitor thinks the old fire door is part of the quiz.', quiz, [
    narration('A visitor knocked on the warped fire door behind the glass. One corner still showed the original green paint.'),
    speech(orin, 'That\'s not one of the questions.'),
    speech(blaine, 'It can be. What do you do when the door on the plan won\'t open?'),
    narration('The visitor turned around and started counting the other exits.'),
  ]),

  scene('reflection', 'the-empty-station', 'Nami\'s Place', 'Orin asks whether the old monitoring desk has to stay where it is.', lab, [
    speech(orin, 'Nobody uses that desk. Do you mind if we move it?'),
    speech(blaine, 'Where to?'),
    speech(orin, 'Anywhere it doesn\'t eat half the second exit.'),
    narration('Blaine opened the top drawer. Under the spare clips was a note in Nami\'s handwriting: MOVE THIS.'),
    speech(blaine, 'I\'ll take the heavy end.'),
  ]),
  scene('reflection', 'when-the-answer-is-stop', 'The Last Reading', 'The rare response comes back during a routine recovery session.', lab, [
    narration('Magmar\'s pulse was steady. On the next screen, the wall temperature climbed past the angle Blaine knew by heart.'),
    speech(orin, 'We\'re getting it again.'),
    speech(blaine, 'Stop.'),
    narration('Orin\'s hand was already on the button. They waited for the green light before either of them reached for the logbook.'),
    speech(blaine, 'Write down the time, please.'),
  ]),
] }
