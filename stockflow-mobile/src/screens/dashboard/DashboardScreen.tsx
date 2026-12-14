import React, { useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl, TouchableOpacity, Alert, Image } from 'react-native';
import { TrendingUp, Package, ClipboardList, ArrowLeftRight, CheckCircle, AlertCircle, LogOut, Menu } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DrawerActions, useNavigation } from '@react-navigation/native';
import ThemeToggle from '../../components/ThemeToggle';
import { useAuth } from '../../auth/AuthContext';
import { useTheme, spacing, radius } from '../../theme';
import {
  useAssignments, usePendingTransfers,
  usePendingReturnRequests, usePendingItemRequests, useInventory,
  usePendingMic, usePendingRtn, useGrnList, useAssignmentForms,
  useMicList, useRtnList, useTransferForms,
} from '../../hooks/useApi';
import { Card, Badge, EmptyState } from '../../components/UI';
import {
  Assignment, InventoryItem, GrnDocument, AssignmentFormDocument,
  MicDocument, RtnDocument, TransferFormDocument,
} from '../../types';

export default function DashboardScreen() {
  const { user, logout } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: logout },
    ]);
  };

  const isManager = user?.role === 'admin' || user?.role === 'manager';

  const { data: assignments = [], refetch: refetchAssign } = useAssignments();
  const { data: inventory = [], refetch: refetchInv } = useInventory();
  const { data: pendingTransfers = [] } = usePendingTransfers(isManager);
  const { data: pendingReturns = [] } = usePendingReturnRequests(isManager);
  const { data: pendingItems = [] } = usePendingItemRequests(isManager);
  const { data: pendingMic = [] } = usePendingMic(isManager);
  const { data: pendingRtn = [] } = usePendingRtn(isManager);

  // The document feeds, matching the web dashboard: figures derived from what
  // the paperwork actually records, not from the legacy /inventory/stats
  // roll-up, which cannot see documents at all.
  const { data: grnData = [], refetch: refetchGrn } = useGrnList();
  const { data: assignmentFormsData = [], refetch: refetchAsn } = useAssignmentForms();
  const { data: micData = [] } = useMicList();
  const { data: rtnData = [] } = useRtnList();
  const { data: transferFormsData = [] } = useTransferForms();

  const [refreshing, setRefreshing] = React.useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetchAssign(), refetchInv(), refetchGrn(), refetchAsn()]);
    setRefreshing(false);
  };

  const assignmentList = assignments as Assignment[];
  const inventoryList = inventory as InventoryItem[];

  const docStats = useMemo(() => {
    const completedGrns = (grnData as GrnDocument[]).filter(g => g.status === 'completed');
    const issuedForms = (assignmentFormsData as AssignmentFormDocument[]).filter(f => f.status === 'issued');
    const approvedMics = (micData as MicDocument[]).filter(m => m.status === 'approved');
    const approvedRtns = (rtnData as RtnDocument[]).filter(r => r.status === 'approved');
    const completedTrfs = (transferFormsData as TransferFormDocument[]).filter(t => t.status === 'completed');

    const totalReceived = completedGrns
      .flatMap(g => g.items || [])
      .reduce((s, l) => s + (l.receivedQty || 0), 0);

    const totalAssigned = issuedForms
      .flatMap(f => f.items || [])
      .reduce((s, l) => s + (l.qtyIssued || 0), 0);

    const totalReturned = approvedRtns
      .flatMap(r => r.items || [])
      .reduce((s, l) => s + (l.qtyReturned || 0), 0);

    const totalInstalled = approvedMics
      .flatMap(m => m.items || [])
      .reduce((s, l) => s + (l.qtyInstalled || 0), 0);

    // Apart from the three figures above rather than among them: a transfer
    // creates no stock and consumes none, so it belongs to neither side of
    // received-minus-assigned. It is the only thing that explains stock moving
    // between two holders with no hand-out and no return behind it.
    const totalTransferred = completedTrfs
      .flatMap(t => t.items || [])
      .reduce((s, l) => s + (l.qtyToTransfer || 0), 0);

    return {
      totalReceived,
      totalAssigned: Math.max(0, totalAssigned - totalReturned),
      totalAvailable: Math.max(0, totalReceived - totalAssigned + totalReturned),
      totalInstalled,
      totalTransferred,
      totalGrns: completedGrns.length,
      totalAsns: issuedForms.length,
      totalTrfs: completedTrfs.length,
    };
  }, [grnData, assignmentFormsData, micData, rtnData, transferFormsData]);

  const recentAsns = useMemo(
    () => (assignmentFormsData as AssignmentFormDocument[])
      .filter(f => f.status === 'issued')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5),
    [assignmentFormsData],
  );
  const myAssignments = isManager
    ? assignmentList.slice(0, 5)
    : assignmentList.filter(a => a.assignedToId === user?.id);

  const pendingMicCount = (pendingMic as any[]).length;
  const pendingRtnCount = (pendingRtn as any[]).length;
  const totalPending =
    (pendingTransfers as any[]).length +
    (pendingReturns as any[]).length +
    (pendingItems as any[]).length +
    pendingMicCount +
    pendingRtnCount;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const roleColor = user?.role === 'admin' ? colors.purple : user?.role === 'manager' ? colors.yellow : colors.green;
  const roleBg = user?.role === 'admin' ? colors.purpleDim : user?.role === 'manager' ? colors.yellowDim : colors.greenDim;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
    >
      {/* Top Bar — Logo + Theme + Logout */}
      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        {/* Hamburger — the drawer holds documents, reports, catalog and admin */}
        <TouchableOpacity
          style={[styles.menuBtn, { backgroundColor: colors.bg3, borderColor: colors.border }]}
          onPress={() => navigation.dispatch(DrawerActions.openDrawer())}
          hitSlop={8}
        >
          <Menu size={18} color={colors.text2} />
        </TouchableOpacity>

        {/* Logo */}
        <Image
          source={require('../../../assets/smartlife-test.png')}
          style={styles.logo}
          resizeMode="contain"
        />

        {/* Right side actions */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <ThemeToggle />
          <TouchableOpacity
            style={[styles.logoutBtn, { backgroundColor: colors.bg3, borderColor: colors.border }]}
            onPress={handleLogout}
          >
            <LogOut size={17} color={colors.text2} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Greeting */}
      <View style={styles.greetingRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.greeting, { color: colors.text2 }]}>{greeting},</Text>
          <Text style={[styles.name, { color: colors.text }]}>{user?.firstName} {user?.lastName}</Text>
        </View>
        <View style={[styles.roleChip, { backgroundColor: roleBg }]}>
          <Text style={[styles.roleText, { color: roleColor }]}>{user?.role?.toUpperCase()}</Text>
        </View>
      </View>

      {/* Pending Alert */}
      {isManager && totalPending > 0 && (
        <View style={[styles.alertCard, { backgroundColor: colors.yellowDim, borderColor: 'rgba(245,158,11,0.25)' }]}>
          <View style={styles.alertRow}>
            <AlertCircle size={16} color={colors.yellow} />
            <Text style={[styles.alertTitle, { color: colors.yellow }]}>
              {totalPending} pending approval{totalPending > 1 ? 's' : ''}
            </Text>
          </View>
          {(pendingTransfers as any[]).length > 0 && <Text style={[styles.alertItem, { color: colors.yellow }]}>• {(pendingTransfers as any[]).length} transfer request{(pendingTransfers as any[]).length > 1 ? 's' : ''}</Text>}
          {(pendingReturns as any[]).length > 0 && <Text style={[styles.alertItem, { color: colors.yellow }]}>• {(pendingReturns as any[]).length} return request{(pendingReturns as any[]).length > 1 ? 's' : ''}</Text>}
          {(pendingItems as any[]).length > 0 && <Text style={[styles.alertItem, { color: colors.yellow }]}>• {(pendingItems as any[]).length} item request{(pendingItems as any[]).length > 1 ? 's' : ''}</Text>}
          {pendingMicCount > 0 && <Text style={[styles.alertItem, { color: colors.yellow }]}>• {pendingMicCount} MIC form{pendingMicCount > 1 ? 's' : ''} pending approval</Text>}
          {pendingRtnCount > 0 && <Text style={[styles.alertItem, { color: colors.yellow }]}>• {pendingRtnCount} return document{pendingRtnCount > 1 ? 's' : ''} pending approval</Text>}
        </View>
      )}

      {/* Stats Grid — derived from the documents, the same way the web
          dashboard reads them. */}
      {isManager && (
        <>
          <Text style={[styles.sectionLabel, { color: colors.text3 }]}>OVERVIEW</Text>
          <View style={styles.statsGrid}>
            <View style={[styles.statCard, { backgroundColor: colors.bg2, borderColor: 'rgba(34,197,94,0.2)' }]}>
              <TrendingUp size={18} color={colors.green} />
              <Text style={[styles.statNum, { color: colors.green }]}>{docStats.totalReceived}</Text>
              <Text style={[styles.statLbl, { color: colors.text3 }]}>Received</Text>
              <Text style={[styles.statSub, { color: colors.text3 }]}>{docStats.totalGrns} GRN{docStats.totalGrns !== 1 ? 's' : ''}</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: colors.bg2, borderColor: 'rgba(245,158,11,0.2)' }]}>
              <ClipboardList size={18} color={colors.yellow} />
              <Text style={[styles.statNum, { color: colors.yellow }]}>{docStats.totalAssigned}</Text>
              <Text style={[styles.statLbl, { color: colors.text3 }]}>Assigned</Text>
              <Text style={[styles.statSub, { color: colors.text3 }]}>{docStats.totalAsns} form{docStats.totalAsns !== 1 ? 's' : ''}, net of returns</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: colors.bg2, borderColor: 'rgba(79,124,255,0.2)' }]}>
              <Package size={18} color={colors.accent} />
              <Text style={[styles.statNum, { color: colors.accent }]}>{docStats.totalAvailable}</Text>
              <Text style={[styles.statLbl, { color: colors.text3 }]}>Available</Text>
              <Text style={[styles.statSub, { color: colors.text3 }]}>received − still out</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: colors.bg2, borderColor: 'rgba(168,85,247,0.2)' }]}>
              <CheckCircle size={18} color={colors.purple} />
              <Text style={[styles.statNum, { color: colors.purple }]}>{docStats.totalInstalled}</Text>
              <Text style={[styles.statLbl, { color: colors.text3 }]}>Installed</Text>
              <Text style={[styles.statSub, { color: colors.text3 }]}>approved MICs</Text>
            </View>
            {/* Spans the row on its own: a transfer is not part of the
                received / assigned / available arithmetic above it, and the
                full-width tile is what says so at a glance. */}
            <View style={[styles.statCard, styles.statCardWide, { backgroundColor: colors.bg2, borderColor: 'rgba(79,124,255,0.2)' }]}>
              <ArrowLeftRight size={18} color={colors.accent} />
              <Text style={[styles.statNum, { color: colors.accent }]}>{docStats.totalTransferred}</Text>
              <Text style={[styles.statLbl, { color: colors.text3 }]}>Transferred</Text>
              <Text style={[styles.statSub, { color: colors.text3 }]}>
                {docStats.totalTrfs} completed TRF{docStats.totalTrfs !== 1 ? 's' : ''} · moved between holders, not in or out
              </Text>
            </View>
          </View>
        </>
      )}

      {/* Recently issued assignment forms */}
      {isManager && recentAsns.length > 0 && (
        <>
          <Text style={[styles.sectionLabel, { color: colors.text3 }]}>RECENT ASSIGNMENT FORMS</Text>
          <Card>
            {recentAsns.map((f, idx) => (
              <View key={f.id} style={[styles.assignRow, idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.assignItem, { color: colors.text }]}>{f.assignmentNo}</Text>
                  <Text style={[styles.assignWorker, { color: colors.text2 }]}>
                    {f.assignedTo ? `${f.assignedTo.firstName} ${f.assignedTo.lastName}` : 'Unassigned'}
                    {f.projectSite ? ` · ${f.projectSite}` : ''}
                  </Text>
                </View>
                <Badge
                  label={`${(f.items || []).reduce((s, l) => s + (l.qtyIssued || 0), 0)}×`}
                  variant="purple"
                />
              </View>
            ))}
          </Card>
        </>
      )}

      {/* Stock Overview */}
      {isManager && inventoryList.length > 0 && (
        <>
          <Text style={[styles.sectionLabel, { color: colors.text3 }]}>STOCK OVERVIEW</Text>
          <Card>
            {inventoryList.slice(0, 5).map((item, idx) => {
              const pct = item.totalQuantity > 0 ? item.availableQuantity / item.totalQuantity : 0;
              const barColor = pct === 0 ? colors.red : pct < 0.3 ? colors.yellow : colors.green;
              return (
                <View key={item.id} style={[styles.stockRow, idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
                  <View style={styles.stockRowHeader}>
                    <Text style={[styles.stockName, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
                    <Text style={[styles.stockCount, { color: colors.text2 }]}>{item.availableQuantity}/{item.totalQuantity}</Text>
                  </View>
                  <View style={[styles.progressTrack, { backgroundColor: colors.bg4 }]}>
                    <View style={[styles.progressFill, { width: `${pct * 100}%`, backgroundColor: barColor }]} />
                  </View>
                </View>
              );
            })}
          </Card>
        </>
      )}

      {/* Assignments */}
      <Text style={[styles.sectionLabel, { color: colors.text3 }]}>
        {isManager ? 'RECENT ASSIGNMENTS' : 'MY ASSIGNMENTS'}
      </Text>
      {myAssignments.length === 0 ? (
        <EmptyState message="No active assignments" />
      ) : (
        <Card>
          {myAssignments.map((a, idx) => (
            <View key={a.id} style={[styles.assignRow, idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.assignItem, { color: colors.text }]}>{a.item?.name}</Text>
                <Text style={[styles.assignWorker, { color: colors.text2 }]}>
                  {isManager ? `${a.assignedTo?.firstName} ${a.assignedTo?.lastName}` : a.item?.sku}
                </Text>
              </View>
              <Badge label={`${a.quantity}×`} variant="blue" />
            </View>
          ))}
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 32 },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 20, paddingBottom: 16, borderBottomWidth: 1,
  },
  logo: {
    width: 130,
    height: 44,
  },
  logoutBtn: {
    width: 36, height: 36, borderRadius: 10,
    borderWidth: 1, alignItems: 'center', justifyContent: 'center',
  },
  greetingRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 20,
  },
  greeting: { fontSize: 13 },
  name: { fontSize: 22, fontWeight: '800', marginTop: 2 },
  roleChip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  roleText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  alertCard: { borderRadius: radius.md, borderWidth: 1, padding: spacing.md, marginBottom: 16 },
  alertRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  alertTitle: { fontWeight: '700', fontSize: 13 },
  alertItem: { fontSize: 12, marginTop: 2, opacity: 0.85 },
  sectionLabel: {
    fontSize: 11, fontWeight: '700', letterSpacing: 0.8,
    marginBottom: 10, marginTop: 4, textTransform: 'uppercase',
  },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  statCard: { width: '47%', borderRadius: radius.md, borderWidth: 1, padding: 14, gap: 4 },
  statCardWide: { width: '100%' },
  statNum: { fontSize: 26, fontWeight: '800', lineHeight: 30 },
  statLbl: { fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.4 },
  statSub: { fontSize: 10, opacity: 0.8 },
  menuBtn: {
    width: 36, height: 36, borderRadius: 10,
    borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginRight: 10,
  },
  stockRow: { paddingVertical: 10 },
  stockRowHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  stockName: { fontSize: 13, fontWeight: '500', flex: 1 },
  stockCount: { fontSize: 12 },
  progressTrack: { height: 5, borderRadius: 99, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 99 },
  assignRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  assignItem: { fontSize: 13, fontWeight: '500' },
  assignWorker: { fontSize: 12, marginTop: 2 },
});
