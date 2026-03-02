/* ═══════════════════════════════════════════════
   SMART HABIT TRACKER — script.js
   LocalStorage · Chart.js · Rule-based AI
   ═══════════════════════════════════════════════ */

// ─────────────────────────────────────────────
// CONSTANTS & HELPERS
// ─────────────────────────────────────────────

const STORAGE_KEYS = {
  HABITS:    'sht_habits',
  DAILY:     'sht_daily',    // { [dateStr]: { mood, energy, completed: [id,...] } }
  STREAKS:   'sht_streaks',  // { [habitId]: { current, longest } }
  SETTINGS:  'sht_settings',
};

const dateStr   = (d = new Date()) => d.toISOString().split('T')[0];
const TODAY     = dateStr();

const load = key => JSON.parse(localStorage.getItem(key) || 'null');
const save = (key, val) => localStorage.setItem(key, JSON.stringify(val));

// ─────────────────────────────────────────────
// STATE
// ─────────────────────────────────────────────

let state = {
  habits:  load(STORAGE_KEYS.HABITS)  || [],
  daily:   load(STORAGE_KEYS.DAILY)   || {},
  streaks: load(STORAGE_KEYS.STREAKS) || {},
};

// Ensure today's entry exists
if (!state.daily[TODAY]) {
  state.daily[TODAY] = { mood: 5, energy: 5, completed: [] };
  save(STORAGE_KEYS.DAILY, state.daily);
}

// ─────────────────────────────────────────────
// CHART INSTANCES (kept for destroy on re-render)
// ─────────────────────────────────────────────
let charts = {};

// ─────────────────────────────────────────────
// SVG GRADIENT DEF (injected once)
// ─────────────────────────────────────────────
function injectSVGDefs() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  svg.innerHTML = `<defs>
    <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#7c6aff"/>
      <stop offset="100%" stop-color="#00e5c4"/>
    </linearGradient>
  </defs>`;
  document.body.prepend(svg);
}

// ─────────────────────────────────────────────
// NAVIGATION
// ─────────────────────────────────────────────
function initNav() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const page = btn.dataset.page;
      // Switch active buttons
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      // Switch pages
      document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
      document.getElementById('page-' + page).classList.add('active');
      // Lazy-render
      if (page === 'analytics') renderCharts();
      if (page === 'ai')        renderAI();
    });
  });
}

// ─────────────────────────────────────────────
// DATE DISPLAY
// ─────────────────────────────────────────────
function renderDate() {
  const now = new Date();
  document.getElementById('today-date').textContent =
    now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  document.getElementById('today-day').textContent =
    now.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();
}

// ─────────────────────────────────────────────
// STREAK CALCULATION
// ─────────────────────────────────────────────
function recalcStreak(habitId) {
  const today    = new Date();
  let current    = 0;
  let longest    = state.streaks[habitId]?.longest || 0;
  let consecutive = 0;

  // Walk backwards up to 365 days
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const ds  = dateStr(d);
    const day = state.daily[ds];
    const done = day?.completed?.includes(habitId);
    if (done) {
      consecutive++;
      if (i === 0 || consecutive > 0) current = i === 0 ? consecutive : current;
    } else {
      if (i === 0) { consecutive = 0; current = 0; }
      else break;
    }
  }

  longest = Math.max(longest, current);
  state.streaks[habitId] = { current, longest };
  save(STORAGE_KEYS.STREAKS, state.streaks);
  return current;
}

// ─────────────────────────────────────────────
// PRODUCTIVITY SCORE  (0–100)
// ─────────────────────────────────────────────
function calcScore(dateKey = TODAY) {
  const day = state.daily[dateKey];
  if (!day) return null;
  const total     = state.habits.length;
  if (total === 0) return null;
  const completed = day.completed.length;
  const habitPct  = (completed / total) * 60;      // 60 pts from habits
  const moodPts   = ((day.mood || 5) / 10) * 20;   // 20 pts from mood
  const energyPts = ((day.energy || 5) / 10) * 20; // 20 pts from energy
  return Math.round(habitPct + moodPts + energyPts);
}

// ─────────────────────────────────────────────
// MOTIVATIONAL MESSAGES
// ─────────────────────────────────────────────
const MOTIVES = [
  "Every streak starts with a single check. ✓",
  "Small habits, massive results. Keep going.",
  "Your future self is watching. Make them proud.",
  "Consistency beats intensity — every time.",
  "Progress, not perfection. One day at a time.",
  "The habit you build today shapes tomorrow.",
  "Champions aren't born — they're built daily.",
];

