# Battle medicines
The existing potion, revive, drink and status medicines are unchanged. New catalogue items are normal, consumable PvE medicines; they are not generated trainer items, and no new random loot pools or shops have been added by this audit.

- Ether restores 2 shared move uses to the active Pokemon; Max Ether (existing inventory ID `high-ether`) restores all. Elixir restores 2 to each eligible team member; Max Elixir restores all. The encounter-specific move budget remains the upper bound; existing excess is preserved. Reserves (including fainted Pokemon) can recover move uses without being revived. This adapts PP medicines to Pokeori's shared move budget rather than inventing per-move PP.
- Energy Powder / Energy Root restore 60 / 120 HP; Heal Powder cures status; Revival Herb revives to full HP. Hisuian Remedy / Fine Remedy / Superb Remedy restore 60 / 100 / 150 HP. Successful bitter medicine treatment decreases friendship by 5 (<200) or 10 (200+), floored at zero. No-op treatments do not consume an item. Hisuian remedies inherit the same bitter medicine logic. Chronicle inventory and friendship are encounter-local; ordinary PvE medicine inventory and friendship settle together.
- All eleven new medicines are usable from Trainer level 1 when obtained; normal battle item restrictions, turn cost, rarity rules and PvP restrictions are preserved.

Sources: [PP-restoring medicine](https://bulbapedia.bulbagarden.net/wiki/PP-restoring_medicine), [herbal medicine](https://bulbapedia.bulbagarden.net/wiki/Herbal_medicine), [friendship](https://bulbapedia.bulbagarden.net/wiki/Friendship). Sprite art from Pokemon Scarlet/Violet for Ether, Max Ether (named High Ether in Pokeori), Elixir, Max Elixir, Energy Powder, Energy Root, Heal Powder, Revival Herb; Pokemon Legends: Arceus for the three Remedies, via Bulbagarden Archives. Converted to transparent AVIF without redrawing.
- elixir https://archives.bulbagarden.net/media/upload/2/24/Bag_Elixir_SV_Sprite.png
- energy-powder https://archives.bulbagarden.net/media/upload/c/c2/Bag_Energy_Powder_SV_Sprite.png
- max-elixir https://archives.bulbagarden.net/media/upload/c/cb/Bag_Max_Elixir_SV_Sprite.png
- high-ether https://archives.bulbagarden.net/media/upload/0/0a/Bag_Max_Ether_SV_Sprite.png
- ether https://archives.bulbagarden.net/media/upload/c/cf/Bag_Ether_SV_Sprite.png
- energy-root https://archives.bulbagarden.net/media/upload/f/fd/Bag_Energy_Root_SV_Sprite.png
- fine-remedy https://archives.bulbagarden.net/media/upload/c/cd/Bag_Fine_Remedy_LA_Sprite.png
- heal-powder https://archives.bulbagarden.net/media/upload/6/6e/Bag_Heal_Powder_SV_Sprite.png
- superb-remedy https://archives.bulbagarden.net/media/upload/9/92/Bag_Superb_Remedy_LA_Sprite.png
- revival-herb https://archives.bulbagarden.net/media/upload/7/7e/Bag_Revival_Herb_SV_Sprite.png
- remedy https://archives.bulbagarden.net/media/upload/6/63/Bag_Remedy_LA_Sprite.png

Trainer skill use requirements: Ether 39, Max Ether 56, Elixir 70, Max Elixir 99, Max Revive 65, Full Restore 75.
