import { useEffect, useState, type FormEvent } from "react";
import { api, apiError } from "../lib/api";
import { Alert } from "./ui/Alert";

const endpoint = "/admin/shop/delivery";

interface DeliverySettings {
  originAddress: string;
  baseFee: number;
  feePerKm: number;
  maxLiveKm: number;
}

export function ShopDeliverySettings() {
  const [data, setData] = useState<{
    settings: DeliverySettings | null;
    routingConfigured: boolean;
  }>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api
      .get<{ settings: DeliverySettings | null; routingConfigured: boolean }>(
        endpoint,
        { signal: controller.signal },
      )
      .then(({ data }) => setData(data))
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setError(apiError(error, "Không tải được cấu hình giao hàng."));
      });
    return () => controller.abort();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || saving) return;
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const { data: settings } = await api.put<DeliverySettings>(endpoint, {
        originAddress: String(form.get("originAddress")).trim(),
        baseFee: Number(form.get("baseFee")),
        feePerKm: Number(form.get("feePerKm")),
        maxLiveKm: Number(form.get("maxLiveKm")),
      });
      setData({ ...data, settings });
      setMessage("Đã lưu cấu hình giao hàng.");
    } catch (error) {
      setError(apiError(error, "Không lưu được cấu hình giao hàng."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="giao-hang" className="glass-panel" style={{ padding: "24px" }}>
      <h2
        style={{ fontWeight: 700, fontSize: "1.15rem", marginBottom: "12px" }}
      >
        Cước giao hàng
      </h2>
      {error && (
        <div role="alert">
          <Alert variant="error">{error}</Alert>
        </div>
      )}
      {message && (
        <div role="status">
          <Alert variant="success">{message}</Alert>
        </div>
      )}
      {data ? (
        <>
          {!data.routingConfigured && (
            <Alert variant="info">
              Máy chủ cần khóa Google Maps Routes API để tra tuyến.
            </Alert>
          )}
          <form onSubmit={save}>
            <fieldset
              disabled={saving}
              style={{ border: 0, minWidth: 0, display: "grid", gap: "14px" }}
            >
              <label>
                Địa chỉ gửi hàng của cửa hàng
                <input
                  className="input-field"
                  name="originAddress"
                  defaultValue={data.settings?.originAddress}
                  minLength={8}
                  maxLength={300}
                  required
                />
              </label>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(min(100%, 180px), 1fr))",
                  gap: "12px",
                }}
              >
                <label>
                  Phí cố định (₫)
                  <input
                    className="input-field"
                    name="baseFee"
                    type="number"
                    min={0}
                    max={10000000}
                    defaultValue={data.settings?.baseFee}
                    required
                  />
                </label>
                <label>
                  Phí mỗi km (₫)
                  <input
                    className="input-field"
                    name="feePerKm"
                    type="number"
                    min={0}
                    max={100000}
                    defaultValue={data.settings?.feePerKm}
                    required
                  />
                </label>
                <label>
                  Giới hạn giao tôm sống (km)
                  <input
                    className="input-field"
                    name="maxLiveKm"
                    type="number"
                    min={50}
                    max={120}
                    defaultValue={data.settings?.maxLiveKm ?? 120}
                    required
                  />
                </label>
              </div>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.8rem" }}>
                Cước bằng phí cố định cộng phí theo số km đường bộ, làm tròn lên
                từng km.
              </p>
              <button className="btn-primary" style={{ justifySelf: "start" }}>
                {saving ? "Đang lưu…" : "Lưu cấu hình giao hàng"}
              </button>
            </fieldset>
          </form>
        </>
      ) : (
        !error && <p role="status">Đang tải cấu hình giao hàng…</p>
      )}
    </section>
  );
}
