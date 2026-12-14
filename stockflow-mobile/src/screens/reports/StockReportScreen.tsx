import React, { useLayoutEffect, useMemo, useState } from 'react';
import {
  View, Text, FlatList, ScrollView, TextInput, TouchableOpacity, StyleSheet,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Search, Download } from 'lucide-react-native';
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import {
  useInventory, useItemUsage, useGrnList, useAssignmentForms, useRtnList,
  useTransferForms,
} from '../../hooks/useApi';
import { useTheme, spacing, radius } from '../../theme';
import { Input, EmptyState, HeaderButton } from '../../components/UI';
import { useExcelExport } from '../../hooks/useExcelExport';
import {
  InventoryItem, ItemUsage, GrnDocument, AssignmentFormDocument, RtnDocument,
  TransferFormDocument,
} from '../../types';

/**
 * The condition and reason carried by one approved RTN line, stamped with when
 * that return was approved. The stamp is what lets a row merged out of several
 * inventory rows report the latest verdict among them rather than an arbitrary
 * one — the rows themselves carry no ordering.
 */
interface RtnVerdict {
  condition: string;
  reason: string;
  at: number;
}

interface StockRow {
  itemId: string;
  name: string;
  sku: string;
  schemeNo: string;
  /** The row's own grading, lowercased so the filter never misses on casing. */
  condition: string;
  /** Condition and reason off the last approved RTN line, blank if never returned. */
  rtnCondition: string;
  rtnReason: string;
  opening: number;
  received: number;
  assigned: number;
  /**
   * What completed TRFs moved off this row inside the period. Reported beside
   * the balance, never inside it: a transfer changes who holds the stock, not
   * how much of it there is. It is what explains an Assigned figure that moved
   * between two periods with no hand-out and no return behind it.
   */
  transferred: number;
  issued: number;
  closing: number;
}

function parseDate(value: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value);
}

const matchKey = (sku?: string, schemeNo?: string) =>
  `${(sku || '').trim().toLowerCase()}|${(schemeNo || '').trim().toLowerCase()}`;

/**
 * What makes two inventory rows the same line of this report: their SKU, and
 * nothing else. A product is reported once however it was stocked — across
 * GRNs, and across schemes, whose numbers the merged row lists side by side.
 * Rows carrying no SKU at all fall back to their product name, which is the
 * only other thing that identifies them.
 */
const rowKey = (item: { sku?: string; name?: string }) =>
  (item.sku || '').trim().toLowerCase() || (item.name || '').trim().toLowerCase();

/**
 * Two different scales, deliberately kept apart. An inventory row is graded
 * new / good / fair / poor — the shelf's own view. An RTN line is graded
 * Good / Damaged / Expired / Other — the site's verdict when it came back.
 * Neither is derivable from the other, so a row can sit here as "good" and
 * still show that its last return arrived Damaged.
 */
const ITEM_CONDITIONS = ['new', 'good', 'fair', 'poor'];

const CONDITION_COLOR: Record<string, string> = {
  new: '#10b981', good: '#3b82f6', fair: '#f59e0b', poor: '#ef4444',
};
const RTN_CONDITION_COLOR: Record<string, string> = {
  Good: '#10b981', Damaged: '#ef4444', Expired: '#f59e0b', Other: '#6b7280',
};

const conditionColor = (c: string) => CONDITION_COLOR[c] ?? '#6b7280';
const rtnConditionColor = (c: string) => RTN_CONDITION_COLOR[c] ?? '#6b7280';
const titleCase = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

const QUICK_RANGES = [
  { label: 'This Month', get: () => ({ from: format(startOfMonth(new Date()), 'yyyy-MM-dd'), to: format(endOfMonth(new Date()), 'yyyy-MM-dd') }) },
  { label: 'Last Month', get: () => ({ from: format(startOfMonth(subMonths(new Date(), 1)), 'yyyy-MM-dd'), to: format(endOfMonth(subMonths(new Date(), 1)), 'yyyy-MM-dd') }) },
  { label: 'This Year', get: () => ({ from: `${new Date().getFullYear()}-01-01`, to: `${new Date().getFullYear()}-12-31` }) },
];

