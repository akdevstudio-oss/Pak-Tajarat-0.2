import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import { devApiRequest } from '../../services/api';

interface DevProductsTabProps {
  products: any[];
  categories: any[];
  onRefresh: () => Promise<void>;
  notify: (title: string, msg: string, type?: 'info' | 'success' | 'warning') => void;
}

export const DevProductsTab: React.FC<DevProductsTabProps> = ({
  products,
  categories,
  onRefresh,
  notify,
}) => {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) => !q || `${p.name} ${p.sku || ''} ${p.category || ''}`.toLowerCase().includes(q)
    );
  }, [products, search]);

  const openNew = () => {
    setEditing({
      name: '',
      sku: '',
      category: categories[0]?.name || 'Electronics',
      price: 1999,
      originalPrice: 2499,
      costPrice: 1200,
      stock: 15,
      status: 'active',
      image: '/assets/products/hero-electronics.jpg',
      shortDescription: '',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await devApiRequest('/api/dev/products', {
        method: 'POST',
        body: JSON.stringify(editing),
      });
      setEditing(null);
      await onRefresh();
      notify('Product saved', editing.name, 'success');
    } catch (err: any) {
      notify('Save failed', err?.message || 'Could not save product.', 'warning');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStock = async (p: any, stock: number) => {
    try {
      await devApiRequest(`/api/dev/products/${p.id}/stock`, {
        method: 'PATCH',
        body: JSON.stringify({ stock: Math.max(0, stock) }),
      });
      await onRefresh();
    } catch (err: any) {
      notify('Stock error', err?.message || 'Update failed.', 'warning');
    }
  };

  const handleDelete = async (p: any) => {
    try {
      await devApiRequest(`/api/dev/products/${p.id}`, { method: 'DELETE' });
      await onRefresh();
      notify('Product removed', p.name, 'info');
    } catch (err: any) {
      notify('Delete failed', err?.message || 'Could not delete product.', 'warning');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products, SKU, category..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0E1525] border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
        <button
          type="button"
          onClick={openNew}
          className="px-4 py-2 rounded-lg bg-[#0F9D58] hover:bg-[#0c8549] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Product</span>
        </button>
      </div>

      <div className="bg-[#0E1525] border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium text-right">Price</th>
                <th className="px-4 py-3 font-medium text-right">Stock</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No products match this search.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <img
                          src={p.image || '/assets/products/hero-electronics.jpg'}
                          alt={p.name}
                          className="w-9 h-9 rounded-md object-cover bg-slate-800 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate max-w-[260px]">{p.name}</div>
                          <div className="text-[11px] font-mono text-slate-400">{p.sku || p.id}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-300">{p.category}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-white">
                      Rs. {Number(p.price || 0).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickStock(p, Number(p.stock || 0) - 1)}
                          className="w-6 h-6 rounded border border-slate-700 text-slate-300 hover:border-slate-500"
                        >
                          -
                        </button>
                        <span
                          className={`w-9 text-center font-mono tabular-nums ${
                            Number(p.stock) <= 10 ? 'text-amber-400' : 'text-slate-200'
                          }`}
                        >
                          {p.stock}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQuickStock(p, Number(p.stock || 0) + 1)}
                          className="w-6 h-6 rounded border border-slate-700 text-slate-300 hover:border-slate-500"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`font-medium capitalize ${
                          p.status === 'active' ? 'text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {p.status || 'active'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditing({ ...p })}
                          className="p-1.5 rounded-md border border-slate-700 text-slate-300 hover:border-emerald-500 hover:text-emerald-400"
                          title="Edit product"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="p-1.5 rounded-md border border-slate-700 text-slate-400 hover:border-red-500 hover:text-red-400"
                          title="Delete product"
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

      {/* Product Edit Modal */}
      <AnimatePresence>
        {editing && (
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
              onSubmit={handleSave}
              className="w-full max-w-lg bg-[#0E1525] border border-slate-700 rounded-2xl p-6 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">
                  {editing.id ? 'Edit Product' : 'New Product'}
                </h3>
                <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-slate-400 mb-1">Product Name</label>
                  <input
                    required
                    value={editing.name || ''}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Category</label>
                  <select
                    value={editing.category || ''}
                    onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Status</label>
                  <select
                    value={editing.status || 'active'}
                    onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white"
                  >
                    <option value="active">Active</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Sale Price (PKR)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editing.price ?? 0}
                    onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Stock Qty</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editing.stock ?? 0}
                    onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-slate-400 mb-1">Image URL</label>
                  <input
                    value={editing.image || ''}
                    onChange={(e) => setEditing({ ...editing, image: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#0F9D58] hover:bg-[#0c8549] text-white font-semibold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
