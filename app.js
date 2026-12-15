const VERSION = "v2.6";
const SUPABASE_URL = "https://wegkrzqssfuqjsmrjtgs.supabase.co";
const SUPABASE_KEY = "sb_publishable_g-z0R0PmpITPoLu0SjiEXw_FRxUta4I";
const SHIFTS = ["P1", "P2", "P3", "P4"];
const DEFAULT_STORES = ["사랑방", "IC", "소사", "그린타운", "롯데"].map((name) => ({ name, owner: "" }));
const NAME_COLORS = ["#1c1915", "#d12b2b", "#1a56c4", "#6d28d9", "#0e6b66", "#e07a1f"];
const STORE_TONE = {
  사랑방: "#f6e6c8",
  IC: "#d9e7f6",
  소사: "#dcecd9",
  그린타운: "#f6dfe8",
  롯데: "#e2e3f6",
};
const TONE_CYCLE = Object.values(STORE_TONE);
const WEEK = [
  ["월", ""],
  ["화", ""],
  ["수", ""],
  ["목", ""],
  ["금", ""],
  ["토", "sat"],
  ["일", "sun"],
];
const HOLIDAYS = {
  "2026-01-01": "신정",
  "2026-02-16": "설날",
  "2026-02-17": "설날",
  "2026-02-18": "설날",
  "2026-03-01": "삼일절",
  "2026-03-02": "삼일절 대체",
  "2026-05-05": "어린이날",
  "2026-05-24": "부처님오신날",
  "2026-05-25": "부처님오신날 대체",
  "2026-06-06": "현충일",
  "2026-07-17": "제헌절",
  "2026-08-15": "광복절",
  "2026-08-17": "광복절 대체",
  "2026-09-24": "추석",
  "2026-09-25": "추석",
  "2026-09-26": "추석",
  "2026-09-27": "추석 대체",
  "2026-10-03": "개천절",
  "2026-10-05": "개천절 대체",
  "2026-10-09": "한글날",
  "2026-12-25": "성탄절",
};

const now = new Date();
const state = {
  year: now.getFullYear(),
  month: now.getMonth() + 1,
  data: {},
  stores: DEFAULT_STORES.map((store) => ({ ...store })),
  savedAt: null,
  loading: true,
  saving: false,
  notice: "",
  error: "",
  editDate: null,
  openedAt: 0,
  draft: null,
  active: null,
  confirmStore: null,
};

const app = document.querySelector("#app");

function emptyCell() {
  return { name: "", color: "", bold: false, sparkle: false, custom: false };
}

function normalizeCell(value) {
  if (typeof value === "string") return { ...emptyCell(), name: value.trim() };
  if (value && typeof value === "object") {
    const name = typeof value.name === "string" ? value.name.trim() : "";
    const raw = typeof value.color === "string" ? value.color.trim() : "";
    const color = /^#[0-9a-fA-F]{6}$/.test(raw) && raw.toLowerCase() !== "#000000" ? raw : "";
    const bold = value.bold === true;
    const sparkle = value.sparkle === true;
    const custom = value.custom === true || Boolean(color) || bold || sparkle;
    return { name, color, bold, sparkle, custom };
  }
  return emptyCell();
}

function normalizeMonth(raw) {
  if (!raw || typeof raw !== "object") return {};
  const out = {};
  for (const [date, day] of Object.entries(raw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !day || typeof day !== "object") continue;
    out[date] = {};
    for (const shift of SHIFTS) {
      out[date][shift] = {};
      const row = day[shift];
      if (!row || typeof row !== "object") continue;
      for (const [store, value] of Object.entries(row)) {
        const name = store.trim();
        if (!name || name.length > 12) continue;
        out[date][shift][name] = normalizeCell(value);
      }
    }
  }
  return out;
}

