// ============================================================
// Weekly task table (with a monthly view)
// Each week has its own task list and its own marks.
// The monthly view shows the same data, a whole month at a time.
// Tags (categories) are shared by all weeks.
// Everything is saved in the browser (localStorage).
// ============================================================

const STORAGE_KEY = "monthly-tasks";

const MONTH_NAMES = [
  "ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני",
  "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"
];
const WEEKDAY_LETTERS = ["א", "ב", "ג", "ד", "ה", "ו", "ש"]; // Sunday..Saturday
const WEEKDAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

// Colors you can choose for a tag.
const TAG_COLORS = [
  "#2563eb", "#16a34a", "#dc2626", "#d97706",
  "#9333ea", "#db2777", "#0891b2", "#4b5563"
];

// Example tags and tasks, until the real list arrives.
// Each example task points to its example tag by the tag's name.
const STARTER_TAGS = [
  { name: "בריאות", color: "#0891b2" },
  { name: "כושר",   color: "#16a34a" },
  { name: "למידה",  color: "#2563eb" }
];
const STARTER_TASKS = [
  { name: "ספורט",     tag: "כושר" },
  { name: "קריאה",     tag: "למידה" },
  { name: "שתיית מים", tag: "בריאות" }
];

// Cell states, in the order a click moves through them.
const NEXT_STATE = { "": "done", "done": "missed", "missed": "" };
const STATE_SYMBOL = { "": "", "done": "✓", "missed": "✗" };

// Days of the week a task is done on. 0 = Sunday ... 6 = Saturday.
// A task with no "days" field is done every day.
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

function taskDays(task) {
  return Array.isArray(task.days) && task.days.length > 0 ? task.days : ALL_DAYS;
}

// Saves the days on a task. Every day = no "days" field (like old tasks).
function setTaskDays(task, days) {
  if (days.length === 7) delete task.days;
  else task.days = [...days].sort((a, b) => a - b);
}

// ---- Dates ----
// A date as text, for example "2027-01-05".
function dateKey(date) {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") +
         "-" + String(date.getDate()).padStart(2, "0");
}

function parseDateKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function addDays(date, n) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
}

function todayDate() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

// The Sunday that starts the week of a date.
function weekStart(date) {
  return addDays(date, -date.getDay());
}

// Key for a week = the date of its Sunday, for example "2027-01-03".
function weekKey(date) {
  return dateKey(weekStart(date));
}

// ---- State ----
let data = loadData();
let view = "week";             // "week" or "month"
let anchor = todayDate();      // the week (or month) on screen contains this date
let editingTagId = null;       // the tag being edited in the tag bank
let selectedColor = TAG_COLORS[0];
let newTaskDays = [...ALL_DAYS];  // days chosen in the "new task" form
let editDaysTaskId = null;        // the task open in the days dialog
let editDays = [];                // days chosen in the dialog

// ---- Saving and loading ----
function loadData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return normalizeData(saved ? JSON.parse(saved) : {});
}

// Makes sure saved data (from this browser or from the cloud) has every part we need.
function normalizeData(loaded) {
  const result = {
    tags: loaded.tags || [],
    weeks: loaded.weeks || {},
    months: loaded.months || {},          // old monthly data: kept only as a backup
    seeded: loaded.seeded,
    migratedToWeeks: loaded.migratedToWeeks
  };
  addStarterTags(result);
  migrateMonthsToWeeks(result);
  return result;
}

