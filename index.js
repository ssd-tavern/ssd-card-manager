var __defProp = Object.defineProperty;
var __export = (target, all3) => {
  for (var name in all3)
    __defProp(target, name, { get: all3[name], enumerable: true });
};

// src/core/st.js
var st_exports = {};
__export(st_exports, {
  allowRegex: () => allowRegex,
  bindBook: () => bindBook,
  cardExists: () => cardExists,
  cardImageUrl: () => cardImageUrl,
  clearAccountFlags: () => clearAccountFlags,
  convertEmbeddedBook: () => convertEmbeddedBook,
  currentCard: () => currentCard,
  currentChatLength: () => currentChatLength,
  deleteBook: () => deleteBook,
  deleteCard: () => deleteCard,
  downloadBlob: () => downloadBlob,
  emitCardDeleted: () => emitCardDeleted,
  emitChatDeleted: () => emitChatDeleted,
  fetchBook: () => fetchBook,
  fetchCard: () => fetchCard,
  fetchCardBlob: () => fetchCardBlob,
  fetchCardSize: () => fetchCardSize,
  fetchCards: () => fetchCards,
  fetchChat: () => fetchChat,
  fetchFileFromUrl: () => fetchFileFromUrl,
  importBook: () => importBook,
  importCard: () => importCard,
  isRegexAllowed: () => isRegexAllowed,
  knownBooks: () => knownBooks,
  listBooks: () => listBooks,
  listCards: () => listCards,
  listChatIds: () => listChatIds,
  listChats: () => listChats,
  listGlobalBooks: () => listGlobalBooks,
  makeFile: () => makeFile,
  notify: () => notify,
  onAppReady: () => onAppReady,
  openBookEditor: () => openBookEditor,
  openChat: () => openChat,
  otherBookBindings: () => otherBookBindings,
  refreshCards: () => refreshCards,
  reloadAvatar: () => reloadAvatar,
  revokeRegex: () => revokeRegex,
  saveBook: () => saveBook,
  saveChat: () => saveChat,
  saveSettings: () => saveSettings,
  selectCard: () => selectCard,
  setChatPointer: () => setChatPointer,
  setFavorite: () => setFavorite,
  setGlobalBooks: () => setGlobalBooks,
  sourceMap: () => sourceMap,
  startNewChat: () => startNewChat,
  tagMap: () => tagMap,
  tags: () => tags,
  userName: () => userName
});

// src/core/log.js
var PREFIX = "[CardManager]";
var MAX_ENTRIES = 100;
var entries = [];
var listener = null;
function onChange(fn) {
  listener = fn;
}
function record(type, text) {
  const now = /* @__PURE__ */ new Date();
  const pad = (n) => String(n).padStart(2, "0");
  entries.push({ time: `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`, type, text: String(text) });
  if (entries.length > MAX_ENTRIES) entries.shift();
  if (listener) listener();
}
function clear() {
  entries.length = 0;
  if (listener) listener();
}
function describe(text, cause) {
  if (!cause) return text;
  const reason = cause.message || String(cause);
  return `${text}：${reason}${cause.detail ? `（${cause.detail}）` : ""}`;
}
function warn(text, cause) {
  console.warn(PREFIX, text, cause ?? "");
  record("warning", describe(text, cause));
}
function error(text, cause) {
  console.error(PREFIX, text, cause ?? "");
  record("error", describe(text, cause));
}
function captureUncaught(target, scriptUrl = "") {
  const owned = (filename, stack) => !scriptUrl || String(filename || "").includes(scriptUrl) || String(stack || "").includes(scriptUrl);
  const onError = (e) => {
    if (owned(e.filename, e.error?.stack)) record("error", `未捕获异常：${e.message || e.type}`);
  };
  const onRejection = (e) => {
    if (owned("", e.reason?.stack)) record("error", `未处理的异步失败：${e.reason?.message || String(e.reason)}`);
  };
  target.addEventListener("error", onError);
  target.addEventListener("unhandledrejection", onRejection);
  return () => {
    target.removeEventListener("error", onError);
    target.removeEventListener("unhandledrejection", onRejection);
  };
}

// src/core/st.js
function ctx() {
  const api = window.SillyTavern?.getContext?.();
  if (!api) throw new Error("未获取到 SillyTavern 上下文");
  return api;
}
var worldInfoPromise = null;
function loadWorldInfoModule() {
  if (!worldInfoPromise) {
    const match = import.meta.url.match(/^(.*\/scripts\/)extensions\//);
    const url = match ? `${match[1]}world-info.js` : null;
    worldInfoPromise = url ? import(url).catch((e) => {
      warn("加载酒馆世界书模块失败，已回退至基础接口", e);
      return null;
    }) : Promise.resolve(null);
  }
  return worldInfoPromise;
}
function notify(text, type = "info", cause = null) {
  if (cause) error(text, cause);
  else if (type === "error" || type === "warning") record(type, text);
  const toast = window.toastr?.[type];
  if (typeof toast === "function") toast.call(window.toastr, text);
}
function onAppReady(fn) {
  const api = window.SillyTavern?.getContext?.();
  const event = api?.eventTypes?.APP_READY;
  const source = api?.eventSource;
  if (!event || typeof source?.on !== "function") return () => {
  };
  const once = () => {
    source.removeListener?.(event, once);
    fn();
  };
  source.on(event, once);
  return () => source.removeListener?.(event, once);
}
function send(url, options) {
  const headers = { ...ctx().getRequestHeaders(), ...options.headers };
  if (options.form) delete headers["Content-Type"];
  return fetch(url, {
    method: options.method || "POST",
    headers,
    body: options.form || options.body,
    credentials: "same-origin",
    signal: AbortSignal?.timeout?.(options.timeout || 3e4)
  });
}
function httpError(res, url, text = "") {
  const err = new Error(`请求失败，HTTP 状态码 ${res.status}`);
  err.status = res.status;
  err.detail = `${url} ${text.slice(0, 200)}`.trim();
  return err;
}
async function post(url, body = {}, { tolerateErrorBody = false, timeout } = {}) {
  const res = await send(url, { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), timeout });
  const text = await res.text();
  if (!res.ok) throw httpError(res, url, text);
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    if (text === "OK" || text === "") return text;
    throw Object.assign(new Error("响应不是有效 JSON"), { detail: `${url} ${text.slice(0, 200)}` });
  }
  if (data && typeof data === "object" && !Array.isArray(data) && data.error === true && !tolerateErrorBody) {
    throw Object.assign(new Error("服务端返回错误"), { detail: `${url} ${text.slice(0, 200)}` });
  }
  return data;
}
function listCards() {
  return ctx().characters;
}
async function fetchCards() {
  const cards = await post("/api/characters/all", {}, { timeout: 12e4 });
  if (!Array.isArray(cards) || cards.some((card) => !card?.avatar)) throw new Error("角色列表格式异常");
  return cards;
}
async function refreshCards() {
  await ctx().getCharacters();
}
function fetchCard(fileName) {
  return post("/api/characters/get", { avatar_url: fileName });
}
function cardImageUrl(fileName) {
  return `/characters/${encodeURIComponent(fileName)}`;
}
async function fetchCardBlob(fileName) {
  const url = cardImageUrl(fileName);
  const res = await send(url, { method: "GET" });
  if (!res.ok) throw httpError(res, url);
  return res.blob();
}
async function fetchCardSize(fileName) {
  const res = await send(cardImageUrl(fileName), { method: "HEAD" });
  const length = res.ok ? parseInt(res.headers.get("Content-Length"), 10) : NaN;
  return Number.isFinite(length) ? length : null;
}
async function cardExists(fileName) {
  const url = cardImageUrl(fileName);
  const res = await send(url, { method: "HEAD" });
  if (!res.ok && res.status !== 404) throw httpError(res, url);
  return res.ok;
}
function currentCard() {
  const api = ctx();
  const id = api.characterId;
  if (id === void 0 || id === null || id === "") return null;
  const avatar = api.characters[Number(id)]?.avatar;
  if (!avatar) throw new Error("无法获取当前角色");
  return avatar;
}
async function mergeCard(fileName, patch) {
  await post("/api/characters/merge-attributes", { avatar: fileName, ...patch });
}
async function bindBook(fileName, bookName) {
  await mergeCard(fileName, { data: { extensions: { world: bookName } } });
}
async function setFavorite(fileName, fav, { sync: sync2 = true } = {}) {
  await mergeCard(fileName, { fav, data: { extensions: { fav } } });
  if (!sync2) return;
  if (currentCard() === fileName) await refreshCards();
  else await ctx().getOneCharacter(fileName);
}
async function setChatPointer(fileName, chatId) {
  await mergeCard(fileName, { chat: chatId });
}
async function deleteCard(fileName, { deleteChats }) {
  await post("/api/characters/delete", { avatar_url: fileName, delete_chats: deleteChats });
}
async function importCard(file, preservedName = null) {
  const form = new FormData();
  form.append("avatar", file, file.name);
  form.append("file_type", file.name.split(".").pop().toLowerCase());
  if (preservedName) form.append("preserved_name", preservedName);
  const url = "/api/characters/import";
  const res = await send(url, { form });
  const text = await res.text();
  if (!res.ok) throw httpError(res, url, text);
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw Object.assign(new Error("响应不是有效 JSON"), { detail: `${url} ${text.slice(0, 200)}` });
  }
  if (data.error || !data.file_name) throw new Error("酒馆未识别该文件");
  return `${data.file_name}.png`;
}
async function reloadAvatar(fileName) {
  for (const url of [ctx().getThumbnailUrl("avatar", fileName), cardImageUrl(fileName)]) {
    await fetch(url, { method: "GET", cache: "reload" });
  }
}
function allowRegex(fileName) {
  const settings = ctx().extensionSettings;
  if (!Array.isArray(settings.character_allowed_regex)) settings.character_allowed_regex = [];
  if (!settings.character_allowed_regex.includes(fileName)) settings.character_allowed_regex.push(fileName);
}
function isRegexAllowed(fileName) {
  const allowed = ctx().extensionSettings.character_allowed_regex;
  return Array.isArray(allowed) && allowed.includes(fileName);
}
function revokeRegex(fileName) {
  const settings = ctx().extensionSettings;
  if (Array.isArray(settings.character_allowed_regex)) {
    settings.character_allowed_regex = settings.character_allowed_regex.filter((item2) => item2 !== fileName);
  }
}
function clearAccountFlags(fileName) {
  const storage = ctx().accountStorage;
  if (typeof storage?.removeItem !== "function") return;
  for (const key of [`AlertWI_${fileName}`, `AlertRegex_${fileName}`, `mediaWarningShown:${fileName}`]) storage.removeItem(key);
}
async function emitChatDeleted(chatId) {
  const api = ctx();
  await api.eventSource.emit(api.eventTypes.CHAT_DELETED, chatId);
}
async function emitCardDeleted(index, card) {
  const api = ctx();
  await api.eventSource.emit(api.eventTypes.CHARACTER_DELETED, { id: index, character: card });
}
function tags() {
  return ctx().tags;
}
function tagMap() {
  return ctx().tagMap;
}
function sourceMap() {
  const settings = ctx().extensionSettings;
  if (!settings.card_manager_sources || typeof settings.card_manager_sources !== "object") settings.card_manager_sources = {};
  return settings.card_manager_sources;
}
function saveSettings() {
  ctx().saveSettingsDebounced();
}
async function listBooks() {
  try {
    const data = await post("/api/worldinfo/list");
    if (!Array.isArray(data) || data.some((item2) => !item2?.file_id)) throw new Error("世界书列表格式异常");
    return data.map((item2) => String(item2.file_id));
  } catch (e) {
    if (e?.status !== 404) throw e;
    warn("世界书列表接口不可用，已回退至酒馆内存书名列表", e);
    await ctx().updateWorldInfoList();
    return knownBooks();
  }
}
async function knownBooks() {
  const api = ctx();
  if (typeof api.getWorldInfoNames === "function") return api.getWorldInfoNames().map(String);
  const wi = await loadWorldInfoModule();
  if (Array.isArray(wi?.world_names)) return wi.world_names.map(String);
  const select = document.getElementById("world_editor_select");
  if (select) return Array.from(select.options).filter((option) => option.value !== "").map((option) => option.textContent);
  return [];
}
async function fetchBook(name) {
  const data = await post("/api/worldinfo/get", { name });
  if (!data?.entries || typeof data.entries !== "object") throw new Error(`世界书「${name}」内容无效`);
  if (!Object.keys(data.entries).length && !(await listBooks()).includes(name)) throw new Error(`未找到世界书「${name}」`);
  return data;
}
async function otherBookBindings() {
  const [wi, config, groups2] = await Promise.all([
    loadWorldInfoModule(),
    post("/api/settings/get"),
    post("/api/groups/all")
  ]);
  const settings = typeof config?.settings === "string" ? JSON.parse(config.settings) : config?.settings;
  if (!settings || typeof settings !== "object" || !Array.isArray(groups2)) throw new Error("无法核对世界书关联");
  const api = ctx();
  const refs = /* @__PURE__ */ new Map();
  const add = (name, label) => {
    if (!name || typeof name !== "string") return;
    if (!refs.has(name)) refs.set(name, /* @__PURE__ */ new Set());
    refs.get(name).add(label);
  };
  for (const info2 of [wi?.world_info, settings.world_info_settings?.world_info, settings.world_info]) {
    for (const item2 of info2?.charLore || []) {
      for (const name of item2.extraBooks || []) add(name, `附加 · ${item2.name}`);
    }
  }
  for (const power of [api.powerUserSettings, settings.power_user]) {
    add(power?.persona_description_lorebook, "用户人设");
    for (const profiles of [power?.persona_descriptions, power?.personas]) {
      for (const persona of Object.values(profiles || {})) add(persona?.lorebook, "用户人设");
    }
  }
  add(api.chatMetadata?.world_info, "聊天");
  for (const group of groups2) {
    add(group.chat_metadata?.world_info, "群聊");
    for (const meta of Object.values(group.past_metadata || {})) add(meta?.world_info, "群聊");
  }
  return refs;
}
function convertEmbeddedBook(characterBook) {
  return ctx().convertCharacterBook(characterBook);
}
async function saveBook(name, data) {
  if (!name || !data || typeof data !== "object" || !("entries" in data)) throw new Error("世界书内容格式无效");
  await post("/api/worldinfo/edit", { name, data });
  const wi = await loadWorldInfoModule();
  wi?.worldInfoCache?.set(name, data);
  const api = ctx();
  if (api.eventTypes?.WORLDINFO_UPDATED) await api.eventSource?.emit(api.eventTypes.WORLDINFO_UPDATED, name, data);
  await api.updateWorldInfoList();
}
async function deleteBook(name) {
  const formWorld = document.getElementById("character_world");
  if (formWorld && formWorld.value === name) formWorld.value = "";
  const wi = await loadWorldInfoModule();
  if (typeof wi?.deleteWorldInfo === "function") {
    if (!Array.isArray(wi.world_names) || !wi.world_names.includes(name)) await ctx().updateWorldInfoList();
    if (!await wi.deleteWorldInfo(name)) throw new Error(`未能删除世界书「${name}」`);
    return;
  }
  await post("/api/worldinfo/delete", { name });
  const globals = await listGlobalBooks();
  if (globals.includes(name)) await setGlobalBooks(globals.filter((item2) => item2 !== name));
  await ctx().updateWorldInfoList();
}
async function importBook(name, text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error("世界书不是有效的 JSON");
  }
  await saveBook(name, data);
}
async function listGlobalBooks() {
  const wi = await loadWorldInfoModule();
  if (Array.isArray(wi?.selected_world_info)) return wi.selected_world_info.map(String);
  const select = document.getElementById("world_info");
  if (select) {
    return Array.from(select.options).filter((option) => option.selected && option.value !== "").map((option) => option.textContent);
  }
  const api = ctx();
  if (typeof api.executeSlashCommandsWithOptions === "function") {
    const result = await api.executeSlashCommandsWithOptions("/getglobalbooks");
    if (!result?.isError && result?.pipe) {
      const parsed = JSON.parse(result.pipe);
      if (Array.isArray(parsed)) return parsed.map(String);
    }
  }
  return [];
}
function optionBookName(option, worldNames) {
  if (Array.isArray(worldNames) && option.value !== "") {
    const mapped = worldNames[Number(option.value)];
    if (typeof mapped === "string") return mapped;
  }
  return option.textContent;
}
async function setGlobalBooks(names) {
  const wanted = new Set(names.map(String));
  const select = document.getElementById("world_info");
  if (select) {
    const wi = await loadWorldInfoModule();
    const missing = () => [...wanted].filter((name) => !Array.from(select.options).some((option) => option.value !== "" && optionBookName(option, wi?.world_names) === name));
    if (missing().length) await ctx().updateWorldInfoList();
    const stillMissing = missing();
    if (stillMissing.length) throw new Error(`酒馆列表中未找到世界书「${stillMissing[0]}」`);
    const selectedValues = [];
    for (const option of Array.from(select.options)) {
      const on = option.value !== "" && wanted.has(optionBookName(option, wi?.world_names));
      option.selected = on;
      if (on) selectedValues.push(option.value);
    }
    if (typeof window.jQuery === "function") {
      window.jQuery(select).val(selectedValues).trigger("change");
    } else if (typeof wi?.onWorldInfoChange === "function") {
      wi.onWorldInfoChange("__notSlashCommand__");
    } else {
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return;
  }
  const api = ctx();
  if (typeof api.executeSlashCommandsWithOptions === "function") {
    const current2 = await listGlobalBooks();
    if (!wanted.size) {
      if (current2.length) {
        const res = await api.executeSlashCommandsWithOptions("/world silent=true");
        if (res?.isError) throw new Error(res.errorMessage || "更新全局世界书失败");
      }
      return;
    }
    for (const name of current2) {
      if (!wanted.has(name)) {
        const res = await api.executeSlashCommandsWithOptions(`/world state=off silent=true ${name}`);
        if (res?.isError) throw new Error(res.errorMessage || "更新全局世界书失败");
      }
    }
    for (const name of wanted) {
      if (!current2.includes(name)) {
        const res = await api.executeSlashCommandsWithOptions(`/world state=on silent=true ${name}`);
        if (res?.isError) throw new Error(res.errorMessage || "更新全局世界书失败");
      }
    }
    return;
  }
  throw new Error("未找到全局世界书选择器");
}
function openBookEditor(name) {
  const drawer = document.querySelector("#WI-SP-button .drawer-content");
  const icon2 = document.getElementById("WIDrawerIcon");
  const select = document.getElementById("world_editor_select");
  if (!drawer || !icon2 || !select) throw new Error("未找到世界书界面");
  const option = Array.from(select.options).find((o) => o.value !== "" && o.textContent === name);
  if (!option) throw new Error("酒馆列表中未找到该世界书");
  if (drawer.classList.contains("closedDrawer")) icon2.click();
  if (typeof window.jQuery === "function") {
    window.jQuery(select).val(option.value).trigger("change");
  } else {
    select.value = option.value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  }
}
async function fetchChatList(fileName, simple, verifyMissing = false) {
  const data = await post("/api/characters/chats", { avatar_url: fileName, simple }, { tolerateErrorBody: true });
  if (Array.isArray(data)) return data;
  if (data?.error === true) {
    if (!verifyMissing) return [];
    const [card, found] = await Promise.all([
      fetchCard(fileName),
      post("/api/chats/search", { avatar_url: fileName, query: "", max: 1 })
    ]);
    if (card?.data && card.chat_size === 0 && Array.isArray(found) && !found.length) return [];
    throw new Error(`无法确认「${fileName}」的聊天列表`);
  }
  throw new Error("聊天列表格式异常");
}
async function listChatIds(fileName) {
  const data = await fetchChatList(fileName, true, true);
  const ids = data.map((item2) => item2?.file_id ?? item2?.file_name?.replace(/\.jsonl$/i, ""));
  if (ids.some((id) => typeof id !== "string" || !id) || new Set(ids).size !== ids.length) throw new Error("聊天文件名异常");
  return ids;
}
async function listChats(fileName) {
  const data = await fetchChatList(fileName, false);
  return data.filter((item2) => item2?.file_name).map((item2) => ({
    id: String(item2.file_name).replace(/\.jsonl$/i, ""),
    messages: Number(item2.chat_items) || 0,
    lastMessage: String(item2.mes || "")
  }));
}
async function fetchChat(fileName, chatId) {
  const data = await post("/api/chats/get", { avatar_url: fileName, file_name: chatId });
  if (!Array.isArray(data)) throw new Error(`聊天记录「${chatId}」格式异常`);
  return data;
}
async function saveChat(fileName, chatId, messages) {
  if (typeof chatId !== "string" || !chatId || /[/?<>\\:*|"\u0000-\u001f\u0080-\u009f]/.test(chatId) || new TextEncoder().encode(chatId + ".jsonl").length > 255) {
    throw new Error("聊天文件名无效或过长");
  }
  await post("/api/chats/save", { avatar_url: fileName, file_name: chatId, chat: messages, new_chat: true });
}
async function selectCard(fileName) {
  if (currentCard() === fileName) return;
  const index = listCards().findIndex((card) => card.avatar === fileName);
  if (index === -1) throw new Error("酒馆列表中未找到该角色卡");
  await ctx().selectCharacterById(String(index));
  if (currentCard() !== fileName) throw new Error("酒馆正忙，请稍后再试");
}
function currentChatLength() {
  const chat = ctx().chat;
  return Array.isArray(chat) ? chat.length : 0;
}
async function openChat(chatId) {
  await ctx().openCharacterChat(chatId);
}
async function startNewChat() {
  const result = await ctx().executeSlashCommandsWithOptions("/newchat");
  if (result?.isError) throw new Error(result.errorMessage || "新建聊天失败");
}
function userName() {
  return ctx().name1 || "你";
}
function makeFile(data, name) {
  const type = /\.json$/i.test(name) ? "application/json" : /\.png$/i.test(name) ? "image/png" : "";
  return new File([data], name, { type });
}
function downloadBlob(fileName, blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3e4);
}
async function fetchFileFromUrl(url) {
  const res = await send("/api/content/importURL", { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
  if (res.status === 404) throw new Error("站点不在白名单或链接已失效");
  if (!res.ok) throw httpError(res, "/api/content/importURL");
  const blob = await res.blob();
  const match = (res.headers.get("Content-Disposition") || "").match(/filename="([^"]+)"/);
  let name = match ? match[1] : "";
  try {
    name = decodeURI(name);
  } catch (e) {
    warn("链接文件名解码失败，按原样使用", e);
  }
  if (!/\.(png|json)$/i.test(name)) {
    const stem = (url.split("/").pop() || "").split("?")[0] || "imported";
    const isBook = /world|lore|book/i.test(res.headers.get("X-Custom-Content-Type") || "");
    name = /\.(png|json)$/i.test(stem) ? stem : `${stem}.${isBook ? "json" : "png"}`;
  }
  return makeFile(blob, name);
}

// src/core/catalog.js
var catalog_exports = {};
__export(catalog_exports, {
  all: () => all,
  arrange: () => arrange,
  compare: () => compare,
  duplicateGroups: () => duplicateGroups,
  estimateTokens: () => estimateTokens,
  fileSizeOf: () => fileSizeOf,
  get: () => get,
  hydrate: () => hydrate,
  loadChats: () => loadChats,
  loadDetail: () => loadDetail,
  matchesSearch: () => matchesSearch,
  onChange: () => onChange2,
  predecessorFinder: () => predecessorFinder,
  relate: () => relate,
  reload: () => reload,
  sync: () => sync,
  tokensOf: () => tokensOf,
  versionLabel: () => versionLabel,
  versionedName: () => versionedName
});

// src/core/worldbook.js
var worldbook_exports = {};
__export(worldbook_exports, {
  boundBookOf: () => boundBookOf,
  embeddedBookOf: () => embeddedBookOf,
  isBoundByOthers: () => isBoundByOthers,
  knownBookOf: () => knownBookOf,
  loadBindings: () => loadBindings,
  loadOverview: () => loadOverview,
  openEditor: () => openEditor,
  protection: () => protection,
  provision: () => provision,
  provisionName: () => provisionName,
  restoreBook: () => restoreBook,
  setGlobal: () => setGlobal
});

// src/core/naming.js
var ILLEGAL_CHARS_RE = /[/?<>\\:*|"\u0000-\u001f\u0080-\u009f]/g;
var MAX_FILENAME_BYTES = 255;
var encoder = new TextEncoder();
function sanitizeName(name) {
  return String(name || "").replace(ILLEGAL_CHARS_RE, "").replace(/^[. ]+/, "").replace(/[. ]+$/, "").trim();
}
var VERSION_SEP = "[\\s\\-_·~—]";
var VERSION_NUM = "\\d+(?:\\.\\d+)*";
var VERSION_PREFIX = "(?:(?<![a-z])(?:version|ver|v)\\.?|版本)\\s*";
var VERSION_TAIL_RE = new RegExp(
  `${VERSION_SEP}*(?:[(（\\[【]\\s*(?:${VERSION_PREFIX})?${VERSION_NUM}\\s*版?\\s*[)）\\]】]|(?:${VERSION_PREFIX}${VERSION_NUM}|\\d+(?:\\.\\d+)+|(?<=${VERSION_SEP})${VERSION_NUM})\\s*版?)$`,
  "i"
);
function versionlessName(name) {
  const full = String(name || "").trim();
  return full.replace(VERSION_TAIL_RE, "").trim() || full;
}
function fitBytes(base, suffix, ext) {
  const chars = Array.from(base).slice(0, MAX_FILENAME_BYTES);
  while (chars.length && encoder.encode(chars.join("") + suffix + ext).length > MAX_FILENAME_BYTES) chars.pop();
  return (chars.join("") || "未命名") + suffix;
}
function dateSuffixes(now) {
  const pad = (n) => String(n).padStart(2, "0");
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const hm = `${pad(now.getHours())}${pad(now.getMinutes())}`;
  const hms = `${hm}${pad(now.getSeconds())}`;
  return [`@${date}`, `@${date}-${hm}`, `@${date}-${hms}`, `@${date}-${hms}${String(now.getMilliseconds()).padStart(3, "0")}`];
}
function uniqueName(base, takenStems, ext, now) {
  const taken = new Set(Array.from(takenStems, (name) => String(name).toLowerCase()));
  const free = (candidate) => !taken.has(candidate.toLowerCase());
  const bare = fitBytes(base, "", ext);
  if (free(bare)) return bare;
  const suffixes = dateSuffixes(now);
  for (const suffix of suffixes) {
    const candidate = fitBytes(base, suffix, ext);
    if (free(candidate)) return candidate;
  }
  for (let counter = 2; ; counter++) {
    const candidate = fitBytes(base, `${suffixes[suffixes.length - 1]}-${counter}`, ext);
    if (free(candidate)) return candidate;
  }
}
function makeBookName(originalName, existingNames, now = /* @__PURE__ */ new Date()) {
  return uniqueName(sanitizeName(originalName) || "世界书", existingNames, ".json", now);
}
function makeCardFileName(originalName, existingFileNames, now = /* @__PURE__ */ new Date()) {
  const stems = Array.from(existingFileNames, (name) => String(name).replace(/\.png$/i, ""));
  return uniqueName(sanitizeName(originalName) || "角色卡", stems, ".png", now);
}

// src/core/util.js
async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  const run = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await worker(items[index], index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}
function lazy(load2) {
  let pending = null;
  return () => pending ??= load2();
}
function uuid() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = bytes[6] & 15 | 64;
  bytes[8] = bytes[8] & 63 | 128;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
function solidChip(color) {
  const text = String(color || "").trim();
  let rgb = null;
  const hex = text.match(/^#([0-9a-f]{3,8})$/i)?.[1];
  if (hex && hex.length !== 5 && hex.length !== 7) {
    const step = hex.length <= 4 ? 1 : 2;
    rgb = [0, 1, 2].map((i) => parseInt(hex.slice(i * step, (i + 1) * step).repeat(3 - step), 16));
  } else {
    const parts = text.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*[,/)]/i);
    if (parts) rgb = parts.slice(1, 4).map((n) => Math.min(255, Math.round(Number(n))));
  }
  if (!rgb || rgb.some(Number.isNaN)) return { bg: text, fg: "#fff" };
  return { bg: `rgb(${rgb.join(", ")})`, fg: "#fff" };
}
function dateStamp(now = /* @__PURE__ */ new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return {
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  };
}

// src/core/worldbook.js
function boundBookOf(card) {
  const world = card?.data?.extensions?.world;
  return typeof world === "string" ? world.trim() : "";
}
function knownBookOf(raw) {
  const extensions = raw?.data?.extensions;
  if (!extensions || raw.shallow && typeof extensions.world !== "string") return null;
  return boundBookOf(raw);
}
function embeddedBookOf(card) {
  const book = card?.data?.character_book;
  return book && Array.isArray(book.entries) && book.entries.length > 0 ? book : null;
}
var remembered = /* @__PURE__ */ new Map();
var stampOf = (card) => `${card.date_added || 0}|${card.data_size || 0}`;
async function loadBindings({ live = false } = {}) {
  return bindingsOf(live ? await fetchCards() : listCards());
}
async function bindingsOf(cards) {
  const bindings = /* @__PURE__ */ new Map();
  const unknown = [];
  for (const card of cards) {
    const inMemory = knownBookOf(card);
    const known = remembered.get(card.avatar);
    if (inMemory !== null) bindings.set(card.avatar, inMemory);
    else if (known?.stamp === stampOf(card)) bindings.set(card.avatar, known.book);
    else unknown.push(card);
  }
  await mapLimit(unknown, 6, async (card) => {
    const full = await fetchCard(card.avatar);
    if (!full?.data) throw new Error(`无法核对「${card.avatar}」的世界书`);
    const book = boundBookOf(full);
    remembered.set(card.avatar, { stamp: stampOf(card), book });
    bindings.set(card.avatar, book);
  });
  return bindings;
}
async function protection({ live = true } = {}) {
  const [bindings, references] = await Promise.all([loadBindings({ live }), otherBookBindings()]);
  return { bindings, references };
}
function isBoundByOthers(bindings, bookName, exceptFileName) {
  for (const [fileName, bound] of bindings) {
    if (bound === bookName && fileName !== exceptFileName) return true;
  }
  return false;
}
function provisionName(fileName, card, existingNames) {
  const embedded = embeddedBookOf(card);
  if (!embedded) return null;
  return makeBookName(embedded.name || card?.data?.name || fileName.replace(/\.png$/i, ""), existingNames);
}
async function provision(fileName, card, existingNames) {
  const embedded = embeddedBookOf(card);
  if (!embedded) return null;
  const name = provisionName(fileName, card, existingNames);
  const data = convertEmbeddedBook(structuredClone(embedded));
  if (!data?.entries) throw new Error("内嵌世界书转换失败");
  await saveBook(name, data);
  try {
    await bindBook(fileName, name);
  } catch (e) {
    await deleteBook(name).catch((err) => warn(`回滚删除世界书「${name}」失败`, err));
    throw e;
  }
  existingNames.add(name);
  const inMemory = listCards().find((item2) => item2.avatar === fileName);
  if (inMemory) remembered.set(fileName, { stamp: stampOf(inMemory), book: name });
  return name;
}
async function restoreBook(fileName, { name: originalName, text }, existingNames) {
  const name = makeBookName(originalName, existingNames);
  await importBook(name, text);
  try {
    await bindBook(fileName, name);
  } catch (e) {
    await deleteBook(name).catch((err) => warn(`回滚删除世界书「${name}」失败`, err));
    throw e;
  }
  existingNames.add(name);
  const inMemory = listCards().find((item2) => item2.avatar === fileName);
  if (inMemory) remembered.set(fileName, { stamp: stampOf(inMemory), book: name });
  return name;
}
async function loadOverview(includeBindings = false) {
  const [books, protectedBooks] = await Promise.all([listBooks(), includeBindings ? protection({ live: false }) : null]);
  let globals = [];
  try {
    globals = await listGlobalBooks();
  } catch (e) {
    warn("读取全局启用的世界书失败", e);
  }
  return { books, globals: new Set(globals), ...protectedBooks };
}
function openEditor(name) {
  openBookEditor(name);
}
async function setGlobal(name, enabled) {
  const current2 = await listGlobalBooks();
  if (current2.includes(name) === enabled) return;
  await setGlobalBooks(enabled ? [...current2, name] : current2.filter((n) => n !== name));
}

// src/core/catalog.js
var records = [];
var byFile = /* @__PURE__ */ new Map();
var listener2 = null;
var derived = /* @__PURE__ */ new Map();
var SUMMARY_KEY = "cm_card_summaries";
var SUMMARY_FORMAT = 3;
function onChange2(fn) {
  listener2 = fn;
}
function isTrue(value) {
  return value === true || value === "true";
}
function parseDate(value) {
  if (typeof value === "number") return value;
  if (typeof value !== "string" || !value) return 0;
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2}) ?@ ?(\d{1,2})h ?(\d{1,2})m ?(\d{1,2})s/.exec(value);
  const time = m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() : Date.parse(value);
  return Number.isFinite(time) ? time : 0;
}
function createdAtOf(raw) {
  return parseDate(raw.create_date) || Number(raw.date_added) || 0;
}
function derivedOf(fileName, stamp) {
  let entry = derived.get(fileName);
  if (!entry || entry.stamp !== stamp) {
    entry = { stamp };
    derived.set(fileName, entry);
  }
  return entry;
}
function toRecord(raw, current2) {
  const data = raw.data || {};
  const stamp = `${raw.date_added || 0}|${raw.data_size || 0}`;
  const partial = !!raw.shallow || !data.extensions;
  return {
    fileName: raw.avatar,
    name: raw.name || data.name || raw.avatar.replace(/\.png$/i, ""),
    avatarUrl: `${cardImageUrl(raw.avatar)}?v=${Math.round(Number(raw.date_added) || 0)}`,
    fav: isTrue(raw.fav) || isTrue(data.extensions?.fav),
    version: data.character_version || "",
    versionLabel: versionLabel({ name: raw.name || data.name, version: data.character_version }),
    book: knownBookOf(raw) ?? derivedOf(raw.avatar, stamp).book ?? null,
    createdAt: createdAtOf(raw),
    lastChatAt: Number(raw.date_last_chat) || 0,
    current: raw.avatar === current2,
    partial,
    stamp,
    raw
  };
}
function sync() {
  let current2 = null;
  try {
    current2 = currentCard();
  } catch (e) {
    warn("读取当前角色失败", e);
  }
  records = listCards().filter((raw) => raw?.avatar).map((raw) => toRecord(raw, current2));
  byFile = new Map(records.map((record2) => [record2.fileName, record2]));
  for (const fileName of derived.keys()) if (!byFile.has(fileName)) derived.delete(fileName);
  return records;
}
async function reload() {
  await refreshCards();
  return sync();
}
function all() {
  return records;
}
function get(fileName) {
  return byFile.get(fileName) || null;
}
var TOKENS_PER = { han: 0.9, punct: 0.35, line: 2.5, word: 0.25 };
var isSpace = (code) => code === 32 || code >= 9 && code <= 13 || code === 12288 || code === 160 || code === 65279 || code === 5760 || code >= 8192 && code <= 8202 || code === 8232 || code === 8233 || code === 8239 || code === 8287;
function tokensIn(source) {
  if (typeof source !== "string") return 0;
  const text = source.includes("<%") ? source.replace(/<%[\s\S]*?%>/g, "") : source;
  let han = 0;
  let word = 0;
  let punct = 0;
  let line = 0;
  let inBreak = false;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (isSpace(code)) {
      if (code === 10 && !inBreak) {
        line += 1;
        inBreak = true;
      }
      continue;
    }
    inBreak = false;
    if (code >= 13312 && code <= 40959) han += 1;
    else if (code >= 97 && code <= 122 || code >= 65 && code <= 90 || code >= 48 && code <= 57) word += 1;
    else punct += 1;
  }
  return han * TOKENS_PER.han + punct * TOKENS_PER.punct + word * TOKENS_PER.word + line * TOKENS_PER.line;
}
function estimateTokens(card) {
  const data = card.data || card;
  let tokens = tokensIn(data.description);
  for (const entry of Object.values(data.character_book?.entries || {})) {
    if (!/\[initvar\]/i.test(entry?.comment || entry?.name || "")) tokens += tokensIn(entry?.content);
  }
  return Math.round(tokens);
}
function tokensOf(record2) {
  let entry = derivedOf(record2.fileName, record2.stamp);
  if (entry.tokens === void 0 && !record2.partial) {
    loadSummaries();
    entry = derivedOf(record2.fileName, record2.stamp);
    if (entry.tokens === void 0) {
      Object.assign(entry, { book: record2.book, tokens: estimateTokens(record2.raw) });
      saveSummariesSoon();
    }
  }
  return entry.tokens ?? 0;
}
var summariesLoaded = false;
function loadSummaries() {
  if (summariesLoaded) return;
  summariesLoaded = true;
  try {
    const saved = JSON.parse(localStorage.getItem(SUMMARY_KEY) || "{}");
    if (saved.format !== SUMMARY_FORMAT) return;
    for (const [fileName, [stamp, book, tokens]] of Object.entries(saved.cards)) {
      if (derived.get(fileName)?.tokens === void 0) derived.set(fileName, { stamp, book, tokens });
    }
  } catch (e) {
    warn("读取卡片摘要缓存失败", e);
  }
}
function saveSummaries() {
  const out = {};
  for (const record2 of records) {
    const entry = derived.get(record2.fileName);
    if (entry?.tokens !== void 0) out[record2.fileName] = [entry.stamp, entry.book, entry.tokens];
  }
  try {
    localStorage.setItem(SUMMARY_KEY, JSON.stringify({ format: SUMMARY_FORMAT, cards: out }));
  } catch (e) {
    warn("保存卡片摘要缓存失败", e);
  }
}
var saveTimer = 0;
function saveSummariesSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveSummaries, 0);
}
var hydrated = false;
var hydrating = null;
function hydrate() {
  if (hydrating) return hydrating;
  if (!records.some((record2) => record2.partial)) return Promise.resolve();
  hydrating = (async () => {
    const firstRun = !hydrated;
    if (firstRun) {
      hydrated = true;
      loadSummaries();
      sync();
    }
    const pending = records.filter((record2) => record2.partial && derivedOf(record2.fileName, record2.stamp).tokens === void 0);
    await mapLimit(pending, 6, async (record2) => {
      try {
        const card = await fetchCard(record2.fileName);
        Object.assign(derivedOf(record2.fileName, record2.stamp), { book: boundBookOf(card), tokens: estimateTokens(card) });
      } catch (e) {
        warn(`读取角色卡「${record2.fileName}」失败`, e);
      }
    });
    if (pending.length) {
      sync();
      saveSummaries();
    }
    if ((firstRun || pending.length) && listener2) listener2();
  })().finally(() => {
    hydrating = null;
  });
  return hydrating;
}
function matchesSearch(name, query) {
  const text = String(name || "").toLowerCase();
  for (const part of String(query || "").toLowerCase().split(/\s+/)) {
    if (!part) continue;
    if (part.startsWith("-") && part.length > 1) {
      if (text.includes(part.slice(1))) return false;
    } else if (!text.includes(part)) {
      return false;
    }
  }
  return true;
}
var SORT_KEYS = {
  date: (record2) => record2.createdAt,
  last_chat: (record2) => record2.lastChatAt,
  tokens: (record2) => tokensOf(record2)
};
var byName = new Intl.Collator(void 0, { numeric: true, sensitivity: "base" });
function compare(a, b, sortBy, sortOrder) {
  const key = SORT_KEYS[sortBy];
  const result = key ? key(a) - key(b) : byName.compare(a.name, b.name);
  return sortOrder === "asc" ? result : -result;
}
function arrange(list, { search, sortBy, sortOrder }) {
  const found = search ? list.filter((record2) => matchesSearch(record2.name, search)) : list;
  const sorted2 = [...found].sort((a, b) => compare(a, b, sortBy, sortOrder));
  const currentIndex = sorted2.findIndex((record2) => record2.current);
  if (currentIndex > 0) sorted2.unshift(sorted2.splice(currentIndex, 1)[0]);
  return sorted2;
}
function versionParts(version) {
  const parts = String(version || "").match(/\d+/g);
  return parts ? parts.map(Number) : null;
}
function effectiveVersion(card) {
  const name = String(card.name || "").trim();
  return versionParts(name.slice(versionlessName(name).length)) || versionParts(card.version);
}
function versionLabel(card) {
  const name = String(card.name || "").trim();
  const tail = versionParts(name.slice(versionlessName(name).length));
  return tail ? tail.join(".") : String(card.version || "").trim().replace(/^v(?=\d)/i, "");
}
function versionedName(card) {
  const name = String(card.name || "").trim();
  const label = versionLabel(card);
  return label && versionlessName(name) === name ? `${name} v${label}` : name;
}
function compareParts(va, vb) {
  if (va && vb) {
    for (let i = 0; i < Math.max(va.length, vb.length); i++) {
      const diff = (vb[i] || 0) - (va[i] || 0);
      if (diff) return diff;
    }
    return 0;
  }
  return va ? -1 : vb ? 1 : 0;
}
function compareNewestFirst(a, b) {
  return compareParts(effectiveVersion(a), effectiveVersion(b)) || compareParts(versionParts(a.version), versionParts(b.version)) || b.createdAt - a.createdAt;
}
function isOlder(incoming, existing) {
  const [va, vb] = [effectiveVersion(incoming), effectiveVersion(existing)];
  if (!va || !vb) return false;
  const [fa, fb] = [versionParts(incoming.version), versionParts(existing.version)];
  return (compareParts(va, vb) || (fa && fb ? compareParts(fa, fb) : 0)) > 0;
}
function groupSameName(cards) {
  const groups2 = /* @__PURE__ */ new Map();
  for (const card of cards) {
    const core = versionlessName(card.name);
    if (!groups2.has(core)) groups2.set(core, []);
    groups2.get(core).push(card);
  }
  for (const group of groups2.values()) group.sort(compareNewestFirst);
  return groups2;
}
function duplicateGroups() {
  return [...groupSameName(records)].filter(([, cards]) => cards.length > 1).map(([name, cards]) => ({ name, cards }));
}
function liveCard(raw) {
  return { fileName: raw.avatar, name: String(raw.name || raw.data?.name || "").trim(), version: raw.data?.character_version || "", createdAt: createdAtOf(raw) };
}
function predecessorFinder() {
  const cards = listCards().filter((raw) => raw?.avatar).map(liveCard);
  const groups2 = groupSameName(cards.filter((card) => card.name));
  return (incoming) => {
    const group = groups2.get(versionlessName(incoming.name)) || [];
    const old = group.find((card) => card.name === incoming.name) || group[0];
    return old ? { fileName: old.fileName, title: versionedName(old), older: isOlder(incoming, old) } : null;
  };
}
function relate(fileName, incoming) {
  const raw = listCards().find((card) => card?.avatar === fileName);
  if (!raw) return null;
  const old = liveCard(raw);
  return { title: versionedName(old), sameName: versionlessName(old.name) === versionlessName(incoming.name), older: isOlder(incoming, old) };
}
function previewGreeting(text, charName) {
  return String(text || "").replace(/<UpdateVariable>[\s\S]*?<\/UpdateVariable>/gi, "").replace(/<StatusPlaceHolder[^>]*>/gi, "").replace(/\{\{\s*char\s*\}\}/gi, charName).replace(/\{\{\s*user\s*\}\}/gi, userName()).trim();
}
async function loadDetail(fileName) {
  const record2 = get(fileName);
  const card = record2 && !record2.partial ? record2.raw : await fetchCard(fileName);
  const data = card.data || card;
  const name = data.name || record2?.name || "";
  const greetings = [data.first_mes ?? card.first_mes, ...Array.isArray(data.alternate_greetings) ? data.alternate_greetings : []];
  return {
    creator: data.creator || "",
    description: data.description ?? card.description ?? "",
    version: data.character_version || "",
    book: boundBookOf(card),
    tokens: estimateTokens(card),
    greetings: greetings.map((text) => previewGreeting(text, name)).filter(Boolean)
  };
}
async function loadChats(fileName) {
  const chats = (await listChats(fileName)).filter((chat) => chat.messages > 0);
  const lastPlayed = String(get(fileName)?.raw.chat || "");
  const timeOf = (id) => {
    const m = id.match(/(\d{4})-(\d{2})-(\d{2})@(\d{2})h(\d{2})m(\d{2})s(\d{3})?/);
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6], +(m[7] || 0)) : 0;
  };
  return chats.sort((a, b) => (b.id === lastPlayed) - (a.id === lastPlayed) || timeOf(b.id) - timeOf(a.id));
}
async function fileSizeOf(fileName) {
  const record2 = get(fileName);
  const entry = record2 ? derivedOf(fileName, record2.stamp) : {};
  if (entry.fileSize === void 0) entry.fileSize = await fetchCardSize(fileName);
  return entry.fileSize;
}

