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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useSocket } from '../../src/context/SocketContext';
import { MobileApi } from '../../src/lib/api';
import { TableStatus, KotStatus } from '@rms/constants';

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
];

const fallbackTickets: WaiterOrderTicket[] = [
  {
    id: 'w-1',
    ticketNumber: 'KOT-MUM-8391',
    tableNumber: 'T-02',
    station: 'Kitchen',
    elapsedMinutes: 5,
    status: KotStatus.PREPARING,
    items: [
      { name: 'Paneer Butter Masala', quantity: 2 },
      { name: 'Garlic Butter Naan', quantity: 4 },
    ],
  },
  {
    id: 'w-2',
    ticketNumber: 'KOT-MUM-8392',
    tableNumber: 'T-02',
    station: 'Bar',
    elapsedMinutes: 3,
    status: KotStatus.NEW,
    items: [{ name: 'Fresh Mint Mojito', quantity: 2 }],
  },
  {
    id: 'w-3',
    ticketNumber: 'KOT-MUM-8388',
    tableNumber: 'T-06',
    station: 'Dessert',
    elapsedMinutes: 18,
    status: KotStatus.READY,
    items: [{ name: 'Gulab Jamun with Ice Cream', quantity: 2 }],
  },
];

export default function MobileHomeScreen() {
  const { user, scope, activeBranch, logout, apiUrl } = useAuth();
  const { isConnected, isConnecting, unreadCount } = useSocket();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<'tables' | 'kds'>('tables');
  const [tables, setTables] = useState<MobileTable[]>(fallbackTables);
  const [selectedTable, setSelectedTable] = useState<MobileTable | null>(null);
  const [tickets, setTickets] = useState<WaiterOrderTicket[]>(fallbackTickets);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchShiftData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [fetchedTables, fetchedTickets] = await Promise.allSettled([
        MobileApi.getTables(),
        MobileApi.getKotTickets(),
      ]);

      if (fetchedTables.status === 'fulfilled' && Array.isArray(fetchedTables.value) && fetchedTables.value.length > 0) {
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

      if (fetchedTickets.status === 'fulfilled' && Array.isArray(fetchedTickets.value) && fetchedTickets.value.length > 0) {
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
      // Retain fallback data on network lapse
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchShiftData();
  }, [fetchShiftData, activeBranch?.id]);

  const handleLogoutConfirm = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to log out of RMS Mobile?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await logout();
          },
        },
      ]
    );
  };

  const getStatusColor = (status: TableStatus) => {
    switch (status) {
      case TableStatus.FREE:
        return { bg: '#dcfce7', text: '#15803d', border: '#86efac' };
      case TableStatus.OCCUPIED:
        return { bg: '#dbeafe', text: '#1d4ed8', border: '#93c5fd' };
      case TableStatus.BILL_REQUESTED:
        return { bg: '#fef3c7', text: '#b45309', border: '#fcd34d' };
    }
  };

  const getKotStatusBadge = (status: KotStatus) => {
    switch (status) {
      case KotStatus.NEW:
        return { bg: '#e0f2fe', text: '#0284c7', label: 'NEW' };
      case KotStatus.ACCEPTED:
        return { bg: '#fef3c7', text: '#d97706', label: 'ACCEPTED' };
      case KotStatus.PREPARING:
        return { bg: '#ffedd5', text: '#ea580c', label: 'PREPARING' };
      case KotStatus.READY:
        return { bg: '#dcfce7', text: '#16a34a', label: 'READY TO SERVE' };
      default:
        return { bg: '#f1f5f9', text: '#64748b', label: status };
    }
  };

  const freeCount = tables.filter((t) => t.status === TableStatus.FREE).length;
  const occupiedCount = tables.filter((t) => t.status === TableStatus.OCCUPIED).length;
  const billCount = tables.filter((t) => t.status === TableStatus.BILL_REQUESTED).length;
  const readyTickets = tickets.filter((t) => t.status === KotStatus.READY).length;

  return (
    <SafeAreaView style={styles.container}>
      {/* Top App Header & Staff Profile */}
      <View style={styles.topBar}>
        <View style={styles.profileSection}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(user?.name || 'Staff').charAt(0).toUpperCase()}
            </Text>
          </View>
          <View>
            <View style={styles.nameRow}>
              <Text style={styles.userName}>{user?.name || 'Staff Member'}</Text>
              <View style={styles.roleBadge}>
                <Text style={styles.roleBadgeText}>
                  {scope?.role ? scope.role.toUpperCase() : 'STAFF'}
                </Text>
              </View>
            </View>
            <Text style={styles.userEmail}>{user?.email || 'Authenticated'}</Text>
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

      {/* Active Branch Context Pill */}
      <View style={styles.branchBar}>
        <View style={styles.branchInfo}>
          <Text style={styles.branchLabel}>Branch:</Text>
          <Text style={styles.branchName} numberOfLines={1}>
            {activeBranch ? `${activeBranch.name} (${activeBranch.code})` : 'Default Branch'}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.switchBranchBtn}
          onPress={() => router.push('/(auth)/select-branch')}
          activeOpacity={0.7}
        >
          <Text style={styles.switchBranchBtnText}>Switch Branch</Text>
        </TouchableOpacity>
      </View>

      {/* Realtime Live Sync & Quick Actions Bar */}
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
            {isConnected ? 'Live Realtime' : isConnecting ? 'Connecting...' : 'Offline'}
          </Text>
        </View>

        <View style={styles.syncRight}>
          <TouchableOpacity
            style={styles.notifBtn}
            onPress={() => router.push('/(app)/notifications')}
            activeOpacity={0.7}
          >
            <Text style={styles.notifBtnText}>🔔 Alerts</Text>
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

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={fetchShiftData} />
        }
      >
        {/* Shift Summary Metrics */}
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { borderLeftColor: '#22c55e' }]}>
            <Text style={styles.statNumber}>{freeCount}</Text>
            <Text style={styles.statLabel}>Free Tables</Text>
          </View>
          <View style={[styles.statCard, { borderLeftColor: '#3b82f6' }]}>
            <Text style={styles.statNumber}>{occupiedCount}</Text>
            <Text style={styles.statLabel}>Occupied</Text>
          </View>
          <View style={[styles.statCard, { borderLeftColor: '#eab308' }]}>
            <Text style={styles.statNumber}>{billCount}</Text>
            <Text style={styles.statLabel}>Bill Req.</Text>
          </View>
          <View style={[styles.statCard, { borderLeftColor: '#10b981' }]}>
            <Text style={[styles.statNumber, { color: '#059669' }]}>
              {readyTickets}
            </Text>
            <Text style={styles.statLabel}>Ready KOTs</Text>
          </View>
        </View>

        {/* Tab Toggle: Tables Floor vs KDS Queue */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'tables' && styles.activeTabButton]}
            onPress={() => setActiveTab('tables')}
            activeOpacity={0.8}
          >
            <Text
              style={[styles.tabButtonText, activeTab === 'tables' && styles.activeTabText]}
            >
              Floor & Tables ({tables.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'kds' && styles.activeTabButton]}
            onPress={() => setActiveTab('kds')}
            activeOpacity={0.8}
          >
            <Text
              style={[styles.tabButtonText, activeTab === 'kds' && styles.activeTabText]}
            >
              Kitchen Tickets ({tickets.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* View Mode: Tables Floor */}
        {activeTab === 'tables' && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Tables Map</Text>
              <Text style={styles.sectionSubtitle}>Tap table to view or create orders</Text>
            </View>

            <View style={styles.tableGrid}>
              {tables.map((table) => {
                const colors = getStatusColor(table.status);
                const isSelected = selectedTable?.id === table.id;

                return (
                  <TouchableOpacity
                    key={table.id}
                    style={[
                      styles.tableCard,
                      {
                        backgroundColor: colors.bg,
                        borderColor: isSelected ? '#0f172a' : colors.border,
                        borderWidth: isSelected ? 2.5 : 1.5,
                      },
                    ]}
                    onPress={() => setSelectedTable(isSelected ? null : table)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.tableNumber, { color: colors.text }]}>
                      {table.number}
                    </Text>
                    <Text style={styles.tableCapacity}>{table.capacity} Seats</Text>
                    <View style={styles.statusPill}>
                      <Text style={[styles.statusPillText, { color: colors.text }]}>
                        {table.status.replace('_', ' ')}
                      </Text>
                    </View>
                    <Text style={styles.tableFloor}>{table.floor}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {selectedTable && (
              <View style={styles.selectedDetailCard}>
                <View style={styles.detailHeader}>
                  <Text style={styles.detailTitle}>
                    {selectedTable.number} • {selectedTable.floor}
                  </Text>
                  <Text style={styles.detailStatus}>
                    Status: {selectedTable.status.toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.detailInfo}>
                  Capacity: {selectedTable.capacity} guests • {selectedTable.floor}
                </Text>
                <TouchableOpacity
                  style={{
                    marginTop: 12,
                    backgroundColor: '#0284c7',
                    paddingVertical: 10,
                    borderRadius: 8,
                    alignItems: 'center',
                  }}
                  onPress={() => router.push(`/(app)/tables/${selectedTable.id}`)}
                >
                  <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 13 }}>
                    Open Table & Take Order →
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* View Mode: KDS Tickets */}
        {activeTab === 'kds' && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Active Kitchen Tickets</Text>
              <Text style={styles.sectionSubtitle}>
                Live KOT status updates from kitchen
              </Text>
            </View>

            <View style={styles.ticketsList}>
              {tickets.map((t) => {
                const badge = getKotStatusBadge(t.status);
                const isUrgent = t.elapsedMinutes > 15 && t.status !== KotStatus.READY;

                return (
                  <View
                    key={t.id}
                    style={[
                      styles.ticketCard,
                      isUrgent && styles.ticketCardUrgent,
                      t.status === KotStatus.READY && styles.ticketCardReady,
                    ]}
                  >
                    <View style={styles.ticketHeader}>
                      <View>
                        <Text style={styles.ticketNumber}>{t.ticketNumber}</Text>
                        <Text style={styles.ticketStation}>
                          Table {t.tableNumber} • {t.station} Station
                        </Text>
                      </View>
                      <View style={[styles.kotBadge, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.kotBadgeText, { color: badge.text }]}>
                          {badge.label}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.itemsDivider} />

                    <View style={styles.ticketItems}>
                      {t.items.map((it, idx) => (
                        <View key={idx} style={styles.itemRow}>
                          <Text style={styles.itemQty}>{it.quantity}x</Text>
                          <Text style={styles.itemName}>{it.name}</Text>
                        </View>
                      ))}
                    </View>

                    <View style={styles.ticketFooter}>
                      <Text style={[styles.elapsedTime, isUrgent && styles.elapsedUrgent]}>
                        ⏱ {t.elapsedMinutes} mins ago
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Server & Network Status Banner */}
        <View style={styles.networkFooter}>
          <Text style={styles.networkLabel}>Connected API Endpoint:</Text>
          <Text style={styles.networkUrl}>{apiUrl}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  userName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  roleBadge: {
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0369a1',
  },
  userEmail: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  logoutBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  logoutBtnText: {
    color: '#dc2626',
    fontSize: 13,
    fontWeight: '600',
  },
  branchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#f0fdf4',
    borderBottomWidth: 1,
    borderBottomColor: '#dcfce7',
  },
  branchInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  branchLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#15803d',
  },
  branchName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#166534',
    flex: 1,
  },
  switchBranchBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#86efac',
  },
  switchBranchBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803d',
  },
  syncBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 8,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  syncLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  syncDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  dotConnected: {
    backgroundColor: '#16a34a',
  },
  dotConnecting: {
    backgroundColor: '#d97706',
  },
  dotOffline: {
    backgroundColor: '#dc2626',
  },
  syncText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  syncRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  notifBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#f0f9ff',
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  notifBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284c7',
  },
  notifBadge: {
    backgroundColor: '#dc2626',
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginLeft: 4,
    minWidth: 16,
    alignItems: 'center',
  },
  notifBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  ordersBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  ordersBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 40,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 18,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
    marginTop: 2,
    textAlign: 'center',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#e2e8f0',
    borderRadius: 12,
    padding: 4,
    marginBottom: 18,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeTabButton: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  tabButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748b',
  },
  activeTabText: {
    color: '#0f172a',
    fontWeight: '700',
  },
  sectionContainer: {
    marginBottom: 16,
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  sectionSubtitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
  },
  tableGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tableCard: {
    width: '30.5%',
    minHeight: 104,
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tableNumber: {
    fontSize: 17,
    fontWeight: '800',
  },
  tableCapacity: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  statusPill: {
    marginTop: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: '#ffffff',
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  tableFloor: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 4,
  },
  selectedDetailCard: {
    marginTop: 16,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#0284c7',
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  detailTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  detailStatus: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284c7',
  },
  detailInfo: {
    fontSize: 13,
    color: '#64748b',
  },
  ticketsList: {
    gap: 12,
  },
  ticketCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  ticketCardUrgent: {
    borderLeftWidth: 5,
    borderLeftColor: '#ef4444',
  },
  ticketCardReady: {
    borderLeftWidth: 5,
    borderLeftColor: '#22c55e',
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  ticketNumber: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  ticketStation: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
  },
  kotBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  kotBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  itemsDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 10,
  },
  ticketItems: {
    gap: 6,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  itemQty: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0284c7',
    width: 24,
  },
  itemName: {
    fontSize: 14,
    color: '#1e293b',
    fontWeight: '600',
  },
  ticketFooter: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f8fafc',
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  elapsedTime: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  elapsedUrgent: {
    color: '#dc2626',
    fontWeight: '700',
  },
  networkFooter: {
    marginTop: 24,
    padding: 14,
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    alignItems: 'center',
  },
  networkLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  networkUrl: {
    fontSize: 12,
    color: '#334155',
    fontFamily: 'monospace',
    marginTop: 2,
  },
});
