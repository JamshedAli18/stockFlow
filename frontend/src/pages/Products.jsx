import { useEffect, useState } from "react";
import api, { errorMessage } from "../api";
import { useAuth } from "../AuthContext";
import {
  Alert, Button, Input, Modal, PageHeader, Pagination, Select, Table, formatMoney,
} from "../components/ui";

const PAGE_SIZE = 10;
const EMPTY_FORM = { sku: "", name: "", category_id: "", unit_price: "", reorder_level: 0, opening_stock: 0 };

export default function Products() {
  const { hasRole } = useAuth();
  const canManage = hasRole("admin", "manager");

  // list + filters
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [lowStock, setLowStock] = useState(false);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState("");

  // add / edit product modal
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");

  // categories modal
  const [showCategories, setShowCategories] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [categoryError, setCategoryError] = useState("");

  function loadProducts() {
    const params = { page, size: PAGE_SIZE };
    if (search) params.search = search;
    if (categoryId) params.category_id = categoryId;
    if (lowStock) params.low_stock = true;
    api.get("/products", { params })
      .then((res) => { setProducts(res.data.items); setTotal(res.data.total); })
      .catch((err) => setError(errorMessage(err)));
  }

  function loadCategories() {
    api.get("/categories").then((res) => setCategories(res.data));
  }

  useEffect(() => { loadCategories(); }, []);
  useEffect(() => { loadProducts(); }, [page, search, categoryId, lowStock]);

  // ---- product form ----
  const setField = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  function openCreate() {
    setForm({ ...EMPTY_FORM, category_id: categories[0]?.id || "" });
    setEditingId(null);
    setFormError("");
    setShowForm(true);
  }

  function openEdit(p) {
    setForm({
      sku: p.sku, name: p.name, category_id: p.category_id,
      unit_price: p.unit_price, reorder_level: p.reorder_level, opening_stock: 0,
    });
    setEditingId(p.id);
    setFormError("");
    setShowForm(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setFormError("");
    const body = {
      sku: form.sku,
      name: form.name,
      category_id: Number(form.category_id),
      unit_price: Number(form.unit_price),
      reorder_level: Number(form.reorder_level),
    };
    try {
      if (editingId) await api.put(`/products/${editingId}`, body);
      else await api.post("/products", { ...body, opening_stock: Number(form.opening_stock) });
      setShowForm(false);
      loadProducts();
    } catch (err) {
      setFormError(errorMessage(err));
    }
  }

  async function handleDelete(p) {
    if (!window.confirm(`Delete "${p.name}"?`)) return;
    try {
      await api.delete(`/products/${p.id}`);
      loadProducts();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  // ---- categories ----
  async function addCategory(e) {
    e.preventDefault();
    setCategoryError("");
    try {
      await api.post("/categories", { name: newCategory });
      setNewCategory("");
      loadCategories();
    } catch (err) {
      setCategoryError(errorMessage(err));
    }
  }

  async function deleteCategory(c) {
    if (!window.confirm(`Delete category "${c.name}"?`)) return;
    setCategoryError("");
    try {
      await api.delete(`/categories/${c.id}`);
      loadCategories();
    } catch (err) {
      setCategoryError(errorMessage(err));
    }
  }

  // ---- table columns ----
  const columns = [
    { key: "sku", label: "SKU", render: (p) => <span className="font-mono text-xs">{p.sku}</span> },
    { key: "name", label: "Name", render: (p) => <span className="font-medium text-slate-900">{p.name}</span> },
    { key: "category", label: "Category", render: (p) => p.category?.name },
    { key: "unit_price", label: "Unit Price", render: (p) => formatMoney(p.unit_price) },
    {
      key: "stock_qty", label: "Stock",
      render: (p) => <span className={p.is_low_stock ? "font-semibold text-red-600" : ""}>{p.stock_qty}</span>,
    },
    { key: "reorder_level", label: "Reorder Level" },
    {
      key: "status", label: "Status",
      render: (p) => p.is_low_stock
        ? <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-700">Low stock</span>
        : <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700">In stock</span>,
    },
  ];
  if (canManage) {
    columns.push({
      key: "actions", label: "",
      render: (p) => (
        <div className="flex justify-end gap-3">
          <button onClick={() => openEdit(p)} className="font-medium text-indigo-600 hover:underline">Edit</button>
          <button onClick={() => handleDelete(p)} className="font-medium text-red-600 hover:underline">Delete</button>
        </div>
      ),
    });
  }

  return (
    <div>
      <PageHeader
        title="Products"
        subtitle="Product catalog and current stock levels"
        action={canManage && (
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setShowCategories(true)}>Categories</Button>
            <Button onClick={openCreate}>+ Add Product</Button>
          </div>
        )}
      />
      <Alert message={error} />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input
          className="w-64"
          placeholder="Search by name or SKU..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        />
        <Select className="w-48" value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={lowStock}
            onChange={(e) => { setLowStock(e.target.checked); setPage(1); }}
            className="h-4 w-4 rounded border-slate-300"
          />
          Low stock only
        </label>
      </div>

      <Table columns={columns} rows={products} />
      <Pagination page={page} size={PAGE_SIZE} total={total} onChange={setPage} />

      {/* Add / Edit product */}
      <Modal open={showForm} title={editingId ? "Edit Product" : "Add Product"} onClose={() => setShowForm(false)}>
        <form onSubmit={handleSave} className="space-y-4">
          <Alert message={formError} />
          <div className="grid grid-cols-2 gap-4">
            <Input label="SKU" value={form.sku} onChange={setField("sku")} required />
            <Select label="Category" value={form.category_id} onChange={setField("category_id")} required>
              <option value="">Select...</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
          <Input label="Name" value={form.name} onChange={setField("name")} required />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Unit Price (Rs)" type="number" min="0" step="0.01" value={form.unit_price} onChange={setField("unit_price")} required />
            <Input label="Reorder Level" type="number" min="0" value={form.reorder_level} onChange={setField("reorder_level")} required />
          </div>
          {!editingId && (
            <Input label="Opening Stock" type="number" min="0" value={form.opening_stock} onChange={setField("opening_stock")} />
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>

      {/* Categories */}
      <Modal open={showCategories} title="Categories" onClose={() => setShowCategories(false)}>
        <Alert message={categoryError} />
        <form onSubmit={addCategory} className="mb-4 flex gap-2">
          <Input className="flex-1" placeholder="New category name" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} required />
          <Button type="submit">Add</Button>
        </form>
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {categories.map((c) => (
            <li key={c.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
              <span>{c.name}</span>
              <button onClick={() => deleteCategory(c)} className="text-red-600 hover:underline">Delete</button>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}
