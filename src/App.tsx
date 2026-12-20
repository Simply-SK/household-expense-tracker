/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  WalletCards,
  LogOut,
  Calendar as CalendarIcon,
  ListFilter,
  House,
  PlusCircle,
  Users,
  Smartphone,
  AlertTriangle,
  X,
  Sparkles,
  ArrowLeft,
} from 'lucide-react';
import { CategoryName, Expense, Shop, UserProfile } from './types.ts';
import { ShopDetails } from './components/ShopDetails.tsx';
import { formatMonthName, getTodayDateString } from './utils/formatters.ts';
import { auth, db, DEFAULT_FAMILY_ID, isFirebaseConfigured, handleFirestoreError, OperationType } from './firebase.ts';
import { FamilyView } from './components/FamilyView.tsx';
import { AuthScreen } from './components/AuthScreen.tsx';
import { QuickAddForm } from './components/QuickAddForm.tsx';
import { ExpenseList } from './components/ExpenseList.tsx';
import { CalendarView } from './components/CalendarView.tsx';
import { Toast, ToastMessage } from './components/Toast.tsx';
import { PWAInstallPrompt } from './components/PWAInstallPrompt.tsx';
import { ExpensioChat } from './components/ExpensioChat.tsx';
import { HomeView, type HomeSubPage } from './components/HomeView.tsx';
import { ShopsView } from './components/ShopsView.tsx';
import { CategoriesView } from './components/CategoriesView.tsx';
import { ComparisonView } from './components/ComparisonView.tsx';

type MobileTab = 'home' | 'add' | 'list' | 'calendar' | 'family';
interface FamilyIndexEntry {
  familyId: string;
  name: string;
  role: 'owner' | 'admin' | 'member';
  joinedAt?: any;
}

const hasNonEmptyFamilyId = (familyId: unknown): familyId is string =>
  typeof familyId === 'string' && familyId.trim().length > 0;

