import React, { createContext, useContext, useState, useMemo, useCallback } from 'react';

export interface SelectedModifier {
  groupId: string;
  groupName: string;
  optionName: string;
  priceInPaise: number;
}

export interface DraftOrderItem {
  draftId: string;
  menuItemId: string;
  name: string;
  basePriceInPaise: number;
  quantity: number;
  modifiers: SelectedModifier[];
  notes?: string;
  unitPriceInPaise: number;
  lineTotalInPaise: number;
}

interface CartContextType {
  activeTableId: string | null;
  activeTableNumber: string | null;
  items: DraftOrderItem[];
  itemCount: number;
  subtotalInPaise: number;
  setActiveTable: (tableId: string | null, tableNumber: string | null) => void;
  addItem: (params: {
    menuItemId: string;
    name: string;
    basePriceInPaise: number;
    quantity: number;
    modifiers: SelectedModifier[];
    notes?: string;
  }) => void;
  updateQuantity: (draftId: string, delta: number) => void;
  removeItem: (draftId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextType | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [activeTableId, setActiveTableId] = useState<string | null>(null);
  const [activeTableNumber, setActiveTableNumber] = useState<string | null>(null);
  const [items, setItems] = useState<DraftOrderItem[]>([]);

  const setActiveTable = useCallback(
    (tableId: string | null, tableNumber: string | null) => {
      if (activeTableId && tableId && activeTableId !== tableId) {
        setItems([]);
      }
      setActiveTableId(tableId);
      setActiveTableNumber(tableNumber);
    },
    [activeTableId]
  );

  const addItem = useCallback(
    (params: {
      menuItemId: string;
      name: string;
      basePriceInPaise: number;
      quantity: number;
      modifiers: SelectedModifier[];
      notes?: string;
    }) => {
      const modifierSum = params.modifiers.reduce((sum, m) => sum + m.priceInPaise, 0);
      const unitPrice = params.basePriceInPaise + modifierSum;
      const draftId = `${params.menuItemId}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

      const newItem: DraftOrderItem = {
        draftId,
        menuItemId: params.menuItemId,
        name: params.name,
        basePriceInPaise: params.basePriceInPaise,
        quantity: params.quantity,
        modifiers: params.modifiers,
        notes: params.notes,
        unitPriceInPaise: unitPrice,
        lineTotalInPaise: unitPrice * params.quantity,
      };

      setItems((prev) => [...prev, newItem]);
    },
    []
  );

  const updateQuantity = useCallback((draftId: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((it) => {
          if (it.draftId !== draftId) return it;
          const newQty = it.quantity + delta;
          if (newQty <= 0) return null;
          return {
            ...it,
            quantity: newQty,
            lineTotalInPaise: it.unitPriceInPaise * newQty,
          };
        })
        .filter((it): it is DraftOrderItem => it !== null)
    );
  }, []);

  const removeItem = useCallback((draftId: string) => {
    setItems((prev) => prev.filter((it) => it.draftId !== draftId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const itemCount = useMemo(() => items.reduce((sum, it) => sum + it.quantity, 0), [items]);
  const subtotalInPaise = useMemo(
    () => items.reduce((sum, it) => sum + it.lineTotalInPaise, 0),
    [items]
  );

  const value = useMemo(
    () => ({
      activeTableId,
      activeTableNumber,
      items,
      itemCount,
      subtotalInPaise,
      setActiveTable,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [
      activeTableId,
      activeTableNumber,
      items,
      itemCount,
      subtotalInPaise,
      setActiveTable,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextType {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
