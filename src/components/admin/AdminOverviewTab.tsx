import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  DollarSign,
  Package,
  ShoppingCart,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface AdminOverviewTabProps {
  data: any;
  onJumpToTab: (tab: string) => void;
}

type RangeKey = '7d' | '30d' | '90d' | 'all';

const STATUS_COLORS: Record<string, string> = {
  Pending: '#F59E0B',
  Confirmed: '#3B82F6',
  Processing: '#6366F1',
  Packed: '#8B5CF6',
  Shipped: '#0EA5E9',
  'Out for Delivery': '#14B8A6',
  Delivered: '#0F9D58',
  Cancelled: '#EF4444',
  Refunded: '#64748B',
};

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({ data, onJumpToTab }) => {
  const [range, setRange] = useState<RangeKey>('all');
  const products = data?.products || [];
  const allOrders = data?.orders || [];
  const users = data?.users || [];

  const filteredOrders = useMemo(() => {
    if (range === 'all') return allOrders;
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    const cutoff = Date.now() - days * 86400_000;
    return allOrders.filter((o: any) => {
      const ts = new Date(o.createdAt || o.date || 0).getTime();
      return !Number.isNaN(ts) && ts >= cutoff;
    });
  }, [allOrders, range]);

  const stats = useMemo(() => {
    const activeOrders = filteredOrders.filter((o: any) => o.status !== 'Cancelled' && o.status !== 'Refunded');
    const deliveredOrders = filteredOrders.filter((o: any) => o.status === 'Delivered');
    const pendingCount = filteredOrders.filter((o: any) => o.status === 'Pending').length;
    const totalRevenue = activeOrders.reduce((s: number, o: any) => s + Number(o.total || 0), 0);
    const aov = activeOrders.length > 0 ? Math.round(totalRevenue / activeOrders.length) : 0;
    const fulfillmentRate = filteredOrders.length > 0
      ? Math.round((deliveredOrders.length / filteredOrders.length) * 100)
      : 0;

    // Estimate cost-based gross margin where product costPrice is known
    const costById = new Map<string, number>();
    for (const p of products) {
      if (p.costPrice) costById.set(p.id, Number(p.costPrice));
    }
    let estimatedCost = 0;
    let itemsWithCost = 0;
    for (const o of activeOrders) {
      for (const item of o.items || []) {
        const unitCost = costById.get(item.productId);
        if (unitCost) {
          estimatedCost += unitCost * Number(item.quantity || 1);
          itemsWithCost += 1;
        }
      }
    }
    const grossMarginPct =
      itemsWithCost > 0 && totalRevenue > 0
        ? Math.max(0, Math.round(((totalRevenue - estimatedCost) / totalRevenue) * 100))
        : null;

    const lowStockProducts = products.filter((p: any) => Number(p.stock) <= 10);
    const outOfStockCount = products.filter((p: any) => Number(p.stock) <= 0).length;
    const customersCount = users.filter((u: any) => u.role === 'Customer').length;

    return {
      totalRevenue,
      totalOrders: filteredOrders.length,
      activeOrdersCount: activeOrders.length,
      pendingCount,
      deliveredCount: deliveredOrders.length,
      aov,
      fulfillmentRate,
      grossMarginPct,
      totalProducts: products.length,
      lowStockProducts,
      outOfStockCount,
      customersCount,
    };
  }, [filteredOrders, products, users]);

  const trendChartData = useMemo(() => {
    const map = new Map<string, { label: string; sortKey: number; revenue: number; orders: number }>();
    for (const o of filteredOrders) {
      const d = new Date(o.createdAt || o.date || Date.now());
      if (Number.isNaN(d.getTime())) continue;
      const dayKey = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const prev = map.get(dayKey) || { label, sortKey: d.getTime(), revenue: 0, orders: 0 };
      if (o.status !== 'Cancelled' && o.status !== 'Refunded') {
        prev.revenue += Number(o.total || 0);
      }
      prev.orders += 1;
      map.set(dayKey, prev);
    }
    return Array.from(map.values())
      .sort((a, b) => a.sortKey - b.sortKey)
      .slice(-14);
  }, [filteredOrders]);

  const categoryChartData = useMemo(() => {
    const map: Record<string, number> = {};
    for (const o of filteredOrders) {
      if (o.status === 'Cancelled' || o.status === 'Refunded') continue;
      for (const item of o.items || []) {
        const cat = item.category || 'Store';
        map[cat] = (map[cat] || 0) + Number(item.unitPrice || 0) * Number(item.quantity || 1);
      }
    }
    return Object.entries(map)
      .map(([name, revenue]) => ({ name: name.slice(0, 14), revenue }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 7);
  }, [filteredOrders]);

  const statusChartData = useMemo(() => {
    const map: Record<string, number> = {};
    for (const o of filteredOrders) {
      const st = o.status || 'Pending';
      map[st] = (map[st] || 0) + 1;
    }
    return Object.entries(map)
      .map(([name, value]) => ({ name, value, color: STATUS_COLORS[name] || '#64748B' }))
      .sort((a, b) => b.value - a.value);
  }, [filteredOrders]);

  const cityChartData = useMemo(() => {
    const map: Record<string, number> = {};
    for (const o of filteredOrders) {
      const city = String(o.shippingAddress?.city || 'Other').trim() || 'Other';
      map[city] = (map[city] || 0) + Number(o.total || 0);
    }
    return Object.entries(map)
      .map(([city, revenue]) => ({ city: city.slice(0, 14), revenue }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);
  }, [filteredOrders]);

  const topProducts = useMemo(
    () => [...products].sort((a: any, b: any) => (b.salesCount || 0) - (a.salesCount || 0)).slice(0, 5),
    [products]
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Store Analytics & Performance
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Revenue trends, fulfillment health, city demand, and stock alerts
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg self-start">
          {([
            ['7d', '7 Days'],
            ['30d', '30 Days'],
            ['90d', '90 Days'],
            ['all', 'All Time'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                range === key
                  ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-zinc-400">
            <span>Gross Revenue</span>
            <DollarSign className="w-4 h-4 text-[#0F9D58]" />
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            Rs. {stats.totalRevenue.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 dark:text-zinc-400 mt-1 tabular-nums">
            {stats.activeOrdersCount} active orders
            {stats.grossMarginPct !== null ? ` · ~${stats.grossMarginPct}% est. margin` : ''}
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-zinc-400">
            <span>Average Order Value</span>
            <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            Rs. {stats.aov.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 dark:text-zinc-400 mt-1 tabular-nums">
            {stats.fulfillmentRate}% delivered ({stats.deliveredCount}/{stats.totalOrders})
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-zinc-400">
            <span>Pending Dispatch</span>
            <ShoppingCart className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {stats.pendingCount}
          </div>
          <button
            type="button"
            onClick={() => onJumpToTab('orders')}
            className="text-xs text-[#0F9D58] font-semibold mt-1 hover:underline"
          >
            Review order queue →
          </button>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-zinc-400">
            <span>Catalog & Customers</span>
            <Package className="w-4 h-4 text-slate-500" />
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {stats.totalProducts}
          </div>
          <div className="text-xs mt-1 tabular-nums flex items-center gap-2 text-slate-500 dark:text-zinc-400">
            <span className={stats.lowStockProducts.length > 0 ? 'text-amber-600 dark:text-amber-400 font-medium' : ''}>
              {stats.lowStockProducts.length} low stock
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Users className="w-3 h-3" /> {stats.customersCount} customers
            </span>
          </div>
        </div>
      </div>

      {/* Primary Charts Row: Revenue Trend + Order Status Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                Revenue Trend (PKR)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                Daily active order revenue excluding cancelled/refunded
              </p>
            </div>
          </div>
          <div className="h-64">
            {trendChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No orders in the selected timeframe.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendChartData}>
                  <defs>
                    <linearGradient id="adminRevGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0F9D58" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#0F9D58" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(v: any, name: any) => (name === 'revenue' ? `Rs. ${Number(v).toLocaleString()}` : v)} />
                  <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#0F9D58" strokeWidth={2} fill="url(#adminRevGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5 flex flex-col">
          <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white mb-1">
            Order Status Pipeline
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400 mb-3">Distribution across stages</p>
          <div className="h-44">
            {statusChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">No orders yet</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusChartData} dataKey="value" nameKey="name" innerRadius={46} outerRadius={72} paddingAngle={2}>
                    {statusChartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 mt-3 text-[11px]">
            {statusChartData.slice(0, 6).map((s) => (
              <div key={s.name} className="flex items-center justify-between gap-2 text-slate-600 dark:text-zinc-300">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: s.color }} />
                  <span className="truncate">{s.name}</span>
                </span>
                <span className="font-mono tabular-nums font-semibold">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Secondary Charts Row: Category Revenue + Top Cities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5">
          <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white mb-4">
            Sales by Category (PKR)
          </h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v: any) => `Rs. ${Number(v).toLocaleString()}`} />
                <Bar dataKey="revenue" fill="#0F9D58" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5">
          <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white mb-4">
            Top Pakistani Cities by Revenue
          </h3>
          <div className="h-56">
            {cityChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                City demand appears as orders arrive.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cityChartData} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="city" width={92} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(v: any) => `Rs. ${Number(v).toLocaleString()}`} />
                  <Bar dataKey="revenue" fill="#0A174E" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Operational Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">Recent Orders</h3>
            <button
              type="button"
              onClick={() => onJumpToTab('orders')}
              className="text-xs font-semibold text-[#0F9D58] hover:underline"
            >
              Manage All
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-400 border-b border-slate-100 dark:border-zinc-800">
                  <th className="pb-2 font-medium">Order</th>
                  <th className="pb-2 font-medium">Customer</th>
                  <th className="pb-2 font-medium">City</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {filteredOrders.slice(0, 6).map((ord: any) => (
                  <tr key={ord.id}>
                    <td className="py-2.5 font-mono font-semibold">{ord.orderNumber}</td>
                    <td className="py-2.5">{ord.shippingAddress?.fullName}</td>
                    <td className="py-2.5 text-slate-500">{ord.shippingAddress?.city}</td>
                    <td className="py-2.5">
                      <span
                        className="font-medium"
                        style={{ color: STATUS_COLORS[ord.status] || '#64748B' }}
                      >
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                      Rs. {Number(ord.total).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5">
            <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white mb-3">
              Top Selling Products
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-zinc-800">
              {topProducts.map((p: any) => (
                <div key={p.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <img src={p.image} alt={p.name} className="w-9 h-9 rounded-lg object-cover bg-slate-100 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{p.name}</div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {p.salesCount || 0} sold · Stock: {p.stock}
                    </div>
                  </div>
                  <div className="text-xs font-mono font-semibold text-[#0F9D58] tabular-nums">
                    Rs. {Number(p.price || 0).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <span>Low Stock Alerts</span>
              </h3>
              <button
                type="button"
                onClick={() => onJumpToTab('inventory')}
                className="text-xs font-semibold text-[#0F9D58] hover:underline"
              >
                Adjust
              </button>
            </div>
            {stats.lowStockProducts.length === 0 ? (
              <p className="text-xs text-slate-500">All SKUs are well stocked (above 10 units).</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                {stats.lowStockProducts.slice(0, 4).map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between py-2 text-xs">
                    <span className="font-medium text-slate-800 dark:text-zinc-200 truncate pr-2">
                      {p.name}
                    </span>
                    <span className="font-mono font-semibold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                      {p.stock} left
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
