import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { TableStatus } from '@rms/constants';

interface MobileTable {
  id: string;
  number: string;
  capacity: number;
  status: TableStatus;
  floor: string;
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

export default function MobileHomeScreen() {
  const [tables, setTables] = useState<MobileTable[]>(initialTables);
  const [selectedTable, setSelectedTable] = useState<MobileTable | null>(null);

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

  const handleSeatTable = (tableId: string) => {
    setTables((prev) =>
      prev.map((t) => (t.id === tableId ? { ...t, status: TableStatus.OCCUPIED } : t))
    );
    setSelectedTable(null);
  };

  const handleFreeTable = (tableId: string) => {
    setTables((prev) =>
      prev.map((t) => (t.id === tableId ? { ...t, status: TableStatus.FREE } : t))
    );
    setSelectedTable(null);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.branchTitle}>Spice Garden — Main Branch</Text>
        <Text style={styles.subtitle}>Select a table to start an order or manage floor</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.grid}>
          {tables.map((table) => {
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
  scrollContent: {
    padding: 16,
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
