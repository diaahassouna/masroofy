/**
 * Masroofy Receipt OCR & Egyptian Supermarket Parser
 * Supports English & Arabic receipts (Carrefour, Oscar, Mahmoud El Far, etc.)
 * Works offline once Tesseract.js + eng/ara traineddata are cached by sw.js.
 */

const TESSERACT_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';

const STORE_PATTERNS = [
  { name: 'Carrefour', category: 'groceries', patterns: [/carrefour/i, /كارفور/, /majid\s*al\s*futtaim/i] },
  { name: 'Oscar Grand Stores', category: 'groceries', patterns: [/oscar/i, /أوسكار/, /اوسكار/] },
  { name: 'Mahmoud El Far', category: 'groceries', patterns: [/mahmoud\s*el\s*far/i, /el\s*far/i, /محمود\s*الفار/, /الفار/] },
  { name: 'Seoudi Market', category: 'groceries', patterns: [/seoudi/i, /سعودي/] },
  { name: 'Hyper One', category: 'groceries', patterns: [/hyper\s*one/i, /هايبر\s*وان/] },
  { name: 'Spinneys', category: 'groceries', patterns: [/spinneys/i, /سبينيز/] },
  { name: 'Kazyon', category: 'groceries', patterns: [/kazyon/i, /كازيون/] },
  { name: 'BIM', category: 'groceries', patterns: [/\bbim\b/i, /بيم/] },
  { name: 'Metro Market', category: 'groceries', patterns: [/metro\s*market/i, /مترو/] },
  { name: 'Fathalla Market', category: 'groceries', patterns: [/fathalla/i, /فتح\s*الله/] },
  { name: 'El Ezaby Pharmacy', category: 'health', patterns: [/ezaby/i, /العزبي/, /pharmacy/i, /صيدلية/] },
  { name: 'Uber / Careem', category: 'transport', patterns: [/uber/i, /careem/i, /أوبر/, /كريم/, /indrive/i] }
];

const TOTAL_KEYWORDS = [
  /(?:grand\s*total|net\s*total|total\s*due|amount\s*due|total\s*egp|total)\s*[:\-]?\s*([0-9]+(?:[.,][0-9]{1,2})?)/i,
  /(?:الإجمالي\s*النهائي|الاجمالي\s*النهائي|الصافي|المستحق|المطلوب|الإجمالي|الاجمالي|المجموع)\s*[:\-]?\s*([0-9]+(?:[.,][0-9]{1,2})?)/
];

const IGNORE_LINE_RE = /(subtotal|sub\s*total|vat|tax|change|cash|visa|mastercard|card|discount|loyalty|points|thank\s*you|ضريبة|الباقي|نقدي|فيزا|خصم|شكرا|فرع|تاريخ|فاتورة|رقم)/i;

/**
 * Convert Arabic-Indic digits (٠-٩) and decimal separator (٫) to Western ASCII.
 */
export function normalizeDigits(text) {
  if (!text) return '';
  const arabicNums = '٠١٢٣٤٥٦٧٨٩';
  return text
    .replace(/[٠-٩]/g, (d) => String(arabicNums.indexOf(d)))
    .replace(/٫/g, '.')
    .replace(/،/g, ',');
}

/**
 * Preprocess a receipt image on a canvas for higher OCR accuracy on thermal paper.
 */
export async function preprocessReceiptImage(file) {
  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = imgUrl;
    });

    const maxWidth = 1400;
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.round(img.width * scale);
    const height = Math.round(img.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    // Grayscale + contrast boost for faded thermal receipts
    const contrast = 1.45;
    const intercept = 128 * (1 - contrast);
    for (let i = 0; i < data.length; i += 4) {
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const boosted = Math.max(0, Math.min(255, gray * contrast + intercept));
      data[i] = boosted;
      data[i + 1] = boosted;
      data[i + 2] = boosted;
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

async function ensureTesseractLoaded() {
  if (window.Tesseract) return window.Tesseract;
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = TESSERACT_CDN;
    script.async = true;
    script.onload = resolve;
    script.onerror = () => reject(new Error('OCR engine unavailable offline. Connect once to cache English + Arabic OCR.'));
    document.head.appendChild(script);
  });
  return window.Tesseract;
}

/**
 * Preload and cache Tesseract.js + English & Arabic models for offline use.
 */