// Runs once: if the tag bank is empty, create the example tags and
// give them to example tasks that have no category yet. Deletes nothing.
function addStarterTags(d) {
  if (d.seeded) return;
  d.seeded = true;
  if (d.tags.length > 0) return;
  d.tags = STARTER_TAGS.map(t => ({ id: makeId(), name: t.name, color: t.color }));
  for (const month of Object.values(d.months)) {
    for (const task of month.tasks) {
      const starter = STARTER_TASKS.find(s => s.name === task.name);
      if (starter && !task.tagId) task.tagId = tagIdByName(d, starter.tag);
    }
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
}

// Runs once: copies the old monthly tasks and marks into weeks.
// The old "months" data is not changed or deleted (it stays as a backup).
function migrateMonthsToWeeks(d) {
  if (d.migratedToWeeks) return;
  d.migratedToWeeks = true;
  // Two months can hold the same task under different ids (each month that
  // started empty got its own example tasks). Same name = same task, one id.
  const idByName = new Map();
  for (const key of Object.keys(d.months).sort()) {
    const month = d.months[key];
    const [year, monthNumber] = key.split("-").map(Number);
    const daysInMonth = new Date(year, monthNumber, 0).getDate();
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, monthNumber - 1, day);
      const wk = weekKey(date);
      const week = d.weeks[wk] || (d.weeks[wk] = { tasks: [], marks: {} });
      for (const task of month.tasks) {
        if (!idByName.has(task.name)) idByName.set(task.name, task.id);
        const id = idByName.get(task.name);
        if (!week.tasks.some(t => t.id === id)) week.tasks.push({ ...task, id });
        const state = month.marks[task.id + "-" + day];
        if (state) week.marks[id + "-" + dateKey(date)] = state;
      }
    }
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
}

function tagIdByName(d, name) {
  const tag = d.tags.find(t => t.name === name);
  return tag ? tag.id : "";
}

// Saves in this browser, and (cloud.js) also in Supabase.
function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  if (typeof scheduleCloudSave === "function") scheduleCloudSave();
}

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// The saved week a new week copies its tasks from:
// the closest earlier week, or if there is none, the closest later week.
function sourceWeekKey(wk) {
  const keys = Object.keys(data.weeks).sort();
  const earlier = keys.filter(k => k < wk);
  if (earlier.length > 0) return earlier[earlier.length - 1];
  return keys.find(k => k > wk) || null;
}

// A week's data WITHOUT creating it (for the monthly view).
// A week that does not exist yet shows the tasks it will get.
function peekWeek(wk) {
  if (data.weeks[wk]) return data.weeks[wk];
  const source = sourceWeekKey(wk);
  return { tasks: source ? data.weeks[source].tasks : [], marks: {} };
}

// A week's data. A new week starts with the tasks of the week before it
// (only the tasks, not the marks).
function getWeek(wk) {
  if (!data.weeks[wk]) {
    const source = sourceWeekKey(wk);
    const tasks = source
      ? data.weeks[source].tasks.map(t => ({ ...t }))
      : STARTER_TASKS.map(s => ({ id: makeId(), name: s.name, tagId: tagIdByName(data, s.tag) }));
    data.weeks[wk] = { tasks, marks: {} };
    saveData();
  }
  return data.weeks[wk];
}

// Display only: background + readable text color for a tag.
// Picks white or dark text, whichever is easier to read on that color.
function tagStyle(color) {
  const channel = i => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  const DARK_LUM = 0.012;                              // luminance of #111827
  const contrastWhite = 1.05 / (lum + 0.05);
  const contrastDark = (lum + 0.05) / (DARK_LUM + 0.05);
  const text = contrastDark > contrastWhite ? "#111827" : "#ffffff";
  return `background:${color};color:${text}`;
}

function findTag(tagId) {
  return data.tags.find(t => t.id === tagId);
}

// Tasks sorted by category: in the order of the tag bank, no category last.
function sortedTasks(tasks) {
  const order = tagId => {
    const index = data.tags.findIndex(t => t.id === tagId);
    return index === -1 ? data.tags.length : index;
  };
  return tasks
    .map((task, position) => ({ task, position }))
    .sort((a, b) => order(a.task.tagId) - order(b.task.tagId) || a.position - b.position)
    .map(item => item.task);
}

// ---- Drawing everything ----
function render() {
  document.body.classList.toggle("view-month", view === "month");
  document.body.classList.toggle("view-week", view === "week");
  renderTagBank();
  renderTagOptions();
  renderDayPicker("new-task-days", newTaskDays);
  renderControls();
  renderTable();
}

