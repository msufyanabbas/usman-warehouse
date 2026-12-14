import { Alert } from 'react-native';

/**
 * Every document type draws its badge from this one map. The four backends do
 * not share a status enum — GRN is draft/completed, ASN is draft/approved/
 * issued, TRF is draft/approved/completed, RTN is draft/pending_approval/
 * approved/rejected — so the union of all of them lives here and each screen
 * only ever hands over statuses its own document can hold.
 */
export const STATUS_COLORS: Record<string, string> = {
  draft: '#9ca3af',
  pending_approval: '#f59e0b',
  approved: '#10b981',
  rejected: '#ef4444',
  completed: '#10b981',
  issued: '#3b82f6',
};

export const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  pending_approval: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  completed: 'Completed',
  issued: 'Issued',
};

/** The API validates dates as ISO strings, and '' is not one — send nothing instead. */
export const dateOrUndefined = (value: string) => (value?.trim() ? value.trim() : undefined);

/**
 * `@IsUUID()` rejects an empty string, so an unset dropdown has to be omitted
 * from the payload rather than sent blank.
 */
export const idOrUndefined = (value?: string) => (value?.trim() ? value.trim() : undefined);

export const today = () => new Date().toISOString().split('T')[0];

/**
 * The document endpoints collapse field-level failures into a bare
 * "Validation failed" and put the detail in `errors`, so surface that instead.
 * Same shape as the `micError` helper the MIC hooks already use.
 */
export const docError = (fallback: string) => (e: any) => {
  const { errors, message } = e?.response?.data ?? {};
  Alert.alert(
    '✗ Error',
    Array.isArray(errors) && errors.length ? errors.join(', ') : message || fallback,
  );
};

/** Confirm-then-run, the pattern every status transition in the app uses. */
export const confirm = (title: string, body: string, onConfirm: () => void, confirmLabel = 'Confirm') =>
  Alert.alert(title, body, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, onPress: onConfirm },
  ]);
