import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarcodeScannerModal } from './components/BarcodeScannerModal';
import { DashboardView } from './components/DashboardView';
import { Header } from './components/Header';
import { InventoryView } from './components/InventoryView';
import { ListingSanitizerView } from './components/ListingSanitizerView';
import { OrdersView } from './components/OrdersView';
import { PickListModal } from './components/PickListModal';
import { PricingCalculatorView } from './components/PricingCalculatorView';
import { ToastContainer, ToastMessage } from './components/Toast';
import { useOmsStore } from './hooks/useOmsStore';
import { ActiveTab } from './types/oms';

export function App() {
  const {
    data,
    toggleStaffMode,
    addInventoryItem,
    adjustInventoryStock,
    updateInventoryItem,
    addBundle,
    deleteBundle,
    createOrder,
    findOrderByCode,
    packOrderById,
    returnOrderById,
    updateOrderStatus,
    reconcileOrdersFromRows,
    exportBackupJson,
    importBackupJson,
    resetToSeedData,
  } = useOmsStore();

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerMode, setScannerMode] = useState<'pack' | 'return'>('pack');
  const [pickListOpen, setPickListOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (type: ToastMessage['type'], text: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, text }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  // When Staff Mode is turned ON, redirect away from financial/pricing/sanitizer tabs
  useEffect(() => {
    if (
      data.staffMode &&
      (activeTab === 'dashboard' ||
        activeTab === 'pricing' ||
        activeTab === 'sanitizer')
    ) {
      setActiveTab('orders');
    }
  }, [data.staffMode, activeTab]);

  const pendingPackCount = useMemo(
    () => data.orders.filter((o) => o.status === 'pending_pack').length,
    [data.orders]
  );

  const lowStockCount = useMemo(
    () => data.inventory.filter((i) => i.stock < 15).length,
    [data.inventory]
  );

  const handleOpenScanner = (mode: 'pack' | 'return' = 'pack') => {
    setScannerMode(mode);
    setScannerOpen(true);
  };

  const handleToggleStaffMode = () => {
    const nextMode = !data.staffMode;
    toggleStaffMode();
    notify(
      'info',
      nextMode
        ? 'Đã bật Chế độ Nhân viên Đóng gói: Ẩn toàn bộ giá vốn & lợi nhuận.'
        : 'Đã tắt Chế độ Nhân viên: Hiển thị lại đầy đủ dữ liệu tài chính.'
    );
  };

  const handleImportJson = (jsonText: string) => {
    const res = importBackupJson(jsonText);
    notify(res.ok ? 'success' : 'error', res.message);
  };

  const handleResetSeed = () => {
    if (
      window.confirm(
        'Khôi phục toàn bộ dữ liệu mẫu ban đầu (9 vật tư, 8 combo BOM và 30 đơn hàng)? Thao tác này sẽ ghi đè dữ liệu hiện tại trong trình duyệt.'
      )
    ) {
      resetToSeedData();
      notify('success', 'Đã khôi phục dữ liệu mẫu HelmetHub OMS.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        staffMode={data.staffMode}
        onToggleStaffMode={handleToggleStaffMode}
        pendingPackCount={pendingPackCount}
        lowStockCount={lowStockCount}
        onOpenScanner={() => handleOpenScanner('pack')}
        onOpenPickList={() => setPickListOpen(true)}
        onExportJson={() => {
          exportBackupJson();
          notify('success', 'Đã xuất file sao lưu JSON.');
        }}
        onImportJson={handleImportJson}
        onResetSeed={handleResetSeed}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'dashboard' && (
          <DashboardView
            inventory={data.inventory}
            bundles={data.bundles}
            orders={data.orders}
            staffMode={data.staffMode}
            onAdjustStock={(itemId, delta) => {
              adjustInventoryStock(itemId, delta);
              notify('success', `Đã nhập nhanh +${delta} vào kho.`);
            }}
            onNavigate={setActiveTab}
            onOpenScanner={() => handleOpenScanner('pack')}
          />
        )}

        {activeTab === 'inventory' && (
          <InventoryView
            inventory={data.inventory}
            bundles={data.bundles}
            staffMode={data.staffMode}
            onAddInventoryItem={addInventoryItem}
            onAdjustStock={adjustInventoryStock}
            onUpdateInventoryItem={updateInventoryItem}
            onAddBundle={addBundle}
            onDeleteBundle={deleteBundle}
            onNotify={notify}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersView
            orders={data.orders}
            bundles={data.bundles}
            inventory={data.inventory}
            staffMode={data.staffMode}
            onCreateOrder={createOrder}
            onUpdateStatus={updateOrderStatus}
            onPackOrder={packOrderById}
            onReconcileRows={reconcileOrdersFromRows}
            onOpenScanner={handleOpenScanner}
            onOpenPickList={() => setPickListOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'pricing' && !data.staffMode && (
          <PricingCalculatorView
            bundles={data.bundles}
            inventory={data.inventory}
          />
        )}

        {activeTab === 'sanitizer' && !data.staffMode && (
          <ListingSanitizerView onNotify={notify} />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-4 text-center text-xs text-slate-400 no-print">
        HelmetHub Web OMS · Lưu trữ cục bộ Zero-Backend (`LocalStorage`) · Cập nhật lúc{' '}
        {new Date(data.lastUpdated).toLocaleString('vi-VN')}
      </footer>

      <BarcodeScannerModal
        isOpen={scannerOpen}
        initialMode={scannerMode}
        orders={data.orders}
        bundles={data.bundles}
        inventory={data.inventory}
        onClose={() => setScannerOpen(false)}
        onFindOrder={findOrderByCode}
        onPackOrder={packOrderById}
        onReturnOrder={returnOrderById}
        onNotify={notify}
      />

      <PickListModal
        isOpen={pickListOpen}
        orders={data.orders}
        bundles={data.bundles}
        inventory={data.inventory}
        onClose={() => setPickListOpen(false)}
        onNotify={notify}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default App;
