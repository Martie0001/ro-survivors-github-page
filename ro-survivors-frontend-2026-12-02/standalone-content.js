// Audited, fully registered items that had no local acquisition route when the
// shop opened. The knuckles and katars now also drop (standalone-weapon-drops.js).
// Waghnak (1801), retired ores and the in-run Artifact identities stay excluded.
export const STANDALONE_GEAR_IDS = Object.freeze([
  5038, 2299, 2256, 5013, 2234, 2311, 2353, 2367, 2515, 2507, 2418,
  2419, 2115, 2614, 2678, 2679, 1124, 1131, 1138, 1466, 1722, 1734,
  1504, 1519, 1528, 1222, 1250, 1253, 1261, 1265, 1304, 1370, 13301,
  13303, 13001, 13156, 13160, 1252, 1254, 1256, 1262, 1803, 1805, 1809,
  1812, 1813, 1550, 1553, 1555, 1557, 1558, 1901, 1905, 1909, 1913,
  1950, 1954, 1958, 1964, 1217, 13006, 2322, 2527,
  // Lantern Festival variants with complete native definitions and icons, but
  // no current monster/story acquisition route (including Pyramid).
  1118, 1209, 1213, 1352, 1409, 1461, 1506, 2227, 2506, 2623, 2625, 5167, 13435,
  // Waghnak uses its native Taekwon definition with no weapon type, just as
  // the native story reward 1806 does. A missing sprite is not a new wtype.
  1801,
]);
export const STANDALONE_CARD_IDS = Object.freeze([4003, 4007, 4085, 4143, 4144]);

// Local stage progression uses the shipped wave pools instead of a single
// mixed pool. Tactical reinforcements use existing enemies, stats and loot.
export const STANDALONE_STAGE_ENCOUNTERS = Object.freeze({
  prontera: Object.freeze([
    {from:210,to:240,leader:"savage_babe",name:"小野豬群突襲 / Savage Babe Charge"},
    {from:345,to:375,leader:"hornet",name:"蜂群增援 / Hornet Swarm"},
    {from:645,to:675,leader:"baby_desert_wolf",name:"沙漠幼狼追擊 / Desert Wolf Hunt"},
  ].map(Object.freeze)),
  sewer: Object.freeze([
    {from:90,to:120,leader:"tarou",name:"白鼠伏擊 / Tarou Ambush"},
    {from:315,to:345,leader:"thief_bug_female",name:"母盜蟲增援 / Thief Bug Reinforcements"},
    {from:525,to:555,leader:"cramp",name:"毒鼠追擊 / Cramp Pursuit"},
  ].map(Object.freeze)),
  sunken: Object.freeze([
    {from:105,to:135,leader:"whisper",name:"幽靈突襲 / Whisper Ambush"},
    {from:270,to:300,leader:"pirate_skel",name:"海盜骷髏登船 / Pirate Skeleton Boarding"},
    {from:645,to:675,leader:"sword_fish",name:"劍魚反攻 / Sword Fish Counterattack"},
  ].map(Object.freeze)),
  byalan: Object.freeze([
    {from:105,to:135,leader:"marse",name:"烏賊伏擊 / Marse Ambush"},
    {from:315,to:345,leader:"phen",name:"馬克魚突襲 / Phen Raid"},
    {from:645,to:675,leader:"merman",name:"人魚增援 / Merman Reinforcements"},
  ].map(Object.freeze)),
  payon: Object.freeze([
    {from:120,to:150,leader:"snake",name:"蛇群伏擊 / Snake Ambush"},
    {from:435,to:465,leader:"dragon_tail",name:"蜻蜓突襲 / Dragon Tail Raid"},
    {from:885,to:915,leader:"nine_tail",name:"九尾狐追擊 / Nine Tail Pursuit"},
  ].map(Object.freeze)),
  payon_cave: Object.freeze([
    {from:120,to:150,leader:"skel_archer",name:"骷髏弓兵伏擊 / Skeleton Archer Ambush"},
    {from:405,to:435,leader:"bon_gun",name:"殭屍增援 / Bongun Reinforcements"},
    {from:885,to:915,leader:"nine_tail",name:"九尾狐反攻 / Nine Tail Counterattack"},
  ].map(Object.freeze)),
  louyang: Object.freeze([
    {from:105,to:135,leader:"kapha",name:"河童突襲 / Kapha Raid"},
    {from:375,to:405,leader:"iron_fist",name:"鐵拳增援 / Iron Fist Reinforcements"},
    {from:885,to:915,leader:"chung_e",name:"妖仙女追擊 / Chung E Pursuit"},
  ].map(Object.freeze)),
  geffen: Object.freeze([
    {from:75,to:105,leader:"petite_sky",name:"飛龍突襲 / Petite Air Raid"},
    {from:135,to:165,leader:"argos",name:"蜘蛛伏擊 / Argos Ambush"},
    {from:245,to:275,leader:"kobold_archer",name:"犬妖弓兵增援 / Kobold Archers"},
    {from:405,to:435,leader:"kobold_3",name:"犬妖精英反攻 / Kobold Counterattack"},
  ].map(Object.freeze)),
  goblin_camp: Object.freeze([
    {from:75,to:105,leader:"goblin_3",name:"哥布靈巡邏隊 / Goblin Patrol"},
    {from:135,to:165,leader:"goblin_4",name:"哥布靈伏擊 / Goblin Ambush"},
    {from:245,to:275,leader:"goblin_archer",name:"哥布靈弓兵增援 / Goblin Archers"},
    {from:330,to:360,leader:"goblin_5",name:"哥布靈精英反攻 / Goblin Counterattack"},
  ].map(Object.freeze)),
  // The king's native descent windows begin at 180, 360 and 540 s.
  // Reinforce the arena between duels, never during its spawn-hold phases.
  goblin_throne: Object.freeze([
    {from:60,to:90,leader:"goblin_2_t",name:"王座衛隊集結 / Royal Guard Muster"},
    {from:120,to:150,leader:"goblin_archer_t",name:"王座弓兵增援 / Royal Archer Reinforcements"},
    {from:270,to:300,leader:"goblin_4_t",name:"王座精英反攻 / Royal Guard Counterattack"},
    {from:450,to:480,leader:"goblin_steam",name:"蒸氣哥布靈突襲 / Steamrider Assault"},
  ].map(Object.freeze)),
});
function localStageEncounters(game, standalone) {
  return standalone && !game.coop && !game.isStory && !game.script?.story
    && !game.script?.arena && (!game.script?.throne || game.stageId === "goblin_throne")
    && Object.hasOwn(STANDALONE_STAGE_ENCOUNTERS, game.stageId)
    ? STANDALONE_STAGE_ENCOUNTERS[game.stageId] : null;
}
export function standaloneWavePool(game, wave, standalone) {
  const pyramid = standalone && game.stageId === "pyramid" && !game.coop
    && !game.isStory && !game.script?.story && !game.script?.arena;
  return pyramid || localStageEncounters(game, standalone) ? wave.pool : game.mixPool ?? wave.pool;
}
// A checkpoint must not restart an elite reinforcement cooldown when the
// player resumes partway through the same native wave window.
export function snapshotStandaloneEncounter(game, standalone) {
  const windows = localStageEncounters(game, standalone);
  const cue = windows?.find(row => row.from === game.localEncounterKey);
  if (!cue || !Number.isFinite(game.waveTime) || game.waveTime < cue.from || game.waveTime >= cue.to) return {};
  const lastAt = game.localEncounterLastAt;
  if (lastAt !== -Infinity && (!Number.isFinite(lastAt) || lastAt < cue.from
      || lastAt >= cue.to || lastAt > game.waveTime)) return {};
  return { standaloneEncounter: { from: cue.from, lastAt: lastAt === -Infinity ? null : lastAt } };
}
export function restoreStandaloneEncounter(game, snapshot, standalone) {
  const windows = localStageEncounters(game, standalone);
  const saved = snapshot?.standaloneEncounter;
  const cue = windows?.find(row => row.from === saved?.from);
  if (!cue || !Number.isFinite(game.waveTime) || game.waveTime < cue.from || game.waveTime >= cue.to) return false;
  const lastAt = saved.lastAt === null ? -Infinity : saved.lastAt;
  if (lastAt !== -Infinity && (!Number.isFinite(lastAt) || lastAt < cue.from
      || lastAt >= cue.to || lastAt > game.waveTime)) return false;
  game.localEncounterKey = cue.from;
  game.localEncounterLastAt = lastAt;
  return true;
}
export function spawnStandaloneStageEncounter(game, wave, multiplier, standalone) {
  const encounters = localStageEncounters(game, standalone);
  if (!encounters || game.closeAt >= 0 || game.bossArena || game.spawnHold
    || game.time < game.lullUntil) return false;
  const cue = encounters.find(row => game.waveTime >= row.from && game.waveTime < row.to);
  if (!cue || !wave.pool.includes(cue.leader)) return false;
  if (game.localEncounterKey !== cue.from) {
    game.localEncounterKey = cue.from;
    game.localEncounterLastAt = -Infinity;
    game.events.onAnnounce(cue.name);
  }
  if (game.waveTime - game.localEncounterLastAt < 12) return false;
  const enemy = game.spawnEnemy(cue.leader, multiplier, true, undefined, true);
  if (!enemy) return false;
  game.localEncounterLastAt = game.waveTime;
  return true;
}

