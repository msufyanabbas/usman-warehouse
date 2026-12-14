import React from 'react';
import { View, Text, Image, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import { DrawerContentComponentProps } from '@react-navigation/drawer';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  LayoutDashboard, FileText, BarChart3, Activity, Users,
  Tag, FolderOpen, LogOut, ClipboardList, Wrench,
} from 'lucide-react-native';
import { useAuth } from '../auth/AuthContext';
import { useTheme, spacing, radius } from '../theme';
import { usePendingRtn } from '../hooks/useApi';
import ThemeToggle from '../components/ThemeToggle';

interface DrawerItem {
  route: string;
  label: string;
  Icon: any;
  managerOnly?: boolean;
  badge?: number;
}

interface Section {
  label: string;
  items: DrawerItem[];
}

export default function CustomDrawer(props: DrawerContentComponentProps) {
  const { navigation, state } = props;
  const { colors } = useTheme();
  const { user, logout } = useAuth();
  const insets = useSafeAreaInsets();
  const isManager = user?.role === 'admin' || user?.role === 'manager';
  const { data: pendingRtn = [] } = usePendingRtn(isManager);

  const activeRoute = state.routeNames[state.index];

  const sections: Section[] = [
    {
      label: 'Daily',
      items: [{ route: 'MainTabs', label: 'Dashboard', Icon: LayoutDashboard }],
    },
    {
      label: 'Documents',
      items: [
        {
          route: 'DocumentsDrawer',
          label: 'Documents',
          Icon: FileText,
          badge: isManager ? (pendingRtn as any[]).length : 0,
        },
      ],
    },
    {
      label: 'Catalog',
      items: [
        { route: 'Categories', label: 'Categories', Icon: Tag, managerOnly: true },
        { route: 'Products', label: 'Products', Icon: FolderOpen, managerOnly: true },
      ],
    },
    {
      label: 'Reports',
      items: [
        { route: 'Reports', label: 'Stock Report', Icon: BarChart3, managerOnly: true },
        { route: 'AssignedUsedReport', label: 'Assigned & Used', Icon: ClipboardList },
        { route: 'InstallationsReport', label: 'Installations', Icon: Wrench },
      ],
    },
    {
      label: 'Management',
      items: [
        { route: 'UsageDrawer', label: 'Usage Log', Icon: Activity },
        { route: 'Users', label: 'Users', Icon: Users, managerOnly: true },
      ],
    },
  ];

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: logout },
    ]);
  };

  const roleColor = user?.role === 'admin' ? colors.purple
    : user?.role === 'manager' ? colors.yellow : colors.green;
  const roleBg = user?.role === 'admin' ? colors.purpleDim
    : user?.role === 'manager' ? colors.yellowDim : colors.greenDim;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg2, paddingTop: insets.top }]}>
      {/* Header — logo + who is signed in */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Image
          source={require('../../assets/smartlife-test.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={[styles.appName, { color: colors.text }]}>StockFlow</Text>
        <View style={styles.userRow}>
          <Text style={[styles.userName, { color: colors.text2 }]} numberOfLines={1}>
            {user?.firstName} {user?.lastName}
          </Text>
          <View style={[styles.roleChip, { backgroundColor: roleBg }]}>
            <Text style={[styles.roleText, { color: roleColor }]}>
              {user?.role?.toUpperCase()}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 12 }}>
        {sections.map(section => {
          const visible = section.items.filter(i => !i.managerOnly || isManager);
          if (!visible.length) return null;
          return (
            <View key={section.label}>
              <Text style={[styles.sectionLabel, { color: colors.text3 }]}>
                {section.label.toUpperCase()}
              </Text>
              {visible.map(item => {
                const active = activeRoute === item.route;
                return (
                  <TouchableOpacity
                    key={item.route}
                    style={[
                      styles.item,
                      active && { backgroundColor: colors.accentDim },
                    ]}
                    onPress={() => navigation.navigate(item.route)}
                  >
                    <item.Icon size={17} color={active ? colors.accent : colors.text2} />
                    <Text
                      style={[
                        styles.itemLabel,
                        { color: active ? colors.accent : colors.text2 },
                        active && { fontWeight: '700' },
                      ]}
                    >
                      {item.label}
                    </Text>
                    {!!item.badge && item.badge > 0 && (
                      <View style={[styles.badge, { backgroundColor: colors.yellow }]}>
                        <Text style={styles.badgeText}>{item.badge}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          );
        })}
      </ScrollView>

      {/* Footer — theme + sign out */}
      <View style={[styles.footer, { borderTopColor: colors.border, paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.footerRow}>
          <Text style={[styles.footerLabel, { color: colors.text2 }]}>Theme</Text>
          <ThemeToggle />
        </View>
        <TouchableOpacity
          style={[styles.logoutBtn, { backgroundColor: colors.redDim, borderColor: 'rgba(239,68,68,0.2)' }]}
          onPress={handleLogout}
        >
          <LogOut size={16} color={colors.red} />
          <Text style={[styles.logoutText, { color: colors.red }]}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { padding: spacing.lg, paddingTop: 12, borderBottomWidth: 1 },
  logo: { width: 130, height: 40, marginBottom: 6 },
  appName: { fontSize: 18, fontWeight: '800' },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  userName: { fontSize: 12, flex: 1 },
  roleChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  roleText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  sectionLabel: {
    fontSize: 10, fontWeight: '700', letterSpacing: 0.8,
    paddingHorizontal: spacing.lg, marginTop: 14, marginBottom: 6,
  },
  item: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: spacing.lg, paddingVertical: 11,
    marginHorizontal: 8, borderRadius: radius.md,
  },
  itemLabel: { fontSize: 14, fontWeight: '500', flex: 1 },
  badge: {
    minWidth: 18, height: 18, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5,
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  footer: { borderTopWidth: 1, padding: spacing.md },
  footerRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 10, paddingHorizontal: 4,
  },
  footerLabel: { fontSize: 13, fontWeight: '500' },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    padding: 12, borderRadius: radius.md, borderWidth: 1,
  },
  logoutText: { fontSize: 14, fontWeight: '600' },
});
