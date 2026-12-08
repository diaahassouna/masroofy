import {
  CATEGORIES,
  QUICK_TRIVIAL_PRESETS,
  seedIfEmpty,
  getAll,
  putItem,
  deleteItem,
  getSetting,
  setSetting,
  addTransaction,
  removeTransaction,
  addRecurringBill,
  payRecurringBill,
  addSavingsGoal,
  contributeToGoal,
  exportAllData,
  importAllData
} from './db.js';
import { scanReceiptImage, parseReceiptText, preloadOcrEngine } from './receipt-parser.js';
import { generateSuggestions, executeApprovedSuggestion } from './advisor.js';

const state = {
  accounts: [],
  transactions: [],
  recurring: [],
  savingsGoals: [],
  budgets: [],
  suggestions: [],
  currency: 'EGP',
  dismissedAdvisorIds: [],
  txType: 'expense',
  pendingReceiptItems: []
};

const $ = (sel) => document.querySelector(sel);

function showToast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), 2600);
}

function fmtMoney(num) {
  return Number(num || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function getCat(id) {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[9];
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function refreshData() {
  state.accounts = await getAll('accounts');
  state.transactions = (await getAll('transactions')).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
  state.recurring = await getAll('recurring');
  state.savingsGoals = await getAll('savingsGoals');
  state.budgets = await getAll('budgets');
  state.currency = await getSetting('currency', 'EGP');
  state.dismissedAdvisorIds = await getSetting('dismissedAdvisorIds', []);

  state.suggestions = generateSuggestions({
    accounts: state.accounts,
    transactions: state.transactions,
    recurring: state.recurring,
    savingsGoals: state.savingsGoals,
    budgets: state.budgets,
    dismissedIds: state.dismissedAdvisorIds,
    currency: state.currency
  });

  renderAll();
}

function renderAll() {
  renderHome();
  renderFormOptions();
  renderBillsAndGoals();
  renderAdvisorAndBudgets();
  renderLedger();
  $('#currencyBadge').textContent = state.currency;
  $('#currencySelect').value = state.currency;
}

function renderHome() {
  const totalBalance = state.accounts.reduce((s, a) => s + a.balance, 0);
  const savingsAcc = state.accounts.find((a) => a.type === 'savings');
  const currentMonth = new Date().toISOString().slice(0, 7);

  let monthSpent = 0;
  let monthIncome = 0;
  for (const t of state.transactions) {
    if ((t.date || '').startsWith(currentMonth)) {
      if (t.type === 'expense') monthSpent += t.amount;
      if (t.type === 'income') monthIncome += t.amount;
    }
  }

  $('#totalBalance').textContent = `${fmtMoney(totalBalance)} ${state.currency}`;
  $('#monthSpent').textContent = `${fmtMoney(monthSpent)}`;
  $('#monthIncome').textContent = `${fmtMoney(monthIncome)}`;
  $('#totalSaved').textContent = `${fmtMoney(savingsAcc?.balance || 0)}`;

  // Accounts strip
  const strip = $('#accountsStrip');
  strip.innerHTML = state.accounts
    .map(
      (acc) => `
      <div class="account-mini" data-edit-acc="${acc.id}" title="Tap to adjust balance">
        <span class="acc-name">${acc.icon} ${escapeHtml(acc.name)}</span>
        <span class="acc-bal">${fmtMoney(acc.balance)}</span>
      </div>`
    )
    .join('');

  strip.querySelectorAll('[data-edit-acc]').forEach((el) => {
    el.addEventListener('click', async () => {
      const acc = state.accounts.find((a) => a.id === el.dataset.editAcc);
      if (!acc) return;
      const val = prompt(`Set current balance for ${acc.name} (${state.currency}):`, String(acc.balance));
      if (val === null) return;
      const num = Number(val);
      if (!Number.isFinite(num)) return showToast('Invalid amount');
      acc.balance = Math.round(num * 100) / 100;
      await putItem('accounts', acc);
      await refreshData();
      showToast(`${acc.name} balance updated`);
    });
  });

  // Advisor banner
  const banner = $('#homeAdvisorBanner');
  if (state.suggestions.length > 0) {
    banner.classList.remove('hidden');
    banner.innerHTML = `
      <span>✨ <strong>${state.suggestions.length}</strong> household suggestion(s) waiting for your permission</span>
      <button class="btn btn-sm btn-primary" data-nav="advisor">Review</button>
    `;
    banner.querySelector('[data-nav]').addEventListener('click', () => switchTab('advisor'));
  } else {
    banner.classList.add('hidden');
  }

  // Quick trivial chips
  const chipsEl = $('#quickChips');
  chipsEl.innerHTML = QUICK_TRIVIAL_PRESETS.map(
    (p, idx) => `<button type="button" class="chip-btn" data-preset="${idx}">${p.icon} ${escapeHtml(p.label)} (${p.amount})</button>`
  ).join('');

  chipsEl.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const preset = QUICK_TRIVIAL_PRESETS[Number(btn.dataset.preset)];
      await addTransaction({
        type: 'expense',
        amount: preset.amount,
        category: preset.category,
        accountId: 'acc_cash',
        merchant: preset.label,
        note: 'Quick trivial log',
        date: new Date().toISOString().slice(0, 10),
        source: 'quick'
      });
      await refreshData();
      showToast(`Logged ${preset.label} (-${preset.amount} ${state.currency})`);
    });
  });

  // Recent 5 transactions
  renderTxList($('#recentTxList'), state.transactions.slice(0, 5), false);
}

