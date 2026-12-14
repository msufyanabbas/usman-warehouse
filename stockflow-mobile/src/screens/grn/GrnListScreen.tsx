import React from 'react';
import { format } from 'date-fns';
import { useGrnList } from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { GrnDocument } from '../../types';
import { DocumentCard } from '../../components/documents';
import DocumentListLayout, { StatusFilter } from '../documents/DocumentListLayout';
import { STATUS_COLORS, STATUS_LABELS } from '../documents/docMeta';

// GRN only ever holds these two — see GrnStatus on the server.
const FILTERS: StatusFilter[] = [
  { key: '', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'completed', label: 'Completed' },
];

export default function GrnListScreen({ navigation }: any) {
  const { user } = useAuth();
  const isManager = user?.role === 'admin' || user?.role === 'manager';
  const { data: grns = [], isLoading, refetch } = useGrnList();

  return (
    <DocumentListLayout<GrnDocument>
      docs={grns as GrnDocument[]}
      isLoading={isLoading}
      refetch={refetch}
      searchFields={g => [g.grnNo, g.supplierName, g.schemeNo, g.projectName]}
      statusOf={g => g.status}
      filters={FILTERS}
      searchPlaceholder="Search GRN no., supplier, scheme…"
      emptyMessage="No goods receipts found"
      emptySub={isManager ? 'Tap + to record a delivery' : 'Nothing has been received yet'}
      keyOf={g => g.id}
      canCreate={isManager}
      onCreate={() => navigation.navigate('GrnDetail', { id: 'new' })}
      renderCard={g => (
        <DocumentCard
          docNo={g.grnNo}
          title={g.supplierName || 'No supplier'}
          subtitle={[g.schemeNo, g.projectName].filter(Boolean).join(' · ') || undefined}
          date={g.dateOfReceipt || g.createdAt
            ? format(new Date(g.dateOfReceipt || g.createdAt), 'dd MMM yyyy')
            : undefined}
          itemCount={g.items?.length || 0}
          status={g.status}
          statusColors={STATUS_COLORS}
          statusLabels={STATUS_LABELS}
          onPress={() => navigation.navigate('GrnDetail', { id: g.id })}
        />
      )}
    />
  );
}
