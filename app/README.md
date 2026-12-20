# Build Assist v1.6.0 — Dynamic passive scoring

Extract the entire package to a separate folder and run Launch.cmd. Keep your prior folder and exported builds. Open a saved build or load the dual-sword preset, check the inputs and optimize again to apply the revised scoring. The historical release notes below describe older versions.

## Using the new controls

- In Combat conditions, blank Enemy bleeding and Enemy shocked fields use Auto. A number from 0 to 100 overrides one status. The reset button restores both to Auto. Earlier saves with a numeric zero keep that explicit value. A blank field is saved as -1 in the v4 baseline. Other conditions including weapon swaps and allies remain manual.
- An automatic bonus uses each candidate's baseline bleed or shock uptime separately for clearing and bosses. A second calculation applies the weighted additive effects once. Effects cannot generate their own initial uptime. The inspector reports the current allocation's estimates. Unsupported conditional effects receive no numeric credit.
- All profiles now multiply the bleed component's normal weight by Bleeding priority divided by 100. Zero removes the direct preference. Indirect benefits such as conditional attack damage can still matter. Preferences do not modify the displayed damage itself.
- Speed preference uses sustainable actions per second. The standard model applies mana uptime once. The boss rotation has already accounted for costs and cooldowns. The sustain preference measures mana coverage at fixed pre-passive cadence to avoid rewarding slower attacks. Actual throughput and displayed mana uptime still depend on the candidate. A change in rotation timing can independently affect Blood Loss.
- The defense score adds 0.20 times the change in the fraction of a configured unavoided hit that can be survived, capped at one. This is a scoring heuristic inside the existing defense weight. It is not a requirement. Beyond the threshold, effective life and hit survival still matter.
- Damage with Hits uses a separate additive contribution to direct hits. This does not increase the initially applied bleed or shock chance. Existing hit-based rotation effects still use hit damage. The supported dual-sword melee setup also recognizes Melee Attack Speed.

## Verification

Run node app/test.js from the repository root for regressions. Run node release-tools/stress-scoring.js for seeded checks. Run node release-tools/verify-tree.js path/to/data.json with the pinned export, optionally adding --full for the longer route suite. The export is never bundled in the release ZIP.

---
# Build Assist v1.2.1 — GitHub updater bootstrap

The optimizer is unchanged from v1.2. Close the application and extract this entire package over a backed-up v1.2 installation once. Launch.cmd checks stable releases in https://github.com/tperr2/PoE2-Build-Assist and offers installation only after explicit approval. Launch.cmd --offline skips the network check. Check-AppUpdate.cmd checks manually. No GitHub account or token is required for downloads. Future releases must include this package file layout, matching APP-VERSION.txt, a ZIP named PoE2-Build-Assist-vX.Y.Z.zip and a .sha256 companion containing only the 64-character hex digest. SHA-256 detects corruption, not a malicious release by someone controlling the repository. Only publish reviewed code. The updater preserves data, saved builds and Workspace.html, backs up known application files, and restores on ordinary copy errors. Rollback supports backups created by the new updater; preserve a separate copy of v1.2 for initial rollback. Power loss and Windows runtime are untested. Do not run concurrent updates. No release has been published as part of local package creation.

---

# Build Assist v1.2 — Combat Intelligence preview

## Upgrade and launch
Close Build Assist, extract this ZIP over the existing v1.1 installation, and replace matching application files. The ZIP contains no data folder, Workspace.html or saved builds. Keep exported build JSON files as backups. Run Launch.cmd to regenerate Workspace.html using the existing pinned cache. No manual reimport is required if the cache works.

For future compatible packages, run Update.cmd in the installation, choose a trusted ZIP and confirm YES. The updater copies only the eleven known application files, backs them up under update-backups, verifies copies by SHA-256, and attempts restoration if replacement fails. Rollback.cmd restores the newest complete backup (not a multi-level undo history). The updater itself, any new file names, and Check-GameData scripts must be installed manually if changed. It does not download or authenticate packages, and cannot recover automatically from a power failure; Windows execution was not tested. Do not select ZIP files from untrusted sources. Keep an external backup for critical files. Check-GameData.cmd checks the official release tag but does not silently switch data versions.