// Seven buttons, א׳ to ש׳. A pressed button = a day the task is done on.
function renderDayPicker(elementId, selected) {
  document.getElementById(elementId).innerHTML = WEEKDAY_LETTERS.map((letter, weekday) =>
    `<button type="button" class="day-toggle" data-weekday="${weekday}"
             aria-pressed="${selected.includes(weekday)}">${letter}׳</button>`
  ).join("");
}

// Turns one day on or off. At least one day must stay on.
function toggleDay(days, weekday) {
  if (days.includes(weekday)) {
    return days.length > 1 ? days.filter(d => d !== weekday) : days;
  }
  return [...days, weekday];
}

// The tag bank: chips + the add/edit form.
function renderTagBank() {
  const list = document.getElementById("tag-list");
  if (data.tags.length === 0) {
    list.innerHTML = "<span class='no-tags'>אין עדיין תגיות. כתוב שם, בחר צבע ולחץ \"הוסף תגית\".</span>";
  } else {
    list.innerHTML = data.tags.map(tag =>
      `<span class="tag ${tag.id === editingTagId ? "editing" : ""}" style="${tagStyle(tag.color)}"
             data-edit-tag="${tag.id}" title="לחץ לעריכה">
         ${escapeHtml(tag.name)}
         <button class="tag-delete" data-delete-tag="${tag.id}" title="מחק תגית">✕</button>
       </span>`
    ).join("");
  }

  document.getElementById("color-picker").innerHTML = TAG_COLORS.map(color =>
    `<span class="color-dot ${color === selectedColor ? "selected" : ""}"
           style="background:${color}" data-color="${color}"></span>`
  ).join("");

  document.getElementById("tag-submit").textContent = editingTagId ? "שמור" : "הוסף תגית";
  document.getElementById("tag-cancel").hidden = !editingTagId;
}

// The category list inside "add task".
function renderTagOptions() {
  const select = document.getElementById("new-task-tag");
  const current = select.value;
  select.innerHTML = tagOptionsHtml(current);
}

function tagOptionsHtml(selectedId) {
  let html = `<option value="">ללא קטגוריה</option>`;
  for (const tag of data.tags) {
    html += `<option value="${tag.id}" ${tag.id === selectedId ? "selected" : ""}>${escapeHtml(tag.name)}</option>`;
  }
  return html;
}

// Week/month switch, the "back to today" button, the arrows' labels.
function renderControls() {
  const isWeek = view === "week";
  document.getElementById("view-week").setAttribute("aria-pressed", isWeek);
  document.getElementById("view-month").setAttribute("aria-pressed", !isWeek);

  const today = todayDate();
  const showingToday = isWeek
    ? weekKey(anchor) === weekKey(today)
    : anchor.getFullYear() === today.getFullYear() && anchor.getMonth() === today.getMonth();
  const goToday = document.getElementById("go-today");
  goToday.textContent = isWeek ? "לשבוע הנוכחי" : "לחודש הנוכחי";
  goToday.hidden = showingToday;

  document.getElementById("prev-month").setAttribute("aria-label", isWeek ? "השבוע הקודם" : "החודש הקודם");
  document.getElementById("next-month").setAttribute("aria-label", isWeek ? "השבוע הבא" : "החודש הבא");
}

// The dates on screen: 7 days of the week, or all the days of the month.
function visibleDates() {
  if (view === "week") {
    const start = weekStart(anchor);
    return ALL_DAYS.map(i => addDays(start, i));
  }
  const year = anchor.getFullYear(), month = anchor.getMonth();
  const count = new Date(year, month + 1, 0).getDate();
  const dates = [];
  for (let d = 1; d <= count; d++) dates.push(new Date(year, month, d));
  return dates;
}

