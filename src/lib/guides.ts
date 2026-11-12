import type { Lang } from "./i18n";

export type GuideTargetView =
  | "welcome" | "items" | "bosses" | "quests" | "npcs" | "localization"
  | "configs" | "patchnotes" | "achievements" | "shops" | "world-events"
  | "display" | "settings" | "chaos-arena" | "runes" | "seasonpass"
  | "modifiers" | "encounters" | "validate"
  | "private-shops" | "reroll" | "promo" | "quiz" | "regions" | "progression" | "names-icons" | "interface" | "altars" | "runes-config";

export interface GuideStep {
  title: Record<Lang, string>;
  body: Record<Lang, string>;
  tip?: Record<Lang, string>;
  /** Куда вести пользователя на этом шаге (навигация). */
  view?: GuideTargetView;
  /** CSS-селектор подсвечиваемого элемента в туре; по умолчанию main-content. */
  selector?: string;
  /** Практическое задание («сделай это») — отдельный зелёный блок в туре. */
  task?: Record<Lang, string>;
  /** Тур ждёт клика по подсвеченному элементу и переходит дальше сам. */
  waitForClick?: boolean;
}

export interface Guide {
  id: string;
  icon: string; // lucide icon name key resolved in component
  title: Record<Lang, string>;
  desc: Record<Lang, string>;
  level: Record<Lang, string>;
  steps: GuideStep[];
}

