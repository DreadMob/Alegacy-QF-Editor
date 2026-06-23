export type Lang = "ru" | "en";

const translations: Record<string, Record<Lang, string>> = {
  // General
  "app.title": { ru: "Alegacy Quest Framework", en: "Alegacy Quest Framework" },
  "app.workspace": { ru: "Рабочая среда", en: "Workspace" },
  "app.subtitle": { ru: "Визуальный редактор конфигураций для Vintage Story.", en: "Visual config editor for Vintage Story." },
  "app.selectFolder": { ru: "Выбрать папку", en: "Select Folder" },
  "app.changeFolder": { ru: "Сменить папку", en: "Change Folder" },
  "app.noFolder": { ru: "Папка не выбрана", en: "No folder selected" },
  "app.selectQuestsFolder": { ru: "Выбери папку quests/ для начала работы", en: "Select the quests/ folder to start" },

  // Nav
  "nav.menu": { ru: "МЕНЮ", en: "MENU" },
  "nav.home": { ru: "Главная", en: "Home" },
  "nav.items": { ru: "Предметы", en: "Items" },
  "nav.bosses": { ru: "Боссы", en: "Bosses" },
  "nav.quests": { ru: "Квесты", en: "Quests" },
  "nav.bosshunt": { ru: "Босс-хант", en: "Boss Hunt" },
  "nav.quality": { ru: "Качество", en: "Quality" },
  "nav.dialogues": { ru: "Диалоги", en: "Dialogues" },
  "nav.questgivers": { ru: "Квестгиверы", en: "Quest Givers" },
  "nav.trials": { ru: "Испытания", en: "Hollow Trials" },
  "nav.reputation": { ru: "Репутация", en: "Reputation" },
  "nav.localization": { ru: "Локализация", en: "Localization" },
  "nav.achievements": { ru: "Достижения", en: "Achievements" },
  "nav.shops": { ru: "Магазины", en: "Shops" },
  "nav.worldEvents": { ru: "События мира", en: "World Events" },
  "nav.progression": { ru: "Прогрессия", en: "Progression" },
  "nav.display": { ru: "Отображение", en: "Display" },

  // Quest packs
  "packs.label": { ru: "КВЕСТПАКИ", en: "QUEST PACKS" },
  "packs.selectMod": { ru: "Выбрать мод...", en: "Select mod..." },

  // Items
  "items.title": { ru: "Предметы", en: "Items" },
  "items.total": { ru: "всего", en: "total" },
  "items.shown": { ru: "показано", en: "shown" },
  "items.search": { ru: "Поиск...", en: "Search..." },
  "items.refresh": { ru: "Обновить", en: "Refresh" },
  "items.save": { ru: "Сохранить", en: "Save" },
  "items.batch": { ru: "Массовое", en: "Batch" },
  "items.duplicate": { ru: "Дублировать", en: "Duplicate" },
  "items.delete": { ru: "Удалить", en: "Delete" },
  "items.addAttr": { ru: "Добавить атрибут", en: "Add attribute" },
  "items.dblclick": { ru: "Двойной клик по ячейке для редактирования", en: "Double-click a cell to edit" },
  "items.notFound": { ru: "Предметы не найдены", en: "No items found" },
  "items.loading": { ru: "Загрузка...", en: "Loading..." },
  "items.saved": { ru: "Сохранено", en: "Saved" },
  "items.name": { ru: "Имя", en: "Name" },
  "items.actions": { ru: "Действия", en: "Actions" },
  "items.newItem": { ru: "Новый предмет", en: "New Item" },
  "items.editMode": { ru: "Карточки", en: "Cards" },
  "items.tableMode": { ru: "Таблица", en: "Table" },

  // Bosses
  "bosses.title": { ru: "Боссы", en: "Bosses" },
  "bosses.total": { ru: "всего", en: "total" },
  "bosses.refresh": { ru: "Обновить", en: "Refresh" },
  "bosses.save": { ru: "Сохранить", en: "Save" },
  "bosses.saving": { ru: "Сохранение...", en: "Saving..." },
  "bosses.saved": { ru: "Сохранено", en: "Saved" },
  "bosses.filter": { ru: "Фильтр...", en: "Filter..." },
  "bosses.select": { ru: "Выбери босса из списка", en: "Select a boss" },
  "bosses.selectFolder": { ru: "Сначала выбери папку мода", en: "Select mod folder first" },
  "bosses.abilities": { ru: "Абилки", en: "Abilities" },
  "bosses.addAbility": { ru: "Добавить", en: "Add" },
  "bosses.addStage": { ru: "Добавить стадию", en: "Add Stage" },
  "bosses.stage": { ru: "Стадия", en: "Stage" },
  "bosses.phases": { ru: "Фазы по HP", en: "HP Phases" },
  "bosses.notFound": { ru: "Боссы не найдены в entities/boss/", en: "No bosses found in entities/boss/" },
  "bosses.loading": { ru: "Загрузка...", en: "Loading..." },
  "bosses.noStages": { ru: "без стадий", en: "no stages" },
  "bosses.stages": { ru: "стадий", en: "stages" },
  "bosses.deleteAbility": { ru: "Удалить эту абилку?", en: "Delete this ability?" },
  "bosses.abilityCode": { ru: "Код абилки:", en: "Ability code:" },

  // Quests
  "quests.title": { ru: "Квесты", en: "Quests" },
  "quests.total": { ru: "всего", en: "total" },
  "quests.refresh": { ru: "Обновить", en: "Refresh" },
  "quests.save": { ru: "Сохранить", en: "Save" },
  "quests.saving": { ru: "Сохранение...", en: "Saving..." },
  "quests.saved": { ru: "Сохранено", en: "Saved" },
  "quests.select": { ru: "Выбери квест из списка", en: "Select a quest" },
  "quests.selectFolder": { ru: "Сначала выбери папку мода", en: "Select mod folder first" },
  "quests.killObj": { ru: "Цели убийства", en: "Kill Objectives" },
  "quests.gatherObj": { ru: "Цели сбора", en: "Gather Objectives" },
  "quests.actionObj": { ru: "Цели-действия", en: "Action Objectives" },
  "quests.itemRewards": { ru: "Награды предметами", en: "Item Rewards" },
  "quests.randomRewards": { ru: "Случайные награды", en: "Random Rewards" },
  "quests.actionRewards": { ru: "Награды (действия)", en: "Action Rewards" },
  "quests.onAccepted": { ru: "При принятии", en: "On Accepted" },
  "quests.onStageComplete": { ru: "При завершении стадии", en: "On Stage Complete" },
  "quests.objectives": { ru: "Цели", en: "Objectives" },
  "quests.rewards": { ru: "Награды", en: "Rewards" },
  "quests.stage": { ru: "Стадия", en: "Stage" },
  "quests.noData": { ru: "Нет данных", en: "No data" },
  "quests.cooldown": { ru: "Кулдаун", en: "Cooldown" },
  "quests.perPlayer": { ru: "На игрока", en: "Per player" },
  "quests.random": { ru: "случайных", en: "random" },
  "quests.pick": { ru: "выбрать", en: "pick" },
  "quests.add": { ru: "Добавить", en: "Add" },
  "quests.notFound": { ru: "Квесты не найдены", en: "No quests found" },
  "quests.loading": { ru: "Загрузка...", en: "Loading..." },
  "quests.newQuest": { ru: "Новый квест", en: "New Quest" },
  "quests.deleteQuest": { ru: "Удалить квест?", en: "Delete quest?" },
  "quests.stages": { ru: "Стадии", en: "Stages" },
  "quests.addStage": { ru: "Добавить стадию", en: "Add Stage" },
  "quests.selectObjective": { ru: "Выбери тип objective", en: "Select objective type" },
  "quests.selectAction": { ru: "Выбери действие", en: "Select action" },

  // Common
  "common.filter": { ru: "Фильтр...", en: "Filter..." },
  "common.search": { ru: "Поиск...", en: "Search..." },
  "common.delete": { ru: "Удалить", en: "Delete" },
  "common.add": { ru: "Добавить", en: "Add" },
  "common.cancel": { ru: "Отмена", en: "Cancel" },
  "common.confirm": { ru: "Подтвердить", en: "Confirm" },
  "common.error": { ru: "Ошибка", en: "Error" },
  "common.create": { ru: "Создать", en: "Create" },
  "common.export": { ru: "Экспорт", en: "Export" },
  "common.validate": { ru: "Валидация", en: "Validate" },
  "common.validating": { ru: "Проверка...", en: "Validating..." },
  "common.exporting": { ru: "Экспорт...", en: "Exporting..." },
  "common.noMatches": { ru: "Нет совпадений", en: "No matches" },
  "common.dependencies": { ru: "Зависимости:", en: "Dependencies:" },

  // Create entities
  "create.questPack": { ru: "Создать квестпак", en: "Create Quest Pack" },
  "create.quest": { ru: "Создать квест", en: "Create Quest" },
  "create.item": { ru: "Создать предмет", en: "Create Item" },
  "create.boss": { ru: "Создать босса", en: "Create Boss" },
  "create.npc": { ru: "Создать NPC", en: "Create NPC" },
  "create.bossHunt": { ru: "Создать BossHunt", en: "Create BossHunt" },
  "create.dialogue": { ru: "Создать компонент", en: "Create Component" },

  // Create pack dialog
  "createPack.title": { ru: "Создать квестпак", en: "Create Quest Pack" },
  "createPack.name": { ru: "Имя квестпака", en: "Quest Pack Name" },
  "createPack.nameHint": { ru: "Имя папки (1-64 символа)", en: "Folder name (1-64 chars)" },
  "createPack.domain": { ru: "Имя домена (namespace)", en: "Domain Name (namespace)" },
  "createPack.domainHint": { ru: "Только строчные латинские буквы и цифры (1-32)", en: "Lowercase letters and digits only (1-32)" },
  "createPack.exists": { ru: "Квестпак с таким именем уже существует", en: "Quest pack with this name already exists" },
  "createPack.invalidName": { ru: "Имя содержит запрещённые символы: \\ / : * ? \" < > |", en: "Name contains forbidden characters: \\ / : * ? \" < > |" },
  "createPack.invalidDomain": { ru: "Домен: 1-32 символа, только строчные латинские буквы и цифры", en: "Domain: 1-32 chars, lowercase letters and digits only" },

  // Validation
  "validation.title": { ru: "Результаты валидации", en: "Validation Results" },
  "validation.allGood": { ru: "Всё в порядке", en: "All good" },
  "validation.noIssues": { ru: "Ошибок не обнаружено!", en: "No issues found!" },
  "validation.exportZip": { ru: "Экспорт в ZIP", en: "Export ZIP" },
  "validation.exported": { ru: "Экспортировано", en: "Exported" },

  // Delete
  "delete.title": { ru: "Подтверждение удаления", en: "Confirm Deletion" },
  "delete.confirm": { ru: "Удалить", en: "Delete" },
  "delete.questMsg": { ru: "Удалить этот квест?", en: "Delete this quest?" },
  "delete.bossMsg": { ru: "Удалить этого босса?", en: "Delete this boss?" },
  "delete.npcMsg": { ru: "Удалить этого NPC?", en: "Delete this NPC?" },
  "delete.itemMsg": { ru: "Удалить этот предмет?", en: "Delete this item?" },

  // Form labels
  "form.questId": { ru: "ID квеста", en: "Quest ID" },
  "form.category": { ru: "Категория", en: "Category" },
  "form.selectOrNew": { ru: "-- выбрать или ввести новую --", en: "-- select or type new --" },
  "form.bossCode": { ru: "Код босса", en: "Boss Code" },
  "form.hp": { ru: "HP", en: "HP" },
  "form.hitboxX": { ru: "Хитбокс X", en: "Hitbox X" },
  "form.hitboxY": { ru: "Хитбокс Y", en: "Hitbox Y" },
  "form.template": { ru: "Шаблон", en: "Template" },
  "form.templateBasic": { ru: "Базовый", en: "Basic" },
  "form.templatePhased": { ru: "С фазами", en: "Phased" },
  "form.templateSummoner": { ru: "Призыватель", en: "Summoner" },
  "form.npcCode": { ru: "Код NPC", en: "NPC Code" },
  "form.questGiver": { ru: "Квестгивер", en: "Quest Giver" },
  "form.itemId": { ru: "ID предмета", en: "Item ID" },
  "form.itemCode": { ru: "Код предмета", en: "Item Code" },
  "form.itemName": { ru: "Название", en: "Name" },

  // Welcome
  "welcome.title": { ru: "Рабочая среда", en: "Workspace" },
  "welcome.subtitle": { ru: "Визуальный инструмент для создания и редактирования квестов, боссов, предметов, NPC и всех конфигураций фреймворка.", en: "Visual tool for creating and editing quests, bosses, items, NPCs and all framework configurations." },
  "welcome.selectPrompt": { ru: "Выбери папку мода для начала работы", en: "Select mod folder to start" },
  "welcome.itemConfigs": { ru: "Конфигов предметов", en: "Item Configs" },
  "welcome.bossConfigs": { ru: "Конфигов боссов", en: "Boss Configs" },
  "welcome.activeQuests": { ru: "Активных квестов", en: "Active Quests" },
  "welcome.tools": { ru: "ИНСТРУМЕНТЫ", en: "TOOLS" },
  "welcome.tips": { ru: "Справка и подсказки", en: "Tips & Help" },
  "welcome.tip1": { ru: "Двойной клик по ячейке в таблице — быстрое редактирование значения.", en: "Double-click a cell in the table to edit its value." },
  "welcome.tip2": { ru: "Изменения применяются только после нажатия «Сохранить» (доступна отмена).", en: "Changes are only applied after clicking Save (undo available)." },
  "welcome.tip3": { ru: "Файлы резервных копий создаются автоматически рядом с оригиналом.", en: "Backup files are created automatically next to the original." },
  "welcome.tip4": { ru: "Используйте поиск для быстрой навигации по ID предметов.", en: "Use search for quick navigation by item ID." },
  "welcome.itemEditorDesc": { ru: "Таблица предметов с атрибутами. Inline-редактирование, фильтры и массовое редактирование.", en: "Item table with attributes. Inline editing, filters and batch editing." },
  "welcome.bossEditorDesc": { ru: "Дерево abilities и stages. Добавление абилок и визуализация HP порогов для боссов.", en: "Ability tree and stages. Add abilities and visualize HP thresholds for bosses." },
  "welcome.questEditorDesc": { ru: "Просмотр и настройка квестов. Редактирование objectives, наград и действий.", en: "View and configure quests. Edit objectives, rewards and actions." },
  "welcome.backupDesc": { ru: "Автоматическое создание бекапов перед каждым сохранением для безопасной работы.", en: "Automatic backups before each save for safe editing." },
  "welcome.duplicateDesc": { ru: "Быстрое создание новых сущностей на основе существующих с изменением параметров.", en: "Quick creation of new entities based on existing ones." },
  "welcome.batchDesc": { ru: "Выделение нескольких элементов для одновременного изменения общих атрибутов.", en: "Select multiple elements to change shared attributes at once." },
};

let currentLang: Lang = (localStorage.getItem("alegacy-lang") as Lang) || "ru";

export function getLang(): Lang {
  return currentLang;
}

export function setLang(lang: Lang) {
  currentLang = lang;
  localStorage.setItem("alegacy-lang", lang);
}

export function t(key: string, lang?: Lang): string {
  const entry = translations[key];
  if (!entry) return key;
  const useLang = lang ?? currentLang;
  return entry[useLang] || entry["en"] || key;
}
