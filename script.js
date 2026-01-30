// SECTION: State & utilities
const STORAGE_KEY = "habitTrackerData_v1";

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    console.error("Failed to load habit state", e);
    return null;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error("Failed to save habit state", e);
  }
}

function getTodayKey(date = new Date()) {
  return date.toISOString().slice(0, 10); // YYYY-MM-DD
}

function formatDisplayDate(date) {
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function formatWeekRange(startDate) {
  const end = new Date(startDate);
  end.setDate(startDate.getDate() + 6);

  const sameMonth = startDate.getMonth() === end.getMonth();

  const startPart = startDate.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

  const endPart = end.toLocaleDateString(undefined, {
    month: sameMonth ? undefined : "short",
    day: "numeric",
  });

  return `${startPart} – ${endPart}`;
}

// SECTION: Initial state
const initialData = {
  habits: [], // { id, name, createdAt }
  // completion[dateKey] = [habitId, habitId]
  completion: {},
};

let state = loadState() || initialData;

// When structure changes in the future we could migrate here
if (!state.habits) state.habits = [];
if (!state.completion) state.completion = {};

// SECTION: DOM references
const habitListEl = document.getElementById("habitList");
const habitFormEl = document.getElementById("habitForm");
const habitInputEl = document.getElementById("habitInput");
const todayDateEl = document.getElementById("todayDate");
const overallStreakEl = document.getElementById("overallStreak");

const calendarGridEl = document.getElementById("calendarGrid");
const weekLabelEl = document.getElementById("weekLabel");
const prevWeekBtn = document.getElementById("prevWeekBtn");
const nextWeekBtn = document.getElementById("nextWeekBtn");

const today = new Date();
let currentWeekStart = getStartOfWeek(today);

function getStartOfWeek(date) {
  const result = new Date(date);
  const day = result.getDay(); // 0-6 (Sun-Sat)
  const diff = result.getDate() - day; // start on Sunday
  result.setDate(diff);
  result.setHours(0, 0, 0, 0);
  return result;
}

// SECTION: Rendering - Habits
function renderHabits() {
  const dateKey = getTodayKey();
  const completedToday = new Set(state.completion[dateKey] || []);

  habitListEl.innerHTML = "";

  if (state.habits.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "No habits yet. Add your first one below.";
    empty.className = "panel__subtitle";
    habitListEl.appendChild(empty);
    return;
  }

  state.habits.forEach((habit) => {
    const li = document.createElement("li");
    li.className = "habit-item";
    if (completedToday.has(habit.id)) {
      li.classList.add("habit-item--completed");
    }
    li.dataset.habitId = habit.id;

    const main = document.createElement("div");
    main.className = "habit-item__main";

    const checkbox = document.createElement("div");
    checkbox.className = "habit-checkbox";
    checkbox.textContent = completedToday.has(habit.id) ? "✓" : "";

    const label = document.createElement("div");
    label.className = "habit-label";
    label.textContent = habit.name;

    main.appendChild(checkbox);
    main.appendChild(label);

    const meta = document.createElement("div");
    meta.className = "habit-meta";
    const created = new Date(habit.createdAt);
    meta.textContent = `Added ${formatDisplayDate(created)}`;

    li.appendChild(main);
    li.appendChild(meta);

    li.addEventListener("click", () => {
      toggleHabitForToday(habit.id);
    });

    habitListEl.appendChild(li);
  });
}

// SECTION: Rendering - Calendar
function renderCalendar() {
  calendarGridEl.innerHTML = "";

  // Update week label
  weekLabelEl.textContent = formatWeekRange(currentWeekStart);

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  for (let i = 0; i < 7; i++) {
    const date = new Date(currentWeekStart);
    date.setDate(currentWeekStart.getDate() + i);

    const dateKey = getTodayKey(date);
    const completedForDay = state.completion[dateKey] || [];
    const totalHabits = state.habits.length;

    const wrapper = document.createElement("div");
    wrapper.className = "calendar-day";
    if (getTodayKey(date) === getTodayKey(today)) {
      wrapper.classList.add("calendar-day--today");
    }

    const label = document.createElement("div");
    label.className = "calendar-day__label";
    label.textContent = dayNames[i];

    const cell = document.createElement("div");
    let completionLabel = "0";

    if (totalHabits > 0 && completedForDay.length > 0) {
      const ratio = completedForDay.length / totalHabits;
      if (ratio >= 0.99) {
        cell.className = "calendar-day__cell calendar-day__cell--full";
        completionLabel = "All";
      } else {
        cell.className = "calendar-day__cell calendar-day__cell--partial";
        completionLabel = `${completedForDay.length}/${totalHabits}`;
      }
    } else {
      cell.className = "calendar-day__cell";
    }

    const inner = document.createElement("div");
    inner.className = "calendar-day__cell-inner";
    inner.textContent = completionLabel;

    cell.appendChild(inner);
    wrapper.appendChild(label);
    wrapper.appendChild(cell);

    calendarGridEl.appendChild(wrapper);
  }
}

// SECTION: Derived metrics
function calculateOverallStreak() {
  // Streak of days where at least one habit is completed, ending today
  const todayKey = getTodayKey();
  let streak = 0;
  let date = new Date();

  while (true) {
    const key = getTodayKey(date);
    const completions = state.completion[key] || [];
    if (!completions.length) break;
    streak++;
    // Go back one day
    date.setDate(date.getDate() - 1);
    // Prevent infinite loop safety
    if (date.getTime() < new Date(2000, 0, 1).getTime()) break;
    if (key === todayKey && streak === 0) break;
  }

  return streak;
}

function renderMeta() {
  todayDateEl.textContent = formatDisplayDate(today);
  overallStreakEl.textContent = calculateOverallStreak();
}

// SECTION: Actions
function addHabit(name) {
  const trimmed = name.trim();
  if (!trimmed) return;

  const newHabit = {
    id: `habit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: trimmed,
    createdAt: new Date().toISOString(),
  };

  state.habits.push(newHabit);
  saveState(state);
  renderHabits();
  renderCalendar();
}

function toggleHabitForToday(habitId) {
  const dateKey = getTodayKey();
  const existing = state.completion[dateKey] || [];
  const index = existing.indexOf(habitId);

  if (index === -1) {
    existing.push(habitId);
  } else {
    existing.splice(index, 1);
  }

  state.completion[dateKey] = existing;
  saveState(state);
  renderHabits();
  renderCalendar();
  renderMeta();
}

// SECTION: Event handlers
habitFormEl.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = habitInputEl.value;
  if (!value.trim()) return;
  addHabit(value);
  habitInputEl.value = "";
  habitInputEl.focus();
});

prevWeekBtn.addEventListener("click", () => {
  const newStart = new Date(currentWeekStart);
  newStart.setDate(currentWeekStart.getDate() - 7);
  currentWeekStart = newStart;
  renderCalendar();
});

nextWeekBtn.addEventListener("click", () => {
  const newStart = new Date(currentWeekStart);
  newStart.setDate(currentWeekStart.getDate() + 7);
  currentWeekStart = newStart;
  renderCalendar();
});

// SECTION: Initial render
renderHabits();
renderCalendar();
renderMeta();