// Title: "ינואר 2027", or for a week "3–9 בינואר 2027".
function renderTitle(dates) {
  const first = dates[0], last = dates[dates.length - 1];
  const year = y => ` <span class="year">${y}</span>`;
  let html;
  if (view === "month") {
    html = MONTH_NAMES[first.getMonth()] + year(first.getFullYear());
  } else if (first.getMonth() === last.getMonth()) {
    html = `${first.getDate()}–${last.getDate()} ב${MONTH_NAMES[first.getMonth()]}` + year(first.getFullYear());
  } else if (first.getFullYear() === last.getFullYear()) {
    html = `${first.getDate()} ב${MONTH_NAMES[first.getMonth()]} – ${last.getDate()} ב${MONTH_NAMES[last.getMonth()]}` +
           year(first.getFullYear());
  } else {
    html = `${first.getDate()} ב${MONTH_NAMES[first.getMonth()]} ${first.getFullYear()} – ` +
           `${last.getDate()} ב${MONTH_NAMES[last.getMonth()]}` + year(last.getFullYear());
  }
  document.getElementById("month-title").innerHTML = html;
}

function renderTable() {
  const isWeek = view === "week";
  const dates = visibleDates();
  renderTitle(dates);

  // The week view creates its week (with tasks copied from the week before).
  if (isWeek) getWeek(weekKey(anchor));

  // Info about each day on screen.
  const todayKey = dateKey(todayDate());
  const days = dates.map(date => {
    const weekday = date.getDay();
    return {
      date,
      key: dateKey(date),
      week: peekWeek(weekKey(date)),
      weekday,
      weekend: weekday === 5 || weekday === 6,     // Friday, Saturday
      weekStart: weekday === 0 && !isWeek,         // Sunday: a line between weeks (month view)
      today: dateKey(date) === todayKey
    };
  });

  // The rows: every task that appears in any week on screen.
  // If a task appears in several weeks, the latest week's name/tag/days are shown.
  const tasksById = new Map();
  for (const day of days) {
    for (const task of day.week.tasks) tasksById.set(task.id, task);
  }
  const rows = sortedTasks([...tasksById.values()]);

  // Header row
  let html = "<thead><tr><th class='category'>קטגוריה</th><th class='task-name'>משימה</th>";
  for (const day of days) {
    const label = isWeek
      ? `<span class="day-long">${WEEKDAY_NAMES[day.weekday]}</span><span class="day-short">${WEEKDAY_LETTERS[day.weekday]}׳</span>` +
        `<span class="weekday">${day.date.getDate()}.${day.date.getMonth() + 1}</span>`
      : `${day.date.getDate()}<span class="weekday">${WEEKDAY_LETTERS[day.weekday]}</span>`;
    html += `<th class="${dayClasses(day)}">${label}</th>`;
  }
  html += "<th class='count'>בוצע</th></tr></thead><tbody>";

  // One row per task
  for (const task of rows) {
    const tag = findTag(task.tagId);
    const activeDays = taskDays(task);
    const everyDay = activeDays.length === 7;
    const daysText = everyDay ? "" :
      `<span class="task-days">${activeDays.map(d => WEEKDAY_LETTERS[d] + "׳").join(" ")}</span>`;
    let doneCount = 0;
    let plannedCount = 0;

    // Category + name: editable in the week view, read-only in the month view.
    if (isWeek) {
      html += `<tr><td class="category">` +
              `<select class="tag-select ${tag ? "" : "no-tag"}" data-task-tag="${task.id}" ` +
              `style="${tag ? tagStyle(tag.color) : ""}">${tagOptionsHtml(task.tagId)}</select></td>`;
      html += `<th class="task-name"><span class="task-line">` +
              `<button class="task-name-btn" data-edit-days="${task.id}" title="לחץ לבחירת ימי ביצוע">` +
              `${escapeHtml(task.name)}</button>` +
              `<button class="delete-btn" data-delete="${task.id}" title="מחק משימה">✕</button></span>` +
              daysText + `</th>`;
    } else {
      html += `<tr><td class="category">` +
              (tag ? `<span class="tag-chip" style="${tagStyle(tag.color)}">${escapeHtml(tag.name)}</span>`
                   : `<span class="tag-chip no-tag">—</span>`) + `</td>`;
      html += `<th class="task-name"><span class="task-line">` +
              `<span class="task-name-text" title="${escapeHtml(task.name)}">${escapeHtml(task.name)}</span></span>` +
              daysText + `</th>`;
    }

    for (const day of days) {
      // Is the task planned for this day? It must be in that week's list,
      // and this weekday must be one of its days.
      const weekTask = day.week.tasks.find(t => t.id === task.id);
      if (!weekTask || !taskDays(weekTask).includes(day.weekday)) {
        // Locked, purple, can't be clicked. Any old mark stays saved, but is hidden and not counted.
        html += `<td class="day-cell off ${dayClasses(day)}" aria-disabled="true" ` +
                `title="המשימה לא מתוכננת ליום הזה" data-task="${task.id}" data-date="${day.key}"></td>`;
        continue;
      }
      plannedCount++;
      const state = day.week.marks[task.id + "-" + day.key] || "";
      if (state === "done") doneCount++;
      html += `<td class="day-cell ${dayClasses(day)} ${state}" ` +
              `data-task="${task.id}" data-date="${day.key}">${STATE_SYMBOL[state]}</td>`;
    }
    html += `<td class="count"><b>${doneCount}</b><span class="of"> / ${plannedCount}</span></td></tr>`;
  }
  html += "</tbody>";

  const table = document.getElementById("task-table");
  table.innerHTML = html;
  table.classList.toggle("week-table", isWeek);
  const empty = document.getElementById("empty-message");
  empty.hidden = rows.length > 0;
  empty.textContent = isWeek
    ? "אין עדיין משימות בשבוע הזה. הוסף משימה למטה."
    : "אין משימות בחודש הזה. משימות מוסיפים בתצוגה השבועית.";
}

