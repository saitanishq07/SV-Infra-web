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
import { deleteObject, getBlob, getDownloadURL, ref } from 'firebase/storage';
import {
  BILLS_STORAGE_PREFIX,
  db,
  FIRESTORE_BILLS_PREFIX,
  isFirebaseConfigured,
  storage,
} from '../lib/firebase';
import type { ManagementUser } from '../types/expense';
import type {
  AdvanceStatus,
  ApprovalStatus,
  DriverAdvanceRecord,
  DriverRecord,
  ExpenseApprovalRecord,
  FleetBundle,
  FleetExpenseCategory,
  FleetPaymentMode,
  FuelRecord,
  FuelType,
  VehicleDocumentRecord,
  VehicleDocumentType,
  VehicleExpenseRecord,
  VehicleOwnership,
  VehicleRecord,
  VehicleStatus,
  VehicleType,
} from '../types/fleet';
import { dataUrlToBlob, prepareBillForFirestore } from '../utils/billCompression';
import { calculateFuelMetrics } from '../utils/fleetCalculations';
import { getTodayISO, shiftISODate } from '../utils/format';
import { deleteLocalBillBlob, getLocalBillBlob, saveLocalBillBlob } from './localBillStore';

const LOCAL_FLEET_KEY = 'sv_infra_fleet_v1';

