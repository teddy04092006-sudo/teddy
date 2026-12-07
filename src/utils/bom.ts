import {
  CustomerReputation,
  InventoryItem,
  Order,
  OrderItem,
  ProductBundle,
} from '../types/oms';
import { normalizePhone } from './formatters';

export interface BundleAvailability {
  available: number;
  bottleneckItem: InventoryItem | null;
  componentDetails: Array<{
    item: InventoryItem | null;
    itemId: string;
    required: number;
    stock: number;
    maxUnits: number;
  }>;
}

export function calculateBundleAvailability(
  bundle: ProductBundle,
  inventory: InventoryItem[]
): BundleAvailability {
  if (!bundle.components.length) {
    return { available: 0, bottleneckItem: null, componentDetails: [] };
  }

  const itemMap = new Map(inventory.map((item) => [item.id, item]));
  let minUnits = Infinity;
  let bottleneckItem: InventoryItem | null = null;

  const componentDetails = bundle.components.map((comp) => {
    const item = itemMap.get(comp.itemId) ?? null;
    const stock = item?.stock ?? 0;
    const maxUnits = comp.quantity > 0 ? Math.floor(stock / comp.quantity) : 0;

    if (maxUnits < minUnits) {
      minUnits = maxUnits;
      bottleneckItem = item;
    }

    return {
      item,
      itemId: comp.itemId,
      required: comp.quantity,
      stock,
      maxUnits,
    };
  });

  return {
    available: minUnits === Infinity ? 0 : Math.max(0, minUnits),
    bottleneckItem,
    componentDetails,
  };
}

export function calculateBundleMaterialCogs(
  bundle: ProductBundle,
  inventory: InventoryItem[]
): number {
  const itemMap = new Map(inventory.map((i) => [i.id, i]));
  const materialCost = bundle.components.reduce((sum, comp) => {
    const item = itemMap.get(comp.itemId);
    return sum + (item ? item.costPrice * comp.quantity : 0);
  }, 0);
  return materialCost + (bundle.packagingCost || 0);
}

export function calculateOrderItemsCogs(
  items: OrderItem[],
  bundles: ProductBundle[],
  inventory: InventoryItem[]
): number {
  const bundleMap = new Map(bundles.map((b) => [b.id, b]));
  return items.reduce((sum, orderItem) => {
    const bundle = bundleMap.get(orderItem.bundleId);
    if (!bundle) return sum;
    return sum + calculateBundleMaterialCogs(bundle, inventory) * orderItem.quantity;
  }, 0);
}

export interface ExplodedMaterial {
  itemId: string;
  sku: string;
  name: string;
  unit: string;
  category: InventoryItem['category'];
  requiredQty: number;
  currentStock: number;
  isShortage: boolean;
}

export function explodeOrderItemsToMaterials(
  orderItemsList: OrderItem[][],
  bundles: ProductBundle[],
  inventory: InventoryItem[]
): ExplodedMaterial[] {
  const bundleMap = new Map(bundles.map((b) => [b.id, b]));
  const itemMap = new Map(inventory.map((i) => [i.id, i]));
  const qtyByItem = new Map<string, number>();

  for (const orderItems of orderItemsList) {
    for (const orderItem of orderItems) {
      const bundle = bundleMap.get(orderItem.bundleId);
      if (!bundle) continue;
      for (const comp of bundle.components) {
        const prev = qtyByItem.get(comp.itemId) ?? 0;
        qtyByItem.set(comp.itemId, prev + comp.quantity * orderItem.quantity);
      }
    }
  }

  const result: ExplodedMaterial[] = [];
  qtyByItem.forEach((requiredQty, itemId) => {
    const item = itemMap.get(itemId);
    if (item) {
      result.push({
        itemId,
        sku: item.sku,
        name: item.name,
        unit: item.unit,
        category: item.category,
        requiredQty,
        currentStock: item.stock,
        isShortage: item.stock < requiredQty,
      });
    }
  });

  return result.sort((a, b) => b.requiredQty - a.requiredQty);
}

export interface OrderProfitBreakdown {
  revenue: number;
  cogs: number;
  fees: number;
  netProfit: number;
  marginPercent: number;
  isLoss: boolean;
}

export function calculateOrderProfit(
  order: Order,
  bundles: ProductBundle[],
  inventory: InventoryItem[]
): OrderProfitBreakdown {
  if (order.status === 'returned') {
    const loss = -(order.returnCost || order.shippingFee || 25000);
    return {
      revenue: 0,
      cogs: 0,
      fees: Math.abs(loss),
      netProfit: loss,
      marginPercent: 0,
      isLoss: true,
    };
  }

  const revenue = order.totalAmount;
  const cogs =
    order.cogsSnapshot > 0
      ? order.cogsSnapshot
      : calculateOrderItemsCogs(order.items, bundles, inventory);
  const fees = (order.platformFee || 0) + (order.shippingFee || 0);
  const netProfit = revenue - cogs - fees;
  const marginPercent = revenue > 0 ? (netProfit / revenue) * 100 : 0;

  return {
    revenue,
    cogs,
    fees,
    netProfit,
    marginPercent,
    isLoss: netProfit < 0,
  };
}

export function lookupCustomerReputation(
  rawPhone: string,
  orders: Order[]
): CustomerReputation {
  const normalized = normalizePhone(rawPhone);
  if (!normalized || normalized.length < 7) {
    return {
      phone: normalized,
      totalOrders: 0,
      completedCount: 0,
      returnedCount: 0,
      pendingOrShippingCount: 0,
      riskLevel: 'new',
      customerNames: [],
      recentOrders: [],
    };
  }

  const matching = orders
    .filter((o) => normalizePhone(o.customerPhone) === normalized)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const completedCount = matching.filter((o) => o.status === 'completed').length;
  const returnedCount = matching.filter((o) => o.status === 'returned').length;
  const pendingOrShippingCount = matching.filter(
    (o) => o.status === 'pending_pack' || o.status === 'packed' || o.status === 'shipping'
  ).length;

  let riskLevel: CustomerReputation['riskLevel'] = 'new';
  if (returnedCount > 0) {
    riskLevel = 'danger';
  } else if (completedCount > 0) {
    riskLevel = 'trusted';
  } else if (matching.length > 0) {
    riskLevel = 'neutral';
  }

  const customerNames = Array.from(new Set(matching.map((o) => o.customerName)));

  return {
    phone: normalized,
    totalOrders: matching.length,
    completedCount,
    returnedCount,
    pendingOrShippingCount,
    riskLevel,
    customerNames,
    recentOrders: matching.slice(0, 5),
  };
}
