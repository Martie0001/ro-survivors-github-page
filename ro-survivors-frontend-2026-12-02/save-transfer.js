import { validStandalonePresets, validStandaloneStageRecords } from "./standalone-content.js";
import { STANDALONE_TOWER_RESUME_WINDOW } from "./standalone-tower.js";
import { installSnapshotUI } from "./snapshot-ui.js";

const format = "ro-survivors-save";
const version = 1;
const maxFileBytes = 16 * 1024 * 1024;
const charactersKey = "ro-survivors.characters.v1";
const accountKey = "ro-survivors.account.v1";
const petsKey = "ro-survivors.pets.v1";
const achievementsKey = "ro-survivors.achievements.v1";
const cosmeticsKey = "ro-survivors.cosmetics.v1";
const runPrefix = "ro-survivors.run.v1.";
const seenPrefix = "ro-survivors.stages-seen.v1.";
const progressKeys = new Set([charactersKey, accountKey, petsKey, achievementsKey, cosmeticsKey]);
const characterKey = /^ro-survivors\.(?:run|stages-seen)\.v1\.[\w-]{1,40}$/;
const unsafeKeys = new Set(["__proto__", "constructor", "prototype"]);
const isProgressKey = key => progressKeys.has(key) || characterKey.test(key);
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isCountMap = value => isRecord(value) && Object.values(value).every(isCount);

function readProgress(storage) {
  const entries = new Map();
  for (const key of Object.keys(storage)) {
    if (isProgressKey(key)) entries.set(key, storage.getItem(key));
  }
  return entries;
}

function makeSave(entries) {
  const data = Object.fromEntries([...entries].map(([key, value]) => [key, JSON.parse(value)]));
  data[charactersKey] ??= [];
  return {format, version, exportedAt: new Date().toISOString(), data};
}

function validGear(item) {
  return isRecord(item) && typeof item.uid === "string" && isCount(item.itemId)
    && Array.isArray(item.cards) && item.cards.every(card => card === null || isCount(card))
    && (item.affixes === undefined || Array.isArray(item.affixes))
    && (item.jewels === undefined || Array.isArray(item.jewels));
}

function validAccount(account) {
  return isRecord(account) && ["cards", "materials", "jewels"].every(key =>
    account[key] === undefined || isCountMap(account[key]))
    && ["kafra", "dust"].every(key => account[key] === undefined || isCount(account[key]))
    && (account.inventory === undefined || Array.isArray(account.inventory) && account.inventory.every(validGear))
    && (account.unlocks === undefined || Array.isArray(account.unlocks))
    && (account.standalonePresets === undefined || validStandalonePresets(account.standalonePresets))
    && (account.standalonePetAccessories === undefined || (
      Array.isArray(account.standalonePetAccessories)
      && account.standalonePetAccessories.every(id => typeof id === "string" && /^[a-z0-9_]{1,80}$/.test(id) && !unsafeKeys.has(id))
      && new Set(account.standalonePetAccessories).size === account.standalonePetAccessories.length
    ))
    && (account.standaloneFestivalCosmetics === undefined || (
      Array.isArray(account.standaloneFestivalCosmetics)
      && account.standaloneFestivalCosmetics.every(id => isCount(id) && id > 0)
      && new Set(account.standaloneFestivalCosmetics).size === account.standaloneFestivalCosmetics.length
    ))
    && (account.standaloneArenaMail === undefined || (
      isRecord(account.standaloneArenaMail)
      && isCount(account.standaloneArenaMail.at)
      && ["read", "claimed", "deleted"].every(key => typeof account.standaloneArenaMail[key] === "boolean")
      && (!account.standaloneArenaMail.deleted || account.standaloneArenaMail.claimed)
    ));
}

function validCharacter(character, rules) {
  return isRecord(character)
    && typeof character.id === "string" && /^[\w-]{1,40}$/.test(character.id)
    && typeof character.name === "string" && /^[\p{L}\p{N} _-]{2,16}$/u.test(character.name)
    && typeof character.job === "string" && rules.isJob(character.job)
    && isCount(character.slot) && character.slot < rules.maxCharacters
    && (character.level === undefined || isCount(character.level) && character.level > 0)
    && (character.jobLevel === undefined || isCount(character.jobLevel) && character.jobLevel > 0)
    && isRecord(character.look) && ["m", "f"].includes(character.look.gender)
    && ["hair", "hairColor", "cloth"].every(key => isCount(character.look[key]))
    && isRecord(character.record)
    && (character.record.standaloneStages === undefined || validStandaloneStageRecords(character.record.standaloneStages))
    && (character.equipped === undefined || isRecord(character.equipped))
    && (character.stagesCleared === undefined || Array.isArray(character.stagesCleared))
    && validAccount(character);
}