## New combat model
Open Boss combat cycle under Build Setup and select Set up bleed combo. This sets Perforate drill and Charged Slash base; it does not override your Karui selection. Use Load dual-sword preset first if you want the existing fixed-Karui configuration, then Set up bleed combo. Enter effective hit damage, actual cost and measured action timings. The opt-in mode evaluates a simplified repeated cycle: Charged Slash, Ready, Perforate drill, wait, Ready, optional Haemorrhage, optional Rending Dash. Clearing retains the previous two-stream model. Disable cycle (0) to restore the previous boss model. Old build files default to cycle disabled and weights 100. Saved format v4 is unchanged, with additional baseline fields.

- One expected qualifying hit per action, with simplified crit, accuracy and shock averaging. Ready overhead is manual and paid twice if Haemorrhage is used; Dash does not consume Ready. It does not simulate automatic stance or Frenzy generation. No wind blades, Herald explosions, other concurrent bleeds or automatic skill/support combinations. No claim that actual dual-wield strikes or the whole character are simulated.
- Perforate's modeled bleed budget is capped by its magnitude and duration. Rupture accelerates an amount capped by the remaining bleed and the expected Haemorrhage hit; it is never added as separate damage on top of that same bleed. This is an expectation approximation, not a precise 0.1-second event simulation. The model uses a final strike multiplier of 4, without quality. Enter aggregated effective auxiliary physical hit amounts only as a rough approximation; these exclude Karui added damage. It does not model auxiliary life costs, new bleeds from auxiliary hits, or other triggers. Overlapping cycles are not simulated.
- Blood Loss includes modeled delivered bleeding and user-entered physical-hit contribution, capped by target missing-life proxy. Dash consumes an estimated amount, and its life-loss payoff is separate from damage, limited by 10% target maximum life/sec and remaining life proxy. No actual kill-time simulation, culling, delayed payoff carry-over or leech caps/resistance; potential leech is informational, not credited as EHP. Use actual gem tooltip % for Dash and Blood of the Arena. Defaults are illustrative, not exact for your level; hit contribution/leech default to zero. Damage and life loss are reported separately in the cycle breakdown and jointly in the boss objective. No pending Cyclone buffs.
- Attack time depends on modeled speed; cycle period is bounded by the input cooldown and available mana. No mana means no sustained cycle if it has costs. No separate sword-roll or support-gem calculator yet. Manually include support effects in effective baseline values without counting them again as passives.

## Search and preferences
Custom optimization weights scale the original objective terms (100 = previous weight; 0 removes its direct weight, not indirect benefits). Boss and clearing weights normalize relative to each other. Wider beam (5 states instead of 3), 8-point extensions instead of 6, 7 top efficiency extensions instead of 5, and bounded modifier-vector score cache. Existing legal multi-start search, branch refinement, Build Doctor and selected-only major halos remain. This is a bounded heuristic, not a global optimum or guaranteed improvement over every prior route. Full-tree performance is not measured.

## 1.0.0c data safety
The official 1.0.0 export remains the newest published release at review time. The Greatsword connection correction is known but exact corrected node IDs/edges are not available here. The importer excludes the exact-name notable and its identifiable group from all ordinary allocations, without modifying raw adjacency or JSON. If the name/group is absent, the guard is incomplete; see provenance. It is a conservative exclusion, not an exact repair. Older saved builds touching excluded nodes are rejected rather than silently rewritten. Other relevant changes are documented in PATCH-REVIEW.md, not falsely claimed as implemented. All imports still use this conservative guard. Real-tree verification remains required.

## Validation boundary
58 automated tests passed on synthetic fixtures (50 retained, 8 added). Browser checks at 1920x1080 and 2560x1440 passed using a disposable synthetic fixture with the official completeness gate bypassed ONLY in the test copy. Windows updater/launcher and actual JSON not tested; raw GitHub DNS remains unavailable in this environment. No synthetic data is shipped. No PoB comparison, equipment optimizer, full three-support optimizer, Spirit optimizer, heatmap, overlay, or automatic live-data upgrade in this revision. See VALIDATION.txt and PATCH-REVIEW.md. Prior notes below are historical.

---

# Build Assist v1.1 — Master at Arms / bleed modeling

**Release date:** December 16, 2026. This is a model preview, not a validated PoE2 DPS calculator. The prior v1.0 release is unchanged.

