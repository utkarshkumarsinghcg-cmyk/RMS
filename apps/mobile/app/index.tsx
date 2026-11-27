import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
} from 'react-native';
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

const initialTables: MobileTable[] = [
  { id: '1', number: 'T-01', capacity: 2, status: TableStatus.FREE, floor: 'Main Floor' },
  { id: '2', number: 'T-02', capacity: 4, status: TableStatus.OCCUPIED, floor: 'Main Floor' },
  { id: '3', number: 'T-03', capacity: 4, status: TableStatus.BILL_REQUESTED, floor: 'Main Floor' },
  { id: '4', number: 'T-04', capacity: 6, status: TableStatus.FREE, floor: 'Main Floor' },
  { id: '5', number: 'T-05', capacity: 2, status: TableStatus.FREE, floor: 'Terrace' },
  { id: '6', number: 'T-06', capacity: 4, status: TableStatus.OCCUPIED, floor: 'Terrace' },
  { id: '7', number: 'T-07', capacity: 8, status: TableStatus.FREE, floor: 'Patio' },
];

const mockWaiterTickets: WaiterOrderTicket[] = [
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
  const [activeTab, setActiveTab] = useState<'tables' | 'kds'>('tables');
  const [tables, setTables] = useState<MobileTable[]>(initialTables);
  const [selectedTable, setSelectedTable] = useState<MobileTable | null>(null);
  const [tickets, setTickets] = useState<WaiterOrderTicket[]>(mockWaiterTickets);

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
      case KotStatus.SERVED:
        return { bg: '#f1f5f9', text: '#475569', label: 'SERVED' };
    }
  };

  const handleSeatTable = (tableId: string) => {
    setTables((prev: MobileTable[]) =>
      prev.map((t: MobileTable) => (t.id === tableId ? { ...t, status: TableStatus.OCCUPIED } : t))
    );
    setSelectedTable(null);
  };

  const handleFreeTable = (tableId: string) => {
    setTables((prev: MobileTable[]) =>
      prev.map((t: MobileTable) => (t.id === tableId ? { ...t, status: TableStatus.FREE } : t))
    );
    setSelectedTable(null);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Top Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.branchTitle}>Spice Garden — Main Branch</Text>
          <Text style={styles.subtitle}>Waiter Mobile Terminal (Sunday #10 KOT sync)</Text>
        </View>

        {/* Tab Switcher (48dp Touch Targets) */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'tables' && styles.tabButtonActive]}
            onPress={() => setActiveTab('tables')}
            activeOpacity={0.7}
          >
            <Text style={[styles.tabButtonText, activeTab === 'tables' && styles.tabButtonTextActive]}>
              Floor Map
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'kds' && styles.tabButtonActive]}
            onPress={() => setActiveTab('kds')}
            activeOpacity={0.7}
          >
            <Text style={[styles.tabButtonText, activeTab === 'kds' && styles.tabButtonTextActive]}>
              Kitchen KOT ({tickets.filter((t) => t.status === KotStatus.READY).length} Ready)
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Tables View */}
      {activeTab === 'tables' ? (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.grid}>
            {tables.map((table: MobileTable) => {
              const colors = getStatusColor(table.status);
              const isSelected = selectedTable?.id === table.id;

              return (
                <TouchableOpacity
                  key={table.id}
                  style={[
                    styles.tableCard,
                    { borderColor: isSelected ? '#0f172a' : colors.border },
                    isSelected && styles.selectedCard,
                  ]}
                  onPress={() => setSelectedTable(table)}
                  activeOpacity={0.7}
                >
                  <View style={styles.cardHeader}>
                    <Text style={styles.tableNumber}>{table.number}</Text>
                    <View style={[styles.badge, { backgroundColor: colors.bg }]}>
                      <Text style={[styles.badgeText, { color: colors.text }]}>
                        {table.status.toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardFooter}>
                    <Text style={styles.capacityText}>{table.capacity} Guests</Text>
                    <Text style={styles.floorText}>{table.floor}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      ) : (
        /* KOT / Kitchen Progress View (M09 Track Kitchen Progress) */
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Text style={styles.sectionHeader}>Live Orders & Preparation Status</Text>
          {tickets.map((t) => {
            const badge = getKotStatusBadge(t.status);
            const isReady = t.status === KotStatus.READY;

            return (
              <View
                key={t.id}
                style={[
                  styles.ticketCard,
                  isReady && { borderColor: '#16a34a', borderWidth: 2, backgroundColor: '#f0fdf4' },
                ]}
              >
                <View style={styles.ticketCardHeader}>
                  <View>
                    <Text style={styles.ticketNumberText}>{t.ticketNumber}</Text>
                    <Text style={styles.ticketTableText}>
                      Table {t.tableNumber} • {t.station} Station
                    </Text>
                  </View>
                  <View style={[styles.kotBadge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.kotBadgeText, { color: badge.text }]}>
                      {badge.label}
                    </Text>
                  </View>
                </View>

                <View style={styles.ticketItemsList}>
                  {t.items.map((item, idx) => (
                    <Text key={idx} style={styles.ticketItemText}>
                      • {item.quantity}x {item.name}
                    </Text>
                  ))}
                </View>

                {isReady && (
                  <TouchableOpacity
                    style={styles.serveButton}
                    onPress={() =>
                      setTickets((prev) =>
                        prev.map((tk) =>
                          tk.id === t.id ? { ...tk, status: KotStatus.SERVED } : tk
                        )
                      )
                    }
                  >
                    <Text style={styles.serveButtonText}>Mark Served to Guest</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* Selected Table Action Drawer (48dp Touch Targets) */}
      {selectedTable && (
        <View style={styles.drawer}>
          <Text style={styles.drawerTitle}>
            Table {selectedTable.number} • {selectedTable.floor}
          </Text>
          <View style={styles.drawerButtons}>
            {selectedTable.status === TableStatus.FREE ? (
              <TouchableOpacity
                style={[styles.actionBtn, styles.primaryBtn]}
                onPress={() => handleSeatTable(selectedTable.id)}
              >
                <Text style={styles.primaryBtnText}>Seat Guests & Take Order</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.actionBtn, styles.dangerBtn]}
                onPress={() => handleFreeTable(selectedTable.id)}
              >
                <Text style={styles.dangerBtnText}>Free Table</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.actionBtn, styles.cancelBtn]}
              onPress={() => setSelectedTable(null)}
            >
              <Text style={styles.cancelBtnText}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  branchTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
  },
  tabContainer: {
    flexDirection: 'row',
    marginTop: 12,
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    padding: 3,
  },
  tabButton: {
    flex: 1,
    height: 48, // 48dp touch target
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  tabButtonActive: {
    backgroundColor: '#0f172a',
  },
  tabButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b',
  },
  tabButtonTextActive: {
    color: '#ffffff',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tableCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1.5,
    minHeight: 110,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  selectedCard: {
    borderWidth: 2,
    backgroundColor: '#f1f5f9',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tableNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0f172a',
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  cardFooter: {
    marginTop: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  capacityText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  floorText: {
    fontSize: 11,
    color: '#94a3b8',
  },
  sectionHeader: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#0f172a',
    marginBottom: 12,
  },
  ticketCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  ticketCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  ticketNumberText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#0f172a',
    fontFamily: 'monospace',
  },
  ticketTableText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  kotBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  kotBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  ticketItemsList: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  ticketItemText: {
    fontSize: 13,
    color: '#334155',
    marginBottom: 4,
  },
  serveButton: {
    marginTop: 10,
    backgroundColor: '#16a34a',
    height: 48, // 48dp Touch Target
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  serveButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 13,
  },
  drawer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 8,
  },
  drawerTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#0f172a',
    marginBottom: 14,
  },
  drawerButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    height: 48, // 48dp Android Touch Target (PRD non-negotiable)
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtn: {
    backgroundColor: '#0f172a',
  },
  primaryBtnText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  dangerBtn: {
    backgroundColor: '#fee2e2',
  },
  dangerBtnText: {
    color: '#dc2626',
    fontWeight: 'bold',
    fontSize: 14,
  },
  cancelBtn: {
    backgroundColor: '#f1f5f9',
    maxWidth: 90,
  },
  cancelBtnText: {
    color: '#475569',
    fontWeight: '600',
    fontSize: 14,
  },
});
