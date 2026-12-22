import type { KantoGymChronicleStory } from '../types'
import { battle, character, game, narration, scene, speech, trainer } from '../helpers'

const office = '/backgrounds/chronicle-giovanni-viridian-office.avif'
const home = '/backgrounds/chronicle-giovanni-family-dining-room.avif'
const road = '/backgrounds/gym-ground.avif'
const giovanni = character('Giovanni', trainer('gym-kanto-giovanni'))
const silver = character('Silver', trainer('chronicle-silver'))
const ariana = character('Ariana', trainer('ariana'))
const cato = character('Cato', trainer('gamer'))
const hadrian = character('Hadrian', trainer('chronicle-hadrian'))
const housekeeper = character('Mrs Vale', trainer('maid'))

export const giovanniChronicleStory: KantoGymChronicleStory = { sequence: [
  scene('backstory', 'breakfast-ledger', 'Breakfast Ledger', 'Silver wants a time he can put on his tournament form.', home, [
    speech(silver, 'There are two tickets. Is yours going to say Giovanni or Dad?'),
    speech(giovanni, 'Giovanni. Mrs Vale can collect mine with yours. What time?'),
    speech(silver, 'Final\'s at seven. Dinner at eight. You knew that yesterday.'),
    narration('Giovanni wrote eight in the margin next to the western road\'s repair estimate.'),
  ]),
  scene('backstory','the-western-contract','A Road Nobody Wants','Giovanni negotiates the terms for reopening the western road, including a condition that favours Viridian residents.',office,[
    speech(hadrian,'The League will lease the road but cannot fund the reconstruction. Whoever repairs it gets the freight rights for ten years.'),
    speech(giovanni,'Seven years, and Viridian residents ride free.'),
    speech(hadrian,'You are negotiating against your own advantage?'),
    speech(giovanni,'If the city resents the toll, we will spend half our budget guarding the trucks. Keeping them happy early saves money later.'),
  ]),
  game('backstory','read-the-parcel-map'),
  scene('backstory','silver-practises','The Seat Reserved','Silver trains while Giovanni handles calls from the edge of the room.',home,[
    speech(silver,'Persian keeps watching the telephone instead of me.'),
    speech(giovanni,'Persian is better at that than I am.'),
    speech(silver,'So do I.'),
    speech(giovanni,'Show me the opening again. This time do not chase when Sneasel sidesteps.'),
    speech(silver,'Will you say that from the front row?'),
    speech(giovanni,'From the front row.'),
  ]),
  scene('backstory', 'ariana-at-the-door', 'The Second List', 'Ariana knows whose trucks can make it over the western pass.', office, [
    speech(ariana, 'The council\'s list has six lorries. Two of them have been on blocks since spring.'),
    speech(giovanni, 'What can you get me?'),
    speech(ariana, 'Four that start. Drivers want paying even if the council calls it a donation.'),
    speech(giovanni, 'Put them on my account.'),
    speech(ariana, 'They\'re already on your account. I\'m asking which set of books.'),
  ]),

  scene('development','the-blocked-pass','Stone on the Western Road','Giovanni puts Rhyhorn on the western road where cameras can see it while the real work happens out of frame.',road,[
    narration('The landslide had left boulders above a narrow shelf. Giovanni put Rhyhorn where every camera could see it and smaller crews where no reporter could record which depots they served.'),
    speech(hadrian,'Your plan restores passage in six weeks.'),
    speech(giovanni,'Four, if the League stops sending observers who mistake clipboards for labour.'),
    speech(ariana,'Cato\'s people are waiting beyond the ridge.'),
    speech(giovanni,'They wait until the convoy has moved.'),
  ]),
  game('development','clear-the-western-road'),
  scene('development','first-convoy','A Public Success','The western road reopens two days ahead of the eastern route and the city council wants Giovanni to take the vacant Gym site.',road,[
    narration('The first relief convoy reached Viridian two days ahead of the eastern route. Shops reopened. Families lined the road and cheered the man who had turned delay into movement.'),
    speech(hadrian,'The city council wants you to take the vacant Gym site.'),
    speech(giovanni,'A Gym was not part of the road contract.'),
    speech(hadrian,'Viridian sees you as the only person who finishes what institutions start.'),
    speech(ariana,'And a licensed arena gives private traffic a respectable reason to enter the city.'),
  ]),
  scene('development', 'cato-collects', 'The Western Toll', 'Cato won\'t move his crew until Giovanni deals with the extra charge.', road, [
    speech(cato, 'First three lorries have paid. The fourth can go when your driver makes up the difference.'),
    speech(giovanni, 'What difference?'),
    speech(cato, 'Two tyres gone. My lads have been out here since five. Your office said to take reasonable expenses.'),
    speech(giovanni, 'Send the tyres to my office. Move the barrier.'),
    narration('Cato sent Raticate under the barrier and left his hand resting on the gate.'),
  ]),
  battle('development','relief-raiders'),
  scene('development', 'a-cleaner-story', 'The Press Copy', 'Giovanni approves the public account before the drivers are paid.', office, [
    speech(ariana, 'I\'ve got four drivers waiting for their money and two of Cato\'s boys asking which version you\'re telling.'),
    speech(giovanni, 'Pay the drivers. Tell the paper the road is open.'),
    speech(ariana, 'They\'ll ask who blocked it.'),
    speech(giovanni, 'Then tell them who opened it.'),
  ]),

  scene('conflict','gym-assessment-date','Two Appointments','The final Gym assessment is scheduled on the same evening as Silver\'s tournament.',office,[
    speech(hadrian,'The League panel can attend Thursday at seven. Miss it and the appointment moves to next quarter.'),
    speech(giovanni,'Thursday is unavailable.'),
    speech(ariana,'The southern depot meeting is Thursday.'),
    speech(giovanni,'So is Silver\'s tournament.'),
    speech(hadrian,'Then decide which appointment can exist without you.'),
  ]),
  scene('conflict','silver-hears-half','Dinner at Eight','Giovanni repeats the promise to Silver without mentioning how many other things are scheduled for the same night.',home,[
    speech(silver,'Mrs Vale says your black suit is laid out. That is the League-meeting suit.'),
    speech(giovanni,'The assessment ends before your final.'),
    speech(silver,'If I reach the final.'),
    speech(giovanni,'You will.'),
    speech(silver,'You said that before my last match too.'),
    speech(giovanni,'Front row. Dinner at eight. I gave you my word.'),
  ]),
  scene('conflict', 'the-assessment', 'Viridian\'s Candidate', 'Hadrian wants a name for the Gym\'s complaints form before the battle.', office, [
    speech(hadrian, 'A driver told me he paid for the road twice. Where does a challenger go if they think they\'ve been charged twice here?'),
    speech(giovanni, 'They come to me.'),
    speech(hadrian, 'I already have a box for your name. I need a different name in this one.'),
    narration('Giovanni slid the form aside to make room for his Poké Balls.'),
    speech(giovanni, 'Shall we see whether you need the second page?'),
  ]),
  battle('conflict','league-assessment'),
  scene('conflict', 'six-ten', 'The Depot Keys', 'Ariana brings an immediate choice as Giovanni is about to leave.', office, [
    speech(ariana, 'The west drivers won\'t unload. They want someone from our end to sign for the stock.'),
    speech(giovanni, 'Send Petrel.'),
    speech(ariana, 'I tried. He\'d have to give them a copy of the depot keys.'),
    narration('Giovanni took his coat off the back of the chair and stood with it over one arm.'),
    speech(giovanni, 'How long?'),
    speech(ariana, 'If you want the keys back tonight, longer than you\'ve got.'),
  ]),
  scene('conflict', 'the-ten-minute-choice', 'Seven O\'Clock', 'Giovanni keeps his driver waiting downstairs.', office, [
    narration('The driver rang twice. Giovanni turned the desk phone face down and went back to the clause the depot owners had added.'),
    speech(ariana, 'I can finish this. I\'ll have to let them keep a set of keys.'),
    speech(giovanni, 'No. Read me the part about shared access again.'),
    narration('The car was still outside at seven. At the tournament hall, the marshal cleared Silver\'s empty guest chair out of the aisle.'),
  ]),
  scene('conflict', 'front-row-empty', 'Twenty-Three Past Ten', 'Mrs Vale has cleared one place at the table.', home, [
    narration('The dining clock read ten twenty-three. A runner-up trophy stood next to the notice for the municipal bins.'),
    speech(housekeeper, 'He asked me not to wake him.'),
    speech(giovanni, 'Did they give him that?'),
    speech(housekeeper, 'Yes. He asked me to leave it here for you to see.'),
    narration('Giovanni turned the trophy round to look for the engraver\'s mark.'),
  ]),
  scene('conflict','that-is-not-mine','A Replacement for Presence','Silver refuses the trophy Giovanni ordered.',home,[
    speech(silver,'That trophy is not mine.'),
    speech(giovanni,'It is better than the one they gave you.'),
    speech(silver,'I did not win it, and you did not see why.'),
    speech(giovanni,'There will be another tournament.'),
    speech(silver,'Will you be there?'),
    speech(giovanni,'I will clear the date.'),
    speech(silver,'You cleared Thursday too.'),
  ]),

  scene('contemplation', 'the-ledger-entry', 'Before the Doors Open', 'The road accounts are in profit before the Gym takes its first booking.', office, [
    narration('The first full quarter of the road came in above forecast. Viridian Gym was still waiting for its opening date.'),
    speech(housekeeper, 'Do you want me to leave the tournament ticket on your desk?'),
    speech(giovanni, 'Put it with the invitation.'),
    speech(housekeeper, 'It is with the invitation. I\'m asking whether you\'d like the desk cleared.'),
  ]),
  scene('contemplation', 'hadrians-warning', 'A Second Name', 'Hadrian comes back for the unsigned complaints form.', office, [
    speech(hadrian, 'The League can issue your licence. I still need a second name on this form.'),
    speech(giovanni, 'Who did you have in mind?'),
    speech(hadrian, 'Someone who can answer a complaint without telling you who made it.'),
    narration('Hadrian laid a pen on the last page. Giovanni left it there until Hadrian had gone.'),
  ]),
  scene('contemplation', 'outside-silvers-door', 'An Apology Without Entry', 'Giovanni stops outside Silver\'s room without bringing anything to offer.', home, [
    speech(giovanni, 'I could have left the office. I stayed.'),
    narration('The music on the other side of the door stopped.'),
    speech(giovanni, 'I said ten minutes. By then I knew it wasn\'t going to be ten.'),
    speech(silver, 'I have school tomorrow.'),
    speech(giovanni, 'All right. Good night.'),
    narration('He waited a moment for the music to start again, then went downstairs.'),
  ]),

  scene('resolution', 'opening-day', 'Leader of Viridian Gym', 'Hadrian checks the complaints desk on opening day.', office, [
    narration('The first visitors queued past a stack of unopened programmes. Silver\'s copy was still in the drawer upstairs.'),
    speech(hadrian, 'Is that your name on the second desk?'),
    speech(giovanni, 'It\'s the referee\'s. The League has his number.'),
    speech(hadrian, 'Good. So do I.'),
    narration('Giovanni unlocked the front doors. He kept the upstairs key.'),
  ]),
  scene('resolution','first-challenger','The Earth Badge Standard','Giovanni designs the Gym\'s challenge around position and pressure rather than brute force.',office,[
    speech(giovanni,'Ground is position, not just weight. You win by knowing which way out is still open after the obvious one closes.'),
    speech(ariana,'A civic lesson?'),
    speech(giovanni,'A practical one.'),
    speech(hadrian,'Those are not mutually exclusive.'),
    narration('The challenger entered a Gym as controlled as the road, each obstacle teaching dependence on the next.'),
  ]),
  scene('resolution','dinner-reset','Eight O\'Clock Again','Giovanni has left instructions with the housekeeper to hold calls. Silver realises he spoke to Hadrian.',home,[
    speech(housekeeper,'No calls at the table. I have your written instruction.'),
    speech(giovanni,'And if the Gym burns?'),
    speech(silver,'Then somebody on the rota handles it.'),
    speech(giovanni,'You talked to Hadrian.'),
    speech(silver,'He came to my tournament.'),
    narration('Dinner began at eight. Silver discussed strategy, not forgiveness. Giovanni listened without correcting the distinction.'),
  ]),

  scene('reflection','the-second-final','A Seat Occupied','Giovanni sits through Silver\'s next tournament without taking any calls, and stays after Silver loses.',home,[
    narration('At the next tournament, Giovanni arrived before the doors opened. He disliked the narrow seats, the crowd, and every minute in which no decision required him.'),
    speech(ariana,'The southern depots are asking for you.'),
    speech(giovanni,'They can ask Petrel.'),
    speech(ariana,'He will concede shared access.'),
    speech(giovanni,'Then we will take it back later.'),
    narration('Silver lost in the semifinal. Giovanni stayed through the presentation.'),
  ]),
  scene('reflection', 'dinner-at-eight', 'The Box Upstairs', 'Silver talks about his match while Mrs Vale serves dinner.', home, [
    speech(silver, 'You stayed after I lost.'),
    speech(giovanni, 'I saw the girl on the far side switch her lead. Did you?'),
    speech(silver, 'Not until the second time. Pass the salt.'),
    narration('Upstairs, Silver\'s chipped trophy stood on the shelf. In Giovanni\'s office, the replacement was still in its box.'),
  ]),
] }