function getMotivation() {
  const score = calcScore();
  if (score === null) return MOTIVES[0];
  if (score >= 80) return "🏆 Incredible day! You're in the top tier of performers.";
  if (score >= 60) return "⚡ Great momentum today! Push through to 80+.";
  if (score >= 40) return "🌱 Solid effort. Check a few more habits to level up!";
  return MOTIVES[Math.floor(Math.random() * MOTIVES.length)];
}

// ─────────────────────────────────────────────
// DASHBOARD RENDER
// ─────────────────────────────────────────────
function renderDashboard() {
  const today = state.daily[TODAY];
  const total = state.habits.length;
  const done  = today.completed.length;
  const pct   = total > 0 ? Math.round((done / total) * 100) : 0;

  // Completion ring
  const circumference = 2 * Math.PI * 32; // r=32
  const offset = circumference - (pct / 100) * circumference;
  document.getElementById('ring-completion').style.strokeDashoffset = offset;
  document.getElementById('label-completion').textContent = pct + '%';

  // Global streak (max across habits)
  const maxStreak = state.habits.reduce((m, h) => {
    return Math.max(m, state.streaks[h.id]?.current || 0);
  }, 0);
  document.getElementById('label-streak').textContent = maxStreak;

  // Score
  const score = calcScore();
  document.getElementById('label-score').textContent = score ?? '—';

  // Motive
  document.getElementById('motive-text').textContent = getMotivation();

  // Sliders restored
  document.getElementById('mood-slider').value = today.mood;
  document.getElementById('energy-slider').value = today.energy;
  document.getElementById('mood-val').textContent = today.mood;
  document.getElementById('energy-val').textContent = today.energy;

  // Badges
  renderBadges(pct, maxStreak, score);
}

// ─────────────────────────────────────────────
// BADGES
// ─────────────────────────────────────────────
function renderBadges(pct, streak, score) {
  const badges = document.querySelectorAll('#badge-row .badge');
  const checks = [
    state.habits.length >= 1,             // 🌱 first habit
    streak >= 3,                           // 🔥 3-day streak
    streak >= 7,                           // ⚡ 7-day
    score !== null && score >= 80,         // 🏆 score > 80
    streak >= 30,                          // 🌙 30-day
    pct === 100 && state.habits.length > 0 // 💎 all done
  ];
  badges.forEach((b, i) => {
    b.classList.toggle('unlocked', checks[i]);
    b.classList.toggle('locked', !checks[i]);
  });
}

// ─────────────────────────────────────────────
// HABITS RENDER
// ─────────────────────────────────────────────
function renderHabits() {
  const list  = document.getElementById('habit-list');
  const empty = document.getElementById('empty-habits');
  const today = state.daily[TODAY];

  list.innerHTML = '';

  if (state.habits.length === 0) {
    list.style.display = 'none';
    empty.style.display = 'block';
    document.getElementById('habits-count').textContent = '0 habits';
    return;
  }

  list.style.display = 'flex';
  empty.style.display = 'none';
  document.getElementById('habits-count').textContent =
    state.habits.length + ' habit' + (state.habits.length !== 1 ? 's' : '');

  state.habits.forEach(habit => {
    const isDone  = today.completed.includes(habit.id);
    const streak  = state.streaks[habit.id]?.current || 0;

    // Calculate completion rate over last 7 days for progress bar
    let weekDone = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const ds = dateStr(d);
      if (state.daily[ds]?.completed?.includes(habit.id)) weekDone++;
    }
    const weekPct = Math.round((weekDone / 7) * 100);

    const item = document.createElement('div');
    item.className = 'habit-item' + (isDone ? ' done' : '');
    item.innerHTML = `
      <div class="habit-check ${isDone ? 'checked' : ''}" data-id="${habit.id}"></div>
      <span class="habit-icon">${habit.icon}</span>
      <span class="habit-name">${habit.name}</span>
      <span class="habit-streak">${streak > 0 ? '🔥' + streak : '–'}</span>
      <button class="habit-delete" data-id="${habit.id}" title="Delete">×</button>
      <div class="habit-progress-bar" style="width:${weekPct}%"></div>
    `;

    // Toggle completion
    item.querySelector('.habit-check').addEventListener('click', () => toggleHabit(habit.id));

    // Delete
    item.querySelector('.habit-delete').addEventListener('click', e => {
      e.stopPropagation();
      deleteHabit(habit.id);
    });

    list.appendChild(item);
  });
}

