/**
 * Masroofy Offline IndexedDB Storage Layer
 * All financial data stays 100% on-device in IndexedDB.
 */

const DB_NAME = 'masroofy_db';
const DB_VERSION = 1;

export const CATEGORIES = [
  { id: 'groceries', name: 'Groceries', nameAr: 'بقالة وسوبرماركت', icon: '🛒', color: '#10b981', type: 'expense', defaultBudget: 4000 },
  { id: 'transport', name: 'Transportation', nameAr: 'مواصلات', icon: '🚕', color: '#3b82f6', type: 'expense', defaultBudget: 1200 },
  { id: 'rent_installments', name: 'Rent & Installments', nameAr: 'إيجار وأقساط', icon: '🏠', color: '#8b5cf6', type: 'expense', defaultBudget: 6000 },
  { id: 'utilities', name: 'Utilities & Bills', nameAr: 'فواتير ومرافق', icon: '💡', color: '#f59e0b', type: 'expense', defaultBudget: 1500 },
  { id: 'coffee_snacks', name: 'Coffee & Snacks', nameAr: 'قهوة وسناكس', icon: '☕', color: '#ec4899', type: 'expense', defaultBudget: 600 },
  { id: 'dining', name: 'Dining & Delivery', nameAr: 'مطاعم ودليفري', icon: '🍽️', color: '#f97316', type: 'expense', defaultBudget: 1500 },
  { id: 'household', name: 'Household & Cleaning', nameAr: 'مستلزمات المنزل', icon: '🧹', color: '#14b8a6', type: 'expense', defaultBudget: 800 },
  { id: 'health', name: 'Health & Pharmacy', nameAr: 'صحة وصيدلية', icon: '💊', color: '#ef4444', type: 'expense', defaultBudget: 800 },
  { id: 'telecom', name: 'Mobile & Internet', nameAr: 'موبايل وإنترنت', icon: '📱', color: '#06b6d4', type: 'expense', defaultBudget: 500 },
  { id: 'trivial', name: 'Trivial & Pocket', nameAr: 'مصروفات يومية صغيرة', icon: '🪙', color: '#64748b', type: 'expense', defaultBudget: 500 },
  { id: 'shopping', name: 'Shopping & Personal', nameAr: 'ملابس ومشتريات', icon: '🛍️', color: '#a855f7', type: 'expense', defaultBudget: 1000 },
  { id: 'income', name: 'Income / Salary', nameAr: 'دخل / راتب', icon: '💰', color: '#22c55e', type: 'income', defaultBudget: 0 },
  { id: 'savings_transfer', name: 'Savings Transfer', nameAr: 'تحويل للادخار', icon: '🏦', color: '#0d9488', type: 'transfer', defaultBudget: 0 }
];

export const QUICK_TRIVIAL_PRESETS = [
  { label: 'Coffee', labelAr: 'قهوة', amount: 45, category: 'coffee_snacks', icon: '☕' },
  { label: 'Metro / Bus', labelAr: 'مترو / أتوبيس', amount: 15, category: 'transport', icon: '🚇' },
  { label: 'Water / Snack', labelAr: 'مياه / سناكس', amount: 20, category: 'trivial', icon: '🥤' },
  { label: 'Microbus / TukTuk', labelAr: 'ميكروباص / توك توك', amount: 25, category: 'transport', icon: '🚐' },
  { label: 'Tip / Parking', labelAr: 'إكرامية / ركنة', amount: 20, category: 'trivial', icon: '🅿️' },
  { label: 'Bread / Bakery', labelAr: 'عيش / مخبوزات', amount: 30, category: 'groceries', icon: '🥖' }
];

