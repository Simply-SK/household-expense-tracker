/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { User } from 'firebase/auth';
import { collection, addDoc, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { Store, Plus, ChevronRight, X, AlertCircle, ShoppingBag, Trash2 } from 'lucide-react';
import { Expense, Shop } from '../types.ts';
import { formatINR, formatMonthName } from '../utils/formatters.ts';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';

interface ShopManagerProps {
    shops: Shop[];
    currentMonthExpenses: Expense[];
    currentUser: User;
    currentYear: number;
    currentMonthIndex: number;
    onSelectShop: (shop: Shop) => void;
    onSelectGeneral?: () => void;
    onSuccessToast: (msg: string) => void;
    onErrorToast: (msg: string) => void;
}

export const ShopManager: React.FC<ShopManagerProps> = ({
    shops,
    currentMonthExpenses,
    currentUser,
    currentYear,
    currentMonthIndex,
    onSelectShop,
    onSelectGeneral,
    onSuccessToast,
    onErrorToast,
}) => {
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
    const [shopName, setShopName] = useState<string>('');
    const [modalError, setModalError] = useState<string | null>(null);
    const [isCreating, setIsCreating] = useState<boolean>(false);
    const [deletingShopId, setDeletingShopId] = useState<string | null>(null);

    // Aggregate current month totals per shopId and unassigned
    const { shopTotals, generalStats } = useMemo(() => {
        const totals: Record<string, { total: number; count: number }> = {};
        shops.forEach((s) => {
            totals[s.id] = { total: 0, count: 0 };
        });

        const general = { total: 0, count: 0 };

        currentMonthExpenses.forEach((exp) => {
            const cost = Number(exp.cost) || 0;
            if (exp.shopId && totals[exp.shopId]) {
                totals[exp.shopId].total += cost;
                totals[exp.shopId].count += 1;
            } else {
                general.total += cost;
                general.count += 1;
            }
        });

        return { shopTotals: totals, generalStats: general };
    }, [shops, currentMonthExpenses]);

    const handleOpenModal = () => {
        setShopName('');
        setModalError(null);
        setIsCreating(false); // <-- THIS IS THE FIX. It resets the stuck button.
        setIsModalOpen(true);
    };

    const handleCreateShop = async (e: React.FormEvent) => {
        e.preventDefault();
        setModalError(null);

        const trimmed = shopName.trim();
        if (!trimmed) {
            setModalError('Please enter a shop name.');
            return;
        }

        if (trimmed.length > 80) {
            setModalError('Shop name must be 80 characters or fewer.');
            return;
        }

        const duplicate = shops.some((s) => s.name.toLowerCase() === trimmed.toLowerCase());
        if (duplicate) {
            setModalError(`"${trimmed}" already exists in your shops list.`);
            return;
        }

        setIsCreating(true);
        try {
            // 1. Save to Firestore
            await addDoc(collection(db, 'shops'), {
                name: trimmed,
                createdAt: serverTimestamp() as any,
                createdBy: currentUser.uid,
            });

            // 2. Clear the input immediately
            setShopName('');

            // 3. CLOSE THE MODAL FIRST (before the toast)
            setIsModalOpen(false);
            setIsCreating(false);

            // 4. Show the toast AFTER the modal is closed
            setTimeout(() => {
                onSuccessToast(`Added shop "${trimmed}"!`);
            }, 50);

        } catch (err: any) {
            console.error('Error:', err);
            setModalError(err?.message || 'Could not add shop.');
        } finally {
        setIsCreating(false); // This ALWAYS runs, even if it fails!
    }
};

    const handleDeleteShop = async (shop: Shop) => {
        if (!window.confirm(`Delete "${shop.name}"? Its expenses will not be deleted.`)) {
            return;
        }

        setDeletingShopId(shop.id);
        try {
            await deleteDoc(doc(db, 'shops', shop.id));
            onSuccessToast(`Deleted shop "${shop.name}".`);
        } catch (err) {
            console.error('Error deleting shop from Firestore:', err);
            try {
                handleFirestoreError(err, OperationType.DELETE, `shops/${shop.id}`);
            } catch {
                onErrorToast(
                    'Failed to delete shop: ' +
                    (err instanceof Error ? err.message : 'Permission denied')
                );
            }
        } finally {
            setDeletingShopId(null);
        }
    };

    return (
        <section
            aria-labelledby="shops-heading"
            className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5"
        >
            {/* Header Row */}
            <div className="flex items-center justify-between gap-2 mb-3.5 flex-wrap">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="p-2 rounded-xl bg-slate-900 text-white shrink-0">
                        <Store className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                        <h2 id="shops-heading" className="text-sm sm:text-base font-bold text-slate-900 truncate">
                            Shops & Stores
                        </h2>
                        <p className="text-[11px] text-slate-500 truncate">
                            {formatMonthName(currentYear, currentMonthIndex)} spending by shop
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleOpenModal}
                    className="min-h-[44px] px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Add New Shop</span>
                </button>
            </div>

            {/* Shops Grid / Cards */}
            {shops.length === 0 && generalStats.count === 0 ? (
                <div className="p-5 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center space-y-2">
                    <p className="text-xs font-medium text-slate-600">
                        No shops added yet (e.g., DMart, Local Store, Supermarket).
                    </p>
                    <button
                        type="button"
                        onClick={handleOpenModal}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 underline underline-offset-2"
                    >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        Add your first shop
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {shops.map((shop) => {
                        const stats = shopTotals[shop.id] || { total: 0, count: 0 };
                        return (
                            <div
                                key={shop.id}
                                className="min-h-[68px] w-full p-1.5 bg-slate-50 hover:bg-slate-100/90 border border-slate-200/90 hover:border-slate-300 rounded-xl transition-all flex items-center gap-1.5 group"
                            >
                                <button
                                    type="button"
                                    onClick={() => onSelectShop(shop)}
                                    className="min-w-0 min-h-[56px] flex-1 p-2 text-left flex items-center justify-between gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 rounded-lg"
                                >
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-1.5">
                                            <Store className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
                                            <span className="text-sm font-bold text-slate-900 truncate">{shop.name}</span>
                                        </div>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                            {stats.count} {stats.count === 1 ? 'item' : 'items'} this month
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                                            {formatINR(stats.total)}
                                        </span>
                                        <ChevronRight
                                            className="w-4 h-4 text-slate-400 group-hover:text-slate-800 group-hover:translate-x-0.5 transition-all"
                                            aria-hidden="true"
                                        />
                                    </div>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDeleteShop(shop)}
                                    disabled={deletingShopId === shop.id}
                                    aria-label={`Delete ${shop.name}`}
                                    title={`Delete ${shop.name}`}
                                    className="min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 disabled:opacity-50"
                                >
                                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </button>
                            </div>
                        );
                    })}

                    {/* General / Unassigned Expenses Card (preserves old data seamlessly) */}
                    {(generalStats.count > 0 || shops.length > 0) && (
                        <button
                            type="button"
                            onClick={onSelectGeneral}
                            disabled={!onSelectGeneral}
                            className="min-h-[68px] w-full p-3.5 bg-amber-50/40 hover:bg-amber-50/80 border border-amber-200/80 rounded-xl text-left transition-all flex items-center justify-between gap-2 group focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 disabled:cursor-default"
                        >
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                    <ShoppingBag className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                                    <span className="text-sm font-bold text-slate-900 truncate">
                                        General / Unassigned
                                    </span>
                                </div>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                    {generalStats.count} {generalStats.count === 1 ? 'item' : 'items'} without a shop
                                </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                                    {formatINR(generalStats.total)}
                                </span>
                                {onSelectGeneral && (
                                    <ChevronRight
                                        className="w-4 h-4 text-slate-400 group-hover:text-slate-800 group-hover:translate-x-0.5 transition-all"
                                        aria-hidden="true"
                                    />
                                )}
                            </div>
                        </button>
                    )}
                </div>
            )}

            {/* ADD NEW SHOP MODAL */}
            {isModalOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="add-shop-title"
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
                >
                    <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                                    <Store className="w-4 h-4" aria-hidden="true" />
                                </div>
                                <h3 id="add-shop-title" className="text-base font-bold text-slate-900">
                                    Add New Shop
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="text-slate-400 hover:text-slate-600 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg"
                                aria-label="Close modal"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {modalError && (
                            <div
                                role="alert"
                                className="flex items-center gap-2 p-3 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-xl"
                            >
                                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" aria-hidden="true" />
                                <span>{modalError}</span>
                            </div>
                        )}

                        <form onSubmit={handleCreateShop} className="space-y-4">
                            <div>
                                <label
                                    htmlFor="new-shop-name"
                                    className="block text-xs font-semibold text-slate-700 mb-1"
                                >
                                    Shop Name <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    id="new-shop-name"
                                    type="text"
                                    required
                                    autoFocus
                                    maxLength={80}
                                    value={shopName}
                                    onChange={(e) => setShopName(e.target.value)}
                                    placeholder="e.g., DMart, Local Kirana, Reliance Fresh"
                                    className="w-full min-h-[48px] px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="min-h-[48px] px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isCreating}
                                    className="min-h-[48px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                                >
                                    <Plus className="w-4 h-4" aria-hidden="true" />
                                    <span>{isCreating ? 'Saving...' : 'Save Shop'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </section>
    );
};