export default function App() {
  // Firebase Auth State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [activeFamilyId, setActiveFamilyId] = useState<string | null>(null);
  const [familyReady, setFamilyReady] = useState<boolean>(false);
  const [dataLoaded, setDataLoaded] = useState<boolean>(false);
  const [userFamilies, setUserFamilies] = useState<FamilyIndexEntry[]>([]);
  const [familiesLoaded, setFamiliesLoaded] = useState<boolean>(false);
  const [familiesLoading, setFamiliesLoading] = useState<boolean>(false);
  const [familyResolutionStatus, setFamilyResolutionStatus] = useState<'loading' | 'resolved'>('loading');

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
  const [mobileTab, setMobileTab] = useState<MobileTab>('home');
  const [homeSubPage, setHomeSubPage] = useState<HomeSubPage>('home');

  // Notifications
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [showConfigModal, setShowConfigModal] = useState<boolean>(false);
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [shops, setShops] = useState<Shop[]>([]);
  const [activeShopId, setActiveShopId] = useState<string | null>(null);
  const activeFamilyIdRef = useRef<string | null>(activeFamilyId);
  activeFamilyIdRef.current = activeFamilyId;
  const initialSnapshotsRef = useRef<{ familyId: string | null; expenses: boolean; shops: boolean }>({
    familyId: null,
    expenses: false,
    shops: false,
  });

  useEffect(() => {
    setDataLoaded(false);
    initialSnapshotsRef.current = {
      familyId: activeFamilyId,
      expenses: false,
      shops: false,
    };
  }, [activeFamilyId, currentUser?.uid]);

  // 1. Firebase Auth listener with persistent login
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setFamilyReady(false);
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists()) {
            const profile = userDoc.data() as UserProfile;
            setUserProfile(profile);
            setActiveFamilyId(profile.activeFamilyId || null);
            if (user.uid === 'fkRo1LlKvWWWwxiQOCKs3C5ePVe2' && profile.activeFamilyId) {
              void getDoc(doc(db, 'families', profile.activeFamilyId, 'members', user.uid))
                .then((memberDoc) => {
                  if (!memberDoc.exists() || memberDoc.data()?.role !== 'owner') {
                    return setDoc(
                      doc(db, 'families', profile.activeFamilyId!, 'members', user.uid),
                      { uid: user.uid, familyId: profile.activeFamilyId, role: 'owner', status: 'active' },
                      { merge: true }
                    );
                  }
                })
                .catch((error) => console.warn('Could not ensure default family owner role:', error));
            }
          } else {
            setUserProfile({
              uid: user.uid,
              displayName: user.displayName || user.email?.split('@')[0] || 'Family Member',
              email: user.email || '',
            });
            setActiveFamilyId(null);
          }
        } catch (e) {
          console.warn('Could not fetch user profile document:', e);
          setActiveFamilyId(null);
        }
      } else {
        setFamilyReady(false);
        setDataLoaded(false);
        setUserProfile(null);
        setExpenses([]);
        setShops([]);
        setActiveFamilyId(null);
        setUserFamilies([]);
        setFamiliesLoaded(false);
        setFamiliesLoading(false);
      }
      setAuthLoading(false);
    });

    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    setFamiliesLoaded(false);
    setFamiliesLoading(true);
    setFamilyResolutionStatus('loading');
    let snapshotReceived = false;
    let fallbackStarted = false;

    const resolveFallbackMembership = async () => {
      if (fallbackStarted) return;
      fallbackStarted = true;
      try {
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        const profile = userDoc.exists() ? userDoc.data() as UserProfile : null;
        const fallbackFamilyId = profile?.activeFamilyId
          || (currentUser.uid === 'fkRo1LlKvWWWwxiQOCKs3C5ePVe2' ? DEFAULT_FAMILY_ID : undefined);
        if (fallbackFamilyId) {
          const memberDoc = await getDoc(doc(db, 'families', fallbackFamilyId, 'members', currentUser.uid));
          const memberData = memberDoc.exists() ? memberDoc.data() : null;
          if (memberDoc.exists() && memberData?.status === 'active') {
            const familyDoc = await getDoc(doc(db, 'families', fallbackFamilyId));
            await setDoc(doc(db, 'userFamilies', currentUser.uid, 'families', fallbackFamilyId), {
              familyId: fallbackFamilyId,
              name: familyDoc.exists() ? String(familyDoc.data()?.name || fallbackFamilyId) : fallbackFamilyId,
              role: memberData.role || 'member',
              joinedAt: memberData.joinedAt || serverTimestamp(),
            }, { merge: true });
            setUserFamilies([{
              familyId: fallbackFamilyId,
              name: familyDoc.exists() ? String(familyDoc.data()?.name || fallbackFamilyId) : fallbackFamilyId,
              role: (memberData.role || 'member') as FamilyIndexEntry['role'],
              joinedAt: memberData.joinedAt,
            }]);
            setActiveFamilyId(fallbackFamilyId);
            await setDoc(doc(db, 'users', currentUser.uid), { activeFamilyId: fallbackFamilyId }, { merge: true });
            setFamiliesLoaded(true);
            setFamiliesLoading(false);
            setFamilyResolutionStatus('resolved');
            setFamilyReady(hasNonEmptyFamilyId(fallbackFamilyId));
            return;
          }
        }
        setUserFamilies([]);
        setActiveFamilyId(null);
        setFamiliesLoaded(true);
        setFamiliesLoading(false);
        setFamilyResolutionStatus('resolved');
        setFamilyReady(false);
      } catch (error) {
        console.warn('Family fallback resolution failed:', error);
        setUserFamilies([]);
        setActiveFamilyId(null);
        setFamiliesLoaded(true);
        setFamiliesLoading(false);
        setFamilyResolutionStatus('resolved');
        setFamilyReady(false);
      }
    };

    const unsubscribeFamilies = onSnapshot(
      collection(db, 'userFamilies', currentUser.uid, 'families'),
      (snapshot) => {
        snapshotReceived = true;
        const entries = snapshot.docs.map((familyDoc) => ({
          familyId: String(familyDoc.data().familyId || familyDoc.id),
          name: String(familyDoc.data().name || familyDoc.id),
          role: (familyDoc.data().role || 'member') as FamilyIndexEntry['role'],
          joinedAt: familyDoc.data().joinedAt,
        }));
        setUserFamilies(entries);
        setFamiliesLoaded(true);
        setFamiliesLoading(false);
      },
      (error) => {
        console.warn('Could not load family index:', error);
        setFamiliesLoading(false);
        void resolveFallbackMembership();
      }
    );
    const timeoutId = window.setTimeout(() => {
      if (!snapshotReceived) {
        console.warn('Family index listener timed out; resolving membership fallback.');
        setFamiliesLoading(false);
        void resolveFallbackMembership();
      }
    }, 3000);
    return () => {
      window.clearTimeout(timeoutId);
      unsubscribeFamilies();
    };
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || !familiesLoaded) return;
    setFamilyResolutionStatus('loading');
    if (userFamilies.length > 0) {
      const preferred = activeFamilyId && userFamilies.some((family) => family.familyId === activeFamilyId)
        ? activeFamilyId
        : userFamilies[0].familyId;
      const candidates = [preferred, ...userFamilies.map((family) => family.familyId).filter((id) => id !== preferred)];
      void (async () => {
        for (const familyId of candidates) {
          const memberDoc = await getDoc(doc(db, 'families', familyId, 'members', currentUser.uid));
          if (memberDoc.exists() && memberDoc.data()?.status === 'active') {
            if (activeFamilyIdRef.current && activeFamilyIdRef.current !== familyId) {
              setExpenses([]);
              setShops([]);
            }
            setActiveFamilyId(familyId);
            if (familyId !== activeFamilyId) {
              await setDoc(doc(db, 'users', currentUser.uid), { activeFamilyId: familyId }, { merge: true });
            }
            setFamilyResolutionStatus('resolved');
            setFamilyReady(hasNonEmptyFamilyId(familyId));
            return;
          }
        }
        setActiveFamilyId(null);
        setFamilyResolutionStatus('resolved');
        setFamilyReady(false);
      })();
      return;
    }

    const fallbackFamilyId = userProfile?.activeFamilyId
      || (currentUser.uid === 'fkRo1LlKvWWWwxiQOCKs3C5ePVe2' ? DEFAULT_FAMILY_ID : undefined);
    if (fallbackFamilyId) {
      void getDoc(doc(db, 'families', fallbackFamilyId, 'members', currentUser.uid))
        .then(async (memberDoc) => {
          if (memberDoc.exists() && memberDoc.data()?.status === 'active') {
            const familyId = fallbackFamilyId;
            const familyDoc = await getDoc(doc(db, 'families', familyId));
            await setDoc(doc(db, 'userFamilies', currentUser.uid, 'families', familyId), {
              familyId,
              name: familyDoc.exists() ? String(familyDoc.data()?.name || familyId) : familyId,
              role: memberDoc.data()?.role || 'member',
              joinedAt: memberDoc.data()?.joinedAt || serverTimestamp(),
            }, { merge: true });
            await setDoc(doc(db, 'users', currentUser.uid), { activeFamilyId: familyId }, { merge: true });
            setActiveFamilyId(familyId);
            setFamilyResolutionStatus('resolved');
            setFamilyReady(hasNonEmptyFamilyId(familyId));
          } else {
            setActiveFamilyId(null);
            setFamilyResolutionStatus('resolved');
            setFamilyReady(false);
          }
        })
        .catch(() => {
          setActiveFamilyId(null);
          setFamilyResolutionStatus('resolved');
          setFamilyReady(false);
        });
    } else {
      setActiveFamilyId(null);
      setFamilyResolutionStatus('resolved');
      setFamilyReady(false);
    }
  }, [currentUser, familiesLoaded, userFamilies, userProfile]);

  // 2. Real-Time Cloud Sync using Firestore onSnapshot
  useEffect(() => {
    if (!currentUser || !activeFamilyId || !familyReady) return;

    const famId = activeFamilyId;
    let cancelled = false;
    setDataLoaded(false);
    initialSnapshotsRef.current = { familyId: famId, expenses: false, shops: false };
    setSyncError(null);

    const reportSyncError = (error: any, resource: string) => {
      if (cancelled) return;
      console.error(`Firestore ${resource} real-time sync failed:`, error);
      setSyncError(
        error.code === 'permission-denied' || error.message?.includes('Missing or insufficient permissions')
          ? 'Access denied by Firestore security rules. Please ensure rules are published.'
          : 'Cloud sync error: ' + error.message
      );
      try {
        handleFirestoreError(error, OperationType.LIST, resource);
      } catch (_) { }
    };

    // Listen to expenses for the active family
    const unsubscribeExpenses = onSnapshot(
      query(collection(db, 'expenses'), where('familyId', '==', famId)),
      (snapshot) => {
        if (cancelled || activeFamilyIdRef.current !== famId) return;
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
            expenseType: data.expenseType === 'regular' || data.expenseType === 'credit_card'
              ? data.expenseType
              : undefined,
            familyId: data.familyId || famId,
            date: data.date || getTodayDateString(),
            createdAt: data.createdAt,
          });
        });
        setExpenses(loaded);
        if (activeFamilyIdRef.current === famId) {
          initialSnapshotsRef.current.expenses = true;
          if (initialSnapshotsRef.current.familyId === famId && initialSnapshotsRef.current.shops) {
            setDataLoaded(true);
          }
        }
      },
      (error) => reportSyncError(error, 'expenses')
    );

    // Listen to shops for the active family
    const unsubscribeShops = onSnapshot(
      query(collection(db, 'shops'), where('familyId', '==', famId)),
      (snapshot) => {
        if (cancelled || activeFamilyIdRef.current !== famId) return;
        const loadedShops: Shop[] = [];
        snapshot.forEach((d) => {
          const data = d.data();
          loadedShops.push({
            id: d.id,
            name: data.name || 'Unnamed Shop',
            createdAt: data.createdAt,
            createdBy: data.createdBy,
            familyId: data.familyId || famId,
          });
        });
        loadedShops.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
        setShops(loadedShops);
        if (activeFamilyIdRef.current === famId) {
          initialSnapshotsRef.current.shops = true;
          if (initialSnapshotsRef.current.familyId === famId && initialSnapshotsRef.current.expenses) {
            setDataLoaded(true);
          }
        }
      },
      (error) => reportSyncError(error, 'shops')
    );

    return () => {
      cancelled = true;
      unsubscribeExpenses();
      unsubscribeShops();
    };
  }, [currentUser, activeFamilyId, familyReady]);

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

  const handleSwitchFamily = async (newFamilyId: string) => {
    if (!currentUser) return;
    setExpenses([]);
    setShops([]);
    setActiveFamilyId(newFamilyId);
    await setDoc(doc(db, 'users', currentUser.uid), { activeFamilyId: newFamilyId }, { merge: true });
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
  const previousMonthExpenses = useMemo(() => {
    const previousDate = new Date(selectedYear, selectedMonthIndex - 1, 1);
    const monthPrefix = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, '0')}`;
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

  const showToast = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({
      id: `toast_${Date.now()}`,
      type,
      text,
    });
  };

  const hasResolvedZeroFamilies =
    !!currentUser &&
    familiesLoaded &&
    !familiesLoading &&
    familyResolutionStatus === 'resolved' &&
    userFamilies.length === 0 &&
    !activeFamilyId;

  // Keep authenticated content hidden until its active family is resolved.
  if (authLoading || (currentUser && !familyReady && !hasResolvedZeroFamilies)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-600 p-4" role="status">
        <div className="w-12 h-12 rounded-full border-4 border-slate-200 border-t-slate-900 animate-spin mb-3" />
        <p className="text-sm font-semibold text-slate-800">Loading family data...</p>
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

  if (familiesLoading || !familiesLoaded || familyResolutionStatus === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        Loading families...
      </div>
    );
  }

  if (familyResolutionStatus === 'resolved' && userFamilies.length === 0 && !activeFamilyId) {
    return (
      <>
        <FamilyView
          currentUser={currentUser}
          activeFamilyId={activeFamilyId}
          families={userFamilies}
          onboarding
          onSwitchFamily={handleSwitchFamily}
          onToast={showToast}
          onLogout={handleLogout}
        />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  if (!activeFamilyId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        Selecting family...
      </div>
    );
  }

  const displayName = userProfile?.displayName || currentUser.displayName || currentUser.email?.split('@')[0] || 'Family Member';

  const handleAddShop = async (shopName: string) => {
    const trimmed = shopName.trim();
    if (!trimmed) {
      throw new Error('Please enter a shop name.');
    }
    if (trimmed.length > 80) {
      throw new Error('Shop name must be 80 characters or fewer.');
    }
    if (shops.some((shop) => shop.name.toLowerCase() === trimmed.toLowerCase())) {
      throw new Error(`"${trimmed}" already exists in your shops list.`);
    }

    try {
      await addDoc(collection(db, 'shops'), {
        name: trimmed,
        createdAt: serverTimestamp(),
        createdBy: currentUser.uid,
        familyId: activeFamilyId || DEFAULT_FAMILY_ID,
      });
      showToast(`Added shop "${trimmed}"!`);
    } catch (error) {
      console.error('Error adding shop:', error);
      throw error instanceof Error ? error : new Error('Could not add shop.');
    }
  };

  const handleDeleteShop = async (shop: Shop) => {
    if (
      !window.confirm(
        `Delete "${shop.name}"? Its expenses will be kept and move to General / Unassigned.`
      )
    ) {
      return;
    }

    try {
      await deleteDoc(doc(db, 'shops', shop.id));
      showToast(`Deleted shop "${shop.name}".`);
    } catch (error) {
      console.error('Error deleting shop from Firestore:', error);
      try {
        handleFirestoreError(error, OperationType.DELETE, `shops/${shop.id}`);
      } catch {
        showToast(
          `Failed to delete shop: ${error instanceof Error ? error.message : 'Permission denied'}`,
          'error'
        );
      }
    }
  };

  const isGeneralShop = activeShopId === 'general' || activeShopId === '__general__';
  const activeShop = isGeneralShop ? null : shops.find((shop) => shop.id === activeShopId) || null;

  return (
    <div className="min-h-screen bg-slate-50/70 text-slate-900 pb-28 md:pb-16 overflow-x-hidden w-full max-w-full">
      {/* 1. Header: sticky top, mobile-first touch bar */}
      <header
        className={`sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs ${
          activeShopId === null && mobileTab === 'home' ? 'hidden' : ''
        }`}
      >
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
            <button
              type="button"
              onClick={() => setMobileTab('family')}
              className="hidden xs:flex items-center gap-1 px-2.5 py-1 bg-slate-100 rounded-xl text-xs font-semibold text-slate-700"
              aria-label="Open family"
            >
              <Users className="w-3.5 h-3.5 text-slate-500" />
              <span className="max-w-[100px] truncate">{displayName}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsChatOpen(true)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 transition-colors"
              aria-label="Open Expensio chat"
              title="Open Expensio chat"
            >
              <Sparkles className="w-5 h-5" aria-hidden="true" strokeWidth={2} />
            </button>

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

      <main className={activeShopId === null && mobileTab === 'home' ? '' : 'max-w-6xl mx-auto px-3.5 sm:px-6 pt-4 space-y-5'}>
        {syncError && (
          <div role="alert" className="mx-4 mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            <AlertTriangle aria-hidden="true" className="mr-2 inline h-4 w-4 text-rose-600" strokeWidth={2} />
            {syncError}
          </div>
        )}
        {!dataLoaded && (
          activeShopId !== null ||
          (mobileTab === 'home' && homeSubPage !== 'home') ||
          mobileTab === 'calendar' ||
          mobileTab === 'list' ||
          mobileTab === 'add'
        ) ? (
          <div className="mx-auto max-w-3xl px-4 py-10 pb-28 text-center text-sm text-slate-500" role="status">
            Loading...
          </div>
        ) : activeShopId !== null ? (
          <ShopDetails
            shop={activeShop}
            isGeneralView={isGeneralShop}
            allShops={shops}
            expenses={expenses}
            currentUser={currentUser}
            familyId={activeFamilyId || DEFAULT_FAMILY_ID}
            currentYear={selectedYear}
            currentMonthIndex={selectedMonthIndex}
            todayStr={todayStr}
            isCurrentRealMonth={isCurrentRealMonth}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onResetToCurrentMonth={handleResetToCurrentMonth}
            onBack={() => {
              setActiveShopId(null);
              setHomeSubPage('shops');
              setMobileTab('home');
            }}
            onToast={showToast}
          />
        ) : mobileTab === 'home' && homeSubPage === 'shops' ? (
          <ShopsView
            shops={shops}
            currentMonthExpenses={currentMonthExpenses}
            onBack={() => setHomeSubPage('home')}
            onSelectShop={(shopId) => setActiveShopId(shopId)}
            onSelectGeneral={() => setActiveShopId('__general__')}
            onAddShop={handleAddShop}
            onDeleteShop={handleDeleteShop}
          />
        ) : mobileTab === 'home' && homeSubPage === 'categories' ? (
          <CategoriesView
            currentMonthExpenses={currentMonthExpenses}
            shops={shops}
            selectedYear={selectedYear}
            selectedMonthIndex={selectedMonthIndex}
            onBack={() => setHomeSubPage('home')}
            onSelectCategory={(category) => {
              setSelectedCategoryFilter(category);
              setMobileTab('list');
            }}
          />
        ) : mobileTab === 'home' && homeSubPage === 'comparison' ? (
          <ComparisonView
            currentMonthExpenses={currentMonthExpenses}
            previousMonthExpenses={previousMonthExpenses}
            shops={shops}
            selectedYear={selectedYear}
            selectedMonthIndex={selectedMonthIndex}
            onBack={() => setHomeSubPage('home')}
          />
        ) : mobileTab === 'home' && homeSubPage === 'credit-card' ? (
          <div className="mx-auto max-w-3xl space-y-4 px-4 py-6 pb-28">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">Credit Card Bills</h2>
              <button type="button" onClick={() => setHomeSubPage('home')} className="min-h-[44px] rounded-xl bg-slate-100 px-3 text-sm font-semibold">Back</button>
            </div>
            <ExpenseList
              expenses={currentMonthExpenses}
              currentUser={currentUser}
              familyId={activeFamilyId || DEFAULT_FAMILY_ID}
              shops={shops}
              onToast={showToast}
              selectedDayFilter={selectedDayFilter}
              onClearDayFilter={() => setSelectedDayFilter(null)}
              selectedCategoryFilter={selectedCategoryFilter}
              onClearCategoryFilter={() => setSelectedCategoryFilter(null)}
              initialExpenseTypeFilter="credit_card"
            />
          </div>
        ) : mobileTab === 'home' ? (
          <HomeView
            onSetHomeSubPage={setHomeSubPage}
            currentYear={selectedYear}
            currentMonthIndex={selectedMonthIndex}
            currentMonthExpenses={currentMonthExpenses}
            previousMonthExpenses={previousMonthExpenses}
            shops={shops}
            dataLoaded={dataLoaded}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onLogout={handleLogout}
            onOpenChat={() => setIsChatOpen(true)}
            onQuickAdd={() => setMobileTab('add')}
          />
        ) : mobileTab === 'add' ? (
          <div className="mx-auto max-w-md space-y-4 px-4 py-6 pb-28">
            <button
              type="button"
              onClick={() => setMobileTab('home')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
              Home
            </button>
            <QuickAddForm
              currentUser={currentUser}
              familyId={activeFamilyId || DEFAULT_FAMILY_ID}
              shops={shops}
              selectedDate={selectedDayFilter || todayStr}
              onSuccessToast={(msg) => {
                showToast(msg, 'success');
                setHomeSubPage('home');
                setMobileTab('home');
              }}
            />
          </div>
        ) : mobileTab === 'calendar' ? (
          <div className="mx-auto max-w-3xl space-y-4 px-4 py-6 pb-28">
            <CalendarView
              currentYear={selectedYear}
              currentMonthIndex={selectedMonthIndex}
              todayStr={todayStr}
              onPrevMonth={handlePrevMonth}
              onNextMonth={handleNextMonth}
              onJumpToToday={handleJumpToToday}
              expenses={currentMonthExpenses}
              shops={shops}
              selectedDayFilter={selectedDayFilter}
              onSelectDayFilter={(dateStr) => {
                setSelectedDayFilter(dateStr);
                setMobileTab('list');
              }}
              onClearDayFilter={() => setSelectedDayFilter(null)}
            />
          </div>
        ) : mobileTab === 'list' ? (
          <div className="mx-auto max-w-3xl space-y-4 px-4 py-6 pb-28">
            <header className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  {isFilteredView ? 'Filtered expenses' : 'Expenses'}
                </p>
                <h1 className="truncate text-lg font-bold text-slate-900">
                  {isFilteredView ? `Expenses for ${filteredViewTitle}` : formatMonthName(selectedYear, selectedMonthIndex)}
                </h1>
              </div>
              {(selectedDayFilter || selectedCategoryFilter) && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-200"
                >
                  <X aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
                  Clear
                </button>
              )}
            </header>
            <ExpenseList
              expenses={currentMonthExpenses}
              currentUser={currentUser}
              familyId={activeFamilyId || DEFAULT_FAMILY_ID}
              shops={shops}
              onToast={showToast}
              selectedDayFilter={selectedDayFilter}
              onClearDayFilter={() => setSelectedDayFilter(null)}
              selectedCategoryFilter={selectedCategoryFilter}
              onClearCategoryFilter={() => setSelectedCategoryFilter(null)}
            />
          </div>
        ) : mobileTab === 'family' ? (
          <FamilyView
            currentUser={currentUser}
            activeFamilyId={activeFamilyId}
            families={userFamilies}
            onBack={() => setMobileTab('home')}
            onSwitchFamily={handleSwitchFamily}
            onToast={showToast}
            onLogout={handleLogout}
          />
        ) : (
          <div className="mx-auto max-w-md space-y-4 px-4 py-6 pb-28">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Users aria-hidden="true" className="h-5 w-5 text-slate-800" strokeWidth={2} />
                <span>Family Member & Cloud Profile</span>
              </h2>
              <div className="mt-4 space-y-2 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Your Name:</span>
                  <strong className="text-right text-slate-900">{displayName}</strong>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Email:</span>
                  <span className="break-all text-right text-slate-900">{currentUser.email}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Sync Status:</span>
                  <span className="flex items-center gap-1 font-bold text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Cloud Synced
                  </span>
                </div>
              </div>
              <div className="mt-4 space-y-2 rounded-2xl border border-sky-100 bg-sky-50 p-4 text-sky-950">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <Smartphone aria-hidden="true" className="h-4 w-4 text-sky-600" strokeWidth={2} />
                  <span>How Family Sync Works</span>
                </div>
                <p className="text-xs leading-relaxed text-sky-900">
                  Every family member can install this PWA on their phone and sign in. Purchases appear instantly on
                  everyone&apos;s screen in real time.
                </p>
              </div>
              {syncError && (
                <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                  <AlertTriangle aria-hidden="true" className="mr-2 inline h-4 w-4 text-rose-600" strokeWidth={2} />
                  {syncError}
                </div>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
              >
                <LogOut aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
                <span>Log Out of Family Account</span>
              </button>
            </div>
            <PWAInstallPrompt />
          </div>
        )}
      </main>

      {/* Persistent navigation keeps the secondary views accessible on every screen size. */}
      <nav
        aria-label="Main navigation"
        className="fixed bottom-0 left-0 right-0 z-40 px-0 sm:px-4"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 items-center border-x border-t border-slate-200/90 bg-white/95 px-2 py-1.5 pb-safe shadow-lg backdrop-blur-md sm:rounded-t-2xl">
          {/* Tab 1: Home */}
          <button
            type="button"
            onClick={() => {
              setActiveShopId(null);
              setSelectedDayFilter(null);
              setSelectedCategoryFilter(null);
              setHomeSubPage('home');
              setMobileTab('home');
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center transition-colors ${activeShopId === null && (mobileTab === 'home' || mobileTab === 'list') ? 'text-slate-900 font-bold' : 'text-slate-500 hover:text-slate-800'
              }`}
          >
            {isFilteredView ? <ListFilter className="w-5 h-5" /> : <House className="w-5 h-5" />}
            <span className="text-[10px] mt-0.5">{isFilteredView ? 'Results' : 'Home'}</span>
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
      <ExpensioChat
        currentMonthExpenses={currentMonthExpenses}
        previousMonthExpenses={previousMonthExpenses}
        allExpenses={expenses}
        shops={shops}
        familyMembers={[displayName]}
        selectedMonth={new Date(selectedYear, selectedMonthIndex, 1).toLocaleDateString('en-IN', {
          month: 'long',
        })}
        selectedYear={selectedYear}
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
      />
    </div>
  );
}