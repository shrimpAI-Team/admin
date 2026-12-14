import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { orderUrl, ordersApi, paymentConfirmedEvent, type AdminShopOrder } from "../api/shop-orders.api";
import { Alert } from "../components/ui/Alert";
import { apiError } from "../lib/api";

const currency = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const sizes: Record<string, string> = { small: "Nhỏ", medium: "Vừa", adult: "Trưởng thành" };
const date = (value: string) => new Date(value).toLocaleString("vi-VN");

const paymentMethodLabels: Record<AdminShopOrder["paymentMethod"], string> = {
  COD: "Khi nhận hàng",
  BANK_TRANSFER: "Chuyển khoản ngân hàng",
  ONLINE_PAYMENT: "Thanh toán trực tuyến",
  VNPAY: "Thanh toán VNPay",
  MOMO: "Thanh toán Ví MoMo",
};

const isOnlineGateway = (method: AdminShopOrder["paymentMethod"]) =>
  method === "ONLINE_PAYMENT" || method === "VNPAY" || method === "MOMO";

const isOrderConfirmed = (order: Pick<AdminShopOrder, "paymentMethod" | "paidAt" | "confirmedAt">) =>
  Boolean(order.confirmedAt || (!isOnlineGateway(order.paymentMethod) && order.paidAt));

function PaymentStatus({
  paymentMethod,
  paidAt,
  confirmedAt,
  closedAt,
}: Pick<AdminShopOrder, "paymentMethod" | "paidAt" | "confirmedAt" | "closedAt">) {
  const confirmed = isOrderConfirmed({ paymentMethod, paidAt, confirmedAt });
  const label = closedAt
    ? "Đã hủy"
    : isOnlineGateway(paymentMethod)
      ? confirmed
        ? "Đã thanh toán · Đã xác nhận"
        : paidAt
          ? "Đã thanh toán · Chờ xác nhận"
          : "Chờ thanh toán trực tuyến"
      : paidAt
        ? "Đã thanh toán"
        : "Chưa xác nhận thanh toán";
  const backgroundColor = closedAt
    ? "#ef444422"
    : confirmed
      ? "#10b98122"
      : paidAt
        ? "#06b6d422"
        : "#f59e0b25";
  return (
    <span style={{
      display: "inline-block", padding: "4px 9px", borderRadius: 20, fontSize: 12,
      backgroundColor,
    }}>
      {label}
    </span>
  );
}

