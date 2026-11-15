/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { User } from 'firebase/auth';
import { PlusCircle, AlertCircle, Store } from 'lucide-react';
import { FIXED_ITEMS } from '../constants.ts';
import { CategoryName, Shop } from '../types.ts';
import { getTodayDateString } from '../utils/formatters.ts';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import { groupItemsByCategory, useCustomItems, saveCustomItem } from '../hooks/useCustomItems.ts';
import { getCategoryForItem } from '../utils/aiCategorizer.ts';

interface QuickAddFormProps {
  currentUser: User;
  selectedDate?: string;
  fixedShopId?: string;
  fixedShopName?: string;
  shops?: Shop[];
  onSuccessToast?: (msg: string) => void;
}

export const QuickAddForm: React.FC<QuickAddFormProps> = ({
  currentUser,
  selectedDate,
  fixedShopId,
  fixedShopName,
  shops = [],
  onSuccessToast,
}) => {
  // Call the hook at the top of QuickAddForm
  const { combinedItems } = useCustomItems();
  const groupedItems = groupItemsByCategory(combinedItems);
  const [itemKey, setItemKey] = useState<string>(FIXED_ITEMS[0].name);
  const [customItemName, setCustomItemName] = useState<string>('');
  const [quantity, setQuantity] = useState<string>('1');
  const [unit, setUnit] = useState<string>(FIXED_ITEMS[0].suggestedUnit || 'ltr');
  const [cost, setCost] = useState<string>('');
  const [date, setDate] = useState<string>(selectedDate || getTodayDateString());

  // Shop states
  const [selectedShopId, setSelectedShopId] = useState<string>(fixedShopId || '');
  const effectiveShopId = fixedShopId !== undefined ? fixedShopId : selectedShopId;

  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const isOther = itemKey === 'Other';

  const handleItemChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setItemKey(val);
    setError(null);

    const match = combinedItems.find((item) => item.name === val);
    if (match && val !== 'Other') {
      setUnit(match.suggestedUnit || '');
    } else if (val === 'Other') {
      setUnit('unit');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validation
    if (!itemKey) {
      setError('Please select an item.');
      return;
    }

    if (isOther && !customItemName.trim()) {
      setError('Please enter a custom item name.');
      return;
    }

    const parsedCost = parseFloat(cost);
    if (isNaN(parsedCost) || parsedCost <= 0) {
      setError('Please enter a valid cost in INR (greater than 0).');
      return;
    }

    const parsedQty = parseFloat(quantity);
    if (isNaN(parsedQty) || parsedQty <= 0) {
      setError('Please enter a valid quantity (greater than 0).');
      return;
    }

    if (!date) {
      setError('Please select a valid date.');
      return;
    }

    // Determine category
    let category: CategoryName = 'Custom';
    const foundItem = FIXED_ITEMS.find((i) => i.name === itemKey);
    if (foundItem) {
      category = foundItem.category;
    }

    const finalItemName = isOther ? customItemName.trim() : itemKey;
    const purchaser = currentUser.displayName || currentUser.email?.split('@')[0] || 'Family Member';

    setIsSaving(true);

    try {
      if (isOther) {
        try {
          category = await getCategoryForItem(finalItemName);
        } catch (error) {
          console.error('AI categorization failed; using Custom category:', error);
          category = 'Custom';
        }
      }

      // If custom item was entered under "Other", save to 'custom_items' so it is remembered
      if (isOther && customItemName.trim()) {
        await saveCustomItem(customItemName.trim(), currentUser.uid, category);
      }
      // Save directly to Cloud Firestore 'expenses' collection
      await addDoc(collection(db, 'expenses'), {
        uid: currentUser.uid,
        purchasedBy: purchaser,
        itemName: finalItemName,
        itemKey,
        customItemName: isOther ? customItemName.trim() : null,
        category,
        quantity: Math.round(parsedQty * 100) / 100,
        unit: unit.trim() || null,
        cost: Math.round(parsedCost * 100) / 100,
        date,
        shopId: effectiveShopId || null, // <-- NEW: Saves to shop
        createdAt: serverTimestamp(),
      });

      if (onSuccessToast) {
        onSuccessToast(`Logged ${finalItemName} (₹${parsedCost.toFixed(2)}) to real-time cloud!`);
      }

      // Reset fields for the next entry while keeping the date
      setCost('');
      setCustomItemName('');
      setError(null);
    } catch (err: any) {
      console.error('Error adding expense to Firestore:', err);
      try {
        handleFirestoreError(err, OperationType.CREATE, 'expenses');
      } catch (fErr: any) {
        if (err?.message?.includes('Missing or insufficient permissions')) {
          setError('Permission denied by Firestore rules. Please ensure rules are published.');
        } else if (err?.message?.includes('API key not valid')) {
          setError('Invalid Firebase API key in src/firebase.ts.');
        } else {
          setError('Failed to sync to cloud: ' + (err.message || 'Check connection'));
        }
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3.5 flex-wrap gap-2">
        <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
          Quick Log Expense
        </h2>
        <span className="text-xs text-slate-500">
          Purchased by <strong className="text-slate-800">{currentUser.displayName || currentUser.email}</strong>
        </span>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 p-3 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-xl"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          {/* Item Dropdown */}
          <div className={isOther ? 'sm:col-span-4' : 'sm:col-span-5'}>
            <label
              htmlFor="expense-item-select"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Item <span className="text-rose-500">*</span>
            </label>
            <select
              id="expense-item-select"
              value={itemKey}
              onChange={handleItemChange}
              className="w-full min-h-[48px] px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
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

          {/* Custom Name (Revealed only when "Other" is chosen) */}
          {isOther && (
            <div className="sm:col-span-3">
              <label
                htmlFor="expense-custom-name"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Custom Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="expense-custom-name"
                type="text"
                required
                value={customItemName}
                onChange={(e) => setCustomItemName(e.target.value)}
                placeholder="e.g. Bread, Paneer"
                className="w-full min-h-[48px] px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          )}

          {/* Quantity & Unit */}
          <div className={isOther ? 'sm:col-span-5' : 'sm:col-span-4'}>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="expense-quantity"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Quantity
                </label>
                <input
                  id="expense-quantity"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full min-h-[48px] px-3 py-2 text-sm text-center tabular-nums bg-white border border-slate-300 rounded-xl text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="expense-unit"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Unit <span className="text-slate-400 font-normal">(opt)</span>
                </label>
                <input
                  id="expense-unit"
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="pkt, kg, ltr"
                  className="w-full min-h-[48px] px-3 py-2 text-sm text-center bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Cost in INR */}
          <div className={isOther ? 'sm:col-span-4' : 'sm:col-span-3'}>
            <label
              htmlFor="expense-cost"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Cost (INR ₹) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 font-bold text-base">
                ₹
              </div>
              <input
                id="expense-cost"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                required
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="0.00"
                className="w-full min-h-[48px] pl-8 pr-3 py-2 text-base tabular-nums bg-white border border-slate-300 rounded-xl text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          {/* Date Picker */}
          <div className={isOther ? 'sm:col-span-4' : 'sm:col-span-3'}>
            <label
              htmlFor="expense-date"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Date
            </label>
            <input
              id="expense-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[48px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          {/* Shop Selection or Locked Badge */}
          <div className="sm:col-span-12">
            {fixedShopName ? (
              <div className="flex items-center gap-2 p-3 bg-slate-100 rounded-xl border border-slate-200">
                <Store className="w-4 h-4 text-slate-600" />
                <span className="text-xs text-slate-500 font-medium">Logging to:</span>
                <span className="text-sm font-bold text-slate-900">{fixedShopName}</span>
              </div>
            ) : (
              fixedShopId === undefined && shops && shops.length > 0 && (
                <div>
                  <label htmlFor="expense-shop-select" className="block text-xs font-semibold text-slate-700 mb-1">
                    Shop (Optional)
                  </label>
                  <select
                    id="expense-shop-select"
                    value={selectedShopId}
                    onChange={(e) => setSelectedShopId(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    <option value="">General / Unassigned</option>
                    {shops.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )
            )}
          </div>

          {/* Submit Button */}
          <div className="sm:col-span-12 flex justify-end mt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="w-full sm:w-auto min-h-[48px] px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 active:scale-[0.99] disabled:opacity-50"
            >
              <PlusCircle className="w-5 h-5" aria-hidden="true" />
              <span>{isSaving ? 'Syncing to Cloud...' : 'Add Expense'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};