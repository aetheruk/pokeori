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
    scene('backstory', 'the-count-of-four', 'Out of Step', 'Starmie takes the turn before Lily has cleared the pool.', theatre, [
      speech(daisy, "Stop the music. Lily, are you all right?"),
      speech(lily, "I'm fine. Hang on, I've lost my clip."),
      speech(misty, "Sorry! There was room when I sent Starmie in."),
      speech(violet, "There was room for Starmie. There wasn't room for Lily."),
      speech(daisy, "Look for Lily's hand on the rail. Then go on four. From the top, please."),
    ]),
    scene('backstory', 'centre-water', 'Centre Water', "Daisy has a part in mind for Misty at the sponsors' preview.", theatre, [
      speech(daisy, "I want you in the middle for tomorrow's preview. We'll use Starmie's turn to finish."),
      speech(misty, "Sure. What time do you need me?"),
      speech(daisy, "Be here by twelve. Earlier if you want dry towels."),
      speech(lily, "Can I learn the turn too? I know where I'm supposed to come up now."),
      speech(daisy, "After the preview, Lil. Let's get one version right first."),
    ]),
    game('backstory', 'finale-rehearsal'),
    scene('backstory', 'after-the-music', 'After Rehearsal', 'Misty asks to borrow the pool before the preview.', theatre, [
      speech(misty, "Can I use the pool first thing tomorrow? Starmie and I could do with another run."),
      speech(violet, "Depends. Are we talking a run of the finale or the sort where I have to fish a platform out of the deep end?"),
      speech(misty, "The second one. I'll fish it out myself."),
      speech(daisy, "Just leave us enough time to put it all back."),
    ]),
    scene('backstory', 'the-hidden-form', 'The Letter in the Locker', 'The League has moved Misty’s trial to the morning of the preview.', theatre, [
      narration('On Saturday morning, Misty laid a letter on the edge of the pool before Daisy could start the warm-up.'),
      speech(misty, "I applied to run League matches here. My trial's at the Cape at eleven. It was supposed to be next week."),
      speech(daisy, "You've applied to use our pool and this is the first I'm hearing of it?"),
      speech(misty, "I was going to tell you when I knew I'd got in. I didn't want to have the whole fight for nothing."),
      speech(daisy, "Well, I'd have liked the chance to say yes before you decided what I'd say."),
      speech(misty, "I'll be back by twelve. It's one match."),
    ]),

    scene('development', 'a-cry-from-the-canal', 'Beyond the Stage Door', 'A Pokémon cry cuts through the morning warm-up.', theatre, [
      narration('Lily turned off the music. For a moment all they could hear was the canal gate rattling. Then came the whistle again.'),
      speech(misty, "That sounds like a Horsea. Open the door a bit wider, would you?"),
      speech(lily, "It's coming from down by the bend. There it is again."),
      speech(misty, "Yeah. Come on. I want to see what's making it call like that."),
    ]),
    game('development', 'listen-across-the-water'),
    scene('development', 'the-cape-message', 'Boats at the Cove', "Gyarados won't let the boats near the rocks.", cape, [
      narration("A red Gyarados slapped the water in front of a skiff. The skiff turned. Gyarados let it go. Then, behind the rocks, came the same thin cry."),
      speech(violet, "Is that thing going after the boats?"),
      speech(misty, "Look at it. Soon as they turn away, it leaves them alone."),
      speech(daisy, "It's keeping them out of the cove. Can you see the Horsea?"),
      speech(misty, "Just past the flat rock. It's trying to swim and getting nowhere."),
    ]),
    scene('development', 'chart-the-water', 'The Float', "Violet finds a way into the shallows using the Gym's rigging.", cape, [
      speech(misty, "I'll swim round the back of the rocks."),
      speech(violet, "And who's pulling you out if the current pins you there? We can lower the little rehearsal float from this side."),
      speech(lily, "I'll go out on it. I do it every week when I collect the lanterns."),
      speech(daisy, "Violet takes the rope. I'll keep an eye on Gyarados. Misty, show Lily exactly where you saw it."),
      speech(misty, "Here. This rock, not the one with the gulls on it."),
    ]),
    game('development', 'chart-the-cove'),
    scene('development', 'behind-the-rocks', 'Fishing Line', 'Misty spots what has Horsea stuck.', cape, [
      narration("From the edge of the rocks Misty could see a strand of fishing line around Horsea's fin. Every time it kicked, the line went taut."),
      speech(misty, "It's snagged underneath. Lily, have you got the scissors from the rigging bag?"),
      speech(lily, "Yes. I can reach the line. I can't hold Horsea and cut it at the same time."),
      speech(misty, "Cut it first. I'll get Starmie alongside to steady the float. Don't try to lift Horsea till the line's loose."),
    ]),

    scene('conflict', 'the-ranger-boat', 'The Boat in the Narrows', 'The ranger boat’s wake pushes the float towards the rocks.', cape, [
      speech(lily, "Cut your engine! You're pushing us into the rocks!"),
      narration("The engine stopped, but the wake kept coming. Gyarados rose between the boat and the float."),
      speech(violet, "I can't pull Lily back with that tail in the way."),
      speech(misty, "Starmie, with me. We'll draw it out past the boat. Daisy, tell Lily when it's clear."),
    ]),
    battle('conflict', 'service-gyarados'),
    scene('conflict', 'the-horsea-rescue', 'When the Water Settles', 'Lily reaches Horsea while Gyarados backs into deeper water.', cape, [
      narration("Gyarados slid back into deeper water. Daisy held up a hand until the float stopped knocking against the rock."),
      speech(daisy, "Now, Lily."),
      narration('Lily cut the line and scooped up Horsea. Violet pulled the float back in.'),
      speech(lily, "I've got it. Misty, where do you want it?"),
      speech(misty, "In the ranger's tank. I'll go with it. You three can still make the preview if you go now."),
      speech(daisy, "All right. When the ranger's got it settled, come home. I'll talk to the sponsors."),
    ]),
    scene('conflict', 'the-preview-curtain', 'The Empty Centre', 'Misty comes back from the ranger station after the preview.', theatre, [
      narration("By the time Misty got back, Violet was mopping the front row."),
      speech(misty, "Is that from the show?"),
      speech(violet, "I took your spot. Seel went to my old mark and the fountain went off before either of us got there."),
      speech(lily, "One of the sponsors asked if the front row always got that wet. I said only if they paid extra."),
      speech(daisy, "You did the right thing staying with Horsea. I should've cut the finale."),
    ]),
    scene('conflict', 'the-sisters-score', 'Not the Spare Sister', "Lily asks Daisy to let her practise Misty's part.", theatre, [
      speech(misty, "How many of them stayed?"),
      speech(daisy, "Most of them. They'd like to see the end without getting wet."),
      speech(lily, "Let me learn her part, then. Violet had about ten minutes today. I can have all week."),
      speech(daisy, "All right. You and Seel, tomorrow morning. We'll start without the fountains."),
      speech(violet, "Oh, thank goodness."),
    ]),
    scene('conflict', 'the-stewards-condition', 'A Second Trial', 'The League can reschedule Misty’s trial if the Gym can host it.', theatre, [
      speech(steward, "The ranger told me what kept you. We can give you another trial, here at the Gym if the pool's available."),
      speech(daisy, "We've got rehearsals every morning. What exactly would you need?"),
      speech(steward, "An hour for the match. If Misty passes, we'll need regular hours for challengers and a lifeguard on duty."),
      speech(misty, "I've already worked out what a lifeguard would cost. Hang on, I'll get the folder."),
      speech(daisy, "Bring it here. I'd like to see which hours you've put down."),
    ]),

    scene('contemplation', 'pool-after-closing', 'No Audience', 'Misty shows Daisy the plan she sent the League.', theatre, [
      narration('Daisy worked through the folder in the empty theatre. Misty waited until she reached the last page.'),
      speech(misty, "I was going to show you after the trial. If I passed."),
      speech(daisy, "I'd have come to watch, you know. Violet would have brought a banner. A horrible one."),
      speech(misty, "I thought you needed me in the show."),
      speech(daisy, "I did. I can need you in the show and still want to see you win a match."),
    ]),
    scene('contemplation', 'daisys-question', 'The Outside Platform', 'Daisy tries the pool from a challenger’s side.', theatre, [
      speech(daisy, "If I go straight down the middle, can I get to Starmie before you go round the outside?"),
      speech(misty, "Try it. Hold on to the rail, though."),
      narration("Daisy stepped onto the middle platform. Starmie made the turn from the finale, and the platform tipped just enough for Daisy to grab the rail with both hands."),
      speech(daisy, "Right. That's why your lot always stay wide."),
      speech(misty, "The ones I didn't have to fish out, anyway."),
      speech(daisy, "Leave that platform where it is. I'll battle you for the trial."),
    ]),
    scene('contemplation', 'the-four-column-plan', 'Pool Hours', 'The sisters mark out rehearsal and challenge hours together.', theatre, [
      speech(violet, "Rehearsal till eleven, challenges from noon. That gives me an hour to change the rig and eat something."),
      speech(lily, "Where do you want me for the afternoon matches?"),
      speech(misty, "Wherever you like. The lifeguard's in my budget. You don't have to work both."),
      speech(daisy, "Write that down before she volunteers to do the books as well."),
      speech(lily, "I wasn't going to volunteer to do the books."),
    ]),

    scene('resolution', 'trial-day', "Daisy's Side of the Pool", 'Daisy takes the opposite side of the pool for the League trial.', theatre, [
      speech(steward, "Use the layout you'll use for challengers. Daisy, are you ready?"),
      speech(misty, "You've brought Goldeen? She hates the deep end."),
      speech(daisy, "She likes it fine. She just knows you always look for her in the shallows."),
      speech(misty, "Well, now I'm definitely looking there."),
    ]),
    battle('resolution', 'daisys-challenge'),
    scene('resolution', 'the-cascade-licence', 'Leader of Cerulean Gym', 'The League approves Misty’s challenge programme.', theatre, [
      speech(steward, "That's a pass. Once the lifeguard's on the rota, you can take challengers. Congratulations, Misty."),
      speech(misty, "Thanks. Daisy, did you put Goldeen in the deep end just to get me to look away from Seel?"),
      speech(daisy, "Yes. It nearly worked, too."),
      narration("Daisy took the spare pool key off her ring and held it out to Misty."),
      speech(daisy, "Here. Don't let Violet catch you making another copy."),
    ]),
    scene('resolution', 'opening-challenge', 'The First Challenger', 'The pool opens for its first official Gym match.', theatre, [
      narration('At noon the lifeguard took her seat. The first challenger stopped at the edge of the pool, waiting for the platforms to settle.'),
      speech(misty, "The two by the rail are fixed. The middle one moves. You can take either side to start."),
      speech(daisy, "Want the stage lights off?"),
      speech(misty, "Leave them. They can see where they're putting their feet."),
    ]),

    scene('reflection', 'two-posters', 'Two Posters', 'Lily puts up the posters for the show and the Gym challenges.', theatre, [
      speech(lily, "From the pavement, can you read what time the show starts?"),
      speech(violet, "I can read 'Lily' from the pavement. The time could do with being a bit bigger."),
      speech(misty, "Starmie's covering the time on mine. Give me the pen and I'll put it underneath."),
      narration('Lily held the bottom of the poster flat while Misty wrote.'),
    ]),
    scene('reflection', 'the-next-count', 'On Four', 'Misty comes in early to rehearse the turn with Lily.', theatre, [
      speech(daisy, "You're early. Pool's still ours for another hour."),
      speech(misty, "I know. Lily, can we try that turn again? I'll wait till you've got a hand on the rail."),
      speech(lily, "You actually going to look this time?"),
      speech(misty, "Yes. And if I miss it you can splash me."),
      narration("Daisy started the music. Misty watched Lily's hand find the rail before she sent Starmie in."),
    ]),
  ],
}
