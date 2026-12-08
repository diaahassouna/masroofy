/**
 * Masroofy Bilingual i18n Module (English LTR & Arabic RTL)
 */

const LANG_STORAGE_KEY = 'masroofy_lang';

export const ACCOUNT_NAMES_AR = {
  acc_cash: 'المحفظة النقدية',
  acc_bank: 'البنك / البطاقة',
  acc_savings: 'حصالة الادخار'
};

export const CURRENCY_NAMES = {
  EGP: { en: 'EGP', ar: 'ج.م' },
  USD: { en: 'USD', ar: 'دولار' },
  SAR: { en: 'SAR', ar: 'ر.س' },
  AED: { en: 'AED', ar: 'د.إ' },
  EUR: { en: 'EUR', ar: 'يورو' }
};

export const TRANSLATIONS = {
  en: {
    appTitle: 'Masroofy — Personal & Household Expenses',
    brandName: 'Masroofy',
    brandSubtitle: 'Offline Household Ledger',
    langToggleLabel: 'العربية',
    langToggleTitle: 'Switch to Arabic',
    networkOnline: 'Online (Offline Ready)',
    networkOffline: 'Offline Mode',
    networkBadgeTitle: 'Offline-first status',

    totalNetBalance: 'Total Net Balance',
    monthSpent: 'This Month Spent',
    monthIncome: 'This Month Income',
    totalSaved: 'Total Saved',
    tapAdjustBalance: 'Tap to adjust balance',
    setBalancePrompt: 'Set current balance for {name} ({currency}):',
    invalidAmount: 'Invalid amount',
    balanceUpdated: '{name} balance updated',

    advisorBanner: '✨ <strong>{count}</strong> household suggestion(s) waiting for your permission',
    reviewBtn: 'Review',

    quickTrivialLog: 'Quick Trivial Log',
    quickTrivialHint: '1-tap small expenses',
    quickTrivialNote: 'Quick trivial log',
    loggedQuick: 'Logged {label} (-{amount} {currency})',

    recentActivity: 'Recent Activity',
    seeAll: 'See all',
    noTransactions: 'No transactions yet. Tap Add/Scan or a quick chip to log one.',
    itemsCount: ' • {count} items',
    deleteBtn: 'Delete',
    confirmDeleteTx: 'Delete this transaction and reverse its balance change?',
    txDeleted: 'Transaction deleted',

    scanReceiptTitle: 'Scan Supermarket Receipt',
    scanReceiptHint: 'Carrefour, Oscar, Mahmoud El Far...',
    scanReceiptDesc: 'Supports English & Arabic receipts offline once OCR is cached.',
    takePhotoBtn: '📷 Take Photo / Choose Receipt',
    pasteReceiptBtn: '📋 Paste Receipt or Bank SMS Text',
    pastePlaceholder: 'Paste receipt text or bank SMS alert here...',
    parseTextBtn: 'Parse Text',
    processing: 'Processing...',
    detectedItems: 'Detected {count} item(s):',
    andMoreItems: '...and {count} more',
    reviewParsedHint: 'Review store, date & total below, then tap Save Transaction.',
    parsedStatus: 'Parsed: {merchant} ({total} {currency})',
    receiptScannedToast: 'Receipt scanned! Review & save.',
    ocrErrorDefault: 'Could not scan receipt.',
    ocrErrorToast: 'OCR error — check text or enter manually',
    parsedToast: 'Parsed {merchant}',

    logTxTitle: 'Log Expense or Income',
    typeExpense: 'Expense',
    typeIncome: 'Income',
    typeTransfer: 'Transfer',
    amountLabel: 'Amount',
    dateLabel: 'Date',
    categoryLabel: 'Category',
    accountLabel: 'Account',
    toAccountLabel: 'To Account',
    merchantLabel: 'Store / Description',
    merchantPlaceholder: 'e.g., Carrefour, Metro ticket, Coffee...',
    noteLabel: 'Note (optional)',
    notePlaceholder: 'Details or household member',
    saveTxBtn: 'Save Transaction',
    txSavedToast: 'Transaction saved!',

    billsTitle: 'Monthly Recurring Bills',
    addBillBtn: '+ Add Bill',
    billNameLabel: 'Bill Name',
    billNamePlaceholder: 'Rent, Car Installment, WE Internet...',
    dueDayLabel: 'Due Day (1–28)',
    payFromAccountLabel: 'Pay From Account',
    saveBillBtn: 'Save Monthly Bill',
    noBills: 'No monthly bills added yet (e.g., Rent, Installments, Internet). Tap "+ Add Bill" above.',
    statusPaid: 'Paid',
    statusOverdue: 'Overdue (Day {day})',
    statusDue: 'Due Day {day}',
    approveAndPay: 'Approve & Pay',
    removeBtn: 'Remove',
    billPaidToast: 'Bill paid and logged',
    billAddedToast: 'Monthly bill added',
    billRemovedToast: 'Monthly bill removed',

    goalsTitle: 'Savings Goals',
    newGoalBtn: '+ New Goal',
    goalNameLabel: 'Goal Name',
    goalNamePlaceholder: 'Emergency Fund, New Fridge, Travel...',
    targetAmountLabel: 'Target Amount',
    alreadySavedLabel: 'Already Saved',
    createGoalBtn: 'Create Savings Goal',
    noGoals: 'No savings goals yet. Tap "+ New Goal" to start saving.',
    addSavingsBtn: '+ Add Savings',
    goalContributePrompt: 'How much to transfer to this goal ({currency})?',
    goalSavedToast: 'Saved {amount} {currency}!',
    goalCreatedToast: 'Savings goal created',

    advisorTitle: 'Household Organizer',
    advisorHint: 'Acts only with your permission',
    advisorDesc: 'Review suggestions below. Nothing changes unless you tap <strong>Approve</strong>.',
    noSuggestions: 'All caught up! No pending household suggestions right now.',
    dismissBtn: 'Dismiss',
    approvedToast: 'Approved & applied!',
    dismissedToast: 'Suggestion dismissed',

    budgetsTitle: 'Monthly Category Budgets',
    budgetsHint: 'Tap limit to edit',
    budgetPrompt: 'Monthly budget limit for {category} ({currency}):',
    invalidBudget: 'Invalid budget',
    budgetUpdatedToast: 'Budget updated',

    ledgerTitle: 'Transaction Ledger',
    searchPlaceholder: 'Search store or note...',
    allCategories: 'All Categories',

    settingsTitle: 'Offline OCR, Language & Backups',
    preloadOcrBtn: '📥 Cache English + Arabic OCR for Offline Use',
    ocrCachedToast: 'Offline OCR cached!',
    ocrConnectToast: 'Connect to internet once to cache OCR',
    exportJsonBtn: 'Export JSON Backup',
    exportCsvBtn: 'Export CSV',
    importJsonBtn: '📤 Restore from JSON Backup',
    backupRestoredToast: 'Backup restored!',
    invalidBackupToast: 'Invalid backup file',
    currencyLabel: 'Currency',
    currencySetToast: 'Currency set to {currency}',
    languageLabel: 'Language',
    langOptionEn: 'English (LTR)',
    langOptionAr: 'العربية (RTL)',
    langChangedToast: 'Language switched to English',

    navHome: 'Home',
    navAdd: 'Add/Scan',
    navBills: 'Bills/Save',
    navAdvisor: 'Advisor',
    navLedger: 'Ledger',

    // Advisor dynamic strings
    sugOverdueBy: 'overdue by {days} day(s)',
    sugDueToday: 'due today',
    sugDueIn: 'due in {days} day(s)',
    sugPayBillTitle: 'Pay {name}',
    sugPayBillDesc: '{name} ({amount} {currency}) is {status}. Approve to log this expense and update your balance?',
    sugPayBillAction: 'Approve & Pay {amount} {currency}',
    sugTrivialTitle: 'Organize Small Daily Spending',
    sugTrivialDesc: 'Coffee, snacks & trivial expenses reached {spent} {currency} this month. Would you like to set a tighter {cap} {currency} pocket budget?',
    sugTrivialAction: 'Approve Budget Cap',
    sugBudgetOverTitle: '{category} Over Budget',
    sugBudgetOverDesc: 'You spent {spent} {currency} vs your {limit} {currency} limit. Increase limit to {nextLimit} {currency} to keep your plan realistic?',
    sugBudgetOverAction: 'Approve {nextLimit} {currency}',
    sugBoostGoalTitle: 'Boost "{name}" Savings',
    sugTransferVaultTitle: 'Move Surplus to Savings Vault',
    sugSaveSurplusDesc: 'After covering unpaid monthly bills ({bills} {currency}), you have {surplus} {currency} available. Move {amount} {currency} from {account} to savings?',
    sugSaveSurplusAction: 'Approve Save {amount} {currency}',

    // OCR status strings
    ocrLoadingEngine: 'Loading OCR engine...',
    ocrDownloadingModels: 'Downloading & caching English + Arabic models...',
    ocrReady: 'Offline OCR ready (English + Arabic cached)',
    ocrEnhancing: 'Enhancing receipt image...',
    ocrStarting: 'Starting offline OCR...',
    ocrReading: 'Reading receipt... {pct}%',
    ocrUnavailableOffline: 'OCR engine unavailable offline. Connect once to cache English + Arabic OCR.',
    supermarketReceiptDefault: 'Supermarket Receipt'
  },

  ar: {
    appTitle: 'مصروفي — إدارة المصروفات الشخصية والمنزلية',
    brandName: 'مصروفي',
    brandSubtitle: 'دفتر المصروفات بدون إنترنت',
    langToggleLabel: 'EN',
    langToggleTitle: 'التبديل إلى الإنجليزية',
    networkOnline: 'متصل (جاهز بدون إنترنت)',
    networkOffline: 'وضع عدم الاتصال',
    networkBadgeTitle: 'حالة العمل بدون إنترنت',

    totalNetBalance: 'إجمالي الرصيد الصافي',
    monthSpent: 'مصروفات الشهر',
    monthIncome: 'دخل الشهر',
    totalSaved: 'إجمالي المدخرات',
    tapAdjustBalance: 'اضغط لتعديل الرصيد',
    setBalancePrompt: 'أدخل الرصيد الحالي لحساب {name} ({currency}):',
    invalidAmount: 'المبلغ غير صحيح',
    balanceUpdated: 'تم تحديث رصيد {name}',

    advisorBanner: '✨ لديك <strong>{count}</strong> اقتراح/اقتراحات منزلية بانتظار موافقتك',
    reviewBtn: 'مراجعة',

    quickTrivialLog: 'تسجيل سريع للمصروفات الصغيرة',
    quickTrivialHint: 'ضغطة واحدة للمصروفات اليومية',
    quickTrivialNote: 'تسجيل سريع',
    loggedQuick: 'تم تسجيل {label} (-{amount} {currency})',

    recentActivity: 'أحدث العمليات',
    seeAll: 'عرض الكل',
    noTransactions: 'لا توجد عمليات بعد. اضغط إضافة/مسح أو اختر من الأزرار السريعة.',
    itemsCount: ' • {count} صنف',
    deleteBtn: 'حذف',
    confirmDeleteTx: 'هل تريد حذف هذه العملية وعكس تأثيرها على الرصيد؟',
    txDeleted: 'تم حذف العملية',

    scanReceiptTitle: 'مسح فاتورة السوبرماركت',
    scanReceiptHint: 'كارفور، أوسكار، محمود الفار...',
    scanReceiptDesc: 'يدعم الفواتير العربية والإنجليزية بدون إنترنت بعد تحميل ملفات القراءة.',
    takePhotoBtn: '📷 تصوير / اختيار صورة الفاتورة',
    pasteReceiptBtn: '📋 لصق نص الفاتورة أو رسالة البنك',
    pastePlaceholder: 'الصق نص الفاتورة أو رسالة البنك هنا...',
    parseTextBtn: 'تحليل النص',
    processing: 'جاري المعالجة...',
    detectedItems: 'تم التعرف على {count} صنف:',
    andMoreItems: '...و {count} أصناف أخرى',
    reviewParsedHint: 'راجع المتجر والتاريخ والإجمالي بالأسفل ثم اضغط حفظ العملية.',
    parsedStatus: 'تم التحليل: {merchant} ({total} {currency})',
    receiptScannedToast: 'تم مسح الفاتورة! راجع البيانات واحفظ.',
    ocrErrorDefault: 'تعذر قراءة الفاتورة.',
    ocrErrorToast: 'خطأ في القراءة — راجع النص أو أدخل البيانات يدوياً',
    parsedToast: 'تم تحليل {merchant}',

    logTxTitle: 'تسجيل مصروف أو دخل',
    typeExpense: 'مصروف',
    typeIncome: 'دخل',
    typeTransfer: 'تحويل',
    amountLabel: 'المبلغ',
    dateLabel: 'التاريخ',
    categoryLabel: 'الفئة',
    accountLabel: 'الحساب',
    toAccountLabel: 'إلى حساب',
    merchantLabel: 'المتجر / الوصف',
    merchantPlaceholder: 'مثال: كارفور، تذكرة مترو، قهوة...',
    noteLabel: 'ملاحظة (اختياري)',
    notePlaceholder: 'تفاصيل أو اسم فرد الأسرة',
    saveTxBtn: 'حفظ العملية',
    txSavedToast: 'تم حفظ العملية!',

    billsTitle: 'الفواتير الشهرية المتكررة',
    addBillBtn: '+ إضافة فاتورة',
    billNameLabel: 'اسم الفاتورة',
    billNamePlaceholder: 'إيجار، قسط سيارة، إنترنت WE...',
    dueDayLabel: 'يوم الاستحقاق (1–28)',
    payFromAccountLabel: 'الدفع من حساب',
    saveBillBtn: 'حفظ الفاتورة الشهرية',
    noBills: 'لا توجد فواتير شهرية بعد (مثل الإيجار، الأقساط، الإنترنت). اضغط "+ إضافة فاتورة" بالأعلى.',
    statusPaid: 'مدفوعة',
    statusOverdue: 'متأخرة (يوم {day})',
    statusDue: 'تستحق يوم {day}',
    approveAndPay: 'موافقة ودفع',
    removeBtn: 'حذف',
    billPaidToast: 'تم دفع الفاتورة وتسجيلها',
    billAddedToast: 'تمت إضافة الفاتورة الشهرية',
    billRemovedToast: 'تم حذف الفاتورة الشهرية',

    goalsTitle: 'أهداف الادخار',
    newGoalBtn: '+ هدف جديد',
    goalNameLabel: 'اسم الهدف',
    goalNamePlaceholder: 'صندوق طوارئ، ثلاجة جديدة، سفر...',
    targetAmountLabel: 'المبلغ المستهدف',
    alreadySavedLabel: 'المبلغ المدخر حالياً',
    createGoalBtn: 'إنشاء هدف الادخار',
    noGoals: 'لا توجد أهداف ادخار بعد. اضغط "+ هدف جديد" للبدء.',
    addSavingsBtn: '+ إضافة للادخار',
    goalContributePrompt: 'كم تريد تحويله لهذا الهدف ({currency})؟',
    goalSavedToast: 'تم ادخار {amount} {currency}!',
    goalCreatedToast: 'تم إنشاء هدف الادخار',

    advisorTitle: 'منظّم مصروفات الأسرة',
    advisorHint: 'يعمل بموافقتك فقط',
    advisorDesc: 'راجع الاقتراحات التالية. لن يتغير أي شيء إلا بعد الضغط على <strong>موافقة</strong>.',
    noSuggestions: 'كل شيء منظم! لا توجد اقتراحات معلقة حالياً.',
    dismissBtn: 'تجاهل',
    approvedToast: 'تمت الموافقة والتنفيذ!',
    dismissedToast: 'تم تجاهل الاقتراح',

    budgetsTitle: 'الميزانيات الشهرية للفئات',
    budgetsHint: 'اضغط على الحد لتعديله',
    budgetPrompt: 'الحد الشهري لميزانية {category} ({currency}):',
    invalidBudget: 'قيمة الميزانية غير صحيحة',
    budgetUpdatedToast: 'تم تحديث الميزانية',

    ledgerTitle: 'سجل العمليات',
    searchPlaceholder: 'ابحث بالمتجر أو الملاحظة...',
    allCategories: 'كل الفئات',

    settingsTitle: 'القراءة بدون إنترنت، اللغة والنسخ الاحتياطي',
    preloadOcrBtn: '📥 تحميل قراءة الفواتير (عربي + إنجليزي) للعمل بدون إنترنت',
    ocrCachedToast: 'تم حفظ محرك القراءة للعمل بدون إنترنت!',
    ocrConnectToast: 'اتصل بالإنترنت مرة واحدة لتحميل ملفات القراءة',
    exportJsonBtn: 'تصدير نسخة JSON',
    exportCsvBtn: 'تصدير CSV',
    importJsonBtn: '📤 استعادة من نسخة JSON',
    backupRestoredToast: 'تمت استعادة النسخة الاحتياطية!',
    invalidBackupToast: 'ملف النسخة الاحتياطية غير صالح',
    currencyLabel: 'العملة',
    currencySetToast: 'تم تغيير العملة إلى {currency}',
    languageLabel: 'اللغة',
    langOptionEn: 'English (LTR)',
    langOptionAr: 'العربية (RTL)',
    langChangedToast: 'تم التبديل إلى اللغة العربية',

    navHome: 'الرئيسية',
    navAdd: 'إضافة/مسح',
    navBills: 'فواتير/ادخار',
    navAdvisor: 'المستشار',
    navLedger: 'السجل',

    sugOverdueBy: 'متأخرة منذ {days} يوم',
    sugDueToday: 'مستحقة اليوم',
    sugDueIn: 'مستحقة خلال {days} يوم',
    sugPayBillTitle: 'دفع {name}',
    sugPayBillDesc: 'فاتورة {name} ({amount} {currency}) {status}. هل توافق على تسجيل المصروف وتحديث الرصيد؟',
    sugPayBillAction: 'موافقة ودفع {amount} {currency}',
    sugTrivialTitle: 'تنظيم المصروفات اليومية الصغيرة',
    sugTrivialDesc: 'وصلت مصروفات القهوة والسناكس والمصروفات الصغيرة إلى {spent} {currency} هذا الشهر. هل تريد تحديد ميزانية {cap} {currency}؟',
    sugTrivialAction: 'موافقة على تحديد الميزانية',
    sugBudgetOverTitle: 'تجاوز ميزانية {category}',
    sugBudgetOverDesc: 'أنفقت {spent} {currency} مقابل حد {limit} {currency}. هل تريد رفع الحد إلى {nextLimit} {currency} ليتناسب مع خطتك؟',
    sugBudgetOverAction: 'موافقة على {nextLimit} {currency}',
    sugBoostGoalTitle: 'دعم هدف "{name}"',
    sugTransferVaultTitle: 'تحويل الفائض إلى حصالة الادخار',
    sugSaveSurplusDesc: 'بعد تغطية الفواتير الشهرية غير المدفوعة ({bills} {currency})، يتبقى لديك {surplus} {currency}. هل تريد تحويل {amount} {currency} من {account} إلى الادخار؟',
    sugSaveSurplusAction: 'موافقة على ادخار {amount} {currency}',

    ocrLoadingEngine: 'جاري تحميل محرك القراءة...',
    ocrDownloadingModels: 'جاري تحميل وحفظ نماذج العربية والإنجليزية...',
    ocrReady: 'القراءة بدون إنترنت جاهزة (تم حفظ العربية والإنجليزية)',
    ocrEnhancing: 'جاري تحسين صورة الفاتورة...',
    ocrStarting: 'جاري بدء القراءة بدون إنترنت...',
    ocrReading: 'جاري قراءة الفاتورة... {pct}%',
    ocrUnavailableOffline: 'محرك القراءة غير متاح بدون إنترنت. اتصل مرة واحدة لتحميل العربية والإنجليزية.',
    supermarketReceiptDefault: 'فاتورة سوبرماركت'
  }
};