// ─────────────────────────────────────────────
// TOGGLE HABIT COMPLETION
// ─────────────────────────────────────────────
function toggleHabit(id) {
  const today = state.daily[TODAY];
  const idx   = today.completed.indexOf(id);
  if (idx === -1) {
    today.completed.push(id);
  } else {
    today.completed.splice(idx, 1);
  }
  recalcStreak(id);
  save(STORAGE_KEYS.DAILY, state.daily);
  renderHabits();
  renderDashboard();
}

// ─────────────────────────────────────────────
// ADD HABIT
// ─────────────────────────────────────────────
let selectedIcon = '🎯';

function initModal() {
  const overlay = document.getElementById('modal-overlay');
  const fab     = document.getElementById('fab');

  fab.addEventListener('click', () => {
    overlay.classList.add('open');
    document.getElementById('habit-name').focus();
  });

  document.getElementById('modal-cancel').addEventListener('click', closeModal);
  overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });

  // Icon picker
  document.querySelectorAll('#icon-picker span').forEach(sp => {
    sp.addEventListener('click', () => {
      document.querySelectorAll('#icon-picker span').forEach(s => s.classList.remove('selected'));
      sp.classList.add('selected');
      selectedIcon = sp.dataset.icon;
    });
  });
  // Default selected
  document.querySelector('#icon-picker span[data-icon="🎯"]').classList.add('selected');

  document.getElementById('modal-add').addEventListener('click', addHabit);

  // Enter key
  document.getElementById('habit-name').addEventListener('keydown', e => {
    if (e.key === 'Enter') addHabit();
  });
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  document.getElementById('habit-name').value = '';
}

function addHabit() {
  const name = document.getElementById('habit-name').value.trim();
  if (!name) return;

  const habit = {
    id:        Date.now().toString(),
    name,
    icon:      selectedIcon,
    createdAt: TODAY,
  };

  state.habits.push(habit);
  state.streaks[habit.id] = { current: 0, longest: 0 };
  save(STORAGE_KEYS.HABITS, state.habits);
  save(STORAGE_KEYS.STREAKS, state.streaks);

  closeModal();
  renderHabits();
  renderDashboard();
}

function deleteHabit(id) {
  state.habits = state.habits.filter(h => h.id !== id);
  // Remove from today's completion
  state.daily[TODAY].completed = state.daily[TODAY].completed.filter(cid => cid !== id);
  delete state.streaks[id];
  save(STORAGE_KEYS.HABITS, state.habits);
  save(STORAGE_KEYS.DAILY, state.daily);
  save(STORAGE_KEYS.STREAKS, state.streaks);
  renderHabits();
  renderDashboard();
}

// ─────────────────────────────────────────────
// MOOD / ENERGY SLIDERS
// ─────────────────────────────────────────────
function initSliders() {
  const mSlider = document.getElementById('mood-slider');
  const eSlider = document.getElementById('energy-slider');

  mSlider.addEventListener('input', () => {
    document.getElementById('mood-val').textContent = mSlider.value;
  });
  eSlider.addEventListener('input', () => {
    document.getElementById('energy-val').textContent = eSlider.value;
  });

  document.getElementById('save-checkin').addEventListener('click', () => {
    state.daily[TODAY].mood   = parseInt(mSlider.value);
    state.daily[TODAY].energy = parseInt(eSlider.value);
    save(STORAGE_KEYS.DAILY, state.daily);
    renderDashboard();
    // Visual feedback
    const btn = document.getElementById('save-checkin');
    const orig = btn.textContent;
    btn.textContent = '✓ Saved!';
    setTimeout(() => (btn.textContent = orig), 1500);
  });
}

// ─────────────────────────────────────────────
// CHART.JS SETUP
// ─────────────────────────────────────────────
const CHART_DEFAULTS = {
  color: '#6b7280',
  plugins: {
    legend: { labels: { color: '#6b7280', font: { family: 'DM Sans', size: 12 } } },
  },
  scales: {
    x: { ticks: { color: '#6b7280' }, grid: { color: 'rgba(255,255,255,.05)' } },
    y: { ticks: { color: '#6b7280' }, grid: { color: 'rgba(255,255,255,.05)' }, beginAtZero: true },
  },
};

function destroyChart(key) {
  if (charts[key]) { charts[key].destroy(); delete charts[key]; }
}

function getLast7Days() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { ds: dateStr(d), label: d.toLocaleDateString('en-US', { weekday: 'short' }) };
  });
}

