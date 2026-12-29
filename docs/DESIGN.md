# ROYAL FLUSH — "BALATRO-WEB v9 GOAT" Master Design & Architecture

> Single source of truth for every workstream. If code and this doc disagree, fix the code or update this doc **explicitly**.
> Product language: **Korean UI** (card names in Korean; English internal ids).

---

## 0. Vision & Pillars

A web roguelike poker deck-builder with Balatro-grade depth and *feel*, wrapped in a **vintage luxury casino** aesthetic
(mahogany wood, polished brass, deep velvet, ivory cards with gold filigree, engraved/oil-painted illustrations).

Pillars (every decision is judged against these):
1. **Juice** – every action has springy motion, layered sound, particles, and number pops. Scoring is a *show*.
2. **Depth** – 150 jokers, 52 consumables, 28 bosses, 32 vouchers, 24 tags, 15 decks, 8 stakes, 15 packs, 8 enhancements, 4 editions, 4 seals.
3. **Readability** – clear chips (sapphire) × mult (ruby) language, tooltips on everything, mobile-first touch targets.
4. **Performance** – 60fps on iPad/mid phones. DOM cards with transforms, one rAF loop, WebGL2 background with graceful fallback.
5. **Isolation** – singleplayer never depends on Firebase. PvP is a lazy-loaded independent module.

Targets: PC (mouse+keyboard), iPad (touch, landscape+portrait), phones (portrait primary).

---

## 1. Tech Architecture

**No build step.** Native ES modules served as static files from GitHub Pages. Zero runtime dependencies for singleplayer.
PvP lazily imports Firebase JS SDK v10 modular build from `https://www.gstatic.com/firebasejs/10.12.2/...` only when the user opens PvP.

```
index.html                  shell, font preloads, <div id="app">
src/main.js                 bootstrap; creates Game controller; routes screens
src/core/                   PURE, DOM-FREE, deterministic engine (also copied into functions/ for server validation)
  rng.js                    seeded RNG (string seed -> streams)
  constants.js              suits, ranks, hand ids, colors keys
  cards.js                  playing card model & factory
  hands.js                  poker hand evaluation (Four Fingers, Shortcut, Smeared, Splash aware)
  scoring.js                scoring pipeline -> {score, events[]}
  jokers.js                 joker runtime: hooks dispatch, blueprint/brainstorm copying
  consumables.js            tarot / planet / spectral effects
  run.js                    run state machine: newRun(), applyAction()
  shop.js                   shop generation, pricing, rerolls
  packs.js                  booster generation
  blinds.js                 blind sizes, boss selection, boss effects
  economy.js                interest, rewards, cash-out breakdown
  save.js                   serialize/deserialize + version migration
  index.js                  public API barrel
  data/jokers.js            JOKERS: definitions (id, name, rarity, cost, desc, hooks)
  data/consumables.js       TAROTS, PLANETS, SPECTRALS
  data/hands.js             HANDS base chips/mult/level-up
  data/bosses.js            BOSSES
  data/decks.js             DECKS
  data/stakes.js            STAKES
  data/vouchers.js          VOUCHERS
  data/tags.js              TAGS
  data/packs.js             PACKS
  data/enhancements.js      ENHANCEMENTS, EDITIONS, SEALS
src/render/                 card views, spring physics, layout, director (animation of engine events)
src/fx/                     swirl.js (WebGL2 bg), flame.js (score flame), particles.js, shake.js
src/audio/                  audio.js (SFX synth + spatial), music.js (generative casino lounge music)
src/ui/                     screens (title, setup, blindSelect, play, cashout, shop, pack, gameOver, collection, options, runInfo), tooltip, i18n strings
src/pvp/                    PvP client (lazy), firebase wrapper, PvP screens
styles/                     main.css (design tokens, components), cards.css (card faces, editions), screens.css, pvp.css
assets/                     cards/, jokers/, consumables/, backs/, bosses/, packs/, vouchers/, tags/, ui/, textures/, fonts/
functions/                  Cloud Functions (Node 20, ESM) – server-authoritative PvP; `functions/core/` is a synced copy of src/core
database.rules.json         RTDB security rules
firebase.json               Firebase config (database + functions + emulators)
tests/                      node --test suites (core engine, pvp server, rules via emulator)
tools/                      scripts: sync-core.mjs, screenshot.mjs, asset pipeline
docs/                       this doc, PVP.md, ART.md
```

### 1.1 Save keys (HARD RULES)
- Singleplayer v9 run save: `localStorage['balatro_goat_v9_save']`; profile/collection/stats: `balatro_goat_v9_profile`; options: `balatro_goat_v9_options`.
- **Never read, write or delete `balatro_web_v8_save`.** (legacy save stays untouched forever)
- PvP may only use `balatro_goat_pvp_session` (reconnect info). PvP never touches singleplayer keys.

