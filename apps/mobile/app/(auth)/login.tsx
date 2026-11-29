import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';

export default function LoginScreen() {
  const { login, error, clearError, apiUrl, setCustomApiUrl } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Server settings modal state
  const [showServerModal, setShowServerModal] = useState(false);
  const [tempApiUrl, setTempApiUrl] = useState(apiUrl);

  const handleLogin = async () => {
    setValidationError(null);
    clearError();

    if (!email.trim()) {
      setValidationError('Please enter your email address');
      return;
    }
    if (!password) {
      setValidationError('Please enter your password');
      return;
    }

    try {
      setIsSubmitting(true);
      await login({ email: email.trim(), password });
    } catch {
      // Error handled by AuthContext state
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickFill = (role: 'owner' | 'waiter') => {
    clearError();
    setValidationError(null);
    if (role === 'owner') {
      setEmail('owner@rms.com');
      setPassword('Password123');
    } else {
      setEmail('waiter@rms.com');
      setPassword('Password123');
    }
  };

  const handleSaveServerUrl = async () => {
    if (tempApiUrl.trim()) {
      await setCustomApiUrl(tempApiUrl.trim());
      setShowServerModal(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Brand Header */}
          <View style={styles.header}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>RMS</Text>
            </View>
            <Text style={styles.title}>Staff Sign In</Text>
            <Text style={styles.subtitle}>
              Waiter & Floor Operations Portal
            </Text>
          </View>

          {/* Validation or API Error Banner */}
          {(validationError || error) && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{validationError || error}</Text>
              {(error?.includes('10.0.2.2') || error?.includes('Cannot connect') || error?.includes('10.63.72')) && (
                <View style={{ gap: 8, marginTop: 10 }}>
                  <TouchableOpacity
                    style={styles.quickFixBtn}
                    onPress={async () => {
                      await setCustomApiUrl('http://192.168.1.195:5000');
                      clearError();
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.quickFixBtnText}>
                      ⚡ Switch to Current Wi-Fi IP (http://192.168.1.195:5000)
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.quickFixBtn, { backgroundColor: '#475569' }]}
                    onPress={() => {
                      setTempApiUrl(apiUrl || 'http://192.168.1.195:5000');
                      setShowServerModal(true);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.quickFixBtnText}>
                      ⚙️ Change / Type Custom IP
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* Input Form */}
          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email Address</Text>
              <TextInput
                style={styles.input}
                placeholder="staff@restaurant.com"
                placeholderTextColor="#94a3b8"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                value={email}
                onChangeText={(t) => {
                  setEmail(t);
                  if (validationError) setValidationError(null);
                }}
              />
            </View>

            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Password</Text>
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Text style={styles.toggleText}>
                    {showPassword ? 'Hide' : 'Show'}
                  </Text>
                </TouchableOpacity>
              </View>
              <TextInput
                style={styles.input}
                placeholder="Enter password"
                placeholderTextColor="#94a3b8"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  if (validationError) setValidationError(null);
                }}
              />
            </View>

            {/* Quick Fill Pills for Easy Device Testing */}
            <View style={styles.quickFillContainer}>
              <Text style={styles.quickFillTitle}>Quick Demo Login:</Text>
              <View style={styles.pillsRow}>
                <TouchableOpacity
                  style={styles.pill}
                  onPress={() => handleQuickFill('owner')}
                  activeOpacity={0.7}
                >
                  <Text style={styles.pillText}>Owner Account</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.pill}
                  onPress={() => handleQuickFill('waiter')}
                  activeOpacity={0.7}
                >
                  <Text style={styles.pillText}>Waiter Account</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={[styles.primaryButton, isSubmitting && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={isSubmitting}
              activeOpacity={0.8}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={styles.primaryButtonText}>Sign In</Text>
              )}
            </TouchableOpacity>

            {/* Server Connection Config for Physical Android Testing */}
            <View style={styles.serverInfoSection}>
              <Text style={styles.serverUrlLabel}>Target Backend API:</Text>
              <Text style={styles.serverUrlText} numberOfLines={1}>
                {apiUrl || 'Resolving API...'}
              </Text>
              <TouchableOpacity
                style={styles.serverConfigBtn}
                onPress={() => {
                  setTempApiUrl(apiUrl);
                  setShowServerModal(true);
                }}
              >
                <Text style={styles.serverConfigBtnText}>Change Server IP / URL</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Server Configuration Modal */}
      <Modal
        visible={showServerModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowServerModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Configure API Endpoint</Text>
            <Text style={styles.modalDescription}>
              Select your network environment or enter your machine's local Wi-Fi IP:
            </Text>

            {/* Quick Presets */}
            <View style={styles.modalPresetsRow}>
              <TouchableOpacity
                style={styles.modalPresetBtn}
                onPress={() => setTempApiUrl('http://192.168.1.195:5000')}
              >
                <Text style={styles.modalPresetBtnText}>Wi-Fi (192.168.1.195)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalPresetBtn}
                onPress={() => setTempApiUrl('http://10.0.2.2:5000')}
              >
                <Text style={styles.modalPresetBtnText}>Emulator (10.0.2.2)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalPresetBtn}
                onPress={() => setTempApiUrl('http://localhost:5000')}
              >
                <Text style={styles.modalPresetBtnText}>Localhost</Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.modalInput}
              value={tempApiUrl}
              onChangeText={setTempApiUrl}
              placeholder="http://192.168.1.195:5000"
              placeholderTextColor="#94a3b8"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setShowServerModal(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleSaveServerUrl}
              >
                <Text style={styles.modalSaveBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 36,
  },
  header: {
    alignItems: 'center',
    marginBottom: 28,
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 1,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    color: '#64748b',
    fontWeight: '500',
  },
  errorBanner: {
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 10,
    padding: 14,
    marginBottom: 20,
  },
  errorBannerText: {
    color: '#b91c1c',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  quickFixBtn: {
    marginTop: 10,
    backgroundColor: '#b91c1c',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  quickFixBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  form: {
    width: '100%',
  },
  inputGroup: {
    marginBottom: 18,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
  },
  toggleText: {
    fontSize: 13,
    color: '#0284c7',
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    height: 52,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  quickFillContainer: {
    marginVertical: 14,
  },
  quickFillTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 8,
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  pill: {
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    minHeight: 40,
    justifyContent: 'center',
  },
  pillText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
  },
  primaryButton: {
    height: 52,
    backgroundColor: '#0284c7',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  serverInfoSection: {
    marginTop: 28,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    alignItems: 'center',
  },
  serverUrlLabel: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '500',
  },
  serverUrlText: {
    fontSize: 13,
    color: '#475569',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 3,
  },
  serverConfigBtn: {
    marginTop: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  serverConfigBtnText: {
    color: '#0284c7',
    fontSize: 13,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 8,
  },
  modalDescription: {
    fontSize: 14,
    color: '#64748b',
    lineHeight: 20,
    marginBottom: 16,
  },
  modalPresetsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
    flexWrap: 'wrap',
  },
  modalPresetBtn: {
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  modalPresetBtnText: {
    fontSize: 12,
    color: '#0f172a',
    fontWeight: '600',
  },
  modalInput: {
    height: 50,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#0f172a',
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  modalCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  modalCancelBtnText: {
    color: '#64748b',
    fontWeight: '600',
    fontSize: 15,
  },
  modalSaveBtn: {
    backgroundColor: '#0284c7',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  modalSaveBtnText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 15,
  },
});
