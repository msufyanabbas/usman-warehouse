import React from 'react';
import { format } from 'date-fns';
import { useAssignmentForms } from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { AssignmentFormDocument } from '../../types';
import { DocumentCard } from '../../components/documents';
import DocumentListLayout, { StatusFilter } from '../documents/DocumentListLayout';
import { STATUS_COLORS, STATUS_LABELS } from '../documents/docMeta';

// AssignmentFormStatus on the server is draft | approved | issued — there is no
// rejection path on this document.
const FILTERS: StatusFilter[] = [
  { key: '', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'approved', label: 'Approved' },
  { key: 'issued', label: 'Issued' },
];

const fullName = (u?: { firstName: string; lastName: string }) =>
  u ? `${u.firstName} ${u.lastName}` : undefined;

export default function AsnListScreen({ navigation }: any) {
  const { user } = useAuth();
  const isManager = user?.role === 'admin' || user?.role === 'manager';
  const { data: forms = [], isLoading, refetch } = useAssignmentForms();

  return (
    <DocumentListLayout<AssignmentFormDocument>
      docs={forms as AssignmentFormDocument[]}
      isLoading={isLoading}
      refetch={refetch}
      searchFields={f => [f.assignmentNo, f.projectSite, fullName(f.assignedTo), f.department]}
      statusOf={f => f.status}
      filters={FILTERS}
      searchPlaceholder="Search ASN no., project, assigned to…"
      emptyMessage="No assignment forms found"
      emptySub={isManager ? 'Tap + to assign stock' : 'Nothing has been assigned yet'}
      keyOf={f => f.id}
      canCreate={isManager}
      onCreate={() => navigation.navigate('AsnDetail', { id: 'new' })}
      renderCard={f => (
        <DocumentCard
          docNo={f.assignmentNo}
          title={fullName(f.assignedTo) || 'Unassigned'}
          subtitle={f.projectSite || undefined}
          date={f.date || f.createdAt
            ? format(new Date(f.date || f.createdAt), 'dd MMM yyyy')
            : undefined}
          itemCount={f.items?.length || 0}
          status={f.status}
          statusColors={STATUS_COLORS}
          statusLabels={STATUS_LABELS}
          onPress={() => navigation.navigate('AsnDetail', { id: f.id })}
        />
      )}
    />
  );
}
