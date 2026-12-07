import { useEffect, useMemo, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  PackageCheck,
  QrCode,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { InventoryItem, Order, ProductBundle } from '../types/oms';
import { explodeOrderItemsToMaterials } from '../utils/bom';
import { CHANNEL_META, ORDER_STATUS_META } from '../utils/formatters';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  initialMode?: 'pack' | 'return';
  orders: Order[];
  bundles: ProductBundle[];
  inventory: InventoryItem[];
  onClose: () => void;
  onFindOrder: (code: string) => Order | undefined;
  onPackOrder: (orderId: string) => { ok: boolean; message: string };
  onReturnOrder: (
    orderId: string,
    returnCost: number
  ) => { ok: boolean; message: string };
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function BarcodeScannerModal({
  isOpen,
  initialMode = 'pack',
  orders,
  bundles,
  inventory,
  onClose,
  onFindOrder,
  onPackOrder,
  onReturnOrder,
  onNotify,
}: BarcodeScannerModalProps) {
  const [mode, setMode] = useState<'pack' | 'return'>(initialMode);
  const [codeInput, setCodeInput] = useState('');
  const [matchedOrderId, setMatchedOrderId] = useState<string | null>(null);
  const [returnCostInput, setReturnCostInput] = useState('28000');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lastFeedback, setLastFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setLastFeedback(null);
      setTimeout(() => inputRef.current?.focus(), 100);
    } else {
      stopCamera();
      setMatchedOrderId(null);
      setCodeInput('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialMode]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    setCameraActive(false);
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
        instance.clear();
      } catch {
        // Ignore cleanup errors
      }
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    try {
      await stopCamera();
      const html5Qr = new Html5Qrcode('helmethub-qr-reader');
      scannerRef.current = html5Qr;
      setCameraActive(true);

      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 140 } },
        (decodedText) => {
          setCodeInput(decodedText);
          handleLookup(decodedText);
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
    } catch (err) {
      setCameraActive(false);
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể truy cập Camera/Webcam trên thiết bị này.';
      setCameraError(
        `Không mở được Camera (${msg}). Bạn có thể dùng ô nhập mã vận đơn hoặc nút mô phỏng quét nhanh bên dưới.`
      );
    }
  };

  const handleLookup = (rawCode?: string) => {
    const query = (rawCode ?? codeInput).trim();
    if (!query) return;
    const found = onFindOrder(query);
    if (!found) {
      setMatchedOrderId(null);
      setLastFeedback({
        ok: false,
        message: `Không tìm thấy đơn hàng có mã vận đơn / mã đơn "${query}".`,
      });
      return;
    }
    setMatchedOrderId(found.id);
    setReturnCostInput(String(found.shippingFee > 0 ? found.shippingFee : 28000));
    setLastFeedback(null);
  };

  const matchedOrder = useMemo(
    () => orders.find((o) => o.id === matchedOrderId) ?? null,
    [orders, matchedOrderId]
  );

  const explodedMaterials = useMemo(() => {
    if (!matchedOrder) return [];
    return explodeOrderItemsToMaterials(
      [matchedOrder.items],
      bundles,
      inventory
    );
  }, [matchedOrder, bundles, inventory]);

  const sampleCandidates = useMemo(() => {
    if (mode === 'pack') {
      return orders.filter((o) => o.status === 'pending_pack').slice(0, 5);
    }
    return orders
      .filter(
        (o) =>
          o.status === 'shipping' ||
          o.status === 'packed' ||
          o.status === 'completed'
      )
      .slice(0, 5);
  }, [orders, mode]);

  if (!isOpen) return null;

  const handleConfirmPack = () => {
    if (!matchedOrder) return;
    const res = onPackOrder(matchedOrder.id);
    setLastFeedback(res);
    if (res.ok) {
      onNotify('success', res.message);
      setCodeInput('');
      setMatchedOrderId(null);
      inputRef.current?.focus();
    } else {
      onNotify('error', res.message);
    }
  };

  const handleConfirmReturn = () => {
    if (!matchedOrder) return;
    const cost = Math.max(0, Number(returnCostInput) || 0);
    const res = onReturnOrder(matchedOrder.id, cost);
    setLastFeedback(res);
    if (res.ok) {
      onNotify('success', res.message);
      setCodeInput('');
      setMatchedOrderId(null);
      inputRef.current?.focus();
    } else {
      onNotify('error', res.message);
    }
  };

  const hasShortage = explodedMaterials.some((m) => m.isShortage);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden my-auto">
        {/* Top Bar */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-indigo-400" />
            <div>
              <h3 className="text-base font-bold">
                Trạm Quét Mã Vận Đơn (Camera & Máy quét)
              </h3>
              <p className="text-xs text-slate-400">
                Tự động phân rã BOM để nhặt hàng hoặc cộng kho khi nhận hoàn
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('pack');
                setMatchedOrderId(null);
                setLastFeedback(null);
              }}
              className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                mode === 'pack'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PackageCheck className="w-4 h-4" />
              <span>Chế độ Đóng gói (Trừ kho)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('return');
                setMatchedOrderId(null);
                setLastFeedback(null);
              }}
              className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                mode === 'return'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>Chế độ Nhận Hoàn (Cộng kho)</span>
            </button>
          </div>

          {/* Camera Viewport + Controls */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-700">
                Quét trực tiếp bằng Webcam / Camera điện thoại (`html5-qrcode`)
              </div>
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Bật Camera Quét Mã</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  <span>Tắt Camera</span>
                </button>
              )}
            </div>

            <div
              id="helmethub-qr-reader"
              className={`w-full overflow-hidden rounded-lg bg-black ${
                cameraActive ? 'min-h-[220px]' : 'hidden'
              }`}
            />

            {cameraError && (
              <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {cameraError}
              </div>
            )}

            {/* Manual / Barcode Gun Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleLookup();
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={inputRef}
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="Nhập hoặc bắn mã vận đơn (VD: SPXVN04829101)..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
              >
                Tra cứu
              </button>
            </form>

            {/* Quick Test Chips */}
            {sampleCandidates.length > 0 && (
              <div>
                <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                  Mô phỏng quét nhanh (click để test trên PC không có webcam):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {sampleCandidates.map((ord) => (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => {
                        setCodeInput(ord.trackingCode);
                        handleLookup(ord.trackingCode);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50 text-[11px] font-mono font-semibold text-slate-700 transition-colors"
                    >
                      {ord.trackingCode}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Feedback Message */}
          {lastFeedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-semibold flex items-start gap-2.5 ${
                lastFeedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {lastFeedback.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{lastFeedback.message}</span>
            </div>
          )}

          {/* Matched Order Action Card */}
          {matchedOrder && (
            <div className="rounded-2xl border-2 border-indigo-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-extrabold text-slate-900">
                      {matchedOrder.trackingCode}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${CHANNEL_META[matchedOrder.channel].badgeClass}`}
                    >
                      {CHANNEL_META[matchedOrder.channel].shortLabel} · {matchedOrder.carrier}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    Khách hàng: <strong>{matchedOrder.customerName}</strong> ({matchedOrder.customerPhone})
                  </div>
                  {matchedOrder.note && (
                    <div className="text-xs text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg mt-1.5 font-medium">
                      Ghi chú: {matchedOrder.note}
                    </div>
                  )}
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold border ${ORDER_STATUS_META[matchedOrder.status].badgeClass}`}
                >
                  {ORDER_STATUS_META[matchedOrder.status].label}
                </span>
              </div>

              {/* Exploded BOM Items - Big and Clear for Warehouse Staff */}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  {mode === 'pack'
                    ? 'Danh sách Vật tư cần nhặt bỏ vào thùng:'
                    : 'Danh sách Vật tư sẽ cộng lại vào kho:'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {explodedMaterials.map((mat) => (
                    <div
                      key={mat.itemId}
                      className={`p-3 rounded-xl border-2 flex items-center justify-between ${
                        mode === 'pack' && mat.isShortage
                          ? 'bg-rose-50 border-rose-300 text-rose-900'
                          : 'bg-indigo-50/60 border-indigo-200 text-slate-900'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono text-slate-500">
                          {mat.sku}
                        </div>
                        <div className="text-sm font-extrabold truncate">
                          {mat.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Tồn kho hiện tại: {mat.currentStock} {mat.unit}
                        </div>
                      </div>
                      <div className="shrink-0 ml-3 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-lg font-extrabold text-indigo-700">
                        ×{mat.requiredQty}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              {mode === 'pack' ? (
                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  {matchedOrder.status !== 'pending_pack' ? (
                    <div className="text-xs font-semibold text-amber-700">
                      Đơn này không ở trạng thái &ldquo;Chờ đóng gói&rdquo; nên không thể xác nhận đóng gói lại.
                    </div>
                  ) : hasShortage ? (
                    <div className="text-xs font-semibold text-rose-700">
                      Kho vật tư không đủ để đóng gói đơn này. Vui lòng nhập thêm kho trước!
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500">
                      Xác nhận sẽ trừ đúng số lượng vật tư BOM trên khỏi kho.
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={matchedOrder.status !== 'pending_pack' || hasShortage}
                    onClick={handleConfirmPack}
                    className="px-5 py-3 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm flex items-center justify-center gap-2"
                  >
                    <PackageCheck className="w-4 h-4" />
                    <span>Xác nhận Đã Đóng Gói & Trừ Kho</span>
                  </button>
                </div>
              ) : (
                <div className="pt-2 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-rose-50/60 p-3 rounded-xl border border-rose-200">
                    <div>
                      <label className="block text-xs font-bold text-rose-900">
                        Chi phí hoàn hàng / Phí ship 2 chiều (VNĐ)
                      </label>
                      <span className="text-[11px] text-rose-700">
                        Sẽ ghi nhận vào lỗ vận hành & gắn cảnh báo bom hàng cho SĐT khách.
                      </span>
                    </div>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={returnCostInput}
                      onChange={(e) => setReturnCostInput(e.target.value)}
                      className="w-36 px-3 py-2 rounded-xl border border-rose-300 bg-white text-sm font-bold text-right"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={
                        matchedOrder.status === 'returned' ||
                        matchedOrder.status === 'pending_pack'
                      }
                      onClick={handleConfirmReturn}
                      className="px-5 py-3 rounded-xl bg-rose-600 text-white text-sm font-bold hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm flex items-center gap-2"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Xác nhận Nhận Hoàn & Cộng Lại Kho</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
