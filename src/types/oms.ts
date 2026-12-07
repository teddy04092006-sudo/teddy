export type ChannelType = 'Shopee' | 'TikTok' | 'Lazada' | 'COD_Outside';

export type CarrierType =
  | 'SPX'
  | 'J&T'
  | 'LEX'
  | 'Xanh SM Express'
  | 'Viettel Post'
  | 'GHN';

export type OrderStatus =
  | 'pending_pack'
  | 'packed'
  | 'shipping'
  | 'completed'
  | 'returned';

export type ActiveTab =
  | 'dashboard'
  | 'inventory'
  | 'orders'
  | 'pricing'
  | 'sanitizer';

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: 'Mũ bảo hiểm' | 'Kính & Phụ kiện' | 'Chăm sóc & Vệ sinh' | 'Bao bì';
  stock: number;
  costPrice: number;
  minThreshold: number;
  unit: string;
  updatedAt: string;
}

export interface BomComponent {
  itemId: string;
  quantity: number;
}

export interface ProductBundle {
  id: string;
  sku: string;
  name: string;
  description: string;
  listingPrice: number;
  packagingCost: number;
  components: BomComponent[];
  activeChannels: ChannelType[];
}

export interface OrderItem {
  bundleId: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  orderCode: string;
  trackingCode: string;
  channel: ChannelType;
  carrier: CarrierType;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  status: OrderStatus;
  items: OrderItem[];
  totalAmount: number;
  platformFee: number;
  shippingFee: number;
  returnCost: number;
  cogsSnapshot: number;
  note?: string;
  createdAt: string;
  packedAt?: string;
  returnedAt?: string;
  reconciled?: boolean;
  depositRequired?: boolean;
}

export interface OmsData {
  inventory: InventoryItem[];
  bundles: ProductBundle[];
  orders: Order[];
  staffMode: boolean;
  lastUpdated: string;
  version: number;
}

export interface CustomerReputation {
  phone: string;
  totalOrders: number;
  completedCount: number;
  returnedCount: number;
  pendingOrShippingCount: number;
  riskLevel: 'trusted' | 'danger' | 'neutral' | 'new';
  customerNames: string[];
  recentOrders: Order[];
}
