import React, { useState } from 'react';
import {
  Heart,
  KeyRound,
  LogOut,
  MapPin,
  Package,
  Plus,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../services/api';
import { ProductCard } from '../components/ProductCard';
import { Address, Order } from '../shared/types';

export const UserDashboardView: React.FC = () => {
  const {
    currentUser,
    refreshUser,
    logout,
    customerOrders,
    wishlistIds,
    products,
    activeDashboardTab,
    setActiveDashboardTab,
    setCurrentView,
    notify,
  } = useStore();

  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [addrTitle, setAddrTitle] = useState('Home');
  const [addrCity, setAddrCity] = useState('');
  const [addrProvince, setAddrProvince] = useState('Punjab');
  const [addrLine, setAddrLine] = useState('');
  const [addrPhone, setAddrPhone] = useState(currentUser?.phone || '');
  const [expandedOrder, setExpandedOrder] = useState<Order | null>(null);

  if (!currentUser) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-xl font-bold mb-2">Sign in to view your account</h1>
        <p className="text-sm text-slate-500 mb-6">
          Access your orders, delivery addresses, and saved wishlist items.
        </p>
        <button
          type="button"
          onClick={() => setCurrentView('auth', '/auth')}
          className="px-6 py-2.5 rounded-xl bg-[#0F9D58] text-white font-semibold text-sm"
        >
          Sign In / Register
        </button>
      </div>
    );
  }

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiRequest('/api/customer/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone }),
      });
      await refreshUser();
      notify('Profile updated', 'Your contact details were saved.', 'success');
    } catch (err: any) {
      notify('Update failed', err?.message || 'Unable to update profile.', 'warning');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/customer/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      notify('Password updated', 'Your password has been changed.', 'success');
    } catch (err: any) {
      notify('Error', err?.message || 'Could not change password.', 'warning');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const newAddr: Address = {
      id: `addr-${Date.now()}`,
      title: addrTitle,
      fullName: currentUser.fullName,
      phone: addrPhone || currentUser.phone || '',
      addressLine: addrLine,
      city: addrCity,
      province: addrProvince,
    };
    const nextAddresses = [...(currentUser.addresses || []), newAddr];
    await apiRequest('/api/customer/addresses', {
      method: 'PUT',
      body: JSON.stringify({ addresses: nextAddresses }),
    });
    await refreshUser();
    setAddrCity('');
    setAddrLine('');
    notify('Address saved', 'New delivery address added.', 'success');
  };

  const handleDeleteAddress = async (id: string) => {
    const nextAddresses = (currentUser.addresses || []).filter((a) => a.id !== id);
    await apiRequest('/api/customer/addresses', {
      method: 'PUT',
      body: JSON.stringify({ addresses: nextAddresses }),
    });
    await refreshUser();
  };

  const tabs = [
    { id: 'profile', label: 'My Profile', icon: UserIcon },
    { id: 'orders', label: `My Orders (${customerOrders.length})`, icon: Package },
    { id: 'addresses', label: 'Saved Addresses', icon: MapPin },
    { id: 'wishlist', label: `Wishlist (${wishlistProducts.length})`, icon: Heart },
    { id: 'password', label: 'Change Password', icon: KeyRound },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Account Sidebar */}
        <aside className="lg:col-span-3">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-4">
            <div className="pb-4 border-b border-slate-100 dark:border-zinc-800">
              <div className="font-display font-bold text-slate-900 dark:text-white">
                {currentUser.fullName}
              </div>
              <div className="text-xs text-slate-500 truncate">{currentUser.email}</div>
            </div>

            <nav className="space-y-1">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveDashboardTab(tab.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    activeDashboardTab === tab.id
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#0F9D58] font-bold'
                      : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800'
                  }`}
                >
                  <tab.icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              ))}
              {['Admin', 'Super Admin', 'Staff'].includes(currentUser.role) && (
                <button
                  type="button"
                  onClick={() => setCurrentView('admin-dashboard', '/admin/dashboard')}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-bold text-[#0A174E] dark:text-emerald-400 hover:bg-slate-50 dark:hover:bg-zinc-800"
                >
                  Open Admin Dashboard →
                </button>
              )}
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </nav>
          </div>
        </aside>

        {/* Active Panel */}
        <div className="lg:col-span-9">
          {activeDashboardTab === 'profile' && (
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-6 max-w-xl">
              <h2 className="font-display text-xl font-bold mb-4">Profile Details</h2>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Email</label>
                  <input
                    type="email"
                    disabled
                    value={currentUser.email}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-sm text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2.5 rounded-xl bg-[#0F9D58] text-white font-semibold text-sm"
                >
                  {savingProfile ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            </div>
          )}

          {activeDashboardTab === 'orders' && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold">My Orders</h2>
              {customerOrders.length === 0 ? (
                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-8 text-center">
                  <p className="text-sm text-slate-500 mb-4">You haven&apos;t placed any orders yet.</p>
                  <button
                    type="button"
                    onClick={() => setCurrentView('products', '/products')}
                    className="px-5 py-2.5 rounded-xl bg-[#0F9D58] text-white text-sm font-semibold"
                  >
                    Start Shopping
                  </button>
                </div>
              ) : (
                customerOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-mono font-bold text-slate-900 dark:text-white">
                          {ord.orderNumber}
                        </div>
                        <div className="text-xs text-slate-500">{ord.date} · {ord.paymentMethod}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-[#0F9D58] text-xs font-bold">
                          {ord.status}
                        </span>
                        <span className="font-display font-extrabold tabular-nums">
                          Rs. {ord.total.toLocaleString()}
                        </span>
                        <button
                          type="button"
                          onClick={() => setExpandedOrder(expandedOrder?.id === ord.id ? null : ord)}
                          className="text-xs font-semibold text-[#0F9D58] hover:underline"
                        >
                          {expandedOrder?.id === ord.id ? 'Hide Details' : 'Details & Track'}
                        </button>
                      </div>
                    </div>

                    {expandedOrder?.id === ord.id && (
                      <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 space-y-3 text-xs">
                        {ord.items.map((it, idx) => (
                          <div key={idx} className="flex justify-between">
                            <span>
                              {it.name} × {it.quantity} {it.variantLabel ? `(${it.variantLabel})` : ''}
                            </span>
                            <span className="font-bold tabular-nums">
                              Rs. {(it.unitPrice * it.quantity).toLocaleString()}
                            </span>
                          </div>
                        ))}
                        {ord.trackingNumber && (
                          <div className="text-slate-600 dark:text-zinc-300 font-mono">
                            Tracking: {ord.courierName} — {ord.trackingNumber}
                          </div>
                        )}
                        {ord.statusHistory && ord.statusHistory.length > 0 && (
                          <div className="pt-2 space-y-1 border-l-2 border-[#0F9D58]/40 pl-3">
                            {ord.statusHistory.map((h, i) => (
                              <div key={i}>
                                <strong>{h.status}</strong> — {h.note} ({new Date(h.timestamp).toLocaleDateString()})
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeDashboardTab === 'addresses' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(currentUser.addresses || []).map((addr) => (
                  <div
                    key={addr.id}
                    className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-4 flex justify-between items-start"
                  >
                    <div className="text-xs space-y-1">
                      <div className="font-bold text-sm text-slate-900 dark:text-white">{addr.title}</div>
                      <div>{addr.addressLine}</div>
                      <div>
                        {addr.city}, {addr.province}
                      </div>
                      <div className="text-slate-500">{addr.phone}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(addr.id)}
                      className="text-slate-400 hover:text-rose-500 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddAddress}
                className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-3 max-w-xl"
              >
                <h3 className="font-display font-bold text-sm flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-[#0F9D58]" />
                  <span>Add Delivery Address</span>
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={addrTitle}
                    onChange={(e) => setAddrTitle(e.target.value)}
                    placeholder="Label (Home / Office)"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                  />
                  <input
                    type="tel"
                    required
                    value={addrPhone}
                    onChange={(e) => setAddrPhone(e.target.value)}
                    placeholder="Phone"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    placeholder="City"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={addrProvince}
                    onChange={(e) => setAddrProvince(e.target.value)}
                    placeholder="Province"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={addrLine}
                  onChange={(e) => setAddrLine(e.target.value)}
                  placeholder="Complete street address"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                />
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0F9D58] text-white text-xs font-bold"
                >
                  Save Address
                </button>
              </form>
            </div>
          )}

          {activeDashboardTab === 'wishlist' && (
            <div>
              <h2 className="font-display text-xl font-bold mb-4">Saved Wishlist</h2>
              {wishlistProducts.length === 0 ? (
                <p className="text-sm text-slate-500">No saved items yet. Tap the heart icon on any product to save it.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                  {wishlistProducts.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeDashboardTab === 'password' && (
            <form
              onSubmit={handleChangePassword}
              className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-6 max-w-md space-y-4"
            >
              <h2 className="font-display text-xl font-bold">Change Password</h2>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
              />
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 6 characters)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
              />
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#0F9D58] text-white text-sm font-bold">
                Update Password
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
