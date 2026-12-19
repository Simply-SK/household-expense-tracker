/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { groupItemsByCategory, useCustomItems, saveCustomItem } from '../hooks/useCustomItems.ts';
import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { doc, deleteDoc, updateDoc } from 'firebase/firestore';
import { Trash2, Pencil, Lock, Tag, UserCheck, CalendarDays, X, Check, AlertCircle, Store, Receipt } from 'lucide-react';
import { CategoryName, Expense, ExpenseType, Shop } from '../types.ts';
import { getExpenseType, ExpenseTypeFilter } from '../utils/expenseType.ts';
import { formatFriendlyDate, formatINR, sanitizeText } from '../utils/formatters.ts';
import { CATEGORY_COLORS, FIXED_ITEMS } from '../constants.ts';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from '../theme.ts';
import { Card, EmptyState, SectionHeader } from './ui/index.ts';

interface ExpenseListProps {
  expenses: Expense[];
  currentUser: User;
  shops?: Shop[]; // <-- NEW
  familyId: string;
  onToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
  selectedDayFilter: string | null;
  onClearDayFilter: () => void;
  selectedCategoryFilter: CategoryName | null;
  onClearCategoryFilter: () => void;
  initialExpenseTypeFilter?: ExpenseTypeFilter;
}

