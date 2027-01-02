# Pokeori attributions and notices

Pokeori is an unofficial Pokémon fan project. The original code in this repository is available under the [MIT License](./LICENSE), but that license does not relicense third-party content, grant rights to Pokémon intellectual property, or replace the terms of any upstream service.

## Pokémon fan-project notice

Pokeori is not affiliated with, endorsed by, sponsored by, or otherwise associated with Nintendo, Creatures Inc., GAME FREAK inc., or The Pokémon Company. Pokémon, Pokémon character names, artwork, marks, and related intellectual property belong to their respective owners.

Pokeori is made by fans for educational and entertainment purposes. Please do not present it as an official Pokémon product or use it to imply endorsement by the Pokémon rights holders.

## Data, sprites, audio, and card sources

Thank you to the maintainers and contributors of these community projects and services:

- [PokeAPI](https://pokeapi.co/) and the [PokeAPI repository](https://github.com/PokeAPI/pokeapi) for structured Pokémon data and API access.
- [PokeAPI sprites](https://github.com/PokeAPI/sprites) for the sprite repository used by the data and asset workflows.
- [PokeAPI cries](https://github.com/PokeAPI/cries) for the Pokémon cry source repository.
- [Pokémon TCG API](https://pokemontcg.io/) and [PokemonTCG/pokemon-tcg-data](https://github.com/PokemonTCG/pokemon-tcg-data) for community-maintained Pokémon TCG set and card data.
- [Pokémon TCG image service](https://images.pokemontcg.io/) for card image delivery used by the TCG workflows.

Pokémon-related names, characters, artwork, sprites, sounds, card designs, and trademarks remain owned by their respective rights holders. Check upstream repositories and services for their current terms before using or redistributing any derived data or assets.

The Red, Blue, Green, and Yellow Shard art is from Pokémon Global Link.
The original PNGs were extracted from the public [Dream World archive](https://github.com/maxxu123456/dream-world/tree/HEAD/server/dreamworld_assets/shared.pokemon-gl.com/src/swf/theme/assets/global/parts/item/90)
and normalised to Pokeori's 100 × 100 transparent item canvas. Artwork rights remain with their respective owners.

The Lucas and Dawn overworld sheets in `public/games/trainers/` were supplied by the project owner as `NPC_198_Lucas.png` and `NPC_201_Dawn.png`. Pokémon character and sprite rights remain with their respective owners; no separate upstream source or license was supplied with these files.

The Violet Trainer Academy portrait is the [Earl Dervish artwork from Pokémon Stadium 2](https://bulbapedia.bulbagarden.net/wiki/File:S2_Earl_Dervish_artwork.png), sourced from Bulbagarden Archives and converted to transparent AVIF.

Proton's HeartGold/SoulSilver battle portrait is sourced from the [Pokémon Showdown trainer sprite archive](https://play.pokemonshowdown.com/sprites/trainers/proton.png) and converted to transparent AVIF. Petrel and Archer use the same archive ([Petrel](https://play.pokemonshowdown.com/sprites/trainers/petrel.png), [Archer](https://play.pokemonshowdown.com/sprites/trainers/archer.png)). All four Rocket executives use original HGSS directional overworld art from [pret/pokeheartgold](https://github.com/pret/pokeheartgold/tree/master/files/fielddata/field_sprites/npc). The Ruin Maniac/Expedition Leader portrait uses the native 80×80 [Pokémon Showdown sprite](https://play.pokemonshowdown.com/sprites/trainers/ruinmaniac.png), encoded without resampling. The Aether Foundation Research Lead uses [Beliot419’s Aether Foundation female pixel art](https://play.pokemonshowdown.com/sprites/trainers/aetherfoundationf.png), converted to lossless transparent AVIF. Pokémon artwork remains the property of the respective rights holders.

Kurt’s official [HeartGold/SoulSilver artwork](https://bulbapedia.bulbagarden.net/wiki/File:HeartGold_SoulSilver_Kurt.png) is sourced from [WikiDex](https://www.wikidex.net/wiki/Kurt), resized onto a transparent AVIF portrait canvas. His original four-direction sheet (NPC 21.png) is from the [Gen 4 overworld collection on Eevee Expo](https://eeveeexpo.com/resources/404/) by Neo-Spriteman, VanillaSunshine, PurpleZaffre & Maicerochico, and AtomicReactor. Pokémon artwork remains the property of the respective rights holders.

The GS Ball key item uses the official [Pokémon Crystal artwork by Ken Sugimori](https://bulbapedia.bulbagarden.net/wiki/File:GS_Ball_Crystal.png), sourced from Bulbagarden Archives and resized to a transparent AVIF item canvas.

The Slowpoke Tail material uses the official [Pokémon Sleep ingredient artwork](https://bulbapedia.bulbagarden.net/wiki/File:Sleep_Slowpoke_Tail.png), sourced via Bulbagarden Archives and converted to transparent AVIF. Scarlet/Violet lists Slowpoke Tail in its item data but has no bag sprite for it, so the Sleep artwork is used instead.

The Air Balloon held-item sprite is from Pokémon Scarlet and Violet, sourced via [Serebii's ItemDex](https://www.serebii.net/itemdex/airballoon.shtml) and converted to transparent AVIF.

Additional berry item artwork comes from Scarlet and Violet, Legends: Z-A and Legends: Arceus (Hopo), sourced via Bulbagarden Archives. See [berry catalogue sources](docs/game-data/berry-catalogue.md) for each original file and normalization details.

The unchanged FRLG trainer character sheets in
`public/games/trainers/source/` come from the [FRLG Accurate NPC Megapack
(Relic Castle Edition)](https://www.mediafire.com/file/nbr92qe5uhorhlv/FRLG_Accurate_NPC_Megapack_%2528Relic_Castle_Edition%2529.zip/file),
compiled by SoulfulLex and released on 3 October 2021. Its included readme
credits the Bird Keeper sprite to Spherical Ice and the female Psychic sprite
to Kalarie, but does not identify every individual sprite artist or state an
open artwork license. Grid Adventure keeps the original sheets and uses each
sheet's full four-direction walking animation where registered. The pack does
not include a dedicated Channeler sheet. Professor Oak uses the full
four-direction `Anime Samuel Oak.png` sheet, credited to Kalarie in the pack.

The Kanto, Johto, and Sinnoh Gym Leader, Channeler, and several other trainer
walking sheets in `public/games/trainers/source/` come from the
[Gen 4 overworld collection on Eevee Expo](https://eeveeexpo.com/resources/404/).
The named files were shared in the
[v20 name-format archive](https://www.mediafire.com/file/s0b3ss441tlj5mi/OWs_w_v20_name_format.rar/file)
linked from the [Gen 4 and 5 trainer resource](https://eeveeexpo.com/resources/391/).
The collection credits Neo-Spriteman, VanillaSunshine, PurpleZaffre &
Maicerochico, and AtomicReactor. The selected 256×256 sheets are kept intact;
their four-by-four animation frames are 64×64 pixels. The source requests that
the resource pack itself not be redistributed and does not state an open artwork
license. Pokémon artwork and characters remain the property of their respective
rights holders. The matched leader sheets use NPC 63 for Jasmine, NPC 61 for
Morty, NPC 75 for Byron, NPC 76 for Candice, NPC 65 for Clair, and NPC 58 for
Falkner.

The Red and Leaf player walking sheets in `public/games/trainers/source/` were
extracted from [Essentials FRLG v1.1](https://eeveeexpo.com/resources/1797/),
which adapts Pokémon Essentials for FireRed/LeafGreen. The resource author says
their pack does not require direct credit and asks that the Pokémon Essentials
development team be credited. These are Pokémon game sprites; their rights
remain with their respective owners.

The Unova Gym Leader walk sheets in `public/games/trainers/source/` come from
the [Gen 5 Characters in Gen 4 OW style pack](https://eeveeexpo.com/resources/370/)
by DiegoWT. The selected original four-direction sheets are kept intact, with
64×64 animation frames. The source requests credit and asks that the pack not be
redistributed; it does not state an open artwork license. Pokémon characters
and artwork remain the property of their respective rights holders.

## Pokémon overworld sprites

The Ditto, Rattata and Voltorb overworld sheets in `public/games/overworld/` come from [Following Pokémon EX 2.5.1 on Eevee Expo](https://eeveeexpo.com/resources/516/), downloaded 8 September 2026. The full 256×256 sheets are unchanged; `*-idle.png` files extract the first 64×64 downward-facing frame. The resource requests credit when used: NoNonever, Golisopod User, Help-14, zingzags, Rayd12smitty, mej71, PurpleZaffre, Akizakura16, Thundaga, Armin (Fairies Resource Pack), and Maruno. No separate open-source artwork license is stated; Pokémon rights remain with their respective owners.

The Pokémon follower sheets under `public/games/overworld/pokemon-pack/` and the Gengar sheet in `public/games/overworld/gengar.png` come from [Generation 9 Pack v3.3.8](https://www.mediafire.com/file/a44ikbbztunn66m/Generation_9_Pack_v3.3.8.rar/file), compiled by Caruban. The pack credits its Gen 1–5 overworld sprites to MissingLukey, help-14, Kymoyonian, cSc-A7X, 2and2makes5, Pokegirl4ever, Fernandojl, Silver-Skies, TyranitarDark, Getsuei-H, Kid1513, Milomilotic11, Kyt666, kdiamo11, Chocosrawlooid, Syledude, Gallanty, Gizamimi-Pichu, Zyon17, and LarryTurbo; it does not identify individual artists for each sprite or state an open artwork license. Pokémon artwork remains owned by its respective rights holders.

Supplementary files named `PMDCOLLAB_*.png` in the follower directories are adapted from [PMDCollab/SpriteCollab](https://github.com/PMDCollab/SpriteCollab/tree/f0af8694d9e1089592db5c7a24bbca6322d6e825), under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). These are used for this non-commercial fan project; the repository's MIT code license does not extend to them. The original artists, source paths, hashes, selected cardinal walking frames, and pixel-preserving transformations are recorded per sheet in [the source registry](src/data/pokemon-overworld-sprite-sources.json). No shiny palettes were invented; shiny sheets use upstream shiny art. The contributing artists are CHUNSOFT, Caitemis, Deeshura, DeltaL, Emboarger, Emmuffin, G〜, JFain, Johanne2, Kevin, Kevin0itachi, Lovi, Michael12, Morei, Pokejavi., PoliteHoppip, Scizivire, ShyStarryRain, Some_Shinx, Soulja, Top_Kec, baronessfaron, pi3.14. Pokémon artwork remains owned by its respective rights holders.

Supplementary files named `WILLOW_*.png` are adapted from Willøw's [Gmax, Mega and Primal OW Sprites Pack + ZA Mega 1.2](https://eeveeexpo.com/resources/1475/), downloaded 27 December 2026 from the author's [public Google Drive folder](https://drive.google.com/drive/folders/1y_haYnjc2m5OuXgHp2ZDj_AmtnKD9cVW). The resource author publicly shares the sprites for use and provides credits in the resource and included Credits document. Resize and port: Willøw; legacy Mega / Primal art: Kidkatt, Larryturbo, Princess-Phoenix; Gigantamax art: SageDeoxys, Lasse00; Legends Z-A Mega art: DarkusShadow and BlueBirdDxD. No separate open artwork license is stated; Pokémon artwork remains the property of its respective rights holders. [The Willow provenance registry](src/data/pokemon-overworld-willow-sources.json) records every selected filename, source hash, artists, source row order, transparent edge padding and any removal of visibly isolated adjacent-frame remnants. Original normal and shiny art is retained; no palette is fabricated. Gmax Flapple/Appletun and Amped/Low Key Toxtricity use the same canonical Gigantamax visual designs.

## Open-source software

Pokeori is built with and thanks the maintainers of:

- [Bun](https://bun.sh/)
- [Node.js](https://nodejs.org/)
- [pnpm](https://pnpm.io/)
- [Next.js](https://nextjs.org/)
- [React](https://react.dev/)
- [Payload CMS](https://payloadcms.com/)
- [MongoDB](https://www.mongodb.com/)
- [Redis](https://redis.io/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Radix UI](https://www.radix-ui.com/)
- [shadcn/ui](https://ui.shadcn.com/)
- [Lucide](https://lucide.dev/)
- [Biome](https://biomejs.dev/)
- [Sharp](https://sharp.pixelplumbing.com/)

Each dependency remains under its own license. Their license texts are available from their respective repositories or package distributions.

## Tile and environment packs

- **Pokeori Basic Cave tile set** — supplied 16×16 test tiles arranged under `public/games/grid-tiles/basic-cave`, with existing Pokeori boulder, filled-hole, goal, and player artwork retained for gameplay compatibility.
- **Pokeori Grassy Route tile set** — grass floor tiles and generated wooden-fence back wall/open passage tiles arranged under `public/games/grid-tiles/grass`, with existing Pokeori gameplay artwork retained where the set has no equivalent.
- **Pokeori Pokémon Tower tile set** — AI-generated plum stone floor and stained-glass shrine wall tiles under `public/games/grid-tiles/pokemon-tower`; shared blockers and gameplay markers reuse the Psychic Quiet Room palette.

Every sprite set records its source, creator, link, license, and required notice in `src/data/games/grid-tiles`. External packs must be added both to that registry, which feeds the in-app Credits & Legal dialog, and to this file before their assets are used.

## Pokeori-original material

Unless a file or source is identified above as third-party or generated from third-party data, Pokeori-authored code, documentation, interface styling, and original artwork are covered by the MIT License. Generated files may include source metadata or references that should remain intact.