// src/core/tags.js
var tags_exports = {};
__export(tags_exports, {
  DEFAULT_COLOR: () => DEFAULT_COLOR,
  all: () => all2,
  assign: () => assign,
  attach: () => attach,
  byId: () => byId,
  byName: () => byName2,
  countCards: () => countCards,
  create: () => create,
  detach: () => detach,
  has: () => has,
  idsOf: () => idsOf,
  ofCard: () => ofCard,
  remove: () => remove,
  setOrder: () => setOrder,
  sorted: () => sorted,
  unassign: () => unassign,
  update: () => update
});

// src/core/prefs.js
var DEFS = {
  sortBy: ["cm_sort_by", "date"],
  sortOrder: ["cm_sort_order", "desc"],
  cardsPerRow: ["cm_cards_per_row", 0],
  tagOrder: ["cm_tag_order", []],
  deleteBookWithCard: ["cm_last_del_world", false],
  hideCoverTags: ["cm_hide_cover_tags", false],
  hideCovers: ["cm_sfw_mode", false],
  sidebarWidth: ["cm_sidebar_width", 140],
  windowMode: ["cm2_win_mode", false],
  windowPlaced: ["cm2_win_state", 0],
  winX: ["cm2_win_x", 0],
  winY: ["cm2_win_y", 0],
  winW: ["cm2_win_w", 100],
  winH: ["cm2_win_h", 100]
};
var cache = /* @__PURE__ */ new Map();
function parse(raw, fallback) {
  if (raw === null) return fallback;
  if (typeof fallback === "boolean") return raw === "true";
  if (typeof fallback === "number") {
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : fallback;
  }
  if (Array.isArray(fallback)) {
    try {
      const list = JSON.parse(raw);
      return Array.isArray(list) ? list : fallback;
    } catch (e) {
      return fallback;
    }
  }
  return raw;
}
function get2(name) {
  if (cache.has(name)) return cache.get(name);
  const [key, fallback] = DEFS[name];
  let value = fallback;
  try {
    value = parse(localStorage.getItem(key), fallback);
  } catch (e) {
    console.warn("[CardManager] 读取本地偏好失败", e);
  }
  cache.set(name, value);
  return value;
}
function set(name, value) {
  cache.set(name, value);
  const [key] = DEFS[name];
  try {
    localStorage.setItem(key, Array.isArray(value) ? JSON.stringify(value) : String(value));
  } catch (e) {
    console.warn("[CardManager] 保存本地偏好失败", e);
  }
}

// src/core/tags.js
var DEFAULT_COLOR = "#84cc16";
function all2() {
  return tags();
}
function byId(tagId) {
  return tags().find((tag) => tag.id === tagId) || null;
}
function byName2(name) {
  const key = String(name).trim().toLowerCase();
  return tags().find((tag) => tag.name.trim().toLowerCase() === key);
}
function uniqueName2(name, exceptId) {
  const value = name.trim();
  if (!value) throw new Error("请输入标签名称");
  const other = byName2(value);
  if (other && other.id !== exceptId) throw new Error("标签名称已存在");
  return value;
}
function sorted() {
  const rank = new Map(get2("tagOrder").map((id, index) => [id, index]));
  return [...tags()].sort((a, b) => {
    const ra = rank.get(a.id);
    const rb = rank.get(b.id);
    if (ra !== void 0 && rb !== void 0) return ra - rb;
    if (ra !== void 0) return -1;
    if (rb !== void 0) return 1;
    return a.name.localeCompare(b.name, "zh-CN");
  });
}
function setOrder(tagIds) {
  set("tagOrder", tagIds);
}
function create(name, color) {
  const list = tags();
  const tag = {
    id: uuid(),
    name: uniqueName2(name),
    folder_type: "NONE",
    filter_state: "UNDEFINED",
    sort_order: Math.max(0, ...list.map((t) => Number(t.sort_order) || 0)) + 1,
    is_hidden_on_character_card: false,
    color: color || DEFAULT_COLOR,
    color2: "",
    create_date: Date.now()
  };
  list.push(tag);
  saveSettings();
  return tag;
}
function update(tagId, { name, color }) {
  const tag = byId(tagId);
  if (!tag) return;
  if (name !== void 0) tag.name = uniqueName2(name, tagId);
  if (color !== void 0) tag.color = color;
  saveSettings();
}
function remove(tagIds) {
  const doomed = new Set(tagIds);
  const list = tags();
  for (let i = list.length - 1; i >= 0; i--) if (doomed.has(list[i].id)) list.splice(i, 1);
  const map = tagMap();
  for (const key of Object.keys(map)) {
    if (Array.isArray(map[key]) && map[key].some((id) => doomed.has(id))) map[key] = map[key].filter((id) => !doomed.has(id));
  }
  saveSettings();
}
function idsOf(fileName) {
  const ids = tagMap()[fileName];
  return Array.isArray(ids) ? ids : [];
}
function ofCard(fileName) {
  const ids = new Set(idsOf(fileName));
  return ids.size ? sorted().filter((tag) => ids.has(tag.id)) : [];
}
function has(fileName, tagId) {
  return idsOf(fileName).includes(tagId);
}
function assign(fileNames, tagId) {
  const map = tagMap();
  let changed = 0;
  for (const fileName of fileNames) {
    if (!Array.isArray(map[fileName])) map[fileName] = [];
    if (map[fileName].includes(tagId)) continue;
    map[fileName].push(tagId);
    changed += 1;
  }
  if (changed) saveSettings();
  return changed;
}
function unassign(fileNames, tagId) {
  const map = tagMap();
  let changed = 0;
  for (const fileName of fileNames) {
    const index = idsOf(fileName).indexOf(tagId);
    if (index === -1) continue;
    map[fileName].splice(index, 1);
    changed += 1;
  }
  if (changed) saveSettings();
  return changed;
}
function countCards(fileNames) {
  const perTag = /* @__PURE__ */ new Map();
  let untagged = 0;
  for (const fileName of fileNames) {
    const ids = idsOf(fileName);
    if (!ids.length) untagged += 1;
    for (const id of ids) perTag.set(id, (perTag.get(id) || 0) + 1);
  }
  return { perTag, untagged };
}
function detach(fileName) {
  const map = tagMap();
  const ids = idsOf(fileName).slice();
  if (fileName in map) {
    delete map[fileName];
    saveSettings();
  }
  return ids;
}
function attach(fileName, tagIds) {
  if (!tagIds.length) return;
  tagMap()[fileName] = tagIds.slice();
  saveSettings();
}

// src/core/flows.js
var flows_exports = {};
__export(flows_exports, {
  NEW_CHAT: () => NEW_CHAT,
  deleteBooks: () => deleteBooks,
  deleteCards: () => deleteCards,
  exportCards: () => exportCards,
  importBatch: () => importBatch,
  importFiles: () => importFiles,
  inspectDelete: () => inspectDelete,
  inspectUpdate: () => inspectUpdate,
  mergeCards: () => mergeCards,
  onboardAll: () => onboardAll,
  play: () => play,
  prepareImport: () => prepareImport,
  setFavorite: () => setFavorite2,
  updateCard: () => updateCard
});

// src/core/sources.js
function cleanUrl(text) {
  const url = String(text || "").trim();
  return /^https?:\/\/\S+$/i.test(url) ? url : "";
}
function of(fileName) {
  return cleanUrl(sourceMap()[fileName]);
}
function set2(fileName, url) {
  const map = sourceMap();
  const clean = cleanUrl(url);
  if (!(fileName in map) && !clean) return;
  if (clean) map[fileName] = clean;
  else delete map[fileName];
  saveSettings();
}
function detach2(fileName) {
  const url = of(fileName);
  set2(fileName, "");
  return url;
}

// src/core/card-file.js
async function parseCardFile(file) {
  if (/\.json$/i.test(file.name)) {
    return JSON.parse(await file.text());
  }
  if (/\.png$/i.test(file.name)) {
    return parseCardFromPng(new Uint8Array(await file.arrayBuffer()));
  }
  throw new Error("仅支持 PNG 与 JSON 文件");
}
function classifyPayload(payload) {
  if (!payload || typeof payload !== "object") return "unknown";
  const spec = payload.spec;
  if (spec === "chara_card_v2" || spec === "chara_card_v3") return "card";
  const data = payload.data && typeof payload.data === "object" ? payload.data : payload;
  const entries2 = payload.entries;
  if (entries2 && typeof entries2 === "object" && !Array.isArray(entries2)) return "worldbook";
  if (data.first_mes !== void 0 || data.name !== void 0 && data.description !== void 0) return "card";
  return "unknown";
}
var PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
function readU32(bytes, pos) {
  return (bytes[pos] << 24 | bytes[pos + 1] << 16 | bytes[pos + 2] << 8 | bytes[pos + 3]) >>> 0;
}
function ascii(bytes, pos, len) {
  let out = "";
  for (let i = 0; i < len; i++) out += String.fromCharCode(bytes[pos + i]);
  return out;
}
function findZero(bytes, from, to) {
  for (let i = from; i < to; i++) if (bytes[i] === 0) return i;
  return -1;
}
async function inflate(data) {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
function base64ToBytes(text) {
  const bin = atob(text);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function decodeCardPayload(payload) {
  const utf8 = new TextDecoder("utf-8", { fatal: true });
  let base64Error;
  try {
    return JSON.parse(utf8.decode(base64ToBytes(ascii(payload, 0, payload.length))));
  } catch (e) {
    base64Error = e;
  }
  try {
    return JSON.parse(utf8.decode(payload));
  } catch (e) {
    throw new Error(`角色卡解码失败，base64：${base64Error.message}，UTF-8：${e.message}`);
  }
}
async function parseCardFromPng(bytes) {
  if (PNG_SIGNATURE.some((b, i) => bytes[i] !== b)) throw new Error("不是有效的 PNG 文件");
  const texts = /* @__PURE__ */ new Map();
  const alternatives = /* @__PURE__ */ new Map();
  let pos = 8;
  while (pos + 12 <= bytes.length) {
    const len = readU32(bytes, pos);
    const type = ascii(bytes, pos + 4, 4);
    const start2 = pos + 8;
    const end = start2 + len;
    if (end + 4 > bytes.length) break;
    if (type === "tEXt") {
      const zero = findZero(bytes, start2, end);
      if (zero !== -1) {
        const key = ascii(bytes, start2, zero - start2).toLowerCase();
        if (!texts.has(key)) texts.set(key, bytes.subarray(zero + 1, end));
      }
    } else if (type === "zTXt") {
      const zero = findZero(bytes, start2, end);
      if (zero !== -1) {
        const method = bytes[zero + 1];
        if (method !== 0) throw new Error(`zTXt 块压缩方式应为 0 即 deflate，实际为 ${method}`);
        const key = ascii(bytes, start2, zero - start2).toLowerCase();
        if (!alternatives.has(key)) alternatives.set(key, () => inflate(bytes.subarray(zero + 2, end)));
      }
    } else if (type === "iTXt") {
      const zero = findZero(bytes, start2, end);
      if (zero !== -1) {
        const keyword = ascii(bytes, start2, zero - start2).toLowerCase();
        const compressed = bytes[zero + 1] === 1;
        const langEnd = findZero(bytes, zero + 3, end);
        const transEnd = langEnd === -1 ? -1 : findZero(bytes, langEnd + 1, end);
        if (transEnd === -1) {
          console.warn(`[CardManager] iTXt 块「${keyword}」结构不完整，已跳过`);
        } else {
          const payload = bytes.subarray(transEnd + 1, end);
          if (!alternatives.has(keyword)) alternatives.set(keyword, () => compressed ? inflate(payload) : payload);
        }
      }
    }
    pos = end + 4;
  }
  const fallback = alternatives.get("ccv3") || alternatives.get("chara");
  const raw = texts.get("ccv3") ?? texts.get("chara") ?? await fallback?.();
  if (!raw || !raw.length) throw new Error("PNG 中无角色卡数据，缺少 ccv3 与 chara 块");
  return decodeCardPayload(raw);
}

// src/core/zip.js
var CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(bytes) {
  let crc = 4294967295;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 255] ^ crc >>> 8;
  return (crc ^ 4294967295) >>> 0;
}
function dosDateTime(date) {
  const time = date.getHours() << 11 | date.getMinutes() << 5 | Math.floor(date.getSeconds() / 2);
  const day = Math.max(0, date.getFullYear() - 1980) << 9 | date.getMonth() + 1 << 5 | date.getDate();
  return { time, day };
}
var MAX_ZIP_BYTES = 4294967295;
function buildZip(files, now = /* @__PURE__ */ new Date()) {
  if (files.length > 65535) throw new Error("ZIP 文件数量超过上限");
  let totalBytes = 0;
  for (const file of files) {
    if (file.data.length > MAX_ZIP_BYTES) throw new Error(`文件「${file.name}」超过 ZIP 单文件 4GB 上限，无法打包`);
    totalBytes += file.data.length;
  }
  if (totalBytes > MAX_ZIP_BYTES) throw new Error("文件总大小超过 ZIP 4GB 上限，无法打包");
  const encoder2 = new TextEncoder();
  const { time, day } = dosDateTime(now);
  const parts = [];
  const central = [];
  let offset = 0;
  const u16 = (v) => new Uint8Array([v & 255, v >> 8 & 255]);
  const u32 = (v) => new Uint8Array([v & 255, v >> 8 & 255, v >> 16 & 255, v >>> 24 & 255]);
  for (const file of files) {
    const nameBytes = encoder2.encode(file.name);
    const crc = crc32(file.data);
    const common = [u16(20), u16(2048), u16(0), u16(time), u16(day), u32(crc), u32(file.data.length), u32(file.data.length), u16(nameBytes.length), u16(0)];
    parts.push(u32(67324752), ...common, nameBytes, file.data);
    central.push({ nameBytes, crc, size: file.data.length, offset, common });
    offset += 30 + nameBytes.length + file.data.length;
  }
  const centralParts = [];
  let centralSize = 0;
  for (const entry of central) {
    const record2 = [u32(33639248), u16(20), ...entry.common, u16(0), u16(0), u16(0), u32(0), u32(entry.offset), entry.nameBytes];
    centralParts.push(...record2);
    centralSize += 46 + entry.nameBytes.length;
  }
  const eocd = [u32(101010256), u16(0), u16(0), u16(files.length), u16(files.length), u32(centralSize), u32(offset), u16(0)];
  const all3 = [...parts, ...centralParts, ...eocd];
  const total = all3.reduce((sum, part) => sum + part.length, 0);
  if (total > MAX_ZIP_BYTES) throw new Error("ZIP 总大小超过 4GB 上限");
  const out = new Uint8Array(total);
  let pos = 0;
  for (const part of all3) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}
var utf8Decoder = new TextDecoder("utf-8");
var strictUtf8Decoder = new TextDecoder("utf-8", { fatal: true });
var latin1Decoder = new TextDecoder("latin1");
function decodeName(bytes, flag) {
  if (flag & 2048) return utf8Decoder.decode(bytes);
  try {
    return strictUtf8Decoder.decode(bytes);
  } catch (e) {
    return latin1Decoder.decode(bytes);
  }
}
async function inflateRaw(data) {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
function findEOCD(bytes) {
  const min = Math.max(0, bytes.length - 22 - 65535);
  for (let i = bytes.length - 22; i >= min; i--) {
    if (bytes[i] === 80 && bytes[i + 1] === 75 && bytes[i + 2] === 5 && bytes[i + 3] === 6) return i;
  }
  return -1;
}
async function readZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (pos) => view.getUint16(pos, true);
  const u32 = (pos) => view.getUint32(pos, true);
  const eocd = findEOCD(bytes);
  if (eocd === -1) throw new Error("无效的 ZIP 文件，缺少结束记录");
  const count2 = u16(eocd + 10);
  let cdOffset = u32(eocd + 16);
  const entries2 = [];
  for (let i = 0; i < count2; i++) {
    if (cdOffset + 46 > bytes.length || u32(cdOffset) !== 33639248) {
      throw new Error("ZIP 中央目录已损坏");
    }
    const flag = u16(cdOffset + 8);
    const method = u16(cdOffset + 10);
    const crc = u32(cdOffset + 16);
    const compSize = u32(cdOffset + 20);
    const size = u32(cdOffset + 24);
    const nameLen = u16(cdOffset + 28);
    const extraLen = u16(cdOffset + 30);
    const commentLen = u16(cdOffset + 32);
    const localOff = u32(cdOffset + 42);
    const nameBytes = bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen);
    const name = decodeName(nameBytes, flag);
    cdOffset += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith("/")) continue;
    if (u32(localOff) !== 67324752) throw new Error(`ZIP 条目「${name}」文件头已损坏`);
    const lNameLen = u16(localOff + 26);
    const lExtraLen = u16(localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    if (flag & 1) throw new Error("不支持加密 ZIP 文件");
    if (dataStart + compSize > bytes.length) throw new Error("ZIP 条目已截断");
    const comp = bytes.subarray(dataStart, dataStart + compSize);
    let data;
    if (method === 0) data = comp.slice();
    else if (method === 8) data = await inflateRaw(comp);
    else throw new Error(`ZIP 条目「${name}」使用了不支持的压缩方式 ${method}`);
    if (data.length !== size || crc32(data) !== crc) throw new Error(`ZIP 条目「${name}」校验失败`);
    entries2.push({ name, data });
  }
  return entries2;
}