export const GUIDES: Guide[] = [
  {
    id: "pack-structure",
    icon: "package",
    title: { ru: "Твой тестовый пак", en: "Your test pack" },
    desc: { ru: "Создай рабочий пак 'sandbox' с шаблоном — дальше все гайды делаются в нём", en: "Create a working 'sandbox' pack from the template — all later guides use it" },
    level: { ru: "Начало", en: "Basics" },
    steps: [
      {
        title: { ru: "Создаём пак руками", en: "Creating the pack yourself" },
        body: {
          ru: "Квестпак — это мод: папка с modinfo.json и assets/<домен>/. Сейчас создадим тестовый пак 'sandbox' — в нём можно смело экспериментировать по всем остальным гайдам.",
          en: "A quest pack is a mod: a folder with modinfo.json and assets/<domain>/. We'll now create a test 'sandbox' pack — a safe playground for all the other guides."
        },
        selector: '[data-tour="create-pack"]',
        task: { ru: "Нажми «Создать квестпак» в сайдбаре", en: "Click «Create quest pack» in the sidebar" },
        waitForClick: true
      },
      {
        title: { ru: "Имя папки", en: "Folder name" },
        body: {
          ru: "Имя папки пака в quests/. Это просто папка на диске — можно переименовать потом.",
          en: "The pack's folder name under quests/. Just a folder on disk — can be renamed later."
        },
        selector: '#pack-name-input',
        task: { ru: "Введи: sandbox", en: "Type: sandbox" }
      },
      {
        title: { ru: "Домен (namespace)", en: "Domain (namespace)" },
        body: {
          ru: "Домен = префикс всех кодов пака: sandbox:quest-xxx, sandbox:entities/npc/... Строчные латинские буквы и цифры, 1-32 символа. Поменять потом мучительно.",
          en: "The domain prefixes all pack codes: sandbox:quest-xxx, sandbox:entities/npc/... Lowercase letters and digits, 1-32 chars. Painful to rename later."
        },
        selector: '#domain-input',
        task: { ru: "Введи: sandbox", en: "Type: sandbox" }
      },
      {
        title: { ru: "Шаблон", en: "Template" },
        body: {
          ru: "«С шаблоном» генерирует готовый рабочий пак: NPC-квестодатель + квест. Это эталон — все файлы уже правильно связаны, можно подсматривать.",
          en: "«With template» generates a ready-made working pack: a quest-giver NPC plus a quest. It's the reference — all files are correctly linked, you can peek inside."
        },
        selector: '[data-tour="pack-template"]',
        task: { ru: "Поставь галочку «С шаблоном»", en: "Tick «With template»" }
      },
      {
        title: { ru: "Создание", en: "Create" },
        body: {
          ru: "Жми создать — редактор сгенерирует структуру папок, modinfo.json и шаблонный контент.",
          en: "Hit create — the editor generates the folder structure, modinfo.json and the template content."
        },
        selector: '[data-tour="pack-create-confirm"]',
        task: { ru: "Нажми «Создать»", en: "Click «Create»" },
        waitForClick: true
      },
      {
        title: { ru: "Готово — пак в списке", en: "Done — the pack is listed" },
        body: {
          ru: "Пак 'sandbox' появился в списке сверху и уже активен. Все редакторы теперь работают с ним. Проверь в игре: NPC-квестодатель из шаблона должен спавниться и выдавать квест.",
          en: "The 'sandbox' pack is now listed on top and active. Every editor now works with it. Check in game: the template quest-giver NPC should spawn and offer the quest."
        },
        selector: '[data-tour="pack-list"]'
      }
    ]
  },
  {
    id: "first-quest",
    icon: "scroll",
    title: { ru: "Создай квест", en: "Create a quest" },
    desc: { ru: "Сам: создаёшь квест с целью убийства, наградой и локализацией", en: "Hands-on: you create a kill-quest with a reward and localization" },
    level: { ru: "Основное", en: "Core" },
    steps: [
      {
        title: { ru: "Открой раздел квестов", en: "Open the quests section" },
        body: {
          ru: "Квесты — в assets/<домен>/config/quests/. Дальше каждый шаг — ты делаешь, я показываю куда.",
          en: "Quests live in assets/<domain>/config/quests/. From here on each step is you doing it while I point where."
        },
        selector: '[data-tour="nav-quests"]',
        task: { ru: "Открой «Квесты» в сайдбаре", en: "Open «Quests» in the sidebar" },
        waitForClick: true
      },
      {
        title: { ru: "Новый квест", en: "New quest" },
        body: {
          ru: "Кнопка открывает форму создания: id, категория, шаблон.",
          en: "The button opens the creation form: id, category, template."
        },
        selector: '[data-tour="quest-create"]',
        task: { ru: "Нажми «+ Создать квест»", en: "Click «+ Create quest»" },
        waitForClick: true
      },
      {
        title: { ru: "Quest ID", en: "Quest ID" },
        body: {
          ru: "Стабильный идентификатор квеста — по нему считается прогресс и ссылки. НЕ менять после релиза: у игроков слетит прогресс.",
          en: "The quest's stable identifier — progress and references are keyed by it. NEVER change after release: players would lose progress."
        },
        selector: '[data-tour="quest-id-input"]',
        task: { ru: "Введи: tutorial-kill", en: "Type: tutorial-kill" }
      },
      {
        title: { ru: "Шаблон", en: "Template" },
        body: {
          ru: "Шаблоны заполняют структуру квеста: kill — цель убийства, gather — сбор предметов, encounter и др. Для первого возьми kill.",
          en: "Templates prefill the quest structure: kill — kill objective, gather — collect items, encounter etc. For the first one pick kill."
        },
        selector: '[data-tour="quest-templates"]',
        task: { ru: "Выбери шаблон kill (или с целью убийства)", en: "Pick the kill template" }
      },
      {
        title: { ru: "Создай", en: "Create it" },
        body: {
          ru: "Файл квеста создастся в config/quests/ и откроется в редакторе.",
          en: "The quest file will be created in config/quests/ and opened in the editor."
        },
        selector: '[data-tour="quest-create-confirm"]',
        task: { ru: "Нажми «Создать»", en: "Click «Create»" },
        waitForClick: true
      },
      {
        title: { ru: "Цель и награда", en: "Objective and reward" },
        body: {
          ru: "В редакторе квеста проверь цель убийства (killObjectives): код существа в validCodes (напр. game:wolf-male) и demand 5. В rewards добавь itemCode game:bread-spelt-perfect ×2.",
          en: "In the quest editor check the kill objective (killObjectives): creature code in validCodes (e.g. game:wolf-male) and demand 5. In rewards add itemCode game:bread-spelt-perfect ×2."
        },
        selector: '[data-tour="main-content"]',
        task: { ru: "Задай цель (5 волков) и награду (2 хлеба)", en: "Set the objective (5 wolves) and reward (2 bread)" }
      },
      {
        title: { ru: "Имя и описание", en: "Name and description" },
        body: {
          ru: "Квесту нужны lang-ключи: sandbox:quest-tutorial-kill-name («Первый контракт») и -desc («Убей 5 волков»). Без них игрок увидит сырые ключи.",
          en: "The quest needs lang keys: sandbox:quest-tutorial-kill-name («First contract») and -desc («Kill 5 wolves»). Without them players see raw keys."
        },
        selector: '[data-tour="loc-tab-keys"]',
        view: "localization",
        task: { ru: "Во вкладке «Ключи» добавь quest-tutorial-kill-name и -desc для ru и en, сохрани", en: "In the «Keys» tab add quest-tutorial-kill-name and -desc for ru and en, then save" }
      },
      {
        title: { ru: "Сохрани и проверь", en: "Save and validate" },
        body: {
          ru: "Сохрани квест (кнопка в шапке редактора), затем прогони Валидацию — она ловит битые ключи и несуществующие предметы. В игре выдай квест через NPC или команду и пройди его.",
          en: "Save the quest (button in the editor header), then run Validation — it catches broken keys and missing items. In game, grant the quest via an NPC or command and complete it."
        },
        selector: '[data-tour="quest-save"]',
        view: "quests",
        task: { ru: "Нажми сохранить (Ctrl+S) и прогони валидацию", en: "Click save (Ctrl+S) and run validation" },
        waitForClick: true
      }
    ]
  },
  {
    id: "npc-questgiver",
    icon: "users",
    title: { ru: "Создай NPC-квестодателя", en: "Create a quest-giver NPC" },
    desc: { ru: "Сам: сущность с questgiver-поведением, выдающая твой квест", en: "Hands-on: an entity with the questgiver behavior handing out your quest" },
    level: { ru: "Основное", en: "Core" },
    steps: [
      {
        title: { ru: "Открой NPC", en: "Open NPCs" },
        body: {
          ru: "NPC — сущности в assets/<домен>/entities/. Создадим своего квестодателя для пака sandbox.",
          en: "NPCs are entities in assets/<domain>/entities/. We'll create our own quest giver for the sandbox pack."
        },
        selector: '[data-tour="nav-npcs"]',
        task: { ru: "Открой «NPCs»", en: "Open «NPCs»" },
        waitForClick: true
      },
      {
        title: { ru: "Новый NPC", en: "New NPC" },
        body: {
          ru: "Форма создания: код сущности, шаблон (questgiver — сразу с нужными поведениями).",
          en: "The creation form: entity code, template (questgiver comes with the right behaviors)."
        },
        selector: '[data-tour="npc-create"]',
        task: { ru: "Нажми «+ Создать NPC»", en: "Click «+ Create NPC»" },
        waitForClick: true
      },
      {
        title: { ru: "Код сущности", en: "Entity code" },
        body: {
          ru: "Код = часть asset path: sandbox:guide → entities/npc/guide.json. Маленькие буквы, дефисы. Выбери шаблон questgiver — он добавит серверный behavior questgiver со списками квестов.",
          en: "The code becomes the asset path: sandbox:guide → entities/npc/guide.json. Lowercase, hyphens. Pick the questgiver template — it adds the server questgiver behavior with the quest lists."
        },
        selector: '[data-tour="npc-code-input"]',
        task: { ru: "Введи код: guide — и выбери шаблон questgiver", en: "Type code: guide — and pick the questgiver template" }
      },
      {
        title: { ru: "Создай", en: "Create it" },
        body: {
          ru: "Сущность создастся и откроется в редакторе.",
          en: "The entity is created and opened in the editor."
        },
        selector: '[data-tour="npc-create-confirm"]',
        task: { ru: "Нажми «Создать»", en: "Click «Create»" },
        waitForClick: true
      },
      {
        title: { ru: "Привяжи квест", en: "Link your quest" },
        body: {
          ru: "На вкладке Quest Giver найди поведение questgiver и впиши questId своего квеста (sandbox:tutorial-kill). Имя — lang-ключ <домен>:item-creature-guide.",
          en: "On the Quest Giver tab find the questgiver behavior and enter your questId (sandbox:tutorial-kill). The name is a lang key <domain>:item-creature-guide."
        },
        selector: '[data-tour="npc-tab-config"]',
        task: { ru: "Впиши questId в поведение questgiver и сохрани", en: "Put your questId into the questgiver behavior and save" },
        waitForClick: true
      },
      {
        title: { ru: "Приветствие (диалог)", en: "Greeting (dialogue)" },
        body: {
          ru: "Вкладка Dialogue редактирует config/dialogue/guide.json: узел intro — что NPC говорит первым. Добавь реплику-приветствие — так квестодатель не молчит.",
          en: "The Dialogue tab edits config/dialogue/guide.json: the intro node is what the NPC says first. Add a greeting line so the quest giver isn't silent."
        },
        selector: '[data-tour="npc-tab-dialogue"]',
        task: { ru: "Открой вкладку Dialogue и впиши приветствие в узел intro", en: "Open the Dialogue tab and write a greeting into the intro node" },
        waitForClick: true
      },
      {
        title: { ru: "Тест в игре", en: "Test in game" },
        body: {
          ru: "Заспавни: /entity spawn sandbox:guide. ПКМ по NPC → окно квестов с твоим квестом. Если окна нет — проверь questId и lang-ключи через Валидацию.",
          en: "Spawn it: /entity spawn sandbox:guide. Right-click → the quest window with your quest. If it doesn't open, check questId and lang keys via Validation."
        }
      }
    ]
  },
  {
    id: "item",
    icon: "sword",
    title: { ru: "Создай предмет", en: "Create an item" },
    desc: { ru: "Сам: itemtype с атрибутами, потом выдача через квест", en: "Hands-on: an itemtype with attributes, then granted via quest" },
    level: { ru: "Основное", en: "Core" },
    steps: [
      {
        title: { ru: "Открой предметы", en: "Open items" },
        body: {
          ru: "Предметы — itemtypes в assets/<домен>/itemtypes/.",
          en: "Items are itemtypes in assets/<domain>/itemtypes/."
        },
        selector: '[data-tour="nav-items"]',
        task: { ru: "Открой «Предметы»", en: "Open «Items»" },
        waitForClick: true
      },
      {
        title: { ru: "Новый предмет", en: "New item" },
        body: {
          ru: "Форма: id файла, код предмета, отображаемое имя.",
          en: "The form: file id, item code, display name."
        },
        selector: '[data-tour="item-create"]',
        task: { ru: "Нажми «+ Новый предмет»", en: "Click «+ New item»" },
        waitForClick: true
      },
      {
        title: { ru: "ID и код", en: "ID and code" },
        body: {
          ru: "id — имя файла, code — игровой код (sandbox:tutorial-token). Для простого квестового предмета достаточно класса Item.",
          en: "id — the file name, code — the in-game code (sandbox:tutorial-token). A plain Item class is enough for a quest token."
        },
        selector: '[data-tour="item-id-input"]',
        task: { ru: "Заполни id, code (sandbox:tutorial-token) и имя", en: "Fill id, code (sandbox:tutorial-token) and name" }
      },
      {
        title: { ru: "Создай", en: "Create it" },
        body: {
          ru: "Предмет появится в списке слева и откроется в редакторе.",
          en: "The item appears in the left list and opens in the editor."
        },
        selector: '[data-tour="item-create-confirm"]',
        task: { ru: "Нажми «Создать»", en: "Click «Create»" },
        waitForClick: true
      },
      {
        title: { ru: "Награда в квесте", en: "Quest reward" },
        body: {
          ru: "Открой свой квест (tutorial-kill) и добавь предмет в itemRewards: itemCode sandbox:tutorial-token. Без текстуры предмет будет '?' — нормально для прототипа.",
          en: "Open your quest (tutorial-kill) and add the item to itemRewards: itemCode sandbox:tutorial-token. Without a texture it shows as '?' — fine for a prototype."
        },
        selector: '[data-tour="nav-quests"]',
        task: { ru: "Добавь предмет в награды квеста", en: "Add the item to the quest rewards" }
      }
    ]
  },
  {
    id: "boss",
    icon: "skull",
    title: { ru: "Создай босса", en: "Create a boss" },
    desc: { ru: "Сам: босс-сущность с босс-баром и способностями по фазам", en: "Hands-on: a boss entity with a boss bar and phase abilities" },
    level: { ru: "Продвинутый", en: "Advanced" },
    steps: [
      {
        title: { ru: "Открой боссов", en: "Open bosses" },
        body: {
          ru: "Босс — entity в entities/ с большим хитбоксом и серверными behavior-ами способностей (шаблон ставит bossphaseshift и bosssummonritual).",
          en: "A boss is an entity in entities/ with a large hitbox and server ability behaviors (the template adds bossphaseshift and bosssummonritual)."
        },
        selector: '[data-tour="nav-bosses"]',
        task: { ru: "Открой «Боссы»", en: "Open «Bosses»" },
        waitForClick: true
      },
      {
        title: { ru: "Новый босс", en: "New boss" },
        body: {
          ru: "Форма: код, HP, хитбокс, шаблон (basic/phased/summoner/tank/fast).",
          en: "The form: code, HP, hitbox, template (basic/phased/summoner/tank/fast)."
        },
        selector: '[data-tour="boss-create"]',
        task: { ru: "Нажми «+ Создать босса»", en: "Click «+ Create boss»" },
        waitForClick: true
      },
      {
        title: { ru: "Параметры", en: "Parameters" },
        body: {
          ru: "Код sandbox:tutorial-boss, HP ~500, хитбокс побольше игрока (1.2×2.5). Шаблон phased — босс с фазами по здоровью.",
          en: "Code sandbox:tutorial-boss, HP ~500, hitbox bigger than a player (1.2×2.5). The phased template gives health-based phases."
        },
        selector: '[data-tour="boss-code-input"]',
        task: { ru: "Введи код tutorial-boss, HP и хитбокс, выбери шаблон phased", en: "Enter code tutorial-boss, HP and hitbox, pick the phased template" }
      },
      {
        title: { ru: "Создай", en: "Create it" },
        body: {
          ru: "Сущность создастся и откроется в редакторе.",
          en: "The entity is created and opened in the editor."
        },
        selector: '[data-tour="boss-create-confirm"]',
        task: { ru: "Нажми «Создать»", en: "Click «Create»" },
        waitForClick: true
      },
      {
        title: { ru: "Способности", en: "Abilities" },
        body: {
          ru: "В редакторе добавь boss*-поведение: bossdash или bosssummonritual со stage'ами (cooldown, диапазон, whenHealthRelBelow — порог HP). Не более 1-2 способностей на старте.",
          en: "In the editor add a boss* behavior: bossdash or bosssummonritual with stages (cooldown, range, whenHealthRelBelow — HP threshold). Start with 1-2 abilities."
        },
        selector: '[data-tour="main-content"]',
        task: { ru: "Добавь одну boss*-способность и сохрани", en: "Add one boss* ability and save" },
        tip: { ru: "Способность без RequiresTarget бьёт по области. checkInterval ~500мс — норма.", en: "Abilities without RequiresTarget hit area-wide. ~500ms checkInterval is the norm." }
      },
      {
        title: { ru: "Тест", en: "Test" },
        body: {
          ru: "/entity spawn sandbox:tutorial-boss — проверь способности на фазах и дроп. Ошибки смотри в server-main.log.",
          en: "/entity spawn sandbox:tutorial-boss — check the phase abilities and drops. Watch server-main.log for errors."
        }
      }
    ]
  },
  {
    id: "localization",
    icon: "languages",
    title: { ru: "Переведи свои строки", en: "Translate your strings" },
    desc: { ru: "Сам: добавь lang-ключи имени квеста и проверь хардкод", en: "Hands-on: add lang keys for your quest name and scan for hardcode" },
    level: { ru: "Основное", en: "Core" },
    steps: [
      {
        title: { ru: "Открой локализацию", en: "Open localization" },
        body: {
          ru: "Всё текстовое в паке — lang-ключи вида <домен>:<ключ>, значения лежат в lang/<локаль>/*.json. Никогда не пиши русский текст прямо в конфиг квеста.",
          en: "All text in a pack is lang keys like <domain>:<key>; values live in lang/<locale>/*.json. Never put raw Russian text into a quest config."
        },
        selector: '[data-tour="nav-localization"]',
        task: { ru: "Открой «Локализация»", en: "Open «Localization»" },
        waitForClick: true
      },
      {
        title: { ru: "Добавь ключи квеста", en: "Add the quest keys" },
        body: {
          ru: "Во вкладке «Ключи» найди ключи твоего квеста (sandbox:quest-tutorial-kill-name/-desc) — или добавь новые: ключ слева, перевод для каждой локали справа.",
          en: "In the «Keys» tab find your quest keys (sandbox:quest-tutorial-kill-name/-desc) — or add new ones: key on the left, translation per locale on the right."
        },
        selector: '[data-tour="loc-tab-keys"]',
        task: { ru: "Впиши переводы имени и описания квеста на обоих языках", en: "Fill in the quest name and description in both languages" },
        waitForClick: true
      },
      {
        title: { ru: "Сохрани", en: "Save" },
        body: {
          ru: "Изменения пишутся в lang/ru/*.json и lang/en/*.json — кнопка сохранения в шапке.",
          en: "Changes are written to lang/ru/*.json and lang/en/*.json — the save button is in the header."
        },
        selector: '[data-tour="loc-save"]'
      },
      {
        title: { ru: "Валидация", en: "Validation" },
        body: {
          ru: "Вкладка «Валидация» — проверка пака: битые ссылки на lang-ключи, несуществующие предметы/сущности, ошибки структуры квестов и диалогов.",
          en: "The «Validation» tab runs the pack check: broken lang-key links, missing items/entities, quest and dialogue structure errors."
        },
        selector: '[data-tour="loc-tab-validate"]',
        task: { ru: "Открой «Валидацию» и прогони проверку — разбери найденные ошибки", en: "Open «Validation» and run the check — look through the findings" },
        waitForClick: true
      }
    ]
  },
  {
    id: "achievements",
    icon: "trophy",
    title: { ru: "Сделай достижение", en: "Make an achievement" },
    desc: { ru: "Сам: ачивка за прохождение твоего квеста", en: "Hands-on: an achievement for completing your quest" },
    level: { ru: "Основное", en: "Core" },
    steps: [
      {
        title: { ru: "Открой достижения", en: "Open achievements" },
        body: {
          ru: "Ачивки — config/achievements/*.json: id, условия (conditions), награды, иконка. Сделаем ачивку «Охотник» за твой tutorial-kill.",
          en: "Achievements live in config/achievements/*.json: id, conditions, rewards, icon. We'll make a «Hunter» achievement for your tutorial-kill."
        },
        selector: '[data-tour="nav-achievements"]',
        task: { ru: "Открой «Достижения»", en: "Open «Achievements»" },
        waitForClick: true
      },
      {
        title: { ru: "Создай запись", en: "Create the entry" },
        body: {
          ru: "Новая ачивка: id sandbox:hunter, условие — triggerEvent quest, triggerCode sandbox:tutorial-kill (квест завершён). Имя/описание — lang-ключи sandbox:achievement-hunter-*.",
          en: "New achievement: id sandbox:hunter, condition — triggerEvent quest, triggerCode sandbox:tutorial-kill. Name/description via lang keys sandbox:achievement-hunter-*."
        },
        selector: '[data-tour="main-content"]',
        task: { ru: "Создай ачивку с условием на завершение tutorial-kill", en: "Create an achievement conditioned on tutorial-kill completion" }
      },
      {
        title: { ru: "Награда и иконка", en: "Reward and icon" },
        body: {
          ru: "Добавь награду (itemCode/действие) и иконку — кастомные иконки настраиваются в «Имена и иконки» (customicons.json).",
          en: "Add a reward (itemCode/action) and an icon — custom icons are configured in «Names & icons» (customicons.json)."
        },
        selector: '[data-tour="main-content"]',
        task: { ru: "Добавь награду и сохрани, затем прогони Валидацию", en: "Add a reward, save, then run Validation" }
      }
    ]
  },
  {
    id: "quest-stages",
    icon: "scroll",
    title: { ru: "Добавь стадию в квест", en: "Add a stage to your quest" },
    desc: { ru: "Сам: двухстадийный квест — убей, потом принеси предмет", en: "Hands-on: a two-stage quest — kill, then bring an item" },
    level: { ru: "Основное", en: "Core" },
    steps: [
      {
        title: { ru: "Как устроены стадии", en: "How stages work" },
        body: {
          ru: "stages[] — игрок проходит их по порядку: у каждой свои цели и onStageCompleteActions. Добавим к tutorial-kill вторую стадию «принеси предмет».",
          en: "stages[] are completed in order: each has its own objectives and onStageCompleteActions. Let's add a second «bring an item» stage to tutorial-kill."
        },
        view: "quests",
        selector: '[data-tour="main-content"]',
        task: { ru: "Открой свой квест и нажми «Добавить стадию»", en: "Open your quest and click «Add stage»" }
      },
      {
        title: { ru: "Цель стадии 2", en: "Stage-2 objective" },
        body: {
          ru: "Дай стадии stageTitleLangKey (sandbox:quest-tutorial-kill-stage2-title) и цель hasitem — например «принеси game:gear-rusty». Свои lang-ключи на имя и описание стадии.",
          en: "Give the stage a stageTitleLangKey (sandbox:quest-tutorial-kill-stage2-title) and a hasitem objective — e.g. «bring game:gear-rusty». Its own lang keys for name and description."
        },
        task: { ru: "Добавь цель «принеси предмет» и lang-ключи стадии", en: "Add a «bring item» objective and the stage lang keys" }
      },
      {
        title: { ru: "Действия на стадии", en: "Per-stage actions" },
        body: {
          ru: "onStageCompleteActions стадии 1: playsound sounds/tutorialstepsuccess + addplayerattribute sandbox_tutorial done1 — флаг «стадия 1 пройдена», который могут читать диалоги.",
          en: "Stage-1 onStageCompleteActions: playsound sounds/tutorialstepsuccess + addplayerattribute sandbox_tutorial done1 — a «stage 1 done» flag dialogues can read."
        },
        task: { ru: "Добавь на стадию 1 playsound + addplayerattribute", en: "Add playsound + addplayerattribute to stage 1" },
        tip: { ru: "Именуй атрибут <домен>_<квест>_stage — без коллизий между паками.", en: "Name the attribute <domain>_<quest>_stage — no cross-pack collisions." }
      }
    ]
  },
  {
    id: "dialogue-basics",
    icon: "users",
    title: { ru: "Напиши диалог NPC", en: "Write an NPC dialogue" },
    desc: { ru: "Сам: ветка диалога с двумя ответами у твоего guide", en: "Hands-on: a dialogue branch with two replies on your guide" },
    level: { ru: "Основное", en: "Core" },
    steps: [
      {
        title: { ru: "Открой диалог своего NPC", en: "Open your NPC's dialogue" },
        body: {
          ru: "Диалог — config/dialogue/guide.json, массив components. Узел: code, owner (npc|player), type talk, text[], jumpTo. Во вкладке Dialogue видно граф переходов.",
          en: "A dialogue is config/dialogue/guide.json, an array of components. A node: code, owner (npc|player), type talk, text[], jumpTo. The Dialogue tab shows the transition graph."
        },
        view: "npcs",
        selector: '[data-tour="npc-tab-dialogue"]',
        task: { ru: "Открой своего NPC → вкладка Dialogue", en: "Open your NPC → Dialogue tab" },
        waitForClick: true
      },
      {
        title: { ru: "Ветка: приветствие → выбор", en: "Branch: greeting → choice" },
        body: {
          ru: "intro (npc говорит, jumpTo: main) → main (player: варианты ответов). Добавь два варианта: «Кто ты?» → jumpTo whoareyou; «Пока» → jumpTo end. Узел whoareyou (npc) отвечает и jumpTo назад на main.",
          en: "intro (npc speaks, jumpTo: main) → main (player: reply options). Add two options: «Who are you?» → jumpTo whoareyou; «Bye» → jumpTo end. The whoareyou node (npc) answers and jumpTo's back to main."
        },
        selector: '[data-tour="main-content"]',
        task: { ru: "Добавь узел whoareyou и два варианта ответа в main", en: "Add a whoareyou node and two reply options in main" }
      },
      {
        title: { ru: "Тексты и сохранение", en: "Texts and save" },
        body: {
          ru: "Все реплики — lang-ключи sandbox:dialogue-guide-<узел>. Добавь переводы в Локализации и сохрани диалог. В игре ПКМ по NPC — проверь переходы.",
          en: "All lines are lang keys sandbox:dialogue-guide-<node>. Add translations in Localization and save the dialogue. In game, right-click the NPC — check the transitions."
        },
        selector: '[data-tour="npc-save"]',
        task: { ru: "Сохрани диалог и добавь lang-ключи реплик", en: "Save the dialogue and add the lines' lang keys" }
      }
    ]
  },
  {
    id: "dialogue-conditions",
    icon: "users",
    title: { ru: "Условная реплика", en: "A conditional line" },
    desc: { ru: "Сам: NPC говорит иначе, когда квест завершён", en: "Hands-on: the NPC talks differently once your quest is done" },
    level: { ru: "Продвинутый", en: "Advanced" },
    steps: [
      {
        title: { ru: "Переменные условий", en: "Condition variables" },
        body: {
          ru: "В условиях доступно: player.<атрибут> — флаги из addplayerattribute; questactive.<questId> / questcompleted.<questId> — статус квеста; reputation.npc.<id> / reputation.faction.<id> — репутация; player.heldstack / player.inventory — предмет в руке / в инвентаре.",
          en: "Conditions support: player.<attr> — flags set by addplayerattribute; questactive.<questId> / questcompleted.<questId> — quest status; reputation.npc.<id> / reputation.faction.<id> — reputation; player.heldstack / player.inventory — held/inventory item."
        }
      },
      {
        title: { ru: "Добавь условную реплику", en: "Add a conditional line" },
        body: {
          ru: 'В диалоге guide добавь варианту ответа conditions: [{variable: "questcompleted.sandbox:tutorial-kill", isValue: "1"}] — вариант появится только после прохождения твоего квеста.',
          en: 'In the guide dialogue add conditions to a reply option: [{variable: "questcompleted.sandbox:tutorial-kill", isValue: "1"}] — the option only appears after your quest is done.'
        },
        selector: '[data-tour="npc-tab-dialogue"]',
        view: "npcs",
        task: { ru: "Повесь conditions на вариант ответа в main", en: "Attach conditions to a reply option in main" },
        waitForClick: true
      },
      {
        title: { ru: "Узел condition", en: "The condition node" },
        body: {
          ru: "type=condition — невидимое ветвление: variable + isValue, thenJumpTo/elseJumpTo. Пример: принеси сломанный инструмент (player.heldstack = damagedtool) → реплика с ценой ремонта, иначе — «принеси инструмент».",
          en: "type=condition is invisible branching: variable + isValue, thenJumpTo/elseJumpTo. Example: player holds a damaged tool (player.heldstack = damagedtool) → a repair-quote line, else «bring me a tool»."
        },
        task: { ru: "Опционально: сделай condition-узел по player.heldstack", en: "Optional: make a condition node on player.heldstack" }
      }
    ]
  },
  {
    id: "quest-dialogue",
    icon: "scroll",
    title: { ru: "Квест через диалог", en: "A quest via dialogue" },
    desc: { ru: "Сам: стадия «поговори с guide» — interactwithentity + markentityinteraction", en: "Hands-on: a «talk to the guide» stage — interactwithentity + markentityinteraction" },
    level: { ru: "Продвинутый", en: "Advanced" },
    steps: [
      {
        title: { ru: "Связка objectiveId ↔ trigger", en: "The objectiveId ↔ trigger link" },
        body: {
          ru: 'Цель interactwithentity args [questId, entityCode, count, "dialog"] засчитывается когда диалог NPC доходит до узла с trigger markentityinteraction <questId> <entityCode> <objectiveId>. Игрок обязан реально дочитать реплику.',
          en: 'An interactwithentity objective with args [questId, entityCode, count, "dialog"] completes when the NPC dialogue reaches a node with trigger markentityinteraction <questId> <entityCode> <objectiveId>. The player must actually read the line.'
        },
        view: "quests",
        selector: '[data-tour="main-content"]',
        task: { ru: "Добавь в квест цель interactwithentity на sandbox:guide", en: "Add an interactwithentity objective on sandbox:guide" }
      },
      {
        title: { ru: "Триггер в диалоге", en: "The trigger in the dialogue" },
        body: {
          ru: "В диалоге guide'а сделай узел (напр. quest-talk) с trigger markentityinteraction sandbox:tutorial-kill sandbox:guide talk-1 — objectiveId должен совпадать с objectiveId цели.",
          en: "In the guide's dialogue make a node (e.g. quest-talk) with trigger markentityinteraction sandbox:tutorial-kill sandbox:guide talk-1 — the objectiveId must match the objective's."
        },
        selector: '[data-tour="npc-tab-dialogue"]',
        view: "npcs",
        task: { ru: "Добавь узел с trigger markentityinteraction и вариант, ведущий на него", en: "Add a node with the markentityinteraction trigger and an option leading to it" },
        waitForClick: true
      },
      {
        title: { ru: "Проверка", en: "Check it" },
        body: {
          ru: "Частые ошибки: objectiveId в цели ≠ id в триггере; условие на варианте ссылается на невыставленный атрибут. Прогони Валидацию и в игре пройди цепочку ПКМ→реплика→стадия засчитана.",
          en: "Common mistakes: the objective's objectiveId ≠ the trigger's id; an option condition references an unset attribute. Run Validation and in game walk the chain: right-click → line → stage completes."
        },
        selector: '[data-tour="loc-tab-validate"]',
        view: "localization"
      }
    ]
  },
  {
    id: "quest-actions",
    icon: "scroll",
    title: { ru: "Действия и награды", en: "Actions & rewards" },
    desc: { ru: "Сам: звук при принятии, запись в журнал, награда-предмет", en: "Hands-on: accept sound, journal entry, item reward" },
    level: { ru: "Основное", en: "Core" },
    steps: [
      {
        title: { ru: "onAcceptedActions", en: "onAcceptedActions" },
        body: {
          ru: "Срабатывает при принятии квеста: playsound alegacyvsquest:sounds/queacc 0.175 + addjournalentry <loreCode> <chapterKey> + addplayerattribute <имя> <значение>.",
          en: "Fires on quest accept: playsound alegacyvsquest:sounds/queacc 0.175 + addjournalentry <loreCode> <chapterKey> + addplayerattribute <name> <value>."
        },
        view: "quests",
        selector: '[data-tour="main-content"]',
        task: { ru: "Добавь к tutorial-kill playsound + addjournalentry в onAcceptedActions", en: "Add playsound + addjournalentry to tutorial-kill's onAcceptedActions" }
      },
      {
        title: { ru: "onCompleteActions", en: "onCompleteActions" },
        body: {
          ru: "При завершении: giveactionitem <itemCode>, takeitem <itemCode> <n>, addreputation npc <id> <n>, addcurrency <валюта> <n>, notify <key>, acceptquest <questId> (сразу выдать следующий). У одиночной цели свои onCompleteActions — строка через «;».",
          en: "On completion: giveactionitem <itemCode>, takeitem <itemCode> <n>, addreputation npc <id> <n>, addcurrency <currency> <n>, notify <key>, acceptquest <questId> (instantly grant the next one). A single objective has its own onCompleteActions — a «;»-separated string."
        },
        task: { ru: "Добавь notify или acceptquest на завершение", en: "Add a notify or acceptquest on completion" }
      },
      {
        title: { ru: "Награды", en: "Rewards" },
        body: {
          ru: "itemRewards — фиксированные предметы; randomItemRewards — пул с весами; actionRewards — произвольные действия. Для «загадочного сундука» — randomItemRewards.",
          en: "itemRewards — fixed items; randomItemRewards — a weighted pool; actionRewards — arbitrary actions. For a «mystery chest» use randomItemRewards."
        }
      }
    ]
  },
  {
    id: "quest-repeatable",
    icon: "scroll",
    title: { ru: "Сделай квест повторяемым", en: "Make the quest repeatable" },
    desc: { ru: "Сам: cooldown, заряды и пререквизиты на tutorial-kill", en: "Hands-on: cooldown, charges and prerequisites on tutorial-kill" },
    level: { ru: "Основное", en: "Core" },
    steps: [
      {
        title: { ru: "cooldown и заряды", en: "cooldown and charges" },
        body: {
          ru: "cooldown — игровые дни после сдачи до повторной выдачи (0 = сразу, -1 = одноразовый). maxCharges + chargeCooldown — запас попыток: дейлик без ожидания. perPlayer: true — прогресс у каждого свой.",
          en: "cooldown — in-game days after turn-in before it can be taken again (0 = right away, -1 = one-shot). maxCharges + chargeCooldown — a pool of attempts: a daily without waiting. perPlayer: true — per-player progress."
        },
        view: "quests",
        selector: '[data-tour="main-content"]',
        task: { ru: "Поставь tutorial-kill cooldown 24 и maxCharges 2", en: "Set tutorial-kill to cooldown 24 and maxCharges 2" }
      },
      {
        title: { ru: "predecessors", en: "predecessors" },
        body: {
          ru: "Создай второй квест tutorial-kill-2 и впиши predecessors: [sandbox:tutorial-kill] — NPC выдаст его только после первого. Так строятся линейки.",
          en: "Create a second quest tutorial-kill-2 and set predecessors: [sandbox:tutorial-kill] — the NPC only offers it after the first. That's how chains work."
        },
        selector: '[data-tour="quest-create"]',
        task: { ru: "Создай tutorial-kill-2 с predecessor на tutorial-kill", en: "Create tutorial-kill-2 with a predecessor on tutorial-kill" },
        waitForClick: true
      },
      {
        title: { ru: "Проверка", en: "Verify" },
        body: {
          ru: "Валидация проверит, что predecessor указывает на существующий квест. В игре: второй квест не появится у NPC, пока не сдан первый.",
          en: "Validation checks that the predecessor points to an existing quest. In game: the second quest won't show at the NPC until the first is turned in."
        }
      }
    ]
  },
  {
    id: "quality",
    icon: "trophy",
    title: { ru: "Добавь тир качества", en: "Add a quality tier" },
    desc: { ru: "Сам: свой тир для предмета из пака sandbox", en: "Hands-on: your own tier for a sandbox item" },
    level: { ru: "Основное", en: "Core" },
    steps: [
      {
        title: { ru: "Что такое качество", en: "What quality is" },
        body: {
          ru: "config/qualityconfig.json → qualities[] — тиры с префиксом имени, цветом и бонусом к статам. При дропе наградного предмета тир роллится по chance.",
          en: "config/qualityconfig.json → qualities[] — tiers with a name prefix, color and stat bonus. When a reward item drops, a tier rolls by chance."
        },
        view: "names-icons",
        selector: '[data-tour="nav-names-icons"]'
      },
      {
        title: { ru: "Создай тир", en: "Create a tier" },
        body: {
          ru: "Поля: id, nameLangKey, color, chance, minBonusPercent/maxBonusPercent, bonusMode ('all' — все статы), applicableItems — список кодов предметов.",
          en: "Fields: id, nameLangKey, color, chance, minBonusPercent/maxBonusPercent, bonusMode ('all' boosts every stat), applicableItems — the item-code list."
        },
        selector: '[data-tour="main-content"]',
        task: { ru: "Добавь тир «lucky» (зелёный, chance 0.2, +3-10%) и впиши sandbox:tutorial-token в applicableItems", en: "Add a «lucky» tier (green, chance 0.2, +3-10%) and put sandbox:tutorial-token in applicableItems" }
      },
      {
        title: { ru: "Проверь", en: "Verify" },
        body: {
          ru: "Сохрани, добавь nameLangKey в локализацию, прогони Валидацию. В игре выдай предмет — у части дропов будет твой тир.",
          en: "Save, add the nameLangKey to localization, run Validation. In game, grant the item — some drops will roll your tier."
        },
        tip: { ru: "3–5 тиров с разным профилем читаются лучше, чем десяток похожих.", en: "3–5 distinct tiers read better than a dozen similar ones." }
      }
    ]
  },
  {
    id: "shops",
    icon: "trophy",
    title: { ru: "Сделай магазин", en: "Make a shop" },
    desc: { ru: "Сам: лавка у NPC с валютой, ценой и гейтом", en: "Hands-on: an NPC shop with currency, price and a gate" },
    level: { ru: "Основное", en: "Core" },
    steps: [
      {
        title: { ru: "Открой магазины", en: "Open shops" },
        body: {
          ru: "config/shops/shops.json → shops[]. У магазина: shopId, nameKey, currency ('gold'/'reputation'/'shards'/код предмета), items[].",
          en: "config/shops/shops.json → shops[]. A shop has shopId, nameKey, currency ('gold'/'reputation'/'shards'/item code), items[]."
        },
        selector: '[data-tour="nav-shops"]',
        task: { ru: "Открой «Магазины»", en: "Open «Shops»" },
        waitForClick: true
      },
      {
        title: { ru: "Создай лавку", en: "Create the shop" },
        body: {
          ru: "shopId sandbox-shop, валюта gold, purchaseSound. Товар: itemCode game:bread-spelt-perfect, cost 5. requiredCompletedQuestIds можно привязать к твоему квесту.",
          en: "shopId sandbox-shop, currency gold, purchaseSound. An item: itemCode game:bread-spelt-perfect, cost 5. requiredCompletedQuestIds can gate it behind your quest."
        },
        selector: '[data-tour="main-content"]',
        task: { ru: "Создай магазин sandbox-shop с одним товаром за 5 золота", en: "Create the sandbox-shop with one item for 5 gold" }
      },
      {
        title: { ru: "Гейты", en: "Gates" },
        body: {
          ru: "Закрой покупку за прогрессом: requiredCompletedQuestIds [sandbox:tutorial-kill] — товар откроется после квеста. На уровне магазина: requiredQuestId, reputationKey + requiredReputation, encounterId.",
          en: "Gate the purchase behind progress: requiredCompletedQuestIds [sandbox:tutorial-kill] — the item unlocks after the quest. Shop-level: requiredQuestId, reputationKey + requiredReputation, encounterId."
        },
        task: { ru: "Добавь requiredCompletedQuestIds на товар", en: "Add requiredCompletedQuestIds to the item" }
      },
      {
        title: { ru: "Рядом: приват и рерол", en: "Nearby: private & reroll" },
        body: {
          ru: "«Приватные магазины» — личные лавки игроков (config/privateshop/), «Реролы» — перекрутка наград (rerollconfig.json). Отдельные пункты в Экономике.",
          en: "«Private shops» — player-owned shops (config/privateshop/), «Реролы» — reward re-rolls (rerollconfig.json). Separate Economy entries."
        },
        view: "private-shops"
      }
    ]
  },
  {
    id: "quiz",
    icon: "trophy",
    title: { ru: "Сделай квиз", en: "Make a quiz" },
    desc: { ru: "Сам: опросник на 3 вопроса, запускаемый из диалога", en: "Hands-on: a 3-question quiz launched from a dialogue" },
    level: { ru: "Основное", en: "Core" },
    steps: [
      {
        title: { ru: "Создай файл квиза", en: "Create the quiz file" },
        body: {
          ru: "config/quizzes/sandbox-quiz.json: id, questionCount 3, correctOptions [1,0,2], neededCorrect 2, scoreAttributeKey sandbox:quiz-score.",
          en: "config/quizzes/sandbox-quiz.json: id, questionCount 3, correctOptions [1,0,2], neededCorrect 2, scoreAttributeKey sandbox:quiz-score."
        },
        selector: '[data-tour="nav-quiz"]',
        task: { ru: "Открой «Квизы» и создай sandbox-quiz на 3 вопроса", en: "Open «Quizzes» and create sandbox-quiz with 3 questions" },
        waitForClick: true
      },
      {
        title: { ru: "Тексты через шаблоны", en: "Text via templates" },
        body: {
          ru: "questionLangKeyFormat 'sandbox:quiz-q{0}' + optionALangKeyFormat/B/C — {0} = номер вопроса. Создай ключи q1..q3 и a/b/c для каждого в Локализации.",
          en: "questionLangKeyFormat 'sandbox:quiz-q{0}' + optionA/B/CLangKeyFormat — {0} is the question number. Create keys q1..q3 and a/b/c for each in Localization."
        },
        selector: '[data-tour="loc-tab-keys"]',
        view: "localization",
        task: { ru: "Добавь lang-ключи вопросов и ответов (ru+en)", en: "Add the question and answer lang keys (ru+en)" }
      },
      {
        title: { ru: "Результат и запуск", en: "Result & launch" },
        body: {
          ru: "resultBodyLangKeys + resultBodyScoreThresholds — тексты результата по счёту. Запуск — trigger в узле диалога NPC; счёт пишется в scoreAttributeKey — читай его условиями.",
          en: "resultBodyLangKeys + resultBodyScoreThresholds — result texts by score. Launched by a trigger on an NPC dialogue node; the score lands in scoreAttributeKey — read it via conditions."
        },
        selector: '[data-tour="npc-tab-dialogue"]',
        view: "npcs",
        task: { ru: "В диалоге guide'а добавь узел с запуском квиза", en: "Add a quiz-launching node to the guide's dialogue" }
      }
    ]
  },
  {
    id: "promo",
    icon: "trophy",
    title: { ru: "Создай промокод", en: "Create a promo code" },
    desc: { ru: "Сам: код WELCOME с наградой-предметом", en: "Hands-on: a WELCOME code granting an item" },
    level: { ru: "Начало", en: "Basics" },
    steps: [
      {
        title: { ru: "Открой промокоды", en: "Open promo codes" },
        body: {
          ru: "config/promocodes.json → codes[]: code, enabled, message (lang-ключ ответа), rewards[], type 'personal' (раз на игрока).",
          en: "config/promocodes.json → codes[]: code, enabled, message (lang-key reply), rewards[], type 'personal' (once per player)."
        },
        selector: '[data-tour="nav-promo"]',
        task: { ru: "Открой «Промокоды»", en: "Open «Promo codes»" },
        waitForClick: true
      },
      {
        title: { ru: "Добавь код", en: "Add a code" },
        body: {
          ru: "code WELCOME, rewards: {type:'item', itemCode game:bread-spelt-perfect, amount 2}, message sandbox:promo-welcome-success. Не забудь lang-ключ сообщения.",
          en: "code WELCOME, rewards: {type:'item', itemCode game:bread-spelt-perfect, amount 2}, message sandbox:promo-welcome-success. Don't forget the message lang key."
        },
        selector: '[data-tour="main-content"]',
        task: { ru: "Создай код WELCOME с наградой 2 хлеба", en: "Create the WELCOME code rewarding 2 bread" }
      },
      {
        title: { ru: "Анти-брутфорс и тест", en: "Anti-bruteforce & test" },
        body: {
          ru: "settings: caseInsensitive, maxAttemptsPerMinute, lockoutThreshold/lockoutMinutes — не выключай на публичном сервере. В игре введи код и проверь награду.",
          en: "settings: caseInsensitive, maxAttemptsPerMinute, lockoutThreshold/lockoutMinutes — don't disable on public servers. In game, enter the code and check the reward."
        },
        selector: '[data-tour="loc-tab-validate"]',
        view: "localization",
        task: { ru: "Сохрани и прогони Валидацию", en: "Save and run Validation" }
      }
    ]
  },
  {
    id: "interface",
    icon: "trophy",
    title: { ru: "Настрой интерфейс", en: "Customize the interface" },
    desc: { ru: "Сам: поменяй цвет темы и добавь вкладку в инфо-окно", en: "Hands-on: change a theme color and add an info-window tab" },
    level: { ru: "Основное", en: "Core" },
    steps: [
      {
        title: { ru: "Открой «Интерфейс»", en: "Open «Interface»" },
        body: {
          ru: "config/gui/*.json — тема окон фреймворка (магазин, квесты, босс-бар): цвета, шрифты, отступы. По файлу на окно.",
          en: "config/gui/*.json — the theme for framework windows (shop, quests, boss bar): colors, fonts, paddings. One file per window."
        },
        selector: '[data-tour="nav-interface"]',
        task: { ru: "Открой «Интерфейс (GUI)»", en: "Open «Interface (GUI)»" },
        waitForClick: true
      },
      {
        title: { ru: "Поменяй цвет", en: "Change a color" },
        body: {
          ru: "Во вкладке GUI выбери окно (напр. shop.json) и поменяй hex-цвет акцента — увидишь diff в файле. Цвета лучше держать в палитре пака.",
          en: "In the GUI tab pick a window (e.g. shop.json) and change an accent hex color — you'll see the file diff. Keep colors in the pack's palette."
        },
        selector: '[data-tour="display-tab-gui"]',
        task: { ru: "Измени один цвет в теме магазина", en: "Change one color in the shop theme" }
      },
      {
        title: { ru: "Вкладка в инфо-окне", en: "An info-window tab" },
        body: {
          ru: "config/infogui.json → titleKey + tabs[]: {tabLangKey (имя вкладки), bodyLangKey (текст вкладки)}. Свой справочник для игроков: правила, механики пака.",
          en: "config/infogui.json → titleKey + tabs[]: {tabLangKey (tab name), bodyLangKey (tab text)}. Your own player handbook: rules, pack mechanics."
        },
        selector: '[data-tour="display-tab-infogui"]',
        task: { ru: "Добавь вкладку «Правила» с двумя строками текста", en: "Add a «Rules» tab with two text lines" }
      }
    ]
  },
  {
    id: "questland",
    icon: "trophy",
    title: { ru: "Настрой регион", en: "Set up a region" },
    desc: { ru: "Сам: фильтр квестов и сообщения входа/выхода в questland.json", en: "Hands-on: quest filter and enter/exit messages in questland.json" },
    level: { ru: "Продвинутый", en: "Advanced" },
    steps: [
      {
        title: { ru: "Открой регионы", en: "Open regions" },
        body: {
          ru: "config/questland.json — поведение зоны: allowedQuestPrefixes (какие квесты доступны внутри), enterAction/exitAction, enterMessages/defaultExitMessage.",
          en: "config/questland.json — zone behavior: allowedQuestPrefixes (which quests work inside), enterAction/exitAction, enterMessages/defaultExitMessage."
        },
        selector: '[data-tour="nav-regions"]',
        task: { ru: "Открой «Регионы (QuestLand)»", en: "Open «Regions (QuestLand)»" },
        waitForClick: true
      },
      {
        title: { ru: "Фильтр квестов", en: "Quest filter" },
        body: {
          ru: "allowedQuestPrefixes: ['sandbox:'] — запись действует для игроков с активным квестом этого префикса (выбирается самый длинный подходящий). Пустой список — запись не применяется вовсе.",
          en: "allowedQuestPrefixes: ['sandbox:'] — the entry applies to players with an active quest of that prefix (the longest matching prefix wins). An empty list disables the entry."
        },
        selector: '[data-tour="main-content"]',
        task: { ru: "Впиши префикс 'sandbox:' в allowedQuestPrefixes", en: "Put the 'sandbox:' prefix into allowedQuestPrefixes" }
      },
      {
        title: { ru: "Вход и выход", en: "Enter and exit" },
        body: {
          ru: "enterAction — команды через ';': discover '{message}' (текст игроку), playsound, addplayerattribute alegacyvsquest:questlandmusic 1. exitAction — симметрично: removeplayerattribute. Сообщения — lang-ключи.",
          en: "enterAction — ';'-separated commands: discover '{message}' (player-facing text), playsound, addplayerattribute alegacyvsquest:questlandmusic 1. exitAction mirrors it: removeplayerattribute. Messages are lang keys."
        },
        task: { ru: "Настрой enterAction с discover-сообщением и звуком", en: "Set up an enterAction with a discover message and a sound" },
        tip: { ru: "Геометрия зоны задаётся не здесь: зоны — это клеймы (land claims), чьи имена стоят ключами в enterMessages; questland.json описывает только поведение.", en: "Zone geometry isn't defined here: the zones are the land claims named as keys in enterMessages; questland.json only describes behavior." }
      }
    ]
  }
];
