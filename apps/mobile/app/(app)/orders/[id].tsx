import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useOrderDetailQuery } from '../../../src/hooks/useRestaurantQueries';
import { useAuth } from '../../../src/context/AuthContext';
import { OrderStatus } from '@rms/constants';

export default function OrderStatusScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { formatMoney } = useAuth();

  const { data: order, isLoading, isError, refetch } = useOrderDetailQuery(id || null);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0284c7" />
          <Text style={styles.loadingText}>Fetching order confirmation...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (isError || !order) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerContainer}>
          <Text style={styles.errorTitle}>Order Not Found</Text>
          <Text style={styles.errorSubtitle}>
            Unable to load order #{id?.slice(0, 8)}.
          </Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => refetch()}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const orderNumber = order.orderNumber || `ORD-${order.id?.slice(0, 6)}`;
  const status: OrderStatus = order.status || OrderStatus.PLACED;

  const getStatusColor = (st: OrderStatus) => {
    switch (st) {
      case OrderStatus.PLACED:
        return { bg: '#e0f2fe', text: '#0284c7', label: 'SENT TO KITCHEN' };
      case OrderStatus.PREPARING:
        return { bg: '#ffedd5', text: '#ea580c', label: 'PREPARING' };
      case OrderStatus.READY:
        return { bg: '#dcfce7', text: '#16a34a', label: 'READY TO SERVE' };
      case OrderStatus.SERVED:
        return { bg: '#f1f5f9', text: '#475569', label: 'SERVED' };
      case OrderStatus.CLOSED:
        return { bg: '#e2e8f0', text: '#1e293b', label: 'CLOSED / SETTLED' };
      default:
        return { bg: '#f1f5f9', text: '#64748b', label: st };
    }
  };

  const statusBadge = getStatusColor(status);

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Success Confirmation Card */}
        <View style={styles.heroCard}>
          <View style={styles.successIcon}>
            <Text style={styles.successCheck}>✓</Text>
          </View>
          <Text style={styles.heroTitle}>Order Dispatched!</Text>
          <Text style={styles.heroNumber}>{orderNumber}</Text>
          <View style={[styles.statusPill, { backgroundColor: statusBadge.bg }]}>
            <Text style={[styles.statusPillText, { color: statusBadge.text }]}>
              {statusBadge.label}
            </Text>
          </View>
          <Text style={styles.heroNotice}>
            KOT tickets have been generated and routed to the kitchen display.
          </Text>
        </View>

        {/* Server-Authoritative Financial Totals (Rule #1, Rule #3) */}
        <View style={styles.financeCard}>
          <Text style={styles.financeTitle}>Server Financial Summary</Text>
          <View style={styles.financeRow}>
            <Text style={styles.financeLabel}>Items Subtotal</Text>
            <Text style={styles.financeValue}>
              {formatMoney(order.subtotal || 0)}
            </Text>
          </View>
          <View style={styles.financeRow}>
            <Text style={styles.financeLabel}>GST / Taxes</Text>
            <Text style={styles.financeValue}>
              {formatMoney(order.taxTotal || 0)}
            </Text>
          </View>
          {order.serviceCharge ? (
            <View style={styles.financeRow}>
              <Text style={styles.financeLabel}>Service Charge</Text>
              <Text style={styles.financeValue}>
                {formatMoney(order.serviceCharge)}
              </Text>
            </View>
          ) : null}
          <View style={styles.divider} />
          <View style={styles.grandTotalRow}>
            <Text style={styles.grandTotalLabel}>Grand Total</Text>
            <Text style={styles.grandTotalValue}>
              {formatMoney(order.grandTotal || 0)}
            </Text>
          </View>
          <Text style={styles.authoritativeStamp}>
            ✓ Server-authoritative calculation in integer paise (Rule #1 & #3)
          </Text>
        </View>

        {/* Ordered Items Snapshot */}
        <View style={styles.itemsCard}>
          <Text style={styles.cardHeaderTitle}>Items in this Order</Text>
          <View style={styles.itemsList}>
            {(order.items || []).map((it: any, idx: number) => (
              <View key={idx} style={[styles.itemRow, idx > 0 && styles.itemRowBorder]}>
                <View style={styles.itemLeft}>
                  <Text style={styles.itemQty}>{it.quantity}x</Text>
                  <View>
                    <Text style={styles.itemName}>
                      {it.nameSnapshot || it.name}
                    </Text>
                    {(it.modifiers || it.modifiersSnapshot || []).map((mod: any, mIdx: number) => (
                      <Text key={mIdx} style={styles.itemModText}>
                        + {mod.optionName || mod.name}
                      </Text>
                    ))}
                    {it.notes ? (
                      <Text style={styles.itemNotesText}>Note: {it.notes}</Text>
                    ) : null}
                  </View>
                </View>
                <Text style={styles.itemPrice}>
                  {formatMoney((it.priceSnapshot || it.priceInPaise || 0) * it.quantity)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Bottom Navigation Actions */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.viewBillBtn}
          onPress={() => router.push(`/(app)/orders/${id}/bill`)}
          activeOpacity={0.8}
        >
          <Text style={styles.viewBillBtnText}>🧾 View Bill Breakdown</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.backFloorBtn}
          onPress={() => router.replace('/(app)/tables')}
          activeOpacity={0.8}
        >
          <Text style={styles.backFloorBtnText}>← Back to Floor</Text>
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
  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  errorSubtitle: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 16,
  },
  retryBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
    gap: 16,
  },
  heroCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  successIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  successCheck: {
    color: '#16a34a',
    fontSize: 32,
    fontWeight: '900',
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
  },
  heroNumber: {
    fontSize: 15,
    fontWeight: '700',
    color: '#64748b',
    marginTop: 4,
  },
  statusPill: {
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroNotice: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 18,
  },
  financeCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  financeTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 12,
  },
  financeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
  },
  financeLabel: {
    fontSize: 14,
    color: '#64748b',
  },
  financeValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 10,
  },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  grandTotalLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  grandTotalValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0284c7',
  },
  authoritativeStamp: {
    fontSize: 11,
    color: '#15803d',
    fontWeight: '600',
    marginTop: 10,
    textAlign: 'center',
  },
  itemsCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardHeaderTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 12,
  },
  itemsList: {
    gap: 10,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  itemRowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#f8fafc',
    paddingTop: 10,
  },
  itemLeft: {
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
  itemModText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  itemNotesText: {
    fontSize: 12,
    color: '#ea580c',
    fontStyle: 'italic',
    marginTop: 2,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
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
    flexDirection: 'row',
    gap: 10,
  },
  viewBillBtn: {
    flex: 1,
    height: 52,
    backgroundColor: '#f0f9ff',
    borderWidth: 1.5,
    borderColor: '#0284c7',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewBillBtnText: {
    color: '#0284c7',
    fontSize: 14,
    fontWeight: '700',
  },
  backFloorBtn: {
    flex: 1,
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
  backFloorBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
});