// src/core/flows.js
var PLAYING = "当前角色正在聊天，请先切换角色";
var writing = false;
function exclusive(run) {
  return async (...args) => {
    if (writing) throw new Error("正在处理其他操作，请稍候");
    writing = true;
    try {
      return await run(...args);
    } finally {
      writing = false;
    }
  };
}
function isFavorite(card) {
  return [card?.fav, card?.data?.extensions?.fav].some((fav) => fav === true || fav === "true");
}
function hasRegex(card) {
  const scripts = card?.data?.extensions?.regex_scripts;
  return Array.isArray(scripts) && scripts.length > 0;
}
async function expandZips(files, report, backups) {
  const out = [];
  for (const file of files) {
    if (!/\.zip$/i.test(file.name)) {
      out.push(file);
      continue;
    }
    try {
      const entries2 = await readZip(new Uint8Array(await file.arrayBuffer()));
      const { found, rest } = takeBackups(entries2.filter((entry) => !entry.name.split("/").includes("__MACOSX")));
      backups.push(...found);
      const picked = rest.filter((entry) => !entry.name.split("/").pop().startsWith(".") && /\.(png|json)$/i.test(entry.name));
      if (!picked.length && !found.length) report.skipped.push(file.name);
      for (const entry of picked) out.push(makeFile(entry.data, entry.name.split("/").pop()));
    } catch (e) {
      error(`ZIP「${file.name}」解压失败`, e);
      report.failed.push({ name: file.name, error: "ZIP 解压失败" });
    }
  }
  return out;
}
async function kindOf(file) {
  if (/\.png$/i.test(file.name)) return "card";
  if (!/\.json$/i.test(file.name)) return "unknown";
  try {
    return classifyPayload(JSON.parse(await file.text()));
  } catch (e) {
    warn(`文件「${file.name}」不是有效的 JSON 文件`, e);
    return "unknown";
  }
}
async function importBookFile(file, existingNames) {
  const text = await file.text();
  const name = makeBookName(JSON.parse(text)?.name || file.name.replace(/\.json$/i, ""), existingNames);
  await importBook(name, text);
  existingNames.add(name);
  return name;
}
async function preservedNameFor(file, taken) {
  let base;
  try {
    const card = await parseCardFile(file);
    base = sanitizeName(card?.data?.name || card?.name);
  } catch (e) {
    warn(`导入前解析「${file.name}」失败，将按文件名检测同名卡`, e);
    base = sanitizeName(file.name.replace(/\.(png|json)$/i, ""));
  }
  const inMemory = [...taken].some((name) => name.toLowerCase() === `${base}.png`.toLowerCase());
  if (!base || !inMemory || !await cardExists(`${base}.png`)) return null;
  for (; ; ) {
    const candidate = `${makeCardFileName(base, taken)}.png`;
    if (!await cardExists(candidate)) return candidate;
    taken.add(candidate);
  }
}
async function onboard(fileName, ctx2, savedBook = null) {
  const card = await fetchCard(fileName);
  const bound = boundBookOf(card);
  const books = await ctx2.books();
  const reusable = bound && books.has(bound) && !isBoundByOthers(ctx2.fresh, bound, fileName) && !isBoundByOthers(await ctx2.bindings(), bound, fileName);
  let book = bound;
  if (savedBook) {
    book = await restoreBook(fileName, savedBook, books);
  } else if (!reusable) {
    const created = await provision(fileName, card, books);
    if (created) book = created;
    else if (bound) warn(`角色卡「${fileName}」绑定的世界书「${bound}」${books.has(bound) ? "正被其他角色卡共用" : "不存在"}，且卡内不含内嵌世界书`);
  }
  ctx2.fresh.set(fileName, book);
  if (hasRegex(card)) allowRegex(fileName);
}
async function prepareImport(source) {
  const files = typeof source === "string" ? [await fetchFileFromUrl(source)] : Array.from(source);
  const batch = { cards: [], books: [], skipped: [], failed: [] };
  const backups = [];
  for (const file of await expandZips(files, batch, backups)) {
    const kind = await kindOf(file);
    if (kind === "card") batch.cards.push({ file, name: "", replaces: null, choice: "keep" });
    else if (kind === "worldbook") batch.books.push(file);
    else batch.skipped.push(file.name);
  }
  const predecessor = predecessorFinder();
  const claimed = /* @__PURE__ */ new Set();
  for (const item2 of batch.cards) {
    if (!/\.png$/i.test(item2.file.name)) continue;
    try {
      const card = await parseCardFile(item2.file);
      item2.name = String(card?.data?.name || card?.name || "").trim();
      item2.version = String(card?.data?.character_version || "");
    } catch (e) {
      continue;
    }
    const old = item2.name && predecessor(item2);
    if (!old || claimed.has(old.fileName)) continue;
    Object.assign(item2, { replaces: old.fileName, title: versionedName(item2), oldTitle: old.title, older: old.older });
    claimed.add(old.fileName);
  }
  for (const backup of backups) batch.cards.push({ file: backup.file, name: "", replaces: null, choice: "keep", backup });
  return batch;
}
var importBatch = exclusive(runImportBatch);
async function runImportBatch(batch, { refresh: refresh2 = true, bindings = null, books: knownBooks2 = null } = {}) {
  const report = { cards: [], books: [], chats: 0, replaced: [], skipped: [...batch.skipped], failed: [...batch.failed], incomplete: [], warnings: [] };
  const swaps = batch.cards.filter((item2) => item2.replaces && item2.choice === "replace");
  const additions = batch.cards.filter((item2) => !swaps.includes(item2));
  const books = knownBooks2 ? async () => knownBooks2 : lazy(async () => new Set(await listBooks()));
  for (const file of batch.books) {
    try {
      report.books.push(await importBookFile(file, await books()));
    } catch (e) {
      error(`世界书「${file.name}」导入失败`, e);
      report.failed.push({ name: file.name, error: e.message });
    }
  }
  const ctx2 = {
    books,
    bindings: bindings ? async () => bindings : lazy(loadBindings),
    fresh: /* @__PURE__ */ new Map()
  };
  const taken = new Set(listCards().map((card) => card.avatar));
  for (const { file, backup: saved } of additions) {
    let fileName;
    try {
      fileName = await importCard(file, await preservedNameFor(file, taken));
    } catch (e) {
      error(`文件「${file.name}」导入失败`, e);
      report.failed.push({ name: file.name, error: e.message });
      continue;
    }
    taken.add(fileName);
    report.cards.push(fileName);
    set2(fileName, "");
    try {
      await onboard(fileName, ctx2, saved?.book);
    } catch (e) {
      error(`角色卡「${fileName}」已导入，但世界书或正则配置失败`, e);
      report.incomplete.push({ name: fileName, error: e.message });
    }
    if (saved) {
      const result = await restoreExtras(fileName, saved);
      report.chats += result.restored;
      report.warnings.push(...result.warnings);
    }
  }
  let live = bindings;
  if (!live && swaps.length) {
    try {
      live = await ctx2.bindings();
    } catch (e) {
      if (refresh2 && report.cards.length) {
        saveSettings();
        await refreshCards();
      }
      throw e;
    }
  }
  if (live) for (const [fileName, book] of ctx2.fresh) live.set(fileName, book);
  for (const { file, replaces } of swaps) {
    try {
      const result = await runUpdateCard(replaces, file, { refresh: false, bindings: live, books: await books() });
      if (result.merged) report.replaced.push(result.fileName);
      else {
        report.cards.push(result.fileName);
        report.warnings.push(`「${replaces}」合并失败：${result.error}`);
      }
      report.warnings.push(...result.warnings);
    } catch (e) {
      error(`使用「${file.name}」替换「${replaces}」失败`, e);
      report.failed.push({ name: file.name, error: e.message });
    }
  }
  if (report.cards.length || report.books.length || swaps.length) {
    saveSettings();
    if (refresh2) await refreshCards();
  }
  return report;
}
async function importFiles(inputFiles, options) {
  return importBatch(await prepareImport(inputFiles), options);
}
var onboardAll = exclusive(runOnboardAll);
async function runOnboardAll({ onProgress, dryRun = false } = {}) {
  if (!dryRun) await refreshCards();
  const fileNames = listCards().map((card) => card.avatar);
  const books = new Set(await listBooks());
  const claimed = /* @__PURE__ */ new Set();
  const results = [];
  for (let i = 0; i < fileNames.length; i++) {
    const fileName = fileNames[i];
    if (onProgress) onProgress(i + 1, fileNames.length);
    try {
      const card = await fetchCard(fileName);
      const bound = boundBookOf(card);
      const exists = !!bound && books.has(bound);
      const embedded = !!embeddedBookOf(card);
      let book = bound;
      let action;
      if (exists && !claimed.has(bound)) action = "kept";
      else if (embedded) {
        if (dryRun) books.add(book = provisionName(fileName, card, books));
        else book = await provision(fileName, card, books);
        action = exists ? "split" : bound ? "rebuilt" : "created";
      } else action = exists ? "shared" : bound ? "dangling" : "none";
      if (action === "kept" || embedded) claimed.add(book);
      const regex = hasRegex(card) && !isRegexAllowed(fileName);
      if (regex && !dryRun) allowRegex(fileName);
      results.push({ fileName, action, book, regex });
    } catch (e) {
      error(`角色卡「${fileName}」${dryRun ? "检查" : "补全"}失败`, e);
      results.push({ fileName, action: "failed", error: e.message });
    }
  }
  if (dryRun) return results;
  saveSettings();
  await refreshCards();
  return results;
}
async function destroyCard(fileName, { deleteChats, deleteBook: deleteBook2, protection: protection2, books, migrated }) {
  if (currentCard() === fileName) throw new Error(PLAYING);
  const card = await fetchCard(fileName);
  if (!card?.data) throw new Error("无法读取待删除的角色卡");
  const bookName = boundBookOf(card);
  if (deleteBook2 && protection2.bindings.get(fileName) !== bookName) throw new Error("世界书绑定已变化，请重新确认");
  const index = listCards().findIndex((c) => c.avatar === fileName);
  const memoryCard = listCards()[index];
  const warnings = [];
  const attempt = async (label, action) => {
    try {
      await action();
    } catch (e) {
      warn(`删卡清理：${label}失败`, e);
      warnings.push(`${label}失败`);
    }
  };
  const chatIds = deleteChats ? await listChatIds(fileName) : [];
  if (migrated && (migrated.size !== chatIds.length || chatIds.some((id) => !migrated.has(id)))) {
    throw new Error("迁移期间聊天列表发生变化，已保留旧卡");
  }
  if (currentCard() === fileName) throw new Error(PLAYING);
  try {
    await deleteCard(fileName, { deleteChats });
  } catch (e) {
    const missing = await fetchCard(fileName).then(() => false, (err) => err.status === 404);
    if (!missing) throw e;
    const message = `角色卡「${fileName}」已删除，未能确认聊天目录清理结果`;
    warn(message, e);
    warnings.push(message);
    chatIds.length = 0;
  }
  protection2?.bindings.delete(fileName);
  await attempt("广播删卡事件", async () => {
    for (const chatId of chatIds) await emitChatDeleted(chatId);
    if (memoryCard) await emitCardDeleted(index, memoryCard);
  });
  await attempt("清理账户标志", () => clearAccountFlags(fileName));
  let bookDeleted = false;
  let bookShared = false;
  if (bookName && deleteBook2) {
    await attempt(`删除世界书「${bookName}」`, async () => {
      bookShared = protection2.references.has(bookName) || isBoundByOthers(protection2.bindings, bookName, fileName);
      if (bookShared || !books.has(bookName)) return;
      await deleteBook(bookName);
      books.delete(bookName);
      bookDeleted = true;
    });
  }
  await attempt("清理正则授权", () => revokeRegex(fileName));
  await attempt("清理标签", () => detach(fileName));
  await attempt("清理来源链接", () => detach2(fileName));
  saveSettings();
  return { fileName, bookName, bookDeleted, bookShared, warnings };
}
async function inspectDelete(fileNames) {
  const targets = new Set(fileNames);
  const playing = currentCard();
  const [{ bindings, references }, existing] = await Promise.all([protection({ live: false }), knownBooks()]);
  const exclusive2 = [];
  const shared = [];
  for (const book of new Set(fileNames.map((fileName) => bindings.get(fileName)))) {
    if (!book || !existing.includes(book)) continue;
    const usedOutside = references.has(book) || [...bindings].some(([fileName, bound]) => bound === book && !targets.has(fileName));
    (usedOutside ? shared : exclusive2).push(book);
  }
  return { playing: targets.has(playing), exclusive: exclusive2, shared };
}
var deleteCards = exclusive(runDeleteCards);
async function runDeleteCards(fileNames, { deleteChats, deleteBooks: deleteBooks2, confirmedBooks }) {
  const [protection2, bookNames] = deleteBooks2 ? await Promise.all([protection(), listBooks()]) : [null, []];
  const confirmed = confirmedBooks && new Set(confirmedBooks);
  const books = new Set(bookNames.filter((name) => !confirmed || confirmed.has(name)));
  const report = { deleted: [], failed: [], booksDeleted: 0, warnings: [] };
  for (const fileName of fileNames) {
    try {
      const result = await destroyCard(fileName, { deleteChats, deleteBook: deleteBooks2, protection: protection2, books });
      report.deleted.push(fileName);
      if (result.bookDeleted) report.booksDeleted += 1;
      report.warnings.push(...result.warnings);
    } catch (e) {
      error(`删除「${fileName}」失败`, e);
      report.failed.push({ name: fileName, error: e.message });
    }
  }
  if (report.deleted.length) await refreshCards();
  return report;
}
var deleteBooks = exclusive(runDeleteBooks);
async function runDeleteBooks(names) {
  const { bindings, references } = await protection();
  const bound = /* @__PURE__ */ new Set([...bindings.values(), ...references.keys()]);
  const report = { deleted: [], kept: [], failed: [] };
  for (const name of names) {
    if (bound.has(name)) {
      report.kept.push(name);
      continue;
    }
    try {
      await deleteBook(name);
      report.deleted.push(name);
    } catch (e) {
      error(`删除世界书「${name}」失败`, e);
      report.failed.push({ name, error: e.message });
    }
  }
  return report;
}
var MANIFEST = "card-manager-backup.json";
var CHAT_DIR = "聊天记录";
async function readWholeCard(fileName, card, books) {
  if (!card?.data) throw new Error("角色卡内容读取失败");
  const chats = [];
  for (const id of await listChatIds(fileName)) {
    const messages = await fetchChat(fileName, id);
    if (messages.length) chats.push({ id, messages });
  }
  const png = new Uint8Array(await (await fetchCardBlob(fileName)).arrayBuffer());
  const bookName = boundBookOf(card);
  if (bookName && !books.has(bookName)) throw new Error(`绑定的世界书「${bookName}」不存在`);
  const book = bookName ? { name: bookName, data: await fetchBook(bookName) } : null;
  return { fileName, png, book, chats, chat: card.chat || "", fav: isFavorite(card), tags: ofCard(fileName).map(({ name, color }) => ({ name, color })), source: of(fileName) };
}
function backupFiles(whole, prefix = "") {
  const encoder2 = new TextEncoder();
  const files = [{ name: prefix + whole.fileName, data: whole.png }];
  const manifest = { format: 1, card: whole.fileName, book: null, chats: [], chat: whole.chat, fav: whole.fav, tags: whole.tags, source: whole.source };
  if (whole.book) {
    const file = "世界书/内容.json";
    manifest.book = { name: whole.book.name, file };
    files.push({ name: prefix + file, data: encoder2.encode(JSON.stringify(whole.book.data, null, 2)) });
  }
  for (const { id, messages } of whole.chats) {
    const file = `${CHAT_DIR}/${id.replace(/[/\\]/g, "_")}.jsonl`;
    manifest.chats.push({ id, file });
    files.push({ name: prefix + file, data: encoder2.encode(messages.map((message) => JSON.stringify(message)).join("\n")) });
  }
  files.push({ name: prefix + MANIFEST, data: encoder2.encode(JSON.stringify(manifest, null, 2)) });
  return files;
}
function downloadBackup(label, files) {
  const { date, time } = dateStamp();
  downloadBlob(`备份-${label}-${date.replace(/-/g, "")}-${time}.zip`, new Blob([buildZip(files)], { type: "application/zip" }));
}
function legacyManifest(entries2) {
  const root = entries2.filter((entry) => !entry.name.includes("/"));
  const cards = root.filter((entry) => /\.png$/i.test(entry.name));
  const books = root.filter((entry) => /\.json$/i.test(entry.name));
  const chats = entries2.filter((entry) => entry.name.startsWith(`${CHAT_DIR}/`) && /\.jsonl$/i.test(entry.name));
  if (cards.length !== 1 || books.length > 1 || !chats.length) return null;
  return {
    card: cards[0].name,
    book: books.length ? { name: books[0].name.replace(/\.json$/i, ""), file: books[0].name } : null,
    chats: chats.map(({ name }) => ({ id: name.slice(CHAT_DIR.length + 1).replace(/\.jsonl$/i, ""), file: name }))
  };
}
function takeBackups(entries2) {
  const decoder = new TextDecoder();
  const byName3 = new Map(entries2.map((entry) => [entry.name.normalize("NFC"), entry]));
  const prefixes = entries2.filter((entry) => entry.name.split("/").pop() === MANIFEST).map((entry) => entry.name.normalize("NFC").slice(0, -MANIFEST.length));
  if (prefixes.length && byName3.size !== entries2.length) throw new Error("备份中存在同名文件");
  const manifests = prefixes.map((prefix) => [prefix, JSON.parse(decoder.decode(byName3.get(prefix + MANIFEST).data))]);
  const legacy = manifests.length ? null : legacyManifest(entries2);
  if (legacy) manifests.push(["", legacy]);
  const used = new Set(prefixes.map((prefix) => byName3.get(prefix + MANIFEST)));
  const found = manifests.map(([prefix, manifest]) => {
    const read = (name) => {
      const entry = byName3.get((prefix + name).normalize("NFC"));
      if (!entry) throw new Error(`备份缺少文件「${name}」`);
      used.add(entry);
      return entry.data;
    };
    return {
      file: makeFile(read(manifest.card), manifest.card),
      book: manifest.book ? { name: manifest.book.name, text: decoder.decode(read(manifest.book.file)) } : null,
      chats: (manifest.chats || []).map(({ id, file }) => ({ id, text: decoder.decode(read(file)) })),
      chat: manifest.chat || "",
      fav: !!manifest.fav,
      tags: manifest.tags || [],
      source: manifest.source || ""
    };
  });
  return { found, rest: entries2.filter((entry) => !used.has(entry)) };
}
async function restoreExtras(fileName, backup) {
  const warnings = [];
  try {
    attach(fileName, backup.tags.map(({ name, color }) => (byName2(name) || create(name, color)).id));
    if (backup.fav) await setFavorite(fileName, true, { sync: false });
    set2(fileName, backup.source);
  } catch (e) {
    warn(`备份「${fileName}」的标签或收藏还原失败`, e);
    warnings.push("标签或收藏同步失败");
  }
  let onDisk;
  try {
    onDisk = new Set(await listChatIds(fileName));
  } catch (e) {
    error(`备份「${fileName}」的聊天没有还原，酒馆里现有的聊天读不出来`, e);
    return { restored: 0, warnings: [...warnings, "聊天未能还原"] };
  }
  const last = backup.chat || backup.chats.map((chat) => chat.id).sort().at(-1);
  let pointer = "";
  let restored = 0;
  for (const { id, text } of backup.chats) {
    try {
      const messages = text.split("\n").filter((line) => line.trim()).map((line) => JSON.parse(line));
      if (!messages.length) throw new Error("聊天记录为空");
      let target = id;
      while (onDisk.has(target) && JSON.stringify(await fetchChat(fileName, target)) !== JSON.stringify(messages)) target += "-备份";
      if (!onDisk.has(target)) {
        await saveChat(fileName, target, messages);
        onDisk.add(target);
      }
      restored += 1;
      if (id === last) pointer = target;
    } catch (e) {
      error(`备份里的聊天「${id}」无法还原`, e);
      warnings.push(`聊天「${id}」无法还原`);
    }
  }
  if (pointer) {
    try {
      await setChatPointer(fileName, pointer);
    } catch (e) {
      warn("新卡聊天指针恢复失败", e);
      warnings.push("未能恢复上次聊天位置");
    }
  }
  return { restored, warnings };
}
async function absorb(target, fileName, state2, { books, onMoved = () => {
} }) {
  const card = await fetchCard(fileName);
  if (!card?.data) throw new Error("旧版读取失败");
  let carried = 0;
  let written = 0;
  let pointer = "";
  const migrated = new Set(await listChatIds(fileName));
  for (const id of migrated) {
    const messages = await fetchChat(fileName, id);
    if (!messages.length) continue;
    let name = id;
    let same = false;
    while (state2.taken.has(name) && !(same = JSON.stringify(await fetchChat(target, name)) === JSON.stringify(messages))) name += "-旧版";
    if (!same) {
      await saveChat(target, name, messages);
      state2.taken.add(name);
      written += 1;
    }
    carried += 1;
    if (id === card.chat) pointer = name;
  }
  for (const tagId of idsOf(fileName)) assign([target], tagId);
  if (!of(target)) set2(target, of(fileName));
  if (isFavorite(card) && !state2.favorite) {
    await setFavorite(target, true, { sync: false });
    state2.favorite = true;
  }
  if (pointer && !state2.hasPointer && currentCard() !== target) {
    await setChatPointer(target, pointer);
    state2.hasPointer = true;
  }
  const protection2 = boundBookOf(card) ? await protection() : null;
  onMoved({ chats: carried });
  const destroyed = await destroyCard(fileName, { deleteChats: true, deleteBook: !!protection2, protection: protection2, books, migrated });
  return { written, bookKept: destroyed.bookShared, warnings: destroyed.warnings };
}
var mergeCards = exclusive(runMergeCards);
async function runMergeCards(target, olds, { onProgress, onMoved, refresh: refresh2 = true, books = null } = {}) {
  if (olds.includes(target)) throw new Error("新旧角色卡不能为同一文件");
  if (olds.includes(currentCard())) throw new Error(PLAYING);
  const [targetCard, targetChats] = await Promise.all([fetchCard(target), listChatIds(target)]);
  if (!targetCard?.data) throw new Error("新版读取失败");
  books = books || new Set(await listBooks());
  const state2 = { taken: new Set(targetChats), favorite: isFavorite(targetCard), hasPointer: targetChats.includes(targetCard.chat) };
  const report = { merged: [], failed: [], chats: 0, booksKept: 0, warnings: [] };
  for (let i = 0; i < olds.length; i++) {
    if (onProgress) onProgress(i, olds.length);
    try {
      const result = await absorb(target, olds[i], state2, { books, onMoved });
      report.merged.push(olds[i]);
      report.chats += result.written;
      if (result.bookKept) report.booksKept += 1;
      report.warnings.push(...result.warnings);
    } catch (e) {
      error(`旧版「${olds[i]}」合并进「${target}」失败`, e);
      report.failed.push({ name: olds[i], error: e.message });
    }
  }
  saveSettings();
  if (refresh2) await refreshAfterUpdate();
  return report;
}
var updateCard = exclusive(runUpdateCard);
async function runUpdateCard(fileName, file, { onProgress = () => {
}, refresh: refresh2 = true, bindings = null, books = null } = {}) {
  if (!/\.png$/i.test(file.name)) throw new Error("新版文件必须为 PNG");
  if (currentCard() === fileName) throw new Error(PLAYING);
  const expected = await parseCardFile(file);
  if (!(await fetchCard(fileName))?.data) throw new Error("旧卡读取失败");
  const warnings = [];
  onProgress("import", "start");
  let newFileName;
  try {
    bindings = bindings || await loadBindings();
    books = books || new Set(await listBooks());
    const report = await runImportBatch(await prepareImport([file]), { refresh: false, bindings, books });
    if (report.cards.length !== 1) throw new Error(report.failed[0]?.error || "酒馆未能导入新卡");
    newFileName = report.cards[0];
    if (report.incomplete.length) throw new Error(report.incomplete[0].error);
    const actual = await fetchCard(newFileName);
    const name = String(expected.data?.name || expected.name || "").trim();
    if (newFileName === fileName || !name || actual?.data?.name?.trim() !== name) {
      throw new Error("导入后的角色名称与预检不符");
    }
    const bound = boundBookOf(actual);
    if (embeddedBookOf(expected) && (!bound || !books.has(bound)) || bound !== bindings.get(newFileName)) {
      throw new Error("新版世界书绑定核验失败");
    }
  } catch (e) {
    error("更新中止：新版导入或配置失败", e);
    onProgress("import", "fail", { error: e.message });
    if (!newFileName) throw new Error(`新卡导入失败，旧卡未改动：${e.message}`);
    if (refresh2) await refreshAfterUpdate();
    return { fileName: newFileName, merged: false, error: e.message, warnings };
  }
  await reloadAvatar(newFileName).catch((e) => warn("新卡封面刷新失败", e));
  onProgress("import", "ok", { fileName: newFileName });
  onProgress("move", "start");
  let moved = false;
  try {
    const report = await runMergeCards(newFileName, [fileName], {
      refresh: false,
      books,
      onMoved(info2) {
        moved = true;
        onProgress("move", "ok", info2);
        onProgress("destroy", "start");
      }
    });
    warnings.push(...report.warnings);
    if (report.failed.length) throw new Error(report.failed[0].error);
    bindings.delete(fileName);
    onProgress("destroy", "ok", { bookKept: report.booksKept > 0 });
    return { fileName: newFileName, merged: true, warnings };
  } catch (e) {
    error("更新中止：旧版合并失败", e);
    onProgress(moved ? "destroy" : "move", "fail", { error: e.message });
    return { fileName: newFileName, merged: false, error: e.message, warnings };
  } finally {
    if (refresh2) await refreshAfterUpdate();
  }
}
async function refreshAfterUpdate() {
  await refreshCards().catch((e) => warn("刷新角色列表失败", e));
}
async function inspectUpdate(fileName, file) {
  try {
    const card = await parseCardFile(file);
    const incoming = { name: String(card?.data?.name || card?.name || "").trim(), version: String(card?.data?.character_version || "") };
    const relation = relate(fileName, incoming);
    return relation && { ...relation, newTitle: versionedName(incoming) };
  } catch (e) {
    return null;
  }
}
async function setFavorite2(fileNames, fav) {
  const failed = [];
  await mapLimit(fileNames, 4, async (fileName) => {
    try {
      await setFavorite(fileName, fav);
    } catch (e) {
      error(`角色卡「${fileName}」收藏状态更新失败`, e);
      failed.push(fileName);
    }
  });
  return { done: fileNames.length - failed.length, failed };
}
async function exportCards(fileNames, { whole = false, onProgress } = {}) {
  if (!whole && fileNames.length === 1) {
    downloadBlob(fileNames[0], await fetchCardBlob(fileNames[0]));
    return { packed: 1, failed: [] };
  }
  const single = fileNames.length === 1;
  const books = whole ? new Set(await listBooks()) : null;
  const files = [];
  const failed = [];
  let done = 0;
  await mapLimit(fileNames, whole ? 2 : 4, async (fileName) => {
    try {
      if (whole) files.push(...backupFiles(await readWholeCard(fileName, await fetchCard(fileName), books), single ? "" : `${fileName.replace(/\.png$/i, "")}/`));
      else files.push({ name: `characters/${fileName}`, data: new Uint8Array(await (await fetchCardBlob(fileName)).arrayBuffer()) });
    } catch (e) {
      error(`打包时读取角色卡「${fileName}」失败`, e);
      failed.push(fileName);
      if (single) throw e;
    }
    done += 1;
    if (onProgress) onProgress(done, fileNames.length);
  });
  if (!files.length) throw new Error("全部角色卡读取失败");
  const packed = fileNames.length - failed.length;
  if (whole) downloadBackup(single ? fileNames[0].replace(/\.png$/i, "") : `${packed}张`, files);
  else downloadBlob(`characters_export_${dateStamp().date}.zip`, new Blob([buildZip(files)], { type: "application/zip" }));
  return { packed, failed };
}
var NEW_CHAT = /* @__PURE__ */ Symbol("new chat");
async function play(fileName, chat) {
  await selectCard(fileName);
  if (chat === NEW_CHAT) {
    if (currentChatLength() > 1) await startNewChat();
  } else if (chat) {
    await openChat(chat);
  }
}