function dayClasses(day) {
  return (day.weekend ? "weekend " : "") + (day.weekStart ? "week-start " : "") +
         (day.today ? "today" : "");
}

// Stops names from being read as HTML.
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// The week on screen (week view only).
function currentWeek() {
  return getWeek(weekKey(anchor));
}

// ---- "Are you sure?" dialog ----
// Our own dialog instead of the browser's confirm(), which some browsers
// (like the one inside the Claude app) block without showing it.
// Returns a promise: true = the user clicked "מחק", false = cancel / Escape.
const confirmDialog = document.getElementById("confirm-dialog");
let confirmResolve = null;

// options: button labels, and whether "ok" is a red (delete) button.
function askToConfirm(text, options = {}) {
  const ok = document.getElementById("confirm-ok");
  document.getElementById("confirm-text").textContent = text;
  ok.textContent = options.ok || "מחק";
  ok.classList.toggle("danger", options.danger !== false);
  document.getElementById("confirm-cancel").textContent = options.cancel || "ביטול";
  confirmDialog.showModal();
  return new Promise(resolve => { confirmResolve = resolve; });
}

function finishConfirm(answer) {
  const resolve = confirmResolve;
  confirmResolve = null;
  if (confirmDialog.open) confirmDialog.close();
  if (resolve) resolve(answer);
}

document.getElementById("confirm-form").addEventListener("submit", event => {
  event.preventDefault();
  finishConfirm(true);
});
document.getElementById("confirm-cancel").addEventListener("click", () => finishConfirm(false));
confirmDialog.addEventListener("close", () => finishConfirm(false));   // Escape key

// ---- Tag bank actions ----
function resetTagForm() {
  editingTagId = null;
  selectedColor = TAG_COLORS[0];
  document.getElementById("tag-name").value = "";
}

document.getElementById("tag-list").addEventListener("click", async event => {
  // Delete a tag: tasks that used it stay, without a category.
  const deleteId = event.target.dataset.deleteTag;
  if (deleteId) {
    const tag = findTag(deleteId);
    if (!await askToConfirm(`למחוק את התגית "${tag.name}"? המשימות שלה יישארו בלי קטגוריה.`)) return;
    data.tags = data.tags.filter(t => t.id !== deleteId);
    for (const week of Object.values(data.weeks)) {
      for (const task of week.tasks) {
        if (task.tagId === deleteId) task.tagId = "";
      }
    }
    if (editingTagId === deleteId) resetTagForm();
    saveData();
    render();
    return;
  }

  // Click a tag: load it into the form for editing.
  const chip = event.target.closest("[data-edit-tag]");
  if (!chip) return;
  const tag = findTag(chip.dataset.editTag);
  editingTagId = tag.id;
  selectedColor = tag.color;
  document.getElementById("tag-name").value = tag.name;
  renderTagBank();
  document.getElementById("tag-name").focus();
});

