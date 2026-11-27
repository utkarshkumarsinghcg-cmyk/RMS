import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSocket, WaiterNotification } from '../../../src/context/SocketContext';
import { useAuth } from '../../../src/context/AuthContext';

export default function NotificationsScreen() {
  const router = useRouter();
  const { activeBranch } = useAuth();
  const {
    notifications,
    unreadCount,
    isConnected,
    isConnecting,
    markAsRead,
    markAllAsRead,
    clearNotifications,
    reconnect,
  } = useSocket();

  const [filter, setFilter] = useState<'ALL' | 'KOT_READY' | 'UNREAD'>('ALL');

  const filteredNotifications = notifications.filter((item) => {
    if (filter === 'KOT_READY') return item.type === 'KOT_READY';
    if (filter === 'UNREAD') return !item.read;
    return true;
  });

  const formatTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
      return '';
    }
  };

  const handleNotificationPress = (notif: WaiterNotification) => {
    markAsRead(notif.id);
    if (notif.metadata?.orderId) {
      router.push(`/(app)/orders/${notif.metadata.orderId}`);
    } else if (notif.metadata?.tableId) {
      router.push(`/(app)/tables/${notif.metadata.tableId}`);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Live Realtime Status Header */}
        <View style={styles.statusHeader}>
          <View style={styles.statusLeft}>
            <View
              style={[
                styles.statusDot,
                isConnected
                  ? styles.dotConnected
                  : isConnecting
                  ? styles.dotConnecting
                  : styles.dotOffline,
              ]}
            />
            <Text style={styles.statusText}>
              {isConnected
                ? `Live Realtime (${activeBranch?.name || 'Branch'})`
                : isConnecting
                ? 'Reconnecting to Kitchen...'
                : 'Offline — Auto Reconnecting'}
            </Text>
          </View>

          {!isConnected && (
            <TouchableOpacity style={styles.retryBtn} onPress={reconnect}>
              <Text style={styles.retryBtnText}>Retry Sync</Text>
            </TouchableOpacity>
          )}

          {notifications.length > 0 && (
            <TouchableOpacity style={styles.clearAllBtn} onPress={markAllAsRead}>
              <Text style={styles.clearAllText}>Mark Read</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Filter Pills */}
        <View style={styles.filtersRow}>
          <TouchableOpacity
            style={[styles.filterChip, filter === 'ALL' && styles.filterChipActive]}
            onPress={() => setFilter('ALL')}
          >
            <Text style={[styles.filterText, filter === 'ALL' && styles.filterTextActive]}>
              All ({notifications.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, filter === 'KOT_READY' && styles.filterChipActive]}
            onPress={() => setFilter('KOT_READY')}
          >
            <Text style={[styles.filterText, filter === 'KOT_READY' && styles.filterTextActive]}>
              🍽️ Food Ready ({notifications.filter((n) => n.type === 'KOT_READY').length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, filter === 'UNREAD' && styles.filterChipActive]}
            onPress={() => setFilter('UNREAD')}
          >
            <Text style={[styles.filterText, filter === 'UNREAD' && styles.filterTextActive]}>
              Unread ({unreadCount})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Notification List */}
        <ScrollView style={styles.scrollList} contentContainerStyle={styles.scrollContent}>
          {filteredNotifications.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>🔔</Text>
              <Text style={styles.emptyTitle}>All Caught Up</Text>
              <Text style={styles.emptySub}>
                When kitchen chefs update orders or mark food ready, live alerts will appear here
                instantly.
              </Text>
            </View>
          ) : (
            filteredNotifications.map((notif) => {
              const isReady = notif.type === 'KOT_READY';

              return (
                <TouchableOpacity
                  key={notif.id}
                  style={[
                    styles.notifCard,
                    !notif.read && styles.notifCardUnread,
                    isReady && styles.notifCardReady,
                  ]}
                  onPress={() => handleNotificationPress(notif)}
                  activeOpacity={0.7}
                >
                  <View style={styles.cardHeader}>
                    <View style={styles.badgeRow}>
                      <Text style={styles.typeBadge}>
                        {isReady ? '🍽️ FOOD READY' : notif.type}
                      </Text>
                      {!notif.read && <View style={styles.unreadPill} />}
                    </View>
                    <Text style={styles.timeText}>{formatTime(notif.createdAt)}</Text>
                  </View>

                  <Text style={styles.notifTitle}>{notif.title}</Text>
                  <Text style={styles.notifMessage}>{notif.message}</Text>

                  {notif.metadata?.orderId && (
                    <View style={styles.actionPrompt}>
                      <Text style={styles.actionPromptText}>Tap to open order & bill &rarr;</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })
          )}

          {notifications.length > 0 && (
            <TouchableOpacity style={styles.clearLogsBtn} onPress={clearNotifications}>
              <Text style={styles.clearLogsText}>Clear Alert History</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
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
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  statusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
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
  statusText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  retryBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#f1f5f9',
    borderRadius: 6,
  },
  retryBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0284c7',
  },
  clearAllBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  clearAllText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  filtersRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  filterChipActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  filterTextActive: {
    color: '#ffffff',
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
    marginTop: 40,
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
    marginBottom: 8,
  },
  emptySub: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
  },
  notifCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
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
  notifCardUnread: {
    backgroundColor: '#f8fafc',
    borderColor: '#93c5fd',
    borderLeftWidth: 4,
    borderLeftColor: '#0284c7',
  },
  notifCardReady: {
    backgroundColor: '#f0fdf4',
    borderColor: '#86efac',
    borderLeftWidth: 4,
    borderLeftColor: '#16a34a',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  typeBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0284c7',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  unreadPill: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#0284c7',
    marginLeft: 6,
  },
  timeText: {
    fontSize: 12,
    color: '#94a3b8',
  },
  notifTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  notifMessage: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 19,
  },
  actionPrompt: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  actionPromptText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0284c7',
  },
  clearLogsBtn: {
    marginTop: 20,
    alignSelf: 'center',
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  clearLogsText: {
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: '500',
  },
});
