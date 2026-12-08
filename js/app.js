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
import {
  getLang,
  saveLang,
  t,
  getCatName,
  getAccountName,
  getPresetLabel,
  getCurrencyLabel,
  applyDocumentLanguage
} from './i18n.js';

const state = {
  lang: getLang(),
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
  return Number(num || 0).toLocaleString(state.lang === 'ar' ? 'ar-EG' : undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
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

function recomputeSuggestions() {
  state.suggestions = generateSuggestions({
    accounts: state.accounts,
    transactions: state.transactions,
    recurring: state.recurring,
    savingsGoals: state.savingsGoals,
    budgets: state.budgets,
    dismissedIds: state.dismissedAdvisorIds,
    currency: state.currency,
    lang: state.lang
  });
}

async function refreshData() {
  state.accounts = await getAll('accounts');
  state.transactions = (await getAll('transactions')).sort(
    (a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || '')
  );
  state.recurring = await getAll('recurring');
  state.savingsGoals = await getAll('savingsGoals');
  state.budgets = await getAll('budgets');
  state.currency = await getSetting('currency', 'EGP');
  state.dismissedAdvisorIds = await getSetting('dismissedAdvisorIds', []);

  recomputeSuggestions();
  renderAll();
}

function renderAll() {
  renderHome();
  renderFormOptions();
  renderBillsAndGoals();
  renderAdvisorAndBudgets();
  renderLedger();
  $('#currencyBadge').textContent = getCurrencyLabel(state.currency, state.lang);
  $('#currencySelect').value = state.currency;
  $('#langSelect').value = state.lang;
}

function renderHome() {
  const totalBalance = state.accounts.reduce((s, a) => s + a.balance, 0);
  const savingsAcc = state.accounts.find((a) => a.type === 'savings');
  const currentMonth = new Date().toISOString().slice(0, 7);
  const curLabel = getCurrencyLabel(state.currency, state.lang);

  let monthSpent = 0;
  let monthIncome = 0;
  for (const tItem of state.transactions) {
    if ((tItem.date || '').startsWith(currentMonth)) {
      if (tItem.type === 'expense') monthSpent += tItem.amount;
      if (tItem.type === 'income') monthIncome += tItem.amount;
    }
  }

  $('#totalBalance').textContent = `${fmtMoney(totalBalance)} ${curLabel}`;
  $('#monthSpent').textContent = `${fmtMoney(monthSpent)}`;
  $('#monthIncome').textContent = `${fmtMoney(monthIncome)}`;
  $('#totalSaved').textContent = `${fmtMoney(savingsAcc?.balance || 0)}`;

  // Accounts strip
  const strip = $('#accountsStrip');
  strip.innerHTML = state.accounts
    .map((acc) => {
      const accName = getAccountName(acc, state.lang);
      return `
        <div class="account-mini" data-edit-acc="${acc.id}" title="${escapeHtml(t('tapAdjustBalance', {}, state.lang))}">
          <span class="acc-name">${acc.icon} ${escapeHtml(accName)}</span>
          <span class="acc-bal">${fmtMoney(acc.balance)}</span>
        </div>`;
    })
    .join('');

  strip.querySelectorAll('[data-edit-acc]').forEach((el) => {
    el.addEventListener('click', async () => {
      const acc = state.accounts.find((a) => a.id === el.dataset.editAcc);
      if (!acc) return;
      const accName = getAccountName(acc, state.lang);
      const val = prompt(
        t('setBalancePrompt', { name: accName, currency: curLabel }, state.lang),
        String(acc.balance)
      );
      if (val === null) return;
      const num = Number(val);
      if (!Number.isFinite(num)) return showToast(t('invalidAmount', {}, state.lang));
      acc.balance = Math.round(num * 100) / 100;
      await putItem('accounts', acc);
      await refreshData();
      showToast(t('balanceUpdated', { name: accName }, state.lang));
    });
  });

  // Advisor banner
  const banner = $('#homeAdvisorBanner');
  if (state.suggestions.length > 0) {
    banner.classList.remove('hidden');
    banner.innerHTML = `
      <span>${t('advisorBanner', { count: state.suggestions.length }, state.lang)}</span>
      <button class="btn btn-sm btn-primary" data-nav="advisor">${escapeHtml(t('reviewBtn', {}, state.lang))}</button>
    `;
    banner.querySelector('[data-nav]').addEventListener('click', () => switchTab('advisor'));
  } else {
    banner.classList.add('hidden');
  }

  // Quick trivial chips
  const chipsEl = $('#quickChips');
  chipsEl.innerHTML = QUICK_TRIVIAL_PRESETS.map((p, idx) => {
    const label = getPresetLabel(p, state.lang);
    return `<button type="button" class="chip-btn" data-preset="${idx}">${p.icon} ${escapeHtml(label)} (${p.amount})</button>`;
  }).join('');

  chipsEl.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const preset = QUICK_TRIVIAL_PRESETS[Number(btn.dataset.preset)];
      const label = getPresetLabel(preset, state.lang);
      await addTransaction({
        type: 'expense',
        amount: preset.amount,
        category: preset.category,
        accountId: 'acc_cash',
        merchant: label,
        note: t('quickTrivialNote', {}, state.lang),
        date: new Date().toISOString().slice(0, 10),
        source: 'quick'
      });
      await refreshData();
      showToast(t('loggedQuick', { label, amount: preset.amount, currency: curLabel }, state.lang));
    });
  });

  // Recent 5 transactions
  renderTxList($('#recentTxList'), state.transactions.slice(0, 5), false);
}