function normalizeStores(raw) {
  const source = Array.isArray(raw) ? raw : DEFAULT_STORES;
  const seen = new Set();
  const stores = [];
  for (const item of source) {
    const record =
      typeof item === "string"
        ? { name: item.trim(), owner: "" }
        : item && typeof item === "object"
          ? {
              name: typeof item.name === "string" ? item.name.trim() : "",
              owner: typeof item.owner === "string" ? item.owner.trim() : "",
            }
          : null;
    if (!record || !record.name || record.name.length > 12 || record.owner.length > 12 || seen.has(record.name)) continue;
    seen.add(record.name);
    stores.push(record);
    if (stores.length >= 8) break;
  }
  return stores.length ? stores : DEFAULT_STORES.map((store) => ({ ...store }));
}

function storeNames() {
  return state.stores.map((store) => store.name);
}

function owners() {
  return new Set(state.stores.map((store) => store.owner).filter(Boolean));
}

function abbreviateStore(raw) {
  const text = raw.trim().replace(/\s+/g, " ");
  if (!text) return "";
  const parts = text.split(" ");
  if (parts.length === 1) return text.length <= 3 ? text : [...text].slice(0, 2).join("");
  return parts
    .map((part) => (/^[A-Za-z0-9]+$/.test(part) ? part.slice(0, 4) : [...part][0] || ""))
    .join("")
    .slice(0, 4);
}

function pad(value) {
  return String(value).padStart(2, "0");
}
function monthKey(year, month) {
  return `${year}-${pad(month)}`;
}
function dateKey(year, month, day) {
  return `${monthKey(year, month)}-${pad(day)}`;
}
function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}
function leadingBlanks(year, month) {
  const dow = new Date(year, month - 1, 1).getDay();
  return dow === 0 ? 6 : dow - 1;
}
function weekdayLabel(year, month, day) {
  return ["일", "월", "화", "수", "목", "금", "토"][new Date(year, month - 1, day).getDay()];
}
function dayTone(year, month, day) {
  const key = dateKey(year, month, day);
  const dow = new Date(year, month - 1, day).getDay();
  if (dow === 0 || HOLIDAYS[key]) return "sun";
  if (dow === 6) return "sat";
  return "ink";
}
function toneColor(name, index) {
  return STORE_TONE[name] || TONE_CYCLE[index % TONE_CYCLE.length];
}
function clone(value) {
  return structuredClone(value);
}
function gridOrEmpty(key) {
  const names = storeNames();
  const grid = state.data[key] ? clone(state.data[key]) : {};
  for (const shift of SHIFTS) {
    grid[shift] = grid[shift] || {};
    for (const name of names) grid[shift][name] = normalizeCell(grid[shift][name]);
  }
  return grid;
}

async function sb(path, options = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(body?.message || "저장소에 연결하지 못했습니다.");
  return body;
}

async function loadRow(key) {
  const rows = await sb(`duty_months?month_key=eq.${encodeURIComponent(key)}&select=data,updated_at`);
  return rows[0] || null;
}

async function saveRow(key, data) {
  const rows = await sb("duty_months?on_conflict=month_key", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify({ month_key: key, data, updated_at: new Date().toISOString() }),
  });
  return rows[0];
}

async function loadMonth() {
  state.loading = true;
  state.error = "";
  render();
  try {
    const storeRow = await loadRow("_stores");
    state.stores = normalizeStores(storeRow?.data);
    const key = monthKey(state.year, state.month);
    let row = await loadRow(key);
    if (!row && key === "2026-12") {
      const seedRes = await fetch("./data/2026-12.json");
      if (seedRes.ok) {
        const seeded = normalizeMonth(await seedRes.json());
        row = await saveRow(key, seeded);
      }
    }
    state.data = normalizeMonth(row?.data || {});
    state.savedAt = row?.updated_at || null;
    state.notice = "";
  } catch (err) {
    state.error = err instanceof Error ? err.message : "근무표를 불러오지 못했습니다.";
  } finally {
    state.loading = false;
    render();
  }
}

