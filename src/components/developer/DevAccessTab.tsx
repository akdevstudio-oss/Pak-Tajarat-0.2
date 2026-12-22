import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Check,
  Copy,
  KeyRound,
  Plus,
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { devApiRequest } from '../../services/api';

interface DevAccessTabProps {
  users: any[];
  availablePermissions: string[];
  onRefresh: () => Promise<void>;
  notify: (title: string, msg: string, type?: 'info' | 'success' | 'warning') => void;
}

const ACCESS_PRESETS = [
  {
    id: 'product-only',
    label: 'Product Listing Only',
    role: 'Staff' as const,
    permissions: ['products'],
    desc: 'Can add, edit, and manage products & categories only. Cannot view orders, customers, or settings.',
  },
  {
    id: 'product-inventory',
    label: 'Products & Inventory',
    role: 'Staff' as const,
    permissions: ['products', 'inventory'],
    desc: 'Catalog listings plus stock quantity adjustments.',
  },
  {
    id: 'orders-only',
    label: 'Order Fulfillment',
    role: 'Staff' as const,
    permissions: ['orders'],
    desc: 'Process orders and update courier tracking only.',
  },
  {
    id: 'marketing',
    label: 'Marketing & Content',
    role: 'Staff' as const,
    permissions: ['marketing', 'cms', 'blogs'],
    desc: 'Manage coupons, homepage banners, pages, and blog posts.',
  },
  {
    id: 'full-admin',
    label: 'Full Store Admin',
    role: 'Admin' as const,
    permissions: ['products', 'orders', 'inventory', 'customers', 'marketing', 'cms', 'reports', 'settings', 'staff', 'blogs'],
    desc: 'Complete store operations access across every module.',
  },
];

const PERMISSION_LABELS: Record<string, string> = {
  products: 'Products & Categories',
  orders: 'Orders',
  inventory: 'Inventory',
  customers: 'Customers',
  marketing: 'Coupons',
  cms: 'Banners & CMS',
  reports: 'Analytics & Reports',
  settings: 'Store Settings',
  staff: 'Staff Management',
  blogs: 'Blog Posts',
};