export function getLang() {
  const saved = localStorage.getItem(LANG_STORAGE_KEY);
  if (saved === 'ar' || saved === 'en') return saved;
  return 'en';
}

export function saveLang(lang) {
  const normalized = lang === 'ar' ? 'ar' : 'en';
  localStorage.setItem(LANG_STORAGE_KEY, normalized);
  return normalized;
}

export function t(key, vars = {}, lang = getLang()) {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  let str = dict[key] ?? TRANSLATIONS.en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) {
    str = str.replaceAll(`{${k}}`, String(v));
  }
  return str;
}

export function getCatName(cat, lang = getLang()) {
  if (!cat) return '';
  return lang === 'ar' ? cat.nameAr || cat.name : cat.name;
}

export function getAccountName(acc, lang = getLang()) {
  if (!acc) return '';
  if (lang === 'ar') {
    return acc.nameAr || ACCOUNT_NAMES_AR[acc.id] || acc.name;
  }
  return acc.name;
}

export function getPresetLabel(preset, lang = getLang()) {
  if (!preset) return '';
  return lang === 'ar' ? preset.labelAr || preset.label : preset.label;
}

export function getCurrencyLabel(code, lang = getLang()) {
  const entry = CURRENCY_NAMES[code];
  if (!entry) return code;
  return lang === 'ar' ? entry.ar : entry.en;
}

export function applyDocumentLanguage(lang = getLang()) {
  const isAr = lang === 'ar';
  document.documentElement.lang = isAr ? 'ar' : 'en';
  document.documentElement.dir = isAr ? 'rtl' : 'ltr';
  document.title = t('appTitle', {}, lang);

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n, {}, lang);
  });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => {
    el.innerHTML = t(el.dataset.i18nHtml, {}, lang);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder, {}, lang);
  });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.title = t(el.dataset.i18nTitle, {}, lang);
  });
}
