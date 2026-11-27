import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MobileApi } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export function useTablesQuery() {
  const { activeBranch } = useAuth();
  return useQuery({
    queryKey: ['tables', activeBranch?.id],
    queryFn: () => MobileApi.getTables(),
    staleTime: 1000 * 15,
  });
}

export function useTableDetailQuery(tableId: string | null) {
  return useQuery({
    queryKey: ['table', tableId],
    queryFn: () => (tableId ? MobileApi.getTableById(tableId) : null),
    enabled: !!tableId,
    staleTime: 1000 * 15,
  });
}

export function useOrderingMenuQuery() {
  const { activeBranch } = useAuth();
  return useQuery({
    queryKey: ['ordering-menu', activeBranch?.id],
    queryFn: () => MobileApi.getOrderingMenu(),
    staleTime: 1000 * 60, // 1 minute
  });
}

export function useCategoriesQuery() {
  const { activeBranch } = useAuth();
  return useQuery({
    queryKey: ['categories', activeBranch?.id],
    queryFn: () => MobileApi.getCategories(),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

export function useTableOrdersQuery(tableId: string | null) {
  return useQuery({
    queryKey: ['orders', 'table', tableId],
    queryFn: () => (tableId ? MobileApi.getOrders({ tableId, status: 'placed,preparing,ready,served' }) : []),
    enabled: !!tableId,
    staleTime: 1000 * 10,
  });
}

export function useOrderDetailQuery(orderId: string | null) {
  return useQuery({
    queryKey: ['order', orderId],
    queryFn: () => (orderId ? MobileApi.getOrderById(orderId) : null),
    enabled: !!orderId,
    staleTime: 1000 * 10,
  });
}

export function useBranchOrdersQuery(status?: string) {
  const { activeBranch } = useAuth();
  return useQuery({
    queryKey: ['orders', 'branch', activeBranch?.id, status],
    queryFn: () => MobileApi.getOrders(status ? { status } : undefined),
    enabled: !!activeBranch?.id,
    staleTime: 1000 * 10,
  });
}

export function useOrderInvoiceQuery(orderId: string | null) {
  return useQuery({
    queryKey: ['invoice', 'order', orderId],
    queryFn: async () => {
      if (!orderId) return null;
      const res = await MobileApi.getInvoices({ orderId });
      return Array.isArray(res) && res.length > 0 ? res[0] : null;
    },
    enabled: !!orderId,
    staleTime: 1000 * 15,
  });
}

export function useCheckoutOrderMutation() {
  const queryClient = useQueryClient();
  const { activeBranch } = useAuth();

  return useMutation({
    mutationFn: ({ orderId, notes }: { orderId: string; notes?: string }) =>
      MobileApi.checkoutOrder(orderId, { notes }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order', variables.orderId] });
      queryClient.invalidateQueries({ queryKey: ['invoice', 'order', variables.orderId] });
      queryClient.invalidateQueries({ queryKey: ['tables', activeBranch?.id] });
    },
  });
}

export function useCreateOrderMutation() {
  const queryClient = useQueryClient();
  const { activeBranch } = useAuth();

  return useMutation({
    mutationFn: (payload: any) => MobileApi.createOrder(payload),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['tables', activeBranch?.id] });
      if (data?.tableId) {
        queryClient.invalidateQueries({ queryKey: ['table', data.tableId] });
        queryClient.invalidateQueries({ queryKey: ['orders', 'table', data.tableId] });
      }
      queryClient.invalidateQueries({ queryKey: ['kitchen-tickets'] });
    },
  });
}

export function useUpdateTableStatusMutation() {
  const queryClient = useQueryClient();
  const { activeBranch } = useAuth();

  return useMutation({
    mutationFn: ({ tableId, status }: { tableId: string; status: string }) =>
      MobileApi.updateTableStatus(tableId, status),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['tables', activeBranch?.id] });
      queryClient.invalidateQueries({ queryKey: ['table', variables.tableId] });
    },
  });
}
