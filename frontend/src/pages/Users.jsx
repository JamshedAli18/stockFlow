import { useEffect, useState } from "react";
import api, { errorMessage } from "../api";
import { useAuth } from "../AuthContext";
import { Alert, Badge, Button, Input, Modal, PageHeader, Select, Table, formatDate } from "../components/ui";

const EMPTY_FORM = { name: "", email: "", password: "", role: "staff", is_active: true };

export default function Users() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");

  function load() {
    api.get("/users")
      .then((res) => setUsers(res.data))
      .catch((err) => setError(errorMessage(err)));
  }

  useEffect(() => { load(); }, []);

  const setField = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const isSelf = editingId === currentUser.id;

  function openCreate() {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setFormError("");
    setShowForm(true);
  }

  function openEdit(u) {
    setForm({ name: u.name, email: u.email, password: "", role: u.role, is_active: u.is_active });
    setEditingId(u.id);
    setFormError("");
    setShowForm(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setFormError("");
    try {
      if (editingId) {
        const body = { name: form.name, role: form.role, is_active: form.is_active };
        if (form.password) body.password = form.password;   // only change password if typed
        await api.put(`/users/${editingId}`, body);
      } else {
        await api.post("/users", { name: form.name, email: form.email, password: form.password, role: form.role });
      }
      setShowForm(false);
      load();
    } catch (err) {
      setFormError(errorMessage(err));
    }
  }

  const columns = [
    {
      key: "name", label: "Name",
      render: (u) => (
        <span className="font-medium text-slate-900">
          {u.name} {u.id === currentUser.id && <span className="text-xs font-normal text-slate-400">(you)</span>}
        </span>
      ),
    },
    { key: "email", label: "Email" },
    { key: "role", label: "Role", render: (u) => <Badge value={u.role} /> },
    {
      key: "is_active", label: "Status",
      render: (u) => u.is_active
        ? <span className="text-sm font-medium text-emerald-600">Active</span>
        : <span className="text-sm font-medium text-slate-400">Inactive</span>,
    },
    { key: "created_at", label: "Created", render: (u) => formatDate(u.created_at) },
    {
      key: "actions", label: "",
      render: (u) => <button onClick={() => openEdit(u)} className="font-medium text-indigo-600 hover:underline">Edit</button>,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Users"
        subtitle="Manage who can access the system and their roles"
        action={<Button onClick={openCreate}>+ Add User</Button>}
      />
      <Alert message={error} />
      <Table columns={columns} rows={users} />

      <Modal open={showForm} title={editingId ? "Edit User" : "Add User"} onClose={() => setShowForm(false)}>
        <form onSubmit={handleSave} className="space-y-4">
          <Alert message={formError} />
          <Input label="Full Name" value={form.name} onChange={setField("name")} required />
          <Input label="Email" type="email" value={form.email} onChange={setField("email")} disabled={!!editingId} required />
          <Input
            label={editingId ? "New Password (leave blank to keep)" : "Password"}
            type="password"
            minLength={6}
            value={form.password}
            onChange={setField("password")}
            required={!editingId}
          />
          <Select label="Role" value={form.role} onChange={setField("role")} disabled={isSelf}>
            <option value="staff">Staff - create & submit orders</option>
            <option value="manager">Manager - approve orders, reports</option>
            <option value="admin">Admin - full access + users</option>
          </Select>
          {editingId && (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.is_active}
                disabled={isSelf}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300"
              />
              Account active
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
