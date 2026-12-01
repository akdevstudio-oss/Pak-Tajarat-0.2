import React, { useMemo } from 'react';
import {
  AlertTriangle,
  DollarSign,
  Package,
  ShoppingCart,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface AdminOverviewTabProps {
  data: any;
  onJumpToTab: (tab: string) => void;
}

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({ data, onJumpToTab }) => {
  const products = data?.products || [];
  const orders = data?.orders || [];
  const users = data?.users || [];

  const stats = useMemo(() => {
    const activeOrders = orders.filter((o: any) => o.status !== 'Cancelled' && o.status !== 'Refunded');
    const totalRevenue = activeOrders.reduce((s: number, o: any) => s + Number(o.total || 0), 0);
    const pendingCount = orders.filter((o: any) => o.status === 'Pending').length;
    const lowStockProducts = products.filter((p: any) => Number(p.stock) <= 10);
    const customersCount = users.filter((u: any) => u.role === 'Customer').length;

    return {
      totalRevenue,
      totalOrders: orders.length,
      pendingCount,
      totalProducts: products.length,
      lowStockProducts,
      customersCount,
    };
  }, [orders, products, users]);

  const categoryChartData = useMemo(() => {
    const map: Record<string, number> = {};
    for (const o of orders) {
      for (const item of o.items || []) {
        const cat = item.category || 'Store';
        map[cat] = (map[cat] || 0) + Number(item.unitPrice || 0) * Number(item.quantity || 1);
      }
    }
    return Object.entries(map)
      .map(([name, revenue]) => ({ name: name.slice(0, 14), revenue }))
      .slice(0, 7);
  }, [orders]);

  const topProducts = useMemo(
    () => [...products].sort((a: any, b: any) => (b.salesCount || 0) - (a.salesCount || 0)).slice(0, 5),
    [products]
  );

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Gross Store Revenue</span>
            <DollarSign className="w-4 h-4 text-[#0F9D58]" />
          </div>
          <div className="font-display text-2xl font-extrabold text-slate-900 dark:text-white mt-2 tabular-nums">
            Rs. {stats.totalRevenue.toLocaleString()}
          </div>
          <div className="text-xs text-[#0F9D58] mt-1 font-medium">
            {stats.totalOrders} total orders processed
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Pending Dispatch</span>
            <ShoppingCart className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-display text-2xl font-extrabold text-slate-900 dark:text-white mt-2 tabular-nums">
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

        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Active Products</span>
            <Package className="w-4 h-4 text-blue-500" />
          </div>
          <div className="font-display text-2xl font-extrabold text-slate-900 dark:text-white mt-2 tabular-nums">
            {stats.totalProducts}
          </div>
          <div className="text-xs text-amber-600 font-medium mt-1 tabular-nums">
            {stats.lowStockProducts.length} low / out-of-stock alerts
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Registered Customers</span>
            <Users className="w-4 h-4 text-purple-500" />
          </div>
          <div className="font-display text-2xl font-extrabold text-slate-900 dark:text-white mt-2 tabular-nums">
            {stats.customersCount}
          </div>
          <div className="text-xs text-slate-400 mt-1">Single-vendor store accounts</div>
        </div>
      </div>

      {/* Revenue Chart & Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#0F9D58]" />
                <span>Sales by Category (PKR)</span>
              </h3>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: any) => `Rs. ${Number(v).toLocaleString()}`} />
                <Bar dataKey="revenue" fill="#0F9D58" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5">
          <h3 className="font-display font-bold text-slate-900 dark:text-white mb-4">
            Top Selling Products
          </h3>
          <div className="space-y-3">
            {topProducts.map((p: any) => (
              <div key={p.id} className="flex items-center gap-3">
                <img src={p.image} alt="" className="w-10 h-10 rounded-lg object-cover bg-slate-100 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{p.name}</div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {p.salesCount || 0} sold · Stock: {p.stock}
                  </div>
                </div>
                <div className="text-xs font-extrabold text-[#0F9D58] tabular-nums">
                  Rs. {p.price.toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Orders & Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-slate-900 dark:text-white">Recent Orders</h3>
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
                  <th className="pb-2">Order</th>
                  <th className="pb-2">Customer</th>
                  <th className="pb-2">City</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {orders.slice(0, 6).map((ord: any) => (
                  <tr key={ord.id}>
                    <td className="py-2.5 font-mono font-bold">{ord.orderNumber}</td>
                    <td className="py-2.5">{ord.shippingAddress?.fullName}</td>
                    <td className="py-2.5 text-slate-500">{ord.shippingAddress?.city}</td>
                    <td className="py-2.5">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-[#0F9D58] font-semibold">
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-bold tabular-nums">
                      Rs. {Number(ord.total).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span>Low Stock Alerts</span>
            </h3>
            <button
              type="button"
              onClick={() => onJumpToTab('inventory')}
              className="text-xs font-semibold text-[#0F9D58] hover:underline"
            >
              Adjust Stock
            </button>
          </div>
          {stats.lowStockProducts.length === 0 ? (
            <p className="text-xs text-slate-500">All SKUs are well stocked above threshold (10+).</p>
          ) : (
            <div className="space-y-2.5">
              {stats.lowStockProducts.slice(0, 6).map((p: any) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 text-xs"
                >
                  <span className="font-semibold text-slate-800 dark:text-zinc-200 truncate pr-2">
                    {p.name}
                  </span>
                  <span className="font-bold text-amber-700 dark:text-amber-400 tabular-nums shrink-0">
                    {p.stock} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