function renderTxList(container, list, allowDelete = true) {
  if (!list.length) {
    container.innerHTML = `<p class="muted-text">${escapeHtml(t('noTransactions', {}, state.lang))}</p>`;
    return;
  }
  container.innerHTML = list
    .map((txItem) => {
      const cat = getCat(txItem.category);
      const catName = getCatName(cat, state.lang);
      const sign = txItem.type === 'income' ? '+' : txItem.type === 'transfer' ? '⇄ ' : '-';
      const acc = state.accounts.find((a) => a.id === txItem.accountId);
      const accName = acc ? getAccountName(acc, state.lang) : '';
      const itemSummary =
        txItem.items && txItem.items.length
          ? t('itemsCount', { count: txItem.items.length }, state.lang)
          : '';
      return `
        <div class="tx-item">
          <div class="tx-left">
            <div class="tx-icon">${cat.icon}</div>
            <div style="min-width:0;">
              <div class="tx-title">${escapeHtml(txItem.merchant || catName)}</div>
              <div class="tx-meta">${escapeHtml(txItem.date)} • ${escapeHtml(catName)} • ${escapeHtml(accName)}${escapeHtml(itemSummary)}</div>
            </div>
          </div>
          <div class="tx-right">
            <div class="tx-amount ${txItem.type}">${sign}${fmtMoney(txItem.amount)}</div>
            ${allowDelete ? `<button class="del-btn" data-del-tx="${txItem.id}">${escapeHtml(t('deleteBtn', {}, state.lang))}</button>` : ''}
          </div>
        </div>
      `;
    })
    .join('');

  if (allowDelete) {
    container.querySelectorAll('[data-del-tx]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm(t('confirmDeleteTx', {}, state.lang))) return;
        await removeTransaction(btn.dataset.delTx);
        await refreshData();
        showToast(t('txDeleted', {}, state.lang));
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
    .map((c) => `<option value="${c.id}">${c.icon} ${escapeHtml(getCatName(c, state.lang))}</option>`)
    .join('');
  if (prevCat && [...catSelect.options].some((o) => o.value === prevCat)) {
    catSelect.value = prevCat;
  }

  const accOptions = state.accounts
    .map((a) => `<option value="${a.id}">${a.icon} ${escapeHtml(getAccountName(a, state.lang))} (${fmtMoney(a.balance)})</option>`)
    .join('');
  $('#txAccount').innerHTML = accOptions;
  $('#txToAccount').innerHTML = accOptions;
  $('#txToAccount').value = 'acc_savings';
  $('#billAccount').innerHTML = accOptions;

  const billCatSelect = $('#billCategory');
  const prevBillCat = billCatSelect.value || 'rent_installments';
  billCatSelect.innerHTML = ['rent_installments', 'utilities', 'telecom']
    .map((id) => {
      const c = getCat(id);
      return `<option value="${c.id}">${c.icon} ${escapeHtml(getCatName(c, state.lang))}</option>`;
    })
    .join('');
  billCatSelect.value = prevBillCat;

  if (!$('#txDate').value) {
    $('#txDate').value = new Date().toISOString().slice(0, 10);
  }

  const filterSelect = $('#ledgerCatFilter');
  const prevFilter = filterSelect.value || 'all';
  filterSelect.innerHTML =
    `<option value="all">${escapeHtml(t('allCategories', {}, state.lang))}</option>` +
    CATEGORIES.map((c) => `<option value="${c.id}">${c.icon} ${escapeHtml(getCatName(c, state.lang))}</option>`).join('');
  filterSelect.value = prevFilter;
}

function renderBillsAndGoals() {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const todayDay = new Date().getDate();
  const curLabel = getCurrencyLabel(state.currency, state.lang);

  const billsList = $('#billsList');
  if (!state.recurring.length) {
    billsList.innerHTML = `<p class="muted-text">${escapeHtml(t('noBills', {}, state.lang))}</p>`;
  } else {
    billsList.innerHTML = state.recurring
      .map((b) => {
        const isPaid = b.lastPaidMonth === currentMonth;
        const isOverdue = !isPaid && b.dueDay < todayDay;
        const statusPill = isPaid
          ? `<span class="pill paid">${escapeHtml(t('statusPaid', {}, state.lang))}</span>`
          : isOverdue
          ? `<span class="pill overdue">${escapeHtml(t('statusOverdue', { day: b.dueDay }, state.lang))}</span>`
          : `<span class="pill due">${escapeHtml(t('statusDue', { day: b.dueDay }, state.lang))}</span>`;

        return `
          <div class="item-card">
            <div class="item-card-top">
              <div>
                <strong>${escapeHtml(b.name)}</strong>
                <div class="tx-meta">${fmtMoney(b.amount)} ${escapeHtml(curLabel)}</div>
              </div>
              ${statusPill}
            </div>
            <div class="item-card-actions">
              ${!isPaid ? `<button class="btn btn-sm btn-primary" data-pay-bill="${b.id}">${escapeHtml(t('approveAndPay', {}, state.lang))}</button>` : ''}
              <button class="btn btn-sm btn-danger" data-del-bill="${b.id}">${escapeHtml(t('removeBtn', {}, state.lang))}</button>
            </div>
          </div>
        `;
      })
      .join('');

    billsList.querySelectorAll('[data-pay-bill]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await payRecurringBill(btn.dataset.payBill);
        await refreshData();
        showToast(t('billPaidToast', {}, state.lang));
      });
    });

    billsList.querySelectorAll('[data-del-bill]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await deleteItem('recurring', btn.dataset.delBill);
        await refreshData();
        showToast(t('billRemovedToast', {}, state.lang));
      });
    });
  }

  const goalsList = $('#goalsList');
  if (!state.savingsGoals.length) {
    goalsList.innerHTML = `<p class="muted-text">${escapeHtml(t('noGoals', {}, state.lang))}</p>`;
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
            <div class="tx-meta">${fmtMoney(g.currentAmount)} / ${fmtMoney(g.targetAmount)} ${escapeHtml(curLabel)}</div>
            <div class="item-card-actions">
              <button class="btn btn-sm btn-primary" data-add-goal="${g.id}">${escapeHtml(t('addSavingsBtn', {}, state.lang))}</button>
              <button class="btn btn-sm btn-danger" data-del-goal="${g.id}">${escapeHtml(t('removeBtn', {}, state.lang))}</button>
            </div>
          </div>
        `;
      })
      .join('');

    goalsList.querySelectorAll('[data-add-goal]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const amtStr = prompt(t('goalContributePrompt', { currency: curLabel }, state.lang), '500');
        if (!amtStr) return;
        const amt = Number(amtStr);
        if (!Number.isFinite(amt) || amt <= 0) return showToast(t('invalidAmount', {}, state.lang));
        await contributeToGoal(btn.dataset.addGoal, amt, 'acc_cash');
        await refreshData();
        showToast(t('goalSavedToast', { amount: fmtMoney(amt), currency: curLabel }, state.lang));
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
  const curLabel = getCurrencyLabel(state.currency, state.lang);
  const badge = $('#advisorBadge');
  if (state.suggestions.length > 0) {
    badge.textContent = String(state.suggestions.length);
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }

  const advisorList = $('#advisorList');
  if (!state.suggestions.length) {
    advisorList.innerHTML = `<p class="muted-text">${escapeHtml(t('noSuggestions', {}, state.lang))}</p>`;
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
            <button class="btn btn-sm btn-secondary" data-dismiss-sug="${s.id}">${escapeHtml(t('dismissBtn', {}, state.lang))}</button>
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
        showToast(t('approvedToast', {}, state.lang));
      });
    });

    advisorList.querySelectorAll('[data-dismiss-sug]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const updated = [...state.dismissedAdvisorIds, btn.dataset.dismissSug];
        await setSetting('dismissedAdvisorIds', updated);
        await refreshData();
        showToast(t('dismissedToast', {}, state.lang));
      });
    });
  }

  // Category Budgets
  const currentMonth = new Date().toISOString().slice(0, 7);
  const spentByCat = {};
  for (const tItem of state.transactions) {
    if ((tItem.date || '').startsWith(currentMonth) && tItem.type === 'expense') {
      spentByCat[tItem.category] = (spentByCat[tItem.category] || 0) + tItem.amount;
    }
  }

  const budgetsList = $('#budgetsList');
  budgetsList.innerHTML = state.budgets
    .map((b) => {
      const cat = getCat(b.category);
      const catName = getCatName(cat, state.lang);
      const spent = spentByCat[b.category] || 0;
      const pct = b.limit > 0 ? Math.min(100, Math.round((spent / b.limit) * 100)) : 0;
      const over = spent > b.limit;
      return `
        <div class="item-card" data-edit-budget="${b.category}" style="cursor:pointer;">
          <div class="item-card-top">
            <span>${cat.icon} <strong>${escapeHtml(catName)}</strong></span>
            <span class="tx-meta">${fmtMoney(spent)} / ${fmtMoney(b.limit)} ${escapeHtml(curLabel)}</span>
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
      const catName = getCatName(cat, state.lang);
      const existing = state.budgets.find((b) => b.category === catId);
      const val = prompt(
        t('budgetPrompt', { category: catName, currency: curLabel }, state.lang),
        String(existing?.limit || 1000)
      );
      if (val === null) return;
      const num = Number(val);
      if (!Number.isFinite(num) || num < 0) return showToast(t('invalidBudget', {}, state.lang));
      await putItem('budgets', { category: catId, limit: Math.round(num * 100) / 100 });
      await refreshData();
      showToast(t('budgetUpdatedToast', {}, state.lang));
    });
  });
}

