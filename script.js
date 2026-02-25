// ===== Helpers =====
const $ = (id) => document.getElementById(id);

const storeKey = "todo_tasks_v1";

function uid() {
  return Math.random().toString(16).slice(2) + Date.now().toString(16);
}

function loadTasks() {
  try {
    return JSON.parse(localStorage.getItem(storeKey)) || [];
  } catch {
    return [];
  }
}

function saveTasks(tasks) {
  localStorage.setItem(storeKey, JSON.stringify(tasks));
}

function formatDue(dateStr, timeStr) {
  if (!dateStr && !timeStr) return "";
  const d = dateStr || "";
  const t = timeStr || "";
  return `${d}${t ? " " + t : ""}`.trim();
}

function toDateObj(dateStr, timeStr) {
  if (!dateStr) return null;
  const time = timeStr || "00:00";
  const dt = new Date(`${dateStr}T${time}:00`);
  return isNaN(dt.getTime()) ? null : dt;
}

function dueBadge(dateStr, timeStr, done) {
  if (done) return null;
  const dt = toDateObj(dateStr, timeStr);
  if (!dt) return null;

  const now = new Date();
  const diff = dt.getTime() - now.getTime(); // ms

  // overdue
  if (diff < -60000) return { text: "Overdue", cls: "overdue" };

  // within 24 hours
  if (diff <= 24 * 60 * 60 * 1000) return { text: "Due Soon", cls: "soon" };

  return { text: "Scheduled", cls: "due" };
}

// ===== App State =====
let tasks = loadTasks();
let filter = "all";

// ===== Elements =====
const taskForm = $("taskForm");
const taskText = $("taskText");
const taskDate = $("taskDate");
const taskTime = $("taskTime");
const taskList = $("taskList");
const emptyState = $("emptyState");
const countText = $("countText");
const clearDoneBtn = $("clearDone");
const clearAllBtn = $("clearAll");

const filterChips = Array.from(document.querySelectorAll(".chip"));

// ===== Render =====
function render() {
  // filter tasks
  let view = tasks.slice();
  if (filter === "active") view = view.filter(t => !t.done);
  if (filter === "done") view = view.filter(t => t.done);

  taskList.innerHTML = "";

  view.forEach(task => {
    const li = document.createElement("li");
    li.className = "item" + (task.done ? " done" : "");
    li.dataset.id = task.id;

    const badge = dueBadge(task.date, task.time, task.done);

    li.innerHTML = `
      <div class="check" title="Mark complete">${task.done ? "✓" : ""}</div>

      <div class="main">
        <div class="textRow">
          <div class="taskText" title="${escapeHtml(task.text)}">${escapeHtml(task.text)}</div>
          ${
            badge
              ? `<span class="badge ${badge.cls}">${badge.text}</span>`
              : ""
          }
        </div>
        <div class="meta">
          ${formatDue(task.date, task.time) ? `🗓️ ${formatDue(task.date, task.time)}` : "No date/time set"}
        </div>

        <div class="editBox" style="display:none;">
          <input class="editText" type="text" value="${escapeAttr(task.text)}" />
          <input class="editDate" type="date" value="${task.date || ""}" />
          <input class="editTime" type="time" value="${task.time || ""}" />
        </div>
      </div>

      <div class="actions">
        <button class="iconBtn edit" title="Edit">✏️</button>
        <button class="iconBtn del" title="Delete">🗑️</button>
        <button class="iconBtn save" title="Save" style="display:none;">✅</button>
        <button class="iconBtn cancel" title="Cancel" style="display:none;">↩️</button>
      </div>
    `;

    taskList.appendChild(li);
  });

  // count text
  const total = tasks.length;
  const done = tasks.filter(t => t.done).length;
  countText.textContent = `${total} task${total === 1 ? "" : "s"} • ${done} completed`;

  // empty state
  emptyState.style.display = view.length ? "none" : "block";

  // save
  saveTasks(tasks);
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
function escapeAttr(str) {
  return escapeHtml(str).replaceAll("\n", " ");
}

// ===== Actions =====
taskForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = taskText.value.trim();
  if (!text) return;

  tasks.unshift({
    id: uid(),
    text,
    date: taskDate.value || "",
    time: taskTime.value || "",
    done: false,
    createdAt: Date.now(),
  });

  taskText.value = "";
  taskDate.value = "";
  taskTime.value = "";

  render();
});

// list click handling (event delegation)
taskList.addEventListener("click", (e) => {
  const item = e.target.closest(".item");
  if (!item) return;

  const id = item.dataset.id;
  const tIndex = tasks.findIndex(t => t.id === id);
  if (tIndex === -1) return;

  // Toggle complete
  if (e.target.classList.contains("check")) {
    tasks[tIndex].done = !tasks[tIndex].done;
    render();
    return;
  }

  // Delete
  if (e.target.classList.contains("del")) {
    tasks.splice(tIndex, 1);
    render();
    return;
  }

  // Edit mode
  if (e.target.classList.contains("edit")) {
    enterEditMode(item);
    return;
  }

  // Save edit
  if (e.target.classList.contains("save")) {
    const editText = item.querySelector(".editText").value.trim();
    const editDate = item.querySelector(".editDate").value || "";
    const editTime = item.querySelector(".editTime").value || "";
    if (!editText) return;

    tasks[tIndex].text = editText;
    tasks[tIndex].date = editDate;
    tasks[tIndex].time = editTime;

    render();
    return;
  }

  // Cancel edit
  if (e.target.classList.contains("cancel")) {
    render();
    return;
  }
});

function enterEditMode(item) {
  // close any other edit mode by re-rendering first
  render();

  const editBox = item.querySelector(".editBox");
  const editBtn = item.querySelector(".edit");
  const delBtn = item.querySelector(".del");
  const saveBtn = item.querySelector(".save");
  const cancelBtn = item.querySelector(".cancel");

  editBox.style.display = "grid";
  editBtn.style.display = "none";
  delBtn.style.display = "none";
  saveBtn.style.display = "inline-flex";
  cancelBtn.style.display = "inline-flex";

  // focus text
  const inp = item.querySelector(".editText");
  inp.focus();
  inp.setSelectionRange(inp.value.length, inp.value.length);
}

clearDoneBtn.addEventListener("click", () => {
  tasks = tasks.filter(t => !t.done);
  render();
});

clearAllBtn.addEventListener("click", () => {
  tasks = [];
  render();
});

// filter chips
filterChips.forEach(btn => {
  btn.addEventListener("click", () => {
    filterChips.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    filter = btn.dataset.filter;
    render();
  });
});

// initial render
render();