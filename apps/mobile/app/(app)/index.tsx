import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useSocket } from '../../src/context/SocketContext';
import { MobileApi } from '../../src/lib/api';
import { TableStatus, KotStatus, SystemRoles } from '@rms/constants';

interface MobileTable {
  id: string;
  number: string;
  capacity: number;
  status: TableStatus;
  floor: string;
}

interface WaiterOrderTicket {
  id: string;
  ticketNumber: string;
  tableNumber: string;
  station: string;
  elapsedMinutes: number;
  status: KotStatus;
  items: { name: string; quantity: number }[];
}

const fallbackTables: MobileTable[] = [
  { id: '1', number: 'T-01', capacity: 2, status: TableStatus.FREE, floor: 'Main Floor' },
  { id: '2', number: 'T-02', capacity: 4, status: TableStatus.OCCUPIED, floor: 'Main Floor' },
  { id: '3', number: 'T-03', capacity: 4, status: TableStatus.BILL_REQUESTED, floor: 'Main Floor' },
  { id: '4', number: 'T-04', capacity: 6, status: TableStatus.FREE, floor: 'Main Floor' },
  { id: '5', number: 'T-05', capacity: 2, status: TableStatus.FREE, floor: 'Terrace' },
  { id: '6', number: 'T-06', capacity: 4, status: TableStatus.OCCUPIED, floor: 'Terrace' },
  { id: '7', number: 'T-07', capacity: 8, status: TableStatus.FREE, floor: 'Patio' },
  { id: '8', number: 'T-08', capacity: 4, status: TableStatus.FREE, floor: 'Patio' },
];

const fallbackTickets: WaiterOrderTicket[] = [
  {
    id: 'w-1',
    ticketNumber: 'KOT-MUM-8391',
    tableNumber: 'T-02',
    station: 'Burger / Grill',
    elapsedMinutes: 5,
    status: KotStatus.PREPARING,
    items: [
      { name: 'Truffle Burger', quantity: 2 },
      { name: 'Belgian Crispy Fries', quantity: 1 },
    ],
  },
  {
    id: 'w-2',
    ticketNumber: 'KOT-MUM-8392',
    tableNumber: 'T-02',
    station: 'Beverage',
    elapsedMinutes: 2,
    status: KotStatus.READY,
    items: [{ name: 'Fresh Mint Mojito', quantity: 2 }],
  },
  {
    id: 'w-3',
    ticketNumber: 'KOT-MUM-8388',
    tableNumber: 'T-06',
    station: 'Pasta / Hot',
    elapsedMinutes: 14,
    status: KotStatus.PREPARING,
    items: [{ name: 'Pasta Bolognese', quantity: 2 }],
  },
];