### 1.2 Determinism
All randomness in core comes from `state.rng` streams (`rng.js`): `pick(state, 'shop')`, `chance(state,'lucky', 1, 5)` etc.
Stream names isolate randomness (shop rerolls don't change future draws). Given the same seed + same actions → identical state.
`Math.random` is FORBIDDEN in `src/core/`. Use `random(state, stream)`.

---

## 2. Core Engine Contract

### 2.1 API
```js
import { newRun, applyAction, getView, previewHand, DATA } from './core/index.js';
const state = newRun({ deckId:'red', stakeId:1, seed:'ABCD1234', mode:'single' /*|'pvp'*/ });
const { state: next, events, error } = applyAction(state, { type:'play', cardIds:[...] });
// applyAction never mutates the input; returns a new state (structuredClone then mutate).
// error: string code when action is illegal (state returned unchanged, events []).
previewHand(state, cardIds) -> { handId, level, chips, mult, scoringIds }   // for live HUD while selecting (no RNG)
```
State is a plain JSON-serializable object (no class instances, no functions, no Map/Set).

### 2.2 State shape (abridged; core owns details)
```js
{
  version: 9, mode, seed, rng: {...}, deckId, stakeId,
  phase: 'blindSelect'|'playing'|'roundWon'|'shop'|'pack'|'gameOver'|'victory',
  ante, round, blindIndex /*0 small,1 big,2 boss*/, blinds:[{type:'small'|'big'|'boss', bossId?, target, reward, tag?:tagId, state:'upcoming'|'current'|'skipped'|'defeated'}],
  money, handsLeft, discardsLeft, handSize, jokerSlots, consumableSlots,
  baseHands, baseDiscards, // per-round values after deck/voucher/stake mods
  roundScore, target,
  deck:[cardId...] /*draw pile order*/, hand:[cardId], played:[cardId], discardPile:[cardId],
  cards: { [cardId]: Card },           // every playing card owned (full deck)
  jokers:[Joker], consumables:[Consumable],
  handLevels: { [handId]: { level, played, playedThisRound } },
  vouchers:[voucherId], tags:[tagInstance], skippedBlinds,
  shop: { items:[ShopItem], vouchers:[ShopItem], packs:[ShopItem], rerollCost, freeRerolls },
  pack: { packId, choices:[...], picksLeft, hand?:[cardId] } | null,
  stats: { handsPlayed, cardsPlayed, cardsDiscarded, bestHand, mostPlayedHand, tarotsUsed, planetsUsed, rerolls, ... },
  bossState: {...}, jokerState: {...}, flags: {...},
  lastConsumable: null|{kind,id}, // for The Fool
  cashOut: null|{ rows:[{label, amount}], total },
  pvp?: { ... }   // only in mode 'pvp'
}
Card  = { id, rank: 2..14, suit:'S'|'H'|'D'|'C', enhancement:null|'bonus'|'mult'|'wild'|'glass'|'steel'|'stone'|'gold'|'lucky',
          edition:null|'foil'|'holo'|'polychrome', seal:null|'gold'|'red'|'blue'|'purple', bonusChips:0 /*Hiker*/, faceDown:false, debuffed:false }
Joker = { uid, id, edition:null|'foil'|'holo'|'polychrome'|'negative', sticker:{eternal,perishable,rental}, perishRounds, sellValue, extraValue, vars:{...}, disabled:false, faceDown:false }
Consumable = { uid, kind:'tarot'|'planet'|'spectral', id, edition:null|'negative' }
ShopItem = { uid, kind:'joker'|'tarot'|'planet'|'spectral'|'card'|'voucher'|'pack', id, price, payload, sold:false }
```

### 2.3 Actions
| type | payload | phase |
|---|---|---|
| `selectBlind` | – | blindSelect |
| `skipBlind` | – (small/big only; grants tag) | blindSelect |
| `rerollBoss` | – (Director's Cut / Retcon) | blindSelect |
| `play` | `cardIds` (1–5) | playing |
| `discard` | `cardIds` (1–5) | playing |
| `reorderHand` | `order:[cardId]` | any w/ hand |
| `sortHand` | `by:'rank'|'suit'` | any w/ hand |
| `reorderJokers` | `order:[uid]` | any |
| `useConsumable` | `uid, targets:[cardId]` | playing/shop/pack/blindSelect (if valid) |
| `sellConsumable` / `sellJoker` | `uid` | any except gameOver |
| `cashOut` | – | roundWon → shop |
| `buy` | `uid` (shop item); `use:true` to buy&use consumable | shop |
| `reroll` | – | shop |
| `openPack` | `uid` (shop pack) | shop → pack |
| `packPick` | `index, targets?:[cardId]` | pack |
| `packSkip` | – | pack |
| `nextRound` | – | shop → blindSelect |
| `endlessContinue` | – | victory → blindSelect (ante 9+) |

### 2.6 Core module boundary (CoreA ↔ CoreB)
**CoreA** owns: `rng.js, constants.js, cards.js, hands.js, scoring.js, jokers.js, data/jokers.js, data/hands.js, data/enhancements.js`.
**CoreB** owns: `run.js, shop.js, packs.js, blinds.js, economy.js, consumables.js, save.js, index.js, data/{consumables,bosses,decks,stakes,vouchers,tags,packs}.js`.

CoreA exports (stable API CoreB relies on):
```js
// rng.js
createRng(seed) -> rngState ; random(state, stream) -> [0,1) ; randInt(state, stream, min, maxIncl) ; pick(state, stream, arr) ; shuffle(state, stream, arr) ; chance(state, stream, num, den) // honours Oops! All 6s via state modifiers
// cards.js
makeCard(state, {rank, suit, enhancement, edition, seal}) -> cardId  (registers in state.cards) ; standardDeck(state, deckId) -> cardIds ; rankChips(card) ; isFace(state, card) ; suitMatches(state, card, suit)
// hands.js
evaluateHand(state, cards) -> { handId, scoringCards:[ids], contains:{pair,two_pair,three_kind,straight,flush,four_kind,...} }
// scoring.js
scorePlay(state, playedIds) -> { score, chips, mult, handId, events } // mutates state: roundScore, hand stats, joker vars, card changes (glass breaks, midas, vampire, hiker), money from scoring
previewHand(state, cardIds)
// jokers.js
runJokerHook(state, hook, ctx) -> events[]   // dispatches to every active (non-disabled, non-debuffed) joker incl. Blueprint/Brainstorm copies
getModifiers(state) -> { handSize, hands, discards, jokerSlots, consumableSlots, debtLimit, freeRerolls, fourFingers, shortcut, smeared, splash, pareidolia, probMult, showman, astronomerFree, extraInterest, ... } // passive joker effects
addJoker(state, id, {edition, stickers}) -> uid | null ; removeJoker(state, uid, reason) -> events
```
Hook names (CoreB calls them at the right moments; CoreA implements per-joker behavior):
`blindSelected {blind}` · `handPlayedPre {cardIds, handId}` (called by scorePlay internally) · `discard {cardIds, handId}` · `roundEnd {won:true}` (money jokers, decay, Gros Michel) · `bossDefeated` · `shopEnter` · `shopExit` (Perkeo) · `reroll` · `jokerSold {uid}` · `cardSold` · `packOpened {packId}` · `packSkipped` · `consumableUsed {kind,id}` · `cardsAdded {cardIds}` · `cardsDestroyed {cardIds}` · `blindSkipped` · `newRoundStart` (Certificate, to_do_list/idol/castle/mail/ancient rerolls of targets).

### 2.4 Events (drive ALL animation/sound; the UI never re-derives game logic)
Every event: `{ t: string, ...payload }`. Ordered. The director plays them sequentially with timing.
```
draw            {cardIds}                         cards moved deck→hand
discard         {cardIds}
moveToPlay      {cardIds}
handInfo        {handId, level, chips, mult}      base values shown in HUD
cardScored      {cardId}                           card "jumps" (start of that card's effects)
effect          {src:{kind:'card'|'held'|'joker'|'deck'|'boss'|'tag'|'consumable'|'edition'|'seal', id}, chips?, mult?, xmult?, money?, text?, color?:'chips'|'mult'|'xmult'|'money'|'special', totals:{chips,mult}}
retrigger       {src, text:'다시!'}
jokerTrigger    {uid}  (wiggle without numeric effect, e.g. "업그레이드!")
debuffed        {cardId}                           "디버프" stamp on a card that would score
bossTrigger     {bossId, text}
scoreTotal      {chips, mult, score, roundScore, target}
handLevelUp     {handId, from, to, chips, mult}
money           {amount, total, src}
cardCreated     {cardId, to:'hand'|'deck'}
cardDestroyed   {cardId, reason:'glass'|'tarot'|'joker'|...}
cardChanged     {cardId, before, after}            enhancement/suit/rank/seal/edition change (flip animation)
jokerAdded      {uid} | jokerRemoved {uid, reason:'sold'|'destroyed'|'eaten'} | jokerChanged {uid}
consumableAdded {uid} | consumableUsed {uid}
blindDefeated   {score, target}
roundFailed     {}
phase           {from, to}
shopRefresh     {}
tagGained {tagId} | tagTriggered {tagId}
message         {text, tone:'info'|'warn'|'boss'}
gameOver        {victory:boolean}
```
Events must carry enough data so the director can animate even if state already moved on.

### 2.5 Scoring pipeline (Balatro order, must match)
1. Determine hand type + scoring cards (Splash: all played; Stone cards always score). Boss pre-checks (Psychic/Eye/Mouth → score 0 with bossTrigger).
2. Base chips/mult from hand level (Flint halves, Plasma deck balances at end).
3. For each **scoring card** left→right (skip debuffed with `debuffed` event): rank chips (+bonusChips) → enhancement (bonus/mult/glass x2/lucky/stone) → edition (foil/holo/poly) → seal (gold $3) → jokers "on card scored" in joker order → repeat for retriggers (red seal, Hack, Dusk, Sock&Buskin, Hanging Chad, Mime n/a) each emitting `retrigger`.
4. For each **held-in-hand card** left→right: steel x1.5, Baron, Shoot the Moon, Raised Fist, Reserved Parking; Mime + red seal retriggers.
5. For each **joker** left→right: its edition foil/holo before effect; independent effect (+chips, +mult, xmult); polychrome x1.5 after. Blueprint/Brainstorm copy. Baseball Card per uncommon joker.
6. Plasma deck: balance chips & mult. Score = floor(chips × mult). Add to roundScore.
7. Post: glass shatter checks (1 in 4), card destroy effects, Midas/Vampire changes are applied when scored, hiker permanent chips.
Numbers: use JS numbers; scores beyond 1e15 shown in scientific notation (`1.23e16`). Never NaN.

---

## 3. Content (exact effects; Korean names)

### 3.1 Poker hands (base chips × mult, +per level)
| id | 한글 | base | per level | planet |
|---|---|---|---|---|
| high_card | 하이 카드 | 5×1 | +10/+1 | pluto 명왕성 |
| pair | 원 페어 | 10×2 | +15/+1 | mercury 수성 |
| two_pair | 투 페어 | 20×2 | +20/+1 | uranus 천왕성 |
| three_kind | 트리플 | 30×3 | +20/+2 | venus 금성 |
| straight | 스트레이트 | 30×4 | +30/+3 | saturn 토성 |
| flush | 플러시 | 35×4 | +15/+2 | jupiter 목성 |
| full_house | 풀 하우스 | 40×4 | +25/+2 | earth 지구 |
| four_kind | 포카드 | 60×7 | +30/+3 | mars 화성 |
| straight_flush | 스트레이트 플러시 | 100×8 | +40/+4 | neptune 해왕성 |
| five_kind | 파이브 카드 | 120×12 | +35/+3 | planet_x 플래닛 X (secret) |
| flush_house | 플러시 하우스 | 140×14 | +40/+4 | ceres 세레스 (secret) |
| flush_five | 플러시 파이브 | 160×16 | +50/+3 | eris 에리스 (secret) |
Royal Flush displayed as "로열 플러시" label for A-high straight flush (same stats). Secret hands hidden in Run Info until played once.
Rank chips: 2–10 face value, J/Q/K 10, A 11. Ace can be low in A-2-3-4-5.

### 3.2 Blinds & economy
- Base target per ante (stake 1-2): `[300, 800, 2000, 5000, 11000, 20000, 35000, 50000]`; stake 3-5 (Green+): `[300, 900, 2600, 8000, 20000, 36000, 60000, 100000]`; stake 6-8 (Purple+): `[300, 1000, 3200, 9000, 25000, 60000, 110000, 200000]`. Endless (ante>8): `prev × 1.6^(ante-8)` grows faster each ante (use Balatro-like formula: a=ante-8, base8 × (1.6 + (0.75·a)^(1+0.2a))^a rounded to 2 significant digits).
- Small ×1, Big ×1.5, Boss ×2 (The Wall ×4, Violet Vessel ×6, The Needle ×1). Plasma deck ×2 all.
- Rewards: Small $3 (none on Red Stake+), Big $4, Boss $5. +$1 per remaining hand. Interest $1 per $5 held, cap $5 (Seed Money $10, Money Tree $20). Green deck: no interest, +$2/hand, +$1/discard left.
- Defaults: 4 hands, 3 discards, hand size 8, 5 joker slots, 2 consumable slots, start $4.
- Ante 8 boss defeated → victory screen (option to continue Endless).
- Run lost when hands = 0 and roundScore < target (Mr. Bones may save).

### 3.3 Decks (15)
| id | 한글 | effect |
|---|---|---|
| red | 레드 덱 | +1 discard every round |
| blue | 블루 덱 | +1 hand every round |
| yellow | 옐로 덱 | start with extra $10 |
| green | 그린 덱 | end of round: $2/remaining hand, $1/remaining discard; no interest |
| black | 블랙 덱 | +1 joker slot, -1 hand every round |
| magic | 매직 덱 | start with Crystal Ball voucher + 2 copies of The Fool |
| nebula | 네뷸라 덱 | start with Telescope voucher; -1 consumable slot |
| ghost | 고스트 덱 | spectral cards may appear in shop; start with Hex |
| abandoned | 버려진 덱 | start with no face cards (40 cards) |
| checkered | 체커 덱 | 26 Spades + 26 Hearts |
| zodiac | 조디악 덱 | start with Tarot Merchant, Planet Merchant, Overstock |
| painted | 페인티드 덱 | +2 hand size, -1 joker slot |
| anaglyph | 애너글리프 덱 | after defeating each Boss, gain a Double Tag |
| plasma | 플라즈마 덱 | balance chips & mult when scoring; blind size ×2 |
| erratic | 에러틱 덱 | all ranks and suits randomized |

### 3.4 Stakes (8, cumulative)
1 White 화이트: base · 2 Red 레드: Small Blind gives no reward money · 3 Green 그린: required score scales faster · 4 Black 블랙: shop jokers 30% Eternal (can't sell/destroy) · 5 Blue 블루: -1 discard · 6 Purple 퍼플: score scales even faster · 7 Orange 오렌지: shop jokers 30% Perishable (debuffed after 5 rounds) · 8 Gold 골드: shop jokers 30% Rental ($1 buy, -$3 per round).
Progression: winning on stake N with a deck unlocks stake N+1 for that deck (profile).

### 3.5 Enhancements / Editions / Seals
Enhancements: bonus 보너스 (+30 chips) · mult 멀트 (+4 mult) · wild 와일드 (every suit) · glass 유리 (×2 mult, 1 in 4 destroyed after scoring) · steel 강철 (×1.5 mult while held) · stone 석재 (+50 chips, no rank/suit, always scores) · gold 황금 ($3 if held at end of round) · lucky 행운 (1 in 5 +20 mult, 1 in 15 $20).
Editions: foil 포일 (+50 chips) · holo 홀로그래픽 (+10 mult) · polychrome 폴리크롬 (×1.5 mult) · negative 네거티브 (jokers/consumables: +1 slot).
Seals: gold 골드 ($3 when scored) · red 레드 (retrigger once) · blue 블루 (creates Planet of final played hand if held at end of round) · purple 퍼플 (creates Tarot when discarded).
Probabilities "1 in N" are doubled by Oops! All 6s (per copy).

### 3.6 Jokers (150 — full set). cost in $, rarity C/U/R/L
Sell value = floor(cost/2) min 1 (+edition extra). Shop rarity weights: C 70%, U 25%, R 5%; Legendary only from The Soul.
Edition roll on shop jokers: negative 0.3%, polychrome 0.3%, holo 1.4%, foil 2% (×2 Hone, ×4 Glow Up).

```
id | 한글 | R | $ | effect
joker | 조커 | C | 2 | +4 Mult
greedy_joker | 탐욕스러운 조커 | C | 5 | played ♦ cards +3 Mult when scored
lusty_joker | 음탕한 조커 | C | 5 | played ♥ +3 Mult
wrathful_joker | 분노한 조커 | C | 5 | played ♠ +3 Mult
gluttonous_joker | 탐식하는 조커 | C | 5 | played ♣ +3 Mult
jolly_joker | 쾌활한 조커 | C | 3 | +8 Mult if hand contains a Pair
zany_joker | 엉뚱한 조커 | C | 4 | +12 Mult if Three of a Kind
mad_joker | 미친 조커 | C | 4 | +10 Mult if Two Pair
crazy_joker | 정신나간 조커 | C | 4 | +12 Mult if Straight
droll_joker | 익살스러운 조커 | C | 4 | +10 Mult if Flush
sly_joker | 교활한 조커 | C | 3 | +50 Chips if Pair
wily_joker | 약삭빠른 조커 | C | 4 | +100 Chips if Three of a Kind
clever_joker | 영리한 조커 | C | 4 | +80 Chips if Two Pair
devious_joker | 음흉한 조커 | C | 4 | +100 Chips if Straight
crafty_joker | 교묘한 조커 | C | 4 | +80 Chips if Flush
half_joker | 하프 조커 | C | 5 | +20 Mult if played hand has ≤3 cards
joker_stencil | 조커 스텐실 | U | 8 | X1 Mult per empty joker slot (Stencil counts itself as empty)
four_fingers | 네 손가락 | U | 7 | Flushes and Straights can be made with 4 cards
mime | 마임 | U | 5 | Retrigger all held-in-hand abilities
credit_card | 신용카드 | C | 1 | Go up to -$20 in debt
ceremonial_dagger | 의식용 단검 | U | 6 | When Blind selected, destroy joker to the right, add double its sell value to this Mult
banner | 깃발 | C | 5 | +30 Chips per remaining discard
mystic_summit | 신비한 정상 | C | 5 | +15 Mult when 0 discards remaining
marble_joker | 대리석 조커 | U | 6 | Add a Stone card to deck when Blind selected
loyalty_card | 포인트 카드 | U | 5 | X4 Mult every 6 hands played (counter)
8_ball | 8번 공 | C | 5 | 1 in 4 per played 8 scored: create a Tarot (if room)
misprint | 인쇄 오류 | C | 4 | +0~23 Mult (random)
dusk | 황혼 | U | 5 | Retrigger all played cards in final hand of round
raised_fist | 치켜든 주먹 | C | 5 | Adds 2× rank of lowest held card to Mult
chaos_the_clown | 혼돈의 광대 | C | 4 | 1 free reroll per shop
fibonacci | 피보나치 | U | 8 | Played A,2,3,5,8 +8 Mult when scored
steel_joker | 강철 조커 | U | 7 | X0.2 Mult per Steel card in full deck (X1 base)
scary_face | 무서운 얼굴 | C | 4 | Played face cards +30 Chips when scored
abstract_joker | 추상 조커 | C | 4 | +3 Mult per Joker owned
delayed_gratification | 지연된 만족 | C | 4 | End of round: $2 per discard left if no discards used
hack | 해킹 | U | 6 | Retrigger each played 2,3,4,5
pareidolia | 파레이돌리아 | U | 5 | All cards count as face cards
gros_michel | 그로 미셸 | C | 5 | +15 Mult; 1 in 6 destroyed at end of round
even_steven | 짝수 스티븐 | C | 4 | Played even ranks (10,8,6,4,2) +4 Mult
odd_todd | 홀수 토드 | C | 4 | Played odd ranks (A,9,7,5,3) +31 Chips
scholar | 학자 | C | 4 | Played Aces +20 Chips & +4 Mult
business_card | 명함 | C | 4 | Played face cards 1 in 2: $2
supernova | 초신성 | C | 5 | +Mult equal to times this poker hand played this run
ride_the_bus | 버스 타기 | C | 6 | +1 Mult per consecutive hand without scoring face card (resets)
space_joker | 우주 조커 | U | 5 | 1 in 4: upgrade played poker hand level
egg | 달걀 | C | 4 | +$3 sell value at end of round
burglar | 강도 | U | 6 | When Blind selected: +3 hands, lose all discards
blackboard | 칠판 | U | 6 | X3 Mult if all held cards are ♠ or ♣
runner | 러너 | C | 5 | Gains +15 Chips when hand contains Straight
ice_cream | 아이스크림 | C | 5 | +100 Chips, -5 per hand played (destroyed at 0)
dna | DNA | R | 8 | First hand of round is 1 card: add permanent copy to deck & draw it
splash | 첨벙 | C | 3 | Every played card counts in scoring
blue_joker | 블루 조커 | C | 5 | +2 Chips per card remaining in deck
sixth_sense | 육감 | U | 6 | First hand is a single 6: destroy it, create Spectral
constellation | 별자리 | U | 6 | Gains X0.1 Mult per Planet used
hiker | 등산가 | U | 5 | Every played card permanently +5 Chips when scored
faceless_joker | 얼굴없는 조커 | C | 4 | $5 if 3+ face cards discarded at once
green_joker | 그린 조커 | C | 4 | +1 Mult per hand played, -1 per discard
superposition | 중첩 | C | 4 | Create Tarot if hand contains an Ace and a Straight
to_do_list | 할 일 목록 | C | 4 | $4 if hand is [X] (changes each round)
cavendish | 캐번디시 | C | 4 | X3 Mult; 1 in 1000 destroyed end of round (only after Gros Michel died)
card_sharp | 타짜 | U | 6 | X3 Mult if hand type already played this round
red_card | 레드 카드 | C | 5 | Gains +3 Mult when a Booster Pack is skipped
madness | 광기 | U | 7 | Small/Big Blind selected: gain X0.5 Mult, destroy random other joker
square_joker | 사각 조커 | C | 4 | Gains +4 Chips if exactly 4 cards played
seance | 강령회 | U | 6 | Straight Flush: create random Spectral
riff_raff | 오합지졸 | C | 6 | When Blind selected, create 2 Common jokers
vampire | 뱀파이어 | U | 7 | Gains X0.1 Mult per scoring enhanced card, removes enhancement
shortcut | 지름길 | U | 7 | Straights can skip one rank
hologram | 홀로그램 | U | 7 | Gains X0.25 Mult when a playing card is added to deck
vagabond | 방랑자 | R | 8 | Create Tarot if hand played with ≤$4
baron | 남작 | R | 8 | Each King held gives X1.5 Mult
cloud_9 | 구름 위 | U | 7 | End of round $1 per 9 in full deck
rocket | 로켓 | U | 6 | End of round $1, +$2 payout per Boss defeated
obelisk | 오벨리스크 | R | 8 | Gains X0.2 per consecutive hand not of most played type (resets)
midas_mask | 미다스 가면 | U | 7 | Played face cards become Gold when scored
luchador | 루차도르 | U | 5 | Sell to disable current Boss Blind
photograph | 사진 | C | 5 | First played face card X2 Mult when scored
gift_card | 기프트 카드 | U | 6 | End of round: +$1 sell value to every joker & consumable
turtle_bean | 거북콩 | U | 6 | +5 hand size, -1 per round
erosion | 침식 | U | 6 | +4 Mult per card below starting deck size
reserved_parking | 지정 주차 | C | 6 | Each face card held: 1 in 2 $1
mail_in_rebate | 우편 환급 | C | 4 | $5 per discarded [rank] (changes each round)
to_the_moon | 투 더 문 | U | 5 | +$1 interest per $5 (extra interest)
hallucination | 환각 | C | 4 | 1 in 2 create Tarot when Booster opened
fortune_teller | 점쟁이 | C | 6 | +1 Mult per Tarot used this run
juggler | 저글러 | C | 4 | +1 hand size
drunkard | 술꾼 | C | 4 | +1 discard each round
stone_joker | 석재 조커 | U | 6 | +25 Chips per Stone card in full deck
golden_joker | 황금 조커 | C | 6 | $4 at end of round
lucky_cat | 행운의 고양이 | U | 6 | Gains X0.25 when a Lucky card triggers
baseball_card | 야구 카드 | R | 8 | Uncommon jokers each give X1.5 Mult
bull | 황소 | U | 6 | +2 Chips per $1 held
diet_cola | 다이어트 콜라 | U | 6 | Sell to create a free Double Tag
trading_card | 트레이딩 카드 | U | 6 | First discard of round is 1 card: destroy it, $3
flash_card | 플래시 카드 | U | 5 | Gains +2 Mult per shop reroll
popcorn | 팝콘 | C | 5 | +20 Mult, -4 per round (destroyed at 0)
spare_trousers | 여분 바지 | U | 6 | Gains +2 Mult if hand contains Two Pair
ancient_joker | 고대 조커 | R | 8 | Played [suit] cards X1.5 Mult (suit changes each round)
ramen | 라멘 | U | 6 | X2 Mult, -X0.01 per card discarded
walkie_talkie | 무전기 | C | 4 | Played 10 or 4: +10 Chips +4 Mult
seltzer | 탄산수 | U | 6 | Retrigger all played cards for next 10 hands
castle | 성 | U | 6 | Gains +3 Chips per discarded [suit] card (changes each round)
smiley_face | 스마일 | C | 4 | Played face cards +5 Mult
campfire | 모닥불 | R | 9 | Gains X0.25 per card sold; resets when Boss defeated
golden_ticket | 황금 티켓 | C | 5 | Played Gold cards earn $4 when scored
mr_bones | 미스터 본즈 | U | 5 | Prevent death if score ≥25% of target; self-destructs
acrobat | 곡예사 | U | 6 | X3 Mult on final hand of round
sock_and_buskin | 희비극 가면 | U | 6 | Retrigger all played face cards
swashbuckler | 해적 | C | 4 | Adds total sell value of other jokers to Mult
troubadour | 음유시인 | U | 6 | +2 hand size, -1 hand each round
certificate | 증명서 | U | 6 | Start of round: add random playing card with random seal to hand
smeared_joker | 번진 조커 | U | 7 | ♥=♦ and ♠=♣ for suit checks
throwback | 회상 | U | 6 | X0.25 Mult per Blind skipped this run
hanging_chad | 매달린 천공 | C | 4 | Retrigger first scoring card 2 times
rough_gem | 원석 | U | 7 | Played ♦ earn $1 when scored
bloodstone | 혈석 | U | 7 | Played ♥ 1 in 2: X1.5 Mult
arrowhead | 화살촉 | U | 7 | Played ♠ +50 Chips
onyx_agate | 오닉스 마노 | U | 7 | Played ♣ +7 Mult
glass_joker | 유리 조커 | U | 6 | Gains X0.75 per Glass card destroyed
showman | 쇼맨 | U | 5 | Joker, Tarot, Planet, Spectral can appear multiple times
flower_pot | 화분 | U | 6 | X3 Mult if scoring hand has ♦,♣,♥,♠
blueprint | 청사진 | R | 10 | Copies ability of joker to the right
wee_joker | 꼬마 조커 | R | 8 | Gains +8 Chips when each played 2 scores
merry_andy | 메리 앤디 | U | 7 | +3 discards, -1 hand size
oops_all_6s | 앗! 전부 6 | U | 4 | Doubles all listed probabilities
the_idol | 우상 | U | 6 | Played [rank] of [suit] X2 Mult (changes each round)
seeing_double | 겹쳐 보기 | U | 6 | X2 Mult if scoring hand has a ♣ and a card of another suit
matador | 투우사 | U | 7 | $8 if played hand triggers the Boss ability
hit_the_road | 출발이다 | R | 8 | Gains X0.5 per Jack discarded this round (resets)
the_duo | 듀오 | R | 8 | X2 Mult if hand contains a Pair
the_trio | 트리오 | R | 8 | X3 Mult if Three of a Kind
the_family | 패밀리 | R | 8 | X4 Mult if Four of a Kind
the_order | 오더 | R | 8 | X3 Mult if Straight
the_tribe | 트라이브 | R | 8 | X2 Mult if Flush
stuntman | 스턴트맨 | R | 7 | +250 Chips, -2 hand size
invisible_joker | 투명 조커 | R | 8 | After 2 rounds, sell to duplicate a random joker
brainstorm | 브레인스톰 | R | 10 | Copies ability of leftmost joker
satellite | 인공위성 | U | 6 | End of round $1 per unique Planet used this run
shoot_the_moon | 달 쏘기 | C | 5 | Each Queen held +13 Mult
drivers_license | 운전면허증 | R | 7 | X3 Mult if ≥16 enhanced cards in full deck
cartomancer | 카드 점술사 | U | 6 | Create a Tarot when Blind selected
astronomer | 천문학자 | U | 8 | All Planet cards and Celestial Packs in shop are free
burnt_joker | 탄 조커 | R | 8 | Upgrade level of first discarded poker hand each round
bootstraps | 부트스트랩 | U | 7 | +2 Mult per $5 held
canio | 카니오 | L | 20 | Gains X1 Mult when a face card is destroyed
triboulet | 트리불레 | L | 20 | Played Kings and Queens X2 Mult
yorick | 요릭 | L | 20 | Gains X1 Mult every 23 cards discarded
chicot | 시코 | L | 20 | Disables every Boss Blind
perkeo | 페르케오 | L | 20 | End of shop: create Negative copy of a random consumable
```
(Count check: core exports exactly the ids above; tests assert every id has art key `assets/jokers/<id>.webp` fallback `_default.webp`.)

### 3.7 Tarots (22) – `assets/consumables/tarot_<id>.webp`
fool 바보 (create copy of last Tarot/Planet used, not Fool) · magician 마법사 (≤2 cards → Lucky) · high_priestess 여사제 (2 random Planets) · empress 여황제 (≤2 → Mult) · emperor 황제 (2 random Tarots) · hierophant 교황 (≤2 → Bonus) · lovers 연인 (1 → Wild) · chariot 전차 (1 → Steel) · justice 정의 (1 → Glass) · hermit 은둔자 (double money, max +$20) · wheel_of_fortune 운명의 수레바퀴 (1 in 4: random joker gets Foil/Holo/Poly) · strength 힘 (≤2 cards rank +1) · hanged_man 매달린 남자 (destroy ≤2 cards) · death 죽음 (2 cards: left becomes copy of right) · temperance 절제 (gain total joker sell value, max $50) · devil 악마 (1 → Gold) · tower 탑 (1 → Stone) · star 별 (≤3 → ♦) · moon 달 (≤3 → ♣) · sun 태양 (≤3 → ♥) · judgement 심판 (random joker) · world 세계 (≤3 → ♠).

### 3.8 Planets (12) – `assets/consumables/planet_<id>.webp`: pluto, mercury, uranus, venus, saturn, jupiter, earth, mars, neptune, planet_x, ceres, eris (+1 level to their hand).

### 3.9 Spectrals (18) – `assets/consumables/spectral_<id>.webp`
familiar 사역마 (destroy 1 random held card, add 3 random enhanced face cards) · grim 사신 (destroy 1, add 2 enhanced Aces) · incantation 주문 (destroy 1, add 4 enhanced number cards) · talisman 부적 (Gold seal to 1) · aura 오라 (Foil/Holo/Poly to 1 selected) · wraith 망령 (random Rare joker, money → $0) · sigil 인장 (all held cards → one random suit) · ouija 위자 (all held → one random rank, -1 hand size) · ectoplasm 엑토플라즘 (Negative to random joker, -1 hand size cumulative) · immolate 분신 (destroy 5 random held cards, +$20) · ankh 앙크 (copy random joker, destroy others) · deja_vu 데자뷰 (Red seal to 1) · hex 저주 (Polychrome to random joker, destroy others) · trance 무아지경 (Blue seal to 1) · medium 영매 (Purple seal to 1) · cryptid 크립티드 (2 copies of 1 selected card) · soul 영혼 (random Legendary joker; also 0.3% in Arcana/Spectral packs) · black_hole 블랙홀 (all hands +1 level; 0.3% in Celestial/Spectral packs).

### 3.10 Boss Blinds (28) – `assets/bosses/<id>.webp`, color per boss
| id | 한글 | min ante | effect | color |
|---|---|---|---|---|
| hook | 갈고리 | 1 | discards 2 random held cards per hand played | #a84024 |
| ox | 황소 | 6 | playing most played hand sets money to $0 | #b95b08 |
| house | 집 | 2 | first hand is drawn face down | #5186a8 |
| wall | 벽 | 2 | extra large blind (×4) | #8a59a5 |
| wheel | 바퀴 | 2 | 1 in 7 cards drawn face down | #50bf7c |
| arm | 팔 | 2 | decrease level of played poker hand | #6865f3 |
| club | 곤봉 | 1 | all ♣ debuffed | #b9cb92 |
| fish | 물고기 | 2 | cards drawn face down after each hand | #3e85bd |
| psychic | 초능력자 | 1 | must play 5 cards | #efc03c |
| goad | 막대기 | 1 | all ♠ debuffed | #b95c96 |
| water | 물 | 2 | start with 0 discards | #c6e0eb |
| window | 창문 | 1 | all ♦ debuffed | #a9a295 |
| manacle | 수갑 | 1 | -1 hand size | #575757 |
| eye | 눈 | 3 | no repeat hand types this round | #4b71e4 |
| mouth | 입 | 2 | only one hand type allowed this round | #ae718e |
| plant | 식물 | 4 | all face cards debuffed | #709284 |
| serpent | 뱀 | 5 | after play/discard always draw exactly 3 | #439a4f |
| pillar | 기둥 | 1 | cards played previously this ante debuffed | #7e6752 |
| needle | 바늘 | 2 | play only 1 hand (blind ×1) | #5c6e31 |
| head | 머리 | 1 | all ♥ debuffed | #ac9db4 |
| tooth | 이빨 | 3 | lose $1 per card played | #b52d2d |
| flint | 부싯돌 | 2 | base chips and mult halved | #e56a2f |
| mark | 표식 | 2 | all face cards drawn face down | #6a3847 |
| amber_acorn | 호박 도토리 | 8* | flips and shuffles all jokers | #fda200 |
| verdant_leaf | 신록의 잎 | 8* | all cards debuffed until 1 joker sold | #56a786 |
| violet_vessel | 보랏빛 그릇 | 8* | very large blind (×6) | #8a71e1 |
| crimson_heart | 진홍의 심장 | 8* | one random joker disabled every hand | #ac3232 |
| cerulean_bell | 청람의 종 | 8* | forces 1 card to always be selected | #009cfd |
*Finisher bosses appear only on ante 8, 16, 24… Non-repeating selection until pool exhausted.

### 3.11 Vouchers (32, pairs; tier 2 requires tier 1) – `assets/vouchers/<id>.webp`, cost $10
overstock 재고 확보 (+1 shop slot) → overstock_plus 재고 확보+ (+1) · clearance_sale 창고 정리 (25% off) → liquidation 폐업 정리 (50%) · hone 연마 (editions ×2) → glow_up 광택 (×4) · reroll_surplus 리롤 잉여 (-$2 reroll) → reroll_glut 리롤 과잉 (-$2 more) · crystal_ball 수정 구슬 (+1 consumable slot) → omen_globe 징조의 구슬 (Spectrals may appear in Arcana packs) · telescope 망원경 (Celestial packs always contain most played hand's planet) → observatory 천문대 (Planets in consumable area give X1.5 Mult for their hand) · grabber 움켜쥐기 (+1 hand) → nacho_tong 나초 집게 (+1 hand) · wasteful 낭비 (+1 discard) → recyclomancy 재활용술 (+1 discard) · tarot_merchant 타로 상인 (tarots 2× frequent) → tarot_tycoon 타로 거물 (4×) · planet_merchant 행성 상인 → planet_tycoon 행성 거물 · seed_money 종잣돈 (interest cap $10) → money_tree 돈나무 ($20) · blank 공백 (nothing) → antimatter 반물질 (+1 joker slot) · magic_trick 마술 (playing cards can appear in shop) → illusion 환영 (shop playing cards may have enhancement/edition/seal) · hieroglyph 상형문자 (-1 ante, -1 hand) → petroglyph 암각화 (-1 ante, -1 discard) · directors_cut 감독판 (reroll Boss once per ante $10) → retcon 설정 변경 (unlimited) · paint_brush 붓 (+1 hand size) → palette 팔레트 (+1 hand size).
One voucher offered per shop per ante (restocks after boss defeated).

### 3.12 Tags (24) – rendered procedurally as brass tokens with icon glyph (assets optional `assets/tags/<id>.webp`)
uncommon (next shop has free Uncommon joker) · rare (free Rare joker) · negative (next base edition shop joker becomes Negative, free) · foil · holo · polychrome (same pattern) · investment ($25 after defeating next Boss) · voucher (add a voucher to next shop) · boss (reroll the Boss) · standard (free Mega Standard Pack) · charm (free Mega Arcana) · meteor (free Mega Celestial) · buffoon (free Mega Buffoon) · ethereal (free Spectral Pack) · handy ($1 per hand played this run) · garbage ($1 per unused discard this run) · coupon (initial shop items free) · double (copies next tag) · juggle (+3 hand size next round) · d6 (rerolls start at $0 next shop) · top_up (create up to 2 Common jokers) · speed ($5 per blind skipped this run) · orbital (upgrade random hand ×3) · economy (double money, max +$40).

### 3.13 Booster Packs (15) – `assets/packs/<kind>_<size>.webp`
| kind | normal ($4) | jumbo ($6) | mega ($8) |
|---|---|---|---|
| arcana 아르카나 (Tarots; Omen Globe adds Spectral 20%) | 3 choose 1 | 5 choose 1 | 5 choose 2 |
| celestial 천체 (Planets) | 3c1 | 5c1 | 5c2 |
| standard 스탠다드 (playing cards w/ enh/edition/seal odds) | 3c1 | 5c1 | 5c2 |
| buffoon 광대 (Jokers) | 2c1 | 4c1 | 4c2 |
| spectral 영혼 (Spectrals) | 2c1 | 4c1 | 4c2 |
Arcana & Spectral packs draw your hand (hand size) so targeted cards can be used. Shop shows 2 packs per visit. Weights: arcana/celestial/standard common, buffoon less, spectral rare.

### 3.14 Shop
2 card slots (Overstock +1 each), 1 voucher, 2 packs. Card slot type weights: Joker 20, Tarot 4, Planet 4, (Spectral 2 Ghost deck), (Playing card 4 with Magic Trick). Reroll starts $5, +$1 per reroll, resets each shop. Prices: joker cost; tarot $3; planet $3; spectral $4; playing card $1 (+edition). Clearance discounts round down min $1. Selling gives sellValue.

---

## 4. Presentation & Feel (UI workstream)

### 4.1 Stage & layout
- Virtual stage: **landscape** when viewport aspect ≥ 1.15: width = clamp(900·aspect, 1440, 2100) × height 900. **portrait** otherwise: width 900 × height = clamp(900·aspect, 1500, 2000). `#stage` is sized to virtual px and uniformly scaled (`transform: scale(s)`) to fit; background canvas is full-viewport outside the stage.
- Landscape (Balatro-like): left column (380px) = sidebar (blind plaque, round score, hand name + chips×mult, hands/discards, money, ante/round, Run Info + Options buttons); right area top row = jokers (left ~65%) + consumables (right); middle = play area; bottom = hand fan + action bar (Play / Sort Rank / Sort Suit / Discard) + deck pile bottom-right.
- Portrait: top compact HUD bar (blind chip + target, score, chips×mult), money/hands/discards row, jokers row, consumables mini row, play area, hand (2-row fan if >8 cards? no—tighter fan), big action buttons bottom (thumb zone).
- Safe-area insets respected. Minimum touch target 44 CSS px *after scaling*.

### 4.2 Cards
- Size: 142×198 virtual px base (ratio 0.717 matching art 420×630 crops). Jokers same size. Consumables slightly smaller (0.85).
- DOM element per card: `.card` > `.card-tilt` > faces (front img + overlays: enhancement layer, edition shader layer, seal badge, debuff X, sticker badges) and back face. `transform` only (translate3d/rotate/scale) → GPU.
- **Spring physics** (critically damped-ish, k≈170, c≈18) for x, y, rotation, scale; separate tilt spring (rotateX/rotateY from pointer). Idle "breathing" sway (tiny sinusoidal rotation offset per card, seeded phase) like Balatro.
- Hover: lift −18px, scale 1.06, 3D tilt toward pointer, shine highlight follows pointer, soft shadow grows. Select: rise −40px with spring overshoot + click sound pitched by count.
- Drag to reorder hand & jokers (pointer events, works with touch), dragging card follows finger with velocity-based rotation; release snaps with spring.
- Scoring: card pops (scale 1.25→1 with rotation wiggle), floating label above (+30 blue chip token / +4 red / X1.5 ruby-gold banner / $3 gold coin), sound with rising pitch per successive trigger.
- Editions via CSS layers reacting to pointer (`--mx --my` custom props): foil = metallic diagonal sheen; holo = rainbow gradient with `mix-blend-mode: color-dodge` + scanlines; polychrome = animated hue-rotating conic gradient + saturation boost; negative = `filter: invert(1) hue-rotate(180deg)` with dark violet rim glow.
- Enhancements: bonus (sapphire frame tint + "+30" emboss), mult (ruby tint), wild (rainbow frame), glass (frosted translucent sheen, `backdrop` look), steel (brushed-metal overlay), stone (stone face art replaces front: `assets/cards/stone.webp`), gold (gold leaf overlay), lucky (emerald clover pattern). Seals: wax-seal badges (gold/red/blue/purple) bottom-left.
- Joker cards: full-bleed illustration (`assets/jokers/<id>.webp`) inside ivory card with brass inner border; rarity gem (C sapphire, U emerald, R ruby, L prismatic) bottom center; sticker badges (eternal/perishable/rental).

### 4.3 Juice checklist (must all exist)
deal animation from deck with stagger & flip; discard sweep off-screen; play cards fly to center; chips/mult counters tick with easing; "Chips × Mult" multiply slam with flame burst; score flame shader intensifies with ratio score/target (WebGL2 `flame.js`), screen shake proportional to log(score); blind defeated banner + coin shower; cash-out rows count up one by one with coin sounds; shop items bob; buying card flies to joker row; pack opening (tear animation, cards fan out); boss reveal (chip spins in, color wash of background swirl); game over (desaturate + slow-mo); victory (fireworks particles). Number formatting with thin spaces/commas (`12,345`).

### 4.4 Visual language
- Palette tokens: mahogany `#3b1d12`/`#5a2c1a`, brass `#c9a24a`/`#f1d48a` (highlight) / `#7a5a1e` (shadow), velvet burgundy `#5e0f1c`, velvet emerald `#0f3d2e`, ivory `#f3ead6`, ink `#1b1410`. Chips sapphire `#1f8bff`, Mult ruby `#ff3b47`, XMult `#ff3b47` on gold plate, Money `#f2c14e`, Planet `#2fb8c9`, Tarot `#9b59d0`, Spectral `#4a6cf7`.
- Panels: mahogany wood grain (CSS gradients + `assets/textures/wood.webp`) with brass bevel borders (multi-layer box-shadows/gradients), velvet insets (`felt-grain.png`). Buttons: brass/ruby/sapphire lozenges with pressed states and shine.
- Typography: Cinzel (display, numbers), Playfair Display (secondary numerals/headings), Gowun Batang (Korean body). Numbers tabular.
- Background: WebGL2 domain-warped paint swirl (Balatro-like) in two palette colors that crossfade per context (main menu: emerald+burgundy; small blind: emerald; big: sapphire; boss: boss color; shop: amber). Vignette + subtle film grain + optional CRT/scanline toggle. Fallback: CSS radial gradients if WebGL2 unavailable.

### 4.5 Screens
Title (animated logo, card fan, Play / Continue / PvP 온라인 대전 / Collection / Options / Stats) → Run Setup (deck carousel with deck back art + description, stake selector with chips, seed input) → Blind Select (three blind plaques; boss shows chip art + effect; skip shows tag reward) → Play → Cash Out → Shop → Pack Opening → Game Over / Victory (stats: best hand, most played, rounds, seed copy) → Collection (jokers, tarots, planets, spectrals, vouchers, bosses, decks; undiscovered silhouettes) → Options (master/music/sfx volumes, game speed 1×/2×/4×, screen shake, CRT, reduced motion, high-contrast suits 4-color, language fixed ko) → Run Info overlay (hand levels table, boss/voucher list).
Keyboard (PC): 1–8 select cards, Enter=Play, Backspace/D=Discard, S=sort, Esc=menu, Space=skip animation (2× speed while held).

---

## 5. FX & Audio APIs (FX/Audio workstream implements; UI calls)
```js
// src/fx/index.js
initFX({ bgCanvas, fxCanvas }) ; setBackground(paletteName|{a:'#hex', b:'#hex'}, {speed?, intensity?}) ; pulseBackground(strength)
burst(x, y, kind:'chips'|'mult'|'xmult'|'money'|'sparkle'|'glass'|'fire'|'confetti', count?) // stage coords
shake(intensity 0..1, durationMs) ; flash(color, ms) ; setFlame(el, intensity 0..1) ; setCRT(bool) ; setReducedMotion(bool)
// src/audio/index.js
initAudio() /* resume on first gesture */ ; sfx(name, { pitch=1, x=0.5 /*0..1 stage x for pan*/, volume=1 }) ; setVolumes({master,music,sfx})
music.play(track:'menu'|'run'|'shop'|'boss'|'pvp') ; music.setIntensity(0..1)
SFX names: card_hover, card_select, card_deselect, card_deal, card_flip, card_slide, play, discard, chip(pitch), mult(pitch), xmult, money, coin_shower, joker_trigger, retrigger, glass_break, stone, level_up, blind_defeated, round_fail, buy, sell, reroll, pack_open, tag, boss_reveal, button, error, score_total(intensity), victory, game_over, tick
```
Audio is fully synthesized with Web Audio (no files) – rich layered synthesis (FM, noise bursts, filtered transients, convolution reverb from generated impulse), spatialized by stage x with `StereoPannerNode`/HRTF `PannerNode`. Music: generative lounge-jazz/funk loop (Rhodes-like FM keys, upright bass, brushed drums, subtle vinyl crackle) with intensity layers.

---

## 6. PvP (see docs/PVP.md for full protocol)
Server-authoritative 1v1 using Firebase Anonymous Auth + RTDB + Cloud Functions (v2, region asia-southeast1) + strict security rules.
- 6-digit numeric room codes; host creates, guest joins; quick-match queue optional.
- Each player has an independent run state (own deck, jokers, shop) on the server (`core` engine, mode 'pvp'). Shared match seed determines boss sequence; per-player seeds for draws/shops.
- Each round both players play the same blind; their round score is final when their hands run out or they press "라운드 종료". **Showdown** when both finished: server compares; loser loses HP. HP 100 each. Damage = round(base(ante, blindType) × clamp(1 + log10(winner/loser), 1, 2.5)); base = {small: 4+2·ante, big: 6+3·ante, boss: 10+4·ante}; +25% if loser also missed the blind target. Tie → no damage.
- Augments after boss of ante 1, 3, 5 i.e. at start of ante **2, 4, 6**: choose 1 of 3 from 7 (glass_hammer, amber_shard, reroll_tax, golden_supply, joker_lottery, black_market, insurance_cert).
- Match ends at HP ≤ 0 or after ante 8 boss (higher HP wins; tie → sudden death round).
- Disconnect: RTDB presence + onDisconnect; 90s grace to reconnect (resumeMatch), else forfeit. Phase timers (play 120s, shop 75s) enforced server-side lazily (any action / claimTimeout call checks deadlines).
- Client never writes game state; only callable functions mutate. Rules: deny-by-default.

---

## 7. Quality Gates
- `node --test tests/` green: hand eval matrix, scoring golden tests (Balatro examples), every joker has a test, run flow (ante 1→8) simulation with a bot for 200 seeds without exceptions/NaN, save/load roundtrip, determinism (same seed/actions → same hash).
- Headless Chrome screenshots (tools/screenshot.mjs) of every screen at 1920×1080, 1366×1024 (iPad), 390×844 (phone) – no overflow, no overlapping, readable text.
- 60fps target: no layout thrash in rAF (transforms only), images decoded async, ≤ 8MB initial payload (lazy-load joker art).
- No console errors. Works offline after first load (service worker optional).
