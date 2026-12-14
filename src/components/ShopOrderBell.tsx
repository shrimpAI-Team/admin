import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { orderUrl, ordersApi, paymentConfirmedEvent, type OrderNotification } from "../api/shop-orders.api";

const title = "Thông báo đơn hàng";
const orderMessages: Record<OrderNotification["type"], (code: string) => string> = {
  placed: (code) => `Khách hàng đã đặt đơn ${code}.`,
  paid: (code) => `Đơn hàng ${code} đã được thanh toán.`,
  "placed-and-paid": (code) => `Đơn hàng ${code} đã được đặt và thanh toán.`,
  received: (code) => `Khách hàng đã nhận được hàng của đơn ${code}.`,
  "unable-to-receive": (code) => `Khách hàng không thể nhận hàng của đơn ${code}.`,
};

export function ShopOrderBell({ adminId }: { adminId: string }) {
  const readKey = `shop-payments-read:${adminId}`;
  const [seen, setSeen] = useState<string[]>(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(readKey) ?? "[]");
      return Array.isArray(stored) ? stored.filter((item) => typeof item === "string") : [];
    } catch {
      return [];
    }
  });
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<OrderNotification[]>();
  const [failed, setFailed] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let request: AbortController | undefined;
    function refresh() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      ordersApi.notifications(controller.signal).then((rows) => {
        if (controller.signal.aborted) return;
        setEntries(rows);
        setFailed(false);
      }).catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    }
    refresh();
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    window.addEventListener(paymentConfirmedEvent, refresh);
    return () => {
      request?.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(paymentConfirmedEvent, refresh);
    };
  }, [open]);

  const isRead = (entry: OrderNotification) =>
    seen.includes(entry.id) || (entry.type === "paid" && seen.includes(entry.orderId));
  const unread = entries?.filter((entry) => !isRead(entry)).length ?? 0;

  function read(id: string) {
    const next = [id, ...seen.filter((entry) => entry !== id)].slice(0, 100);
    setSeen(next);
    try {
      localStorage.setItem(readKey, JSON.stringify(next));
    } catch {
      // The read state still lasts for this session if storage is unavailable.
    }
    setOpen(false);
  }

  return (
    <div style={{ position: "relative" }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button type="button" ref={trigger} className="btn-secondary"
        style={{ position: "relative", padding: "7px 9px" }}
        title={title} aria-label={unread ? `${title}, ${unread} chưa đọc` : title}
        aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0" />
        </svg>
        {unread > 0 && (
          <span aria-hidden="true" style={{ position: "absolute", top: -6, right: -6, borderRadius: 999, padding: "1px 5px", fontSize: 10, color: "white", background: "#dc2626" }}>{unread}</span>
        )}
      </button>
      {open && (
        <section aria-label={title} className="glass-panel" style={{
          position: "absolute", zIndex: 30, top: "calc(100% + 10px)", right: 0,
          width: "min(320px, calc(100vw - 28px))", padding: 14,
          background: "var(--bg-header)", boxShadow: "0 12px 32px #0002",
        }}>
          <h2 style={{ fontSize: 15, marginBottom: 8 }}>{title}</h2>
          {failed && <p role="status">Chưa tải được thông báo. Hệ thống sẽ tự thử lại.</p>}
          {!failed && !entries && <p role="status">Đang tải thông báo…</p>}
          {entries?.length === 0 && <p>Chưa có thông báo đơn hàng.</p>}
          <ul style={{ maxHeight: 320, overflowY: "auto", listStyle: "none", margin: 0, padding: 0 }}>
            {entries?.map((entry) => (
              <li key={entry.id} style={{ borderTop: "1px solid var(--border-subtle)" }}>
                <Link to={orderUrl(entry.orderId)} onClick={() => read(entry.id)} style={{
                  display: "grid", gap: 4, padding: "10px 0", textDecoration: "none",
                  fontWeight: isRead(entry) ? 400 : 700,
                }}>
                  <span>{orderMessages[entry.type](entry.code)}</span>
                  <time dateTime={entry.occurredAt} style={{ color: "var(--text-secondary)", fontSize: 12 }}>
                    {new Date(entry.occurredAt).toLocaleString("vi-VN")}
                  </time>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