let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('accounts')) {
        db.createObjectStore('accounts', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('transactions')) {
        const txStore = db.createObjectStore('transactions', { keyPath: 'id' });
        txStore.createIndex('date', 'date', { unique: false });
        txStore.createIndex('category', 'category', { unique: false });
      }
      if (!db.objectStoreNames.contains('recurring')) {
        db.createObjectStore('recurring', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('savingsGoals')) {
        db.createObjectStore('savingsGoals', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('budgets')) {
        db.createObjectStore('budgets', { keyPath: 'category' });
      }
      if (!db.objectStoreNames.contains('approvals')) {
        db.createObjectStore('approvals', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function uid(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

async function tx(storeName, mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);
    const result = fn(store);
    transaction.oncomplete = () => resolve(result?.result ?? result);
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function getAll(storeName) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly');
    const store = transaction.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function putItem(storeName, item) {
  return tx(storeName, 'readwrite', (store) => store.put(item));
}

export async function deleteItem(storeName, key) {
  return tx(storeName, 'readwrite', (store) => store.delete(key));
}

export async function getSetting(key, fallback = null) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('settings', 'readonly');
    const req = transaction.objectStore('settings').get(key);
    req.onsuccess = () => resolve(req.result ? req.result.value : fallback);
    req.onerror = () => reject(req.error);
  });
}

export async function setSetting(key, value) {
  return putItem('settings', { key, value });
}

export async function seedIfEmpty() {
  const accounts = await getAll('accounts');
  if (accounts.length === 0) {
    const defaults = [
      { id: 'acc_cash', name: 'Cash Wallet', nameAr: 'المحفظة النقدية', icon: '💵', balance: 0, type: 'cash' },
      { id: 'acc_bank', name: 'Bank / Card', nameAr: 'البنك / البطاقة', icon: '💳', balance: 0, type: 'bank' },
      { id: 'acc_savings', name: 'Savings Vault', nameAr: 'حصالة الادخار', icon: '🏦', balance: 0, type: 'savings' }
    ];
    for (const acc of defaults) {
      await putItem('accounts', acc);
    }
  }

  const budgets = await getAll('budgets');
  if (budgets.length === 0) {
    for (const cat of CATEGORIES) {
      if (cat.type === 'expense') {
        await putItem('budgets', { category: cat.id, limit: cat.defaultBudget });
      }
    }
  }

  const currency = await getSetting('currency', null);
  if (!currency) {
    await setSetting('currency', 'EGP');
    await setSetting('monthlyIncomeTarget', 0);
    await setSetting('dismissedAdvisorIds', []);
  }
}

/**
 * Add a transaction and atomically update the corresponding account balance.
 */
export async function addTransaction({
  type = 'expense',
  amount,
  category = 'trivial',
  accountId = 'acc_cash',
  toAccountId = null,
  merchant = '',
  note = '',
  date = new Date().toISOString(),
  items = [],
  source = 'manual'
}) {
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new Error('Amount must be greater than zero.');
  }

  const record = {
    id: uid('tx'),
    type,
    amount: Math.round(numericAmount * 100) / 100,
    category,
    accountId,
    toAccountId,
    merchant: merchant.trim(),
    note: note.trim(),
    date,
    items,
    source,
    createdAt: new Date().toISOString()
  };

  await putItem('transactions', record);

  const accounts = await getAll('accounts');
  const fromAcc = accounts.find((a) => a.id === accountId);
  if (fromAcc) {
    if (type === 'expense') {
      fromAcc.balance = Math.round((fromAcc.balance - record.amount) * 100) / 100;
    } else if (type === 'income') {
      fromAcc.balance = Math.round((fromAcc.balance + record.amount) * 100) / 100;
    } else if (type === 'transfer') {
      fromAcc.balance = Math.round((fromAcc.balance - record.amount) * 100) / 100;
      const toAcc = accounts.find((a) => a.id === toAccountId);
      if (toAcc) {
        toAcc.balance = Math.round((toAcc.balance + record.amount) * 100) / 100;
        await putItem('accounts', toAcc);
      }
    }
    await putItem('accounts', fromAcc);
  }

  return record;
}

/**
 * Delete a transaction and reverse its balance effect.
 */
export async function removeTransaction(txId) {
  const allTx = await getAll('transactions');
  const target = allTx.find((t) => t.id === txId);
  if (!target) return;

  const accounts = await getAll('accounts');
  const fromAcc = accounts.find((a) => a.id === target.accountId);
  if (fromAcc) {
    if (target.type === 'expense') {
      fromAcc.balance = Math.round((fromAcc.balance + target.amount) * 100) / 100;
    } else if (target.type === 'income') {
      fromAcc.balance = Math.round((fromAcc.balance - target.amount) * 100) / 100;
    } else if (target.type === 'transfer') {
      fromAcc.balance = Math.round((fromAcc.balance + target.amount) * 100) / 100;
      const toAcc = accounts.find((a) => a.id === target.toAccountId);
      if (toAcc) {
        toAcc.balance = Math.round((toAcc.balance - target.amount) * 100) / 100;
        await putItem('accounts', toAcc);
      }
    }
    await putItem('accounts', fromAcc);
  }

  await deleteItem('transactions', txId);
}

export async function addRecurringBill({ name, amount, category = 'rent_installments', dueDay = 1, accountId = 'acc_bank' }) {
  const bill = {
    id: uid('bill'),
    name: name.trim(),
    amount: Math.round(Number(amount) * 100) / 100,
    category,
    dueDay: Math.min(28, Math.max(1, Number(dueDay) || 1)),
    accountId,
    lastPaidMonth: null
  };
  await putItem('recurring', bill);
  return bill;
}

export async function payRecurringBill(billId) {
  const bills = await getAll('recurring');
  const bill = bills.find((b) => b.id === billId);
  if (!bill) throw new Error('Bill not found');

  const monthKey = new Date().toISOString().slice(0, 7);
  await addTransaction({
    type: 'expense',
    amount: bill.amount,
    category: bill.category,
    accountId: bill.accountId,
    merchant: bill.name,
    note: `Monthly bill (${monthKey})`,
    source: 'recurring'
  });

  bill.lastPaidMonth = monthKey;
  await putItem('recurring', bill);
  return bill;
}

export async function addSavingsGoal({ name, targetAmount, currentAmount = 0, monthlyTarget = 0 }) {
  const goal = {
    id: uid('goal'),
    name: name.trim(),
    targetAmount: Math.round(Number(targetAmount) * 100) / 100,
    currentAmount: Math.round(Number(currentAmount) * 100) / 100,
    monthlyTarget: Math.round(Number(monthlyTarget || 0) * 100) / 100,
    createdAt: new Date().toISOString()
  };
  await putItem('savingsGoals', goal);
  return goal;
}

export async function contributeToGoal(goalId, amount, fromAccountId = 'acc_cash') {
  const goals = await getAll('savingsGoals');
  const goal = goals.find((g) => g.id === goalId);
  if (!goal) throw new Error('Savings goal not found');

  const numericAmount = Math.round(Number(amount) * 100) / 100;
  await addTransaction({
    type: 'transfer',
    amount: numericAmount,
    category: 'savings_transfer',
    accountId: fromAccountId,
    toAccountId: 'acc_savings',
    merchant: `Goal: ${goal.name}`,
    note: 'Contribution to savings goal',
    source: 'savings'
  });

  goal.currentAmount = Math.round((goal.currentAmount + numericAmount) * 100) / 100;
  await putItem('savingsGoals', goal);
  return goal;
}

export async function exportAllData() {
  const stores = ['accounts', 'transactions', 'recurring', 'savingsGoals', 'budgets', 'settings'];
  const dump = { exportedAt: new Date().toISOString(), app: 'Masroofy', version: 1, data: {} };
  for (const s of stores) {
    dump.data[s] = await getAll(s);
  }
  return dump;
}

export async function importAllData(dump) {
  if (!dump || !dump.data) throw new Error('Invalid backup file');
  const stores = ['accounts', 'transactions', 'recurring', 'savingsGoals', 'budgets', 'settings'];
  for (const s of stores) {
    if (Array.isArray(dump.data[s])) {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const transaction = db.transaction(s, 'readwrite');
        const store = transaction.objectStore(s);
        store.clear();
        for (const item of dump.data[s]) {
          store.put(item);
        }
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
      });
    }
  }
}
