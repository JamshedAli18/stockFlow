import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { errorMessage } from "../api";
import { Alert, Badge, PageHeader, Pagination, Select, Table } from "../components/ui";

const PAGE_SIZE = 15;
const ORDER_LINKS = { PO: "/purchase-orders", SO: "/sales-orders" };

function formatDateTime(value) {
  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

export default function StockMovements() {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [products, setProducts] = useState([]);
  const [productId, setProductId] = useState("");
  const [type, setType] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/products", { params: { size: 100 } }).then((res) => setProducts(res.data.items));
  }, []);

  useEffect(() => {
    const params = { page, size: PAGE_SIZE };
    if (productId) params.product_id = productId;
    if (type) params.type = type;
    api.get("/stock-movements", { params })
      .then((res) => { setRows(res.data.items); setTotal(res.data.total); })
      .catch((err) => setError(errorMessage(err)));
  }, [page, productId, type]);

  const columns = [
    { key: "created_at", label: "Date", render: (m) => formatDateTime(m.created_at) },
    {
      key: "product", label: "Product",
      render: (m) => (
        <div>
          <div className="font-medium text-slate-900">{m.product_name}</div>
          <div className="font-mono text-xs text-slate-500">{m.sku}</div>
        </div>
      ),
    },
    { key: "type", label: "Type", render: (m) => <Badge value={m.type} /> },
    {
      key: "qty", label: "Quantity",
      render: (m) => (
        <span className={`font-semibold ${m.type === "IN" ? "text-emerald-600" : "text-red-600"}`}>
          {m.type === "IN" ? "+" : "-"}{m.qty}
        </span>
      ),
    },
    {
      key: "reference", label: "Reference",
      render: (m) => m.ref_type === "OPENING"
        ? <span className="text-slate-500">Opening stock</span>
        : <Link to={`${ORDER_LINKS[m.ref_type]}/${m.ref_id}`} className="font-medium text-indigo-600 hover:underline">{m.ref_type} #{m.ref_id}</Link>,
    },
    { key: "user_name", label: "By" },
  ];

  return (
    <div>
      <PageHeader title="Stock Movements" subtitle="Every stock change is logged here (audit trail)" />
      <Alert message={error} />

      <div className="mb-4 flex flex-wrap gap-3">
        <Select className="w-64" value={productId} onChange={(e) => { setProductId(e.target.value); setPage(1); }}>
          <option value="">All products</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.sku} - {p.name}</option>)}
        </Select>
        <Select className="w-40" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}>
          <option value="">All types</option>
          <option value="IN">IN</option>
          <option value="OUT">OUT</option>
        </Select>
      </div>

      <Table columns={columns} rows={rows} />
      <Pagination page={page} size={PAGE_SIZE} total={total} onChange={setPage} />
    </div>
  );
}
