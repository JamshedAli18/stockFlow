import { useEffect, useState } from "react";
import api, { errorMessage } from "../api";
import {
  Alert, Button, Card, Input, PageHeader, Select, StatCard, Table, formatDate, formatMoney,
} from "../components/ui";

// Downloads a CSV/Excel file from the API
async function downloadReport(reportType, format, params = {}) {
  const res = await api.get(`/reports/${reportType}/export`, {
    params: { ...params, format },
    responseType: "blob",
  });
  const url = URL.createObjectURL(res.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${reportType}_report.${format}`;
  link.click();
  URL.revokeObjectURL(url);
}

function SalesReport() {
  const [customers, setCustomers] = useState([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  // only send filters that are filled in
  const params = {};
  if (from) params.from = from;
  if (to) params.to = to;
  if (customerId) params.customer_id = customerId;

  useEffect(() => {
    api.get("/customers", { params: { size: 100 } }).then((res) => setCustomers(res.data.items));
  }, []);

  useEffect(() => {
    api.get("/reports/sales", { params })
      .then((res) => setReport(res.data))
      .catch((err) => setError(errorMessage(err)));
  }, [from, to, customerId]);

  async function handleDownload(format) {
    try { await downloadReport("sales", format, params); }
    catch { setError("Download failed"); }
  }

  const columns = [
    { key: "order_id", label: "Order #", render: (r) => `#${r.order_id}` },
    { key: "date", label: "Date", render: (r) => formatDate(r.date) },
    { key: "customer", label: "Customer" },
    { key: "total", label: "Total", render: (r) => <span className="font-medium">{formatMoney(r.total)}</span> },
  ];

  return (
    <div>
      <Alert message={error} />
      <Card className="mb-6 flex flex-wrap items-end gap-3">
        <Input label="From" type="date" className="w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="To" type="date" className="w-40" value={to} onChange={(e) => setTo(e.target.value)} />
        <Select label="Customer" className="w-56" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
          <option value="">All customers</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" onClick={() => handleDownload("csv")}>Download CSV</Button>
          <Button onClick={() => handleDownload("xlsx")}>Download Excel</Button>
        </div>
      </Card>

      {report && (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <StatCard label="Approved Orders" value={report.order_count} />
            <StatCard label="Total Sales" value={formatMoney(report.grand_total)} tone="emerald" />
          </div>
          <Table columns={columns} rows={report.rows} emptyText="No approved sales in this period" />
        </>
      )}
    </div>
  );
}

function InventoryReport() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/reports/inventory")
      .then((res) => setReport(res.data))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  async function handleDownload(format) {
    try { await downloadReport("inventory", format); }
    catch { setError("Download failed"); }
  }

  const columns = [
    { key: "sku", label: "SKU", render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
    { key: "name", label: "Product" },
    { key: "category", label: "Category" },
    {
      key: "stock_qty", label: "Stock",
      render: (r) => <span className={r.low_stock ? "font-semibold text-red-600" : ""}>{r.stock_qty}</span>,
    },
    { key: "unit_price", label: "Unit Price", render: (r) => formatMoney(r.unit_price) },
    { key: "stock_value", label: "Stock Value", render: (r) => <span className="font-medium">{formatMoney(r.stock_value)}</span> },
  ];

  return (
    <div>
      <Alert message={error} />
      {report && (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <StatCard label="Total Stock Value" value={formatMoney(report.total_stock_value)} tone="emerald" />
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => handleDownload("csv")}>Download CSV</Button>
              <Button onClick={() => handleDownload("xlsx")}>Download Excel</Button>
            </div>
          </div>
          <Table columns={columns} rows={report.rows.map((r) => ({ ...r, id: r.sku }))} />
        </>
      )}
    </div>
  );
}

export default function Reports() {
  const [tab, setTab] = useState("sales");
  const tabClass = (name) =>
    `rounded-lg px-4 py-2 text-sm font-medium ${tab === name ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`;

  return (
    <div>
      <PageHeader title="Reports" subtitle="Sales and inventory reports with CSV / Excel export" />
      <div className="mb-6 inline-flex gap-1 rounded-lg bg-slate-100 p-1">
        <button className={tabClass("sales")} onClick={() => setTab("sales")}>Sales Report</button>
        <button className={tabClass("inventory")} onClick={() => setTab("inventory")}>Inventory Report</button>
      </div>
      {tab === "sales" ? <SalesReport /> : <InventoryReport />}
    </div>
  );
}
