import { api } from "./fileService";
import { validateAll } from "./validation";

export async function validatePack(modPath: string) {
  const [quests, bosses, npcs, items, langFiles, encounters, readErrors, assetCodes] = await Promise.all([
    api.loadQuests(modPath),
    api.loadBosses(modPath),
    api.loadNpcs(modPath),
    api.loadItems(modPath),
    api.loadLocalization(modPath),
    api.loadEncounters(modPath),
    api.loadPackReadErrors(modPath),
    api.listAssetCodes(modPath),
  ]);
  return validateAll({
    quests, bosses, items, langFiles, encounters, readErrors, assetCodes,
    npcs: npcs.map(npc => ({ path: npc.path, data: npc.data, questGiver: npc.quest_giver })),
  });
}
