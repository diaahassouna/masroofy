# Masroofy — Offline-First Personal & Household Expense PWA

An offline-first Progressive Web App (PWA) designed for Android Chrome ("Add to Home Screen").

## Features
- **100% Offline-First**: Service Worker caches the app shell; all balances, transactions, monthly bills, budgets, and savings goals are stored locally in IndexedDB.
- **Supermarket Receipt Scanner (English & Arabic)**: Recognizes Egyptian supermarkets including **Carrefour / كارفور**, **Oscar / أوسكار**, **Mahmoud El Far / محمود الفار**, Seoudi, Hyper One, Spinneys, Kazyon, BIM, Metro, and Fathalla. Preprocesses thermal receipt images and extracts store name, date, total, and line items.
- **Granular & Trivial Expense Tracking**: 1-tap quick chips for coffee, metro/bus, water/snacks, and pocket expenses, plus full manual entry.
- **Monthly Recurring Bills & Savings Goals**: Track rent, installments, utilities, and savings goals with 1-tap "Approve & Pay" and "+ Add Savings".
- **Permission-Based Household Advisor**: Suggests bill payments, savings transfers, and budget adjustments — nothing is modified unless you tap **Approve**.
- **Backups**: Export/import full JSON backups or export CSV spreadsheets.

## Installing on Your Android Phone
1. Host this folder on any HTTPS static host (GitHub Pages, Netlify, Cloudflare Pages) or on your local network.
2. Open the URL in **Chrome on Android**.
3. Tap the **⋮ menu → Add to Home screen / Install app**.
4. In the app's **Ledger** tab, tap **"Cache English + Arabic OCR for Offline Use"** once while on Wi-Fi so receipt scanning also works completely offline.
