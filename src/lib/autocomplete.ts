import { api } from "./fileService";

/**
 * EntityRegistry — collects all entity IDs/codes from the active quest pack
 * for cross-reference autocomplete.
 */
export class EntityRegistry {
  questIds: string[] = [];
  bossCodes: string[] = [];
  npcCodes: string[] = [];
  itemCodes: string[] = [];

  private _modPath = "";

  /** Refresh all entity lists from the active mod path */
  async refresh(modPath: string): Promise<void> {
    if (!modPath) return;
    this._modPath = modPath;

    const [quests, bosses, npcs, items] = await Promise.all([
      api.loadQuests(modPath).catch(() => []),
      api.loadBosses(modPath).catch(() => []),
      api.loadNpcs(modPath).catch(() => []),
      api.loadItems(modPath).catch(() => []),
    ]);

    this.questIds = quests
      .map((q) => q.data?.id)
      .filter((id): id is string => typeof id === "string" && id.length > 0);

    this.bossCodes = bosses
      .map((b) => b.data?.code)
      .filter((code): code is string => typeof code === "string" && code.length > 0);

    this.npcCodes = npcs
      .map((n) => n.code)
      .filter((code): code is string => typeof code === "string" && code.length > 0);

    this.itemCodes = items
      .map((i) => i.item?.itemCode)
      .filter((code): code is string => typeof code === "string" && code.length > 0);

    // Deduplicate
    this.questIds = [...new Set(this.questIds)];
    this.bossCodes = [...new Set(this.bossCodes)];
    this.npcCodes = [...new Set(this.npcCodes)];
    this.itemCodes = [...new Set(this.itemCodes)];
  }

  /** Filter a list by substring match (case-insensitive), limited to `limit` results */
  filter(list: string[], query: string, limit = 50): string[] {
    if (!query) return list.slice(0, limit);
    const q = query.toLowerCase();
    return list.filter((item) => item.toLowerCase().includes(q)).slice(0, limit);
  }

  /** Get the current mod path this registry was loaded from */
  get modPath(): string {
    return this._modPath;
  }
}