function validRun(run, isStage) {
  return isRecord(run) && run.v === 1 && typeof run.stage === "string" && isStage(run.stage)
    && Number.isFinite(run.time) && run.time >= 0
    && isRecord(run.player) && ["x", "y"].every(key => Number.isFinite(run.player[key]))
    && isRecord(run.charExp)
    && ["slots", "weapons", "passives", "passiveRank", "runItems", "runLoot", "runCards", "bosses", "pickups"]
      .every(key => Array.isArray(run[key]))
    && run.weapons.every(weapon => isRecord(weapon) && typeof weapon.id === "string" && Array.isArray(weapon.history))
    && ["passives", "passiveRank", "runItems", "killsBy", "dmgLog", "dmgSince", "dmgMax"]
      .every(key => run[key] === undefined || Array.isArray(run[key]) && run[key].every(Array.isArray))
    && run.runItems.every(([, item]) => isRecord(item) && Array.isArray(item.vals))
    && ["bosses", "pickups", "runLoot"].every(key => run[key].every(isRecord))
    && ["runEggs", "mvpsKilled", "runJewels", "runBalls"].every(key => run[key] === undefined || Array.isArray(run[key]));
}

// Summarize both directions using the same saved data, including account-wide
// additions and the tower checkpoint stored inside the character record.
export function describeStandaloneSave(data, now = Date.now()) {
  const characters = data[charactersKey] ?? [], account = data[accountKey];
  const inventory = account?.inventory ?? characters.flatMap(character => character.inventory ?? []);
  const cardStores = account?.cards ? [account.cards] : characters.map(character => character.cards ?? {});
  const towerRuns = characters.filter(character => {
    const s = character.standaloneTower?.session;
    return s?.mode === "score" && ["active", "suspended"].includes(s.status) && !s.resumed &&
      !!s.checkpoint && isCount(s.saved) && now - s.saved <= STANDALONE_TOWER_RESUME_WINDOW;
  }).length;
  const mail = account?.standaloneArenaMail;
  return {
    inventory, characters: characters.length,
    runs: characters.filter(character => data[runPrefix + character.id]).length,
    towerRuns,
    recordedStages: characters.reduce((sum, character) => {
      const records = character.record?.standaloneStages;
      return sum + (validStandaloneStageRecords(records) ? Object.keys(records).length : 0);
    }, 0),
    cards: cardStores.flatMap(Object.values).reduce((total, amount) => total + amount, 0),
    socketedCards: inventory.reduce((total, item) => total + (item.cards ?? []).filter(Boolean).length, 0),
    pets: Object.keys(data[petsKey]?.pets ?? {}).length,
    cosmetics: new Set([...(data[cosmeticsKey]?.owned ?? []), ...(account?.standaloneFestivalCosmetics ?? [])]).size,
    presets: Object.values(account?.standalonePresets ?? {}).reduce((sum, rows) => sum + rows.length, 0),
    pendingMail: mail && !mail.deleted && !mail.claimed ? 1 : 0,
    kafra: account?.kafra ?? 0,
    jewels: Object.values(account?.jewels ?? {}).reduce((sum, count) => sum + count, 0),
    towerBest: Math.max(0, ...characters.map(c => isCount(c.endless?.best) ? c.endless.best : 0)),
  };
}