export async function preloadOcrEngine(onStatus = () => {}) {
  onStatus('Loading OCR engine...');
  const Tesseract = await ensureTesseractLoaded();
  onStatus('Downloading & caching English + Arabic models...');
  const worker = await Tesseract.createWorker('eng+ara', 1, {
    logger: (m) => {
      if (m.status) {
        const pct = m.progress ? ` (${Math.round(m.progress * 100)}%)` : '';
        onStatus(`${m.status}${pct}`);
      }
    }
  });
  await worker.terminate();
  onStatus('Offline OCR ready (English + Arabic cached)');
}

/**
 * Run OCR on a receipt image file and parse its contents.
 */
export async function scanReceiptImage(file, onProgress = () => {}) {
  onProgress('Enhancing receipt image...');
  const processedDataUrl = await preprocessReceiptImage(file);

  onProgress('Starting offline OCR...');
  const Tesseract = await ensureTesseractLoaded();
  const worker = await Tesseract.createWorker('eng+ara', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text') {
        onProgress(`Reading receipt... ${Math.round((m.progress || 0) * 100)}%`);
      } else if (m.status) {
        onProgress(m.status);
      }
    }
  });

  try {
    const { data } = await worker.recognize(processedDataUrl);
    const parsed = parseReceiptText(data.text || '');
    return {
      ...parsed,
      rawText: data.text || '',
      previewUrl: processedDataUrl
    };
  } finally {
    await worker.terminate();
  }
}

/**
 * Parse raw English/Arabic receipt text into store, total, date, category, and line items.
 */
export function parseReceiptText(rawText) {
  const normalized = normalizeDigits(rawText);
  const lines = normalized
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 1);

  let merchant = '';
  let category = 'groceries';

  for (const store of STORE_PATTERNS) {
    if (store.patterns.some((re) => re.test(normalized))) {
      merchant = store.name;
      category = store.category;
      break;
    }
  }

  if (!merchant && lines.length > 0) {
    // Fallback: first non-numeric header line
    const header = lines.find((l) => /[a-zA-Z\u0600-\u06FF]{3,}/.test(l) && !/^\d+$/.test(l));
    if (header) merchant = header.slice(0, 40);
  }

  // Extract total
  let total = null;
  for (const re of TOTAL_KEYWORDS) {
    const match = normalized.match(re);
    if (match && match[1]) {
      const val = parseFloat(match[1].replace(',', '.'));
      if (Number.isFinite(val) && val > 0) {
        total = val;
        break;
      }
    }
  }

  // Extract line items (e.g. "Milk 1L  45.50" or "جبنة 85.00")
  const items = [];
  const itemPriceRe = /^(.+?)\s+(\d+(?:[.,]\d{1,2}))(?:\s*(?:egp|le|ج\.?م|جنيه))?$/i;

  for (const line of lines) {
    if (IGNORE_LINE_RE.test(line)) continue;
    if (/total|الإجمالي|الاجمالي|الصافي|المستحق/i.test(line)) continue;
    const match = line.match(itemPriceRe);
    if (match) {
      const name = match[1].replace(/[*#_=\-]+/g, ' ').trim();
      const price = parseFloat(match[2].replace(',', '.'));
      if (name.length >= 2 && Number.isFinite(price) && price > 0 && price < 50000) {
        items.push({ name, price });
      }
    }
  }

  // If no explicit TOTAL keyword matched, use the largest plausible amount or sum of items
  if (total === null) {
    const allPrices = [];
    const priceMatches = normalized.matchAll(/\b(\d{1,5}\.\d{2})\b/g);
    for (const m of priceMatches) {
      const v = parseFloat(m[1]);
      if (v > 0 && v < 100000) allPrices.push(v);
    }
    if (allPrices.length > 0) {
      total = Math.max(...allPrices);
    } else if (items.length > 0) {
      total = Math.round(items.reduce((s, it) => s + it.price, 0) * 100) / 100;
    }
  }

  // Extract date if present (DD/MM/YYYY or YYYY-MM-DD)
  let date = new Date().toISOString().slice(0, 10);
  const dmy = normalized.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3];
    if (Number(month) <= 12 && Number(day) <= 31) {
      date = `${year}-${month}-${day}`;
    }
  }

  return {
    merchant: merchant || 'Supermarket Receipt',
    category,
    total: total || 0,
    date,
    items
  };
}