function renderTxList(container, list, allowDelete = true) {
  if (!list.length) {
    container.innerHTML = `<p class="muted-text">No transactions yet. Tap Add/Scan or a quick chip to log one.</p>`;
    return;
  }
  container.innerHTML = list
    .map((t) => {
      const cat = getCat(t.category);
      const sign = t.type === 'income' ? '+' : t.type === 'transfer' ? '⇄ ' : '-';
      const acc = state.accounts.find((a) => a.id === t.accountId);
      const itemSummary = t.items && t.items.length ? ` • ${t.items.length} items` : '';
      return `
        <div class="tx-item">
          <div class="tx-left">
            <div class="tx-icon">${cat.icon}</div>
            <div style="min-width:0;">
              <div class="tx-title">${escapeHtml(t.merchant || cat.name)}</div>
              <div class="tx-meta">${escapeHtml(t.date)} • ${escapeHtml(cat.name)} • ${escapeHtml(acc?.name || '')}${itemSummary}</div>
            </div>
          </div>
          <div class="tx-right">
            <div class="tx-amount ${t.type}">${sign}${fmtMoney(t.amount)}</div>
            ${allowDelete ? `<button class="del-btn" data-del-tx="${t.id}">Delete</button>` : ''}
          </div>
        </div>
      `;
    })
    .join('');

  if (allowDelete) {
    container.querySelectorAll('[data-del-tx]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this transaction and reverse its balance change?')) return;
        await removeTransaction(btn.dataset.delTx);
        await refreshData();
        showToast('Transaction deleted');
      });
    });
  }
}

function renderFormOptions() {
  const catSelect = $('#txCategory');
  const prevCat = catSelect.value;
  catSelect.innerHTML = CATEGORIES.filter((c) => {
    if (state.txType === 'income') return c.id === 'income';
    if (state.txType === 'transfer') return c.id === 'savings_transfer';
    return c.type === 'expense';
  })
    .map((c) => `<option value="${c.id}">${c.icon} ${escapeHtml(c.name)}</option>`)
    .join('');
  if (prevCat && [...catSelect.options].some((o) => o.value === prevCat)) {
    catSelect.value = prevCat;
  }

  const accOptions = state.accounts.map((a) => `<option value="${a.id}">${a.icon} ${escapeHtml(a.name)} (${fmtMoney(a.balance)})</option>`).join('');
  $('#txAccount').innerHTML = accOptions;
  $('#txToAccount').innerHTML = accOptions;
  $('#txToAccount').value = 'acc_savings';
  $('#billAccount').innerHTML = accOptions;

  if (!$('#txDate').value) {
    $('#txDate').value = new Date().toISOString().slice(0, 10);
  }

  const filterSelect = $('#ledgerCatFilter');
  const prevFilter = filterSelect.value || 'all';
  filterSelect.innerHTML = `<option value="all">All Categories</option>` + CATEGORIES.map((c) => `<option value="${c.id}">${c.icon} ${escapeHtml(c.name)}</option>`).join('');
  filterSelect.value = prevFilter;
}

