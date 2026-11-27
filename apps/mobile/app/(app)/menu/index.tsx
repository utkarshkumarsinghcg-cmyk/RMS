import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useOrderingMenuQuery, useCategoriesQuery } from '../../../src/hooks/useRestaurantQueries';
import { useCart, SelectedModifier } from '../../../src/context/CartContext';

const fallbackMenuItems = [
  {
    id: 'm-1',
    name: 'Paneer Butter Masala',
    description: 'Cottage cheese cubes in rich creamy tomato butter gravy',
    priceInPaise: 35000,
    categoryName: 'Main Course',
    categoryId: 'c-1',
    taxCategory: 'standard',
    isAvailable: true,
    modifierGroups: [
      {
        id: 'g-1',
        name: 'Spice Level',
        selectionType: 'single',
        minSelections: 1,
        maxSelections: 1,
        options: [
          { name: 'Mild', priceInPaise: 0 },
          { name: 'Medium', priceInPaise: 0 },
          { name: 'Extra Spicy', priceInPaise: 0 },
        ],
      },
      {
        id: 'g-2',
        name: 'Add Extra Cheese / Cream',
        selectionType: 'multiple',
        minSelections: 0,
        maxSelections: 2,
        options: [
          { name: 'Grated Amul Cheese', priceInPaise: 4000 },
          { name: 'Fresh Malai Cream', priceInPaise: 3000 },
        ],
      },
    ],
  },
  {
    id: 'm-2',
    name: 'Garlic Butter Naan',
    description: 'Leavened flatbread brushed with garlic and butter',
    priceInPaise: 8000,
    categoryName: 'Breads',
    categoryId: 'c-2',
    taxCategory: 'standard',
    isAvailable: true,
    modifierGroups: [],
  },
  {
    id: 'm-3',
    name: 'Fresh Mint Mojito',
    description: 'Chilled soda with fresh garden mint, lime, and crushed ice',
    priceInPaise: 16000,
    categoryName: 'Beverages',
    categoryId: 'c-3',
    taxCategory: 'standard',
    isAvailable: true,
    modifierGroups: [],
  },
  {
    id: 'm-4',
    name: 'Gulab Jamun with Ice Cream',
    description: 'Warm berry dumplings paired with vanilla ice cream',
    priceInPaise: 14000,
    categoryName: 'Desserts',
    categoryId: 'c-4',
    taxCategory: 'standard',
    isAvailable: true,
    modifierGroups: [],
  },
];

