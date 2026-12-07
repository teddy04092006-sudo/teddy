import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  ClipboardList,
  Copy,
  Printer,
  Square,
  X,
} from 'lucide-react';
import { InventoryItem, Order, ProductBundle } from '../types/oms';
import { explodeOrderItemsToMaterials } from '../utils/bom';
import { CHANNEL_META } from '../utils/formatters';

interface PickListModalProps {
  isOpen: boolean;
  orders: Order[];
  bundles: ProductBundle[];
  inventory: InventoryItem[];
  onClose: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function PickListModal({
  isOpen,
  orders,
  bundles,
  inventory,
  onClose,
  onNotify,
}: PickListModalProps) {
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  const pendingOrders = useMemo(
    () => orders.filter((o) => o.status === 'pending_pack'),
    [orders]
  );

  const aggregatedMaterials = useMemo(
    () =>
      explodeOrderItemsToMaterials(
        pendingOrders.map((o) => o.items),
        bundles,
        inventory
      ),
    [pendingOrders, bundles, inventory]
  );

  if (!isOpen) return null;

  const toggleCheck = (itemId: string) => {
    setCheckedIds((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  };

  const handleCopy = () => {
    const lines = [
      `PHIẾU NHẶT HÀNG TỔNG HỢP (${pendingOrders.length} ĐƠN CHỜ ĐÓNG GÓI)`,
      ...aggregatedMaterials.map(
        (m) => `- ${m.requiredQty} × ${m.name} (${m.sku}) [Tồn: ${m.currentStock}]`
      ),
    ];
    navigator.clipboard?.writeText(lines.join('\n'));
    onNotify('info', 'Đã copy Phiếu Nhặt Hàng tổng hợp.');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden my-auto">
        <div className="px-6 py-4 bg-amber-50 border-b border-amber-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Phiếu Nhặt Hàng Tổng Hợp (Smart Pick-List)
              </h3>
              <p className="text-xs text-amber-800">
                Gom toàn bộ <strong>{pendingOrders.length} đơn</strong> đang ở trạng thái &ldquo;Chờ đóng gói&rdquo; & cộng dồn vật tư thực tế
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-amber-100 no-print"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          {pendingOrders.length === 0 ? (
            <div className="text-center py-10 text-slate-500 text-sm">
              Hiện không có đơn nào ở trạng thái &ldquo;Chờ đóng gói&rdquo;.
            </div>
          ) : (
            <>
              {/* Aggregated Materials Table */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                  1. Tổng số lượng từng loại vật tư cần lấy ra bàn đóng gói
                </h4>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {aggregatedMaterials.map((mat) => {
                    const checked = Boolean(checkedIds[mat.itemId]);
                    return (
                      <div
                        key={mat.itemId}
                        onClick={() => toggleCheck(mat.itemId)}
                        className={`px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                          mat.isShortage
                            ? 'bg-rose-50'
                            : checked
                              ? 'bg-emerald-50/60'
                              : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {checked ? (
                            <CheckSquare className="w-5 h-5 text-emerald-600 shrink-0" />
                          ) : (
                            <Square className="w-5 h-5 text-slate-300 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                {mat.sku}
                              </span>
                              <span
                                className={`text-sm font-bold truncate ${
                                  checked ? 'line-through text-slate-400' : 'text-slate-900'
                                }`}
                              >
                                {mat.name}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              Tồn kho hiện tại: <strong>{mat.currentStock}</strong> {mat.unit}
                              {mat.isShortage && (
                                <span className="ml-2 inline-flex items-center gap-1 text-rose-600 font-bold">
                                  <AlertTriangle className="w-3 h-3" />
                                  Thiếu {mat.requiredQty - mat.currentStock} {mat.unit}!
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <span className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 text-base font-extrabold">
                            {mat.requiredQty} {mat.unit}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Included Orders */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  2. Danh sách {pendingOrders.length} mã vận đơn trong đợt nhặt hàng
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {pendingOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-bold text-slate-900 truncate">
                          {ord.trackingCode}
                        </div>
                        <div className="text-slate-500 truncate">
                          {ord.customerName} · {ord.carrier}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border shrink-0 ${CHANNEL_META[ord.channel].badgeClass}`}
                      >
                        {CHANNEL_META[ord.channel].shortLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2 no-print">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy danh sách</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>In Phiếu Nhặt Hàng</span>
          </button>
        </div>
      </div>
    </div>
  );
}
