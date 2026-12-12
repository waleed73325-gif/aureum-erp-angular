export type EntityStatus = 'Active' | 'Inactive';

export type UserRole = 'مدير النظام' | 'محاسب مالي' | 'مسؤول مبيعات' | 'أمين مخزن';

export interface User {
  id?: string;
  username: string;
  password?: string;
  fullName: string;
  role: UserRole;
  email: string;
  phone: string;
  status: EntityStatus;
  mustChangePassword?: boolean;
}

export interface CompanySettings {
  companyName: string;
  companyTagline: string;
  taxNumber: string;
  crNumber: string;
  currency: string;
  vatRate: number;
  phone: string;
  email: string;
  address: string;
  invoicePrefix: string;
  purchasePrefix: string;
}

export interface Customer {
  id?: string;
  code: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  city: string;
  taxNumber?: string;
  balance: number;
  status: EntityStatus;
  createdAt?: string;
  notes?: string;
}

export interface Supplier {
  id?: string;
  code: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  company: string;
  category: string;
  city: string;
  balance: number;
  status: EntityStatus;
}

export interface OpeningBalancePayload {
  amount: number;
  reason: string;
  reference?: string;
}

export interface Category {
  id?: string;
  name: string;
  description: string;
}

export interface Product {
  id?: string;
  sku: string;
  name: string;
  categoryId: string;
  categoryName: string;
  unit: string;
  costPrice: number;
  sellingPrice: number;
  stock: number;
  minStock: number;
  status: EntityStatus;
}

export type StockMovementMode = 'ADD' | 'SUB' | 'SET';

export interface CreateStockMovementPayload {
  mode: StockMovementMode;
  quantity: number;
  warehouse: string;
  reason: string;
  reference?: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  type: string;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  warehouse: string;
  reason: string;
  reference?: string | null;
  username: string;
  createdAt: string;
}

export interface InvoiceItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface CreateInvoicePayload {
  invoiceNumber: string;
  customerId: string;
  date: string;
  dueDate: string;
  items: Array<{ productId: string; quantity: number }>;
  discount?: number;
  discountReason?: string;
  notes?: string;
}

export type InvoiceStatus = 'Paid' | 'Partial' | 'Pending' | 'Cancelled';

export interface Invoice {
  id?: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  date: string;
  dueDate: string;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  status: InvoiceStatus;
  notes?: string;
}

export interface PurchaseItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitCost: number;
  total: number;
}

export type PurchaseStatus = 'Received' | 'Pending' | 'Cancelled';

export interface Purchase {
  id?: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  date: string;
  items: PurchaseItem[];
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  status: PurchaseStatus;
  notes?: string;
}

export type TransactionType = 'Income' | 'Expense';
export type PaymentMethod = 'نقداً' | 'تحويل بنكي' | 'بطاقة / شبكة' | 'شيك';

export interface FinancialTransaction {
  id?: string;
  voucherNumber: string;
  type: TransactionType;
  category: string;
  amount: number;
  date: string;
  paymentMethod: PaymentMethod;
  partyName: string;
  reference?: string;
  description: string;
}

export type EmployeeStatus = 'Active' | 'OnLeave' | 'Inactive';

export interface Employee {
  id?: string;
  employeeCode: string;
  name: string;
  department: string;
  position: string;
  phone: string;
  email: string;
  salary: number;
  joinDate: string;
  status: EmployeeStatus;
}
