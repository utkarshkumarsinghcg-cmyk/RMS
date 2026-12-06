import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TableStatus } from '@rms/constants';
import { useTablesQuery } from '../../../src/hooks/useRestaurantQueries';

export default function TablesScreen() {
  const router = useRouter();
  const { data: serverTables, isLoading, isError, error, refetch, isRefetching } = useTablesQuery();
  const [selectedFloor, setSelectedFloor] = useState<string>('All');

  const tables = useMemo(() => {
    return Array.isArray(serverTables) ? serverTables : [];
  }, [serverTables]);

  const floors = useMemo(() => {
    const list = ['All'];
    tables.forEach((t: any) => {
      const f = t.floor || 'Main Floor';
      if (!list.includes(f)) list.push(f);
    });
    return list;
  }, [tables]);

  const filteredTables = useMemo(() => {
    if (selectedFloor === 'All') return tables;
    return tables.filter((t: any) => (t.floor || 'Main Floor') === selectedFloor);
  }, [tables, selectedFloor]);

  const getStatusColor = (status: TableStatus | string) => {
    switch (status) {
      case TableStatus.FREE:
        return { bg: '#dcfce7', text: '#15803d', border: '#86efac' };
      case TableStatus.OCCUPIED:
        return { bg: '#dbeafe', text: '#1d4ed8', border: '#93c5fd' };
      case TableStatus.BILL_REQUESTED:
        return { bg: '#fef3c7', text: '#b45309', border: '#fcd34d' };
      default:
        return { bg: '#f1f5f9', text: '#64748b', border: '#cbd5e1' };
    }
  };

  const freeCount = tables.filter((t: any) => t.status === TableStatus.FREE).length;
  const occupiedCount = tables.filter((t: any) => t.status === TableStatus.OCCUPIED).length;
  const billCount = tables.filter((t: any) => t.status === TableStatus.BILL_REQUESTED).length;

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      {/* Floor Filter Bar */}
      <View style={styles.filterSection}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.floorPills}>
          {floors.map((floor) => (
            <TouchableOpacity
              key={floor}
              style={[styles.floorPill, selectedFloor === floor && styles.activeFloorPill]}
              onPress={() => setSelectedFloor(floor)}
              activeOpacity={0.7}
            >
              <Text style={[styles.floorPillText, selectedFloor === floor && styles.activeFloorPillText]}>
                {floor}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Occupancy Legend Strip */}
      <View style={styles.legendStrip}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#22c55e' }]} />
          <Text style={styles.legendText}>Free ({freeCount})</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#3b82f6' }]} />
          <Text style={styles.legendText}>Occupied ({occupiedCount})</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#eab308' }]} />
          <Text style={styles.legendText}>Bill Req. ({billCount})</Text>
        </View>
      </View>

      {/* Main Content */}
      {isLoading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0284c7" />
          <Text style={styles.loadingText}>Loading floor tables...</Text>
        </View>
      ) : isError ? (
        <View style={styles.centerContainer}>
          <Text style={styles.errorTitle}>Could not load live tables</Text>
          <Text style={styles.errorSubtitle}>{(error as any)?.message || 'Check API connection'}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => refetch()}>
            <Text style={styles.retryBtnText}>Retry Connection</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollList}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} />
          }
        >
          <View style={styles.grid}>
            {filteredTables.map((table: any) => {
              const id = table._id || table.id;
              const colors = getStatusColor(table.status);

              return (
                <TouchableOpacity
                  key={id}
                  style={[
                    styles.tableCard,
                    {
                      backgroundColor: colors.bg,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => router.push(`/(app)/tables/${id}`)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.tableNumber, { color: colors.text }]}>
                    {table.number}
                  </Text>
                  <Text style={styles.capacityText}>{table.capacity} Seats</Text>
                  <View style={styles.statusBadge}>
                    <Text style={[styles.statusText, { color: colors.text }]}>
                      {table.status.replace('_', ' ')}
                    </Text>
                  </View>
                  <Text style={styles.floorLabel}>{table.floor || 'Main Floor'}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  filterSection: {
    backgroundColor: '#ffffff',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  floorPills: {
    paddingHorizontal: 16,
    gap: 8,
  },
  floorPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    minHeight: 38,
    justifyContent: 'center',
  },
  activeFloorPill: {
    backgroundColor: '#0284c7',
  },
  floorPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  activeFloorPillText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  legendStrip: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  scrollList: {
    padding: 16,
    paddingBottom: 32,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tableCard: {
    width: '30.5%',
    minHeight: 112,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  tableNumber: {
    fontSize: 18,
    fontWeight: '800',
  },
  capacityText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  statusBadge: {
    marginTop: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: '#ffffff',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  floorLabel: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 4,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  errorSubtitle: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 16,
  },
  retryBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 14,
  },
});