## Quick start
1. Extract this ZIP into a new directory. Copy the `data` folder from a working previous version (if available). Run `Launch.cmd`.
2. Choose **Load dual-sword preset** for an illustrative Bloodied Blade + Charged Slash build, or configure skills manually.
3. In **Karui & persistent buffs**, verify the fixed Karui flag, the primary/secondary Life Cost per use, effective added-damage factor for each modeled hit, and Herald of Blood magnitude from the gem. Enter base life excluding Karui's +200, and pre-conversion individual hit damage excluding Karui's added damage and passive increases. The preset's 20% Herald magnitude and 75/25 combat time split are placeholders, not measurements of the player's character. No life cost is assumed by default. Mana input is per modeled hit, life cost is per use. Set effect to 0 for uncertain or channeled components. Life cost reductions are approximated without in-game rounding; life sustain and Guard are not modeled.
4. Set Visible Weakness uptime only if you actually benefit from an Open Weakness. The 20% damage multiplier is modeled as an averaged independent effect. Skewer's separate weapon hits and 30% more damage must be reflected in the supplied baseline; they are not added again.
5. Click Optimize build or Compare archetypes. Inspect any node to see estimated hit, bleed, total and life changes. Build Doctor still supports existing ordinary allocations.

**Fixed Karui mode** treats an already selected in-game choice as external context, disables independent ascendancy search, clears the modeled ascendancy allocation, and sets additional ascendancy points to zero. It does not claim to allocate Karui or calculate its path/cost, other Warband/mastery choices, or Guard. Switch it off to return to ordinary supported ascendancy optimization. Existing ordinary allocations are preserved by the preset. Saved builds from v1.0 remain compatible; missing new fields default to off/zero.

## Engine changes
- Parse faster/slower bleed damage and adjust both magnitude and duration. Parse crit-only bleed and non-damaging ailment magnitude separately, with critical/noncritical magnitude tiers. Shock probability and uptime are approximations carried forward from earlier releases.
- Add Karui's 15% of attack life cost as physical damage before conversion and scaling, using the user-entered component effectiveness. Distinguish mana-only and life-only cost changes; generic skill cost changes affect both. Add +200 base life in fixed mode.
- Add a manual Herald magnitude and visible Weakness uptime. Herald explosions, Blood Loss, Blood of the Arena recovery, Rending Dash life loss, Attrition, other Spirit reservations and support gem mechanics are not modeled.
- Add Sword Slash strike/blood wave, Sand Scour and Skewer individual-hit presets. Existing two-stream rotation model remains; utility skills are not automatically simulated.
- Expose node delta estimates and preserve the selection-reason text. Existing connected search/branch refinement is unchanged; new scoring may change recommendations.

## Data, testing and limitations
See `PATCH-REVIEW.md` and `VALIDATION.txt`. Actual official JSON download is still blocked by DNS in the development environment. The Windows pinned-source retrieval, cache and Repair.cmd remain unchanged in substance. No synthetic tree is bundled. Browser runtime and Windows launch could not be tested here. Do not infer that actual game allocations, damage, or interface behavior were verified. A true optimizer requires current character data, a verified real-tree import and validation against in-game/Path of Building calculations. The previous documentation follows for historical reference; its release-specific claims are not current validation.

---

# PoE2 Build Assist 1.0 — Conditional optimization preview

## Start here
Extract the whole ZIP into a new writable folder. Copy the `data` folder from a working v0.9 installation if available, then double-click `Launch.cmd`. The official tree download/cache workflow is unchanged. Do not replace the official tree with a test fixture. Run `Repair.cmd` if retrieval fails and inspect `setup.log`.

