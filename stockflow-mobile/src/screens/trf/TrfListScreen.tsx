import React from 'react';
import { format } from 'date-fns';
import { useTransferForms } from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { TransferFormDocument } from '../../types';
import { DocumentCard } from '../../components/documents';
import DocumentListLayout, { StatusFilter } from '../documents/DocumentListLayout';
import { STATUS_COLORS, STATUS_LABELS } from '../documents/docMeta';

// TransferFormStatus on the server is draft | approved | completed.
const FILTERS: StatusFilter[] = [
  { key: '', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'approved', label: 'Approved' },
  { key: 'completed', label: 'Completed' },
];

export default function TrfListScreen({ navigation }: any) {
  const { user } = useAuth();
  const isManager = user?.role === 'admin' || user?.role === 'manager';
  const { data: forms = [], isLoading, refetch } = useTransferForms();

  const route = (t: TransferFormDocument) => {
    const from = t.fromProjectSite || t.fromWarehouse || '—';
    const to = t.toProjectSite || t.toWarehouse || '—';
    return `${from} → ${to}`;
  };

  return (
    <DocumentListLayout<TransferFormDocument>
      docs={forms as TransferFormDocument[]}
      isLoading={isLoading}
      refetch={refetch}
      searchFields={t => [
        t.transferNo, t.fromWarehouse, t.fromProjectSite, t.toWarehouse, t.toProjectSite,
      ]}
      statusOf={t => t.status}
      filters={FILTERS}
      searchPlaceholder="Search TRF no., from / to site…"
      emptyMessage="No transfer forms found"
      emptySub={isManager ? 'Tap + to move stock between sites' : 'Nothing has been transferred yet'}
      keyOf={t => t.id}
      canCreate={isManager}
      onCreate={() => navigation.navigate('TrfDetail', { id: 'new' })}
      renderCard={t => (
        <DocumentCard
          docNo={t.transferNo}
          title={route(t)}
          subtitle={t.reasonForTransfer || undefined}
          date={t.transferDate || t.createdAt
            ? format(new Date(t.transferDate || t.createdAt), 'dd MMM yyyy')
            : undefined}
          itemCount={t.items?.length || 0}
          status={t.status}
          statusColors={STATUS_COLORS}
          statusLabels={STATUS_LABELS}
          onPress={() => navigation.navigate('TrfDetail', { id: t.id })}
        />
      )}
    />
  );
}