// src/ui/styles.css
var styles_default = `.cm-theme-dark {
    --cm-bg: #12141a;
    --cm-bg-sec: #1a1c23;
    --cm-bg-ter: #23252f;
    --cm-border: rgba(255,255,255,0.05);
    --cm-border-light: rgba(255,255,255,0.1);
    --cm-text: #f0f2f5;
    --cm-text-sec: #9098a8;
    --cm-hover: rgba(255,255,255,0.05);
    --cm-active: #6366f1;
    --cm-active-hover: #7477f4;
    --cm-input-bg: rgba(0,0,0,0.4);
    --cm-float: 0 8px 24px rgba(0,0,0,0.35);
    --cm-scrollbar-bg: transparent;
    --cm-scrollbar-thumb: rgba(255,255,255,0.12);
    --cm-r-lg: 12px;
    --cm-r: 8px;
    --cm-r-sm: 4px;
    color-scheme: dark;
}
.cm-theme-dark, .cm-theme-dark * { text-shadow: none; }
.cm-avatar{opacity: 0;background: var(--cm-bg-ter);}
.cm-avatar.loaded { opacity: 1; }
.cm-window-mode {
    position: fixed !important;
    will-change: left, top, width, height;
    width: var(--cm-win-w) !important;
    height: var(--cm-win-h) !important;
    border-radius: var(--cm-r-lg) !important;
    box-shadow: 0 0 0 1px var(--cm-border-light), var(--cm-float) !important;
    overflow: hidden;
    padding: 0 !important;
    margin: 0 !important;
    z-index: 100000 !important;
}
.cm-toolbar.cm-draggable { cursor: move; user-select: none; }
.cm-win-resize-handle { display: none; position: absolute; right: 0; bottom: 0; width: 22px; height: 22px; cursor: nwse-resize; z-index: 60; }
.cm-window-mode .cm-win-resize-handle { display: block; }
.cm-win-resize-handle::after { content: ''; position: absolute; right: 5px; bottom: 5px; width: 10px; height: 10px; border-right: 2px solid var(--cm-text-sec); border-bottom: 2px solid var(--cm-text-sec); border-radius: 0 0 3px 0; opacity: 0.7; }
.cm-win-resize-handle:hover::after { opacity: 1; border-color: var(--cm-text); }
.cm-header-btn.active{ color: var(--cm-active-hover); background: color-mix(in srgb,var(--cm-active) 16%,transparent); }

#charManagerModal *::-webkit-scrollbar { width: 6px; height: 6px; }
#charManagerModal *::-webkit-scrollbar-track { background: var(--cm-scrollbar-bg); border-radius: 3px; }
#charManagerModal *::-webkit-scrollbar-thumb { background: var(--cm-scrollbar-thumb); border-radius: 3px; transition: background 0.2s; }
#charManagerModal *::-webkit-scrollbar-thumb:hover { background: var(--cm-active); }
#charManagerModal *::-webkit-scrollbar-corner { background: transparent; }
#charManagerModal * { scrollbar-width: thin; scrollbar-color: var(--cm-scrollbar-thumb) transparent; }

#charManagerModal{display:none;position:fixed;z-index:99999;left:0;top:0;width:100vw;height:100vh;height:100dvh;background:var(--cm-bg);font-family:"Inter var","Inter",-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",Roboto,"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif;font-feature-settings:"cv02","cv03","cv04","cv11";-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility;letter-spacing:-0.01em;}
#charManagerModal.cm-prepaint{visibility:hidden;pointer-events:none;}
.cm-dialog{background:var(--cm-bg);color:var(--cm-text);width:100%;height:100%;display:flex;flex-direction:column;overflow:hidden;animation:cm-fade-in 0.15s ease-out;}
#charManagerModal.cm-mobile .cm-dialog{animation:none;}
.cm-close{background:transparent;border:none;color:var(--cm-text-sec);font-size:22px;width:32px;height:32px;border-radius:var(--cm-r);cursor:pointer;display:flex;justify-content:center;align-items:center;transition:all 0.2s cubic-bezier(0.4, 0, 0.2, 1);}
.cm-close:hover{background:var(--cm-hover);color:var(--cm-text);}
.cm-toolbar{display:flex;flex-direction:column;background:var(--cm-bg-sec);border-bottom:1px solid var(--cm-border);flex-shrink:0;}
.cm-toolbar-row{display:flex;padding:10px 16px;align-items:center;width:100%;box-sizing:border-box;gap:4px;}
.cm-toolbar-right{display:flex;align-items:center;margin-left:auto;flex-shrink:0;gap:4px;}
.cm-ui-icon{display:inline-flex;align-items:center;justify-content:center;width:1.1em;height:1.1em;line-height:1;flex-shrink:0;vertical-align:-0.15em;}
.cm-ui-icon svg{width:100%;height:100%;fill:currentColor;display:block;}
.cm-header-btn .cm-ui-icon{width:16px;height:16px;}
.cm-tag-icon .cm-ui-icon,.cm-search-icon .cm-ui-icon{width:16px;height:16px;}
.cm-batch{display:none;justify-content:space-between;align-items:center;gap:8px;padding:10px 16px;width:100%;box-sizing:border-box;font-size:13px;color:var(--cm-text);flex-shrink:0;animation:cm-fade-in 0.12s ease-out;}
.cm-batch-group{display:flex;align-items:center;min-width:0;gap:4px;}
.cm-panel-title .cm-settings-group-title{display:block;min-width:0;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.cm-panel-title .cm-ui-icon{margin-right:7px;vertical-align:-3px;}
.cm-panel-title .cm-header-btn{flex-shrink:0;}
.cm-panel-title .cm-header-btn .cm-ui-icon{margin:0;}
.cm-toolbar-divider{width:10px;flex-shrink:0;}
.cm-header-btn.cm-header-btn-text{width:auto;padding:0 12px;gap:6px;font-size:13px;white-space:nowrap;font-weight:400;}
.cm-batch-count{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 10px;border-radius:var(--cm-r);background:var(--cm-active);color:#fff;font-size:12px;white-space:nowrap;flex-shrink:0;font-weight:500;}
.cm-setting-control .cm-header-btn,.cm-delete-footer .cm-header-btn,.cm-confirm-footer .cm-header-btn,.cm-tag-editor-actions .cm-header-btn{background:var(--cm-bg-ter);}
.cm-setting-control .cm-header-btn:hover,.cm-delete-footer .cm-header-btn:hover,.cm-confirm-footer .cm-header-btn:hover,.cm-tag-editor-actions .cm-header-btn:hover{background:#2e313d;}
.cm-theme-dark .cm-header-btn.cm-header-btn-primary{background:var(--cm-active);color:#fff;flex-shrink:0;font-weight:500;}
.cm-theme-dark .cm-header-btn.cm-header-btn-primary:hover{background:var(--cm-active-hover);color:#fff;}
.cm-header-btn.cm-batch-del{color:#ef4444;}
.cm-header-btn.cm-batch-del:hover{background:rgba(239,68,68,0.15);}
.cm-theme-dark .cm-header-btn.cm-header-btn-danger{background:#dc2626;color:#fff;font-weight:500;}
.cm-theme-dark .cm-header-btn.cm-header-btn-danger:hover{background:#ef4444;}
.cm-tag-manager-actions .cm-header-btn:hover{color:var(--cm-text);}
.cm-tag-manager-actions .cm-tag-delete:hover{color:#ef4444;}
.cm-tag-manager-actions .cm-header-btn{width:30px;height:30px;color:var(--cm-text-sec);}
.cm-main{display:flex;flex:1;overflow:hidden;position:relative;min-height:0;min-width:0;}
.cm-sidebar{width:140px;background:var(--cm-bg-sec);border-right:1px solid var(--cm-border);flex-shrink:0;overflow-y:auto;transition:width 0.25s cubic-bezier(0.4, 0, 0.2, 1),opacity 0.2s;}
.cm-tag-list{padding:8px 0}
.cm-tag-item{display:flex;align-items:center;gap:6px;cursor:pointer;margin:2px 6px;border-radius:var(--cm-r);transition:all 0.15s cubic-bezier(0.4, 0, 0.2, 1);position:relative;height:30px;padding:0 6px 0 10px;}
.cm-tag-item:hover{background:var(--cm-hover)}
.cm-tag-item.active{background:var(--cm-active);color:#fff;}
.cm-tag-item.active .cm-tag-name, .cm-tag-item.active .cm-tag-count{color:#fff!important;background:transparent;border:none;font-weight:600;}
.cm-tag-icon{width:var(--sb-fs, 14px);height:var(--sb-fs, 14px);text-align:center;font-size:var(--sb-fs, 14px);line-height:1;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;}
.cm-tag-icon .cm-ui-icon{width:1.3em!important;height:1.3em!important;}
.cm-tag-icon .cm-ui-icon svg{display:block;width:100%;height:100%;}
.cm-tag-color{width:4px;height:14px;border-radius:2px;flex-shrink:0;}
.cm-tag-name{flex:1;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--cm-text)!important;margin-right:10px;letter-spacing:-0.01em;font-weight:400;}
.cm-tag-count{color:var(--cm-text-sec);background:transparent;padding:0 6px;border:none;flex-shrink:0;font-variant-numeric:tabular-nums;display:flex;align-items:center;justify-content:center;font-weight:400;font-size:12px;}
.cm-body{flex:1;overflow-y:auto;background:var(--cm-bg);-webkit-overflow-scrolling:touch;overscroll-behavior:contain;overflow-anchor:none;min-height:0;min-width:0;padding:12px;}
.cm-manual{max-width:820px;margin:0 auto;container-type:inline-size;padding:28px 20px 60px;}
.cm-manual-section{display:grid;grid-template-columns:148px minmax(0,1fr);padding:30px 0;border-top:1px solid var(--cm-border-light);}
.cm-manual-section:first-child{padding-top:0;border-top:none;}
.cm-manual-section h3{margin:0;font-size:15px;line-height:24px;color:var(--cm-text);font-weight:600;}
.cm-manual-section dl{margin:0;display:grid;gap:16px;}
.cm-manual-section dl>div{display:grid;grid-template-columns:124px minmax(0,1fr);align-items:baseline;}
.cm-manual-section dt{font-size:13px;line-height:24px;font-weight:500;color:var(--cm-text);}
.cm-manual-section dd{margin:0;font-size:13px;line-height:24px;color:var(--cm-text-sec);text-wrap:pretty;}
.cm-manual-section kbd{display:inline-block;min-width:24px;box-sizing:border-box;margin-right:6px;padding:0 8px;border:none;border-radius:var(--cm-r-sm);box-shadow:none;background:var(--cm-bg-ter);color:var(--cm-text);font-family:inherit;font-size:12px;font-weight:500;line-height:24px;text-align:center;}
@container (max-width:600px){
    .cm-manual-section{grid-template-columns:minmax(0,1fr);gap:16px;padding:26px 0;}
    .cm-manual-section dl>div{grid-template-columns:96px minmax(0,1fr);}
}
.cm-debug-wrapper{max-width:980px;margin:0 auto;padding:6px 0 48px;}
.cm-debug-item{display:flex;align-items:baseline;gap:10px;padding:9px 0;border-bottom:1px solid var(--cm-border);font-size:12px;line-height:1.6;}
.cm-debug-badge{flex:none;font-size:11px;color:var(--cm-text-sec);border:1px solid var(--cm-border);border-radius:var(--cm-r-sm);padding:0 6px;}
.cm-debug-badge-error{color:#ef4444;border-color:#ef4444;}
.cm-debug-time{flex:none;color:var(--cm-text-sec);font-variant-numeric:tabular-nums;}
.cm-debug-msg{color:var(--cm-text);word-break:break-word;white-space:pre-wrap;}
.cm-debug-empty{padding:48px 0;text-align:center;color:var(--cm-text-sec);font-size:13px;}
.cm-wb-wrap{max-width:980px;margin:0 auto;padding:6px 0 48px;}
.cm-wb-row{display:flex;align-items:center;gap:14px;min-height:44px;box-sizing:border-box;padding:10px 12px;border-radius:var(--cm-r);transition:background 0.15s;}
.cm-wb-row:hover{background:var(--cm-hover);}
.cm-wb-row.cm-wb-clickable{cursor:pointer;}
.cm-wb-row.cm-wb-picked{background:color-mix(in srgb,var(--cm-active) 14%,transparent);}
.cm-wb-row.cm-wb-locked{opacity:0.45;}
.cm-wb-row.cm-wb-locked:hover{background:none;}
.cm-wb-check{flex:none;width:18px;height:18px;box-sizing:border-box;border:1.5px solid var(--cm-text-sec);border-radius:var(--cm-r-sm);display:flex;align-items:center;justify-content:center;color:#fff;}
.cm-wb-check .cm-ui-icon{width:14px;height:14px;display:none;}
.cm-wb-picked .cm-wb-check{background:var(--cm-active);border-color:var(--cm-active);}
.cm-wb-picked .cm-wb-check .cm-ui-icon{display:inline-flex;}
.cm-wb-name{flex:1;font-size:14px;color:var(--cm-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;font-weight:400;}
.cm-wb-owner{flex-shrink:0;display:flex;align-items:center;gap:6px;max-width:40%;overflow:hidden;}
.cm-wb-card-link{flex-shrink:1;min-width:0;font-size:11px;color:var(--cm-text-sec);background:var(--cm-bg-ter);border:1px solid var(--cm-border);border-radius:var(--cm-r-sm);padding:2px 8px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:all 0.15s;}
.cm-wb-card-link:hover{color:var(--cm-text);border-color:var(--cm-border-light);background:var(--cm-hover);}
.cm-wb-ref{cursor:default;}
.cm-wb-ref:hover{color:var(--cm-text-sec);border-color:var(--cm-border);background:var(--cm-bg-ter);}
.cm-wb-fold{display:flex;align-items:center;gap:8px;padding:14px 12px;margin-top:6px;cursor:pointer;user-select:none;-webkit-user-select:none;}
.cm-wb-fold:first-child{margin-top:0;}
.cm-wb-fold-title{font-size:14px;color:var(--cm-text);font-weight:600;}
.cm-wb-fold-count{font-size:12px;color:var(--cm-text-sec);font-variant-numeric:tabular-nums;}
.cm-wb-fold .cm-fold-caret{margin-left:auto;}
.cm-wb-fold.cm-open .cm-fold-caret{transform:rotate(0deg);}
.cm-wb-sec{display:none;}
.cm-wb-sec.cm-open{display:block;animation:cm-fade-in 0.15s ease-out;}
.cm-wb-empty{padding:8px 12px 16px;color:var(--cm-text-sec);font-size:13px;}
.cm-grid{display:grid;grid-template-columns:repeat(var(--cm-cols,5),1fr);gap:12px;}
.cm-card{aspect-ratio:2/3;min-height:120px;background:var(--cm-bg-sec);border:1px solid var(--cm-border);border-radius:var(--cm-r-lg);overflow:hidden;cursor:pointer;position:relative;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;transition:border-color 0.15s;content-visibility:auto;contain-intrinsic-size:200px;}
.cm-card:hover{border-color:rgba(255,255,255,0.3);}
.cm-card.cm-sel{border-color:var(--cm-active)!important;box-shadow:0 0 0 1px var(--cm-active);}
.cm-sel-badge{position:absolute;bottom:8px;right:8px;width:22px;height:22px;border-radius:50%;background:var(--cm-active);color:#fff;display:flex;align-items:center;justify-content:center;z-index:4;pointer-events:none;}
.cm-sel-badge .cm-ui-icon{width:14px;height:14px;display:inline-flex;}
#cmBody.cm-select-mode .cm-play{display:none!important;}
.cm-card.cm-pinned-border{border-color:#10b981;}
.cm-avatar{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;pointer-events:none;display:block;transition:opacity 0.2s;}
.cm-card-footer{position:absolute;bottom:0;left:0;right:0;padding:48px 10px 10px;background:linear-gradient(to top,rgba(0,0,0,0.85) 0%,rgba(0,0,0,0.6) 45%,transparent 100%);color:#fff;display:flex;align-items:flex-end;gap:8px;pointer-events:none;z-index:2;}
.cm-card-text{flex:1;min-width:0;}
.cm-select-mode .cm-card-text{padding-right:28px;}
.cm-card-tag{display:inline-block;font-size:11px;line-height:18px;padding:0 7px;border-radius:var(--cm-r-sm);max-width:100%;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.cm-name{font-size:14px;line-height:1.35;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-all;color:#fff!important;font-weight:600;}
.cm-card-play{flex-shrink:0;display:inline-flex;align-items:center;height:28px;padding:0 12px;border:none;border-radius:var(--cm-r);background:var(--cm-active);color:#fff;font-size:12px;white-space:nowrap;cursor:pointer;pointer-events:auto;transition:background 0.15s;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;font-weight:500;}
.cm-card-play:hover{background:var(--cm-active-hover);}
@media (hover: hover) {
.cm-card:not(:hover) .cm-card-play{display:none;}
}
.cm-card-fav-mark{position:absolute;width:24px;height:24px;border-radius:50%;display:none;align-items:center;justify-content:center;color:#ef4444;z-index:3;pointer-events:none;top:8px;right:8px;background:rgba(0,0,0,0.6);}
.cm-card-fav-mark .cm-ui-icon{width:14px;height:14px;display:block;}
.cm-card-tags{position:absolute;display:flex;flex-wrap:wrap;z-index:3;gap:4px;top:8px;left:8px;max-width:calc(100% - 48px);}
.cm-card-version{font-size:11px;line-height:1.4;color:rgba(255,255,255,0.65);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.cm-card-version:empty{display:none;}
.cm-sfw-mode .cm-avatar, .cm-sfw-mode .cm-detail-avatar { opacity: 0 !important; pointer-events: none !important; }
.cm-sfw-mode .cm-card, .cm-sfw-mode .cm-detail-avatar-wrap { background: var(--cm-bg-ter) !important; }
.cm-group{background:var(--cm-bg-sec);border:1px solid var(--cm-border);border-radius:var(--cm-r-lg);overflow:hidden;margin-bottom:12px;}
.cm-group-header{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 16px;background:var(--cm-bg-ter);font-size:13px;color:var(--cm-text);font-weight:600;}
.cm-group-header .cm-ui-icon{margin-right:7px;vertical-align:-3px;}
.cm-group-header > span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.cm-group-header > span:last-child{color:var(--cm-text-sec);font-weight:400;flex-shrink:0;}
.cm-group .cm-grid{padding:12px;}
.cm-tag-manager{padding:0;}
.cm-tag-manager-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;}
.cm-tag-manager-item{display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:var(--cm-bg-sec);border-radius:var(--cm-r);gap:8px;border:1px solid var(--cm-border);font-size:14px;transition:background 0.2s;cursor:pointer;}
.cm-tag-manager-item:hover{background:var(--cm-hover);}
.cm-tag-manager-list.cm-sorting .cm-tag-manager-item{cursor:pointer;user-select:none;}
.cm-tag-manager-item.cm-picked{border-color:var(--cm-active);background:color-mix(in srgb,var(--cm-active) 18%,transparent);}
.cm-tag-sort-hint{margin:0 0 10px;font-size:12px;color:var(--cm-text-sec);}
.cm-tag-manager-info{display:flex;align-items:center;gap:10px;flex:1;min-width:0}
.cm-tag-color-big{width:20px;height:20px;border-radius:var(--cm-r-sm);flex-shrink:0;}
.cm-tag-manager-name{font-size:14px;color:var(--cm-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.cm-tag-manager-count{font-size:12px;color:var(--cm-text-sec)}
.cm-tag-manager-actions{display:flex;flex-shrink:0;gap:2px;}
.cm-tag-empty{grid-column:1/-1;text-align:center;padding:60px 20px;color:var(--cm-text-sec);font-size:14px;}
.cm-input{width:100%;padding:10px 14px;background:var(--cm-input-bg);border:1px solid var(--cm-border);border-radius:var(--cm-r);color:var(--cm-text);font-size:14px;box-sizing:border-box;transition:border-color 0.2s;}
.cm-input:focus{outline:none;border-color:var(--cm-active);}
.cm-color-picker{display:grid;grid-template-columns:repeat(7,1fr);gap:10px;}
.cm-color-option{aspect-ratio:1;border-radius:var(--cm-r);cursor:pointer;outline:2px solid transparent;outline-offset:2px;}
.cm-color-option:hover{outline-color:var(--cm-text-sec);}
.cm-color-option.selected{outline-color:var(--cm-text);}
.cm-color-hex{grid-column:1/-1;height:36px;padding:0 12px;font-size:13px;}
.cm-tag-editor{width:300px;padding:16px;gap:16px;box-sizing:border-box;}
.cm-tag-editor-actions{display:flex;justify-content:flex-end;gap:8px;}
.cm-fav-on .cm-ui-icon{color:#ef4444;}
.cm-armed{background:#dc2626 !important;color:#fff !important;}
@keyframes cm-fade-in{from{opacity:0}to{opacity:1}}
@keyframes cm-swipe-next{from{opacity:0.5;transform:translateX(25px)}to{opacity:1;transform:translateX(0)}}
@keyframes cm-swipe-prev{from{opacity:0.5;transform:translateX(-25px)}to{opacity:1;transform:translateX(0)}}
.cm-dt-wrap{display:flex;max-width:1100px;margin:0 auto;box-sizing:border-box;padding:12px;}
.cm-dt-wrap[data-swipe-dir="next"]{animation:cm-swipe-next 0.25s ease-out;}
.cm-dt-wrap[data-swipe-dir="prev"]{animation:cm-swipe-prev 0.25s ease-out;}
.cm-dt-left{width:280px;flex-shrink:0;display:flex;flex-direction:column;gap:14px;}
.cm-dt-portrait-wrap{position:relative;}
.cm-dt-portrait{width:100%;aspect-ratio:2/3;border-radius:var(--cm-r-lg);object-fit:cover;object-position:top center;border:1px solid var(--cm-border);background:var(--cm-bg-ter);display:block;}
.cm-dt-main{flex:1;min-width:0;padding-left:28px;}
.cm-dt-name{margin:0 0 14px;font-size:26px;letter-spacing:-0.03em;line-height:1.2;color:var(--cm-text);font-weight:600;}
.cm-dt-player{display:flex;flex-wrap:wrap;gap:6px 28px;margin-bottom:22px;color:var(--cm-text-sec);font-size:13px;font-weight:400;}
.cm-dt-pitem{display:inline-flex;align-items:center;gap:7px;min-width:0;}
.cm-dt-pitem .cm-ui-icon{width:15px;height:15px;flex-shrink:0;display:inline-flex;}
.cm-dt-source{color:var(--cm-active-hover);text-decoration:none;max-width:100%;}
.cm-dt-source:hover{color:var(--cm-text);}
.cm-dt-source-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.cm-dt-cta{display:flex;gap:12px;margin-bottom:4px;flex-wrap:wrap;}
.cm-dt-btn{display:inline-flex;align-items:center;justify-content:center;min-width:168px;padding:0 28px;cursor:pointer;border-radius:var(--cm-r);font-weight:500;transition:background 0.15s;height:44px;font-size:15px;}
.cm-dt-btn-primary{background:var(--cm-active);color:#fff;border:none;}
.cm-dt-btn-primary:hover{background:var(--cm-active-hover);}
.cm-dt-btn-ghost{border:none;background:var(--cm-bg-ter);color:var(--cm-text);}
.cm-dt-btn-ghost:hover{background:#2e313d;}
.cm-dt-section{margin-top:26px;border-top:1px solid var(--cm-border);}
.cm-dt-section-title{padding:14px 2px;font-size:14px;color:var(--cm-text);font-weight:600;}
.cm-dt-chats{border:1px solid var(--cm-border);border-radius:var(--cm-r-lg);max-height:262px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--cm-border-light) transparent;}
.cm-dt-chats::-webkit-scrollbar{width:6px;}
.cm-dt-chats::-webkit-scrollbar-thumb{background:var(--cm-border-light);border-radius:3px;}
.cm-dt-chats::-webkit-scrollbar-track{background:transparent;}
.cm-dt-chat-item{padding:10px 14px;cursor:pointer;border-bottom:1px solid var(--cm-border);transition:background 0.15s;}
.cm-dt-chat-item:last-child{border-bottom:none;}
.cm-dt-chat-item:hover{background:var(--cm-hover);}
.cm-dt-chat-item.cm-dt-selected{background:color-mix(in srgb,var(--cm-active) 18%,transparent);}
.cm-dt-chat-name{font-size:13px;color:var(--cm-text);word-break:break-all;font-weight:500;}
.cm-dt-chat-meta{font-size:12px;color:var(--cm-text-sec);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.cm-dt-chat-empty{text-align:center;font-size:13px;color:var(--cm-text-sec);padding:24px 20px;}
.cm-dt-chats-loading{padding:20px;text-align:center;font-size:13px;color:var(--cm-text-sec);}
.cm-dt-fold-header{display:flex;align-items:center;justify-content:space-between;padding:14px 2px;cursor:pointer;user-select:none;-webkit-user-select:none;font-size:14px;color:var(--cm-text);font-weight:600;}
.cm-dt-fold-header:hover{color:var(--cm-active);}
.cm-dt-fold .cm-dt-fold-content{display:none;padding:2px 2px 18px;}
.cm-dt-fold + .cm-dt-fold{margin-top:0;}
.cm-dt-fold.cm-open .cm-dt-fold-content{display:block;}
.cm-dt-meta{margin:0;display:grid;gap:10px;}
.cm-dt-meta>div{display:grid;grid-template-columns:96px minmax(0,1fr);align-items:baseline;}
.cm-dt-meta dt{font-size:13px;line-height:22px;font-weight:500;color:var(--cm-text);}
.cm-dt-meta dd{margin:0;font-size:13px;line-height:22px;color:var(--cm-text-sec);white-space:pre-wrap;word-break:break-word;}
.cm-gr-title{display:inline-flex;align-items:center;gap:9px;}
.cm-gr-count{display:inline-flex;align-items:center;height:20px;padding:0 8px;border-radius:var(--cm-r-sm);background:color-mix(in srgb,var(--cm-active) 16%,transparent);color:#a5a9f5;font-size:11px;font-variant-numeric:tabular-nums;font-weight:500;}
.cm-gr-switch{display:flex;align-items:center;gap:10px;margin-bottom:14px;}
.cm-gr-switch-label{font-size:12px;color:var(--cm-text-sec);}
.cm-gr-tabs{display:inline-flex;flex-wrap:wrap;gap:4px;padding:3px;border-radius:var(--cm-r);background:var(--cm-bg-ter);}
.cm-gr-tabs button{width:28px;height:26px;border:none;border-radius:var(--cm-r-sm);background:transparent;color:var(--cm-text-sec);font-size:12px;cursor:pointer;transition:all 0.15s;font-variant-numeric:tabular-nums;font-weight:400;}
.cm-gr-tabs button:hover{color:var(--cm-text);}
.cm-gr-tabs button.cm-gr-on{background:var(--cm-active);color:#fff;}
.cm-gr-scroll{max-height:340px;overflow-y:auto;overscroll-behavior:contain;border:1px solid var(--cm-border);border-radius:var(--cm-r);padding:14px 16px;background:var(--cm-bg-sec);scrollbar-width:thin;scrollbar-color:var(--cm-border-light) transparent;}
.cm-gr-scroll::-webkit-scrollbar{width:6px;}
.cm-gr-scroll::-webkit-scrollbar-thumb{background:var(--cm-border-light);border-radius:3px;}
.cm-gr-scroll::-webkit-scrollbar-track{background:transparent;}
.cm-gr-body{font-size:13.5px;line-height:1.9;color:#c9cdd8;white-space:pre-wrap;word-break:break-word;}
.cm-fold-caret{display:inline-flex;color:var(--cm-text-sec);transition:transform 0.2s;transform:rotate(90deg);}
.cm-fold-caret .cm-ui-icon{width:16px;height:16px;}
.cm-dt-fold.cm-open .cm-fold-caret{transform:rotate(0deg);}
.cm-char-tags{display:flex;flex-wrap:wrap;gap:6px;align-items:center;}
.cm-dt-no-tag{font-size:13px;color:var(--cm-text-sec);}
.cm-char-tag{display:inline-block;font-size:12px;line-height:24px;padding:0 10px;border-radius:var(--cm-r-sm);max-width:100%;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
@media(max-width:760px) {
    .cm-dt-wrap{display:grid;grid-template-columns:120px minmax(0,1fr);grid-template-rows:auto auto 1fr;column-gap:16px;padding:8px 4px;}
    .cm-dt-left,.cm-dt-main{display:contents;}
    .cm-dt-portrait-wrap{grid-area:1/1/4/2;}
    .cm-dt-name{grid-area:1/2;margin:2px 0 8px;font-size:20px;}
    .cm-dt-player{grid-area:2/2;margin:0 0 12px;}
    .cm-char-tags{grid-area:3/2;align-content:start;}
    .cm-dt-cta{grid-area:4/1/5/3;margin:16px 0 0;}
    .cm-dt-section{grid-column:1/-1;}
    .cm-dt-btn{flex:1;min-width:0;}
    .cm-gr-scroll{max-height:none;overflow:visible;border:none;border-radius:0;padding:0;background:transparent;}
}
.cm-tag-popover{position:fixed;z-index:100005;width:260px;max-width:calc(100vw - 16px);background:var(--cm-bg-sec);border:1px solid var(--cm-border-light);border-radius:var(--cm-r-lg);display:flex;flex-direction:column;overflow:hidden;animation:cm-fade-in 0.12s ease-out;box-shadow:var(--cm-float);}
.cm-tag-popover .cm-quick-create{padding:10px 12px;}
.cm-tag-popover-list{overflow-y:auto;max-height:300px;padding:6px;overscroll-behavior:contain}
.cm-tag-selector-item{display:flex;align-items:center;gap:12px;padding:8px 10px;border-radius:var(--cm-r);cursor:pointer;margin:2px 0;transition:background 0.2s;}
.cm-tag-selector-item:hover{background:var(--cm-hover)}
.cm-tag-selector-item.selected{background:color-mix(in srgb,var(--cm-active) 10%,transparent);color:var(--cm-active);}
.cm-tag-create{color:var(--cm-active);}
.cm-tag-create .cm-ui-icon{width:14px;height:14px;display:inline-flex;}
.cm-tag-check{margin-left:auto;color:#22c55e;display:flex;align-items:center;}
.cm-tag-check .cm-ui-icon{width:16px;height:16px;}
.cm-tag-check.cm-partial{opacity:0.55;font-size:11px;color:var(--cm-text-sec);}
.cm-search-wrap{position:relative;flex:0 1 320px;min-width:0;margin-right:4px;}
.cm-search-input{background:var(--cm-input-bg);border:1px solid var(--cm-border);color:var(--cm-text);height:36px;padding:0 32px 0 38px;border-radius:var(--cm-r);font-size:13px;width:100%;box-sizing:border-box;transition:all 0.2s cubic-bezier(0.4, 0, 0.2, 1);font-weight:400;}
.cm-search-input::placeholder{color:var(--cm-text-sec);opacity:0.7;}
.cm-search-input:focus{outline:none;border-color:var(--cm-active);background:var(--cm-bg-sec);}
.cm-search-icon{position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--cm-text-sec);pointer-events:none;opacity:0.7;transition:opacity 0.2s;display:flex;align-items:center;}
.cm-search-icon .cm-ui-icon{width:15px;height:15px;}
.cm-search-wrap:focus-within .cm-search-icon{opacity:1;color:var(--cm-active);}
.cm-search-clear{position:absolute;right:10px;top:50%;transform:translateY(-50%);background:var(--cm-hover);border:none;color:var(--cm-text-sec);font-size:14px;cursor:pointer;display:none;padding:0;line-height:1;width:20px;height:20px;border-radius:50%;transition:all 0.15s;}
.cm-search-clear:hover{color:var(--cm-text);background:var(--cm-border);}
.cm-quick-create{padding:12px 16px;border-bottom:1px solid var(--cm-border);display:flex;gap:10px}
.cm-input-sm{flex:1;background:var(--cm-input-bg);border:1px solid var(--cm-border);border-radius:var(--cm-r);padding:8px 12px;color:var(--cm-text);font-size:13px;transition:border-color 0.2s;}
.cm-input-sm:focus{outline:none;border-color:var(--cm-active);}
.cm-header-btn{width:36px;height:36px;border-radius:var(--cm-r);cursor:pointer;display:flex;align-items:center;justify-content:center;color:var(--cm-text);font-size:16px;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;background:transparent;border:none;transition:background 0.15s;}
.cm-header-btn:hover{background:var(--cm-bg-ter);}
.cm-scan-icon{display:flex;align-items:center;justify-content:center;line-height:1;}
.cm-rotating{animation:cm-spin 1s linear infinite}
@keyframes cm-spin{100%{transform:rotate(360deg)}}
.cm-sort-menu{position:absolute;background:var(--cm-bg-sec);border:1px solid var(--cm-border-light);border-radius:var(--cm-r-lg);padding:6px;z-index:100002;min-width:150px;box-shadow:var(--cm-float);}
.cm-sort-item{padding:8px 12px;cursor:pointer;font-size:13px;color:var(--cm-text);border-radius:var(--cm-r);transition:background 0.1s;display:flex;align-items:center;justify-content:space-between;gap:8px;}
.cm-sort-item .cm-ui-icon{width:15px;height:15px;flex:0 0 15px;opacity:0.88;color:var(--cm-active);}
.cm-sort-item:hover{background:var(--cm-hover);}
.cm-sort-item.active{color:var(--cm-active);background:color-mix(in srgb,var(--cm-active) 10%,transparent);font-weight:500;}
.cm-menu-item small{font-size:11px;color:var(--cm-text-sec);margin-left:20px;}
.cm-sidebar{position:relative;display:flex!important;flex-direction:column;overflow:hidden!important;transition:width 0.2s cubic-bezier(0.4, 0, 0.2, 1);contain:strict;--sb-fs:13px;will-change:width;min-height:0;min-width:0;}.cm-sidebar.resizing{transition:none!important;}
.cm-sidebar-scroll{flex:1;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding-bottom:15px;contain:content;min-height:0;min-width:0;}
.cm-tag-name{font-size:var(--sb-fs);line-height:1.2;white-space:nowrap;transition:none;flex:1;overflow:hidden;text-overflow:ellipsis;margin-right:10px;}
.cm-tag-count{font-size:max(12px,calc(var(--sb-fs) - 2px));flex-shrink:0;text-align:right;}
.cm-body.resizing *{pointer-events:none!important;user-select:none!important;}
.cm-sidebar-resize-handle{position:absolute;top:0;bottom:0;right:0;width:6px;cursor:ew-resize;z-index:999;transition:background 0.2s;background:transparent;}
.cm-sidebar-resize-handle:hover,.cm-sidebar.resizing .cm-sidebar-resize-handle{background:var(--cm-active);}
.cm-tag-manager-item.selected{background:color-mix(in srgb,var(--cm-active) 10%,transparent);border-color:var(--cm-active);}

.cm-setting-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 0;
    border-bottom: 1px solid var(--cm-border);
    gap: 16px;
}
.cm-setting-row:last-child, .cm-setting-row:has(+ .cm-settings-group-title) { border-bottom: none; }
.cm-setting-info { flex: 1; min-width: 0; }
.cm-setting-label{font-size: 14px;color: var(--cm-text);margin-bottom: 5px;letter-spacing: -0.01em;font-weight:500;}
.cm-setting-desc{font-size: 12px;color: var(--cm-text-sec);line-height: 1.5;}
.cm-setting-control { flex-shrink: 0; display: flex; align-items: center; }
.cm-settings-group-title{display: flex;align-items: center;gap: 7px;font-size: 14px;color: var(--cm-text);margin: 22px 0 4px;letter-spacing: -0.01em;font-weight:600;}
.cm-settings-group-title:first-child { margin-top: 6px; }
.cm-settings-group-title .cm-ui-icon { width: 17px; height: 17px; color: var(--cm-text-sec); }
.cm-settings-wrapper .cm-input { font-size: 13px; }

.cm-stepper { display: flex; align-items: center; gap: 6px; }
.cm-stepper-btn { width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; border: none; background: transparent; padding: 0; color: var(--cm-text-sec); cursor: pointer; transition: color 0.2s; }
.cm-stepper-btn:hover { color: var(--cm-text); }
.cm-stepper-btn:disabled { opacity: 0.3; cursor: default; color: var(--cm-text-sec); }
.cm-stepper-btn .cm-ui-icon { width: 17px; height: 17px; }
.cm-stepper-val{min-width: 22px;text-align: center;font-size: 14px;color: var(--cm-text);font-weight:500;}
.cm-switch { position: relative; display: inline-block; width: 44px; height: 24px; }
.cm-switch input { opacity: 0; width: 0; height: 0; }
.cm-slider{ position: absolute; cursor: pointer; inset: 0; background-color: var(--cm-border-light); transition: background-color 0.2s; border-radius: 24px; }
.cm-slider:before{ position: absolute; content: ""; height: 18px; width: 18px; left: 3px; top: 3px; background-color: var(--cm-text-sec); transition: transform 0.2s, background-color 0.2s; border-radius: 50%; }
input:checked + .cm-slider{ background-color: var(--cm-active); }
input:checked + .cm-slider:before { transform: translateX(20px); background-color: #fff; }

@media (max-width: 600px) {
    .cm-card-play { padding: 0 10px; }
    .cm-card-footer { padding: 40px 8px 8px; }
}
.cm-header-btn:focus-visible,.cm-close:focus-visible,.cm-card-play:focus-visible,.cm-tag-item:focus-visible,.cm-tag-manager-item:focus-visible,.cm-card:focus-visible{outline:2px solid var(--cm-active);outline-offset:2px;}
.cm-card:focus-visible{outline-offset:-2px;}
.cm-tag-item:focus-visible{outline-offset:-1px;}

@media (prefers-reduced-motion: reduce) {
    .cm-theme-dark, .cm-theme-dark *, .cm-theme-dark *::before, .cm-theme-dark *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
}
.cm-sidebar.sys-compact .cm-tag-item { justify-content: center; margin-inline: 2px; padding-inline: 2px; }
.cm-sidebar.sys-compact .cm-tag-name, .cm-sidebar.sys-compact .cm-tag-count { display: none; }
.cm-sidebar.sys-compact .cm-tag-color { width: 14px; }

.cm-main.cm-layout-top { flex-direction: column; }
.cm-main.cm-layout-top .cm-sidebar { width: 100% !important; height: auto; min-height: 40px; max-height: none; border-right: none; border-bottom: 1px solid var(--cm-border); flex-direction: row !important; overflow: visible !important; padding: 0; align-items: center; transition: max-height 0.3s ease; flex-shrink: 0; display: block !important; z-index: 100; contain: none !important; }
.cm-main.cm-layout-top .cm-sidebar-scroll{display: block;overflow-x: auto;overflow-y: hidden;white-space: nowrap;height: 100%;width: 100%;box-sizing: border-box;padding:6px 12px;}
#charManagerModal .cm-layout-top .cm-sidebar-scroll { scrollbar-width: none; }
.cm-main.cm-layout-top .cm-tag-list { display: inline-flex; flex-direction: row; gap: 4px; align-items: center; vertical-align: middle; }
.cm-main.cm-layout-top .cm-sidebar-resize-handle { display: none; }
.cm-main.cm-layout-top .cm-tag-divider { width: 1px !important; height: 16px !important; margin: 0 4px !important; background: var(--cm-border); display: block; opacity: 0.5; }
.cm-main.cm-layout-top .cm-tag-item{margin: 0;flex-shrink: 0;justify-content: center;padding: 3px 8px;background: var(--cm-bg-ter);height: 28px;box-sizing: border-box;font-size: 13px;display: inline-flex;vertical-align: middle;border-radius:var(--cm-r);border:none;}
.cm-main.cm-layout-top .cm-tag-item:hover{background:var(--cm-hover);}
.cm-main.cm-layout-top .cm-tag-item.active{background: var(--cm-active);color: #fff;}
.cm-main.cm-layout-top .cm-tag-item[data-tag="all"] .cm-tag-name, .cm-main.cm-layout-top .cm-tag-item[data-tag="all"] .cm-tag-count,
.cm-main.cm-layout-top .cm-tag-item[data-tag="fav"] .cm-tag-name, .cm-main.cm-layout-top .cm-tag-item[data-tag="fav"] .cm-tag-count { display: none !important; }
.cm-main.cm-layout-top .cm-tag-item[data-tag="all"] .cm-tag-icon, .cm-main.cm-layout-top .cm-tag-item[data-tag="fav"] .cm-tag-icon,
.cm-main.cm-layout-top .cm-tag-item[data-tag="untagged"] .cm-tag-icon { margin-right:0;width:16px;height:16px;font-size:16px; }
.cm-main.cm-layout-top .cm-tag-item .cm-tag-name{display: block;max-width: none;margin-right: 4px;}
.cm-main.cm-layout-top .cm-tag-item .cm-tag-count{display: flex;align-items: center;justify-content: center;font-size:12px;padding:0;}
.is-scrolling .cm-card{pointer-events:none!important;transition:none!important;}
.cm-tag-divider { height: 1px; background: var(--cm-border); margin: 5px 10px; }
.cm-sidebar.cm-sidebar-hidden, .cm-main.cm-layout-top .cm-sidebar.cm-sidebar-hidden { display: none !important; }
.cm-delete-modal-overlay { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.6); z-index: 100020; display: flex; align-items: center; justify-content: center; animation: cm-fade-in 0.12s ease-out; }
.cm-delete-modal { background: var(--cm-bg-sec); border: 1px solid var(--cm-border); border-radius: var(--cm-r-lg); width: 400px; max-width: 90%; overflow: hidden; }
.cm-delete-header{padding: 16px 20px;display: flex;align-items: center;gap: 8px;border-bottom: 1px solid var(--cm-border);font-weight:600;color:var(--cm-text);}
.cm-delete-header svg { color: #ef4444; }
.cm-delete-body { padding: 20px; color: var(--cm-text); }
.cm-delete-check-row{ position: relative; display: flex; align-items: center; gap: 12px; margin-top: 12px; padding: 12px; background: var(--cm-bg); border-radius: var(--cm-r); border: 1px solid var(--cm-border); cursor: pointer; }
.cm-delete-check-row:hover { background: var(--cm-hover); }
.cm-delete-check-row input{ position: absolute !important; opacity: 0 !important; pointer-events: none; }
.cm-delete-check-row input:checked + .cm-wb-check { background: #ef4444; border-color: #ef4444; }
.cm-delete-check-row input:checked + .cm-wb-check .cm-ui-icon { display: inline-flex; }
.cm-delete-check-row input:focus-visible + .cm-wb-check { outline: 2px solid var(--cm-active); outline-offset: 2px; }
.cm-delete-footer { padding: 16px 20px; border-top: 1px solid var(--cm-border); display: flex; justify-content: flex-end; gap: 10px; }

.cm-update-modal-overlay, .cm-confirm-modal-overlay { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.6); z-index: 100020; display: flex; align-items: center; justify-content: center; animation: cm-fade-in 0.12s ease-out; }
.cm-update-modal, .cm-confirm-modal { background: var(--cm-bg-sec); border: 1px solid var(--cm-border); border-radius: var(--cm-r-lg); width: 420px; max-width: 90%; overflow: hidden; }
.cm-update-header, .cm-confirm-header{padding: 12px 12px 12px 20px;display: flex;align-items: center;justify-content: space-between;gap: 8px;border-bottom: 1px solid var(--cm-border);font-weight:600;color:var(--cm-text);}
.cm-modal-title { display: flex; align-items: center; gap: 8px; min-width: 0; }
.cm-update-body, .cm-confirm-body { padding: 16px 20px; color: var(--cm-text); }
.cm-confirm-footer { padding: 4px 20px 20px; display: flex; justify-content: center; gap: 12px; }
.cm-confirm-footer .cm-header-btn { flex: 1 1 0; max-width: 150px; justify-content: center; }
.cm-update-step { display: flex; align-items: flex-start; gap: 12px; padding: 10px 0; }
.cm-update-step-icon { flex: 0 0 20px; width: 20px; height: 20px; display: flex; align-items: center; justify-content: center; border-radius: 50%; color: var(--cm-text-sec); }
.cm-update-step-icon[data-status="pending"] { border: 2px solid var(--cm-border); }
.cm-update-step-icon[data-status="running"] { color: var(--cm-active); }
.cm-update-step-icon[data-status="ok"] { color: #22c55e; }
.cm-update-step-icon[data-status="fail"] { color: #ef4444; }
.cm-update-step-icon .cm-ui-icon { width: 16px; height: 16px; }
.cm-update-step-main { flex: 1; min-width: 0; }
.cm-update-step-label { font-size: 14px; }
.cm-update-step-detail { font-size: 12px; color: var(--cm-text-sec); margin-top: 2px; word-break: break-word; }
.cm-update-summary { margin-top: 12px; padding: 10px; border-radius: var(--cm-r); font-size: 13px; line-height: 1.6; word-break: break-word; }
.cm-update-summary-ok { background: var(--cm-bg); color: var(--cm-text); }
.cm-update-summary-warn { background: var(--cm-bg); color: var(--cm-text); border: 1px solid var(--cm-border); }
.cm-update-summary-fail { background: rgba(239,68,68,0.12); color: #ef4444; }
.cm-confirm-message { font-size: 14px; line-height: 1.6; color: var(--cm-text); }
.cm-confirm-progress { margin-top: 4px; }
.cm-confirm-progress-bar { height: 8px; border-radius: var(--cm-r-sm); background: var(--cm-bg); overflow: hidden; border: 1px solid var(--cm-border); }
.cm-confirm-progress-fill { height: 100%; width: 0; background: var(--cm-active); transition: width 0.2s ease; }
.cm-confirm-progress-text { margin-top: 8px; font-size: 13px; color: var(--cm-text-sec); text-align: center; }
.cm-same-modal{width:460px;max-width:92%;}
.cm-same-modal .cm-confirm-footer{padding:12px 20px;border-top:1px solid var(--cm-border);gap:10px;}
.cm-same-modal .cm-confirm-footer .cm-header-btn{flex:none;min-width:80px;height:30px;padding:0 16px;font-size:13px;}
.cm-same-tip{font-size:12px;line-height:1.55;color:var(--cm-text-sec);}
.cm-same-list{display:flex;flex-direction:column;gap:8px;margin-top:12px;max-height:46vh;overflow-y:auto;}
.cm-same-row{display:flex;flex-direction:column;gap:8px;padding:12px 14px;background:var(--cm-bg);border:1px solid var(--cm-border);border-radius:var(--cm-r);}
.cm-same-top{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;}
.cm-same-title{font-size:14px;line-height:1.4;font-weight:500;color:var(--cm-text);overflow-wrap:anywhere;}
.cm-same-badge{flex-shrink:0;font-size:11px;line-height:18px;padding:0 6px;border-radius:var(--cm-r-sm);background:rgba(234,179,8,0.16);color:#eab308;font-weight:500;}
.cm-same-bottom{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 10px;}
.cm-same-old{flex:1 1 140px;min-width:0;font-size:12px;line-height:1.5;color:var(--cm-text-sec);overflow-wrap:anywhere;}
.cm-seg{display:flex;flex-shrink:0;gap:2px;padding:3px;background:var(--cm-bg-sec);border:1px solid var(--cm-border-light);border-radius:var(--cm-r);}
.cm-seg button{border:none;background:transparent;color:var(--cm-text-sec);font-size:12px;line-height:24px;padding:0 10px;border-radius:var(--cm-r-sm);cursor:pointer;white-space:nowrap;font-weight:400;}
.cm-seg button:hover{color:var(--cm-text);}
.cm-seg button.cm-on{background:color-mix(in srgb,var(--cm-active) 22%,transparent);color:#a5b4fc;font-weight:500;}
.cm-confirm-result { font-size: 13px; line-height: 1.7; color: var(--cm-text-sec); white-space: pre-wrap; word-break: break-word; max-height: 50vh; overflow-y: auto; }

@media (max-width: 600px) {
    .cm-toolbar-row, .cm-batch { flex-wrap: wrap; padding: 10px 12px; gap: 8px; }
    .cm-toolbar-right, .cm-panel-actions { display: contents; }
    .cm-search-wrap, .cm-panel-title { flex: 1 1 calc(100% - 44px); margin: 0; order: 1; }
    .cm-toolbar-row .cm-close, .cm-panel-actions .cm-close { flex: 0 0 36px; height: 36px; order: 2; }
    .cm-toolbar-row .cm-header-btn-text, .cm-panel-actions .cm-header-btn-text { flex: 1 1 0; min-width: 0; padding: 0 2px; gap: 4px; font-size: 12px; order: 3; }
    .cm-manual { padding: 12px 4px 48px; }
    .cm-mobile .cm-toolbar { padding-top: env(safe-area-inset-top, 0px); }
    .cm-batch-group { gap: 8px; }
    .cm-batch-group:last-child { flex: 1 1 100%; }
    .cm-batch-group:last-child .cm-header-btn-text { flex: 1 1 0; }
    .cm-batch-group .cm-header-btn.cm-header-btn-text { padding: 0 9px; font-size: 12px; }
    .cm-batch .cm-toolbar-divider { display: none; }
    .cm-delete-header { font-size: 14px; padding: 12px 16px; }
    .cm-delete-body { font-size: 13px; padding: 16px; }
    .cm-delete-body div { font-size: 13px !important; }
    .cm-delete-check-row { padding: 8px; gap: 8px; margin-top: 10px; }
    .cm-delete-footer { padding: 12px 16px; }
    .cm-update-header, .cm-confirm-header { font-size: 14px; padding: 12px 16px; }
    .cm-update-body, .cm-confirm-body { padding: 16px; }
    .cm-confirm-footer { padding: 4px 16px 16px; }
    .cm-same-modal .cm-confirm-footer { padding: 12px 16px; }
}
`;