## 1.0 changes (December 14, 2026)
- Combat Conditions exposes percentages for ally presence, recent weapon swapping/parrying, Ready/Blood/Sand Stances, Frenzy Charge, Rage, and enemy bleeding/shock. All default to zero, including on Master at Arms. Dual one-handed swords remain assumed. Enter observed uptime; enemy statuses are not automatically fed into the modifier parser. Damage metrics still independently estimate bleed and shock application.
- Exact supported additive conditional stat lines get uptime-weighted credit. For example, the actual 16% Attack Damage with Ally line grants zero at 0% ally uptime, 8% at 50%, and 16% at 100%. This is an approximation, not a simulation of correlated states. Conditional more/less, per-charge effects, compound conditions, and unrecognized modifiers are unmodeled. No inferred companions or Warband bonuses.
- Inactive-only nodes receive a small 0.003 scenario-score preference against them. This is a search preference, not a damage penalty. Such nodes remain traversable if required for connectivity, locked destinations, or filling the budget. An allocated node can be useful as travel even when its modifier gives zero benefit.
- Inspector identifies inactive and unsupported lines separately, reports configured conditional uptime, and explains locked, contributing, travel-only or potentially refundable selections. Ordinary passive marginal contribution and Build Doctor use the same settings. The legacy keyword solver is retained only as a comparison benchmark, not eligible to select the final build. Joint optimization compares ordinary/ascendancy candidates after evaluating their own combined modifiers. Ascendancy search no longer spends zero-gain points simply to fill the budget.
- Settings persist in exported builds. Earlier exports default new settings to zero. Existing visual design and separate point budgets are preserved.

## Patch review — game 1.0.0b, not a new tree export
Latest published patch reviewed: 1.0.0b restartless, December 14, 2026, after Hotfix 9. GGG's latest public tree export is still tag 1.0.0 (Dec 11, commit 73854d1); no newer tree tag was found. The pinned acquisition workflow remains unchanged. See PATCH-REVIEW.md for scoped impact and sources. This is a notes review, not verified full game-data parity.

## Validation boundary
42 automated engine tests pass on synthetic fixtures (34 existing + 8 new). The full official JSON still cannot be retrieved here (DNS resolution failed); actual-game tree validation and Windows launcher remain unverified. Browser navigation was blocked by administrator policy and an injected-content test timed out; do not treat the current UI as browser-tested. No full Path of Building integration, individual sword simulator, support-gem calculator, or complete ascendancy choice/weapon-set simulation. This release is versioned 1.0 as requested, but remains a theorycrafting preview rather than a verified game-exact optimizer.

## Previous release notes (historical)
# PoE2 Build Assist 0.9 — Skill-aware Duelist preview

## Start here (Windows)
Extract the entire ZIP to a writable directory and run **Launch.cmd**, not the HTML file. On first run it retrieves GGG's 1.0.0 tree, validates the JSON, creates a versioned cache under `data`, and opens an embedded-data `Workspace.html` in your browser. Subsequent runs use the checked cache offline. Windows PowerShell and optional built-in curl are used; no installation or admin rights required.

**New retrieval paths:** raw GitHub pinned by immutable commit, release tag raw, GitHub Contents API raw media type, then the official repository ZIP from codeload / GitHub. If those fail, the launcher attempts the exact pinned ZIP in the default browser and checks for that specific archive filename in Downloads or the app directory. If the browser prompts you to download it, accept the prompt. It extracts only `data.json`, validates it, and opens the workspace automatically. No manual JSON import in this workflow.

**If something fails:** read `setup.log` and run **Repair.cmd** to retry. If your browser saves the official ZIP somewhere other than the standard Downloads folder, place `poe2-skilltree-export-73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18.zip` beside Launch.cmd, then run Repair.cmd. The launcher never substitutes synthetic or older data. If the app says the local data was rejected, the exact schema error appears in the left status panel. `Build Assist.html` is a fallback that attempts browser fetch or cache; it is not prebundled with official JSON.

