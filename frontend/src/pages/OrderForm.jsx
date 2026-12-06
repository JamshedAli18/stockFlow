import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api, { errorMessage } from "../api";
import { ORDER_TYPES } from "../config";
import { Alert, Button, Card, Input, PageHeader, Select, formatMoney } from "../components/ui";

const EMPTY_LINE = { product_id: "", qty: 1, rate: "" };

export default function OrderForm({ type }) {
  const cfg = ORDER_TYPES[type];
  const { id } = useParams();          // present only when editing
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [parties, setParties] = useState([]);
  const [products, setProducts] = useState([]);
  const [partyId, setPartyId] = useState("");
  const [lines, setLines] = useState([EMPTY_LINE]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get(cfg.partyEndpoint, { params: { size: 100 } }).then((res) => setParties(res.data.items));
    api.get("/products", { params: { size: 100 } }).then((res) => setProducts(res.data.items));

    if (isEdit) {
      api.get(`${cfg.endpoint}/${id}`)
        .then(({ data }) => {
          if (data.status !== "draft") setError("Only draft orders can be edited.");
          setPartyId(data.party_id);
          setLines(data.items.map((i) => ({ product_id: i.product_id, qty: i.qty, rate: i.rate })));
        })
        .catch((err) => setError(errorMessage(err)));
    }
  }, [id]);

  const findProduct = (productId) => products.find((p) => p.id === Number(productId));

  function updateLine(index, field, value) {
    setLines(lines.map((line, i) => {
      if (i !== index) return line;
      const updated = { ...line, [field]: value };
      // picking a product fills in its default price
      if (field === "product_id") updated.rate = findProduct(value)?.unit_price ?? "";
      return updated;
    }));
  }

  const addLine = () => setLines([...lines, EMPTY_LINE]);
  const removeLine = (index) => setLines(lines.filter((_, i) => i !== index));
  const lineAmount = (line) => Number(line.qty || 0) * Number(line.rate || 0);
  const total = lines.reduce((sum, line) => sum + lineAmount(line), 0);

  async function save(submitAfterSave) {
    setError("");
    if (!partyId) return setError(`Please select a ${cfg.partyLabel.toLowerCase()}.`);
    if (lines.some((l) => !l.product_id)) return setError("Please select a product on every line.");

    const body = {
      [cfg.partyField]: Number(partyId),
      items: lines.map((l) => ({ product_id: Number(l.product_id), qty: Number(l.qty), rate: Number(l.rate) })),
    };

    setSaving(true);
    try {
      const { data } = isEdit
        ? await api.put(`${cfg.endpoint}/${id}`, body)
        : await api.post(cfg.endpoint, body);
      if (submitAfterSave) await api.post(`${cfg.endpoint}/${data.id}/submit`);
      navigate(`${cfg.endpoint}/${data.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <div className="max-w-5xl">
      <PageHeader
        title={isEdit ? `Edit ${cfg.single} #${id}` : `New ${cfg.single}`}
        subtitle="Orders stay as Draft until they are submitted for approval"
      />
      <Alert message={error} />

      <Card className="mb-6">
        <Select label={cfg.partyLabel} className="max-w-md" value={partyId} onChange={(e) => setPartyId(e.target.value)}>
          <option value="">Select {cfg.partyLabel.toLowerCase()}...</option>
          {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </Card>

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Items</h2>
          <Button variant="secondary" onClick={addLine}>+ Add Item</Button>
        </div>

        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-slate-600">
              <th className="pb-2 font-medium">Product</th>
              <th className="w-28 pb-2 font-medium">Qty</th>
              <th className="w-36 pb-2 font-medium">Rate (Rs)</th>
              <th className="w-36 pb-2 text-right font-medium">Amount</th>
              <th className="w-10"></th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => {
              const product = findProduct(line.product_id);
              const notEnough = type === "sales" && product && Number(line.qty) > product.stock_qty;
              return (
                <tr key={index} className="border-b border-slate-100 align-top">
                  <td className="py-3 pr-3">
                    <Select value={line.product_id} onChange={(e) => updateLine(index, "product_id", e.target.value)}>
                      <option value="">Select product...</option>
                      {products.map((p) => <option key={p.id} value={p.id}>{p.sku} - {p.name}</option>)}
                    </Select>
                    {product && (
                      <p className={`mt-1 text-xs ${notEnough ? "text-red-600" : "text-slate-500"}`}>
                        In stock: {product.stock_qty}{notEnough && " - not enough for this order"}
                      </p>
                    )}
                  </td>
                  <td className="py-3 pr-3">
                    <Input type="number" min="1" value={line.qty} onChange={(e) => updateLine(index, "qty", e.target.value)} />
                  </td>
                  <td className="py-3 pr-3">
                    <Input type="number" min="0" step="0.01" value={line.rate} onChange={(e) => updateLine(index, "rate", e.target.value)} />
                  </td>
                  <td className="py-3 pt-5 text-right font-medium">{formatMoney(lineAmount(line))}</td>
                  <td className="py-3 pt-5 text-right">
                    {lines.length > 1 && (
                      <button onClick={() => removeLine(index)} className="text-lg leading-none text-slate-400 hover:text-red-600">&times;</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="mt-4 flex justify-end text-lg font-semibold text-slate-900">
          Total: {formatMoney(total)}
        </div>
      </Card>

      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
        <Button variant="secondary" disabled={saving} onClick={() => save(false)}>Save as Draft</Button>
        <Button disabled={saving} onClick={() => save(true)}>Save & Submit</Button>
      </div>
    </div>
  );
}
