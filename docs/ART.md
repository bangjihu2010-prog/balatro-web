# ART BIBLE & ASSET PIPELINE

All illustrations are generated with the `generate_image` tool, then converted with:
```
python3 tools/art_convert.py <generated.jpg> <dest.webp> [--size WxH] [--circle] [--quality 80]
```
Generated originals live in the agent's artifact dir; ONLY the converted `.webp` goes into the repo.
Always pass `/home/antigravity/bangjihu2010-prog/balatro-web/assets/jokers/greedy_joker.webp` (approved style anchor) as a reference image (`ImagePaths`) for jokers, and the category's first approved image as an extra reference for the rest of the category for consistency.

## Global style suffix (append to EVERY prompt)
> Style: 19th-century engraved etching linework combined with rich oil-painting color, warm candlelit palette of burgundy, emerald, ivory and antique gold, dark mahogany background with soft vignette, fine crosshatching, museum-quality detail, centered composition, strong readable silhouette at small size. NO text, NO letters, NO numbers, NO card border, NO frame — illustration fills the entire image edge to edge.

## Variety rules (very important — a wall of identical jesters is a failure)
- Only ~30% of jokers should be the classic jester figure. The rest depict the **concept** literally or metaphorically: objects (Egg = jeweled Fabergé egg on velvet cushion; Rocket = brass Victorian rocket; Blueprint = engineer's blueprint drafting table; Credit Card = ornate gilded calling-card with wax seal; Ice Cream = silver coupe of ice cream), animals (Lucky Cat, Bull), people/professions (Scholar, Hiker, Vampire, Acrobat, Matador, Fortune Teller), places (Castle, Cloud 9, Mystic Summit), abstract (Abstract Joker = cubist harlequin, Hologram = ghostly translucent jester, Misprint = jester with misregistered color plates).
- Vary background tint per rarity subtly: Common – warm mahogany/burgundy; Uncommon – emerald accents; Rare – deep crimson & gold; Legendary – mystical violet/gold aura, more grandiose.
- Keep the subject large and centered; the card is shown at ~140px wide, so silhouettes must read.

## Categories, sizes and destinations
| category | count | dest | size | notes |
|---|---|---|---|---|
| Jokers | 150 | `assets/jokers/<id>.webp` | 420x630 | ids in `tools/joker_ids.txt`, effects in docs/DESIGN.md §3.6 |
| Tarots | 22 | `assets/consumables/tarot_<id>.webp` | 420x630 | antique Marseille/Rider-Waite inspired allegory, violet-gold accents, arched top composition |
| Planets | 12 | `assets/consumables/planet_<id>.webp` | 420x630 | antique astronomical engraving of the planet with orrery brass rings, teal/cyan celestial accents, starfield |
| Spectrals | 18 | `assets/consumables/spectral_<id>.webp` | 420x630 | ethereal occult engraving, sapphire-blue ghostly glow, mystic symbols |
| Stone card face | 1 | `assets/cards/stone.webp` | 420x630 | carved grey marble slab with faint engraved filigree |
| Deck backs | 15 | `assets/backs/<deckId>.webp` | 420x630 | ornate card-back pattern (symmetrical, like `assets/cards/card_back.webp`) each with the deck's color and a central emblem (red=ruby diamond, blue=sapphire, yellow=gold coin, green=emerald leaf, black=onyx/obsidian, magic=crystal ball, nebula=nebula galaxy, ghost=spectral wisps, abandoned=torn/weathered, checkered=checkerboard, zodiac=zodiac wheel, painted=paint palette, anaglyph=red/cyan offset, plasma=plasma orb, erratic=chaotic kaleidoscope). Pass card_back.webp as reference. |
| Boss medallions | 28 | `assets/bosses/<id>.webp` | 256x256 `--circle` | antique casino chip / embossed medallion, boss color dominant, iconic emblem (hook, ox head, house, wall, wheel, arm, club, fish, third eye, goad, water drop, window, manacles, eye, mouth, plant, serpent, pillar, needle, head, tooth, flint stone, mark/brand, acorn, leaf, vessel, heart, bell). Finishers more ornate. |
| Booster packs | 15 | `assets/packs/<kind>_<size>.webp` | 420x630 | foil booster wrapper with crimped top/bottom edges; kind themes: arcana (violet, tarot eye), celestial (teal, planets), standard (ivory, playing cards), buffoon (burgundy, jester), spectral (sapphire, ghost). normal/jumbo/mega: increasing ornamentation & gold. Wrapper shape fills frame, background dark. |
| Vouchers | 32 | `assets/vouchers/<id>.webp` | 420x630 | antique engraved coupon/certificate ticket with a central emblem illustrating the voucher; tier 2 gets richer gold & gems. Ticket fills frame. |
| Tags | 24 | `assets/tags/<id>.webp` | 192x192 `--circle` | brass token with engraved icon |
| UI | – | `assets/ui/logo.webp` (title logo art, transparent not required), `assets/textures/wood.webp` (seamless mahogany 512x512), `assets/textures/velvet_*.webp` (seamless 512x512 burgundy/emerald), `assets/ui/title_bg.webp` (1920x1080 casino table scene, cinematic) |

## Manifest
When a category is complete, write `assets/<category>/manifest.json` = `{"ids": [...]}` listing every asset id produced, so the UI can fall back gracefully (`assets/jokers/_default.webp`).
