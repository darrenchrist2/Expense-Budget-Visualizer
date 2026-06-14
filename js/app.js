// Expense & Budget Visualizer — app logic

// ─── Storage ────────────────────────────────────────────────────────────────

const Storage = {
  loadTransactions() {
    try {
      const raw = localStorage.getItem('ebv_transactions');
      if (raw === null) return [];
      return JSON.parse(raw);
    } catch (err) {
      console.warn('ebv: failed to parse stored transactions — resetting to empty.', err);
      return [];
    }
  },

  saveTransactions(transactions) {
    try {
      localStorage.setItem('ebv_transactions', JSON.stringify(transactions));
    } catch (err) {
      if (err.name === 'QuotaExceededError' || err.code === 22) {
        alert('Storage full — transaction not saved.');
      } else {
        throw err;
      }
    }
  },

  loadTheme() {
    return localStorage.getItem('ebv_theme') || 'light';
  },

  saveTheme(theme) {
    localStorage.setItem('ebv_theme', theme);
  },
};

// ─── AppState ────────────────────────────────────────────────────────────────

const state = {
  transactions: [],
  sortMode: null,
  theme: 'light',
};

// ─── Validation ──────────────────────────────────────────────────────────────

const Validation = {
  validate(formData) {
    const { name, amount, category } = formData;
    if (!name || name.trim() === '') return 'Item name is required.';
    if (!category || category.trim() === '') return 'Please select or enter a category.';
    const parsed = parseFloat(amount);
    if (isNaN(parsed) || parsed <= 0) return 'Amount must be a positive number.';
    return null;
  },
};

// ─── Transactions ─────────────────────────────────────────────────────────────

function addTransaction(formData) {
  const error = Validation.validate(formData);
  if (error) {
    document.getElementById('form-error').textContent = error;
    return;
  }

  const id = (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2);

  state.transactions.push({
    id,
    name: formData.name.trim(),
    amount: parseFloat(formData.amount),
    category: formData.category.trim(),
  });

  Storage.saveTransactions(state.transactions);

  // Reset form
  document.getElementById('item-name').value = '';
  document.getElementById('item-amount').value = '';
  document.getElementById('item-category').value = '';
  document.getElementById('custom-category').hidden = true;
  document.getElementById('custom-category').value = '';
  document.getElementById('form-error').textContent = '';

  rerender();
}

function deleteTransaction(id) {
  state.transactions = state.transactions.filter(t => t.id !== id);
  Storage.saveTransactions(state.transactions);
  rerender();
}

function getSortedTransactions(sortMode) {
  const copy = [...state.transactions];
  if (sortMode === 'amount-asc') return copy.sort((a, b) => a.amount - b.amount);
  if (sortMode === 'amount-desc') return copy.sort((a, b) => b.amount - a.amount);
  if (sortMode === 'category') {
    return copy.sort((a, b) =>
      a.category.toLowerCase().localeCompare(b.category.toLowerCase())
    );
  }
  return copy;
}

function rerender() {
  renderBalance();
  renderList(getSortedTransactions(state.sortMode));
  renderChart(state.transactions);
}

// ─── Render: Balance ─────────────────────────────────────────────────────────

function renderBalance() {
  const total = state.transactions.reduce((sum, t) => sum + t.amount, 0);
  document.getElementById('balance-display').textContent = '$' + total.toFixed(2);
}

// ─── Render: Transaction List ─────────────────────────────────────────────────

function renderList(transactions) {
  const list = document.getElementById('transaction-list');
  list.innerHTML = '';

  transactions.forEach(t => {
    const li = document.createElement('li');

    const info = document.createElement('div');
    info.className = 'transaction-info';

    const nameEl = document.createElement('span');
    nameEl.className = 'transaction-name';
    nameEl.textContent = t.name;

    const meta = document.createElement('span');
    meta.className = 'transaction-meta';
    meta.textContent = t.category;

    info.appendChild(nameEl);
    info.appendChild(meta);

    const amountEl = document.createElement('span');
    amountEl.className = 'transaction-amount';
    amountEl.textContent = '$' + t.amount.toFixed(2);

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'delete-btn';
    deleteBtn.dataset.id = t.id;
    deleteBtn.setAttribute('aria-label', 'Delete ' + t.name);
    deleteBtn.textContent = 'X';

    li.appendChild(info);
    li.appendChild(amountEl);
    li.appendChild(deleteBtn);
    list.appendChild(li);
  });
}

