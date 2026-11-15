/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
} from 'firebase/firestore';
import {
  WalletCards,
  LogOut,
  Calendar as CalendarIcon,
  ListFilter,
  Store,
  PlusCircle,
  Users,
  Smartphone,
  AlertTriangle,
  X,
} from 'lucide-react';
import { CategoryName, Expense, Shop, UserProfile } from './types.ts';
import { ShopManager } from './components/ShopManager.tsx';
import { ShopDetails } from './components/ShopDetails.tsx';
import { MonthlyComparisonChart } from './components/MonthlyComparisonChart.tsx';
import { formatMonthName, getTodayDateString } from './utils/formatters.ts';
import { auth, db, isFirebaseConfigured, handleFirestoreError, OperationType } from './firebase.ts';
import { AuthScreen } from './components/AuthScreen.tsx';
import { QuickAddForm } from './components/QuickAddForm.tsx';
import { ExpenseList } from './components/ExpenseList.tsx';
import { SummaryCard } from './components/SummaryCard.tsx';
import { CalendarView } from './components/CalendarView.tsx';
import { Toast, ToastMessage } from './components/Toast.tsx';
import { PWAInstallPrompt } from './components/PWAInstallPrompt.tsx';
import { ExpensioChat } from './components/ExpensioChat.tsx';

type MobileTab = 'add' | 'list' | 'calendar' | 'family';