const gearIds = new Set(STANDALONE_GEAR_IDS);
const cardIds = new Set(STANDALONE_CARD_IDS);
const gearSlots = new Set([
  "head_top", "head_mid", "head_low", "weapon", "shield", "armor", "garment", "shoes", "acc",
]);
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isAmount = (value) => Number.isSafeInteger(value) && value >= 0;

// A synchronous settlement changes the shared account, character list and saved
// run together. On a storage exception, restore the exact earlier strings.
export function persistStandaloneSettlement(storage, entries) {
  const previous = entries.map(({key}) => [key, storage.getItem(key)]);
  const write = (key, value) => {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
    if (storage.getItem(key) !== value) throw new Error("Settlement storage verification failed");
  };
  try {
    for (const {key, value} of entries) write(key, value);
  } catch (cause) {
    let rollbackFailed = false;
    for (const [key, value] of previous.reverse()) {
      try { if (storage.getItem(key) !== value) write(key, value); }
      catch { rollbackFailed = true; }
    }
    const error = new Error("Settlement save failed", {cause});
    error.rollbackFailed = rollbackFailed;
    throw error;
  }
  // A backup observer may react only after the native transaction succeeds.
  if (typeof window !== "undefined") window.dispatchEvent(new Event("ro-native-save"));
}
// Local personal records begin with the first settled run after this feature
// is installed. Legacy character totals cannot be attributed to stages.
const stageRecordFields = ["runs", "wins", "bestTime", "bestKills", "bestLevel", "totalTime", "totalKills"];
const validStageId = id => typeof id === "string" && /^[a-z][a-z0-9_]{0,63}$/.test(id) && !["constructor", "prototype"].includes(id);
const validStageRecord = row => isRecord(row) && stageRecordFields.every(key => isAmount(row[key]))
  && row.runs > 0 && row.wins <= row.runs && row.bestTime <= row.totalTime && row.bestKills <= row.totalKills;
export function validStandaloneStageRecords(records) {
  return isRecord(records) && Object.entries(records).every(([id, row]) => validStageId(id) && validStageRecord(row));
}
export function getStandaloneStageRecord(character, stageId) {
  const records = character?.record?.standaloneStages;
  if (!validStageId(stageId) || !isRecord(records) || !Object.hasOwn(records, stageId)) return null;
  const row = records[stageId];
  return validStageRecord(row) ? row : null;
}
// Compare recorded local characters only; not a server or difficulty-normalized ranking.
export function listStandaloneStageRecords(characters, stageId) {
  if (!Array.isArray(characters)) return [];
  return characters.flatMap(character => {
    if (!character || character.dev || character.id === "dev" || typeof character.id !== "string" || typeof character.name !== "string") return [];
    const row = getStandaloneStageRecord(character, stageId);
    return row ? [{ ...row, id: character.id, name: character.name }] : [];
  }).sort((a, b) => b.bestKills - a.bestKills || b.bestTime - a.bestTime || a.id.localeCompare(b.id));
}
export function recordStandaloneStageRun(character, result) {
  const stageId = result?.stage;
  if (!isRecord(character?.record) || character.dev || character.id === "dev" || result?.skipped
    || !validStageId(stageId) || typeof result.win !== "boolean"
    || !Number.isFinite(result.time) || result.time < 0 || !isAmount(Math.floor(result.time))
    || !isAmount(result.kills) || !isAmount(result.level) || result.level < 1) return null;
  const old = getStandaloneStageRecord(character, stageId) ?? Object.fromEntries(stageRecordFields.map(key => [key, 0]));
  const time = Math.floor(result.time);
  const next = {
    runs: old.runs + 1, wins: old.wins + Number(result.win),
    bestTime: Math.max(old.bestTime, time), bestKills: Math.max(old.bestKills, result.kills),
    bestLevel: Math.max(old.bestLevel, result.level),
    totalTime: old.totalTime + time, totalKills: old.totalKills + result.kills,
  };
  if (!validStageRecord(next)) return null;
  const records = isRecord(character.record.standaloneStages) ? character.record.standaloneStages : {};
  character.record.standaloneStages = { ...records, [stageId]: next };
  return next;
}


