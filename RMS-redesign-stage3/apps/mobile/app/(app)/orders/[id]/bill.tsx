import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useOrderDetailQuery, useOrderInvoiceQuery, useUpdateTableStatusMutation } from '../../../../src/hooks/useRestaurantQueries';
import { useAuth } from '../../../../src/context/AuthContext';

export default function BillPreviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { business, formatMoney } = useAuth();

  const { data: order, isLoading: isOrderLoading, refetch: refetchOrder } = useOrderDetailQuery(id || null);
  const { data: invoice, isLoading: isInvoiceLoading, refetch: refetchInvoice } = useOrderInvoiceQuery(id || null);
  const updateTableMutation = useUpdateTableStatusMutation();

  const [isRequesting, setIsRequesting] = useState(false);

  const isLoading = isOrderLoading || isInvoiceLoading;

  const handleRequestSettlement = async () => {
    if (!order?.tableId) {
      Alert.alert('Notice', 'This order is not associated with a dine-in table.');
      return;
    }

    try {
      setIsRequesting(true);
      await updateTableMutation.mutateAsync({
        tableId: typeof order.tableId === 'string' ? order.tableId : (order.tableId.id || order.tableId._id),
        status: 'bill_requested',
      });
      Alert.alert(
        'Bill Requested',
        `Table status changed to BILL_REQUESTED. The cashier and floor display have been alerted in real time.`
      );
      refetchOrder();
    } catch (err: any) {
      Alert.alert('Action Failed', err.message || 'Could not update table status');
    } finally {
      setIsRequesting(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Fetching authoritative bill totals...</Text>
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorTitle}>Order Not Found</Text>
        <Text style={styles.errorSub}>The requested order could not be loaded.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Authoritative values from invoice (if checked out) or order (persisted integer paise)
  const subtotalPaise = invoice ? invoice.subtotal : order.subtotal || 0;
  const taxPaise = invoice ? invoice.taxTotal : order.taxTotal || 0;
  const serviceChargePaise = invoice ? invoice.serviceCharge || 0 : order.serviceCharge || 0;
  const discountPaise = invoice ? invoice.discountTotal || 0 : order.discountTotal || 0;
  const grandTotalPaise = invoice ? invoice.grandTotal : order.grandTotal || 0;

  const paymentStatus = invoice?.status?.toUpperCase() || (order.status === 'closed' ? 'PAID' : 'UNPAID');
  const isSettled = paymentStatus === 'PAID' || paymentStatus === 'SETTLED' || order.status === 'closed';

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {/* Receipt Header Card */}
        <View style={styles.billHeaderCard}>
          <Text style={styles.billHeaderBrand}>RMS RESTAURANT & BAR</Text>
          <Text style={styles.billHeaderSub}>Official Guest Bill Preview</Text>

          <View style={styles.billMetaGrid}>
            <View style={styles.metaCol}>
              <Text style={styles.metaLabel}>ORDER NUMBER</Text>
              <Text style={styles.metaValue}>{order.orderNumber || (order.id || order._id)?.slice(-6)}</Text>
            </View>
            <View style={styles.metaCol}>
              <Text style={styles.metaLabel}>TABLE</Text>
              <Text style={styles.metaValue}>
                {order.tableId?.number ? `Table ${order.tableId.number}` : 'Dine-In'}
              </Text>
            </View>
          </View>

          {/* Payment Status Pill */}
          <View
            style={[
              styles.statusBadge,
              isSettled ? styles.statusSettled : styles.statusUnpaid,
            ]}
          >
            <Text
              style={[
                styles.statusBadgeText,
                isSettled ? styles.statusTextSettled : styles.statusTextUnpaid,
              ]}
            >
              {isSettled ? '✓ PAYMENT SETTLED' : '⏳ PENDING CASHIER SETTLEMENT'}
            </Text>
          </View>
        </View>

        {/* Itemized Line Items */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Itemized Consumption</Text>
          <View style={styles.divider} />

          {order.items?.map((item: any, idx: number) => {
            const unitPrice = item.priceInPaise ?? item.priceSnapshot ?? 0;
            const itemTotal = unitPrice * item.quantity;
            const itemModifiers = item.modifiers ?? item.modifiersSnapshot ?? [];

            return (
              <View key={item.id || item._id || idx} style={styles.lineItemRow}>
                <View style={styles.lineItemLeft}>
                  <Text style={styles.lineItemName}>
                    {item.quantity}x {item.nameSnapshot || item.name}
                  </Text>
                  {itemModifiers.length > 0 && (
                    <Text style={styles.lineItemMods}>
                      + {itemModifiers.map((m: any) => m.optionName || m.name).join(', ')}
                    </Text>
                  )}
                  {item.notes ? (
                    <Text style={styles.lineItemNotes}>Note: {item.notes}</Text>
                  ) : null}
                </View>
                <Text style={styles.lineItemPrice}>{formatMoney(itemTotal)}</Text>
              </View>
            );
          })}
        </View>

        {/* Server Authoritative Totals (Rule #1, Rule #3) */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Authoritative Totals ({business?.currency || 'INR'})</Text>
          <View style={styles.divider} />

          <View style={styles.calcRow}>
            <Text style={styles.calcLabel}>Food &amp; Beverage Subtotal</Text>
            <Text style={styles.calcValue}>{formatMoney(subtotalPaise)}</Text>
          </View>

          <View style={styles.calcRow}>
            <Text style={styles.calcLabel}>GST / Applicable Taxes</Text>
            <Text style={styles.calcValue}>{formatMoney(taxPaise)}</Text>
          </View>

          {serviceChargePaise > 0 && (
            <View style={styles.calcRow}>
              <Text style={styles.calcLabel}>Service Charge</Text>
              <Text style={styles.calcValue}>{formatMoney(serviceChargePaise)}</Text>
            </View>
          )}

          {discountPaise > 0 && (
            <View style={styles.calcRow}>
              <Text style={styles.calcLabelDiscount}>Discounts Applied</Text>
              <Text style={styles.calcValueDiscount}>-{formatMoney(discountPaise)}</Text>
            </View>
          )}

          <View style={styles.totalDivider} />

          <View style={styles.grandTotalRow}>
            <Text style={styles.grandTotalLabel}>GRAND TOTAL</Text>
            <Text style={styles.grandTotalAmount}>{formatMoney(grandTotalPaise)}</Text>
          </View>
          <Text style={styles.integerPaiseNotice}>
            Stored accurately as {grandTotalPaise} integer paise (Rule #3)
          </Text>
        </View>

        {/* Primary Actions */}
        {!isSettled && (
          <TouchableOpacity
            style={[styles.actionBtn, isRequesting && styles.btnDisabled]}
            onPress={handleRequestSettlement}
            disabled={isRequesting}
          >
            {isRequesting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.actionBtnText}>📢 Request Cashier Settlement</Text>
            )}
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() => router.push(`/(app)/orders/${order.id || order._id}`)}
        >
          <Text style={styles.secondaryBtnText}>View KOT Tracking & Timeline</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#ffffff',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: '#64748b',
    fontWeight: '500',
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 8,
  },
  errorSub: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 20,
  },
  backBtn: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    backgroundColor: '#0284c7',
    borderRadius: 8,
  },
  backBtnText: {
    color: '#ffffff',
    fontWeight: '600',
  },
  billHeaderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 16,
  },
  billHeaderBrand: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 1.5,
    color: '#0f172a',
  },
  billHeaderSub: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
    marginBottom: 16,
  },
  billMetaGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  metaCol: {
    alignItems: 'center',
  },
  metaLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
    letterSpacing: 0.5,
  },
  metaValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 2,
  },
  statusBadge: {
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    width: '100%',
    alignItems: 'center',
  },
  statusSettled: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  statusUnpaid: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  statusBadgeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  statusTextSettled: {
    color: '#16a34a',
  },
  statusTextUnpaid: {
    color: '#d97706',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 8,
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginBottom: 12,
  },
  lineItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  lineItemLeft: {
    flex: 1,
    paddingRight: 12,
  },
  lineItemName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
  },
  lineItemMods: {
    fontSize: 12,
    color: '#0284c7',
    marginTop: 2,
  },
  lineItemNotes: {
    fontSize: 12,
    color: '#64748b',
    fontStyle: 'italic',
    marginTop: 2,
  },
  lineItemPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  calcRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  calcLabel: {
    fontSize: 13,
    color: '#64748b',
  },
  calcValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
  },
  calcLabelDiscount: {
    fontSize: 13,
    color: '#16a34a',
    fontWeight: '600',
  },
  calcValueDiscount: {
    fontSize: 14,
    fontWeight: '700',
    color: '#16a34a',
  },
  totalDivider: {
    height: 2,
    backgroundColor: '#0f172a',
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
    letterSpacing: 0.5,
  },
  grandTotalAmount: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0284c7',
  },
  integerPaiseNotice: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 6,
    textAlign: 'right',
  },
  actionBtn: {
    backgroundColor: '#0284c7',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
    minHeight: 52,
    justifyContent: 'center',
  },
  actionBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  secondaryBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '600',
  },
});