function renderBillsAndGoals() {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const todayDay = new Date().getDate();

  const billsList = $('#billsList');
  if (!state.recurring.length) {
    billsList.innerHTML = `<p class="muted-text">No monthly bills added yet (e.g., Rent, Installments, Internet). Tap "+ Add Bill" above.</p>`;
  } else {
    billsList.innerHTML = state.recurring
      .map((b) => {
        const isPaid = b.lastPaidMonth === currentMonth;
        const isOverdue = !isPaid && b.dueDay < todayDay;
        const statusPill = isPaid
          ? `<span class="pill paid">Paid</span>`
          : isOverdue
          ? `<span class="pill overdue">Overdue (Day ${b.dueDay})</span>`
          : `<span class="pill due">Due Day ${b.dueDay}</span>`;

        return `
          <div class="item-card">
            <div class="item-card-top">
              <div>
                <strong>${escapeHtml(b.name)}</strong>
                <div class="tx-meta">${fmtMoney(b.amount)} ${state.currency}</div>
              </div>
              ${statusPill}
            </div>
            <div class="item-card-actions">
              ${!isPaid ? `<button class="btn btn-sm btn-primary" data-pay-bill="${b.id}">Approve &amp; Pay</button>` : ''}
              <button class="btn btn-sm btn-danger" data-del-bill="${b.id}">Remove</button>
            </div>
          </div>
        `;
      })
      .join('');

    billsList.querySelectorAll('[data-pay-bill]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await payRecurringBill(btn.dataset.payBill);
        await refreshData();
        showToast('Bill paid and logged');
      });
    });

    billsList.querySelectorAll('[data-del-bill]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await deleteItem('recurring', btn.dataset.delBill);
        await refreshData();
        showToast('Monthly bill removed');
      });
    });
  }

  const goalsList = $('#goalsList');
  if (!state.savingsGoals.length) {
    goalsList.innerHTML = `<p class="muted-text">No savings goals yet. Tap "+ New Goal" to start saving.</p>`;
  } else {
    goalsList.innerHTML = state.savingsGoals
      .map((g) => {
        const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100)) : 0;
        return `
          <div class="item-card">
            <div class="item-card-top">
              <strong>🎯 ${escapeHtml(g.name)}</strong>
              <span class="tx-meta">${pct}%</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            <div class="tx-meta">${fmtMoney(g.currentAmount)} / ${fmtMoney(g.targetAmount)} ${state.currency}</div>
            <div class="item-card-actions">
              <button class="btn btn-sm btn-primary" data-add-goal="${g.id}">+ Add Savings</button>
              <button class="btn btn-sm btn-danger" data-del-goal="${g.id}">Remove</button>
            </div>
          </div>
        `;
      })
      .join('');

    goalsList.querySelectorAll('[data-add-goal]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const amtStr = prompt(`How much to transfer to this goal (${state.currency})?`, '500');
        if (!amtStr) return;
        const amt = Number(amtStr);
        if (!Number.isFinite(amt) || amt <= 0) return showToast('Invalid amount');
        await contributeToGoal(btn.dataset.addGoal, amt, 'acc_cash');
        await refreshData();
        showToast(`Saved ${fmtMoney(amt)} ${state.currency}!`);
      });
    });

    goalsList.querySelectorAll('[data-del-goal]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await deleteItem('savingsGoals', btn.dataset.delGoal);
        await refreshData();
      });
    });
  }
}