export const ExpenseList: React.FC<ExpenseListProps> = ({
  expenses,
  currentUser,
  shops = [], // <-- NEW
  familyId,
  onToast,
  selectedDayFilter,
  onClearDayFilter,
  selectedCategoryFilter,
  onClearCategoryFilter,
  initialExpenseTypeFilter = 'regular',
}) => {
  // State for confirm delete modal
  const { combinedItems } = useCustomItems(familyId);
  const groupedItems = groupItemsByCategory(combinedItems);
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // State for edit expense modal
  const [expenseToEdit, setExpenseToEdit] = useState<Expense | null>(null);
  const [editItemKey, setEditItemKey] = useState<string>('');
  const [editCustomName, setEditCustomName] = useState<string>('');
  const [editQuantity, setEditQuantity] = useState<string>('1');
  const [editUnit, setEditUnit] = useState<string>('');
  const [editCost, setEditCost] = useState<string>('');
  const [editDate, setEditDate] = useState<string>('');
  const [editShopId, setEditShopId] = useState<string>(''); // <-- NEW
  const [editError, setEditError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [expenseTypeFilter, setExpenseTypeFilter] = useState<ExpenseTypeFilter>(initialExpenseTypeFilter);
  const [editExpenseType, setEditExpenseType] = useState<ExpenseType>('regular');

  // Filter expenses if day or category filter is active
  let filtered = [...expenses];
  if (expenseTypeFilter !== 'all') {
    filtered = filtered.filter((expense) => getExpenseType(expense, shops) === expenseTypeFilter);
  }
  if (selectedDayFilter) {
    filtered = filtered.filter((e) => e.date === selectedDayFilter);
  }
  if (selectedCategoryFilter) {
    filtered = filtered.filter((e) => e.category === selectedCategoryFilter);
  }

  // Sort: date descending, then timestamp
  filtered.sort((a, b) => {
    if (a.date !== b.date) {
      return b.date.localeCompare(a.date);
    }
    const aTime = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt || 0);
    const bTime = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt || 0);
    return bTime - aTime;
  });

  // Group by date
  const groups: { date: string; items: Expense[]; subtotal: number }[] = [];
  filtered.forEach((item) => {
    let group = groups.find((g) => g.date === item.date);
    if (!group) {
      group = { date: item.date, items: [], subtotal: 0 };
      groups.push(group);
    }
    group.items.push(item);
    group.subtotal += Number(item.cost) || 0;
  });

  const handleOpenEdit = (item: Expense) => {
    setExpenseToEdit(item);
    setEditItemKey(item.itemKey || item.itemName);
    setEditCustomName(item.customItemName || (item.itemKey === 'Other' ? item.itemName : ''));
    setEditQuantity(String(item.quantity));
    setEditUnit(item.unit || '');
    setEditCost(String(item.cost));
    setEditDate(item.date);
    setEditShopId(item.shopId || ''); // <-- NEW
    setEditExpenseType(getExpenseType(item, shops));
    setEditError(null);
  };

  const handleEditItemChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setEditItemKey(val);
    const match = combinedItems.find((i) => i.name === val);
    if (match && val !== 'Other') {
      setEditUnit(match.suggestedUnit || '');
    } else if (val === 'Other') {
      setEditUnit('unit');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseToEdit) return;

    if (editItemKey === 'Other' && !editCustomName.trim()) {
      setEditError('Please enter a custom item name.');
      return;
    }

    const parsedCost = parseFloat(editCost);
    if (isNaN(parsedCost) || parsedCost <= 0) {
      setEditError('Please enter a valid cost in INR.');
      return;
    }

    const parsedQty = parseFloat(editQuantity);
    if (isNaN(parsedQty) || parsedQty <= 0) {
      setEditError('Please enter a valid quantity.');
      return;
    }

    if (!editDate) {
      setEditError('Please select a valid date.');
      return;
    }

    let category: CategoryName = 'Custom';
    const foundItem = combinedItems.find((i) => i.name === editItemKey);
    if (foundItem) {
      category = foundItem.category;
    }

    const finalItemName = editItemKey === 'Other' ? editCustomName.trim() : editItemKey;

    setIsUpdating(true);
    try {
      if (editItemKey === 'Other' && editCustomName.trim()) {
        await saveCustomItem(editCustomName.trim(), currentUser.uid, category, familyId);
      }
      await updateDoc(doc(db, 'expenses', expenseToEdit.id), {
        itemName: finalItemName,
        itemKey: editItemKey,
        customItemName: editItemKey === 'Other' ? editCustomName.trim() : null,
        category,
        quantity: Math.round(parsedQty * 100) / 100,
        unit: editUnit.trim() || null,
        cost: Math.round(parsedCost * 100) / 100,
        date: editDate,
        shopId: editShopId || null, // <-- NEW
        expenseType: editExpenseType,
        familyId: expenseToEdit.familyId || familyId,
      });

      onToast(`Updated ${finalItemName} in real-time cloud!`, 'success');
      setExpenseToEdit(null);
    } catch (err: any) {
      console.error('Error updating expense in Firestore:', err);
      try {
        handleFirestoreError(err, OperationType.UPDATE, `expenses/${expenseToEdit.id}`);
      } catch (fErr) {
        setEditError('Could not save changes: ' + (err.message || 'Permission denied'));
      }
    } finally {
      setIsUpdating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!expenseToDelete) return;
    setIsDeleting(true);

    try {
      await deleteDoc(doc(db, 'expenses', expenseToDelete.id));
      onToast(`Deleted ${expenseToDelete.itemName} from cloud.`, 'info');
      setExpenseToDelete(null);
    } catch (err: any) {
      console.error('Error deleting expense in Firestore:', err);
      try {
        handleFirestoreError(err, OperationType.DELETE, `expenses/${expenseToDelete.id}`);
      } catch (fErr) {
        onToast('Failed to delete expense: ' + (err.message || 'Permission denied'), 'error');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2" aria-label="Expense type filter">
        {([
          ['regular', 'Regular'],
          ['credit_card', 'Credit Card'],
          ['all', 'All'],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setExpenseTypeFilter(value)}
            className={`min-h-[44px] rounded-xl border text-xs font-semibold ${expenseTypeFilter === value ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {/* Active Filter Banner */}
      {(selectedDayFilter || selectedCategoryFilter) && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-900 text-white rounded-xl shadow-xs text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span>Filtered by:</span>
            {selectedDayFilter && (
              <span className="font-semibold bg-slate-800 px-2.5 py-1 rounded-md flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                {selectedDayFilter}
                <button
                  type="button"
                  onClick={onClearDayFilter}
                  className="ml-0.5 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg hover:bg-slate-700 hover:text-rose-300 focus:outline-none"
                  aria-label="Remove day filter"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            )}
            {selectedCategoryFilter && (
              <span className="font-semibold bg-slate-800 px-2.5 py-1 rounded-md flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                {selectedCategoryFilter}
                <button
                  type="button"
                  onClick={onClearCategoryFilter}
                  className="ml-0.5 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg hover:bg-slate-700 hover:text-rose-300 focus:outline-none"
                  aria-label="Remove category filter"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              onClearDayFilter();
              onClearCategoryFilter();
            }}
            className="min-h-[44px] rounded-lg px-2 text-xs font-semibold text-slate-300 underline underline-offset-2 hover:text-white"
          >
            Clear filters
          </button>
        </div>
      )}

      {/* Empty State */}
      {groups.length === 0 ? (
        <Card className="px-4">
          <EmptyState
            icon={Receipt}
            title="No expenses logged yet"
            description={
              selectedDayFilter || selectedCategoryFilter
                ? 'No matching expenses for the active filter.'
                : 'Add an expense above to instantly sync it across your family devices.'
            }
          />
        </Card>
      ) : (
        /* Daily Groups */
        groups.map((group) => (
          <Card
            key={group.date}
            className="p-0"
          >
            {/* Daily Subtotal Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-100 bg-white/95 px-1 py-2 backdrop-blur">
              <div className="flex min-w-0 items-center gap-2">
                <CalendarDays className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                <span className="truncate text-xs font-bold uppercase text-slate-700">
                  {formatFriendlyDate(group.date)}
                </span>
                <span className="hidden text-[11px] tabular-nums text-slate-400 sm:inline">
                  ({group.items.length})
                </span>
              </div>
              <div className="shrink-0 text-right">
                <span className="text-xs font-extrabold tabular-nums text-slate-900">
                  {formatINR(group.subtotal)}
                </span>
              </div>
            </div>

            {/* List of items for this day */}
            <div>
              {group.items.map((item) => {
                const isOwner = item.uid === currentUser.uid;
                const displayName = sanitizeText(item.itemName || item.itemKey || 'Item');
                const categoryColor = CATEGORY_COLORS[item.category] || CATEGORY_COLORS.Custom;
                const shopName = shops.find((s) => s.id === item.shopId)?.name || 'General / Unassigned';

                return (
                  <div
                    key={item.id}
                    className="mb-2 flex items-center justify-between gap-3 border-b border-slate-100 p-3.5 last:mb-0 last:border-b-0 hover:bg-slate-50/60"
                  >
                    {/* Left: item, quantity, shop, category, and purchaser */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-bold text-slate-900 break-words">
                          {displayName}
                        </span>
                        {item.itemKey === 'Other' && (
                          <span className="text-[10px] text-slate-400 font-medium">(Other)</span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-slate-500">
                        <span className="font-medium tabular-nums">
                          {item.quantity} {item.unit || ''}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <Store className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                          <span className="truncate">{shopName}</span>
                        </span>
                        <span
                          className={`rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold ${categoryColor.text}`}
                        >
                          {item.category}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                          <span>{isOwner ? 'You' : item.purchasedBy}</span>
                        </span>
                      </div>
                    </div>

                    {/* Right: Cost & Action Buttons */}
                    <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                      <span className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums">
                        {formatINR(item.cost)}
                      </span>

                      {/* Owner Edit & Delete Buttons or Lock */}
                      {isOwner ? (
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                            aria-label={`Edit ${displayName}`}
                            title="Edit expense"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setExpenseToDelete(item)}
                            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                            aria-label={`Delete ${displayName}`}
                            title="Delete expense"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div
                          className="flex min-h-[44px] min-w-[44px] items-center justify-center text-slate-300"
                          title={`Logged by ${item.purchasedBy}`}
                          aria-label={`Logged by ${item.purchasedBy}`}
                        >
                          <Lock className="h-[14px] w-[14px]" />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        ))
      )}

      {/* EDIT EXPENSE MODAL */}
      {expenseToEdit && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        >
          <Card className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto p-5">
            <div id="edit-dialog-title" className="border-b border-slate-100 pb-3">
              <SectionHeader
                icon={Pencil}
                title="Edit Expense"
                action={
                  <button
                    type="button"
                    onClick={() => setExpenseToEdit(null)}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    aria-label="Close edit modal"
                  >
                    <X className="h-4 w-4" />
                  </button>
                }
              />
            </div>

            {editError && (
              <div
                role="alert"
                className="flex items-center gap-2 p-3 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-xl"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" aria-hidden="true" />
                <span>{editError}</span>
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <fieldset>
                <legend className="mb-1.5 block text-xs font-semibold text-slate-700">Expense type</legend>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setEditExpenseType('regular')} className={`min-h-[44px] rounded-xl border text-sm font-semibold ${editExpenseType === 'regular' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200'}`}>Regular Expense</button>
                  <button type="button" onClick={() => setEditExpenseType('credit_card')} className={`min-h-[44px] rounded-xl border text-sm font-semibold ${editExpenseType === 'credit_card' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200'}`}>Credit Card Bill</button>
                </div>
              </fieldset>
              {/* Item selection */}
              <div>
                <label
                  htmlFor="edit-item-select"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Item
                </label>
                <select
                  id="edit-item-select"
                  value={editItemKey}
                  onChange={handleEditItemChange}
                  className="w-full min-h-[48px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  {groupedItems.map((group) => (
                    <optgroup key={group.category} label={group.label}>
                      {group.items.map((item) => (
                        <option key={item.name} value={item.name}>
                          {item.name} ({group.label})
                        </option>
                      ))}
                    </optgroup>
                  ))}
                  <option value="Other">Other (enter custom item)</option>
                </select>
              </div>

              {/* Custom item name if Other */}
              {editItemKey === 'Other' && (
                <div>
                  <label
                    htmlFor="edit-custom-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Custom Name *
                  </label>
                  <input
                    id="edit-custom-name"
                    type="text"
                    required
                    value={editCustomName}
                    onChange={(e) => setEditCustomName(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              )}

              {/* Quantity & Unit with inputMode="decimal" */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="edit-quantity"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Quantity
                  </label>
                  <input
                    id="edit-quantity"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    required
                    value={editQuantity}
                    onChange={(e) => setEditQuantity(e.target.value)}
                    className="w-full min-h-[48px] px-3 py-2 text-sm text-center tabular-nums bg-white border border-slate-300 rounded-xl text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-unit"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Unit
                  </label>
                  <input
                    id="edit-unit"
                    type="text"
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value)}
                    placeholder="pkt, kg, ltr"
                    className="w-full min-h-[48px] px-3 py-2 text-sm text-center bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>

              {/* Cost in INR with inputMode="decimal" */}
              <div>
                <label
                  htmlFor="edit-cost"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Cost (INR ₹) *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 font-bold text-sm">
                    ₹
                  </div>
                  <input
                    id="edit-cost"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    required
                    value={editCost}
                    onChange={(e) => setEditCost(e.target.value)}
                    className="w-full min-h-[48px] pl-8 pr-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-xl text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>

              {/* Date */}
              <div>
                <label
                  htmlFor="edit-date"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Date
                </label>
                <input
                  id="edit-date"
                  type="date"
                  required
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full min-h-[48px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              {/* NEW: Shop Selection in Edit Modal */}
              {shops.length > 0 && (
                <div>
                  <label
                    htmlFor="edit-shop-select"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Shop (Optional)
                  </label>
                  <select
                    id="edit-shop-select"
                    value={editShopId}
                    onChange={(e) => setEditShopId(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    <option value="">General / Unassigned</option>
                    {shops.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Actions */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setExpenseToEdit(null)}
                  className={`${BUTTON_SECONDARY} w-full px-4 text-xs`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className={`${BUTTON_PRIMARY} w-full px-4 text-xs`}
                >
                  <Check className="w-4 h-4" />
                  <span>{isUpdating ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Accessible Confirmation Modal for Delete */}
      {expenseToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        >
          <Card className="w-full max-w-sm space-y-4 p-5">
            <div id="delete-dialog-title">
              <SectionHeader
                icon={Trash2}
                title="Delete from Cloud?"
                subtitle="This removes the expense for all family members."
              />
            </div>

            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 text-xs space-y-1.5">
              <div className="flex justify-between font-medium">
                <span className="text-slate-600">Item:</span>
                <span className="text-slate-900 font-semibold">{expenseToDelete.itemName}</span>
              </div>
              <div className="flex justify-between font-medium">
                <span className="text-slate-600">Amount:</span>
                <span className="text-slate-900 font-bold tabular-nums">
                  {formatINR(expenseToDelete.cost)}
                </span>
              </div>
              <div className="flex justify-between font-medium">
                <span className="text-slate-600">Date:</span>
                <span className="text-slate-900">{expenseToDelete.date}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setExpenseToDelete(null)}
                className={`${BUTTON_SECONDARY} w-full px-4 text-xs`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-rose-600 px-4 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-rose-700 disabled:opacity-50"
              >
                {isDeleting ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};