function savedLabel() {
  if (state.saving) return "저장 중…";
  if (!state.savedAt) return "아직 저장 전";
  const date = new Date(state.savedAt);
  if (Number.isNaN(date.getTime())) return "저장됨";
  return `저장됨 ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function cellView(cell, owner) {
  const text = cell?.name?.trim() || "";
  if (!text) return el("span", "duty-empty", "V");
  if (!cell.custom && owner) return el("span", "duty-owner", text);
  const span = el("span", cell.custom && cell.sparkle ? "duty-spark" : "", text);
  if (cell.custom && cell.color) span.style.color = cell.color;
  span.style.fontWeight = cell?.bold ? "800" : "500";
  return span;
}

function miniTable(grid) {
  const names = storeNames();
  const ownerSet = owners();
  const table = el("table", "duty-mini");
  const head = document.createElement("tr");
  head.append(el("th", "shift"));
  names.forEach((name, index) => {
    const th = el("th", "", name);
    th.style.background = toneColor(name, index);
    head.append(th);
  });
  const thead = document.createElement("thead");
  thead.append(head);
  const tbody = document.createElement("tbody");
  for (const shift of SHIFTS) {
    const tr = document.createElement("tr");
    tr.append(el("th", "shift", shift));
    for (const name of names) {
      const td = document.createElement("td");
      const cell = grid[shift]?.[name];
      td.append(cellView(cell, ownerSet.has(cell?.name?.trim() || "")));
      tr.append(td);
    }
    tbody.append(tr);
  }
  table.append(thead, tbody);
  return table;
}

function render() {
  app.replaceChildren();
  const wrap = el("div", "wrap");
  const card = el("section", "card");
  const top = el("div", "top");
  const intro = el("div");
  intro.append(el("p", "kicker", "편의점 근무"), el("h1", "", "월간 근무표"));
  const lead = el("p", "lead", "입력하면 바로 저장되고, 이 화면을 여는 모두가 같은 표를 봅니다.");
  intro.append(lead);
  const marks = el("div", "row");
  marks.style.marginTop = "0";
  const shortcut = el("button", "shortcut");
  shortcut.type = "button";
  shortcut.setAttribute("aria-label", "바로가기 저장");
  shortcut.title = "바로가기 저장";
  const shortcutIcon = document.createElement("img");
  shortcutIcon.src = "./icon-192.png";
  shortcutIcon.alt = "";
  shortcut.append(shortcutIcon);
  shortcut.onclick = () => void saveShortcut();
  marks.append(shortcut, el("span", "ver", VERSION));
  top.append(intro, marks);
  card.append(top);

  const controls = el("div", "row");
  const prev = el("button", "icon", "‹");
  prev.type = "button";
  prev.setAttribute("aria-label", "이전 달");
  prev.onclick = () => shiftMonth(-1);
  const year = document.createElement("select");
  year.setAttribute("aria-label", "연도");
  for (let value = state.year - 1; value <= state.year + 2; value += 1) {
    const option = el("option", "", `${value}년`);
    option.value = String(value);
    year.append(option);
  }
  year.value = String(state.year);
  year.onchange = () => {
    state.year = Number(year.value);
    closeEdit();
    void loadMonth();
  };
  const month = document.createElement("select");
  month.setAttribute("aria-label", "월");
  for (let value = 1; value <= 12; value += 1) {
    const option = el("option", "", `${value}월`);
    option.value = String(value);
    month.append(option);
  }
  month.value = String(state.month);
  month.onchange = () => {
    state.month = Number(month.value);
    closeEdit();
    void loadMonth();
  };
  const next = el("button", "icon", "›");
  next.type = "button";
  next.setAttribute("aria-label", "다음 달");
  next.onclick = () => shiftMonth(1);
  const save = el("button", "btn primary", "저장");
  save.type = "button";
  save.disabled = state.saving;
  save.onclick = () => void persistMonth(state.data, "근무표를 저장했습니다.", true);
  const exp = el("button", "btn", "내보내기");
  exp.type = "button";
  exp.onclick = exportJson;
  const imp = el("button", "btn", "가져오기");
  imp.type = "button";
  const file = document.createElement("input");
  file.type = "file";
  file.accept = "application/json,.json";
  file.hidden = true;
  file.onchange = () => {
    const picked = file.files?.[0];
    if (picked) importJson(picked);
    file.value = "";
  };
  imp.onclick = () => file.click();
  controls.append(prev, year, month, next, save, exp, imp, file, el("span", "muted", savedLabel()));
  card.append(controls);

  const stores = el("div", "row");
  stores.append(el("span", "muted", "점포"));
  state.stores.forEach((store, index) => {
    const chip = el("span", "chip");
    chip.style.background = toneColor(store.name, index);
    const left = el("button", "", "‹");
    left.type = "button";
    left.disabled = state.saving || index === 0;
    left.setAttribute("aria-label", `${store.name} 왼쪽으로`);
    left.onclick = () => moveStore(index, -1);
    const right = el("button", "", "›");
    right.type = "button";
    right.disabled = state.saving || index === state.stores.length - 1;
    right.setAttribute("aria-label", `${store.name} 오른쪽으로`);
    right.onclick = () => moveStore(index, 1);
    chip.append(left, el("span", "", store.name));
    if (store.owner) chip.append(el("span", "muted", store.owner));
    chip.append(right);
    const remove = el("button", "", "빼기");
    remove.type = "button";
    remove.disabled = state.saving || state.stores.length <= 1;
    remove.setAttribute("aria-label", `${store.name} 빼기`);
    remove.onclick = () => {
      state.confirmStore = store.name;
      render();
    };
    chip.append(remove);
    stores.append(chip);
  });
  const form = document.createElement("form");
  form.className = "row";
  const storeInput = document.createElement("input");
  storeInput.className = "field";
  storeInput.placeholder = "점포명";
  storeInput.maxLength = 20;
  storeInput.setAttribute("aria-label", "점포명");
  const ownerInput = document.createElement("input");
  ownerInput.className = "field";
  ownerInput.placeholder = "점주 이름";
  ownerInput.maxLength = 12;
  ownerInput.setAttribute("aria-label", "점주 이름");
  const short = el("span", "muted");
  storeInput.oninput = () => {
    const next = abbreviateStore(storeInput.value);
    short.textContent = next && next !== storeInput.value.trim() ? `약자 ${next}` : "";
  };
  const add = el("button", "btn", "추가");
  add.type = "submit";
  add.disabled = state.saving;
  form.append(storeInput, short, ownerInput, add);
  form.onsubmit = (event) => {
    event.preventDefault();
    const full = storeInput.value.trim();
    const name = abbreviateStore(full);
    const owner = ownerInput.value.trim();
    if (!full) return;
    if (!name) return fail("점포 이름을 줄일 수 없습니다.");
    if (!owner) return fail("점주 이름을 넣어 주세요.");
    if (storeNames().includes(name)) return fail("이미 있는 점포입니다.");
    if (state.stores.length >= 8) return fail("점포는 8개까지 넣을 수 있습니다.");
    void writeStores([...state.stores, { name, owner }], `${name} 점포를 넣었습니다. 점주 ${owner}`);
  };
  stores.append(form);
  card.append(stores);
  if (state.notice) card.append(el("p", "ok", state.notice));
  if (state.error) card.append(el("p", "bad", state.error));
  wrap.append(card);
  wrap.append(el("h2", "", `${state.year}년 ${state.month}월 근무표`));

  if (state.loading) {
    wrap.append(el("p", "muted", "근무표를 불러오는 중…"));
  } else {
    const names = storeNames();
    const outer = el("div", "sheet-outer");
    const sheet = el("div", "sheet");
    sheet.style.width = `${140 + names.length * 364}px`;
    const week = el("div", "week");
    for (const [label, tone] of WEEK) week.append(el("div", tone, label));
    const days = el("div", "days");
    for (let i = 0; i < leadingBlanks(state.year, state.month); i += 1) days.append(el("div", "blank"));
    for (let day = 1; day <= daysInMonth(state.year, state.month); day += 1) {
      const key = dateKey(state.year, state.month, day);
      const tone = dayTone(state.year, state.month, day);
      const button = el("button", "day");
      button.type = "button";
      button.append(el("div", `num${tone === "ink" ? "" : ` tone-${tone}`}`, String(day)));
      button.append(miniTable(gridOrEmpty(key)));
      button.onclick = () => openDay(day);
      days.append(button);
    }
    sheet.append(week, days);
    outer.append(sheet);
    wrap.append(outer);
    requestAnimationFrame(() => fit(outer, sheet));
  }
  app.append(wrap);
  if (state.editDate && state.draft) app.append(renderModal());
  if (state.confirmStore) app.append(renderRemoveConfirm());
}

let sheetObserver;
function fit(outer, sheet) {
  sheetObserver?.disconnect();
  const apply = () => {
    const scale = Math.min(1, outer.clientWidth / sheet.offsetWidth);
    const left = Math.max(0, (outer.clientWidth - sheet.offsetWidth * scale) / 2);
    sheet.style.left = `${left}px`;
    sheet.style.transform = `scale(${scale})`;
    outer.style.height = `${sheet.offsetHeight * scale}px`;
  };
  apply();
  sheetObserver = new ResizeObserver(apply);
  sheetObserver.observe(outer);
}

function shiftMonth(delta) {
  const next = new Date(state.year, state.month - 1 + delta, 1);
  state.year = next.getFullYear();
  state.month = next.getMonth() + 1;
  closeEdit();
  void loadMonth();
}

function renderRemoveConfirm() {
  const name = state.confirmStore;
  const mask = el("div", "mask");
  mask.style.zIndex = "30";
  const dialog = el("div", "dialog");
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.append(el("h3", "", `${name} 점포를 뺄까요?`));
  dialog.append(el("p", "lead", "달력에서 이 점포가 빠집니다. 같은 이름으로 다시 넣으면 적혀 있던 이름은 돌아옵니다."));
  const end = el("div", "end");
  const cancel = el("button", "btn", "취소");
  cancel.type = "button";
  cancel.onclick = () => {
    state.confirmStore = null;
    render();
  };
  const ok = el("button", "btn danger", "빼기");
  ok.type = "button";
  ok.setAttribute("aria-label", "빼기 확인");
  ok.disabled = state.saving;
  ok.onclick = () => {
    const next = state.stores.filter((item) => item.name !== name);
    state.confirmStore = null;
    void writeStores(next, `${name} 점포를 뺐습니다.`);
  };
  end.append(cancel, ok);
  dialog.append(end);
  mask.append(dialog);
  mask.onclick = (event) => {
    if (event.target !== mask) return;
    state.confirmStore = null;
    render();
  };
  return mask;
}

function closeEdit() {
  state.editDate = null;
  state.draft = null;
  state.active = null;
}

function fail(message) {
  state.error = message;
  state.notice = "";
  render();
}

async function persistMonth(data, message, close) {
  state.saving = true;
  state.error = "";
  render();
  try {
    const row = await saveRow(monthKey(state.year, state.month), data);
    state.data = normalizeMonth(row.data);
    state.savedAt = row.updated_at;
    state.notice = message;
    if (close) closeEdit();
  } catch (err) {
    state.error = err instanceof Error ? err.message : "저장에 실패했습니다.";
  } finally {
    state.saving = false;
    render();
  }
}

function moveStore(index, delta) {
  const target = index + delta;
  if (target < 0 || target >= state.stores.length) return;
  const next = state.stores.slice();
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  void writeStores(next, `${item.name} 점포를 ${delta < 0 ? "왼쪽" : "오른쪽"}으로 옮겼습니다.`);
}

async function writeStores(next, message) {
  state.saving = true;
  state.error = "";
  render();
  try {
    const row = await saveRow("_stores", next);
    state.stores = normalizeStores(row.data);
    state.notice = message;
  } catch (err) {
    state.error = err instanceof Error ? err.message : "점포를 저장하지 못했습니다.";
  } finally {
    state.saving = false;
    render();
  }
}

function openDay(day) {
  if (Date.now() - state.openedAt < 500) return;
  state.openedAt = Date.now();
  state.editDate = dateKey(state.year, state.month, day);
  state.draft = gridOrEmpty(state.editDate);
  state.active = null;
  state.notice = "";
  render();
}

function styleOf(person) {
  const target = person.trim();
  if (!target) return null;
  const grids = [state.draft, ...Object.values(state.data)].filter(Boolean);
  for (const grid of grids) {
    for (const shift of SHIFTS) {
      for (const cell of Object.values(grid[shift] || {})) {
        if (cell?.name?.trim() === target && cell.custom) {
          return { color: cell.color, bold: cell.bold, sparkle: cell.sparkle, custom: true };
        }
      }
    }
  }
  return null;
}

function applyNameStyle(grid, person, style) {
  const next = clone(grid);
  const target = person.trim();
  for (const shift of SHIFTS) {
    for (const store of Object.keys(next[shift] || {})) {
      const cell = next[shift][store];
      if (cell?.name?.trim() === target) next[shift][store] = { ...cell, ...style };
    }
  }
  return next;
}

async function paintPerson(person, style) {
  if (!state.draft || !state.editDate) return;
  let draft = applyNameStyle(state.draft, person, style);
  const data = { ...state.data, [state.editDate]: draft };
  for (const [key, grid] of Object.entries(state.data)) {
    if (key !== state.editDate) data[key] = applyNameStyle(grid, person, style);
  }
  state.draft = draft;
  state.saving = true;
  render();
  try {
    const row = await saveRow(monthKey(state.year, state.month), data);
    state.data = normalizeMonth(row.data);
    state.draft = gridOrEmpty(state.editDate);
    state.savedAt = row.updated_at;
  } catch (err) {
    state.error = err instanceof Error ? err.message : "저장에 실패했습니다.";
  } finally {
    state.saving = false;
    render();
  }
}

function paintStores(source) {
  const names = storeNames();
  const base = gridOrEmpty(state.editDate);
  for (const shift of SHIFTS) {
    for (const name of names) base[shift][name] = normalizeCell(source[shift]?.[name]);
  }
  return base;
}

async function saveDraft(spread) {
  if (!state.draft || !state.editDate) return;
  const painted = paintStores(state.draft);
  const data = { ...state.data };
  if (!spread) {
    data[state.editDate] = painted;
  } else {
    const dow = new Date(state.year, state.month - 1, Number(state.editDate.slice(-2))).getDay();
    for (let day = 1; day <= daysInMonth(state.year, state.month); day += 1) {
      if (new Date(state.year, state.month - 1, day).getDay() !== dow) continue;
      const key = dateKey(state.year, state.month, day);
      const base = state.data[key] ? clone(state.data[key]) : {};
      for (const shift of SHIFTS) {
        base[shift] = base[shift] || {};
        for (const name of storeNames()) base[shift][name] = normalizeCell(painted[shift][name]);
      }
      data[key] = base;
    }
  }
  await persistMonth(data, spread ? "같은 요일 전체에 적용해 저장했습니다." : "이 날을 저장했습니다.", true);
}

function currentStyle(cell, owner) {
  if (cell?.custom) return { color: cell.color, bold: cell.bold, sparkle: cell.sparkle, custom: true };
  return { color: "", bold: false, sparkle: owner, custom: true };
}

function renderModal() {
  const day = Number(state.editDate.slice(-2));
  const holiday = HOLIDAYS[state.editDate];
  const names = storeNames();
  const ownerSet = owners();
  const mask = el("div", "mask");
  const dialog = el("div", "dialog");
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  const title = el("h3", "", `${state.month}월 ${day}일 (${weekdayLabel(state.year, state.month, day)})`);
  if (holiday) title.append(el("span", "bad", ` ${holiday}`));
  dialog.append(title);

  const picked = state.active ? state.draft[state.active.shift]?.[state.active.store] : null;
  const pickedName = picked?.name?.trim() || "";
  const pickedOwner = ownerSet.has(pickedName);
  const shown = picked ? currentStyle(picked, pickedOwner) : null;
  const bar = el("div", "row");
  const barName = el("span", "muted", pickedName || "칸을 누르면 그 이름 전체");
  barName.id = "style-name";
  bar.append(barName);
  const live = () => {
    if (!state.active || !state.draft) return null;
    const cell = state.draft[state.active.shift]?.[state.active.store];
    const name = cell?.name?.trim() || "";
    return { cell, name, owner: owners().has(name) };
  };
  const bold = el("button", "btn", "굵게");
  bold.type = "button";
  bold.dataset.style = "1";
  bold.disabled = !pickedName || state.saving;
  if (shown?.bold) bold.style.cssText = "background:var(--ink);color:var(--surface);font-weight:800";
  bold.onmousedown = (event) => event.preventDefault();
  bold.onclick = () => {
    const pick = live();
    if (!pick?.name) return;
    const base = currentStyle(pick.cell, pick.owner);
    void paintPerson(pick.name, { ...base, bold: !base.bold, custom: true });
  };
  bar.append(bold);
  for (const color of NAME_COLORS) {
    const dot = el("button", `swatch${shown?.color === color ? " on" : ""}`);
    dot.type = "button";
    dot.dataset.style = "1";
    dot.style.background = color;
    dot.disabled = !pickedName || state.saving;
    dot.setAttribute("aria-label", `색 ${color}`);
    dot.onmousedown = (event) => event.preventDefault();
    dot.onclick = () => {
      const pick = live();
      if (!pick?.name) return;
      const base = currentStyle(pick.cell, pick.owner);
      void paintPerson(pick.name, { ...base, color, custom: true });
    };
    bar.append(dot);
  }
  const spark = el("button", "btn", "반짝");
  spark.type = "button";
  spark.dataset.style = "1";
  spark.disabled = !pickedName || state.saving;
  if (shown?.sparkle) spark.style.cssText = "background:#6d28d9;color:white;font-weight:800";
  spark.onmousedown = (event) => event.preventDefault();
  spark.onclick = () => {
    const pick = live();
    if (!pick?.name) return;
    const base = currentStyle(pick.cell, pick.owner);
    void paintPerson(pick.name, { ...base, sparkle: !base.sparkle, custom: true });
  };
  const reset = el("button", "btn", "기본");
  reset.type = "button";
  reset.dataset.style = "1";
  reset.disabled = !pickedName || state.saving;
  reset.onmousedown = (event) => event.preventDefault();
  reset.onclick = () => {
    const pick = live();
    if (!pick?.name) return;
    void paintPerson(pick.name, { color: "", bold: false, sparkle: false, custom: false });
  };
  bar.append(spark, reset);
  dialog.append(bar);

  const table = document.createElement("table");
  const thead = document.createElement("thead");
  const hr = document.createElement("tr");
  hr.append(document.createElement("th"));
  names.forEach((name, index) => {
    const th = el("th", "", name);
    th.style.background = toneColor(name, index);
    hr.append(th);
  });
  thead.append(hr);
  const tbody = document.createElement("tbody");
  for (const shift of SHIFTS) {
    const tr = document.createElement("tr");
    tr.append(el("th", "", shift));
    for (const store of names) {
      const cell = state.draft[shift][store];
      const named = cell.name.trim();
      const owner = ownerSet.has(named);
      const sparkle = cell.custom ? cell.sparkle : owner;
      const color = cell.custom && cell.color ? cell.color : !cell.custom && owner ? "#6d28d9" : "";
      const td = document.createElement("td");
      const input = document.createElement("input");
      input.value = cell.name;
      input.setAttribute("aria-label", `${shift} ${store}`);
      if (state.active?.shift === shift && state.active.store === store) input.className = "on";
      if (sparkle) input.classList.add("duty-spark");
      input.style.color = color;
      input.style.fontWeight = cell.custom ? (cell.bold ? "800" : "500") : sparkle ? "800" : "500";
      input.onfocus = () => {
        state.active = { shift, store };
        document.querySelectorAll(".dialog input").forEach((node) => node.classList.toggle("on", node === input));
        const label = document.querySelector("#style-name");
        if (label) label.textContent = input.value.trim() || "칸을 누르면 그 이름 전체";
        document.querySelectorAll("[data-style]").forEach((button) => {
          button.disabled = !input.value.trim() || state.saving;
        });
      };
      input.oninput = () => {
        const value = input.value;
        const trimmed = value.trim();
        if (!trimmed) state.draft[shift][store] = emptyCell();
        else state.draft[shift][store] = { ...(styleOf(trimmed) || emptyCell()), name: value };
        state.active = { shift, store };
        const label = document.querySelector("#style-name");
        if (label) label.textContent = trimmed || "칸을 누르면 그 이름 전체";
        document.querySelectorAll("[data-style]").forEach((button) => {
          button.disabled = !trimmed || state.saving;
        });
      };
      td.append(input);
      tr.append(td);
    }
    tbody.append(tr);
  }
  table.append(thead, tbody);
  const scroller = el("div");
  scroller.style.overflowX = "auto";
  scroller.append(table);
  dialog.append(scroller);

  const end = el("div", "end");
  const pattern = el("button", "btn danger", "이 요일 패턴 적용");
  pattern.type = "button";
  pattern.disabled = state.saving;
  pattern.onclick = () => void saveDraft(true);
  const cancel = el("button", "btn", "취소");
  cancel.type = "button";
  cancel.onclick = () => {
    closeEdit();
    render();
  };
  const save = el("button", "btn primary", "저장");
  save.type = "button";
  save.disabled = state.saving;
  save.onclick = () => void saveDraft(false);
  end.append(pattern, cancel, save);
  dialog.append(end, el("p", "hint", "패턴 적용은 같은 요일의 다른 날도 이 내용으로 바꿉니다."));
  mask.append(dialog);
  mask.onclick = (event) => {
    if (event.target !== mask || Date.now() - state.openedAt < 400) return;
    closeEdit();
    render();
  };
  return mask;
}

function exportJson() {
  const out = {};
  for (const [date, grid] of Object.entries(state.data)) {
    out[date] = {};
    for (const shift of SHIFTS) {
      out[date][shift] = {};
      for (const name of storeNames()) out[date][shift][name] = normalizeCell(grid[shift]?.[name]);
    }
  }
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `근무표_${state.year}_${state.month}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function importJson(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      void persistMonth(normalizeMonth(JSON.parse(String(reader.result))), "파일을 불러와 저장했습니다.", true);
    } catch {
      fail("JSON 파일이 올바르지 않습니다.");
    }
  };
  reader.readAsText(file);
}

let installEvent = null;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installEvent = event;
});

async function saveShortcut() {
  if (installEvent) {
    installEvent.prompt();
    const choice = await installEvent.userChoice;
    installEvent = null;
    state.notice = choice.outcome === "accepted" ? "바로가기를 저장했습니다." : "바로가기 저장을 취소했습니다.";
    state.error = "";
    render();
    return;
  }
  if (/iphone|ipad|ipod/i.test(navigator.userAgent)) {
    state.notice = "공유 버튼을 누른 뒤 '홈 화면에 추가'를 누르면 저장됩니다.";
    state.error = "";
    render();
    return;
  }
  const url = location.href.split("#")[0];
  const blob = new Blob([`[InternetShortcut]\r\nURL=${url}\r\n`], { type: "application/octet-stream" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "월간근무표.url";
  link.click();
  URL.revokeObjectURL(link.href);
  state.notice = "바로가기 파일을 저장했습니다. 바탕화면에 두세요.";
  state.error = "";
  render();
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

void loadMonth();