function renderAdvisorAndBudgets() {
  const badge = $('#advisorBadge');
  if (state.suggestions.length > 0) {
    badge.textContent = String(state.suggestions.length);
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }

  const advisorList = $('#advisorList');
  if (!state.suggestions.length) {
    advisorList.innerHTML = `<p class="muted-text">All caught up! No pending household suggestions right now.</p>`;
  } else {
    advisorList.innerHTML = state.suggestions
      .map(
        (s, i) => `
        <div class="item-card">
          <div class="item-card-top">
            <strong>✨ ${escapeHtml(s.title)}</strong>
          </div>
          <p class="muted-text" style="margin:0;">${escapeHtml(s.description)}</p>
          <div class="item-card-actions">
            <button class="btn btn-sm btn-primary" data-approve-sug="${i}">${escapeHtml(s.actionLabel)}</button>
            <button class="btn btn-sm btn-secondary" data-dismiss-sug="${s.id}">Dismiss</button>
          </div>
        </div>
      `
      )
      .join('');

    advisorList.querySelectorAll('[data-approve-sug]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const sug = state.suggestions[Number(btn.dataset.approveSug)];
        await executeApprovedSuggestion(sug);
        await refreshData();
        showToast('Approved & applied!');
      });
    });

    advisorList.querySelectorAll('[data-dismiss-sug]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const updated = [...state.dismissedAdvisorIds, btn.dataset.dismissSug];
        await setSetting('dismissedAdvisorIds', updated);
        await refreshData();
        showToast('Suggestion dismissed');
      });
    });
  }

  // Category Budgets
  const currentMonth = new Date().toISOString().slice(0, 7);
  const spentByCat = {};
  for (const t of state.transactions) {
    if ((t.date || '').startsWith(currentMonth) && t.type === 'expense') {
      spentByCat[t.category] = (spentByCat[t.category] || 0) + t.amount;
    }
  }

  const budgetsList = $('#budgetsList');
  budgetsList.innerHTML = state.budgets
    .map((b) => {
      const cat = getCat(b.category);
      const spent = spentByCat[b.category] || 0;
      const pct = b.limit > 0 ? Math.min(100, Math.round((spent / b.limit) * 100)) : 0;
      const over = spent > b.limit;
      return `
        <div class="item-card" data-edit-budget="${b.category}" style="cursor:pointer;">
          <div class="item-card-top">
            <span>${cat.icon} <strong>${escapeHtml(cat.name)}</strong></span>
            <span class="tx-meta">${fmtMoney(spent)} / ${fmtMoney(b.limit)} ${state.currency}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${over ? 'over' : ''}" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    })
    .join('');

  budgetsList.querySelectorAll('[data-edit-budget]').forEach((el) => {
    el.addEventListener('click', async () => {
      const catId = el.dataset.editBudget;
      const cat = getCat(catId);
      const existing = state.budgets.find((b) => b.category === catId);
      const val = prompt(`Monthly budget limit for ${cat.name} (${state.currency}):`, String(existing?.limit || 1000));
      if (val === null) return;
      const num = Number(val);
      if (!Number.isFinite(num) || num < 0) return showToast('Invalid budget');
      await putItem('budgets', { category: catId, limit: Math.round(num * 100) / 100 });
      await refreshData();
      showToast('Budget updated');
    });
  });
}

function renderLedger() {
  const query = ($('#ledgerSearch').value || '').trim().toLowerCase();
  const catFilter = $('#ledgerCatFilter').value || 'all';

  const filtered = state.transactions.filter((t) => {
    if (catFilter !== 'all' && t.category !== catFilter) return false;
    if (query) {
      const hay = `${t.merchant} ${t.note} ${t.date}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  renderTxList($('#ledgerList'), filtered, true);
}

function applyParsedReceipt(parsed) {
  if (parsed.total > 0) $('#txAmount').value = parsed.total;
  if (parsed.merchant) $('#txMerchant').value = parsed.merchant;
  if (parsed.date) $('#txDate').value = parsed.date;
  if (parsed.category) $('#txCategory').value = parsed.category;
  state.pendingReceiptItems = parsed.items || [];

  const previewBox = $('#receiptPreviewBox');
  const itemsBox = $('#parsedItemsBox');
  previewBox.classList.remove('hidden');

  if (parsed.previewUrl) {
    $('#receiptPreviewImg').src = parsed.previewUrl;
    $('#receiptPreviewImg').classList.remove('hidden');
  } else {
    $('#receiptPreviewImg').classList.add('hidden');
  }

  if (state.pendingReceiptItems.length > 0) {
    itemsBox.innerHTML =
      `<strong>Detected ${state.pendingReceiptItems.length} item(s):</strong><br>` +
      state.pendingReceiptItems
        .slice(0, 8)
        .map((it) => `• ${escapeHtml(it.name)} — ${fmtMoney(it.price)}`)
        .join('<br>') +
      (state.pendingReceiptItems.length > 8 ? `<br>...and ${state.pendingReceiptItems.length - 8} more` : '');
  } else {
    itemsBox.textContent = 'Review store, date & total below, then tap Save Transaction.';
  }
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
  $(`#tab-${tabName}`)?.classList.add('active');
  document.querySelector(`.nav-btn[data-tab="${tabName}"]`)?.classList.add('active');
}

function updateNetworkBadge() {
  const pill = $('#networkBadge');
  const txt = $('#networkText');
  if (navigator.onLine) {
    pill.classList.remove('offline');
    txt.textContent = 'Online (Offline Ready)';
  } else {
    pill.classList.add('offline');
    txt.textContent = 'Offline Mode';
  }
}

function bindEvents() {
  // Navigation
  document.querySelectorAll('.nav-btn[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.nav));
  });

  // Transaction type toggle
  document.querySelectorAll('#txTypeToggle .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#txTypeToggle .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.txType = btn.dataset.type;
      $('#txToAccountRow').classList.toggle('hidden', state.txType !== 'transfer');
      renderFormOptions();
    });
  });

  // Save transaction
  $('#txForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await addTransaction({
      type: state.txType,
      amount: $('#txAmount').value,
      category: $('#txCategory').value,
      accountId: $('#txAccount').value,
      toAccountId: state.txType === 'transfer' ? $('#txToAccount').value : null,
      merchant: $('#txMerchant').value,
      note: $('#txNote').value,
      date: $('#txDate').value,
      items: state.pendingReceiptItems,
      source: state.pendingReceiptItems.length ? 'receipt' : 'manual'
    });
    e.target.reset();
    $('#txDate').value = new Date().toISOString().slice(0, 10);
    $('#receiptPreviewBox').classList.add('hidden');
    state.pendingReceiptItems = [];
    await refreshData();
    showToast('Transaction saved!');
    switchTab('home');
  });

  // Receipt image upload / camera
  $('#receiptFileInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const progressBox = $('#ocrProgressBox');
    const statusText = $('#ocrStatusText');
    progressBox.classList.remove('hidden');
    try {
      const parsed = await scanReceiptImage(file, (msg) => {
        statusText.textContent = msg;
      });
      applyParsedReceipt(parsed);
      statusText.textContent = `Parsed: ${parsed.merchant} (${fmtMoney(parsed.total)} ${state.currency})`;
      showToast('Receipt scanned! Review & save.');
    } catch (err) {
      statusText.textContent = err.message || 'Could not scan receipt.';
      showToast('OCR error — check text or enter manually');
    } finally {
      e.target.value = '';
    }
  });

  // Paste receipt text
  $('#togglePasteReceiptBtn').addEventListener('click', () => {
    $('#pasteReceiptBox').classList.toggle('hidden');
  });
  $('#parsePastedBtn').addEventListener('click', () => {
    const text = $('#pasteReceiptInput').value;
    if (!text.trim()) return;
    const parsed = parseReceiptText(text);
    applyParsedReceipt(parsed);
    showToast(`Parsed ${parsed.merchant}`);
  });

  // Bills & Goals forms
  $('#toggleAddBillBtn').addEventListener('click', () => $('#billForm').classList.toggle('hidden'));
  $('#billForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await addRecurringBill({
      name: $('#billName').value,
      amount: $('#billAmount').value,
      dueDay: $('#billDueDay').value,
      category: $('#billCategory').value,
      accountId: $('#billAccount').value
    });
    e.target.reset();
    $('#billForm').classList.add('hidden');
    await refreshData();
    showToast('Monthly bill added');
  });

  $('#toggleAddGoalBtn').addEventListener('click', () => $('#goalForm').classList.toggle('hidden'));
  $('#goalForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await addSavingsGoal({
      name: $('#goalName').value,
      targetAmount: $('#goalTarget').value,
      currentAmount: $('#goalCurrent').value
    });
    e.target.reset();
    $('#goalForm').classList.add('hidden');
    await refreshData();
    showToast('Savings goal created');
  });

  // Ledger filters
  $('#ledgerSearch').addEventListener('input', renderLedger);
  $('#ledgerCatFilter').addEventListener('change', renderLedger);

  // Preload OCR
  $('#preloadOcrBtn').addEventListener('click', async () => {
    const st = $('#preloadOcrStatus');
    try {
      await preloadOcrEngine((msg) => (st.textContent = msg));
      showToast('Offline OCR cached!');
    } catch (err) {
      st.textContent = err.message;
      showToast('Connect to internet once to cache OCR');
    }
  });

  // Export JSON
  $('#exportJsonBtn').addEventListener('click', async () => {
    const dump = await exportAllData();
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `masroofy-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  // Export CSV
  $('#exportCsvBtn').addEventListener('click', () => {
    const rows = [['Date', 'Type', 'Category', 'Merchant', 'Amount', 'Currency', 'Account', 'Note']];
    for (const t of state.transactions) {
      const cat = getCat(t.category);
      const acc = state.accounts.find((a) => a.id === t.accountId);
      rows.push([
        t.date,
        t.type,
        cat.name,
        `"${(t.merchant || '').replace(/"/g, '""')}"`,
        t.amount,
        state.currency,
        `"${(acc?.name || '').replace(/"/g, '""')}"`,
        `"${(t.note || '').replace(/"/g, '""')}"`
      ]);
    }
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `masroofy-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  // Import JSON
  $('#importJsonInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importAllData(JSON.parse(text));
      await refreshData();
      showToast('Backup restored!');
    } catch {
      showToast('Invalid backup file');
    } finally {
      e.target.value = '';
    }
  });

  // Currency
  $('#currencySelect').addEventListener('change', async (e) => {
    await setSetting('currency', e.target.value);
    await refreshData();
    showToast(`Currency set to ${e.target.value}`);
  });

  window.addEventListener('online', updateNetworkBadge);
  window.addEventListener('offline', updateNetworkBadge);
}

async function init() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  updateNetworkBadge();
  await seedIfEmpty();
  bindEvents();
  await refreshData();
}

init();
