import type { ExpenseFormInput, ExpenseRecord } from '../types/expense';

export const ALLOWED_BILL_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];

export const MAX_BILL_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateExpenseInput(input: ExpenseFormInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.expenseDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.expenseDate)) {
    errors.expenseDate = 'Please select a valid date.';
  }

  if (!input.siteName.trim()) {
    errors.siteName = 'Site Name is required. Add sites in Settings if empty.';
  }

  if (!input.categoryName.trim()) {
    errors.categoryName = 'Expense Category is required.';
  }

  if (!input.description.trim()) {
    errors.description = 'Description is required.';
  } else if (input.description.trim().length < 2) {
    errors.description = 'Description must be at least 2 characters.';
  }

  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    errors.amount = 'Amount must be greater than ₹0.';
  } else if (input.amount > 999999999) {
    errors.amount = 'Amount exceeds maximum allowed limit.';
  }

  if (!input.paidByName.trim()) {
    errors.paidByName = 'Paid By is required. Add employees in Settings if empty.';
  }

  if (!input.paidTo.trim()) {
    errors.paidTo = 'Paid To (vendor/recipient) is required.';
  }

  if (!input.paymentModeName.trim()) {
    errors.paymentModeName = 'Payment Mode is required.';
  }

  if (input.billFile) {
    if (!ALLOWED_BILL_MIME_TYPES.includes(input.billFile.type)) {
      errors.billFile = 'Only JPG, PNG, WEBP, or PDF files are supported.';
    } else if (input.billFile.size > MAX_BILL_SIZE_BYTES) {
      errors.billFile = 'Bill file size must be 10 MB or less.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Checks whether a matching expense already exists (prevents accidental duplicate entry).
 */
export function findDuplicateExpense(
  input: ExpenseFormInput,
  existingRecords: ExpenseRecord[],
  excludeId?: string,
): ExpenseRecord | undefined {
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  const targetAmount = Number(Number(input.amount).toFixed(2));

  return existingRecords.find((rec) => {
    if (excludeId && rec.id === excludeId) return false;
    return (
      rec.expenseDate === input.expenseDate &&
      norm(rec.siteName) === norm(input.siteName) &&
      norm(rec.categoryName) === norm(input.categoryName) &&
      Number(Number(rec.amount).toFixed(2)) === targetAmount &&
      norm(rec.paidByName) === norm(input.paidByName) &&
      norm(rec.paidTo) === norm(input.paidTo) &&
      norm(rec.description) === norm(input.description)
    );
  });
}