document.getElementById("color-picker").addEventListener("click", event => {
  const color = event.target.dataset.color;
  if (!color) return;
  selectedColor = color;
  renderTagBank();
});

document.getElementById("tag-form").addEventListener("submit", event => {
  event.preventDefault();
  const name = document.getElementById("tag-name").value.trim();
  if (!name) return;

  if (editingTagId) {
    const tag = findTag(editingTagId);
    tag.name = name;
    tag.color = selectedColor;
  } else {
    data.tags.push({ id: makeId(), name, color: selectedColor });
  }
  resetTagForm();
  saveData();
  render();
});

document.getElementById("tag-cancel").addEventListener("click", () => {
  resetTagForm();
  renderTagBank();
});

// ---- Table actions ----
document.getElementById("task-table").addEventListener("click", async event => {
  // Delete a task (week view): removes it from this week only.
  const deleteId = event.target.dataset.delete;
  if (deleteId) {
    const week = currentWeek();
    const task = week.tasks.find(t => t.id === deleteId);
    if (!await askToConfirm(`למחוק את המשימה "${task.name}" מהשבוע הזה? הסימונים שלה בשבוע הזה יימחקו.`)) return;
    week.tasks = week.tasks.filter(t => t.id !== deleteId);
    for (const key of Object.keys(week.marks)) {
      if (key.startsWith(deleteId + "-")) delete week.marks[key];
    }
    saveData();
    render();
    return;
  }

  // Click a task name (week view): choose its days
  const nameBtn = event.target.closest("[data-edit-days]");
  if (nameBtn) {
    openDaysDialog(nameBtn.dataset.editDays);
    return;
  }

  // Change a cell: empty -> done -> missed -> empty
  const cell = event.target.closest(".day-cell");
  if (!cell || cell.classList.contains("off")) return;   // locked days can't change
  const week = getWeek(weekKey(parseDateKey(cell.dataset.date)));
  const key = cell.dataset.task + "-" + cell.dataset.date;
  const next = NEXT_STATE[week.marks[key] || ""];
  if (next) week.marks[key] = next;
  else delete week.marks[key];
  saveData();
  render();
});

// Change a task's category (week view)
document.getElementById("task-table").addEventListener("change", event => {
  const taskId = event.target.dataset.taskTag;
  if (!taskId) return;
  const task = currentWeek().tasks.find(t => t.id === taskId);
  task.tagId = event.target.value;
  saveData();
  render();
});

// Add a task (week view)
document.getElementById("add-task-form").addEventListener("submit", event => {
  event.preventDefault();
  const input = document.getElementById("new-task-name");
  const name = input.value.trim();
  if (!name) return;
  const tagId = document.getElementById("new-task-tag").value;
  const task = { id: makeId(), name, tagId };
  setTaskDays(task, newTaskDays);
  currentWeek().tasks.push(task);
  saveData();
  input.value = "";
  newTaskDays = [...ALL_DAYS];
  render();
});

// Day buttons in the "new task" form
document.getElementById("new-task-days").addEventListener("click", event => {
  const btn = event.target.closest("[data-weekday]");
  if (!btn) return;
  newTaskDays = toggleDay(newTaskDays, Number(btn.dataset.weekday));
  renderDayPicker("new-task-days", newTaskDays);
});

// ---- Days dialog (opens when you click a task name) ----
const daysDialog = document.getElementById("days-dialog");

function openDaysDialog(taskId) {
  const task = currentWeek().tasks.find(t => t.id === taskId);
  editDaysTaskId = taskId;
  editDays = [...taskDays(task)];
  document.getElementById("days-dialog-title").textContent = task.name;
  renderDayPicker("edit-task-days", editDays);
  daysDialog.showModal();
}

document.getElementById("edit-task-days").addEventListener("click", event => {
  const btn = event.target.closest("[data-weekday]");
  if (!btn) return;
  editDays = toggleDay(editDays, Number(btn.dataset.weekday));
  renderDayPicker("edit-task-days", editDays);
});