## Changes in 0.9
- Select one of nine modeled hit components (including a custom melee hit) and optionally a secondary component. For example, choose **Perforate · drill**, then **Charged Slash · base slash** with a 25% secondary time share as a starting experiment, not an in-game verified rotation. A zero secondary share preserves the previous single-stream behavior. Each stream has independent effective hit damage, rate, bleed chance and mana per hit. Hit chance, crit, conversion from non-skill sources and defensive assumptions are shared. Export format v4 retains these settings; v2/v3 imports fall back to the original custom hit assumptions.
- Enter damage per individual hit after skill effectiveness and dual-wield hit penalties, but before conversion and passive modifiers. Enter hit opportunities per second before accuracy, including actual separate-hand hits. No skill level, sword-roll, support-gem, stance or trigger simulator is included. The presets only encode verified component-specific rules; their sample numeric damage/rate inputs are not gem-derived. Do not enter already-converted damage as pre-conversion physical damage. For channelled skills convert actual mana/sec to effective mana per modeled hit.
- Charged Slash base slash uses 75% skill conversion and a 4.25× chance-to-shock multiplier; the readied spin has no shock application. Its projectiles are excluded. Perforate drill guarantees bleeding and uses 5× bleed magnitude; the blood wave, Bloodied Blade gore and blood-enhanced Cyclone wave guarantee bleed. Input the effective qualifying hit rate yourself. The rotation model partitions combat time, rather than modeling simultaneous triggers or skill sequences. Skill conversion is applied before external conversion.
- Combine arrival rates for shock uptime, share a mana budget, and estimate the strongest active bleed from both streams using magnitude tiers. Simultaneous bleeds are never added as if they stack. Strike-specific modifiers only apply to modeled strike components. These are simplified Poisson/steady-state scenario estimates, not game-exact DPS.
- The solver now tests bounded connected branch replacements of two or three points after single-node swaps. It retains only legal, positive-score improvements, honoring locks and exclusions. It may still miss stronger paths; no global optimum is claimed. Ascendancy search keeps the best supported allocation even when spending further points would lower the modeled score.
- The solver can now evaluate **Crimson Assault** only if the imported keystone name and all three supported stat lines match (aggravated bleed, one-second base duration, 50% more bleed magnitude). Other complex keystones remain excluded. This is based on the referenced 1.0 tooltip, not independently verified against the unavailable full JSON.
- The Ascend tab lists unmodeled nodes for inspection and provides class-specific planning notes. Full choice branches, weapon masteries, companion/banner/warband skills, extra weapon sets and point grants are still excluded. This is not a complete ascendancy simulator and automatic comparisons rank modeled subsets only.

### v0.9 mechanical references (checked 14 December 2026)
- https://poe2db.tw/us/Charged_Slash
- https://poe2db.tw/us/Bloodied_Blade
- https://poe2db.tw/us/Perforate
- https://poe2db.tw/us/Cyclone
- https://poe2db.tw/us/Bleeding
- https://poe2db.tw/us/Shock
- https://poe2db.tw/us/Damage_conversion
- https://poe2forge.com/guides/path-of-exile-2-duelist-ascendancies/ (ascendancy planning context)

**Validation boundary:** the official data download again failed at DNS resolution in this environment. First-run Windows retrieval and offline cache workflow are unchanged from v0.8. The 34 engine tests and browser checks use explicitly synthetic fixtures. The actual game tree, full real-game ascendancy mechanics, and Windows retrieval are not validated. Prior release notes below are historical and superseded where v0.9 changes the model.

## Changes in 0.8
- Select None, Knight, Master at Arms, or Auto compare both. Enter your earned ascendancy points (0–8, default 0); these are independent from the ordinary budget. The Ascend tab shows the selected allocation, ordered route, unspent points, and supported alternatives. Click View ascendancy to see the imported graph; supported nodes can be manually allocated/refunded. Export saves both pools (v3 format, v2 imports remain supported).
- Ascendancy root and edges come from the imported data. Bounded connected-set enumeration (512 retained states per depth) ranks only fully parsed unconditional stats. Multiple-choice nodes, skill grants, weapon-set changes, extra point grants, unknown mechanics and dependent paths are excluded. A partial recommendation is possible and shown explicitly. The real Master at Arms and Knight depend heavily on these unsupported effects, so Auto is a comparison of modeled subsets, NOT a reliable ranking of the real ascendancies. Do not spend points solely on this result.
- Joint search: estimate ascendancy effects with an ordinary allocation, reoptimize ordinary points using those modifiers, then reconsider ascendancy paths. Both budgets are validated separately. Build Doctor and marginal ordinary node analysis include the chosen ascendancy modifiers. This is a bounded alternating search, not a proof of global optimality.
- Ordinary search adds a budget-indexed beam (width 3; short extensions up to 6 points; best efficiency paths plus distance-diverse alternatives). It preserves competing partial routes at equal cost, evaluates complete accumulated modifiers and shared travel, and retains the better of the beam and original multi-start candidate before legal single-point refinement. Refund refinement now reorders alternate connected routes instead of rejecting solely on the old allocation order. Original static heuristic remains a comparison/fallback. No arbitrary DPS credit for unmodeled effects.
- Parse combined unconditional armour/evasion increases. No new full damage engine or PoB integration. UI retains selected-only major halos and separate ordinary/ascendancy counts.
- Reuse a successfully downloaded v0.7 `data` folder. Official data retrieval remains blocked in this environment; all tests use synthetic graphs. See VALIDATION.txt.

