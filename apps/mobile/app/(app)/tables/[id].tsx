import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TableStatus } from '@rms/constants';
import {
  useTableDetailQuery,
  useTableOrdersQuery,
  useUpdateTableStatusMutation,
} from '../../../src/hooks/useRestaurantQueries';
import { useCart } from '../../../src/context/CartContext';
import { useAuth } from '../../../src/context/AuthContext';

export default function TableDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { setActiveTable } = useCart();
  const { formatMoney } = useAuth();

  const { data: table, isLoading: isTableLoading, refetch: refetchTable } = useTableDetailQuery(id || null);
  const { data: orders, isLoading: isOrdersLoading, refetch: refetchOrders } = useTableOrdersQuery(id || null);
  const updateStatusMutation = useUpdateTableStatusMutation();

  const activeOrder = Array.isArray(orders) && orders.length > 0 ? orders[0] : null;

  const handleStatusChange = (newStatus: TableStatus) => {
    if (!id) return;
    updateStatusMutation.mutate(
      { tableId: id, status: newStatus },
      {
        onSuccess: () => {
          refetchTable();
          refetchOrders();
        },
        onError: (err: any) => {
          Alert.alert('Status Error', err?.message || 'Could not update table status');
        },
      }
    );
  };

  const handleTakeOrder = () => {
    if (!table) return;
    setActiveTable(id, table.number);
    router.push('/(app)/menu');
  };

  if (isTableLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Loading table details...</Text>
      </View>
    );
  }

  const tableNumber = table?.number || `T-${id?.substring(0, 2)}`;
  const tableCapacity = table?.capacity || 4;
  const tableFloor = table?.floor || 'Main Floor';
  const tableStatus = table?.status || TableStatus.FREE;

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Table Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroHeader}>
            <View>
              <Text style={styles.heroNumber}>{tableNumber}</Text>
              <Text style={styles.heroSub}>{tableFloor} • {tableCapacity} Guests Capacity</Text>
            </View>
            <View
              style={[
                styles.statusBadge,
                tableStatus === TableStatus.FREE && styles.badgeFree,
                tableStatus === TableStatus.OCCUPIED && styles.badgeOccupied,
                tableStatus === TableStatus.BILL_REQUESTED && styles.badgeBill,
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  tableStatus === TableStatus.FREE && styles.textFree,
                  tableStatus === TableStatus.OCCUPIED && styles.textOccupied,
                  tableStatus === TableStatus.BILL_REQUESTED && styles.textBill,
                ]}
              >
                {tableStatus.replace('_', ' ').toUpperCase()}
              </Text>
            </View>
          </View>

          {/* Quick Status Action Buttons */}
          <View style={styles.statusActionRow}>
            {tableStatus === TableStatus.FREE && (
              <TouchableOpacity
                style={[styles.statusBtn, styles.btnOccupied]}
                onPress={() => handleStatusChange(TableStatus.OCCUPIED)}
                disabled={updateStatusMutation.isPending}
                activeOpacity={0.7}
              >
                <Text style={styles.btnTextWhite}>Seat Guests (Occupied)</Text>
              </TouchableOpacity>
            )}

            {tableStatus === TableStatus.OCCUPIED && (
              <TouchableOpacity
                style={[styles.statusBtn, styles.btnBill]}
                onPress={() => handleStatusChange(TableStatus.BILL_REQUESTED)}
                disabled={updateStatusMutation.isPending}
                activeOpacity={0.7}
              >
                <Text style={styles.btnTextDark}>Request Bill</Text>
              </TouchableOpacity>
            )}

            {tableStatus !== TableStatus.FREE && (
              <TouchableOpacity
                style={[styles.statusBtn, styles.btnFree]}
                onPress={() => handleStatusChange(TableStatus.FREE)}
                disabled={updateStatusMutation.isPending}
                activeOpacity={0.7}
              >
                <Text style={styles.btnTextFree}>Free Table</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Active Order Details */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Active Order</Text>
            {activeOrder && (
              <Text style={styles.orderNumber}>
                #{activeOrder.orderNumber || (activeOrder.id || activeOrder._id)?.substring(0, 6)}
              </Text>
            )}
          </View>

          {isOrdersLoading ? (
            <ActivityIndicator size="small" color="#0284c7" style={{ marginVertical: 20 }} />
          ) : activeOrder ? (
            <View style={styles.orderCard}>
              <View style={styles.orderMeta}>
                <Text style={styles.orderStatusPill}>
                  {activeOrder.status?.toUpperCase() || 'PLACED'}
                </Text>
                <Text style={styles.orderTotal}>
                  {formatMoney(activeOrder.grandTotal || 0)}
                </Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.itemsList}>
                {(activeOrder.items || []).map((it: any, idx: number) => (
                  <View key={idx} style={styles.itemRow}>
                    <View style={styles.itemMain}>
                      <Text style={styles.itemQty}>{it.quantity}x</Text>
                      <View>
                        <Text style={styles.itemName}>{it.nameSnapshot || it.name}</Text>
                        {(it.modifiers ?? it.modifiersSnapshot ?? []).map((mod: any, mIdx: number) => (
                          <Text key={mIdx} style={styles.itemMod}>
                            + {mod.optionName || mod.name}
                          </Text>
                        ))}
                      </View>
                    </View>
                    <Text style={styles.itemPrice}>
                      {formatMoney((it.priceInPaise ?? it.priceSnapshot ?? 0) * it.quantity)}
                    </Text>
                  </View>
                ))}
              </View>

              <TouchableOpacity
                style={{
                  marginTop: 14,
                  paddingVertical: 10,
                  backgroundColor: '#f0f9ff',
                  borderRadius: 8,
                  alignItems: 'center',
                  borderWidth: 1,
                  borderColor: '#bae6fd',
                }}
                onPress={() => router.push(`/(app)/orders/${activeOrder.id || activeOrder._id}/bill`)}
              >
                <Text style={{ color: '#0284c7', fontWeight: '700', fontSize: 13 }}>
                  🧾 View Bill & Request Checkout &rarr;
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.emptyOrderCard}>
              <Text style={styles.emptyTitle}>No Active Order</Text>
              <Text style={styles.emptySubtitle}>
                This table is ready for taking a new guest order.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Floating Bottom Primary Button */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.primaryActionBtn}
          onPress={handleTakeOrder}
          activeOpacity={0.8}
        >
          <Text style={styles.primaryActionBtnText}>
            {activeOrder ? '+ Add More Items' : '🍽 Take Order (Browse Menu)'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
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
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
  },
  heroCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  heroNumber: {
    fontSize: 26,
    fontWeight: '900',
    color: '#0f172a',
  },
  heroSub: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 3,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  badgeFree: {
    backgroundColor: '#dcfce7',
  },
  badgeOccupied: {
    backgroundColor: '#dbeafe',
  },
  badgeBill: {
    backgroundColor: '#fef3c7',
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  textFree: {
    color: '#15803d',
  },
  textOccupied: {
    color: '#1d4ed8',
  },
  textBill: {
    color: '#b45309',
  },
  statusActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statusBtn: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnOccupied: {
    backgroundColor: '#1d4ed8',
  },
  btnBill: {
    backgroundColor: '#f59e0b',
  },
  btnFree: {
    backgroundColor: '#f1f5f9',
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
  },
  btnTextWhite: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  btnTextDark: {
    color: '#0f172a',
    fontSize: 13,
    fontWeight: '700',
  },
  btnTextFree: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '700',
  },
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  orderNumber: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  orderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  orderMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderStatusPill: {
    backgroundColor: '#e0f2fe',
    color: '#0369a1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    fontSize: 11,
    fontWeight: '800',
  },
  orderTotal: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0f172a',
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 12,
  },
  itemsList: {
    gap: 10,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  itemMain: {
    flexDirection: 'row',
    gap: 10,
    flex: 1,
  },
  itemQty: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0284c7',
  },
  itemName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  itemMod: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  emptyOrderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  primaryActionBtn: {
    height: 52,
    backgroundColor: '#0284c7',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryActionBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
});