document.getElementById("days-form").addEventListener("submit", event => {
  event.preventDefault();
  const task = currentWeek().tasks.find(t => t.id === editDaysTaskId);
  if (task) setTaskDays(task, editDays);
  saveData();
  daysDialog.close();
  render();
});

document.getElementById("days-cancel").addEventListener("click", () => daysDialog.close());

// ---- Navigation: previous / next, week / month, back to today ----
function move(step) {
  anchor = view === "week"
    ? addDays(anchor, step * 7)
    : new Date(anchor.getFullYear(), anchor.getMonth() + step, 1);
  render();
  scrollToToday();
}

function setView(newView) {
  if (newView === view) return;
  if (newView === "week") {
    // From a month to a week: today's week if it is in that month, else the month's first week.
    const today = todayDate();
    const sameMonth = today.getFullYear() === anchor.getFullYear() && today.getMonth() === anchor.getMonth();
    anchor = sameMonth ? today : new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  }
  view = newView;
  render();
  scrollToToday();
}

// Display only: on a narrow screen, scroll the table sideways so today's
// column sits right next to the fixed task-name column.
function scrollToToday() {
  const wrap = document.querySelector(".table-wrap");
  const todayCell = document.querySelector("#task-table thead th.today");
  const nameCell = document.querySelector("#task-table thead th.task-name");
  if (!todayCell || !nameCell || wrap.scrollWidth <= wrap.clientWidth) return;
  const gap = todayCell.getBoundingClientRect().right - nameCell.getBoundingClientRect().left;
  wrap.scrollLeft += gap;
}

document.getElementById("prev-month").addEventListener("click", () => move(-1));
document.getElementById("next-month").addEventListener("click", () => move(1));
document.getElementById("view-week").addEventListener("click", () => setView("week"));
document.getElementById("view-month").addEventListener("click", () => setView("month"));
document.getElementById("go-today").addEventListener("click", () => {
  anchor = todayDate();
  render();
  scrollToToday();
});

// ---- Table height (drag the handle under the table) ----
// Saved under its own key, separate from the task data.
const HEIGHT_KEY = "monthly-tasks-table-height";
const tableWrap = document.querySelector(".table-wrap");
const handle = document.getElementById("resize-handle");

function setTableHeight(px) {
  if (px) {
    tableWrap.style.minHeight = Math.round(px) + "px";   // never smaller than the rows
    localStorage.setItem(HEIGHT_KEY, Math.round(px));
  } else {
    tableWrap.style.minHeight = "";
    localStorage.removeItem(HEIGHT_KEY);
  }
}

const savedHeight = Number(localStorage.getItem(HEIGHT_KEY));
if (savedHeight > 0) tableWrap.style.minHeight = savedHeight + "px";

handle.addEventListener("pointerdown", event => {
  event.preventDefault();
  handle.setPointerCapture(event.pointerId);
  const startY = event.clientY;
  const startHeight = tableWrap.offsetHeight;
  handle.classList.add("dragging");
  document.body.classList.add("resizing");

  const onMove = e => setTableHeight(Math.max(0, startHeight + e.clientY - startY));
  const onUp = () => {
    handle.removeEventListener("pointermove", onMove);
    handle.removeEventListener("pointerup", onUp);
    handle.removeEventListener("pointercancel", onUp);
    handle.classList.remove("dragging");
    document.body.classList.remove("resizing");
  };
  handle.addEventListener("pointermove", onMove);
  handle.addEventListener("pointerup", onUp);
  handle.addEventListener("pointercancel", onUp);
});

// Double-click: back to the normal height
handle.addEventListener("dblclick", () => setTableHeight(0));

// Keyboard: arrow down / up changes the height
handle.addEventListener("keydown", event => {
  const step = { ArrowDown: 40, ArrowUp: -40 }[event.key];
  if (!step) return;
  event.preventDefault();
  setTableHeight(Math.max(0, tableWrap.offsetHeight + step));
});

// ---- Start ----
// cloud.js starts the page: login first, then load the data, then render().