function renderLedger() {
  const query = ($('#ledgerSearch').value || '').trim().toLowerCase();
  const catFilter = $('#ledgerCatFilter').value || 'all';

  const filtered = state.transactions.filter((txItem) => {
    if (catFilter !== 'all' && txItem.category !== catFilter) return false;
    if (query) {
      const hay = `${txItem.merchant} ${txItem.note} ${txItem.date}`.toLowerCase();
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
      `<strong>${escapeHtml(t('detectedItems', { count: state.pendingReceiptItems.length }, state.lang))}</strong><br>` +
      state.pendingReceiptItems
        .slice(0, 8)
        .map((it) => `• ${escapeHtml(it.name)} — ${fmtMoney(it.price)}`)
        .join('<br>') +
      (state.pendingReceiptItems.length > 8
        ? `<br>${escapeHtml(t('andMoreItems', { count: state.pendingReceiptItems.length - 8 }, state.lang))}`
        : '');
  } else {
    itemsBox.textContent = t('reviewParsedHint', {}, state.lang);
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
    txt.textContent = t('networkOnline', {}, state.lang);
  } else {
    pill.classList.add('offline');
    txt.textContent = t('networkOffline', {}, state.lang);
  }
}

function setLanguage(newLang) {
  state.lang = saveLang(newLang);
  applyDocumentLanguage(state.lang);
  updateNetworkBadge();
  recomputeSuggestions();
  renderAll();
  showToast(t('langChangedToast', {}, state.lang));
}

function bindEvents() {
  // Language switcher (topbar + settings)
  $('#langToggleBtn').addEventListener('click', () => {
    setLanguage(state.lang === 'ar' ? 'en' : 'ar');
  });
  $('#langSelect').addEventListener('change', (e) => {
    setLanguage(e.target.value);
  });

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
    showToast(t('txSavedToast', {}, state.lang));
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
      const curLabel = getCurrencyLabel(state.currency, state.lang);
      statusText.textContent = t(
        'parsedStatus',
        { merchant: parsed.merchant, total: fmtMoney(parsed.total), currency: curLabel },
        state.lang
      );
      showToast(t('receiptScannedToast', {}, state.lang));
    } catch (err) {
      statusText.textContent = err.message || t('ocrErrorDefault', {}, state.lang);
      showToast(t('ocrErrorToast', {}, state.lang));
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
    showToast(t('parsedToast', { merchant: parsed.merchant }, state.lang));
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
    showToast(t('billAddedToast', {}, state.lang));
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
    showToast(t('goalCreatedToast', {}, state.lang));
  });

  // Ledger filters
  $('#ledgerSearch').addEventListener('input', renderLedger);
  $('#ledgerCatFilter').addEventListener('change', renderLedger);

  // Preload OCR
  $('#preloadOcrBtn').addEventListener('click', async () => {
    const st = $('#preloadOcrStatus');
    try {
      await preloadOcrEngine((msg) => (st.textContent = msg));
      showToast(t('ocrCachedToast', {}, state.lang));
    } catch (err) {
      st.textContent = err.message;
      showToast(t('ocrConnectToast', {}, state.lang));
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
    for (const txItem of state.transactions) {
      const cat = getCat(txItem.category);
      const acc = state.accounts.find((a) => a.id === txItem.accountId);
      rows.push([
        txItem.date,
        txItem.type,
        getCatName(cat, state.lang),
        `"${(txItem.merchant || '').replace(/"/g, '""')}"`,
        txItem.amount,
        state.currency,
        `"${(acc ? getAccountName(acc, state.lang) : '').replace(/"/g, '""')}"`,
        `"${(txItem.note || '').replace(/"/g, '""')}"`
      ]);
    }
    const csv = '\uFEFF' + rows.map((r) => r.join(',')).join('\n');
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
      showToast(t('backupRestoredToast', {}, state.lang));
    } catch {
      showToast(t('invalidBackupToast', {}, state.lang));
    } finally {
      e.target.value = '';
    }
  });

  // Currency
  $('#currencySelect').addEventListener('change', async (e) => {
    await setSetting('currency', e.target.value);
    await refreshData();
    showToast(t('currencySetToast', { currency: e.target.value }, state.lang));
  });

  window.addEventListener('online', updateNetworkBadge);
  window.addEventListener('offline', updateNetworkBadge);
}

async function init() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  applyDocumentLanguage(state.lang);
  updateNetworkBadge();
  await seedIfEmpty();
  bindEvents();
  await refreshData();
}

init();
