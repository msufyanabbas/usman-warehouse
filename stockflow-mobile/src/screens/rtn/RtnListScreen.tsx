import React from 'react';
import { format } from 'date-fns';
import { useRtnList } from '../../hooks/useApi';
import { RtnDocument } from '../../types';
import { DocumentCard } from '../../components/documents';
import DocumentListLayout, { StatusFilter } from '../documents/DocumentListLayout';
import { STATUS_COLORS, STATUS_LABELS } from '../documents/docMeta';

const FILTERS: StatusFilter[] = [
  { key: '', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'pending_approval', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
];

const fullName = (u?: { firstName: string; lastName: string }) =>
  u ? `${u.firstName} ${u.lastName}` : undefined;

export default function RtnListScreen({ navigation }: any) {
  const { data: rtns = [], isLoading, refetch } = useRtnList();

  return (
    <DocumentListLayout<RtnDocument>
      docs={rtns as RtnDocument[]}
      isLoading={isLoading}
      refetch={refetch}
      searchFields={r => [r.rtnNo, r.projectSite, r.warehouseLocation, fullName(r.returnedBy)]}
      statusOf={r => r.status}
      filters={FILTERS}
      searchPlaceholder="Search RTN no., project…"
      emptyMessage="No return documents found"
      emptySub="Tap + to hand stock back"
      keyOf={r => r.id}
      // Raising a return is open to every signed-in user — the worker handing
      // the stock back is the one who fills it in.
      canCreate
      onCreate={() => navigation.navigate('RtnDetail', { id: 'new' })}
      renderCard={r => (
        <DocumentCard
          docNo={r.rtnNo}
          title={fullName(r.returnedBy) || 'Unknown'}
          subtitle={r.projectSite || undefined}
          date={r.date || r.createdAt
            ? format(new Date(r.date || r.createdAt), 'dd MMM yyyy')
            : undefined}
          itemCount={r.items?.length || 0}
          status={r.status}
          statusColors={STATUS_COLORS}
          statusLabels={STATUS_LABELS}
          onPress={() => navigation.navigate('RtnDetail', { id: r.id })}
        />
      )}
    />
  );
}