// ─── Render: Chart ────────────────────────────────────────────────────────────

let chartInstance = null;

const CHART_COLORS = [
  '#4a90e2', '#e25555', '#f5a623', '#7ed321',
  '#9b59b6', '#1abc9c', '#e67e22', '#e91e63',
];

function renderChart(transactions) {
  const canvas = document.getElementById('spending-chart');
  const empty = document.getElementById('chart-empty');

  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }

  if (!transactions || transactions.length === 0) {
    canvas.hidden = true;
    empty.hidden = false;
    return;
  }

  const totals = {};
  transactions.forEach(t => {
    totals[t.category] = (totals[t.category] || 0) + t.amount;
  });

  const labels = Object.keys(totals);
  const data = labels.map(cat => totals[cat]);
  const colors = labels.map((_, i) => CHART_COLORS[i % CHART_COLORS.length]);

  canvas.hidden = false;
  empty.hidden = true;

  chartInstance = new Chart(canvas, {
    type: 'pie',
    data: {
      labels,
      datasets: [{ data, backgroundColor: colors }],
    },
    options: {
      responsive: true,
      plugins: {
        legend: { position: 'bottom' },
        tooltip: {
          callbacks: {
            label: (context) => {
              const value = context.parsed;
              return `$${value.toFixed(2)}`;
            },
          },
        },
      },
    },
  });
}

// ─── Theme ────────────────────────────────────────────────────────────────────

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const btn = document.getElementById('theme-toggle');
  if (btn) btn.textContent = theme === 'dark' ? 'Light Mode' : 'Dark Mode';
  state.theme = theme;
  Storage.saveTheme(theme);
}

// ─── Events ───────────────────────────────────────────────────────────────────

document.getElementById('transaction-form').addEventListener('submit', function (e) {
  e.preventDefault();
  const name = document.getElementById('item-name').value;
  const amount = document.getElementById('item-amount').value;
  const categorySelect = document.getElementById('item-category').value;
  const category = categorySelect === 'custom'
    ? document.getElementById('custom-category').value
    : categorySelect;
  addTransaction({ name, amount, category });
});

document.getElementById('transaction-list').addEventListener('click', function (e) {
  const btn = e.target.closest('.delete-btn');
  if (btn && btn.dataset.id) deleteTransaction(btn.dataset.id);
});

document.getElementById('sort-controls').addEventListener('click', function (e) {
  const btn = e.target.closest('[data-sort]');
  if (!btn) return;
  const mode = btn.dataset.sort;
  const sortBtns = document.querySelectorAll('[data-sort]');

  if (mode === 'amount') {
    // Cycle: none → asc → desc → none
    if (state.sortMode === 'amount-asc') {
      state.sortMode = 'amount-desc';
      btn.textContent = 'Sort by Amount ↓';
      btn.classList.add('active');
    } else if (state.sortMode === 'amount-desc') {
      state.sortMode = null;
      btn.textContent = 'Sort by Amount';
      btn.classList.remove('active');
    } else {
      state.sortMode = 'amount-asc';
      btn.textContent = 'Sort by Amount ↑';
      btn.classList.add('active');
    }
    // Deactivate other sort buttons
    sortBtns.forEach(b => { if (b.dataset.sort !== 'amount') b.classList.remove('active'); });
  } else {
    if (state.sortMode === mode) {
      state.sortMode = null;
      sortBtns.forEach(b => b.classList.remove('active'));
    } else {
      state.sortMode = mode;
      // Reset amount button label if switching away
      const amountBtn = document.querySelector('[data-sort="amount"]');
      if (amountBtn) amountBtn.textContent = 'Sort by Amount';
      sortBtns.forEach(b => b.classList.toggle('active', b.dataset.sort === mode));
    }
  }

  renderList(getSortedTransactions(state.sortMode));
});

document.getElementById('theme-toggle').addEventListener('click', function () {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark');
});

document.getElementById('item-category').addEventListener('change', function () {
  const customInput = document.getElementById('custom-category');
  customInput.hidden = this.value !== 'custom';
  if (!customInput.hidden) customInput.focus();
});

// ─── Init ─────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', function () {
  state.transactions = Storage.loadTransactions();
  state.theme = Storage.loadTheme();
  applyTheme(state.theme);
  rerender();
});
