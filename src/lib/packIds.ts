// Ids that exist in the opened pack, for pickers: quests, entities, items, shops, achievements, runes and so on.
// Loaded once per pack and shared by every picker; refreshed when older than a few seconds (editors save files).
import { api } from "./fileService";

export interface PackIds {
  quests: string[];
  /** Entity codes: boss entities, NPCs, entities/ assets. */
  entities: string[];
  /** Item and block codes: pack assets + item configs. */
  items: string[];
  /** Action item ids (itemconfig). */
  actionItems: string[];
  shops: string[];
  privateShops: string[];
  achievements: string[];
  achievementEvents: string[];
  runes: string[];
  quizzes: string[];
  encounters: string[];
  /** Reputation npc / faction ids. */
  reputation: string[];
  currencies: string[];
  musicKeys: string[];
  /** Merged localization, locale → key → text (what LangKeySelect takes). */
  localization: Record<string, Record<string, string>>;
}

const EMPTY: PackIds = {
  quests: [], entities: [], items: [], actionItems: [], shops: [], privateShops: [], achievements: [],
  achievementEvents: [], runes: [], quizzes: [], encounters: [], reputation: [], currencies: [], musicKeys: [],
  localization: {},
};

const MAX_AGE_MS = 5000;
const cache = new Map<string, { at: number; ids: Promise<PackIds> }>();

const str = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const uniq = (list: unknown[]) => [...new Set(list.filter(str))].sort();
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);

/** Pack ids of `modPath` (cached; a failed loader just leaves its list empty). */
export function loadPackIds(modPath: string, force = false): Promise<PackIds> {
  if (!modPath) return Promise.resolve(EMPTY);
  const hit = cache.get(modPath);
  if (hit && !force && Date.now() - hit.at < MAX_AGE_MS) return hit.ids;
  const ids = collect(modPath);
  cache.set(modPath, { at: Date.now(), ids });
  return ids;
}

/** Drop the cache (after creating or renaming something) so the next picker sees it. */
export function invalidatePackIds(modPath?: string) {
  if (modPath) cache.delete(modPath); else cache.clear();
}

async function collect(modPath: string): Promise<PackIds> {
  const none = <T>(v: T) => () => v;
  const [quests, bosses, npcs, items, assets, shops, privateShops, achievements, runes, misc, encounters, reputation, loc] = await Promise.all([
    api.loadQuests(modPath).catch(none([] as any[])),
    api.loadBosses(modPath).catch(none([] as any[])),
    api.loadNpcs(modPath).catch(none([] as any[])),
    api.loadItems(modPath).catch(none([] as any[])),
    api.listAssetCodes(modPath).catch(none([] as string[])),
    api.loadShops(modPath).catch(none([] as any[])),
    api.loadPrivateShops(modPath).catch(none([] as any[])),
    api.loadAchievements(modPath).catch(none([] as any[])),
    api.loadRunes(modPath).catch(none([] as any[])),
    api.loadMiscConfigs(modPath).catch(none(null)),
    api.loadEncounters(modPath).catch(none([] as any[])),
    api.loadReputation(modPath).catch(none(null)),
    api.loadLocalization(modPath).catch(none([] as any[])),
  ]);

  const packDomains = new Set(quests.map((q) => String(q.data?.id ?? "").split(":")[0]).filter(Boolean));
  const npcCodes = npcs.map((n: any) => n.data?.code ?? n.code).filter(str);
  const shopList = shops.flatMap((f: any) => arr(f.data?.shops));
  const achList = achievements.flatMap((f: any) => arr(f.data?.achievements));
  const repData = reputation?.[1];

  const localization: Record<string, Record<string, string>> = {};
  for (const f of loc) {
    const target = (localization[f.locale] ??= {});
    if (f.data && typeof f.data === "object") for (const [k, v] of Object.entries(f.data)) target[k] = String(v);
  }

  return {
    quests: uniq(quests.map((q) => q.data?.id)),
    entities: uniq([
      ...bosses.map((b: any) => b.data?.entityCode ?? b.data?.code),
      ...npcCodes,
      ...npcCodes.filter((c: string) => !c.includes(":")).flatMap((c: string) => [...packDomains].map((d) => `${d}:${c}`)),
      ...assets,
    ]),
    items: uniq([...assets, ...items.map((i: any) => i.item?.itemCode)]),
    actionItems: uniq(items.map((i: any) => i.item?.id)),
    shops: uniq(shopList.map((s: any) => s?.shopId)),
    privateShops: uniq(privateShops.map((f: any) => f.data?.id)),
    achievements: uniq(achList.map((a: any) => a?.id)),
    achievementEvents: uniq(achList.flatMap((a: any) => [a?.triggerEvent, ...arr(a?.conditions).map((c: any) => c?.triggerEvent)])),
    runes: uniq(runes.flatMap((f: any) => arr(f.data?.runes).map((r: any) => r?.id))),
    quizzes: uniq((misc?.quizzes ?? []).map(([, d]: [string, any]) => d?.id)),
    encounters: uniq(encounters.map((e: any) => e.data?.encounterId)),
    reputation: uniq([...Object.keys(repData?.npcs ?? {}), ...Object.keys(repData?.factions ?? {})]),
    currencies: uniq([...shopList.map((s: any) => s?.currency), ...shopList.flatMap((s: any) => Object.keys(s?.runeCurrencies ?? {}))]),
    musicKeys: uniq(encounters.map((e: any) => e.data?.ambientMusicKey)),
    localization,
  };
}
