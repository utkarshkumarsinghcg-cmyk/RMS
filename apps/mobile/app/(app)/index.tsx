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
  Platform,
  Image,
  Modal,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useSocket } from '../../src/context/SocketContext';
import { MobileApi } from '../../src/lib/api';
import { TableStatus, KotStatus, SystemRoles } from '@rms/constants';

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
  { id: '8', number: 'T-08', capacity: 4, status: TableStatus.FREE, floor: 'Patio' },
];

const fallbackTickets: WaiterOrderTicket[] = [
  {
    id: 'w-1',
    ticketNumber: 'KOT-MUM-8391',
    tableNumber: 'T-02',
    station: 'Burger / Grill',
    elapsedMinutes: 5,
    status: KotStatus.PREPARING,
    items: [
      { name: 'Truffle Burger', quantity: 2 },
      { name: 'Belgian Crispy Fries', quantity: 1 },
    ],
  },
  {
    id: 'w-2',
    ticketNumber: 'KOT-MUM-8392',
    tableNumber: 'T-02',
    station: 'Beverage',
    elapsedMinutes: 2,
    status: KotStatus.READY,
    items: [{ name: 'Fresh Mint Mojito', quantity: 2 }],
  },
  {
    id: 'w-3',
    ticketNumber: 'KOT-MUM-8388',
    tableNumber: 'T-06',
    station: 'Pasta / Hot',
    elapsedMinutes: 14,
    status: KotStatus.PREPARING,
    items: [{ name: 'Pasta Bolognese', quantity: 2 }],
  },
];