export default function MobileHomeScreen() {
  const { user, scope, activeBranch, logout } = useAuth();
  const { isConnected, isConnecting, unreadCount } = useSocket();
  const router = useRouter();

  // Role Differentiation
  const isOwner =
    scope?.role === SystemRoles.OWNER ||
    scope?.role === SystemRoles.PLATFORM_ADMIN ||
    scope?.role === SystemRoles.BRANCH_MANAGER;
  const isWaiter = !isOwner;

  // View State
  const [ownerTab, setOwnerTab] = useState<'overview' | 'floor' | 'kds' | 'staff'>('overview');
  const [waiterTab, setWaiterTab] = useState<'tables' | 'kds'>('tables');
  const [selectedFloor, setSelectedFloor] = useState<string>('all');
  const [tables, setTables] = useState<MobileTable[]>(fallbackTables);
  const [tickets, setTickets] = useState<WaiterOrderTicket[]>(fallbackTickets);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchShiftData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [fetchedTables, fetchedTickets] = await Promise.allSettled([
        MobileApi.getTables(),
        MobileApi.getKotTickets(),
      ]);

      if (
        fetchedTables.status === 'fulfilled' &&
        Array.isArray(fetchedTables.value) &&
        fetchedTables.value.length > 0
      ) {
        setTables(
          fetchedTables.value.map((t: any) => ({
            id: t._id || t.id,
            number: t.number || `T-${t._id?.substring(0, 2)}`,
            capacity: t.capacity || 4,
            status: t.status || TableStatus.FREE,
            floor: t.floor || 'Main Floor',
          }))
        );
      }

      if (
        fetchedTickets.status === 'fulfilled' &&
        Array.isArray(fetchedTickets.value) &&
        fetchedTickets.value.length > 0
      ) {
        setTickets(
          fetchedTickets.value.map((k: any) => ({
            id: k._id || k.id,
            ticketNumber: k.ticketNumber || `KOT-${k._id?.substring(0, 4)}`,
            tableNumber: k.tableNumber || (k.orderId ? `T-${k.orderId.substring(0, 2)}` : 'T-01'),
            station: k.station || 'Kitchen',
            elapsedMinutes: k.createdAt
              ? Math.max(1, Math.floor((Date.now() - new Date(k.createdAt).getTime()) / 60000))
              : 5,
            status: k.status || KotStatus.NEW,
            items: (k.items || []).map((it: any) => ({
              name: it.nameSnapshot || it.name || 'Menu Item',
              quantity: it.quantity || 1,
            })),
          }))
        );
      }
    } catch {
      // Retain fallback data
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchShiftData();
  }, [fetchShiftData, activeBranch?.id]);

  const handleLogoutConfirm = () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out of RMS Mobile?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
        },
      },
    ]);
  };

  const getStatusColor = (status: TableStatus) => {
    switch (status) {
      case TableStatus.FREE:
        return { bg: '#ECFDF5', text: '#059669', border: '#A7F3D0', label: 'FREE' };
      case TableStatus.OCCUPIED:
        return { bg: '#EFF6FF', text: '#2563EB', border: '#BFDBFE', label: 'OCCUPIED' };
      case TableStatus.BILL_REQUESTED:
        return { bg: '#FFFBEB', text: '#D97706', border: '#FDE68A', label: 'BILL REQ.' };
    }
  };

  const freeCount = tables.filter((t) => t.status === TableStatus.FREE).length;
  const occupiedCount = tables.filter((t) => t.status === TableStatus.OCCUPIED).length;
  const billCount = tables.filter((t) => t.status === TableStatus.BILL_REQUESTED).length;
  const readyTickets = tickets.filter((t) => t.status === KotStatus.READY).length;

  const filteredTables =
    selectedFloor === 'all' ? tables : tables.filter((t) => t.floor === selectedFloor);

  return (
    <SafeAreaView style={styles.container}>
      {/* Top App Header & Staff Profile */}
      <View style={styles.topBar}>
        <View style={styles.profileSection}>
          <View
            style={[
              styles.avatar,
              isOwner ? styles.avatarOwner : styles.avatarWaiter,
            ]}
          >
            <Text style={styles.avatarText}>
              {(user?.name || (isOwner ? 'O' : 'W')).charAt(0).toUpperCase()}
            </Text>
          </View>
          <View>
            <View style={styles.nameRow}>
              <Text style={styles.userName}>{user?.name || (isOwner ? 'John Doe' : 'Sara Connor')}</Text>
              <View
                style={[
                  styles.roleBadge,
                  isOwner ? styles.roleBadgeOwner : styles.roleBadgeWaiter,
                ]}
              >
                <Text
                  style={[
                    styles.roleBadgeText,
                    isOwner ? styles.roleBadgeTextOwner : styles.roleBadgeTextWaiter,
                  ]}
                >
                  {isOwner ? '👑 OWNER' : '🍽️ WAITER'}
                </Text>
              </View>
            </View>
            <Text style={styles.userEmail}>{user?.email || 'Logged in'}</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={handleLogoutConfirm}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.logoutBtnText}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* Branch Context Bar - Role Aware */}
      <View style={styles.branchBar}>
        <View style={styles.branchInfo}>
          <Text style={styles.branchLabel}>
            {isOwner ? 'Active Branch:' : 'Operating Branch:'}
          </Text>
          <Text style={styles.branchName} numberOfLines={1}>
            {activeBranch ? `${activeBranch.name} (${activeBranch.code})` : 'Main Branch (Downtown)'}
          </Text>
        </View>

        {/* ONLY OWNER CAN SWITCH BRANCHES! Waiter branch is locked */}
        {isOwner ? (
          <TouchableOpacity
            style={styles.switchBranchBtn}
            onPress={() => router.push('/(auth)/select-branch')}
            activeOpacity={0.7}
          >
            <Text style={styles.switchBranchBtnText}>🔄 Switch Branch</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.lockedBranchBadge}>
            <Text style={styles.lockedBranchBadgeText}>🔒 Floor Assigned</Text>
          </View>
        )}
      </View>

      {/* Realtime Live Sync Bar */}
      <View style={styles.syncBar}>
        <View style={styles.syncLeft}>
          <View
            style={[
              styles.syncDot,
              isConnected
                ? styles.dotConnected
                : isConnecting
                ? styles.dotConnecting
                : styles.dotOffline,
            ]}
          />
          <Text style={styles.syncText}>
            {isConnected ? 'Realtime Connected' : isConnecting ? 'Connecting...' : 'Offline'}
          </Text>
        </View>

        <View style={styles.syncRight}>
          <TouchableOpacity
            style={styles.notifBtn}
            onPress={() => router.push('/(app)/notifications')}
            activeOpacity={0.7}
          >
            <Text style={styles.notifBtnText}>🔔 Kitchen Alerts</Text>
            {unreadCount > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>{unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.ordersBtn}
            onPress={() => router.push('/(app)/orders/history')}
            activeOpacity={0.7}
          >
            <Text style={styles.ordersBtnText}>📋 Past Orders</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ======================================================== */}
      {/* 1. WAITER WORKFLOW EXPERIENCE                            */}
      {/* ======================================================== */}
      {isWaiter && (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={fetchShiftData} />
          }
        >
          {/* Waiter Quick Metrics */}
          <View style={styles.statsGrid}>
            <View style={[styles.statCard, { borderTopColor: '#10B981', borderTopWidth: 3 }]}>
              <Text style={[styles.statNumber, { color: '#059669' }]}>{freeCount}</Text>
              <Text style={styles.statLabel}>Free Tables</Text>
            </View>
            <View style={[styles.statCard, { borderTopColor: '#3B82F6', borderTopWidth: 3 }]}>
              <Text style={[styles.statNumber, { color: '#2563EB' }]}>{occupiedCount}</Text>
              <Text style={styles.statLabel}>Occupied</Text>
            </View>
            <View style={[styles.statCard, { borderTopColor: '#F59E0B', borderTopWidth: 3 }]}>
              <Text style={[styles.statNumber, { color: '#D97706' }]}>{billCount}</Text>
              <Text style={styles.statLabel}>Bill Req.</Text>
            </View>
            <View style={[styles.statCard, { borderTopColor: '#EC4899', borderTopWidth: 3 }]}>
              <Text style={[styles.statNumber, { color: '#DB2777' }]}>{readyTickets}</Text>
              <Text style={styles.statLabel}>Ready KOTs</Text>
            </View>
          </View>

          {/* Waiter Tab Switcher */}
          <View style={styles.tabContainer}>
            <TouchableOpacity
              style={[styles.tabButton, waiterTab === 'tables' && styles.activeTabButton]}
              onPress={() => setWaiterTab('tables')}
              activeOpacity={0.8}
            >
              <Text
                style={[styles.tabButtonText, waiterTab === 'tables' && styles.activeTabText]}
              >
                🍽️ Table Floor ({tables.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabButton, waiterTab === 'kds' && styles.activeTabButton]}
              onPress={() => setWaiterTab('kds')}
              activeOpacity={0.8}
            >
              <Text
                style={[styles.tabButtonText, waiterTab === 'kds' && styles.activeTabText]}
              >
                🍳 Ready KOTs ({readyTickets})
              </Text>
            </TouchableOpacity>
          </View>

          {waiterTab === 'tables' ? (
            <View style={styles.sectionContainer}>
              {/* Floor Filter Chips */}
              <View style={styles.floorChipsRow}>
                {['all', 'Main Floor', 'Terrace', 'Patio'].map((fl) => (
                  <TouchableOpacity
                    key={fl}
                    onPress={() => setSelectedFloor(fl)}
                    style={[
                      styles.floorChip,
                      selectedFloor === fl && styles.floorChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.floorChipText,
                        selectedFloor === fl && styles.floorChipTextActive,
                      ]}
                    >
                      {fl === 'all' ? 'All Floors' : fl}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Table Floor Cards */}
              <View style={styles.tableGrid}>
                {filteredTables.map((table) => {
                  const colors = getStatusColor(table.status);
                  return (
                    <TouchableOpacity
                      key={table.id}
                      style={[
                        styles.tableCard,
                        { backgroundColor: '#FFFFFF', borderColor: colors.border },
                      ]}
                      onPress={() => router.push(`/(app)/tables/${table.id}`)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.tableCardTop}>
                        <Text style={styles.tableNumber}>{table.number}</Text>
                        <View style={[styles.statusPill, { backgroundColor: colors.bg }]}>
                          <Text style={[styles.statusPillText, { color: colors.text }]}>
                            {colors.label}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.tableMeta}>
                        <Text style={styles.tableMetaText}>👥 {table.capacity} Guests</Text>
                        <Text style={styles.tableFloorText}>{table.floor}</Text>
                      </View>

                      {/* Fast Action for Waiter */}
                      <View style={styles.tableCardAction}>
                        <Text style={[styles.tableActionText, { color: colors.text }]}>
                          {table.status === TableStatus.FREE
                            ? '⚡ Take Order →'
                            : table.status === TableStatus.OCCUPIED
                            ? '📝 Add Items →'
                            : '💰 View Bill →'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : (
            /* Kitchen Serving Queue for Waiter */
            <View style={styles.sectionContainer}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Ready for Serving</Text>
                <Text style={styles.sectionSubtitle}>
                  Pick up dishes from kitchen stations and deliver to guests
                </Text>
              </View>

              {tickets.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>No pending kitchen tickets</Text>
                </View>
              ) : (
                tickets.map((t) => (
                  <View key={t.id} style={styles.ticketCard}>
                    <View style={styles.ticketHeader}>
                      <View>
                        <Text style={styles.ticketNumberText}>{t.ticketNumber}</Text>
                        <Text style={styles.ticketTableText}>Table {t.tableNumber}</Text>
                      </View>
                      <View
                        style={[
                          styles.ticketBadge,
                          t.status === KotStatus.READY
                            ? { backgroundColor: '#DCFCE7' }
                            : { backgroundColor: '#FEF3C7' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.ticketBadgeText,
                            t.status === KotStatus.READY
                              ? { color: '#15803D' }
                              : { color: '#B45309' },
                          ]}
                        >
                          {t.status === KotStatus.READY ? 'READY TO SERVE' : 'PREPARING'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.ticketItemsList}>
                      {t.items.map((it, idx) => (
                        <Text key={idx} style={styles.ticketItemText}>
                          • {it.quantity}x {it.name}
                        </Text>
                      ))}
                    </View>

                    <View style={styles.ticketFooter}>
                      <Text style={styles.ticketStationText}>Station: {t.station}</Text>
                      <Text style={styles.ticketTimerText}>🕒 {t.elapsedMinutes} mins ago</Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}
        </ScrollView>
      )}

      {/* ======================================================== */}
      {/* 2. OWNER WORKFLOW EXPERIENCE                            */}
      {/* ======================================================== */}
      {isOwner && (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={fetchShiftData} />
          }
        >
          {/* Executive Revenue & Financial Summary Hero Card */}
          <View style={styles.ownerHeroCard}>
            <View style={styles.ownerHeroHeader}>
              <View>
                <Text style={styles.ownerHeroTitle}>Today's Gross Sales</Text>
                <Text style={styles.ownerHeroAmount}>₹64,250.00</Text>
              </View>
              <View style={styles.ownerHeroPill}>
                <Text style={styles.ownerHeroPillText}>Live Shift</Text>
              </View>
            </View>

            <View style={styles.ownerMetricsRow}>
              <View style={styles.ownerMetricCol}>
                <Text style={styles.ownerMetricLabel}>Floor Occupancy</Text>
                <Text style={styles.ownerMetricVal}>50% (4/8 Tables)</Text>
              </View>
              <View style={styles.ownerMetricCol}>
                <Text style={styles.ownerMetricLabel}>QSR Tokens Today</Text>
                <Text style={styles.ownerMetricVal}>142 Orders</Text>
              </View>
              <View style={styles.ownerMetricCol}>
                <Text style={styles.ownerMetricLabel}>5% GST Tax</Text>
                <Text style={styles.ownerMetricVal}>₹3,059.52</Text>
              </View>
            </View>
          </View>

          {/* Owner Tab Switcher */}
          <View style={styles.tabContainer}>
            <TouchableOpacity
              style={[styles.tabButton, ownerTab === 'overview' && styles.activeTabButton]}
              onPress={() => setOwnerTab('overview')}
              activeOpacity={0.8}
            >
              <Text
                style={[styles.tabButtonText, ownerTab === 'overview' && styles.activeTabText]}
              >
                📊 Sales & KPIs
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, ownerTab === 'floor' && styles.activeTabButton]}
              onPress={() => setOwnerTab('floor')}
              activeOpacity={0.8}
            >
              <Text
                style={[styles.tabButtonText, ownerTab === 'floor' && styles.activeTabText]}
              >
                🍽️ Tables
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, ownerTab === 'staff' && styles.activeTabButton]}
              onPress={() => setOwnerTab('staff')}
              activeOpacity={0.8}
            >
              <Text
                style={[styles.tabButtonText, ownerTab === 'staff' && styles.activeTabText]}
              >
                👥 Staff Roster
              </Text>
            </TouchableOpacity>
          </View>

          {ownerTab === 'overview' && (
            <View style={styles.sectionContainer}>
              {/* Payment Splits */}
              <View style={styles.kpiCard}>
                <Text style={styles.kpiCardTitle}>Payment Method Distribution</Text>
                <View style={styles.kpiSplitRow}>
                  <View style={styles.kpiSplitItem}>
                    <Text style={styles.kpiSplitVal}>₹43,690</Text>
                    <Text style={styles.kpiSplitLabel}>UPI / QR (68%)</Text>
                  </View>
                  <View style={styles.kpiSplitItem}>
                    <Text style={styles.kpiSplitVal}>₹14,135</Text>
                    <Text style={styles.kpiSplitLabel}>Cash (22%)</Text>
                  </View>
                  <View style={styles.kpiSplitItem}>
                    <Text style={styles.kpiSplitVal}>₹6,425</Text>
                    <Text style={styles.kpiSplitLabel}>Card POS (10%)</Text>
                  </View>
                </View>
              </View>

              {/* Kitchen & QSR Health */}
              <View style={styles.kpiCard}>
                <Text style={styles.kpiCardTitle}>Operational Health</Text>
                <View style={styles.kpiHealthList}>
                  <View style={styles.kpiHealthRow}>
                    <Text style={styles.kpiHealthText}>Average Ticket Prep Time</Text>
                    <Text style={[styles.kpiHealthVal, { color: '#059669' }]}>3.8 mins (Target: 5m)</Text>
                  </View>
                  <View style={styles.kpiHealthRow}>
                    <Text style={styles.kpiHealthText}>Kitchen Station Status</Text>
                    <Text style={[styles.kpiHealthVal, { color: '#2563EB' }]}>All 4 Stations Operational</Text>
                  </View>
                  <View style={styles.kpiHealthRow}>
                    <Text style={styles.kpiHealthText}>86'd Out-of-Stock Items</Text>
                    <Text style={[styles.kpiHealthVal, { color: '#D97706' }]}>1 Item (Truffle Pasta)</Text>
                  </View>
                </View>
              </View>
            </View>
          )}

          {ownerTab === 'floor' && (
            <View style={styles.sectionContainer}>
              <View style={styles.tableGrid}>
                {tables.map((table) => {
                  const colors = getStatusColor(table.status);
                  return (
                    <TouchableOpacity
                      key={table.id}
                      style={[
                        styles.tableCard,
                        { backgroundColor: '#FFFFFF', borderColor: colors.border },
                      ]}
                      onPress={() => router.push(`/(app)/tables/${table.id}`)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.tableCardTop}>
                        <Text style={styles.tableNumber}>{table.number}</Text>
                        <View style={[styles.statusPill, { backgroundColor: colors.bg }]}>
                          <Text style={[styles.statusPillText, { color: colors.text }]}>
                            {colors.label}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.tableFloorText}>{table.floor} • Capacity {table.capacity}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {ownerTab === 'staff' && (
            <View style={styles.sectionContainer}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Active Staff on Duty</Text>
                <Text style={styles.sectionSubtitle}>
                  Read-only shift roster. System privileges and roles are strictly protected.
                </Text>
              </View>

              <View style={styles.staffList}>
                {[
                  { name: 'John Doe', email: 'owner@rms.com', role: 'Owner', tag: 'ADMIN' },
                  { name: 'Alex Vance', email: 'manager@rms.com', role: 'Branch Manager', tag: 'MANAGER' },
                  { name: 'Sara Connor', email: 'waiter@rms.com', role: 'Head Waiter', tag: 'FLOOR' },
                  { name: 'David Lee', email: 'cashier@rms.com', role: 'Counter Cashier', tag: 'CASHIER' },
                  { name: 'Marco Rossi', email: 'chef@rms.com', role: 'Executive Chef', tag: 'KITCHEN' },
                ].map((st, sIdx) => (
                  <View key={sIdx} style={styles.staffCard}>
                    <View style={styles.staffLeft}>
                      <View style={styles.staffAvatar}>
                        <Text style={styles.staffAvatarText}>{st.name.charAt(0)}</Text>
                      </View>
                      <View>
                        <Text style={styles.staffName}>{st.name}</Text>
                        <Text style={styles.staffEmail}>{st.email} • {st.role}</Text>
                      </View>
                    </View>
                    <View style={styles.staffTagPill}>
                      <Text style={styles.staffTagText}>{st.tag}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  avatarOwner: {
    backgroundColor: '#4338CA',
    borderWidth: 2,
    borderColor: '#F59E0B',
  },
  avatarWaiter: {
    backgroundColor: '#047857',
    borderWidth: 2,
    borderColor: '#34D399',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  userName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  roleBadgeOwner: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  roleBadgeWaiter: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  roleBadgeTextOwner: {
    color: '#B45309',
  },
  roleBadgeTextWaiter: {
    color: '#059669',
  },
  userEmail: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  logoutBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  logoutBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  branchBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#F1F5F9',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  branchInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    marginRight: 10,
  },
  branchLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  branchName: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '700',
    flexShrink: 1,
  },
  switchBranchBtn: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  switchBranchBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  lockedBranchBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  lockedBranchBadgeText: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '700',
  },
  syncBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  syncLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  syncDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotConnected: {
    backgroundColor: '#10B981',
  },
  dotConnecting: {
    backgroundColor: '#F59E0B',
  },
  dotOffline: {
    backgroundColor: '#EF4444',
  },
  syncText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  syncRight: {
    flexDirection: 'row',
    gap: 8,
  },
  notifBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  notifBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  notifBadge: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 5,
    borderRadius: 8,
  },
  notifBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  ordersBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  ordersBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    padding: 3,
    borderRadius: 12,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 10,
  },
  activeTabButton: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tabButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  activeTabText: {
    color: '#0F172A',
    fontWeight: '700',
  },
  floorChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
    overflow: 'hidden',
  },
  floorChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  floorChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  floorChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  floorChipTextActive: {
    color: '#FFFFFF',
  },
  tableGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tableCard: {
    width: '48%',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  tableCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  tableNumber: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  statusPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  tableMeta: {
    marginBottom: 8,
  },
  tableMetaText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  tableFloorText: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 1,
  },
  tableCardAction: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  tableActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionContainer: {
    marginTop: 4,
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  ticketCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 8,
  },
  ticketNumberText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  ticketTableText: {
    fontSize: 12,
    color: '#4F46E5',
    fontWeight: '700',
    marginTop: 1,
  },
  ticketBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  ticketBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  ticketItemsList: {
    paddingVertical: 8,
  },
  ticketItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginVertical: 1,
  },
  ticketFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  ticketStationText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  ticketTimerText: {
    fontSize: 11,
    color: '#0F172A',
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyText: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '600',
  },

  /* Owner Specific Styles */
  ownerHeroCard: {
    backgroundColor: '#1E1B4B',
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    shadowColor: '#1E1B4B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  ownerHeroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  ownerHeroTitle: {
    color: '#A5B4FC',
    fontSize: 13,
    fontWeight: '600',
  },
  ownerHeroAmount: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
    marginTop: 2,
    letterSpacing: -0.5,
  },
  ownerHeroPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  ownerHeroPillText: {
    color: '#FDE68A',
    fontSize: 11,
    fontWeight: '700',
  },
  ownerMetricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
    marginTop: 16,
    paddingTop: 12,
  },
  ownerMetricCol: {
    flex: 1,
  },
  ownerMetricLabel: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '500',
  },
  ownerMetricVal: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  kpiCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  kpiCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
  },
  kpiSplitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  kpiSplitItem: {
    flex: 1,
    alignItems: 'center',
    padding: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    marginHorizontal: 3,
  },
  kpiSplitVal: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  kpiSplitLabel: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
    textAlign: 'center',
  },
  kpiHealthList: {
    gap: 8,
  },
  kpiHealthRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  kpiHealthText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
  },
  kpiHealthVal: {
    fontSize: 13,
    fontWeight: '700',
  },
  staffList: {
    gap: 8,
  },
  staffCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  staffLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  staffAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  staffAvatarText: {
    color: '#4F46E5',
    fontWeight: '800',
    fontSize: 14,
  },
  staffName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  staffEmail: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  staffTagPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  staffTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569',
  },
});
