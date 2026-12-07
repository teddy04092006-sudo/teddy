import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertOctagon,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  Plus,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  CreateOrderInput,
  ReconciliationInputRow,
  ReconciliationSummary,
} from '../hooks/useOmsStore';
import {
  CarrierType,
  ChannelType,
  InventoryItem,
  Order,
  OrderStatus,
  ProductBundle,
} from '../types/oms';
import {
  calculateBundleAvailability,
  calculateOrderProfit,
  lookupCustomerReputation,
} from '../utils/bom';
import {
  CHANNEL_META,
  ORDER_STATUS_META,
  formatDateTime,
  formatVND,
} from '../utils/formatters';

interface OrdersViewProps {
  orders: Order[];
  bundles: ProductBundle[];
  inventory: InventoryItem[];
  staffMode: boolean;
  onCreateOrder: (input: CreateOrderInput) => Order;
  onUpdateStatus: (orderId: string, status: OrderStatus) => void;
  onPackOrder: (orderId: string) => { ok: boolean; message: string };
  onReconcileRows: (rows: ReconciliationInputRow[]) => ReconciliationSummary;
  onOpenScanner: (mode?: 'pack' | 'return') => void;
  onOpenPickList: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function OrdersView({
  orders,
  bundles,
  inventory,
  staffMode,
  onCreateOrder,
  onUpdateStatus,
  onPackOrder,
  onReconcileRows,
  onOpenScanner,
  onOpenPickList,
  onNotify,
}: OrdersViewProps) {
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState<ChannelType | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [onlyLoss, setOnlyLoss] = useState(false);

  // Create order modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [channel, setChannel] = useState<ChannelType>('COD_Outside');
  const [carrier, setCarrier] = useState<CarrierType>('Xanh SM Express');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [selectedBundleId, setSelectedBundleId] = useState(bundles[0]?.id ?? '');
  const [quantity, setQuantity] = useState(1);
  const [shippingFee, setShippingFee] = useState('25000');
  const [note, setNote] = useState('');
  const [depositRequired, setDepositRequired] = useState(false);

  // Reconciliation modal summary
  const [reconcileSummary, setReconcileSummary] =
    useState<ReconciliationSummary | null>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const bundleMap = useMemo(
    () => new Map(bundles.map((b) => [b.id, b])),
    [bundles]
  );

  const phoneReputation = useMemo(
    () => lookupCustomerReputation(customerPhone, orders),
    [customerPhone, orders]
  );

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (channelFilter !== 'ALL' && order.channel !== channelFilter) return false;
      if (statusFilter !== 'ALL' && order.status !== statusFilter) return false;
      if (!staffMode && onlyLoss) {
        const profit = calculateOrderProfit(order, bundles, inventory);
        if (!profit.isLoss) return false;
      }
      if (!q) return true;
      return (
        order.orderCode.toLowerCase().includes(q) ||
        order.trackingCode.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.customerPhone.toLowerCase().includes(q)
      );
    });
  }, [orders, channelFilter, statusFilter, onlyLoss, staffMode, search, bundles, inventory]);

  const selectedBundle = bundleMap.get(selectedBundleId) ?? bundles[0];
  const selectedBundleAvailability = selectedBundle
    ? calculateBundleAvailability(selectedBundle, inventory)
    : null;

  const handleChannelChange = (nextChannel: ChannelType) => {
    setChannel(nextChannel);
    if (nextChannel === 'Shopee') {
      setCarrier('SPX');
      setShippingFee('0');
    } else if (nextChannel === 'TikTok') {
      setCarrier('J&T');
      setShippingFee('0');
    } else if (nextChannel === 'Lazada') {
      setCarrier('LEX');
      setShippingFee('0');
    } else {
      setCarrier('Xanh SM Express');
      setShippingFee('25000');
    }
  };

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBundle) {
      onNotify('error', 'Vui lòng chọn sản phẩm / combo.');
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      onNotify('error', 'Vui lòng nhập tên và số điện thoại khách hàng.');
      return;
    }

    const total = selectedBundle.listingPrice * quantity;
    const estPlatformFee = Math.round(total * CHANNEL_META[channel].feeRate);

    const created = onCreateOrder({
      channel,
      carrier,
      customerName,
      customerPhone,
      customerAddress: customerAddress.trim() || 'Giao nội thành',
      items: [
        {
          bundleId: selectedBundle.id,
          quantity,
          unitPrice: selectedBundle.listingPrice,
        },
      ],
      platformFee: estPlatformFee,
      shippingFee: Math.max(0, Number(shippingFee) || 0),
      note,
      depositRequired,
    });

    onNotify(
      'success',
      `Đã tạo đơn ${created.orderCode} (${created.trackingCode}) ở trạng thái Chờ đóng gói.`
    );
    setShowCreateModal(false);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setNote('');
    setDepositRequired(false);
    setQuantity(1);
  };

  const handleDownloadSampleCsv = () => {
    // Pick up to 7 orders across channels, making 2 orders have high fees so they turn red (loss)
    const sampleOrders = orders
      .filter((o) => o.status !== 'returned')
      .slice(0, 7);

    const headers = ['MaDonHang', 'MaVanDon', 'San', 'DoanhThu', 'PhiSanThucTe', 'PhiShipThucTe'];
    const rows = sampleOrders.map((ord, idx) => {
      const highFeeScenario = idx === 1 || idx === 4;
      const actualPlatformFee = highFeeScenario
        ? Math.round(ord.totalAmount * 0.42)
        : Math.round(ord.totalAmount * (CHANNEL_META[ord.channel].feeRate + 0.02));
      const actualShipFee = highFeeScenario ? 38000 : ord.shippingFee;
      return [
        ord.orderCode,
        ord.trackingCode,
        ord.channel,
        ord.totalAmount,
        actualPlatformFee,
        actualShipFee,
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `helmethub-doi-soat-mau-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('info', 'Đã tải file CSV đối soát mẫu (có kèm 2 đơn phí cao để test tô đỏ đơn lỗ).');
  };

  const handleImportReconcileFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        onNotify('error', 'File Excel/CSV không có sheet dữ liệu nào.');
        return;
      }
      const sheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: '',
      });

      const parsedRows: ReconciliationInputRow[] = rawRows
        .map((row) => {
          const normalizedEntries: Array<[string, unknown]> = Object.entries(row).map(
            ([k, v]) => [k.trim().toLowerCase(), v]
          );
          const map = new Map<string, unknown>(normalizedEntries);

          const code = String(
            map.get('madonhang') ??
              map.get('ordercode') ??
              map.get('ma don hang') ??
              map.get('mã đơn hàng') ??
              map.get('mavandon') ??
              map.get('trackingcode') ??
              map.get('ma van don') ??
              map.get('mã vận đơn') ??
              ''
          ).trim();

          const platformFee =
            Number(
              map.get('phisanthucte') ??
                map.get('phisan') ??
                map.get('platformfee') ??
                map.get('phi san') ??
                map.get('phí sàn') ??
                0
            ) || 0;

          const shippingFee =
            Number(
              map.get('phishipthucte') ??
                map.get('phiship') ??
                map.get('shippingfee') ??
                map.get('phi ship') ??
                map.get('phí vận chuyển') ??
                0
            ) || 0;

          const totalAmount =
            Number(
              map.get('doanhthu') ??
                map.get('totalamount') ??
                map.get('doanh thu') ??
                0
            ) || undefined;

          return { code, platformFee, shippingFee, totalAmount };
        })
        .filter((r) => r.code.length > 0);

      if (parsedRows.length === 0) {
        onNotify(
          'error',
          'Không đọc được cột Mã đơn / Mã vận đơn từ file. Hãy thử tải file CSV mẫu để xem định dạng.'
        );
        return;
      }

      const summary = onReconcileRows(parsedRows);
      setReconcileSummary(summary);
      onNotify(
        summary.lossOrderCodes.length > 0 ? 'info' : 'success',
        `Đã đối soát ${summary.matchedCount} đơn hàng (${summary.lossOrderCodes.length} đơn bị lỗ).`
      );
    } catch {
      onNotify('error', 'Lỗi đọc file Excel/CSV. Vui lòng kiểm tra lại file.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Đơn hàng Đa kênh, Quét mã & Đối soát
          </h2>
          <p className="text-sm text-slate-500">
            Quản lý {orders.length} đơn Shopee, TikTok, Lazada & COD ngoài — tự động kiểm tra lịch sử bom hàng & gom phiếu nhặt hàng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenPickList}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold hover:bg-amber-100"
          >
            <ClipboardList className="w-4 h-4" />
            <span>Tổng hợp Phiếu Nhặt Hàng</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenScanner('pack')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
          >
            <QrCode className="w-4 h-4" />
            <span>Quét mã Đóng gói / Hoàn</span>
          </button>

          {!staffMode && (
            <>
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="w-4 h-4 text-slate-500" />
                <span>Tải file CSV mẫu để test</span>
              </button>

              <button
                type="button"
                onClick={() => csvInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 shadow-sm"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Import Excel/CSV Đối soát Sàn</span>
              </button>
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleImportReconcileFile}
                className="hidden"
              />
            </>
          )}

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo đơn mới</span>
          </button>
        </div>
      </div>

      {/* Reconciliation Summary Banner */}
      {!staffMode && reconcileSummary && (
        <div className="bg-white rounded-2xl border-2 border-emerald-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                Kết quả Đối soát Sàn: Khớp {reconcileSummary.matchedCount} đơn · Tổng phí cập nhật{' '}
                {formatVND(reconcileSummary.totalFeeUpdated)}
              </span>
            </div>
            {reconcileSummary.lossOrderCodes.length > 0 && (
              <div className="text-xs font-semibold text-rose-700">
                Phát hiện {reconcileSummary.lossOrderCodes.length} đơn bị lỗ (đã tô đỏ trong bảng):{' '}
                {reconcileSummary.lossOrderCodes.join(', ')}
              </div>
            )}
            {reconcileSummary.unmatchedCodes.length > 0 && (
              <div className="text-xs text-slate-500">
                Không khớp {reconcileSummary.unmatchedCodes.length} mã:{' '}
                {reconcileSummary.unmatchedCodes.slice(0, 5).join(', ')}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setReconcileSummary(null)}
            className="self-start sm:self-center text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            Đóng thông báo
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã đơn, mã vận đơn, tên khách hoặc SĐT..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value as ChannelType | 'ALL')}
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700"
        >
          <option value="ALL">Tất cả kênh</option>
          <option value="Shopee">Shopee</option>
          <option value="TikTok">TikTok Shop</option>
          <option value="Lazada">Lazada</option>
          <option value="COD_Outside">COD Ngoài</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as OrderStatus | 'ALL')}
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="pending_pack">Chờ đóng gói</option>
          <option value="packed">Đã đóng gói</option>
          <option value="shipping">Đang giao</option>
          <option value="completed">Hoàn thành</option>
          <option value="returned">Hoàn hàng</option>
        </select>

        {!staffMode && (
          <button
            type="button"
            onClick={() => setOnlyLoss((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              onlyLoss
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Chỉ hiện đơn bị lỗ
          </button>
        )}
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Mã Đơn / Vận Đơn</th>
                <th className="py-3.5 px-4">Kênh & ĐVVC</th>
                <th className="py-3.5 px-4">Khách hàng (Check uy tín)</th>
                <th className="py-3.5 px-4">Sản phẩm / Combo</th>
                {!staffMode && <th className="py-3.5 px-4 text-right">Thu / Phí</th>}
                {!staffMode && <th className="py-3.5 px-4 text-right">Lãi ròng</th>}
                <th className="py-3.5 px-4">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {filteredOrders.map((order) => {
                const profit = calculateOrderProfit(order, bundles, inventory);
                const rep = lookupCustomerReputation(order.customerPhone, orders);
                const showLossRow = !staffMode && profit.isLoss;

                return (
                  <tr
                    key={order.id}
                    className={
                      showLossRow
                        ? 'bg-rose-50/80 hover:bg-rose-50 transition-colors'
                        : 'hover:bg-slate-50/70 transition-colors'
                    }
                  >
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-mono font-bold text-slate-900">
                        {order.trackingCode}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        Đơn: {order.orderCode}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {formatDateTime(order.createdAt)}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold border ${CHANNEL_META[order.channel].badgeClass}`}
                      >
                        {CHANNEL_META[order.channel].shortLabel}
                      </span>
                      <div className="text-xs text-slate-600 font-medium mt-1">
                        {order.carrier}
                      </div>
                      {order.reconciled && !staffMode && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold border border-emerald-200">
                          Đã đối soát
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <div className="font-bold text-slate-900">
                        {order.customerName}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className="font-mono text-xs text-slate-600">
                          {order.customerPhone}
                        </span>
                        {rep.riskLevel === 'danger' && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                            <ShieldAlert className="w-3 h-3" />
                            Bom/Hoàn ({rep.returnedCount})
                          </span>
                        )}
                        {rep.riskLevel === 'trusted' && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                            <ShieldCheck className="w-3 h-3" />
                            Uy tín ({rep.completedCount})
                          </span>
                        )}
                      </div>
                      {order.note && (
                        <div className="text-[11px] text-slate-500 mt-1 max-w-xs truncate">
                          {order.note}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <div className="space-y-1">
                        {order.items.map((it, idx) => {
                          const b = bundleMap.get(it.bundleId);
                          return (
                            <div key={idx} className="text-xs text-slate-800">
                              <strong className="text-indigo-700">
                                {it.quantity}×
                              </strong>{' '}
                              {b?.name ?? it.bundleId}
                            </div>
                          );
                        })}
                      </div>
                    </td>

                    {!staffMode && (
                      <td className="py-3.5 px-4 align-top text-right">
                        <div className="font-bold text-slate-900">
                          {formatVND(order.totalAmount)}
                        </div>
                        <div className="text-[11px] text-amber-700">
                          Phí: {formatVND(order.platformFee + order.shippingFee)}
                        </div>
                        {order.status === 'returned' && (
                          <div className="text-[11px] text-rose-600 font-semibold">
                            Hoàn: -{formatVND(order.returnCost)}
                          </div>
                        )}
                      </td>
                    )}

                    {!staffMode && (
                      <td className="py-3.5 px-4 align-top text-right">
                        <div
                          className={`font-extrabold ${
                            profit.isLoss ? 'text-rose-600' : 'text-emerald-700'
                          }`}
                        >
                          {formatVND(profit.netProfit)}
                        </div>
                        {profit.isLoss && (
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">
                            ĐƠN LỖ
                          </span>
                        )}
                      </td>
                    )}

                    <td className="py-3.5 px-4 align-top">
                      <div className="flex flex-col gap-1.5 items-start">
                        <select
                          value={order.status}
                          onChange={(e) => {
                            const nextStatus = e.target.value as OrderStatus;
                            if (
                              order.status === 'pending_pack' &&
                              nextStatus === 'packed'
                            ) {
                              const res = onPackOrder(order.id);
                              onNotify(res.ok ? 'success' : 'error', res.message);
                              return;
                            }
                            onUpdateStatus(order.id, nextStatus);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer ${ORDER_STATUS_META[order.status].badgeClass}`}
                        >
                          <option value="pending_pack">Chờ đóng gói</option>
                          <option value="packed">Đã đóng gói</option>
                          <option value="shipping">Đang giao</option>
                          <option value="completed">Hoàn thành</option>
                          <option value="returned">Hoàn hàng</option>
                        </select>

                        {order.status === 'pending_pack' && (
                          <button
                            type="button"
                            onClick={() => {
                              const res = onPackOrder(order.id);
                              onNotify(res.ok ? 'success' : 'error', res.message);
                            }}
                            className="text-[11px] font-semibold text-indigo-600 hover:underline"
                          >
                            Đóng gói nhanh & trừ kho
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Order Modal with Blacklist Check */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 my-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Tạo Đơn Hàng Mới & Kiểm tra Chống Bom Hàng
                </h3>
                <p className="text-xs text-slate-500">
                  Nhập SĐT để tự động tra cứu lịch sử nhận hàng / hoàn đơn trước khi giao COD.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitOrder} className="space-y-4">
              {/* Quick Test Phones */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                  Test nhanh bộ lọc Chống Bom Hàng:
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerPhone('0912345678');
                      setCustomerName('Nguyễn Minh Tuấn');
                      setCustomerAddress('45 Nguyễn Trãi, Thanh Xuân, Hà Nội');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold hover:bg-emerald-100"
                  >
                    0912345678 (Khách quen uy tín)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerPhone('0909111222');
                      setCustomerName('Lê Văn Hùng');
                      setCustomerAddress('Thị xã Sơn Tây, Hà Nội');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-100"
                  >
                    0909111222 (Từng bom hàng)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Số điện thoại khách *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="VD: 0909111222"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tên khách hàng *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="VD: Nguyễn Văn A"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              {/* REAL-TIME BLACKLIST / REPUTATION ALERT */}
              {customerPhone.trim().length >= 7 && (
                <div>
                  {phoneReputation.riskLevel === 'danger' && (
                    <div className="p-3.5 rounded-xl bg-rose-50 border-2 border-rose-300 text-rose-900 space-y-2">
                      <div className="flex items-center gap-2 font-extrabold text-sm text-rose-700">
                        <AlertOctagon className="w-5 h-5 shrink-0" />
                        <span>
                          CẢNH BÁO: Rủi ro hoàn cao — Yêu cầu cọc ship!
                        </span>
                      </div>
                      <p className="text-xs">
                        Số <strong>{phoneReputation.phone}</strong> từng có{' '}
                        <strong>{phoneReputation.returnedCount} đơn hoàn / bom hàng</strong>{' '}
                        (tổng {phoneReputation.totalOrders} đơn). Nên thu cọc ship 30.000đ qua chuyển khoản trước khi gửi COD.
                      </p>
                      <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={depositRequired}
                          onChange={(e) => setDepositRequired(e.target.checked)}
                          className="rounded border-rose-400 text-rose-600"
                        />
                        <span>Xác nhận đã yêu cầu khách cọc ship</span>
                      </label>
                    </div>
                  )}

                  {phoneReputation.riskLevel === 'trusted' && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2.5 text-xs">
                      <UserCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                      <div>
                        <strong className="text-sm">Khách quen uy tín</strong> — Đã nhận thành công{' '}
                        <strong>{phoneReputation.completedCount} đơn</strong>, 0 đơn hoàn. Có thể duyệt ship COD ngay!
                      </div>
                    </div>
                  )}

                  {phoneReputation.riskLevel === 'new' && (
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs">
                      Khách hàng mới — Chưa ghi nhận lịch sử hoàn đơn trong hệ thống.
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Địa chỉ giao hàng
                </label>
                <input
                  type="text"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Số nhà, đường, quận/huyện, tỉnh/thành..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kênh bán hàng
                  </label>
                  <select
                    value={channel}
                    onChange={(e) =>
                      handleChannelChange(e.target.value as ChannelType)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="COD_Outside">COD Ngoài (Zalo/Xanh SM)</option>
                    <option value="Shopee">Shopee</option>
                    <option value="TikTok">TikTok Shop</option>
                    <option value="Lazada">Lazada</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Đơn vị vận chuyển
                  </label>
                  <select
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value as CarrierType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="Xanh SM Express">Xanh SM Express</option>
                    <option value="Viettel Post">Viettel Post</option>
                    <option value="GHN">Giao Hàng Nhanh (GHN)</option>
                    <option value="SPX">Shopee Express (SPX)</option>
                    <option value="J&T">J&T Express</option>
                    <option value="LEX">Lazada Express (LEX)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sản phẩm / Combo BOM
                  </label>
                  <select
                    value={selectedBundleId}
                    onChange={(e) => setSelectedBundleId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {bundles.map((b) => {
                      const avail = calculateBundleAvailability(b, inventory);
                      return (
                        <option key={b.id} value={b.id}>
                          {b.name} — {formatVND(b.listingPrice)} (Tồn: {avail.available})
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Số lượng
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm text-center font-bold"
                  />
                </div>
              </div>

              {selectedBundleAvailability &&
                quantity > selectedBundleAvailability.available && (
                  <div className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    Lưu ý: Số lượng đặt ({quantity}) đang vượt quá tồn kho Combo khả dụng ({selectedBundleAvailability.available}).
                  </div>
                )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phí ship shop trả (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={shippingFee}
                    onChange={(e) => setShippingFee(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ghi chú đóng gói
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="VD: Giao trước 17h..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                <div className="text-xs text-slate-600">
                  Tổng tiền đơn:{' '}
                  <strong className="text-base text-indigo-700">
                    {formatVND((selectedBundle?.listingPrice ?? 0) * quantity)}
                  </strong>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700"
                  >
                    Tạo Đơn Hàng
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