function tsToISO(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    const fn = (val as { toDate?: () => Date }).toDate;
    if (typeof fn === 'function') return fn().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

async function uploadFleetFile(
  file: File,
  user: ManagementUser,
): Promise<{
  filePath: string;
  fileName: string;
  fileType: string;
  fileSize: number;
}> {
  if (isFirebaseConfigured && db) {
    const prepared = await prepareBillForFirestore(file);
    const billDoc = await addDoc(collection(db, 'expense_bills'), {
      dataUrl: prepared.dataUrl,
      fileName: prepared.fileName,
      fileType: prepared.fileType,
      fileSize: prepared.fileSize,
      createdBy: user.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      filePath: `${FIRESTORE_BILLS_PREFIX}/${billDoc.id}`,
      fileName: prepared.fileName,
      fileType: prepared.fileType,
      fileSize: prepared.fileSize,
    };
  }

  const localPath = `${BILLS_STORAGE_PREFIX}/fleet/${user.id}/${Date.now()}_${sanitizeFileName(file.name)}`;
  await saveLocalBillBlob(localPath, file);
  return {
    filePath: localPath,
    fileName: file.name,
    fileType: file.type,
    fileSize: file.size,
  };
}

async function deleteFleetFile(filePath: string | null): Promise<void> {
  if (!filePath) return;
  if (isFirebaseConfigured && db) {
    if (filePath.startsWith(`${FIRESTORE_BILLS_PREFIX}/`)) {
      const id = filePath.slice(FIRESTORE_BILLS_PREFIX.length + 1);
      await deleteDoc(doc(db, 'expense_bills', id)).catch(() => undefined);
      return;
    }
    if (storage) {
      await deleteObject(ref(storage, filePath)).catch(() => undefined);
    }
    return;
  }
  await deleteLocalBillBlob(filePath);
}

function createInitialLocalFleet(): FleetBundle {
  const today = getTodayISO();
  const now = new Date().toISOString();
  const drivers: DriverRecord[] = [
    {
      id: 'drv-1',
      name: 'Mahesh Yadav',
      phone: '9848011223',
      licenseNumber: 'TS09-2019-004512',
      licenseExpiry: shiftISODate(today, 365),
      status: 'Active',
      notes: 'Primary Tipper & Pickup driver',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'drv-2',
      name: 'Raju Naik',
      phone: '9849055667',
      licenseNumber: 'TS07-2020-008931',
      licenseExpiry: shiftISODate(today, 220),
      status: 'Active',
      notes: 'Site inspection SUV driver',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const vehicles: VehicleRecord[] = [
    {
      id: 'veh-1',
      registrationNumber: 'TS 09 UB 4521',
      modelName: 'Tata Ace Gold Pickup',
      vehicleType: 'Pickup',
      ownership: 'Company Owned',
      purchaseDate: shiftISODate(today, -450),
      assignedDriverId: 'drv-1',
      assignedDriverName: 'Mahesh Yadav',
      fuelType: 'Diesel',
      insuranceExpiry: shiftISODate(today, 18), // expiring soon alert
      pucExpiry: shiftISODate(today, 95),
      rcExpiry: shiftISODate(today, 900),
      nextServiceDate: shiftISODate(today, 12),
      status: 'Active',
      imageFilePath: null,
      imageFileName: null,
      notes: 'Assigned to Highway Phase II material transport',
      createdBy: 'local-admin-1',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'veh-2',
      registrationNumber: 'TS 07 EX 8890',
      modelName: 'Mahindra Scorpio-N',
      vehicleType: 'SUV',
      ownership: 'Company Owned',
      purchaseDate: shiftISODate(today, -280),
      assignedDriverId: 'drv-2',
      assignedDriverName: 'Raju Naik',
      fuelType: 'Diesel',
      insuranceExpiry: shiftISODate(today, 140),
      pucExpiry: shiftISODate(today, -5), // expired alert
      rcExpiry: shiftISODate(today, 1200),
      nextServiceDate: shiftISODate(today, 45),
      status: 'Active',
      imageFilePath: null,
      imageFileName: null,
      notes: 'Management site visit vehicle',
      createdBy: 'local-admin-1',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'veh-3',
      registrationNumber: 'TS 08 EV 1042',
      modelName: 'Tata Nexon EV',
      vehicleType: 'Car',
      ownership: 'Company Owned',
      purchaseDate: shiftISODate(today, -120),
      assignedDriverId: null,
      assignedDriverName: '',
      fuelType: 'Electric',
      insuranceExpiry: shiftISODate(today, 240),
      pucExpiry: '',
      rcExpiry: shiftISODate(today, 1500),
      nextServiceDate: shiftISODate(today, 80),
      status: 'Under Maintenance',
      imageFilePath: null,
      imageFileName: null,
      notes: 'Scheduled suspension check',
      createdBy: 'local-admin-1',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const fuelRecords: FuelRecord[] = [
    {
      id: 'fuel-1',
      vehicleId: 'veh-1',
      vehicleNumber: 'TS 09 UB 4521',
      vehicleName: 'Tata Ace Gold Pickup',
      fillingDate: shiftISODate(today, -3),
      fuelType: 'Diesel',
      previousOdometer: 24100,
      currentOdometer: 24520,
      distanceTravelled: 420,
      quantity: 35,
      ratePerUnit: 95,
      totalCost: 3325,
      mileage: 12,
      stationName: 'HP Highway Bunk',
      paymentMode: 'UPI',
      paidBy: 'Mahesh Yadav',
      billFilePath: null,
      billFileName: null,
      billFileType: null,
      billFileSize: null,
      linkedExpenseId: 'vexp-1',
      createdBy: 'local-admin-1',
      createdByName: 'Managing Director',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'fuel-2',
      vehicleId: 'veh-2',
      vehicleNumber: 'TS 07 EX 8890',
      vehicleName: 'Mahindra Scorpio-N',
      fillingDate: shiftISODate(today, -1),
      fuelType: 'Diesel',
      previousOdometer: 15200,
      currentOdometer: 15740,
      distanceTravelled: 540,
      quantity: 40,
      ratePerUnit: 95,
      totalCost: 3800,
      mileage: 13.5,
      stationName: 'IndianOil Shamshabad',
      paymentMode: 'Cash',
      paidBy: 'Raju Naik',
      billFilePath: null,
      billFileName: null,
      billFileType: null,
      billFileSize: null,
      linkedExpenseId: 'vexp-2',
      createdBy: 'local-admin-1',
      createdByName: 'Managing Director',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const expenses: VehicleExpenseRecord[] = [
    {
      id: 'vexp-1',
      vehicleId: 'veh-1',
      vehicleNumber: 'TS 09 UB 4521',
      vehicleName: 'Tata Ace Gold Pickup',
      category: 'Fuel',
      expenseDate: shiftISODate(today, -3),
      amount: 3325,
      paymentMode: 'UPI',
      paidBy: 'Mahesh Yadav',
      driverId: 'drv-1',
      driverName: 'Mahesh Yadav',
      description: 'Diesel 35L @ ₹95/L (HP Highway Bunk)',
      billFilePath: null,
      billFileName: null,
      billFileType: null,
      billFileSize: null,
      remarks: 'Odometer 24,520 km',
      approvalStatus: 'Approved',
      approvedBy: 'local-admin-1',
      approvedByName: 'Managing Director',
      approvedAt: now,
      fuelRecordId: 'fuel-1',
      createdBy: 'local-admin-1',
      createdByName: 'Managing Director',
      updatedBy: 'local-admin-1',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'vexp-2',
      vehicleId: 'veh-2',
      vehicleNumber: 'TS 07 EX 8890',
      vehicleName: 'Mahindra Scorpio-N',
      category: 'Fuel',
      expenseDate: shiftISODate(today, -1),
      amount: 3800,
      paymentMode: 'Cash',
      paidBy: 'Raju Naik',
      driverId: 'drv-2',
      driverName: 'Raju Naik',
      description: 'Diesel 40L @ ₹95/L (IndianOil Shamshabad)',
      billFilePath: null,
      billFileName: null,
      billFileType: null,
      billFileSize: null,
      remarks: 'Odometer 15,740 km',
      approvalStatus: 'Approved',
      approvedBy: 'local-admin-1',
      approvedByName: 'Managing Director',
      approvedAt: now,
      fuelRecordId: 'fuel-2',
      createdBy: 'local-admin-1',
      createdByName: 'Managing Director',
      updatedBy: 'local-admin-1',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'vexp-3',
      vehicleId: 'veh-3',
      vehicleNumber: 'TS 08 EV 1042',
      vehicleName: 'Tata Nexon EV',
      category: 'Vehicle Maintenance',
      expenseDate: today,
      amount: 4500,
      paymentMode: 'Bank Transfer',
      paidBy: 'Accounts Manager',
      driverId: null,
      driverName: '',
      description: 'Suspension bushing & brake pad replacement',
      billFilePath: null,
      billFileName: null,
      billFileType: null,
      billFileSize: null,
      remarks: 'Service center invoice #SC-882',
      approvalStatus: 'Pending',
      approvedBy: null,
      approvedByName: null,
      approvedAt: null,
      fuelRecordId: null,
      createdBy: 'local-manager-1',
      createdByName: 'Accounts Manager',
      updatedBy: 'local-manager-1',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const advances: DriverAdvanceRecord[] = [
    {
      id: 'adv-1',
      driverId: 'drv-1',
      driverName: 'Mahesh Yadav',
      vehicleId: 'veh-1',
      vehicleNumber: 'TS 09 UB 4521',
      advanceDate: shiftISODate(today, -4),
      advanceAmount: 5000,
      recoveredAmount: 3325,
      outstandingBalance: 1675,
      paymentMode: 'UPI',
      purpose: 'Highway trip fuel & toll allowance',
      proofFilePath: null,
      proofFileName: null,
      proofFileType: null,
      proofFileSize: null,
      status: 'Partially Settled',
      adjustedExpenseId: 'vexp-1',
      adjustmentNotes: '₹3,325 adjusted against HP Highway Bunk diesel bill',
      remarks: 'Remaining ₹1,675 pending settlement',
      createdBy: 'local-admin-1',
      createdByName: 'Managing Director',
      updatedBy: 'local-admin-1',
      createdAt: now,
      updatedAt: now,
    },
  ];

  return {
    vehicles,
    drivers,
    expenses,
    fuelRecords,
    advances,
    documents: [],
    approvals: [],
  };
}

function getLocalFleet(): FleetBundle {
  const raw = localStorage.getItem(LOCAL_FLEET_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as FleetBundle;
    } catch {
      // reset below
    }
  }
  const initial = createInitialLocalFleet();
  localStorage.setItem(LOCAL_FLEET_KEY, JSON.stringify(initial));
  return initial;
}

function saveLocalFleet(bundle: FleetBundle): void {
  localStorage.setItem(LOCAL_FLEET_KEY, JSON.stringify(bundle));
}

function useFirebase(): boolean {
  return isFirebaseConfigured && db !== null;
}

export const fleetService = {
  async fetchFleetBundle(): Promise<FleetBundle> {
    if (useFirebase() && db) {
      const [
        vehSnap,
        drvSnap,
        expSnap,
        fuelSnap,
        advSnap,
        docSnap,
        appSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'vehicles'), orderBy('registrationNumber'))),
        getDocs(query(collection(db, 'drivers'), orderBy('name'))),
        getDocs(query(collection(db, 'vehicle_expenses'), orderBy('expenseDate', 'desc'))),
        getDocs(query(collection(db, 'fuel_records'), orderBy('fillingDate', 'desc'))),
        getDocs(query(collection(db, 'driver_advances'), orderBy('advanceDate', 'desc'))),
        getDocs(query(collection(db, 'vehicle_documents'), orderBy('expiryDate'))),
        getDocs(query(collection(db, 'expense_approvals'), orderBy('reviewedAt', 'desc'))),
      ]);

      return {
        vehicles: vehSnap.docs.map((d) => {
          const r = d.data();
          return {
            id: d.id,
            registrationNumber: String(r.registrationNumber || ''),
            modelName: String(r.modelName || ''),
            vehicleType: (r.vehicleType as VehicleType) || 'Other',
            ownership: (r.ownership as VehicleOwnership) || 'Company Owned',
            purchaseDate: String(r.purchaseDate || ''),
            assignedDriverId: (r.assignedDriverId as string | null) ?? null,
            assignedDriverName: String(r.assignedDriverName || ''),
            fuelType: (r.fuelType as FuelType) || 'Diesel',
            insuranceExpiry: String(r.insuranceExpiry || ''),
            pucExpiry: String(r.pucExpiry || ''),
            rcExpiry: String(r.rcExpiry || ''),
            nextServiceDate: String(r.nextServiceDate || ''),
            status: (r.status as VehicleStatus) || 'Active',
            imageFilePath: (r.imageFilePath as string | null) ?? null,
            imageFileName: (r.imageFileName as string | null) ?? null,
            notes: String(r.notes || ''),
            createdBy: (r.createdBy as string | null) ?? null,
            createdAt: tsToISO(r.createdAt),
            updatedAt: tsToISO(r.updatedAt),
          };
        }),
        drivers: drvSnap.docs.map((d) => {
          const r = d.data();
          return {
            id: d.id,
            name: String(r.name || ''),
            phone: String(r.phone || ''),
            licenseNumber: String(r.licenseNumber || ''),
            licenseExpiry: String(r.licenseExpiry || ''),
            status: r.status === 'Inactive' ? 'Inactive' : 'Active',
            notes: String(r.notes || ''),
            createdAt: tsToISO(r.createdAt),
            updatedAt: tsToISO(r.updatedAt),
          };
        }),
        expenses: expSnap.docs.map((d) => {
          const r = d.data();
          return {
            id: d.id,
            vehicleId: String(r.vehicleId || ''),
            vehicleNumber: String(r.vehicleNumber || ''),
            vehicleName: String(r.vehicleName || ''),
            category: (r.category as FleetExpenseCategory) || 'Other Expenses',
            expenseDate: String(r.expenseDate || ''),
            amount: Number(r.amount || 0),
            paymentMode: (r.paymentMode as FleetPaymentMode) || 'Cash',
            paidBy: String(r.paidBy || ''),
            driverId: (r.driverId as string | null) ?? null,
            driverName: String(r.driverName || ''),
            description: String(r.description || ''),
            billFilePath: (r.billFilePath as string | null) ?? null,
            billFileName: (r.billFileName as string | null) ?? null,
            billFileType: (r.billFileType as string | null) ?? null,
            billFileSize: r.billFileSize != null ? Number(r.billFileSize) : null,
            remarks: String(r.remarks || ''),
            approvalStatus: (r.approvalStatus as ApprovalStatus) || 'Pending',
            approvedBy: (r.approvedBy as string | null) ?? null,
            approvedByName: (r.approvedByName as string | null) ?? null,
            approvedAt: r.approvedAt ? tsToISO(r.approvedAt) : null,
            fuelRecordId: (r.fuelRecordId as string | null) ?? null,
            createdBy: String(r.createdBy || ''),
            createdByName: String(r.createdByName || ''),
            updatedBy: String(r.updatedBy || ''),
            createdAt: tsToISO(r.createdAt),
            updatedAt: tsToISO(r.updatedAt),
          };
        }),
        fuelRecords: fuelSnap.docs.map((d) => {
          const r = d.data();
          return {
            id: d.id,
            vehicleId: String(r.vehicleId || ''),
            vehicleNumber: String(r.vehicleNumber || ''),
            vehicleName: String(r.vehicleName || ''),
            fillingDate: String(r.fillingDate || ''),
            fuelType: (r.fuelType as FuelType) || 'Diesel',
            currentOdometer: Number(r.currentOdometer || 0),
            previousOdometer: Number(r.previousOdometer || 0),
            distanceTravelled: Number(r.distanceTravelled || 0),
            quantity: Number(r.quantity || 0),
            ratePerUnit: Number(r.ratePerUnit || 0),
            totalCost: Number(r.totalCost || 0),
            mileage: Number(r.mileage || 0),
            stationName: String(r.stationName || ''),
            paymentMode: (r.paymentMode as FleetPaymentMode) || 'Cash',
            paidBy: String(r.paidBy || ''),
            billFilePath: (r.billFilePath as string | null) ?? null,
            billFileName: (r.billFileName as string | null) ?? null,
            billFileType: (r.billFileType as string | null) ?? null,
            billFileSize: r.billFileSize != null ? Number(r.billFileSize) : null,
            linkedExpenseId: (r.linkedExpenseId as string | null) ?? null,
            createdBy: String(r.createdBy || ''),
            createdByName: String(r.createdByName || ''),
            createdAt: tsToISO(r.createdAt),
            updatedAt: tsToISO(r.updatedAt),
          };
        }),
        advances: advSnap.docs.map((d) => {
          const r = d.data();
          const advanceAmount = Number(r.advanceAmount || 0);
          const recoveredAmount = Number(r.recoveredAmount || 0);
          return {
            id: d.id,
            driverId: String(r.driverId || ''),
            driverName: String(r.driverName || ''),
            vehicleId: (r.vehicleId as string | null) ?? null,
            vehicleNumber: String(r.vehicleNumber || ''),
            advanceDate: String(r.advanceDate || ''),
            advanceAmount,
            recoveredAmount,
            outstandingBalance: Math.max(0, Number((advanceAmount - recoveredAmount).toFixed(2))),
            paymentMode: (r.paymentMode as FleetPaymentMode) || 'Cash',
            purpose: String(r.purpose || ''),
            proofFilePath: (r.proofFilePath as string | null) ?? null,
            proofFileName: (r.proofFileName as string | null) ?? null,
            proofFileType: (r.proofFileType as string | null) ?? null,
            proofFileSize: r.proofFileSize != null ? Number(r.proofFileSize) : null,
            status: (r.status as AdvanceStatus) || 'Pending',
            adjustedExpenseId: (r.adjustedExpenseId as string | null) ?? null,
            adjustmentNotes: String(r.adjustmentNotes || ''),
            remarks: String(r.remarks || ''),
            createdBy: String(r.createdBy || ''),
            createdByName: String(r.createdByName || ''),
            updatedBy: String(r.updatedBy || ''),
            createdAt: tsToISO(r.createdAt),
            updatedAt: tsToISO(r.updatedAt),
          };
        }),
        documents: docSnap.docs.map((d) => {
          const r = d.data();
          return {
            id: d.id,
            vehicleId: String(r.vehicleId || ''),
            vehicleNumber: String(r.vehicleNumber || ''),
            documentType: (r.documentType as VehicleDocumentType) || 'Other',
            documentNumber: String(r.documentNumber || ''),
            issueDate: String(r.issueDate || ''),
            expiryDate: String(r.expiryDate || ''),
            filePath: (r.filePath as string | null) ?? null,
            fileName: (r.fileName as string | null) ?? null,
            fileType: (r.fileType as string | null) ?? null,
            fileSize: r.fileSize != null ? Number(r.fileSize) : null,
            remarks: String(r.remarks || ''),
            createdBy: String(r.createdBy || ''),
            createdAt: tsToISO(r.createdAt),
            updatedAt: tsToISO(r.updatedAt),
          };
        }),
        approvals: appSnap.docs.map((d) => {
          const r = d.data();
          return {
            id: d.id,
            expenseId: String(r.expenseId || ''),
            vehicleId: String(r.vehicleId || ''),
            vehicleNumber: String(r.vehicleNumber || ''),
            status: (r.status as ApprovalStatus) || 'Approved',
            reviewedBy: String(r.reviewedBy || ''),
            reviewedByName: String(r.reviewedByName || ''),
            comment: String(r.comment || ''),
            reviewedAt: tsToISO(r.reviewedAt),
          };
        }),
      };
    }

    return getLocalFleet();
  },

  // --------------------------------------------------------------------------
  // Vehicles CRUD
  // --------------------------------------------------------------------------
  async saveVehicle(
    input: Omit<VehicleRecord, 'id' | 'createdAt' | 'updatedAt' | 'createdBy'> & {
      id?: string;
      imageFile?: File | null;
      existingImagePath?: string | null;
      removeImage?: boolean;
    },
    user: ManagementUser,
  ): Promise<VehicleRecord> {
    const cleanReg = input.registrationNumber.trim().toUpperCase();
    if (!cleanReg) throw new Error('Vehicle registration number is required.');
    if (!input.modelName.trim()) throw new Error('Vehicle name / model is required.');

    let imageFilePath = input.removeImage ? null : input.existingImagePath ?? input.imageFilePath;
    let imageFileName = input.removeImage ? null : input.imageFileName;

    if (input.imageFile) {
      const uploaded = await uploadFleetFile(input.imageFile, user);
      if (input.existingImagePath) {
        await deleteFleetFile(input.existingImagePath);
      }
      imageFilePath = uploaded.filePath;
      imageFileName = uploaded.fileName;
    } else if (input.removeImage && input.existingImagePath) {
      await deleteFleetFile(input.existingImagePath);
    }

    if (useFirebase() && db) {
      const existingSnap = await getDocs(collection(db, 'vehicles'));
      const dup = existingSnap.docs.find(
        (d) =>
          String(d.data().registrationNumber || '').trim().toUpperCase() === cleanReg &&
          d.id !== input.id,
      );
      if (dup) throw new Error(`Vehicle "${cleanReg}" is already registered.`);

      const nowIso = new Date().toISOString();
      const basePayload = {
        registrationNumber: cleanReg,
        modelName: input.modelName.trim(),
        vehicleType: input.vehicleType,
        ownership: input.ownership,
        purchaseDate: input.purchaseDate || '',
        assignedDriverId: input.assignedDriverId || null,
        assignedDriverName: input.assignedDriverName.trim(),
        fuelType: input.fuelType,
        insuranceExpiry: input.insuranceExpiry || '',
        pucExpiry: input.pucExpiry || '',
        rcExpiry: input.rcExpiry || '',
        nextServiceDate: input.nextServiceDate || '',
        status: input.status,
        imageFilePath: imageFilePath || null,
        imageFileName: imageFileName || null,
        notes: input.notes.trim(),
      };

      if (input.id) {
        await updateDoc(doc(db, 'vehicles', input.id), {
          ...basePayload,
          updatedAt: serverTimestamp(),
        });
        return {
          ...basePayload,
          id: input.id,
          createdBy: user.id,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      }

      const created = await addDoc(collection(db, 'vehicles'), {
        ...basePayload,
        createdBy: user.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        ...basePayload,
        id: created.id,
        createdBy: user.id,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    }

    const bundle = getLocalFleet();
    const dup = bundle.vehicles.find(
      (v) => v.registrationNumber.toUpperCase() === cleanReg && v.id !== input.id,
    );
    if (dup) throw new Error(`Vehicle "${cleanReg}" is already registered.`);

    const now = new Date().toISOString();
    if (input.id) {
      const idx = bundle.vehicles.findIndex((v) => v.id === input.id);
      if (idx === -1) throw new Error('Vehicle not found.');
      const updated: VehicleRecord = {
        ...bundle.vehicles[idx],
        registrationNumber: cleanReg,
        modelName: input.modelName.trim(),
        vehicleType: input.vehicleType,
        ownership: input.ownership,
        purchaseDate: input.purchaseDate || '',
        assignedDriverId: input.assignedDriverId || null,
        assignedDriverName: input.assignedDriverName.trim(),
        fuelType: input.fuelType,
        insuranceExpiry: input.insuranceExpiry || '',
        pucExpiry: input.pucExpiry || '',
        rcExpiry: input.rcExpiry || '',
        nextServiceDate: input.nextServiceDate || '',
        status: input.status,
        imageFilePath: imageFilePath || null,
        imageFileName: imageFileName || null,
        notes: input.notes.trim(),
        updatedAt: now,
      };
      bundle.vehicles[idx] = updated;
      saveLocalFleet(bundle);
      return updated;
    }

    const created: VehicleRecord = {
      id: `veh-${Date.now()}`,
      registrationNumber: cleanReg,
      modelName: input.modelName.trim(),
      vehicleType: input.vehicleType,
      ownership: input.ownership,
      purchaseDate: input.purchaseDate || '',
      assignedDriverId: input.assignedDriverId || null,
      assignedDriverName: input.assignedDriverName.trim(),
      fuelType: input.fuelType,
      insuranceExpiry: input.insuranceExpiry || '',
      pucExpiry: input.pucExpiry || '',
      rcExpiry: input.rcExpiry || '',
      nextServiceDate: input.nextServiceDate || '',
      status: input.status,
      imageFilePath: imageFilePath || null,
      imageFileName: imageFileName || null,
      notes: input.notes.trim(),
      createdBy: user.id,
      createdAt: now,
      updatedAt: now,
    };
    bundle.vehicles.push(created);
    saveLocalFleet(bundle);
    return created;
  },

  async deleteVehicle(vehicle: VehicleRecord): Promise<void> {
    if (useFirebase() && db) {
      await deleteDoc(doc(db, 'vehicles', vehicle.id));
      await deleteFleetFile(vehicle.imageFilePath);
      return;
    }
    const bundle = getLocalFleet();
    bundle.vehicles = bundle.vehicles.filter((v) => v.id !== vehicle.id);
    saveLocalFleet(bundle);
    await deleteFleetFile(vehicle.imageFilePath);
  },

  // --------------------------------------------------------------------------
  // Drivers CRUD
  // --------------------------------------------------------------------------
  async saveDriver(input: {
    id?: string;
    name: string;
    phone: string;
    licenseNumber: string;
    licenseExpiry: string;
    status: 'Active' | 'Inactive';
    notes: string;
  }): Promise<DriverRecord> {
    const cleanName = input.name.trim();
    if (!cleanName) throw new Error('Driver name is required.');

    if (useFirebase() && db) {
      const snap = await getDocs(collection(db, 'drivers'));
      const dup = snap.docs.find(
        (d) =>
          String(d.data().name || '').trim().toLowerCase() === cleanName.toLowerCase() &&
          d.id !== input.id,
      );
      if (dup) throw new Error(`Driver "${cleanName}" already exists.`);

      const nowIso = new Date().toISOString();
      const payload = {
        name: cleanName,
        phone: input.phone.trim(),
        licenseNumber: input.licenseNumber.trim(),
        licenseExpiry: input.licenseExpiry || '',
        status: input.status,
        notes: input.notes.trim(),
      };
      if (input.id) {
        await updateDoc(doc(db, 'drivers', input.id), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        return { ...payload, id: input.id, createdAt: nowIso, updatedAt: nowIso };
      }
      const created = await addDoc(collection(db, 'drivers'), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { ...payload, id: created.id, createdAt: nowIso, updatedAt: nowIso };
    }

    const bundle = getLocalFleet();
    const dup = bundle.drivers.find(
      (d) => d.name.toLowerCase() === cleanName.toLowerCase() && d.id !== input.id,
    );
    if (dup) throw new Error(`Driver "${cleanName}" already exists.`);

    const now = new Date().toISOString();
    if (input.id) {
      const idx = bundle.drivers.findIndex((d) => d.id === input.id);
      if (idx === -1) throw new Error('Driver not found.');
      bundle.drivers[idx] = {
        ...bundle.drivers[idx],
        name: cleanName,
        phone: input.phone.trim(),
        licenseNumber: input.licenseNumber.trim(),
        licenseExpiry: input.licenseExpiry || '',
        status: input.status,
        notes: input.notes.trim(),
        updatedAt: now,
      };
      saveLocalFleet(bundle);
      return bundle.drivers[idx];
    }

    const created: DriverRecord = {
      id: `drv-${Date.now()}`,
      name: cleanName,
      phone: input.phone.trim(),
      licenseNumber: input.licenseNumber.trim(),
      licenseExpiry: input.licenseExpiry || '',
      status: input.status,
      notes: input.notes.trim(),
      createdAt: now,
      updatedAt: now,
    };
    bundle.drivers.push(created);
    saveLocalFleet(bundle);
    return created;
  },

  async deleteDriver(id: string): Promise<void> {
    if (useFirebase() && db) {
      await deleteDoc(doc(db, 'drivers', id));
      return;
    }
    const bundle = getLocalFleet();
    bundle.drivers = bundle.drivers.filter((d) => d.id !== id);
    saveLocalFleet(bundle);
  },

  // --------------------------------------------------------------------------
  // Vehicle Expenses CRUD + Approval Workflow
  // --------------------------------------------------------------------------
  async createVehicleExpense(
    input: {
      vehicle: VehicleRecord;
      category: FleetExpenseCategory;
      expenseDate: string;
      amount: number;
      paymentMode: FleetPaymentMode;
      paidBy: string;
      description: string;
      remarks: string;
      billFile?: File | null;
      fuelRecordId?: string | null;
    },
    user: ManagementUser,
  ): Promise<VehicleExpenseRecord> {
    let billFilePath: string | null = null;
    let billFileName: string | null = null;
    let billFileType: string | null = null;
    let billFileSize: number | null = null;

    if (input.billFile) {
      const up = await uploadFleetFile(input.billFile, user);
      billFilePath = up.filePath;
      billFileName = up.fileName;
      billFileType = up.fileType;
      billFileSize = up.fileSize;
    }

    const approvalStatus: ApprovalStatus = user.role === 'admin' ? 'Approved' : 'Pending';
    const nowIso = new Date().toISOString();

    if (useFirebase() && db) {
      const payload = {
        vehicleId: input.vehicle.id,
        vehicleNumber: input.vehicle.registrationNumber,
        vehicleName: input.vehicle.modelName,
        category: input.category,
        expenseDate: input.expenseDate,
        amount: Number(Number(input.amount).toFixed(2)),
        paymentMode: input.paymentMode,
        paidBy: input.paidBy.trim(),
        driverId: input.vehicle.assignedDriverId || null,
        driverName: input.vehicle.assignedDriverName || '',
        description: input.description.trim(),
        billFilePath,
        billFileName,
        billFileType,
        billFileSize,
        remarks: input.remarks.trim(),
        approvalStatus,
        approvedBy: user.role === 'admin' ? user.id : null,
        approvedByName: user.role === 'admin' ? user.fullName : null,
        approvedAt: user.role === 'admin' ? serverTimestamp() : null,
        fuelRecordId: input.fuelRecordId || null,
        createdBy: user.id,
        createdByName: user.fullName,
        updatedBy: user.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        const created = await addDoc(collection(db, 'vehicle_expenses'), payload);
        return {
          ...payload,
          id: created.id,
          approvedAt: user.role === 'admin' ? nowIso : null,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      } catch (err) {
        await deleteFleetFile(billFilePath);
        throw err;
      }
    }

    const bundle = getLocalFleet();
    const record: VehicleExpenseRecord = {
      id: `vexp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      vehicleId: input.vehicle.id,
      vehicleNumber: input.vehicle.registrationNumber,
      vehicleName: input.vehicle.modelName,
      category: input.category,
      expenseDate: input.expenseDate,
      amount: Number(Number(input.amount).toFixed(2)),
      paymentMode: input.paymentMode,
      paidBy: input.paidBy.trim(),
      driverId: input.vehicle.assignedDriverId || null,
      driverName: input.vehicle.assignedDriverName || '',
      description: input.description.trim(),
      billFilePath,
      billFileName,
      billFileType,
      billFileSize,
      remarks: input.remarks.trim(),
      approvalStatus,
      approvedBy: user.role === 'admin' ? user.id : null,
      approvedByName: user.role === 'admin' ? user.fullName : null,
      approvedAt: user.role === 'admin' ? nowIso : null,
      fuelRecordId: input.fuelRecordId || null,
      createdBy: user.id,
      createdByName: user.fullName,
      updatedBy: user.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    bundle.expenses.unshift(record);
    saveLocalFleet(bundle);
    return record;
  },

  async updateVehicleExpense(
    existing: VehicleExpenseRecord,
    input: {
      vehicle: VehicleRecord;
      category: FleetExpenseCategory;
      expenseDate: string;
      amount: number;
      paymentMode: FleetPaymentMode;
      paidBy: string;
      description: string;
      remarks: string;
      billFile?: File | null;
      removeExistingBill?: boolean;
    },
    user: ManagementUser,
  ): Promise<VehicleExpenseRecord> {
    if (user.role !== 'admin') {
      throw new Error('Only Admin users can modify submitted vehicle expenses.');
    }

    let billFilePath = existing.billFilePath;
    let billFileName = existing.billFileName;
    let billFileType = existing.billFileType;
    let billFileSize = existing.billFileSize;
    const oldToDelete =
      (input.billFile || input.removeExistingBill) && existing.billFilePath
        ? existing.billFilePath
        : null;

    if (input.removeExistingBill && !input.billFile) {
      billFilePath = null;
      billFileName = null;
      billFileType = null;
      billFileSize = null;
    }

    if (input.billFile) {
      const up = await uploadFleetFile(input.billFile, user);
      billFilePath = up.filePath;
      billFileName = up.fileName;
      billFileType = up.fileType;
      billFileSize = up.fileSize;
    }

    const nowIso = new Date().toISOString();
    if (useFirebase() && db) {
      const updatePayload = {
        vehicleId: input.vehicle.id,
        vehicleNumber: input.vehicle.registrationNumber,
        vehicleName: input.vehicle.modelName,
        category: input.category,
        expenseDate: input.expenseDate,
        amount: Number(Number(input.amount).toFixed(2)),
        paymentMode: input.paymentMode,
        paidBy: input.paidBy.trim(),
        driverId: input.vehicle.assignedDriverId || null,
        driverName: input.vehicle.assignedDriverName || '',
        description: input.description.trim(),
        billFilePath,
        billFileName,
        billFileType,
        billFileSize,
        remarks: input.remarks.trim(),
        updatedBy: user.id,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'vehicle_expenses', existing.id), updatePayload);
      await deleteFleetFile(oldToDelete);
      return { ...existing, ...updatePayload, updatedAt: nowIso };
    }

    const bundle = getLocalFleet();
    const idx = bundle.expenses.findIndex((e) => e.id === existing.id);
    if (idx === -1) throw new Error('Vehicle expense not found.');
    const updated: VehicleExpenseRecord = {
      ...existing,
      vehicleId: input.vehicle.id,
      vehicleNumber: input.vehicle.registrationNumber,
      vehicleName: input.vehicle.modelName,
      category: input.category,
      expenseDate: input.expenseDate,
      amount: Number(Number(input.amount).toFixed(2)),
      paymentMode: input.paymentMode,
      paidBy: input.paidBy.trim(),
      driverId: input.vehicle.assignedDriverId || null,
      driverName: input.vehicle.assignedDriverName || '',
      description: input.description.trim(),
      billFilePath,
      billFileName,
      billFileType,
      billFileSize,
      remarks: input.remarks.trim(),
      updatedBy: user.id,
      updatedAt: nowIso,
    };
    bundle.expenses[idx] = updated;
    saveLocalFleet(bundle);
    await deleteFleetFile(oldToDelete);
    return updated;
  },

  async reviewVehicleExpense(
    expense: VehicleExpenseRecord,
    status: ApprovalStatus,
    comment: string,
    user: ManagementUser,
  ): Promise<{ expense: VehicleExpenseRecord; approval: ExpenseApprovalRecord }> {
    if (user.role !== 'admin') {
      throw new Error('Only Admin users can approve or reject expenses.');
    }

    const nowIso = new Date().toISOString();
    if (useFirebase() && db) {
      await updateDoc(doc(db, 'vehicle_expenses', expense.id), {
        approvalStatus: status,
        approvedBy: user.id,
        approvedByName: user.fullName,
        approvedAt: serverTimestamp(),
        updatedBy: user.id,
        updatedAt: serverTimestamp(),
      });
      const appDoc = await addDoc(collection(db, 'expense_approvals'), {
        expenseId: expense.id,
        vehicleId: expense.vehicleId,
        vehicleNumber: expense.vehicleNumber,
        status,
        reviewedBy: user.id,
        reviewedByName: user.fullName,
        comment: comment.trim(),
        reviewedAt: serverTimestamp(),
      });
      return {
        expense: {
          ...expense,
          approvalStatus: status,
          approvedBy: user.id,
          approvedByName: user.fullName,
          approvedAt: nowIso,
          updatedBy: user.id,
          updatedAt: nowIso,
        },
        approval: {
          id: appDoc.id,
          expenseId: expense.id,
          vehicleId: expense.vehicleId,
          vehicleNumber: expense.vehicleNumber,
          status,
          reviewedBy: user.id,
          reviewedByName: user.fullName,
          comment: comment.trim(),
          reviewedAt: nowIso,
        },
      };
    }

    const bundle = getLocalFleet();
    const idx = bundle.expenses.findIndex((e) => e.id === expense.id);
    if (idx === -1) throw new Error('Expense not found.');
    const updatedExpense: VehicleExpenseRecord = {
      ...bundle.expenses[idx],
      approvalStatus: status,
      approvedBy: user.id,
      approvedByName: user.fullName,
      approvedAt: nowIso,
      updatedBy: user.id,
      updatedAt: nowIso,
    };
    bundle.expenses[idx] = updatedExpense;

    const approval: ExpenseApprovalRecord = {
      id: `app-${Date.now()}`,
      expenseId: expense.id,
      vehicleId: expense.vehicleId,
      vehicleNumber: expense.vehicleNumber,
      status,
      reviewedBy: user.id,
      reviewedByName: user.fullName,
      comment: comment.trim(),
      reviewedAt: nowIso,
    };
    bundle.approvals.unshift(approval);
    saveLocalFleet(bundle);
    return { expense: updatedExpense, approval };
  },

  async deleteVehicleExpense(record: VehicleExpenseRecord, user: ManagementUser): Promise<void> {
    if (user.role !== 'admin') {
      throw new Error('Only Admin users can delete vehicle expenses.');
    }
    if (useFirebase() && db) {
      await deleteDoc(doc(db, 'vehicle_expenses', record.id));
      await deleteFleetFile(record.billFilePath);
      return;
    }
    const bundle = getLocalFleet();
    bundle.expenses = bundle.expenses.filter((e) => e.id !== record.id);
    saveLocalFleet(bundle);
    await deleteFleetFile(record.billFilePath);
  },

  // --------------------------------------------------------------------------
  // Fuel Management (automatically creates linked Fuel Expense)
  // --------------------------------------------------------------------------
  async createFuelRecord(
    input: {
      vehicle: VehicleRecord;
      fillingDate: string;
      fuelType: FuelType;
      currentOdometer: number;
      previousOdometer: number;
      quantity: number;
      ratePerUnit: number;
      manualTotalCost?: number;
      stationName: string;
      paymentMode: FleetPaymentMode;
      paidBy: string;
      billFile?: File | null;
    },
    user: ManagementUser,
  ): Promise<{ fuelRecord: FuelRecord; linkedExpense: VehicleExpenseRecord }> {
    if (input.currentOdometer < input.previousOdometer) {
      throw new Error('Current odometer reading cannot be less than previous odometer reading.');
    }
    if (input.quantity <= 0 || input.ratePerUnit <= 0) {
      throw new Error('Fuel quantity and rate must be greater than zero.');
    }

    const metrics = calculateFuelMetrics({
      currentOdometer: input.currentOdometer,
      previousOdometer: input.previousOdometer,
      quantity: input.quantity,
      ratePerUnit: input.ratePerUnit,
      manualTotalCost: input.manualTotalCost,
    });

    let billFilePath: string | null = null;
    let billFileName: string | null = null;
    let billFileType: string | null = null;
    let billFileSize: number | null = null;
    if (input.billFile) {
      const up = await uploadFleetFile(input.billFile, user);
      billFilePath = up.filePath;
      billFileName = up.fileName;
      billFileType = up.fileType;
      billFileSize = up.fileSize;
    }

    const unitLabel = input.fuelType === 'Electric' ? 'kWh' : 'L';
    const desc = `${input.fuelType} ${input.quantity}${unitLabel} @ ₹${input.ratePerUnit}/${unitLabel} (${input.stationName.trim() || 'Fuel Station'})`;
    const remarks = `Odometer: ${input.previousOdometer} → ${input.currentOdometer} km (${metrics.distanceTravelled} km, Mileage: ${metrics.mileage} km/${unitLabel})`;
    const nowIso = new Date().toISOString();
    const approvalStatus: ApprovalStatus = user.role === 'admin' ? 'Approved' : 'Pending';

    if (useFirebase() && db) {
      const fuelPayload = {
        vehicleId: input.vehicle.id,
        vehicleNumber: input.vehicle.registrationNumber,
        vehicleName: input.vehicle.modelName,
        fillingDate: input.fillingDate,
        fuelType: input.fuelType,
        currentOdometer: Number(input.currentOdometer),
        previousOdometer: Number(input.previousOdometer),
        distanceTravelled: metrics.distanceTravelled,
        quantity: Number(input.quantity),
        ratePerUnit: Number(input.ratePerUnit),
        totalCost: metrics.totalCost,
        mileage: metrics.mileage,
        stationName: input.stationName.trim(),
        paymentMode: input.paymentMode,
        paidBy: input.paidBy.trim(),
        billFilePath,
        billFileName,
        billFileType,
        billFileSize,
        linkedExpenseId: null as string | null,
        createdBy: user.id,
        createdByName: user.fullName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const fuelRef = await addDoc(collection(db, 'fuel_records'), fuelPayload);
      const expensePayload = {
        vehicleId: input.vehicle.id,
        vehicleNumber: input.vehicle.registrationNumber,
        vehicleName: input.vehicle.modelName,
        category: 'Fuel' as FleetExpenseCategory,
        expenseDate: input.fillingDate,
        amount: metrics.totalCost,
        paymentMode: input.paymentMode,
        paidBy: input.paidBy.trim(),
        driverId: input.vehicle.assignedDriverId || null,
        driverName: input.vehicle.assignedDriverName || '',
        description: desc,
        billFilePath,
        billFileName,
        billFileType,
        billFileSize,
        remarks,
        approvalStatus,
        approvedBy: user.role === 'admin' ? user.id : null,
        approvedByName: user.role === 'admin' ? user.fullName : null,
        approvedAt: user.role === 'admin' ? serverTimestamp() : null,
        fuelRecordId: fuelRef.id,
        createdBy: user.id,
        createdByName: user.fullName,
        updatedBy: user.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      const expRef = await addDoc(collection(db, 'vehicle_expenses'), expensePayload);
      await updateDoc(doc(db, 'fuel_records', fuelRef.id), {
        linkedExpenseId: expRef.id,
        updatedAt: serverTimestamp(),
      });

      return {
        fuelRecord: {
          ...fuelPayload,
          id: fuelRef.id,
          linkedExpenseId: expRef.id,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        linkedExpense: {
          ...expensePayload,
          id: expRef.id,
          approvedAt: user.role === 'admin' ? nowIso : null,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      };
    }

    const bundle = getLocalFleet();
    const fuelId = `fuel-${Date.now()}`;
    const expId = `vexp-${Date.now()}`;

    const fuelRecord: FuelRecord = {
      id: fuelId,
      vehicleId: input.vehicle.id,
      vehicleNumber: input.vehicle.registrationNumber,
      vehicleName: input.vehicle.modelName,
      fillingDate: input.fillingDate,
      fuelType: input.fuelType,
      currentOdometer: Number(input.currentOdometer),
      previousOdometer: Number(input.previousOdometer),
      distanceTravelled: metrics.distanceTravelled,
      quantity: Number(input.quantity),
      ratePerUnit: Number(input.ratePerUnit),
      totalCost: metrics.totalCost,
      mileage: metrics.mileage,
      stationName: input.stationName.trim(),
      paymentMode: input.paymentMode,
      paidBy: input.paidBy.trim(),
      billFilePath,
      billFileName,
      billFileType,
      billFileSize,
      linkedExpenseId: expId,
      createdBy: user.id,
      createdByName: user.fullName,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const linkedExpense: VehicleExpenseRecord = {
      id: expId,
      vehicleId: input.vehicle.id,
      vehicleNumber: input.vehicle.registrationNumber,
      vehicleName: input.vehicle.modelName,
      category: 'Fuel',
      expenseDate: input.fillingDate,
      amount: metrics.totalCost,
      paymentMode: input.paymentMode,
      paidBy: input.paidBy.trim(),
      driverId: input.vehicle.assignedDriverId || null,
      driverName: input.vehicle.assignedDriverName || '',
      description: desc,
      billFilePath,
      billFileName,
      billFileType,
      billFileSize,
      remarks,
      approvalStatus,
      approvedBy: user.role === 'admin' ? user.id : null,
      approvedByName: user.role === 'admin' ? user.fullName : null,
      approvedAt: user.role === 'admin' ? nowIso : null,
      fuelRecordId: fuelId,
      createdBy: user.id,
      createdByName: user.fullName,
      updatedBy: user.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    bundle.fuelRecords.unshift(fuelRecord);
    bundle.expenses.unshift(linkedExpense);
    saveLocalFleet(bundle);
    return { fuelRecord, linkedExpense };
  },

  async deleteFuelRecord(record: FuelRecord, user: ManagementUser): Promise<void> {
    if (user.role !== 'admin') {
      throw new Error('Only Admin users can delete fuel records.');
    }
    if (useFirebase() && db) {
      await deleteDoc(doc(db, 'fuel_records', record.id));
      if (record.linkedExpenseId) {
        await deleteDoc(doc(db, 'vehicle_expenses', record.linkedExpenseId)).catch(() => undefined);
      }
      await deleteFleetFile(record.billFilePath);
      return;
    }
    const bundle = getLocalFleet();
    bundle.fuelRecords = bundle.fuelRecords.filter((f) => f.id !== record.id);
    if (record.linkedExpenseId) {
      bundle.expenses = bundle.expenses.filter((e) => e.id !== record.linkedExpenseId);
    }
    saveLocalFleet(bundle);
    await deleteFleetFile(record.billFilePath);
  },

  // --------------------------------------------------------------------------
  // Driver Advances & Recovery / Adjustment (Prevents Double Counting)
  // --------------------------------------------------------------------------
  async createDriverAdvance(
    input: {
      driver: DriverRecord;
      vehicle: VehicleRecord | null;
      advanceDate: string;
      advanceAmount: number;
      paymentMode: FleetPaymentMode;
      purpose: string;
      remarks: string;
      proofFile?: File | null;
    },
    user: ManagementUser,
  ): Promise<DriverAdvanceRecord> {
    if (input.advanceAmount <= 0) {
      throw new Error('Advance amount must be greater than ₹0.');
    }

    let proofFilePath: string | null = null;
    let proofFileName: string | null = null;
    let proofFileType: string | null = null;
    let proofFileSize: number | null = null;
    if (input.proofFile) {
      const up = await uploadFleetFile(input.proofFile, user);
      proofFilePath = up.filePath;
      proofFileName = up.fileName;
      proofFileType = up.fileType;
      proofFileSize = up.fileSize;
    }

    const amt = Number(Number(input.advanceAmount).toFixed(2));
    const nowIso = new Date().toISOString();

    if (useFirebase() && db) {
      const payload = {
        driverId: input.driver.id,
        driverName: input.driver.name,
        vehicleId: input.vehicle?.id || null,
        vehicleNumber: input.vehicle?.registrationNumber || '',
        advanceDate: input.advanceDate,
        advanceAmount: amt,
        recoveredAmount: 0,
        outstandingBalance: amt,
        paymentMode: input.paymentMode,
        purpose: input.purpose.trim(),
        proofFilePath,
        proofFileName,
        proofFileType,
        proofFileSize,
        status: 'Pending' as AdvanceStatus,
        adjustedExpenseId: null as string | null,
        adjustmentNotes: '',
        remarks: input.remarks.trim(),
        createdBy: user.id,
        createdByName: user.fullName,
        updatedBy: user.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      const created = await addDoc(collection(db, 'driver_advances'), payload);
      return {
        ...payload,
        id: created.id,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    }

    const bundle = getLocalFleet();
    const record: DriverAdvanceRecord = {
      id: `adv-${Date.now()}`,
      driverId: input.driver.id,
      driverName: input.driver.name,
      vehicleId: input.vehicle?.id || null,
      vehicleNumber: input.vehicle?.registrationNumber || '',
      advanceDate: input.advanceDate,
      advanceAmount: amt,
      recoveredAmount: 0,
      outstandingBalance: amt,
      paymentMode: input.paymentMode,
      purpose: input.purpose.trim(),
      proofFilePath,
      proofFileName,
      proofFileType,
      proofFileSize,
      status: 'Pending',
      adjustedExpenseId: null,
      adjustmentNotes: '',
      remarks: input.remarks.trim(),
      createdBy: user.id,
      createdByName: user.fullName,
      updatedBy: user.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    bundle.advances.unshift(record);
    saveLocalFleet(bundle);
    return record;
  },

  async adjustDriverAdvance(
    existing: DriverAdvanceRecord,
    params: {
      recoverAmount: number;
      adjustedExpenseId: string | null;
      adjustmentNotes: string;
    },
    user: ManagementUser,
  ): Promise<DriverAdvanceRecord> {
    if (user.role !== 'admin') {
      throw new Error('Only Admin users can adjust or settle driver advances.');
    }
    if (params.recoverAmount <= 0) {
      throw new Error('Adjustment amount must be greater than ₹0.');
    }
    const newRecovered = Math.min(
      existing.advanceAmount,
      Number((existing.recoveredAmount + params.recoverAmount).toFixed(2)),
    );
    const newOutstanding = Math.max(
      0,
      Number((existing.advanceAmount - newRecovered).toFixed(2)),
    );
    const status: AdvanceStatus =
      newOutstanding === 0 ? 'Settled' : newRecovered > 0 ? 'Partially Settled' : 'Pending';
    const combinedNotes = [existing.adjustmentNotes, params.adjustmentNotes.trim()]
      .filter(Boolean)
      .join(' | ');
    const nowIso = new Date().toISOString();

    if (useFirebase() && db) {
      await updateDoc(doc(db, 'driver_advances', existing.id), {
        recoveredAmount: newRecovered,
        outstandingBalance: newOutstanding,
        status,
        adjustedExpenseId: params.adjustedExpenseId || existing.adjustedExpenseId || null,
        adjustmentNotes: combinedNotes,
        updatedBy: user.id,
        updatedAt: serverTimestamp(),
      });
      return {
        ...existing,
        recoveredAmount: newRecovered,
        outstandingBalance: newOutstanding,
        status,
        adjustedExpenseId: params.adjustedExpenseId || existing.adjustedExpenseId || null,
        adjustmentNotes: combinedNotes,
        updatedBy: user.id,
        updatedAt: nowIso,
      };
    }

    const bundle = getLocalFleet();
    const idx = bundle.advances.findIndex((a) => a.id === existing.id);
    if (idx === -1) throw new Error('Advance record not found.');
    const updated: DriverAdvanceRecord = {
      ...bundle.advances[idx],
      recoveredAmount: newRecovered,
      outstandingBalance: newOutstanding,
      status,
      adjustedExpenseId: params.adjustedExpenseId || existing.adjustedExpenseId || null,
      adjustmentNotes: combinedNotes,
      updatedBy: user.id,
      updatedAt: nowIso,
    };
    bundle.advances[idx] = updated;
    saveLocalFleet(bundle);
    return updated;
  },

  async deleteDriverAdvance(record: DriverAdvanceRecord, user: ManagementUser): Promise<void> {
    if (user.role !== 'admin') {
      throw new Error('Only Admin users can delete advance records.');
    }
    if (useFirebase() && db) {
      await deleteDoc(doc(db, 'driver_advances', record.id));
      await deleteFleetFile(record.proofFilePath);
      return;
    }
    const bundle = getLocalFleet();
    bundle.advances = bundle.advances.filter((a) => a.id !== record.id);
    saveLocalFleet(bundle);
    await deleteFleetFile(record.proofFilePath);
  },

  // --------------------------------------------------------------------------
  // Vehicle Documents CRUD
  // --------------------------------------------------------------------------
  async createVehicleDocument(
    input: {
      vehicle: VehicleRecord;
      documentType: VehicleDocumentType;
      documentNumber: string;
      issueDate: string;
      expiryDate: string;
      remarks: string;
      file?: File | null;
    },
    user: ManagementUser,
  ): Promise<VehicleDocumentRecord> {
    let filePath: string | null = null;
    let fileName: string | null = null;
    let fileType: string | null = null;
    let fileSize: number | null = null;
    if (input.file) {
      const up = await uploadFleetFile(input.file, user);
      filePath = up.filePath;
      fileName = up.fileName;
      fileType = up.fileType;
      fileSize = up.fileSize;
    }

    const nowIso = new Date().toISOString();
    if (useFirebase() && db) {
      const payload = {
        vehicleId: input.vehicle.id,
        vehicleNumber: input.vehicle.registrationNumber,
        documentType: input.documentType,
        documentNumber: input.documentNumber.trim(),
        issueDate: input.issueDate || '',
        expiryDate: input.expiryDate,
        filePath,
        fileName,
        fileType,
        fileSize,
        remarks: input.remarks.trim(),
        createdBy: user.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      const created = await addDoc(collection(db, 'vehicle_documents'), payload);
      return { ...payload, id: created.id, createdAt: nowIso, updatedAt: nowIso };
    }

    const bundle = getLocalFleet();
    const record: VehicleDocumentRecord = {
      id: `vdoc-${Date.now()}`,
      vehicleId: input.vehicle.id,
      vehicleNumber: input.vehicle.registrationNumber,
      documentType: input.documentType,
      documentNumber: input.documentNumber.trim(),
      issueDate: input.issueDate || '',
      expiryDate: input.expiryDate,
      filePath,
      fileName,
      fileType,
      fileSize,
      remarks: input.remarks.trim(),
      createdBy: user.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    bundle.documents.unshift(record);
    saveLocalFleet(bundle);
    return record;
  },

  async deleteVehicleDocument(docRec: VehicleDocumentRecord, user: ManagementUser): Promise<void> {
    if (user.role !== 'admin') {
      throw new Error('Only Admin users can delete vehicle documents.');
    }
    if (useFirebase() && db) {
      await deleteDoc(doc(db, 'vehicle_documents', docRec.id));
      await deleteFleetFile(docRec.filePath);
      return;
    }
    const bundle = getLocalFleet();
    bundle.documents = bundle.documents.filter((d) => d.id !== docRec.id);
    saveLocalFleet(bundle);
    await deleteFleetFile(docRec.filePath);
  },

  // --------------------------------------------------------------------------
  // File Preview & Download Helper
  // --------------------------------------------------------------------------
  async getFilePreviewUrl(filePath: string): Promise<{ url: string; revoke: boolean }> {
    if (useFirebase() && db) {
      if (filePath.startsWith(`${FIRESTORE_BILLS_PREFIX}/`)) {
        const billId = filePath.slice(FIRESTORE_BILLS_PREFIX.length + 1);
        const snap = await getDoc(doc(db, 'expense_bills', billId));
        if (!snap.exists()) throw new Error('Attached file not found in Firestore.');
        const blob = dataUrlToBlob(String(snap.data().dataUrl || ''));
        return { url: URL.createObjectURL(blob), revoke: true };
      }
      if (storage) {
        const url = await getDownloadURL(ref(storage, filePath));
        return { url, revoke: false };
      }
    }

    const blob = await getLocalBillBlob(filePath);
    if (!blob) throw new Error('File not found in local storage.');
    return { url: URL.createObjectURL(blob), revoke: true };
  },

  async downloadFile(filePath: string, fileName: string): Promise<void> {
    let blob: Blob;
    if (useFirebase() && db) {
      if (filePath.startsWith(`${FIRESTORE_BILLS_PREFIX}/`)) {
        const billId = filePath.slice(FIRESTORE_BILLS_PREFIX.length + 1);
        const snap = await getDoc(doc(db, 'expense_bills', billId));
        if (!snap.exists()) throw new Error('File not found in Firestore.');
        blob = dataUrlToBlob(String(snap.data().dataUrl || ''));
      } else if (storage) {
        blob = await getBlob(ref(storage, filePath));
      } else {
        throw new Error('Storage not configured.');
      }
    } else {
      const local = await getLocalBillBlob(filePath);
      if (!local) throw new Error('File not found.');
      blob = local;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName || 'document';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
};
