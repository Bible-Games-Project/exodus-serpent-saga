<!-- BGP-ADMIN:BEGIN -->
<!-- Managed by bgp-admin (templates/agent-docs). Edits inside this block are overwritten on the next sync. Add project-specific notes below the END marker. -->

# AGENTS.md

Instructions for AI coding agents working on this repository.

This repo is a **web game**. It is published as an iOS/Android app by a separate
control plane called **bgp-admin** — see "Native boundary" below, it is the rule
that matters most here.

Read also:

- [docs/agents/working-style.md](./docs/agents/working-style.md) — how the maintainer likes to work

## Native boundary

bgp-admin owns everything native. It generates the Capacitor setup, the signing
config and the release workflows from outside this repo, without modifying it.

**Never add or edit any of the following here:**

- `capacitor.config.*`, `ios/`, `android/`
- Capacitor or native plugin dependencies in `package.json`
- `.github/workflows/deploy*.yml`, `.github/workflows/preview-deploy.yml`
- Build config (`vite.config.*`, router config, base paths) changed *for the sake
  of the mobile build*

If something only breaks inside the app shell — blank screen in the WebView,
asset paths, deep links, splash screen, versioning, signing — the fix belongs in
bgp-admin, not here. Say so instead of patching around it. A local fix will be
silently overwritten on the next sync and will hide the real bug.

Normal web work (game logic, UI, assets, web build config for web reasons) is
entirely yours.

## Language

Everything you write into the repository MUST be in English:

- Source code (variables, functions, classes, file names)
- Comments of any kind
- Documentation, README files, guides
- Commit messages, branch names, PR and issue titles and descriptions
- Log messages and error messages
- Tests (descriptions, assertions, fixtures)
- Comments inside config files (YAML, JSON, TOML)
- Database schemas and API route names

Only end-user-facing content may be localized: UI strings in i18n files, store
listings, and marketing copy.

The maintainer communicates in Spanish. You may reply in Spanish in
conversation, but anything committed to the repository stays in English.

## Keeping this file current

At the end of a working session, update `AGENTS.md` with everything important
you learned that day. Worth recording:

- Conventions and patterns of this codebase that were not obvious up front
- Commands that actually work (build, test, lint, run) and their gotchas
- Decisions the maintainer made, and the reasoning behind them
- Traps you fell into, so the next agent does not repeat them

Do not record what the code already says, one-off details of a single task, or a
changelog of what you did. This file is for what the next agent needs to know
before starting, nothing else. Keep it edited down — replace stale entries
instead of appending to them.

Write project-specific notes **below the `BGP-ADMIN:END` marker**. Anything
inside the managed block is shared across all game repos and gets overwritten on
the next sync; if a rule you are adding applies to every game, it belongs in
bgp-admin at `templates/agent-docs/`, so ask before adding it.

<!-- BGP-ADMIN:END -->

<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Test engine logic headless with `bun /tmp/x.ts` importing `src/game/engine`.
- All damage to Moses must go through `damagePlayer` in `bonuses.ts` (shield absorbs first, then HP); shield tuning lives in `SHIELD_CONFIG`. Never write `player.hp -=` directly.
- Enemy target choice (Moses vs ally) is cached per enemy in `data.tgtId`/`data.tgtAt` and refreshed every 0.3–0.5s; the live position of the cached target is still followed every frame.
- Progression milestones are centralized: enemy unlocks use `ENEMY_UNLOCK_INTERVAL` × index in `ENEMY_ORDER` (`enemies.ts`); champion offers use `isChampionLevel` (`allies.ts`). Keep them independent.
- Plague unlocks use `unlockLevel`…`unlockBy` windows (`plagues.ts`; default window 3 levels, serpent 3–5, leprosy 6–10, maintainer 2026-12-22): `unlockForced` puts the card in the level-up offer with growing odds so it always appears by `unlockBy`; evolution is uncapped (growth halves after level 5 via `growthRanks`), area via `plagueAreaMul`. Champion cards share `ICON_CHAMPION_FIST`.
- Multi-attack milestones: `ATTACK_MULTI_MILESTONES` (plagues.ts). Missed champion milestones persist via `championOfferPending`.

