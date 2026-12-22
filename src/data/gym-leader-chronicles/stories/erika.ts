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
    scene('backstory', 'the-calling-card', 'A Proper Future', 'The exhibition steward is due, and only Erika is expected to speak.', exhibition, [
      speech(mother, 'The steward will come to our table first. Let him ask about the garden before you show him the perfume.'),
      speech(erika, 'Sumi should be there for that. It’s her blend.'),
      speech(mother, 'She runs the greenhouse, darling. You receive the guests.'),
      narration('Erika looked down at the calling card. Only her own name was printed on it.'),
    ]),
    scene('backstory', 'sumis-bench', 'The Greenhouse Before Guests', 'Sumi lets Erika test the blend before the guests arrive.', greenhouse, [
      speech(sumi, 'Try that end of the strip. Give it a minute before you tell me it’s too sharp.'),
      speech(erika, 'Is that Gloom?'),
      speech(sumi, 'Only at the beginning. Your mother asked for roses.'),
      speech(erika, 'She asks for roses when she can’t remember what she had last time. May I try the next batch?'),
      speech(sumi, 'Here. Use my notes. Leave a little in the vial for me.'),
    ]),
    game('backstory', 'prepare-sumis-fragrance'),
    scene('backstory', 'a-name-on-the-label', 'Sumi\'s Formula', 'Erika writes Sumi’s name on the sample before it goes to the exhibition.', greenhouse, [
      speech(sumi, 'That’s right. Four drops. The fifth makes it smell like the maid’s cupboard.'),
      speech(erika, 'I’ll write that on the card.'),
      speech(sumi, 'The bit about the drops, I hope.'),
      narration('Erika wrote Sumi Arai under No. 4 and set the card beside the bottle to dry.'),
    ]),
    scene('backstory', 'the-rehearsed-answer', 'Off to the Exhibition', 'Erika’s mother takes the sample to the exhibition hall.', exhibition, [
      speech(mother, 'I’ll send this over with the rest. Where’s Sumi?'),
      speech(erika, 'Helping her brother at his warehouse. I told her I’d mind the cuttings.'),
      speech(mother, 'Tell her he can leave the rent with me at the exhibition. There’s no need for another trip across town.'),
      narration('Her mother put the bottle in its presentation box. She left the handwritten card on the table.'),
    ]),

    scene('development', 'celias-arrival', 'The Rival Arrangement', 'Celia helps Erika sort out the sample cards before the visitors arrive.', exhibition, [
      speech(celia, 'Your mother told mine we’re to represent two traditions in friendly contrast. That means she expects me to lose beautifully.'),
      speech(erika, 'Mine expects me to win without appearing to compete.'),
      speech(celia, 'How exhausting for both of us. Is that your fragrance?'),
      speech(erika, 'Sumi’s. I helped with the last blend. She lent me her notes, but the printer mixed up the Pokémon cards for the display.'),
      speech(celia, 'I’ll read her notes. You find the Pokémon that go with them. Then let’s get her name on the programme.'),
    ]),
    game('development', 'identify-the-notes'),
    scene('development', 'the-programme-proof', 'A Small Correction', 'Erika asks the steward to correct the credit before it goes to print.', exhibition, [
      narration('Erika crossed out House Tamamushi in the printer’s proof and wrote Sumi Arai beneath the fragrance title.'),
      speech(steward, 'Your mother signed off on the first version.'),
      speech(erika, 'Then I’ll ask her to sign this one. Could you hold the proof until she’s seen it?'),
      speech(steward, 'Until noon. After that the printer needs an answer.'),
    ]),
    scene('development', 'the-gym-proposal', 'A Public Garden', 'Erika asks what a Gym would mean for the garden and who can use it.', greenhouse, [
      speech(steward, 'Celadon needs a Gym. Your family has offered this site. Would you be willing to run it?'),
      speech(mother, 'She would be delighted.'),
      speech(erika, 'Could people come to the garden without an invitation?'),
      speech(steward, 'Yes. They’ll come to train, not just to see the flowers.'),
      speech(erika, 'Let them do both. Sumi, where could people raise their own cuttings?'),
      speech(sumi, 'Give me the empty bench by the door and find me some pots we don’t mind losing.'),
    ]),
    scene('development', 'celias-challenge', 'An Acceptable Spectacle', 'Celia offers Erika a chance to show the committee how she battles.', exhibition, [
      speech(celia, 'When I asked the committee how you battle, they told me what flowers you grow. Battle me at the exhibition. Let them see for themselves.'),
      speech(erika, 'Not next to the orchids. We’d need a proper floor.'),
      speech(celia, 'We can use the far end of the hall. I’ll get the flower tables moved back.'),
      speech(mother, 'A friendly demonstration would be charming. Celia’s loss would reassure the League without looking ambitious.'),
      speech(celia, 'There it is. Your mother has managed to insult us both while approving.'),
    ]),

    scene('conflict', 'the-stolen-credit', 'House Tamamushi No. 4', 'Erika finds that her correction didn’t make it into print.', exhibition, [
      narration('On opening morning, bottles lined the central table. The label and the programme both read House Tamamushi No. 4.'),
      speech(erika, 'Did the steward show you my correction?'),
      speech(mother, 'He did. I told him to print the original. People are coming to buy the family edition. I gave Sumi a bonus for the extra work.'),
      speech(sumi, 'Lady Tamamushi has been generous.'),
      speech(erika, 'She made the perfume. It should have her name on it.'),
      speech(mother, 'Lower your voice, please. She’s standing right here.'),
    ]),
    scene('conflict', 'celia-speaks', 'The Question Asked Aloud', 'Celia asks who made the perfume in front of the exhibition guests.', exhibition, [
      speech(celia, 'This is Sumi Arai’s fragrance, isn’t it? I saw her recipe in Erika’s notes yesterday.'),
      speech(steward, 'The programme says House Tamamushi.'),
      speech(celia, 'That’s the name on the bottle. I’m asking who made what’s inside.'),
      speech(mother, 'Celia, the referee’s ready for you.'),
      speech(celia, 'This won’t take a moment. Erika?'),
    ]),
    scene('conflict', 'the-silence', 'A Graceful Answer', 'The steward offers to change the display just before the exhibition match.', exhibition, [
      speech(steward, 'Miss Tamamushi. Should I put another name on the display?'),
      narration('Erika caught Sumi’s eye by the service doors. Sumi gave a quick shake of her head.'),
      speech(erika, 'Leave it as printed, please.'),
      speech(celia, 'Erika.'),
      speech(erika, 'The referee’s waiting.'),
    ]),
    battle('conflict', 'exhibition-rival'),
    scene('conflict', 'the-applause', 'Beautiful Restraint', 'The exhibition has its result. Celia is still waiting for an answer.', exhibition, [
      narration('The flowers on Celia\'s side had come out of their pots. She set the nearest one upright while the steward read the scores.'),
      speech(mother, 'Beautifully handled, Erika. The committee was quite impressed with your composure.'),
      speech(celia, 'Which part? I was looking down for most of it.'),
      narration('Erika picked up a loose label. It belonged to a different pot. She set it on the table between them.'),
    ]),
    scene('conflict', 'the-warehouse-threat', 'The Warehouse Key', 'Sumi explains why she didn’t want to be named in front of the guests.', warehouse, [
      narration('Sumi’s brother had left a spare warehouse key on the bench next to his rent receipt.'),
      speech(sumi, 'Your aunt came to look at the shelves this morning. She said the family might want the unit back when his lease is up.'),
      speech(erika, 'Does he have somewhere else to go?'),
      speech(sumi, 'Our mother’s back room. He’d have to sell most of his stock just to fit in it.'),
      speech(erika, 'Were you going to tell me?'),
      speech(sumi, 'I was going to catch you before the match. Then Celia asked in front of everyone.'),
    ]),
    scene('conflict', 'mothers-terms', 'The Price of the Garden', 'Erika’s mother offers the garden and a lease renewal, but won’t change the label.', greenhouse, [
      speech(mother, 'Take the appointment and we’ll give the garden to the Gym. We’ll renew the warehouse lease at the same rate. I’ve spoken to your aunt.'),
      speech(erika, 'Would you have renewed it if I’d named Sumi this morning?'),
      speech(mother, 'The warehouse comes up at the family meeting on Tuesday. I’m telling you what I can get them to agree to.'),
      speech(erika, 'And the fragrance?'),
      speech(mother, 'The bottles are already selling. I’m not taking our name off them.'),
      speech(erika, 'Then I want the greenhouse staff on Gym contracts, not household ones.'),
    ]),

    scene('contemplation', 'among-closed-flowers', 'The Late Shift', 'Erika stays to water the bench Sumi was meant to finish before the exhibition.', greenhouse, [
      speech(erika, 'Would you like me to ask Celia to drop it?'),
      speech(sumi, 'I\'d like her to ask me next time.'),
      narration('Erika set the watering can down. A little water ran out from under the saucer and into her cuff.'),
      speech(sumi, 'You\'re flooding that one. Here, swap with me.'),
    ]),
    scene('contemplation', 'celias-farewell', 'By the Cloakroom', 'Celia agrees to give the League a reference and decides to speak to Sumi herself.', exhibition, [
      speech(celia, 'The League wants a reference. I’ll tell them you beat me.'),
      speech(erika, 'And the rest?'),
      speech(celia, 'I owe Sumi an apology. I should’ve asked her before I put her in the middle of the room.'),
      speech(erika, 'She’ll be in the greenhouse until six, if you’d like to tell her that yourself.'),
    ]),
    scene('contemplation', 'the-private-label', 'The Specimen Drawer', 'Sumi keeps a second copy of the formula in the greenhouse.', greenhouse, [
      narration('Erika copied the proportions onto fresh paper. At the top she wrote Sumi Arai, Formula Four.'),
      speech(sumi, 'You\'ve put five drops.'),
      speech(erika, 'I have not.'),
      narration('She looked again and changed the five to a four. Sumi put the paper in the shallow drawer with the labels.'),
    ]),

    scene('resolution', 'the-league-table', 'A Candidate With Conditions', 'Erika asks for the greenhouse staff terms in writing before she’ll sit the assessment.', exhibition, [
      speech(steward, 'The committee’s happy with the site. If you pass the assessment, we can offer you the licence. Are you prepared to sit it?'),
      speech(erika, 'If the Gym hires its own greenhouse staff. They should keep the rights to new formulas and have their names on any research we publish.'),
      speech(mother, 'We can settle the paperwork after the assessment.'),
      speech(erika, 'I’d like it in writing before we start.'),
      speech(steward, 'I can attach those terms to the licence. I’ll bring you both a copy to sign.'),
    ]),
    battle('resolution', 'league-steward'),
    scene('resolution', 'the-rainbow-key', 'Leader of Celadon Gym', 'The steward brings the licence and its signed attachment.', greenhouse, [
      speech(steward, 'The licence is here. The staff terms are attached, as agreed.'),
      speech(mother, 'Should we take the photograph in the garden?'),
      speech(erika, 'In a moment. May I see the attachment, please?'),
      narration('Her mother held the smile until the steward lowered the camera.'),
    ]),
    scene('resolution', 'sumis-contract', 'Sumi\'s Copy', 'The new contract protects Sumi’s future work, but doesn’t cover Formula Four.', greenhouse, [
      speech(sumi, 'It says I own anything I make from Monday.'),
      speech(erika, 'I asked them to include Formula Four. They wouldn’t.'),
      speech(sumi, 'I know. Have you brought a pen?'),
      narration('Erika offered the good one from her coat. Sumi took her own from the soil tray and handed Erika the sheet marked COPY.'),
    ]),

    scene('reflection', 'the-hidden-bottle', 'The Unspoken Bloom', 'Celia asks Sumi what she wants to do with Formula Four.', greenhouse, [
      narration('The little sample still sat in the locked drawer, its label yellowed around Sumi’s name. The Gym had never stocked the house edition.'),
      speech(celia, 'Sumi, would you ever want to put this one out under your own name?'),
      speech(sumi, 'Not while my brother’s still renting from them. I’ll tell you if that changes.'),
      speech(erika, 'Shall I put it away?'),
      speech(sumi, 'Yes, please. Leave the new samples out, though. The Saturday group can smell those.'),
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
