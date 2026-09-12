// AUTO-ORGANIZED by tools/split-i18n.mjs — edit freely, re-run to regroup.
import type { Lang } from "../i18n";

export const misc: Record<string, Record<Lang, string>> = {
  "createPack.domain": { ru: "Имя домена (namespace)", en: "Domain Name (namespace)" },
  "createPack.domainHint": { ru: "Только строчные латинские буквы и цифры (1-32)", en: "Lowercase letters and digits only (1-32)" },
  "createPack.exists": { ru: "Квестпак с таким именем уже существует", en: "Quest pack with this name already exists" },
  "createPack.invalidDomain": { ru: "Домен: 1-32 символа, только строчные латинские буквы и цифры", en: "Domain: 1-32 chars, lowercase letters and digits only" },
  "createPack.invalidName": { ru: "Имя содержит запрещённые символы: \\ / : * ? \" < > |", en: "Name contains forbidden characters: \\ / : * ? \" < > |" },
  "createPack.name": { ru: "Имя квестпака", en: "Quest Pack Name" },
  "createPack.nameHint": { ru: "Имя папки (1-64 символа)", en: "Folder name (1-64 chars)" },
  "createPack.title": { ru: "Создать квестпак", en: "Create Quest Pack" },
};
