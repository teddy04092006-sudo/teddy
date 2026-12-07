import { ChannelType, OrderStatus } from '../types/oms';

export function formatVND(amount: number): string {
  const rounded = Math.round(amount);
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(rounded);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('vi-VN').format(value);
}

export function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso;
  }
}

export function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
    }).format(d);
  } catch {
    return iso;
  }
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[\s.-]/g, '').replace(/^\+84/, '0');
}

export const CHANNEL_META: Record<
  ChannelType,
  { label: string; shortLabel: string; feeRate: number; badgeClass: string; chartColor: string }
> = {
  Shopee: {
    label: 'Shopee',
    shortLabel: 'Shopee',
    feeRate: 0.145,
    badgeClass: 'bg-orange-100 text-orange-700 border-orange-200',
    chartColor: '#f97316',
  },
  TikTok: {
    label: 'TikTok Shop',
    shortLabel: 'TikTok',
    feeRate: 0.135,
    badgeClass: 'bg-slate-900 text-white border-slate-800',
    chartColor: '#0f172a',
  },
  Lazada: {
    label: 'Lazada',
    shortLabel: 'Lazada',
    feeRate: 0.12,
    badgeClass: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    chartColor: '#4f46e5',
  },
  COD_Outside: {
    label: 'COD Ngoài (Zalo/Xanh SM)',
    shortLabel: 'COD Ngoài',
    feeRate: 0,
    badgeClass: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    chartColor: '#10b981',
  },
};

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string }
> = {
  pending_pack: {
    label: 'Chờ đóng gói',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  packed: {
    label: 'Đã đóng gói',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  shipping: {
    label: 'Đang giao',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  completed: {
    label: 'Hoàn thành',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  returned: {
    label: 'Hoàn hàng',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
  },
};
