(() => {
  const { packs } = window.editorTest;
  const domain = "editoratlas";
  const modPath = packs + "/AtlasPack";
  const assets = modPath + "/assets/" + domain;
  const checks = [];
  const browserErrors = [];
  localStorage.setItem("alegacy-lang", "en");
  localStorage.setItem("alegacy-quests-root", packs);
  localStorage.setItem("alegacy-autosave", "false");

  async function invoke(command, args = {}) {
    const response = await fetch("/invoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ command, args }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    return data;
  }
  window.__TAURI_INTERNALS__ = { invoke };
  window.addEventListener("error", event => browserErrors.push(event.message));
  window.addEventListener("unhandledrejection", event => browserErrors.push(String(event.reason)));

  const query = selector => document.querySelector(selector);
  const tour = name => query(`[data-tour="${name}"]`);
  const buttons = () => [...document.querySelectorAll("button")];
  const button = name => buttons().find(el => el.textContent.trim() === name);
  const mainText = () => tour("main-content")?.textContent ?? "";
  const read = filePath => invoke("read_text_file", { filePath });
  const load = command => invoke(command, { modPath });

  function check(condition, message) {
    if (!condition) throw new Error(message);
  }

  async function waitFor(condition, message) {
    const deadline = Date.now() + 7000;
    do {
      const value = await condition();
      if (value) return value;
      await new Promise(resolve => setTimeout(resolve, 25));
    } while (Date.now() < deadline);
    throw new Error("Missing " + message);
  }

  function input(element, value, event = "input") {
    check(element, "Input missing for " + value);
    element.value = value;
    element.dispatchEvent(new Event(event, { bubbles: true }));
  }

  function setCooldown(value) {
    const label = [...document.querySelectorAll("span")].find(el => el.textContent.trim() === "Cooldown");
    input(label?.parentElement.querySelector("input"), value, "change");
  }

  async function createPackAndEntities() {
    await waitFor(() => button("BackupPack"), "initial pack list");
    (await waitFor(() => tour("create-pack"), "pack builder")).click();
    await waitFor(() => tour("pack-template"), "starter pack form");
    input(query("#pack-name-input"), "AtlasPack");
    input(query("#domain-input"), domain);
    if (!tour("pack-template").checked) tour("pack-template").click();
    await waitFor(() => query("#quest-title-input"), "starter quest title");
    input(query("#quest-title-input"), "Five sticks");
    tour("pack-create-confirm").click();
    await waitFor(() => query("h3")?.textContent.toLowerCase().includes("questgiver"), "selected starter NPC");
    button("Preview").click();
    await waitFor(() => mainText().includes("Could you bring me five sticks?"), "localized starter dialogue");

    tour("npc-create").click();
    input(await waitFor(() => tour("npc-code-input"), "NPC creation"), "village-helper");
    tour("npc-create-confirm").click();
    await waitFor(() => query("h3")?.textContent.toLowerCase().includes("village-helper"), "selected new NPC");
    const npcs = await load("load_npcs");
    check(npcs.length === 2, "Both NPCs must reload from disk");
    const giver = npcs.find(npc => npc.code === "questgiver");
    check(giver.quest_giver.quests[0] === `${domain}:first-quest`, "Starter quest assignment was lost");
    for (const npc of npcs) {
      check(npc.data.class === "EntityAgent" && npc.data.client.renderer === "Shape",
        "NPC defaults were missing on disk");
    }

    tour("nav-bosses").click();
    (await waitFor(() => tour("boss-create"), "boss editor")).click();
    input(await waitFor(() => tour("boss-code-input"), "boss form"), "new-guard");
    tour("boss-create-confirm").click();
    await waitFor(() => mainText().includes("new-guard"), "created boss");
    const [boss] = await load("load_bosses");
    check(boss.data.class === "EntityAgent" && boss.data.client.renderer === "Shape" &&
      boss.data.client.shape.base === "game:entity/lore/eidolon/normal", "Invalid boss defaults on disk");
    checks.push("starter pack, localized NPC dialogue, second NPC, and boss creation");

    tour("nav-welcome").click();
    const exportButton = await waitFor(() => buttons().find(el => /Export.*ZIP/i.test(el.textContent)), "ZIP export");
    exportButton.click();
    await waitFor(() => mainText().includes("editor-generated.zip"), "completed ZIP export");
    check(!mainText().includes("Error:"), "ZIP export displayed an error");
    checks.push("real ZIP emitted by the editor");
  }

  async function checkNpcDialogueAndRepair() {
    const npcs = await load("load_npcs");
    const npc = npcs.find(entry => entry.code === "village-helper");
    const linkedDialogue = "config/dialogue/village/questgiver";
    await invoke("create_json_file", {
      filePath: `${assets}/${linkedDialogue}.json`,
      data: { components: [{ code: "start", type: "talk", owner: "npc", text: [{ value: `${domain}:village-greeting` }] }] },
    });
    await invoke("add_localization_key", { modPath, key: `${domain}:village-greeting`, defaultValue: "A different greeting" });
    delete npc.data.class;
    delete npc.data.client.renderer;
    npc.data.client.shape.base = "game:entity/humanoid/trader";
    const conversable = npc.data.server.behaviors.find(behavior => behavior.code === "conversable");
    if (conversable) conversable.dialogue = `${domain}:${linkedDialogue}.json`;
    else npc.data.server.behaviors.push({ code: "conversable", dialogue: `${domain}:${linkedDialogue}.json` });
    await invoke("save_json_file", { filePath: npc.path, data: npc.data });

    tour("nav-npcs").click();
    const npcButton = id => buttons().find(el => [...el.querySelectorAll("span")].some(span => span.textContent === id));
    (await waitFor(() => npcButton("village-helper"), "linked NPC")).click();
    (await waitFor(() => button("Preview"), "dialogue preview")).click();
    await waitFor(() => mainText().includes("A different greeting"), "nested dialogue with same basename");
    check(!mainText().includes("Could you bring me five sticks?"), "Preview picked the other NPC's dialogue");
    (await waitFor(() => tour("npc-save"), "save legacy NPC defaults")).click();
    await waitFor(() => !tour("npc-save"), "legacy NPC saved");
    const repaired = JSON.parse(await read(npc.path));
    check(repaired.class === "EntityAgent" && repaired.client.renderer === "Shape" &&
      repaired.client.shape.base !== "game:entity/humanoid/trader", "Legacy NPC appearance was not repaired on disk");
    npcButton("questgiver").click();
    await waitFor(() => mainText().includes("Could you bring me five sticks?"), "original NPC dialogue after switching");
    checks.push("linked NPC dialogue across selection and legacy appearance repair");
  }

  async function editEncounters() {
    const field = () => query('input[placeholder="albase:ossuaryaltar"]');
    async function createEncounter(id) {
      (await waitFor(() => button("New"), "encounter creation")).click();
      input(await waitFor(() => query('input[placeholder="albase:encounter:my-boss"]'), "encounter ID"), id);
      button("Create").click();
      await waitFor(() => field() && mainText().includes(id), id + " to load");
    }

    tour("nav-encounters").click();
    await createEncounter("original-encounter");
    input(field(), "game:stone-granite");
    query('button[title="Refresh"]').click();
    await waitFor(() => field()?.value === "game:stone-granite" && button("Save (1)"), "draft after refresh");
    await createEncounter("another-encounter");
    await waitFor(() => field()?.value === "", "new empty encounter after creation");
    input(field(), "game:stone-basalt");
    (await waitFor(() => button("Save (2)"), "save both encounters")).click();
    await waitFor(() => !button("Save (2)") && !button("Save (1)"), "both drafts saved");

    const stored = await load("load_encounters");
    check(stored.find(entry => entry.data.encounterId === "original-encounter")?.data.activationBlock === "game:stone-granite",
      "Refresh or creation erased the original encounter");
    check(stored.find(entry => entry.data.encounterId === "another-encounter")?.data.activationBlock === "game:stone-basalt",
      "Second encounter did not save");

    input(field(), "game:stone-slate");
    await waitFor(() => button("Save (1)"), "dirty encounter");
    button("BackupPack").click();
    (await waitFor(() => button("Stay"), "pack switch warning")).click();
    check(field().value === "game:stone-slate", "Cancelling pack switch dropped the draft");
    button("BackupPack").click();
    (await waitFor(() => button("Leave without saving"), "discard first draft")).click();
    await waitFor(() => [...document.querySelectorAll("[title]")].some(el =>
      el.title.replaceAll("\\", "/") === packs + "/BackupPack") && !field(), "second pack loaded");
    await createEncounter("backup-encounter");
    input(field(), "game:stone-limestone");
    await waitFor(() => button("Save (1)"), "dirty second pack");
    tour("nav-quests").click();
    const leave = await waitFor(() => button("Leave without saving"), "second pack warning");
    const dialog = leave.parentElement.parentElement.textContent;
    check(dialog.includes("backup-encounter.json") && !dialog.includes("another-encounter.json"), "Stale discarded files in the dialog");
    leave.click();
    await waitFor(() => !button("Leave without saving") && tour("quest-create"), "quest editor opened in second pack");
    button("AtlasPack").click();
    await waitFor(() => mainText().includes("first-quest"), "starter quest reopened");
    checks.push("encounter drafts across refresh, creation, and pack switching");
  }

  async function editQuestsAndValidate() {
    async function selectQuest(id) {
      (await waitFor(() => button(id), id + " in quest list")).click();
      await waitFor(() => [...tour("main-content").querySelectorAll('input[type="text"]')]
        .some(el => el.value === `${domain}:${id}`), id + " selected");
    }

    const legacy = assets + "/config/quests/legacy.json";
    await invoke("create_json_file", {
      filePath: legacy,
      data: [
        { id: `${domain}:old-one`, cooldown: 0 },
        { id: `${domain}:old-two`, cooldown: 0 },
      ],
    });
    tour("nav-welcome").click();
    (await waitFor(() => button("Import JSON"), "quest import")).click();
    await waitFor(() => mainText().includes("precision.json"), "successful quest import");
    tour("nav-quests").click();
    await selectQuest("old-one");
    setCooldown(12);
    await selectQuest("old-two");
    setCooldown(34);
    await selectQuest("precision");
    setCooldown(42);
    (await waitFor(() => tour("quest-save"), "save all quests")).click();
    await waitFor(() => !tour("quest-save"), "quest save completion");
    const old = JSON.parse(await read(legacy));
    check(old[0].cooldown === 12 && old[1].cooldown === 34, "Saving legacy quest array drafts lost an edit");
    const precision = (await load("load_quests")).find(entry => entry.data.id === `${domain}:precision`);
    check(precision?.data.cooldown === 42 && (await read(precision.path)).includes("9007199254740993"),
      "Browser-to-Rust round trip rounded an untouched integer");
    const autosave = buttons().find(el => el.title === "Auto-save OFF");
    check(autosave, "Auto-save toggle missing");
    autosave.click();
    setCooldown(73);
    await waitFor(async () => JSON.parse(await read(precision.path)).cooldown === 73, "auto-save on disk");
    buttons().find(el => el.title === "Auto-save ON")?.click();
    checks.push("legacy array editing, exact integers, manual save, and autosave on disk");

    await invoke("create_json_file", { filePath: assets + "/itemtypes/actual-reward.json", data: { code: "actual-reward" } });
    tour("nav-welcome").click();
    (await waitFor(() => button("Validate"), "home validation")).click();
    const missing = `References unknown item code: "${domain}:missing-reward"`;
    const valid = `References unknown item code: "${domain}:actual-reward"`;
    await waitFor(() => mainText().includes(missing), "genuinely missing reward on Home");
    check(!mainText().includes(valid), "Home validation rejected an existing pack asset");
    tour("nav-localization").click();
    (await waitFor(() => tour("loc-tab-validate"), "validation panel")).click();
    const group = await waitFor(() => [...document.querySelectorAll("div.cursor-pointer")]
      .find(el => el.querySelector("span")?.textContent === "Quests" && el.querySelector("svg.lucide-chevron-right")),
    "quest warnings");
    group.click();
    await waitFor(() => mainText().includes(missing), "genuinely missing reward in Panel");
    check(!mainText().includes(valid), "Validation panel rejected an existing pack asset");
    checks.push("home and localization validation use actual pack assets");
  }

  async function editFilteredJournal() {
    await invoke("add_localization_key", { modPath, key: `${domain}:journal-one`, defaultValue: "First entry" });
    await invoke("add_localization_key", { modPath, key: `${domain}:journal-two`, defaultValue: "Second entry" });
    tour("nav-welcome").click();
    await waitFor(() => button("Validate"), "home before reloading localization");
    tour("nav-localization").click();
    const journal = await waitFor(() => buttons().find(el => /^Journal \(\d+\)$/.test(el.textContent.trim())), "journal tab");
    journal.click();
    const filter = await waitFor(() => [...tour("main-content").querySelectorAll("input")]
      .find(el => el.placeholder.toLowerCase().includes("quest")), "journal search");
    input(filter, "journal-two");
    await waitFor(() => {
      const editor = [...tour("main-content").querySelectorAll("textarea")].find(el => el.value === "Second entry");
      if (!editor) return false;
      input(editor, "Updated second entry", "change");
      return true;
    }, "filtered journal entry");
    (await waitFor(() => tour("loc-save"), "journal save")).click();
    await waitFor(() => !tour("loc-save"), "journal saved");
    const languages = await load("load_localization");
    check(languages.every(file => file.data["journal-one"] === "First entry") &&
      languages.some(file => file.data["journal-two"] === "Updated second entry"), "Filtered edit targeted the wrong entry");
    checks.push("filtered journal edits save to the intended localization key");
  }

  async function run() {
    try {
      await createPackAndEntities();
      await checkNpcDialogueAndRepair();
      await editEncounters();
      await editQuestsAndValidate();
      await editFilteredJournal();
      await window.runEditorWorkflows({
        assets, domain, modPath, checks, invoke, query, tour, buttons,
        button, mainText, read, load, check, waitFor, input, setCooldown,
      });
      check(!browserErrors.length, browserErrors.join("\n"));
      return { checks };
    } catch (error) {
      return { error: error.stack + "\n" + mainText().slice(-800) + "\n" + browserErrors.join("\n") };
    }
  }

  window.addEventListener("DOMContentLoaded", async () => {
    const result = await run();
    await fetch("/result", { method: "POST", body: JSON.stringify(result) });
  });
})();
