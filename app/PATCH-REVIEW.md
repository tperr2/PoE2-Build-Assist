# Game patch review — 14 December 2026

Reviewed 1.0.0b restartless and earlier Hotfix 9. The official post requires JavaScript in this environment; its contents were cross-checked through two mirrors. Latest GGG tree release remains 1.0.0 (December 11, 2026, 73854d1). Do not label the older tree as a new export.

| Patch item | Impact on Build Assist |
|---|---|
| Ready Stance benefits now reliably survive immediate Parry | Relevant to Duelist rotations. No automatic stance timing simulation; use manual uptime and effective hit rates. No numerical coefficient changed. |
| Cadigan's Forge ascendancy skill Ward corrected | Ward is not calculated. No fabricated defense gain. |
| Festering Wounds duration increased to 8 seconds from 4 | Poison/Impale interaction; outside supported dual-sword bleed/shock model. |
| Forge Hammer fissure aftershock damage corrected | Mace mechanic outside scope. |
| Returning projectile copies and Fragmentation Rounds freeze fix | Outside modeled melee hit streams. |
| Break Posture deletion fixed; sword loot availability in trials fixed | No supported passive or damage coefficient change. |
| Earlier Hotfix 4: Manifold Master can be unallocated | Gameplay fix; extra sets, free masteries and point conversion remain unsupported. |

No explicit changes to the supported bleed/shock numerical coefficients or ordinary passive nodes were identified in these notes. This does not establish absence of undocumented changes or guarantee tooltips are current. Update skill/weapon data and revalidate when a new export is published.

Sources:
- Official 1.0.0b post: https://pathofexile2.com/community/post/8442
- Official Hotfix 9: https://pathofexile2.com/community/post/7232
- Patch mirrors: https://vaal.tools/patch-notes/1.0.0b/ ; https://poecaddy.com/patch-notes/1-0-0b ; https://vaal.tools/patch-notes/
- Official release tags: https://github.com/grindinggear/poe2-skilltree-export/releases
- Ally passive wording: https://pathofexile2.th.gl/db/passives/passive_small_attack_damage_with_ally

# December 16, 2026 follow-up — v1.1

Reviewed the launch hotfix tracker through 1.0.0b Hotfix 3, as available on December 16. Hotfix 1 includes Conduit of the Stormy Seas crash repair, Hotfix 2 includes weapon-set III allocation fixes, and Hotfix 3 addresses Burning Monolith completion. None explicitly changes the supported ordinary tree or bleed/shock constants. Weapon sets and Conduit are still outside the model. Official export release remains 1.0.0 (Dec 11, commit 73854d1); keep pinned data, no fabricated update. Path of Building 0.26.0 (Dec 14) has improved 1.0 and Master at Arms support; no PoB code reused in v1.1.

Model references (reviewed Dec 16):
- https://poe2.mgame.gg/guides/hotfix-list
- https://github.com/grindinggear/poe2-skilltree-export/releases
- https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/dev/changelog.txt
- https://poe2db.tw/us/Master_at_Arms (Karui)
- https://poe2db.tw/us/Bleeding (base magnitude, duration and passive wording)
- https://poe2db.tw/us/Herald_of_Blood (magnitude)
- https://poe2db.tw/us/Weaknesses (visible Open Weakness damage multiplier)
- https://poe2db.tw/us/Skewer (dual-wield hits)
- https://poe2db.tw/us/Sword_Slash (strike / blood wave)
- https://poe2db.tw/us/Sand_Scour (skill tags)
- https://poe2db.tw/us/Rending_Dash (Blood Loss payoff, not modeled)

# December 16, 2026 — 1.0.0c follow-up
Reviewed official patch post and mirror. Greatsword wheel skip bug corrected in live game; exact changed edges not published in notes. Pinned official export remains 1.0.0, 73854d1. Implemented conservative exact-name/group exclusion, not an edge repair. Ready Stance wording clarified, not a numerical buff; optional boss cycle uses manual stance overhead and does not model Blood/Sand generation. Lessons in War melee tag correction and Sand of the Dunes support fix are recorded but the granted skills are not scored. Close Combat correction requires a future support model. Skewer target dash fix is not a damage coefficient change. No Karui or generic bleed/shock change listed. Announced Cyclone changes are not applied.

Sources reviewed:
- https://pathofexile2.com/es/community/post/12865
- https://poecaddy.com/patch-notes/1-0-0c
- https://github.com/grindinggear/poe2-skilltree-export/releases
- https://poe2db.tw/us/Rending_Dash
- https://poe2db.tw/us/Haemorrhage
- https://poe2db.tw/us/Ruptured_Bleeding
- https://poe2db.tw/us/Blood_Loss
- https://poe2db.tw/us/Blood_of_the_Arena
- https://poe2db.tw/us/Ready_Stance

# v1.3.0 — December 16, 2026
Reviewed the official 1.0.0c notes (https://pathofexile2.com/en/community/post/12865). Existing topology exclusion and 1.0.0 tree pin retained; no guessed edges or future Cyclone changes. Official JSON retrieval still fails in this environment. New limited gem rules reviewed against the 1.0 records below; some older wiki records still show obsolete values.
- https://poe2db.tw/us/Rapid_Attacks_II — 20% increased attack speed in 1.0, not old 25%.
- https://poe2db.tw/us/Brutality_II — 30% gained as extra physical, 50% less elemental; 120% cost (https://metabot.gg/en/path-of-exile-2/support-gems/brutality-ii).
- https://pathofmuffins.com/gems/deep-cuts-i — 75% more bleed magnitude, 25% less hit damage; https://metabot.gg/en/path-of-exile-2/support-gems/deep-cuts-ii — 100% more magnitude, 30% less hit damage. Both 100% cost per the 1.0 MetaBot records.
- https://pathofmuffins.com/gems/lightning-attunement — 25% gain as extra lightning, less cold/fire (not modeled); https://metabot.gg/en/path-of-exile-2/support-gems/lightning-attunement — 100% cost.
- https://www.poe2wiki.net/wiki/Bleed_I — 50% bleed chance, 120% cost; older record cross-check required when patch changes.
- https://poe2db.tw/us/Herald_of_Blood ; https://poe2db.tw/us/Attrition ; https://poe2db.tw/us/Wind_Dancer ; https://poe2db.tw/us/Herald_of_Thunder — all reserve 30 Spirit; manual effective assumptions for unmodeled effects.


# v1.5.0 — December 17, 2026
Official 1.0.0 passive export fetched and parsed directly from pinned commit 73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18; blob 6f16e7be770d4de3afacd0962a3177099e817019. The 1.0.0c hotfix review (through Hotfix 3, December 17) identifies no new published tree export. Keep Greatsword compatibility exclusions; do not invent live edges. Defensive rating estimates informed by Path of Building PoE2 CalcDefence.lua (monster hit and deflection curves); armour uses a disclosed approximate 10x incoming-hit coefficient, not verified exact live parity. No announced future Cyclone adjustment applied.
- https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json
- https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/dev/src/Modules/CalcDefence.lua
- https://maxdps.com/poe2/patch-notes/1-0-0c-hotfix-3
