import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api, { errorMessage } from "../api";
import { useAuth } from "../AuthContext";
import { ORDER_TYPES } from "../config";
import { Alert, Badge, Button, Card, PageHeader, Table, formatDate, formatMoney } from "../components/ui";

const STEPS = ["draft", "submitted", "approved"];

// Simple progress tracker: Draft -> Submitted -> Approved
function StatusSteps({ status }) {
  if (status === "cancelled") {
    return <p className="text-sm font-medium text-red-600">This order was cancelled.</p>;
  }
  const current = STEPS.indexOf(status);
  return (
    <div className="flex items-center">
      {STEPS.map((step, i) => (
        <div key={step} className="flex flex-1 items-center last:flex-none">
          <div className="flex items-center gap-2">
            <div className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${i <= current ? "bg-indigo-600 text-white" : "bg-slate-200 text-slate-500"}`}>
              {i + 1}
            </div>
            <span className={`text-sm font-medium capitalize ${i <= current ? "text-slate-900" : "text-slate-400"}`}>{step}</span>
          </div>
          {i < STEPS.length - 1 && <div className={`mx-4 h-0.5 flex-1 ${i < current ? "bg-indigo-600" : "bg-slate-200"}`} />}
        </div>
      ))}
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-sm font-medium text-slate-900">{value || "-"}</p>
    </div>
  );
}

export default function OrderDetail({ type }) {
  const cfg = ORDER_TYPES[type];
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const isManager = hasRole("admin", "manager");

  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get(`${cfg.endpoint}/${id}`)
      .then((res) => setOrder(res.data))
      .catch((err) => setError(errorMessage(err)));
  }, [id]);

  // submit / approve / cancel
  async function runAction(action, successText) {
    if (action === "cancel" && !window.confirm("Cancel this order?")) return;
    setError(""); setMessage(""); setBusy(true);
    try {
      const { data } = await api.post(`${cfg.endpoint}/${id}/${action}`);
      setOrder(data);
      setMessage(successText);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!order) return error ? <Alert message={error} /> : <p className="text-slate-500">Loading...</p>;

  const canEdit = order.status === "draft";
  const canCancel = isManager && ["draft", "submitted"].includes(order.status);
  const canApprove = isManager && order.status === "submitted";
  const stockEffect = type === "purchase"
    ? "Approving will ADD these quantities to stock."
    : "Approving will REMOVE these quantities from stock.";

  const columns = [
    { key: "sku", label: "SKU", render: (i) => <span className="font-mono text-xs">{i.sku}</span> },
    { key: "product_name", label: "Product" },
    { key: "qty", label: "Qty" },
    { key: "rate", label: "Rate", render: (i) => formatMoney(i.rate) },
    { key: "amount", label: "Amount", render: (i) => <span className="font-medium">{formatMoney(i.amount)}</span> },
  ];

  return (
    <div className="max-w-5xl">
      <button onClick={() => navigate(cfg.endpoint)} className="mb-4 text-sm text-slate-500 hover:text-slate-800">
        &larr; Back to {cfg.title}
      </button>

      <PageHeader
        title={<span className="flex items-center gap-3">{cfg.single} #{order.id} <Badge value={order.status} /></span>}
        subtitle={`${cfg.partyLabel}: ${order.party_name}`}
        action={
          <div className="flex gap-2">
            {canEdit && <Button variant="secondary" onClick={() => navigate(`${cfg.endpoint}/${id}/edit`)}>Edit</Button>}
            {canEdit && <Button disabled={busy} onClick={() => runAction("submit", "Order submitted for approval.")}>Submit for Approval</Button>}
            {canApprove && <Button variant="success" disabled={busy} onClick={() => runAction("approve", "Order approved and stock updated.")}>Approve</Button>}
            {canCancel && <Button variant="danger" disabled={busy} onClick={() => runAction("cancel", "Order cancelled.")}>Cancel Order</Button>}
          </div>
        }
      />

      <Alert message={error} />
      <Alert message={message} type="success" />

      <Card className="mb-6">
        <StatusSteps status={order.status} />
        {order.status === "submitted" && (
          <p className="mt-4 text-sm text-slate-500">
            {isManager ? stockEffect : "Waiting for a manager to approve this order."}
          </p>
        )}
        {order.status === "approved" && (
          <p className="mt-4 text-sm text-slate-500">Approved orders are locked and cannot be edited.</p>
        )}
      </Card>

      <Card className="mb-6 grid grid-cols-2 gap-6 md:grid-cols-4">
        <Info label="Created By" value={order.created_by} />
        <Info label="Created On" value={formatDate(order.created_at)} />
        <Info label="Approved By" value={order.approved_by} />
        <Info label="Approved On" value={order.approved_at && formatDate(order.approved_at)} />
      </Card>

      <Table columns={columns} rows={order.items} />
      <div className="mt-4 flex justify-end text-lg font-semibold text-slate-900">
        Total: {formatMoney(order.total)}
      </div>
    </div>
  );
}
