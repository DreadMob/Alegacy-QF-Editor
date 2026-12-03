window.runEditorWorkflows = async function ({
  assets, domain, modPath, checks, invoke, query, tour, buttons,
  button, mainText, read, load, check, waitFor, input, setCooldown,
}) {
  const main = () => tour("main-content");
  const field = (value, type = "input") => [...main().querySelectorAll(type)]
    .find(el => el.value === String(value));
  const iconButton = icon => main().querySelector(`button:has(svg.lucide-${icon})`);
  const seed = (path, data) => invoke("create_json_file", { filePath: assets + "/" + path, data });
  const disk = async path => JSON.parse(await read(assets + "/" + path));
  const nav = view => tour("nav-" + view).click();
  const sectionSaveButton = () => [...main().querySelectorAll("button")]
    .find(el => /^Save(?: \(\d+\))?$/.test(el.textContent.trim()) && !el.disabled);

  async function saveSection(label) {
    (await waitFor(sectionSaveButton, "save " + label)).click();
    await waitFor(() => !sectionSaveButton(), label + " saved");
  }

  async function checkQuestHistoryAndFiles() {
    nav("quests");
    (await waitFor(() => tour("quest-create"), "new quest toolbar")).click();
    input(await waitFor(() => tour("quest-id-input"), "new quest ID"), domain + ":workflow-quest");
    input(query('input[placeholder="new-category"]'), "workflow");
    tour("quest-create-confirm").click();
    await waitFor(() => !tour("quest-id-input") && field(domain + ":workflow-quest"), "created quest selected");
    const path = "config/quests/workflow/workflow-quest.json";
    const original = await disk(path);
    check(original.id === domain + ":workflow-quest", "Created quest is missing or has the wrong ID");
    setCooldown(37);
    (await waitFor(() => query('button[title^="Undo"]:enabled'), "Undo for edited quest")).click();
    await waitFor(() => field(original.cooldown), "undo restored original cooldown");
    (await waitFor(() => query('button[title^="Redo"]:enabled'), "Redo for edited quest")).click();
    (await waitFor(() => tour("quest-save"), "save redone quest")).click();
    await waitFor(() => !tour("quest-save"), "quest saved after redo");
    check((await disk(path)).cooldown === 37, "Redo result was not written");
    iconButton("copy").click();
    await waitFor(() => field(domain + ":workflow-quest-copy"), "duplicated quest selected");
    const copyPath = "config/quests/workflow/workflow-quest-copy.json";
    check((await disk(copyPath)).cooldown === 37, "Copied quest dropped the edits");
    iconButton("trash-2").click();
    (await waitFor(() => button("Delete"), "quest deletion confirmation")).click();
    await waitFor(async () => !(await invoke("check_file_exists", { filePath: assets + "/" + copyPath })), "copy removed from disk");
    check((await disk(path)).id === original.id, "Deleting a copy affected the source quest");

    (await waitFor(() => button("old-one"), "legacy quest to delete")).click();
    await waitFor(() => field(domain + ":old-one"), "legacy quest selected");
    iconButton("trash-2").click();
    (await waitFor(() => button("Delete"), "legacy deletion confirmation")).click();
    const legacy = "config/quests/legacy.json";
    const remaining = await waitFor(async () => {
      const entries = await disk(legacy);
      return entries.length === 1 && entries;
    }, "only the selected legacy quest was removed");
    check(remaining[0].id === domain + ":old-two" && remaining[0].cooldown === 34,
      "Sibling in a legacy quest array was modified by delete");
    checks.push("quest creation, undo/redo, duplication and selective deletion on disk");
  }

  async function checkItemFiles() {
    const path = "config/itemconfig/workflow.json";
    await seed(path, { actionItems: [{ id: "original-item", itemCode: "game:stick", name: "Original item" }],
      customFileData: { retained: true } });
    nav("items");
    input(await waitFor(() => field("Original item"), "loaded action item"), "Edited item", "change");
    (await waitFor(() => button("Refresh"), "item refresh")).click();
    await waitFor(() => field("Edited item"), "item draft after Refresh");
    (await waitFor(() => tour("item-save"), "save action item")).click();
    await waitFor(() => !tour("item-save"), "saved action item");
    const edited = await disk(path);
    check(edited.actionItems[0].name === "Edited item" && edited.customFileData?.retained === true,
      "Item save dropped a field outside actionItems");
    const previousConfirm = window.confirm;
    try {
      window.confirm = () => true;
      main().querySelector('button[title="Delete"]').click();
    } finally { window.confirm = previousConfirm; }
    (await waitFor(() => tour("item-save"), "save deletion of last action item")).click();
    await waitFor(() => !tour("item-save"), "last action item removal saved");
    const remaining = await disk(path);
    check(remaining.actionItems.length === 0 && remaining.customFileData?.retained === true,
      "Deleting the last action item must persist without removing the config");
    nav("welcome");
    await waitFor(() => button("Validate"), "home before reopening the item editor");
    nav("items");
    (await waitFor(() => tour("item-create"), "item creation in an empty config")).click();
    input(await waitFor(() => tour("item-id-input"), "new item ID"), "new-workflow-item");
    input(tour("item-code-input"), "game:flint");
    tour("item-create-confirm").click();
    await waitFor(() => !tour("item-id-input") && field("new-workflow-item"), "new action item reloaded");
    const configs = await load("load_items");
    check(configs.length === 1 && configs[0].item.id === "new-workflow-item" && configs[0].item.itemCode === "game:flint",
      "Creating another item restored the deleted record or lost the item code");
    checks.push("item refresh, save, last-item deletion and creation preserve file data");
  }

  async function checkConfigRoundTrip() {
    nav("config-sets");
    const name = await waitFor(() => main().querySelector('input[placeholder="new file name"]'), "new config filename");
    input(name, "workflow");
    main().querySelector('button[title="Create"]').click();
    (await waitFor(() => button("JSON"), "created config JSON")).click();
    const editor = await waitFor(() => main().querySelector("textarea"), "config raw JSON editor");
    input(editor, "{ invalid");
    button("Apply JSON").click();
    await waitFor(() => main().querySelector("textarea") && button("Save").disabled, "invalid config remains unsaved");
    input(editor, "{ enabled: false, note: 'keep this setting', }");
    button("Apply JSON").click();
    (await waitFor(() => button("Save") && !button("Save").disabled && button("Save"), "save valid JSON5")).click();
    await waitFor(() => button("Save").disabled, "saved config");
    const path = "config/nightspawns/workflow.json";
    check((await disk(path)).note === "keep this setting", "JSON5 config update did not persist");
    nav("welcome");
    await waitFor(() => button("Validate"), "home before reopening config");
    nav("config-sets");
    (await waitFor(() => button("JSON"), "reopened config")).click();
    await waitFor(() => main().querySelector("textarea")?.value.includes("keep this setting"), "saved data in reopened raw JSON");
    checks.push("schema config creation, rejection of malformed JSON, JSON5 save and reopening");
  }

  async function checkTradePanels() {
    const shopPath = "config/shops/workflow.json";
    const privatePath = "config/privateshop/workflow.json";
    const quizPath = "config/quizzes/workflow.json";
    const promoPath = "config/promocodes.json";
    const rerollPath = "config/rerollconfig.json";
    await Promise.all([
      seed(shopPath, { shops: [{ shopId: "test-shop", currency: "gold", items: [] }] }),
      seed(privatePath, { id: "private-fixture", categories: [] }),
      seed(quizPath, { id: "test-quiz", questionCount: 9, neededCorrect: 3 }),
      seed(promoPath, { settings: { maxAttemptsPerMinute: 16 }, codes: [] }),
      seed(rerollPath, { rerollGroups: [{ id: "reroll-fixture", name: "Reroll fixture", itemsRequired: 5 }] }),
    ]);
    nav("shops");
    input(await waitFor(() => field("test-shop"), "normal shop"), "changed-shop", "change");
    iconButton("refresh-cw").click();
    await waitFor(() => field("changed-shop"), "shop draft survived Refresh");
    await invoke("save_json_file", { filePath: assets + "/" + quizPath,
      data: { ...(await disk(quizPath)), questionCount: 11 } });
    await saveSection("shop");
    check((await disk(shopPath)).shops[0].shopId === "changed-shop" && (await disk(quizPath)).questionCount === 11,
      "Shop save dropped its draft or rewrote an untouched quiz");

    nav("private-shops");
    input(await waitFor(() => field("private-fixture"), "private shop config is reachable"), "updated-private", "change");
    await saveSection("private shop");
    check((await disk(privatePath)).id === "updated-private", "Private shop ID did not persist");
    nav("reroll");
    input(await waitFor(() => field(5), "reroll group form"), 6, "change");
    await saveSection("reroll");
    check((await disk(rerollPath)).rerollGroups[0].itemsRequired === 6, "Reroll quantity did not persist");

    nav("promo");
    input(await waitFor(() => field(16), "promo code settings form"), 17, "change");
    await saveSection("promo codes");
    check((await disk(promoPath)).settings.maxAttemptsPerMinute === 17, "Promo settings did not persist");

    nav("quiz");
    input(await waitFor(() => field(11), "question count refreshed from disk"), 13, "change");
    await saveSection("quiz");
    check((await disk(quizPath)).questionCount === 13, "Quiz count did not persist");
    checks.push("shop draft refresh, isolated writes and private shop, reroll, promo and quiz screens");
  }

  async function checkSpecializedEditors() {
    button("Experiments").click();
    await waitFor(() => tour("nav-world-events"), "expanded experiments navigation");
    const records = [
      { view: "runes", file: "config/runes/workflow.json", value: domain + ":test-rune", next: domain + ":updated-rune",
        data: { runes: [{ id: domain + ":test-rune", type: "core" }] }, readValue: data => data.runes[0].id },
      { view: "achievements", file: "config/achievements/workflow.json", value: "achievement-fixture", next: "updated-achievement",
        data: { achievements: [{ id: "achievement-fixture", title: "Test achievement", threshold: 1 }] },
        open: () => [...main().querySelectorAll("div.cursor-pointer")].find(el => el.textContent.includes("achievement-fixture")),
        readValue: data => data.achievements[0].id },
      { view: "modifiers", file: "config/modifiers/workflow.json", value: "modifier-fixture", next: "updated-modifier",
        data: { modifiers: [{ key: "modifier-fixture", weight: 2 }] }, readValue: data => data.modifiers[0].key },
      { view: "world-events", file: "config/worldevents/workflow.json", value: "event-fixture", next: "updated-event",
        data: { eventId: "event-fixture", severity: "minor", conditions: [], phases: [] }, readValue: data => data.eventId },
      { view: "seasonpass", file: "config/seasonpass.json", value: "season-fixture", next: "updated-season",
        event: "input", data: { Seasons: [{ SeasonId: "season-fixture" }] }, readValue: data => data.Seasons[0].SeasonId },
      { view: "regions", file: "config/questland.json", value: "region-fixture", next: "updated-region",
        data: { enterMessages: { "region-fixture": "region-welcome" } },
        readValue: data => Object.keys(data.enterMessages)[0] },
      { view: "altars", file: "blocktypes/workflow-altar.json", value: "41", next: "42",
        data: { class: "ALBaseAltarHealing", code: "workflow-altar", attributes: { radius: 41 } },
        readValue: data => data.attributes.radius },
      { view: "names-icons", file: "config/mobdisplaynames.json", value: "Test guard", next: "Updated guard name",
        data: { "editoratlas:new-guard": "Test guard" }, readValue: data => data["editoratlas:new-guard"] },
    ];
    await Promise.all(records.map(record => seed(record.file, record.data)));
    for (const record of records) {
      nav(record.view);
      if (record.open) (await waitFor(record.open, record.view + " record")).click();
      input(await waitFor(() => field(record.value), record.view + " field"), record.next, record.event ?? "change");
      await saveSection(record.view);
      check(String(record.readValue(await disk(record.file))) === record.next, record.view + " did not persist its edit");
    }
    checks.push("runes, achievements, modifiers, world events, season pass, regions, altars and display names save changes");
  }

  async function checkOtherScreensOpen() {
    for (const [view, title] of [
      ["guide", "Guides"], ["progression", "Progress"], ["interface", "Interface (GUI)"],
      ["chaos-arena", "Chaos Arena"], ["runes-config", "Runes config"],
    ]) {
      nav(view);
      await waitFor(() => [...main().querySelectorAll("h1, h2")].some(el => el.textContent.trim() === title),
        title + " screen");
    }
    (await waitFor(() => buttons().find(el => !main().contains(el) && el.textContent.trim() === "Settings"), "Settings toolbar")).click();
    await waitFor(() => main().querySelector("h2")?.textContent.trim() === "Settings", "settings screen");
    (await waitFor(() => button("Browse"), "shape folder picker")).click();
    await waitFor(() => localStorage.getItem("alegacy-vs-path")?.endsWith("fixture-game"), "remembered game assets folder");
    button("Test scan").click();
    await waitFor(() => mainText().includes("Found 1 shapes"), "shape scanner result");
    const shapes = await invoke("scan_shapes", { rootPath: localStorage.getItem("alegacy-vs-path") });
    check(shapes[0]?.domain === "game" && shapes[0]?.path === "game:entity/humanoid/workflow",
      "Shape scanner did not return a game-domain model");
    const activePack = suffix => [...document.querySelectorAll("[title]")].some(el =>
      el.title.replaceAll("\\", "/").endsWith("/" + suffix));
    button("BackupPack").click();
    await waitFor(() => activePack("BackupPack"), "secondary pack selected");
    button("Change Folder").click();
    await waitFor(() => activePack("AtlasPack"), "pack directory selected from a nested folder");
    nav("quests");
    await waitFor(() => mainText().includes("first-quest"), "quests after selecting the pack directory");
    checks.push("all remaining screens open, settings scan asset shapes and resolve a nested pack folder");
  }

  async function checkSnapshotAndExportDiff() {
    nav("patchnotes");
    const label = await waitFor(() => query('input[placeholder="Version label..."]'), "snapshot label");
    input(label, "Before boss adjustment");
    label.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await waitFor(() => button("Before boss adjustment"), "snapshot listed");
    const snapshots = await load("list_snapshots");
    check(snapshots.some(snapshot => snapshot.label === "Before boss adjustment"), "Snapshot was not written");

    const [boss] = await load("load_bosses");
    const hp = boss.data.server.behaviors.find(behavior => behavior.code === "health").maxhealth;
    nav("bosses");
    input(await waitFor(() => field(hp), "boss health field"), 321, "change");
    (await waitFor(() => tour("boss-save"), "boss HP save")).click();
    await waitFor(() => !tour("boss-save"), "boss HP saved");
    nav("patchnotes");
    await waitFor(() => button("Before boss adjustment"), "reloaded snapshot");
    button("Before boss adjustment").click();
    button("Generate").click();
    await waitFor(() => mainText().includes("321") && mainText().includes("new-guard"), "snapshot diff shows boss HP");
    button("Save .md").click();
    const filePath = modPath + "/.snapshots/patchnote-" + new Date().toISOString().slice(0, 10) + ".md";
    await waitFor(() => invoke("check_file_exists", { filePath }), "saved patch notes");
    check((await read(filePath)).includes("321"), "Saved patch notes omitted the change");
    button("Compare with ZIP").click();
    await waitFor(() => mainText().includes("ZIP:") && mainText().includes("321") && mainText().includes("new-guard"),
      "export diff shows boss HP");
    checks.push("snapshot creation, comparison with an export and Markdown output");
  }

  await checkQuestHistoryAndFiles();
  await checkItemFiles();
  await checkConfigRoundTrip();
  await checkTradePanels();
  await checkSnapshotAndExportDiff();
  await checkSpecializedEditors();
  await checkOtherScreensOpen();
  await invoke("export_quest_pack", { modPath, outputPath: modPath + "/../reviewed-pack.zip" });
};
