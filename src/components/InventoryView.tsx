import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Copy,
  Layers,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ChannelType, InventoryItem, ProductBundle } from '../types/oms';
import {
  calculateBundleAvailability,
  calculateBundleMaterialCogs,
} from '../utils/bom';
import { CHANNEL_META, formatVND } from '../utils/formatters';

interface InventoryViewProps {
  inventory: InventoryItem[];
  bundles: ProductBundle[];
  staffMode: boolean;
  onAddInventoryItem: (item: Omit<InventoryItem, 'id' | 'updatedAt'>) => void;
  onAdjustStock: (itemId: string, delta: number) => void;
  onUpdateInventoryItem: (
    itemId: string,
    patch: Partial<Pick<InventoryItem, 'costPrice' | 'stock'>>
  ) => void;
  onAddBundle: (bundle: Omit<ProductBundle, 'id'>) => void;
  onDeleteBundle: (bundleId: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function InventoryView({
  inventory,
  bundles,
  staffMode,
  onAddInventoryItem,
  onAdjustStock,
  onUpdateInventoryItem,
  onAddBundle,
  onDeleteBundle,
  onNotify,
}: InventoryViewProps) {
  const [subTab, setSubTab] = useState<'materials' | 'bundles'>('bundles');
  const [search, setSearch] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  // Add material modal
  const [showAddMaterial, setShowAddMaterial] = useState(false);
  const [newSku, setNewSku] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<InventoryItem['category']>('Kính & Phụ kiện');
  const [newStock, setNewStock] = useState('20');
  const [newCostPrice, setNewCostPrice] = useState('25000');
  const [newUnit, setNewUnit] = useState('Cái');

  // Add bundle modal
  const [showAddBundle, setShowAddBundle] = useState(false);
  const [bundleSku, setBundleSku] = useState('');
  const [bundleName, setBundleName] = useState('');
  const [bundleDesc, setBundleDesc] = useState('');
  const [bundlePrice, setBundlePrice] = useState('245000');
  const [bundlePackCost, setBundlePackCost] = useState('7000');
  const [bundleComponents, setBundleComponents] = useState<
    Array<{ itemId: string; quantity: number }>
  >([{ itemId: inventory[0]?.id ?? '', quantity: 1 }]);

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      if (onlyLowStock && item.stock >= 15) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [inventory, search, onlyLowStock]);

  const computedBundles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bundles
      .map((bundle) => {
        const availability = calculateBundleAvailability(bundle, inventory);
        const totalCogs = calculateBundleMaterialCogs(bundle, inventory);
        return {
          bundle,
          availability,
          totalCogs,
        };
      })
      .filter(({ bundle }) => {
        if (!q) return true;
        return (
          bundle.name.toLowerCase().includes(q) ||
          bundle.sku.toLowerCase().includes(q)
        );
      });
  }, [bundles, inventory, search]);

  const lowStockCount = useMemo(
    () => inventory.filter((i) => i.stock < 15).length,
    [inventory]
  );

  const totalInventoryValue = useMemo(
    () => inventory.reduce((sum, i) => sum + i.stock * i.costPrice, 0),
    [inventory]
  );

  const handleCreateMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSku.trim() || !newName.trim()) {
      onNotify('error', 'Vui lòng nhập đầy đủ SKU và tên vật tư.');
      return;
    }
    onAddInventoryItem({
      sku: newSku.trim().toUpperCase(),
      name: newName.trim(),
      category: newCategory,
      stock: Math.max(0, Number(newStock) || 0),
      costPrice: Math.max(0, Number(newCostPrice) || 0),
      minThreshold: 15,
      unit: newUnit.trim() || 'Cái',
    });
    onNotify('success', `Đã thêm vật tư "${newName.trim()}" vào kho.`);
    setShowAddMaterial(false);
    setNewSku('');
    setNewName('');
  };

  const handleCreateBundle = (e: React.FormEvent) => {
    e.preventDefault();
    const validComponents = bundleComponents.filter(
      (c) => c.itemId && c.quantity > 0
    );
    if (!bundleSku.trim() || !bundleName.trim() || validComponents.length === 0) {
      onNotify('error', 'Vui lòng nhập SKU, tên Combo và ít nhất 1 vật tư cấu thành.');
      return;
    }

    onAddBundle({
      sku: bundleSku.trim().toUpperCase(),
      name: bundleName.trim(),
      description:
        bundleDesc.trim() || 'Combo cấu hình từ kho vật tư HelmetHub',
      listingPrice: Math.max(0, Number(bundlePrice) || 0),
      packagingCost: Math.max(0, Number(bundlePackCost) || 0),
      components: validComponents,
      activeChannels: ['Shopee', 'TikTok', 'Lazada', 'COD_Outside'] as ChannelType[],
    });

    onNotify('success', `Đã tạo Combo "${bundleName.trim()}" với BOM tự động.`);
    setShowAddBundle(false);
    setBundleSku('');
    setBundleName('');
    setBundleDesc('');
  };

  const handleCopySyncSummary = () => {
    const lines = computedBundles.map(
      ({ bundle, availability }) =>
        `${bundle.sku} | ${bundle.name}: Tồn khả dụng = ${availability.available}`
    );
    navigator.clipboard?.writeText(lines.join('\n'));
    onNotify('info', 'Đã copy bảng tồn kho Combo để cập nhật lên các sàn.');
  };

  return (
    <div className="space-y-5">
      {/* Header & Summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Kho Vật tư & Tính Tồn kho Combo Tự động (BOM)
          </h2>
          <p className="text-sm text-slate-500">
            Tồn kho Combo = <code className="px-1.5 py-0.5 rounded bg-slate-100 text-indigo-700 font-mono text-xs">MIN(Floor(Stock / Required))</code> theo vật tư giới hạn nhất, chống bán âm hàng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!staffMode && (
            <div className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs">
              <span className="text-slate-500">Tổng giá trị tồn kho: </span>
              <strong className="text-slate-900">{formatVND(totalInventoryValue)}</strong>
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowAddMaterial(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="w-4 h-4 text-indigo-600" />
            <span>Thêm Vật tư</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddBundle(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo Combo BOM</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation & Search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setSubTab('bundles')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'bundles'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Sản phẩm & Combo đăng sàn ({bundles.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('materials')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'materials'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Box className="w-4 h-4" />
            <span>Kho Vật tư Gốc ({inventory.length})</span>
            {lowStockCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                {lowStockCount} thấp
              </span>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên hoặc mã SKU..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {subTab === 'materials' ? (
            <button
              type="button"
              onClick={() => setOnlyLowStock((v) => !v)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                onlyLowStock
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Chỉ hiện tồn &lt; 15
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCopySyncSummary}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy tồn đồng bộ sàn</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: PRODUCT BUNDLES (BOM) */}
      {subTab === 'bundles' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Sản phẩm / Combo</th>
                  <th className="py-3.5 px-4">Công thức Vật tư (BOM)</th>
                  <th className="py-3.5 px-4 text-center">Tồn Combo Khả dụng</th>
                  {!staffMode && <th className="py-3.5 px-4 text-right">Giá vốn BOM</th>}
                  <th className="py-3.5 px-4 text-right">Giá niêm yết</th>
                  <th className="py-3.5 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {computedBundles.map(({ bundle, availability, totalCogs }) => {
                  const isLowCombo = availability.available < 15;
                  return (
                    <tr key={bundle.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px] font-bold">
                            {bundle.sku}
                          </span>
                          <div className="flex gap-1">
                            {bundle.activeChannels.map((ch) => (
                              <span
                                key={ch}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${CHANNEL_META[ch].badgeClass}`}
                              >
                                {CHANNEL_META[ch].shortLabel}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="font-bold text-slate-900 mt-1">
                          {bundle.name}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {bundle.description}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="flex flex-wrap gap-1.5">
                          {availability.componentDetails.map((comp) => {
                            const isBottleneck =
                              availability.bottleneckItem?.id === comp.itemId;
                            return (
                              <span
                                key={comp.itemId}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs border ${
                                  isBottleneck
                                    ? 'bg-amber-50 border-amber-300 text-amber-900 font-semibold'
                                    : 'bg-slate-50 border-slate-200 text-slate-700'
                                }`}
                                title={
                                  isBottleneck
                                    ? 'Vật tư giới hạn tồn kho Combo này'
                                    : undefined
                                }
                              >
                                <span className="font-bold">{comp.required}×</span>
                                <span>{comp.item?.name ?? comp.itemId}</span>
                                <span className="text-[11px] opacity-75">
                                  (tồn {comp.stock})
                                </span>
                              </span>
                            );
                          })}
                        </div>
                        {availability.bottleneckItem && (
                          <div className="text-[11px] text-amber-700 mt-1.5 font-medium">
                            Giới hạn bởi: <strong>{availability.bottleneckItem.name}</strong> (tối đa {availability.available} set)
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top text-center">
                        <div
                          className={`inline-flex flex-col items-center px-3 py-1.5 rounded-xl border ${
                            availability.available === 0
                              ? 'bg-rose-100 border-rose-300 text-rose-800'
                              : isLowCombo
                                ? 'bg-amber-50 border-amber-200 text-amber-800'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          }`}
                        >
                          <span className="text-lg font-extrabold leading-none">
                            {availability.available}
                          </span>
                          <span className="text-[10px] font-semibold mt-1">
                            {availability.available === 0 ? 'Hết hàng' : 'Có thể bán'}
                          </span>
                        </div>
                      </td>

                      {!staffMode && (
                        <td className="py-3.5 px-4 align-top text-right">
                          <div className="font-semibold text-slate-800">
                            {formatVND(totalCogs)}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            (gồm đóng gói {formatVND(bundle.packagingCost)})
                          </div>
                        </td>
                      )}

                      <td className="py-3.5 px-4 align-top text-right">
                        <div className="font-bold text-indigo-700">
                          {formatVND(bundle.listingPrice)}
                        </div>
                        {!staffMode && (
                          <div className="text-[11px] text-emerald-600 font-medium">
                            Biên gộp: {formatVND(bundle.listingPrice - totalCogs)}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top text-right">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteBundle(bundle.id);
                            onNotify('info', `Đã xóa combo "${bundle.name}".`);
                          }}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Xóa combo"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: RAW INVENTORY ITEMS */}
      {subTab === 'materials' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Mã SKU</th>
                  <th className="py-3.5 px-4">Tên Vật tư</th>
                  <th className="py-3.5 px-4">Nhóm</th>
                  <th className="py-3.5 px-4 text-center">Tồn kho hiện tại</th>
                  {!staffMode && <th className="py-3.5 px-4 text-right">Giá vốn nhập</th>}
                  <th className="py-3.5 px-4 text-right">Nhập kho nhanh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredInventory.map((item) => {
                  const isLow = item.stock < 15;
                  return (
                    <tr
                      key={item.id}
                      className={
                        isLow
                          ? 'bg-rose-50/70 hover:bg-rose-50 transition-colors'
                          : 'hover:bg-slate-50/70 transition-colors'
                      }
                    >
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-xs font-bold">
                          {item.sku}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 flex items-center gap-2">
                          <span>{item.name}</span>
                          {isLow && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                              <AlertTriangle className="w-3 h-3" />
                              Sắp hết (&lt; 15)
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-xs font-medium text-slate-600">
                        {item.category}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-xl font-extrabold text-sm ${
                            isLow
                              ? 'bg-rose-600 text-white'
                              : 'bg-slate-100 text-slate-900'
                          }`}
                        >
                          {item.stock} {item.unit}
                        </span>
                      </td>

                      {!staffMode && (
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <input
                              type="number"
                              min={0}
                              step={1000}
                              value={item.costPrice}
                              onChange={(e) =>
                                onUpdateInventoryItem(item.id, {
                                  costPrice: Number(e.target.value) || 0,
                                })
                              }
                              className="w-28 text-right px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                            <span className="text-xs text-slate-400">₫</span>
                          </div>
                        </td>
                      )}

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onAdjustStock(item.id, -1)}
                            className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-100"
                          >
                            -1
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onAdjustStock(item.id, 10);
                              onNotify('success', `Đã nhập +10 ${item.name}`);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                          >
                            +10
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onAdjustStock(item.id, 50);
                              onNotify('success', `Đã nhập +50 ${item.name}`);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
                          >
                            +50
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Add Inventory Material */}
      {showAddMaterial && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                Thêm Vật tư mới vào Kho
              </h3>
              <button
                type="button"
                onClick={() => setShowAddMaterial(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateMaterial} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mã SKU *
                  </label>
                  <input
                    type="text"
                    required
                    value={newSku}
                    onChange={(e) => setNewSku(e.target.value)}
                    placeholder="VD: KINH-GUONG"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Đơn vị tính
                  </label>
                  <input
                    type="text"
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    placeholder="Cái / Chiếc / Chai"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên Vật tư *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="VD: Kính tráng gương 7 màu"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Danh mục
                </label>
                <select
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(e.target.value as InventoryItem['category'])
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="Mũ bảo hiểm">Mũ bảo hiểm</option>
                  <option value="Kính & Phụ kiện">Kính & Phụ kiện</option>
                  <option value="Chăm sóc & Vệ sinh">Chăm sóc & Vệ sinh</option>
                  <option value="Bao bì">Bao bì</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Số lượng nhập đầu
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                {!staffMode && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Giá vốn (VNĐ)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={newCostPrice}
                      onChange={(e) => setNewCostPrice(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddMaterial(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
                >
                  Lưu Vật tư
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Combo BOM */}
      {showAddBundle && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                Tạo Sản phẩm / Combo BOM mới
              </h3>
              <button
                type="button"
                onClick={() => setShowAddBundle(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateBundle} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mã SKU Combo *
                  </label>
                  <input
                    type="text"
                    required
                    value={bundleSku}
                    onChange={(e) => setBundleSku(e.target.value)}
                    placeholder="VD: CB-P7-TRONG"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Giá niêm yết (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={bundlePrice}
                    onChange={(e) => setBundlePrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên Combo đăng sàn *
                </label>
                <input
                  type="text"
                  required
                  value={bundleName}
                  onChange={(e) => setBundleName(e.target.value)}
                  placeholder="VD: Combo Mũ P7 + Kính chắn gió trong"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mô tả ngắn
                  </label>
                  <input
                    type="text"
                    value={bundleDesc}
                    onChange={(e) => setBundleDesc(e.target.value)}
                    placeholder="Gồm mũ, kính & chốt..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                {!staffMode && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Phí đóng gói (hộp/xốp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={bundlePackCost}
                      onChange={(e) => setBundlePackCost(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Định mức Vật tư cấu thành (BOM) *
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setBundleComponents((prev) => [
                        ...prev,
                        { itemId: inventory[0]?.id ?? '', quantity: 1 },
                      ])
                    }
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    + Thêm thành phần
                  </button>
                </div>

                <div className="space-y-2">
                  {bundleComponents.map((comp, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <select
                        value={comp.itemId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBundleComponents((prev) =>
                            prev.map((c, i) =>
                              i === idx ? { ...c, itemId: val } : c
                            )
                          );
                        }}
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                      >
                        {inventory.map((inv) => (
                          <option key={inv.id} value={inv.id}>
                            {inv.sku} — {inv.name} (tồn {inv.stock})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={comp.quantity}
                        onChange={(e) => {
                          const qty = Math.max(1, Number(e.target.value) || 1);
                          setBundleComponents((prev) =>
                            prev.map((c, i) =>
                              i === idx ? { ...c, quantity: qty } : c
                            )
                          );
                        }}
                        className="w-16 px-2.5 py-2 rounded-xl border border-slate-200 text-xs text-center font-bold"
                      />
                      {bundleComponents.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setBundleComponents((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="p-2 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddBundle(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
                >
                  Lưu Combo BOM
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
