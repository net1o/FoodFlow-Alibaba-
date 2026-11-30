import React, { useState } from 'react';
import {
  ChefHat,
  Flame,
  LayoutGrid,
  LogIn,
  LogOut,
  ShoppingBag,
  Smartphone,
  Store,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useFoodFlow, type PortalView } from '../context/FoodFlowContext.tsx';
import { formatPKR } from '../modules/core/businessLogic.ts';
import { PWAInstallButton } from './PWAInstallBanner.tsx';

import type { CustomerSection } from '../App.tsx';

interface TopNavProps {
  customerSection: CustomerSection;
  onSelectCustomerSection: (sec: CustomerSection) => void;
  onOpenCart: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  customerSection,
  onSelectCustomerSection,
  onOpenCart,
}) => {
  const { user, role, signIn, signOut } = useAuth();
  const { activePortal, setActivePortal, cartCount, cartSubtotal, branches, selectedBranch, setSelectedBranchId } =
    useFoodFlow();
  const [opsMenuOpen, setOpsMenuOpen] = useState(false);

  const canAccessOps = role !== 'customer';
  const availablePortals: { id: PortalView; label: string; icon: React.ReactNode }[] = [
    { id: 'customer', label: 'Storefront', icon: <Store className="w-4 h-4" /> },
    ...(role === 'super_admin'
      ? [{ id: 'admin' as PortalView, label: 'Super Admin HQ', icon: <LayoutGrid className="w-4 h-4" /> }]
      : []),
    ...(role === 'super_admin' || role === 'branch_manager'
      ? [{ id: 'branch' as PortalView, label: 'Branch Ops', icon: <Store className="w-4 h-4" /> }]
      : []),
    ...(role === 'super_admin' || role === 'branch_manager' || role === 'kitchen_staff'
      ? [{ id: 'kds' as PortalView, label: 'Kitchen KDS', icon: <ChefHat className="w-4 h-4" /> }]
      : []),
    ...(role !== 'customer'
      ? [{ id: 'worker' as PortalView, label: 'Worker PWA', icon: <Smartphone className="w-4 h-4" /> }]
      : []),
  ];

  const isDarkSurface = activePortal === 'kds';

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-colors ${
        isDarkSurface
          ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
          : 'bg-[#FAF9F7]/95 backdrop-blur-md border-stone-200 text-stone-900'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Brand Mark */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              setActivePortal('customer');
              onSelectCustomerSection('menu');
            }}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <img
              src="/icon.svg"
              alt="Ali Baba Samosa Chat emblem"
              className="w-8 h-8 rounded-md shrink-0 border border-stone-800/20"
            />
            <span className="font-display text-sm sm:text-lg font-bold tracking-tight truncate max-w-[155px] sm:max-w-none">
              Ali Baba Samosa Chat
            </span>
          </button>

          {activePortal === 'customer' && (
            <div className="hidden lg:flex items-center gap-2 pl-3 border-l border-stone-200">
              {branches.length > 1 ? (
                <select
                  aria-label="Active Branch"
                  value={selectedBranch.id}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  className="text-xs font-medium bg-transparent text-stone-700 focus:outline-none cursor-pointer"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-xs font-medium text-stone-500">
                  Farash Town, Islamabad · {selectedBranch.code}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Zone 2: Single-line Primary Navigation */}
        <nav className="hidden md:flex items-center gap-1">
          {activePortal === 'customer' ? (
            <>
              {(
                [
                  ['menu', 'Menu'],
                  ['orders', 'Orders'],
                  ['account', 'Addresses'],
                  ['support', 'Support'],
                  ['presentation', 'Presentation'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectCustomerSection(id)}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    customerSection === id
                      ? 'bg-stone-900 text-white'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </>
          ) : (
            availablePortals.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePortal(p.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activePortal === p.id
                    ? isDarkSurface
                      ? 'bg-[#E85D04] text-white'
                      : 'bg-stone-900 text-white'
                    : isDarkSurface
                    ? 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
                }`}
              >
                {p.icon}
                <span>{p.label}</span>
              </button>
            ))
          )}
        </nav>

        {/* Zone 3: Primary CTA + Account / Operations Switcher */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <PWAInstallButton />

          {canAccessOps && activePortal === 'customer' && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpsMenuOpen((v) => !v)}
                className="px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md border border-stone-300 bg-white text-stone-800 hover:bg-stone-50 whitespace-nowrap shrink-0"
              >
                Ops
              </button>
              {opsMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white border border-stone-200 rounded-lg shadow-xl py-1.5 z-50">
                  {availablePortals.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setActivePortal(p.id);
                        setOpsMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-sm text-stone-800 hover:bg-stone-50 flex items-center gap-2.5"
                    >
                      {p.icon}
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {activePortal === 'customer' ? (
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-md bg-[#E85D04] hover:bg-[#d15203] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums font-mono">
                {cartCount} · {formatPKR(cartSubtotal)}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActivePortal('customer')}
              className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md border whitespace-nowrap shrink-0 ${
                isDarkSurface
                  ? 'border-zinc-700 text-zinc-200 hover:bg-zinc-800'
                  : 'border-stone-300 text-stone-800 hover:bg-stone-100'
              }`}
            >
              Storefront
            </button>
          )}

          {user ? (
            <button
              type="button"
              onClick={() => void signOut()}
              title={`Signed in as ${user.email || user.displayName} (${role})`}
              className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
                isDarkSurface
                  ? 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800 border border-zinc-800'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline max-w-[110px] truncate">
                {user.displayName?.split(' ')[0] || 'Account'}
              </span>
              <LogOut className="w-3.5 h-3.5 opacity-70" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signIn()}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile secondary nav row */}
      <div
        className={`md:hidden px-4 py-2 border-t flex items-center gap-1.5 overflow-x-auto ${
          isDarkSurface ? 'border-zinc-800 bg-zinc-950' : 'border-stone-200 bg-white'
        }`}
      >
        {activePortal === 'customer'
          ? (
              [
                ['menu', 'Menu'],
                ['orders', 'Orders'],
                ['account', 'Addresses'],
                ['support', 'Support'],
                ['presentation', 'Presentation'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onSelectCustomerSection(id)}
                className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 ${
                  customerSection === id ? 'bg-stone-900 text-white' : 'text-stone-600'
                }`}
              >
                {label}
              </button>
            ))
          : availablePortals.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePortal(p.id)}
                className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 ${
                  activePortal === p.id
                    ? 'bg-[#E85D04] text-white'
                    : isDarkSurface
                    ? 'text-zinc-400'
                    : 'text-stone-600'
                }`}
              >
                {p.label}
              </button>
            ))}
      </div>
    </header>
  );
};
