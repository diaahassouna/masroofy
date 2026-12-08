import { CATEGORIES, addTransaction, payRecurringBill, contributeToGoal, putItem } from './db.js';
import { t, getCatName, getAccountName, getCurrencyLabel } from './i18n.js';

/**
 * Generate permission-based household suggestions.
 * Nothing is modified unless the user explicitly taps "Approve".
 */
export function generateSuggestions({
  accounts = [],
  transactions = [],
  recurring = [],
  savingsGoals = [],
  budgets = [],
  dismissedIds = [],
  currency = 'EGP',
  lang = 'en'
}) {
  const suggestions = [];
  const now = new Date();
  const currentMonth = now.toISOString().slice(0, 7);
  const todayDay = now.getDate();
  const curLabel = getCurrencyLabel(currency, lang);

  // 1. Due or upcoming monthly bills (within 5 days or overdue this month)
  for (const bill of recurring) {
    if (bill.lastPaidMonth === currentMonth) continue;
    const diff = bill.dueDay - todayDay;
    const suggestionId = `bill_${bill.id}_${currentMonth}`;
    if (dismissedIds.includes(suggestionId)) continue;

    if (diff <= 5) {
      const statusText =
        diff < 0
          ? t('sugOverdueBy', { days: Math.abs(diff) }, lang)
          : diff === 0
          ? t('sugDueToday', {}, lang)
          : t('sugDueIn', { days: diff }, lang);
      const amtStr = bill.amount.toLocaleString();
      suggestions.push({
        id: suggestionId,
        type: 'pay_bill',
        priority: diff <= 0 ? 'high' : 'medium',
        title: t('sugPayBillTitle', { name: bill.name }, lang),
        description: t('sugPayBillDesc', { name: bill.name, amount: amtStr, currency: curLabel, status: statusText }, lang),
        actionLabel: t('sugPayBillAction', { amount: amtStr, currency: curLabel }, lang),
        payload: { billId: bill.id }
      });
    }
  }

  // Filter current month expenses
  const monthTx = transactions.filter((t) => (t.date || '').startsWith(currentMonth) && t.type === 'expense');
  const spentByCat = {};
  for (const t of monthTx) {
    spentByCat[t.category] = (spentByCat[t.category] || 0) + t.amount;
  }

  // 2. Trivial & daily small expenses check (coffee, snacks, transport, pocket)
  const smallSpend =
    (spentByCat['trivial'] || 0) +
    (spentByCat['coffee_snacks'] || 0);
  const smallBudget =
    (budgets.find((b) => b.category === 'trivial')?.limit || 500) +
    (budgets.find((b) => b.category === 'coffee_snacks')?.limit || 600);

  const trivialId = `trivial_cap_${currentMonth}`;
  if (!dismissedIds.includes(trivialId) && smallSpend > smallBudget * 0.8) {
    const recommendedCap = Math.round((smallSpend * 0.85) / 50) * 50;
    suggestions.push({
      id: trivialId,
      type: 'adjust_budget',
      priority: 'medium',
      title: t('sugTrivialTitle', {}, lang),
      description: t(
        'sugTrivialDesc',
        { spent: smallSpend.toLocaleString(), cap: recommendedCap.toLocaleString(), currency: curLabel },
        lang
      ),
      actionLabel: t('sugTrivialAction', {}, lang),
      payload: { category: 'trivial', newLimit: Math.max(200, recommendedCap) }
    });
  }

  // 3. Budget warning & rebalance suggestion
  for (const b of budgets) {
    if (!b.limit || b.limit <= 0) continue;
    const spent = spentByCat[b.category] || 0;
    const sugId = `budget_over_${b.category}_${currentMonth}`;
    if (dismissedIds.includes(sugId)) continue;

    if (spent > b.limit) {
      const cat = CATEGORIES.find((c) => c.id === b.category);
      const catName = cat ? getCatName(cat, lang) : b.category;
      const nextLimit = Math.ceil((spent * 1.1) / 100) * 100;
      suggestions.push({
        id: sugId,
        type: 'adjust_budget',
        priority: 'medium',
        title: t('sugBudgetOverTitle', { category: catName }, lang),
        description: t(
          'sugBudgetOverDesc',
          {
            spent: spent.toLocaleString(),
            limit: b.limit.toLocaleString(),
            nextLimit: nextLimit.toLocaleString(),
            currency: curLabel
          },
          lang
        ),
        actionLabel: t('sugBudgetOverAction', { nextLimit: nextLimit.toLocaleString(), currency: curLabel }, lang),
        payload: { category: b.category, newLimit: nextLimit }
      });
    }
  }

  // 4. Savings transfer suggestion when liquid balance exceeds unpaid monthly bills
  const liquidAccounts = accounts.filter((a) => a.type === 'cash' || a.type === 'bank');
  const liquidBalance = liquidAccounts.reduce((s, a) => s + a.balance, 0);
  const unpaidBillsTotal = recurring
    .filter((b) => b.lastPaidMonth !== currentMonth)
    .reduce((s, b) => s + b.amount, 0);

  const surplus = liquidBalance - unpaidBillsTotal;
  const saveSugId = `save_surplus_${currentMonth}`;
  if (!dismissedIds.includes(saveSugId) && surplus >= 1000) {
    const suggestedSave = Math.min(2000, Math.floor((surplus * 0.15) / 100) * 100);
    if (suggestedSave >= 200) {
      const topGoal = savingsGoals.find((g) => g.currentAmount < g.targetAmount);
      const sourceAcc = liquidAccounts.sort((a, b) => b.balance - a.balance)[0];
      const accName = sourceAcc ? getAccountName(sourceAcc, lang) : lang === 'ar' ? 'المحفظة النقدية' : 'Cash';
      suggestions.push({
        id: saveSugId,
        type: topGoal ? 'contribute_goal' : 'transfer_savings',
        priority: 'low',
        title: topGoal
          ? t('sugBoostGoalTitle', { name: topGoal.name }, lang)
          : t('sugTransferVaultTitle', {}, lang),
        description: t(
          'sugSaveSurplusDesc',
          {
            bills: unpaidBillsTotal.toLocaleString(),
            surplus: surplus.toLocaleString(),
            amount: suggestedSave.toLocaleString(),
            currency: curLabel,
            account: accName
          },
          lang
        ),
        actionLabel: t('sugSaveSurplusAction', { amount: suggestedSave.toLocaleString(), currency: curLabel }, lang),
        payload: {
          amount: suggestedSave,
          fromAccountId: sourceAcc?.id || 'acc_cash',
          goalId: topGoal?.id || null
        }
      });
    }
  }

  return suggestions;
}

/**
 * Execute an approved suggestion ONLY after explicit user permission.
 */
export async function executeApprovedSuggestion(suggestion) {
  const { type, payload } = suggestion;
  if (type === 'pay_bill') {
    await payRecurringBill(payload.billId);
  } else if (type === 'adjust_budget') {
    await putItem('budgets', { category: payload.category, limit: payload.newLimit });
  } else if (type === 'contribute_goal' && payload.goalId) {
    await contributeToGoal(payload.goalId, payload.amount, payload.fromAccountId);
  } else if (type === 'transfer_savings') {
    await addTransaction({
      type: 'transfer',
      amount: payload.amount,
      category: 'savings_transfer',
      accountId: payload.fromAccountId,
      toAccountId: 'acc_savings',
      merchant: 'Household Savings Transfer',
      note: 'Approved advisor suggestion',
      source: 'advisor'
    });
  }
}