// src/ui/icons.js
var ICONS = {
  add: '<svg viewBox="0 0 24 24"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6V5z"/></svg>',
  minus: '<svg viewBox="0 0 24 24"><path d="M5 11h14v2H5z"/></svg>',
  arrowDown: '<svg viewBox="0 0 24 24"><path d="M11 4h2v12.2l4.6-4.6 1.4 1.4-7 7-7-7 1.4-1.4L11 16.2V4z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M20 11H7.8l4.6-4.6L11 5l-7 7 7 7 1.4-1.4L7.8 13H20v-2z"/></svg>',
  arrowUp: '<svg viewBox="0 0 24 24"><path d="M13 20h-2V7.8l-4.6 4.6L5 11l7-7 7 7-1.4 1.4L13 7.8V20z"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M5 3h11a3 3 0 0 1 3 3v15H7a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2zm1 2v11.2c.3-.1.6-.2 1-.2h10V6a1 1 0 0 0-1-1H6zm1 13a1 1 0 0 0 0 2h10v-2H7z"/></svg>',
  bookSolid: '<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M5 3h11a3 3 0 0 1 3 3v15H7a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2zM5.8 16.8H19v1.5H5.8z"/></svg>',
  box: '<svg viewBox="0 0 24 24"><path d="M12 2l9 4.5v11L12 22l-9-4.5v-11L12 2zm0 2.2L6.2 7 12 9.8 17.8 7 12 4.2zM5 8.6v7.7l6 3v-7.7l-6-3zm14 0l-6 3v7.7l6-3V8.6z"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6.4 5L12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4 6.4 19 5 17.6 10.6 12 5 6.4 6.4 5z"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><path d="M8 7h11v14H8V7zm2 2v10h7V9h-7zM5 3h11v2H7v11H5V3z"/></svg>',
  del: '<svg viewBox="0 0 24 24"><path d="M16 9v10H8V9h8m-1.5-6h-5l-1 1H5v2h14V4h-3.5l-1-1zM18 7H6v12c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7z"/></svg>',
  download: '<svg viewBox="0 0 24 24"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>',
  edit: '<svg viewBox="0 0 16 16"><path d="M15.502 1.94a.5.5 0 0 1 0 .706L14.459 3.69l-2-2L13.502.646a.5.5 0 0 1 .707 0l1.293 1.293zm-1.75 2.456-2-2L4.939 9.21a.5.5 0 0 0-.121.196l-.805 2.414a.25.25 0 0 0 .316.316l2.414-.805a.5.5 0 0 0 .196-.12l6.813-6.814z"/><path fill-rule="evenodd" d="M1 13.5A1.5 1.5 0 0 0 2.5 15h11a1.5 1.5 0 0 0 1.5-1.5v-6a.5.5 0 0 0-1 0v6a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5v-11a.5.5 0 0 1 .5-.5H9a.5.5 0 0 0 0-1H2.5A1.5 1.5 0 0 0 1 2.5z"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M7.4 8.6L12 13.2l4.6-4.6L18 10l-6 6-6-6z"/></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M3 5h7l2 2h9v12H3V5zm2 4v8h14V9H5z"/></svg>',
  grid: '<svg viewBox="0 0 24 24"><path d="M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 0h7v7h-7v-7z"/></svg>',
  history: '<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 1 1-7.4 5H2l3.5-4L9 9H6.7A6 6 0 1 0 12 6V4zm1 4v4l3 2-1 1.7-4-2.4V8h2z"/></svg>',
  info: '<svg viewBox="0 0 24 24"><path d="M11 10h2v8h-2v-8zm0-4h2v2h-2V6zm1-4a10 10 0 1 0 0 20 10 10 0 0 0 0-20z"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M3.9 12c0-1.7 1.4-3.1 3.1-3.1h4V7H7a5 5 0 0 0 0 10h4v-1.9H7A3.1 3.1 0 0 1 3.9 12zM8 13h8v-2H8v2zm9-6h-4v1.9h4a3.1 3.1 0 0 1 0 6.2h-4V17h4a5 5 0 0 0 0-10z"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M17.7 6.3A8 8 0 0 0 4.3 10H2l3.5 4L9 10H6.4a6 6 0 0 1 10-2.3l1.3-1.4zM22 14l-3.5-4L15 14h2.6a6 6 0 0 1-10 2.3l-1.3 1.4A8 8 0 0 0 19.7 14H22z"/></svg>',
  select: '<svg viewBox="0 0 24 24"><path d="M5.5 9L3 6.5l1.2-1.2 1.3 1.3 2.8-2.8 1.2 1.2L5.5 9zM12 5.4h9v2h-9v-2zM5.5 15L3 12.5l1.2-1.2 1.3 1.3 2.8-2.8 1.2 1.2L5.5 15zM12 11.4h9v2h-9v-2zM5.5 21L3 18.5l1.2-1.2 1.3 1.3 2.8-2.8 1.2 1.2L5.5 21zM12 17.4h9v2h-9v-2z"/></svg>',
  search: '<svg viewBox="0 0 24 24"><path d="M10.5 3a7.5 7.5 0 0 1 5.9 12.1l4.3 4.3-1.4 1.4-4.3-4.3A7.5 7.5 0 1 1 10.5 3zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><path d="M19.4 13.5c.1-.5.1-1 .1-1.5s0-1-.1-1.5l2.1-1.6-2-3.5-2.5 1a8 8 0 0 0-2.6-1.5L14 2h-4l-.4 2.9A8 8 0 0 0 7 6.4l-2.5-1-2 3.5 2.1 1.6A9.7 9.7 0 0 0 4.5 12c0 .5 0 1 .1 1.5l-2.1 1.6 2 3.5 2.5-1a8 8 0 0 0 2.6 1.5L10 22h4l.4-2.9a8 8 0 0 0 2.6-1.5l2.5 1 2-3.5-2.1-1.6zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>',
  sort: '<svg viewBox="0 0 24 24"><path d="M8 3l4.5 5.5H9V20H7V8.5H3.5L8 3zm8 18l-4.5-5.5H15V4h2v11.5h3.5L16 21z"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
  tag: '<svg viewBox="0 0 24 24"><path d="M3 5v7l8 8 9-9-8-8H5a2 2 0 0 0-2 2zm4 3a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/></svg>',
  upload: '<svg viewBox="0 0 24 24"><path d="M5 20h14v-2H5v2zM9 15h6V9h4l-7-7-7 7h4v6z"/></svg>',
  warn: '<svg viewBox="0 0 24 24"><path d="M12 2l10 18H2L12 2zm0 4.2L5.4 18h13.2L12 6.2zM11 10h2v4h-2v-4zm0 5h2v2h-2v-2z"/></svg>',
  fullscreen: '<svg viewBox="0 0 24 24"><path d="M4 4h6v2H6v4H4V4zm10 0h6v6h-2V6h-4V4zM4 14h2v4h4v2H4v-6zm14 0h2v6h-6v-2h4v-4z"/></svg>',
  windowRestore: '<svg viewBox="0 0 24 24"><path d="M8 3h13v13h-2V5H8V3zM3 8h13v13H3V8zm2 2v9h9v-9H5z"/></svg>'
};

// src/ui/dom.js
var doc = document;
var win = window;
var MODAL_ID = "charManagerModal";
function byId2(id) {
  return doc.getElementById(id);
}
function esc(text) {
  return String(text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
function icon(name, className = "cm-ui-icon") {
  return `<span class="${className}" aria-hidden="true">${ICONS[name] || ""}</span>`;
}
function iconText(name, text) {
  return `${icon(name)}<span>${text}</span>`;
}
var EMPTY_STYLE = "text-align:center;padding:40px;color:var(--cm-text-sec)";
function emptyHint(html) {
  return `<div style="${EMPTY_STYLE}">${html}</div>`;
}
function setHtml(el, html) {
  if (el._cmHtml === html && el.firstChild) return false;
  el._cmHtml = html;
  el.innerHTML = html;
  return true;
}
var cleanups = /* @__PURE__ */ new Set();
function onCleanup(fn) {
  cleanups.add(fn);
  return () => cleanups.delete(fn);
}
function listen(target, type, handler, options) {
  target.addEventListener(type, handler, options);
  const off = () => {
    target.removeEventListener(type, handler, options);
    cleanups.delete(off);
  };
  cleanups.add(off);
  return off;
}
function disposeAll() {
  for (const fn of [...cleanups].reverse()) {
    try {
      fn();
    } catch (e) {
      console.warn("[CardManager] 清理回调执行失败", e);
    }
  }
  cleanups.clear();
}
function armConfirm(button2, onConfirm) {
  if (button2.dataset.cmArmed) {
    clearTimeout(button2._cmArmTimer);
    delete button2.dataset.cmArmed;
    button2.classList.remove("cm-armed");
    onConfirm();
    return;
  }
  button2.dataset.cmArmed = "1";
  button2.classList.add("cm-armed");
  button2._cmArmTimer = setTimeout(() => {
    delete button2.dataset.cmArmed;
    button2.classList.remove("cm-armed");
  }, 4e3);
}
var popover = null;
function closePopover() {
  if (popover) popover.close();
}
function openPopover(anchor, className, { onClose, swallowClick } = {}) {
  const reopening = popover && popover.anchor === anchor;
  closePopover();
  if (reopening) return null;
  const el = doc.createElement("div");
  el.className = `${className} cm-theme-dark`;
  doc.body.appendChild(el);
  const offs = [];
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    offs.forEach((off) => off());
    el.remove();
    popover = null;
    if (onClose) onClose();
  };
  const onClick = (e) => {
    const path = e.composedPath();
    if (path.includes(el) || path.includes(anchor)) return;
    if (swallowClick && swallowClick()) {
      e.stopPropagation();
      e.preventDefault();
    }
    close();
  };
  const onKey = (e) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    close();
  };
  offs.push(listen(doc, "keydown", onKey, true), onCleanup(close));
  setTimeout(() => {
    if (!closed) offs.push(listen(doc, "click", onClick, true));
  }, 0);
  const place = () => {
    const rect = anchor.getBoundingClientRect();
    const vw = doc.documentElement.clientWidth;
    const vh = doc.documentElement.clientHeight;
    let top = rect.bottom + 6;
    if (top + el.offsetHeight > vh - 8) top = Math.max(8, rect.top - el.offsetHeight - 6);
    el.style.left = `${Math.max(8, Math.min(rect.left, vw - el.offsetWidth - 8))}px`;
    el.style.top = `${top}px`;
  };
  popover = { anchor, close };
  return { el, place, close };
}
var overlays = /* @__PURE__ */ new Map();
function hasOverlay() {
  return overlays.size > 0 || !!popover;
}
function openOverlay(className, html, { onKey } = {}) {
  if (overlays.has(className)) overlays.get(className)();
  const el = doc.createElement("div");
  el.className = `${className} cm-theme-dark`;
  el.innerHTML = html;
  doc.body.appendChild(el);
  const offs = [];
  const close = () => {
    if (overlays.get(className) !== close) return;
    overlays.delete(className);
    offs.forEach((off) => off());
    el.remove();
  };
  overlays.set(className, close);
  offs.push(
    onCleanup(close),
    listen(doc, "keydown", (e) => {
      if (onKey) onKey(e);
      else if (e.key === "Escape") close();
    })
  );
  return { el, close };
}

// src/ui/state.js
var isPC = !/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
var isTablet = !isPC && win.innerWidth >= 768;
var ui = {
  isPC,
  wide: isPC || isTablet,
  view: "all",
  tag: null,
  lastList: { view: "all", tag: null },
  search: "",
  bookSearch: "",
  selecting: false,
  selected: /* @__PURE__ */ new Set(),
  detailFile: null,
  cardsPerRow: get2("cardsPerRow") || (isPC || isTablet ? 4 : 2),
  scroll: {}
};
var LIST_VIEWS = ["all", "favorites", "tags"];
function isListView(view = ui.view) {
  return LIST_VIEWS.includes(view);
}
function listKey() {
  return `${ui.view}:${ui.tag ?? ""}`;
}
function searchKey() {
  return ui.view === "worldbook" ? "bookSearch" : "search";
}

// src/ui/window.js
var state = {
  windowed: ui.wide && get2("windowMode"),
  x: get2("winX"),
  y: get2("winY"),
  w: get2("winW"),
  h: get2("winH")
};
function save() {
  set("windowMode", state.windowed);
  set("winX", state.x);
  set("winY", state.y);
  set("winW", state.w);
  set("winH", state.h);
}
function windowToggleHtml() {
  if (!ui.wide) return "";
  return `<button class="cm-header-btn cm-win-toggle" title="${state.windowed ? "切换全屏" : "切换窗口"}">${icon(state.windowed ? "fullscreen" : "windowRestore")}</button>`;
}
function apply() {
  const modal = byId2(MODAL_ID);
  if (!modal) return;
  modal.classList.toggle("cm-window-mode", state.windowed);
  modal.querySelector(".cm-toolbar").classList.toggle("cm-draggable", state.windowed);
  modal.style.left = state.windowed ? `${state.x}px` : "";
  modal.style.top = state.windowed ? `${state.y}px` : "";
  modal.style.width = "";
  modal.style.height = "";
  modal.style.setProperty("--cm-win-w", `${state.w}%`);
  modal.style.setProperty("--cm-win-h", `${state.h}%`);
  for (const button2 of modal.querySelectorAll(".cm-win-toggle")) {
    button2.innerHTML = icon(state.windowed ? "fullscreen" : "windowRestore");
    button2.title = state.windowed ? "切换全屏" : "切换窗口";
  }
}
function toggleWindowMode() {
  state.windowed = !state.windowed;
  save();
  apply();
}
function fitWindow() {
  if (!ui.wide) return;
  const width = win.innerWidth * state.w / 100;
  state.x = Math.max(100 - width, Math.min(win.innerWidth - 100, state.x));
  state.y = Math.max(0, Math.min(win.innerHeight - 50, state.y));
  apply();
}
function bindDrag(handle, { accept, onStart, onMove, onEnd }) {
  const begin = (e, pointOf, moveType, endTypes) => {
    if (!accept(e)) return;
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    let frame = 0;
    let point = pointOf(e);
    onStart(point);
    const flush = () => {
      frame = 0;
      onMove(point);
    };
    const offs = [
      listen(doc, moveType, (ev) => {
        if (ev.cancelable) ev.preventDefault();
        point = pointOf(ev);
        if (!frame) frame = win.requestAnimationFrame(flush);
      }, { passive: false }),
      ...endTypes.map((type) => listen(doc, type, () => {
        offs.forEach((off) => off());
        if (frame) {
          win.cancelAnimationFrame(frame);
          flush();
        }
        onEnd();
      }))
    ];
  };
  handle.addEventListener("mousedown", (e) => {
    if (e.button === 0) begin(e, (ev) => ({ x: ev.clientX, y: ev.clientY }), "mousemove", ["mouseup"]);
  });
  handle.addEventListener("touchstart", (e) => {
    begin(e, (ev) => ({ x: ev.touches[0].clientX, y: ev.touches[0].clientY }), "touchmove", ["touchend", "touchcancel"]);
  }, { passive: false });
}
function initWindow(modal) {
  if (!ui.wide) return;
  const viewW = win.innerWidth;
  const viewH = win.innerHeight;
  if (state.w > 100 || state.w < 20) state.w = 80;
  if (state.h > 100 || state.h < 20) state.h = 80;
  if (!get2("windowPlaced")) {
    state.x = Math.max(0, (viewW - viewW * state.w / 100) / 2);
    state.y = Math.max(0, (viewH - viewH * state.h / 100) / 2);
    set("windowPlaced", 1);
    save();
  }
  let origin = null;
  let rect = null;
  let moved = false;
  bindDrag(modal.querySelector(".cm-toolbar"), {
    accept: (e) => state.windowed && !e.target.closest(".cm-header-btn, .cm-close, .cm-search-wrap, .cm-batch-count"),
    onStart(point) {
      origin = point;
      rect = modal.getBoundingClientRect();
      moved = false;
      modal.style.transition = "none";
    },
    onMove(point) {
      if (!moved && Math.hypot(point.x - origin.x, point.y - origin.y) <= 5) return;
      moved = true;
      state.x = Math.max(-rect.width + 30, Math.min(win.innerWidth - 30, rect.left + point.x - origin.x));
      state.y = Math.max(0, Math.min(win.innerHeight - 30, rect.top + point.y - origin.y));
      modal.style.left = `${state.x}px`;
      modal.style.top = `${state.y}px`;
    },
    onEnd() {
      modal.style.transition = "";
      if (moved) save();
    }
  });
  const handle = doc.createElement("div");
  handle.className = "cm-win-resize-handle";
  handle.title = "拖动调整窗口大小";
  modal.appendChild(handle);
  bindDrag(handle, {
    accept: () => state.windowed,
    onStart(point) {
      origin = point;
      rect = modal.getBoundingClientRect();
      modal.style.transition = "none";
    },
    onMove(point) {
      const maxW = win.innerWidth;
      const maxH = win.innerHeight;
      const w = Math.min(maxW, Math.max(maxW * 0.2, rect.width + point.x - origin.x));
      const h = Math.min(maxH, Math.max(maxH * 0.2, rect.height + point.y - origin.y));
      state.w = Math.round(w / maxW * 1e3) / 10;
      state.h = Math.round(h / maxH * 1e3) / 10;
      modal.style.setProperty("--cm-win-w", `${w}px`);
      modal.style.setProperty("--cm-win-h", `${h}px`);
    },
    onEnd() {
      modal.style.transition = "";
      save();
      apply();
    }
  });
  apply();
}
function sidebarWidth() {
  return get2("sidebarWidth");
}
function applySidebarWidth(sidebar, width) {
  sidebar.style.width = `${width}px`;
  sidebar.style.setProperty("--sb-fs", `${Math.max(13, Math.min(24, 14 + (width - 200) / 25)).toFixed(1)}px`);
  const label = sidebar.querySelector('.cm-tag-item[data-tag="fav"] .cm-tag-name');
  sidebar.classList.remove("sys-compact");
  if (width < 75 || label && label.scrollWidth > label.clientWidth) sidebar.classList.add("sys-compact");
}
function initSidebarResize(sidebar) {
  const body = byId2("cmBody");
  let originX = 0;
  let startWidth = 0;
  let width = 0;
  bindDrag(sidebar, {
    accept: (e) => e.target.classList.contains("cm-sidebar-resize-handle"),
    onStart(point) {
      originX = point.x;
      startWidth = width = sidebar.offsetWidth;
      sidebar.classList.add("resizing");
      body.classList.add("resizing", "layout-locked");
      body.style.minHeight = `${body.offsetHeight}px`;
    },
    onMove(point) {
      width = Math.max(40, Math.min(500, startWidth + point.x - originX));
      applySidebarWidth(sidebar, width);
    },
    onEnd() {
      sidebar.classList.remove("resizing");
      body.classList.remove("resizing", "layout-locked");
      body.style.minHeight = "";
      set("sidebarWidth", width);
    }
  });
}

