import { CATEGORIES, addTransaction, payRecurringBill, contributeToGoal, putItem } from './db.js';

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
  currency = 'EGP'
}) {
  const suggestions = [];
  const now = new Date();
  const currentMonth = now.toISOString().slice(0, 7);
  const todayDay = now.getDate();

  // 1. Due or upcoming monthly bills (within 5 days or overdue this month)
  for (const bill of recurring) {
    if (bill.lastPaidMonth === currentMonth) continue;
    const diff = bill.dueDay - todayDay;
    const suggestionId = `bill_${bill.id}_${currentMonth}`;
    if (dismissedIds.includes(suggestionId)) continue;

    if (diff <= 5) {
      const statusText = diff < 0 ? `overdue by ${Math.abs(diff)} day(s)` : diff === 0 ? 'due today' : `due in ${diff} day(s)`;
      suggestions.push({
        id: suggestionId,
        type: 'pay_bill',
        priority: diff <= 0 ? 'high' : 'medium',
        title: `Pay ${bill.name}`,
        description: `${bill.name} (${bill.amount.toLocaleString()} ${currency}) is ${statusText}. Approve to log this expense and update your balance?`,
        actionLabel: `Approve & Pay ${bill.amount.toLocaleString()} ${currency}`,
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
      title: 'Organize Small Daily Spending',
      description: `Coffee, snacks & trivial expenses reached ${smallSpend.toLocaleString()} ${currency} this month. Would you like to set a tighter ${recommendedCap.toLocaleString()} ${currency} pocket budget?`,
      actionLabel: 'Approve Budget Cap',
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
      const nextLimit = Math.ceil((spent * 1.1) / 100) * 100;
      suggestions.push({
        id: sugId,
        type: 'adjust_budget',
        priority: 'medium',
        title: `${cat?.name || b.category} Over Budget`,
        description: `You spent ${spent.toLocaleString()} ${currency} vs your ${b.limit.toLocaleString()} ${currency} limit. Increase limit to ${nextLimit.toLocaleString()} ${currency} to keep your plan realistic?`,
        actionLabel: `Approve ${nextLimit.toLocaleString()} ${currency}`,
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
      suggestions.push({
        id: saveSugId,
        type: topGoal ? 'contribute_goal' : 'transfer_savings',
        priority: 'low',
        title: topGoal ? `Boost "${topGoal.name}" Savings` : 'Move Surplus to Savings Vault',
        description: `After covering unpaid monthly bills (${unpaidBillsTotal.toLocaleString()} ${currency}), you have ${surplus.toLocaleString()} ${currency} available. Move ${suggestedSave.toLocaleString()} ${currency} from ${sourceAcc?.name || 'Cash'} to savings?`,
        actionLabel: `Approve Save ${suggestedSave.toLocaleString()} ${currency}`,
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