export default function MenuSelectionScreen() {
  const router = useRouter();
  const { activeTableNumber, items: cartItems, addItem, itemCount, subtotalInPaise, updateQuantity, removeItem, clearCart } = useCart();

  const { data: serverMenu, isLoading, refetch } = useOrderingMenuQuery();
  const { data: serverCategories } = useCategoriesQuery();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Customization modal state
  const [customizingItem, setCustomizingItem] = useState<any | null>(null);
  const [selectedMods, setSelectedMods] = useState<SelectedModifier[]>([]);
  const [itemQuantity, setItemQuantity] = useState<number>(1);
  const [itemNotes, setItemNotes] = useState<string>('');

  // Cart preview modal state
  const [showCartModal, setShowCartModal] = useState<boolean>(false);

  const menuItems = useMemo(() => {
    if (Array.isArray(serverMenu) && serverMenu.length > 0) {
      return serverMenu;
    }
    return fallbackMenuItems;
  }, [serverMenu]);

  const categories = useMemo(() => {
    const list = ['All'];
    if (Array.isArray(serverCategories) && serverCategories.length > 0) {
      serverCategories.forEach((c: any) => {
        if (!list.includes(c.name)) list.push(c.name);
      });
    } else {
      menuItems.forEach((m: any) => {
        const cat = m.categoryName || 'General';
        if (!list.includes(cat)) list.push(cat);
      });
    }
    return list;
  }, [serverCategories, menuItems]);

  const filteredItems = useMemo(() => {
    return menuItems.filter((item: any) => {
      const matchSearch =
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        (item.description && item.description.toLowerCase().includes(search.toLowerCase()));
      const matchCat =
        selectedCategory === 'All' || (item.categoryName || 'General') === selectedCategory;
      return matchSearch && matchCat;
    });
  }, [menuItems, search, selectedCategory]);

  const openCustomizeModal = (item: any) => {
    setCustomizingItem(item);
    setItemQuantity(1);
    setItemNotes('');

    // Pre-select defaults for single-choice groups with minSelections >= 1
    const initialMods: SelectedModifier[] = [];
    (item.modifierGroups || []).forEach((group: any) => {
      if (group.selectionType === 'single' && group.minSelections >= 1 && group.options.length > 0) {
        initialMods.push({
          groupId: group.id,
          groupName: group.name,
          optionName: group.options[0].name,
          priceInPaise: group.options[0].priceInPaise || 0,
        });
      }
    });
    setSelectedMods(initialMods);
  };

  const handleToggleModifier = (group: any, option: any) => {
    if (group.selectionType === 'single') {
      setSelectedMods((prev) => [
        ...prev.filter((m) => m.groupId !== group.id),
        {
          groupId: group.id,
          groupName: group.name,
          optionName: option.name,
          priceInPaise: option.priceInPaise || 0,
        },
      ]);
    } else {
      const exists = selectedMods.some(
        (m) => m.groupId === group.id && m.optionName === option.name
      );
      if (exists) {
        setSelectedMods((prev) =>
          prev.filter((m) => !(m.groupId === group.id && m.optionName === option.name))
        );
      } else {
        const currentGroupCount = selectedMods.filter((m) => m.groupId === group.id).length;
        if (group.maxSelections && currentGroupCount >= group.maxSelections) {
          Alert.alert('Selection Limit', `You can only select up to ${group.maxSelections} options in ${group.name}.`);
          return;
        }
        setSelectedMods((prev) => [
          ...prev,
          {
            groupId: group.id,
            groupName: group.name,
            optionName: option.name,
            priceInPaise: option.priceInPaise || 0,
          },
        ]);
      }
    }
  };

  const handleConfirmCustomization = () => {
    if (!customizingItem) return;

    // Validate minSelections for each group
    for (const group of customizingItem.modifierGroups || []) {
      const count = selectedMods.filter((m) => m.groupId === group.id).length;
      if (group.minSelections && count < group.minSelections) {
        Alert.alert(
          'Missing Selection',
          `Please select at least ${group.minSelections} option(s) for ${group.name}.`
        );
        return;
      }
    }

    addItem({
      menuItemId: customizingItem.id || customizingItem._id,
      name: customizingItem.name,
      basePriceInPaise: customizingItem.priceInPaise,
      quantity: itemQuantity,
      modifiers: selectedMods,
      notes: itemNotes.trim() || undefined,
    });

    setCustomizingItem(null);
  };

  const handleDirectAdd = (item: any) => {
    if (item.modifierGroups && item.modifierGroups.length > 0) {
      openCustomizeModal(item);
    } else {
      addItem({
        menuItemId: item.id || item._id,
        name: item.name,
        basePriceInPaise: item.priceInPaise,
        quantity: 1,
        modifiers: [],
      });
    }
  };

  const calculatedUnitPrice = useMemo(() => {
    if (!customizingItem) return 0;
    const modTotal = selectedMods.reduce((sum, m) => sum + m.priceInPaise, 0);
    return customizingItem.priceInPaise + modTotal;
  }, [customizingItem, selectedMods]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      {/* Table Context Banner */}
      <View style={styles.tableBanner}>
        <Text style={styles.tableBannerText}>
          Table: <Text style={styles.boldText}>{activeTableNumber || 'T-01'}</Text>
        </Text>
        <Text style={styles.itemsBadge}>{itemCount} Item(s) in Draft</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchSection}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search food, beverages..."
          placeholderTextColor="#94a3b8"
          value={search}
          onChangeText={setSearch}
          clearButtonMode="while-editing"
        />
      </View>

      {/* Category Pills */}
      <View style={styles.categorySection}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryPills}
        >
          {categories.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[styles.catPill, selectedCategory === cat && styles.activeCatPill]}
              onPress={() => setSelectedCategory(cat)}
              activeOpacity={0.7}
            >
              <Text
                style={[styles.catPillText, selectedCategory === cat && styles.activeCatPillText]}
              >
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Menu Items List */}
      {isLoading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0284c7" />
          <Text style={styles.loadingText}>Loading restaurant menu...</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.menuList}>
          {filteredItems.map((item: any) => {
            const hasModifiers = item.modifierGroups && item.modifierGroups.length > 0;
            const itemDraftQty = cartItems
              .filter((it) => it.menuItemId === (item.id || item._id))
              .reduce((sum, it) => sum + it.quantity, 0);

            return (
              <View key={item.id || item._id} style={styles.itemCard}>
                <View style={styles.itemInfo}>
                  <View style={styles.itemTitleRow}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    {hasModifiers && (
                      <View style={styles.customBadge}>
                        <Text style={styles.customBadgeText}>Customizable</Text>
                      </View>
                    )}
                  </View>

                  {item.description ? (
                    <Text style={styles.itemDesc} numberOfLines={2}>
                      {item.description}
                    </Text>
                  ) : null}

                  <Text style={styles.itemPrice}>₹{(item.priceInPaise / 100).toFixed(2)}</Text>
                </View>

                <View style={styles.itemAction}>
                  {hasModifiers ? (
                    <TouchableOpacity
                      style={styles.customizeBtn}
                      onPress={() => openCustomizeModal(item)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.customizeBtnText}>
                        {itemDraftQty > 0 ? `+ Add (${itemDraftQty})` : 'Customize +'}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={styles.addBtn}
                      onPress={() => handleDirectAdd(item)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.addBtnText}>
                        {itemDraftQty > 0 ? `+ Add (${itemDraftQty})` : '+ Add'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* Floating Bottom Cart Bar */}
      {itemCount > 0 && (
        <View style={styles.cartBar}>
          <TouchableOpacity
            style={styles.cartInfo}
            onPress={() => setShowCartModal(true)}
            activeOpacity={0.7}
          >
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{itemCount}</Text>
            </View>
            <View>
              <Text style={styles.cartSubtotal}>
                ₹{(subtotalInPaise / 100).toFixed(2)}
              </Text>
              <Text style={styles.cartTapHint}>Tap to view draft order</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.reviewBtn}
            onPress={() => setShowCartModal(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.reviewBtnText}>Review Draft →</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Modifier Customization Modal */}
      <Modal
        visible={!!customizingItem}
        transparent
        animationType="slide"
        onRequestClose={() => setCustomizingItem(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>{customizingItem?.name}</Text>
                <Text style={styles.sheetBasePrice}>
                  Base: ₹{((customizingItem?.priceInPaise || 0) / 100).toFixed(2)}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setCustomizingItem(null)}
                style={styles.sheetCloseBtn}
              >
                <Text style={styles.sheetCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.sheetContent}>
              {(customizingItem?.modifierGroups || []).map((group: any) => {
                const isSingle = group.selectionType === 'single';
                const isRequired = group.minSelections > 0;

                return (
                  <View key={group.id} style={styles.modGroupSection}>
                    <View style={styles.modGroupHeader}>
                      <Text style={styles.modGroupName}>{group.name}</Text>
                      <Text style={styles.modGroupRequirement}>
                        {isRequired ? `Required (Choose ${isSingle ? '1' : group.minSelections})` : 'Optional'}
                      </Text>
                    </View>

                    <View style={styles.optionsList}>
                      {group.options.map((opt: any, optIdx: number) => {
                        const isSelected = selectedMods.some(
                          (m) => m.groupId === group.id && m.optionName === opt.name
                        );

                        return (
                          <TouchableOpacity
                            key={optIdx}
                            style={[styles.optCard, isSelected && styles.activeOptCard]}
                            onPress={() => handleToggleModifier(group, opt)}
                            activeOpacity={0.7}
                          >
                            <View style={styles.optTitleRow}>
                              <View style={[styles.radioDot, isSelected && styles.activeRadioDot]} />
                              <Text style={[styles.optName, isSelected && styles.activeOptName]}>
                                {opt.name}
                              </Text>
                            </View>
                            <Text style={styles.optPrice}>
                              {opt.priceInPaise > 0
                                ? `+₹${(opt.priceInPaise / 100).toFixed(2)}`
                                : 'Free'}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                );
              })}

              {/* Special Instructions Input */}
              <View style={styles.notesSection}>
                <Text style={styles.notesLabel}>Special Kitchen Instructions</Text>
                <TextInput
                  style={styles.notesInput}
                  placeholder="e.g. Extra spicy, no onions, sauce on side"
                  placeholderTextColor="#94a3b8"
                  value={itemNotes}
                  onChangeText={setItemNotes}
                />
              </View>
            </ScrollView>

            {/* Stepper & Confirm Footer */}
            <View style={styles.sheetFooter}>
              <View style={styles.qtyStepper}>
                <TouchableOpacity
                  style={styles.stepperBtn}
                  onPress={() => setItemQuantity((q) => Math.max(1, q - 1))}
                >
                  <Text style={styles.stepperBtnText}>−</Text>
                </TouchableOpacity>
                <Text style={styles.stepperQtyText}>{itemQuantity}</Text>
                <TouchableOpacity
                  style={styles.stepperBtn}
                  onPress={() => setItemQuantity((q) => q + 1)}
                >
                  <Text style={styles.stepperBtnText}>+</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.confirmAddBtn}
                onPress={handleConfirmCustomization}
                activeOpacity={0.8}
              >
                <Text style={styles.confirmAddBtnText}>
                  Add • ₹{((calculatedUnitPrice * itemQuantity) / 100).toFixed(2)}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Cart Review Draft Modal */}
      <Modal
        visible={showCartModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCartModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>Draft Order</Text>
                <Text style={styles.sheetBasePrice}>
                  Table {activeTableNumber || 'T-01'} • {itemCount} Items
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowCartModal(false)}
                style={styles.sheetCloseBtn}
              >
                <Text style={styles.sheetCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.sheetContent}>
              {cartItems.map((it) => (
                <View key={it.draftId} style={styles.draftItemRow}>
                  <View style={styles.draftItemLeft}>
                    <Text style={styles.draftItemName}>{it.name}</Text>
                    {it.modifiers.map((m, idx) => (
                      <Text key={idx} style={styles.draftModText}>
                        • {m.optionName} {m.priceInPaise > 0 ? `(+₹${(m.priceInPaise / 100).toFixed(2)})` : ''}
                      </Text>
                    ))}
                    {it.notes ? (
                      <Text style={styles.draftNotesText}>Note: {it.notes}</Text>
                    ) : null}
                    <Text style={styles.draftItemPrice}>
                      ₹{(it.lineTotalInPaise / 100).toFixed(2)}
                    </Text>
                  </View>

                  <View style={styles.draftItemRight}>
                    <TouchableOpacity
                      style={styles.miniStepperBtn}
                      onPress={() => updateQuantity(it.draftId, -1)}
                    >
                      <Text style={styles.miniStepperText}>−</Text>
                    </TouchableOpacity>
                    <Text style={styles.draftQtyText}>{it.quantity}</Text>
                    <TouchableOpacity
                      style={styles.miniStepperBtn}
                      onPress={() => updateQuantity(it.draftId, 1)}
                    >
                      <Text style={styles.miniStepperText}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              <TouchableOpacity
                style={styles.clearCartBtn}
                onPress={() => {
                  clearCart();
                  setShowCartModal(false);
                }}
              >
                <Text style={styles.clearCartText}>Clear Draft Items</Text>
              </TouchableOpacity>
            </ScrollView>

            <View style={styles.cartModalFooter}>
              <View style={styles.cartModalSubtotalRow}>
                <Text style={styles.cartModalTotalLabel}>Subtotal</Text>
                <Text style={styles.cartModalTotalAmount}>
                  ₹{(subtotalInPaise / 100).toFixed(2)}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.checkoutNavBtn}
                onPress={() => {
                  setShowCartModal(false);
                  Alert.alert(
                    'Order Draft Ready',
                    `Order with ${itemCount} items (₹${(subtotalInPaise / 100).toFixed(2)}) is staged for Table ${activeTableNumber}. Ready for Sunday 15: Send to Kitchen!`
                  );
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.checkoutNavBtnText}>
                  Proceed to Order Review (Sunday 15)
                </Text>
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
    backgroundColor: '#f8fafc',
  },
  tableBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#0f172a',
  },
  tableBannerText: {
    color: '#94a3b8',
    fontSize: 13,
  },
  boldText: {
    color: '#ffffff',
    fontWeight: '800',
  },
  itemsBadge: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
  },
  searchSection: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: '#ffffff',
  },
  searchInput: {
    height: 44,
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#0f172a',
  },
  categorySection: {
    backgroundColor: '#ffffff',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  categoryPills: {
    paddingHorizontal: 16,
    gap: 8,
  },
  catPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    minHeight: 36,
    justifyContent: 'center',
  },
  activeCatPill: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  catPillText: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  activeCatPillText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
  },
  menuList: {
    padding: 16,
    paddingBottom: 100,
    gap: 12,
  },
  itemCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemInfo: {
    flex: 1,
    paddingRight: 12,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  customBadge: {
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  customBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0369a1',
  },
  itemDesc: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 6,
    lineHeight: 16,
  },
  itemPrice: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  itemAction: {
    alignItems: 'flex-end',
  },
  addBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  customizeBtn: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#86efac',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customizeBtnText: {
    color: '#166534',
    fontSize: 13,
    fontWeight: '700',
  },
  cartBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#0f172a',
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  cartInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cartBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadgeText: {
    color: '#ffffff',
    fontWeight: '900',
    fontSize: 15,
  },
  cartSubtotal: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
  },
  cartTapHint: {
    fontSize: 11,
    color: '#94a3b8',
  },
  reviewBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 10,
    minHeight: 48,
    justifyContent: 'center',
  },
  reviewBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  sheetBasePrice: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
  },
  sheetCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCloseText: {
    fontSize: 16,
    color: '#475569',
    fontWeight: '700',
  },
  sheetContent: {
    padding: 20,
    gap: 18,
  },
  modGroupSection: {
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 16,
  },
  modGroupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modGroupName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  modGroupRequirement: {
    fontSize: 12,
    color: '#0284c7',
    fontWeight: '600',
  },
  optionsList: {
    gap: 8,
  },
  optCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    minHeight: 48,
  },
  activeOptCard: {
    borderColor: '#0284c7',
    backgroundColor: '#f0f9ff',
  },
  optTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  radioDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#cbd5e1',
  },
  activeRadioDot: {
    borderColor: '#0284c7',
    backgroundColor: '#0284c7',
  },
  optName: {
    fontSize: 14,
    color: '#334155',
    fontWeight: '500',
  },
  activeOptName: {
    color: '#0369a1',
    fontWeight: '700',
  },
  optPrice: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  notesSection: {
    marginTop: 4,
  },
  notesLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  notesInput: {
    height: 48,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  sheetFooter: {
    flexDirection: 'row',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 12,
    alignItems: 'center',
  },
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    height: 48,
  },
  stepperBtn: {
    width: 44,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0f172a',
  },
  stepperQtyText: {
    width: 32,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  confirmAddBtn: {
    flex: 1,
    height: 48,
    backgroundColor: '#0284c7',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmAddBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  draftItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  draftItemLeft: {
    flex: 1,
  },
  draftItemName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  draftModText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  draftNotesText: {
    fontSize: 12,
    color: '#ea580c',
    marginTop: 2,
    fontStyle: 'italic',
  },
  draftItemPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 4,
  },
  draftItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniStepperBtn: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniStepperText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  draftQtyText: {
    fontSize: 14,
    fontWeight: '700',
    minWidth: 20,
    textAlign: 'center',
  },
  clearCartBtn: {
    marginTop: 14,
    alignItems: 'center',
    padding: 10,
  },
  clearCartText: {
    color: '#dc2626',
    fontSize: 13,
    fontWeight: '600',
  },
  cartModalFooter: {
    padding: 18,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  cartModalSubtotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cartModalTotalLabel: {
    fontSize: 16,
    color: '#64748b',
    fontWeight: '600',
  },
  cartModalTotalAmount: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0f172a',
  },
  checkoutNavBtn: {
    height: 50,
    backgroundColor: '#0284c7',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkoutNavBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
});