// src/ui/router.js
var views = /* @__PURE__ */ new Map();
var hooks = [];
var rendered = null;
function defineView(name, view) {
  views.set(name, view);
}
function afterRender(fn) {
  hooks.push(fn);
}
function current() {
  return views.get(isListView() ? "list" : ui.view);
}
function isOpen() {
  const modal = byId2(MODAL_ID);
  return !!modal && modal.style.display === "block";
}
function render() {
  if (!isOpen()) return;
  const view = current();
  for (const other of new Set(views.values())) byId2(other.bodyId).style.display = other === view ? "block" : "none";
  const body = byId2(view.bodyId);
  view.render(body);
  if (rendered !== ui.view && !isListView()) body.scrollTop = 0;
  rendered = ui.view;
  renderBars(view);
  for (const hook of hooks) hook();
}
function renderBars(view) {
  const def = isListView() ? null : view.bar();
  const selecting = isListView() && ui.selecting;
  byId2("cmBody").classList.toggle("cm-select-mode", selecting);
  byId2(MODAL_ID).querySelector(".cm-toolbar-row").style.display = def || selecting ? "none" : "flex";
  byId2("cmBatchBar").style.display = selecting ? "flex" : "none";
  const bar = byId2("cmPanelBar");
  bar.style.display = def ? "flex" : "none";
  if (!def) return;
  const globals = `${windowToggleHtml()}<button class="cm-header-btn cm-close" title="关闭">${icon("close")}</button>`;
  bar.innerHTML = def.html || `<div class="cm-batch-group cm-panel-title">
      <button class="cm-header-btn" id="cmPanelBack" title="返回">${icon("back")}</button>
      <div class="cm-settings-group-title">${def.title}</div>
    </div>
    <div class="cm-batch-group cm-panel-actions">${def.actions || ""}${globals}</div>`;
  const backButton = bar.querySelector("#cmPanelBack");
  if (backButton) backButton.onclick = back;
  if (def.bind) def.bind(bar);
}
var refreshHooks = [];
var generation = 0;
function dataGeneration() {
  return generation;
}
function onRefresh(fn) {
  refreshHooks.push(fn);
}
function refresh() {
  generation += 1;
  sync();
  render();
  hydrate();
  for (const hook of refreshHooks) hook();
}
function leave(nextName) {
  closePopover();
  const view = current();
  if (view.leave && views.get(nextName) !== view) view.leave();
  ui.selecting = false;
  ui.selected.clear();
}
function showList(view, tag = null) {
  leave("list");
  ui.view = view;
  ui.tag = tag;
  render();
}
function openPanel(name) {
  if (ui.view === name) {
    back();
    return;
  }
  if (isListView()) ui.lastList = { view: ui.view, tag: ui.tag };
  leave(name);
  ui.view = name;
  render();
}
function back() {
  if (isListView()) return;
  const parent = current().parent ? current().parent() : null;
  leave(parent || "list");
  if (parent) {
    ui.view = parent;
  } else {
    ui.view = ui.lastList.view;
    ui.tag = ui.lastList.tag;
  }
  render();
}
function exitSelectMode() {
  if (!ui.selecting && !ui.selected.size) return;
  ui.selecting = false;
  ui.selected.clear();
  render();
}
function startSelect() {
  const view = current();
  if (view.select) view.select();
  else ui.selecting = true;
  render();
}
async function reloadView() {
  const view = current();
  if (view.reload) {
    await view.reload();
    return;
  }
  await reload();
  refresh();
}
function searchChanged() {
  const view = current();
  if (view.searchChanged) view.searchChanged();
  ui.selecting = false;
  ui.selected.clear();
  render();
}
function escape() {
  const view = current();
  if (view.escape && view.escape()) return;
  if (isListView()) exitSelectMode();
  else back();
}
function closeModal() {
  closePopover();
  const modal = byId2(MODAL_ID);
  if (modal) modal.style.display = "none";
}

// src/ui/grid.js
var loadedCovers = /* @__PURE__ */ new Set();
function setCover(img, src) {
  if (img.getAttribute("src") === src) return;
  img.classList.toggle("loaded", loadedCovers.has(src));
  img.onload = img.onerror = () => {
    if (loadedCovers.size >= 1e3) loadedCovers.clear();
    loadedCovers.add(src);
    img.classList.add("loaded");
  };
  img.src = src;
}
function tagChipsHtml(fileName, className = "cm-card-tag") {
  return ofCard(fileName).map((tag) => {
    const { bg, fg } = solidChip(tag.color || "#666");
    return `<span class="${className}" style="background:${esc(bg)};color:${fg}">${esc(tag.name)}</span>`;
  }).join("");
}
function fillCard(card, record2) {
  card.dataset.file = record2.fileName;
  card.className = `cm-card${ui.selected.has(record2.fileName) ? " cm-sel" : ""}${record2.current ? " cm-pinned-border" : ""}`;
  setCover(card.querySelector(".cm-avatar"), record2.avatarUrl);
  const chips = card.querySelector(".cm-card-tags");
  chips.style.display = get2("hideCoverTags") ? "none" : "";
  chips.innerHTML = get2("hideCoverTags") ? "" : tagChipsHtml(record2.fileName);
  card.querySelector(".cm-card-fav-mark").style.display = record2.fav ? "flex" : "none";
  card.querySelector(".cm-name").textContent = record2.name;
  card.querySelector(".cm-card-version").textContent = record2.versionLabel ? `v${record2.versionLabel}` : "";
  const badge = card.querySelector(".cm-sel-badge");
  if (!ui.selected.has(record2.fileName)) badge?.remove();
  else if (!badge) card.insertAdjacentHTML("beforeend", `<span class="cm-sel-badge">${icon("check")}</span>`);
  return card;
}
function createCard(record2) {
  const card = doc.createElement("div");
  card.innerHTML = `<img class="cm-avatar" decoding="async" loading="lazy" fetchpriority="low" draggable="false"><div class="cm-card-tags"></div><span class="cm-card-fav-mark">${icon("star")}</span><div class="cm-card-footer"><div class="cm-card-text"><div class="cm-name"></div><div class="cm-card-version"></div></div><button class="cm-card-play cm-play">启动</button></div>`;
  return fillCard(card, record2);
}
var GAP = 12;
var BUFFER_ROWS = 3;
var POOL_MAX = 60;
function spacer(className) {
  const el = doc.createElement("div");
  el.className = className;
  el.style.cssText = "grid-column:1 / -1;width:100%;display:none";
  return el;
}
function unmountGrid(body) {
  const grid = body._cmGrid;
  if (!grid) return;
  body.removeEventListener("scroll", grid.onScroll);
  if (grid.resizeObserver) grid.resizeObserver.disconnect();
  clearTimeout(grid.scrollEndTimer);
  body.classList.remove("is-scrolling");
  body._cmGrid = null;
}
function mountGrid(body, records2, { cols, scrollKey }) {
  const signature = `${cols}|${records2.map((record2) => record2.fileName).join("")}`;
  const scrollTop = ui.scroll[scrollKey] || 0;
  const existing = body._cmGrid;
  if (existing && existing.signature === signature && existing.scrollKey === scrollKey) {
    existing.records = records2;
    if (Math.abs(body.scrollTop - scrollTop) > 1) {
      body.scrollTop = scrollTop;
      existing.update();
    }
    for (const [fileName, node] of existing.nodes) fillCard(node, records2[existing.indexOf.get(fileName)]);
    return;
  }
  unmountGrid(body);
  body.replaceChildren();
  const container = doc.createElement("div");
  container.className = "cm-grid";
  container.style.setProperty("--cm-cols", cols);
  const top = spacer("cm-top-spacer");
  const bottom = spacer("cm-bottom-spacer");
  container.append(top, bottom);
  body.appendChild(container);
  body.insertAdjacentHTML("beforeend", '<div style="height:60px"></div>');
  const totalRows = Math.ceil(records2.length / cols);
  const grid = {
    signature,
    scrollKey,
    records: records2,
    nodes: /* @__PURE__ */ new Map(),
    indexOf: new Map(records2.map((record2, index) => [record2.fileName, index])),
    rowHeight: 0,
    frame: 0
  };
  body._cmGrid = grid;
  const pool = [];
  const alive = () => body._cmGrid === grid;
  const measureRow = () => {
    const first = container.querySelector(".cm-card");
    const height = first ? first.getBoundingClientRect().height : 0;
    return height > 10 ? height + GAP : Math.max(120, (container.clientWidth || win.innerWidth) / cols * 1.5) + GAP;
  };
  const update2 = () => {
    grid.frame = 0;
    if (!alive()) return;
    if (!grid.rowHeight) grid.rowHeight = measureRow();
    const rowHeight = grid.rowHeight;
    const viewHeight = body.clientHeight || win.innerHeight;
    const startRow = Math.max(0, Math.floor(body.scrollTop / rowHeight) - BUFFER_ROWS);
    const endRow = Math.min(totalRows, Math.ceil((body.scrollTop + viewHeight) / rowHeight) + BUFFER_ROWS);
    const start2 = startRow * cols;
    const end = Math.min(grid.records.length, endRow * cols);
    top.style.height = `${startRow * rowHeight}px`;
    top.style.display = startRow > 0 ? "block" : "none";
    bottom.style.height = `${(totalRows - endRow) * rowHeight}px`;
    bottom.style.display = endRow < totalRows ? "block" : "none";
    for (const [fileName, node] of grid.nodes) {
      const index = grid.indexOf.get(fileName);
      if (index >= start2 && index < end) continue;
      node.remove();
      grid.nodes.delete(fileName);
      if (pool.length < POOL_MAX) pool.push(node);
    }
    let cursor = top.nextSibling;
    for (let i = start2; i < end; i++) {
      const record2 = grid.records[i];
      let node = grid.nodes.get(record2.fileName);
      if (!node) {
        node = pool.length ? fillCard(pool.pop(), record2) : createCard(record2);
        grid.nodes.set(record2.fileName, node);
      }
      if (node === cursor) cursor = cursor.nextSibling;
      else container.insertBefore(node, cursor);
    }
  };
  grid.update = update2;
  const schedule = () => {
    if (!grid.frame) grid.frame = win.requestAnimationFrame(update2);
  };
  grid.onScroll = () => {
    body.classList.add("is-scrolling");
    clearTimeout(grid.scrollEndTimer);
    grid.scrollEndTimer = setTimeout(() => body.classList.remove("is-scrolling"), 120);
    ui.scroll[scrollKey] = body.scrollTop;
    schedule();
  };
  body.addEventListener("scroll", grid.onScroll, { passive: true });
  if (win.ResizeObserver) {
    grid.resizeObserver = new win.ResizeObserver(() => {
      grid.rowHeight = 0;
      schedule();
    });
    grid.resizeObserver.observe(body);
  }
  update2();
  win.requestAnimationFrame(() => {
    if (!alive()) return;
    grid.rowHeight = 0;
    update2();
    body.scrollTop = scrollTop;
    ui.scroll[scrollKey] = scrollTop;
    update2();
  });
}

// src/ui/dialogs.js
function checkRow(id, checked, title, detail) {
  return `
    <label class="cm-delete-check-row">
      <input type="checkbox" id="${id}" ${checked ? "checked" : ""}>
      <span class="cm-wb-check">${icon("check")}</span>
      <div>
        <div style="font-weight:bold">${title}</div>
        <div style="font-size:12px;opacity:0.8;margin-top:2px">${detail}</div>
      </div>
    </label>`;
}
function listNames(names, unit) {
  const shown = names.slice(0, 3).map(esc).join("、");
  return names.length > 3 ? `${shown} 等 ${names.length} ${unit}` : shown;
}
function confirmDelete(records2, plan) {
  return new Promise((resolve) => {
    const single = records2.length === 1;
    const target = single ? `「<strong>${esc(records2[0].name)}</strong>」` : `所选 <strong>${records2.length}</strong> 张角色卡`;
    const chatDetail = single ? `文件夹：${esc(records2[0].fileName.replace(/\.png$/i, ""))}` : "所选角色卡的全部聊天记录";
    const bookRow = plan.exclusive.length ? checkRow("cmDelBooks", get2("deleteBookWithCard"), "同时删除专属世界书", listNames(plan.exclusive, "本")) : "";
    const sharedNote = plan.shared.length ? `<div style="margin-top:10px;font-size:12px;color:var(--cm-text-sec);padding:8px;background:var(--cm-bg);border-radius:var(--cm-r)">世界书 ${listNames(plan.shared.map((name) => `「${name}」`), "本")} 仍有关联，已自动保留</div>` : "";
    const { el, close } = openOverlay(
      "cm-delete-modal-overlay",
      `<div class="cm-delete-modal">
        <div class="cm-delete-header">
          <svg style="width:20px;height:20px;fill:currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>
          删除角色卡
        </div>
        <div class="cm-delete-body">
          <div style="font-size:15px;line-height:1.5">确定删除${target}吗？<br>此操作无法撤销。</div>
          ${checkRow("cmDelChats", false, "同时删除聊天记录", chatDetail)}
          ${bookRow}
          ${sharedNote}
        </div>
        <div class="cm-delete-footer">
          <button class="cm-header-btn cm-header-btn-text" id="cmDelCancel">取消</button>
          <button class="cm-header-btn cm-header-btn-text cm-header-btn-danger" id="cmDelConfirm">确认删除</button>
        </div>
      </div>`,
      {
        onKey(e) {
          if (e.key === "Escape") finish(null);
        }
      }
    );
    const finish = (result) => {
      close();
      resolve(result);
    };
    const confirm = () => {
      const bookBox = el.querySelector("#cmDelBooks");
      if (bookBox) set("deleteBookWithCard", bookBox.checked);
      finish({
        deleteChats: el.querySelector("#cmDelChats").checked,
        deleteBooks: !!bookBox && bookBox.checked,
        confirmedBooks: plan.exclusive
      });
    };
    el.querySelector("#cmDelCancel").onclick = () => finish(null);
    el.querySelector("#cmDelCancel").focus();
    el.querySelector("#cmDelConfirm").onclick = confirm;
    el.onclick = (e) => {
      if (e.target === el) finish(null);
    };
  });
}
function openUpdateProgress(cardName) {
  const steps = [
    ["import", "导入新版"],
    ["move", "迁移聊天、标签、收藏与来源"],
    ["destroy", "删除旧版"]
  ];
  const { el, close } = openOverlay(
    "cm-update-modal-overlay",
    `<div class="cm-update-modal">
      <div class="cm-update-header">
        <span class="cm-modal-title">${iconText("refresh", `更新「${esc(cardName)}」`)}</span>
        <button class="cm-header-btn cm-close" title="关闭">${icon("close")}</button>
      </div>
      <div class="cm-update-body">
        ${steps.map(([key, label]) => `
          <div class="cm-update-step" data-step="${key}">
            <span class="cm-update-step-icon" data-status="pending"></span>
            <div class="cm-update-step-main">
              <div class="cm-update-step-label">${label}</div>
              <div class="cm-update-step-detail"></div>
            </div>
          </div>`).join("")}
        <div class="cm-update-summary" style="display:none"></div>
      </div>
    </div>`
  );
  el.querySelector(".cm-close").onclick = close;
  const describe2 = {
    import: (info2) => `已导入「${info2.fileName}」`,
    move: (info2) => info2.chats ? `已迁移 ${info2.chats} 份聊天` : "无聊天记录",
    destroy: (info2) => info2.bookKept ? "已删除，原世界书已保留" : "已删除"
  };
  const marks = { start: icon("refresh", "cm-ui-icon cm-rotating"), ok: icon("check"), fail: icon("close") };
  const summarize = (kind, html) => {
    const summary = el.querySelector(".cm-update-summary");
    summary.className = `cm-update-summary cm-update-summary-${kind}`;
    summary.style.display = "";
    summary.innerHTML = html;
  };
  return {
    onProgress(step, status, info2 = {}) {
      const row = el.querySelector(`.cm-update-step[data-step="${step}"]`);
      const mark = row.querySelector(".cm-update-step-icon");
      mark.dataset.status = status === "start" ? "running" : status;
      mark.innerHTML = marks[status];
      if (status === "ok") row.querySelector(".cm-update-step-detail").textContent = describe2[step](info2);
      if (status === "fail") row.querySelector(".cm-update-step-detail").textContent = info2.error || "失败";
    },
    done(warnings) {
      if (warnings.length) summarize("warn", `更新完成，${warnings.length} 项需注意：<br>${warnings.map(esc).join("<br>")}`);
      else summarize("ok", "更新完成");
    },
    fail(message) {
      summarize("fail", esc(message));
    }
  };
}
function askSameName(items) {
  const rows = items.map((item2) => {
    const options = [["replace", item2.older ? "替换新版" : "替换旧版"], ["keep", "同时保留"]];
    const initial = item2.older ? "keep" : "replace";
    const badge = item2.older ? '<span class="cm-same-badge">版本较旧</span>' : "";
    return `<div class="cm-same-row">
      <div class="cm-same-top"><span class="cm-same-title">${esc(item2.title)}</span>${badge}</div>
      <div class="cm-same-bottom">
        <span class="cm-same-old">库内已有「${esc(item2.oldTitle)}」</span>
        <div class="cm-seg">${options.map(([choice, label]) => `<button data-choice="${choice}"${choice === initial ? ' class="cm-on"' : ""}>${label}</button>`).join("")}</div>
      </div>
    </div>`;
  });
  return new Promise((resolve) => {
    const { el, close } = openOverlay(
      "cm-confirm-modal-overlay",
      `<div class="cm-confirm-modal cm-same-modal">
        <div class="cm-confirm-header">
          <span class="cm-modal-title">${iconText("refresh", "存在同名角色卡")}</span>
          <button class="cm-header-btn cm-close" title="关闭">${icon("close")}</button>
        </div>
        <div class="cm-confirm-body">
          <div class="cm-same-tip">替换会迁移聊天、标签、收藏与来源并删除原卡；同时保留则另存为新卡。</div>
          <div class="cm-same-list">${rows.join("")}</div>
        </div>
        <div class="cm-confirm-footer">
          <button class="cm-header-btn cm-header-btn-text" data-done="">取消</button>
          <button class="cm-header-btn cm-header-btn-text cm-header-btn-primary" data-done="1">确认</button>
        </div>
      </div>`,
      {
        onKey(e) {
          if (e.key === "Escape") finish(null);
        }
      }
    );
    const finish = (choices) => {
      close();
      resolve(choices);
    };
    el.onclick = (e) => {
      const option = e.target.closest(".cm-seg button");
      const done = e.target.closest("[data-done]");
      if (option) {
        for (const other of option.parentElement.children) other.classList.toggle("cm-on", other === option);
      } else if (done) {
        finish(done.dataset.done ? Array.from(el.querySelectorAll(".cm-seg .cm-on"), (button2) => button2.dataset.choice) : null);
      } else if (e.target === el || e.target.closest(".cm-close")) finish(null);
    };
  });
}
function confirmUpdate(check) {
  const message = !check.sameName ? `所选「${check.newTitle}」与当前「${check.title}」名称不同，确定替换吗？` : `所选「${check.newTitle}」版本低于当前「${check.title}」，确定替换吗？`;
  return new Promise((resolve) => {
    const { el, close } = openOverlay(
      "cm-confirm-modal-overlay",
      `<div class="cm-confirm-modal">
        <div class="cm-confirm-header">
          <span class="cm-modal-title">${iconText("refresh", "更新角色卡")}</span>
          <button class="cm-header-btn cm-close" title="关闭">${icon("close")}</button>
        </div>
        <div class="cm-confirm-body">
          <div class="cm-confirm-message">${esc(message)}</div>
        </div>
        <div class="cm-confirm-footer">
          <button class="cm-header-btn cm-header-btn-text" data-done="">取消</button>
          <button class="cm-header-btn cm-header-btn-text cm-header-btn-primary" data-done="1">确认替换</button>
        </div>
      </div>`,
      {
        onKey(e) {
          if (e.key === "Escape") finish(false);
        }
      }
    );
    const finish = (yes) => {
      close();
      resolve(yes);
    };
    el.onclick = (e) => {
      const done = e.target.closest("[data-done]");
      if (done) finish(!!done.dataset.done);
      else if (e.target === el || e.target.closest(".cm-close")) finish(false);
    };
  });
}
function confirmAndRun({ title, message, confirmText, run, danger = false }) {
  const { el, close } = openOverlay(
    "cm-confirm-modal-overlay",
    `<div class="cm-confirm-modal">
      <div class="cm-confirm-header">
        <span class="cm-modal-title">${iconText("box", esc(title))}</span>
        <button class="cm-header-btn cm-close" title="关闭">${icon("close")}</button>
      </div>
      <div class="cm-confirm-body">
        <div class="cm-confirm-message">${esc(message)}</div>
        <div class="cm-confirm-progress" style="display:none">
          <div class="cm-confirm-progress-bar"><div class="cm-confirm-progress-fill"></div></div>
          <div class="cm-confirm-progress-text"></div>
        </div>
        <div class="cm-confirm-result" style="display:none"></div>
      </div>
      <div class="cm-confirm-footer">
        <button class="cm-header-btn cm-header-btn-text" id="cmConfirmCancel">取消</button>
        <button class="cm-header-btn cm-header-btn-text ${danger ? "cm-header-btn-danger" : "cm-header-btn-primary"}" id="cmConfirmOk">${esc(confirmText)}</button>
      </div>
    </div>`
  );
  const messageEl = el.querySelector(".cm-confirm-message");
  const progress = el.querySelector(".cm-confirm-progress");
  const footer = el.querySelector(".cm-confirm-footer");
  el.querySelector(".cm-close").onclick = close;
  el.querySelector("#cmConfirmCancel").onclick = close;
  el.onclick = (e) => {
    if (e.target === el) close();
  };
  const setProgress = (done, total) => {
    progress.style.display = "";
    el.querySelector(".cm-confirm-progress-fill").style.width = `${total ? Math.round(done / total * 100) : 0}%`;
    el.querySelector(".cm-confirm-progress-text").textContent = total ? `${done}/${total}` : "正在准备……";
  };
  const result = el.querySelector(".cm-confirm-result");
  const runPhase = async (phase) => {
    footer.style.display = "none";
    messageEl.style.display = "none";
    result.style.display = "none";
    setProgress(0, 0);
    let outcome;
    try {
      outcome = await phase({ setProgress });
    } catch (e) {
      error(`${title}失败`, e);
      outcome = `${title}失败：${e.message}`;
    }
    const { text, next } = typeof outcome === "string" ? { text: outcome } : outcome;
    progress.style.display = "none";
    result.style.display = "";
    result.textContent = text;
    footer.style.display = "";
    if (next) {
      footer.innerHTML = `<button class="cm-header-btn cm-header-btn-text">取消</button><button class="cm-header-btn cm-header-btn-text cm-header-btn-primary">${esc(next.confirmText)}</button>`;
      footer.firstElementChild.onclick = close;
      footer.lastElementChild.onclick = () => runPhase(next.run);
    } else {
      footer.innerHTML = '<button class="cm-header-btn cm-header-btn-text cm-header-btn-primary">完成</button>';
      footer.firstElementChild.onclick = close;
    }
  };
  el.querySelector("#cmConfirmOk").onclick = () => runPhase(run);
}

// src/ui/text.js
function ok(text) {
  notify(text, "success");
}
function info(text) {
  notify(text, "info");
}
function warn2(text) {
  notify(text, "warning");
}
function fail(action, error2) {
  notify(`${action}失败：${error2?.message || "未知原因"}`, "error", error2);
}
function join(parts) {
  return parts.filter(Boolean).join("，");
}
var T = {
  importBusy: "正在导入上一批，请稍候",
  importing: (count2) => `正在导入 ${count2} 个文件……`,
  linkDownloading: "正在下载……",
  importUnsupported: "仅支持 PNG、JSON 和 ZIP 文件",
  importNothing: "无可导入的文件",
  importDone({ cards, books, chats, replaced, skipped, failed, incomplete, warnings }) {
    const done = [cards.length && `${cards.length} 张角色卡`, books.length && `${books.length} 本世界书`, chats && `${chats} 份聊天`].filter(Boolean).join("、");
    return join([
      done ? `已导入 ${done}` : !replaced.length && "未导入",
      replaced.length && `替换 ${replaced.length} 张`,
      skipped.length && `跳过 ${skipped.length} 个`,
      failed.length && `失败 ${failed.length} 个`,
      incomplete.length && `${incomplete.length} 张配置失败`,
      warnings.length && `${warnings.length} 项警告`
    ]);
  },
  playing: "当前角色正在聊天，请先切换角色",
  playingInSelection: "所选包含正在聊天的角色，请先切换角色",
  deleting: (count2) => `正在删除 ${count2} 张角色卡……`,
  deleteDone({ deleted, failed, booksDeleted, warnings }) {
    const done = [`${deleted.length} 张角色卡`, booksDeleted && `${booksDeleted} 本世界书`].filter(Boolean).join("、");
    return join([`已删除 ${done}`, failed.length && `失败 ${failed.length} 张`, warnings.length && `${warnings.length} 项清理未完成`]);
  },
  selectBooksFirst: "请先选择世界书",
  booksDeleting: (count2) => `正在删除 ${count2} 本世界书……`,
  booksDeleted: ({ deleted, kept, failed }) => join([deleted.length ? `已删除 ${deleted.length} 本世界书` : "未删除世界书", kept.length && `${kept.length} 本已绑定，已保留`, failed.length && `失败 ${failed.length} 本`]),
  favoriteDone: (fav, done, failed) => join([`${fav ? "已收藏" : "已取消收藏"} ${done} 张角色卡`, failed && `失败 ${failed} 张`]),
  downloadStarted: "已开始下载",
  packDone: (packed, failed) => join([`已打包 ${packed} 张角色卡`, failed && `失败 ${failed} 张`]),
  selectCardsFirst: "请先选择角色卡",
  selectTagsFirst: "请先选择标签",
  tagNameRequired: "请输入标签名称",
  tagCreated: (name) => `已创建标签「${name}」`,
  tagSaved: (name) => `已保存标签「${name}」`,
  tagsDeleted: (count2) => `已删除 ${count2} 个标签`,
  tagOrderSaved: "已保存标签排序",
  tagAdded: (name) => `已添加标签「${name}」`,
  tagRemoved: (name) => `已移除标签「${name}」`,
  tagAddedTo: (name, count2) => `已为 ${count2} 张角色卡添加标签「${name}」`,
  tagRemovedFrom: (name, count2) => `已为 ${count2} 张角色卡移除标签「${name}」`,
  sourceInvalid: "请输入 http 或 https 网址",
  sourceSaved: "已保存来源链接",
  sourceCleared: "已清除来源链接",
  refreshed: "列表已刷新",
  logCopied: "已复制错误记录"
};

// src/ui/cards.js
function sortOptions() {
  return { search: ui.search, sortBy: get2("sortBy"), sortOrder: get2("sortOrder") };
}
function currentList() {
  const { view, tag } = isListView() ? ui : ui.lastList;
  let list = all();
  if (view === "favorites") list = list.filter((record2) => record2.fav);
  else if (view === "tags") list = list.filter((record2) => tag === null ? !idsOf(record2.fileName).length : has(record2.fileName, tag));
  return arrange(list, sortOptions());
}
function duplicateList() {
  const { sortBy, sortOrder } = sortOptions();
  return duplicateGroups().sort((a, b) => compare(a.cards[0], b.cards[0], sortBy, sortOrder));
}
async function play2(fileName, chat) {
  try {
    await play(fileName, chat);
    closeModal();
  } catch (e) {
    fail("打开聊天", e);
  }
}
function openDownloadMenu(anchor, onPick) {
  const menu = openPopover(anchor, "cm-sort-menu");
  if (!menu) return;
  menu.el.innerHTML = [["", "仅角色卡", "PNG 原文件"], ["1", "完整备份", "含世界书与聊天，可导入恢复"]].map(([whole, name, note]) => `<div class="cm-sort-item cm-menu-item" data-whole="${whole}"><span>${name}</span><small>${note}</small></div>`).join("");
  menu.el.onclick = (e) => {
    const item2 = e.target.closest(".cm-menu-item");
    if (!item2) return;
    menu.close();
    onPick(!!item2.dataset.whole);
  };
  menu.place();
}
async function deleteCards2(fileNames) {
  let plan;
  try {
    plan = await inspectDelete(fileNames);
  } catch (e) {
    fail("删除前检查", e);
    return false;
  }
  if (plan.playing) {
    warn2(fileNames.length > 1 ? T.playingInSelection : T.playing);
    return false;
  }
  const choice = await confirmDelete(fileNames.map(get), plan);
  if (!choice) return false;
  if (fileNames.length > 1) info(T.deleting(fileNames.length));
  let report;
  try {
    report = await deleteCards(fileNames, choice);
  } catch (e) {
    fail("删除", e);
    return false;
  }
  ui.selecting = false;
  ui.selected.clear();
  refresh();
  if (!report.deleted.length) fail("删除", new Error(report.failed[0]?.error));
  else (report.failed.length || report.warnings.length ? warn2 : ok)(T.deleteDone(report));
  return report.deleted.length > 0;
}

// src/ui/tag-popovers.js
function openPicker(anchor, { stateOf, onPick, onClose, swallowClick }) {
  const popover2 = openPopover(anchor, "cm-tag-popover", { onClose, swallowClick });
  if (!popover2) return;
  popover2.el.innerHTML = '<div class="cm-quick-create"><input type="text" placeholder="搜索或新建标签……" class="cm-input-sm"></div><div class="cm-tag-popover-list"></div>';
  const input = popover2.el.querySelector("input");
  const list = popover2.el.querySelector(".cm-tag-popover-list");
  const canCreate = () => {
    const name = input.value.trim().toLowerCase();
    return !!name && !byName2(name);
  };
  const pick = (tag) => {
    onPick(tag);
    render();
    draw();
  };
  const createAndPick = () => {
    const tag = create(input.value.trim());
    input.value = "";
    pick(tag);
  };
  const draw = () => {
    const name = input.value.trim();
    const filter = name.toLowerCase();
    const rows = sorted().filter((tag) => !filter || tag.name.toLowerCase().includes(filter));
    list.innerHTML = rows.map((tag) => {
      const { on, note } = stateOf(tag);
      const check = on ? `<span class="cm-tag-check">${icon("check")}</span>` : note ? `<span class="cm-tag-check cm-partial">${note}</span>` : "";
      return `<div class="cm-tag-selector-item${on ? " selected" : ""}" data-id="${esc(tag.id)}"><span class="cm-tag-color" style="background:${esc(tag.color || "#666")}"></span><span>${esc(tag.name)}</span>${check}</div>`;
    }).join("") + (canCreate() ? `<div class="cm-tag-selector-item cm-tag-create" data-create>${icon("add")}<span>新建「${esc(name)}」</span></div>` : "") || '<div style="padding:20px;color:var(--cm-text-sec);text-align:center">暂无标签，输入名称即可新建</div>';
  };
  input.oninput = draw;
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing && canCreate() && !list.querySelector("[data-id]")) createAndPick();
  };
  list.onclick = (e) => {
    const row = e.target.closest(".cm-tag-selector-item");
    if (!row) return;
    if ("create" in row.dataset) createAndPick();
    else if (byId(row.dataset.id)) pick(byId(row.dataset.id));
  };
  draw();
  popover2.place();
  input.focus();
}
function openTagPopover(anchor, fileName) {
  openPicker(anchor, {
    stateOf: (tag) => ({ on: has(fileName, tag.id) }),
    onPick(tag) {
      if (has(fileName, tag.id)) {
        unassign([fileName], tag.id);
        ok(T.tagRemoved(tag.name));
      } else {
        assign([fileName], tag.id);
        ok(T.tagAdded(tag.name));
      }
    }
  });
}
function openBatchTagPopover(anchor) {
  if (!ui.selected.size) {
    warn2(T.selectCardsFirst);
    return;
  }
  let changed = false;
  const files = () => [...ui.selected];
  openPicker(anchor, {
    stateOf(tag) {
      const count2 = files().filter((fileName) => has(fileName, tag.id)).length;
      return { on: count2 === files().length, note: count2 ? `${count2}/${files().length}` : "" };
    },
    onPick(tag) {
      changed = true;
      if (files().every((fileName) => has(fileName, tag.id))) ok(T.tagRemovedFrom(tag.name, unassign(files(), tag.id)));
      else ok(T.tagAddedTo(tag.name, assign(files(), tag.id)));
    },
    swallowClick: () => changed,
    onClose() {
      if (changed) exitSelectMode();
    }
  });
}

