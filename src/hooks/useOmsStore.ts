import { useCallback, useEffect, useState } from 'react';
import { createInitialSeedData } from '../data/seedData';
import {
  CarrierType,
  ChannelType,
  InventoryItem,
  OmsData,
  Order,
  OrderItem,
  OrderStatus,
  ProductBundle,
} from '../types/oms';
import {
  calculateOrderItemsCogs,
  explodeOrderItemsToMaterials,
} from '../utils/bom';

const STORAGE_KEY = 'helmethub_oms_v1';

function loadInitialState(): OmsData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as OmsData;
      if (
        parsed &&
        Array.isArray(parsed.inventory) &&
        Array.isArray(parsed.bundles) &&
        Array.isArray(parsed.orders)
      ) {
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seed data if storage is corrupted
  }
  const seeded = createInitialSeedData();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
  } catch {
    // Ignore storage quota issues
  }
  return seeded;
}

export interface CreateOrderInput {
  orderCode?: string;
  trackingCode?: string;
  channel: ChannelType;
  carrier: CarrierType;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: OrderItem[];
  platformFee: number;
  shippingFee: number;
  note?: string;
  depositRequired?: boolean;
}

export interface ReconciliationInputRow {
  code: string;
  platformFee: number;
  shippingFee: number;
  totalAmount?: number;
}

export interface ReconciliationSummary {
  matchedCount: number;
  unmatchedCodes: string[];
  lossOrderCodes: string[];
  totalFeeUpdated: number;
}

