import type { ChronicleNarrativePhase } from '@/data/expeditions/types'
import type { TaskIcon } from '@/data/tasks/types'

export const PROTON_GOOD_OLD_DAYS_ID = 'proton-good-old-days'
export const PROTON_CAMPFIRE_TASK_ID = 'azalea-the-boss-man'
export const protonChronicleRequirement = [{ type: 'task_completed' as const, targetId: PROTON_CAMPFIRE_TASK_ID }]
export const protonChronicleActivityId = (id: string) => `${PROTON_GOOD_OLD_DAYS_ID}-${id}`

export const protonChronicleBackgrounds = {
  town: '/backgrounds/johto-azalea-town.avif',
  office: '/backgrounds/chronicle-giovanni-viridian-office.avif',
  warehouse: '/backgrounds/chronicle-erika-dye-warehouse.avif',
  silph: '/backgrounds/silph.avif',
  lab: '/backgrounds/chronicle-sabrina-teleport-lab.avif',
  plant: '/backgrounds/power-plant.avif',
  ruins: '/backgrounds/overgrown-ruins.avif',
  jungle: '/backgrounds/forest.avif',
  cinnabarLab: '/backgrounds/chronicle-blaine-cinnabar-lab.avif',
  news: '/backgrounds/violet-tv-studio.avif',
  arena: '/backgrounds/crystal-stadium.avif',
  training: '/backgrounds/chronicle-koga-training-courtyard.avif',
} as const

const speakers = {
  proton: ['Proton', 'proton'],
  giovanni: ['Giovanni', 'gym-kanto-giovanni'],
  petrel: ['Petrel', 'petrel'],
  ariana: ['Ariana', 'ariana'],
  archer: ['Archer', 'archer'],
  researcher: ['Silph Researcher', 'researcher-m'],
  worker: ['Depot Worker', 'engineer'],
  expeditionLead: ['Expedition Leader', 'ruin-maniac'],
  fieldResearcher: ['Field Researcher', 'researcher-f'],
  blaine: ['Blaine', 'gym-kanto-blaine'],
  aether: ['Aether Foundation Research Lead', 'aether-research-lead'],
  newResearcher: ['Researcher', 'researcher-m'],
  reporter: ['News Presenter', 'socialite'],
  gruntM: ['Rocket Recruit', 'rocket-grunt-m'],
  gruntF: ['Rocket Recruit', 'rocket-grunt-f'],
  kera: ['Lass Kera', 'lass'],
} as const

export interface ProtonPanel {
  speaker: keyof typeof speakers | 'narrator'
  message: string
}
type Background = keyof typeof protonChronicleBackgrounds
export type ProtonBeat = {
  id: string
  phase: ChronicleNarrativePhase
  phaseTitle: string
} & ({
  type: 'scene'
  name: string
  description: string
  background: Background
  narrationIcon?: TaskIcon
  panels: ProtonPanel[]
} | {
  type: 'game' | 'battle'
})

export const say = (speaker: ProtonPanel['speaker'], message: string): ProtonPanel => ({ speaker, message })
export const protonSpeaker = (speaker: ProtonPanel['speaker'], sceneTitle: string, narrationIcon: TaskIcon = { type: 'item', id: 'poke-ball' }) =>
  speaker === 'narrator'
    ? { title: sceneTitle, icon: narrationIcon }
    : { title: speakers[speaker][0], icon: { type: 'trainer' as const, id: speakers[speaker][1] } }

