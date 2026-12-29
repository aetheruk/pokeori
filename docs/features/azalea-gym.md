# Azalea Gym: Web routing and Bugsy

After **Slow Success**, **Talk of the Town** opens at the same time as Kurt’s Workshop. Bugsy gives the player the Spinarak profile icon; equip it to wear the costume. The puzzle only requires the costume; there is no team type restriction.

## Web routing trial

The `azalea-gym-trial` is a one-time clear of the grid-adventure web-routing variant. The same movement and switch state is used by the client and the server's rock-push transcript verifier. It has eight rooms with wooden platforms, silk strands, rope ladder passages, and four colour-coded reels. Each reel toggles a global flag, so previously visited rooms can change. A disabled silk tile cannot be crossed. Passages preserve the flags and allow return travel, and Undo/Restart restore the appropriate earlier state. The final interaction is with Bugsy's overworld sprite, not a battle.

For another trial, provide `settings.webRouting` on a rock-push grid adventure: grid size, entrance and room IDs, initial flags, platforms, conditional strands, reciprocal doors, switch locations and the final NPC/finish point. The schema validates authored geometry and topology; use the shared `solveWebRouting` helper to verify a solution and test the desired room and switch sequence. A completion proof must replay legal moves from the initial state and end with the finish interaction.

## Gym Leader

The separate `azalea-gym-bugsy` encounter is gated by a completed trial. A loss does not reset the puzzle. The repeatable-until-win singles battle permits only Bug types on the entire Battle Team, including reserves, and caps the team at three active Pokémon, with a level cap of 50. Bugsy uses Scyther Lv.50, Butterfree Lv.45 and Beedrill Lv.45, with deliberately moderate IVs and EVs. Each can use Shed. Winning awards the Hive Badge and the Shed TM.

Shed is a Bug-type, Tech-stance self-targeting status move. It fails without a harmful status and does not remove protective or beneficial effects. While afflicted it can act through sleep, confusion, freeze or paralysis, cures the condition, restores full HP, raises Speed two stages and lowers Defense one stage. Normal stage limits still apply. All registered Bug forms can learn it.
