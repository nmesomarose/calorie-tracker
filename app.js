// ==========================================
// NutriTrack — Calorie Tracker
// Vanilla JS with localStorage persistence
// ==========================================

(function () {
  'use strict';

  // ===== Constants =====
  const STORAGE_KEYS = {
    entries: 'nutritrack_entries',
    settings: 'nutritrack_settings',
  };

  const DEFAULT_SETTINGS = {
    calorieGoal: 2000,
    proteinGoal: 150,
    carbsGoal: 250,
    fatGoal: 65,
  };

  const MEAL_ORDER = ['breakfast', 'lunch', 'dinner', 'snacks'];
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  // ===== State =====
  let currentDate = getTodayString();
  let settings = loadSettings();

  // ===== Utility Functions =====
  function getTodayString() {
    return formatDateString(new Date());
  }

  function formatDateString(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseDate(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function formatDisplayDate(dateStr) {
    const date = parseDate(dateStr);
    const today = getTodayString();
    const yesterday = formatDateString(new Date(Date.now() - 86400000));
    const tomorrow = formatDateString(new Date(Date.now() + 86400000));

    let prefix = '';
    if (dateStr === today) prefix = 'Today — ';
    else if (dateStr === yesterday) prefix = 'Yesterday — ';
    else if (dateStr === tomorrow) prefix = 'Tomorrow — ';

    const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][date.getDay()];
    return `${prefix}${dayName}, ${MONTH_NAMES[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
  }

  // ===== LocalStorage =====
  function loadEntries() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.entries);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveEntries(entries) {
    localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(entries));
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.settings);
      return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings(s) {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(s));
  }

  function getEntriesForDate(dateStr) {
    const all = loadEntries();
    return all[dateStr] || [];
  }

  function setEntriesForDate(dateStr, entries) {
    const all = loadEntries();
    if (entries.length === 0) {
      delete all[dateStr];
    } else {
      all[dateStr] = entries;
    }
    saveEntries(all);
  }

  // ===== DOM References =====
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const dom = {
    headerDate: $('#header-date'),
    btnPrevDay: $('#btn-prev-day'),
    btnNextDay: $('#btn-next-day'),
    btnToday: $('#btn-today'),
    btnSettings: $('#btn-settings'),
    btnAddEntry: $('#btn-add-entry'),

    ringProgress: $('#ring-progress'),
    ringCalories: $('#ring-calories'),
    ringRemaining: $('#ring-remaining'),

    macroProtein: $('#macro-protein'),
    macroCarbs: $('#macro-carbs'),
    macroFat: $('#macro-fat'),
    macroProteinGoal: $('#macro-protein-goal'),
    macroCarbsGoal: $('#macro-carbs-goal'),
    macroFatGoal: $('#macro-fat-goal'),
    barProtein: $('#bar-protein'),
    barCarbs: $('#bar-carbs'),
    barFat: $('#bar-fat'),

    mealGroups: $('#meal-groups'),
    emptyState: $('#empty-state'),
    weeklyChart: $('#weekly-chart'),

    // Modals
    modalAdd: $('#modal-add'),
    formAddFood: $('#form-add-food'),
    btnCloseAdd: $('#btn-close-add'),

    modalEdit: $('#modal-edit'),
    formEditFood: $('#form-edit-food'),
    btnCloseEdit: $('#btn-close-edit'),
    btnDeleteFood: $('#btn-delete-food'),

    modalSettings: $('#modal-settings'),
    formSettings: $('#form-settings'),
    btnCloseSettings: $('#btn-close-settings'),
    btnExportData: $('#btn-export-data'),
    btnClearData: $('#btn-clear-data'),

    toast: $('#toast'),
    toastIcon: $('#toast-icon'),
    toastMsg: $('#toast-msg'),
  };

  // ===== Toast =====
  let toastTimer = null;

  function showToast(msg, icon = '✅') {
    clearTimeout(toastTimer);
    dom.toastIcon.textContent = icon;
    dom.toastMsg.textContent = msg;
    dom.toast.classList.add('show');
    toastTimer = setTimeout(() => dom.toast.classList.remove('show'), 2800);
  }

  // ===== Modal Management =====
  function openModal(modalEl) {
    modalEl.classList.add('active');
    document.body.style.overflow = 'hidden';
    // Focus first input
    setTimeout(() => {
      const firstInput = modalEl.querySelector('input, select');
      if (firstInput) firstInput.focus();
    }, 200);
  }

  function closeModal(modalEl) {
    modalEl.classList.remove('active');
    document.body.style.overflow = '';
  }

  function closeAllModals() {
    $$('.modal-overlay').forEach((m) => closeModal(m));
  }

  // ===== Render Functions =====
  function render() {
    renderHeader();
    renderSummary();
    renderMeals();
    renderWeeklyChart();
  }

  function renderHeader() {
    dom.headerDate.textContent = formatDisplayDate(currentDate);
  }

  function renderSummary() {
    const entries = getEntriesForDate(currentDate);
    const totals = calculateTotals(entries);

    // Update calorie ring
    const circumference = 2 * Math.PI * 78; // r=78
    const pct = Math.min(totals.calories / settings.calorieGoal, 1.2);
    const offset = circumference - pct * circumference;
    dom.ringProgress.style.strokeDasharray = circumference;
    dom.ringProgress.style.strokeDashoffset = Math.max(offset, 0);

    // Animate number
    animateNumber(dom.ringCalories, totals.calories);

    const remaining = settings.calorieGoal - totals.calories;
    if (remaining > 0) {
      dom.ringRemaining.textContent = `${remaining} left`;
      dom.ringRemaining.style.color = '';
    } else if (remaining === 0) {
      dom.ringRemaining.textContent = 'Goal reached!';
      dom.ringRemaining.style.color = 'var(--accent-green)';
    } else {
      dom.ringRemaining.textContent = `${Math.abs(remaining)} over`;
      dom.ringRemaining.style.color = '#ef4444';
    }

    // Macros
    dom.macroProtein.textContent = Math.round(totals.protein);
    dom.macroCarbs.textContent = Math.round(totals.carbs);
    dom.macroFat.textContent = Math.round(totals.fat);

    dom.macroProteinGoal.textContent = settings.proteinGoal;
    dom.macroCarbsGoal.textContent = settings.carbsGoal;
    dom.macroFatGoal.textContent = settings.fatGoal;

    const proteinPct = settings.proteinGoal > 0 ? Math.min((totals.protein / settings.proteinGoal) * 100, 100) : 0;
    const carbsPct = settings.carbsGoal > 0 ? Math.min((totals.carbs / settings.carbsGoal) * 100, 100) : 0;
    const fatPct = settings.fatGoal > 0 ? Math.min((totals.fat / settings.fatGoal) * 100, 100) : 0;

    dom.barProtein.style.width = proteinPct + '%';
    dom.barCarbs.style.width = carbsPct + '%';
    dom.barFat.style.width = fatPct + '%';
  }

  function calculateTotals(entries) {
    return entries.reduce(
      (acc, e) => {
        acc.calories += e.calories || 0;
        acc.protein += e.protein || 0;
        acc.carbs += e.carbs || 0;
        acc.fat += e.fat || 0;
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }

  function animateNumber(el, target) {
    const current = parseInt(el.textContent) || 0;
    if (current === target) return;

    const duration = 500;
    const start = performance.now();
    const diff = target - current;

    function step(timestamp) {
      const elapsed = timestamp - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      el.textContent = Math.round(current + diff * eased);
      if (progress < 1) requestAnimationFrame(step);
    }

    requestAnimationFrame(step);
  }

  function renderMeals() {
    const entries = getEntriesForDate(currentDate);
    let hasEntries = false;

    MEAL_ORDER.forEach((meal) => {
      const mealEntries = entries.filter((e) => e.meal === meal);
      const container = $(`#entries-${meal}`);
      const countEl = $(`#count-${meal}`);
      const calsEl = $(`#cals-${meal}`);

      countEl.textContent = `${mealEntries.length} item${mealEntries.length !== 1 ? 's' : ''}`;

      const mealCals = mealEntries.reduce((sum, e) => sum + (e.calories || 0), 0);
      calsEl.textContent = `${mealCals} kcal`;

      container.innerHTML = '';

      mealEntries.forEach((entry) => {
        hasEntries = true;
        const el = createEntryElement(entry);
        container.appendChild(el);
      });
    });

    // Toggle empty state
    if (hasEntries) {
      dom.emptyState.classList.add('hidden');
    } else {
      dom.emptyState.classList.remove('hidden');
    }
  }

  function createEntryElement(entry) {
    const div = document.createElement('div');
    div.className = 'entry-item';
    div.dataset.id = entry.id;

    const p = (v) => (v ? Math.round(v) : 0);

    let detailsHtml = '';
    if (entry.protein || entry.carbs || entry.fat) {
      detailsHtml = `
        <div class="entry-details">
          <span class="entry-detail"><span class="entry-detail-dot dot-protein"></span>${p(entry.protein)}g P</span>
          <span class="entry-detail"><span class="entry-detail-dot dot-carbs"></span>${p(entry.carbs)}g C</span>
          <span class="entry-detail"><span class="entry-detail-dot dot-fat"></span>${p(entry.fat)}g F</span>
        </div>
      `;
    }

    const servingHtml = entry.serving ? `<span class="entry-serving">${escapeHtml(entry.serving)}</span>` : '';

    div.innerHTML = `
      <div class="entry-left">
        <span class="entry-name">${escapeHtml(entry.name)}</span>
        ${detailsHtml}
        ${servingHtml}
      </div>
      <div class="entry-right">
        <span class="entry-calories">${entry.calories}<span class="entry-kcal"> kcal</span></span>
      </div>
    `;

    div.addEventListener('click', () => openEditModal(entry));

    return div;
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ===== Weekly Chart =====
  function renderWeeklyChart() {
    dom.weeklyChart.innerHTML = '';

    const today = new Date();
    const todayStr = getTodayString();
    const days = [];

    // Get last 7 days
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      days.push({
        dateStr: formatDateString(d),
        label: DAY_NAMES[d.getDay()],
        isToday: formatDateString(d) === todayStr,
      });
    }

    // Calculate max for scaling
    const allEntries = loadEntries();
    let maxCals = settings.calorieGoal;
    days.forEach((day) => {
      const totals = calculateTotals(allEntries[day.dateStr] || []);
      if (totals.calories > maxCals) maxCals = totals.calories;
    });

    const barMaxHeight = 100; // px

    days.forEach((day) => {
      const totals = calculateTotals(allEntries[day.dateStr] || []);
      const height = maxCals > 0 ? (totals.calories / maxCals) * barMaxHeight : 0;

      const col = document.createElement('div');
      col.className = 'chart-day';

      const barContainer = document.createElement('div');
      barContainer.className = 'chart-bar-container';

      // Goal line
      const goalLineTop = maxCals > 0 ? (1 - settings.calorieGoal / maxCals) * barMaxHeight : 0;
      if (goalLineTop > 0 && goalLineTop < barMaxHeight) {
        const goalLine = document.createElement('div');
        goalLine.className = 'chart-goal-line';
        goalLine.style.top = goalLineTop + 'px';
        barContainer.appendChild(goalLine);
      }

      const bar = document.createElement('div');
      bar.className = 'chart-bar' + (day.isToday ? ' today' : '');
      bar.style.height = '0px';

      // Value label
      if (totals.calories > 0) {
        const valLabel = document.createElement('span');
        valLabel.className = 'chart-bar-value';
        valLabel.textContent = totals.calories;
        bar.appendChild(valLabel);
      }

      barContainer.appendChild(bar);

      const label = document.createElement('span');
      label.className = 'chart-label' + (day.isToday ? ' today-label' : '');
      label.textContent = day.label;

      col.appendChild(barContainer);
      col.appendChild(label);
      dom.weeklyChart.appendChild(col);

      // Animate bar height
      requestAnimationFrame(() => {
        setTimeout(() => {
          bar.style.height = Math.max(height, totals.calories > 0 ? 4 : 0) + 'px';
        }, 100);
      });
    });
  }

  // ===== Add Food =====
  function openAddModal() {
    dom.formAddFood.reset();
    // Auto-select meal based on time
    const hour = new Date().getHours();
    let meal = 'snacks';
    if (hour >= 5 && hour < 11) meal = 'breakfast';
    else if (hour >= 11 && hour < 15) meal = 'lunch';
    else if (hour >= 15 && hour < 21) meal = 'dinner';
    $('#select-meal').value = meal;

    openModal(dom.modalAdd);
  }

  function handleAddFood(e) {
    e.preventDefault();

    const name = $('#input-food-name').value.trim();
    const calories = parseInt($('#input-calories').value) || 0;
    const meal = $('#select-meal').value;
    const protein = parseFloat($('#input-protein').value) || 0;
    const carbs = parseFloat($('#input-carbs').value) || 0;
    const fat = parseFloat($('#input-fat').value) || 0;
    const serving = $('#input-serving').value.trim();

    if (!name || calories < 0) return;

    const entry = {
      id: generateId(),
      name,
      calories,
      meal,
      protein,
      carbs,
      fat,
      serving,
      timestamp: Date.now(),
    };

    const entries = getEntriesForDate(currentDate);
    entries.push(entry);
    setEntriesForDate(currentDate, entries);

    closeModal(dom.modalAdd);
    render();
    showToast(`${name} added`, '🍽️');
  }

  // ===== Edit Food =====
  function openEditModal(entry) {
    $('#edit-entry-id').value = entry.id;
    $('#edit-food-name').value = entry.name;
    $('#edit-calories').value = entry.calories;
    $('#edit-meal').value = entry.meal;
    $('#edit-protein').value = entry.protein || '';
    $('#edit-carbs').value = entry.carbs || '';
    $('#edit-fat').value = entry.fat || '';
    $('#edit-serving').value = entry.serving || '';

    openModal(dom.modalEdit);
  }

  function handleEditFood(e) {
    e.preventDefault();

    const id = $('#edit-entry-id').value;
    const name = $('#edit-food-name').value.trim();
    const calories = parseInt($('#edit-calories').value) || 0;
    const meal = $('#edit-meal').value;
    const protein = parseFloat($('#edit-protein').value) || 0;
    const carbs = parseFloat($('#edit-carbs').value) || 0;
    const fat = parseFloat($('#edit-fat').value) || 0;
    const serving = $('#edit-serving').value.trim();

    if (!name || calories < 0) return;

    const entries = getEntriesForDate(currentDate);
    const idx = entries.findIndex((e) => e.id === id);
    if (idx === -1) return;

    entries[idx] = {
      ...entries[idx],
      name,
      calories,
      meal,
      protein,
      carbs,
      fat,
      serving,
    };

    setEntriesForDate(currentDate, entries);
    closeModal(dom.modalEdit);
    render();
    showToast('Entry updated', '✏️');
  }

  function handleDeleteFood() {
    const id = $('#edit-entry-id').value;
    let entries = getEntriesForDate(currentDate);
    entries = entries.filter((e) => e.id !== id);
    setEntriesForDate(currentDate, entries);
    closeModal(dom.modalEdit);
    render();
    showToast('Entry deleted', '🗑️');
  }

  // ===== Settings =====
  function openSettingsModal() {
    $('#setting-calorie-goal').value = settings.calorieGoal;
    $('#setting-protein-goal').value = settings.proteinGoal;
    $('#setting-carbs-goal').value = settings.carbsGoal;
    $('#setting-fat-goal').value = settings.fatGoal;
    openModal(dom.modalSettings);
  }

  function handleSaveSettings(e) {
    e.preventDefault();

    settings.calorieGoal = parseInt($('#setting-calorie-goal').value) || 2000;
    settings.proteinGoal = parseInt($('#setting-protein-goal').value) || 150;
    settings.carbsGoal = parseInt($('#setting-carbs-goal').value) || 250;
    settings.fatGoal = parseInt($('#setting-fat-goal').value) || 65;

    saveSettings(settings);
    closeModal(dom.modalSettings);
    render();
    showToast('Settings saved', '⚙️');
  }

  function handleExportData() {
    const data = {
      entries: loadEntries(),
      settings: settings,
      exportDate: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nutritrack-export-${getTodayString()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Data exported', '📦');
  }

  function handleClearData() {
    if (confirm('Are you sure you want to delete ALL your tracking data? This cannot be undone.')) {
      localStorage.removeItem(STORAGE_KEYS.entries);
      closeModal(dom.modalSettings);
      render();
      showToast('All data cleared', '🗑️');
    }
  }

  // ===== Day Navigation =====
  function navigateDay(offset) {
    const d = parseDate(currentDate);
    d.setDate(d.getDate() + offset);
    currentDate = formatDateString(d);
    render();
  }

  function goToToday() {
    currentDate = getTodayString();
    render();
  }

  // ===== Meal Group Toggle =====
  function initMealToggles() {
    MEAL_ORDER.forEach((meal) => {
      const header = $(`#meal-header-${meal}`);
      const entries = $(`#entries-${meal}`);

      header.addEventListener('click', () => {
        const expanded = header.getAttribute('aria-expanded') === 'true';
        header.setAttribute('aria-expanded', !expanded);
        entries.classList.toggle('collapsed', expanded);
      });
    });
  }

  // ===== Event Listeners =====
  function bindEvents() {
    // Navigation
    dom.btnPrevDay.addEventListener('click', () => navigateDay(-1));
    dom.btnNextDay.addEventListener('click', () => navigateDay(1));
    dom.btnToday.addEventListener('click', goToToday);

    // Add food
    dom.btnAddEntry.addEventListener('click', openAddModal);
    dom.formAddFood.addEventListener('submit', handleAddFood);
    dom.btnCloseAdd.addEventListener('click', () => closeModal(dom.modalAdd));

    // Edit food
    dom.formEditFood.addEventListener('submit', handleEditFood);
    dom.btnDeleteFood.addEventListener('click', handleDeleteFood);
    dom.btnCloseEdit.addEventListener('click', () => closeModal(dom.modalEdit));

    // Settings
    dom.btnSettings.addEventListener('click', openSettingsModal);
    dom.formSettings.addEventListener('submit', handleSaveSettings);
    dom.btnCloseSettings.addEventListener('click', () => closeModal(dom.modalSettings));
    dom.btnExportData.addEventListener('click', handleExportData);
    dom.btnClearData.addEventListener('click', handleClearData);

    // Close modals on overlay click
    $$('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeModal(overlay);
      });
    });

    // Close modals on Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAllModals();
    });

    // Meal toggles
    initMealToggles();
  }

  // ===== Init =====
  function init() {
    bindEvents();
    render();
  }

  // Start the app
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