## Changes in 0.7
- Only allocated major passives have category-colored halos; unallocated major passives keep icons but no halo. Minor nodes are filled by category, selected paths glow gold, and inactive connections are subdued and unlit. Hover previews use a dashed core instead of a halo.
- New Doctor tab: analyze an existing allocation, rank reachable paths by marginal modeled score per point, evaluate paths to nearby notables and bounded same-group extensions, and list lowest-score legal refunds. Positive same-budget respecs can be applied with undo support. The search tests legal single-point swaps and a bounded subset of two- and three-point refund/extension combinations. Results are not a global optimum. Unknown modifier effects may change conclusions.
- Analysis runs in a cancellable worker and caches the last result against the exact build, constraints and assumptions. Changed settings invalidate results. Affordable recommended paths can be applied directly.
- Rendering coalesces redraws to animation frames and caches the current view's node list, with existing viewport clipping. Full-tree performance remains unmeasured.
- Reuse the prior version's `data` folder if available. No changes to the underlying damage formula or official JSON acquisition; real game data is still not bundled or validated in this environment.

## Changes in 0.6
- Layered illumination on every tree connection, with a subdued inactive route and brighter gold selected routes. Planned routes retain a dashed core; selected and previewed edges are drawn above inactive edges.
- Filled category-colored minor nodes, brighter allocated nodes and a gold allocation border. Existing major node icon and glow categories are preserved.
- Path glow control (Normal, Bright, Off), remembered in local browser storage when available. Off removes edge halos only; core routes and node glows remain.
- Dark graphite, antique brass, serif section headings, compact Segoe UI controls, lightly beveled buttons and refined numerical hierarchy. Uses system fonts only.
- Rendering and styling changes only; optimizer and Windows JSON acquisition are unchanged. No official JSON is bundled.

## Changes in 0.5
- Compact, understated desktop-planner interface; flatter panels, restrained brass accents and more canvas space.
- Original vector symbols and category-colored glows on notable and keystone nodes; gold routes and selected rings remain distinct. The visual categories are inferred from modifier text only, not official icon artwork or optimization rules. Multi-mechanic nodes receive a primary visual category.
- Click the category legend to dim unrelated nodes; click again to reset. Selected nodes remain visible.
- Hover a reachable node to preview its connecting path and point cost. Inspect mode lets you examine nodes without spending points.
- Undo/redo up to 60 tree edits, including allocation changes, lock/exclusion changes and optimizer results. Ctrl+Z / Ctrl+Shift+Z or Ctrl+Y. Budget changes and imported builds reset the edit history. Character assumptions are not part of edit history.
- If v0.4 already downloaded the official data, copy its entire `data` folder into the extracted v0.5 folder before running Launch.cmd to reuse the verified cache.
- No changes to the v0.4 numerical optimizer or acquisition paths. Official data is still not bundled; the live tree and Windows launcher remain unverified in this environment.

## Changes in 0.4
- Five programmatic download URLs plus browser archive recovery; HTTP client fallback (PowerShell and curl); structural validation; pinned release commit and SHA256 cache integrity; repair mode and setup log. The checksum checks local cache integrity, not an independently published checksum.
- Class-specific stat overrides when provided by the export; support for 1.0 per-node curved edge metadata and older global edge metadata. Ordinary allocations remain separate from read-only ascendancies, keystones and unsupported special nodes.
- Critical hits now contribute to shock probability and the expected strongest representative bleeding hit. Shock effect capped at 100%; elemental damage applies to the lightning component in the supported two-damage-type model.
- Up to three legal one-point branch refinements after the original multi-start marginal path search. Keeps locks/exclusions and accepts only improvements under the scenario objective. Seven profiles, original heuristic benchmark and full-build score retained.
- Dark slate/gold interface refinement, improved metric cards and status messaging, focus outlines, estimate labels, preserved zoom-dependent label collision avoidance and search/inspector/route tabs.

## Use
Start with 53 ordinary passives and Bleed + shock, or select Compare archetypes. Adjust the representative aggregate dual-sword hit stats, crit, mana and enemy threshold inputs. Select any build result to inspect its route. Click nodes to allocate/refund or use the inspector to lock/exclude. Export/import refers to internal build saves, not game-native build files. The entire tree is rendered schematically using supplied node coordinates. No official sprite art is bundled.