function OrderDetail({ id, onUpdate }: { id: string; onUpdate: (order: AdminShopOrder) => void }) {
  const [order, setOrder] = useState<AdminShopOrder>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const confirmation = useRef<HTMLDialogElement>(null);
  const confirmationTitle = useId();
  const confirmationDescription = useId();
  const [actionError, setActionError] = useState("");
  const [action, setAction] = useState<"pay" | "close">("pay");

  useEffect(() => {
    const controller = new AbortController();
    ordersApi.detail(id, controller.signal).then((data) => {
      if (!controller.signal.aborted) setOrder(data);
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(apiError(cause, "Không tải được đơn hàng."));
    });
    return () => controller.abort();
  }, [id]);

  function openConfirmation(next: typeof action) {
    setAction(next);
    setActionError("");
    confirmation.current?.showModal();
  }

  async function submitAction() {
    if (!order || order.closedAt || saving) return;
    if (action === "pay" && isOrderConfirmed(order)) return;
    if (action === "close" && order.paidAt) return;
    setSaving(true);
    setActionError("");
    try {
      const updated = await (action === "pay" ? ordersApi.confirm(id) : ordersApi.close(id));
      confirmation.current?.close();
      setOrder(updated);
      onUpdate(updated);
      if (action === "pay") window.dispatchEvent(new Event(paymentConfirmedEvent));
    } catch (cause) {
      setActionError(apiError(cause, action === "pay" ? "Chưa xác nhận được thanh toán." : "Chưa đóng được đơn hàng."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="glass-panel" style={{ padding: 20, display: "grid", gap: 14, alignSelf: "start" }}>
      {error && <Alert variant="error">{error}</Alert>}
      {!order ? !error && <p role="status">Đang tải đơn hàng…</p> : (
        <>
          <div>
            <h2 style={{ overflowWrap: "anywhere", marginBottom: 6 }}>Đơn {order.code}</h2>
            <PaymentStatus
              paymentMethod={order.paymentMethod}
              paidAt={order.paidAt}
              confirmedAt={order.confirmedAt}
              closedAt={order.closedAt}
            />
          </div>
          {order.deliveryResponse && (
            <div style={{ padding: 12, borderRadius: 10, background: "var(--border-subtle)" }}>
              <strong>{order.deliveryResponse === "RECEIVED" ? "Khách hàng đã nhận được hàng" : "Khách hàng không thể nhận hàng"}</strong>
              {order.deliveryReason && <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>Lý do: {order.deliveryReason}</p>}
              {order.deliveryRespondedAt && <time dateTime={order.deliveryRespondedAt}>{date(order.deliveryRespondedAt)}</time>}
            </div>
          )}
          <dl style={{ display: "grid", gap: 6, margin: 0 }}>
            <div><dt style={{ display: "inline", fontWeight: 700 }}>Người nhận </dt><dd style={{ display: "inline", margin: 0 }}>{order.recipient}</dd></div>
            <div><dt style={{ display: "inline", fontWeight: 700 }}>Điện thoại </dt><dd style={{ display: "inline", margin: 0 }}>{order.phone}</dd></div>
            <div><dt style={{ display: "inline", fontWeight: 700 }}>Địa chỉ </dt><dd style={{ display: "inline", margin: 0 }}>{order.address}</dd></div>
            <div><dt style={{ display: "inline", fontWeight: 700 }}>Thanh toán </dt><dd style={{ display: "inline", margin: 0 }}>{paymentMethodLabels[order.paymentMethod] ?? order.paymentMethod}</dd></div>
            {order.paymentTransactionId && (
              <div><dt style={{ display: "inline", fontWeight: 700 }}>Mã giao dịch </dt><dd style={{ display: "inline", margin: 0 }}>{order.paymentTransactionId}</dd></div>
            )}
          </dl>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {order.items.map((item) => (
              <li key={`${item.productId}/${item.size}/${item.condition ?? ""}`}
                style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "10px 0", borderTop: "1px solid var(--border-subtle)" }}>
                <div>
                  <strong>{item.name}</strong>
                  <p>{sizes[item.size] ?? item.size}{item.condition && (item.condition === "live" ? " · Sống" : " · Đông lạnh")} · {item.quantity} {item.unit}</p>
                </div>
                <span>{currency.format(item.quantity * item.unitPrice)}</span>
              </li>
            ))}
          </ul>
          <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 10 }}>
            {order.shippingFee !== null && <p>Phí vận chuyển {currency.format(order.shippingFee)}</p>}
            <p><strong>Tổng cộng {currency.format(order.total)}</strong></p>
          </div>
          {isOnlineGateway(order.paymentMethod) && order.paidAt && (
            <p>Khách hàng đã thanh toán trực tuyến lúc <time dateTime={order.paidAt}>{date(order.paidAt)}</time></p>
          )}
          {isOrderConfirmed(order) && (
            <p>Đã xác nhận lúc <time dateTime={order.confirmedAt ?? order.paidAt ?? ""}>{date(order.confirmedAt ?? order.paidAt ?? "")}</time></p>
          )}
          {order.closedAt ? (
            <p>Đã đóng đơn lúc <time dateTime={order.closedAt}>{date(order.closedAt)}</time></p>
          ) : !isOrderConfirmed(order) && (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                <button type="button" className="btn-primary" onClick={() => openConfirmation("pay")}>
                  {isOnlineGateway(order.paymentMethod) && order.paidAt
                    ? "Xác nhận đơn hàng"
                    : "Xác nhận đã thanh toán"}
                </button>
                {!order.paidAt && (
                  <button type="button" className="btn-secondary" style={{ marginLeft: "auto" }} onClick={() => openConfirmation("close")}>
                    Đóng đơn hàng
                  </button>
                )}
              </div>
              <dialog
                ref={confirmation}
                className="payment-confirmation"
                aria-labelledby={confirmationTitle}
                aria-describedby={confirmationDescription}
                onCancel={(event) => { if (saving) event.preventDefault(); }}
              >
                <h2 id={confirmationTitle}>
                  {action === "pay"
                    ? isOnlineGateway(order.paymentMethod) && order.paidAt
                      ? "Xác nhận đơn hàng"
                      : "Xác nhận thanh toán"
                    : "Đóng đơn hàng"}
                </h2>
                <p id={confirmationDescription}>
                  {action === "pay" ? <>
                    {isOnlineGateway(order.paymentMethod) && order.paidAt
                      ? <>Xác nhận đơn <strong>{order.code}</strong> đã thanh toán trực tuyến <strong>{currency.format(order.total)}</strong>?</>
                      : <>Cửa hàng đã nhận <strong>{currency.format(order.total)}</strong> cho đơn{" "}<strong>{order.code}</strong>?</>}
                  </> : <>
                    Đơn <strong>{order.code}</strong> sẽ hiển thị trạng thái đã hủy cho khách hàng.
                  </>}
                </p>
                {actionError && <p role="alert" className="payment-confirmation-error">{actionError}</p>}
                <div className="payment-confirmation-actions">
                  <button type="button" className="btn-secondary" autoFocus disabled={saving}
                    onClick={() => confirmation.current?.close()}>
                    Hủy
                  </button>
                  <button type="button" className="btn-primary" disabled={saving}
                    onClick={() => void submitAction()}>
                    {saving ? "Đang lưu…" : action === "pay" ? "Xác nhận" : "Đóng đơn hàng"}
                  </button>
                </div>
              </dialog>
            </>
          )}
        </>
      )}
    </article>
  );
}