// Ms008's original account-wide reward. The existing mailbox UI consumes this
// local adapter instead of the online API in standalone mode.
export const ARENA_PRIZE_CARD = 94147;
const ARENA_MAIL_ID = 1;
export function createStandaloneArenaMailbox({ getStash, saveStash, now = Date.now }) {
  const getMail = (account) => account.standaloneArenaMail;
  const ownsPrize = (account) => [94147, 94148].some(id =>
    (account.cards?.[id] ?? 0) > 0 || account.inventory?.some(item => item.cards?.includes(id)));
  const update = (account, mail) => saveStash({ ...account, standaloneArenaMail: mail });
  const list = () => {
    const mail = getMail(getStash());
    if (!mail || mail.deleted) return { mail: [], unread: 0, pending: 0 };
    return {
      mail: [{
        id: ARENA_MAIL_ID, kind: "gift", at: mail.at, read: !!mail.read, claimed: !!mail.claimed,
        title: { es: "Desafío de Ms008", en: "Ms008's Challenge", zh: "Ms008 的挑戰" },
        body: { es: "Has vencido a todos los jefes.", en: "You defeated every boss.", zh: "你擊敗了所有頭目。請領取巴風特卡片［獎品］。" },
        attach: { cards: { [ARENA_PRIZE_CARD]: 1 }, bound: true },
      }],
      unread: mail.read ? 0 : 1, pending: mail.claimed ? 0 : 1,
    };
  };
  const required = (id) => {
    const account = getStash(), mail = getMail(account);
    if (id !== ARENA_MAIL_ID || !mail || mail.deleted) throw new Error("Mail not found");
    return { account, mail };
  };
  return Object.freeze({
    award({ stageId, elapsed, kills, bosses, character, won }) {
      if (stageId !== "mvp_arena" || won !== true || !character || character.dev || character.id === "dev"
          || !Number.isFinite(elapsed) || !isRecord(kills) || !Array.isArray(bosses) || !bosses.length
          || !Object.values(kills).every(isAmount)
          || !bosses.every(boss => elapsed >= boss.t && isAmount(kills[boss.id]) && kills[boss.id] >= 1)) return null;
      const account = getStash();
      if (getMail(account)) return "had";
      if (ownsPrize(account)) {
        update(account, { at: now(), read: true, claimed: true, deleted: true });
        return "had";
      }
      update(account, { at: now(), read: false, claimed: false, deleted: false });
      return "sent";
    },
    list,
    read() {
      const account = getStash(), mail = getMail(account);
      if (mail && !mail.deleted && !mail.read) update(account, { ...mail, read: true });
    },
    claim(id) {
      const { account, mail } = required(id);
      if (mail.claimed) throw new Error("Mail already claimed");
      const cards = { ...account.cards };
      if (!ownsPrize(account)) cards[ARENA_PRIZE_CARD] = 1;
      saveStash({ ...account, cards, standaloneArenaMail: { ...mail, read: true, claimed: true } });
    },
    delete(id) {
      const { account, mail } = required(id);
      if (!mail.claimed) throw new Error("Claim the attachment first");
      update(account, { ...mail, deleted: true });
      return list();
    },
  });
}

// The native preset NPC has three slots per character. Keep its snapshots
// in the same exported account document as equipment and reward state.
const PRESET_SLOTS = 3;
const validPresetOwner = id => typeof id === "string" && /^[\w-]{1,40}$/.test(id)
  && !["__proto__", "constructor", "prototype", "dev"].includes(id);
const validPresetSlot = slot => Number.isInteger(slot) && slot >= 0 && slot < PRESET_SLOTS;
export function validStandalonePresetData(data) {
  return isRecord(data) && data.v === 1 && typeof data.j === "string"
    && Array.isArray(data.s) && data.s.length === 6 && data.s.every(isAmount)
    && isRecord(data.t) && Object.values(data.t).every(isAmount)
    && isRecord(data.e) && Object.values(data.e).every(pair =>
      Array.isArray(pair) && pair.length === 2 && typeof pair[0] === "string" && isAmount(pair[1]))
    && isAmount(data.d) && typeof data.p === "string"
    && (data.sp === undefined || isAmount(data.sp))
    && (data.c === undefined || isRecord(data.c) && Object.values(data.c).every(cards =>
      Array.isArray(cards) && cards.every(card => card === null || isAmount(card))))
    && (data.w === undefined || isRecord(data.w))
    && JSON.stringify(data).length <= 4096;
}
export function validStandalonePresets(presets) {
  return isRecord(presets) && Object.entries(presets).every(([id, rows]) =>
    validPresetOwner(id) && Array.isArray(rows) && rows.length <= PRESET_SLOTS
    && new Set(rows.map(row => row?.slot)).size === rows.length
    && rows.every(row => isRecord(row) && validPresetSlot(row.slot) && isAmount(row.at)
      && (row.name === undefined || typeof row.name === "string" && row.name.length <= 20)
      && validStandalonePresetData(row.data)));
}
export function createStandalonePresetStore({ getStash, saveStash, getCharacter, now = Date.now }) {
  const requireOwner = id => {
    if (!validPresetOwner(id) || !getCharacter(id)) throw new Error("Invalid character");
  };
  const rowsFor = (account, id) => account.standalonePresets?.[id] ?? [];
  const write = (account, id, rows) => {
    const presets = { ...account.standalonePresets };
    if (rows.length) presets[id] = rows;
    else delete presets[id];
    saveStash({ ...account, standalonePresets: presets });
  };
  const requireSlot = slot => {
    if (!validPresetSlot(slot)) throw new Error("Invalid preset slot");
  };
  return Object.freeze({
    list(id) {
      requireOwner(id);
      return structuredClone(rowsFor(getStash(), id));
    },
    save(id, slot, data) {
      requireOwner(id); requireSlot(slot);
      if (data !== null && !validStandalonePresetData(data)) throw new Error("Invalid preset");
      const account = getStash(), rows = rowsFor(account, id), previous = rows.find(row => row.slot === slot);
      const next = rows.filter(row => row.slot !== slot);
      if (data !== null) next.push({ slot, at: now(), ...(previous?.name ? {name:previous.name} : {}), data:structuredClone(data) });
      write(account, id, next.sort((a,b) => a.slot-b.slot));
    },
    rename(id, slot, name) {
      requireOwner(id); requireSlot(slot);
      if (typeof name !== "string" || name.trim().length > 20) throw new Error("Invalid preset name");
      const account = getStash(), rows = rowsFor(account, id), trimmed = name.trim();
      if (!rows.some(row => row.slot === slot)) throw new Error("Preset is empty");
      write(account, id, rows.map(row => {
        if (row.slot !== slot) return row;
        const {name:oldName, ...rest} = row;
        return trimmed ? {...rest, name:trimmed} : rest;
      }));
      return trimmed || null;
    },
    forget(id) {
      if (!validPresetOwner(id)) return;
      const account = getStash();
      if (Object.hasOwn(account.standalonePresets ?? {}, id)) write(account, id, []);
    },
  });
}

