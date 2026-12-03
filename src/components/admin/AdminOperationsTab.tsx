import React, { useState } from 'react';
import { Download, Image as ImageIcon, KeyRound, Plus, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { apiRequest, setInMemoryAuthToken } from '../../services/api';

interface AdminOperationsTabProps {
  section: 'inventory' | 'customers' | 'marketing' | 'website' | 'reports' | 'settings' | 'account';
  data: any;
  currentUser?: any;
  onRefresh: () => Promise<void>;
  notify: (title: string, msg: string, type?: 'info' | 'success' | 'warning') => void;
}

export const AdminOperationsTab: React.FC<AdminOperationsTabProps> = ({
  section,
  data,
  currentUser,
  onRefresh,
  notify,
}) => {
  // Inventory adjustment local state
  const [stockDrafts, setStockDrafts] = useState<Record<string, number>>({});

  // Marketing coupons local state
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percentage' | 'fixed'>('percentage');
  const [couponVal, setCouponVal] = useState(10);
  const [couponMin, setCouponMin] = useState(1000);

  // Banner state
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerDesc, setBannerDesc] = useState('');
  const [bannerPlacement, setBannerPlacement] = useState<'hero' | 'promo'>('promo');

  // Website CMS state
  const [settingsDraft, setSettingsDraft] = useState<any>(data?.siteSettings || {});
  const [sectionsDraft, setSectionsDraft] = useState<any[]>(data?.homepageSections || []);
  const [activeStaticSlug, setActiveStaticSlug] = useState<string>('about');
  const [pageDraft, setPageDraft] = useState<any>(
    (data?.staticPages || []).find((p: any) => p.slug === 'about') || { slug: 'about', title: 'About Pak-Tajarat', content: '' }
  );

  // Blog editor state
  const [blogTitle, setBlogTitle] = useState('');
  const [blogExcerpt, setBlogExcerpt] = useState('');
  const [blogContent, setBlogContent] = useState('');
  const [blogCoverImage, setBlogCoverImage] = useState('');
  const [blogUploading, setBlogUploading] = useState(false);
  const [brandingUploading, setBrandingUploading] = useState<'logo' | 'favicon' | null>(null);

  // Staff RBAC form state
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffPermissions, setStaffPermissions] = useState<string[]>(['products', 'orders']);
  const [editingStaffId, setEditingStaffId] = useState('');
  const [editingStaffPermissions, setEditingStaffPermissions] = useState<string[]>([]);
  const [resetStaffId, setResetStaffId] = useState('');
  const [resetStaffPassword, setResetStaffPassword] = useState('');
  const [accountCurrentPassword, setAccountCurrentPassword] = useState('');
  const [accountNewPassword, setAccountNewPassword] = useState('');
  const [accountConfirmPassword, setAccountConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);

  // Import JSON state
  const [importJson, setImportJson] = useState('');

  const products = data?.products || [];
  const orders = data?.orders || [];
  const users = data?.users || [];
  const coupons = data?.coupons || [];
  const banners = data?.banners || [];
  const inventoryLogs = data?.inventoryLogs || [];
  const activityLogs = data?.activityLogs || [];
  const blogs = data?.blogs || [];
  const staticPages = data?.staticPages || [];
  const fullAdmin = currentUser?.role === 'Admin' || currentUser?.role === 'Super Admin';
  const can = (permission: string) => fullAdmin || Boolean(currentUser?.permissions?.includes(permission));
  const permissionOptions = [
    { key: 'products', label: 'Products & Categories' },
    { key: 'orders', label: 'Order Management' },
    { key: 'inventory', label: 'Inventory & Stock' },
    { key: 'customers', label: 'Customers' },
    { key: 'marketing', label: 'Marketing & Coupons' },
    { key: 'cms', label: 'Website Pages & Banners' },
    { key: 'blogs', label: 'Blog Management' },
    { key: 'reports', label: 'Reports & Export' },
    { key: 'settings', label: 'Store Settings' },
  ];

  const exportCsv = (filename: string, rows: string[][]) => {
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const uploadBrandAsset = async (kind: 'logo' | 'favicon', file: File) => {
    if (!file.type.startsWith('image/')) {
      notify('Invalid file', 'Please choose an image file.', 'warning');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify('Image too large', 'Please choose an image under 5 MB.', 'warning');
      return;
    }
    setBrandingUploading(kind);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'branding');
      formData.append('altText', kind === 'logo' ? 'Pak-Tajarat store logo' : 'Pak-Tajarat browser favicon');
      const uploaded = await apiRequest<{ asset: { url: string }; storageProvider: string }>(
        '/api/admin/media/upload',
        { method: 'POST', body: formData }
      );
      setSettingsDraft((prev: any) => ({
        ...prev,
        ...(kind === 'logo'
          ? { logoType: 'image', logoImageUrl: uploaded.asset.url }
          : { faviconUrl: uploaded.asset.url }),
      }));
      notify(
        kind === 'logo' ? 'Logo uploaded' : 'Favicon uploaded',
        'Image uploaded. Select Save Store Settings to publish it on the website.',
        'success'
      );
    } catch (err: any) {
      notify('Upload failed', err?.message || 'Could not upload branding image.', 'warning');
    } finally {
      setBrandingUploading(null);
    }
  };

  if (section === 'account') {
    return (
      <div className="max-w-2xl space-y-5">
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-6 space-y-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0F9D58]" />
            <h3 className="font-display font-bold text-base">Account & Security</h3>
          </div>
          <p className="text-xs text-slate-500">Signed in as <strong>{currentUser?.fullName}</strong> · {currentUser?.email} · {currentUser?.role}</p>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setPasswordSaving(true);
            try {
              const passwordResult = await apiRequest<{ token?: string }>('/api/auth/change-password', {
                method: 'POST',
                body: JSON.stringify({
                  currentPassword: accountCurrentPassword,
                  newPassword: accountNewPassword,
                  confirmPassword: accountConfirmPassword,
                }),
              });
              if (passwordResult.token) setInMemoryAuthToken(passwordResult.token);
              setAccountCurrentPassword('');
              setAccountNewPassword('');
              setAccountConfirmPassword('');
              notify('Password changed', 'Your account password has been updated.', 'success');
            } catch (err: any) {
              notify('Password change failed', err?.message || 'Could not change password.', 'warning');
            } finally {
              setPasswordSaving(false);
            }
          }}
          className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#0F9D58]" />
            <h3 className="font-display font-bold text-base">Change Login Password</h3>
          </div>
          <input type="password" required autoComplete="current-password" value={accountCurrentPassword} onChange={(e) => setAccountCurrentPassword(e.target.value)} placeholder="Current password" className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm" />
          <input type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={accountNewPassword} onChange={(e) => setAccountNewPassword(e.target.value)} placeholder="New password (8–128 characters)" className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm" />
          <input type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={accountConfirmPassword} onChange={(e) => setAccountConfirmPassword(e.target.value)} placeholder="Confirm new password" className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm" />
          <button type="submit" disabled={passwordSaving || accountNewPassword.length < 8 || accountNewPassword !== accountConfirmPassword} className="px-5 py-2.5 rounded-xl bg-[#0F9D58] disabled:opacity-50 text-white text-xs font-bold">
            {passwordSaving ? 'Updating…' : 'Update Password'}
          </button>
          <p className="text-[11px] text-slate-500">Your current password is required. New password must contain at least 8 characters.</p>
        </form>
      </div>
    );
  }

  if (section === 'inventory') {
    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 overflow-x-auto">
          <div className="p-4 border-b border-slate-100 dark:border-zinc-800 font-display font-bold text-sm">
            Stock Levels & Quick Adjustment
          </div>
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-zinc-950/60 text-slate-500">
              <tr>
                <th className="p-3.5 text-left">Product / SKU</th>
                <th className="p-3.5 text-center">Current Stock</th>
                <th className="p-3.5 text-center">Status</th>
                <th className="p-3.5 text-right">Adjust Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {products.map((p: any) => (
                <tr key={p.id}>
                  <td className="p-3.5">
                    <div className="font-bold">{p.name}</div>
                    <div className="text-[11px] font-mono text-slate-400">{p.sku}</div>
                  </td>
                  <td className="p-3.5 text-center font-extrabold tabular-nums">{p.stock}</td>
                  <td className="p-3.5 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-full font-semibold ${
                        p.stock <= 0
                          ? 'bg-rose-50 text-rose-600'
                          : p.stock <= 10
                          ? 'bg-amber-50 text-amber-600'
                          : 'bg-emerald-50 text-[#0F9D58]'
                      }`}
                    >
                      {p.stock <= 0 ? 'Out of Stock' : p.stock <= 10 ? 'Low Stock' : 'In Stock'}
                    </span>
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        value={stockDrafts[p.id] ?? p.stock}
                        onChange={(e) =>
                          setStockDrafts({ ...stockDrafts, [p.id]: Number(e.target.value) })
                        }
                        className="w-20 px-2 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-transparent text-center tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/admin/products/${p.id}/stock`, {
                            method: 'PATCH',
                            body: JSON.stringify({
                              stock: stockDrafts[p.id] ?? p.stock,
                              reason: 'Admin manual inventory sync',
                            }),
                          });
                          await onRefresh();
                          notify('Stock updated', `${p.name} inventory updated.`, 'success');
                        }}
                        className="px-3 py-1 rounded-lg bg-[#0F9D58] text-white font-bold"
                      >
                        Update
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5">
          <h3 className="font-display font-bold text-sm mb-3">Inventory Movement Logs</h3>
          {inventoryLogs.length === 0 ? (
            <p className="text-xs text-slate-500">No stock adjustments logged yet in this session.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {inventoryLogs.slice(0, 20).map((log: any, idx: number) => (
                <div key={log.id || idx} className="flex justify-between py-1.5 border-b border-slate-100 dark:border-zinc-800">
                  <span>
                    <strong>{log.productName}</strong> ({log.reason})
                  </span>
                  <span className="font-mono tabular-nums">
                    {log.previousStock} → {log.newStock} ({log.change >= 0 ? `+${log.change}` : log.change})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (section === 'customers') {
    const customers = users.filter((u: any) => u.role === 'Customer');
    return (
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 overflow-x-auto">
        <div className="p-4 border-b border-slate-100 dark:border-zinc-800 font-display font-bold text-sm">
          Registered Customers ({customers.length})
        </div>
        <table className="w-full text-xs">
          <thead className="bg-slate-50 dark:bg-zinc-950/60 text-slate-500">
            <tr>
              <th className="p-3.5 text-left">Customer</th>
              <th className="p-3.5 text-left">Phone</th>
              <th className="p-3.5 text-center">Saved Addresses</th>
              <th className="p-3.5 text-center">Orders Placed</th>
              <th className="p-3.5 text-right">Total Spend</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
            {customers.map((c: any) => {
              const custOrders = orders.filter((o: any) => o.userId === c.id || o.customerEmail === c.email);
              const spent = custOrders.reduce((s: number, o: any) => s + Number(o.total || 0), 0);
              return (
                <tr key={c.id}>
                  <td className="p-3.5">
                    <div className="font-bold">{c.fullName}</div>
                    <div className="text-[11px] text-slate-400">{c.email}</div>
                  </td>
                  <td className="p-3.5">{c.phone || '—'}</td>
                  <td className="p-3.5 text-center tabular-nums">{(c.addresses || []).length}</td>
                  <td className="p-3.5 text-center tabular-nums">{custOrders.length}</td>
                  <td className="p-3.5 text-right font-bold tabular-nums">Rs. {spent.toLocaleString()}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  if (section === 'marketing') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Coupons CRUD */}
        <div className="lg:col-span-6 space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiRequest('/api/admin/coupons', {
                method: 'POST',
                body: JSON.stringify({
                  code: couponCode.toUpperCase(),
                  discountType: couponType,
                  discountValue: couponVal,
                  minSpend: couponMin,
                  isActive: true,
                }),
              });
              setCouponCode('');
              await onRefresh();
              notify('Coupon saved', `Promo code ${couponCode.toUpperCase()} is now active.`, 'success');
            }}
            className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-3"
          >
            <h3 className="font-display font-bold text-sm flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#0F9D58]" />
              <span>Create Discount Coupon</span>
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Code (e.g. EID15)"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-xs uppercase font-mono"
              />
              <select
                value={couponType}
                onChange={(e) => setCouponType(e.target.value as any)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed PKR (Rs.)</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                required
                min={1}
                value={couponVal}
                onChange={(e) => setCouponVal(Number(e.target.value))}
                placeholder="Discount value"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-xs"
              />
              <input
                type="number"
                min={0}
                value={couponMin}
                onChange={(e) => setCouponMin(Number(e.target.value))}
                placeholder="Min order (PKR)"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-xs"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#0F9D58] text-white text-xs font-bold">
              Save Coupon
            </button>
          </form>

          <div className="space-y-2">
            {coupons.map((c: any) => (
              <div
                key={c.code}
                className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-4 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-sm text-[#0F9D58]">{c.code}</span>
                  <div className="text-slate-500 mt-0.5">
                    {c.discountType === 'percentage' ? `${c.discountValue}% Off` : `Rs. ${c.discountValue} Off`} · Min Rs. {c.minSpend || 0}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/admin/coupons/${c.code}`, { method: 'DELETE' });
                    await onRefresh();
                  }}
                  className="text-slate-400 hover:text-rose-500 p-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Promotional Banners */}
        <div className="lg:col-span-6 space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiRequest('/api/admin/banners', {
                method: 'POST',
                body: JSON.stringify({
                  title: bannerTitle,
                  description: bannerDesc,
                  placement: bannerPlacement,
                  image: '/assets/products/fashion-shawl.jpg',
                  isEnabled: true,
                }),
              });
              setBannerTitle('');
              setBannerDesc('');
              await onRefresh();
              notify('Banner added', 'Homepage banner updated.', 'success');
            }}
            className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-3"
          >
            <h3 className="font-display font-bold text-sm">Add Storefront Banner</h3>
            <input
              type="text"
              required
              value={bannerTitle}
              onChange={(e) => setBannerTitle(e.target.value)}
              placeholder="Headline"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-xs"
            />
            <input
              type="text"
              value={bannerDesc}
              onChange={(e) => setBannerDesc(e.target.value)}
              placeholder="Subtext / offer details"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-xs"
            />
            <select
              value={bannerPlacement}
              onChange={(e) => setBannerPlacement(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
            >
              <option value="promo">Mid-Page Promo Banner</option>
              <option value="hero">Hero Spotlight Copy</option>
            </select>
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#0F9D58] text-white text-xs font-bold">
              Add Banner
            </button>
          </form>

          <div className="space-y-2">
            {banners.map((b: any) => (
              <div
                key={b.id}
                className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-4 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold">{b.title}</div>
                  <div className="text-slate-500 uppercase text-[10px]">{b.placement}</div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/admin/banners/${b.id}`, { method: 'DELETE' });
                    await onRefresh();
                  }}
                  className="text-slate-400 hover:text-rose-500 p-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (section === 'website') {
    return (
      <div className="space-y-6">
        {can('cms') && (
        <>
        {/* Homepage Sections Config */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base">Homepage Sections Control</h3>
            <button
              type="button"
              onClick={async () => {
                await apiRequest('/api/admin/homepage-sections', {
                  method: 'PUT',
                  body: JSON.stringify({ sections: sectionsDraft }),
                });
                await onRefresh();
                notify('Saved', 'Homepage layout sections updated.', 'success');
              }}
              className="px-4 py-2 rounded-xl bg-[#0F9D58] text-white text-xs font-bold"
            >
              Save Homepage Layout
            </button>
          </div>
          <div className="space-y-2">
            {sectionsDraft.map((sec, idx) => (
              <div
                key={sec.key}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-3 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200/70 dark:border-zinc-800 text-xs"
              >
                <label className="sm:col-span-2 flex items-center gap-2 font-bold">
                  <input
                    type="checkbox"
                    checked={sec.isVisible}
                    onChange={(e) => {
                      const next = [...sectionsDraft];
                      next[idx] = { ...sec, isVisible: e.target.checked };
                      setSectionsDraft(next);
                    }}
                    className="accent-[#0F9D58]"
                  />
                  <span>Visible</span>
                </label>
                <input
                  type="text"
                  value={sec.title}
                  onChange={(e) => {
                    const next = [...sectionsDraft];
                    next[idx] = { ...sec, title: e.target.value };
                    setSectionsDraft(next);
                  }}
                  className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
                <input
                  type="text"
                  value={sec.subtitle || ''}
                  onChange={(e) => {
                    const next = [...sectionsDraft];
                    next[idx] = { ...sec, subtitle: e.target.value };
                    setSectionsDraft(next);
                  }}
                  className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
                <input
                  type="number"
                  min={1}
                  value={sec.order}
                  onChange={(e) => {
                    const next = [...sectionsDraft];
                    next[idx] = { ...sec, order: Number(e.target.value) };
                    setSectionsDraft(next);
                  }}
                  className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-center tabular-nums"
                />
              </div>
            ))}
          </div>
        </div>

        </>
        )}

        {/* Static Pages & Blog CMS */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {can('cms') && (
          <div className={can('blogs') ? 'lg:col-span-6 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-3' : 'lg:col-span-12 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-3'}>
            <h3 className="font-display font-bold text-base">Static Pages Content</h3>
            <select
              value={activeStaticSlug}
              onChange={(e) => {
                const slug = e.target.value;
                setActiveStaticSlug(slug);
                const found = staticPages.find((p: any) => p.slug === slug);
                setPageDraft(found || { slug, title: slug, content: '' });
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-bold"
            >
              {['about', 'contact', 'privacy', 'terms', 'refund', 'faq'].map((s) => (
                <option key={s} value={s}>
                  /{s}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={pageDraft.title || ''}
              onChange={(e) => setPageDraft({ ...pageDraft, title: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-xs font-bold"
            />
            <textarea
              rows={6}
              value={pageDraft.content || ''}
              onChange={(e) => setPageDraft({ ...pageDraft, content: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                await apiRequest(`/api/admin/pages/${activeStaticSlug}`, {
                  method: 'PUT',
                  body: JSON.stringify(pageDraft),
                });
                await onRefresh();
                notify('Page updated', `/${activeStaticSlug} saved.`, 'success');
              }}
              className="px-4 py-2 rounded-xl bg-[#0F9D58] text-white text-xs font-bold"
            >
              Save Static Page
            </button>
          </div>

          )}
          {can('blogs') && (
          <div className={can('cms') ? 'lg:col-span-6 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-3' : 'lg:col-span-12 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-3'}>
            <h3 className="font-display font-bold text-base">Publish Store Blog Article</h3>
            <input
              type="text"
              value={blogTitle}
              onChange={(e) => setBlogTitle(e.target.value)}
              placeholder="Article Title"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-xs"
            />
            <input
              type="text"
              value={blogExcerpt}
              onChange={(e) => setBlogExcerpt(e.target.value)}
              placeholder="Short Excerpt"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-xs"
            />
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-500">Blog Thumbnail / Cover Image</label>
              <label className="flex items-center justify-center gap-2 w-full min-h-24 rounded-xl border-2 border-dashed border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 cursor-pointer hover:border-[#0F9D58] transition-colors">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-zinc-300">
                  <Upload className="w-4 h-4" /> {blogUploading ? 'Uploading thumbnail…' : 'Choose thumbnail image'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={blogUploading}
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    if (!file.type.startsWith('image/')) {
                      notify('Invalid file', 'Please choose an image file.', 'warning');
                      return;
                    }
                    if (file.size > 5 * 1024 * 1024) {
                      notify('Image too large', 'Please choose an image under 5 MB.', 'warning');
                      return;
                    }
                    setBlogUploading(true);
                    try {
                      const formData = new FormData();
                      formData.append('file', file);
                      formData.append('folder', 'blogs');
                      formData.append('altText', blogTitle || 'Pak-Tajarat blog thumbnail');
                      const uploaded = await apiRequest<{ asset: { url: string }; storageProvider: string }>(
                        '/api/admin/media/upload',
                        { method: 'POST', body: formData }
                      );
                      setBlogCoverImage(uploaded.asset.url);
                      notify('Thumbnail uploaded', `Image stored via ${uploaded.storageProvider}.`, 'success');
                    } catch (err: any) {
                      notify('Upload failed', err?.message || 'Could not upload blog thumbnail.', 'warning');
                    } finally {
                      setBlogUploading(false);
                    }
                  }}
                />
              </label>
              {blogCoverImage ? (
                <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-zinc-700">
                  <img src={blogCoverImage} alt="Blog thumbnail preview" className="w-full h-44 object-cover" />
                  <button
                    type="button"
                    onClick={() => setBlogCoverImage('')}
                    className="absolute top-2 right-2 px-3 py-1.5 rounded-lg bg-black/70 text-white text-xs font-bold"
                  >
                    Remove image
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  <ImageIcon className="w-4 h-4" /> Upload a landscape image for the blog card and article cover
                </div>
              )}
            </div>
            <textarea
              rows={4}
              value={blogContent}
              onChange={(e) => setBlogContent(e.target.value)}
              placeholder="Article Body..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-xs"
            />
            <button
              type="button"
              disabled={blogUploading}
              onClick={async () => {
                if (!blogTitle.trim() || !blogContent.trim()) return;
                await apiRequest('/api/admin/blogs', {
                  method: 'POST',
                  body: JSON.stringify({
                    title: blogTitle,
                    excerpt: blogExcerpt,
                    content: blogContent,
                    coverImage: blogCoverImage,
                    isPublished: true,
                  }),
                });
                setBlogTitle('');
                setBlogExcerpt('');
                setBlogContent('');
                setBlogCoverImage('');
                await onRefresh();
                notify('Published', 'Blog article published.', 'success');
              }}
              className="px-4 py-2 rounded-xl bg-[#0F9D58] text-white text-xs font-bold"
            >
              {blogUploading ? 'Uploading…' : `Publish Post (${blogs.length})`}
            </button>
            <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 space-y-2">
              <h4 className="text-xs font-bold">Published Articles ({blogs.length})</h4>
              {blogs.length === 0 ? (
                <p className="text-xs text-slate-500">No blog posts yet. Your published posts will appear here.</p>
              ) : (
                blogs.map((post: any) => (
                  <div key={post.id} className="flex items-center gap-3 p-2 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-100 dark:border-zinc-800">
                    <img
                      src={post.coverImage || '/assets/products/hero-electronics.jpg'}
                      alt={post.title}
                      className="w-16 h-12 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold truncate">{post.title}</div>
                      <div className="text-[10px] text-slate-500">{post.isPublished === false ? 'Draft' : 'Published'}</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Delete "${post.title}"?`)) return;
                        try {
                          await apiRequest(`/api/admin/blogs/${post.id}`, { method: 'DELETE' });
                          await onRefresh();
                          notify('Blog deleted', 'Article removed.', 'success');
                        } catch (err: any) {
                          notify('Delete failed', err?.message || 'Could not delete article.', 'warning');
                        }
                      }}
                      className="p-2 text-slate-400 hover:text-rose-500"
                      aria-label={`Delete ${post.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
          )}
        </div>
      </div>
    );
  }

  if (section === 'reports') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-3">
          <h3 className="font-display font-bold text-base">Orders & Sales Report</h3>
          <p className="text-xs text-slate-500">Export all orders, totals, COD status, and cities as CSV.</p>
          <button
            type="button"
            onClick={() =>
              exportCsv('pak-tajarat-orders.csv', [
                ['Order Number', 'Date', 'Customer', 'Phone', 'City', 'Status', 'Payment', 'Total'],
                ...orders.map((o: any) => [
                  o.orderNumber,
                  o.date,
                  o.shippingAddress?.fullName,
                  o.shippingAddress?.phone,
                  o.shippingAddress?.city,
                  o.status,
                  o.paymentStatus,
                  String(o.total),
                ]),
              ])
            }
            className="px-4 py-2 rounded-xl bg-[#0F9D58] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Orders CSV</span>
          </button>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-3">
          <h3 className="font-display font-bold text-base">Product & Cost Report</h3>
          <p className="text-xs text-slate-500">Export SKU stock, sale price, cost price, and sales volume.</p>
          <button
            type="button"
            onClick={() =>
              exportCsv('pak-tajarat-inventory.csv', [
                ['SKU', 'Name', 'Category', 'Sale Price', ...(fullAdmin ? ['Cost Price'] : []), 'Stock', 'Sold'],
                ...products.map((p: any) => [
                  p.sku,
                  p.name,
                  p.category,
                  String(p.price),
                  ...(fullAdmin ? [String(p.costPrice || 0)] : []),
                  String(p.stock),
                  String(p.salesCount || 0),
                ]),
              ])
            }
            className="px-4 py-2 rounded-xl bg-[#0F9D58] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Inventory CSV</span>
          </button>
        </div>
      </div>
    );
  }

  // SYSTEM SETTINGS, STAFF RBAC, MONGODB/R2 STATUS & LOGS
  return (
    <div className="space-y-6">
      {/* Infrastructure Connection Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 text-xs space-y-1.5">
          <div className="font-display font-bold text-sm">MongoDB Database Status</div>
          <div>
            Active Mode: <strong>{data?.systemStatus?.db?.provider}</strong>
          </div>
          <div className="text-slate-500">{data?.systemStatus?.db?.message}</div>
        </div>
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 text-xs space-y-1.5">
          <div className="font-display font-bold text-sm">Cloudflare R2 Media Storage</div>
          <div>
            Active Mode: <strong>{data?.systemStatus?.storage?.provider}</strong>
          </div>
          <div className="text-slate-500">
            {data?.systemStatus?.storage?.configured
              ? `Connected Bucket: ${data.systemStatus.storage.bucket}`
              : 'Add R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME in Secrets for live R2 CDN.'}
          </div>
        </div>
      </div>

      {/* Store General & Shipping Settings */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await apiRequest('/api/admin/settings', {
            method: 'PUT',
            body: JSON.stringify(settingsDraft),
          });
          await onRefresh();
          notify('Settings saved', 'Store configuration updated.', 'success');
        }}
        className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-4"
      >
        <h3 className="font-display font-bold text-base">General, Shipping & Hero Settings</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-200 dark:border-zinc-700 p-4 space-y-3">
            <div>
              <h4 className="font-bold text-sm">Store Logo</h4>
              <p className="text-[11px] text-slate-500 mt-1">Upload the logo shown in the website header, footer and admin area.</p>
            </div>
            <div className="h-24 rounded-xl bg-slate-50 dark:bg-zinc-950 flex items-center justify-center p-3">
              {settingsDraft.logoImageUrl ? (
                <img src={settingsDraft.logoImageUrl} alt="Store logo preview" className="max-h-16 max-w-full object-contain" />
              ) : (
                <span className="text-xs text-slate-400">Default Pak-Tajarat logo</span>
              )}
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0F9D58] px-4 py-2.5 text-xs font-bold text-white">
              <Upload className="w-4 h-4" />
              {brandingUploading === 'logo' ? 'Uploading logo…' : 'Upload Logo'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                disabled={brandingUploading !== null}
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void uploadBrandAsset('logo', file);
                }}
              />
            </label>
            {settingsDraft.logoImageUrl && (
              <button type="button" onClick={() => setSettingsDraft({ ...settingsDraft, logoType: 'vector', logoImageUrl: '' })} className="ml-2 text-xs font-semibold text-rose-500 hover:underline">
                Use default logo
              </button>
            )}
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-zinc-700 p-4 space-y-3">
            <div>
              <h4 className="font-bold text-sm">Browser Tab Icon (Favicon)</h4>
              <p className="text-[11px] text-slate-500 mt-1">Upload a square PNG, WebP, SVG or ICO icon for browser tabs and bookmarks.</p>
            </div>
            <div className="h-24 rounded-xl bg-slate-50 dark:bg-zinc-950 flex items-center justify-center p-3">
              <img src={settingsDraft.faviconUrl || '/favicon.svg'} alt="Favicon preview" className="h-12 w-12 object-contain" />
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0F9D58] px-4 py-2.5 text-xs font-bold text-white">
              <Upload className="w-4 h-4" />
              {brandingUploading === 'favicon' ? 'Uploading favicon…' : 'Upload Favicon'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon,.ico"
                disabled={brandingUploading !== null}
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void uploadBrandAsset('favicon', file);
                }}
              />
            </label>
            {settingsDraft.faviconUrl && settingsDraft.faviconUrl !== '/favicon.svg' && (
              <button type="button" onClick={() => setSettingsDraft({ ...settingsDraft, faviconUrl: '/favicon.svg' })} className="ml-2 text-xs font-semibold text-rose-500 hover:underline">
                Restore default icon
              </button>
            )}
          </div>
        </div>
        <p className="text-[11px] text-slate-500">After uploading, click “Save Store Settings” below. The new branding is then stored with your website settings.</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-500 mb-1">Store Name</label>
            <input
              type="text"
              value={settingsDraft.storeName || ''}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, storeName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-500 mb-1">Shipping Fee (PKR)</label>
            <input
              type="number"
              value={settingsDraft.shippingFee ?? 199}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, shippingFee: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-500 mb-1">Free Shipping Over (PKR)</label>
            <input
              type="number"
              value={settingsDraft.freeShippingThreshold ?? 2999}
              onChange={(e) =>
                setSettingsDraft({ ...settingsDraft, freeShippingThreshold: Number(e.target.value) })
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <input
            type="text"
            value={settingsDraft.heroHeadline || ''}
            onChange={(e) => setSettingsDraft({ ...settingsDraft, heroHeadline: e.target.value })}
            placeholder="Hero Headline"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent"
          />
          <input
            type="text"
            value={settingsDraft.announcementText || ''}
            onChange={(e) => setSettingsDraft({ ...settingsDraft, announcementText: e.target.value })}
            placeholder="Announcement Bar Text"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent"
          />
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-semibold">
          <input
            type="checkbox"
            checked={Boolean(settingsDraft.announcementEnabled)}
            onChange={(e) =>
              setSettingsDraft({ ...settingsDraft, announcementEnabled: e.target.checked })
            }
            className="accent-[#0F9D58]"
          />
          <span>Show Announcement Bar above header</span>
        </label>
        <div>
          <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F9D58] text-white text-xs font-bold">
            Save Store Settings
          </button>
        </div>
      </form>

      {fullAdmin && (
      <div className="space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiRequest('/api/admin/users', {
                  method: 'POST',
                  body: JSON.stringify({ fullName: staffName, email: staffEmail, password: staffPassword, permissions: staffPermissions }),
                });
                setStaffName('');
                setStaffEmail('');
                setStaffPassword('');
                setStaffPermissions(['products', 'orders']);
                await onRefresh();
                notify('Employee created', 'Employee can now sign in with the email and temporary password.', 'success');
              } catch (err: any) {
                notify('Could not create employee', err?.message || 'Please check employee details.', 'warning');
              }
            }}
            className="lg:col-span-5 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-3 text-xs"
          >
            <h3 className="font-display font-bold text-sm">Create Employee Account</h3>
            <p className="text-slate-500">Employee login ID is their email address. Create a temporary password and select only the sections they need.</p>
            <input type="text" required value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="Employee full name" className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent" />
            <input type="email" required value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} placeholder="Employee email / login ID" className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent" />
            <input type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={staffPassword} onChange={(e) => setStaffPassword(e.target.value)} placeholder="Temporary password (min 8)" className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent" />
            <div className="pt-2 space-y-2">
              <div className="font-bold">Give access to:</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {permissionOptions.map((option) => (
                  <label key={option.key} className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-zinc-700 p-2">
                    <input type="checkbox" checked={staffPermissions.includes(option.key)} onChange={(e) => setStaffPermissions((prev) => e.target.checked ? [...prev, option.key] : prev.filter((p) => p !== option.key))} className="accent-[#0F9D58]" />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <button type="submit" disabled={staffPassword.length < 8} className="px-4 py-2.5 rounded-xl bg-[#0F9D58] disabled:opacity-50 text-white font-bold">
              Create Employee Login
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-3 text-xs">
            <h3 className="font-display font-bold text-sm">Employee Access Management</h3>
            {users.filter((user: any) => user.role === 'Staff').length === 0 ? (
              <p className="text-slate-500">No employee accounts created yet.</p>
            ) : users.filter((user: any) => user.role === 'Staff').map((employee: any) => (
              <div key={employee.id} className="p-3 rounded-xl border border-slate-200 dark:border-zinc-700 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold truncate">{employee.fullName}</div>
                    <div className="text-slate-500 truncate">{employee.email}</div>
                    <div className={employee.isActive === false ? 'text-rose-500 font-semibold' : 'text-emerald-600 font-semibold'}>{employee.isActive === false ? 'Deactivated' : 'Active'}</div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => { setEditingStaffId(editingStaffId === employee.id ? '' : employee.id); setEditingStaffPermissions(employee.permissions || []); }} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 font-semibold">Edit Access</button>
                    <button type="button" onClick={async () => { try { await apiRequest(`/api/admin/users/${employee.id}`, { method: 'PATCH', body: JSON.stringify({ isActive: employee.isActive === false }) }); await onRefresh(); notify('Employee status updated', 'Account access status saved.', 'success'); } catch (err: any) { notify('Update failed', err?.message || 'Could not update employee.', 'warning'); } }} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 font-semibold">{employee.isActive === false ? 'Activate' : 'Deactivate'}</button>
                    <button type="button" onClick={() => { setResetStaffId(resetStaffId === employee.id ? '' : employee.id); setResetStaffPassword(''); }} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 font-semibold">Reset Password</button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {(employee.permissions || []).map((permission: string) => <span key={permission} className="px-2 py-1 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">{permissionOptions.find((p) => p.key === permission)?.label || permission}</span>)}
                  {!(employee.permissions || []).length && <span className="text-slate-500">No dashboard permissions assigned</span>}
                </div>
                {editingStaffId === employee.id && (
                  <div className="pt-2 border-t border-slate-100 dark:border-zinc-700 space-y-2">
                    <div className="font-bold">Update allowed sections</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {permissionOptions.map((option) => (
                        <label key={option.key} className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-zinc-700 p-2">
                          <input type="checkbox" checked={editingStaffPermissions.includes(option.key)} onChange={(e) => setEditingStaffPermissions((prev) => e.target.checked ? [...prev, option.key] : prev.filter((p) => p !== option.key))} className="accent-[#0F9D58]" />
                          <span>{option.label}</span>
                        </label>
                      ))}
                    </div>
                    <button type="button" onClick={async () => { try { await apiRequest(`/api/admin/users/${employee.id}`, { method: 'PATCH', body: JSON.stringify({ permissions: editingStaffPermissions }) }); setEditingStaffId(''); await onRefresh(); notify('Access updated', 'Employee permissions saved.', 'success'); } catch (err: any) { notify('Update failed', err?.message || 'Could not save permissions.', 'warning'); } }} className="px-3 py-2 rounded-lg bg-[#0F9D58] disabled:opacity-50 text-white font-bold">Save Permissions</button>
                  </div>
                )}
                {resetStaffId === employee.id && (
                  <form onSubmit={async (e) => { e.preventDefault(); try { await apiRequest(`/api/admin/users/${employee.id}`, { method: 'PATCH', body: JSON.stringify({ newPassword: resetStaffPassword }) }); setResetStaffId(''); setResetStaffPassword(''); notify('Password reset', 'New temporary password is ready to share securely with the employee.', 'success'); } catch (err: any) { notify('Reset failed', err?.message || 'Could not reset password.', 'warning'); } }} className="pt-2 border-t border-slate-100 dark:border-zinc-700 flex flex-wrap gap-2">
                    <input type="password" required minLength={8} maxLength={128} value={resetStaffPassword} onChange={(e) => setResetStaffPassword(e.target.value)} placeholder="New temporary password (min 8)" className="flex-1 min-w-48 px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-transparent" />
                    <button type="submit" disabled={resetStaffPassword.length < 8} className="px-3 py-2 rounded-lg bg-[#0F9D58] disabled:opacity-50 text-white font-bold">Set Password</button>
                  </form>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      )}
      {fullAdmin && (
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-3 text-xs">
        <h3 className="font-display font-bold text-sm">Recent Admin Activity & Import Migration</h3>
        <div className="space-y-1.5 max-h-40 overflow-y-auto">
          {activityLogs.slice(0, 10).map((log: any, idx: number) => (
            <div key={log.id || idx} className="flex justify-between py-1 border-b border-slate-100 dark:border-zinc-800">
              <span><strong>{log.action}</strong> ({log.entity}) — {log.actorEmail}</span>
              <span className="text-slate-400">{log.details}</span>
            </div>
          ))}
        </div>
        <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 space-y-2">
          <div className="font-bold">Migrate Legacy JSON Data to MongoDB</div>
          <textarea rows={2} value={importJson} onChange={(e) => setImportJson(e.target.value)} placeholder='Paste JSON { "products": [...], "categories": [...], "orders": [...] }' className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent font-mono" />
          <button type="button" onClick={async () => { try { const parsed = JSON.parse(importJson); const res = await apiRequest<{ imported: any }>('/api/admin/migrate-import', { method: 'POST', body: JSON.stringify(parsed) }); setImportJson(''); await onRefresh(); notify('Import complete', `Imported: ${JSON.stringify(res.imported)}`, 'success'); } catch (err: any) { notify('Import failed', err?.message || 'Invalid JSON.', 'warning'); } }} className="px-4 py-2 rounded-xl bg-slate-900 text-white font-bold">Run Import</button>
        </div>
      </div>
      )}
    </div>
  );
};