export function useOmsStore() {
  const [data, setData] = useState<OmsData>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage errors
    }
  }, [data]);

  const toggleStaffMode = useCallback(() => {
    setData((prev) => ({
      ...prev,
      staffMode: !prev.staffMode,
      lastUpdated: new Date().toISOString(),
    }));
  }, []);

  const addInventoryItem = useCallback(
    (item: Omit<InventoryItem, 'id' | 'updatedAt'>) => {
      const newItem: InventoryItem = {
        ...item,
        id: `inv-${Date.now().toString(36)}`,
        updatedAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        inventory: [newItem, ...prev.inventory],
        lastUpdated: new Date().toISOString(),
      }));
    },
    []
  );

  const adjustInventoryStock = useCallback((itemId: string, delta: number) => {
    setData((prev) => ({
      ...prev,
      inventory: prev.inventory.map((item) =>
        item.id === itemId
          ? {
              ...item,
              stock: Math.max(0, item.stock + delta),
              updatedAt: new Date().toISOString(),
            }
          : item
      ),
      lastUpdated: new Date().toISOString(),
    }));
  }, []);

  const updateInventoryItem = useCallback(
    (itemId: string, patch: Partial<Pick<InventoryItem, 'name' | 'costPrice' | 'stock' | 'minThreshold'>>) => {
      setData((prev) => ({
        ...prev,
        inventory: prev.inventory.map((item) =>
          item.id === itemId
            ? {
                ...item,
                ...patch,
                stock: patch.stock !== undefined ? Math.max(0, patch.stock) : item.stock,
                costPrice:
                  patch.costPrice !== undefined ? Math.max(0, patch.costPrice) : item.costPrice,
                updatedAt: new Date().toISOString(),
              }
            : item
        ),
        lastUpdated: new Date().toISOString(),
      }));
    },
    []
  );

  const addBundle = useCallback((bundle: Omit<ProductBundle, 'id'>) => {
    const newBundle: ProductBundle = {
      ...bundle,
      id: `bnd-${Date.now().toString(36)}`,
    };
    setData((prev) => ({
      ...prev,
      bundles: [newBundle, ...prev.bundles],
      lastUpdated: new Date().toISOString(),
    }));
  }, []);

  const deleteBundle = useCallback((bundleId: string) => {
    setData((prev) => ({
      ...prev,
      bundles: prev.bundles.filter((b) => b.id !== bundleId),
      lastUpdated: new Date().toISOString(),
    }));
  }, []);

  const createOrder = useCallback((input: CreateOrderInput): Order => {
    const prefixMap: Record<ChannelType, string> = {
      Shopee: 'SPXVN',
      TikTok: 'TTK',
      Lazada: 'LZD',
      COD_Outside: input.carrier === 'Xanh SM Express' ? 'XSM' : 'VTP',
    };
    const rand = Math.floor(10000000 + Math.random() * 89999999);
    const orderCode =
      input.orderCode?.trim() || `${input.channel === 'COD_Outside' ? 'COD-' : ''}${rand}`;
    const trackingCode =
      input.trackingCode?.trim() || `${prefixMap[input.channel]}${rand}`;

    const totalAmount = input.items.reduce(
      (sum, it) => sum + it.unitPrice * it.quantity,
      0
    );

    let createdOrder!: Order;
    setData((prev) => {
      const cogsSnapshot = calculateOrderItemsCogs(
        input.items,
        prev.bundles,
        prev.inventory
      );
      createdOrder = {
        id: `ord-${Date.now().toString(36)}`,
        orderCode,
        trackingCode,
        channel: input.channel,
        carrier: input.carrier,
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.trim(),
        customerAddress: input.customerAddress.trim(),
        status: 'pending_pack',
        items: input.items,
        totalAmount,
        platformFee: input.platformFee,
        shippingFee: input.shippingFee,
        returnCost: 0,
        cogsSnapshot,
        note: input.note?.trim() || undefined,
        depositRequired: input.depositRequired,
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        orders: [createdOrder, ...prev.orders],
        lastUpdated: new Date().toISOString(),
      };
    });

    return createdOrder;
  }, []);

  const findOrderByCode = useCallback(
    (code: string): Order | undefined => {
      const cleaned = code.trim().toUpperCase();
      if (!cleaned) return undefined;
      return data.orders.find(
        (o) =>
          o.trackingCode.toUpperCase() === cleaned ||
          o.orderCode.toUpperCase() === cleaned
      );
    },
    [data.orders]
  );

  const packOrderById = useCallback(
    (orderId: string): { ok: boolean; message: string } => {
      let result = { ok: false, message: 'Không tìm thấy đơn hàng.' };

      setData((prev) => {
        const order = prev.orders.find((o) => o.id === orderId);
        if (!order) {
          result = { ok: false, message: 'Không tìm thấy đơn hàng.' };
          return prev;
        }
        if (order.status !== 'pending_pack') {
          result = {
            ok: false,
            message: `Đơn ${order.trackingCode} đang ở trạng thái "${order.status}", không thể đóng gói lại.`,
          };
          return prev;
        }

        const exploded = explodeOrderItemsToMaterials(
          [order.items],
          prev.bundles,
          prev.inventory
        );
        const shortages = exploded.filter((m) => m.isShortage);
        if (shortages.length > 0) {
          result = {
            ok: false,
            message: `Không đủ tồn kho: ${shortages
              .map((s) => `${s.name} (cần ${s.requiredQty}, còn ${s.currentStock})`)
              .join(', ')}`,
          };
          return prev;
        }

        const deductionMap = new Map(exploded.map((m) => [m.itemId, m.requiredQty]));
        const now = new Date().toISOString();

        const updatedInventory = prev.inventory.map((inv) => {
          const deduct = deductionMap.get(inv.id);
          if (!deduct) return inv;
          return {
            ...inv,
            stock: Math.max(0, inv.stock - deduct),
            updatedAt: now,
          };
        });

        const updatedOrders = prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'packed' as OrderStatus,
                packedAt: now,
              }
            : o
        );

        result = {
          ok: true,
          message: `Đã đóng gói đơn ${order.trackingCode} & trừ kho ${exploded
            .map((m) => `${m.requiredQty} ${m.name}`)
            .join(', ')}.`,
        };

        return {
          ...prev,
          inventory: updatedInventory,
          orders: updatedOrders,
          lastUpdated: now,
        };
      });

      return result;
    },
    []
  );

  const returnOrderById = useCallback(
    (orderId: string, returnCost: number): { ok: boolean; message: string } => {
      let result = { ok: false, message: 'Không tìm thấy đơn hàng.' };

      setData((prev) => {
        const order = prev.orders.find((o) => o.id === orderId);
        if (!order) {
          result = { ok: false, message: 'Không tìm thấy đơn hàng.' };
          return prev;
        }
        if (order.status === 'returned') {
          result = {
            ok: false,
            message: `Đơn ${order.trackingCode} đã được ghi nhận hoàn hàng trước đó.`,
          };
          return prev;
        }
        if (order.status === 'pending_pack') {
          result = {
            ok: false,
            message: `Đơn ${order.trackingCode} chưa đóng gói/trừ kho nên không cần nhập hoàn.`,
          };
          return prev;
        }

        const exploded = explodeOrderItemsToMaterials(
          [order.items],
          prev.bundles,
          prev.inventory
        );
        const restockMap = new Map(exploded.map((m) => [m.itemId, m.requiredQty]));
        const now = new Date().toISOString();

        const updatedInventory = prev.inventory.map((inv) => {
          const addBack = restockMap.get(inv.id);
          if (!addBack) return inv;
          return {
            ...inv,
            stock: inv.stock + addBack,
            updatedAt: now,
          };
        });

        const updatedOrders = prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'returned' as OrderStatus,
                returnCost: Math.max(0, returnCost),
                returnedAt: now,
              }
            : o
        );

        result = {
          ok: true,
          message: `Đã nhận hoàn đơn ${order.trackingCode} & cộng lại kho ${exploded
            .map((m) => `+${m.requiredQty} ${m.name}`)
            .join(', ')}.`,
        };

        return {
          ...prev,
          inventory: updatedInventory,
          orders: updatedOrders,
          lastUpdated: now,
        };
      });

      return result;
    },
    []
  );

  const updateOrderStatus = useCallback((orderId: string, status: OrderStatus) => {
    setData((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId ? { ...o, status } : o
      ),
      lastUpdated: new Date().toISOString(),
    }));
  }, []);

  const reconcileOrdersFromRows = useCallback(
    (rows: ReconciliationInputRow[]): ReconciliationSummary => {
      const rowMap = new Map<string, ReconciliationInputRow>();
      for (const row of rows) {
        const key = row.code.trim().toUpperCase();
        if (key) rowMap.set(key, row);
      }

      const matchedKeys = new Set<string>();
      const lossOrderCodes: string[] = [];
      let matchedCount = 0;
      let totalFeeUpdated = 0;

      setData((prev) => {
        const updatedOrders = prev.orders.map((order) => {
          const keyOrder = order.orderCode.toUpperCase();
          const keyTrack = order.trackingCode.toUpperCase();
          const match = rowMap.get(keyOrder) ?? rowMap.get(keyTrack);
          if (!match) return order;

          matchedKeys.add(rowMap.has(keyOrder) ? keyOrder : keyTrack);
          matchedCount += 1;

          const newPlatformFee = Math.max(0, match.platformFee);
          const newShippingFee = Math.max(0, match.shippingFee);
          const newTotal =
            match.totalAmount && match.totalAmount > 0
              ? match.totalAmount
              : order.totalAmount;

          totalFeeUpdated += newPlatformFee + newShippingFee;

          const cogs =
            order.cogsSnapshot > 0
              ? order.cogsSnapshot
              : calculateOrderItemsCogs(order.items, prev.bundles, prev.inventory);
          const net = newTotal - cogs - newPlatformFee - newShippingFee;
          if (net < 0) {
            lossOrderCodes.push(order.orderCode);
          }

          return {
            ...order,
            totalAmount: newTotal,
            platformFee: newPlatformFee,
            shippingFee: newShippingFee,
            reconciled: true,
          };
        });

        return {
          ...prev,
          orders: updatedOrders,
          lastUpdated: new Date().toISOString(),
        };
      });

      const unmatchedCodes = rows
        .map((r) => r.code.trim())
        .filter((code) => code && !matchedKeys.has(code.toUpperCase()));

      return {
        matchedCount,
        unmatchedCodes,
        lossOrderCodes,
        totalFeeUpdated,
      };
    },
    []
  );

  const exportBackupJson = useCallback(() => {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `helmethub-oms-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [data]);

  const importBackupJson = useCallback((jsonText: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(jsonText) as OmsData;
      if (
        !parsed ||
        !Array.isArray(parsed.inventory) ||
        !Array.isArray(parsed.bundles) ||
        !Array.isArray(parsed.orders)
      ) {
        return { ok: false, message: 'File JSON không đúng định dạng HelmetHub OMS.' };
      }
      setData({
        ...parsed,
        lastUpdated: new Date().toISOString(),
      });
      return {
        ok: true,
        message: `Đã khôi phục ${parsed.inventory.length} vật tư, ${parsed.bundles.length} combo và ${parsed.orders.length} đơn hàng.`,
      };
    } catch {
      return { ok: false, message: 'Không thể đọc file JSON. Vui lòng kiểm tra lại.' };
    }
  }, []);

  const resetToSeedData = useCallback(() => {
    const fresh = createInitialSeedData();
    setData(fresh);
  }, []);

  return {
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
  };
}