export class StandaloneCollectionError extends Error {
  constructor(code) {
    super(`Standalone collection: ${code}`);
    this.name = "StandaloneCollectionError";
    this.code = code;
  }
}

/** Synchronous adapters keep each paid operation in one fresh account commit.
 * No inventory is changed by browsing. Unlock rewards stay outside this shop. */
export function createStandaloneCollectionStore(adapters) {
  const {
    isStandalone, getCharacter, getStash, saveStash, canEquip, makeItem,
    cardSlots, gearSellPrice, cardSellPrice,
  } = adapters;
  const getGear = adapters.getGear ?? ((id) => adapters.gearDefinitions?.[id]);
  const getCard = adapters.getCard ?? ((id) => adapters.cardDefinitions?.[id]);
  for (const fn of [
    isStandalone, getCharacter, getStash, saveStash, canEquip, makeItem,
    cardSlots, gearSellPrice, cardSellPrice,
  ]) {
    if (typeof fn !== "function") throw new TypeError("Synchronous collection adapters are required.");
  }
  const fail = (code) => { throw new StandaloneCollectionError(code); };
  const sync = (fn, ...args) => {
    const result = fn(...args);
    if (result && typeof result.then === "function") fail("invalid");
    return result;
  };
  const character = (id) => {
    if (sync(isStandalone) !== true) fail("standalone");
    if (typeof id !== "string" || !id) fail("character");
    const current = sync(getCharacter, id);
    if (!isRecord(current) || current.id !== id || !["m", "f"].includes(current.look?.gender)) {
      fail("character");
    }
    return current;
  };
  const stash = () => {
    const current = sync(getStash);
    if (!isRecord(current) || !isAmount(current.kafra) || !Array.isArray(current.inventory)
        || !isRecord(current.cards)) fail("invalid");
    return current;
  };
  const validBonuses = (definition) => Array.isArray(definition?.bonuses)
    && definition.bonuses.every((bonus) => typeof bonus?.apply === "function" && typeof bonus?.text === "function");
  const price = (sellValue, factor) => {
    if (!isAmount(sellValue) || sellValue > Math.floor(Number.MAX_SAFE_INTEGER / factor)) fail("overflow");
    return Math.max(60, sellValue * factor);
  };
  const gearOffer = (current, id) => {
    if (!gearIds.has(id)) fail("invalid");
    const definition = sync(getGear, id);
    const nativeWaghnak = id === 1801 && definition?.slot === "weapon"
      && definition.jobs?.length === 1 && definition.jobs[0] === "taekwon";
    if (!isRecord(definition) || !gearSlots.has(definition.slot) || definition.starter
        || !validBonuses(definition)
        || (definition.slot === "weapon" && !definition.wtype && !nativeWaghnak)) fail("unavailable");
    if (id === 1801 && !nativeWaghnak) fail("unavailable");
    if ((definition.gender && definition.gender !== current.look.gender)
        || sync(canEquip, current, definition) !== true) fail("unavailable");
    const slots = sync(cardSlots, id, 0);
    if (!isAmount(slots) || slots > 8) fail("invalid");
    const prototype = {
      itemId: id, quality: 0, tier: 1, affixes: [],
      cards: Array.from({ length: slots }, () => null),
    };
    return { id, slot: definition.slot, prototype, price: price(sync(gearSellPrice, prototype), 5) };
  };
  const cardOffer = (id) => {
    if (!cardIds.has(id)) fail("invalid");
    const definition = sync(getCard, id);
    if (!isRecord(definition) || !validBonuses(definition)) fail("unavailable");
    return { id, price: price(sync(cardSellPrice, id), 2) };
  };
  let busy = false;
  const transaction = (run) => {
    if (busy) fail("busy");
    busy = true;
    try { return run(); } finally { busy = false; }
  };
  const offers = (ids, quote) => ids.flatMap((id) => {
    try { return [quote(id)]; } catch (error) {
      if (error instanceof StandaloneCollectionError && error.code === "unavailable") return [];
      throw error;
    }
  });
  const buildGear = (offer, used) => {
    const generated = sync(makeItem, offer.id, offer.prototype.cards.length);
    if (!isRecord(generated) || typeof generated.uid !== "string" || !generated.uid
        || used.has(generated.uid)) fail("invalid");
    used.add(generated.uid);
    return { ...offer.prototype, uid: generated.uid, affixes: [],
      cards: [...offer.prototype.cards], isNew: true };
  };
  return Object.freeze({
    catalog(characterId) {
      const current = character(characterId);
      const account = stash();
      const counts = new Map();
      const socketed = new Map();
      for (const item of account.inventory) {
        counts.set(item.itemId, (counts.get(item.itemId) ?? 0) + 1);
        for (const card of item.cards ?? []) {
          if (card !== null) socketed.set(card, (socketed.get(card) ?? 0) + 1);
        }
      }
      return {
        balance: account.kafra,
        gear: offers(STANDALONE_GEAR_IDS, (id) => gearOffer(current, id)).map(offer => ({
          ...offer, owned: counts.get(offer.id) ?? 0,
        })),
        cards: offers(STANDALONE_CARD_IDS, cardOffer).map(offer => ({
          ...offer, owned: account.cards[offer.id] ?? 0, socketed: socketed.get(offer.id) ?? 0,
        })),
      };
    },
    buyGear(characterId, id) {
      return transaction(() => {
        const offer = gearOffer(character(characterId), id);
        const current = stash();
        if (current.kafra < offer.price) fail("funds");
        const item = buildGear(offer, new Set(current.inventory.map(entry => entry.uid)));
        sync(saveStash, {
          ...current, kafra: current.kafra - offer.price,
          inventory: [...current.inventory, item],
        });
        return { kind: "gear", id, price: offer.price, item };
      });
    },
    buyMissing(characterId, kind, ids, expectedTotal, expectedPrices = null) {
      return transaction(() => {
        const hero = character(characterId);
        if (!["gear", "card"].includes(kind) || !Array.isArray(ids) || !ids.length
            || ids.length > (kind === "gear" ? gearIds.size : cardIds.size)
            || new Set(ids).size !== ids.length || !isAmount(expectedTotal)
            || (expectedPrices !== null && (!Array.isArray(expectedPrices)
              || expectedPrices.length !== ids.length || !expectedPrices.every(isAmount)))) fail("invalid");
        const current = stash();
        const ownedGear = new Set(current.inventory.map(item => item.itemId));
        const socketed = new Set(current.inventory.flatMap(item => item.cards ?? []));
        const quotes = ids.map(id => {
          const offer = kind === "gear" ? gearOffer(hero, id) : cardOffer(id);
          if (kind === "gear" ? ownedGear.has(id) : (current.cards[id] ?? 0) !== 0 || socketed.has(id)) fail("changed");
          return offer;
        });
        const total = quotes.reduce((sum, offer) => sum + offer.price, 0);
        if (!isAmount(total)) fail("overflow");
        if (total !== expectedTotal || (expectedPrices !== null
          && quotes.some((offer, index) => offer.price !== expectedPrices[index]))) fail("changed");
        if (current.kafra < total) fail("funds");
        const used = new Set(current.inventory.map(item => item.uid));
        const next = kind === "gear"
          ? { inventory: [...current.inventory, ...quotes.map(offer => buildGear(offer, used))] }
          : { cards: { ...current.cards, ...Object.fromEntries(ids.map(id => [id, 1])) } };
        sync(saveStash, { ...current, ...next, kafra: current.kafra - total });
        return { kind, quantity: ids.length, price: total };
      });
    },
    buyCard(characterId, id, quantity = 1) {
      return transaction(() => {
        character(characterId);
        if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100) fail("invalid");
        const offer = cardOffer(id);
        const current = stash();
        const count = current.cards[id] ?? 0, total = offer.price * quantity;
        if (!isAmount(count) || !isAmount(count + quantity) || !isAmount(total)) fail("overflow");
        if (current.kafra < total) fail("funds");
        sync(saveStash, {
          ...current, kafra: current.kafra - total,
          cards: { ...current.cards, [id]: count + quantity },
        });
        return { kind: "card", id, price: total, quantity };
      });
    },
  });
}

