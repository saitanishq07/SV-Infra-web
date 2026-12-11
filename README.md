# SV Infra Developers — Expense Management Portal

Website: https://svinfradeveloper.com/

A focused, Excel-inspired corporate Expense Management Portal built with React, TypeScript, Tailwind CSS, Recharts, ExcelJS, jsPDF, and Firebase (Cloud Firestore, Firebase Authentication, and Firebase Storage).

## Features

- **Authorised Management Login**: Firebase Email/Password Authentication verified against `management_profiles/{uid}` in Cloud Firestore (active management users only). Falls back to Local Browser Preview Mode if `.env` is not yet configured.
- **Executive Dashboard**: Auto-calculated KPI cards for Today, Last 7 Days, Last 15 Days, and Last 30 Days in Indian Rupees (`₹`), plus 5 interactive Recharts graphs with date filters.
- **Expense Entry & Duplicate Guard**: 11-field entry form with dynamic dropdowns (Sites, Categories, Employees, Payment Modes), file upload for bills/receipts (JPG/PNG/WEBP/PDF), validation, and duplicate detection.
- **Expense Records Table**: Search, site/category/date/bill-status filters, sorting by Date and Amount, pagination, edit modal, delete confirmation, and in-app bill preview + download.
- **Reports & Exports**: Today, Last 7 Days, Last 15 Days, Last 30 Days, and Custom Date reports with Category/Site/Paid-By/Bill breakdowns, styled `.xlsx` Excel export, and landscape `.pdf` export.
- **Master Settings**: Add, edit, activate/deactivate, or delete Site Names, Employee Names, Expense Categories, and Payment Modes without hardcoded lists.

## Firebase Setup

1. Create or select a Firebase project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication -> Sign-in method -> Email/Password**, **Cloud Firestore**, and **Firebase Storage**.
3. Copy `.env.example` to `.env` and fill in your Firebase Web App config values:
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
4. Deploy security rules and indexes with Firebase CLI:
   ```bash
   npx -y firebase-tools@latest login
   npx -y firebase-tools@latest use <PROJECT_ID>
   npx -y firebase-tools@latest deploy --only firestore,storage,auth
   ```
5. Create management user(s) in **Authentication -> Users**, then add an active profile document in Firestore at `management_profiles/<USER_UID>` (set `createdAt` and `updatedAt` as Firestore Timestamp fields):
   ```json
   {
     "email": "admin@svinfradeveloper.com",
     "fullName": "Managing Director",
     "role": "admin",
     "isActive": true,
     "createdAt": "<Server/Current Timestamp>",
     "updatedAt": "<Server/Current Timestamp>"
   }
   ```
6. Start the portal:
   ```bash
   npm install
   npm run dev
   ```
