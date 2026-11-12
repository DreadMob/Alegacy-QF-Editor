# Alegacy QF Editor

Visual editor for [Alegacy Quest Framework](https://gitlab.com/DreadMob/Alegacy-Quest-Framework) quest packs
(Vintage Story). Open a pack folder and edit quests, NPCs, bosses, encounters, items, achievements, shops,
localization and the other configs without writing JSON by hand. Tauri 2 + Rust backend, Svelte 5 + Vite frontend.

**Framework compatibility:** 4.0.0-rc.22 (last synced 2026-11-12).

## What the editor knows about the framework

The ids, signatures and checks come from the framework sources, not from a hand-kept list:

| Generated file | From | Command |
|---|---|---|
| `src/lib/generated/frameworkCatalog.ts` — action / objective / tracker ids, arg names of every action (`QuestActionArgs`) and action objective, minimum action args, old action aliases, known quest JSON fields | `src/**/*.cs` | `npm run sync-framework` |
| `src/lib/generated/*Schema.d.ts` — config types; `src/lib/generated/schemas/` — schemas of the "Other configs" screen | `docs/schemas/*.schema.json` | `npm run sync-schemas` |
| `src/lib/generated/bossAbilityFields.ts` — boss behavior fields | boss ability sources | `npm run sync-abilities` |

The generators expect the framework checkout next to this repo (`../Alegacy-Quest-Framework`);
`sync-framework` also takes a path or `AQF_FRAMEWORK_DIR`. After a framework update run all three and
review the diff.

**Other configs** (sidebar → Tools) edits every config that has no screen of its own (night spawns, kill drops,
abilities, guide points, tool skins, player models, ...) with a form built from its framework schema, plus a raw
JSON view. A new config kind is a schema in the framework, a line in `tools/gen-schema-types.mjs` and one in
`src/lib/configKinds.ts`.

Pack validation (validation panel, quest header) mirrors the framework's `QuestPackValidator` for:
unknown quest fields with a "did you mean" hint (Q007), old action aliases (Q043), too few action args
(Q045) and the random-target pairs `randomkill` / `randomitem` / `takerandomitems` (Q046–Q048).
`/avq validatepack` on a server stays the final word.

## Development

```bash
npm install
npm run tauri dev      # app with hot reload
npm run build          # frontend only
npm run lint:i18n      # no inline ru/en strings
npm test               # editor logic against the framework's packs
```

Windows release build: `build-release.bat` (MSVC + Windows SDK); Linux AppImage: `build-appimage-docker.sh`.

## License

Proprietary, see [LICENSE](LICENSE).