## Accuracy and remaining limitations
This is a model preview, not a validated Path of Building replacement. The data source is the official **1.0.0 preview export** published Dec 11, 2026 at commit `73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18`. Its exact parity with the live game and subsequent hotfixes is not verified. The actual JSON could not be downloaded in the development environment (DNS / web retrieval restrictions); therefore the package does not contain game data, the Windows network bootstrap cannot be live-tested here, and no actual in-game allocation has been validated. If all routes are blocked on the user's PC, a working connection or official archive is still needed. Structural checks reject incomplete files but do not authenticate a manually supplied archive.

The scenario math uses the 1.0 patch notes' 30% base bleed magnitude and 8-second monster duration, and the earlier documented 20% base shock effect and threshold-relative chance. It estimates average uptime over 3-second clear and 30-second boss scenarios from representative normal/critical hits. Shock and bleed uptime are approximations, not a tick-by-tick combat simulation. It does not account for actual weapon roll distributions, all attack timing, bleed burst or rupture, skill/support-specific interactions, exact enemy mitigation, recovery, attributes/requirements, ailments other than bleed and shock, or complex conditional effects. Generic attribute selection, jewels, keystones and weapon-set mechanics are not optimized. Ascendancy optimization is limited to the supported unconditional subset described above. Class-specific replacement handling is based on the published schema, not validated against actual nodes. Unknown modifiers have zero modeled benefit and may materially affect rankings. No exact DPS or global optimality claim; compare only within the disclosed model.

## Sources
- Official release: https://github.com/grindinggear/poe2-skilltree-export/releases/tag/1.0.0
- Pinned commit: https://github.com/grindinggear/poe2-skilltree-export/commit/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18
- Official JSON: https://github.com/grindinggear/poe2-skilltree-export/blob/1.0.0/data.json
- Patch notes: https://pathofexile2.com/community/post/683/comment/1831
- Mechanics references: https://www.poe2wiki.net/wiki/Shock and https://www.poe2wiki.net/wiki/Bleeding (older wiki values for bleed are superseded by official patch notes)
- Ascendancy mechanic reference (choice and weapon-set limitations): https://www.poe2forge.com/guides/path-of-exile-2-duelist-ascendancies/
- Schema reference: https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/dev/src/Export/Scripts/passivetree_ggg.lua

Game data and assets belong to Grinding Gear Games. No third-party planner code or art is redistributed. Path of Building's calculation engine is not integrated.

## Source and tests
`engine.js`: graph normalization, stat parsing, scenario calculator and optimizer. `legacy.js`: original prototype heuristic. `ui.html`: source template. `Build Assist.html`: generated standalone application. `test.js`: synthetic tests; optional Node runtime for development only. `Start-BuildAssist.ps1`: Windows bootstrap; `Launch.cmd` and `Repair.cmd`: entry points. See VALIDATION.txt.

## v1.3.0 — Equipment and Support Workshop

This release retains the 1.2.1 stable GitHub updater and its exact allowlisted package structure. New settings are stored in the existing exported build baseline; old builds use defaults. Existing game data and saved JSON files are not touched by the updater.

- **Sword workshop:** optional local weapon physical/lightning ranges and APS for each hand; skill component coefficient, cadence and hits/use must be supplied. Compare a candidate against each hand on the same allocated tree. The estimate uses an averaged hit and harmonic average APS; unequal weapon bleed distributions, individual weapon crit, other elements, global affixes and exact per-skill hand behavior are not modeled. Boss cycle uses only one averaged hit/action. Existing manual input remains available.
- **Support workshop:** six modeled supports, max three per skill, no duplicate families. Availability pool is user-selected; ranking compares primary and secondary combinations using the same reference and current passive allocation. Apply a result and reoptimize. Raw hit and cost inputs must exclude modeled supports. Some components are intentionally excluded; inventory counts, attribute requirements, auxiliary skill supports, and unsupported trigger/utility effects are not calculated. Rapid Attacks II is additive attack speed; Deep Cuts hit-only penalty does not reduce bleed magnitude. Brutality II and Lightning Attunement approximate gained damage from the original pre-conversion physical+lightning pool (nonrecursive); this is not a full game conversion solver.
- **Spirit planner:** four known 30-Spirit reservations. Herald of Blood and Attrition are modeled directly (manual level and average presence). Wind Dancer requires measured effective evade chance gain, and Herald of Thunder requires estimated clear-only DPS; without those estimates they are excluded from numeric ranking. Other reservations are manually counted. No cull, explosions, trigger chains or dynamic stage simulation. Do not double-count Herald magnitude via manual and planner modes.
- **Synergy overlay:** evaluates at most 120 nearby legal paths of up to 3 points, with outlines normalized to best tested gain/point. This is not an exhaustive tree heatmap; no unallocated-node glow. Invalidate on build or settings change.