export default function StockReportScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const { exportToExcel, exporting } = useExcelExport();
  const { data: items = [] } = useInventory();
  const { data: usageData = [] } = useItemUsage();
  const { data: grnData = [] } = useGrnList();
  const { data: assignmentFormsData = [] } = useAssignmentForms();
  const { data: rtnData = [] } = useRtnList();
  const { data: transferFormsData = [] } = useTransferForms();

  const [dateFrom, setDateFrom] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [search, setSearch] = useState('');
  const [scheme, setScheme] = useState('');
  const [conditionFilter, setConditionFilter] = useState<string[]>([]);
  const [transferredOnly, setTransferredOnly] = useState(false);

  const list = items as InventoryItem[];
  const usage = usageData as ItemUsage[];
  const grns = grnData as GrnDocument[];
  const assignmentForms = assignmentFormsData as AssignmentFormDocument[];
  const rtns = rtnData as RtnDocument[];
  const trfs = transferFormsData as TransferFormDocument[];

  const schemeOptions = useMemo(
    () => [...new Set(list.map(i => i.schemeNo).filter(Boolean))].sort(),
    [list],
  );

  // Where a document line lands in inventory when it names a SKU but no row id.
  // GRN id + SKU first (that stamp records where the stock actually went), then
  // SKU + scheme mirroring the backend upsert, then SKU alone.
  const itemLookup = useMemo(() => {
    const byGrnAndSku = new Map<string, string>();
    const byGrn = new Map<string, string[]>();
    const bySkuAndScheme = new Map<string, string>();
    const bySku = new Map<string, string>();
    for (const item of list) {
      if (item.grnId) {
        const grnSku = `${item.grnId}|${matchKey(item.sku)}`;
        if (!byGrnAndSku.has(grnSku)) byGrnAndSku.set(grnSku, item.id);
        const forGrn = byGrn.get(item.grnId) ?? [];
        forGrn.push(item.id);
        byGrn.set(item.grnId, forGrn);
      }
      const skuScheme = matchKey(item.sku, item.schemeNo);
      if (!bySkuAndScheme.has(skuScheme)) bySkuAndScheme.set(skuScheme, item.id);
      const sku = matchKey(item.sku);
      if (!bySku.has(sku)) bySku.set(sku, item.id);
    }
    return { byGrnAndSku, byGrn, bySkuAndScheme, bySku };
  }, [list]);

  // What each row formally received via GRN, dated, so a period can be cut out
  // of it. Read off the documents rather than the row's quantity: a row
  // accumulates from several sources but remembers only the last GRN.
  const receiptsByItem = useMemo(() => {
    const { byGrnAndSku, byGrn, bySkuAndScheme, bySku } = itemLookup;
    const receipts = new Map<string, { date: Date; qty: number }[]>();
    for (const grn of grns) {
      if (grn.status !== 'completed') continue; // Drafts are not in inventory yet.
      const date = parseDate(grn.dateOfReceipt || grn.createdAt);
      const lines = (grn.items ?? []).filter(l => l.itemCode?.trim() && l.receivedQty > 0);
      const stamped = byGrn.get(grn.id) ?? [];

      for (const line of lines) {
        const itemId = byGrnAndSku.get(`${grn.id}|${matchKey(line.itemCode)}`)
          ?? (lines.length === 1 && stamped.length === 1 ? stamped[0] : undefined)
          ?? bySkuAndScheme.get(matchKey(line.itemCode, grn.schemeNo))
          ?? bySku.get(matchKey(line.itemCode));
        if (!itemId) continue;
        const forItem = receipts.get(itemId) ?? [];
        forItem.push({ date, qty: line.receivedQty });
        receipts.set(itemId, forItem);
      }
    }
    return receipts;
  }, [itemLookup, grns]);

  // Handed out on issued ASN forms, all time. The row's own assignedQuantity is
  // a live balance and under-reports what actually went out.
  const asnIssued = useMemo(() => {
    const byItemId = new Map<string, number>();
    const bySkuUnlinked = new Map<string, number>();
    for (const form of assignmentForms) {
      if (form.status !== 'issued') continue;
      for (const line of form.items ?? []) {
        const qty = line.qtyIssued ?? 0;
        if (qty <= 0) continue;
        if (line.itemId) {
          byItemId.set(line.itemId, (byItemId.get(line.itemId) ?? 0) + qty);
        } else if (line.itemCode?.trim()) {
          const sku = matchKey(line.itemCode);
          bySkuUnlinked.set(sku, (bySkuUnlinked.get(sku) ?? 0) + qty);
        }
      }
    }
    return { byItemId, bySkuUnlinked };
  }, [assignmentForms]);

  // The other half: what approved returns brought back. A draft or pending
  // return is stock the worker still holds.
  const rtnReturned = useMemo(() => {
    const byItemId = new Map<string, number>();
    const bySkuUnlinked = new Map<string, number>();
    for (const rtn of rtns) {
      if (rtn.status !== 'approved') continue;
      for (const line of rtn.items ?? []) {
        const qty = line.qtyReturned ?? 0;
        if (qty <= 0) continue;
        if (line.itemId) {
          byItemId.set(line.itemId, (byItemId.get(line.itemId) ?? 0) + qty);
        } else if (line.itemCode?.trim()) {
          const sku = matchKey(line.itemCode);
          bySkuUnlinked.set(sku, (bySkuUnlinked.get(sku) ?? 0) + qty);
        }
      }
    }
    return { byItemId, bySkuUnlinked };
  }, [rtns]);

  // What the *last* approved return said about each row — the condition it came
  // back in and why. Separate from the quantity map above because a row can be
  // returned against more than once and the useful reading is the most recent
  // verdict: approved returns are walked oldest first, each write overwriting
  // the one before it.
  const rtnDetail = useMemo(() => {
    const byItemId = new Map<string, RtnVerdict>();
    const bySkuUnlinked = new Map<string, RtnVerdict>();
    const approvedOldestFirst = rtns
      .filter(r => r.status === 'approved')
      .sort((a, b) =>
        new Date(a.approvedAt || a.createdAt || 0).getTime()
        - new Date(b.approvedAt || b.createdAt || 0).getTime());

    for (const rtn of approvedOldestFirst) {
      const at = new Date(rtn.approvedAt || rtn.createdAt || 0).getTime();
      for (const line of rtn.items ?? []) {
        const detail = { condition: line.condition || '', reason: line.reason || '', at };
        // A line stating neither would blank out an earlier line that did.
        if (!detail.condition && !detail.reason) continue;
        if (line.itemId) {
          byItemId.set(line.itemId, detail);
        } else if (line.itemCode?.trim()) {
          bySkuUnlinked.set(matchKey(line.itemCode), detail);
        }
      }
    }
    return { byItemId, bySkuUnlinked };
  }, [rtns]);

  // What completed transfer forms moved off each row, dated so a period can be
  // cut out of it. A transfer is the one movement that leaves the totals alone —
  // the backend takes the quantity off one holder and hands it to another — so
  // the row itself keeps no trace of it and the documents are the only record
  // that the stock moved at all. Keyed the two ways every map here is keyed: by
  // row id, with a SKU fallback for lines that never named one.
  const trfTransferred = useMemo(() => {
    const byItemId = new Map<string, { date: Date | null; qty: number }[]>();
    const bySkuUnlinked = new Map<string, { date: Date | null; qty: number }[]>();
    for (const trf of trfs) {
      if (trf.status !== 'completed') continue; // Nothing has moved until then.
      const stamp = trf.transferDate || trf.updatedAt || trf.createdAt;
      const date = stamp ? parseDate(stamp) : null;
      for (const line of trf.items ?? []) {
        const qty = line.qtyToTransfer ?? 0;
        if (qty <= 0) continue;
        if (line.itemId) {
          byItemId.set(line.itemId, [...(byItemId.get(line.itemId) ?? []), { date, qty }]);
        } else if (line.itemCode?.trim()) {
          const sku = matchKey(line.itemCode);
          bySkuUnlinked.set(sku, [...(bySkuUnlinked.get(sku) ?? []), { date, qty }]);
        }
      }
    }
    return { byItemId, bySkuUnlinked };
  }, [trfs]);

  const usageByItem = useMemo(() => {
    const byItem = new Map<string, { date: Date; qty: number }[]>();
    for (const record of usage) {
      if (!record.itemId) continue;
      const forItem = byItem.get(record.itemId) ?? [];
      forItem.push({ date: new Date(record.usedAt || record.createdAt), qty: record.quantityUsed || 0 });
      byItem.set(record.itemId, forItem);
    }
    return byItem;
  }, [usage]);

  // One row per SKU, not one per inventory row. A product received on two GRNs
  // sits on two inventory rows — a receipt only upserts onto an existing SKU
  // within a scheme — and reporting each of them separately listed the same
  // product twice, each line holding a slice of its stock. Rows are grouped by
  // SKU alone, across schemes as well as GRNs; the scheme numbers merged into a
  // row are listed on it, and the scheme filter, which runs before the
  // grouping, is what narrows the figures back down to one scheme.
  //
  // Which makes the lookups below group-wide. The quantity maps are keyed by
  // inventory row id, so a group's figure is the sum across its rows; the SKU
  // fallbacks, which exist for document lines that never named a row, are added
  // once for the whole group rather than once per row it merged — that, not the
  // summing, is where a merge could double-count. They no longer need guarding
  // against a SKU sitting on several rows, since a SKU now resolves to exactly
  // one row: an unlinked line naming it has one place to land.
  const reportRows = useMemo((): StockRow[] => {
    const from = dateFrom ? new Date(dateFrom + 'T00:00:00') : new Date('2000-01-01T00:00:00');
    const to = dateTo ? new Date(dateTo + 'T23:59:59') : new Date();

    // The verdict the last approved return left on this row, resolved the way
    // its quantity was: by row id, falling back to the SKU for returns that
    // never named a row. Where several merged rows carry a verdict, the latest
    // wins.
    const returnVerdict = (items: InventoryItem[]): RtnVerdict | undefined => {
      const linked = items
        .map(item => rtnDetail.byItemId.get(item.id))
        .filter((detail): detail is RtnVerdict => !!detail)
        .sort((a, b) => b.at - a.at);
      if (linked.length) return linked[0];
      return rtnDetail.bySkuUnlinked.get(matchKey(items[0].sku));
    };

    // Both key paths are added rather than fallen through, as on the return
    // side: a linked and an unlinked line are different lines on different
    // forms. The unlinked lines are added once for the group rather than once
    // per row it merged — they name a SKU, and that SKU resolves to this row
    // alone. An undated form counts in every period rather than vanishing from
    // all of them.
    const transferredInPeriod = (items: InventoryItem[]) => {
      const moves = [
        ...items.flatMap(item => trfTransferred.byItemId.get(item.id) ?? []),
        ...(trfTransferred.bySkuUnlinked.get(matchKey(items[0].sku)) ?? []),
      ];
      return moves
        .filter(m => !m.date || (m.date >= from && m.date <= to))
        .reduce((sum, m) => sum + m.qty, 0);
    };

    // The rows this report has anything to say about, narrowed by every filter
    // that reads a property of the stock itself. Filtering before the grouping
    // keeps a merged row honest: it is built only out of rows the filters kept,
    // so the grade it reports is one the condition filter actually asked for.
    const visible = list.filter(item => {
      // Every figure below is built from GRN receipts, so a row no GRN landed
      // on has nothing to report.
      if (!receiptsByItem.has(item.id)) return false;
      const q = search.toLowerCase();
      const matchSearch = !q
        || item.name.toLowerCase().includes(q)
        || item.sku.toLowerCase().includes(q)
        || item.schemeNo?.toLowerCase().includes(q);
      const matchScheme = !scheme || item.schemeNo === scheme;
      const matchCondition = !conditionFilter.length
        || conditionFilter.includes((item.condition || '').toLowerCase());
      return matchSearch && matchScheme && matchCondition;
    });

    const groups = new Map<string, InventoryItem[]>();
    for (const item of visible) {
      const key = rowKey(item);
      const group = groups.get(key) ?? [];
      group.push(item);
      groups.set(key, group);
    }

    /** Text each merged row carries a piece of: kept whole, listed once each. */
    const joinDistinct = (values: string[]) =>
      [...new Set(values.map(v => v.trim()).filter(Boolean))].join(', ');

    return [...groups.values()]
      .map((items): StockRow => {
        // Everything not derived from a document reads off the first row of the
        // group: what it supplies is either shared by the whole group by
        // construction (SKU) or names the same product either way. The fields
        // the rows can genuinely differ on — scheme, grade — are merged below.
        const primary = items[0];
        const sku = matchKey(primary.sku);
        const verdict = returnVerdict(items);
        const transferred = transferredInPeriod(items);
        const receipts = items.flatMap(item => receiptsByItem.get(item.id) ?? []);

        const opening = receipts
          .filter(r => r.date < from)
          .reduce((s, r) => s + r.qty, 0);

        const received = receipts
          .filter(r => r.date >= from && r.date <= to)
          .reduce((s, r) => s + r.qty, 0);

        const linkedIssued = items.reduce((s, item) => s + (asnIssued.byItemId.get(item.id) ?? 0), 0);
        const issuedOnAsn = linkedIssued || (asnIssued.bySkuUnlinked.get(sku) ?? 0);
        const returnedOnRtn = items.reduce((s, item) => s + (rtnReturned.byItemId.get(item.id) ?? 0), 0)
          + (rtnReturned.bySkuUnlinked.get(sku) ?? 0);
        const assigned = Math.max(0, issuedOnAsn - returnedOnRtn);

        // Reported but not subtracted: consuming stock requires holding it
        // first, so it already left the warehouse under `assigned`.
        const issuedInPeriod = items
          .flatMap(item => usageByItem.get(item.id) ?? [])
          .filter(u => u.date >= from && u.date <= to)
          .reduce((s, u) => s + u.qty, 0);

        // Floored at zero: only a formal RTN is netted off above, so a hand-back
        // recorded the older way can drive this negative.
        const closing = Math.max(0, opening + received - assigned);

        // The worst grade in the group. Merging puts the better-graded stock
        // behind the same line, and a row reading Good while some of what it
        // counts is Poor is the reading that misleads.
        const condition = items
          .map(item => (item.condition || '').toLowerCase())
          .reduce((worst, c) => (ITEM_CONDITIONS.indexOf(c) > ITEM_CONDITIONS.indexOf(worst) ? c : worst), '');

        return {
          itemId: primary.id,
          name: primary.name,
          sku: primary.sku,
          schemeNo: joinDistinct(items.map(item => item.schemeNo || '')),
          condition,
          rtnCondition: verdict?.condition || '',
          rtnReason: verdict?.reason || '',
          opening,
          received,
          assigned,
          // Deliberately absent from `closing`: netting a transfer into the
          // balance would report the same units leaving twice.
          transferred,
          issued: issuedInPeriod,
          closing,
        };
      })
      // "Only what moved" — applied to the merged row, since the movement is a
      // figure the whole group shares. A row no completed TRF touched this
      // period drops out.
      .filter(row => !transferredOnly || row.transferred > 0);
  }, [list, usageByItem, receiptsByItem, asnIssued, rtnReturned, rtnDetail, trfTransferred, dateFrom, dateTo, search, scheme, conditionFilter, transferredOnly]);

  const totals = useMemo(() => ({
    opening: reportRows.reduce((s, r) => s + r.opening, 0),
    received: reportRows.reduce((s, r) => s + r.received, 0),
    assigned: reportRows.reduce((s, r) => s + r.assigned, 0),
    transferred: reportRows.reduce((s, r) => s + r.transferred, 0),
    issued: reportRows.reduce((s, r) => s + r.issued, 0),
    closing: reportRows.reduce((s, r) => s + r.closing, 0),
  }), [reportRows]);

  const SUMMARY = [
    { label: 'Opening', value: totals.opening, color: colors.text },
    { label: 'Received', value: totals.received, color: colors.green },
    { label: 'Assigned', value: totals.assigned, color: colors.purple },
    { label: 'Transferred', value: totals.transferred, color: colors.accent },
    { label: 'Issued', value: totals.issued, color: colors.yellow },
    { label: 'Closing', value: totals.closing, color: colors.accent },
  ];

  const StatPill = ({ label, value, color }: { label: string; value: number; color: string }) => (
    <View style={styles.pill}>
      <Text style={[styles.pillLabel, { color: colors.text3 }]}>{label}</Text>
      <Text style={[styles.pillValue, { color }]}>{value}</Text>
    </View>
  );

  const handleExport = () => exportToExcel(
    reportRows.map(row => ({
      'Product': row.name,
      'SKU': row.sku,
      'Scheme': row.schemeNo || '',
      'Condition': titleCase(row.condition),
      'Returned As': row.rtnCondition,
      'Return Reason': row.rtnReason,
      'Opening': row.opening,
      'Received': row.received,
      'Assigned': row.assigned,
      'Transferred': row.transferred,
      'Issued': row.issued,
      'Closing': row.closing,
    })),
    `stock-report-${dateFrom}-to-${dateTo}.xlsx`,
    'Stock Report',
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <HeaderButton
          Icon={Download}
          onPress={handleExport}
          disabled={exporting || reportRows.length === 0}
          accessibilityLabel="Export stock report to Excel"
        />
      ),
    });
  }, [navigation, reportRows, exporting, dateFrom, dateTo]);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <FlatList
        data={reportRows}
        keyExtractor={r => r.itemId}
        contentContainerStyle={{ padding: spacing.md, paddingBottom: 32 }}
        ListEmptyComponent={
          <EmptyState
            message="Nothing to report"
            sub="Only stock received on a completed GRN appears here."
          />
        }
        ListHeaderComponent={
          <View>
            {/* Quick ranges */}
            <View style={styles.chipRow}>
              {QUICK_RANGES.map(r => {
                const { from, to } = r.get();
                const active = dateFrom === from && dateTo === to;
                return (
                  <TouchableOpacity
                    key={r.label}
                    style={[styles.chip, {
                      backgroundColor: active ? colors.accent : colors.bg2,
                      borderColor: active ? colors.accent : colors.border,
                    }]}
                    onPress={() => { setDateFrom(from); setDateTo(to); }}
                  >
                    <Text style={[styles.chipText, { color: active ? '#fff' : colors.text2 }]}>
                      {r.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Explicit range */}
            <View style={styles.dateRow}>
              <View style={{ flex: 1 }}>
                <Input label="From" value={dateFrom} onChangeText={setDateFrom} placeholder="YYYY-MM-DD" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="To" value={dateTo} onChangeText={setDateTo} placeholder="YYYY-MM-DD" />
              </View>
            </View>

            {/* Summary */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {SUMMARY.map(s => (
                  <View
                    key={s.label}
                    style={[styles.summaryCard, { backgroundColor: colors.bg2, borderColor: colors.border }]}
                  >
                    <Text style={[styles.summaryValue, { color: s.color }]}>{s.value}</Text>
                    <Text style={[styles.summaryLabel, { color: colors.text3 }]}>{s.label}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>

            {/* Search */}
            <View style={[styles.searchBar, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
              <Search size={16} color={colors.text3} />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                placeholder="Search product, SKU, scheme…"
                placeholderTextColor={colors.text3}
                value={search}
                onChangeText={setSearch}
              />
            </View>

            {/* Scheme filter */}
            {schemeOptions.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {['', ...schemeOptions].map(s => {
                    const active = scheme === s;
                    return (
                      <TouchableOpacity
                        key={s || 'all'}
                        style={[styles.chip, {
                          backgroundColor: active ? colors.accent : colors.bg2,
                          borderColor: active ? colors.accent : colors.border,
                        }]}
                        onPress={() => setScheme(active ? '' : s)}
                      >
                        <Text style={[styles.chipText, { color: active ? '#fff' : colors.text2 }]}>
                          {s || 'All schemes'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            )}

            {/* Condition filter. Multi-select, unlike scheme: "show me fair and
                poor stock" is the question worth asking of a grading. */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={[styles.filterLabel, { color: colors.text3 }]}>Condition</Text>
                {ITEM_CONDITIONS.map(cond => {
                  const active = conditionFilter.includes(cond);
                  const color = conditionColor(cond);
                  return (
                    <TouchableOpacity
                      key={cond}
                      style={[styles.chip, {
                        backgroundColor: active ? color : colors.bg2,
                        borderColor: active ? color : colors.border,
                      }]}
                      onPress={() => setConditionFilter(prev => (
                        prev.includes(cond) ? prev.filter(c => c !== cond) : [...prev, cond]
                      ))}
                    >
                      <Text style={[styles.chipText, { color: active ? '#fff' : color }]}>
                        {titleCase(cond)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            {/* One thing worth asking of a transfer here: did this row move at
                all this period. A chip rather than a switch, so it sits in the
                same row of controls as everything else. */}
            <TouchableOpacity
              style={[styles.chip, {
                alignSelf: 'flex-start', marginBottom: 12,
                backgroundColor: transferredOnly ? colors.accent : colors.bg2,
                borderColor: transferredOnly ? colors.accent : colors.border,
              }]}
              onPress={() => setTransferredOnly(v => !v)}
            >
              <Text style={[styles.chipText, { color: transferredOnly ? '#fff' : colors.text2 }]}>
                ↔ Transferred only
              </Text>
            </TouchableOpacity>

            <Text style={[styles.count, { color: colors.text3 }]}>
              {reportRows.length} item{reportRows.length !== 1 ? 's' : ''}
            </Text>
          </View>
        }
        renderItem={({ item: row }) => (
          <View style={[styles.row, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
            <View style={{ marginBottom: 10 }}>
              <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={1}>{row.name}</Text>
              <Text style={[styles.rowSku, { color: colors.text3 }]}>
                {row.sku}{row.schemeNo ? ` · ${row.schemeNo}` : ''}
              </Text>
              {(!!row.condition || !!row.rtnCondition || !!row.rtnReason || row.transferred > 0) && (
                <View style={styles.badgeRow}>
                  {!!row.condition && (
                    <View style={[styles.badge, { backgroundColor: `${conditionColor(row.condition)}22` }]}>
                      <Text style={[styles.badgeText, { color: conditionColor(row.condition) }]}>
                        {titleCase(row.condition)}
                      </Text>
                    </View>
                  )}
                  {!!row.rtnCondition && (
                    <View style={[styles.badge, { backgroundColor: `${rtnConditionColor(row.rtnCondition)}22` }]}>
                      <Text style={[styles.badgeText, { color: rtnConditionColor(row.rtnCondition) }]}>
                        ↩ {row.rtnCondition}
                      </Text>
                    </View>
                  )}
                  {row.transferred > 0 && (
                    <View style={[styles.badge, { backgroundColor: colors.accentDim }]}>
                      <Text style={[styles.badgeText, { color: colors.accent }]}>
                        ↔ {row.transferred} transferred
                      </Text>
                    </View>
                  )}
                  {!!row.rtnReason && (
                    <Text style={[styles.badgeNote, { color: colors.text3 }]} numberOfLines={1}>
                      {row.rtnReason}
                    </Text>
                  )}
                </View>
              )}
            </View>
            <View style={[styles.pillRow, { borderTopColor: colors.border }]}>
              <StatPill label="Open" value={row.opening} color={colors.text} />
              <StatPill label="Rcvd" value={row.received} color={colors.green} />
              <StatPill label="Assgn" value={row.assigned} color={colors.purple} />
              <StatPill label="Used" value={row.issued} color={colors.yellow} />
              <StatPill
                label="Close"
                value={row.closing}
                color={row.closing === 0 ? colors.red : colors.accent}
              />
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  chipRow: { flexDirection: 'row', gap: 8, marginBottom: 12, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '500' },
  dateRow: { flexDirection: 'row', gap: 10 },
  summaryCard: {
    minWidth: 92, borderRadius: radius.md, borderWidth: 1,
    padding: 12, alignItems: 'center',
  },
  summaryValue: { fontSize: 22, fontWeight: '800' },
  summaryLabel: { fontSize: 10, marginTop: 3, textTransform: 'uppercase', letterSpacing: 0.4 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    padding: 10, borderRadius: radius.md, borderWidth: 1, marginBottom: 12,
  },
  searchInput: { flex: 1, fontSize: 14 },
  count: { fontSize: 11, marginBottom: 8 },
  row: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md, marginBottom: 10 },
  rowName: { fontSize: 14, fontWeight: '700' },
  rowSku: { fontSize: 11, marginTop: 2 },
  filterLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  badgeText: { fontSize: 10, fontWeight: '700' },
  badgeNote: { fontSize: 10 },
  pillRow: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, paddingTop: 10 },
  pill: { alignItems: 'center', flex: 1 },
  pillLabel: { fontSize: 9, textTransform: 'uppercase', letterSpacing: 0.4 },
  pillValue: { fontSize: 16, fontWeight: '800', marginTop: 2 },
});
