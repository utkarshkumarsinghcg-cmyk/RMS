import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator, StyleSheet, Text } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { SocketProvider } from '../src/context/SocketContext';
import { CartProvider } from '../src/context/CartContext';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      retry: 2,
    },
  },
});

function RootNavigation() {
  const { isAuthenticated, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const segList = segments as string[];
    const inAuthGroup = segList[0] === '(auth)';

    if (!isAuthenticated && !inAuthGroup) {
      // Redirect to login if unauthenticated
      router.replace('/(auth)/login');
    } else if (isAuthenticated && inAuthGroup && segList[1] !== 'select-branch') {
      // Redirect to home if already authenticated
      router.replace('/(app)');
    }
  }, [isAuthenticated, isLoading, segments, router]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Initializing RMS Mobile...</Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#ffffff' },
          headerTintColor: '#0f172a',
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: '#f8fafc' },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/login" options={{ title: 'Staff Sign In', headerShown: false }} />
        <Stack.Screen name="(auth)/select-branch" options={{ title: 'Select Branch', presentation: 'modal' }} />
        <Stack.Screen name="(app)/index" options={{ title: 'RMS Waiter Dashboard', headerShown: false }} />
        <Stack.Screen name="(app)/tables/index" options={{ title: 'Floor & Tables' }} />
        <Stack.Screen name="(app)/tables/[id]" options={{ title: 'Table Detail' }} />
        <Stack.Screen name="(app)/menu/index" options={{ title: 'Menu & Add Items' }} />
        <Stack.Screen name="(app)/orders/review" options={{ title: 'Review Order' }} />
        <Stack.Screen name="(app)/orders/[id]" options={{ title: 'Order Status' }} />
        <Stack.Screen name="(app)/orders/[id]/bill" options={{ title: 'Bill Preview' }} />
        <Stack.Screen name="(app)/orders/history" options={{ title: 'Past Orders' }} />
        <Stack.Screen name="(app)/notifications/index" options={{ title: 'Live Alerts & KOT' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SocketProvider>
          <CartProvider>
            <RootNavigation />
          </CartProvider>
        </SocketProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#64748b',
    fontWeight: '500',
  },
});
