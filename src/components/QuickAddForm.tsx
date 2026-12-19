/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { User } from 'firebase/auth';
import { PlusCircle, AlertCircle, Store } from 'lucide-react';
import { FIXED_ITEMS } from '../constants.ts';
import { CategoryName, ExpenseType, Shop } from '../types.ts';
import { getTodayDateString } from '../utils/formatters.ts';
import { db, DEFAULT_FAMILY_ID, handleFirestoreError, OperationType } from '../firebase.ts';
import { groupItemsByCategory, useCustomItems, saveCustomItem } from '../hooks/useCustomItems.ts';
import { getCategoryForItem } from '../utils/aiCategorizer.ts';
import { BUTTON_PRIMARY } from '../theme.ts';
import { Card } from './ui/index.ts';

interface QuickAddFormProps {
  currentUser: User;
  selectedDate?: string;
  fixedShopId?: string;
  fixedShopName?: string;
  shops: Shop[];
  familyId?: string;
  onSuccessToast?: (msg: string) => void;
}

export const QuickAddForm: React.FC<QuickAddFormProps> = ({
  currentUser,
  selectedDate,
  fixedShopId,
  fixedShopName,
  shops = [],
  familyId,
  onSuccessToast,
}) => {
  const resolvedFamilyId = familyId || DEFAULT_FAMILY_ID;
  // Call the hook at the top of QuickAddForm
  const { combinedItems } = useCustomItems(resolvedFamilyId);
  const groupedItems = groupItemsByCategory(combinedItems);
  const [itemKey, setItemKey] = useState<string>(FIXED_ITEMS[0].name);
  const [customItemName, setCustomItemName] = useState<string>('');
  const [quantity, setQuantity] = useState<string>('1');
  const [unit, setUnit] = useState<string>(FIXED_ITEMS[0].suggestedUnit || 'ltr');
  const [cost, setCost] = useState<string>('');
  const [date, setDate] = useState<string>(selectedDate || getTodayDateString());
  const [expenseType, setExpenseType] = useState<ExpenseType>('regular');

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
        await saveCustomItem(customItemName.trim(), currentUser.uid, category, resolvedFamilyId);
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
        expenseType,
        familyId: resolvedFamilyId,
        createdAt: serverTimestamp(),
      });

      if (onSuccessToast) {
        onSuccessToast(`Logged ${finalItemName} (₹${parsedCost.toFixed(2)}) to real-time cloud!`);
      }

      // Reset fields for the next entry.
      setItemKey(FIXED_ITEMS[0].name);
      setCost('');
      setCustomItemName('');
      setQuantity('1');
      setUnit(FIXED_ITEMS[0].suggestedUnit || 'ltr');
      setDate(selectedDate || getTodayDateString());
      setSelectedShopId('');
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

  const sortedShops = [...shops].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  );
  const inputClassName =
    'min-h-[48px] w-full rounded-2xl border border-slate-200 bg-slate-50/50 px-4 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10';
  const labelClassName =
    'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600';

  return (
    <Card className="space-y-4 p-5">
      <h2 className="text-lg font-extrabold text-slate-900">Add expense</h2>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <fieldset>
          <legend className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">Expense type</legend>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={expenseType === 'regular'}
              onClick={() => setExpenseType('regular')}
              className={`min-h-[44px] rounded-xl border px-3 text-sm font-semibold ${expenseType === 'regular' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700'}`}
            >
              Regular Expense
            </button>
            <button
              type="button"
              aria-pressed={expenseType === 'credit_card'}
              onClick={() => setExpenseType('credit_card')}
              className={`min-h-[44px] rounded-xl border px-3 text-sm font-semibold ${expenseType === 'credit_card' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700'}`}
            >
              Credit Card Bill
            </button>
          </div>
        </fieldset>
        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label htmlFor="expense-item-select" className={labelClassName}>
            Item <span className="text-rose-500">*</span>
          </label>
          <select
            id="expense-item-select"
            value={itemKey}
            onChange={handleItemChange}
            className={inputClassName}
          >
            {groupedItems.map((group) => (
              <optgroup key={group.category} label={group.label}>
                {group.items.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </optgroup>
            ))}
            <option value="Other">Other</option>
          </select>
        </div>

        {isOther && (
          <div>
            <label htmlFor="expense-custom-name" className={labelClassName}>
              Custom item name <span className="text-rose-500">*</span>
            </label>
            <input
              id="expense-custom-name"
              type="text"
              required
              value={customItemName}
              onChange={(event) => setCustomItemName(event.target.value)}
              placeholder="Enter custom item name"
              className={inputClassName}
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="expense-quantity" className={labelClassName}>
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
              onChange={(event) => setQuantity(event.target.value)}
              className={`${inputClassName} tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="expense-unit" className={labelClassName}>
              Unit
            </label>
            <input
              id="expense-unit"
              type="text"
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
              placeholder="e.g. kg, ltr, pkt"
              className={inputClassName}
            />
          </div>
        </div>

        <div>
          <label htmlFor="expense-cost" className={labelClassName}>
            Cost in INR <span className="text-rose-500">*</span>
          </label>
          <input
            id="expense-cost"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            required
            value={cost}
            onChange={(event) => setCost(event.target.value)}
            placeholder="₹ 0.00"
            className={`${inputClassName} font-bold tabular-nums`}
          />
        </div>

        <div>
          <label htmlFor="expense-date" className={labelClassName}>
            Date
          </label>
          <input
            id="expense-date"
            type="date"
            required
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className={inputClassName}
          />
        </div>

        {fixedShopId !== undefined ? (
          <div className="flex min-h-[48px] items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4">
            <Store className="h-4 w-4 text-slate-600" aria-hidden="true" strokeWidth={2} />
            <span className="text-sm font-semibold text-slate-800">
              {fixedShopName || 'General / Unassigned'}
            </span>
          </div>
        ) : (
          <div>
            <label htmlFor="expense-shop-select" className={labelClassName}>
              Shop
            </label>
            <select
              id="expense-shop-select"
              value={selectedShopId}
              onChange={(event) => setSelectedShopId(event.target.value)}
              className={inputClassName}
            >
              <option value="">General / Unassigned</option>
              {sortedShops.map((shop) => (
                <option key={shop.id} value={shop.id}>
                  {shop.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <button
          type="submit"
          disabled={isSaving}
          className={`${BUTTON_PRIMARY} mt-2 min-h-[52px] w-full`}
        >
          <PlusCircle className="h-5 w-5" aria-hidden="true" strokeWidth={2} />
          <span>{isSaving ? 'Saving expense…' : 'Save expense'}</span>
        </button>
      </form>
    </Card>
  );
};