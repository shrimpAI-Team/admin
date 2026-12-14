import { api } from "../lib/api";

export interface OrderNotification {
  id: string;
  orderId: string;
  code: string;
  type: "placed" | "paid" | "placed-and-paid" | "received" | "unable-to-receive";
  occurredAt: string;
}

export interface AdminShopOrder {
  id: string;
  code: string;
  createdAt: string;
  paidAt: string | null;
  confirmedAt: string | null;
  deliveryResponse: "RECEIVED" | "UNABLE_TO_RECEIVE" | null;
  deliveryReason: string | null;
  deliveryRespondedAt: string | null;
  closedAt: string | null;
  paymentMethod: "COD" | "BANK_TRANSFER" | "ONLINE_PAYMENT" | "VNPAY" | "MOMO";
  paymentTransactionId?: string | null;
  recipient: string;
  phone: string;
  address: string;
  shippingFee: number | null;
  total: number;
  items: {
    productId: string;
    size: string;
    condition?: string;
    name: string;
    quantity: number;
    unit: string;
    unitPrice: number;
  }[];
}

const endpoint = "/admin/shop/orders";
export const paymentConfirmedEvent = "shop-payment-confirmed";
export const ordersApi = {
  list: async (code: string, signal: AbortSignal) =>
    (await api.get<AdminShopOrder[]>(endpoint, { params: { code }, signal })).data,
  detail: async (id: string, signal: AbortSignal) =>
    (await api.get<AdminShopOrder>(`${endpoint}/${encodeURIComponent(id)}`, { signal })).data,
  confirm: async (id: string) =>
    (await api.patch<AdminShopOrder>(`${endpoint}/${encodeURIComponent(id)}/confirm-payment`)).data,
  close: async (id: string) =>
    (await api.patch<AdminShopOrder>(`${endpoint}/${encodeURIComponent(id)}/close`)).data,
  notifications: async (signal: AbortSignal) =>
    (await api.get<OrderNotification[]>(`${endpoint}/notifications`, { signal })).data,
};

export const orderUrl = (id: string) => `/orders?${new URLSearchParams({ order: id })}`;
