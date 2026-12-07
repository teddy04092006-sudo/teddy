import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  Flame,
  Info,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { ChannelType, InventoryItem, ProductBundle } from '../types/oms';
import { calculateBundleMaterialCogs } from '../utils/bom';
import { CHANNEL_META, formatVND } from '../utils/formatters';

interface PricingCalculatorViewProps {
  bundles: ProductBundle[];
  inventory: InventoryItem[];
}

const CHANNELS: ChannelType[] = ['Shopee', 'TikTok', 'Lazada', 'COD_Outside'];

export function PricingCalculatorView({
  bundles,
  inventory,
}: PricingCalculatorViewProps) {
  const [selectedBundleId, setSelectedBundleId] = useState<string>('');
  const [cogs, setCogs] = useState<number>(127000);
  const [packagingCost, setPackagingCost] = useState<number>(7000);
  const [desiredProfit, setDesiredProfit] = useState<number>(45000);
  const [adsRatePercent, setAdsRatePercent] = useState<number>(0);
  const [testSellingPrice, setTestSellingPrice] = useState<number>(235000);

  const [feeRates, setFeeRates] = useState<Record<ChannelType, number>>({
    Shopee: 14.5,
    TikTok: 13.5,
    Lazada: 12.0,
    COD_Outside: 0,
  });

  const handleLoadBundle = (bundleId: string) => {
    setSelectedBundleId(bundleId);
    const bundle = bundles.find((b) => b.id === bundleId);
    if (!bundle) return;
    const totalWithPack = calculateBundleMaterialCogs(bundle, inventory);
    const rawMatCost = Math.max(0, totalWithPack - bundle.packagingCost);
    setCogs(rawMatCost);
    setPackagingCost(bundle.packagingCost);
    setTestSellingPrice(bundle.listingPrice);
  };

  const results = useMemo(() => {
    const baseCost = Math.max(0, cogs) + Math.max(0, packagingCost);
    const targetProfit = Math.max(0, desiredProfit);
    const adsRate = Math.max(0, Math.min(50, adsRatePercent)) / 100;

    return CHANNELS.map((channel) => {
      const platformRate = Math.max(0, Math.min(60, feeRates[channel])) / 100;
      const totalDeductionRate = platformRate + adsRate;
      const keepRate = Math.max(0.05, 1 - totalDeductionRate);

      // Exact reverse pricing formula: Price = (BaseCost + DesiredProfit) / (1 - TotalFeeRate)
      const rawMinListingPrice = (baseCost + targetProfit) / keepRate;
      const minListingPrice = Math.ceil(rawMinListingPrice / 1000) * 1000;

      // Flash Sale Floor (Break-even: 0 VND profit)
      const rawBreakEvenPrice = baseCost / keepRate;
      const minFlashSalePrice = Math.ceil(rawBreakEvenPrice / 1000) * 1000;

      const estimatedFeeAtListing = minListingPrice * totalDeductionRate;
      const actualNetProfit = minListingPrice - baseCost - estimatedFeeAtListing;
      const actualMarginPercent =
        minListingPrice > 0 ? (actualNetProfit / minListingPrice) * 100 : 0;

      // Quick test price check
      const testFee = testSellingPrice * totalDeductionRate;
      const testNetProfit = testSellingPrice - baseCost - testFee;
      const testMargin =
        testSellingPrice > 0 ? (testNetProfit / testSellingPrice) * 100 : 0;

      return {
        channel,
        platformRatePercent: feeRates[channel],
        totalDeductionRatePercent: totalDeductionRate * 100,
        baseCost,
        minListingPrice,
        minFlashSalePrice,
        estimatedFeeAtListing,
        actualNetProfit,
        actualMarginPercent,
        testNetProfit,
        testMargin,
      };
    });
  }, [cogs, packagingCost, desiredProfit, adsRatePercent, feeRates, testSellingPrice]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          Bộ Tính Giá Bán Ngược & Điểm Hòa Vốn Đa Sàn
        </h2>
        <p className="text-sm text-slate-500">
          Tính toán chính xác giá niêm yết tối thiểu và giá sàn Flash Sale thấp nhất để không bao giờ bị lỗ phí sàn.
        </p>
      </div>

      {/* Inputs Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Calculator className="w-5 h-5 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">
              Thông số Chi phí & Mục tiêu
            </h3>
          </div>

          {/* Load from BOM Bundle */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nạp nhanh từ Combo BOM có sẵn
            </label>
            <div className="relative">
              <Layers className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <select
                value={selectedBundleId}
                onChange={(e) => handleLoadBundle(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">-- Chọn Combo để lấy giá vốn --</option>
                {bundles.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.sku})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Giá vốn sản phẩm (VNĐ)
            </label>
            <input
              type="number"
              min={0}
              step={1000}
              value={cogs}
              onChange={(e) => setCogs(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Chi phí đóng gói (Hộp carton, xốp, băng keo) (VNĐ)
            </label>
            <input
              type="number"
              min={0}
              step={500}
              value={packagingCost}
              onChange={(e) =>
                setPackagingCost(Math.max(0, Number(e.target.value) || 0))
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mức lãi ròng mong muốn / đơn (VNĐ)
            </label>
            <input
              type="number"
              min={0}
              step={5000}
              value={desiredProfit}
              onChange={(e) =>
                setDesiredProfit(Math.max(0, Number(e.target.value) || 0))
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-emerald-50/40 text-sm font-bold text-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Chi phí Ads / Hoa hồng Affiliate dự phòng (%)
            </label>
            <input
              type="number"
              min={0}
              max={40}
              step={0.5}
              value={adsRatePercent}
              onChange={(e) =>
                setAdsRatePercent(Math.max(0, Number(e.target.value) || 0))
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <Info className="w-4 h-4 shrink-0" />
              <span>Tổng giá vốn trước phí sàn:</span>
            </div>
            <div className="text-lg font-extrabold">
              {formatVND(cogs + packagingCost)}
            </div>
          </div>
        </div>

        {/* Output Table + Channel Fee Adjustments */}
        <div className="lg:col-span-2 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Bảng Giá Đề Xuất & Điểm Hòa Vốn Theo Sàn
                </h3>
                <p className="text-xs text-slate-500">
                  Đã làm tròn lên bội số 1.000đ. Bạn có thể tùy chỉnh % biểu phí sàn nếu shop có Freeship Xtra / Voucher Xtra.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Kênh bán</th>
                    <th className="py-3 px-4 text-center">Biểu phí sàn (%)</th>
                    <th className="py-3 px-4 text-right">Giá niêm yết tối thiểu</th>
                    <th className="py-3 px-4 text-right">Giá Flash Sale thấp nhất</th>
                    <th className="py-3 px-4 text-right">Lãi ròng & Tỷ suất</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {results.map((row) => (
                    <tr key={row.channel} className="hover:bg-slate-50/70">
                      <td className="py-4 px-4">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold border ${CHANNEL_META[row.channel].badgeClass}`}
                        >
                          {CHANNEL_META[row.channel].label}
                        </span>
                        {adsRatePercent > 0 && (
                          <div className="text-[11px] text-slate-500 mt-1">
                            Tổng khấu trừ: {row.totalDeductionRatePercent.toFixed(1)}%
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-4 text-center">
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            max={50}
                            step={0.5}
                            value={feeRates[row.channel]}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value) || 0);
                              setFeeRates((prev) => ({
                                ...prev,
                                [row.channel]: val,
                              }));
                            }}
                            className="w-16 px-2 py-1 rounded-lg border border-slate-200 text-center text-xs font-bold"
                          />
                          <span className="text-xs text-slate-500">%</span>
                        </div>
                      </td>

                      <td className="py-4 px-4 text-right">
                        <div className="text-base font-extrabold text-indigo-700">
                          {formatVND(row.minListingPrice)}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Phí dự kiến: {formatVND(row.estimatedFeeAtListing)}
                        </div>
                      </td>

                      <td className="py-4 px-4 text-right">
                        <div className="inline-flex items-center gap-1 font-extrabold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                          <Flame className="w-3.5 h-3.5" />
                          <span>{formatVND(row.minFlashSalePrice)}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1">
                          Mức hòa vốn (0đ lãi)
                        </div>
                      </td>

                      <td className="py-4 px-4 text-right">
                        <div className="font-bold text-emerald-700">
                          +{formatVND(row.actualNetProfit)}
                        </div>
                        <div className="text-xs font-semibold text-emerald-600">
                          Biên ròng: {row.actualMarginPercent.toFixed(1)}%
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Quick Reverse Check Simulator */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Kiểm tra nhanh Giá bán dự kiến (Stress-Test Flash Sale)
                </h4>
                <p className="text-xs text-slate-500">
                  Nhập một mức giá bạn định chạy Flash Sale hoặc bán trên sàn để xem lãi/lỗ thực tế.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">Giá test:</span>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={testSellingPrice}
                  onChange={(e) =>
                    setTestSellingPrice(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-36 px-3 py-2 rounded-xl border border-indigo-300 text-sm font-extrabold text-indigo-700 text-right"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {results.map((r) => {
                const isProfit = r.testNetProfit >= 0;
                const meetsGoal = r.testNetProfit >= desiredProfit;
                return (
                  <div
                    key={r.channel}
                    className={`p-3.5 rounded-xl border ${
                      !isProfit
                        ? 'bg-rose-50 border-rose-200'
                        : meetsGoal
                          ? 'bg-emerald-50 border-emerald-200'
                          : 'bg-amber-50 border-amber-200'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                      <span>{CHANNEL_META[r.channel].shortLabel}</span>
                      {!isProfit ? (
                        <AlertCircle className="w-4 h-4 text-rose-600" />
                      ) : meetsGoal ? (
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-amber-600" />
                      )}
                    </div>
                    <div
                      className={`mt-1.5 text-base font-extrabold ${
                        !isProfit
                          ? 'text-rose-700'
                          : meetsGoal
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {formatVND(r.testNetProfit)}
                    </div>
                    <div className="text-[11px] font-medium text-slate-600 mt-0.5">
                      {!isProfit
                        ? 'BỊ LỖ! Cần tăng giá'
                        : meetsGoal
                          ? `Đạt KPI (${r.testMargin.toFixed(1)}%)`
                          : `Có lãi nhưng dưới KPI`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
