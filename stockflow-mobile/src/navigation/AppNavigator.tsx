import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DrawerActions, useNavigation } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  LayoutDashboard, Package, ClipboardList,
  ArrowLeftRight, Activity, Users, ClipboardCheck, Menu,
} from 'lucide-react-native';
import { useAuth } from '../auth/AuthContext';
import { useTheme } from '../theme';
import {
  usePendingTransfers, usePendingReturnRequests, usePendingItemRequests,
  usePendingMic, usePendingRtn,
} from '../hooks/useApi';

import LoginScreen from '../screens/auth/LoginScreen';
import DashboardScreen from '../screens/dashboard/DashboardScreen';
import InventoryScreen from '../screens/inventory/InventoryScreen';
import InventoryDetailScreen from '../screens/inventory/InventoryDetailScreen';
import AddItemScreen from '../screens/inventory/AddItemScreen';
import EditItemScreen from '../screens/inventory/EditItemScreen';
import AddStockScreen from '../screens/inventory/AddStockScreen';
import AssignmentsScreen from '../screens/assignments/AssignmentsScreen';
import RequestsScreen from '../screens/requests/RequestsScreen';
import UsageScreen from '../screens/usage/UsageScreen';
import UsersScreen from '../screens/users/UsersScreen';
import MicListScreen from '../screens/mic/MicListScreen';
import MicDetailScreen from '../screens/mic/MicDetailScreen';
import DocumentsHubScreen from '../screens/documents/DocumentsHubScreen';
import GrnListScreen from '../screens/grn/GrnListScreen';
import GrnDetailScreen from '../screens/grn/GrnDetailScreen';
import AsnListScreen from '../screens/asn/AsnListScreen';
import AsnDetailScreen from '../screens/asn/AsnDetailScreen';
import TrfListScreen from '../screens/trf/TrfListScreen';
import TrfDetailScreen from '../screens/trf/TrfDetailScreen';
import RtnListScreen from '../screens/rtn/RtnListScreen';
import RtnDetailScreen from '../screens/rtn/RtnDetailScreen';
import RemoveStockScreen from '../screens/inventory/RemoveStockScreen';
import BulkImportScreen from '../screens/inventory/BulkImportScreen';
import StockReportScreen from '../screens/reports/StockReportScreen';
import AssignedUsedReportScreen from '../screens/reports/AssignedUsedReportScreen';
import InstallationsReportScreen from '../screens/reports/InstallationsReportScreen';
import CategoriesScreen from '../screens/catalog/CategoriesScreen';
import ProductsScreen from '../screens/catalog/ProductsScreen';
import CustomDrawer from './CustomDrawer';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();
const Drawer = createDrawerNavigator();

/** Hamburger that opens the drawer from anywhere inside it. */
function MenuButton() {
  const navigation = useNavigation();
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      onPress={() => navigation.dispatch(DrawerActions.openDrawer())}
      hitSlop={10}
      style={{ paddingRight: 14 }}
    >
      <Menu size={22} color={colors.text2} />
    </TouchableOpacity>
  );
}

function TabIcon({ Icon, focused, badgeCount }: { Icon: any; focused: boolean; badgeCount?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', width: 44, height: 44 }}>
      <Icon
        size={22}
        color={focused ? colors.accent : colors.text3}
        strokeWidth={focused ? 2.5 : 1.8}
      />
      {!!badgeCount && badgeCount > 0 && (
        <View style={[styles.badge, { borderColor: colors.bg2 }]}>
          <Text style={styles.badgeText}>{badgeCount > 9 ? '9+' : badgeCount}</Text>
        </View>
      )}
    </View>
  );
}

function InventoryStack() {
  const { colors } = useTheme();
  const opts = { headerStyle: { backgroundColor: colors.bg2 }, headerTintColor: colors.accent, headerTitleStyle: { color: colors.text, fontWeight: '700' as const }, headerShadowVisible: false, contentStyle: { backgroundColor: colors.bg }, headerBackTitleVisible: false };
  return (
    <Stack.Navigator screenOptions={opts}>
      <Stack.Screen name="InventoryList" component={InventoryScreen} options={{ title: 'Inventory', headerLeft: () => <MenuButton /> }} />
      <Stack.Screen name="InventoryDetail" component={InventoryDetailScreen} options={{ title: 'Item Details' }} />
      <Stack.Screen name="AddItem" component={AddItemScreen} options={{ title: 'Add Item' }} />
      <Stack.Screen name="EditItem" component={EditItemScreen} options={{ title: 'Edit Item' }} />
      <Stack.Screen name="AddStock" component={AddStockScreen} options={{ title: 'Add Stock' }} />
      <Stack.Screen name="RemoveStock" component={RemoveStockScreen} options={{ title: 'Remove Stock' }} />
      <Stack.Screen name="BulkImport" component={BulkImportScreen} options={{ title: 'Bulk Import' }} />
    </Stack.Navigator>
  );
}

