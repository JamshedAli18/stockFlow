import { useEffect, useState } from "react";
import api, { errorMessage } from "../api";
import { useAuth } from "../AuthContext";
import { Alert, Button, Input, Modal, PageHeader, Pagination, Table } from "../components/ui";

// Suppliers and customers have the same fields, so one page handles both
const LABELS = {
  suppliers: { title: "Suppliers", single: "Supplier", subtitle: "Companies you buy products from" },
  customers: { title: "Customers", single: "Customer", subtitle: "Companies you sell products to" },
};

const PAGE_SIZE = 10;
const EMPTY_FORM = { name: "", phone: "", email: "", address: "" };

export default function Parties({ type }) {
  const label = LABELS[type];
  const endpoint = `/${type}`;
  const { hasRole } = useAuth();
  const canManage = hasRole("admin", "manager");

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");

  function load() {
    const params = { page, size: PAGE_SIZE };
    if (search) params.search = search;
    api.get(endpoint, { params })
      .then((res) => { setRows(res.data.items); setTotal(res.data.total); })
      .catch((err) => setError(errorMessage(err)));
  }

  useEffect(() => { load(); }, [page, search]);

  const setField = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  function openCreate() {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setFormError("");
    setShowForm(true);
  }

  function openEdit(row) {
    setForm({ name: row.name, phone: row.phone || "", email: row.email || "", address: row.address || "" });
    setEditingId(row.id);
    setFormError("");
    setShowForm(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setFormError("");
    try {
      if (editingId) await api.put(`${endpoint}/${editingId}`, form);
      else await api.post(endpoint, form);
      setShowForm(false);
      load();
    } catch (err) {
      setFormError(errorMessage(err));
    }
  }

  async function handleDelete(row) {
    if (!window.confirm(`Delete "${row.name}"?`)) return;
    try {
      await api.delete(`${endpoint}/${row.id}`);
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const columns = [
    { key: "name", label: "Name", render: (r) => <span className="font-medium text-slate-900">{r.name}</span> },
    { key: "phone", label: "Phone", render: (r) => r.phone || "-" },
    { key: "email", label: "Email", render: (r) => r.email || "-" },
    { key: "address", label: "Address", render: (r) => r.address || "-" },
  ];
  if (canManage) {
    columns.push({
      key: "actions", label: "",
      render: (r) => (
        <div className="flex justify-end gap-3">
          <button onClick={() => openEdit(r)} className="font-medium text-indigo-600 hover:underline">Edit</button>
          <button onClick={() => handleDelete(r)} className="font-medium text-red-600 hover:underline">Delete</button>
        </div>
      ),
    });
  }

  return (
    <div>
      <PageHeader
        title={label.title}
        subtitle={label.subtitle}
        action={canManage && <Button onClick={openCreate}>+ Add {label.single}</Button>}
      />
      <Alert message={error} />

      <div className="mb-4">
        <Input
          className="w-72"
          placeholder="Search by name, phone or email..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        />
      </div>

      <Table columns={columns} rows={rows} />
      <Pagination page={page} size={PAGE_SIZE} total={total} onChange={setPage} />

      <Modal open={showForm} title={`${editingId ? "Edit" : "Add"} ${label.single}`} onClose={() => setShowForm(false)}>
        <form onSubmit={handleSave} className="space-y-4">
          <Alert message={formError} />
          <Input label="Name" value={form.name} onChange={setField("name")} required />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Phone" value={form.phone} onChange={setField("phone")} />
            <Input label="Email" type="email" value={form.email} onChange={setField("email")} />
          </div>
          <Input label="Address" value={form.address} onChange={setField("address")} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