export function readSave(text, rules) {
  const save = JSON.parse(text.replace(/^\uFEFF/, ""), (key, value) => {
    if (unsafeKeys.has(key)) throw new Error("Invalid save key");
    return value;
  });
  if (!isRecord(save) || save.format !== format || save.version !== version
      || typeof save.exportedAt !== "string" || !Number.isFinite(Date.parse(save.exportedAt))
      || !isRecord(save.data)) throw new Error("Invalid save header");

  const data = save.data;
  const characters = data[charactersKey];
  if (!Array.isArray(characters) || characters.length > rules.maxCharacters
      || !characters.every(character => validCharacter(character, rules))) throw new Error("Invalid characters");
  const ids = new Set(characters.map(character => character.id));
  if (ids.size !== characters.length || new Set(characters.map(character => character.slot)).size !== characters.length) {
    throw new Error("Duplicate characters or slots");
  }
  for (const [key, value] of Object.entries(data)) {
    if (key === charactersKey) continue;
    if (!isProgressKey(key)) throw new Error("Unknown save entry");
    if (key === accountKey && !validAccount(value)) throw new Error("Invalid inventory");
    if (key === petsKey && (!isRecord(value) || !isRecord(value.pets))) throw new Error("Invalid pets");
    if (key === achievementsKey && !isRecord(value)) throw new Error("Invalid achievements");
    if (key === cosmeticsKey && (!isRecord(value) || !Array.isArray(value.owned) || !isRecord(value.worn))) {
      throw new Error("Invalid cosmetics");
    }
    if (key.startsWith(runPrefix) && !validRun(value, rules.isStage)) throw new Error("Invalid suspended run");
    if (key.startsWith(seenPrefix) && (!Array.isArray(value) || !value.every(stage => typeof stage === "string"))) {
      throw new Error("Invalid stage history");
    }
  }
  return save;
}

// Keep the original account, characters and run checkpoints together when a
// quota/security failure interrupts an import. A no-op storage write is also
// treated as a failure; callers must not announce an incomplete import.
function replaceProgress(storage, previous, data) {
  const next = new Map(Object.entries(data).map(([key, value]) => [key, JSON.stringify(value)]));
  const changedKeys = new Set([...previous.keys(), ...next.keys()].filter(key => previous.get(key) !== next.get(key)));
  const write = (key, value) => {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
    if (storage.getItem(key) !== value) throw new Error("Save storage verification failed");
  };
  try {
    for (const key of changedKeys) write(key, null);
    for (const key of changedKeys) if (next.has(key)) write(key, next.get(key));
  } catch (cause) {
    let rollbackFailed = false;
    for (const key of changedKeys) {
      try {
        const original = previous.get(key) ?? null;
        if (storage.getItem(key) !== original) write(key, original);
      } catch { rollbackFailed = true; }
    }
    const error = new Error("Save import failed", { cause });
    error.rollbackFailed = rollbackFailed;
    throw error;
  }
}

function prepareDownload(save, prefix) {
  const blob = new Blob([JSON.stringify(save, null, 2)], {type: "application/json"});
  const url = URL.createObjectURL(blob);
  const date = save.exportedAt.replace(/[:.]/g, "-");
  const link = document.createElement("a");
  link.href = url;
  link.download = `ro-survivors-${prefix}-${date}.json`;
  return {link, url};
}

function download(link) {
  const trigger = link.cloneNode();
  trigger.hidden = true;
  document.body.appendChild(trigger);
  try {
    trigger.click();
  } finally {
    trigger.remove();
  }
}

export { replaceProgress as replaceStandaloneProgress };

