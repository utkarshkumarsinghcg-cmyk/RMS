import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useBranchOrdersQuery } from '../../../src/hooks/useRestaurantQueries';
import { useAuth } from '../../../src/context/AuthContext';
import { OrderStatus } from '@rms/constants';

export default function OrderHistoryScreen() {
  const router = useRouter();
  const { activeBranch, formatMoney } = useAuth();

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SERVED' | 'CLOSED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch branch orders
  const { data: orders, isLoading, isRefetching, refetch } = useBranchOrdersQuery();

  const filteredOrders = useMemo(() => {
    if (!orders || !Array.isArray(orders)) return [];

    return orders.filter((order: any) => {
      // 1. Status Filter
      if (statusFilter === 'ACTIVE') {
        const activeStatuses = ['placed', 'preparing', 'ready'];
        if (!activeStatuses.includes(order.status?.toLowerCase())) return false;
      } else if (statusFilter === 'SERVED') {
        if (order.status?.toLowerCase() !== 'served') return false;
      } else if (statusFilter === 'CLOSED') {
        if (order.status?.toLowerCase() !== 'closed') return false;
      }

      // 2. Search Filter
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const orderNum = (order.orderNumber || order.id || order._id || '').toLowerCase();
        const tableNum = (order.tableId?.number || '').toLowerCase();
        return orderNum.includes(query) || tableNum.includes(query);
      }

      return true;
    });
  }, [orders, statusFilter, searchQuery]);

  const getStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'ready':
        return { label: 'READY TO SERVE', bg: '#f0fdf4', text: '#16a34a', border: '#bbf7d0' };
      case 'preparing':
        return { label: 'PREPARING', bg: '#eff6ff', text: '#2563eb', border: '#bfdbfe' };
      case 'placed':
        return { label: 'ORDER PLACED', bg: '#fffbeb', text: '#d97706', border: '#fde68a' };
      case 'served':
        return { label: 'SERVED', bg: '#f8fafc', text: '#64748b', border: '#e2e8f0' };
      case 'closed':
        return { label: 'SETTLED & CLOSED', bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' };
      default:
        return { label: status?.toUpperCase() || 'UNKNOWN', bg: '#f1f5f9', text: '#64748b', border: '#e2e8f0' };
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Branch Context Banner */}
        <View style={styles.branchBanner}>
          <Text style={styles.branchName}>
            Orders for {activeBranch?.name || 'Active Branch'}
          </Text>
          <Text style={styles.branchOrdersCount}>
            {filteredOrders.length} order{filteredOrders.length !== 1 ? 's' : ''} listed
          </Text>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search order # or table number..."
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={setSearchQuery}
            clearButtonMode="while-editing"
          />
        </View>

        {/* Status Filter Tabs */}
        <View style={styles.tabsRow}>
          <TouchableOpacity
            style={[styles.tab, statusFilter === 'ALL' && styles.tabActive]}
            onPress={() => setStatusFilter('ALL')}
          >
            <Text style={[styles.tabText, statusFilter === 'ALL' && styles.tabTextActive]}>
              All
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, statusFilter === 'ACTIVE' && styles.tabActive]}
            onPress={() => setStatusFilter('ACTIVE')}
          >
            <Text style={[styles.tabText, statusFilter === 'ACTIVE' && styles.tabTextActive]}>
              Active
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, statusFilter === 'SERVED' && styles.tabActive]}
            onPress={() => setStatusFilter('SERVED')}
          >
            <Text style={[styles.tabText, statusFilter === 'SERVED' && styles.tabTextActive]}>
              Served
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, statusFilter === 'CLOSED' && styles.tabActive]}
            onPress={() => setStatusFilter('CLOSED')}
          >
            <Text style={[styles.tabText, statusFilter === 'CLOSED' && styles.tabTextActive]}>
              Settled
            </Text>
          </TouchableOpacity>
        </View>

        {/* Orders List */}
        {isLoading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#0284c7" />
            <Text style={styles.loadingText}>Loading recent orders...</Text>
          </View>
        ) : (
          <ScrollView
            style={styles.scrollList}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={() => {
                  refetch();
                }}
                tintColor="#0284c7"
              />
            }
          >
            {filteredOrders.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>📋</Text>
                <Text style={styles.emptyTitle}>No Orders Found</Text>
                <Text style={styles.emptySub}>
                  {searchQuery
                    ? `No orders matching "${searchQuery}".`
                    : 'No orders have been recorded in this category yet.'}
                </Text>
              </View>
            ) : (
              filteredOrders.map((order: any) => {
                const badge = getStatusBadge(order.status);
                const grandTotalPaise = order.grandTotal || 0;
                const itemsCount = order.items?.reduce((sum: number, it: any) => sum + (it.quantity || 1), 0) || 0;
                const itemsSummary = order.items
                  ?.map((it: any) => `${it.quantity}x ${it.nameSnapshot || it.name}`)
                  .slice(0, 3)
                  .join(', ');

                const orderId = order.id || order._id;
                return (
                  <View key={orderId} style={styles.orderCard}>
                    {/* Card Top Row */}
                    <View style={styles.cardHeader}>
                      <View style={styles.orderIdent}>
                        <Text style={styles.orderNumber}>
                          {order.orderNumber || orderId?.slice(-6)}
                        </Text>
                        <Text style={styles.tablePill}>
                          {order.tableId?.number ? `Table ${order.tableId.number}` : 'Dine-In'}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.statusBadge,
                          { backgroundColor: badge.bg, borderColor: badge.border },
                        ]}
                      >
                        <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                          {badge.label}
                        </Text>
                      </View>
                    </View>

                    {/* Card Items Summary */}
                    <Text style={styles.itemsSummary} numberOfLines={2}>
                      {itemsSummary}
                      {order.items && order.items.length > 3 ? ` (+${order.items.length - 3} more)` : ''}
                    </Text>

                    {/* Card Footer: Financial total & Navigation buttons */}
                    <View style={styles.cardFooter}>
                      <View>
                        <Text style={styles.totalLabel}>Grand Total ({itemsCount} items)</Text>
                        <Text style={styles.totalAmount}>{formatMoney(grandTotalPaise)}</Text>
                      </View>

                      <View style={styles.cardActionBtns}>
                        <TouchableOpacity
                          style={styles.actionBtnOutline}
                          onPress={() => router.push(`/(app)/orders/${orderId}/bill`)}
                        >
                          <Text style={styles.actionBtnOutlineText}>Bill</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.actionBtnPrimary}
                          onPress={() => router.push(`/(app)/orders/${orderId}`)}
                        >
                          <Text style={styles.actionBtnPrimaryText}>Status</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        )}
      </View>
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
  branchBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  branchName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  branchOrdersCount: {
    fontSize: 12,
    color: '#64748b',
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    backgroundColor: '#ffffff',
  },
  searchInput: {
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
  },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 8,
  },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
  },
  tabActive: {
    backgroundColor: '#0284c7',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  tabTextActive: {
    color: '#ffffff',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: '#64748b',
    fontWeight: '500',
  },
  scrollList: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    marginTop: 32,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
  },
  orderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  orderIdent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  orderNumber: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  tablePill: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284c7',
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  itemsSummary: {
    fontSize: 13,
    color: '#475569',
    marginBottom: 12,
    lineHeight: 18,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  totalLabel: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
  },
  totalAmount: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  cardActionBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtnOutline: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: 'center',
  },
  actionBtnOutlineText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  actionBtnPrimary: {
    backgroundColor: '#0284c7',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    minHeight: 44,
    justifyContent: 'center',
  },
  actionBtnPrimaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
});
