// Config kinds without an own screen, edited by the generic schema form (ConfigSetsEditor).
// Schemas are copies of Alegacy-Quest-Framework/docs/schemas made by `npm run sync-schemas`.

import abilities from "./generated/schemas/abilities.schema.json";
import playeranimations from "./generated/schemas/playeranimations.schema.json";
import nightspawns from "./generated/schemas/nightspawns.schema.json";
import killdrops from "./generated/schemas/killdrops.schema.json";
import blockbreakspawns from "./generated/schemas/blockbreakspawns.schema.json";
import chatnotify from "./generated/schemas/chatnotify.schema.json";
import seasonalevents from "./generated/schemas/seasonalevents.schema.json";
import worldbossevents from "./generated/schemas/worldbossevents.schema.json";
import encounterbosspools from "./generated/schemas/encounterbosspools.schema.json";
import activitycollections from "./generated/schemas/activitycollections.schema.json";
import questcompletionrewards from "./generated/schemas/questcompletionrewards.schema.json";
import questMigrations from "./generated/schemas/quest-migrations.schema.json";
import guidepoints from "./generated/schemas/guidepoints.schema.json";
import customplayermodels from "./generated/schemas/customplayermodels.schema.json";
import customplayermodelsPresets from "./generated/schemas/customplayermodels-presets.schema.json";
import characterclasses from "./generated/schemas/characterclasses.schema.json";
import bossdebufficons from "./generated/schemas/bossdebufficons.schema.json";
import toolskins from "./generated/schemas/toolskins.schema.json";

export interface ConfigKind {
  /** Folder / file base name under config/. */
  name: string;
  schema: Record<string, any>;
  /** Sidebar group of the list. */
  group: "world" | "bosses" | "players" | "quests";
  /** Read by the game only from `config/<name>.json` (one file per domain), never from a folder. */
  single?: true;
}

export const CONFIG_KINDS: ConfigKind[] = [
  { name: "nightspawns", schema: nightspawns, group: "world" },
  { name: "killdrops", schema: killdrops, group: "world" },
  { name: "blockbreakspawns", schema: blockbreakspawns, group: "world" },
  { name: "seasonalevents", schema: seasonalevents, group: "world" },
  { name: "activitycollections", schema: activitycollections, group: "world" },
  { name: "chatnotify", schema: chatnotify, group: "world" },
  { name: "guidepoints", schema: guidepoints, single: true, group: "world" },
  { name: "abilities", schema: abilities, group: "bosses" },
  { name: "worldbossevents", schema: worldbossevents, group: "bosses" },
  { name: "encounterbosspools", schema: encounterbosspools, group: "bosses" },
  { name: "bossdebufficons", schema: bossdebufficons, single: true, group: "bosses" },
  { name: "playeranimations", schema: playeranimations, group: "players" },
  { name: "customplayermodels", schema: customplayermodels, group: "players" },
  { name: "customplayermodels-presets", schema: customplayermodelsPresets, group: "players" },
  { name: "characterclasses", schema: characterclasses, single: true, group: "players" },
  { name: "toolskins", schema: toolskins, group: "players" },
  { name: "questcompletionrewards", schema: questcompletionrewards, group: "quests" },
  { name: "quest-migrations", schema: questMigrations, single: true, group: "quests" },
];
