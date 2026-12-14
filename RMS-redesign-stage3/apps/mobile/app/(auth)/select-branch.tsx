import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth, MobileBranch } from '../../src/context/AuthContext';

export default function SelectBranchScreen() {
  const { scope, branches, activeBranch, selectBranch, error, clearError } = useAuth();
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const router = useRouter();

  const isOwnerOrManager =
    scope?.role === 'owner' ||
    scope?.role === 'platform_admin' ||
    scope?.role === 'branch_manager' ||
    scope?.role === 'manager';

  React.useEffect(() => {
    if (!isOwnerOrManager) {
      router.replace('/(app)');
    }
  }, [isOwnerOrManager, router]);

  if (!isOwnerOrManager) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.emptyContainer}>
          <Text style={styles.title}>Access Restricted</Text>
          <Text style={styles.emptyText}>
            Branch switching is reserved for Owners and Managers. Staff are locked to their assigned operating branch.
          </Text>
          <TouchableOpacity
            style={[styles.actionBtn, { marginTop: 16 }]}
            onPress={() => router.replace('/(app)')}
          >
            <Text style={styles.actionBtnText}>Return to Operations</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const handleSelect = async (branch: MobileBranch) => {
    if (branch.id === activeBranch?.id) {
      router.back();
      return;
    }

    try {
      setSwitchingId(branch.id);
      clearError();
      await selectBranch(branch.id);
      router.back();
    } catch {
      // Error handled by context
    } finally {
      setSwitchingId(null);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.title}>Select Active Branch</Text>
        <Text style={styles.subtitle}>
          Your staff credentials allow operating in the following branches:
        </Text>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.list}>
        {branches.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No branches assigned to your account.</Text>
          </View>
        ) : (
          branches.map((branch) => {
            const isActive = branch.id === activeBranch?.id;
            const isSwitching = switchingId === branch.id;

            return (
              <TouchableOpacity
                key={branch.id}
                style={[styles.card, isActive && styles.activeCard]}
                onPress={() => handleSelect(branch)}
                disabled={isSwitching}
                activeOpacity={0.7}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.titleRow}>
                    <Text style={styles.branchName}>{branch.name}</Text>
                    <View style={[styles.codeBadge, isActive && styles.activeCodeBadge]}>
                      <Text style={[styles.codeText, isActive && styles.activeCodeText]}>
                        {branch.code}
                      </Text>
                    </View>
                  </View>
                  {isActive && (
                    <View style={styles.activePill}>
                      <Text style={styles.activePillText}>ACTIVE</Text>
                    </View>
                  )}
                </View>

                <Text style={styles.addressText}>{branch.address}</Text>

                <View style={styles.cardFooter}>
                  {isSwitching ? (
                    <ActivityIndicator size="small" color="#0284c7" />
                  ) : (
                    <Text style={[styles.actionText, isActive && styles.activeActionText]}>
                      {isActive ? 'Currently Selected' : 'Tap to Switch Branch →'}
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
    lineHeight: 20,
  },
  errorBanner: {
    marginHorizontal: 24,
    marginBottom: 12,
    padding: 12,
    backgroundColor: '#fee2e2',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fca5a5',
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  list: {
    paddingHorizontal: 24,
    paddingBottom: 32,
    gap: 14,
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: '#94a3b8',
    fontSize: 15,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    minHeight: 100,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  activeCard: {
    borderColor: '#0284c7',
    backgroundColor: '#f0f9ff',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  branchName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0f172a',
  },
  codeBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  activeCodeBadge: {
    backgroundColor: '#bae6fd',
  },
  codeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  activeCodeText: {
    color: '#0369a1',
  },
  activePill: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  activePillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  addressText: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 12,
  },
  cardFooter: {
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  actionText: {
    fontSize: 13,
    color: '#0284c7',
    fontWeight: '600',
  },
  activeActionText: {
    color: '#0369a1',
    fontWeight: '700',
  },
  actionBtn: {
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    alignItems: 'center',
  },
  actionBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
