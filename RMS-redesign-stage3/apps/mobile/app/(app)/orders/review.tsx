import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useCart } from '../../../src/context/CartContext';
import { useAuth } from '../../../src/context/AuthContext';
import { useCreateOrderMutation } from '../../../src/hooks/useRestaurantQueries';

export default function OrderReviewScreen() {
  const router = useRouter();
  const { formatMoney } = useAuth();
  const {
    activeTableId,
    activeTableNumber,
    items,
    itemCount,
    subtotalInPaise,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const createOrderMutation = useCreateOrderMutation();

  // Order-level notes
  const [orderNotes, setOrderNotes] = useState('');

  // Stable Idempotency Key generated once for this draft session (Rule #10)
  const [idempotencyKey] = useState(
    () => `mob_ord_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`
  );

  const [sendError, setSendError] = useState<string | null>(null);

  const handleSendToKitchen = async () => {
    if (items.length === 0) {
      Alert.alert('Empty Order', 'Please add items to your order before sending to kitchen.');
      return;
    }

    setSendError(null);

    const payload = {
      tableId: activeTableId || undefined,
      orderType: 'dine_in',
      idempotencyKey,
      notes: orderNotes.trim() || undefined,
      items: items.map((it) => ({
        menuItemId: it.menuItemId,
        quantity: it.quantity,
        modifiers: it.modifiers.map((m) => ({
          modifierGroupId: m.groupId,
          name: m.groupName,
          optionName: m.optionName,
        })),
        notes: it.notes || undefined,
      })),
    };

    try {
      const createdOrder = await createOrderMutation.mutateAsync(payload);
      clearCart();
      const orderId = createdOrder.id || createdOrder._id;
      router.replace(`/(app)/orders/${orderId}`);
    } catch (err: any) {
      setSendError(
        err?.message ||
          'Failed to connect to kitchen dispatch server. You can safely retry without duplicate tickets.'
      );
    }
  };

  const handleCancelDraft = () => {
    Alert.alert(
      'Discard Order Draft?',
      'Are you sure you want to discard this draft? All selected items will be cleared.',
      [
        { text: 'Keep Editing', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            clearCart();
            router.back();
          },
        },
      ]
    );
  };

  if (items.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>Order is Empty</Text>
          <Text style={styles.emptySubtitle}>
            No items in draft for Table {activeTableNumber || 'T-01'}.
          </Text>
          <TouchableOpacity
            style={styles.browseMenuBtn}
            onPress={() => router.replace('/(app)/menu')}
          >
            <Text style={styles.browseMenuBtnText}>← Browse Menu</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      {/* Table & Order Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Review & Send to Kitchen</Text>
          <Text style={styles.subtitle}>
            Table: <Text style={styles.boldText}>{activeTableNumber || 'T-01'}</Text> • Dine In • {itemCount} Items
          </Text>
        </View>
        <TouchableOpacity
          style={styles.discardBtn}
          onPress={handleCancelDraft}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.discardBtnText}>Discard</Text>
        </TouchableOpacity>
      </View>

      {/* Network Error / Offline Retry Banner */}
      {sendError && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorTitle}>⚠ Network or Server Interruption</Text>
          <Text style={styles.errorText}>{sendError}</Text>
          <Text style={styles.idempotencyNotice}>
            Protected by Idempotency Key: {idempotencyKey.slice(0, 18)}...
          </Text>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Items List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Order Items</Text>
          <View style={styles.itemsCard}>
            {items.map((it, idx) => (
              <View
                key={it.draftId}
                style={[styles.itemRow, idx > 0 && styles.itemRowBorder]}
              >
                <View style={styles.itemDetails}>
                  <Text style={styles.itemName}>{it.name}</Text>
                  {it.modifiers.map((m, mIdx) => (
                    <Text key={mIdx} style={styles.itemModifier}>
                      + {m.optionName}{' '}
                      {m.priceInPaise > 0
                        ? `(${formatMoney(m.priceInPaise)})`
                        : ''}
                    </Text>
                  ))}
                  {it.notes ? (
                    <Text style={styles.itemNotes}>Note: {it.notes}</Text>
                  ) : null}
                  <Text style={styles.itemLineTotal}>
                    {formatMoney(it.lineTotalInPaise)}
                  </Text>
                </View>

                {/* Quantity Stepper & Remove */}
                <View style={styles.stepperContainer}>
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => updateQuantity(it.draftId, -1)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.stepBtnText}>−</Text>
                  </TouchableOpacity>
                  <Text style={styles.qtyText}>{it.quantity}</Text>
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => updateQuantity(it.draftId, 1)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.stepBtnText}>+</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.removeBtn}
                    onPress={() => removeItem(it.draftId)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.removeBtnText}>✕</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Order-level Special Instructions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Order Instructions / Notes</Text>
          <TextInput
            style={styles.orderNotesInput}
            placeholder="e.g. Rush order, VIP guests, serve beverages first"
            placeholderTextColor="#94a3b8"
            value={orderNotes}
            onChangeText={setOrderNotes}
            multiline
            numberOfLines={2}
          />
        </View>

        {/* Financial Transparency Notice (Rule #1, Rule #3) */}
        <View style={styles.pricingNoticeCard}>
          <View style={styles.pricingRow}>
            <Text style={styles.pricingLabel}>Estimated Items Subtotal</Text>
            <Text style={styles.pricingValue}>
              {formatMoney(subtotalInPaise)}
            </Text>
          </View>
          <Text style={styles.serverAuthorityNote}>
            * Exact applicable taxes (CGST/SGST/VAT) and final grand total are
            calculated authoritatively by the backend upon kitchen dispatch.
          </Text>
        </View>
      </ScrollView>

      {/* Floating Bottom Send Button */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[
            styles.sendButton,
            createOrderMutation.isPending && styles.buttonDisabled,
            sendError ? styles.sendButtonRetry : null,
          ]}
          onPress={handleSendToKitchen}
          disabled={createOrderMutation.isPending}
          activeOpacity={0.8}
        >
          {createOrderMutation.isPending ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <Text style={styles.sendButtonText}>
              {sendError
                ? '🔄 Safe Retry Send (Idempotent)'
                : '🚀 Send to Kitchen (Dispatch KOT)'}
            </Text>
          )}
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
  },
  boldText: {
    color: '#0f172a',
    fontWeight: '700',
  },
  discardBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  discardBtnText: {
    color: '#dc2626',
    fontSize: 13,
    fontWeight: '600',
  },
  errorBanner: {
    margin: 16,
    marginBottom: 0,
    backgroundColor: '#fee2e2',
    borderWidth: 1.5,
    borderColor: '#fca5a5',
    borderRadius: 12,
    padding: 14,
  },
  errorTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#b91c1c',
    marginBottom: 4,
  },
  errorText: {
    fontSize: 13,
    color: '#7f1d1d',
    lineHeight: 18,
  },
  idempotencyNotice: {
    fontSize: 11,
    color: '#991b1b',
    marginTop: 6,
    fontFamily: 'monospace',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
    gap: 16,
  },
  section: {},
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
  },
  itemsCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  itemRowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  itemDetails: {
    flex: 1,
    paddingRight: 12,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  itemModifier: {
    fontSize: 12,
    color: '#0284c7',
    marginTop: 2,
  },
  itemNotes: {
    fontSize: 12,
    color: '#ea580c',
    fontStyle: 'italic',
    marginTop: 2,
  },
  itemLineTotal: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 4,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0f172a',
  },
  qtyText: {
    fontSize: 15,
    fontWeight: '800',
    minWidth: 20,
    textAlign: 'center',
  },
  removeBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  removeBtnText: {
    color: '#b91c1c',
    fontWeight: '700',
    fontSize: 14,
  },
  orderNotesInput: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#0f172a',
    minHeight: 56,
  },
  pricingNoticeCard: {
    backgroundColor: '#f0f9ff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  pricingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  pricingLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0369a1',
  },
  pricingValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0c4a6e',
  },
  serverAuthorityNote: {
    fontSize: 12,
    color: '#0369a1',
    lineHeight: 16,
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
  sendButton: {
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
  sendButtonRetry: {
    backgroundColor: '#d97706',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  sendButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 20,
  },
  browseMenuBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  browseMenuBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