function getLast30Days() {
  return Array.from({ length: 30 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (29 - i));
    return { ds: dateStr(d), label: d.getDate().toString() };
  });
}

function renderCharts() {
  const total = state.habits.length;

  // ── Weekly completion ──
  destroyChart('weekly');
  const week   = getLast7Days();
  const wData  = week.map(({ ds }) => {
    const day = state.daily[ds];
    if (!day || total === 0) return 0;
    return Math.round((day.completed.length / total) * 100);
  });
  charts.weekly = new Chart(document.getElementById('chart-weekly'), {
    type: 'bar',
    data: {
      labels: week.map(w => w.label),
      datasets: [{
        label: 'Completion %',
        data: wData,
        backgroundColor: 'rgba(124,106,255,.6)',
        borderColor: '#7c6aff',
        borderWidth: 1,
        borderRadius: 8,
      }],
    },
    options: { ...CHART_DEFAULTS, plugins: { ...CHART_DEFAULTS.plugins }, scales: CHART_DEFAULTS.scales },
  });

  // ── Mood vs Productivity ──
  destroyChart('mood');
  const moodData  = week.map(({ ds }) => state.daily[ds]?.mood   || 0);
  const scoreData = week.map(({ ds }) => calcScore(ds) || 0);
  charts.mood = new Chart(document.getElementById('chart-mood'), {
    type: 'line',
    data: {
      labels: week.map(w => w.label),
      datasets: [
        {
          label: 'Mood',
          data: moodData,
          borderColor: '#ff6b9d',
          backgroundColor: 'rgba(255,107,157,.15)',
          tension: .4, fill: true, pointRadius: 4,
        },
        {
          label: 'Productivity',
          data: scoreData,
          borderColor: '#00e5c4',
          backgroundColor: 'rgba(0,229,196,.08)',
          tension: .4, fill: true, pointRadius: 4,
          yAxisID: 'y2',
        },
      ],
    },
    options: {
      ...CHART_DEFAULTS,
      scales: {
        x: CHART_DEFAULTS.scales.x,
        y:  { ...CHART_DEFAULTS.scales.y, max: 10 },
        y2: { ...CHART_DEFAULTS.scales.y, position: 'right', max: 100, grid: { display: false } },
      },
    },
  });

  // ── Monthly productivity ──
  destroyChart('monthly');
  const month    = getLast30Days();
  const mthData  = month.map(({ ds }) => calcScore(ds) || 0);
  const gradient = document.getElementById('chart-monthly').getContext('2d').createLinearGradient(0, 0, 0, 200);
  gradient.addColorStop(0, 'rgba(124,106,255,.45)');
  gradient.addColorStop(1, 'rgba(124,106,255,.02)');
  charts.monthly = new Chart(document.getElementById('chart-monthly'), {
    type: 'line',
    data: {
      labels: month.map(m => m.label),
      datasets: [{
        label: 'Score',
        data: mthData,
        borderColor: '#7c6aff',
        backgroundColor: gradient,
        tension: .4, fill: true, pointRadius: 2,
      }],
    },
    options: { ...CHART_DEFAULTS, scales: CHART_DEFAULTS.scales },
  });
}