export function installSaveTransfer({translate, dialog, describeCharacter, describeEquipment, refresh, ...rules}) {
  const actions = document.getElementById("save-transfer-actions");
  if (!actions) return;
  const exportButton = document.getElementById("save-export");
  const importButton = document.getElementById("save-import");
  const input = document.getElementById("save-import-file");
  const isSelecting = () => !document.getElementById("charselect").classList.contains("hidden");
  const exportTitle = () => translate("Exportar partida", "Export save", "匯出存檔", "Exportar save", "セーブを書き出す");
  const importTitle = () => translate("Importar partida", "Import save", "匯入存檔", "Importar save", "セーブを読み込む");
  const okay = () => translate("Vale", "OK", "確定", "OK", "OK");
  let backupUrl;

  function showMessage(title, message, backup) {
    dialog(title, "", [{label: okay(), primary: true}]);
    const body = document.getElementById("npc-text");
    const note = document.createElement("p");
    note.textContent = message;
    body.appendChild(note);
    if (backup) {
      backup.textContent = translate("Descargar respaldo", "Download backup", "下載原有存檔備份", "Baixar backup", "バックアップをダウンロード");
      body.appendChild(backup);
    }
  }

  function importSave(save) {
    if (!isSelecting()) return;
    let backup;
    try {
      const previous = readProgress(localStorage);
      if (backupUrl) URL.revokeObjectURL(backupUrl);
      const file = prepareDownload(makeSave(previous), "backup");
      backupUrl = file.url;
      backup = file.link;
      download(backup);
      replaceProgress(localStorage, previous, save.data);
    } catch (error) {
      console.error("Import save", error);
      const message = error?.rollbackFailed
        ? translate(
          "La importación falló y no se pudo restaurar todo. Conserva el respaldo antes de continuar.",
          "Import failed and some original progress may not have been restored. Keep the backup before continuing.",
          "匯入失敗，部分原有進度可能未能還原。請保留備份，恢復存檔前不要繼續遊玩。",
          "A importação falhou e parte do progresso pode não ter sido restaurada. Guarde o backup.",
          "読み込みに失敗し、一部の進行状況を復元できなかった可能性があります。バックアップを保管してください。")
        : translate(
          "No se pudo importar la partida. Se conservó la partida anterior.",
          "Import failed. Previous progress was preserved.",
          "無法匯入存檔，原有進度已保留。",
          "A importação falhou. O progresso anterior foi preservado.",
          "読み込みに失敗しました。以前の進行状況は保持されました。");
      showMessage(importTitle(), message, backup);
      return;
    }
    refresh();
    showMessage(importTitle(), translate("Partida importada.", "Save imported.", "存檔已匯入。", "Save importado.", "セーブを読み込みました。"), backup);
  }

  function exportSave(save) {
    if (!isSelecting()) return;
    const file = prepareDownload(save, "save");
    try {
      download(file.link);
    } finally {
      setTimeout(() => URL.revokeObjectURL(file.url), 60_000);
    }
  }

  function exportError(error) {
    console.error("Export save", error);
    showMessage(exportTitle(), translate("No se pudo exportar la partida.", "The save could not be exported.", "無法匯出存檔。", "Não foi possível exportar o save.", "セーブを書き出せませんでした。"));
  }

  function preview(save, exporting) {
    const characters = save.data[charactersKey];
    const stats = describeStandaloneSave(save.data);
    const confirm = exporting ? {
      label: translate("Descargar JSON", "Download JSON", "下載 JSON", "Baixar JSON", "JSON をダウンロード"),
      primary: true,
      run: () => {
        try {
          exportSave(save);
        } catch (error) {
          exportError(error);
        }
      },
    } : {
      label: translate("Respaldar e importar", "Back up and import", "備份並匯入", "Fazer backup e importar", "バックアップして読み込む"),
      primary: true,
      run: () => importSave(save),
    };
    dialog(exporting ? exportTitle() : importTitle(), "", [
      {label: translate("Cancelar", "Cancel", "取消", "Cancelar", "キャンセル")},
      confirm,
    ]);
    const body = document.getElementById("npc-text");
    const date = document.createElement("p");
    date.textContent = translate("Fecha del respaldo", "Save date", "存檔時間", "Data do save", "保存日時") +
      " · " + new Date(save.exportedAt).toLocaleString(document.documentElement.lang);
    body.appendChild(date);
    const count = document.createElement("p");
    const counts = [
      [translate("Personajes", "Characters", "角色", "Personagens", "キャラクター"), characters.length],
      [translate("Partidas en curso", "Suspended runs", "未完成的關卡", "Partidas em andamento", "中断中のプレイ"), stats.runs],
      [translate("Torre suspendida", "Suspended tower runs", "無盡塔續玩", "Torre suspensa", "中断中の塔"), stats.towerRuns],
      [translate("Registros de etapas", "Stage records", "個人關卡紀錄", "Registros de fases", "ステージ記録"), stats.recordedStages],
    ];
    count.textContent = counts.map(([label, total]) => `${label} ${total}`).join(" · ");
    body.appendChild(count);

    const sorted = [...characters].sort((left, right) => left.slot - right.slot);
    const inventory = stats.inventory;
    const overview = document.createElement("p");
    overview.className = "save-preview-overview";
    overview.textContent = [
      [translate("Piezas de equipo", "Gear pieces", "裝備", "Peças de equipamento", "装備"), inventory.length],
      [translate("Cartas", "Cards", "卡片", "Cartas", "カード"), stats.cards],
      [translate("Cartas equipadas", "Socketed cards", "已鑲嵌卡片", "Cartas equipadas", "装着カード"), stats.socketedCards],
      [translate("Mascotas", "Pets", "寵物", "Pets", "ペット"), stats.pets],
      [translate("Cosméticos", "Cosmetics", "外觀", "Cosméticos", "外見"), stats.cosmetics],
      [translate("Presets", "Presets", "配裝", "Predefinições", "プリセット"), stats.presets],
      [translate("Correo pendiente", "Pending reward mail", "待領獎勵郵件", "Correio pendente", "未受取報酬"), stats.pendingMail],
      [translate("Puntos Kafra", "Kafra Points", "卡普拉點數", "Pontos Kafra", "カプラポイント"), stats.kafra],
      [translate("Gemas", "Jewels", "寶石", "Gemas", "宝石"), stats.jewels],
      [translate("Mejor piso", "Highest tower floor", "最高塔樓層", "Melhor andar", "最高階"), stats.towerBest],
    ].map(([label, total]) => `${label} ${total.toLocaleString()}`).join(" · ");
    body.appendChild(overview);
    const entries = document.createElement("div");
    entries.className = "save-preview-characters";
    for (const [index, character] of sorted.entries()) {
      const details = document.createElement("details");
      details.open = index === 0;
      const heading = document.createElement("summary");
      heading.textContent = `${character.name} · ${describeCharacter(character)} · Base Lv ${character.level ?? 1} · Job Lv ${character.jobLevel ?? 1}`;
      details.appendChild(heading);
      const records = character.record?.standaloneStages;
      if (validStandaloneStageRecords(records) && Object.keys(records).length) {
        const recordSummary = document.createElement("p");
        recordSummary.textContent = translate("Registros de etapas", "Stage records", "個人關卡紀錄", "Registros de fases", "ステージ記録") + " · " + Object.keys(records).length;
        details.appendChild(recordSummary);
      }
      const equipped = describeEquipment(character, inventory);
      const itemList = document.createElement("ul");
      for (const text of equipped.length ? equipped : [
        translate("Sin equipo puesto", "No equipment worn", "未穿戴裝備", "Sem equipamento equipado", "装備なし"),
      ]) {
        const item = document.createElement("li");
        item.textContent = text;
        itemList.appendChild(item);
      }
      details.appendChild(itemList);
      entries.appendChild(details);
    }
    body.appendChild(entries);
    if (exporting) return;
    const note = document.createElement("p");
    note.textContent = translate(
      "Se descargará una copia y después se reemplazará la partida de este navegador.",
      "A backup will download before the save in this browser is replaced.",
      "確認後會先下載備份，再取代這個瀏覽器的存檔。",
      "Um backup será baixado antes de substituir o save neste navegador.",
      "このブラウザーのセーブを置き換える前に、バックアップをダウンロードします。",
    );
    body.appendChild(note);
  }

  function updateLabels() {
    exportButton.textContent = exportTitle();
    importButton.textContent = importTitle();
  }

  installSnapshotUI({actions,isSelecting,
    read:()=>makeSave(readProgress(localStorage)),
    validate:save=>{const text=JSON.stringify(save);if(new Blob([text]).size>maxFileBytes)throw Error("Save too large");return readSave(text,rules);},
    restore:save=>{replaceStandaloneProgress(localStorage,readProgress(localStorage),save.data);refresh();},
  });
  updateLabels();
  window.addEventListener("ro-lang", updateLabels);
  actions.classList.remove("hidden");
  exportButton.onclick = () => {
    try {
      preview(makeSave(readProgress(localStorage)), true);
    } catch (error) {
      exportError(error);
    }
  };
  importButton.onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    importButton.disabled = true;
    try {
      if (file.size > maxFileBytes) throw new Error("Save file is too large");
      const save = readSave(await file.text(), rules);
      if (isSelecting()) preview(save, false);
    } catch (error) {
      console.error("Read save", error);
      if (isSelecting()) {
        showMessage(importTitle(), translate("Elige un archivo JSON de RO Survivors compatible.", "Choose a compatible RO Survivors JSON save.", "請選擇相容的 RO Survivors JSON 存檔。", "Escolha um save JSON compatível de RO Survivors.", "対応する RO Survivors の JSON セーブを選んでください。"));
      }
    } finally {
      importButton.disabled = false;
    }
  };
}
