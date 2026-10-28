# RadiaStore — Algerian Market Technical Context

## 1. Legal & Hosting (Law 18-05)
- **Data Localization:** All data MUST be hosted in Algeria. No Vercel production, no Upstash (US/EU).
- **Target:** Self-hosted Supabase via Docker on an Algerian VPS (Icosnet / Ayrade).
- **Caching:** Self-hosted Redis on the VPS (Circuit breaker pattern).
- **Search:** Self-hosted Meilisearch on the VPS.

## 2. Payments (The Algerian Reality)
- **Primary:** **Chargily Pay (CIB/Edahabia)**. This is the only automated card gateway. It operates in DZD. It is the default choice.
- **Secondary:** **WhatsApp Checkout**. A huge percentage of Algerian e-commerce happens via WhatsApp DMs. We need a button that creates the order in the DB and redirects to `wa.me` with a prefilled message.
- **Tertiary:** **COD (Cash on Delivery)**. 95% of historical orders. Customer pays the courier in cash. No online payment.
- **Deprecated:** Manual BaridiMob proof uploads are too slow and manual. We are removing them entirely.

## 3. Logistics (Step 11/12)
- **Carriers:** Yalidine is the market leader (70% share). We will integrate their API in Step 11/12 to automatically generate shipping labels and track orders via webhooks.

## 4. Language & UX
- **Bilingual:** French (FR) and Arabic (AR) with full RTL support.
- **Mobile-First:** The majority of traffic comes from Instagram/TikTok ads on mobile phones. UI must be fast and thumb-friendly.
