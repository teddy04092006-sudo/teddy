import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  DollarSign,
  PackageCheck,
  Percent,
  Plus,
  Receipt,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ActiveTab, ChannelType, InventoryItem, Order, ProductBundle } from '../types/oms';
import { calculateOrderProfit } from '../utils/bom';
import { CHANNEL_META, formatVND } from '../utils/formatters';

interface DashboardViewProps {
  inventory: InventoryItem[];
  bundles: ProductBundle[];
  orders: Order[];
  staffMode: boolean;
  onAdjustStock: (itemId: string, delta: number) => void;
  onNavigate: (tab: ActiveTab) => void;
  onOpenScanner: () => void;
}

const CHANNELS: ChannelType[] = ['Shopee', 'TikTok', 'Lazada', 'COD_Outside'];

export function DashboardView({
  inventory,
  bundles,
  orders,
  staffMode,
  onAdjustStock,
  onNavigate,
  onOpenScanner,
}: DashboardViewProps) {
  const analytics = useMemo(() => {
    let totalRevenue = 0;
    let totalFeesAndShipping = 0;
    let totalNetProfit = 0;
    let returnedCount = 0;
    let pendingPackCount = 0;

    const channelMap = new Map<
      ChannelType,
      {
        channel: ChannelType;
        name: string;
        orders: number;
        revenue: number;
        netProfit: number;
        fees: number;
      }
    >();

    for (const ch of CHANNELS) {
      channelMap.set(ch, {
        channel: ch,
        name: CHANNEL_META[ch].shortLabel,
        orders: 0,
        revenue: 0,
        netProfit: 0,
        fees: 0,
      });
    }

    const lossOrders: Array<{ order: Order; netProfit: number }> = [];

    for (const order of orders) {
      if (order.status === 'pending_pack') pendingPackCount += 1;
      if (order.status === 'returned') returnedCount += 1;

      const breakdown = calculateOrderProfit(order, bundles, inventory);
      totalRevenue += breakdown.revenue;
      totalFeesAndShipping += breakdown.fees;
      totalNetProfit += breakdown.netProfit;

      if (breakdown.isLoss) {
        lossOrders.push({ order, netProfit: breakdown.netProfit });
      }

      const bucket = channelMap.get(order.channel);
      if (bucket) {
        bucket.orders += 1;
        bucket.revenue += breakdown.revenue;
        bucket.netProfit += breakdown.netProfit;
        bucket.fees += breakdown.fees;
      }
    }

    const profitMargin =
      totalRevenue > 0 ? (totalNetProfit / totalRevenue) * 100 : 0;

    return {
      totalRevenue,
      totalFeesAndShipping,
      totalNetProfit,
      profitMargin,
      returnedCount,
      pendingPackCount,
      channelData: Array.from(channelMap.values()),
      lossOrders,
    };
  }, [orders, bundles, inventory]);

  const lowStockItems = useMemo(
    () =>
      inventory
        .filter((item) => item.stock < 15)
        .sort((a, b) => a.stock - b.stock),
    [inventory]
  );

  // If staffMode is active, strictly hide all revenue/cost/profit metrics
  if (staffMode) {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Bảng điều phối Kho & Đóng gói (Chế độ Nhân viên)
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Hiện có <strong className="text-amber-600">{analytics.pendingPackCount} đơn</strong> đang chờ đóng gói và{' '}
              <strong className="text-rose-600">{lowStockItems.length} vật tư</strong> tồn kho thấp.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenScanner}
              className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
            >
              Mở Trạm Quét Mã
            </button>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
            >
              Xem Danh sách Đơn hàng
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Dashboard Tài chính & Phân tích Lợi nhuận
          </h2>
          <p className="text-sm text-slate-500">
            Tổng hợp hiệu quả kinh doanh thực tế trên {orders.length} đơn hàng đa kênh (đã trừ giá vốn BOM, phí sàn, ship & lỗ hoàn đơn).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <span>Đơn chờ đóng: {analytics.pendingPackCount}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Tổng Doanh Thu
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-extrabold text-slate-900">
            {formatVND(analytics.totalRevenue)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Từ {orders.length - analytics.returnedCount} đơn hợp lệ ({analytics.returnedCount} đơn hoàn)
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Tổng Phí Sàn & Vận Chuyển
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-extrabold text-amber-700">
            {formatVND(analytics.totalFeesAndShipping)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Bao gồm phí sàn, ship ngoài & cước hoàn đơn
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Lợi Nhuận Ròng Thực Tế
            </span>
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                analytics.totalNetProfit >= 0
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'bg-rose-50 text-rose-600'
              }`}
            >
              {analytics.totalNetProfit >= 0 ? (
                <TrendingUp className="w-5 h-5" />
              ) : (
                <TrendingDown className="w-5 h-5" />
              )}
            </div>
          </div>
          <div
            className={`mt-3 text-2xl font-extrabold ${
              analytics.totalNetProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatVND(analytics.totalNetProfit)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Sau khi trừ giá vốn BOM + mọi chi phí
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Tỷ Suất Lợi Nhuận
            </span>
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Percent className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-extrabold text-slate-900">
            {analytics.profitMargin.toFixed(1)}%
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {analytics.lossOrders.length > 0 ? (
              <span className="text-rose-600 font-semibold">
                Có {analytics.lossOrders.length} đơn đang bị âm lãi
              </span>
            ) : (
              'Tất cả đơn đều có biên lợi nhuận dương'
            )}
          </div>
        </div>
      </div>

      {/* Main Chart + Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recharts Column Chart */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                So sánh Doanh thu & Lãi ròng theo Kênh bán
              </h3>
              <p className="text-xs text-slate-500">
                Đơn vị: VNĐ · Cập nhật tự động theo dữ liệu đối soát & hoàn đơn
              </p>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.channelData}
                margin={{ top: 10, right: 16, left: 10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: '#475569', fontWeight: 600 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    formatVND(value),
                    name,
                  ]}
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#e2e8f0',
                    fontSize: '12px',
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar
                  dataKey="revenue"
                  name="Doanh thu"
                  fill="#4f46e5"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={44}
                />
                <Bar
                  dataKey="netProfit"
                  name="Lãi ròng"
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Channel Breakdown Table */}
          <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {analytics.channelData.map((ch) => {
              const margin = ch.revenue > 0 ? (ch.netProfit / ch.revenue) * 100 : 0;
              return (
                <div
                  key={ch.channel}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200/70"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">{ch.name}</span>
                    <span className="text-[11px] font-medium text-slate-500">
                      {ch.orders} đơn
                    </span>
                  </div>
                  <div className="mt-1.5 text-sm font-bold text-slate-900">
                    {formatVND(ch.revenue)}
                  </div>
                  <div
                    className={`text-xs font-semibold mt-0.5 ${
                      ch.netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    Lãi: {formatVND(ch.netProfit)} ({margin.toFixed(1)}%)
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Low Stock Alert Widget */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Cảnh báo Tồn kho thấp
                </h3>
                <p className="text-xs text-slate-500">Vật tư dưới 15 cái</p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700">
              {lowStockItems.length} mã
            </span>
          </div>

          {lowStockItems.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-slate-500">
              <PackageCheck className="w-10 h-10 text-emerald-500 mb-2" />
              <p className="text-sm font-semibold text-slate-700">
                Kho vật tư đang ổn định!
              </p>
              <p className="text-xs mt-1">
                Không có vật tư nào dưới ngưỡng 15 cái.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 flex-1">
              {lowStockItems.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-rose-50/80 border border-rose-200 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-800">
                        {item.sku}
                      </span>
                      <span className="text-xs font-bold text-rose-700">
                        Còn {item.stock} {item.unit}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 truncate mt-1">
                      {item.name}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAdjustStock(item.id, 10)}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 shadow-xs"
                    title="Nhập nhanh +10 vào kho"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    10
                  </button>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="mt-4 w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <span>Quản lý Kho & Tồn Combo BOM</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Loss Orders Summary if any */}
      {analytics.lossOrders.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 text-rose-800 font-bold text-sm">
              <TrendingDown className="w-4 h-4" />
              <span>Cảnh báo {analytics.lossOrders.length} đơn hàng đang bị lỗ (Lãi ròng &lt; 0)</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="text-xs font-semibold text-rose-700 hover:underline"
            >
              Xem chi tiết ở tab Đơn hàng →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {analytics.lossOrders.slice(0, 6).map(({ order, netProfit }) => (
              <div
                key={order.id}
                className="bg-white/90 border border-rose-200 rounded-xl px-3 py-2 flex items-center justify-between text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 truncate">
                    {order.orderCode} · {CHANNEL_META[order.channel].shortLabel}
                  </div>
                  <div className="text-slate-500 truncate">
                    {order.status === 'returned' ? 'Đơn hoàn hàng' : order.note || 'Phí sàn/ship vượt biên lãi'}
                  </div>
                </div>
                <span className="font-extrabold text-rose-600 shrink-0 ml-2">
                  {formatVND(netProfit)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