export const DevAccessTab: React.FC<DevAccessTabProps> = ({
  users,
  availablePermissions,
  onRefresh,
  notify,
}) => {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admins' | 'staff' | 'customers'>('all');
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [editFullName, setEditFullName] = useState<string>('');
  const [editEmail, setEditEmail] = useState<string>('');
  const [editRole, setEditRole] = useState<string>('Staff');
  const [editPerms, setEditPerms] = useState<string[]>([]);

  // Password reset modal state
  const [resetUser, setResetUser] = useState<any | null>(null);
  const [resetAutoGen, setResetAutoGen] = useState(true);
  const [resetCustomPass, setResetCustomPass] = useState('');

  // Create form state
  const [showCreate, setShowCreate] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'Staff' | 'Admin' | 'Super Admin'>('Staff');
  const [permissions, setPermissions] = useState<string[]>(['products']);
  const [customPassword, setCustomPassword] = useState('');
  const [autoGenerate, setAutoGenerate] = useState(true);

  // Issued credential modal (shown once after creation/reset)
  const [issuedModal, setIssuedModal] = useState<{ email: string; password: string; note: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [busyId, setBusyId] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter === 'admins' && !['Admin', 'Super Admin'].includes(u.role)) return false;
      if (roleFilter === 'staff' && u.role !== 'Staff') return false;
      if (roleFilter === 'customers' && u.role !== 'Customer') return false;
      if (q && !`${u.fullName} ${u.email} ${u.role}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [users, search, roleFilter]);

  const applyPreset = (preset: (typeof ACCESS_PRESETS)[number]) => {
    setRole(preset.role);
    setPermissions(preset.permissions);
  };

  const togglePerm = (list: string[], setList: (next: string[]) => void, perm: string) => {
    setList(list.includes(perm) ? list.filter((p) => p !== perm) : [...list, perm]);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await devApiRequest<{ user: any; issuedPassword: string }>('/api/dev/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          role,
          permissions: role === 'Staff' ? permissions : availablePermissions,
          password: autoGenerate ? undefined : customPassword,
          autoGeneratePassword: autoGenerate,
        }),
      });
      setIssuedModal({
        email: res.user.email,
        password: res.issuedPassword,
        note: 'Save or share this password now. It is stored encrypted with scrypt and cannot be viewed again.',
      });
      setFullName('');
      setEmail('');
      setCustomPassword('');
      setShowCreate(false);
      await onRefresh();
    } catch (err: any) {
      notify('Could not create user', err?.message || 'Check inputs and try again.', 'warning');
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUser) return;
    setBusyId(resetUser.id);
    try {
      const res = await devApiRequest<{ issuedPassword: string; user: any }>(
        `/api/dev/users/${resetUser.id}/reset-password`,
        {
          method: 'POST',
          body: JSON.stringify({
            autoGenerate: resetAutoGen,
            newPassword: resetAutoGen ? undefined : resetCustomPass,
          }),
        }
      );
      setIssuedModal({
        email: res.user?.email || resetUser.email,
        password: res.issuedPassword,
        note: 'The new encrypted password is now active. Share it securely — the previous password no longer works.',
      });
      setResetUser(null);
      setResetCustomPass('');
      setResetAutoGen(true);
      await onRefresh();
    } catch (err: any) {
      notify('Reset failed', err?.message || 'Could not reset password.', 'warning');
    } finally {
      setBusyId('');
    }
  };

  const handleSavePermissions = async () => {
    if (!editingUser) return;
    setBusyId(editingUser.id);
    try {
      await devApiRequest(`/api/dev/users/${editingUser.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: editFullName.trim(),
          email: editEmail.trim(),
          role: editRole,
          permissions: editRole === 'Staff' ? editPerms : undefined,
        }),
      });
      setEditingUser(null);
      await onRefresh();
      notify('Account updated', `Saved email & access for ${editEmail.trim()}.`, 'success');
    } catch (err: any) {
      notify('Update failed', err?.message || 'Could not update account.', 'warning');
    } finally {
      setBusyId('');
    }
  };

  const handleToggleActive = async (user: any) => {
    setBusyId(user.id);
    try {
      await devApiRequest(`/api/dev/users/${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: user.isActive === false }),
      });
      await onRefresh();
      notify(
        user.isActive === false ? 'Account restored' : 'Account suspended',
        user.email,
        'info'
      );
    } catch (err: any) {
      notify('Action failed', err?.message || 'Could not update status.', 'warning');
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (user: any) => {
    setBusyId(user.id);
    try {
      await devApiRequest(`/api/dev/users/${user.id}`, { method: 'DELETE' });
      await onRefresh();
      notify('Account removed', user.email, 'info');
    } catch (err: any) {
      notify('Delete failed', err?.message || 'Could not remove account.', 'warning');
    } finally {
      setBusyId('');
    }
  };

  const copyIssued = async () => {
    if (!issuedModal) return;
    try {
      await navigator.clipboard.writeText(`Email: ${issuedModal.email}\nPassword: ${issuedModal.password}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify('Copy unavailable', 'Select and copy the password manually.', 'warning');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Note */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#0E1525] border border-slate-800 rounded-xl p-5">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-400" />
            <span>Admin, Staff & Role-Based Access</span>
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Existing passwords are stored with one-way scrypt encryption so attackers cannot steal them.
            Use <span className="text-slate-200 font-medium">Reset Password</span> to issue a fresh strong password at any time, or assign{' '}
            <span className="text-slate-200 font-medium">Product Listing Only</span> access to limit staff strictly to the catalog.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((s) => !s)}
          className="px-4 py-2 rounded-lg bg-[#0F9D58] hover:bg-[#0c8549] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>{showCreate ? 'Close Form' : 'New Admin / Staff'}</span>
        </button>
      </div>

      {/* Create Staff/Admin Panel */}
      <AnimatePresence>
        {showCreate && (
          <motion.form
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            onSubmit={handleCreate}
            className="bg-[#0E1525] border border-slate-800 rounded-xl p-5 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Create Scoped Account</h3>
              <span className="text-xs text-slate-400">Choose a preset or customize modules</span>
            </div>

            {/* Presets */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5">
              {ACCESS_PRESETS.map((preset) => {
                const active =
                  role === preset.role &&
                  (preset.role !== 'Staff' ||
                    (permissions.length === preset.permissions.length &&
                      preset.permissions.every((p) => permissions.includes(p))));
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`text-left p-3 rounded-lg border transition-colors ${
                      active
                        ? 'border-emerald-500 bg-emerald-950/30 text-white'
                        : 'border-slate-800 bg-[#090E1A] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-semibold">{preset.label}</div>
                    <div className="text-[11px] text-slate-400 mt-1 line-clamp-2">{preset.desc}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ali Raza"
                  className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@pak-tajarat.store"
                  className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="Staff">Staff (Restricted Access)</option>
                  <option value="Admin">Admin (Full Store)</option>
                  <option value="Super Admin">Super Admin</option>
                </select>
              </div>
            </div>

            {role === 'Staff' && (
              <div>
                <div className="text-xs text-slate-400 mb-2">Allowed Admin Modules</div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {availablePermissions.map((perm) => (
                    <label
                      key={perm}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                        permissions.includes(perm)
                          ? 'border-emerald-600/70 bg-emerald-950/25 text-emerald-200'
                          : 'border-slate-800 bg-[#090E1A] text-slate-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={permissions.includes(perm)}
                        onChange={() => togglePerm(permissions, setPermissions, perm)}
                        className="accent-emerald-500"
                      />
                      <span className="truncate">{PERMISSION_LABELS[perm] || perm}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2 border-t border-slate-800/80">
              <div className="space-y-2 text-xs">
                <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoGenerate}
                    onChange={(e) => setAutoGenerate(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Auto-generate strong 14-character password</span>
                </label>
                {!autoGenerate && (
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={customPassword}
                    onChange={(e) => setCustomPassword(e.target.value)}
                    placeholder="Enter custom password (min 6 chars)"
                    className="block w-full sm:w-72 px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white"
                  />
                )}
              </div>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#0F9D58] hover:bg-[#0c8549] text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Create Account & Show Credentials
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#0E1525] border border-slate-800 rounded-lg overflow-x-auto">
          {([
            ['all', 'All Accounts'],
            ['admins', 'Admins'],
            ['staff', 'Staff'],
            ['customers', 'Customers'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRoleFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                roleFilter === key ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0E1525] border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Accounts Table */}
      <div className="bg-[#0E1525] border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Account</th>
                <th className="px-4 py-3 font-medium">Role & Scope</th>
                <th className="px-4 py-3 font-medium">Credential</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    No matching accounts found.
                  </td>
                </tr>
              ) : (
                filtered.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">{user.fullName}</div>
                      <div className="text-slate-400 font-mono text-[11px]">{user.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-200">{user.role}</div>
                      <div className="text-[11px] text-slate-400">
                        {user.role === 'Super Admin' || user.role === 'Admin'
                          ? 'Full Store Access'
                          : user.role === 'Staff'
                          ? (user.permissions || []).length === 1 && user.permissions[0] === 'products'
                            ? 'Product Listing Only'
                            : (user.permissions || []).join(', ') || 'No modules assigned'
                          : 'Customer storefront'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-400 font-mono text-[11px]">
                      scrypt hash
                      {user.isEnvAdmin ? ' · env managed' : ''}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-medium ${
                          user.isActive === false ? 'text-red-400' : 'text-emerald-400'
                        }`}
                      >
                        {user.isActive === false ? 'Suspended' : 'Active'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingUser(user);
                            setEditFullName(user.fullName || '');
                            setEditEmail(user.email || '');
                            setEditRole(user.role);
                            setEditPerms(Array.isArray(user.permissions) ? user.permissions : []);
                          }}
                          className="px-2.5 py-1.5 rounded-md border border-slate-700 hover:border-slate-500 text-slate-200 transition-colors"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busyId === user.id}
                          onClick={() => {
                            setResetUser(user);
                            setResetAutoGen(true);
                            setResetCustomPass('');
                          }}
                          className="px-2.5 py-1.5 rounded-md border border-slate-700 hover:border-emerald-500 text-emerald-400 inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                          title="Set or auto-generate a new password"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Password</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === user.id}
                          onClick={() => handleToggleActive(user)}
                          className="p-1.5 rounded-md border border-slate-700 hover:border-amber-500 text-slate-300 hover:text-amber-400 transition-colors"
                          title={user.isActive === false ? 'Restore account' : 'Suspend account'}
                        >
                          {user.isActive === false ? (
                            <UserCheck className="w-3.5 h-3.5" />
                          ) : (
                            <UserX className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === user.id}
                          onClick={() => handleDelete(user)}
                          className="p-1.5 rounded-md border border-slate-700 hover:border-red-500 text-slate-400 hover:text-red-400 transition-colors"
                          title="Delete account"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Access Modal */}
      <AnimatePresence>
        {editingUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-lg bg-[#0E1525] border border-slate-700 rounded-2xl p-6 space-y-5"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-bold text-white">Edit Account, Email & Access</h3>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">{editingUser.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-400 mb-1">Full Name</label>
                    <input
                      type="text"
                      value={editFullName}
                      onChange={(e) => setEditFullName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Email Address</label>
                    <input
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Assigned Role</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white"
                  >
                    <option value="Customer">Customer (No Admin Access)</option>
                    <option value="Staff">Staff (Scoped Modules)</option>
                    <option value="Admin">Admin (Full Store)</option>
                    <option value="Super Admin">Super Admin</option>
                  </select>
                </div>

                {editRole === 'Staff' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Module Permissions</span>
                      <button
                        type="button"
                        onClick={() => setEditPerms(['products'])}
                        className="text-emerald-400 hover:underline font-medium"
                      >
                        Preset: Product Listing Only
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {availablePermissions.map((perm) => (
                        <label
                          key={perm}
                          className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer ${
                            editPerms.includes(perm)
                              ? 'border-emerald-600/70 bg-emerald-950/30 text-emerald-200'
                              : 'border-slate-800 bg-[#090E1A] text-slate-400'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={editPerms.includes(perm)}
                            onChange={() => togglePerm(editPerms, setEditPerms, perm)}
                            className="accent-emerald-500"
                          />
                          <span>{PERMISSION_LABELS[perm] || perm}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSavePermissions}
                  className="px-4 py-2 rounded-lg bg-[#0F9D58] hover:bg-[#0c8549] text-white text-xs font-semibold"
                >
                  Save Access
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Set / Reset Password Modal */}
      <AnimatePresence>
        {resetUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onSubmit={handleResetPasswordSubmit}
              className="w-full max-w-md bg-[#0E1525] border border-slate-700 rounded-2xl p-6 space-y-4 text-xs"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-emerald-400" />
                    <span>Change Password</span>
                  </h3>
                  <p className="text-slate-400 font-mono mt-0.5">{resetUser.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setResetUser(null)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={resetAutoGen}
                  onChange={(e) => setResetAutoGen(e.target.checked)}
                  className="accent-emerald-500"
                />
                <span>Auto-generate a strong 14-character password</span>
              </label>

              {!resetAutoGen && (
                <div>
                  <label className="block text-slate-400 mb-1">Custom Password (min 6 characters)</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={resetCustomPass}
                    onChange={(e) => setResetCustomPass(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setResetUser(null)}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === resetUser.id}
                  className="px-4 py-2 rounded-lg bg-[#0F9D58] hover:bg-[#0c8549] text-white font-semibold"
                >
                  Save Password
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* One-time Issued Password Modal */}
      <AnimatePresence>
        {issuedModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-md bg-[#0E1525] border border-emerald-700/60 rounded-2xl p-6 space-y-4"
            >
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-400" />
                <span>Credentials Ready (Shown Once)</span>
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">{issuedModal.note}</p>
              <div className="p-4 rounded-xl bg-[#090E1A] border border-slate-800 space-y-2 text-xs font-mono">
                <div className="text-slate-400">
                  Email: <span className="text-white">{issuedModal.email}</span>
                </div>
                <div className="text-slate-400">
                  Password: <span className="text-emerald-400 select-all">{issuedModal.password}</span>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={copyIssued}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-xs text-white inline-flex items-center gap-1.5 hover:border-emerald-500"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Both'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIssuedModal(null)}
                  className="px-4 py-2 rounded-lg bg-[#0F9D58] text-white text-xs font-semibold"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
