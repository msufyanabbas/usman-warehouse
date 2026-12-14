import { useMemo } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useAssignmentForms, useInventory } from './useApi';

/**
 * One pickable stock line, whatever the document.
 *
 * `availableQty` deliberately means different things per source, because the
 * two are answering different questions: the warehouse balance when the list is
 * the catalogue, and how much one person is holding when the list is what was
 * issued to them. For issued stock the warehouse balance is the wrong number —
 * it has already left `availableQuantity`, so reading it would show zero on
 * everything the person holds.
 */
export interface WorkerItem {
  id: string;
  name: string;
  sku: string;
  unit: string;
  /** Warehouse balance, or the quantity issued to one person on ASN forms. */
  availableQty: number;
  /** The real inventory row id, or '' when the line was never linked to stock. */
  itemId: string;
  serialNumber?: string;
}

/** Inventory rows in the shape every document picker expects. */
const fromInventory = (rows: any[]): WorkerItem[] =>
  rows.map(item => ({
    id: item.id,
    name: item.name,
    sku: item.sku,
    unit: item.unit || item.product?.unit || 'pcs',
    availableQty: item.availableQuantity || 0,
    itemId: item.id,
    serialNumber: item.serialNumber,
  }));

/**
 * What one person is holding: everything issued to them on an assignment form
 * (ASN), summed when the same item went out on more than one form.
 *
 * The inventory row is looked up wherever one can be found, by id first and
 * then by SKU, so the saved line still carries a real `itemId` and the server
 * moves the right stock. Older ASN lines only ever carried the code; those stay
 * pickable with `itemId` empty, and callers must send it as `undefined` rather
 * than '' because the DTOs validate it with `@IsUUID()`.
 */
function heldByPerson(
  personId: string | undefined,
  stock: any[],
  assignmentForms: any[],
): WorkerItem[] {
  if (!personId) return [];

  const byId = new Map(stock.map(i => [i.id, i]));
  const bySku = new Map(stock.map(i => [String(i.sku ?? '').trim().toLowerCase(), i]));
  const held = new Map<string, WorkerItem>();

  for (const form of assignmentForms) {
    if (form.status !== 'issued' || form.assignedToId !== personId) continue;

    for (const line of form.items || []) {
      const code = String(line.itemCode ?? '').trim().toLowerCase();
      const qty = Number(line.qtyIssued) || 0;
      if (qty <= 0 || (!line.itemId && !code)) continue;

      const key = line.itemId || code;
      const already = held.get(key);
      if (already) {
        // The same item issued to them on more than one form.
        already.availableQty += qty;
        continue;
      }

      const invRow = (line.itemId ? byId.get(line.itemId) : undefined) ?? bySku.get(code);
      held.set(key, {
        id: line.itemId || invRow?.id || key,
        name: line.itemDescription || invRow?.name || line.itemCode || 'Item',
        sku: line.itemCode || invRow?.sku || '',
        unit: line.unit || invRow?.unit || invRow?.product?.unit || 'pcs',
        // What this person was issued — not the inventory row's
        // `assignedQuantity`, which totals every worker holding the item.
        availableQty: qty,
        itemId: line.itemId || invRow?.id || '',
        // The serial the warehouse recorded against this issue beats the one on
        // the inventory row, which covers the whole batch.
        serialNumber: line.serialNumber || invRow?.serialNumber || '',
      });
    }
  }

  return Array.from(held.values());
}

/**
 * What a named person may put on a document — their issued holdings.
 *
 * TRF and RTN scope their picker to whoever the form says is issuing or
 * returning, not to whoever is filling it in: a manager raising a transfer on
 * a worker's behalf must be offered that worker's stock, not the warehouse.
 * Passing no id yields an empty list, which is the honest answer before anyone
 * has been picked.
 */
export function useHeldItems(personId?: string) {
  const { data: allInventory = [] } = useInventory();
  const { data: assignmentForms = [] } = useAssignmentForms();

  return useMemo(
    () => heldByPerson(personId, allInventory as any[], assignmentForms as any[]),
    [personId, allInventory, assignmentForms],
  );
}

/**
 * What the signed-in person may put on a document.
 *
 * A manager works against the whole warehouse. A worker may only move what was
 * actually booked out to them — the same rule the web forms apply. Documents
 * that name the holder explicitly should reach for `useHeldItems` instead.
 */
export function useWorkerItems() {
  const { user } = useAuth();
  const isManager = user?.role === 'admin' || user?.role === 'manager';

  const { data: allInventory = [] } = useInventory();
  const { data: assignmentForms = [] } = useAssignmentForms();

  const allItems = useMemo(
    () => fromInventory(allInventory as any[]),
    [allInventory],
  );

  const workerItems = useMemo(() => {
    if (isManager) return allItems;
    return heldByPerson(user?.id, allInventory as any[], assignmentForms as any[]);
  }, [allInventory, allItems, assignmentForms, user, isManager]);

  return { workerItems, allItems, isManager };
}
