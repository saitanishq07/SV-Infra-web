import { signInWithEmailAndPassword, signOut as firebaseSignOut } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  deleteObject,
  getBlob,
  getDownloadURL,
  ref,
} from 'firebase/storage';
import {
  auth,
  BILLS_STORAGE_PREFIX,
  db,
  FIRESTORE_BILLS_PREFIX,
  isFirebaseConfigured,
  storage,
} from '../lib/firebase';
import { dataUrlToBlob, prepareBillForFirestore } from '../utils/billCompression';
import type {
  CategoryItem,
  EmployeeItem,
  ExpenseFormInput,
  ExpenseRecord,
  ManagementUser,
  PaymentModeItem,
  SettingsBundle,
  SiteItem,
} from '../types/expense';
import { getTodayISO, shiftISODate } from '../utils/format';
import {
  deleteLocalBillBlob,
  getLocalBillBlob,
  saveLocalBillBlob,
} from './localBillStore';

function timestampToISO(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    const fn = (val as { toDate?: () => Date }).toDate;
    if (typeof fn === 'function') return fn().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function mapExpenseDoc(id: string, data: Record<string, unknown>): ExpenseRecord {
  return {
    id,
    expenseDate: String(data.expenseDate || ''),
    siteId: (data.siteId as string | null) ?? null,
    siteName: String(data.siteName || ''),
    categoryId: (data.categoryId as string | null) ?? null,
    categoryName: String(data.categoryName || ''),
    description: String(data.description || ''),
    amount: Number(data.amount || 0),
    paidById: (data.paidById as string | null) ?? null,
    paidByName: String(data.paidByName || ''),
    paidTo: String(data.paidTo || ''),
    paymentModeId: (data.paymentModeId as string | null) ?? null,
    paymentModeName: String(data.paymentModeName || ''),
    billReceived: Boolean(data.billReceived),
    billFilePath: (data.billFilePath as string | null) ?? null,
    billFileName: (data.billFileName as string | null) ?? null,
    billFileType: (data.billFileType as string | null) ?? null,
    billFileSize: data.billFileSize != null ? Number(data.billFileSize) : null,
    remarks: String(data.remarks || ''),
    createdBy: (data.createdBy as string | null) ?? null,
    createdByName: (data.createdByName as string | null) ?? null,
    updatedBy: (data.updatedBy as string | null) ?? null,
    createdAt: timestampToISO(data.createdAt),
    updatedAt: timestampToISO(data.updatedAt),
  };
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

const DEFAULT_CATEGORIES: Array<{ name: string; color: string }> = [
  { name: 'Fuel', color: '#2563EB' },
  { name: 'Food', color: '#F59E0B' },
  { name: 'Advance Amount', color: '#7C3AED' },
  { name: 'Travel', color: '#0EA5E9' },
  { name: 'Accommodation', color: '#10B981' },
  { name: 'Materials', color: '#EF4444' },
  { name: 'Miscellaneous', color: '#64748B' },
];

const DEFAULT_PAYMENT_MODES: string[] = [
  'Cash',
  'UPI',
  'Bank Transfer',
  'Card',
  'Other',
];

// ============================================================================
// Local Mode Storage (used only when Firebase .env is not yet configured)
// ============================================================================
const LOCAL_EXPENSES_KEY = 'sv_infra_expenses_v1';
const LOCAL_SETTINGS_KEY = 'sv_infra_settings_v1';
const LOCAL_SESSION_KEY = 'sv_infra_session_v1';

export interface DemoAccount {
  id: string;
  email: string;
  password: string;
  fullName: string;
  role: 'admin' | 'manager';
}

export const LOCAL_MANAGEMENT_ACCOUNTS: DemoAccount[] = [
  {
    id: 'local-admin-1',
    email: 'admin@svinfradeveloper.com',
    password: 'SVInfra@2026',
    fullName: 'Managing Director',
    role: 'admin',
  },
  {
    id: 'local-manager-1',
    email: 'accounts@svinfradeveloper.com',
    password: 'SVInfra@2026',
    fullName: 'Accounts Manager',
    role: 'manager',
  },
];

function createDefaultLocalSettings(): SettingsBundle {
  const now = new Date().toISOString();
  return {
    sites: [
      { id: 'site-1', name: 'Head Office - Hyderabad', location: 'Hyderabad', isActive: true, createdAt: now, updatedAt: now },
      { id: 'site-2', name: 'Highway Phase II Layout', location: 'Shamshabad', isActive: true, createdAt: now, updatedAt: now },
      { id: 'site-3', name: 'Green Meadows Venture', location: 'Warangal Road', isActive: true, createdAt: now, updatedAt: now },
    ],
    employees: [
      { id: 'emp-1', name: 'Ramesh Kumar', designation: 'Site Engineer', phone: '', isActive: true, createdAt: now, updatedAt: now },
      { id: 'emp-2', name: 'Suresh Reddy', designation: 'Project Supervisor', phone: '', isActive: true, createdAt: now, updatedAt: now },
      { id: 'emp-3', name: 'Anil Sharma', designation: 'Accounts Executive', phone: '', isActive: true, createdAt: now, updatedAt: now },
    ],
    categories: DEFAULT_CATEGORIES.map((c, idx) => ({
      id: `cat-${idx + 1}`,
      name: c.name,
      color: c.color,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    })),
    paymentModes: DEFAULT_PAYMENT_MODES.map((m, idx) => ({
      id: `pm-${idx + 1}`,
      name: m,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    })),
  };
}

function createInitialLocalExpenses(settings: SettingsBundle): ExpenseRecord[] {
  const today = getTodayISO();
  const now = new Date().toISOString();
  const site = (idx: number) => settings.sites[idx % settings.sites.length];
  const emp = (idx: number) => settings.employees[idx % settings.employees.length];
  const cat = (name: string) =>
    settings.categories.find((c) => c.name === name) || settings.categories[0];
  const pm = (name: string) =>
    settings.paymentModes.find((m) => m.name === name) || settings.paymentModes[0];

  const rows: Array<{
    offset: number;
    siteIdx: number;
    catName: string;
    desc: string;
    amount: number;
    empIdx: number;
    paidTo: string;
    modeName: string;
    bill: boolean;
    remarks: string;
  }> = [
    { offset: 0, siteIdx: 1, catName: 'Fuel', desc: 'Diesel for JCB & Tipper Vehicles', amount: 14500, empIdx: 0, paidTo: 'Sri Sai Fuel Station', modeName: 'UPI', bill: true, remarks: 'Tanker refilled morning shift' },
    { offset: 0, siteIdx: 2, catName: 'Materials', desc: 'Cement Bags (50 Bags Ultratech)', amount: 19250, empIdx: 1, paidTo: 'Balaji Hardware & Cement', modeName: 'Bank Transfer', bill: true, remarks: 'Drainage work block B' },
    { offset: 0, siteIdx: 0, catName: 'Food', desc: 'Site inspection team lunch', amount: 1850, empIdx: 2, paidTo: 'Annapurna Mess', modeName: 'Cash', bill: false, remarks: 'Bill pending from supervisor' },
    { offset: -2, siteIdx: 1, catName: 'Advance Amount', desc: 'Labour contractor weekly advance', amount: 25000, empIdx: 2, paidTo: 'Venkatesh Labour Contractor', modeName: 'Bank Transfer', bill: true, remarks: 'Voucher signed' },
    { offset: -4, siteIdx: 2, catName: 'Travel', desc: 'DTCP office & registration travel', amount: 3200, empIdx: 0, paidTo: 'Srinivas Travels', modeName: 'UPI', bill: true, remarks: 'Site survey visit' },
    { offset: -9, siteIdx: 1, catName: 'Materials', desc: 'PVC drainage pipes & fittings', amount: 34800, empIdx: 1, paidTo: 'Kaveri Pipes Agency', modeName: 'Bank Transfer', bill: true, remarks: 'Phase II main road' },
    { offset: -12, siteIdx: 0, catName: 'Accommodation', desc: 'Visiting surveyor hotel stay (2 nights)', amount: 5600, empIdx: 2, paidTo: 'Haritha Residency', modeName: 'Card', bill: true, remarks: 'GST invoice collected' },
    { offset: -18, siteIdx: 2, catName: 'Fuel', desc: 'Generator diesel backup 80L', amount: 7600, empIdx: 1, paidTo: 'HP Petrol Bunk', modeName: 'Cash', bill: false, remarks: 'Receipt awaited' },
    { offset: -24, siteIdx: 1, catName: 'Miscellaneous', desc: 'Site boundary pillar painting & signage', amount: 6400, empIdx: 0, paidTo: 'Metro Painters', modeName: 'UPI', bill: false, remarks: 'To collect bill' },
  ];

  return rows.map((r, i) => {
    const s = site(r.siteIdx);
    const e = emp(r.empIdx);
    const c = cat(r.catName);
    const m = pm(r.modeName);
    return {
      id: `local-exp-${i + 1}`,
      expenseDate: shiftISODate(today, r.offset),
      siteId: s?.id || null,
      siteName: s?.name || 'Head Office',
      categoryId: c?.id || null,
      categoryName: c?.name || r.catName,
      description: r.desc,
      amount: r.amount,
      paidById: e?.id || null,
      paidByName: e?.name || 'Management',
      paidTo: r.paidTo,
      paymentModeId: m?.id || null,
      paymentModeName: m?.name || r.modeName,
      billReceived: r.bill,
      billFilePath: null,
      billFileName: null,
      billFileType: null,
      billFileSize: null,
      remarks: r.remarks,
      createdBy: 'local-admin-1',
      createdByName: 'Managing Director',
      updatedBy: 'local-admin-1',
      createdAt: now,
      updatedAt: now,
    };
  });
}

function getLocalSettings(): SettingsBundle {
  const raw = localStorage.getItem(LOCAL_SETTINGS_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as SettingsBundle;
    } catch {
      // reset below
    }
  }
  const defaults = createDefaultLocalSettings();
  localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(defaults));
  return defaults;
}