// src/ui/detail.js
var returnTo = null;
var swipeDir = null;
var updating = false;
var detailRequest = 0;
function showDetail(fileName, { from = null } = {}) {
  ui.detailFile = fileName;
  if (ui.view === "detail") {
    render();
  } else {
    returnTo = from;
    openPanel("detail");
  }
}
function buildFrame(body) {
  body.innerHTML = `
    <div class="cm-dt-wrap"${swipeDir ? ` data-swipe-dir="${swipeDir}"` : ""}>
      <aside class="cm-dt-left">
        <div class="cm-dt-portrait-wrap cm-detail-avatar-wrap"><img class="cm-dt-portrait cm-detail-avatar" decoding="async"></div>
        <div class="cm-char-tags"></div>
      </aside>
      <main class="cm-dt-main">
        <h2 class="cm-dt-name"></h2>
        <div class="cm-dt-player"><span class="cm-dt-pitem" title="导入时间">${icon("history")}<span id="cmDtImported"></span></span><a class="cm-dt-pitem cm-dt-source" id="cmDtSource" target="_blank" rel="noopener noreferrer" title="来源链接" style="display:none">${icon("link")}<span class="cm-dt-source-text"></span></a></div>
        <div class="cm-dt-cta">
          <button class="cm-dt-btn cm-dt-btn-primary" id="cmDtStart">新建</button>
          <button class="cm-dt-btn cm-dt-btn-ghost" id="cmDtContinue" style="display:none">继续</button>
        </div>
        <div class="cm-dt-section">
          <div class="cm-dt-section-title">聊天记录</div>
          <div id="cmDtChats"><div class="cm-dt-chats-loading">加载中……</div></div>
        </div>
        <div class="cm-dt-section cm-dt-fold" id="cmDtGreetFold" style="display:none">
          <div class="cm-dt-fold-header"><span class="cm-gr-title">开场白 <span class="cm-gr-count"></span></span><span class="cm-fold-caret">${icon("down")}</span></div>
          <div class="cm-dt-fold-content">
            <div class="cm-gr-switch"><span class="cm-gr-switch-label">切换</span><div class="cm-gr-tabs"></div></div>
            <div class="cm-gr-scroll"><div class="cm-gr-body"></div></div>
          </div>
        </div>
        <div class="cm-dt-section cm-dt-fold" id="cmDtInfoFold">
          <div class="cm-dt-fold-header"><span>详细信息</span><span class="cm-fold-caret">${icon("down")}</span></div>
          <div class="cm-dt-fold-content">
            <dl class="cm-dt-meta"></dl>
          </div>
        </div>
      </main>
    </div>`;
  swipeDir = null;
  body.scrollTop = 0;
  for (const fold of body.querySelectorAll(".cm-dt-fold")) {
    fold.querySelector(".cm-dt-fold-header").onclick = () => fold.classList.toggle("cm-open");
  }
  body.querySelector("#cmDtChats").onclick = (e) => {
    const row = e.target.closest(".cm-dt-chat-item");
    if (!row) return;
    const wasSelected = row.classList.contains("cm-dt-selected");
    for (const other of body.querySelectorAll(".cm-dt-chat-item")) other.classList.remove("cm-dt-selected");
    if (!wasSelected) row.classList.add("cm-dt-selected");
  };
  const launch = (chatOf) => {
    const fileName = ui.detailFile;
    const chat = chatOf();
    back();
    play2(fileName, chat);
  };
  body.querySelector("#cmDtStart").onclick = () => launch(() => NEW_CHAT);
  body.querySelector("#cmDtContinue").onclick = () => launch(() => body.querySelector(".cm-dt-chat-item.cm-dt-selected")?.dataset.chat);
}
function formatDate(time) {
  if (!time) return "未知";
  const d = new Date(time);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function formatSize(bytes) {
  if (!bytes) return "";
  const unit = Math.min(2, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** unit).toFixed(1)}${["B", "KB", "MB"][unit]}`;
}
function metaRows(rows) {
  return rows.filter(([, text]) => text).map(([name, text]) => `<div><dt>${name}</dt><dd>${esc(text)}</dd></div>`).join("");
}
function fillGreetings(body, greetings) {
  const fold = body.querySelector("#cmDtGreetFold");
  fold.style.display = greetings.length ? "" : "none";
  if (!greetings.length) return;
  fold.querySelector(".cm-gr-count").textContent = `${greetings.length} 条`;
  fold.querySelector(".cm-gr-switch").style.display = greetings.length > 1 ? "" : "none";
  const tabs = fold.querySelector(".cm-gr-tabs");
  const show = (index) => {
    fold.querySelector(".cm-gr-body").textContent = greetings[index];
    for (const tab of tabs.children) tab.classList.toggle("cm-gr-on", Number(tab.dataset.gr) === index);
  };
  const shown = Math.min(greetings.length - 1, Number(tabs.querySelector(".cm-gr-on")?.dataset.gr) || 0);
  tabs.innerHTML = greetings.map((_, index) => `<button data-gr="${index}">${index + 1}</button>`).join("");
  tabs.onclick = (e) => {
    if (e.target.dataset.gr) show(Number(e.target.dataset.gr));
  };
  show(shown);
}
function fillChats(body, chats) {
  const list = body.querySelector("#cmDtChats");
  const selected = list.querySelector(".cm-dt-selected")?.dataset.chat;
  body.querySelector("#cmDtContinue").style.display = chats && !chats.length ? "none" : "";
  if (!chats) {
    list.innerHTML = '<div class="cm-dt-chat-empty">聊天记录读取失败</div>';
  } else if (!chats.length) {
    list.innerHTML = '<div class="cm-dt-chat-empty">暂无聊天记录</div>';
  } else {
    const rows = chats.map((chat) => {
      const last = chat.lastMessage.replace(/\s+/g, " ").trim();
      const preview = last.length > 48 ? `${last.slice(0, 48)}……` : last;
      return `<div class="cm-dt-chat-item${chat.id === selected ? " cm-dt-selected" : ""}" data-chat="${esc(chat.id)}">
        <div class="cm-dt-chat-name">${esc(chat.id)}</div>
        <div class="cm-dt-chat-meta">${chat.messages} 条，“${esc(preview)}”</div>
      </div>`;
    });
    list.innerHTML = `<div class="cm-dt-chats">${rows.join("")}</div>`;
  }
}
function renderDetail(body) {
  const record2 = get(ui.detailFile);
  if (!record2) {
    body.replaceChildren();
    body.dataset.cmFile = body.dataset.cmLoaded = "";
    return;
  }
  const fileName = record2.fileName;
  if (body.dataset.cmFile !== fileName) {
    body.dataset.cmFile = fileName;
    buildFrame(body);
  }
  body.querySelector(".cm-dt-portrait").src = record2.avatarUrl;
  body.querySelector(".cm-dt-name").textContent = record2.name;
  body.querySelector("#cmDtImported").textContent = `${formatDate(record2.createdAt)} 导入`;
  body.querySelector(".cm-char-tags").innerHTML = tagChipsHtml(fileName, "cm-char-tag") || '<span class="cm-dt-no-tag">暂无标签</span>';
  const source = of(fileName);
  const sourceLink = body.querySelector("#cmDtSource");
  sourceLink.style.display = source ? "" : "none";
  if (source) sourceLink.href = source;
  else sourceLink.removeAttribute("href");
  sourceLink.querySelector(".cm-dt-source-text").textContent = source.replace(/^https?:\/\//i, "");
  const loaded = `${fileName}|${dataGeneration()}`;
  if (body.dataset.cmLoaded === loaded) return;
  body.dataset.cmLoaded = loaded;
  const request = ++detailRequest;
  const stillShown = () => request === detailRequest && ui.view === "detail" && body.dataset.cmFile === fileName;
  Promise.all([loadDetail(fileName), fileSizeOf(fileName).catch(() => null)]).then(([detail, size]) => {
    if (!stillShown()) return;
    body.querySelector(".cm-dt-meta").innerHTML = metaRows([
      ["作者", detail.creator],
      ["版本", record2.versionLabel],
      ["世界书", detail.book],
      ["Token 数", `约 ${detail.tokens.toLocaleString("en-US")} tok`],
      ["文件大小", formatSize(size)],
      ["文件名", fileName],
      ["角色描述", detail.description.trim()]
    ]);
    fillGreetings(body, detail.greetings);
  }).catch((e) => {
    warn(`读取角色卡「${fileName}」详情失败`, e);
    if (stillShown()) body.querySelector(".cm-dt-meta").textContent = "角色卡数据读取失败";
  });
  loadChats(fileName).catch((e) => {
    warn(`读取角色卡「${fileName}」聊天列表失败`, e);
    return null;
  }).then((chats) => {
    if (stillShown()) fillChats(body, chats);
  });
}
function openSourceEditor(anchor, fileName) {
  const popover2 = openPopover(anchor, "cm-tag-popover cm-tag-editor");
  if (!popover2) return;
  popover2.el.innerHTML = `
    <input type="text" class="cm-input" placeholder="来源链接" value="${esc(of(fileName))}" spellcheck="false">
    <div class="cm-tag-editor-actions">
      <button class="cm-header-btn cm-header-btn-text">取消</button>
      <button class="cm-header-btn cm-header-btn-text cm-header-btn-primary">保存</button>
    </div>`;
  const input = popover2.el.querySelector("input");
  const save2 = () => {
    const text = input.value.trim();
    if (text && !cleanUrl(text)) {
      warn2(T.sourceInvalid);
      input.focus();
      return;
    }
    const had = !!of(fileName);
    set2(fileName, text);
    if (text) ok(T.sourceSaved);
    else if (had) ok(T.sourceCleared);
    popover2.close();
    render();
  };
  const [cancel, confirm] = popover2.el.querySelectorAll("button");
  cancel.onclick = popover2.close;
  confirm.onclick = save2;
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) save2();
  };
  popover2.place();
  input.focus();
  input.select();
}
async function runUpdate(record2, file) {
  const progress = openUpdateProgress(record2.name);
  updating = true;
  render();
  try {
    const result = await updateCard(record2.fileName, file, { onProgress: progress.onProgress });
    if (result.merged && ui.detailFile === record2.fileName) ui.detailFile = result.fileName;
    if (result.merged) progress.done(result.warnings);
    else progress.fail(`新版已导入，旧版合并失败：${result.error}。旧版已保留`);
  } catch (e) {
    error(`更新角色卡「${record2.fileName}」失败`, e);
    progress.fail(e.message);
  } finally {
    updating = false;
    afterCardChange();
  }
}
function afterCardChange() {
  sync();
  if (ui.view === "detail" && !get(ui.detailFile)) back();
  refresh();
}
function bindBar(bar) {
  const record2 = get(ui.detailFile);
  if (!record2) return;
  const fileName = record2.fileName;
  const guard = (button2, task) => {
    button2.onclick = async () => {
      button2.disabled = true;
      try {
        await task();
      } finally {
        button2.disabled = false;
      }
    };
  };
  guard(bar.querySelector("#cmDetailFav"), async () => {
    const result = await setFavorite2([fileName], !record2.fav);
    if (result.failed.length) fail("收藏", new Error("酒馆未能保存更改"));
    refresh();
  });
  const tagButton = bar.querySelector("#cmDetailTag");
  tagButton.onclick = () => openTagPopover(tagButton, fileName);
  const sourceButton = bar.querySelector("#cmDetailSource");
  sourceButton.onclick = () => openSourceEditor(sourceButton, fileName);
  bar.querySelector("#cmDetailUpdate").onclick = () => {
    const input = doc.createElement("input");
    input.type = "file";
    input.accept = ".png";
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      const check = await inspectUpdate(fileName, file);
      if (check && (!check.sameName || check.older) && !await confirmUpdate(check)) return;
      runUpdate(record2, file);
    };
    input.click();
  };
  const downloadButton = bar.querySelector("#cmDetailDownload");
  downloadButton.onclick = () => openDownloadMenu(downloadButton, async (whole) => {
    downloadButton.disabled = true;
    try {
      await exportCards([fileName], { whole });
      ok(T.downloadStarted);
    } catch (e) {
      fail("下载", e);
    } finally {
      downloadButton.disabled = false;
    }
  });
  guard(bar.querySelector("#cmDetailDelete"), async () => {
    if (await deleteCards2([fileName])) afterCardChange();
  });
}
defineView("detail", {
  bodyId: "cmDetailBody",
  render: renderDetail,
  leave() {
    detailRequest++;
    navToken++;
    const body = doc.getElementById("cmDetailBody");
    body.dataset.cmFile = body.dataset.cmLoaded = "";
  },
  parent: () => returnTo,
  bar() {
    const record2 = get(ui.detailFile);
    const busy = updating ? " disabled" : "";
    return {
      title: esc(record2?.name || ""),
      actions: `
        <button class="cm-header-btn cm-header-btn-text${record2?.fav ? " cm-fav-on" : ""}" id="cmDetailFav">${iconText("star", "收藏")}</button>
        <button class="cm-header-btn cm-header-btn-text" id="cmDetailTag" title="管理标签">${iconText("tag", "标签")}</button>
        <button class="cm-header-btn cm-header-btn-text" id="cmDetailSource" title="编辑来源链接">${iconText("link", "来源")}</button>
        <button class="cm-header-btn cm-header-btn-text" id="cmDetailUpdate" title="替换为本地新版，保留聊天、标签、收藏与来源"${busy}>${iconText("refresh", "更新")}</button>
        <button class="cm-header-btn cm-header-btn-text" id="cmDetailDownload">${iconText("download", "下载")}</button>
        <div class="cm-toolbar-divider"></div>
        <button class="cm-header-btn cm-header-btn-text cm-batch-del" id="cmDetailDelete"${busy}>${iconText("del", "删除")}</button>`,
      bind: bindBar
    };
  }
});
function preload(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = resolve;
    img.src = src;
    setTimeout(resolve, 800);
  });
}
var navToken = 0;
async function navigate(offset) {
  const list = returnTo === "duplicates" ? duplicateList().flatMap((group) => group.cards) : currentList();
  const index = list.findIndex((record2) => record2.fileName === ui.detailFile);
  if (index === -1) return;
  const next = list[(index + offset + list.length) % list.length];
  const token = ++navToken;
  await preload(next.avatarUrl);
  if (token !== navToken || ui.view !== "detail" || !isOpen()) return;
  swipeDir = offset > 0 ? "next" : "prev";
  showDetail(next.fileName);
}
function initDetail(modal) {
  listen(doc, "keydown", (e) => {
    if (!isOpen() || ui.view !== "detail" || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable) return;
    const dir = ["q", "Q", "ArrowLeft"].includes(e.key) ? -1 : ["e", "E", "ArrowRight"].includes(e.key) ? 1 : 0;
    if (!dir) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!hasOverlay()) navigate(dir);
  }, true);
  const body = modal.querySelector("#cmDetailBody");
  let start2 = null;
  const blocked = (target) => !!target.closest?.("button, input, textarea, select, .cm-char-tags, .cm-dt-chats, .cm-dt-portrait-wrap");
  body.addEventListener("touchstart", (e) => {
    const touch = e.touches.length === 1 ? e.changedTouches[0] : null;
    start2 = touch && !blocked(e.target) ? { x: touch.screenX, y: touch.screenY } : null;
  }, { passive: true });
  body.addEventListener("touchmove", (e) => {
    if (e.touches.length > 1) start2 = null;
  }, { passive: true });
  body.addEventListener("touchend", (e) => {
    const touch = e.changedTouches[0];
    if (!start2 || !touch) return;
    const dx = touch.screenX - start2.x;
    const dy = touch.screenY - start2.y;
    start2 = null;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.25) navigate(dx < 0 ? 1 : -1);
  }, { passive: true });
}

// src/ui/worldbook-page.js
var overview = null;
var count = null;
var loading = false;
var loadSeq = 0;
var open = { unbound: true, bound: false };
var mode = { selecting: false, selected: /* @__PURE__ */ new Set(), busy: false };
function resetMode() {
  mode.selecting = false;
  mode.selected.clear();
}
function bookCount() {
  return count;
}
async function load() {
  const seq = ++loadSeq;
  const active = ui.view === "worldbook";
  loading = active;
  try {
    const result = await loadOverview(active);
    if (seq !== loadSeq) return;
    count = result.books.length;
    overview = active ? result : null;
    render();
  } finally {
    if (seq === loadSeq) loading = false;
  }
}
async function reloadBooks() {
  if (!isOpen()) return;
  try {
    await load();
  } catch (e) {
    if (!overview && ui.view === "worldbook") setHtml(byId2("cmWorldbookBody"), emptyHint("世界书读取失败，请刷新"));
    fail("读取世界书列表", e);
  }
}
onRefresh(reloadBooks);
function groups() {
  const owners = /* @__PURE__ */ new Map();
  for (const [fileName, book] of overview?.bindings || []) {
    if (!book) continue;
    if (!owners.has(book)) owners.set(book, []);
    owners.get(book).push(get(fileName) || { name: fileName });
  }
  for (const [book, labels] of overview?.references || []) {
    if (!owners.has(book)) owners.set(book, []);
    for (const name of labels) owners.get(book).push({ name });
  }
  const names = (overview ? overview.books : []).filter((name) => matchesSearch(name, ui.bookSearch)).sort((a, b) => a.localeCompare(b, "zh-CN"));
  return { owners, unbound: names.filter((name) => !owners.has(name)), bound: names.filter((name) => owners.has(name)) };
}
function section(key, title, rows, emptyText) {
  const shown = open[key] || !!ui.bookSearch || mode.selecting && key === "unbound";
  return `
    <div class="cm-wb-fold${shown ? " cm-open" : ""}" data-wb-fold="${key}"><span class="cm-wb-fold-title">${title}</span><span class="cm-wb-fold-count">${rows.length}</span><span class="cm-fold-caret">${icon("down")}</span></div>
    <div class="cm-wb-sec${shown ? " cm-open" : ""}">${rows.join("") || `<div class="cm-wb-empty">${ui.bookSearch ? "未找到匹配结果" : emptyText}</div>`}</div>`;
}
function renderPage(body) {
  if (!overview) {
    if (!loading) reloadBooks();
    setHtml(body, emptyHint("正在加载世界书……"));
    return;
  }
  const { owners, unbound, bound } = groups();
  for (const name of [...mode.selected]) if (!unbound.includes(name)) mode.selected.delete(name);
  const nameHtml = (name) => `<span class="cm-wb-name">${esc(name)}</span>`;
  const ownerHtml = (name) => `<span class="cm-wb-owner">${owners.get(name).map((record2) => record2.fileName ? `<span class="cm-wb-card-link" data-wb-card="${esc(record2.fileName)}" title="查看「${esc(record2.name)}」详情">${esc(record2.name)}</span>` : `<span class="cm-wb-card-link cm-wb-ref">${esc(record2.name)}</span>`).join("")}</span>`;
  const openRow = (name, tail) => `<div class="cm-wb-row cm-wb-clickable" data-wb-open="${esc(name)}" title="在酒馆编辑器中打开">${nameHtml(name)}${tail}</div>`;
  const unboundRows = unbound.map(
    (name) => mode.selecting ? `<div class="cm-wb-row cm-wb-clickable${mode.selected.has(name) ? " cm-wb-picked" : ""}" data-wb-pick="${esc(name)}"><span class="cm-wb-check">${icon("check")}</span>${nameHtml(name)}</div>` : openRow(name, `<label class="cm-switch" title="全局启用"><input type="checkbox" data-wb-book="${esc(name)}"${overview.globals.has(name) ? " checked" : ""}><span class="cm-slider"></span></label>`)
  );
  const boundRows = bound.map((name) => mode.selecting ? `<div class="cm-wb-row cm-wb-locked" title="已关联的世界书不可批量删除">${nameHtml(name)}${ownerHtml(name)}</div>` : openRow(name, ownerHtml(name)));
  setHtml(body, `<div class="cm-wb-wrap">${section("unbound", "未绑定", unboundRows, "暂无未绑定世界书")}${section("bound", "已绑定", boundRows, "暂无已绑定世界书")}</div>`);
  body.onclick = (e) => {
    const fold = e.target.closest("[data-wb-fold]");
    if (fold) {
      open[fold.dataset.wbFold] = !open[fold.dataset.wbFold];
      render();
      return;
    }
    if (mode.selecting) {
      const pick = e.target.closest("[data-wb-pick]");
      if (!pick || mode.busy) return;
      if (!mode.selected.delete(pick.dataset.wbPick)) mode.selected.add(pick.dataset.wbPick);
      render();
      return;
    }
    const link = e.target.closest("[data-wb-card]");
    const bookRow = e.target.closest("[data-wb-open]");
    if (link) {
      showDetail(link.dataset.wbCard, { from: "worldbook" });
    } else if (bookRow && !e.target.closest(".cm-switch")) {
      try {
        openEditor(bookRow.dataset.wbOpen);
        closeModal();
      } catch (err) {
        fail("打开世界书", err);
      }
    }
  };
  body.onchange = async (e) => {
    const input = e.target.closest("input[data-wb-book]");
    if (!input) return;
    const name = input.dataset.wbBook;
    const enabled = input.checked;
    input.disabled = true;
    try {
      await setGlobal(name, enabled);
      if (enabled) overview.globals.add(name);
      else overview.globals.delete(name);
    } catch (err) {
      fail(enabled ? "启用世界书" : "停用世界书", err);
    }
    body._cmHtml = null;
    render();
  };
}
async function deleteSelected() {
  const names = [...mode.selected];
  mode.busy = true;
  if (names.length > 1) info(T.booksDeleting(names.length));
  try {
    const report = await deleteBooks(names);
    (report.failed.length || report.kept.length || !report.deleted.length ? warn2 : ok)(T.booksDeleted(report));
  } catch (e) {
    fail("删除世界书", e);
  } finally {
    mode.busy = false;
    resetMode();
    render();
    reloadBooks();
  }
}
function selectBar() {
  const { unbound } = groups();
  const allSelected = unbound.length > 0 && unbound.every((name) => mode.selected.has(name));
  return {
    html: `
      <div class="cm-batch-group">
        <span class="cm-batch-count">已选 <strong>${mode.selected.size}</strong></span>
        <button class="cm-header-btn cm-header-btn-text" id="cmWbSelectAll">${allSelected ? "取消全选" : "全选"}</button>
      </div>
      <div class="cm-batch-group">
        <button class="cm-header-btn cm-header-btn-text cm-batch-del" id="cmWbDelete" title="删除所选世界书，再次点击确认">${iconText("del", "删除")}</button>
        <div class="cm-toolbar-divider"></div>
        <button class="cm-header-btn cm-header-btn-text" id="cmWbDone">完成</button>
      </div>`,
    bind(bar) {
      bar.querySelector("#cmWbSelectAll").onclick = () => {
        if (mode.busy) return;
        if (allSelected) mode.selected.clear();
        else for (const name of unbound) mode.selected.add(name);
        render();
      };
      bar.querySelector("#cmWbDelete").onclick = (e) => {
        if (mode.busy) return;
        if (!mode.selected.size) {
          warn2(T.selectBooksFirst);
          return;
        }
        armConfirm(e.currentTarget, deleteSelected);
      };
      bar.querySelector("#cmWbDone").onclick = () => {
        if (mode.busy) return;
        resetMode();
        render();
      };
    }
  };
}
defineView("worldbook", {
  bodyId: "cmWorldbookBody",
  render: renderPage,
  bar: () => mode.selecting ? selectBar() : null,
  select() {
    mode.selecting = true;
  },
  reload: load,
  searchChanged: resetMode,
  leave: resetMode,
  escape() {
    if (!mode.selecting || mode.busy) return mode.busy;
    resetMode();
    render();
    return true;
  }
});

// src/ui/sidebar.js
function item({ tag, name, count: count2, active, iconHtml, color, id, extraClass = "" }) {
  const mark = iconHtml ? `<span class="cm-tag-icon">${iconHtml}</span>` : `<span class="cm-tag-color" style="background:${esc(color || "#666")}"></span>`;
  return `<div class="cm-tag-item${extraClass}${active ? " active" : ""}"${tag ? ` data-tag="${esc(tag)}"` : ""}${id ? ` id="${id}"` : ""} title="${esc(name)}">${mark}<span class="cm-tag-name">${esc(name)}</span><span class="cm-tag-count">${count2}</span></div>`;
}
function renderSidebar() {
  const sidebar = byId2("cmTagSidebar");
  const onTop = !ui.wide;
  byId2(MODAL_ID).querySelector(".cm-main").classList.toggle("cm-layout-top", onTop);
  const hidden = ui.view === "manual" || ui.view === "settings" || ui.view === "tagManager" && onTop;
  sidebar.classList.toggle("cm-sidebar-hidden", hidden);
  if (hidden) return;
  const records2 = all();
  const { perTag, untagged } = countCards(records2.map((record2) => record2.fileName));
  const books = bookCount();
  const sortedTags = sorted();
  let html = '<div class="cm-tag-list">';
  html += item({ tag: "all", name: "全部", count: records2.length, active: ui.view === "all", iconHtml: icon("grid") });
  html += item({ tag: "fav", name: "收藏夹", count: records2.filter((record2) => record2.fav).length, active: ui.view === "favorites", iconHtml: icon("star") });
  html += item({ name: "世界书", count: books ?? "", active: ui.view === "worldbook", iconHtml: icon("bookSolid"), id: "cmWorldbookEntry", extraClass: " cm-tag-manage" });
  html += item({ name: "标签库", count: sortedTags.length, active: ui.view === "tagManager", iconHtml: icon("tag"), id: "cmTagManageEntry", extraClass: " cm-tag-manage" });
  if (untagged || sortedTags.length) {
    html += onTop ? '<div class="cm-tag-divider"></div>' : '<div style="height:1px;background:var(--cm-border);margin:5px 10px"></div>';
  }
  if (untagged) {
    html += item({ tag: "untagged", name: "未分类", count: untagged, active: ui.view === "tags" && ui.tag === null, color: "#ffffff" });
  }
  for (const tag of sortedTags) {
    html += item({ tag: tag.id, name: tag.name, count: perTag.get(tag.id) || 0, active: ui.view === "tags" && ui.tag === tag.id, color: tag.color });
  }
  html += "</div>";
  const oldScroll = sidebar.querySelector(".cm-sidebar-scroll");
  const scrollLeft = oldScroll ? oldScroll.scrollLeft : 0;
  const scrollTop = oldScroll ? oldScroll.scrollTop : 0;
  if (onTop) {
    sidebar.innerHTML = `<div class="cm-sidebar-scroll">${html}</div>`;
    sidebar.style.width = "";
  } else {
    sidebar.innerHTML = `<div class="cm-sidebar-scroll">${html}<div style="height:20px"></div></div><div class="cm-sidebar-resize-handle" title="拖动调整宽度"></div>`;
    applySidebarWidth(sidebar, sidebarWidth());
  }
  const scroll = sidebar.querySelector(".cm-sidebar-scroll");
  scroll.scrollLeft = scrollLeft;
  scroll.scrollTop = scrollTop;
  if (onTop) {
    scroll.addEventListener("wheel", (e) => {
      if (!e.deltaY) return;
      e.preventDefault();
      scroll.scrollLeft += e.deltaY;
    }, { passive: false });
  }
}
function initSidebar(sidebar) {
  sidebar.addEventListener("click", (e) => {
    if (e.target.closest("#cmTagManageEntry")) {
      openPanel("tagManager");
      return;
    }
    if (e.target.closest("#cmWorldbookEntry")) {
      openPanel("worldbook");
      return;
    }
    const entry = e.target.closest(".cm-tag-item[data-tag]");
    if (!entry) return;
    const tag = entry.dataset.tag;
    if (tag === "all") showList("all");
    else if (tag === "fav") showList("favorites");
    else showList("tags", tag === "untagged" ? null : tag);
  });
}

// src/ui/list.js
function hasUntagged() {
  return all().some((record2) => !idsOf(record2.fileName).length);
}
function renderList(body) {
  if (ui.view === "tags" && (ui.tag !== null ? !byId(ui.tag) : !ui.selecting && !hasUntagged())) {
    ui.view = "all";
    ui.tag = null;
  }
  const list = currentList();
  if (list.length) {
    mountGrid(body, list, { cols: ui.cardsPerRow, scrollKey: listKey() });
  } else {
    unmountGrid(body);
    const hint = ui.search ? "未找到匹配结果" : ui.view === "favorites" ? "暂无收藏<br><small>可在详情页添加收藏</small>" : ui.view === "all" ? iconText("folder", "暂无角色卡，点击右上角导入") : "暂无角色卡";
    body.innerHTML = emptyHint(hint);
  }
  if (ui.selecting) {
    byId2("cmSelectedCount").textContent = ui.selected.size;
    byId2("cmSelectAll").textContent = list.length && list.every((record2) => ui.selected.has(record2.fileName)) ? "取消全选" : "全选";
  }
}
defineView("list", { bodyId: "cmBody", render: renderList });
function selectedFiles() {
  return [...ui.selected].filter((fileName) => get(fileName));
}
async function runBusy(button2, task) {
  if (button2.disabled) return;
  button2.disabled = true;
  const label = button2.innerHTML;
  try {
    await task();
  } finally {
    button2.innerHTML = label;
    button2.disabled = false;
  }
}
async function batchFavorite() {
  const files = selectedFiles();
  if (!files.length) return warn2(T.selectCardsFirst);
  const allFav = files.every((fileName) => get(fileName).fav);
  const targets = allFav ? files : files.filter((fileName) => !get(fileName).fav);
  const result = await setFavorite2(targets, !allFav);
  ui.selecting = false;
  ui.selected.clear();
  refresh();
  (result.failed.length ? warn2 : ok)(T.favoriteDone(!allFav, result.done, result.failed.length));
}
async function batchDownload(button2, whole) {
  const files = selectedFiles();
  try {
    const result = await exportCards(files, {
      whole,
      onProgress: (done, total) => button2.innerHTML = iconText("box", `${done}/${total}`)
    });
    if (result.failed.length) warn2(T.packDone(result.packed, result.failed.length));
    else {
      ok(files.length > 1 ? T.packDone(result.packed, 0) : T.downloadStarted);
      exitSelectMode();
    }
  } catch (e) {
    fail("下载", e);
  }
}
async function batchDelete() {
  const files = selectedFiles();
  if (!files.length) return warn2(T.selectCardsFirst);
  await deleteCards2(files);
}
function toggleSelected(fileName) {
  if (!ui.selected.delete(fileName)) ui.selected.add(fileName);
  render();
}
function initList(modal) {
  const body = modal.querySelector("#cmBody");
  body.addEventListener("click", (e) => {
    const card = e.target.closest(".cm-card");
    if (!card) return;
    const fileName = card.dataset.file;
    if (e.target.closest(".cm-play")) {
      play2(fileName);
    } else if (ui.selecting || e.ctrlKey || e.metaKey) {
      ui.selecting = true;
      toggleSelected(fileName);
    } else {
      showDetail(fileName);
    }
  });
  body.addEventListener("contextmenu", (e) => {
    if (e.target.closest(".cm-card")) e.preventDefault();
  });
  modal.querySelector("#cmSelectAll").onclick = () => {
    const list = currentList();
    const allSelected = list.length && list.every((record2) => ui.selected.has(record2.fileName));
    for (const record2 of list) allSelected ? ui.selected.delete(record2.fileName) : ui.selected.add(record2.fileName);
    render();
  };
  modal.querySelector("#cmClearSel").onclick = exitSelectMode;
  modal.querySelector("#cmBatchTag").onclick = (e) => openBatchTagPopover(e.currentTarget);
  modal.querySelector("#cmBatchFav").onclick = (e) => runBusy(e.currentTarget, batchFavorite);
  modal.querySelector("#cmDelSel").onclick = (e) => runBusy(e.currentTarget, batchDelete);
  modal.querySelector("#cmBackupSel").onclick = (e) => {
    const button2 = e.currentTarget;
    if (!selectedFiles().length) warn2(T.selectCardsFirst);
    else openDownloadMenu(button2, (whole) => runBusy(button2, () => batchDownload(button2, whole)));
  };
}