### v1.3.0 validation
71 automated engine tests passed (58 existing + 13 new) using synthetic fixtures; browser DOM interaction checks at 1920x1080 and 2560x1440 passed, including 1,369 support combinations, Spirit selection, both weapon replacements, 53-point optimization, overlay and build export/import. File URL browsing is restricted here; tested the same embedded HTML using a browser test page. No actual official tree or Windows PowerShell execution verified here. The v1.2.1 installed updater's check was confirmed by the user; first full installation/rollback remains to be tested on Windows. Use a trusted release and backup before upgrading.

## v1.4.0 — Obsidian & Brass

Visual-only update: bordered gunmetal/brass buttons, restrained beveled controls, slate panels, subtle textured tree background, metallic notable and keystone rims, and modern UI typography with a classical display accent. Fonts use locally installed Inter / Segoe UI, Marcellus / Palatino / Georgia, and JetBrains Mono / Consolas fallbacks; no font binaries or remote font dependencies are distributed. Passive icons remain custom symbols.

New trees open centered on the Duelist start. The camera is saved per imported tree geometry in browser localStorage (if permitted) and restored on subsequent launches. Reset view focuses on the current class or ascendancy; Fit build and Full tree remain independent. The minimap shows the current viewport and allocated nodes, and supports click/drag navigation. Setup and Analysis toggle their respective sidebars; drag the left or right edge of the tree workspace to resize. Expand opens fullscreen when supported. Map toggles the minimap. Zoom is cursor-anchored with smaller button increments. Allocated notable/keystone halos and allocated path illumination remain; unallocated nodes do not glow.

Update via the existing GitHub release checker. Close open Build Assist windows first. The ZIP contains the same 19 allowed root application files as v1.3.0, with no game data or generated workspace. Engine, regression tests and updater are byte-identical to v1.3.0. No gameplay data or patch calculations changed. Camera persistence depends on browser storage and stable Workspace.html location; exported build files remain the reliable build backup.


## v1.5.0 — Blackforge

Optimization-first update. Search depth 0/1/2 selects Quick/Standard/Deep. The model checks competing routes and shared investments, and may replace larger branches. Defense Rating Model allows explicit character ratings and existing increases or estimates ratings from the legacy percentages. Enter statistics **before** the proposed tree, not after allocation. Armor reduction uses a disclosed hit-size approximation; evasion and deflection depend on representative enemy accuracy. Damage-over-time survival, block and complex recovery are not represented. Elemental incoming damage is distributed equally among fire/cold/lightning. Attribute Requirements lets you enter highest gear/gem requirements and starting attributes; suggested +5 choices cover deficits individually. Recognized modifiers are not evidence of exact in-game DPS. Unsupported effects receive no numerical credit, and incomplete requirements are reported. Advanced searches can be slower on the actual tree. Fixed Karui mode still represents the existing selected bonus rather than its actual ascendancy path.

Black canvas and original cached shaded medallion illustrations. No external font/art downloads. First launch of this version uses a new camera storage key: centered on Duelist with 50% of the reduced maximum zoom (scale 1.5, max 3). Subsequent launches restore the saved camera if browser storage is available. Reset View returns to the initial position; Fit Build and Full Tree are unchanged. Existing launcher, updater, game-data cache and build export format remain supported. Back up important build exports before updating.

Validated against the official pinned 1.0.0 export as well as synthetic fixtures; exact live 1.0.0c topology and in-game calculation parity remain outstanding. See VALIDATION.txt and PATCH-REVIEW.md.


## v1.5.1 — updater hotfix
Checksum downloads are read explicitly as text regardless of response MIME type. All hash verification remains mandatory. No optimizer changes.
