import React, { useMemo, useState } from 'react';
import { Eye, Printer, X } from 'lucide-react';
import { ORDER_STATUS_LIST, Order } from '../../shared/types';
import { apiRequest } from '../../services/api';

interface AdminOrdersTabProps {
  orders: Order[];
  onRefresh: () => Promise<void>;
  notify: (title: string, msg: string, type?: 'info' | 'success' | 'warning') => void;
}

export const AdminOrdersTab: React.FC<AdminOrdersTabProps> = ({ orders, onRefresh, notify }) => {
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [nextStatus, setNextStatus] = useState<string>('Pending');
  const [trackingNumber, setTrackingNumber] = useState<string>('');
  const [courierName, setCourierName] = useState<string>('TCS / Leopards Express');
  const [adminNotes, setAdminNotes] = useState<string>('');
  const [paymentStatus, setPaymentStatus] = useState<'Pending' | 'Paid' | 'Failed' | 'Refunded'>('Pending');
  const [saving, setSaving] = useState(false);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'All') return orders;
    if (statusFilter === 'Returns & Refunds') {
      return orders.filter((o) =>
        ['Return Requested', 'Returned', 'Refunded'].includes(o.status)
      );
    }
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  const openOrderModal = (ord: Order) => {
    setSelectedOrder(ord);
    setNextStatus(ord.status);
    setTrackingNumber(ord.trackingNumber || '');
    setCourierName(ord.courierName || 'TCS / Leopards Express');
    setAdminNotes(ord.adminNotes || '');
    setPaymentStatus(ord.paymentStatus || 'Pending');
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setSaving(true);
    try {
      await apiRequest(`/api/admin/orders/${selectedOrder.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          trackingNumber,
          courierName,
          adminNotes,
          paymentStatus,
        }),
      });
      await onRefresh();
      setSelectedOrder(null);
      notify('Order updated', `Order ${selectedOrder.orderNumber} updated to ${nextStatus}.`, 'success');
    } catch (err: any) {
      notify('Error', err?.message || 'Unable to update order.', 'warning');
    } finally {
      setSaving(false);
    }
  };

  const quickTabs = [
    'All',
    'Pending',
    'Confirmed',
    'Processing',
    'Packed',
    'Shipped',
    'Delivered',
    'Cancelled',
    'Returns & Refunds',
  ];

  return (
    <div className="space-y-5">
      {/* Status Tabs */}
      <div className="flex flex-wrap gap-2">
        {quickTabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
              statusFilter === tab
                ? 'bg-[#0F9D58] text-white'
                : 'bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Orders Table */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 dark:bg-zinc-950/60 text-slate-500">
            <tr>
              <th className="p-3.5 text-left">Order #</th>
              <th className="p-3.5 text-left">Customer</th>
              <th className="p-3.5 text-left">City</th>
              <th className="p-3.5 text-left">Date</th>
              <th className="p-3.5 text-left">Status</th>
              <th className="p-3.5 text-left">Payment</th>
              <th className="p-3.5 text-right">Total</th>
              <th className="p-3.5 text-right">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
            {filteredOrders.map((ord) => (
              <tr key={ord.id}>
                <td className="p-3.5 font-mono font-bold text-slate-900 dark:text-white">
                  {ord.orderNumber}
                </td>
                <td className="p-3.5">
                  <div className="font-semibold">{ord.shippingAddress?.fullName}</div>
                  <div className="text-[11px] text-slate-400">{ord.shippingAddress?.phone}</div>
                </td>
                <td className="p-3.5 text-slate-600 dark:text-zinc-300">{ord.shippingAddress?.city}</td>
                <td className="p-3.5 text-slate-500">{ord.date}</td>
                <td className="p-3.5">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-[#0F9D58] font-semibold">
                    {ord.status}
                  </span>
                </td>
                <td className="p-3.5 text-slate-500">{ord.paymentStatus}</td>
                <td className="p-3.5 text-right font-bold tabular-nums">
                  Rs. {Number(ord.total).toLocaleString()}
                </td>
                <td className="p-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => openOrderModal(ord)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-zinc-800 hover:bg-[#0F9D58] hover:text-white font-semibold inline-flex items-center gap-1 transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Inspect</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Order Detail & Dispatch Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/65" onClick={() => setSelectedOrder(null)} />
          <div className="relative z-10 w-full max-w-2xl bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-6 max-h-[90vh] overflow-y-auto space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-4">
              <div>
                <div className="font-mono text-lg font-extrabold">{selectedOrder.orderNumber}</div>
                <div className="text-xs text-slate-500">
                  {selectedOrder.shippingAddress.fullName} · {selectedOrder.shippingAddress.phone}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Packing Slip</span>
                </button>
                <button type="button" onClick={() => setSelectedOrder(null)} className="p-1.5">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="text-xs bg-slate-50 dark:bg-zinc-950 p-4 rounded-xl space-y-1">
              <div className="font-bold text-slate-500 uppercase">Shipping Destination</div>
              <div>
                {selectedOrder.shippingAddress.addressLine}, {selectedOrder.shippingAddress.city},{' '}
                {selectedOrder.shippingAddress.province}
              </div>
              {selectedOrder.orderNotes && (
                <div className="text-amber-600 font-medium">Note: {selectedOrder.orderNotes}</div>
              )}
            </div>

            <div className="space-y-2 text-xs">
              {selectedOrder.items.map((it, i) => (
                <div key={i} className="flex justify-between py-1.5 border-b border-slate-100 dark:border-zinc-800">
                  <span>
                    {it.name} × {it.quantity} {it.variantLabel ? `(${it.variantLabel})` : ''}
                  </span>
                  <span className="font-bold tabular-nums">
                    Rs. {(it.unitPrice * it.quantity).toLocaleString()}
                  </span>
                </div>
              ))}
              <div className="flex justify-between pt-2 font-extrabold text-sm">
                <span>Total (COD)</span>
                <span className="tabular-nums">Rs. {selectedOrder.total.toLocaleString()}</span>
              </div>
            </div>

            <form onSubmit={handleUpdateOrder} className="space-y-3 pt-2 border-t border-slate-100 dark:border-zinc-800">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Fulfillment Status</label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold"
                  >
                    {ORDER_STATUS_LIST.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Payment Status</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold"
                  >
                    {['Pending', 'Paid', 'Failed', 'Refunded'].map((ps) => (
                      <option key={ps} value={ps}>
                        {ps}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Courier Service</label>
                  <input
                    type="text"
                    value={courierName}
                    onChange={(e) => setCourierName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Tracking Number</label>
                  <input
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="TCS-12345678"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Admin Dispatch Notes</label>
                <input
                  type="text"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] text-white text-xs font-bold"
              >
                {saving ? 'Updating...' : 'Save Order Update'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
