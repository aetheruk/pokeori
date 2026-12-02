import type { KantoGymChronicleStory } from '../types'
import { battle, character, game, narration, scene, speech, trainer } from '../helpers'

const theatre = '/backgrounds/chronicle-misty-water-theater.avif'
const cape = '/backgrounds/chronicle-misty-cerulean-cape.avif'

const misty = character('Misty', trainer('gym-kanto-misty'))
const daisy = character('Daisy', trainer('chronicle-daisy'))
const violet = character('Violet', trainer('chronicle-violet'))
const lily = character('Lily', trainer('chronicle-lily'))
const steward = character('League Steward', trainer('chronicle-steward'))

export const mistyChronicleStory: KantoGymChronicleStory = {
  sequence: [
    scene('backstory', 'the-count-of-four', 'Out of Step', 'Misty hears an opening in the middle of Daisy\'s finale.', theatre, [
      speech(daisy, 'Five, six, seven, eight. Misty, where were you on four?'),
      speech(misty, 'Inside Starmie\'s turn. There was a gap.'),
      speech(violet, 'There was a gap where you were meant to be standing, too.'),
      speech(lily, 'It looked great from underwater. Mind you, I had my eyes shut.'),
      speech(daisy, 'On four we move together. Write it on your hand if you have to.'),
    ]),
    scene('backstory', 'centre-water', 'The Youngest Sister', 'Daisy offers Misty the visible role the family understands.', theatre, [
      speech(daisy, 'You have the strongest entrance. Take centre water at Saturday\'s preview and the sponsors will finally stop asking whether you are old enough to be in the show.'),
      speech(misty, 'I am old enough to enter the League\'s Gym trial. The form is in my locker.'),
      speech(lily, 'A Leader trial? Here? We have never run a battle programme.'),
      speech(misty, 'That is why I submitted one.'),
      speech(daisy, 'Without telling us. Naturally.'),
    ]),
    game('backstory', 'finale-rehearsal'),
    scene('backstory', 'after-the-music', 'Two Kinds of Applause', 'Daisy wants a clean run. Misty wants the pool when the lights go down.', theatre, [
      speech(daisy, 'That was the first clean run all week. Keep it exactly like that for Friday.'),
      speech(misty, 'Can I have the pool tomorrow morning for a match?'),
      speech(violet, 'After ten. I\'m fixing the left platform and I like having all my fingers.'),
      speech(daisy, 'You\'re in the sponsor photos at ten.'),
      speech(misty, 'Put Starmie in the middle. It never blinks.'),
    ]),
    scene('backstory', 'the-hidden-form', 'Applicant: Misty Waterflower', 'The League application reveals how long Misty has prepared in private.', theatre, [
      speech(violet, 'Six months of tide charts, challenger rules, and a budget for lifeguards. You did all this after rehearsal?'),
      speech(misty, 'Usually after you went to bed. Daisy says plans sound less reckless in the morning, so I kept waiting for a good morning.'),
      speech(daisy, 'The trial is today at the Cape. Saturday\'s sponsor preview is also today, because the League moved your appointment after you filed.'),
      speech(misty, 'Then come to the trial. The preview can start without one person.'),
      speech(daisy, 'The preview was built around you. You made both choices by yourself and left the collision for the rest of us.'),
    ]),

    scene('development', 'a-cry-from-the-canal', 'Beyond the Stage Door', 'A cry carries into the theatre from the canal.', theatre, [
      narration('Lily cut the music. Under the rattle of the canal gate came a thin, wet whistle.'),
      speech(misty, 'There. Did you hear where it bounced?'),
      speech(daisy, 'I heard something. There\'s a boat club up by the bend.'),
      speech(violet, 'I\'ll open the outer doors. See if you can pick it out over the rest of the canal.'),
    ]),
    game('development', 'listen-across-the-water'),
    scene('development', 'the-cape-message', 'A Warning, Not a Challenge', 'Misty recognises that Gyarados is keeping boats away from an injured Horsea.', cape, [
      narration('At the Cape, a red Gyarados circled the narrow cove. Every time a boat came close, it struck the water in front of the bow and drove it back. Horsea\'s cry came from behind the rocks.'),
      speech(violet, 'It is attacking the harbour route. The rangers will drive it off if we report this.'),
      speech(misty, 'Look where it strikes. Always ahead of the boats, never through them. It is warning us away.'),
      speech(daisy, 'From what?'),
      speech(misty, 'The cove is too shallow for it. Something in there matters enough that it is willing to beach itself.'),
    ]),
    scene('development', 'chart-the-water', 'A Route Through the Cove', 'The sisters combine theatre rigging and Misty\'s tide knowledge to reach Horsea.', cape, [
      speech(lily, 'Our floating light frames can cross that gap. They are rated for three performers and one unnecessarily large costume.'),
      speech(daisy, 'They are not rescue rafts.'),
      speech(misty, 'No, but the joints flex with the current. If Violet anchors here and Lily feeds the line, I can get in without crossing Gyarados\'s circle.'),
      speech(violet, 'You know, we do occasionally have useful ideas before you have already jumped in the water.'),
      speech(misty, 'I am standing on land and listening. Mark the historic occasion.'),
    ]),
    game('development', 'chart-the-cove'),
    scene('development', 'behind-the-rocks', 'Horsea\'s Broken Fin', 'Misty reaches the cause of the commotion and sees the cost of rushing it.', cape, [
      narration('Horsea lay in a pocket of calm water, fishing line wrapped around its fin. Gyarados lowered its head between Misty and the rocks and waited to see what she would do.'),
      speech(misty, 'I am going to cut the line. Starmie stays behind me. Nobody pulls until Horsea stops twisting.'),
      speech(daisy, 'You are giving orders as if Gyarados agreed to them.'),
      speech(misty, 'It has been asking people to slow down all morning. I can do the same for it.'),
      speech(lily, 'For the record, you are much less scary when you ask.'),
    ]),

    scene('conflict', 'the-ranger-boat', 'The Boat in the Narrows', 'A ranger boat cuts off the cove before Misty can get Horsea clear.', cape, [
      speech(violet, 'Rope\'s through. I can hold the float from here.'),
      speech(lily, 'Tell that boat to cut its engine! It\'s pushing the float right onto the rocks.'),
      narration('The engine cut. Gyarados came up between the boat and the float, close enough for its tail to strike either.'),
      speech(misty, 'Starmie. Out here, with me. Daisy, when it turns this way, count us in.'),
    ]),
    battle('conflict', 'service-gyarados'),
    scene('conflict', 'the-horsea-rescue', 'When the Water Settles', 'The sisters bring Horsea out of the cove together.', cape, [
      narration('Gyarados slid back into deeper water. Daisy held up four fingers, folding one at a time as the swell passed.'),
      speech(daisy, 'And four. Go, Lily.'),
      narration('Lily got both hands under Horsea. Violet hauled them in without letting the rope scrape the rocks.'),
      speech(misty, 'Keep that fin in the water. Is the ranger\'s tank ready?'),
      speech(daisy, 'It is. Your trial started eleven minutes ago.'),
      speech(misty, 'Right. Give me a hand with the tank.'),
    ]),
    scene('conflict', 'the-preview-curtain', 'The Empty Centre', 'Back at the Gym, the sponsor preview fails without the role Daisy built around Misty.', theatre, [
      speech(lily, 'We moved Violet into centre water, but Seel kept looking for her old mark. The western fountain started a bar early and soaked the front row.'),
      speech(violet, 'One sponsor called it experimental. He was the nice one.'),
      speech(daisy, 'The preview did not fail because Misty rescued a Pokemon. It failed because we built a production with no understudy.'),
      speech(misty, 'You mean because I left.'),
      speech(daisy, 'I mean because all four of us keep pretending our plans are family decisions after making them alone.'),
    ]),
    scene('conflict', 'the-sisters-score', 'Not the Spare Sister', 'The preview went on without Misty. It didn\'t go well.', theatre, [
      speech(daisy, 'I told the sponsors you\'d caught a cold. Then one of them asked if it was the kind you catch on a ranger boat.'),
      speech(misty, 'You could\'ve told them what happened.'),
      speech(daisy, 'I don\'t have a show to sell if a single empty square sinks it. I found that out in front of forty people.'),
      speech(lily, 'I can learn Misty\'s part. I keep telling you.'),
      speech(violet, 'And I can move the centre mark. It\'s tape, Daisy.'),
      narration('Daisy looked at the empty mark, then peeled it up with her thumbnail.'),
    ]),
    scene('conflict', 'the-stewards-condition', 'One Trial Remains', 'The League offers a rescheduled trial only if Cerulean Gym agrees what is being assessed.', theatre, [
      speech(steward, 'The incident report supports your judgment at the Cape. It also describes a Gym with no declared operator and four different versions of what it is for.'),
      speech(daisy, 'Cerulean is a water performance venue managed by the Waterflower family.'),
      speech(misty, 'And I am proposing a licensed challenge programme inside it.'),
      speech(steward, 'Then the family has to nominate an acting Leader. The assessment will be a formal match against that nominee.'),
      speech(violet, 'Which means Daisy has to decide whether she is defending the old Gym or testing the new one.'),
    ]),

    scene('contemplation', 'pool-after-closing', 'No Audience', 'Daisy\'s still by the pool after the others go home.', theatre, [
      narration('Daisy took her shoes off and wrung the water from the ribbons. Misty sat down a little farther away than usual.'),
      speech(daisy, 'Did you put the trial date in your diary?'),
      speech(misty, 'In pen. I was going to tell you after.'),
      speech(daisy, 'After you won?'),
      speech(misty, 'Probably. Would you have come?'),
      speech(daisy, 'I would\'ve brought the girls. I\'d have complained about the seats.'),
    ]),
    scene('contemplation', 'daisys-question', 'The Outside Platform', 'Daisy tries one of Misty\'s challenge layouts.', theatre, [
      speech(daisy, 'All right, I\'m a challenger. Why wouldn\'t I go straight for the middle?'),
      speech(misty, 'Go on, then.'),
      narration('Daisy stepped onto the centre platform. Starmie turned on its edge and sent a ripple across the underside. Daisy grabbed the rail.'),
      speech(daisy, 'That\'s my turn from the finale.'),
      speech(misty, 'It is if the other person doesn\'t know the steps.'),
    ]),
    scene('contemplation', 'the-four-column-plan', 'A Gym With Two Doors', 'The sisters mark out separate hours on the old show board.', theatre, [
      speech(violet, 'Rehearsal till eleven. Challenge setup starts at noon. There\'s an hour in the middle when I\'d like to eat lunch.'),
      speech(lily, 'I\'ll learn Misty\'s part. For the show, I mean. Don\'t give me the challenge pool.'),
      speech(daisy, 'Who\'s paying the lifeguard?'),
      speech(misty, 'Challenge fees. Put it in my column.'),
      speech(daisy, 'Your column\'s already wider than mine.'),
      narration('Violet took a cloth and moved the line half an inch toward Daisy.'),
    ]),

    scene('resolution', 'trial-day', 'Daisy\'s Side of the Pool', 'Daisy has brought Goldeen and asked for the lights to be left on.', theatre, [
      speech(steward, 'The trial is for the challenge programme. The theatre permit isn\'t on the table.'),
      speech(daisy, 'Good. Goldeen and I don\'t know what we\'d do with the theatre permit.'),
      speech(misty, 'Goldeen? I thought you were saving her for Saturday.'),
      speech(daisy, 'She\'s been waiting for a chance to knock you off that platform since Thursday.'),
    ]),
    battle('resolution', 'daisys-challenge'),
    scene('resolution', 'the-cascade-licence', 'Leader of Cerulean Gym', 'Misty earns the role while Daisy retains a future that is not framed as defeat.', theatre, [
      speech(steward, 'Misty Waterflower, the League recognises your command, your safety judgment, and your adaptive strategy. Cerulean Gym may open its challenge programme under your direction.'),
      speech(misty, 'And the performance licence?'),
      speech(steward, 'Unchanged. We are licensing a Leader, not annexing a theatre.'),
      speech(daisy, 'So you get the afternoon keys. I get mornings, sponsor dinners, and the right to complain when Onix chips the tiles.'),
      speech(misty, 'Only if I get to complain when your fountains flood my referee marks.'),
    ]),
    scene('resolution', 'opening-challenge', 'The First New Programme', 'The first challenger discovers that Cerulean\'s performance history remains part of its battle identity.', theatre, [
      narration('The first official challenge began under the old stage lights. Platforms rose in an unfamiliar order, and the currents forced both trainers to rethink their opening plans.'),
      speech(violet, 'Misty asked for three platform changes. Daisy designed seven.'),
      speech(lily, 'Daisy says subtlety is what happens between two dramatic ideas.'),
      speech(misty, 'Challenger, watch the reflections. The pool shows you what is moving before the surface does.'),
      speech(daisy, 'And on four, try not to battle the chandelier.'),
    ]),

    scene('reflection', 'two-posters', 'Two Honest Posters', 'Two posters go up outside the Gym, one for the evening show and one for the challenge programme.', theatre, [
      narration('Two posters went up outside the Gym. One promised the Waterflower Sisters\' evening show. The other announced Cerulean Gym Challenges under Leader Misty. Neither poster called the other a special attraction.'),
      speech(misty, 'Your portrait is bigger.'),
      speech(daisy, 'There are three of us on that poster.'),
      speech(misty, 'My Starmie is bigger than my face. I approve.'),
      speech(violet, 'Amazing. We found the exact distribution of attention that keeps this family peaceful.'),
    ]),
    scene('reflection', 'the-next-count', 'On Four', 'Misty comes in before her challenge slot.', theatre, [
      speech(daisy, 'Your pool time starts at noon.'),
      speech(misty, 'I\'m here for the turn. Lily doesn\'t get enough water if Starmie goes when I tell it to.'),
      speech(lily, 'I can go early.'),
      speech(misty, 'No. I\'ll wait for you this time.'),
      narration('Daisy started the music again.'),
    ]),
  ],
}
