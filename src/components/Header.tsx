import React, { useRef, useState } from 'react';
import {
  BarChart3,
  Boxes,
  Calculator,
  ClipboardList,
  Download,
  Eye,
  EyeOff,
  HardHat,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
  ChevronDown,
} from 'lucide-react';
import { ActiveTab } from '../types/oms';

interface HeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  staffMode: boolean;
  onToggleStaffMode: () => void;
  pendingPackCount: number;
  lowStockCount: number;
  onOpenScanner: () => void;
  onOpenPickList: () => void;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => void;
  onResetSeed: () => void;
}

export function Header({
  activeTab,
  onSelectTab,
  staffMode,
  onToggleStaffMode,
  pendingPackCount,
  lowStockCount,
  onOpenScanner,
  onOpenPickList,
  onExportJson,
  onImportJson,
  onResetSeed,
}: HeaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupMenuOpen, setBackupMenuOpen] = useState(false);

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeTone?: 'amber' | 'rose';
    hideInStaffMode?: boolean;
  }> = [
    {
      id: 'dashboard',
      label: 'Tài chính & Tổng quan',
      shortLabel: 'Tài chính',
      icon: BarChart3,
      hideInStaffMode: true,
    },
    {
      id: 'inventory',
      label: 'Kho & Combo BOM',
      shortLabel: 'Kho BOM',
      icon: Boxes,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
      badgeTone: 'rose',
    },
    {
      id: 'orders',
      label: 'Đơn hàng & Đóng gói',
      shortLabel: 'Đơn hàng',
      icon: ClipboardList,
      badge: pendingPackCount > 0 ? pendingPackCount : undefined,
      badgeTone: 'amber',
    },
    {
      id: 'pricing',
      label: 'Tính giá & Hòa vốn',
      shortLabel: 'Tính giá',
      icon: Calculator,
      hideInStaffMode: true,
    },
    {
      id: 'sanitizer',
      label: 'Chuẩn hóa Đăng sàn',
      shortLabel: 'Đăng sàn',
      icon: Sparkles,
      hideInStaffMode: true,
    },
  ];

  const visibleNavItems = navItems.filter(
    (item) => !(staffMode && item.hideInStaffMode)
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
    setBackupMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm no-print">
      {staffMode && (
        <div className="bg-indigo-700 text-white text-xs py-1.5 px-4 text-center font-medium flex items-center justify-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            Đang bật <strong>Chế độ Nhân viên Đóng gói</strong>: Toàn bộ Giá vốn nhập hàng, Lợi nhuận ròng & Biểu đồ doanh thu đã được ẩn.
          </span>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-700 flex items-center justify-center text-white shadow-sm">
              <HardHat className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900">
                  HelmetHub OMS
                </h1>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  Zero-Backend
                </span>
              </div>
              <p className="text-xs text-slate-500 hidden md:block">
                Điều hành Kho Combo BOM · Đối soát Đa sàn · Trợ lý Bán hàng
              </p>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Staff Mode Toggle */}
            <button
              type="button"
              onClick={onToggleStaffMode}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                staffMode
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
              title="Bật để ẩn giá vốn, lợi nhuận ròng và doanh thu khi nhân viên đóng gói sử dụng"
            >
              {staffMode ? (
                <EyeOff className="w-4 h-4 shrink-0" />
              ) : (
                <Eye className="w-4 h-4 shrink-0 text-slate-500" />
              )}
              <span className="hidden sm:inline">
                Chế độ Nhân viên Đóng gói (Ẩn giá vốn)
              </span>
              <span className="sm:hidden">Ẩn giá vốn</span>
              <span
                className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                  staffMode ? 'bg-indigo-400 justify-end' : 'bg-slate-300 justify-start'
                }`}
              >
                <span className="w-3 h-3 rounded-full bg-white shadow" />
              </span>
            </button>

            {/* Quick Pick List in Staff Mode / Always Handy */}
            <button
              type="button"
              onClick={onOpenPickList}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors"
            >
              <ClipboardList className="w-4 h-4" />
              <span className="hidden md:inline">Phiếu Nhặt Hàng</span>
              {pendingPackCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-600 text-white text-[10px] font-bold">
                  {pendingPackCount}
                </span>
              )}
            </button>

            {/* Quick Barcode Scanner Button */}
            <button
              type="button"
              onClick={onOpenScanner}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 shadow-sm transition-colors"
            >
              <QrCode className="w-4 h-4" />
              <span className="hidden sm:inline">Quét mã Đóng gói / Hoàn</span>
              <span className="sm:hidden">Quét mã</span>
            </button>

            {/* Backup & Reset Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setBackupMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                <span>Dữ liệu</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {backupMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setBackupMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl border border-slate-200 shadow-xl py-1.5 z-40">
                    <button
                      type="button"
                      onClick={() => {
                        onExportJson();
                        setBackupMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                    >
                      <Download className="w-4 h-4 text-indigo-600" />
                      <div>
                        <div>Export Backup JSON</div>
                        <div className="text-[11px] text-slate-400">
                          Tải toàn bộ dữ liệu kho & đơn
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                    >
                      <Upload className="w-4 h-4 text-emerald-600" />
                      <div>
                        <div>Import Backup JSON</div>
                        <div className="text-[11px] text-slate-400">
                          Khôi phục từ file đã sao lưu
                        </div>
                      </div>
                    </button>

                    <div className="my-1 border-t border-slate-100" />

                    <button
                      type="button"
                      onClick={() => {
                        setBackupMenuOpen(false);
                        onResetSeed();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2.5"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <div>
                        <div>Reset dữ liệu mẫu</div>
                        <div className="text-[11px] text-rose-400">
                          Nạp lại 30 đơn & kho ban đầu
                        </div>
                      </div>
                    </button>
                  </div>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex items-center gap-1 overflow-x-auto pb-2 -mb-px">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200/80 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">{item.label}</span>
                <span className="sm:hidden">{item.shortLabel}</span>
                {item.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      item.badgeTone === 'rose'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