// src/ui/settings.js
function settingRow(label, desc, control) {
  return `
    <div class="cm-setting-row">
      <div class="cm-setting-info">
        <div class="cm-setting-label">${label}</div>
        <div class="cm-setting-desc">${desc}</div>
      </div>
      <div class="cm-setting-control">${control}</div>
    </div>`;
}
function toggle(pref) {
  return `<label class="cm-switch"><input type="checkbox" data-pref="${pref}" ${get2(pref) ? "checked" : ""}><span class="cm-slider"></span></label>`;
}
function button(action, text) {
  return `<button class="cm-header-btn cm-header-btn-text" data-action="${action}">${text}</button>`;
}
function applyHideCovers() {
  doc.body.classList.toggle("cm-sfw-mode", get2("hideCovers"));
}
var BUILDS = ["created", "rebuilt", "split"];
function onboardHasWork(results) {
  return results.some((result) => BUILDS.includes(result.action) || result.regex);
}
function summarizeOnboard(results, planned = false) {
  const of2 = (action) => results.filter((result) => result.action === action);
  const built = BUILDS.flatMap(of2);
  const will = planned ? "将" : "已";
  const lines = [
    `共 ${results.length} 张角色卡，${of2("kept").length} 张正常，${of2("none").length} 张无世界书。`,
    onboardHasWork(results) ? `${will}新建专属世界书 ${of2("created").length} 张，重建绑定 ${of2("rebuilt").length} 张，拆分副本 ${of2("split").length} 张，补全正则授权 ${results.filter((result) => result.regex).length} 张。` : "无需补全。"
  ];
  if (built.length) lines.push(`${planned ? "待新建" : "已新建"}专属世界书：
${built.map((result) => `${result.fileName}：${result.book}`).join("\n")}`);
  if (of2("shared").length) lines.push(`共用世界书且无内嵌书，请手动处理：
${of2("shared").map((result) => `${result.fileName}，${result.book}`).join("\n")}`);
  if (of2("dangling").length) lines.push(`绑定世界书已丢失且无内嵌书，请手动处理：
${of2("dangling").map((result) => `${result.fileName}，${result.book}`).join("\n")}`);
  if (of2("failed").length) lines.push(`处理失败：
${of2("failed").map((result) => `${result.fileName}：${result.error}`).join("\n")}`);
  return lines.join("\n\n");
}
function renderSettings(body) {
  const cols = ui.cardsPerRow;
  setHtml(body, `
    <div class="cm-settings-wrapper" style="max-width:800px;margin:0 auto;padding:4px;">
      <div class="cm-settings-group-title">通用设置</div>
      ${settingRow("卡片布局", "每行显示的角色卡数量", `<div class="cm-stepper"><button class="cm-stepper-btn" data-cols="${cols - 1}"${cols <= 1 ? " disabled" : ""}>${icon("minus")}</button><span class="cm-stepper-val">${cols}</span><button class="cm-stepper-btn" data-cols="${cols + 1}"${cols >= 10 ? " disabled" : ""}>${icon("add")}</button></div>`)}
      ${settingRow("隐藏标签角标", "隐藏封面上的标签", toggle("hideCoverTags"))}
      ${settingRow("隐藏卡片封面", "隐藏封面与详情页头像", toggle("hideCovers"))}
      <div class="cm-settings-group-title">工具与帮助</div>
      ${settingRow("同名角色卡", "按卡名分组查看重复版本", button("duplicates", "查看"))}
      ${settingRow("一键补全配置", "补全世界书绑定与正则授权", button("onboard", "补全"))}
      ${settingRow("操作说明", "快捷键与各项功能的用法", button("manual", "查看"))}
      ${settingRow("错误记录", "本次会话的错误与警告", button("debuglog", "查看"))}
    </div>
    <div style="height:60px"></div>`);
  body.onchange = (e) => {
    const pref = e.target.dataset.pref;
    if (!pref) return;
    set(pref, e.target.checked);
    applyHideCovers();
  };
  body.onclick = (e) => {
    const stepper = e.target.closest("[data-cols]");
    const action = e.target.closest("[data-action]")?.dataset.action;
    if (stepper) {
      ui.cardsPerRow = Number(stepper.dataset.cols);
      set("cardsPerRow", ui.cardsPerRow);
      render();
    } else if (action === "duplicates" || action === "manual" || action === "debuglog") {
      openPanel(action);
    } else if (action === "onboard") {
      confirmAndRun({
        title: "一键补全配置",
        message: "检查全部角色卡并列出待执行的更改，确认后再执行。缺失或共用的世界书将拆分专属副本，含正则的卡将自动授权。",
        confirmText: "开始检查",
        async run({ setProgress }) {
          const plan = await onboardAll({ dryRun: true, onProgress: setProgress });
          const text = summarizeOnboard(plan, true);
          if (!onboardHasWork(plan)) return text;
          return {
            text,
            next: {
              confirmText: "确认执行",
              async run({ setProgress: setProgress2 }) {
                try {
                  return summarizeOnboard(await onboardAll({ onProgress: setProgress2 }));
                } finally {
                  refresh();
                }
              }
            }
          };
        }
      });
    }
  };
}
defineView("settings", {
  bodyId: "cmSettingsBody",
  render: renderSettings,
  bar: () => ({ title: iconText("settings", "全局设置") })
});
function renderDuplicates(body) {
  const scrollTop = body.scrollTop;
  const groups2 = duplicateList();
  if (!groups2.length) {
    body.innerHTML = emptyHint(iconText("copy", "暂无同名角色卡"));
    return;
  }
  body.replaceChildren();
  for (const group of groups2) {
    const section2 = doc.createElement("div");
    section2.className = "cm-group";
    section2.innerHTML = `<div class="cm-group-header"><span>${iconText("copy", esc(group.name))}</span><span>${group.cards.length} 个版本</span></div>`;
    const grid = doc.createElement("div");
    grid.className = "cm-grid";
    grid.style.setProperty("--cm-cols", ui.cardsPerRow);
    grid.append(...group.cards.map(createCard));
    section2.appendChild(grid);
    body.appendChild(section2);
  }
  body.insertAdjacentHTML("beforeend", '<div style="height:60px"></div>');
  body.scrollTop = scrollTop;
  body.onclick = (e) => {
    const card = e.target.closest(".cm-card");
    if (!card) return;
    const fileName = card.dataset.file;
    if (e.target.closest(".cm-play")) play2(fileName);
    else showDetail(fileName, { from: "duplicates" });
  };
  body.oncontextmenu = (e) => {
    if (e.target.closest(".cm-card")) e.preventDefault();
  };
}
defineView("duplicates", {
  bodyId: "cmDuplicatesBody",
  render: renderDuplicates,
  parent: () => "settings",
  bar: () => ({ title: iconText("copy", "同名角色卡") })
});
var CTRL = /Mac/.test(win.navigator.platform) ? "Cmd" : "Ctrl";
var SHORTCUTS = [
  [[CTRL, "点击"], "选中多张角色卡"],
  [[CTRL, "V"], "粘贴直链导入"],
  [["Q", "E"], "在详情页切换角色卡，左右方向键同样可用"],
  [["Esc"], "退出多选，或返回上一级"]
];
var MANUAL = [
  ["导入", [
    ["文件", "点击导入或将文件拖入窗口，支持 PNG 角色卡、JSON 与 ZIP。"],
    ["直链", "复制受支持站点的角色卡直链，在管理器内粘贴。"],
    ["自动配置", "世界书自动绑定，正则自动授权，卡内脚本在首次打开时由酒馆助手确认。"],
    ["同名角色卡", "导入时逐张选择替换旧版或同时保留，也可在设置中分组查看。"]
  ]],
  ["浏览", [
    ["聊天", "新建开启新聊天，继续进入上次聊天，选中某份记录则进入该记录。"],
    ...ui.isPC ? [] : [["切换", "在详情页左右滑动，切换到相邻的角色卡。"]],
    ["搜索", "空格分隔多个关键词，减号排除。"],
    ["标签", "在详情页或批量模式中添加，输入新名称即可新建。"],
    ["来源", "在详情页记录来源链接，留空即可清除，更新时自动保留。"],
    ["世界书", "点击书名在酒馆编辑器中打开，批量模式可删除未绑定的世界书。"]
  ]],
  ["更新与备份", [
    ["更新", "替换为本地新版，聊天、标签、收藏与来源一并迁移。"],
    ["完整备份", "下载时选择完整备份，包含角色卡、世界书、聊天、标签、收藏与来源。"],
    ["恢复", "导入备份 ZIP 即可还原，始终另存为新卡，不影响已有角色卡。"],
    ["一键补全", "为已有角色卡补全世界书绑定与正则授权，先预览再执行。"]
  ]],
  ["删除", [
    ["范围", "标签、来源与正则授权随卡删除，聊天与专属世界书可自行勾选。"],
    ["独立", "每张角色卡使用专属世界书，删除后不影响其他角色卡。"],
    ["无法撤销", "重要的角色卡请先下载完整备份。"]
  ]]
];
function renderManual(body) {
  const section2 = (title, rows) => `
    <section class="cm-manual-section">
      <h3>${title}</h3>
      <dl>${rows.map(([name, desc]) => `<div><dt>${name}</dt><dd>${desc}</dd></div>`).join("")}</dl>
    </section>`;
  const keys = SHORTCUTS.map(([names, desc]) => [names.map((name) => `<kbd>${name}</kbd>`).join(""), desc]);
  setHtml(body, `<div class="cm-manual">${ui.isPC ? section2("快捷键", keys) : ""}${MANUAL.map(([title, rows]) => section2(title, rows)).join("")}</div>`);
}
defineView("manual", {
  bodyId: "cmManualBody",
  render: renderManual,
  parent: () => "settings",
  bar: () => ({ title: iconText("book", "操作说明") })
});
var LEVELS = { error: "错误", warning: "警告" };
function renderLog(body) {
  const rows = [...entries].reverse().map((entry) => `
    <div class="cm-debug-item">
      <span class="cm-debug-badge${entry.type === "error" ? " cm-debug-badge-error" : ""}">${LEVELS[entry.type]}</span>
      <span class="cm-debug-time">${entry.time}</span>
      <span class="cm-debug-msg">${esc(entry.text)}</span>
    </div>`);
  setHtml(body, `
    <div class="cm-debug-wrapper">
      ${rows.join("") || '<div class="cm-debug-empty">暂无错误或警告记录</div>'}
      <div style="height:40px"></div>
    </div>`);
}
defineView("debuglog", {
  bodyId: "cmDebugLogBody",
  render: renderLog,
  parent: () => "settings",
  bar: () => ({
    title: iconText("box", "错误记录"),
    actions: `
      <button class="cm-header-btn cm-header-btn-text" id="cmDebugCopy">${iconText("copy", "复制全部")}</button>
      <button class="cm-header-btn cm-header-btn-text" id="cmDebugClear">${iconText("del", "清空")}</button>`,
    bind(bar) {
      bar.querySelector("#cmDebugCopy").onclick = async () => {
        const text = entries.map((entry) => `[${entry.time}][${LEVELS[entry.type]}] ${entry.text}`).join("\n");
        try {
          await win.navigator.clipboard.writeText(text || "暂无记录");
          ok(T.logCopied);
        } catch (e) {
          fail("复制", e);
        }
      };
      bar.querySelector("#cmDebugClear").onclick = clear;
    }
  })
});
onChange(() => {
  if (ui.view === "debuglog") render();
});

// src/ui/tag-page.js
var COLORS = [
  "#ef4444",
  "#f97316",
  "#eab308",
  "#84cc16",
  "#22c55e",
  "#14b8a6",
  "#0ea5e9",
  "#3b82f6",
  "#6366f1",
  "#a855f7",
  "#d946ef",
  "#ec4899",
  "#475569",
  "#94a3b8"
];
var mode2 = { selecting: false, selected: /* @__PURE__ */ new Set(), sorting: false, picked: null };
function resetMode2() {
  Object.assign(mode2, { selecting: false, sorting: false, picked: null });
  mode2.selected.clear();
}
function mountColorPicker(container, initial, onSelect) {
  container.innerHTML = COLORS.map((color) => `<div class="cm-color-option${color === initial ? " selected" : ""}" data-color="${color}" style="background:${color}"></div>`).join("") + '<input type="text" class="cm-input cm-color-hex" placeholder="#hex" maxlength="7" spellcheck="false">';
  const hex = container.querySelector(".cm-color-hex");
  if (initial && !COLORS.includes(initial)) hex.value = initial;
  const mark = (option) => {
    container.querySelector(".cm-color-option.selected")?.classList.remove("selected");
    if (option) option.classList.add("selected");
  };
  container.onclick = (e) => {
    const option = e.target.closest(".cm-color-option");
    if (!option) return;
    mark(option);
    hex.value = "";
    onSelect(option.dataset.color);
  };
  hex.oninput = () => {
    const value = hex.value.trim().replace(/^#?/, "#");
    if (!/^#[0-9a-fA-F]{6}$/.test(value)) return;
    mark(null);
    onSelect(value.toLowerCase());
  };
}
function openEditor2(tag, anchor) {
  const popover2 = openPopover(anchor, "cm-tag-popover cm-tag-editor");
  if (!popover2) return;
  let color = tag?.color || DEFAULT_COLOR;
  popover2.el.innerHTML = `
    <input type="text" class="cm-input cm-tag-editor-name" placeholder="标签名称" value="${esc(tag ? tag.name : "")}">
    <div class="cm-color-picker"></div>
    <div class="cm-tag-editor-actions">
      <button class="cm-header-btn cm-header-btn-text">取消</button>
      <button class="cm-header-btn cm-header-btn-text cm-header-btn-primary">${tag ? "保存" : "创建"}</button>
    </div>`;
  mountColorPicker(popover2.el.querySelector(".cm-color-picker"), color, (picked) => color = picked);
  const nameInput = popover2.el.querySelector(".cm-tag-editor-name");
  const save2 = () => {
    const name = nameInput.value.trim();
    if (!name) {
      warn2(T.tagNameRequired);
      nameInput.focus();
      return;
    }
    try {
      if (tag) update(tag.id, { name, color });
      else create(name, color);
    } catch (e) {
      warn2(e.message);
      nameInput.focus();
      return;
    }
    ok(tag ? T.tagSaved(name) : T.tagCreated(name));
    popover2.close();
    render();
  };
  const [cancel, confirm] = popover2.el.querySelectorAll("button");
  cancel.onclick = popover2.close;
  confirm.onclick = save2;
  nameInput.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) save2();
  };
  popover2.place();
  nameInput.focus();
}
function renderPage2(body) {
  const counts = countCards(all().map((record2) => record2.fileName)).perTag;
  const rows = sorted().map((tag) => `
    <div class="cm-tag-manager-item${mode2.selected.has(tag.id) ? " selected" : ""}${mode2.picked === tag.id ? " cm-picked" : ""}" data-id="${esc(tag.id)}">
      <div class="cm-tag-manager-info">
        <span class="cm-tag-color-big" style="background:${esc(tag.color || "#666")}"></span>
        <div style="display:flex;flex-direction:column;justify-content:center;gap:2px;">
          <span class="cm-tag-manager-name">${esc(tag.name)}</span>
          <span class="cm-tag-manager-count">${counts.get(tag.id) || 0} 张角色卡</span>
        </div>
      </div>
      <div class="cm-tag-manager-actions">
        <button class="cm-header-btn cm-tag-edit" title="编辑标签">${icon("edit")}</button>
        <button class="cm-header-btn cm-tag-delete" title="删除标签">${icon("del")}</button>
      </div>
    </div>`);
  const hint = mode2.sorting ? `<div class="cm-tag-sort-hint">${mode2.picked ? "点击目标标签以移动至此" : "点击选择要移动的标签"}</div>` : "";
  setHtml(body, `
    <div class="cm-tag-manager" style="max-width:1040px;margin:0 auto;padding:4px;">
      ${hint}
      <div class="cm-tag-manager-list${mode2.sorting ? " cm-sorting" : ""}" id="cmTagManagerList">
        ${rows.join("") || '<div class="cm-tag-empty">暂无标签，点击右上角新建</div>'}
      </div>
      <div style="height:60px"></div>
    </div>`);
  body.onclick = (e) => {
    const row = e.target.closest(".cm-tag-manager-item");
    if (!row) return;
    const id = row.dataset.id;
    if (e.target.closest(".cm-tag-edit")) {
      openEditor2(byId(id), e.target.closest(".cm-tag-edit"));
    } else if (e.target.closest(".cm-tag-delete")) {
      armConfirm(e.target.closest(".cm-tag-delete"), () => {
        remove([id]);
        mode2.selected.delete(id);
        ok(T.tagsDeleted(1));
        render();
      });
    } else if (mode2.sorting) {
      pickForSort(id);
    } else if (mode2.selecting) {
      if (!mode2.selected.delete(id)) mode2.selected.add(id);
      render();
    } else {
      showList("tags", id);
    }
  };
}
function pickForSort(id) {
  if (!mode2.picked || mode2.picked === id) {
    mode2.picked = mode2.picked ? null : id;
  } else {
    const order = sorted().map((tag) => tag.id);
    const target = order.indexOf(id);
    order.splice(order.indexOf(mode2.picked), 1);
    order.splice(target, 0, mode2.picked);
    setOrder(order);
    mode2.picked = null;
  }
  render();
}
function selectBar2() {
  const all3 = all2();
  const allSelected = all3.length > 0 && all3.every((tag) => mode2.selected.has(tag.id));
  return {
    html: `
      <div class="cm-batch-group">
        <span class="cm-batch-count">已选 <strong>${mode2.selected.size}</strong></span>
        <button class="cm-header-btn cm-header-btn-text" id="cmSelectAllTag">${allSelected ? "取消全选" : "全选"}</button>
      </div>
      <div class="cm-batch-group">
        <button class="cm-header-btn cm-header-btn-text cm-batch-del" id="cmBatchDelTag">${iconText("del", "删除")}</button>
        <div class="cm-toolbar-divider"></div>
        <button class="cm-header-btn cm-header-btn-text" id="cmCancelTagSel">完成</button>
      </div>`,
    bind(bar) {
      bar.querySelector("#cmSelectAllTag").onclick = () => {
        if (allSelected) mode2.selected.clear();
        else for (const tag of all3) mode2.selected.add(tag.id);
        render();
      };
      bar.querySelector("#cmBatchDelTag").onclick = (e) => {
        if (!mode2.selected.size) {
          warn2(T.selectTagsFirst);
          return;
        }
        armConfirm(e.currentTarget, () => {
          const count2 = mode2.selected.size;
          remove([...mode2.selected]);
          resetMode2();
          ok(T.tagsDeleted(count2));
          render();
        });
      };
      bar.querySelector("#cmCancelTagSel").onclick = () => {
        resetMode2();
        render();
      };
    }
  };
}
function normalBar() {
  return {
    title: iconText("tag", "标签库"),
    actions: `
      <button class="cm-header-btn cm-header-btn-text${mode2.sorting ? " active" : ""}" id="cmSortTagBtn" title="${mode2.sorting ? "保存排序" : "点选排序"}">${iconText("sort", mode2.sorting ? "完成" : "排序")}</button>
      <button class="cm-header-btn cm-header-btn-text" id="cmTagBatchModeBtn" title="批量操作">${iconText("select", "批量")}</button>
      <button class="cm-header-btn cm-header-btn-text cm-header-btn-primary" id="cmAddTagBtn" title="新建标签">${iconText("add", "新建")}</button>`,
    bind(bar) {
      bar.querySelector("#cmSortTagBtn").onclick = () => {
        if (mode2.sorting) ok(T.tagOrderSaved);
        mode2.sorting = !mode2.sorting;
        mode2.picked = null;
        render();
      };
      bar.querySelector("#cmTagBatchModeBtn").onclick = () => {
        resetMode2();
        mode2.selecting = true;
        render();
      };
      bar.querySelector("#cmAddTagBtn").onclick = (e) => openEditor2(null, e.currentTarget);
    }
  };
}
defineView("tagManager", {
  bodyId: "cmTagManagerBody",
  render: renderPage2,
  bar: () => mode2.selecting ? selectBar2() : normalBar(),
  leave: resetMode2,
  escape() {
    if (!mode2.selecting) return false;
    resetMode2();
    render();
    return true;
  }
});

// src/ui/app.js
var STYLE_ID = "charManagerStyles";
var BUTTON_ID = "charManagerBtn";
var importing = false;
async function runImport(source) {
  if (importing) {
    warn2(T.importBusy);
    return;
  }
  importing = true;
  try {
    const fromUrl = typeof source === "string";
    if (fromUrl) info(T.linkDownloading);
    const batch = await prepareImport(source);
    const sameName = batch.cards.filter((item2) => item2.replaces);
    if (sameName.length) {
      const choices = await askSameName(sameName);
      if (!choices) return;
      sameName.forEach((item2, index) => item2.choice = choices[index]);
    }
    const wanted = batch.cards.length + batch.books.length;
    if (wanted) info(T.importing(wanted));
    const report = await importBatch(batch);
    refresh();
    const landed = report.cards.length + report.books.length + report.replaced.length;
    if (!landed && !report.skipped.length && !report.failed.length) warn2(T.importNothing);
    else (report.failed.length || report.incomplete.length || report.warnings.length || !landed ? warn2 : ok)(T.importDone(report));
  } catch (e) {
    fail("导入", e);
  } finally {
    importing = false;
  }
}
function pickFiles() {
  const input = doc.createElement("input");
  input.type = "file";
  input.accept = ".png,.json,.zip";
  input.multiple = true;
  input.onchange = () => {
    if (input.files.length) runImport(Array.from(input.files));
  };
  input.click();
}
var SORTS = [
  ["date", "导入时间", "desc"],
  ["last_chat", "最近游玩", "desc"],
  ["tokens", "Token 数", "desc"],
  ["name", "名称", "asc"]
];
function openSortMenu(anchor) {
  const menu = openPopover(anchor, "cm-sort-menu");
  if (!menu) return;
  const draw = () => {
    menu.el.innerHTML = SORTS.map(([by, label]) => {
      const active = get2("sortBy") === by;
      return `<div class="cm-sort-item${active ? " active" : ""}" data-by="${by}"><span>${label}</span>${active ? icon(get2("sortOrder") === "asc" ? "arrowUp" : "arrowDown") : ""}</div>`;
    }).join("");
  };
  menu.el.onclick = (e) => {
    const by = e.target.closest(".cm-sort-item")?.dataset.by;
    if (!by) return;
    if (get2("sortBy") === by) set("sortOrder", get2("sortOrder") === "asc" ? "desc" : "asc");
    else {
      set("sortBy", by);
      set("sortOrder", SORTS.find((sort) => sort[0] === by)[2]);
    }
    render();
    draw();
  };
  draw();
  menu.place();
}
function initToolbar(modal) {
  const toolbar = modal.querySelector(".cm-toolbar");
  toolbar.addEventListener("click", (e) => {
    if (e.target.closest(".cm-close")) closeModal();
    else if (e.target.closest(".cm-win-toggle")) toggleWindowMode();
  });
  const search = modal.querySelector("#cmSearchInput");
  const clear2 = modal.querySelector("#cmSearchClear");
  const sortButton = modal.querySelector("#cmSortMenuBtn");
  let timer = 0;
  let shownKey = searchKey();
  const applySearch = () => {
    clear2.style.display = search.value ? "block" : "none";
    const next = search.value.trim();
    if (next === ui[shownKey]) return;
    ui[shownKey] = next;
    ui.scroll[listKey()] = 0;
    searchChanged();
  };
  afterRender(() => {
    const key = searchKey();
    sortButton.style.display = key === "bookSearch" ? "none" : "";
    if (key === shownKey) return;
    shownKey = key;
    clearTimeout(timer);
    search.value = ui[key];
    search.placeholder = key === "bookSearch" ? "搜索世界书……" : "搜索名称……";
    clear2.style.display = search.value ? "block" : "none";
  });
  search.oninput = () => {
    clear2.style.display = search.value ? "block" : "none";
    clearTimeout(timer);
    timer = setTimeout(applySearch, 300);
  };
  clear2.onclick = () => {
    clearTimeout(timer);
    search.value = "";
    applySearch();
    search.focus();
  };
  sortButton.onclick = (e) => openSortMenu(e.currentTarget);
  modal.querySelector("#cmBatchModeBtn").onclick = startSelect;
  modal.querySelector("#cmImportBtn").onclick = pickFiles;
  modal.querySelector("#cmOpenSettings").onclick = () => openPanel("settings");
  const scanButton = modal.querySelector("#cmScanBtn");
  scanButton.onclick = async () => {
    scanButton.disabled = true;
    scanButton.querySelector(".cm-scan-icon").classList.add("cm-rotating");
    try {
      await reloadView();
      ok(T.refreshed);
    } catch (e) {
      fail("刷新", e);
    } finally {
      scanButton.disabled = false;
      scanButton.querySelector(".cm-scan-icon").classList.remove("cm-rotating");
    }
  };
}
function createModal() {
  const modal = doc.createElement("div");
  modal.id = MODAL_ID;
  modal.className = `cm-theme-dark${ui.wide ? "" : " cm-mobile"}`;
  const textButton = (id, title, content, extra = "") => `<button class="cm-header-btn cm-header-btn-text${extra}" id="${id}" title="${title}">${content}</button>`;
  const bodies = ["cmManualBody", "cmDebugLogBody", "cmDuplicatesBody", "cmWorldbookBody", "cmSettingsBody", "cmTagManagerBody", "cmDetailBody"];
  modal.innerHTML = `
    <div class="cm-dialog">
      <div class="cm-toolbar">
        <div class="cm-toolbar-row">
          <div class="cm-search-wrap"><span class="cm-search-icon">${icon("search")}</span><input type="text" class="cm-search-input" id="cmSearchInput" placeholder="搜索名称……"><button class="cm-search-clear" id="cmSearchClear">×</button></div>
          ${textButton("cmSortMenuBtn", "排序", iconText("sort", "排序"))}
          ${textButton("cmBatchModeBtn", "批量操作", iconText("select", "批量"))}
          ${textButton("cmScanBtn", "刷新", `<span class="cm-scan-icon">${icon("refresh")}</span><span>刷新</span>`)}
          <div class="cm-toolbar-right">
            ${textButton("cmImportBtn", "导入角色卡与世界书", iconText("upload", "导入"), " cm-header-btn-primary")}
            ${textButton("cmOpenSettings", "设置", iconText("settings", "设置"))}
            ${windowToggleHtml()}
            <button class="cm-header-btn cm-close" title="关闭">${icon("close")}</button>
          </div>
        </div>
        <div class="cm-batch" id="cmBatchBar">
          <div class="cm-batch-group">
            <span class="cm-batch-count">已选 <strong id="cmSelectedCount">0</strong></span>
            <button class="cm-header-btn cm-header-btn-text" id="cmSelectAll">全选</button>
          </div>
          <div class="cm-batch-group">
            <button class="cm-header-btn cm-header-btn-text" id="cmBatchFav">${iconText("star", "收藏")}</button>
            <button class="cm-header-btn cm-header-btn-text" id="cmBatchTag">${iconText("tag", "标签")}</button>
            <button class="cm-header-btn cm-header-btn-text" id="cmBackupSel">${iconText("download", "下载")}</button>
            <div class="cm-toolbar-divider"></div>
            <button class="cm-header-btn cm-header-btn-text cm-batch-del" id="cmDelSel">${iconText("del", "删除")}</button>
            <div class="cm-toolbar-divider"></div>
            <button class="cm-header-btn cm-header-btn-text" id="cmClearSel">完成</button>
          </div>
        </div>
        <div class="cm-batch" id="cmPanelBar"></div>
      </div>
      <div class="cm-main">
        <div class="cm-sidebar" id="cmTagSidebar"></div>
        <div class="cm-body" id="cmBody"></div>
        ${bodies.map((id) => `<div class="cm-body" id="${id}" style="display:none"></div>`).join("")}
      </div>
    </div>`;
  doc.body.appendChild(modal);
  initToolbar(modal);
  initWindow(modal);
  initSidebar(modal.querySelector("#cmTagSidebar"));
  initSidebarResize(modal.querySelector("#cmTagSidebar"));
  initList(modal);
  initDetail(modal);
  modal.addEventListener("dragover", (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  });
  modal.addEventListener("drop", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const files = Array.from(e.dataTransfer.files);
    if (!files.length) return;
    const accepted = files.filter((file) => /\.(png|json|zip)$/i.test(file.name));
    if (accepted.length) runImport(accepted);
    else warn2(T.importUnsupported);
  });
  return modal;
}
function openModal() {
  const modal = byId2(MODAL_ID) || createModal();
  if (isOpen()) return;
  modal.classList.add("cm-prepaint");
  modal.style.display = "block";
  fitWindow();
  ui.selecting = false;
  ui.selected.clear();
  refresh();
  win.requestAnimationFrame(() => modal.classList.remove("cm-prepaint"));
}
function inTextField(target) {
  return !!target && (/^(INPUT|TEXTAREA)$/.test(target.tagName) || target.isContentEditable);
}
function initGlobalInput() {
  listen(doc, "keydown", (e) => {
    if (e.key !== "Escape" || !isOpen() || inTextField(e.target) || hasOverlay()) return;
    if (isListView() && !ui.selecting) return;
    escape();
  });
  listen(doc, "paste", (e) => {
    if (!isOpen() || inTextField(e.target)) return;
    const text = String(e.clipboardData?.getData("text") || "").trim();
    if (!/^https?:\/\/\S+$/.test(text)) return;
    e.preventDefault();
    runImport(text);
  });
}
var retryTimer = 0;
function mountEntryButton(retries = 0) {
  if (stopped || byId2(BUTTON_ID)) return;
  const menu = byId2("extensionsMenu") || byId2("extensions_menu");
  if (!menu) {
    if (retries < 40) retryTimer = setTimeout(() => mountEntryButton(retries + 1), 500);
    else warn("未找到酒馆扩展菜单，未能创建入口按钮");
    return;
  }
  const button2 = doc.createElement("div");
  button2.id = BUTTON_ID;
  button2.className = "list-group-item flex-container flexGap5 interactable";
  button2.innerHTML = '<div class="extensionsMenuExtensionButton"><svg viewBox="0 0 576 512" width="18" height="16" fill="currentColor" aria-hidden="true" style="display:block"><path d="M264.5 5.2c14.9-6.9 32.1-6.9 47 0l218.6 101c8.5 3.9 13.9 12.4 13.9 21.8s-5.4 17.9-13.9 21.8l-218.6 101c-14.9 6.9-32.1 6.9-47 0L45.9 149.8C37.4 145.8 32 137.3 32 128s5.4-17.9 13.9-21.8L264.5 5.2zM476.9 209.6l53.2 24.6c8.5 3.9 13.9 12.4 13.9 21.8s-5.4 17.9-13.9 21.8l-218.6 101c-14.9 6.9-32.1 6.9-47 0L45.9 277.8C37.4 273.8 32 265.3 32 256s5.4-17.9 13.9-21.8l53.2-24.6 152 70.2c23.4 10.8 50.4 10.8 73.8 0l152-70.2zm-152 198.2l152-70.2 53.2 24.6c8.5 3.9 13.9 12.4 13.9 21.8s-5.4 17.9-13.9 21.8l-218.6 101c-14.9 6.9-32.1 6.9-47 0L45.9 405.8C37.4 401.8 32 393.3 32 384s5.4-17.9 13.9-21.8l53.2-24.6 152 70.2c23.4 10.8 50.4 10.8 73.8 0z"/></svg></div><span>角色卡管理</span>';
  button2.onclick = openModal;
  menu.prepend(button2);
}
var stopped = false;
function stop() {
  if (stopped) return;
  stopped = true;
  clearTimeout(retryTimer);
  disposeAll();
  const body = byId2("cmBody");
  if (body) unmountGrid(body);
  for (const id of [BUTTON_ID, MODAL_ID, STYLE_ID]) byId2(id)?.remove();
  doc.body.classList.remove("cm-sfw-mode");
  if (win.__cmPluginCleanup === stop) delete win.__cmPluginCleanup;
}
function start() {
  if (typeof win.__cmPluginCleanup === "function") {
    try {
      win.__cmPluginCleanup();
    } catch (e) {
      warn("清理上一个实例失败", e);
    }
  }
  win.__cmPluginCleanup = stop;
  listen(window, "pagehide", (e) => {
    if (!e.persisted) stop();
  });
  listen(window, "pageshow", (e) => {
    if (!e.persisted) return;
    mountEntryButton();
    if (isOpen()) refresh();
  });
  const scriptUrl = (import.meta.url || "").split(/[?#]/)[0];
  onCleanup(captureUncaught(window, scriptUrl));
  onCleanup(onAppReady(() => {
    if (isOpen()) refresh();
  }));
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = styles_default;
  doc.head.appendChild(style);
  applyHideCovers();
  afterRender(renderSidebar);
  onChange2(render);
  initGlobalInput();
  mountEntryButton();
  try {
    indexedDB.deleteDatabase("CharManagerDB");
    for (const key of ["cm_char_cache", "cm_skip_update_backup", "cm_update_backup", "cm_last_del_chat"]) localStorage.removeItem(key);
  } catch (e) {
    warn("清理旧版缓存失败", e);
  }
}

// src/index.js
var VERSION = "2.3.1";
globalThis.CardManager = { version: VERSION, st: st_exports, catalog: catalog_exports, tags: tags_exports, worldbook: worldbook_exports, flows: flows_exports };
function boot() {
  try {
    start();
    console.info(`[CardManager] v${VERSION} 就绪`);
  } catch (e) {
    notify(`角色卡管理器启动失败：${e.message}`, "error", e);
  }
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
else boot();