/**
 * A stack wrapping one screen, purely so it gets a header — and with it the
 * hamburger, since the drawer is now the only way to reach half the app.
 */
function SimpleStack({ Screen, title }: { Screen: React.ComponentType<any>; title: string }) {
  const { colors } = useTheme();
  const opts = { headerStyle: { backgroundColor: colors.bg2 }, headerTintColor: colors.accent, headerTitleStyle: { color: colors.text, fontWeight: '700' as const }, headerShadowVisible: false, contentStyle: { backgroundColor: colors.bg } };
  return (
    <Stack.Navigator screenOptions={opts}>
      <Stack.Screen name="Screen" component={Screen} options={{ title, headerLeft: () => <MenuButton /> }} />
    </Stack.Navigator>
  );
}

function DashboardStack() {
  const { colors } = useTheme();
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="DashboardHome" component={DashboardScreen} />
    </Stack.Navigator>
  );
}
function MicStack() {
  const { colors } = useTheme();
  const opts = { headerStyle: { backgroundColor: colors.bg2 }, headerTintColor: colors.accent, headerTitleStyle: { color: colors.text, fontWeight: '700' as const }, headerShadowVisible: false, contentStyle: { backgroundColor: colors.bg }, headerBackTitleVisible: false };
  return (
    <Stack.Navigator screenOptions={opts}>
      <Stack.Screen name="MicList" component={MicListScreen} options={{ title: 'Material Installation', headerLeft: () => <MenuButton /> }} />
      <Stack.Screen
        name="MicDetail"
        component={MicDetailScreen}
        options={({ route }: any) => ({
          title: route.params?.id === 'new' ? 'New MIC' : 'MIC Form',
        })}
      />
    </Stack.Navigator>
  );
}

/**
 * One stack for all four document types, reached through a hub rather than four
 * more tabs — the bar is already carrying six.
 */
function DocumentsStack() {
  const { colors } = useTheme();
  const opts = { headerStyle: { backgroundColor: colors.bg2 }, headerTintColor: colors.accent, headerTitleStyle: { color: colors.text, fontWeight: '700' as const }, headerShadowVisible: false, contentStyle: { backgroundColor: colors.bg }, headerBackTitleVisible: false };
  const docTitle = (label: string) => ({ route }: any) =>
    ({ title: route.params?.id === 'new' ? `New ${label}` : label });

  return (
    <Stack.Navigator screenOptions={opts}>
      <Stack.Screen name="DocumentsHub" component={DocumentsHubScreen} options={{ title: 'Documents', headerLeft: () => <MenuButton /> }} />
      <Stack.Screen name="GrnList" component={GrnListScreen} options={{ title: 'Goods Receipt Notes' }} />
      <Stack.Screen name="GrnDetail" component={GrnDetailScreen} options={docTitle('GRN')} />
      <Stack.Screen name="AsnList" component={AsnListScreen} options={{ title: 'Assignment Forms' }} />
      <Stack.Screen name="AsnDetail" component={AsnDetailScreen} options={docTitle('Assignment Form')} />
      <Stack.Screen name="TrfList" component={TrfListScreen} options={{ title: 'Transfer Forms' }} />
      <Stack.Screen name="TrfDetail" component={TrfDetailScreen} options={docTitle('Transfer Form')} />
      <Stack.Screen name="RtnList" component={RtnListScreen} options={{ title: 'Return Documents' }} />
      <Stack.Screen name="RtnDetail" component={RtnDetailScreen} options={docTitle('Return Document')} />
    </Stack.Navigator>
  );
}

function AssignmentsStack() { return <SimpleStack Screen={AssignmentsScreen} title="Assignments" />; }
function RequestsStack() { return <SimpleStack Screen={RequestsScreen} title="Requests" />; }
function UsageStack() { return <SimpleStack Screen={UsageScreen} title="Usage Log" />; }
function UsersStack() { return <SimpleStack Screen={UsersScreen} title="Users" />; }
function ReportsStack() { return <SimpleStack Screen={StockReportScreen} title="Stock Report" />; }
function AssignedUsedStack() { return <SimpleStack Screen={AssignedUsedReportScreen} title="Assigned & Used Items" />; }
function InstallationsStack() { return <SimpleStack Screen={InstallationsReportScreen} title="Installations Report" />; }
function CategoriesStack() { return <SimpleStack Screen={CategoriesScreen} title="Categories" />; }
function ProductsStack() { return <SimpleStack Screen={ProductsScreen} title="Products" />; }