export const protonChronicleBeats: ProtonBeat[] = [
  {
    type: 'scene', id: 'by-the-fire', phase: 'backstory', phaseTitle: 'A Business, Not an Empire',
    name: 'The Good Old Days', description: 'Proton settles down beside the fire.', background: 'town',
    panels: [
      say('proton', 'You know, when people hear the name Team Rocket now, they picture a bunch of idiots in black uniforms nicking Pokémon. Can’t blame them, really.'),
      say('proton', 'But that’s not what it was when I joined. It wasn’t even primarily about Pokémon. It was about getting things from one end of Kanto to the other without them disappearing, breaking or arriving three weeks late.'),
      say('proton', 'Giovanni was a businessman. A bloody good one, too. Come on, let me take you back a bit.'),
    ],
  },
  {
    type: 'scene', id: 'the-depot', phase: 'backstory', phaseTitle: 'A Business, Not an Empire',
    name: 'The Morning Manifest', description: 'An early morning at a Rocket freight depot.', background: 'warehouse',
    narrationIcon: { type: 'trainer', id: 'engineer' },
    panels: [
      say('narrator', 'Years earlier. A freight depot outside Viridian City. The loading doors have barely opened when Giovanni arrives. Proton is already there.'),
      say('worker', 'The Cerulean delivery is ready, but the Pewter Mart called again. They’re down to their last few Antidotes. I can send a second van if you want?'),
      say('proton', 'Why send two? Load both orders, get the urgent medicine to Pewter first, then take the Cerulean stock on the second leg. Same van, one departure.'),
      say('giovanni', 'Provided the medicine arrives first. I’d rather spend a little more on transport than have the Mart ring me tomorrow and tell me a trainer needed something they didn’t have.'),
      say('proton', 'Already marked it as priority. I just need to sort the manifests.'),
      say('giovanni', 'Then let’s see it done.'),
    ],
  },
  { type: 'game', id: 'load-the-deliveries', phase: 'backstory', phaseTitle: 'A Business, Not an Empire' },
  {
    type: 'scene', id: 'a-promotion', phase: 'development', phaseTitle: 'The First Executive',
    name: 'An Offer', description: 'Giovanni calls Proton into his office after the delivery.', background: 'office',
    panels: [
      say('worker', 'Pewter just called. Everything arrived before they opened. Cerulean’s all accounted for, too.'),
      say('giovanni', 'Good. Proton, have you got a minute?'),
      say('proton', 'If this is about the van, it’s cheaper my way. I’ve worked it out.'),
      say('giovanni', 'I know. I want you to run our distribution operation. Not just this depot. All of it.'),
      say('proton', 'All of Kanto? You’re joking. Half the people here have been doing this longer than I’ve been alive.'),
      say('giovanni', 'And I’ve seen what they can do. I’ve also seen what you can do. You tell me when I’m wrong, and when something goes wrong you don’t leave it for somebody else. That’s worth considerably more to me than a long résumé.'),
      say('proton', 'Well. I’m not going to say no, am I?'),
      say('giovanni', 'Congratulations, Executive Proton. Don’t make me regret it.'),
    ],
  },
  {
    type: 'scene', id: 'growing-network', phase: 'development', phaseTitle: 'The First Executive',
    name: 'From Town to Town', description: 'The business begins to grow beyond the depot.', background: 'town',
    panels: [
      say('proton', 'I was the first Executive. I remember thinking he’d lost his mind. He could have hired someone twice my age with ten times my experience.'),
      say('proton', 'That was the thing with Giovanni, though. If he saw potential and loyalty in someone, he gave them a chance. All four of us were a lot younger than you’d expect for the jobs we ended up with.'),
      say('narrator', 'Within a few years, Rocket manages deliveries for Poké Marts across Kanto. Contracts with suppliers bring a new client to Giovanni’s office: Silph Co.'),
      say('proton', 'We knew every depot, road and wholesaler in Kanto. Silph made all sorts of things the Marts needed. Working together made sense.'),
    ],
  },
  {
    type: 'scene', id: 'the-silph-contract', phase: 'development', phaseTitle: 'A New Direction',
    name: 'Beyond the Loading Bay', description: 'A routine meeting at Silph Co. takes an unexpected turn.', background: 'silph',
    narrationIcon: { type: 'trainer', id: 'researcher-m' },
    panels: [
      say('researcher', 'The freight contract looks fine. Before you go, Mr. Giovanni, would you like to see where some of those components actually end up?'),
      say('giovanni', 'I’m not much of a scientist, I’m afraid. But I have a few minutes.'),
      say('narrator', 'They pass through workshops filled with Poké Ball casings and test instruments. Behind one door, Giovanni pauses beside a terminal showing an unfamiliar waveform.'),
      say('giovanni', 'What’s that?'),
      say('researcher', 'A research project. We’re exploring whether a Pokémon could be given a body made entirely by humans. Not just a machine that looks like one. A genuine Pokémon.'),
      say('proton', 'I thought he’d say something polite and walk off. We spent the next two hours in there.'),
    ],
  },
  {
    type: 'scene', id: 'petrels-notebook', phase: 'development', phaseTitle: 'A New Direction',
    name: 'An Unusual Appointment', description: 'Someone has to organise the growing research programme.', background: 'office',
    panels: [
      say('giovanni', 'Proton, this is Petrel. He’ll be helping coordinate our research involvement with Silph.'),
      say('proton', 'You’re a scientist, then?'),
      say('petrel', 'Oh, not at all. Give me a lab coat and I could probably fool someone for five minutes. Don’t ask me to run an experiment.'),
      say('petrel', 'But I can tell you exactly which experiments are waiting on equipment, which ones are using up the budget and why three different teams are ordering the same parts.'),
      say('giovanni', 'Precisely. Researchers should be doing research, not spending half their working day chasing each other for things. Petrel will manage the projects.'),
      say('proton', 'Second Executive? Well, that’s one less person I have to chase for a delivery address.'),
      say('petrel', 'You’re still going to have to chase me. Just not as often.'),
    ],
  },
  {
    type: 'scene', id: 'buying-in', phase: 'development', phaseTitle: 'A New Direction',
    name: 'More Than a Contract', description: 'Giovanni makes a much larger commitment to Silph Co.', background: 'office',
    narrationIcon: { type: 'trainer', id: 'gym-kanto-giovanni' },
    panels: [
      say('proton', 'I’d never seen him take an interest in anything quite like this. At first, we were just moving the equipment. Then he wanted updates. Then he wanted to know what the researchers needed to go further.'),
      say('giovanni', 'We have the capital. Silph has the people and the expertise. There’s no reason the work should stop at a promising theory.'),
      say('petrel', 'It’ll be a sizeable investment. There’s no guarantee any of this will work.'),
      say('giovanni', 'I understand that. We’re buying a substantial stake in Silph, not a guaranteed result. I want the researchers to have the resources to find out.'),
      say('narrator', 'Rocket becomes a major shareholder in Silph Co. The laboratories continue their work, now supported by the fortune built through Rocket’s commercial network.'),
    ],
  },
  {
    type: 'scene', id: 'new-life-old-world', phase: 'conflict', phaseTitle: 'A Pokémon Made by Humans',
    name: 'Where Do Pokémon Come From?', description: 'Petrel introduces Proton to the theory driving the project.', background: 'lab',
    panels: [
      say('researcher', 'Have either of you ever wondered where Magnemite came from?'),
      say('proton', 'The Power Plant. Usually in the way of something I need to get to.'),
      say('researcher', 'Fair. But in the records available to us, neither Magnemite nor Voltorb was seen more than a hundred years ago. No drawings, no reliable descriptions. They appear as electrical infrastructure and modern Poké Balls become commonplace.'),
      say('petrel', 'Which is why we’re looking through the old records as well as taking new readings. We need evidence, not just a nice story.'),
      say('researcher', 'One theory is that new Pokémon manifest in response to their surroundings. If their environment changes enough, entirely new kinds of Pokémon might emerge. It’s a theory, not a proven explanation.'),
      say('proton', 'So the things we make could have something to do with the Pokémon that turn up around us?'),
      say('researcher', 'Possibly. Our artificial Pokémon project grew out of that question. First, let’s get a good set of comparisons from some Pokémon we know already exist.'),
    ],
  },
  { type: 'game', id: 'compare-the-specimens', phase: 'conflict', phaseTitle: 'A Pokémon Made by Humans' },
  {
    type: 'scene', id: 'the-same-signature', phase: 'contemplation', phaseTitle: 'A Pokémon Made by Humans',
    name: 'Different Bodies, Same Energy', description: 'The results make the next experiment worth pursuing.', background: 'lab',
    panels: [
      say('researcher', 'Different heights, different weights, completely different biology. Yet the underlying Pokémon Energy signature is the same. It doesn’t matter whether we’re looking at a Weedle or a Voltorb.'),
      say('petrel', 'That’s the interesting bit. If Pokémon can exist with bodies as different as those, why assume a body built by us is somehow impossible?'),
      say('giovanni', 'And the digital model?'),
      say('researcher', 'Ready for another trial. We need stable power across the test equipment before initiating it.'),
      say('proton', 'Right. Something I actually know how to help with.'),
    ],
  },
  { type: 'game', id: 'power-the-test-bench', phase: 'contemplation', phaseTitle: 'A Pokémon Made by Humans' },
  {
    type: 'scene', id: 'first-porygon', phase: 'resolution', phaseTitle: 'The First Artificial Pokémon',
    name: 'Hello, Porygon', description: 'A seemingly impossible experiment finally works.', background: 'lab',
    narrationIcon: { type: 'pokemon', id: '137' },
    panels: [
      say('researcher', 'Power is stable. Starting the trial.'),
      say('narrator', 'The terminal flickers. A small angular figure appears in the observation chamber. It turns towards the glass, tilts its head and makes a curious sound.'),
      say('proton', 'Is that it? It looks like somebody’s made a dodgy model of a Farfetch’d.'),
      say('researcher', 'Porygon. And yes, that’s it. The body is artificial. The energy readings aren’t. We’ve actually done it.'),
      say('giovanni', 'May I see the readings?'),
      say('researcher', 'Of course. The signature matches the baseline. There’s nothing here to suggest it’s any less of a Pokémon than a Charmander or a Weedle.'),
      say('petrel', 'So what do we put on the report? Machine? Prototype?'),
      say('giovanni', 'Pokémon. Put Porygon on the report.'),
    ],
  },
  {
    type: 'scene', id: 'an-ordinary-pokemon', phase: 'resolution', phaseTitle: 'The First Artificial Pokémon',
    name: 'Just Another Pokémon', description: 'The researchers want to see how Porygon responds in a normal Pokémon battle.', background: 'lab',
    narrationIcon: { type: 'pokemon', id: '137' },
    panels: [
      say('researcher', 'It’s settled in surprisingly well, but we haven’t tested its response to a trainer in a battle yet. Would you mind helping? Just a friendly match with my Charmander.'),
      say('proton', 'What? Me? I usually move the equipment, not the things coming out of it.'),
      say('petrel', 'Come on. You’ve got more battle experience than half this floor. Let Porygon get used to you first.'),
      say('proton', 'Alright then, little fella. Fancy a battle?'),
      say('narrator', 'Porygon bobs towards Proton. The researcher steps into the practice area with Charmander.'),
    ],
  },
  { type: 'battle', id: 'porygon-practice', phase: 'resolution', phaseTitle: 'The First Artificial Pokémon' },
  {
    type: 'scene', id: 'a-real-pokemon', phase: 'resolution', phaseTitle: 'The First Artificial Pokémon',
    name: 'A Pokémon All the Same', description: 'Porygon passes its first friendly battle.', background: 'lab',
    panels: [
      say('proton', 'Look at you! I’ll take back what I said about Farfetch’d.'),
      say('researcher', 'It learns, tires, recovers and interacts with other Pokémon just as we’d expect. Its body happens to have been designed. That’s the difference.'),
      say('giovanni', 'Do you think it would ever have appeared without our help?'),
      say('researcher', 'I wouldn’t be surprised. If the environmental theory is correct, as computers become more widespread, Pokémon suited to that environment might appear quite naturally. Maybe it would look different, maybe not.'),
      say('petrel', 'So we’ve given one a head start, of sorts.'),
      say('giovanni', 'Perhaps. Either way, the implications are extraordinary.'),
    ],
  },
  {
    type: 'scene', id: 'the-price-of-progress', phase: 'resolution', phaseTitle: 'Changing Priorities',
    name: 'Someone Has to Pay for It', description: 'The success brings a new kind of pressure to the company.', background: 'office',
    panels: [
      say('petrel', 'Another three teams have submitted proposals based on the Porygon work. We’ll need new lab space, more staff and another set of instruments if we take them all on.'),
      say('proton', 'Have you got any idea how much equipment we’re talking? The distribution business is doing great, but we’re not made of money.'),
      say('giovanni', 'Exactly. That’s why I’ve brought in someone to oversee the commercial side while we expand research. Ariana, would you join us?'),
      say('ariana', 'I’ve reviewed the accounts. You’re making good money, but a lot of the supply contracts haven’t been renegotiated in years. Why are we sending stock from Viridian through Saffron when Silph’s depot can supply the eastern Marts directly?'),
      say('proton', 'Well, hello to you too.'),
      say('ariana', 'Hello. We can discuss the routes later. Right now we need to make sure research doesn’t spend more than the business can earn.'),
      say('giovanni', 'Ariana will oversee commercial operations. Proton will keep the network running, and Petrel will manage the research projects. I’d like you all to work together.'),
      say('proton', 'And then there were three.'),
    ],
  },
  {
    type: 'scene', id: 'the-fourth-chair', phase: 'reflection', phaseTitle: 'Changing Priorities',
    name: 'The Fastest Rising Star', description: 'One final Executive joins the table.', background: 'office',
    panels: [
      say('narrator', 'Some time later, there is an additional chair at the table.'),
      say('giovanni', 'This is Archer. He’ll be working closely with me from now on. I expect the three of you to keep him informed.'),
      say('archer', 'I look forward to working with you.'),
      say('proton', 'I’d barely met him before that meeting. What exactly he’d done to make such an impression on Giovanni, I couldn’t tell you.'),
      say('proton', 'He was the last Executive to join and somehow became Giovanni’s right-hand man before any of us had time to get used to him. Nobody really understood how it happened, except perhaps the pair of them.'),
      say('proton', 'Anyway. Archer. The less said about him, the better.'),
    ],
  },
  {
    type: 'scene', id: 'back-by-the-fire', phase: 'reflection', phaseTitle: 'Changing Priorities',
    name: 'Back to the Campfire', description: 'Proton finishes his first story as the Slowpoke Tails cook.', background: 'town',
    narrationIcon: { type: 'trainer', id: 'proton' },
    panels: [
      say('proton', 'Funny, isn’t it? You probably thought I was going to tell you how we used to steal Pokémon. But for a long time it was trucks, paperwork and a room full of people trying to work out whether something they’d built could really be alive.'),
      say('proton', 'Don’t get me wrong, we weren’t saints. Giovanni was no pushover and neither were we. But we were building something, and I was proud to be part of it.'),
      say('proton', 'Anyway, those tails aren’t going to eat themselves. Here, have one.'),
      say('narrator', 'You look back towards the lights of Azalea Town. It is strange to imagine that the same organisation you’ve been running from started out delivering supplies to Poké Marts.'),
    ],
  },
]