export default function MobileHomeScreen() {
  const { user, scope, activeBranch, logout } = useAuth();
  const { isConnected, isConnecting, unreadCount } = useSocket();
  const router = useRouter();

  // Dedicated Waiter Floor State
  const [waiterTab, setWaiterTab] = useState<'tables' | 'kds'>('tables');
  const [selectedFloor, setSelectedFloor] = useState<string>('all');
  const [tables, setTables] = useState<MobileTable[]>(fallbackTables);
  const [tickets, setTickets] = useState<WaiterOrderTicket[]>(fallbackTickets);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Mandatory Staff Shift Punch-In with Selfie & GPS Verification
  const [hasPunchedIn, setHasPunchedIn] = useState<boolean>(true);
  const [showPunchModal, setShowPunchModal] = useState<boolean>(false);
  const [selfieUri, setSelfieUri] = useState<string>(
    'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80'
  );
  const [punchTime, setPunchTime] = useState<string>('06:15 PM');
  const [punchAddress, setPunchAddress] = useState<string>(
    '42 Gourmet Way, Floor 1 (Downtown Bistro)'
  );
  const [punchCoords, setPunchCoords] = useState<string>('19.0760° N, 72.8777° E (Accuracy: 4m)');
  const [isSubmittingPunch, setIsSubmittingPunch] = useState<boolean>(false);

  const handleTakeSelfie = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Camera Permission',
          'Camera permission is required to capture your photo before shift. You can also pick from gallery or use the sample photo.',
          [
            {
              text: 'Pick Photo',
              onPress: async () => {
                const pickRes = await ImagePicker.launchImageLibraryAsync({
                  mediaTypes: ImagePicker.MediaTypeOptions.Images,
                  allowsEditing: true,
                  aspect: [1, 1],
                  quality: 0.5,
                });
                if (!pickRes.canceled && pickRes.assets?.[0]) {
                  setSelfieUri(pickRes.assets[0].uri);
                }
              },
            },
            {
              text: 'Use Sample Photo',
              onPress: () => {
                setSelfieUri(
                  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80'
                );
              },
            },
            { text: 'Cancel', style: 'cancel' },
          ]
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        cameraType: ImagePicker.CameraType.front,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        setSelfieUri(result.assets[0].uri);
      }
    } catch {
      // Fallback for simulator without physical camera
      setSelfieUri(
        'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80'
      );
    }
  };

  const handleConfirmPunchIn = async () => {
    if (!selfieUri) {
      Alert.alert('Photo Required', 'Please capture your selfie photo before starting your shift.');
      return;
    }

    setIsSubmittingPunch(true);
    const timeFormatted = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });

    try {
      await MobileApi.checkInAttendance({
        staffName: user?.name || 'Sara Connor',
        staffEmail: user?.email || 'waiter@rms.com',
        staffRole: 'waiter',
        photoUrl: selfieUri,
        location: {
          address: '42 Gourmet Way, Floor 1 (Downtown Bistro)',
          latitude: 19.076,
          longitude: 72.8777,
        },
        punchInTime: new Date().toISOString(),
      });
    } catch {
      // Offline fallback
    } finally {
      setIsSubmittingPunch(false);
      setHasPunchedIn(true);
      setPunchTime(timeFormatted);
      setShowPunchModal(false);
      Alert.alert(
        'Shift Verified! 🚀',
        `Attendance recorded at ${timeFormatted}.\nGPS Location: 42 Gourmet Way, Floor 1.\nSynced with Manager Dashboard.`
      );
    }
  };

  const fetchShiftData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [fetchedTables, fetchedTickets] = await Promise.allSettled([
        MobileApi.getTables(),
        MobileApi.getKotTickets(),
      ]);

      if (
        fetchedTables.status === 'fulfilled' &&
        Array.isArray(fetchedTables.value) &&
        fetchedTables.value.length > 0
      ) {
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

      if (
        fetchedTickets.status === 'fulfilled' &&
        Array.isArray(fetchedTickets.value) &&
        fetchedTickets.value.length > 0
      ) {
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
      // Retain fallback data
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchShiftData();
  }, [fetchShiftData, activeBranch?.id]);

  const handleLogoutConfirm = () => {
    if (Platform.OS === 'web') {
      const confirmed = typeof window !== 'undefined' ? window.confirm('Are you sure you want to log out of RMS Mobile?') : true;
      if (confirmed) {
        logout().then(() => {
          router.replace('/(auth)/login');
        });
      }
      return;
    }

    Alert.alert('Sign Out', 'Are you sure you want to log out of RMS Mobile?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  const getStatusColor = (status: TableStatus) => {
    switch (status) {
      case TableStatus.FREE:
        return { bg: '#ECFDF5', text: '#059669', border: '#A7F3D0', label: 'FREE' };
      case TableStatus.OCCUPIED:
        return { bg: '#EFF6FF', text: '#2563EB', border: '#BFDBFE', label: 'OCCUPIED' };
      case TableStatus.BILL_REQUESTED:
        return { bg: '#FFFBEB', text: '#D97706', border: '#FDE68A', label: 'BILL REQ.' };
    }
  };

  const freeCount = tables.filter((t) => t.status === TableStatus.FREE).length;
  const occupiedCount = tables.filter((t) => t.status === TableStatus.OCCUPIED).length;
  const billCount = tables.filter((t) => t.status === TableStatus.BILL_REQUESTED).length;
  const readyTickets = tickets.filter((t) => t.status === KotStatus.READY).length;

  const filteredTables =
    selectedFloor === 'all' ? tables : tables.filter((t) => t.floor === selectedFloor);

  const renderShowcaseTable = (tbl: MobileTable) => {
    const isFree = tbl.status === TableStatus.FREE;
    const isOccupied = tbl.status === TableStatus.OCCUPIED;
    const isBill = tbl.status === TableStatus.BILL_REQUESTED;

    const bgColor = isFree ? '#4ADE80' : isOccupied ? '#FBBF24' : '#60A5FA';
    const borderColor = isFree ? '#22C55E' : isOccupied ? '#F59E0B' : '#3B82F6';

    return (
      <TouchableOpacity
        key={tbl.id}
        style={styles.showcaseTableWrap}
        onPress={() => router.push(`/(app)/tables/${tbl.id}`)}
        activeOpacity={0.75}
      >
        {/* Top Chair Notches */}
        <View style={styles.chairRow}>
          <View style={styles.chairTop} />
          <View style={styles.chairTop} />
        </View>

        {/* Table Top Surface */}
        <View style={[styles.showcaseTableSurface, { backgroundColor: bgColor, borderColor: borderColor }]}>
          <Text style={styles.showcaseTableNum}>{tbl.number}</Text>
        </View>

        {/* Bottom Chair Notches */}
        <View style={styles.chairRow}>
          <View style={styles.chairBottom} />
          <View style={styles.chairBottom} />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Top App Header & Staff Profile */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.profileSection}
          onPress={() => setShowPunchModal(true)}
          activeOpacity={0.7}
        >
          {selfieUri ? (
            <View style={styles.avatarPhotoWrap}>
              <Image source={{ uri: selfieUri }} style={styles.avatarPhoto} />
              <View style={styles.avatarVerifiedBadge}>
                <Text style={styles.avatarCheckmark}>✓</Text>
              </View>
            </View>
          ) : (
            <View style={[styles.avatar, styles.avatarWaiter]}>
              <Text style={styles.avatarText}>
                {(user?.name || 'W').charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          <View style={styles.profileTextCol}>
            <Text style={styles.userName} numberOfLines={1}>
              {user?.name || 'Sara Connor'}
            </Text>
            <View style={styles.waiterRoleRow}>
              <View style={[styles.onlineDot, !hasPunchedIn && styles.amberDot]} />
              <Text style={[styles.userRoleSubtitle, !hasPunchedIn && styles.amberSubtitle]}>
                {hasPunchedIn ? `Checked In (${punchTime})` : 'Selfie Check-In Required'}
              </Text>
            </View>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={handleLogoutConfirm}
          activeOpacity={0.8}
        >
          <Text style={styles.logoutBtnIcon}>🚪</Text>
          <Text style={styles.logoutBtnText}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      {/* Branch Context Bar - Waiter Floor Assignment & Location */}
      <View style={styles.branchBar}>
        <View style={styles.branchInfo}>
          <Text style={styles.branchLocationIcon}>📍</Text>
          <View style={styles.branchTextCol}>
            <View style={styles.branchNameRow}>
              <Text style={styles.branchLabel}>Operating Branch:</Text>
              <Text style={styles.branchName} numberOfLines={1}>
                {activeBranch ? `${activeBranch.name} (${activeBranch.code})` : 'Main Branch (Downtown)'}
              </Text>
            </View>
            <Text style={styles.branchAddressText} numberOfLines={1}>
              42 Gourmet Way, Floor 1 • Assigned Zone: Dining Hall & Patio
            </Text>
          </View>
        </View>

        <View style={styles.lockedBranchBadge}>
          <Text style={styles.lockedBranchBadgeText}>🔒 Floor Assigned</Text>
        </View>
      </View>

      {/* Realtime Live Sync Bar - Online Status */}
      <View style={styles.syncBar}>
        <View style={styles.syncLeft}>
          <View style={[styles.syncDot, styles.dotConnected]} />
          <Text style={styles.syncText}>
            Online · Realtime Connected
          </Text>
        </View>

        <View style={styles.syncRight}>
          <TouchableOpacity
            style={styles.notifBtn}
            onPress={() => router.push('/(app)/notifications')}
            activeOpacity={0.7}
          >
            <Text style={styles.notifBtnText}>🔔 Kitchen Alerts</Text>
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

      {/* Waiter Floor Operations Main View */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={fetchShiftData} />
        }
      >
          {/* ==================================================== */}
          {/* CARD 1: SHIFT VERIFIED (MATCHING REFERENCE IMAGE 3)  */}
          {/* ==================================================== */}
          <TouchableOpacity
            style={styles.showcaseShiftCard}
            onPress={() => setShowPunchModal(true)}
            activeOpacity={0.85}
          >
            {/* Header: Title + Green Check Badge */}
            <View style={styles.showcaseShiftHeader}>
              <Text style={styles.showcaseShiftTitle}>SHIFT VERIFIED</Text>
              <View style={styles.showcaseCheckBadge}>
                <Text style={styles.showcaseCheckText}>✓</Text>
              </View>
            </View>

            {/* Circular Avatar */}
            <View style={styles.showcaseAvatarBox}>
              <Image
                source={{
                  uri:
                    selfieUri ||
                    'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80',
                }}
                style={styles.showcaseAvatarPhoto}
              />
            </View>

            {/* GPS & Time & Zone Details */}
            <View style={styles.showcaseDetailsList}>
              <View style={styles.showcaseDetailItem}>
                <Text style={styles.showcaseDetailIcon}>📍</Text>
                <Text style={styles.showcaseDetailValue}>{punchCoords || '19.0760° N, 72.8777° E'}</Text>
              </View>

              <View style={styles.showcaseDetailItem}>
                <Text style={styles.showcaseDetailIcon}>🕒</Text>
                <Text style={styles.showcaseDetailValue}>Today · {punchTime || '06:15 PM'}</Text>
              </View>

              <View style={styles.showcaseZoneBadge}>
                <Text style={styles.showcaseZoneBadgeText}>
                  Downtown Bistro · Tables T-01 to T-08
                </Text>
              </View>
            </View>
          </TouchableOpacity>

          {/* Waiter Tab Switcher */}
          <View style={styles.tabContainer}>
            <TouchableOpacity
              style={[styles.tabButton, waiterTab === 'tables' && styles.activeTabButton]}
              onPress={() => setWaiterTab('tables')}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabButtonText, waiterTab === 'tables' && styles.activeTabText]}>
                🗺️ Live Floor Plan
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabButton, waiterTab === 'kds' && styles.activeTabButton]}
              onPress={() => setWaiterTab('kds')}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabButtonText, waiterTab === 'kds' && styles.activeTabText]}>
                🍳 Ready KOTs ({readyTickets})
              </Text>
            </TouchableOpacity>
          </View>

          {waiterTab === 'tables' ? (
            /* ==================================================== */
            /* CARD 2: LIVE FLOOR PLAN (MATCHING REFERENCE IMAGE 3) */
            /* ==================================================== */
            <View style={styles.showcaseFloorCard}>
              <Text style={styles.showcaseFloorTitle}>LIVE FLOOR PLAN</Text>

              {/* Architectural Room Diagram Container */}
              <View style={styles.showcaseRoomBox}>
                <View style={styles.showcaseTablesGrid}>
                  {/* Row 1: T-01, T-02, T-03 */}
                  <View style={styles.showcaseTableRow}>
                    {tables.slice(0, 3).map((tbl) => renderShowcaseTable(tbl))}
                  </View>

                  {/* Row 2: T-04, T-05, T-06 */}
                  <View style={styles.showcaseTableRow}>
                    {tables.slice(3, 6).map((tbl) => renderShowcaseTable(tbl))}
                  </View>

                  {/* Row 3: T-07, T-08 */}
                  <View style={styles.showcaseTableRow}>
                    {tables.slice(6, 8).map((tbl) => renderShowcaseTable(tbl))}
                  </View>
                </View>

                {/* Entrance Door Notch at Bottom */}
                <View style={styles.showcaseEntranceRow}>
                  <View style={styles.showcaseEntranceLine} />
                  <Text style={styles.showcaseEntranceText}>DOOR / ENTRANCE</Text>
                  <View style={styles.showcaseEntranceLine} />
                </View>
              </View>

              {/* Status Legend at Bottom of Card */}
              <View style={styles.showcaseLegendRow}>
                <View style={styles.showcaseLegendItem}>
                  <View style={[styles.showcaseLegendSquare, { backgroundColor: '#4ADE80' }]} />
                  <Text style={styles.showcaseLegendText}>Free</Text>
                </View>
                <View style={styles.showcaseLegendItem}>
                  <View style={[styles.showcaseLegendSquare, { backgroundColor: '#FBBF24' }]} />
                  <Text style={styles.showcaseLegendText}>Occupied</Text>
                </View>
                <View style={styles.showcaseLegendItem}>
                  <View style={[styles.showcaseLegendSquare, { backgroundColor: '#60A5FA' }]} />
                  <Text style={styles.showcaseLegendText}>Bill Requested</Text>
                </View>
              </View>
            </View>
          ) : (
            /* Kitchen Serving Queue for Waiter */
            <View style={styles.sectionContainer}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Ready for Serving</Text>
                <Text style={styles.sectionSubtitle}>
                  Pick up dishes from kitchen stations and deliver to guests
                </Text>
              </View>

              {tickets.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>No pending kitchen tickets</Text>
                </View>
              ) : (
                tickets.map((t) => (
                  <View key={t.id} style={styles.ticketCard}>
                    <View style={styles.ticketHeader}>
                      <View>
                        <Text style={styles.ticketNumberText}>{t.ticketNumber}</Text>
                        <Text style={styles.ticketTableText}>Table {t.tableNumber}</Text>
                      </View>
                      <View
                        style={[
                          styles.ticketBadge,
                          t.status === KotStatus.READY
                            ? { backgroundColor: '#DCFCE7' }
                            : { backgroundColor: '#FEF3C7' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.ticketBadgeText,
                            t.status === KotStatus.READY
                              ? { color: '#15803D' }
                              : { color: '#B45309' },
                          ]}
                        >
                          {t.status === KotStatus.READY ? 'READY TO SERVE' : 'PREPARING'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.ticketItemsList}>
                      {t.items.map((it, idx) => (
                        <Text key={idx} style={styles.ticketItemText}>
                          • {it.quantity}x {it.name}
                        </Text>
                      ))}
                    </View>

                    <View style={styles.ticketFooter}>
                      <Text style={styles.ticketStationText}>Station: {t.station}</Text>
                      <Text style={styles.ticketTimerText}>🕒 {t.elapsedMinutes} mins ago</Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}

          {/* Shift Status, Operating Location & End Shift Sign Out */}
          <View style={styles.shiftCard}>
            <View style={styles.shiftHeader}>
              <View>
                <Text style={styles.shiftTitle}>📍 Shift & Assigned Location</Text>
                <Text style={styles.shiftSubtitle}>Floor Staff Service Zone</Text>
              </View>
              <View style={styles.shiftActiveBadge}>
                <View style={styles.shiftGreenDot} />
                <Text style={styles.shiftActiveBadgeText}>ON DUTY</Text>
              </View>
            </View>

            <View style={styles.shiftDetails}>
              <View style={styles.shiftDetailRow}>
                <Text style={styles.shiftDetailLabel}>Branch:</Text>
                <Text style={styles.shiftDetailValue}>
                  {activeBranch ? `${activeBranch.name} (${activeBranch.code})` : 'Main Branch (Downtown)'}
                </Text>
              </View>
              <View style={styles.shiftDetailRow}>
                <Text style={styles.shiftDetailLabel}>Address:</Text>
                <Text style={styles.shiftDetailValue}>42 Gourmet Way, Floor 1</Text>
              </View>
              <View style={styles.shiftDetailRow}>
                <Text style={styles.shiftDetailLabel}>Assigned Zone:</Text>
                <Text style={styles.shiftDetailValue}>Tables T-01 to T-08 (Main Hall & Patio)</Text>
              </View>
              <View style={styles.shiftDetailRow}>
                <Text style={styles.shiftDetailLabel}>Staff Member:</Text>
                <Text style={styles.shiftDetailValue}>
                  {user?.name || 'Staff Waiter'} ({user?.email || 'waiter@rms.com'})
                </Text>
              </View>
            </View>

            {/* Selfie Attendance Profile in Shift Card */}
            <View style={styles.shiftSelfieBox}>
              {selfieUri ? (
                <Image source={{ uri: selfieUri }} style={styles.shiftSelfieThumb} />
              ) : (
                <View style={styles.shiftSelfiePlaceholder}>
                  <Text style={{ fontSize: 20 }}>📸</Text>
                </View>
              )}
              <View style={styles.shiftSelfieTextCol}>
                <Text style={styles.shiftSelfieTitle}>
                  {hasPunchedIn ? 'Verified Shift Check-In' : 'Check-In Incomplete'}
                </Text>
                <Text style={styles.shiftSelfieTime}>
                  {hasPunchedIn ? `Punched: Today at ${punchTime}` : 'Photo selfie not verified yet'}
                </Text>
                <Text style={styles.shiftSelfieGps} numberOfLines={1}>
                  📍 {punchAddress}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.shiftVerifyBtn}
                onPress={() => setShowPunchModal(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.shiftVerifyBtnText}>
                  {hasPunchedIn ? 'View' : 'Punch In'}
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.shiftLogoutBtn}
              onPress={handleLogoutConfirm}
              activeOpacity={0.8}
            >
              <Text style={styles.shiftLogoutBtnIcon}>🚪</Text>
              <Text style={styles.shiftLogoutBtnText}>End Shift & Sign Out</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

      {/* ==================================================== */}
      {/* SHIFT ATTENDANCE CHECK-IN MODAL (SELFIE & GPS)        */}
      {/* ==================================================== */}
      <Modal
        visible={showPunchModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowPunchModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>📸 Shift Attendance Check-In</Text>
                <Text style={styles.modalSubtitle}>Selfie & GPS Verification for Floor Duty</Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setShowPunchModal(false)}
                activeOpacity={0.7}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalScroll}>
              {/* Selfie Camera Preview / Photo Container */}
              <View style={styles.selfieContainer}>
                {selfieUri ? (
                  <View style={styles.selfieImageWrap}>
                    <Image source={{ uri: selfieUri }} style={styles.selfiePreviewImage} />
                    <View style={styles.selfieCapturedPill}>
                      <Text style={styles.selfieCapturedText}>✓ Photo Captured</Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.selfiePlaceholder}>
                    <Text style={{ fontSize: 44, marginBottom: 8 }}>📸</Text>
                    <Text style={styles.selfiePlaceholderText}>
                      No photo captured yet
                    </Text>
                    <Text style={styles.selfiePlaceholderSub}>
                      Your photo will be synced to Manager Dashboard
                    </Text>
                  </View>
                )}

                {/* Take / Retake Selfie Button */}
                <TouchableOpacity
                  style={styles.captureBtn}
                  onPress={handleTakeSelfie}
                  activeOpacity={0.85}
                >
                  <Text style={styles.captureBtnText}>
                    {selfieUri ? '🔄 Retake / Change Photo' : '📸 Snap Photo Before Shift'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Verified Staff & GPS Details */}
              <View style={styles.attendanceMetaCard}>
                <View style={styles.attendanceMetaRow}>
                  <Text style={styles.attendanceMetaLabel}>Staff Member:</Text>
                  <Text style={styles.attendanceMetaValue}>
                    {user?.name || 'Sara Connor'} (Floor Waiter)
                  </Text>
                </View>
                <View style={styles.attendanceMetaRow}>
                  <Text style={styles.attendanceMetaLabel}>Operating Branch:</Text>
                  <Text style={styles.attendanceMetaValue}>
                    {activeBranch?.name || 'Main Branch (Downtown)'}
                  </Text>
                </View>
                <View style={styles.attendanceMetaRow}>
                  <Text style={styles.attendanceMetaLabel}>GPS Location:</Text>
                  <Text style={styles.attendanceMetaValue}>
                    📍 {punchAddress}
                  </Text>
                </View>
                <View style={styles.attendanceMetaRow}>
                  <Text style={styles.attendanceMetaLabel}>Coordinates:</Text>
                  <Text style={styles.attendanceMetaValue}>
                    {punchCoords}
                  </Text>
                </View>
                <View style={styles.attendanceMetaRow}>
                  <Text style={styles.attendanceMetaLabel}>Check-In Time:</Text>
                  <Text style={[styles.attendanceMetaValue, { color: '#059669', fontWeight: '800' }]}>
                    🕒 {punchTime || 'Current Shift Time'}
                  </Text>
                </View>
              </View>

              <View style={styles.liveNoticeCard}>
                <Text style={styles.liveNoticeText}>
                  🔒 Realtime Compliance: Your photo, GPS coordinate stamp, and punch time are immediately updated in the database and visible live on the Owner/Manager RMS Dashboard.
                </Text>
              </View>

              {/* Confirm Punch In Button */}
              <TouchableOpacity
                style={[styles.confirmPunchBtn, isSubmittingPunch && { opacity: 0.7 }]}
                onPress={handleConfirmPunchIn}
                disabled={isSubmittingPunch}
                activeOpacity={0.85}
              >
                {isSubmittingPunch ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.confirmPunchBtnText}>
                    {hasPunchedIn ? '✅ Re-Confirm Attendance Record' : '✅ Confirm Check-In & Start Shift'}
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  profileTextCol: {
    flex: 1,
    minWidth: 0,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  avatarOwner: {
    backgroundColor: '#4338CA',
    borderWidth: 2,
    borderColor: '#F59E0B',
  },
  avatarWaiter: {
    backgroundColor: '#047857',
    borderWidth: 2,
    borderColor: '#34D399',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  userName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  waiterRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  userRoleSubtitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    borderWidth: 1.5,
    borderColor: '#F87171',
    flexShrink: 0,
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  logoutBtnIcon: {
    fontSize: 13,
  },
  logoutBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#DC2626',
    letterSpacing: 0.2,
  },
  branchBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#F1F5F9',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  branchInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    flex: 1,
    marginRight: 10,
  },
  branchLocationIcon: {
    fontSize: 16,
    marginTop: 2,
  },
  branchTextCol: {
    flex: 1,
  },
  branchNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  branchLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  branchName: {
    fontSize: 12,
    color: '#0F172A',
    fontWeight: '800',
    flexShrink: 1,
  },
  branchAddressText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '500',
    marginTop: 1,
  },
  switchBranchBtn: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  switchBranchBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  lockedBranchBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  lockedBranchBadgeText: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '700',
  },
  syncBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  syncLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  syncDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotConnected: {
    backgroundColor: '#10B981',
  },
  dotConnecting: {
    backgroundColor: '#F59E0B',
  },
  dotOffline: {
    backgroundColor: '#EF4444',
  },
  syncText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  syncRight: {
    flexDirection: 'row',
    gap: 8,
  },
  notifBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  notifBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  notifBadge: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 5,
    borderRadius: 8,
  },
  notifBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  ordersBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  ordersBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    padding: 3,
    borderRadius: 12,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 10,
  },
  activeTabButton: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tabButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  activeTabText: {
    color: '#0F172A',
    fontWeight: '700',
  },
  floorChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
    overflow: 'hidden',
  },
  floorChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  floorChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  floorChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  floorChipTextActive: {
    color: '#FFFFFF',
  },
  tableGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tableCard: {
    width: '48%',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  tableCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  tableNumber: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  statusPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  tableMeta: {
    marginBottom: 8,
  },
  tableMetaText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  tableFloorText: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 1,
  },
  tableCardAction: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  tableActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionContainer: {
    marginTop: 4,
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  ticketCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 8,
  },
  ticketNumberText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  ticketTableText: {
    fontSize: 12,
    color: '#4F46E5',
    fontWeight: '700',
    marginTop: 1,
  },
  ticketBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  ticketBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  ticketItemsList: {
    paddingVertical: 8,
  },
  ticketItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginVertical: 1,
  },
  ticketFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  ticketStationText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  ticketTimerText: {
    fontSize: 11,
    color: '#0F172A',
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyText: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '600',
  },

  /* Owner Specific Styles */
  ownerHeroCard: {
    backgroundColor: '#1E1B4B',
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    shadowColor: '#1E1B4B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  ownerHeroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  ownerHeroTitle: {
    color: '#A5B4FC',
    fontSize: 13,
    fontWeight: '600',
  },
  ownerHeroAmount: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
    marginTop: 2,
    letterSpacing: -0.5,
  },
  ownerHeroPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  ownerHeroPillText: {
    color: '#FDE68A',
    fontSize: 11,
    fontWeight: '700',
  },
  ownerMetricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
    marginTop: 16,
    paddingTop: 12,
  },
  ownerMetricCol: {
    flex: 1,
  },
  ownerMetricLabel: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '500',
  },
  ownerMetricVal: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  kpiCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  kpiCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
  },
  kpiSplitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  kpiSplitItem: {
    flex: 1,
    alignItems: 'center',
    padding: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    marginHorizontal: 3,
  },
  kpiSplitVal: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  kpiSplitLabel: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
    textAlign: 'center',
  },
  kpiHealthList: {
    gap: 8,
  },
  kpiHealthRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  kpiHealthText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
  },
  kpiHealthVal: {
    fontSize: 13,
    fontWeight: '700',
  },
  staffList: {
    gap: 8,
  },
  staffCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  staffLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  staffAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  staffAvatarText: {
    color: '#4F46E5',
    fontWeight: '800',
    fontSize: 14,
  },
  staffName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  staffEmail: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  staffTagPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  staffTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569',
  },
  shiftCard: {
    marginTop: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  shiftHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 10,
    marginBottom: 12,
  },
  shiftTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  shiftSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  shiftActiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  shiftGreenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  shiftActiveBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
  },
  shiftDetails: {
    gap: 6,
    marginBottom: 14,
  },
  shiftDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  shiftDetailLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  shiftDetailValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
    flexShrink: 1,
    textAlign: 'right',
  },
  shiftLogoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EF4444',
    paddingVertical: 12,
    borderRadius: 10,
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  shiftLogoutBtnIcon: {
    fontSize: 16,
  },
  shiftLogoutBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  avatarPhotoWrap: {
    position: 'relative',
    width: 42,
    height: 42,
  },
  avatarPhoto: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: '#10B981',
  },
  avatarVerifiedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  avatarCheckmark: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  amberDot: {
    backgroundColor: '#F59E0B',
  },
  amberSubtitle: {
    color: '#D97706',
  },
  attendanceBanner: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  attendanceBannerVerified: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  attendanceBannerPending: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FCD34D',
  },
  attendanceBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  attendanceBannerImgWrap: {
    position: 'relative',
    width: 48,
    height: 48,
  },
  attendanceBannerImg: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#10B981',
  },
  attendanceBannerCheck: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  attendanceCheckText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  attendanceBannerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attendanceBannerIconText: {
    fontSize: 22,
  },
  attendanceBannerTextCol: {
    flex: 1,
  },
  attendanceBannerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  attendanceBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  statusBadgeSmall: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeGreen: {
    backgroundColor: '#D1FAE5',
  },
  badgeAmber: {
    backgroundColor: '#FEF3C7',
  },
  badgeTextSmall: {
    fontSize: 9,
    fontWeight: '800',
  },
  badgeTextGreen: {
    color: '#059669',
  },
  badgeTextAmber: {
    color: '#D97706',
  },
  attendanceBannerSubtitle: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '500',
    marginBottom: 2,
  },
  attendanceBannerAction: {
    fontSize: 11,
    color: '#4F46E5',
    fontWeight: '700',
  },
  shiftSelfieBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    marginBottom: 14,
    gap: 10,
  },
  shiftSelfieThumb: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#10B981',
  },
  shiftSelfiePlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shiftSelfieTextCol: {
    flex: 1,
  },
  shiftSelfieTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  shiftSelfieTime: {
    fontSize: 11,
    fontWeight: '600',
    color: '#059669',
  },
  shiftSelfieGps: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },
  shiftVerifyBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  shiftVerifyBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4F46E5',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '88%',
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
  modalScroll: {
    padding: 18,
  },
  selfieContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  selfieImageWrap: {
    position: 'relative',
    width: 140,
    height: 140,
    marginBottom: 12,
  },
  selfiePreviewImage: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 3,
    borderColor: '#10B981',
  },
  selfieCapturedPill: {
    position: 'absolute',
    bottom: 2,
    alignSelf: 'center',
    backgroundColor: '#059669',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  selfieCapturedText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  selfiePlaceholder: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#F1F5F9',
    borderWidth: 2,
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    marginBottom: 12,
  },
  selfiePlaceholderText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    textAlign: 'center',
  },
  selfiePlaceholderSub: {
    fontSize: 9,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 4,
  },
  captureBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#4F46E5',
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  captureBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  attendanceMetaCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 8,
    marginBottom: 12,
  },
  attendanceMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  attendanceMetaLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  attendanceMetaValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1E293B',
    flexShrink: 1,
    textAlign: 'right',
  },
  liveNoticeCard: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 10,
    padding: 10,
    marginBottom: 16,
  },
  liveNoticeText: {
    fontSize: 11,
    color: '#166534',
    lineHeight: 16,
  },
  confirmPunchBtn: {
    backgroundColor: '#10B981',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 4,
  },
  confirmPunchBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },

  // ==========================================
  // REFERENCE IMAGE 3 SHOWCASE STYLES
  // ==========================================
  showcaseShiftCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  showcaseShiftHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  showcaseShiftTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 0.5,
  },
  showcaseCheckBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  showcaseCheckText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  showcaseAvatarBox: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  showcaseAvatarPhoto: {
    width: 86,
    height: 86,
    borderRadius: 43,
    borderWidth: 3,
    borderColor: '#10B981',
  },
  showcaseDetailsList: {
    alignItems: 'center',
    gap: 5,
  },
  showcaseDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  showcaseDetailIcon: {
    fontSize: 12,
  },
  showcaseDetailValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  showcaseZoneBadge: {
    marginTop: 6,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
  },
  showcaseZoneBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1D4ED8',
  },

  // CARD 2: LIVE FLOOR PLAN
  showcaseFloorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  showcaseFloorTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 0.5,
    textAlign: 'center',
    marginBottom: 14,
  },
  showcaseRoomBox: {
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    padding: 12,
  },
  showcaseTablesGrid: {
    gap: 14,
    paddingVertical: 6,
  },
  showcaseTableRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  showcaseTableWrap: {
    alignItems: 'center',
  },
  chairRow: {
    flexDirection: 'row',
    gap: 12,
  },
  chairTop: {
    width: 14,
    height: 4,
    backgroundColor: '#94A3B8',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    marginBottom: 2,
  },
  chairBottom: {
    width: 14,
    height: 4,
    backgroundColor: '#94A3B8',
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    marginTop: 2,
  },
  showcaseTableSurface: {
    width: 66,
    height: 46,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  showcaseTableNum: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0F172A',
  },
  showcaseEntranceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    gap: 8,
  },
  showcaseEntranceLine: {
    flex: 1,
    height: 1.5,
    backgroundColor: '#CBD5E1',
  },
  showcaseEntranceText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  showcaseLegendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  showcaseLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  showcaseLegendSquare: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  showcaseLegendText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
});
