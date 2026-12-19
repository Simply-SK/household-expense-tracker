import { useState, useEffect } from 'react';
import { collection, onSnapshot, doc, setDoc, serverTimestamp, query, where } from 'firebase/firestore';
import { db } from '../firebase.ts';
import { DROPDOWN_CATEGORY_ORDER, FIXED_ITEMS, getCategoryDisplayName } from '../constants.ts';
import { CategoryName } from '../types.ts';

export interface DropdownItem {
    name: string;
    category: CategoryName;
    suggestedUnit?: string;
    isCustom?: boolean;
}

export interface DropdownItemGroup {
    category: CategoryName;
    label: string;
    items: DropdownItem[];
}

export const groupItemsByCategory = (items: DropdownItem[]): DropdownItemGroup[] =>
    DROPDOWN_CATEGORY_ORDER
        .map((category) => ({
            category,
            label: getCategoryDisplayName(category),
            items: items.filter((item) => item.name !== 'Other' && item.category === category),
        }))
        .filter((group) => group.items.length > 0);

/**
 * Normalizes document ID so items like "Brown Bread" and "brown bread"
 * reference the same Firestore document, preventing duplicates.
 */
export const saveCustomItem = async (
    rawName: string,
    uid?: string,
    category: CategoryName = 'Custom',
    familyId?: string
): Promise<void> => {
    const trimmed = rawName.trim();
    if (!trimmed || trimmed.toLowerCase() === 'other') return;

    const docId = trimmed.toLowerCase().replace(/[^a-z0-9_-]/g, '_');

    await setDoc(
        doc(db, 'custom_items', docId),
        {
            name: trimmed,
            category,
            suggestedUnit: 'unit',
            createdBy: uid || null,
            ...(familyId ? { familyId } : {}),
            createdAt: serverTimestamp(),
        },
        { merge: true }
    );
};

export const useCustomItems = (familyId?: string) => {
    const [customItems, setCustomItems] = useState<DropdownItem[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);

    useEffect(() => {
        // Real-time listener on 'custom_items' collection
        const customItemsQuery = familyId
            ? query(collection(db, 'custom_items'), where('familyId', '==', familyId))
            : collection(db, 'custom_items');
        const unsubscribe = onSnapshot(
            customItemsQuery,
            (snapshot) => {
                const fetched: DropdownItem[] = snapshot.docs.map((d) => {
                    const data = d.data();
                    return {
                        name: (data.name as string) || d.id,
                        category: (data.category as CategoryName) || 'Custom',
                        suggestedUnit: (data.suggestedUnit as string) || 'unit',
                        isCustom: true,
                    };
                });

                // Sort custom items alphabetically
                fetched.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
                setCustomItems(fetched);
                setIsLoading(false);
            },
            (err) => {
                console.error('Error fetching custom items:', err);
                setIsLoading(false);
            }
        );

        return () => unsubscribe();
    }, [familyId]);

    // Separate default items from "Other"
    const defaultItems = FIXED_ITEMS.filter((i) => i.name !== 'Other');
    const otherItem = FIXED_ITEMS.find((i) => i.name === 'Other') || {
        name: 'Other',
        category: 'Custom' as CategoryName,
        suggestedUnit: 'unit',
    };

    // Filter out any custom items that duplicate hardcoded names (case-insensitive)
    const existingNames = new Set(defaultItems.map((i) => i.name.toLowerCase()));
    const uniqueCustom = customItems.filter((ci) => !existingNames.has(ci.name.toLowerCase()));

    // Ensure "Other" is always at the very bottom
    const combinedItems: DropdownItem[] = [...defaultItems, ...uniqueCustom, otherItem];

    return { customItems, combinedItems, isLoading };
};