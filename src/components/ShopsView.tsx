import { useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Inbox,
  Plus,
  Store,
  Trash2,
} from 'lucide-react';
import type { Expense, Shop } from '../types.ts';
import { getExpenseType } from '../utils/expenseType.ts';
import { formatINR } from '../utils/formatters.ts';
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from '../theme.ts';
import { Card, EmptyState, StatTile } from './ui/index.ts';

interface ShopsViewProps {
  shops: Shop[];
  currentMonthExpenses: Expense[];
  onBack: () => void;
  onSelectShop: (shopId: string) => void;
  onSelectGeneral: () => void;
  onAddShop: (shopName: string) => Promise<void>;
  onDeleteShop: (shop: Shop) => Promise<void>;
}

interface ShopMonthStats {
  total: number;
  count: number;
}

export function ShopsView({
  shops,
  currentMonthExpenses,
  onBack,
  onSelectShop,
  onSelectGeneral,
  onAddShop,
  onDeleteShop,
}: ShopsViewProps) {
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [shopName, setShopName] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [deletingShopId, setDeletingShopId] = useState<string | null>(null);

  const knownShopIds = new Set(shops.map((shop) => shop.id));
  const shopStats: Record<string, ShopMonthStats> = {};
  shops.forEach((shop) => {
    shopStats[shop.id] = { total: 0, count: 0 };
  });

  let unassignedTotal = 0;
  let unassignedCount = 0;

  currentMonthExpenses.filter((expense) => getExpenseType(expense, shops) === 'regular').forEach((expense) => {
    const cost = Number(expense.cost) || 0;
    if (expense.shopId && knownShopIds.has(expense.shopId)) {
      shopStats[expense.shopId].total += cost;
      shopStats[expense.shopId].count += 1;
    } else {
      unassignedTotal += cost;
      unassignedCount += 1;
    }
  });

  const activeShopCount = shops.filter((shop) => shopStats[shop.id].total > 0).length;

  const handleAddShop = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAddError(null);
    setIsAdding(true);

    try {
      await onAddShop(shopName);
      setShopName('');
      setIsAddFormOpen(false);
    } catch (error) {
      setAddError(error instanceof Error ? error.message : 'Could not add shop.');
    } finally {
      setIsAdding(false);
    }
  };

  const handleDeleteShop = async (shop: Shop) => {
    setDeletingShopId(shop.id);
    try {
      await onDeleteShop(shop);
    } finally {
      setDeletingShopId(null);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-5 overflow-x-hidden px-4 py-6 pb-28">
      <header className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to home"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-slate-50 text-slate-700 transition hover:bg-slate-100"
          >
            <ArrowLeft aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
          </button>
          <h1 className="text-xl font-extrabold text-slate-900">Shops &amp; Stores</h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsAddFormOpen((open) => !open);
            setAddError(null);
          }}
          className={`${BUTTON_PRIMARY} min-h-[44px] shrink-0 px-3 text-sm`}
          aria-expanded={isAddFormOpen}
        >
          <Plus aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
          Add
        </button>
      </header>

      <div className="grid grid-cols-3 gap-2">
        <StatTile label="Total Shops" value={shops.length} icon={Store} />
        <StatTile label="Active this month" value={activeShopCount} />
        <StatTile
          label="Unassigned"
          value={<span className="break-all text-base">{formatINR(unassignedTotal)}</span>}
          icon={Inbox}
          accent="amber"
        />
      </div>

      {isAddFormOpen && (
        <Card className="space-y-3 p-4">
          <form onSubmit={handleAddShop} className="space-y-3">
            <label htmlFor="new-shop-name" className="sr-only">
              Shop name
            </label>
            <input
              id="new-shop-name"
              type="text"
              required
              maxLength={80}
              value={shopName}
              onChange={(event) => setShopName(event.target.value)}
              placeholder="Shop name…"
              className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            {addError && (
              <p role="alert" className="text-sm font-medium text-rose-700">
                {addError}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsAddFormOpen(false);
                  setShopName('');
                  setAddError(null);
                }}
                className={`${BUTTON_SECONDARY} px-4 text-sm`}
                disabled={isAdding}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`${BUTTON_PRIMARY} px-4 text-sm`}
                disabled={isAdding}
              >
                {isAdding ? 'Saving…' : 'Save shop'}
              </button>
            </div>
          </form>
        </Card>
      )}

      {unassignedCount > 0 || shops.length === 0 ? (
        <button
          type="button"
          onClick={onSelectGeneral}
          className="flex min-h-[76px] w-full items-center gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 text-left text-amber-950 transition hover:bg-amber-50"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <Inbox aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">General / Unassigned</span>
            <span className="mt-0.5 block text-xs text-amber-800">
              {unassignedCount} items without a shop
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1">
            <span className="text-sm font-bold tabular-nums">{formatINR(unassignedTotal)}</span>
            <ChevronRight aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
          </span>
        </button>
      ) : null}

      {shops.length === 0 ? (
        <Card className="p-4">
          <EmptyState
            icon={Store}
            title="No shops added yet"
            description="Add a shop to keep its monthly expenses organized."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {shops.map((shop) => {
            const stats = shopStats[shop.id];
            return (
              <div
                key={shop.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectShop(shop.id)}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget) return;
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelectShop(shop.id);
                  }
                }}
                className="relative flex min-h-[115px] cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] transition active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
              >
                <div className="flex items-start gap-2 pr-7">
                  <Store
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-slate-600"
                    strokeWidth={2}
                  />
                  <span className="line-clamp-2 text-sm font-bold text-slate-900">{shop.name}</span>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-base font-extrabold tabular-nums text-slate-900">
                    {formatINR(stats.total)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {stats.count} {stats.count === 1 ? 'item' : 'items'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={deletingShopId === shop.id}
                  aria-label={`Delete ${shop.name}`}
                  title={`Delete ${shop.name}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    void handleDeleteShop(shop);
                  }}
                  onKeyDown={(event) => event.stopPropagation()}
                  className="absolute right-2 top-2 flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