// ─────────────────────────────────────────────
// AI ANALYZER
// ─────────────────────────────────────────────
function analyzeAI() {
  const insights = [];
  const week      = getLast7Days();
  const total     = state.habits.length;

  // Collect data
  const weekData = week.map(({ ds }) => {
    const day = state.daily[ds] || { mood: 0, energy: 0, completed: [] };
    return {
      ds,
      mood:     day.mood   || 0,
      energy:   day.energy || 0,
      score:    calcScore(ds) || 0,
      pct:      total > 0 ? Math.round((day.completed.length / total) * 100) : 0,
    };
  });

  // ── Insight 1: Mood correlation ──
  const highMoodDays  = weekData.filter(d => d.mood >= 7);
  const highMoodScore = highMoodDays.length
    ? Math.round(highMoodDays.reduce((s, d) => s + d.score, 0) / highMoodDays.length)
    : null;

  if (highMoodScore !== null) {
    insights.push({
      badge: 'Mood Analysis',
      title: 'Mood ↔ Productivity Link',
      text: `On days when your mood is 7+, your average productivity score is ${highMoodScore}/100. ${
        highMoodScore >= 70
          ? 'High mood strongly boosts your habit completion!'
          : 'Even on good mood days there's room to improve. Try setting a morning routine.'
      }`,
    });
  }

  // ── Insight 2: Energy correlation ──
  const highEnergyDays = weekData.filter(d => d.energy >= 7);
  if (highEnergyDays.length > 0) {
    const avgPct = Math.round(
      highEnergyDays.reduce((s, d) => s + d.pct, 0) / highEnergyDays.length
    );
    insights.push({
      badge: 'Energy Insight',
      title: 'You Are Most Productive When Energy is High',
      text: `When your energy level is 7 or above, you complete an average of ${avgPct}% of your habits. Protect your energy with good sleep and nutrition.`,
    });
  }

  // ── Insight 3: Predicted score ──
  const scores = weekData.map(d => d.score).filter(s => s > 0);
  if (scores.length >= 3) {
    const avg   = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    const trend = scores[scores.length - 1] - scores[0];
    const pred  = Math.min(100, Math.max(0, avg + Math.round(trend * 0.3)));
    insights.push({
      badge: 'Prediction',
      title: 'Tomorrow\'s Productivity Forecast',
      text: `Based on your recent trend (${trend >= 0 ? '↑' : '↓'} ${Math.abs(trend)} pts), your predicted score for tomorrow is:`,
      score: pred,
    });
  }

  // ── Insight 4: Best study time (based on which habits are consistently done) ──
  const longestStreak = state.habits.reduce((best, h) => {
    const s = state.streaks[h.id]?.longest || 0;
    return s > best.s ? { s, name: h.name, icon: h.icon } : best;
  }, { s: 0, name: null, icon: '' });

  if (longestStreak.name) {
    insights.push({
      badge: 'Habit Champion',
      title: 'Your Most Consistent Habit',
      text: `${longestStreak.icon} "${longestStreak.name}" has your longest streak of ${longestStreak.s} days. This is your anchor habit — build others around it!`,
    });
  }

  // ── Insight 5: Completion trend ──
  const thisWeekAvg = weekData.reduce((s, d) => s + d.pct, 0) / 7;
  if (thisWeekAvg > 0) {
    insights.push({
      badge: 'Weekly Summary',
      title: 'This Week at a Glance',
      text: `Your average daily completion rate this week is ${Math.round(thisWeekAvg)}%. ${
        thisWeekAvg >= 80 ? '🏆 Outstanding week! Keep this momentum.' :
        thisWeekAvg >= 50 ? '⚡ Good progress. Aim for 80%+ next week!' :
        '🌱 You\'re building the habit. Consistency will come with time.'
      }`,
    });
  }

  // ── Fallback ──
  if (insights.length === 0) {
    insights.push({
      badge: 'Getting Started',
      title: 'Add Habits & Check In Daily',
      text: 'Once you log a few days of habits and mood data, I\'ll analyze your patterns and give you personalized productivity insights!',
    });
  }

  return insights;
}

function renderAI() {
  const container = document.getElementById('ai-cards');
  container.innerHTML = '';

  const insights = analyzeAI();

  insights.forEach((ins, i) => {
    const card = document.createElement('div');
    card.className = 'ai-insight-card';
    card.style.animationDelay = (i * 0.08) + 's';
    card.innerHTML = `
      <div class="ai-badge">${ins.badge}</div>
      <h4>${ins.title}</h4>
      <p>${ins.text}</p>
      ${ins.score !== undefined ? `<div class="ai-score-pill">${ins.score}<small>/100</small></div>` : ''}
    `;
    container.appendChild(card);
  });
}

// ─────────────────────────────────────────────
// MIDNIGHT RESET (auto-detect new day)
// ─────────────────────────────────────────────
function checkMidnightReset() {
  const stored = localStorage.getItem('sht_last_active_date');
  if (stored && stored !== TODAY) {
    // New day — daily entry already blank (created at top of script)
    console.log('[SHT] New day detected — daily state reset.');
  }
  localStorage.setItem('sht_last_active_date', TODAY);

  // Schedule check at next midnight
  const now = new Date();
  const msUntilMidnight =
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime();
  setTimeout(() => {
    location.reload(); // reload at midnight resets state cleanly
  }, msUntilMidnight);
}

// ─────────────────────────────────────────────
// INIT
// ─────────────────────────────────────────────
function init() {
  injectSVGDefs();
  renderDate();
  initNav();
  initModal();
  initSliders();

  // Recalc all streaks on load
  state.habits.forEach(h => recalcStreak(h.id));

  renderDashboard();
  renderHabits();
  checkMidnightReset();
}

document.addEventListener('DOMContentLoaded', init);
