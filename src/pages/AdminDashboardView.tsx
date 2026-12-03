import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Boxes,
  ExternalLink,
  Globe,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Package,
  Settings,
  ShoppingCart,
  Users,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../services/api';
import { Logo } from '../components/Logo';
import { AdminOverviewTab } from '../components/admin/AdminOverviewTab';
import { AdminProductsTab } from '../components/admin/AdminProductsTab';
import { AdminOrdersTab } from '../components/admin/AdminOrdersTab';
import { AdminOperationsTab } from '../components/admin/AdminOperationsTab';

type AdminSection =
  | 'overview'
  | 'products'
  | 'orders'
  | 'inventory'
  | 'customers'
  | 'marketing'
  | 'website'
  | 'reports'
  | 'settings'
  | 'account';

export const AdminDashboardView: React.FC = () => {
  const { currentUser, logout, setCurrentView, refreshStorefront, notify, siteSettings } = useStore();
  const [activeTab, setActiveTab] = useState<AdminSection>('overview');
  const [adminData, setAdminData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    try {
      const res = await apiRequest('/api/admin/overview');
      setAdminData(res);
      await refreshStorefront();
    } catch (err: any) {
      notify('Access denied', err?.message || 'Please sign in as an administrator.', 'warning');
      setCurrentView('admin-login', '/admin');
    } finally {
      setLoading(false);
    }
  }, [notify, refreshStorefront, setCurrentView]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const fullAdmin = currentUser?.role === 'Admin' || currentUser?.role === 'Super Admin';
  const hasAccess = (permission: string) => fullAdmin || Boolean(currentUser?.permissions?.includes(permission));
  const navItems: Array<{ id: AdminSection; label: string; icon: any; visible: boolean }> = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard, visible: fullAdmin || Boolean(currentUser?.permissions?.length) },
    { id: 'products', label: 'Products & Categories', icon: Package, visible: hasAccess('products') },
    { id: 'orders', label: 'Order Management', icon: ShoppingCart, visible: hasAccess('orders') },
    { id: 'inventory', label: 'Inventory & Stock', icon: Boxes, visible: hasAccess('inventory') },
    { id: 'customers', label: 'Customers', icon: Users, visible: hasAccess('customers') },
    { id: 'marketing', label: 'Marketing & Coupons', icon: Megaphone, visible: hasAccess('marketing') },
    { id: 'website', label: 'Website & Content', icon: Globe, visible: hasAccess('cms') || hasAccess('blogs') },
    { id: 'reports', label: 'Reports & Export', icon: BarChart3, visible: hasAccess('reports') },
    { id: 'settings', label: 'Settings, Branding & Staff', icon: Settings, visible: hasAccess('settings') || fullAdmin },
    { id: 'account', label: 'My Account', icon: Settings, visible: true },
  ];
  const visibleNavItems = navItems.filter((item) => item.visible);

  useEffect(() => {
    if (!visibleNavItems.some((item) => item.id === activeTab)) {
      setActiveTab(visibleNavItems[0]?.id || 'account');
    }
  }, [currentUser?.role, currentUser?.permissions, activeTab]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-slate-950 text-slate-300 border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col shrink-0">
        <div className="h-16 px-5 border-b border-slate-800 flex items-center justify-between">
          <Logo logoType={siteSettings.logoType} logoImageUrl={siteSettings.logoImageUrl} storeName={siteSettings.storeName} darkText />
          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#0F9D58]/20 text-[#7ED321]">
            Admin
          </span>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {visibleNavItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === item.id
                  ? 'bg-[#0F9D58] text-white'
                  : 'text-slate-400 hover:bg-slate-900 hover:text-white'
              }`}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="hidden lg:block mt-auto p-4 border-t border-slate-800 space-y-2 text-xs">
          <div className="font-bold text-white truncate">{currentUser?.fullName}</div>
          <div className="text-slate-400 truncate">{currentUser?.role}</div>
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCurrentView('home', '/')}
              className="flex-1 py-2 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 inline-flex items-center justify-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Storefront</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="p-2 rounded-lg bg-slate-900 hover:bg-rose-950 text-rose-400"
              aria-label="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 px-6 flex items-center justify-between">
          <h1 className="font-display font-extrabold text-lg text-slate-900 dark:text-white">
            {visibleNavItems.find((n) => n.id === activeTab)?.label || 'My Account'}
          </h1>
          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => setCurrentView('home', '/')}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 font-semibold hover:text-[#0F9D58]"
            >
              View Live Store →
            </button>
          </div>
        </header>

        <div className="p-5 sm:p-8 flex-1">
          {loading || !adminData ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Loading Pak-Tajarat operations console...
            </div>
          ) : activeTab === 'overview' ? (
            <AdminOverviewTab data={adminData} onJumpToTab={(t) => { if (visibleNavItems.some((item) => item.id === t)) setActiveTab(t as AdminSection); }} />
          ) : activeTab === 'products' ? (
            <AdminProductsTab data={adminData} currentUser={currentUser} onRefresh={loadOverview} notify={notify} />
          ) : activeTab === 'orders' ? (
            <AdminOrdersTab orders={adminData.orders || []} onRefresh={loadOverview} notify={notify} />
          ) : (
            <AdminOperationsTab
              section={activeTab as any}
              data={adminData}
              currentUser={currentUser}
              onRefresh={loadOverview}
              notify={notify}
            />
          )}
        </div>
      </main>
    </div>
  );
};