export default function App() {
  // Firebase Auth State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  // Firestore Real-Time Expenses
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Present Day Tracking (auto-updates when clock passes midnight or device wakes up)
  const [todayStr, setTodayStr] = useState<string>(getTodayDateString());

  // Month Navigation State
  const initialDate = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(initialDate.getFullYear());
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number>(initialDate.getMonth());

  // Filters & Views
  const [selectedDayFilter, setSelectedDayFilter] = useState<string | null>(null);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<CategoryName | null>(null);
  const [mobileTab, setMobileTab] = useState<MobileTab>('list');

  // Notifications
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [showConfigModal, setShowConfigModal] = useState<boolean>(false);
  const [shops, setShops] = useState<Shop[]>([]);
  const [activeShopId, setActiveShopId] = useState<string | null>(null);

  // 1. Firebase Auth listener with persistent login
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists()) {
            setUserProfile(userDoc.data() as UserProfile);
          } else {
            setUserProfile({
              uid: user.uid,
              displayName: user.displayName || user.email?.split('@')[0] || 'Family Member',
              email: user.email || '',
            });
          }
        } catch (e) {
          console.warn('Could not fetch user profile document:', e);
        }
      } else {
        setUserProfile(null);
        setExpenses([]);
      }
      setAuthLoading(false);
    });

    return () => unsubscribeAuth();
  }, []);

  // 2. Real-Time Cloud Sync using Firestore onSnapshot
  useEffect(() => {
    if (!currentUser) return;

    setSyncError(null);

    // Listen to the entire expenses collection in real-time
    const unsubscribeExpenses = onSnapshot(
      collection(db, 'expenses'),
      (snapshot) => {
        const loaded: Expense[] = [];
        snapshot.forEach((d) => {
          const data = d.data();
          loaded.push({
            id: d.id,
            uid: data.uid || '',
            purchasedBy: data.purchasedBy || 'Family',
            itemName: data.itemName || 'Item',
            itemKey: data.itemKey || data.itemName,
            customItemName: data.customItemName,
            category: data.category || 'Custom',
            quantity: Number(data.quantity) || 1,
            unit: data.unit || undefined,
            cost: Number(data.cost) || 0,
            shopId: data.shopId || undefined,
            date: data.date || getTodayDateString(),
            createdAt: data.createdAt,
          });
        });
        setExpenses(loaded);
      },
      (error) => {
        console.error('Firestore real-time sync failed:', error);
        setSyncError(
          error.message?.includes('Missing or insufficient permissions')
            ? 'Access denied by Firestore security rules. Please ensure rules are published.'
            : 'Cloud sync error: ' + error.message
        );
        try {
          handleFirestoreError(error, OperationType.LIST, 'expenses');
        } catch (_) { }
      }
    );

    // Listen to the shops collection in real-time
    const unsubscribeShops = onSnapshot(collection(db, 'shops'), (snapshot) => {
      const loadedShops: Shop[] = [];
      snapshot.forEach((d) => {
        const data = d.data();
        loadedShops.push({
          id: d.id,
          name: data.name || 'Unnamed Shop',
          createdAt: data.createdAt,
          createdBy: data.createdBy,
        });
      });
      loadedShops.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
      setShops(loadedShops);
    });

    return () => {
      unsubscribeExpenses();
      unsubscribeShops();
    };
  }, [currentUser]);

  // 3. Automatic Midnight Rollover & Date Tracking
  useEffect(() => {
    const checkDateRollOver = () => {
      const currentRealToday = getTodayDateString();
      setTodayStr((prev) => {
        if (prev !== currentRealToday) {
          const [curY, curM] = currentRealToday.split('-').map(Number);
          setSelectedYear((oldYear) => {
            const [oldY] = prev.split('-').map(Number);
            return oldYear === oldY ? curY : oldYear;
          });
          setSelectedMonthIndex((oldMonth) => {
            const [, oldM] = prev.split('-').map(Number);
            return oldMonth === oldM - 1 ? curM - 1 : oldMonth;
          });
          return currentRealToday;
        }
        return prev;
      });
    };

    const intervalId = setInterval(checkDateRollOver, 15000);
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkDateRollOver();
      }
    };
    window.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, []);

  useEffect(() => {
    if (activeShopId === null && window.matchMedia('(max-width: 767px)').matches) {
      if (selectedDayFilter !== null || selectedCategoryFilter !== null) {
        setMobileTab('list');
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeShopId, mobileTab, selectedDayFilter, selectedCategoryFilter]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setActiveShopId(null);
      setToast({
        id: `toast_${Date.now()}`,
        type: 'info',
        text: 'Logged out of family session.',
      });
    } catch (err: any) {
      console.error('Logout error:', err);
    }
  };

  const handlePrevMonth = () => {
    if (selectedMonthIndex === 0) {
      setSelectedYear((prev) => prev - 1);
      setSelectedMonthIndex(11);
    } else {
      setSelectedMonthIndex((prev) => prev - 1);
    }
    setSelectedDayFilter(null);
  };

  const handleNextMonth = () => {
    if (selectedMonthIndex === 11) {
      setSelectedYear((prev) => prev + 1);
      setSelectedMonthIndex(0);
    } else {
      setSelectedMonthIndex((prev) => prev + 1);
    }
    setSelectedDayFilter(null);
  };

  const handleJumpToToday = () => {
    const [curY, curM] = todayStr.split('-').map(Number);
    setSelectedYear(curY);
    setSelectedMonthIndex(curM - 1);
    setSelectedDayFilter(todayStr);
    setMobileTab('list');
  };

  const handleResetToCurrentMonth = () => {
    const [curY, curM] = todayStr.split('-').map(Number);
    setSelectedYear(curY);
    setSelectedMonthIndex(curM - 1);
    setSelectedDayFilter(null);
  };

  const [realY, realM] = todayStr.split('-').map(Number);
  const isCurrentRealMonth = selectedYear === realY && selectedMonthIndex === realM - 1;

  // Filter expenses belonging to currently selected month
  const currentMonthExpenses = useMemo(() => {
    const monthPrefix = `${selectedYear}-${String(selectedMonthIndex + 1).padStart(2, '0')}`;
    return expenses.filter((e) => e.date.startsWith(monthPrefix));
  }, [expenses, selectedYear, selectedMonthIndex]);
  const isFilteredView =
    activeShopId === null &&
    (selectedDayFilter !== null || selectedCategoryFilter !== null);
  const selectedDayLabel = selectedDayFilter
    ? (() => {
        const [year, month, day] = selectedDayFilter.split('-').map(Number);
        return new Date(year, month - 1, day).toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      })()
    : null;
  const filteredViewTitle = [
    selectedCategoryFilter,
    selectedDayLabel,
  ].filter(Boolean).join(' · ');
  const clearFilters = () => {
    setSelectedDayFilter(null);
    setSelectedCategoryFilter(null);
    setMobileTab('list');
  };

  const mobileSummaryCard = (
    <section aria-labelledby="mobile-summary-heading">
      <SummaryCard
        currentYear={selectedYear}
        currentMonthIndex={selectedMonthIndex}
        onPrevMonth={handlePrevMonth}
        onNextMonth={handleNextMonth}
        onResetToCurrentMonth={handleResetToCurrentMonth}
        isCurrentRealMonth={isCurrentRealMonth}
        expenses={currentMonthExpenses}
        activeCategoryFilter={selectedCategoryFilter}
        onSelectCategoryFilter={setSelectedCategoryFilter}
      />
    </section>
  );

  const showToast = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({
      id: `toast_${Date.now()}`,
      type,
      text,
    });
  };

  // Auth Loading Screen
  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-600 p-4">
        <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center mb-3 shadow-md animate-pulse">
          <WalletCards className="w-6 h-6" />
        </div>
        <p className="text-sm font-semibold text-slate-800">Connecting to Family Cloud...</p>
      </div>
    );
  }

  // Not logged in -> Show Firebase Auth Screen
  if (!currentUser) {
    return (
      <>
        <AuthScreen onConfigHelpRequested={() => setShowConfigModal(true)} />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  const displayName = userProfile?.displayName || currentUser.displayName || currentUser.email?.split('@')[0] || 'Family Member';

  return (
    <div className="min-h-screen bg-slate-50/70 text-slate-900 pb-28 md:pb-16 overflow-x-hidden w-full max-w-full">
      {/* 1. Header: sticky top, mobile-first touch bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          {/* Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-xs shrink-0">
              <WalletCards className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-lg font-bold tracking-tight text-slate-900 leading-tight truncate">
                Household Expenses
              </h1>
              <p className="text-[10px] sm:text-[11px] text-slate-500 hidden xs:block truncate">
                {formatMonthName(selectedYear, selectedMonthIndex)}
              </p>
            </div>
          </div>

          {/* Right Header: Online Indicator, User Badge & Logout */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Real-time sync badge */}
            <div
              className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-[11px] font-semibold"
              title="Real-time syncing enabled via Cloud Firestore"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="hidden sm:inline">Live Cloud</span>
            </div>

            {/* User display name */}
            <div className="hidden xs:flex items-center gap-1 px-2.5 py-1 bg-slate-100 rounded-xl text-xs font-semibold text-slate-700">
              <Users className="w-3.5 h-3.5 text-slate-500" />
              <span className="max-w-[100px] truncate">{displayName}</span>
            </div>

            {/* Logout */}
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[44px] px-2.5 py-1 text-xs font-semibold text-slate-700 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 rounded-xl transition-colors flex items-center gap-1"
              aria-label="Log out"
              title="Log out"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden md:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto px-3.5 sm:px-6 pt-4 space-y-5">
        {activeShopId !== null ? (
          <ShopDetails
            shop={shops.find((s) => s.id === activeShopId) || null}
            isGeneralView={activeShopId === 'general'}
            allShops={shops}
            expenses={expenses}
            currentUser={currentUser}
            currentYear={selectedYear}
            currentMonthIndex={selectedMonthIndex}
            todayStr={todayStr}
            isCurrentRealMonth={isCurrentRealMonth}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onResetToCurrentMonth={handleResetToCurrentMonth}
            onBack={() => setActiveShopId(null)}
            onToast={showToast}
          />
        ) : (
          <>
            {/* Month Grand Total & Spending by Category */}
            <section
              aria-labelledby="summary-heading"
              className="hidden md:block"
            >
              <SummaryCard
                currentYear={selectedYear}
                currentMonthIndex={selectedMonthIndex}
                onPrevMonth={handlePrevMonth}
                onNextMonth={handleNextMonth}
                onResetToCurrentMonth={handleResetToCurrentMonth}
                isCurrentRealMonth={isCurrentRealMonth}
                expenses={currentMonthExpenses}
                activeCategoryFilter={selectedCategoryFilter}
                onSelectCategoryFilter={setSelectedCategoryFilter}
              />
            </section>

            {/* Add Shop Manager */}
            <div className="hidden md:block">
              <ShopManager
                shops={shops}
                currentMonthExpenses={expenses}
                currentUser={currentUser}
                currentYear={selectedYear}
                currentMonthIndex={selectedMonthIndex}
                onSelectShop={(shop) => setActiveShopId(shop.id)}
                onSelectGeneral={() => setActiveShopId('general')}
                onSuccessToast={(msg) => showToast(msg, 'success')}
                onErrorToast={(msg) => showToast(msg, 'error')}
              />
            </div>

            {/* Add Comparison Chart */}
            <div className="hidden md:block">
              <MonthlyComparisonChart
                expenses={expenses}
                shops={shops}
                selectedYear={selectedYear}
                selectedMonthIndex={selectedMonthIndex}
              />
            </div>

            {/* PWA Install Banner */}
            <div className="hidden md:block">
              <PWAInstallPrompt />
            </div>

            {/* Sync Error Banner if any */}
            {syncError && (
              <div
                role="alert"
                className="hidden md:flex p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 items-start gap-2.5"
              >
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <strong className="block font-bold">Cloud Connection Issue</strong>
                  <span>{syncError}</span>
                </div>
              </div>
            )}

            {/* DESKTOP LAYOUT (Split View for large screens) */}
            <div className="hidden md:grid md:grid-cols-12 gap-6 items-start">
              {/* Left Column: Quick Add */}
              <div className="md:col-span-7 space-y-6">
                <QuickAddForm
                  currentUser={currentUser}
                  shops={shops}
                  selectedDate={selectedDayFilter || todayStr}
                  onSuccessToast={(msg) => showToast(msg, 'success')}
                />
              </div>

              {/* Right Column: Calendar View Sticky */}
              <div className="md:col-span-5 sticky top-20">
                <CalendarView
                  currentYear={selectedYear}
                  currentMonthIndex={selectedMonthIndex}
                  todayStr={todayStr}
                  onPrevMonth={handlePrevMonth}
                  onNextMonth={handleNextMonth}
                  onJumpToToday={handleJumpToToday}
                  expenses={currentMonthExpenses}
                  selectedDayFilter={selectedDayFilter}
                  onSelectDayFilter={(dateStr) => setSelectedDayFilter(dateStr)}
                  onClearDayFilter={() => setSelectedDayFilter(null)}
                />
              </div>
            </div>

            {/* MOBILE VIEW CONTENT (Controlled by Bottom Navigation Tabs) */}
            <div className="md:hidden space-y-4">
              {isFilteredView ? (
                <section aria-labelledby="filtered-expenses-heading" className="space-y-4">
                  <header className="flex items-center justify-between gap-3 p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Filtered expenses
                      </p>
                      <h1 id="filtered-expenses-heading" className="text-lg font-bold text-slate-900 truncate">
                        Expenses for {filteredViewTitle}
                      </h1>
                    </div>
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="min-h-[44px] shrink-0 inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                      <span>Clear filter</span>
                    </button>
                  </header>
                  <ExpenseList
                    expenses={currentMonthExpenses}
                    currentUser={currentUser}
                    shops={shops}
                    onToast={showToast}
                    selectedDayFilter={selectedDayFilter}
                    onClearDayFilter={() => setSelectedDayFilter(null)}
                    selectedCategoryFilter={selectedCategoryFilter}
                    onClearCategoryFilter={() => setSelectedCategoryFilter(null)}
                  />
                </section>
              ) : mobileTab === 'list' ? (
                <>
                  <ShopManager
                    shops={shops}
                    currentMonthExpenses={expenses}
                    currentUser={currentUser}
                    currentYear={selectedYear}
                    currentMonthIndex={selectedMonthIndex}
                    onSelectShop={(shop) => setActiveShopId(shop.id)}
                    onSelectGeneral={() => setActiveShopId('general')}
                    onSuccessToast={(msg) => showToast(msg, 'success')}
                    onErrorToast={(msg) => showToast(msg, 'error')}
                  />
                  <MonthlyComparisonChart
                    expenses={expenses}
                    shops={shops}
                    selectedYear={selectedYear}
                    selectedMonthIndex={selectedMonthIndex}
                  />
                  {mobileSummaryCard}
                </>
              ) : mobileTab === 'calendar' ? (
                <>
                  <CalendarView
                    currentYear={selectedYear}
                    currentMonthIndex={selectedMonthIndex}
                    todayStr={todayStr}
                    onPrevMonth={handlePrevMonth}
                    onNextMonth={handleNextMonth}
                    onJumpToToday={handleJumpToToday}
                    expenses={currentMonthExpenses}
                    selectedDayFilter={selectedDayFilter}
                    onSelectDayFilter={setSelectedDayFilter}
                    onClearDayFilter={() => setSelectedDayFilter(null)}
                  />
                  {mobileSummaryCard}
                </>
              ) : mobileTab === 'add' ? (
                <>
                  <QuickAddForm
                    currentUser={currentUser}
                    shops={shops}
                    selectedDate={selectedDayFilter || todayStr}
                    onSuccessToast={(msg) => {
                      showToast(msg, 'success');
                      setMobileTab('list');
                    }}
                  />
                  {mobileSummaryCard}
                </>
              ) : (
                <>
                  <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-xs space-y-4 text-xs">
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <Users className="w-5 h-5 text-slate-800" />
                      <span>Family Member & Cloud Profile</span>
                    </h3>

                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Your Name:</span>
                        <strong className="text-slate-900">{displayName}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Email:</span>
                        <span className="text-slate-900 font-mono text-[11px]">{currentUser.email}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Sync Status:</span>
                        <span className="text-emerald-700 font-bold flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Cloud Synced
                        </span>
                      </div>
                    </div>

                    <div className="p-4 bg-sky-50 rounded-2xl border border-sky-100 space-y-2 text-sky-950">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <Smartphone className="w-4 h-4 text-sky-600" />
                        <span>How Family Sync Works</span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-sky-900">
                        Every family member can install this PWA on their phone (Android or iPhone) and sign in.
                        When anyone logs a purchase, it appears instantly on everyone's screen in real time!
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full min-h-[48px] py-2.5 px-4 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-xl border border-rose-200 transition-colors flex items-center justify-center gap-2 text-xs"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Log Out of Family Account</span>
                    </button>
                  </div>
                  {mobileSummaryCard}
                </>
              )}
            </div>
          </>
        )}
      </main>

      {/* 2. STICKY BOTTOM NAVIGATION BAR (Mobile-First Ergonomics) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-lg px-2 py-1.5 pb-safe"
      >
        <div className="grid grid-cols-4 items-center max-w-md mx-auto">
          {/* Tab 1: Shop Dashboard or Filtered Expenses */}
          <button
            type="button"
            onClick={() => {
              setActiveShopId(null);
              setMobileTab('list');
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center transition-colors ${mobileTab === 'list' ? 'text-slate-900 font-bold' : 'text-slate-500 hover:text-slate-800'
              }`}
          >
            {isFilteredView ? <ListFilter className="w-5 h-5" /> : <Store className="w-5 h-5" />}
            <span className="text-[10px] mt-0.5">{isFilteredView ? 'Results' : 'Shops'}</span>
          </button>

          {/* Tab 2: Calendar */}
          <button
            type="button"
            onClick={() => {
              setActiveShopId(null);
              clearFilters();
              setMobileTab('calendar');
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center transition-colors ${mobileTab === 'calendar' ? 'text-slate-900 font-bold' : 'text-slate-500 hover:text-slate-800'
              }`}
          >
            <CalendarIcon className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Calendar</span>
          </button>

          {/* Tab 3: Quick Add (Prominent Action) */}
          <button
            type="button"
            onClick={() => {
              setActiveShopId(null);
              clearFilters();
              setMobileTab('add');
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center transition-colors ${mobileTab === 'add' ? 'text-slate-900 font-bold' : 'text-slate-500 hover:text-slate-800'
              }`}
          >
            <div className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-xs">
              <PlusCircle className="w-4 h-4" />
            </div>
            <span className="text-[10px] mt-0.5">Add</span>
          </button>

          {/* Tab 4: Family & PWA */}
          <button
            type="button"
            onClick={() => {
              setActiveShopId(null);
              clearFilters();
              setMobileTab('family');
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center transition-colors ${mobileTab === 'family' ? 'text-slate-900 font-bold' : 'text-slate-500 hover:text-slate-800'
              }`}
          >
            <Users className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Family</span>
          </button>
        </div>
      </nav>

      {/* Accessible Toast Notification */}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
      <ExpensioChat expenses={currentMonthExpenses} shops={shops} />
    </div>
  );
}