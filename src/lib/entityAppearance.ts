import { ENTITY_SHAPES } from "./types";

export const DEFAULT_ENTITY_CLASS = "EntityAgent";
export const DEFAULT_ENTITY_RENDERER = "Shape";
export const DEFAULT_NPC_SHAPE = "game:entity/humanoid/trader-female";
export const DEFAULT_NPC_TEXTURE = "game:entity/humanoid/villagerbody/skin/normal14";
export const EIDOLON_SHAPE = "game:entity/lore/eidolon/normal";

interface EntityAppearance {
  class?: string;
  client?: {
    renderer?: string;
    shape?: { base?: string };
    texture?: { base?: string };
  };
}

function currentShape(base?: string): string | undefined {
  if (typeof base !== "string") return base;
  const gameAsset = base.replace(/^survival:/, "game:");
  switch (gameAsset) {
    case "game:entity/humanoid/trader": return DEFAULT_NPC_SHAPE;
    case "game:entity/lore/eidolon/eidolon-normal": return EIDOLON_SHAPE;
    case "game:entity/lore/supermech/supermech": return "game:entity/lore/supermech/thunderlord";
    default: return Object.hasOwn(ENTITY_SHAPES, gameAsset) ? gameAsset : base;
  }
}

/** Make the editor's defaults explicit and repair known references written by older versions. */
export function normalizeEntityAppearance<T extends EntityAppearance>(entity: T): T {
  const client = entity.client;
  const entityClass = entity.class?.trim() ? entity.class : DEFAULT_ENTITY_CLASS;
  const renderer = client?.renderer?.trim() ? client.renderer : DEFAULT_ENTITY_RENDERER;
  const shape = currentShape(client?.shape?.base);
  const texture = client?.texture?.base;
  const outdatedTexture = texture && /^game:entity\/humanoid\/traderclothes\/set[1-5]$/.test(texture);

  if (entityClass === entity.class && renderer === client?.renderer && shape === client?.shape?.base && !outdatedTexture) {
    return entity;
  }

  return {
    ...entity,
    class: entityClass,
    client: {
      ...client,
      renderer,
      ...(shape !== client?.shape?.base ? { shape: { ...client?.shape, base: shape } } : {}),
      ...(outdatedTexture ? { texture: { ...client?.texture, base: DEFAULT_NPC_TEXTURE } } : {}),
    },
  };
}