function saveLocalSettings(bundle: SettingsBundle): void {
  localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(bundle));
}

function getLocalExpenses(): ExpenseRecord[] {
  const raw = localStorage.getItem(LOCAL_EXPENSES_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as ExpenseRecord[];
    } catch {
      // reset below
    }
  }
  const settings = getLocalSettings();
  const initial = createInitialLocalExpenses(settings);
  localStorage.setItem(LOCAL_EXPENSES_KEY, JSON.stringify(initial));
  return initial;
}

function saveLocalExpenses(records: ExpenseRecord[]): void {
  localStorage.setItem(LOCAL_EXPENSES_KEY, JSON.stringify(records));
}

// ============================================================================
// Unified Portal Service API (Firebase Cloud Firestore + Storage + Auth)
// ============================================================================
export const portalService = {
  isUsingFirebase(): boolean {
    return isFirebaseConfigured && auth !== null && db !== null;
  },

  async getCurrentSession(): Promise<ManagementUser | null> {
    if (this.isUsingFirebase() && auth && db) {
      await auth.authStateReady();
      const fbUser = auth.currentUser;
      if (!fbUser) return null;

      const profSnap = await getDoc(doc(db, 'management_profiles', fbUser.uid));
      if (!profSnap.exists()) {
        await firebaseSignOut(auth);
        return null;
      }
      const data = profSnap.data();
      if (!data.isActive) {
        await firebaseSignOut(auth);
        return null;
      }
      return {
        id: fbUser.uid,
        email: String(data.email || fbUser.email || ''),
        fullName: String(data.fullName || 'Management User'),
        role: data.role === 'admin' ? 'admin' : 'manager',
        isActive: Boolean(data.isActive),
      };
    }

    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as ManagementUser;
    } catch {
      return null;
    }
  },

  async signIn(email: string, password: string): Promise<ManagementUser> {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      throw new Error('Please enter both email and password.');
    }

    if (this.isUsingFirebase() && auth && db) {
      const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      const profSnap = await getDoc(doc(db, 'management_profiles', cred.user.uid));
      if (!profSnap.exists()) {
        await firebaseSignOut(auth);
        throw new Error(
          'Access denied: Your account is not registered as an authorised SV Infra management user.',
        );
      }
      const data = profSnap.data();
      if (!data.isActive) {
        await firebaseSignOut(auth);
        throw new Error('Access denied: Your management account has been deactivated.');
      }

      return {
        id: cred.user.uid,
        email: String(data.email || cred.user.email || trimmedEmail),
        fullName: String(data.fullName || 'Management User'),
        role: data.role === 'admin' ? 'admin' : 'manager',
        isActive: Boolean(data.isActive),
      };
    }

    // Local preview authentication
    const matched = LOCAL_MANAGEMENT_ACCOUNTS.find(
      (acc) => acc.email.toLowerCase() === trimmedEmail && acc.password === password,
    );
    if (!matched) {
      throw new Error('Invalid management credentials. Please check email and password.');
    }
    const user: ManagementUser = {
      id: matched.id,
      email: matched.email,
      fullName: matched.fullName,
      role: matched.role,
      isActive: true,
    };
    localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(user));
    return user;
  },

  async signOut(): Promise<void> {
    if (this.isUsingFirebase() && auth) {
      await firebaseSignOut(auth);
      return;
    }
    localStorage.removeItem(LOCAL_SESSION_KEY);
  },

  // --------------------------------------------------------------------------
  // Expenses CRUD + Firebase Storage
  // --------------------------------------------------------------------------
  async fetchExpenses(): Promise<ExpenseRecord[]> {
    if (this.isUsingFirebase() && db) {
      const q = query(collection(db, 'expenses'), orderBy('expenseDate', 'desc'));
      const snapshot = await getDocs(q);
      const rows = snapshot.docs.map((d) => mapExpenseDoc(d.id, d.data()));
      return rows.sort((a, b) => {
        const cmp = b.expenseDate.localeCompare(a.expenseDate);
        return cmp !== 0 ? cmp : b.createdAt.localeCompare(a.createdAt);
      });
    }

    return getLocalExpenses().sort((a, b) => {
      const dateCmp = b.expenseDate.localeCompare(a.expenseDate);
      return dateCmp !== 0 ? dateCmp : b.createdAt.localeCompare(a.createdAt);
    });
  },

  async createExpense(input: ExpenseFormInput, user: ManagementUser): Promise<ExpenseRecord> {
    let uploadedPath: string | null = null;
    let uploadedName: string | null = null;
    let uploadedType: string | null = null;
    let uploadedSize: number | null = null;

    if (input.billFile) {
      if (this.isUsingFirebase() && db) {
        // Store compressed receipt/PDF in Firestore `expense_bills` (works on free Spark plan without Blaze Storage)
        const prepared = await prepareBillForFirestore(input.billFile);
        const billDocRef = await addDoc(collection(db, 'expense_bills'), {
          dataUrl: prepared.dataUrl,
          fileName: prepared.fileName,
          fileType: prepared.fileType,
          fileSize: prepared.fileSize,
          createdBy: user.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        uploadedPath = `${FIRESTORE_BILLS_PREFIX}/${billDocRef.id}`;
        uploadedName = prepared.fileName;
        uploadedType = prepared.fileType;
        uploadedSize = prepared.fileSize;
      } else {
        const safeName = sanitizeFileName(input.billFile.name);
        uploadedPath = `${BILLS_STORAGE_PREFIX}/${user.id}/${Date.now()}_${safeName}`;
        uploadedName = input.billFile.name;
        uploadedType = input.billFile.type;
        uploadedSize = input.billFile.size;
        await saveLocalBillBlob(uploadedPath, input.billFile);
      }
    }

    if (this.isUsingFirebase() && db) {
      const docPayload = {
        expenseDate: input.expenseDate,
        siteId: input.siteId || null,
        siteName: input.siteName.trim(),
        categoryId: input.categoryId || null,
        categoryName: input.categoryName.trim(),
        description: input.description.trim(),
        amount: Number(Number(input.amount).toFixed(2)),
        paidById: input.paidById || null,
        paidByName: input.paidByName.trim(),
        paidTo: input.paidTo.trim(),
        paymentModeId: input.paymentModeId || null,
        paymentModeName: input.paymentModeName.trim(),
        billReceived: Boolean(input.billReceived),
        billFilePath: uploadedPath,
        billFileName: uploadedName,
        billFileType: uploadedType,
        billFileSize: uploadedSize,
        remarks: input.remarks.trim(),
        createdBy: user.id,
        createdByName: user.fullName,
        updatedBy: user.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        const docRef = await addDoc(collection(db, 'expenses'), docPayload);
        const nowIso = new Date().toISOString();
        return {
          ...docPayload,
          id: docRef.id,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      } catch (err) {
        if (uploadedPath && uploadedPath.startsWith(`${FIRESTORE_BILLS_PREFIX}/`)) {
          const billId = uploadedPath.slice(FIRESTORE_BILLS_PREFIX.length + 1);
          await deleteDoc(doc(db, 'expense_bills', billId)).catch(() => undefined);
        } else if (uploadedPath && storage) {
          await deleteObject(ref(storage, uploadedPath)).catch(() => undefined);
        }
        throw err;
      }
    }

    const now = new Date().toISOString();
    const record: ExpenseRecord = {
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      expenseDate: input.expenseDate,
      siteId: input.siteId || null,
      siteName: input.siteName.trim(),
      categoryId: input.categoryId || null,
      categoryName: input.categoryName.trim(),
      description: input.description.trim(),
      amount: Number(Number(input.amount).toFixed(2)),
      paidById: input.paidById || null,
      paidByName: input.paidByName.trim(),
      paidTo: input.paidTo.trim(),
      paymentModeId: input.paymentModeId || null,
      paymentModeName: input.paymentModeName.trim(),
      billReceived: input.billReceived,
      billFilePath: uploadedPath,
      billFileName: uploadedName,
      billFileType: uploadedType,
      billFileSize: uploadedSize,
      remarks: input.remarks.trim(),
      createdBy: user.id,
      createdByName: user.fullName,
      updatedBy: user.id,
      createdAt: now,
      updatedAt: now,
    };
    const all = getLocalExpenses();
    all.unshift(record);
    saveLocalExpenses(all);
    return record;
  },

  async updateExpense(
    id: string,
    input: ExpenseFormInput,
    existing: ExpenseRecord,
    user: ManagementUser,
  ): Promise<ExpenseRecord> {
    let billPath = existing.billFilePath;
    let billName = existing.billFileName;
    let billType = existing.billFileType;
    let billSize = existing.billFileSize;

    const oldPathToRemove =
      (input.billFile || input.removeExistingBill) && existing.billFilePath
        ? existing.billFilePath
        : null;

    if (input.removeExistingBill && !input.billFile) {
      billPath = null;
      billName = null;
      billType = null;
      billSize = null;
    }

    if (input.billFile) {
      if (this.isUsingFirebase() && db) {
        const prepared = await prepareBillForFirestore(input.billFile);
        const billDocRef = await addDoc(collection(db, 'expense_bills'), {
          dataUrl: prepared.dataUrl,
          fileName: prepared.fileName,
          fileType: prepared.fileType,
          fileSize: prepared.fileSize,
          createdBy: user.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        billPath = `${FIRESTORE_BILLS_PREFIX}/${billDocRef.id}`;
        billName = prepared.fileName;
        billType = prepared.fileType;
        billSize = prepared.fileSize;
      } else {
        const safeName = sanitizeFileName(input.billFile.name);
        billPath = `${BILLS_STORAGE_PREFIX}/${user.id}/${Date.now()}_${safeName}`;
        billName = input.billFile.name;
        billType = input.billFile.type;
        billSize = input.billFile.size;
        await saveLocalBillBlob(billPath, input.billFile);
      }
    }

    if (this.isUsingFirebase() && db) {
      const updatePayload = {
        expenseDate: input.expenseDate,
        siteId: input.siteId || null,
        siteName: input.siteName.trim(),
        categoryId: input.categoryId || null,
        categoryName: input.categoryName.trim(),
        description: input.description.trim(),
        amount: Number(Number(input.amount).toFixed(2)),
        paidById: input.paidById || null,
        paidByName: input.paidByName.trim(),
        paidTo: input.paidTo.trim(),
        paymentModeId: input.paymentModeId || null,
        paymentModeName: input.paymentModeName.trim(),
        billReceived: Boolean(input.billReceived),
        billFilePath: billPath,
        billFileName: billName,
        billFileType: billType,
        billFileSize: billSize,
        remarks: input.remarks.trim(),
        updatedBy: user.id,
        updatedAt: serverTimestamp(),
      };

      await updateDoc(doc(db, 'expenses', id), updatePayload);

      if (oldPathToRemove) {
        if (oldPathToRemove.startsWith(`${FIRESTORE_BILLS_PREFIX}/`)) {
          const oldBillId = oldPathToRemove.slice(FIRESTORE_BILLS_PREFIX.length + 1);
          await deleteDoc(doc(db, 'expense_bills', oldBillId)).catch(() => undefined);
        } else if (storage) {
          await deleteObject(ref(storage, oldPathToRemove)).catch(() => undefined);
        }
      }

      return {
        ...existing,
        ...updatePayload,
        updatedAt: new Date().toISOString(),
      };
    }

    const now = new Date().toISOString();
    const all = getLocalExpenses();
    const idx = all.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error('Expense record not found.');

    const updated: ExpenseRecord = {
      ...existing,
      expenseDate: input.expenseDate,
      siteId: input.siteId || null,
      siteName: input.siteName.trim(),
      categoryId: input.categoryId || null,
      categoryName: input.categoryName.trim(),
      description: input.description.trim(),
      amount: Number(Number(input.amount).toFixed(2)),
      paidById: input.paidById || null,
      paidByName: input.paidByName.trim(),
      paidTo: input.paidTo.trim(),
      paymentModeId: input.paymentModeId || null,
      paymentModeName: input.paymentModeName.trim(),
      billReceived: input.billReceived,
      billFilePath: billPath,
      billFileName: billName,
      billFileType: billType,
      billFileSize: billSize,
      remarks: input.remarks.trim(),
      updatedBy: user.id,
      updatedAt: now,
    };
    all[idx] = updated;
    saveLocalExpenses(all);

    if (oldPathToRemove) {
      await deleteLocalBillBlob(oldPathToRemove);
    }

    return updated;
  },

  async deleteExpense(record: ExpenseRecord): Promise<void> {
    if (this.isUsingFirebase() && db) {
      await deleteDoc(doc(db, 'expenses', record.id));
      if (record.billFilePath) {
        if (record.billFilePath.startsWith(`${FIRESTORE_BILLS_PREFIX}/`)) {
          const billId = record.billFilePath.slice(FIRESTORE_BILLS_PREFIX.length + 1);
          await deleteDoc(doc(db, 'expense_bills', billId)).catch(() => undefined);
        } else if (storage) {
          await deleteObject(ref(storage, record.billFilePath)).catch(() => undefined);
        }
      }
      return;
    }

    const all = getLocalExpenses().filter((r) => r.id !== record.id);
    saveLocalExpenses(all);
    if (record.billFilePath) {
      await deleteLocalBillBlob(record.billFilePath);
    }
  },

  async getBillPreviewUrl(record: ExpenseRecord): Promise<{ url: string; revoke: boolean }> {
    if (!record.billFilePath) {
      throw new Error('No bill attachment found for this expense.');
    }

    if (this.isUsingFirebase() && db) {
      if (record.billFilePath.startsWith(`${FIRESTORE_BILLS_PREFIX}/`)) {
        const billId = record.billFilePath.slice(FIRESTORE_BILLS_PREFIX.length + 1);
        const snap = await getDoc(doc(db, 'expense_bills', billId));
        if (!snap.exists()) {
          throw new Error('Bill attachment not found in Firestore.');
        }
        const blob = dataUrlToBlob(String(snap.data().dataUrl || ''));
        return { url: URL.createObjectURL(blob), revoke: true };
      }
      if (storage) {
        const url = await getDownloadURL(ref(storage, record.billFilePath));
        return { url, revoke: false };
      }
    }

    const blob = await getLocalBillBlob(record.billFilePath);
    if (!blob) {
      throw new Error('Uploaded bill file could not be located in browser storage.');
    }
    return { url: URL.createObjectURL(blob), revoke: true };
  },

  async downloadBill(record: ExpenseRecord): Promise<void> {
    if (!record.billFilePath) {
      throw new Error('No bill file attached.');
    }
    const filename = record.billFileName || `bill_${record.expenseDate}`;

    if (this.isUsingFirebase() && db) {
      let blob: Blob;
      if (record.billFilePath.startsWith(`${FIRESTORE_BILLS_PREFIX}/`)) {
        const billId = record.billFilePath.slice(FIRESTORE_BILLS_PREFIX.length + 1);
        const snap = await getDoc(doc(db, 'expense_bills', billId));
        if (!snap.exists()) {
          throw new Error('Bill file not found in Firestore.');
        }
        blob = dataUrlToBlob(String(snap.data().dataUrl || ''));
      } else if (storage) {
        blob = await getBlob(ref(storage, record.billFilePath));
      } else {
        throw new Error('Storage is not configured.');
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return;
    }

    const blob = await getLocalBillBlob(record.billFilePath);
    if (!blob) {
      throw new Error('Bill file not found.');
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  // --------------------------------------------------------------------------
  // Settings CRUD (Firestore Collections)
  // --------------------------------------------------------------------------
  async fetchSettings(): Promise<SettingsBundle> {
    if (this.isUsingFirebase() && db) {
      const [sitesSnap, empSnap, catSnap, pmSnap] = await Promise.all([
        getDocs(query(collection(db, 'sites'), orderBy('name'))),
        getDocs(query(collection(db, 'employees'), orderBy('name'))),
        getDocs(query(collection(db, 'expense_categories'), orderBy('name'))),
        getDocs(query(collection(db, 'payment_modes'), orderBy('name'))),
      ]);

      // Seed default categories & payment modes on brand-new Firestore database
      let categories: CategoryItem[] = catSnap.docs.map((d) => {
        const r = d.data();
        return {
          id: d.id,
          name: String(r.name || ''),
          color: String(r.color || '#2563EB'),
          isActive: Boolean(r.isActive ?? true),
          createdAt: timestampToISO(r.createdAt),
          updatedAt: timestampToISO(r.updatedAt),
        };
      });

      if (categories.length === 0) {
        const now = new Date().toISOString();
        categories = await Promise.all(
          DEFAULT_CATEGORIES.map(async (cat) => {
            const created = await addDoc(collection(db!, 'expense_categories'), {
              name: cat.name,
              color: cat.color,
              isActive: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            return {
              id: created.id,
              name: cat.name,
              color: cat.color,
              isActive: true,
              createdAt: now,
              updatedAt: now,
            };
          }),
        );
      }

      let paymentModes: PaymentModeItem[] = pmSnap.docs.map((d) => {
        const r = d.data();
        return {
          id: d.id,
          name: String(r.name || ''),
          isActive: Boolean(r.isActive ?? true),
          createdAt: timestampToISO(r.createdAt),
          updatedAt: timestampToISO(r.updatedAt),
        };
      });

      if (paymentModes.length === 0) {
        const now = new Date().toISOString();
        paymentModes = await Promise.all(
          DEFAULT_PAYMENT_MODES.map(async (modeName) => {
            const created = await addDoc(collection(db!, 'payment_modes'), {
              name: modeName,
              isActive: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            return {
              id: created.id,
              name: modeName,
              isActive: true,
              createdAt: now,
              updatedAt: now,
            };
          }),
        );
      }

      return {
        sites: sitesSnap.docs.map((d) => {
          const r = d.data();
          return {
            id: d.id,
            name: String(r.name || ''),
            location: String(r.location || ''),
            isActive: Boolean(r.isActive ?? true),
            createdAt: timestampToISO(r.createdAt),
            updatedAt: timestampToISO(r.updatedAt),
          };
        }),
        employees: empSnap.docs.map((d) => {
          const r = d.data();
          return {
            id: d.id,
            name: String(r.name || ''),
            designation: String(r.designation || ''),
            phone: String(r.phone || ''),
            isActive: Boolean(r.isActive ?? true),
            createdAt: timestampToISO(r.createdAt),
            updatedAt: timestampToISO(r.updatedAt),
          };
        }),
        categories,
        paymentModes,
      };
    }

    return getLocalSettings();
  },

  async saveSite(item: { id?: string; name: string; location: string; isActive: boolean }): Promise<SiteItem> {
    const cleanName = item.name.trim();
    if (!cleanName) throw new Error('Site name is required.');

    if (this.isUsingFirebase() && db) {
      const existingSnap = await getDocs(collection(db, 'sites'));
      const dup = existingSnap.docs.find(
        (d) =>
          String(d.data().name || '').toLowerCase() === cleanName.toLowerCase() &&
          d.id !== item.id,
      );
      if (dup) throw new Error(`Site "${cleanName}" already exists.`);

      const nowIso = new Date().toISOString();
      if (item.id) {
        await updateDoc(doc(db, 'sites', item.id), {
          name: cleanName,
          location: item.location.trim(),
          isActive: item.isActive,
          updatedAt: serverTimestamp(),
        });
        return {
          id: item.id,
          name: cleanName,
          location: item.location.trim(),
          isActive: item.isActive,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      }

      const created = await addDoc(collection(db, 'sites'), {
        name: cleanName,
        location: item.location.trim(),
        isActive: item.isActive,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        id: created.id,
        name: cleanName,
        location: item.location.trim(),
        isActive: item.isActive,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    }

    const bundle = getLocalSettings();
    const now = new Date().toISOString();
    const dup = bundle.sites.find(
      (s) => s.name.toLowerCase() === cleanName.toLowerCase() && s.id !== item.id,
    );
    if (dup) throw new Error(`Site "${cleanName}" already exists.`);

    if (item.id) {
      const idx = bundle.sites.findIndex((s) => s.id === item.id);
      if (idx === -1) throw new Error('Site not found.');
      bundle.sites[idx] = {
        ...bundle.sites[idx],
        name: cleanName,
        location: item.location.trim(),
        isActive: item.isActive,
        updatedAt: now,
      };
      saveLocalSettings(bundle);
      return bundle.sites[idx];
    }

    const created: SiteItem = {
      id: `site-${Date.now()}`,
      name: cleanName,
      location: item.location.trim(),
      isActive: item.isActive,
      createdAt: now,
      updatedAt: now,
    };
    bundle.sites.push(created);
    saveLocalSettings(bundle);
    return created;
  },

  async deleteSite(id: string): Promise<void> {
    if (this.isUsingFirebase() && db) {
      await deleteDoc(doc(db, 'sites', id));
      return;
    }
    const bundle = getLocalSettings();
    bundle.sites = bundle.sites.filter((s) => s.id !== id);
    saveLocalSettings(bundle);
  },

  async saveEmployee(item: {
    id?: string;
    name: string;
    designation: string;
    phone: string;
    isActive: boolean;
  }): Promise<EmployeeItem> {
    const cleanName = item.name.trim();
    if (!cleanName) throw new Error('Employee name is required.');

    if (this.isUsingFirebase() && db) {
      const existingSnap = await getDocs(collection(db, 'employees'));
      const dup = existingSnap.docs.find(
        (d) =>
          String(d.data().name || '').toLowerCase() === cleanName.toLowerCase() &&
          d.id !== item.id,
      );
      if (dup) throw new Error(`Employee "${cleanName}" already exists.`);

      const nowIso = new Date().toISOString();
      if (item.id) {
        await updateDoc(doc(db, 'employees', item.id), {
          name: cleanName,
          designation: item.designation.trim(),
          phone: item.phone.trim(),
          isActive: item.isActive,
          updatedAt: serverTimestamp(),
        });
        return {
          id: item.id,
          name: cleanName,
          designation: item.designation.trim(),
          phone: item.phone.trim(),
          isActive: item.isActive,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      }

      const created = await addDoc(collection(db, 'employees'), {
        name: cleanName,
        designation: item.designation.trim(),
        phone: item.phone.trim(),
        isActive: item.isActive,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        id: created.id,
        name: cleanName,
        designation: item.designation.trim(),
        phone: item.phone.trim(),
        isActive: item.isActive,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    }

    const bundle = getLocalSettings();
    const now = new Date().toISOString();
    const dup = bundle.employees.find(
      (e) => e.name.toLowerCase() === cleanName.toLowerCase() && e.id !== item.id,
    );
    if (dup) throw new Error(`Employee "${cleanName}" already exists.`);

    if (item.id) {
      const idx = bundle.employees.findIndex((e) => e.id === item.id);
      if (idx === -1) throw new Error('Employee not found.');
      bundle.employees[idx] = {
        ...bundle.employees[idx],
        name: cleanName,
        designation: item.designation.trim(),
        phone: item.phone.trim(),
        isActive: item.isActive,
        updatedAt: now,
      };
      saveLocalSettings(bundle);
      return bundle.employees[idx];
    }

    const created: EmployeeItem = {
      id: `emp-${Date.now()}`,
      name: cleanName,
      designation: item.designation.trim(),
      phone: item.phone.trim(),
      isActive: item.isActive,
      createdAt: now,
      updatedAt: now,
    };
    bundle.employees.push(created);
    saveLocalSettings(bundle);
    return created;
  },

  async deleteEmployee(id: string): Promise<void> {
    if (this.isUsingFirebase() && db) {
      await deleteDoc(doc(db, 'employees', id));
      return;
    }
    const bundle = getLocalSettings();
    bundle.employees = bundle.employees.filter((e) => e.id !== id);
    saveLocalSettings(bundle);
  },

  async saveCategory(item: {
    id?: string;
    name: string;
    color: string;
    isActive: boolean;
  }): Promise<CategoryItem> {
    const cleanName = item.name.trim();
    if (!cleanName) throw new Error('Category name is required.');

    if (this.isUsingFirebase() && db) {
      const existingSnap = await getDocs(collection(db, 'expense_categories'));
      const dup = existingSnap.docs.find(
        (d) =>
          String(d.data().name || '').toLowerCase() === cleanName.toLowerCase() &&
          d.id !== item.id,
      );
      if (dup) throw new Error(`Category "${cleanName}" already exists.`);

      const nowIso = new Date().toISOString();
      if (item.id) {
        await updateDoc(doc(db, 'expense_categories', item.id), {
          name: cleanName,
          color: item.color || '#2563EB',
          isActive: item.isActive,
          updatedAt: serverTimestamp(),
        });
        return {
          id: item.id,
          name: cleanName,
          color: item.color || '#2563EB',
          isActive: item.isActive,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      }

      const created = await addDoc(collection(db, 'expense_categories'), {
        name: cleanName,
        color: item.color || '#2563EB',
        isActive: item.isActive,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        id: created.id,
        name: cleanName,
        color: item.color || '#2563EB',
        isActive: item.isActive,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    }

    const bundle = getLocalSettings();
    const now = new Date().toISOString();
    const dup = bundle.categories.find(
      (c) => c.name.toLowerCase() === cleanName.toLowerCase() && c.id !== item.id,
    );
    if (dup) throw new Error(`Category "${cleanName}" already exists.`);

    if (item.id) {
      const idx = bundle.categories.findIndex((c) => c.id === item.id);
      if (idx === -1) throw new Error('Category not found.');
      bundle.categories[idx] = {
        ...bundle.categories[idx],
        name: cleanName,
        color: item.color || '#2563EB',
        isActive: item.isActive,
        updatedAt: now,
      };
      saveLocalSettings(bundle);
      return bundle.categories[idx];
    }

    const created: CategoryItem = {
      id: `cat-${Date.now()}`,
      name: cleanName,
      color: item.color || '#2563EB',
      isActive: item.isActive,
      createdAt: now,
      updatedAt: now,
    };
    bundle.categories.push(created);
    saveLocalSettings(bundle);
    return created;
  },

  async deleteCategory(id: string): Promise<void> {
    if (this.isUsingFirebase() && db) {
      await deleteDoc(doc(db, 'expense_categories', id));
      return;
    }
    const bundle = getLocalSettings();
    bundle.categories = bundle.categories.filter((c) => c.id !== id);
    saveLocalSettings(bundle);
  },

  async savePaymentMode(item: {
    id?: string;
    name: string;
    isActive: boolean;
  }): Promise<PaymentModeItem> {
    const cleanName = item.name.trim();
    if (!cleanName) throw new Error('Payment mode name is required.');

    if (this.isUsingFirebase() && db) {
      const existingSnap = await getDocs(collection(db, 'payment_modes'));
      const dup = existingSnap.docs.find(
        (d) =>
          String(d.data().name || '').toLowerCase() === cleanName.toLowerCase() &&
          d.id !== item.id,
      );
      if (dup) throw new Error(`Payment Mode "${cleanName}" already exists.`);

      const nowIso = new Date().toISOString();
      if (item.id) {
        await updateDoc(doc(db, 'payment_modes', item.id), {
          name: cleanName,
          isActive: item.isActive,
          updatedAt: serverTimestamp(),
        });
        return {
          id: item.id,
          name: cleanName,
          isActive: item.isActive,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      }

      const created = await addDoc(collection(db, 'payment_modes'), {
        name: cleanName,
        isActive: item.isActive,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        id: created.id,
        name: cleanName,
        isActive: item.isActive,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    }

    const bundle = getLocalSettings();
    const now = new Date().toISOString();
    const dup = bundle.paymentModes.find(
      (p) => p.name.toLowerCase() === cleanName.toLowerCase() && p.id !== item.id,
    );
    if (dup) throw new Error(`Payment Mode "${cleanName}" already exists.`);

    if (item.id) {
      const idx = bundle.paymentModes.findIndex((p) => p.id === item.id);
      if (idx === -1) throw new Error('Payment mode not found.');
      bundle.paymentModes[idx] = {
        ...bundle.paymentModes[idx],
        name: cleanName,
        isActive: item.isActive,
        updatedAt: now,
      };
      saveLocalSettings(bundle);
      return bundle.paymentModes[idx];
    }

    const created: PaymentModeItem = {
      id: `pm-${Date.now()}`,
      name: cleanName,
      isActive: item.isActive,
      createdAt: now,
      updatedAt: now,
    };
    bundle.paymentModes.push(created);
    saveLocalSettings(bundle);
    return created;
  },

  async deletePaymentMode(id: string): Promise<void> {
    if (this.isUsingFirebase() && db) {
      await deleteDoc(doc(db, 'payment_modes', id));
      return;
    }
    const bundle = getLocalSettings();
    bundle.paymentModes = bundle.paymentModes.filter((p) => p.id !== id);
    saveLocalSettings(bundle);
  },
};