function MainTabs() {
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const isManager = user?.role === 'admin' || user?.role === 'manager';

  const { data: pendingT = [] } = usePendingTransfers(isManager);
  const { data: pendingR = [] } = usePendingReturnRequests(isManager);
  const { data: pendingI = [] } = usePendingItemRequests(isManager);
  const { data: pendingM = [] } = usePendingMic(isManager);

  const totalPending = isManager
    ? (pendingT as any[]).length + (pendingR as any[]).length + (pendingI as any[]).length
    : 0;

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: false,
          tabBarStyle: {
            backgroundColor: colors.bg2,
            borderTopColor: colors.border,
            borderTopWidth: 1,
            height: 56 + insets.bottom,
            paddingBottom: insets.bottom,
            paddingTop: 6,
            elevation: 8,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: -3 },
            shadowOpacity: 0.15,
            shadowRadius: 6,
          },
        }}
      >
        <Tab.Screen name="HomeTab" component={DashboardStack} options={{ tabBarIcon: ({ focused }) => <TabIcon Icon={LayoutDashboard} focused={focused} /> }} />
        <Tab.Screen name="InventoryTab" component={InventoryStack} options={{ tabBarIcon: ({ focused }) => <TabIcon Icon={Package} focused={focused} /> }} />
        <Tab.Screen name="AssignmentsTab" component={AssignmentsStack} options={{ tabBarIcon: ({ focused }) => <TabIcon Icon={ClipboardList} focused={focused} /> }} />
        <Tab.Screen name="RequestsTab" component={RequestsStack} options={{ tabBarIcon: ({ focused }) => <TabIcon Icon={ArrowLeftRight} focused={focused} badgeCount={totalPending} /> }} />
        {/* Workers raise their own installation confirmations, so this tab is for
            everyone; only the pending badge is a manager's concern. */}
        <Tab.Screen
          name="MicTab"
          component={MicStack}
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon
                Icon={ClipboardCheck}
                focused={focused}
                badgeCount={isManager ? (pendingM as any[]).length : 0}
              />
            ),
          }}
        />
      </Tab.Navigator>
    </>
  );
}

/**
 * Documents, reports, catalog and admin live in the drawer. The bar keeps the
 * five things a warehouse hand touches every shift; everything else was making
 * it unusable at eight icons.
 */
function MainDrawer() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const isManager = user?.role === 'admin' || user?.role === 'manager';

  return (
    <Drawer.Navigator
      drawerContent={props => <CustomDrawer {...props} />}
      screenOptions={{
        headerShown: false,
        drawerStyle: { width: 280, backgroundColor: colors.bg2 },
        drawerType: 'front',
      }}
    >
      <Drawer.Screen name="MainTabs" component={MainTabs} />
      <Drawer.Screen name="DocumentsDrawer" component={DocumentsStack} />
      <Drawer.Screen name="UsageDrawer" component={UsageStack} />
      {isManager && <Drawer.Screen name="Reports" component={ReportsStack} />}
      {/* Both reports scope themselves to the signed-in worker, so they are not
          manager-only: a worker uses them to see their own stock and installs. */}
      <Drawer.Screen name="AssignedUsedReport" component={AssignedUsedStack} />
      <Drawer.Screen name="InstallationsReport" component={InstallationsStack} />
      {isManager && <Drawer.Screen name="Categories" component={CategoriesStack} />}
      {isManager && <Drawer.Screen name="Products" component={ProductsStack} />}
      {isManager && <Drawer.Screen name="Users" component={UsersStack} />}
    </Drawer.Navigator>
  );
}

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" component={LoginScreen} />
    </Stack.Navigator>
  );
}

export default function AppNavigator() {
  const { user, isLoading } = useAuth();
  const { colors, isDark } = useTheme();

  if (isLoading) {
    return (
      <View style={[styles.splash, { backgroundColor: colors.bg }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <View style={[styles.splashIcon, { backgroundColor: colors.accent }]}>
          <Package size={32} color="#fff" />
        </View>
        <Text style={[styles.splashTitle, { color: colors.text }]}>StockFlow</Text>
        <Text style={[styles.splashSub, { color: colors.text3 }]}>Loading…</Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      {user ? <MainDrawer /> : <AuthStack />}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute', top: 2, right: 2,
    backgroundColor: '#ef4444', borderRadius: 99,
    minWidth: 16, height: 16,
    alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 3, borderWidth: 1.5,
  },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  splashIcon: {
    width: 72, height: 72, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 16,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4, shadowRadius: 16, elevation: 8,
  },
  splashTitle: { fontSize: 28, fontWeight: '800' },
  splashSub: { fontSize: 14, marginTop: 8 },
});