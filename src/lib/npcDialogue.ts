export interface DialogueText {
  value: string;
  jumpTo?: string;
  trigger?: string;
}

export interface DialogueComponent {
  code: string;
  owner: string;
  type: string;
  text?: DialogueText[];
  jumpTo?: string;
  thenJumpTo?: string;
  elseJumpTo?: string;
  trigger?: string;
}

export interface DialogueEntry {
  path: string;
  asset_code: string;
  domain: string;
  data: { components: DialogueComponent[] };
}

export function resolveNpcDialogue(
  dialogues: DialogueEntry[],
  domain: string,
  entity: {
    code: string;
    server?: { behaviors?: { code: string; dialogue?: unknown }[] };
    client?: { behaviors?: { code: string; dialogue?: unknown }[] };
  },
): DialogueEntry | undefined {
  const [codeDomain, localCode] = entity.code.includes(":") ? entity.code.split(":", 2) : [domain, entity.code];
  const conversable = entity.server?.behaviors?.find(b => b.code === "conversable")
    ?? entity.client?.behaviors?.find(b => b.code === "conversable");
  const reference = conversable ? conversable.dialogue : `config/dialogue/${localCode}`;
  if (typeof reference !== "string" || !reference.trim()) return undefined;

  const normalized = reference.trim().replaceAll("\\", "/").replace(/\.json$/i, "").toLowerCase();
  const assetCode = normalized.includes(":") ? normalized : `${codeDomain}:${normalized}`;
  return dialogues.find(dialogue => dialogue.asset_code.toLowerCase() === assetCode);
}

export function dialogueText(
  value: string,
  domain: string,
  lang: string,
  localization: Record<string, Record<string, string>>,
): string {
  const key = value.includes(":") ? value : `${domain}:${value}`;
  for (const locale of new Set([lang, "en", "ru"])) {
    const translated = localization[locale]?.[key];
    if (translated) return translated;
  }
  return value;
}

export interface PreviewRow {
  component: DialogueComponent;
  depth: number;
  reference?: boolean;
}

export function dialogueTargets(component: DialogueComponent, followingCode?: string): string[] {
  const targets = component.type === "condition" ? [component.thenJumpTo, component.elseJumpTo]
    : component.owner === "player" ? (component.text ?? []).map(line => line.jumpTo)
    : [component.jumpTo ?? "next"];
  return [...new Set(targets.map(target => target === "next" && component.owner !== "player"
    ? followingCode : target).filter((target): target is string => !!target))];
}

export function buildDialoguePreview(components: DialogueComponent[]): PreviewRow[] {
  if (!components.length) return [];

  const byCode = new Map(components.map((component, index) => [component.code, index]));
  const expanded = new Set<number>();
  const pending = [{ index: 0, depth: 0 }];
  const rows: PreviewRow[] = [];

  while (pending.length > 0) {
    const { index, depth } = pending.pop()!;
    const component = components[index];
    if (expanded.has(index)) {
      rows.push({ component, depth, reference: true });
      continue;
    }
    expanded.add(index);
    rows.push({ component, depth });

    const targets = dialogueTargets(component, components[index + 1]?.code);
    for (const code of targets.reverse()) {
      const target = byCode.get(code);
      if (target !== undefined) pending.push({ index: target, depth: depth + 1 });
    }
  }
  return rows;
}
