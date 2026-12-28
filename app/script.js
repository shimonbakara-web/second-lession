// ============================================================
// Monthly task table
// Each month has its own task list and its own marks.
// Tags (categories) are shared by all months.
// Everything is saved in the browser (localStorage).
// ============================================================

const STORAGE_KEY = "monthly-tasks";

const MONTH_NAMES = [
  "ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני",
  "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"
];
const WEEKDAY_LETTERS = ["א", "ב", "ג", "ד", "ה", "ו", "ש"]; // Sunday..Saturday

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

// ---- State ----
let data = loadData();
let currentYear = 2027;
let currentMonth = 0;          // 0 = January
let editingTagId = null;       // the tag being edited in the tag bank
let selectedColor = TAG_COLORS[0];

// ---- Saving and loading ----
function loadData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  const loaded = saved ? JSON.parse(saved) : {};
  const result = { tags: loaded.tags || [], months: loaded.months || {}, seeded: loaded.seeded };
  addStarterTags(result);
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

function tagIdByName(d, name) {
  const tag = d.tags.find(t => t.name === name);
  return tag ? tag.id : "";
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// Key for a month, for example "2027-01".
function monthKey(year, month) {
  return year + "-" + String(month + 1).padStart(2, "0");
}

// Returns the data of a month. A new month starts with the tasks
// of the month before it (only the tasks, not the marks).
function getMonth(year, month) {
  const key = monthKey(year, month);
  if (!data.months[key]) {
    const prev = new Date(year, month - 1, 1);
    const prevData = data.months[monthKey(prev.getFullYear(), prev.getMonth())];
    const tasks = prevData
      ? prevData.tasks.map(t => ({ ...t }))
      : STARTER_TASKS.map(s => ({ id: makeId(), name: s.name, tagId: tagIdByName(data, s.tag) }));
    data.months[key] = { tasks, marks: {} };
    saveData();
  }
  return data.months[key];
}

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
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
  renderTagBank();
  renderTagOptions();
  renderTable();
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

function renderTable() {
  const monthData = getMonth(currentYear, currentMonth);
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const now = new Date();
  const isThisMonth = now.getFullYear() === currentYear && now.getMonth() === currentMonth;
  const todayDay = isThisMonth ? now.getDate() : null;

  document.getElementById("month-title").textContent =
    MONTH_NAMES[currentMonth] + " " + currentYear;

  // Info about each day: weekday letter, weekend, today.
  const days = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const weekday = new Date(currentYear, currentMonth, d).getDay();
    days.push({
      number: d,
      letter: WEEKDAY_LETTERS[weekday],
      weekend: weekday === 5 || weekday === 6, // Friday, Saturday
      today: d === todayDay
    });
  }

  // Header row
  let html = "<thead><tr><th class='category'>קטגוריה</th><th class='task-name'>משימה</th>";
  for (const day of days) {
    html += `<th class="${dayClasses(day)}">${day.number}<span class="weekday">${day.letter}</span></th>`;
  }
  html += "<th class='count'>בוצע</th></tr></thead><tbody>";

  // One row per task
  for (const task of sortedTasks(monthData.tasks)) {
    const tag = findTag(task.tagId);
    let doneCount = 0;

    html += `<tr><td class="category">` +
            `<select class="tag-select ${tag ? "" : "no-tag"}" data-task-tag="${task.id}" ` +
            `style="${tag ? tagStyle(tag.color) : ""}">${tagOptionsHtml(task.tagId)}</select></td>`;
    html += `<th class="task-name">${escapeHtml(task.name)}` +
            `<button class="delete-btn" data-delete="${task.id}" title="מחק משימה">✕</button></th>`;

    for (const day of days) {
      const state = monthData.marks[task.id + "-" + day.number] || "";
      if (state === "done") doneCount++;
      html += `<td class="day-cell ${dayClasses(day)} ${state}" ` +
              `data-task="${task.id}" data-day="${day.number}">${STATE_SYMBOL[state]}</td>`;
    }
    html += `<td class="count">${doneCount} / ${daysInMonth}</td></tr>`;
  }
  html += "</tbody>";

  document.getElementById("task-table").innerHTML = html;
  document.getElementById("empty-message").hidden = monthData.tasks.length > 0;
}

function dayClasses(day) {
  return (day.weekend ? "weekend " : "") + (day.today ? "today" : "");
}

// Stops names from being read as HTML.
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// ---- Tag bank actions ----
function resetTagForm() {
  editingTagId = null;
  selectedColor = TAG_COLORS[0];
  document.getElementById("tag-name").value = "";
}

document.getElementById("tag-list").addEventListener("click", event => {
  // Delete a tag: tasks that used it stay, without a category.
  const deleteId = event.target.dataset.deleteTag;
  if (deleteId) {
    const tag = findTag(deleteId);
    if (!confirm(`למחוק את התגית "${tag.name}"? המשימות שלה יישארו בלי קטגוריה.`)) return;
    data.tags = data.tags.filter(t => t.id !== deleteId);
    for (const month of Object.values(data.months)) {
      for (const task of month.tasks) {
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
document.getElementById("task-table").addEventListener("click", event => {
  const monthData = getMonth(currentYear, currentMonth);

  // Delete a task
  const deleteId = event.target.dataset.delete;
  if (deleteId) {
    const task = monthData.tasks.find(t => t.id === deleteId);
    if (!confirm(`למחוק את המשימה "${task.name}" מהחודש הזה?`)) return;
    monthData.tasks = monthData.tasks.filter(t => t.id !== deleteId);
    for (const key of Object.keys(monthData.marks)) {
      if (key.startsWith(deleteId + "-")) delete monthData.marks[key];
    }
    saveData();
    render();
    return;
  }

  // Change a cell: empty -> done -> missed -> empty
  const cell = event.target.closest(".day-cell");
  if (!cell) return;
  const key = cell.dataset.task + "-" + cell.dataset.day;
  const next = NEXT_STATE[monthData.marks[key] || ""];
  if (next) monthData.marks[key] = next;
  else delete monthData.marks[key];
  saveData();
  render();
});

// Change a task's category
document.getElementById("task-table").addEventListener("change", event => {
  const taskId = event.target.dataset.taskTag;
  if (!taskId) return;
  const task = getMonth(currentYear, currentMonth).tasks.find(t => t.id === taskId);
  task.tagId = event.target.value;
  saveData();
  render();
});

// Add a task
document.getElementById("add-task-form").addEventListener("submit", event => {
  event.preventDefault();
  const input = document.getElementById("new-task-name");
  const name = input.value.trim();
  if (!name) return;
  const tagId = document.getElementById("new-task-tag").value;
  getMonth(currentYear, currentMonth).tasks.push({ id: makeId(), name, tagId });
  saveData();
  input.value = "";
  render();
});

// Month navigation
function changeMonth(step) {
  const d = new Date(currentYear, currentMonth + step, 1);
  currentYear = d.getFullYear();
  currentMonth = d.getMonth();
  render();
}
document.getElementById("prev-month").addEventListener("click", () => changeMonth(-1));
document.getElementById("next-month").addEventListener("click", () => changeMonth(1));

// ---- Start ----
render();