export function ShopOrdersPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const orderId = params.get("order");
  const [code, setCode] = useState("");
  const [search, setSearch] = useState({ code: "" });
  const [orders, setOrders] = useState<AdminShopOrder[]>();
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    ordersApi.list(search.code, controller.signal).then((data) => {
      if (!controller.signal.aborted) {
        setOrders(data);
        setError("");
      }
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(apiError(cause, "Không tải được danh sách đơn hàng."));
    });
    return () => controller.abort();
  }, [search, orderId]);

  function findOrders(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setOrders(undefined);
    setSearch({ code: code.trim() });
  }

  return (
    <section style={{ display: "grid", gap: 18 }}>
      <h1 style={{ fontSize: "1.75rem", fontWeight: 800 }}>Quản lý đơn hàng</h1>
      <form onSubmit={findOrders} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <input className="input-field" aria-label="Mã đơn hàng" placeholder="Tìm theo mã đơn"
          value={code} maxLength={64} onChange={(event) => setCode(event.target.value)} style={{ width: "min(100%, 320px)" }} />
        <button className="btn-secondary">Tìm đơn</button>
      </form>
      {error && <Alert variant="error">{error}</Alert>}
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: orderId ? "repeat(auto-fit, minmax(min(100%, 350px), 1fr))" : "1fr" }}>
        <div className="glass-panel" style={{ padding: 16, alignSelf: "start" }}>
          <h2>{search.code ? "Kết quả tìm kiếm" : "Đơn gần đây"}</h2>
          {!orders && !error && <p role="status">Đang tải danh sách…</p>}
          {orders?.length === 0 && <p>Không có đơn hàng phù hợp.</p>}
          <ul style={{ listStyle: "none", padding: 0, margin: "8px 0 0" }}>
            {orders?.map((order) => (
              <li key={order.id} style={{ borderTop: "1px solid var(--border-subtle)" }}>
                <Link to={orderUrl(order.id)} aria-current={orderId === order.id ? "true" : undefined}
                  style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", padding: "10px 6px",
                    background: orderId === order.id ? "#06b6d419" : undefined }}>
                  <div>
                    <strong>{order.code}</strong>
                    <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>{order.recipient} · {date(order.createdAt)}</p>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <PaymentStatus
                      paymentMethod={order.paymentMethod}
                      paidAt={order.paidAt}
                      confirmedAt={order.confirmedAt}
                      closedAt={order.closedAt}
                    />
                    <strong>{currency.format(order.total)}</strong>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        {orderId && <OrderDetail key={`${orderId}:${location.key}`} id={orderId} onUpdate={(updated) =>
          setOrders((current) => current?.map((order) => order.id === updated.id ? updated : order))} />}
      </div>
    </section>
  );
}
