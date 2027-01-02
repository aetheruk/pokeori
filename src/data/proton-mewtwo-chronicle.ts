import { PROTON_GOOD_OLD_DAYS_ID, protonChronicleRequirement, say, type ProtonBeat } from '@/data/proton-chronicle'

export const PROTON_MOST_POWERFUL_ID = 'proton-most-powerful-pokemon'
export const protonMewtwoActivityId = (id: string) => `${PROTON_MOST_POWERFUL_ID}-${id}`
export const protonMewtwoRequirement = [
  ...protonChronicleRequirement,
  { type: 'expedition_result' as const, targetId: PROTON_GOOD_OLD_DAYS_ID, expeditionStatus: 'completed' as const, count: 1 },
]

export const protonMewtwoBeats: ProtonBeat[] = [
  {
    type: 'scene', id: 'the-next-story', phase: 'backstory', phaseTitle: 'A New Obsession',
    name: 'The Most Powerful Pokémon', description: 'Proton takes another Slowpoke Tail and turns to the next part of his story.', background: 'town',
    panels: [
      say('proton', 'So, Porygon. Impressive as it was, that was just the beginning. I’m sure you know about the next big thing we did. It was on the news everywhere.'),
      say('proton', 'The birth of Mewtwo. You couldn’t turn on a television anywhere in the world without hearing about it for a while. To us, it was a turning point in the whole organisation.'),
      say('proton', 'Things had changed quite a bit by then. More laboratories, more staff, more experiments. Less of Giovanni. I used to see him most days, and suddenly I could go weeks without hearing from him.'),
      say('proton', 'He’d become fascinated by the stories of mythical Pokémon. Not just the creatures themselves, but how much of what people said about them might actually be true.'),
    ],
  },
  {
    type: 'scene', id: 'fifteen-teams', phase: 'backstory', phaseTitle: 'A New Obsession',
    name: 'Fifteen Expeditions', description: 'Petrel’s field research programme is growing at an extraordinary pace.', background: 'office',
    panels: [
      say('ariana', 'Fifteen active expedition teams? Please tell me that figure includes the groups that are coming home.'),
      say('petrel', 'It doesn’t. Two are following sightings abroad, three are surveying remote sites, and the others are scattered all over the place. Giovanni asked me to keep them going.'),
      say('proton', 'And how many have actually found anything?'),
      say('petrel', 'Well, we know which species have been mistaken for mythical Pokémon in quite a few places. That’s something.'),
      say('ariana', 'It isn’t much when I look at what we’re spending. Supplies, travel, accommodation, specialist equipment. And there’s still the cost of running the labs.'),
      say('giovanni', 'Then ensure the commercial operations can support it. A hundred years of people telling the same story without a satisfactory explanation is worth investigating. We need only one of those leads to amount to something.'),
      say('proton', 'It was a lot of money for a lot of very nice photographs of empty trees. Funny thing was, the team that actually found something was one of the ones closest to home.'),
    ],
  },
  {
    type: 'scene', id: 'southern-isles', phase: 'development', phaseTitle: 'A Strand of Hair',
    name: 'A Report from the Southern Isles', description: 'A field report arrives from a team investigating a suspected sighting.', background: 'ruins',
    narrationIcon: { type: 'trainer', id: 'ruin-maniac' },
    panels: [
      say('narrator', 'The field report describes an overgrown complex of ruins on the southern isles. An island resident reported a small, unfamiliar Pokémon slipping into the foliage.'),
      say('expeditionLead', 'We’ve marked the ruins where the sighting was reported. There’s a lot of vegetation between here and the inner chambers, and part of the original path has collapsed.'),
      say('fieldResearcher', 'We should be able to work our way around it, but let’s not disturb more than we have to. We’re looking for evidence, not trying to catch something.'),
      say('expeditionLead', 'I’ve got the route sketch here. Take a good look before we move on.'),
      say('proton', 'I was back in Kanto. It’s not as if I was hacking my way through the undergrowth with them. But I saw the route they’d marked out, and the report definitely got Giovanni’s attention.'),
    ],
  },
  { type: 'game', id: 'trace-the-ruins', phase: 'development', phaseTitle: 'A Strand of Hair' },
  {
    type: 'scene', id: 'an-old-depiction', phase: 'development', phaseTitle: 'A Strand of Hair',
    name: 'A Familiar Shape', description: 'The team records a weathered image inside the ruins.', background: 'ruins',
    narrationIcon: { type: 'item', id: 'researchers-journal-page' },
    panels: [
      say('fieldResearcher', 'There’s a carving over here. It’s not in great condition, but that looks like a Pokémon to me. Look at the tail.'),
      say('expeditionLead', 'Photograph the fragments before we go any further. We can put the image back together from the photographs.'),
      say('narrator', 'The expedition returns photographs of a worn image, assembled from fragments recorded at the site.'),
    ],
  },
  { type: 'game', id: 'reconstruct-the-relief', phase: 'development', phaseTitle: 'A Strand of Hair' },
  {
    type: 'scene', id: 'the-foliage', phase: 'development', phaseTitle: 'A Strand of Hair',
    name: 'Nothing More Than a Hair', description: 'A tiny trace from the jungle changes everything.', background: 'jungle',
    narrationIcon: { type: 'trainer', id: 'researcher-f' },
    panels: [
      say('narrator', 'The team carefully searches the vegetation near the reported sighting. Much of what they collect is ordinary material from the jungle. Among the samples is one very fine strand of hair.'),
      say('fieldResearcher', 'I don’t recognise this one. It was caught in the foliage near that opening. I’ll label where we found it.'),
      say('expeditionLead', 'Good. Send it back with the other samples. We’ll stay another few days in case anything else turns up.'),
      say('proton', 'How they picked one hair out of all that jungle, I’ll never know. I can barely find a dropped Poké Ball in grass. But that little thing made all the other expeditions worthwhile.'),
      say('proton', 'It was Mew. Or at least it was the first credible physical evidence we had of Mew. You have to understand what that meant at the time. People had spent their entire careers looking for it.'),
    ],
  },
  {
    type: 'scene', id: 'the-best-minds', phase: 'development', phaseTitle: 'Origin DNA',
    name: 'All Around One Table', description: 'The most promising sample is brought to a specialist laboratory.', background: 'cinnabarLab',
    narrationIcon: { type: 'trainer', id: 'aether-research-lead' },
    panels: [
      say('narrator', 'Blaine, researchers from Silph Co. and senior specialists from the Aether Foundation are brought together. The work is confidential.'),
      say('blaine', 'The initial readings are unlike anything I’ve seen in the specimens we normally handle. I want another team to check them independently.'),
      say('aether', 'Agreed. It’s not enough that it looks unusual. We need to make sure we’re all looking at the same evidence before drawing a conclusion.'),
      say('petrel', 'You’ll all have the materials and time you need. Please send your results through the same project register. No more copies floating around in different notebooks.'),
      say('proton', 'It was quite a room. We had some of the best minds in the world working on a sample so small you could scarcely see it.'),
      say('giovanni', 'First question: what have we actually found? Second question: what does it tell us? The rest can wait.'),
    ],
  },
  {
    type: 'scene', id: 'lab-register', phase: 'conflict', phaseTitle: 'Origin DNA',
    name: 'A Second Set of Eyes', description: 'Petrel asks Proton to put the study records in order before the researchers meet.', background: 'cinnabarLab',
    panels: [
      say('petrel', 'I’ve got a pile of study records from four different teams. The sample number, source notes, their findings and the independent review have all been filed separately.'),
      say('proton', 'I’m not reading all of that.'),
      say('petrel', 'You don’t have to understand it. Just help me assemble the records so Blaine can present them in a sensible order. Think of it as a manifest.'),
      say('proton', 'That I can do.'),
    ],
  },
  { type: 'game', id: 'assemble-the-record', phase: 'conflict', phaseTitle: 'Origin DNA' },
  {
    type: 'scene', id: 'origin-dna', phase: 'conflict', phaseTitle: 'Origin DNA',
    name: 'Unlimited Potential', description: 'The researchers discuss an extraordinary property of Mew’s DNA.', background: 'cinnabarLab',
    panels: [
      say('blaine', 'Whatever form it currently has, the biological information we’re observing seems to have an almost limitless capacity to express the characteristics of other Pokémon. I’ve never encountered anything like it.'),
      say('aether', 'It’s as if we’re looking at information that could underpin an enormous variety of Pokémon forms, rather than being limited to the characteristics of one species.'),
      say('petrel', 'Origin DNA. That’s what the teams have been calling it on the reports. Is that a reasonable description?'),
      say('blaine', 'As a working name. Not a complete explanation. There are still a great many things we don’t know.'),
      say('proton', 'I’m not going to pretend I understood all of that. Unlimited potential was the bit that stuck with me. And it certainly stuck with Giovanni.'),
      say('giovanni', 'Silph demonstrated that we can create a Pokémon. What we have here is biological. Could we do the same thing with the material from Mew?'),
      say('blaine', 'That is an entirely different undertaking. Porygon’s success doesn’t necessarily tell us how to do this.'),
      say('giovanni', 'I’m aware. It tells us not to dismiss the possibility.'),
    ],
  },
  {
    type: 'scene', id: 'the-recreation-project', phase: 'conflict', phaseTitle: 'Years of Failure',
    name: 'The Recreation Experiments', description: 'The organisation attempts to recreate a mythical Pokémon.', background: 'cinnabarLab',
    narrationIcon: { type: 'item', id: 'researchers-journal-page' },
    panels: [
      say('narrator', 'The confidential research programme changes direction. Years pass. New reports arrive, but the intended result never appears.'),
      say('petrel', 'We’re going to need more space for the project. The latest series of trials has produced more specimens, but we still haven’t achieved the form we’re aiming for.'),
      say('ariana', 'Again? I can fund what was agreed, but this programme keeps growing. We can’t keep adding another wing every time the same experiment goes wrong.'),
      say('blaine', 'We’re not going to improve the outcome by pretending the failed specimens didn’t happen. The records need to reflect all of them.'),
      say('proton', 'When I say failed, I don’t mean nothing came of it. Pokémon came out of those experiments. Thousands of them, in fact. Just never what the researchers intended to create.'),
      say('proton', 'Never saw any of that on the news, did you? It was never public. As for what those Pokémon actually were… well. I’m sure you can use your imagination.'),
    ],
  },
  {
    type: 'scene', id: 'a-new-researcher', phase: 'contemplation', phaseTitle: 'A Different Question',
    name: 'Someone New', description: 'A new researcher challenges the central assumption of the project.', background: 'cinnabarLab',
    panels: [
      say('proton', 'Then one day Giovanni brought someone new in. Magnificent man. I don’t mean he was the loudest person in the room. Usually he was the quietest. But when he spoke, the others listened.'),
      say('newResearcher', 'I’ve been through the summaries of the work so far. May I ask why the goal is specifically to recreate Mew?'),
      say('petrel', 'Because that is the Pokémon the original project set out to recreate.'),
      say('newResearcher', 'But we have a sample from Mew, not Mew itself. Despite years of work, the project keeps arriving at outcomes that don’t match the intended creature. Why insist that those outcomes must be copies?'),
      say('blaine', 'What would you propose instead?'),
      say('newResearcher', 'Look at Porygon. You did not set out to recreate an existing Pokémon. You created something new. What if we allowed the same distinction here?'),
      say('giovanni', 'Something born from Mew, but its own species.'),
      say('newResearcher', 'Exactly. A Pokémon in its own right. The potential may be quite unlike anything we already know.'),
      say('proton', 'And that was the moment everything shifted. He eventually went into hiding, but at the time I’d never seen Giovanni so taken with anyone’s ideas.'),
    ],
  },
  {
    type: 'scene', id: 'mewtwo-project', phase: 'contemplation', phaseTitle: 'A Different Question',
    name: 'The Mewtwo Project', description: 'The team begins a new research programme rather than attempting another replica.', background: 'office',
    panels: [
      say('giovanni', 'Petrel, close the recreation programme as a separate project. Keep its records. We are not losing years of work simply because the objective has changed.'),
      say('petrel', 'Understood. The new project will have its own team and reporting structure.'),
      say('ariana', 'And its own budget. Preferably one that stays on the page.'),
      say('giovanni', 'I’ll be taking a direct interest in this one. I need you to run the business without me having to attend every meeting.'),
      say('proton', 'You could see it happening. The more important the research was to Giovanni, the more of his former work fell to us. For a while we thought it was only temporary.'),
    ],
  },
  {
    type: 'scene', id: 'first-awakening', phase: 'resolution', phaseTitle: 'The Birth of Mewtwo',
    name: 'The Birth of Mewtwo', description: 'The new project succeeds where the old programme could not.', background: 'cinnabarLab',
    narrationIcon: { type: 'pokemon', id: '150' },
    panels: [
      say('narrator', 'A later research briefing. Behind the observation glass, a new Pokémon rests. It is neither Mew nor another failed replica. It opens its eyes.'),
      say('blaine', 'The readings are stable. We have a living Pokémon. The energy signature matches Pokémon Energy, and its physical form is stable. This is nothing like the specimens from the previous project.'),
      say('newResearcher', 'Give it a moment. It has only just opened its eyes.'),
      say('giovanni', 'Hello. You certainly are something new.'),
      say('narrator', 'The Pokémon watches Giovanni as he speaks. For a moment, nobody in the room says another word.'),
      say('petrel', 'I suppose it’s going to need a name.'),
      say('giovanni', 'Mewtwo.'),
      say('proton', 'The new project was an outright success. The facility continued its work, and Mewtwo thrived. That’s the Mewtwo everyone remembers seeing later.'),
    ],
  },
  {
    type: 'scene', id: 'breaking-news', phase: 'resolution', phaseTitle: 'The Birth of Mewtwo',
    name: 'Around the World', description: 'The announcement reaches televisions across every region.', background: 'news',
    panels: [
      say('reporter', 'In an unprecedented announcement today, researchers have confirmed the creation of a previously unknown Pokémon named Mewtwo. The project was supported by Giovanni, the businessman behind Team Rocket.'),
      say('reporter', 'The Pokémon is not a mechanical construct like Porygon, nor a resurrected fossil. It represents an altogether new development in Pokémon research.'),
      say('reporter', 'Giovanni has confirmed that he and Mewtwo will make a series of appearances around the world. A public exhibition battle is scheduled as part of the tour. Tickets have already sold out.'),
      say('proton', 'I was watching it on a little television in the office. One of the lads said even his grandmother had seen the news. We went from keeping the research quiet to seeing Giovanni on every channel.'),
      say('proton', 'And wherever he went, Mewtwo went with him. They were absolutely inseparable.'),
    ],
  },
  {
    type: 'scene', id: 'the-exhibition', phase: 'resolution', phaseTitle: 'The World Tours',
    name: 'Watch the Exhibition', description: 'An international exhibition match showcases Mewtwo’s extraordinary strength.', background: 'arena',
    narrationIcon: { type: 'pokemon', id: '150' },
    panels: [
      say('reporter', 'The arena is full. On one side, a highly experienced challenger with three powerful Pokémon. On the other, Giovanni has elected to bring just one.'),
      say('giovanni', 'Mewtwo, are you ready?'),
      say('narrator', 'Mewtwo moves into the arena. The crowd erupts. Relive the recorded exhibition from Giovanni’s side, with Mewtwo as the sole participating Pokémon.'),
    ],
  },
  { type: 'battle', id: 'world-tour-exhibition', phase: 'resolution', phaseTitle: 'The World Tours' },
  {
    type: 'scene', id: 'a-new-celebrity', phase: 'reflection', phaseTitle: 'The World Tours',
    name: 'The Most Powerful Pokémon', description: 'Giovanni and Mewtwo become known far beyond Kanto.', background: 'arena',
    narrationIcon: { type: 'trainer', id: 'gym-kanto-giovanni' },
    panels: [
      say('reporter', 'An extraordinary performance! Mewtwo has defeated all three of its opponents without Giovanni needing a second Pokémon. You could hear a pin drop throughout the final exchange.'),
      say('giovanni', 'Thank you for the match. And thank you, Mewtwo.'),
      say('narrator', 'The two leave the arena together. The cameras follow them. Images of the exhibition appear in newspapers and on television across the world.'),
      say('proton', 'He wasn’t just showing off. Giovanni was genuinely proud of Mewtwo. I don’t remember seeing him happier. Not whilst he was standing in front of a crowd, anyway.'),
    ],
  },
  {
    type: 'scene', id: 'running-rocket', phase: 'reflection', phaseTitle: 'The World Tours',
    name: 'Back at the Office', description: 'The Executives handle the business while Giovanni travels.', background: 'office',
    panels: [
      say('ariana', 'The supplier agreements are signed. Proton, the new routes are yours. Petrel, I need your project figures before Friday.'),
      say('petrel', 'Have you heard back from Giovanni on the lab questions?'),
      say('archer', 'I’ll speak to him. Carry on with the existing arrangements until you hear otherwise.'),
      say('proton', 'We used to have Giovanni in that chair for every meeting. By now, he was abroad half the time, and when he was in Kanto I was lucky if I caught him between visits to the researchers.'),
      say('proton', 'But we were Executives. We knew how to keep the business going. We got on with it.'),
    ],
  },
  {
    type: 'scene', id: 'one-mewtwo', phase: 'reflection', phaseTitle: 'The World Tours',
    name: 'Just the One?', description: 'Proton leaves you with an uncomfortable question.', background: 'town',
    narrationIcon: { type: 'item', id: 'slowpoke-tail' },
    panels: [
      say('proton', 'So there you have it. From a hair in a jungle to the most famous Pokémon in the world. Not bad for a logistics company.'),
      say('proton', 'Mind you, that’s the Mewtwo the world knows about. The one on the news, the one that toured with Giovanni.'),
      say('proton', 'We’d already spent years doing thousands of experiments before we got there. Now we actually knew what we were doing.'),
      say('proton', 'I’ll leave it up to you to decide whether you really think they stopped at one.'),
      say('narrator', 'Proton turns a Slowpoke Tail over on the fire. For the first time in a while, you have nothing to say.'),
    ],
  },
]
