export type Role = 'admin' | 'manager' | 'worker';
export type TransferStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type AssignmentStatus = 'active' | 'returned' | 'transferred';
export type ItemCondition = 'new' | 'good' | 'fair' | 'poor';
export type ReturnStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type ItemRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  department?: string;
  phone?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  description?: string;
  sku: string;
  schemeNo: string;
  projectName: string;
  category?: string;
  brand?: string;
  model?: string;
  serialNumber?: string;
  purchaseOrder?: string;
  receivedAt?: string;
  totalQuantity: number;
  availableQuantity: number;
  assignedQuantity: number;
  usedQuantity: number;
  condition: ItemCondition;
  location?: string;
  notes?: string;
  // Stamped by linkGrnToInventory with the last GRN that topped this row up.
  // The stock report leans on it to place a receipt on the right row when a
  // SKU appears more than once.
  grnId?: string;
  grnNo?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Assignment {
  id: string;
  assignedTo: User;
  assignedToId: string;
  assignedBy?: User;
  assignedById?: string;
  item: InventoryItem;
  itemId: string;
  quantity: number;
  status: AssignmentStatus;
  notes?: string;
  returnedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransferRequest {
  id: string;
  fromUser: User;
  fromUserId: string;
  toUser: User;
  toUserId: string;
  item: InventoryItem;
  itemId: string;
  sourceAssignmentId: string;
  quantity: number;
  status: TransferStatus;
  reason?: string;
  rejectionReason?: string;
  reviewedBy?: User;
  reviewedById?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReturnRequest {
  id: string;
  requestedBy: User;
  requestedById: string;
  item: InventoryItem;
  itemId: string;
  assignmentId: string;
  quantity: number;
  status: ReturnStatus;
  notes?: string;
  rejectionReason?: string;
  reviewedBy?: User;
  reviewedById?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ItemRequest {
  id: string;
  requestedBy: User;
  requestedById: string;
  item: InventoryItem;
  itemId: string;
  quantity: number;
  reason?: string;
  status: ItemRequestStatus;
  rejectionReason?: string;
  reviewedBy?: User;
  reviewedById?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ItemUsage {
  id: string;
  workerUser: User;
  workerUserId: string;
  item: InventoryItem;
  itemId: string;
  assignmentId: string;
  quantityUsed: number;
  taskNo: string;
  projectName: string;
  notes?: string;
  usedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryStats {
  totalItems: number;
  totalStock: number;
  totalAvailable: number;
  totalAssigned: number;
  totalUsed: number;
}

// ── Material Installation Confirmation ──────────────────────────────────────
export type MicStatus = 'draft' | 'pending_approval' | 'approved' | 'rejected';
export type MicItemStatus = 'Installed' | 'Partial' | 'Pending' | 'Damaged' | 'Delivered';

export interface MicLineItem {
  itemCode: string;
  itemDescription: string;
  unit: string;
  qtyReceived: number;
  qtyInstalled: number;
  serialNumbers: string;
  installDate: string;
  status: MicItemStatus;
  itemId?: string;
}

export interface MicDocument {
  id: string;
  micNo: string;
  linkedAsnNo?: string;
  date: string;
  siteId: string;
  projectClient: string;
  installDepartment: string;
  verifiedById: string;
  verifiedBy?: { id: string; firstName: string; lastName: string };
  installedById: string;
  installedBy?: { id: string; firstName: string; lastName: string };
  approvedById?: string;
  approvedBy?: { id: string; firstName: string; lastName: string };
  approvedAt?: string;
  rejectionReason?: string;
  purposeDescription: string;
  status: MicStatus;
  items: MicLineItem[];
  createdAt: string;
  updatedAt: string;
}

// ── GRN (Goods Receipt Note) ────────────────────────────────────────────────
export interface GrnLineItem {
  itemCode: string;
  itemDescription: string;
  unit: string;
  orderedQty: number;
  receivedQty: number;
  serialNumber: string | string[];
  productId?: string;
}

export interface GrnDocument {
  id: string;
  grnNo: string;
  supplierName?: string;
  purchaseOrderNo?: string;
  dateOfReceipt?: string;
  deliveryNoteNo?: string;
  location?: string;
  receivedById?: string;
  receivedBy?: { id: string; firstName: string; lastName: string };
  projectName?: string;
  schemeNo?: string;
  conditionOnArrival?: string;
  notes?: string;
  status: string;
  items: GrnLineItem[];
  createdAt: string;
  updatedAt: string;
}

// ── Assignment form ─────────────────────────────────────────────────────────
export interface AssignmentFormLineItem {
  itemId?: string;
  itemCode: string;
  itemDescription: string;
  unit: string;
  stockAvailable: number;
  qtyRequested: number;
  qtyApproved: number;
  qtyIssued: number;
  serialNumber?: string | string[];
}

export interface AssignmentFormDocument {
  id: string;
  assignmentNo: string;
  date?: string;
  priority?: string;
  requestedById?: string;
  requestedBy?: { id: string; firstName: string; lastName: string };
  department?: string;
  projectSite?: string;
  purposeDescription?: string;
  assignedToId?: string;
  assignedTo?: { id: string; firstName: string; lastName: string };
  notes?: string;
  status: string;
  items: AssignmentFormLineItem[];
  createdAt: string;
  updatedAt: string;
}

// ── Transfer form ───────────────────────────────────────────────────────────
export interface TransferFormLineItem {
  itemId?: string;
  itemCode: string;
  itemDescription: string;
  unit: string;
  stockQty: number;
  qtyToTransfer: number;
  serialNumber?: string | string[];
}

export interface TransferFormDocument {
  id: string;
  transferNo: string;
  fromWarehouse?: string;
  fromProjectSite?: string;
  issuedById?: string;
  issuedBy?: { id: string; firstName: string; lastName: string };
  transferDate?: string;
  toWarehouse?: string;
  toProjectSite?: string;
  receivedById?: string;
  receivedBy?: { id: string; firstName: string; lastName: string };
  reasonForTransfer?: string;
  approvedById?: string;
  approvedBy?: { id: string; firstName: string; lastName: string };
  notes?: string;
  status: string;
  items: TransferFormLineItem[];
  createdAt: string;
  updatedAt: string;
}

// ── RTN (Return document) ───────────────────────────────────────────────────
export interface RtnLineItem {
  itemId?: string;
  itemCode: string;
  itemDescription: string;
  unit: string;
  qtyReturned: number;
  serialNumbers?: string;
  condition: string;
  reason?: string;
}

export interface RtnDocument {
  id: string;
  rtnNo: string;
  date?: string;
  returnedById?: string;
  returnedBy?: { id: string; firstName: string; lastName: string };
  receivedById?: string;
  receivedBy?: { id: string; firstName: string; lastName: string };
  // Stamped by the review endpoint from the reviewer's token — distinct from
  // `receivedBy`, who is the storekeeper named on the form.
  approvedById?: string;
  approvedBy?: { id: string; firstName: string; lastName: string };
  approvedAt?: string;
  projectSite?: string;
  warehouseLocation?: string;
  notes?: string;
  rejectionReason?: string;
  status: string;
  items: RtnLineItem[];
  createdAt: string;
  updatedAt: string;
}

// ── Catalog ─────────────────────────────────────────────────────────────────
export interface Category {
  id: string;
  name: string;
  description?: string;
  parentId?: string;
  children?: Category[];
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  description?: string;
  brand?: string;
  model?: string;
  unit?: string;
  notes?: string;
  categoryId?: string;
  category?: Category;
  isActive: boolean;
  createdAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}