const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g,
  (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

/** Render inside the existing NPC dialog. Names, icons and translation come
 * from the game; this module does not create sprites or a second modal. */
export function showStandaloneCollection({ characterId, onBack, ...adapters }) {
  const store = createStandaloneCollectionStore(adapters);
  const tr = typeof adapters.translate === "function" ? adapters.translate : (_es, en) => en;
  const root = () => adapters.getDialogRoot?.() ?? globalThis.document?.getElementById("npc-text");
  const amount = (value) => adapters.formatAmount?.(value) ?? value.toLocaleString();
  const names = {
    gear: () => tr("Equipo", "Gear", "裝備", "Equipamento", "装備"),
    card: () => tr("Cartas", "Cards", "卡片", "Cartas", "カード"),
  };
  const title = () => tr("Colección", "Collection", "收藏商店", "Coleção", "コレクション");
  const errors = {
    standalone: () => tr("Solo disponible en modo individual.", "Available in standalone mode only.", "僅限單機模式使用。", "Disponível apenas no modo individual.", "ソロモード専用です。"),
    character: () => tr("El personaje ya no está disponible.", "This character is no longer available.", "此角色已無法使用。", "Este personagem não está mais disponível.", "このキャラクターは利用できません。"),
    unavailable: () => tr("Este personaje no puede usarlo.", "This character cannot use this item.", "此角色無法使用這件物品。", "Este personagem não pode usar este item.", "このキャラクターは装備できません。"),
    funds: () => tr("No tienes suficientes Puntos Kafra.", "Not enough Kafra Points.", "卡普拉點數不足。", "Pontos Kafra insuficientes.", "カプラポイントが足りません。"),
    busy: () => tr("Otra compra está en curso.", "Another purchase is in progress.", "另一筆交易正在處理。", "Outra compra está em andamento.", "別の購入を処理中です。"),
    changed: () => tr("La colección ha cambiado. Revisa la compra.", "The collection changed. Review the purchase.", "收藏或價格已變更，請重新確認購買。", "A coleção mudou. Reveja a compra.", "コレクションが変わりました。購入内容を確認してください。"),
    failed: () => tr("No se pudo completar la operación.", "The transaction could not be completed.", "無法完成這筆交易。", "Não foi possível concluir a operação.", "処理を完了できませんでした。"),
  };
  const errorText = (error) => (errors[error?.code] ?? errors.failed)();
  let category = "gear", query = "", slot = "", affordable = false, unowned = false, sort = "default", cardCount = 1, active = true;
  const slotNames = {
    head_top: () => tr("Cabeza (sup.)", "Upper head", "頭上", "Cabeça (sup.)", "頭上段"),
    head_mid: () => tr("Cabeza (med.)", "Middle head", "頭中", "Cabeça (meio)", "頭中段"),
    head_low: () => tr("Cabeza (inf.)", "Lower head", "頭下", "Cabeça (inf.)", "頭下段"),
    weapon: () => tr("Arma", "Weapon", "武器", "Arma", "武器"),
    shield: () => tr("Escudo", "Shield", "盾牌", "Escudo", "盾"),
    armor: () => tr("Armadura", "Armor", "盔甲", "Armadura", "鎧"),
    garment: () => tr("Capa", "Garment", "披肩", "Capa", "肩にかける物"),
    shoes: () => tr("Calzado", "Shoes", "鞋子", "Calçados", "靴"),
    acc: () => tr("Accesorio", "Accessory", "飾品", "Acessório", "アクセサリー"),
  };
  const label = (kind, id) => kind === "gear" ? (adapters.itemName?.(id) ?? String(id))
    : kind === "card" ? (adapters.cardName?.(id) ?? String(id))
      : id;
  const icon = (kind, id) => kind === "gear" ? adapters.itemIcon?.(id)
    : kind === "card" ? adapters.cardIcon?.(id) : null;
  const buy = (kind, id, quantity = 1) => {
    if (!active) return;
    try {
      if (kind === "gear") store.buyGear(characterId, id);
      else if (kind === "card") store.buyCard(characterId, id, quantity);
      else return;
      const message = tr("Añadido a tu colección.", "Added to your collection.", "已加入收藏。", "Adicionado à sua coleção.", "コレクションに追加しました。");
      render(quantity > 1 ? `${message} ×${quantity}` : message);
    } catch (error) { render(errorText(error), true); }
  };
  const render = (message = "", error = false) => {
    if (!active) return;
    let catalog;
    try { catalog = store.catalog(characterId); } catch (failure) {
      adapters.showDialog(title(), `<div class="standalone-collection"><p class="error">${escapeHTML(errorText(failure))}</p></div>`, backOptions());
      return;
    }
    const source = category === "gear" ? catalog.gear : catalog.cards;
    const quantity = category === "card" ? cardCount : 1;
    const entries = source.filter(entry =>
      (category !== "gear" || !slot || entry.slot === slot)
      && (!affordable || entry.price * quantity <= catalog.balance)
      && (!unowned || entry.owned + (entry.socketed ?? 0) === 0));
    if (sort === "price-asc") entries.sort((a, b) => a.price - b.price || a.id - b.id);
    else if (sort === "price-desc") entries.sort((a, b) => b.price - a.price || a.id - b.id);
    else if (sort === "name") entries.sort((a, b) => label(category, a.id).localeCompare(label(category, b.id)) || a.id - b.id);
    const previousScroll = root()?.querySelector(".standalone-collection")?.scrollTop ?? 0;
    const tabs = Object.entries(names).map(([id, name]) =>
      `<button class="inv-chip${category === id ? " active" : ""}" data-sc-category="${id}">${escapeHTML(name())}</button>`).join("");
    const searchLabel = tr("Buscar", "Search", "搜尋名稱或編號", "Buscar", "検索");
    const search = `<p><input type="search" data-sc-search value="${escapeHTML(query)}" placeholder="${escapeHTML(searchLabel)}" aria-label="${escapeHTML(searchLabel)}"></p>`;
    const sortLabel = tr("Orden", "Sort", "排序", "Ordenar", "並び順");
    const sortOptions = {
      default: tr("Predeterminado", "Default", "預設", "Padrão", "既定"),
      "price-asc": tr("Precio ascendente", "Price: low to high", "價格：低至高", "Preço crescente", "価格の安い順"),
      "price-desc": tr("Precio descendente", "Price: high to low", "價格：高至低", "Preço decrescente", "価格の高い順"),
      name: tr("Nombre", "Name", "名稱", "Nome", "名前"),
    };
    const sortControl = `<label class="sc-sort">${escapeHTML(sortLabel)} <select data-sc-sort>${Object.entries(sortOptions).map(([key, title]) => `<option value="${key}"${sort === key ? " selected" : ""}>${escapeHTML(title)}</option>`).join("")}</select></label>`;
    const cardCounts = [...new Set([1,2,3,4,5,6,7,8,9,10,20,50,100,cardCount])].sort((a,b)=>a-b);
    const quantityLabel = tr("Cantidad","Quantity","購買數量","Quantidade","購入数");
    const customLabel = tr("Cantidad exacta","Exact quantity","自訂數量","Quantidade exata","指定数量");
    const applyLabel = tr("Aplicar","Apply","套用","Aplicar","適用");
    const quantityControl = category === "card" ? `<label class="sc-sort">${escapeHTML(quantityLabel)} <select data-sc-quantity>${cardCounts.map(count=>`<option value="${count}"${quantity===count?" selected":""}>${count}</option>`).join("")}</select></label><label class="sc-sort">${escapeHTML(customLabel)} <input type="number" min="1" max="100" step="1" value="${cardCount}" data-sc-custom-quantity aria-label="${escapeHTML(customLabel)}"><button type="button" class="ro-btn small" data-sc-apply-quantity>${escapeHTML(applyLabel)}</button></label>` : "";
    const chip = (attr, value, selected, text) => `<button class="inv-chip${selected ? " active" : ""}" ${attr}="${escapeHTML(value)}" aria-pressed="${selected}">${escapeHTML(text)}</button>`;
    const slots = category === "gear" ? '<div class="inv-filters">' +
      chip("data-sc-slot", "", !slot, tr("Todo", "All slots", "全部部位", "Todos", "全装備部位")) +
      [...new Set(catalog.gear.map(entry => entry.slot))].map(id => chip("data-sc-slot", id, slot === id, slotNames[id]())).join("") + '</div>' : "";
    const filters = '<div class="inv-filters">' +
      chip("data-sc-filter", "affordable", affordable, tr("Al alcance", "Affordable", "只顯示可購買", "Ao alcance", "購入可能")) +
      chip("data-sc-filter", "unowned", unowned, tr("Sin poseer", "Not owned", "只顯示未持有", "Não possuído", "未所持")) + '</div>';
    const note = category === "gear" ? tr("Equipo común de tier 1 para este personaje.", "Common tier 1 gear this character can use.", "此角色可使用的普通品質、第 1 階裝備。", "Equipamento comum do tier 1 para este personagem.", "このキャラクターが使えるTier 1のコモン装備です。") : "";
    const rows = entries.map((entry) => {
      const picture = icon(category, entry.id);
      const total = entry.price * quantity;
      const disabled = !isAmount(total) || catalog.balance < total;
      const text = `${tr("Comprar", "Buy", "購買", "Comprar", "購入")}${quantity>1?" ×"+quantity:""} · ${amount(total)}`;
      const owned = tr("En posesión", "Owned", "持有", "Possuído", "所持") + " " + entry.owned;
      const details = category === "gear"
        ? [slotNames[entry.slot](), "Tier 1", tr("Ranuras", "Card slots", "卡槽", "Slots", "カードスロット") + " " + entry.prototype.cards.length, owned]
        : [names.card(), owned, tr("Insertadas", "Socketed", "已鑲嵌", "Inseridas", "装着済み") + " " + entry.socketed];
      if (category === "card" && quantity > 1) details.push(tr("Precio unitario","Unit price","單價","Preço unitário","単価") + " " + amount(entry.price));
      if (category === "gear" && entry.id === 1801) details.push(tr("Aspecto sin arma", "Unarmed appearance", "暫用徒手外觀", "Aparência sem arma", "素手の外観"));
      const preview = category === "gear" ? adapters.gearDetails?.(entry.prototype, characterId)
        : adapters.cardDetails?.(entry.id, characterId);
      const bonusText = (preview?.bonuses ?? []).filter(value => typeof value === "string" && value.trim());
      const score = Number.isFinite(preview?.score) ? `<small class="sc-score" data-sc-score>GS ${escapeHTML(amount(preview.score))}</small>` : "";
      const bonuses = bonusText.length ? `<small class="sc-bonuses" data-sc-bonuses>${bonusText.map(escapeHTML).join(" · ")}</small>` : "";
      const searchKey = `${label(category, entry.id)} ${entry.id}`.toLocaleLowerCase();
      return `<div class="ore-row sc-item-row${picture ? "" : " sc-item-row--text"}" data-sc-entry="${escapeHTML(searchKey)}"${searchKey.includes(query.toLocaleLowerCase().trim()) ? "" : " hidden"}>${picture ? `<img src="${escapeHTML(picture)}" alt="">` : ""}<div class="cand-info"><b>${escapeHTML(label(category, entry.id))}</b><small>${escapeHTML(details.join(" · "))}</small>${score}${bonuses}</div><div class="ore-buy"><button class="ro-btn small" data-sc-buy="${escapeHTML(entry.id)}"${disabled ? " disabled" : ""}>${escapeHTML(text)}</button></div></div>`;
    }).join("");
    const empty = tr("Nada para este filtro.", "No matching items.", "沒有符合條件的物品。", "Nenhum item correspondente.", "該当するアイテムがありません。");
    const visibleCount = entries.filter(entry => `${label(category, entry.id)} ${entry.id}`.toLocaleLowerCase().includes(query.toLocaleLowerCase().trim())).length;
    const countLabel = tr("Resultados", "Results", "搜尋結果", "Resultados", "検索結果");
    const batchLabel = tr("Comprar faltantes", "Buy missing items", "批次購買未持有物品", "Comprar faltantes", "未所持品をまとめて購入");
    const batchControl = '<p><button class="ro-btn small" data-sc-batch>' + escapeHTML(batchLabel) + '</button></p>';
    adapters.showDialog(title(), `<div class="standalone-collection"><div class="inv-filters">${tabs}</div>${search}${slots}${filters}${sortControl}${quantityControl}${batchControl}<p class="muted sc-count" aria-live="polite">${escapeHTML(countLabel)}: <span data-sc-count>${visibleCount}</span> / ${source.length}</p>${note ? `<p class="muted">${escapeHTML(note)}</p>` : ""}<div class="ore-list">${rows}<p data-sc-empty${visibleCount ? " hidden" : ""}>${escapeHTML(empty)}</p></div><p>${escapeHTML(tr("Puntos Kafra", "Kafra Points", "卡普拉點數", "Pontos Kafra", "カプラポイント"))}: <b>${escapeHTML(amount(catalog.balance))}</b></p>${message ? `<p${error ? ' class="error"' : ""}>${escapeHTML(message)}</p>` : ""}</div>`, backOptions());
    const dialog = root();
    dialog?.querySelectorAll("[data-sc-category]").forEach((button) => {
      button.onclick = () => {
        if (!Object.hasOwn(names, button.dataset.scCategory)) return;
        category = button.dataset.scCategory;
        query = "";
        render();
      };
    });
    dialog?.querySelectorAll("[data-sc-slot]").forEach(button => {
      button.onclick = () => {
        const next = button.dataset.scSlot;
        if (next && !Object.hasOwn(slotNames, next)) return;
        slot = next;
        render();
      };
    });
    dialog?.querySelectorAll("[data-sc-filter]").forEach(button => {
      button.onclick = () => {
        if (button.dataset.scFilter === "affordable") affordable = !affordable;
        else if (button.dataset.scFilter === "unowned") unowned = !unowned;
        else return;
        render();
      };
    });
    dialog?.querySelectorAll("[data-sc-buy]").forEach((button) => {
      const kind = category;
      button.onclick = () => buy(kind, Number(button.dataset.scBuy), quantity);
    });
    const batchButton = dialog?.querySelector("[data-sc-batch]");
    if (batchButton) batchButton.onclick = () => {
      if (!active) return;
      const kind = category;
      const needle = query.toLocaleLowerCase().trim();
      const missing = entries.filter(entry => entry.owned + (entry.socketed ?? 0) === 0
        && `${label(kind, entry.id)} ${entry.id}`.toLocaleLowerCase().includes(needle));
      if (!missing.length) { render(empty); return; }
      // Preserve the player's current sort; when the full batch exceeds the
      // wallet, purchase the affordable subset and preview every chosen item.
      const selected = [];
      let remaining = catalog.balance;
      for (const entry of missing) {
        if (entry.price <= remaining) { selected.push(entry); remaining -= entry.price; }
      }
      if (!selected.length) { render(errors.funds(), true); return; }
      const total = catalog.balance - remaining;
      if (!isAmount(total)) { render(errors.failed(), true); return; }
      const omitted = missing.length - selected.length;
      const summary = omitted
        ? tr("Compra parcial según el orden actual", "Partial purchase in current sort order", "預算內部分購買（依目前排序選取）", "Compra parcial na ordem atual", "現在の並び順で予算内購入")
        : tr("Una unidad de cada artículo", "One of each item", "每種購買 1 件（目前篩選結果）", "Uma unidade de cada item", "各アイテムを1個ずつ");
      const budgetNote = omitted ? '<p class="muted">' + escapeHTML(tr(
        `${omitted} artículos omitidos por presupuesto.`, `${omitted} items skipped for insufficient funds.`,
        `因點數不足，略過 ${omitted} 件物品。`, `${omitted} itens ignorados por falta de pontos.`,
        `残高不足で${omitted}件を除外しました。`)) + '</p>' : "";
      const confirm = tr("Confirmar compra", "Confirm purchase", "確認購買", "Confirmar compra", "購入を確定");
      const cancel = tr("Cancelar", "Cancel", "取消", "Cancelar", "キャンセル");
      const list = selected.map(entry => '<li>' + escapeHTML(label(kind, entry.id)) + ' · ' + escapeHTML(amount(entry.price)) + '</li>').join("");
      let pending = true;
      adapters.showDialog(title(), '<div class="standalone-collection"><p>' + escapeHTML(summary)
        + ' · ' + selected.length + '</p>' + budgetNote + '<ul>' + list + '</ul><p><b>' + escapeHTML(tr("Total","Total","總價","Total","合計"))
        + ': ' + escapeHTML(amount(total)) + '</b></p></div>', [
        {label: confirm, primary:true, run: () => {
          if (!active || !pending) return;
          pending = false;
          try {
            const result = store.buyMissing(characterId, kind, selected.map(entry => entry.id),
              total, selected.map(entry => entry.price));
            render(tr("Añadido a tu colección.", "Added to your collection.", "已加入收藏。", "Adicionado à sua coleção.", "コレクションに追加しました。") + " ×" + result.quantity);
          } catch (error) { render(errorText(error), true); }
        }},
        {label: cancel, run: () => { pending = false; render(); }},
      ]);
    };
    const wrapper = dialog?.querySelector(".standalone-collection");
    if (wrapper) wrapper.scrollTop = previousScroll;
    const sortInput = dialog?.querySelector("[data-sc-sort]");
    if (sortInput) sortInput.onchange = () => {
      if (!Object.hasOwn(sortOptions, sortInput.value)) return;
      sort = sortInput.value;
      render();
      root()?.querySelector("[data-sc-sort]")?.focus();
    };
    const quantityInput = dialog?.querySelector("[data-sc-quantity]");
    if (quantityInput) quantityInput.onchange = () => {
      const count = Number(quantityInput.value);
      if (!cardCounts.includes(count)) return;
      cardCount = count;
      render();
      root()?.querySelector("[data-sc-quantity]")?.focus();
    };
    const customInput = dialog?.querySelector("[data-sc-custom-quantity]");
    const applyQuantity = dialog?.querySelector("[data-sc-apply-quantity]");
    const applyCustom = () => {
      const count = Number(customInput.value);
      if (!Number.isSafeInteger(count) || count < 1 || count > 100 || !customInput.checkValidity()) {
        customInput.reportValidity();
        return;
      }
      cardCount = count;
      render();
      root()?.querySelector("[data-sc-custom-quantity]")?.focus();
    };
    if (customInput && applyQuantity) {
      applyQuantity.onclick = applyCustom;
      customInput.onkeydown = event => {
        if (event.key === "Enter") { event.preventDefault(); applyCustom(); }
      };
    }
    const input = dialog?.querySelector("[data-sc-search]");
    const filterSearch = () => {
      if (!active || !input) return;
      query = input.value;
      const needle = query.toLocaleLowerCase().trim();
      let count = 0;
      dialog.querySelectorAll("[data-sc-entry]").forEach(row => {
        row.hidden = !row.dataset.scEntry.includes(needle);
        if (!row.hidden) count++;
      });
      const counter = dialog.querySelector("[data-sc-count]");
      if (counter) counter.textContent = String(count);
      const noResults = dialog.querySelector("[data-sc-empty]");
      if (noResults) noResults.hidden = count !== 0;
    };
    if (input) {
      let composing = false;
      input.addEventListener("compositionstart", () => { composing = true; });
      input.addEventListener("compositionend", () => { composing = false; filterSearch(); });
      input.oninput = event => { if (!composing && !event?.isComposing) filterSearch(); };
    }
  };
  const cleanup = () => {
    active = false;
    root()?.querySelector(".standalone-collection")?.remove();
  };
  const backOptions = () => [{
    label: tr("Volver", "Back", "返回", "Voltar", "戻る"), primary: true,
    run: () => { cleanup(); onBack?.(); },
  }];
  render();
  return { close: cleanup, store };
}

/** Wiki section for gear that only the collection shop sells. The wiki's
 * "Gear by slot" page lists stage drops, so these items (such as the Ninja's
 * Huuma Shuriken) would otherwise be missing from the Librarian entirely. */
export function createStandaloneWikiSection(adapters) {
  const tr = adapters.translate;
  const getGear = adapters.getGear ?? ((id) => adapters.gearDefinitions?.[id]);
  const entries = () => {
    const dropped = adapters.droppedIds();
    return STANDALONE_GEAR_IDS.flatMap((id) => {
      const definition = getGear(id);
      if (!isRecord(definition) || definition.starter || dropped.has(id)
          || !gearSlots.has(definition.slot)) return [];
      return [{ id, definition }];
    });
  };
  const jobNames = (definition) => {
    const jobs = adapters.jobs();
    const names = jobs.filter((job) => adapters.canEquip(
      { job: job.key, look: { gender: definition.gender ?? "m" } }, definition,
    )).map((job) => job.name);
    return names.length === jobs.length
      ? tr("Todos los jobs", "All jobs", "所有職業", "Todas as classes", "全職業")
      : [...new Set(names)].join(" / ");
  };
  const card = ({ id, definition }) => {
    const picture = adapters.itemIcon(id);
    return `<div class="wk-gear">${picture ? adapters.image(picture) : ""}<div><b>${escapeHTML(adapters.itemName(id))}</b>`
      + `<small>${escapeHTML(jobNames(definition))}</small></div></div>`;
  };
  const groups = (list) => {
    const map = new Map();
    for (const entry of list) {
      const { slot, wtype } = entry.definition;
      const key = slot === "weapon" ? `weapon:${wtype ?? ""}` : slot;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(entry);
    }
    return [...map.entries()].map(([key, items]) => ({
      title: key.startsWith("weapon:")
        ? (adapters.weaponTypeName(key.slice(7)) ?? tr("Otras", "Other", "其他", "Outras", "その他"))
        : adapters.slotName(key),
      items,
    }));
  };
  return {
    id: "collection",
    name: () => tr("Colección", "Collection", "收藏商店專屬", "Coleção", "コレクション"),
    sub: () => tr("Equipo que no cae en los stages", "Gear that doesn't drop in stages", "不會從關卡掉落的裝備", "Equipamento que não cai nas fases", "ステージでドロップしない装備"),
    face: () => { const first = entries()[0]; return first ? adapters.image(adapters.itemIcon(first.id)) : ""; },
    render: () => {
      const list = entries();
      const note = tr(
        "Se compra con Puntos Kafra en el Colección del comerciante de armas de la plaza: equipo común de tier 1. Cada pieza muestra los jobs que pueden llevarla.",
        "Bought with Kafra Points in the weapon merchant's Collection shop in the plaza: common tier 1 gear. Each piece lists the jobs that can wear it.",
        "在廣場的武器商人處用卡普拉點數於「收藏商店」購買：第 1 階普通品質裝備。每件裝備下方列出可使用的職業。",
        "Compra-se com Pontos Kafra na Coleção do comerciante de armas da praça: equipamento comum do tier 1. Cada peça mostra as classes que podem usá-la.",
        "広場の武器商人のコレクションでカプラポイントで購入します。Tier 1のコモン装備です。各装備を使える職業を表示します。",
      );
      return `${adapters.banner(
        tr("Colección", "Collection", "收藏商店專屬", "Coleção", "コレクション"),
        tr("Equipo que no cae en los stages", "Gear that doesn't drop in stages", "不會從關卡掉落的裝備", "Equipamento que não cai nas fases", "ステージでドロップしない装備"),
        tr("Botín", "Loot", "戰利品", "Saque", "戦利品"),
      )}${adapters.paragraph(note)}${groups(list).map((group) => adapters.box(
        `${escapeHTML(group.title)} <span class="wk-count">${group.items.length}</span>`,
        `<div class="wk-gears">${group.items.map(card).join("")}</div>`,
      )).join("")}`;
    },
  };
}