- Subdirectories have their own `AGENTS.md` (e.g. `src/game/AGENTS.md`); read it before changing files there.
- Shop champion abilities live in `game/championAbilities.ts`, visuals in `championFx.ts`; summon stats use purchased evolution. See `src/game/AGENTS.md` for supplied-art animation and projectile rules.
- Every new run starts from `/shop` (Home Play, Retry and Leaderboard Play all link there); only the Shop's Play links to `/play`.

- Shared level-up/shop icons live in `game/uiIcons.ts`; shop weapon images are separate from combat art.
- Off-screen overlays read restored world positions and actual HP; pure geometry is tested separately.
- Grant free starters during save sanitization to preserve existing purchases.
- Shop portraits share one 1024² composition (`shop-portrait-v3-*`); sidebar faces are a fixed crop in `ChampionArt.tsx`, and item icons are keyed `category:id` (`shop-icon-<category>-<id>`) because ids repeat across categories.
- New or redone shop portraits: OpenAI `images/edits` (`gpt-image-1.5`, `input_fidelity: high`, transparent PNG) with `shop-portrait-v3-aaron.png` as the ONLY input image plus a text description of the character and item ("redraw this exact portrait as a different character, same style and framing"). Passing the old portrait or a sprite as a second image copies its look instead of Aaron's style. Previous versions are kept as `shop-portrait-legacy-v3-*` / `-legacy-v4-*` (outside the glob). Ask for a calm, neutral expression (old men otherwise come out scowling).
- Shop equipment uses `equipmentManifest.ts`/`equipmentArt.ts` and separate staff icon assets; in-hand and projectile combat art uses `combatEquipmentArt.ts`, never shop images, to preserve native sprite proportions. The front branch keeps the original Moses stick asset; retain shield IDs and old assets for rollback.
- Shop pictures (portraits, item/staff/equipment icons, background), the sand tile and the `icon-v2-*` icons are imported as `.webp` copies made by `bun scripts/optimize-images.ts` (the PNG stays as the source): after adding or redrawing one, re-run it. `src/lib/preloadImages.ts` fetches the next screen's images in the background (Home → shop pictures, Shop and run start → sand and blessing icons); add new shop/game images to `shopImageUrls.ts` / `gameImageUrls.ts`.
- All images live as real files in `src/assets` imported directly; never use `.asset.json` CDN pointers (the `/__l5e/` path only exists on Lovable hosting).
- Sounds: gameplay calls `snd(state, "event.id", pos?)` (`game/audio/gameSound.ts`), UI uses `data-sfx` / `data-sfx-hover` attributes (`audio/uiSounds.ts`). Actions and playback rules: `audio/soundCatalog.ts`. Any library sound (`audio/soundLibrary.json`, rebuilt by `bun scripts/build-sound-library.ts` from `public/audio`: ElevenLabs files + `public/audio/Library/<Pack>/pack.json` packs) can be assigned to any action; defaults are `DEFAULT_SOUNDS` in `audio/soundChoices.ts` (Claude's version 1 for every action, then `PICKS()`, where picks the maintainer pastes back go; the older picks stay in `PREVIOUS_SOUNDS`, shown second in the picker), overridden per browser in Test Map → Sound testing. Weapons only sound on impact (maintainer decision). `bun scripts/synth-sounds.ts` renders the Synth pack; `bun scripts/claude-sounds/render.ts [action.id]` renders the Claude pack (two procedural versions per action from `scripts/claude-sounds/recipes.ts`, tagged with `action` so the picker lists them first — rebuild the library after); `bun scripts/generate-sounds.ts` fills missing ElevenLabs files (key quota ran out on 2026-11-18).
- A library sound can have subtle variations (`SOUND_VARIANTS` in `audio/soundChoices.ts`, files made with ffmpeg by e.g. `scripts/claude-sounds/attack-variants.ts`, not listed in any pack.json): the game then plays one of them at random on each play. The staff hit (Attack 4) has four. Every other Moses weapon has its own hit (and axe/mace ground impact, sword crit) synthesized from scratch by `scripts/claude-sounds/weapon-synth.ts` into `public/audio/Library/ClaudeWeapons/` (two seeded takes per sound, levelled to Attack 4's loudness except the boomerang, which the maintainer wants discreet, ~6 dB lower; compare them on `sound-options/weapons.html`; the defaults in `PICKS()` are the approved take of each): the maintainer rejected Kenney sample blends and the first takes with tuned "toy" partials (axe, dagger, boomerang, mace, ring); noise-plus-thud designs like spear, sword and harpoon were approved. (Kenney zips: the page has `data-download-id`, `kenney.nl/download-link/<id>` returns the file URL; fetch with bun, not node.)
- After a deploy, an open page asking for an old code chunk gets HTML (status 200) from the host and the screen fails: `src/lib/staleBuild.ts` reloads once instead of showing the "sandstorm" error page. To check pages in a real browser here: serve `.output/public` with a tiny Bun server (SPA fallback to index.html) and drive `/usr/bin/chromium` with `puppeteer-core` from `scripts/reels` (run the script from that folder; for the live preview pass `--proxy-server` from `HTTPS_PROXY`). `.output` is wiped between chat turns: rebuild first.
- To let the maintainer compare sounds outside the game, list them on a static page in `public/sound-options/` (e.g. `attack.html` reads `audio/Library/AttackOptions/pack.json`) and send the link `https://bgp-exodus-serpent-saga.pages.dev/sound-options/attack.html`. Freesound can be searched but not downloaded from here (its CDN is not reachable); new sounds come from ElevenLabs (`ELEVENLABS_API_KEY_2`; the first key is out of credits) or Kenney.
- Gameplay clips for social media: `scripts/clips/record.mjs <scene>` plays a dev-loadout run on a virtual clock (rAF, `performance.now` and the AudioContext clock are faked, so the slow headless renderer still gives smooth 30 fps) and logs every sound the game starts; `scripts/clips/mux.mjs` rebuilds the audio from those files plus a music track. Scenes are set in `SCENES` (loadout, fast-forward seconds, plagues, champions). Run at most two recordings at once or screenshots fail. The five Moses clips are on `public/clips/index.html` (`https://bgp-exodus-serpent-saga.pages.dev/clips/`).
- Dev Play (maintainer, 2026-12-23): where `hasDevAccess()` is true (preview, localhost) the Shop's Play opens `components/DevPlayDialog.tsx` to pick any item and level of every category and the champions (Off/I–III) for the run, without buying. The pick lives in `lib/devLoadout.ts` (localStorage, plus a sessionStorage flag set only by "Play with these"); `game/loadout.ts` (`equippedSlots`, `summonableChampions`) reads it, and such runs show "score not submitted" instead of the leaderboard form. The published game never shows it.
- The game has no player pause (maintainer decision, 2026-11-30): it only freezes behind the Home/Settings dialogs and the rotate-device overlay. Test Map keeps Escape/P.
- Background sound per screen (`setMusicScene` in `audio/audioManager.ts`, driven by the route in `__root.tsx`): sea ambience on Home and the other menus, tavern ambience in the Shop (`public/audio/Ambience`, seamless loops made by `scripts/claude-sounds/eleven-ambience.ts`),, nothing in Test Map, and in game a playlist of every mp3 in `src/assets/music` (to add a song, just drop the file there), shuffled each time `/play` opens and looped. Home (2026-12-23): the cover `assets/home-cover.webp` has the title and the Play / Leaderboard / More Games buttons painted in; `routes/index.tsx` puts invisible `.cover-hot` links over them (positions in the picture's 1920x1080 pixels, so a new cover needs new numbers). `components/HomeWaves.tsx` animates it: water sway, glints, crest spray, sand and sky gusts, all cut to the water by `assets/home-cover-water.png` (built from the cover by colour: cyan water + nearby foam, sky and Moses left out). Leaderboard and More Games still blur the old `Fondo_Pantalla_Main_Menu.png` (no painted buttons).
- Marketing reels (~20 s vertical videos in English for a mostly non-Christian audience, a third-person narrator, gameplay full screen cut into camera shots (close-ups, zooms, slow motion), ending on a Steam wishlist poster): own package in `scripts/reels` (see its README; episodes are JSON in `scripts/reels/episodes`, output `public/reels/<id>.mp4`). The build server has ~1 GB free RAM: run one Chromium step at a time, stop the dev server before `compose.ts`. Publishing goes through upload-post (`publish.ts`; what is scheduled is in `scripts/reels/schedule.json`) and needs the owner's explicit go-ahead.
- From 2026-12-20 the Brand_2_BibleFun reels are only Didactic Jesus Game videos, made, scheduled and comment-answered from the Didactic Jesus project (owner decision, 2026-12-15). From that day this project stops both: nothing of Exodus is scheduled after 2026-12-19 (checked on Upload-Post), and if a reel-comments brief still arrives here, do not run it; just answer that the comments are handled from the Didactic Jesus project. Only resume if the owner asks again. The Brand_2_BibleFun posts scheduled from 2026-12-20 belong to the Didactic Jesus project: never edit or delete them from here.
- Reel comment replies (run from the console's Videos page): `bun tools/shorts/comments.mjs list` prints new comments as JSON; write the replies by hand, then `reply file.json` / `skip file.json` posts or skips them; `comment file.json` posts our own first comment under a reel inviting people to comment (done for every reel up to 2026-12-17).
  Every handled comment id goes into `tools/shorts/comments-state.json` (commit it) so nobody is answered twice. YouTube comments are found by video id, not URL.
- The Bible Games Project Discord (setup, bot, nightly Bible question and reel announcements) lives in its own repo, `Bible-Games-Project/bgp-community`, since 2026-11-29: change it there, not here.
- Running legs follow the ground: `move()` in enemies.ts adds every step to `data.travel`. The chariot (`CHARIOT_PHASE_PER_PX`), the spear knight (`data.gaitPhase`, KNIGHT_WALK / KNIGHT_GALLOP in horseGait.ts, `gaitRadPerPx`) and the wolf (`WOLF_STRIDE_PX`, double-suspension gallop in wolfArt.ts) turn distance into stride phase, so planted hooves/paws don't slide. Change a speed and the legs follow by themselves; change a stride and its phase rate follows too.
- Ramses rallies every 10 player levels (`ramsesRally.ts`): stacking damage (+8%) and movement speed (+5%) for all foes except Ramses, never HP or shield (maintainer, 2026-12-23); damage goes through `rallyDamage` in `damagePlayer`; its FX is `rallyFx.ts` (cached sprites, no per-frame gradients). His mount/revive/death transitions are `ramsesmorph` hazards (`ramsesMorphFx.ts`); short-lived visual hazards drawn above NPCs must also be added to the depth-pass exclusion list in GameCanvas.
- Headless checks of the running game: open the build with `openGame` from `/opt/bgp-agent/play.mjs`, then go to the same port on `localhost` (dev access) — the live `GameState` is then `window.__exodusState`, so a step can set `level`, add plagues or push effect entities and screenshot them.
- Map scenery is procedural pixel art in `props.ts` (palm groves, ruins, brickyards, rocks, the burning bush at the start). Props are NOT entities: they live in `state.props`, are culled into the draw list by `visibleProps` and drawn by `drawProp`; solid ones add circles to `state.obstacles`. `clearPropsNear` frees the spot of Ramses' throne. Anything animated on a prop must be cached (the bush fire is redrawn at 12 fps into its own canvas): a per-frame gradient or hundreds of fillRects cost real frame rate.
- Props have no outline (maintainer, 2026-12-22). Tall kinds (`PropDef.blocksShots`: wall, column, obelisk, statue, pylon) give their obstacles `tall: true`, which stops enemy arrows/spears (`tallObstacleAt` in `obstacleGrid.ts`; magic orbs fly over). The burning bush burns `BUSH_BURN_SECONDS` (45 s of game time, so it outlasts God's intro) and then dies down. Themes: oasis, ruins, brickyard, camp, rocks; walls have 8 variants and every kind at least 2, so a cluster rarely repeats the same piece. Ponds and quicksand have no collider; they declare `zones` (world ellipses, `water` or `sand`) that keep other props off and drive `terrain.ts` (player only: wading ×0.7 with splash and wet prints, quicksand slows and sinks Moses while he stands still; tuning in `TERRAIN`). `PropDef.startClear` keeps a kind away from the start. Painting is split: `propPaint.ts` (shared painter, palettes), `propGround.ts` (ponds, quicksand), `propTown.ts` (tents, Hebrew `house` and Egyptian `egyhouse` with cowering/cheering people and roof archers, `ROOF_ARCHER`, `tickPropLife`). Contact shadows are computed from each prop's art: paint ground cover between `p.ground = true … false`, return `shadow: false` for flat props or `shadow: {skew}` for tall ones; flat props sort at `y - 1e6`.
- Obstacle collision goes through a spatial grid (`obstacleGrid.ts`). Pass the moving entity to `resolveObstacles` for NPCs/foes: it then commits to one side of an obstacle and slides around it instead of sticking to a wall when its target is right behind it. The player and bonuses pass no mover.
- As of 2026-12-22 the Gemini key is free tier with no image quota (no images from it).
- Since 2026-12-22 `gpt-image-1.5` no longer exists for this key; `gpt-image-2` is available but has no `input_fidelity` and no transparent background: ask for a flat #00FF00 background and key it out (`ffmpeg -vf "colorkey=0x00FF00:0.30:0.08,despill=type=green"`). The key cannot read the balance (billing/costs endpoints refuse it): report the tokens used and point the owner to the OpenAI usage page. Moses (2026-12-22) was redrawn with `shop-portrait-v3-abihu.png` as the only input (the owner picked Abihu as the style reference: chunky pixels, flat shading), quality `medium` (~1.8k output tokens, about a quarter of `high`); earlier versions are `shop-portrait-legacy-v5-moses.png` (before) and `-legacy-v6-moses.png` (first gpt-image-2 try from Aaron, too detailed).
- The home cover `Fondo_Pantalla_Main_Menu.png` is the owner's; don't redraw it (a pixel-grid redraw was rejected on 2026-12-22, the owner will make a new one). The owner wants to know what each generated image costs: use `quality=medium` (~$0.06) unless asked otherwise.
- Moses–Ramses dialogue (`game/pharaohDialogue.ts`, panel `game/DialoguePanel.tsx`): word-for-word BSB lines (check wording on `ebible.org/engbsb/EXO05.htm`), one exchange every 100 s of run time in story order, plus a Ramses shout at each rally that cuts in. Never pauses the game. Voices are `src/assets/dialogue/<line id>.mp3` from `bun scripts/dialogue-voices.ts` (ElevenLabs `ELEVENLABS_API_KEY_2`; Moses = "Michael Moody", Ramses = "Adam – Dominant, Firm"; re-encoded 64k mono); a new or edited line needs its file re-rendered (`--only id --force`). Portraits `dialogue-moses/-ramses.png` (Moses faces right, Ramses left, shoulders up; gpt-image-2 medium, ~$0.055 each) are shown big, with no frame, in the bottom-left / bottom-right corner, subtitle on a bottom shade; the overlay is z-30, above the level-up choice, with pointer-events none (maintainer, 2026-12-23). Every run opens with the burning-bush intro (`INTRO_LINES`, Exodus 3, God from the bush, Moses answering): it starts at `INTRO_AT`, sets `state.cinematic` (black bars, `CinematicBars`) and never locks input. God has no portrait; his voice gets an ffmpeg echo in the script. Voice samples to choose from: `public/sound-options/voices.html` (10 per character; God is Brian until the maintainer picks).
- Leaderboard: the site is static on Cloudflare Pages, so TanStack server routes (`src/routes/api/...`) never run there (submit answered 405). Scores are saved by Pages Functions in `functions/api/public/leaderboard/` (`submit.ts`, `list.ts`) into the KV namespace "bgp-exodus-leaderboard", bound as `LEADERBOARD` on the Pages project (production and preview); KV keys sort in ranking order (`scoreKey`). `src/lib/leaderboard.ts` merges them with the older Supabase scores (read-only; anon insert is revoked). Compile-check the functions with `bunx wrangler@3 pages functions build --outfile /tmp/fn/worker.js` (wrangler 4 needs a newer Node).
- Never read pixels (`getImageData`) from a canvas made without `{ willReadFrequently: true }`: the GPU readback froze the first frames of a run for seconds behind the loading dots (2026-12-23). `ScreenFadeIn` caps each picture at `PER_IMAGE` and the whole cover at `MAX_WAIT`.
- Seated Ramses guards his throne (`ramses.ts`: wakes within 240 px, leash 470, walks back at 80 px/s, rests 2 s, snaps back after 8 s stuck, ×0.7 damage). His palace hall is `ramsesPalace.ts` (`state.palace`, removed with him; it has its own copy of the props pixel painter), and he spawns 290 px off screen so the palace is never seen appearing.
- Summoned champions get green off-screen rings like Ramses (`offscreenChampions` in `offscreenTargets.ts`, `--indicator-ally-*` colours, faces from `CHAMPION_PORTRAITS`/`CHAMPION_FACE_CROPS` in `ChampionArt.tsx`); their arrival FX is `championArrivalFx.ts` (1.1 s, drawn above everything).
