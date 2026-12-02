import type { KantoGymChronicleStory } from '../types'
import { battle, character, game, narration, scene, speech, trainer } from '../helpers'

const greenhouse = '/backgrounds/chronicle-erika-greenhouse.avif'
const exhibition = '/backgrounds/chronicle-erika-flower-exhibition.avif'
const warehouse = '/backgrounds/chronicle-erika-dye-warehouse.avif'

const erika = character('Erika', trainer('gym-kanto-erika'))
const mother = character("Erika's Mother", trainer('chronicle-erika-mother'))
const sumi = character('Sumi', trainer('chronicle-sumi'))
const celia = character('Celia', trainer('chronicle-celia'))
const steward = character('Exhibition Steward', trainer('chronicle-steward'))

export const erikaChronicleStory: KantoGymChronicleStory = {
  sequence: [
    scene('backstory', 'the-calling-card', 'A Proper Future', 'Erika\'s mother is setting the order for the exhibition introductions.', exhibition, [
      speech(mother, 'You will meet the steward before the committee. Wait until he asks about the garden.'),
      speech(erika, 'What if he asks who planted it?'),
      speech(mother, 'Then say we have been very fortunate with our staff.'),
      narration('Erika turned over the calling card. The back was blank.'),
    ]),
    scene('backstory', 'sumis-bench', 'The Greenhouse Before Guests', 'Sumi lets Erika test the blend before the guests arrive.', greenhouse, [
      speech(sumi, 'Try that end of the strip. Give it a minute before you tell me it\'s too sharp.'),
      speech(erika, 'Is that Gloom?'),
      speech(sumi, 'Only at the beginning. Your mother asked for roses.'),
      speech(erika, 'She asks for roses when she can\'t remember what she had last time. May I try the next batch?'),
      narration('Sumi passed her the little scale, not the mixing bowl.'),
    ]),
    game('backstory', 'prepare-sumis-fragrance'),
    scene('backstory', 'a-name-on-the-label', 'Sumi\'s Formula', 'There\'s room on the label for a name if Erika writes small.', greenhouse, [
      speech(sumi, 'Four drops. The fifth makes it smell like the maid\'s cupboard.'),
      speech(erika, 'I\'ll write that on the card.'),
      speech(sumi, 'The bit about the drops, I hope.'),
      narration('Erika wrote Sumi Arai under No. 4 and set the card beside the bottle to dry.'),
    ]),
    scene('backstory', 'the-rehearsed-answer', 'The Introduction', 'Erika\'s mother runs through what to say when the steward arrives.', exhibition, [
      speech(mother, 'When he asks about the scent, say our greenhouse.'),
      speech(erika, 'Will Sumi be there?'),
      speech(mother, 'She\'s busy. You\'re welcome to thank her afterwards.'),
      speech(erika, 'I expect I shall have time to thank her before, too.'),
    ]),

    scene('development', 'celias-arrival', 'The Rival Arrangement', 'Celia arrives expecting a social contest and recognises Erika\'s real interest.', exhibition, [
      speech(celia, 'Your mother told mine we are to represent two traditions in friendly contrast. That means she expects me to lose beautifully.'),
      speech(erika, 'Mine expects me to win without appearing to compete.'),
      speech(celia, 'How exhausting for both of us. Is that the fragrance? It is far too interesting to have come from the committee.'),
      speech(erika, 'Sumi developed it. I helped refine the last notes.'),
      speech(celia, 'Then put that on the programme before someone wealthier discovers she invented it.'),
    ]),
    game('development', 'identify-the-notes'),
    scene('development', 'the-programme-proof', 'A Small Correction', 'Erika changes the programme and believes the written name will be enough.', exhibition, [
      narration('Erika crossed out House Tamamushi in the printer\'s proof and wrote Sumi Arai beneath the fragrance title. The correction looked small enough to survive unnoticed.'),
      speech(steward, 'Your mother approved the first wording.'),
      speech(erika, 'The first wording was inaccurate.'),
      speech(steward, 'Accuracy is rarely the only consideration at an exhibition.'),
      speech(erika, 'That does not make it accurate.'),
    ]),
    scene('development', 'the-gym-proposal', 'A Public Garden', 'The League invites Erika\'s family to sponsor a Gym and assumes she will lead it.', greenhouse, [
      speech(steward, 'Celadon needs a licensed Gym. Your family owns the garden site and funds the horticultural society. The committee believes Erika would be an elegant candidate.'),
      speech(mother, 'She would be delighted.'),
      speech(erika, 'You have not asked whether I want to be a Gym Leader.'),
      speech(mother, 'You train every morning and lecture guests about plant care. That could turn an odd habit into real standing.'),
      speech(sumi, 'It might also give her authority over what the garden teaches.'),
    ]),
    scene('development', 'celias-challenge', 'An Acceptable Spectacle', 'Celia proposes a battle that can prove Erika\'s skill in terms the committee understands.', exhibition, [
      speech(celia, 'The committee thinks you are a flower arrangement with a family name. Battle me during the exhibition.'),
      speech(erika, 'Public combat beside rare orchids sounds like a poor horticultural decision.'),
      speech(celia, 'Then design it carefully. Show them the patience, conditions and restraint Grass Pokemon require.'),
      speech(mother, 'A friendly demonstration would be charming. Celia\'s loss would reassure the League without looking ambitious.'),
      speech(celia, 'There it is. Your mother has managed to insult us both while approving.'),
    ]),

    scene('conflict', 'the-stolen-credit', 'House Tamamushi No. 4', 'Erika discovers her correction has been removed and Sumi\'s work absorbed into the family name.', exhibition, [
      narration('On opening morning, crystal bottles lined the central table. Their labels read House Tamamushi No. 4. Sumi\'s name appeared nowhere in the hall.'),
      speech(erika, 'I corrected the programme.'),
      speech(mother, 'And I corrected an impulsive breach of discretion. Guests are buying the family edition. Sumi will receive a private bonus.'),
      speech(sumi, 'Lady Tamamushi has been generous.'),
      speech(erika, 'That is not what we agreed.'),
      speech(mother, 'Do not force an employee to contradict me in public.'),
    ]),
    scene('conflict', 'celia-speaks', 'The Question Asked Aloud', 'Celia publicly credits Sumi, forcing Erika toward the statement she has rehearsed avoiding.', exhibition, [
      speech(celia, 'This is Sumi Arai\'s fragrance, is it not? Erika described her method to me yesterday.'),
      speech(steward, 'The programme attributes the edition to House Tamamushi.'),
      speech(celia, 'A house did not bruise petals, correct the carrier oil or discover the settling note.'),
      speech(mother, 'Celia, friendly rivalry need not become vulgar.'),
      speech(celia, 'Erika can settle it. Tell them whose work is in the bottle.'),
    ]),
    scene('conflict', 'the-silence', 'A Graceful Answer', 'The steward asks Erika to settle the question before the exhibition match.', exhibition, [
      speech(steward, 'Miss Tamamushi. Whose formula are we presenting?'),
      narration('Erika found Sumi by the service doors. Sumi shook her head once, hardly enough to move the ribbon at her collar.'),
      speech(erika, 'The programme lists the house under which it was exhibited.'),
      speech(celia, 'Yes. I can read it.'),
      speech(erika, 'I believe we\'re keeping the referee waiting.'),
    ]),
    battle('conflict', 'exhibition-rival'),
    scene('conflict', 'the-applause', 'Beautiful Restraint', 'The exhibition has its result. Celia is still waiting for an answer.', exhibition, [
      narration('The flowers on Celia\'s side had come out of their pots. She set the nearest one upright while the steward read the scores.'),
      speech(mother, 'Beautifully handled, Erika. The committee was quite impressed with your composure.'),
      speech(celia, 'Which part? I was looking down for most of it.'),
      narration('Erika picked up a loose label. It belonged to a different pot. She set it on the table between them.'),
    ]),
    scene('conflict', 'the-warehouse-threat', 'The Warehouse Key', 'Sumi shows Erika why she shook her head.', warehouse, [
      narration('Sumi\'s brother had left a spare warehouse key on the bench. It was still tied to this month\'s rent receipt.'),
      speech(sumi, 'Mother\'s back room isn\'t big enough for his stock. If he loses this unit, he\'ll have to sell what he can\'t carry home.'),
      speech(erika, 'Did she say she\'d take it?'),
      speech(sumi, 'Your aunt came to look at the shelves this morning. She brought a tape measure.'),
    ]),
    scene('conflict', 'mothers-terms', 'The Price of the Garden', 'The Gym land is offered on terms that make Erika\'s status both leverage and restraint.', greenhouse, [
      speech(mother, 'The family will donate the garden if you accept the appointment. Sumi keeps her position. The workshop lease remains favourable.'),
      speech(erika, 'And the fragrance?'),
      speech(mother, 'House Tamamushi owns work commissioned in its greenhouse.'),
      speech(erika, 'You are making a Gym out of the same arrangement.'),
      speech(mother, 'I am giving you influence. Refusing it to preserve your innocence would help nobody beneath you.'),
    ]),

    scene('contemplation', 'among-closed-flowers', 'The Late Shift', 'Erika stays to water the bench Sumi was meant to finish before the exhibition.', greenhouse, [
      speech(erika, 'Would you like me to ask Celia to drop it?'),
      speech(sumi, 'I\'d like her to ask me next time.'),
      narration('Erika set the watering can down. A little water ran out from under the saucer and into her cuff.'),
      speech(sumi, 'You\'re flooding that one. Here, swap with me.'),
    ]),
    scene('contemplation', 'celias-farewell', 'By the Cloakroom', 'Celia has an invitation to testify and a train to catch.', exhibition, [
      speech(celia, 'The League wants a reference. I\'ll tell them you beat me.'),
      speech(erika, 'And the rest?'),
      speech(celia, 'I\'ll tell them what I did, too. I should\'ve asked Sumi before I put her in the middle of the room.'),
      speech(erika, 'She\'ll be in the greenhouse until six, if you\'d like to tell her that yourself.'),
    ]),
    scene('contemplation', 'the-private-label', 'The Specimen Drawer', 'Sumi keeps a second copy of the formula in the greenhouse.', greenhouse, [
      narration('Erika copied the proportions onto fresh paper. At the top she wrote Sumi Arai, Formula Four.'),
      speech(sumi, 'You\'ve put five drops.'),
      speech(erika, 'I have not.'),
      narration('She looked again and changed the five to a four. Sumi put the paper in the shallow drawer with the labels.'),
    ]),

    scene('resolution', 'the-league-table', 'A Candidate With Conditions', 'Erika accepts the assessment without pretending the opportunity was freely chosen.', exhibition, [
      speech(steward, 'Your battle demonstration was exceptional. Your family\'s garden meets every requirement. Do you accept nomination as Celadon Gym Leader?'),
      speech(erika, 'I accept, with employment contracts for greenhouse staff independent of my family\'s household and published attribution for future Gym research.'),
      speech(mother, 'Those details can be discussed privately.'),
      speech(erika, 'Then my acceptance can also be discussed privately.'),
      speech(steward, 'The League will put the conditions in writing.'),
    ]),
    battle('resolution', 'league-steward'),
    scene('resolution', 'the-rainbow-key', 'Leader of Celadon Gym', 'The steward brings the licence and its signed attachment.', greenhouse, [
      speech(steward, 'The licence is here. The staff terms are attached, as agreed.'),
      speech(mother, 'Should we take the photograph in the garden?'),
      speech(erika, 'In a moment. May I see the attachment, please?'),
      narration('Her mother held the smile until the steward lowered the camera.'),
    ]),
    scene('resolution', 'sumis-contract', 'Sumi\'s Copy', 'Two copies of the new contract arrive, neither covering Formula Four.', greenhouse, [
      speech(sumi, 'It says I own anything I make from Monday.'),
      speech(erika, 'Yes. I tried to get Friday included.'),
      speech(sumi, 'I know. Have you brought a pen?'),
      narration('Erika offered the good one from her coat. Sumi took her own from the soil tray and handed Erika the sheet marked COPY.'),
    ]),

    scene('reflection', 'the-hidden-bottle', 'The Unspoken Bloom', 'Erika keeps the original formula as a private reminder of what her composure cost.', greenhouse, [
      narration('Years later, a plain bottle remained in the locked specimen drawer. Its paper label had yellowed around Sumi\'s name. Erika never displayed it at the Gym and never allowed House Tamamushi No. 4 to be used there.'),
      speech(celia, 'You could tell the story now. Your position is secure.'),
      speech(erika, 'Sumi\'s brother still leases the warehouse. My position is secure because the same web remains.'),
      speech(celia, 'So you will wait again.'),
      speech(erika, 'Yes. I am not asking you to find that admirable.'),
    ]),
    scene('reflection', 'after-closing', 'A Garden That Remembers', 'Erika and Sumi close the greenhouse for the night.', greenhouse, [
      narration('Erika finished the daybook. Beside each bench she wrote the names of the people who had worked it.'),
      speech(sumi, 'If you come in early tomorrow, you might catch the cereus.'),
      speech(erika, 'How early?'),
      speech(sumi, 'Early enough that there won\'t be anybody to explain it to.'),
      narration('Erika put the daybook away. The lamp above the specimen drawer stayed on.'),
    ]),
  ],
}
