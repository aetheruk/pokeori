import { PROTON_MOST_POWERFUL_ID, protonMewtwoRequirement } from '@/data/proton-mewtwo-chronicle'
import { say, type ProtonBeat } from '@/data/proton-chronicle'

export const PROTON_DEPARTURE_ID = 'proton-the-day-i-walked-away'
export const protonDepartureActivityId = (id: string) => `${PROTON_DEPARTURE_ID}-${id}`
export const protonDepartureRequirement = [
  ...protonMewtwoRequirement,
  { type: 'expedition_result' as const, targetId: PROTON_MOST_POWERFUL_ID, expeditionStatus: 'completed' as const, count: 1 },
]

export const protonDepartureBeats: ProtonBeat[] = [
  {
    type: 'scene', id: 'after-the-tours', phase: 'backstory', phaseTitle: 'Never Enough',
    name: 'The Day I Walked Away', description: 'Proton stares into the fire for a moment before continuing.', background: 'town',
    panels: [
      say('proton', 'The Mewtwo days were surprisingly short-lived, you know. You’d think if you’d created the most powerful Pokémon the world had ever seen, you might be satisfied with that. At least for a while.'),
      say('proton', 'Not Giovanni. It wasn’t long before the world tours were over and the old Mewtwo laboratory was being repurposed.'),
      say('proton', 'What for? Your guess is as good as mine. For the first time since he’d made me an Executive, there was a project I wasn’t in on.'),
      say('proton', 'I didn’t think much of it then. I had more than enough to do myself.'),
    ],
  },
  {
    type: 'scene', id: 'not-on-the-list', phase: 'development', phaseTitle: 'Never Enough',
    name: 'Not on the List', description: 'A routine delivery request is redirected.', background: 'office',
    panels: [
      say('proton', 'I’ve just had one of the depot lads ask me about a delivery to the Mewtwo lab. Who’s expecting it?'),
      say('petrel', 'Send him to me. We’re handling everything for that site directly now.'),
      say('proton', 'You’re doing my deliveries as well, are you? You can have the paperwork that goes with them if you like.'),
      say('petrel', 'It’s just that particular site. Giovanni’s keeping the project team rather small.'),
      say('proton', 'Fair enough. Tell him he owes me a drink, I haven’t seen him in weeks.'),
      say('narrator', 'Proton leaves the request with Petrel and returns to his own department.'),
    ],
  },
  {
    type: 'scene', id: 'training-day', phase: 'development', phaseTitle: 'The People Behind the R',
    name: 'Training Day', description: 'Proton takes a morning session with a group of new recruits.', background: 'training',
    panels: [
      say('proton', 'Right, before you lot get any exciting ideas about going out on your own, I want to see how much you actually know about your Pokémon.'),
      say('gruntM', 'We’ve been practising, sir. Every day this week.'),
      say('gruntF', 'He’s been practising looking intimidating in the mirror.'),
      say('proton', 'Terrifying, mate. Unfortunately your reflection isn’t going to be much use to you in a Pokémon battle.'),
      say('proton', 'Come on, look at these Pokémon. Different strengths, different weaknesses. Tell me what each one’s good at.'),
    ],
  },
  { type: 'game', id: 'know-your-pokemon', phase: 'development', phaseTitle: 'The People Behind the R' },
  {
    type: 'scene', id: 'put-it-into-practice', phase: 'development', phaseTitle: 'The People Behind the R',
    name: 'Put It into Practice', description: 'Proton offers a friendly training match.', background: 'training',
    panels: [
      say('gruntM', 'Any chance of a battle with an Executive, then?'),
      say('proton', 'Since you asked. Let’s see what you’ve learnt. Don’t worry about losing, worry about learning nothing from it.'),
      say('gruntF', 'Go on then, show him the terrifying face.'),
      say('gruntM', 'Oh, give it a rest!'),
    ],
  },
  { type: 'battle', id: 'training-match', phase: 'development', phaseTitle: 'The People Behind the R' },
  {
    type: 'scene', id: 'after-practice', phase: 'development', phaseTitle: 'The People Behind the R',
    name: 'Next Time', description: 'The recruits gather up their Pokémon and prepare to head out.', background: 'training',
    panels: [
      say('gruntM', 'I’ll get you next time!'),
      say('proton', 'That’s what I want to hear. Now get those Pokémon looked after before you even think about another battle.'),
      say('gruntF', 'Same time tomorrow, boss?'),
      say('proton', 'Wouldn’t miss it.'),
      say('proton', 'I was in charge of training and recruitment by then, among other things. Got to know a fair few people over the years. Good bunch, most of them.'),
      say('proton', 'I quite liked that part of the job.'),
    ],
  },
  {
    type: 'scene', id: 'the-call', phase: 'conflict', phaseTitle: 'The Incident',
    name: 'The Call', description: 'An ordinary day is interrupted by news from the laboratory.', background: 'office',
    panels: [
      say('narrator', 'Sometime later, Proton is at his desk. A worker rushes in.'),
      say('worker', 'Sir, there’s been an incident at the laboratory. I’ve just heard from one of the supply teams. The building’s gone.'),
      say('proton', 'Gone? What do you mean gone? Where’s Giovanni?'),
      say('worker', 'I don’t know, sir. Nobody’s telling us anything.'),
      say('narrator', 'Proton immediately tries to contact Giovanni. There is no answer.'),
      say('proton', 'Petrel. Pick up. Come on, pick up.'),
    ],
  },
  {
    type: 'scene', id: 'no-answers', phase: 'conflict', phaseTitle: 'The Incident',
    name: 'No Answers', description: 'Proton finally gets a chance to speak to Petrel and Archer.', background: 'office',
    panels: [
      say('proton', 'What the hell happened?'),
      say('petrel', 'There was an incident. I’m still dealing with the aftermath.'),
      say('proton', 'I know there was an incident. The lab’s gone! Where’s Giovanni?'),
      say('archer', 'He was at the site. Several members of the project team didn’t make it.'),
      say('proton', 'And Giovanni?'),
      say('archer', 'He isn’t coming back, Proton.'),
      say('proton', 'You’ve got to give me something more than that. What were you doing in there?'),
      say('petrel', 'I can’t discuss the project with you.'),
      say('narrator', 'Proton waits for one of them to say more. Neither does.'),
    ],
  },
  {
    type: 'scene', id: 'small-circle', phase: 'contemplation', phaseTitle: 'The Incident',
    name: 'A Small Circle', description: 'Back at the campfire, Proton chooses his words carefully.', background: 'town',
    panels: [
      say('proton', 'That’s what I meant when I said he was gone. Several people involved in the project didn’t make it. Giovanni was among them, as far as anything I was ever told. The lab was destroyed.'),
      say('proton', 'I can’t tell you what happened in that room, kid. I wasn’t in it. Petrel and Archer knew about the project. I’m sure Ariana did too, though she wouldn’t say a bloody word.'),
      say('proton', 'And do you know what was strange? In the weeks that followed, several fairly high-profile researchers who hadn’t even been in the room at the time disappeared.'),
      say('proton', 'One day I could have got hold of them. The next I couldn’t. No explanation. Nothing.'),
      say('proton', 'I’m not going to pretend I know what happened to those people either. I don’t.'),
    ],
  },
  {
    type: 'scene', id: 'business-as-usual', phase: 'conflict', phaseTitle: 'Business as Usual',
    name: 'Three Months Later', description: 'The executive office is busy, but Giovanni’s chair remains empty.', background: 'office',
    panels: [
      say('narrator', 'Three months after the incident. Ariana and Archer have been attending more and more meetings together. On this occasion, Proton finds them reviewing the commercial figures.'),
      say('ariana', 'The Game Corners are doing well enough, but there’s a great deal more we could get out of them. Increase the stakes. I want figures from every branch next week.'),
      say('archer', 'And the recruitment programme?'),
      say('ariana', 'Expand it. We’ve got plenty of work for the extra people.'),
      say('proton', 'Funny. I’m in charge of recruitment and this is the first I’ve heard of it.'),
      say('ariana', 'You’ll get the details when we’ve finished drawing them up.'),
      say('proton', 'Right. And how about the other matter we were supposed to be discussing three months ago?'),
      say('archer', 'We have an organisation to run, Proton.'),
      say('proton', 'Yes, I’m aware of that. I’ve been running bits of it for quite a while.'),
    ],
  },
  {
    type: 'scene', id: 'new-instructions', phase: 'conflict', phaseTitle: 'Business as Usual',
    name: 'New Instructions', description: 'The changes begin to reach the people Proton has trained.', background: 'training',
    panels: [
      say('gruntF', 'Boss, can I ask you something? We’ve been told to go around the shops on the list. They’ve all got to pay us now. Some of them haven’t even got a contract with Rocket.'),
      say('proton', 'Who told you to do that?'),
      say('gruntF', 'It came down with the new assignments. I thought you’d signed off on it.'),
      say('proton', 'No. I haven’t. Leave it with me.'),
      say('gruntM', 'They’ve said the next group of new recruits is coming in on Monday. We haven’t finished training the last lot.'),
      say('proton', 'I’ll speak to them about that as well.'),
      say('narrator', 'The recruits look relieved. Proton looks at the assignment sheet again.'),
      say('proton', 'You lot go get some lunch.'),
    ],
  },
  {
    type: 'scene', id: 'empty-calendar', phase: 'contemplation', phaseTitle: 'Business as Usual',
    name: 'Not Invited', description: 'Proton discovers that the other executives are meeting without him.', background: 'office',
    panels: [
      say('worker', 'Sorry, sir, I thought you were upstairs with the other Executives.'),
      say('proton', 'What meeting?'),
      say('worker', 'Oh. I’m sorry. I assumed you knew.'),
      say('narrator', 'Proton checks his calendar. There is nothing scheduled. It is not the first time.'),
      say('proton', 'Recruitment drives, shakedowns, bigger stakes at the Game Corners. Everything seemed to be about squeezing more money or more people out of something.'),
      say('proton', 'Usually I found out what we’d agreed to do from one of my own recruits. By the time I saw the other three, the decisions had already been made.'),
      say('proton', 'But Giovanni? The incident? Nobody wanted to talk about either of them.'),
    ],
  },
  {
    type: 'scene', id: 'enough', phase: 'resolution', phaseTitle: 'Enough',
    name: 'Enough', description: 'Proton confronts the other three Executives.', background: 'office',
    panels: [
      say('proton', 'I’ve got a recruitment list I didn’t approve, a stack of complaints from people we’re supposedly doing business with and about half my department asking me what’s going on.'),
      say('ariana', 'We’re restructuring. It’s necessary if the organisation is going to keep growing.'),
      say('proton', 'Restructuring? Giovanni’s gone and none of you can even say his name. The second I bring him up, suddenly everyone’s got somewhere else to be.'),
      say('petrel', 'Proton, not now.'),
      say('proton', 'When, then?! It’s been months, Petrel. We’ve all got our fancy offices because that man gave us a chance!'),
      say('archer', 'This discussion is going nowhere.'),
      say('proton', 'You know what? You’re absolutely right. It is. You lot can have it.'),
      say('ariana', 'What are you talking about?'),
      say('proton', 'My department, my office, my bloody title. All yours. I’m done.'),
      say('narrator', 'Proton leaves his keys on the desk. Nobody stops him.'),
    ],
  },
  {
    type: 'scene', id: 'the-last-day', phase: 'resolution', phaseTitle: 'Enough',
    name: 'The Last Day', description: 'Word spreads quickly through the training department.', background: 'training',
    panels: [
      say('gruntM', 'Is it true? You’re leaving?'),
      say('proton', 'I am. Don’t think this means you have to do the same. You’ve all got your own lives to get on with.'),
      say('gruntF', 'Well, a few of us have been talking. We’re not too keen on how things have been going either.'),
      say('proton', 'You don’t owe me anything.'),
      say('gruntM', 'We know.'),
      say('narrator', 'A small group of trainers leaves Team Rocket that day. Proton goes his own way.'),
      say('proton', 'A few of them left in solidarity. Never asked them to. I didn’t even know where I was going myself.'),
    ],
  },
  {
    type: 'scene', id: 'a-life-on-the-road', phase: 'reflection', phaseTitle: 'A Life on the Road',
    name: 'A Life on the Road', description: 'The story returns to the present, and the fire has burned low.', background: 'town',
    panels: [
      say('proton', 'Power-hungry. That’s what they are. We lose a great man, and it’s all swept under the rug so they can each claim a bigger slice of the pie. Disgusting.'),
      say('proton', 'Since then? I’ve just been travelling. See a new town, do the odd bit of work, move on when I feel like it. Turns out I’m not very good at saving Pokédollars.'),
      say('kera', 'Which is why you should’ve told us you were sleeping outside!'),
      say('proton', 'Will you give over? I’ve had worse beds than that when I’ve paid for a hotel.'),
      say('kera', 'Here. There’s another tail left.'),
      say('proton', 'You know, I had some really good times with Rocket. I’m not going to lie and say otherwise. But that organisation isn’t the one I joined all those years ago.'),
      say('proton', 'Anyway. That’s my story. If any of it helps you with whatever it is you’re doing, good luck, kid.'),
      say('narrator', 'For the first time all evening, nobody has much to say. You sit together for a while, listening to the last of the fire crackle.'),
    ],
  },
]
