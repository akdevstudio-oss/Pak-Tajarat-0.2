import React, { useState } from 'react';
import { Check, Edit3, Plus, Trash2, Upload } from 'lucide-react';
import { apiRequest } from '../../services/api';

interface AdminProductsTabProps {
  data: any;
  currentUser?: any;
  onRefresh: () => Promise<void>;
  notify: (title: string, msg: string, type?: 'info' | 'success' | 'warning') => void;
}

export const AdminProductsTab: React.FC<AdminProductsTabProps> = ({ data, currentUser, onRefresh, notify }) => {
  const canViewCostPrice = currentUser?.role === 'Admin' || currentUser?.role === 'Super Admin';
  const [subTab, setSubTab] = useState<'products' | 'categories' | 'brands' | 'reviews'>('products');
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [uploading, setUploading] = useState(false);

  // Category Form State
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catSubList, setCatSubList] = useState('');
  const [editingCatId, setEditingCatId] = useState('');

  // Brand Form State
  const [brandName, setBrandName] = useState('');
  const [brandDesc, setBrandDesc] = useState('');

  const products = data?.products || [];
  const categories = data?.categories || [];
  const brands = data?.brands || [];
  const reviews = data?.reviews || [];

  const openNewProduct = () => {
    setEditingProduct({
      name: '',
      sku: '',
      barcode: '',
      shortDescription: '',
      description: '',
      image: '/assets/products/hero-electronics.jpg',
      images: ['/assets/products/hero-electronics.jpg'],
      category: categories[0]?.name || 'Electronics',
      subcategory: '',
      brand: brands[0]?.name || 'Pak-Tajarat Originals',
      price: 1999,
      originalPrice: 2499,
      ...(canViewCostPrice ? { costPrice: 1200 } : {}),
      stock: 20,
      tags: [],
      specifications: { Material: 'Standard', Warranty: '7-Day Replacement' },
      variants: [],
      isFeatured: true,
      isTrending: false,
      isBestSeller: false,
      isNewArrival: true,
      isTodayDeal: false,
      isSpecialOffer: false,
      status: 'active',
      seoTitle: '',
      seoDescription: '',
    });
  };

  const handleR2Upload = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'products');
      const res = await apiRequest<{ asset: { url: string }; storageProvider: string }>(
        '/api/admin/media/upload',
        { method: 'POST', body: formData }
      );
      setEditingProduct((prev: any) => ({
        ...prev,
        image: res.asset.url,
        images: Array.from(new Set([res.asset.url, ...(prev.images || [])])),
      }));
      notify('Image uploaded', `Stored cleanly via ${res.storageProvider}.`, 'success');
    } catch (err: any) {
      notify('Upload error', err?.message || 'Could not upload image.', 'warning');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify(editingProduct),
      });
      setEditingProduct(null);
      await onRefresh();
      notify('Product saved', 'Catalogue updated cleanly.', 'success');
    } catch (err: any) {
      notify('Save failed', err?.message || 'Check product fields.', 'warning');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    await apiRequest(`/api/admin/products/${id}`, { method: 'DELETE' });
    await onRefresh();
    notify('Deleted', 'Product removed from catalogue.', 'info');
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const subcategories = catSubList
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name, idx) => ({
        id: `sub-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        order: idx + 1,
        isVisible: true,
      }));
    await apiRequest('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({
        ...(editingCatId ? { id: editingCatId } : {}),
        name: catName,
        description: catDesc,
        subcategories,
        imageUrl: '/assets/products/hero-electronics.jpg',
        isVisible: true,
      }),
    });
    setCatName('');
    setCatDesc('');
    setCatSubList('');
    setEditingCatId('');
    await onRefresh();
    notify('Category saved', 'Navigation & categories updated.', 'success');
  };

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/brands', {
      method: 'POST',
      body: JSON.stringify({ name: brandName, description: brandDesc, isActive: true }),
    });
    setBrandName('');
    setBrandDesc('');
    await onRefresh();
    notify('Brand added', 'Brand saved.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'products', label: `Products (${products.length})` },
            { id: 'categories', label: `Categories (${categories.length})` },
            { id: 'brands', label: `Brands (${brands.length})` },
            { id: 'reviews', label: `Reviews (${reviews.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                subTab === t.id
                  ? 'bg-[#0F9D58] text-white'
                  : 'bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {subTab === 'products' && (
          <button
            type="button"
            onClick={openNewProduct}
            className="px-4 py-2 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Product</span>
          </button>
        )}
      </div>

      {/* PRODUCTS LIST OR EDITOR */}
      {subTab === 'products' && (
        <>
          {editingProduct ? (
            <form
              onSubmit={handleSaveProduct}
              className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-6 space-y-5"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
                <h3 className="font-display font-bold text-lg">
                  {editingProduct.id ? 'Edit Product' : 'Create Product'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="text-xs font-semibold text-slate-500"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.name}
                    onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">SKU</label>
                  <input
                    type="text"
                    value={editingProduct.sku}
                    onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Category *</label>
                  <select
                    value={editingProduct.category}
                    onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  >
                    {categories.map((c: any) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Subcategory</label>
                  <input
                    type="text"
                    value={editingProduct.subcategory || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, subcategory: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Brand</label>
                  <input
                    type="text"
                    value={editingProduct.brand || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, brand: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Status</label>
                  <select
                    value={editingProduct.status || 'active'}
                    onChange={(e) => setEditingProduct({ ...editingProduct, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="draft">Draft</option>
                    <option value="scheduled">Scheduled</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Sale Price (PKR) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editingProduct.price}
                    onChange={(e) => setEditingProduct({ ...editingProduct, price: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Regular Price (PKR)</label>
                  <input
                    type="number"
                    min={0}
                    value={editingProduct.originalPrice || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, originalPrice: Number(e.target.value) || undefined })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm tabular-nums"
                  />
                </div>
                {canViewCostPrice && (
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Cost Price (Admin Only)</label>
                  <input
                    type="number"
                    min={0}
                    value={editingProduct.costPrice || 0}
                    onChange={(e) => setEditingProduct({ ...editingProduct, costPrice: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm tabular-nums"
                  />
                </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Stock Quantity *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editingProduct.stock}
                    onChange={(e) => setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm tabular-nums"
                  />
                </div>
              </div>

              {/* Image Upload to Cloudflare R2 */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold">Product Media (Cloudflare R2 Upload)</div>
                  <label className="px-3.5 py-2 rounded-xl bg-[#0F9D58] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? 'Uploading...' : 'Upload Image to R2'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleR2Upload(file);
                      }}
                    />
                  </label>
                </div>
                <div className="flex items-center gap-3">
                  <img src={editingProduct.image} alt="" className="w-16 h-16 rounded-xl object-cover bg-white border" />
                  <input
                    type="text"
                    value={editingProduct.image}
                    onChange={(e) => setEditingProduct({ ...editingProduct, image: e.target.value })}
                    placeholder="Image URL"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Short Description</label>
                <input
                  type="text"
                  value={editingProduct.shortDescription || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, shortDescription: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Full Description *</label>
                <textarea
                  rows={3}
                  required
                  value={editingProduct.description}
                  onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                />
              </div>

              {/* Merchandising Flags */}
              <div className="flex flex-wrap gap-4 text-xs font-medium">
                {[
                  ['isFeatured', 'Featured'],
                  ['isTrending', 'Trending'],
                  ['isBestSeller', 'Best Seller'],
                  ['isNewArrival', 'New Arrival'],
                  ['isTodayDeal', "Today's Deal"],
                  ['isSpecialOffer', 'Special Offer'],
                ].map(([key, label]) => (
                  <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingProduct[key])}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, [key]: e.target.checked })
                      }
                      className="accent-[#0F9D58]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  value={editingProduct.seoTitle || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, seoTitle: e.target.value })}
                  placeholder="SEO Meta Title (optional)"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-xs"
                />
                <input
                  type="text"
                  value={editingProduct.seoDescription || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, seoDescription: e.target.value })}
                  placeholder="SEO Meta Description (optional)"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-xs"
                />
              </div>

              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] text-white font-display font-bold text-sm"
              >
                Save Product
              </button>
            </form>
          ) : (
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-zinc-950/60 text-slate-500">
                  <tr>
                    <th className="p-3.5 text-left">Product</th>
                    <th className="p-3.5 text-left">Category</th>
                    <th className="p-3.5 text-right">Sale Price</th>
                    {canViewCostPrice && <th className="p-3.5 text-right">Cost</th>}
                    <th className="p-3.5 text-right">Stock</th>
                    <th className="p-3.5 text-center">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {products.map((p: any) => (
                    <tr key={p.id}>
                      <td className="p-3.5">
                        <div className="flex items-center gap-3">
                          <img src={p.image} alt="" className="w-10 h-10 rounded-lg object-cover bg-slate-100 shrink-0" />
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">{p.name}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{p.sku}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 text-slate-600 dark:text-zinc-300">
                        {p.category} {p.subcategory ? `/ ${p.subcategory}` : ''}
                      </td>
                      <td className="p-3.5 text-right font-bold tabular-nums">
                        Rs. {Number(p.price).toLocaleString()}
                      </td>
                      {canViewCostPrice && (
                      <td className="p-3.5 text-right text-slate-500 tabular-nums">
                        Rs. {Number(p.costPrice || 0).toLocaleString()}
                      </td>
                      )}
                      <td className="p-3.5 text-right font-bold tabular-nums">{p.stock}</td>
                      <td className="p-3.5 text-center">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-[#0F9D58] font-semibold">
                          {p.status}
                        </span>
                      </td>
                      <td className="p-3.5 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => setEditingProduct(p)}
                          className="p-1.5 text-slate-500 hover:text-[#0F9D58]"
                        >
                          <Edit3 className="w-4 h-4 inline" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* CATEGORIES + SUBCATEGORIES */}
      {subTab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveCategory}
            className="lg:col-span-5 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-3 h-fit"
          >
            <h3 className="font-display font-bold text-base">
              {editingCatId ? 'Edit Category' : 'Add / Update Category'}
            </h3>
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category Name *"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
            />
            <input
              type="text"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Short description"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
            />
            <input
              type="text"
              value={catSubList}
              onChange={(e) => setCatSubList(e.target.value)}
              placeholder="Subcategories (comma separated)"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
            />
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F9D58] text-white text-xs font-bold">
              Save Category
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {categories.map((cat: any) => (
              <div
                key={cat.id}
                className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="font-display font-bold text-sm text-slate-900 dark:text-white">{cat.name}</div>
                  <div className="text-xs text-slate-500">
                    Subcategories: {(cat.subcategories || []).map((s: any) => s.name).join(', ') || 'None'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(cat.id);
                      setCatName(cat.name);
                      setCatDesc(cat.description || '');
                      setCatSubList((cat.subcategories || []).map((s: any) => s.name).join(', '));
                    }}
                    className="p-1.5 text-slate-500 hover:text-[#0F9D58]"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/api/admin/categories/${cat.id}`, { method: 'DELETE' });
                      await onRefresh();
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* BRANDS */}
      {subTab === 'brands' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveBrand}
            className="md:col-span-5 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 space-y-3 h-fit"
          >
            <h3 className="font-display font-bold text-base">Add Brand</h3>
            <input
              type="text"
              required
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Brand Name"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
            />
            <input
              type="text"
              value={brandDesc}
              onChange={(e) => setBrandDesc(e.target.value)}
              placeholder="Description"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
            />
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F9D58] text-white text-xs font-bold">
              Add Brand
            </button>
          </form>

          <div className="md:col-span-7 space-y-2.5">
            {brands.map((b: any) => (
              <div
                key={b.id}
                className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-4 flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-sm">{b.name}</div>
                  <div className="text-xs text-slate-500">{b.description}</div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/admin/brands/${b.id}`, { method: 'DELETE' });
                    await onRefresh();
                  }}
                  className="text-slate-400 hover:text-rose-500 p-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* REVIEWS MODERATION */}
      {subTab === 'reviews' && (
        <div className="space-y-3">
          {reviews.map((rev: any) => (
            <div
              key={rev.id}
              className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="text-xs font-bold">
                  {rev.userName} · {rev.rating}/5 ★ · <span className="text-slate-400">{rev.date}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-zinc-300 mt-1">{rev.comment}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/admin/reviews/${rev.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ isApproved: !rev.isApproved }),
                    });
                    await onRefresh();
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                    rev.isApproved
                      ? 'bg-emerald-50 text-[#0F9D58]'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{rev.isApproved ? 'Approved' : 'Hidden'}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/admin/reviews/${rev.id}`, { method: 'DELETE' });
                    await onRefresh();
                  }}
                  className="p-1.5 text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
