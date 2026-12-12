import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, apiError, getApiBaseUrl } from "../lib/api";
import { Alert } from "../components/ui/Alert";

const endpoint = "/admin/shop/products";
const prices = [
  { size: "small", field: "smallPrice", label: "Nhỏ" },
  { size: "medium", field: "mediumPrice", label: "Vừa" },
  { size: "adult", field: "adultPrice", label: "Trưởng thành" },
] as const;
const money = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
});
const userApp = (
  import.meta.env.VITE_MAIN_APP_URL || "http://localhost:5174"
).replace(/\/$/, "");

interface Product {
  id: string;
  name: string;
  scientificName: string;
  description: string;
  unit: "kg" | "con";
  image: string | null;
  isActive: boolean;
  variants: { size: string; price: number }[];
}

function imageUrl(image: string) {
  return image.startsWith("/shrimp-shop/")
    ? `${getApiBaseUrl().replace(/\/$/, "")}${image}`
    : `${userApp}${image}`;
}

export function ShopProductsPage() {
  const [products, setProducts] = useState<Product[]>();
  const [editor, setEditor] = useState<Product | "new" | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const editorRef = useRef<HTMLFormElement>(null);
  const product = editor && editor !== "new" ? editor : null;

  useEffect(() => {
    const controller = new AbortController();
    api
      .get<Product[]>(endpoint, { signal: controller.signal })
      .then(({ data }) => setProducts(data))
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setError(apiError(error, "Không tải được sản phẩm."));
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (editor) editorRef.current?.scrollIntoView({ block: "nearest" });
  }, [editor]);

  function openEditor(next: Product | "new") {
    setError("");
    setMessage("");
    setEditor(next);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const data = new FormData(event.currentTarget);
    const file = data.get("image");
    if (file instanceof File && file.size > 3 * 1024 * 1024) {
      setError("Ảnh sản phẩm tối đa 3 MB.");
      return;
    }
    if (!(file instanceof File) || !file.size) data.delete("image");
    setSaving(true);
    setError("");
    try {
      const { data: saved } = product
        ? await api.patch<Product>(`${endpoint}/${product.id}`, data)
        : await api.post<Product>(endpoint, data);
      setProducts((current) =>
        product
          ? (current ?? []).map((item) => (item.id === saved.id ? saved : item))
          : [...(current ?? []), saved],
      );
      setEditor(null);
      setMessage(`Đã lưu ${saved.name}.`);
    } catch (error) {
      setError(apiError(error, "Không lưu được sản phẩm."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: "18px" }}>
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <h1 style={{ fontSize: "1.75rem", fontWeight: 800 }}>
          Quản lý sản phẩm tôm
        </h1>
        <button
          type="button"
          className="btn-primary"
          disabled={!products || saving}
          onClick={() => openEditor("new")}
        >
          Thêm sản phẩm
        </button>
      </header>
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
      {editor && (
        <form
          className="glass-card"
          ref={editorRef}
          key={product?.id ?? "new"}
          onSubmit={save}
          style={{ padding: "20px" }}
        >
          <h2
            style={{
              fontSize: "1.1rem",
              fontWeight: 700,
              marginBottom: "16px",
            }}
          >
            {product ? `Chỉnh sửa ${product.name}` : "Thêm sản phẩm"}
          </h2>
          <fieldset
            disabled={saving}
            style={{ display: "grid", gap: "14px", border: 0, minWidth: 0 }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(min(100%, 180px), 1fr))",
                gap: "12px",
              }}
            >
              <label>
                Tên sản phẩm
                <input
                  className="input-field"
                  name="name"
                  required
                  maxLength={100}
                  defaultValue={product?.name}
                />
              </label>
              <label>
                Tên khoa học
                <input
                  className="input-field"
                  name="scientificName"
                  maxLength={100}
                  defaultValue={product?.scientificName}
                />
              </label>
              <label>
                Đơn vị
                <select
                  className="input-field"
                  name="unit"
                  defaultValue={product?.unit ?? "kg"}
                >
                  <option value="kg">Kg</option>
                  <option value="con">Con</option>
                </select>
              </label>
              <label>
                Hiển thị trên cửa hàng
                <select
                  className="input-field"
                  name="isActive"
                  defaultValue={String(product?.isActive ?? false)}
                >
                  <option value="true">Đang bán</option>
                  <option value="false">Đang ẩn</option>
                </select>
              </label>
            </div>
            <label>
              Mô tả sản phẩm
              <textarea
                className="input-field"
                rows={3}
                name="description"
                maxLength={3000}
                defaultValue={product?.description}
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
              {prices.map(({ size, field, label }) => (
                <label key={size}>
                  Giá cỡ {label.toLowerCase()} (₫)
                  <input
                    className="input-field"
                    type="number"
                    name={field}
                    min={1}
                    max={10000000}
                    step={1}
                    required
                    defaultValue={
                      product?.variants.find((variant) => variant.size === size)
                        ?.price
                    }
                  />
                </label>
              ))}
            </div>
            <label>
              Ảnh sản phẩm (JPG, PNG hoặc WebP, tối đa 3 MB)
              <input
                className="input-field"
                type="file"
                name="image"
                accept="image/jpeg,image/png,image/webp"
              />
            </label>
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "10px",
              }}
            >
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setEditor(null);
                  setError("");
                }}
              >
                Hủy
              </button>
              <button type="submit" className="btn-primary">
                {saving ? "Đang lưu…" : "Lưu sản phẩm"}
              </button>
            </div>
          </fieldset>
        </form>
      )}
      <div className="glass-card" style={{ overflowX: "auto" }}>
        {products?.length ? (
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">Sản phẩm</th>
                {prices.map(({ size, label }) => (
                  <th key={size} scope="col">
                    {label}
                  </th>
                ))}
                <th scope="col">Trạng thái</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {products.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        minWidth: "198px",
                      }}
                    >
                      {item.image && (
                        <img
                          src={imageUrl(item.image)}
                          alt=""
                          width={52}
                          height={44}
                          style={{ objectFit: "cover", borderRadius: "6px" }}
                          loading="lazy"
                        />
                      )}
                      <div>
                        <strong>{item.name}</strong>
                        {item.scientificName && (
                          <div
                            style={{
                              color: "var(--text-muted)",
                              fontSize: "0.8rem",
                            }}
                          >
                            {item.scientificName}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  {item.variants.map(({ size, price }) => (
                    <td key={size} style={{ whiteSpace: "nowrap" }}>
                      {money.format(price)} / {item.unit}
                    </td>
                  ))}
                  <td style={{ whiteSpace: "nowrap" }}>
                    {item.isActive ? "Đang bán" : "Đang ẩn"}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={saving}
                      aria-label={`Chỉnh sửa ${item.name}`}
                      onClick={() => openEditor(item)}
                    >
                      Chỉnh sửa
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p style={{ padding: "18px" }}>
            {products
              ? "Chưa có sản phẩm."
              : error
                ? "Danh mục chưa tải được."
                : "Đang tải danh mục…"}
          </p>
        )}
      </div>
    </section>
  );
}
