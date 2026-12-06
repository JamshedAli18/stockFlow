import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { errorMessage } from "../api";
import { ORDER_TYPES } from "../config";
import {
  Alert, Badge, Button, Input, PageHeader, Pagination, Select, Table, formatDate, formatMoney,
} from "../components/ui";

const PAGE_SIZE = 10;

export default function Orders({ type }) {
  const cfg = ORDER_TYPES[type];
  const navigate = useNavigate();

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [parties, setParties] = useState([]);
  const [status, setStatus] = useState("");
  const [partyId, setPartyId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.get(cfg.partyEndpoint, { params: { size: 100 } }).then((res) => setParties(res.data.items));
  }, []);

  useEffect(() => {
    const params = { page, size: PAGE_SIZE };
    if (status) params.status = status;
    if (partyId) params.party_id = partyId;
    if (dateFrom) params.date_from = dateFrom;
    if (dateTo) params.date_to = dateTo;
    api.get(cfg.endpoint, { params })
      .then((res) => { setRows(res.data.items); setTotal(res.data.total); })
      .catch((err) => setError(errorMessage(err)));
  }, [page, status, partyId, dateFrom, dateTo]);

  function clearFilters() {
    setStatus(""); setPartyId(""); setDateFrom(""); setDateTo(""); setPage(1);
  }

  const columns = [
    { key: "id", label: "Order #", render: (o) => <span className="font-medium text-slate-900">#{o.id}</span> },
    { key: "party_name", label: cfg.partyLabel },
    { key: "items", label: "Items", render: (o) => `${o.items.length} item(s)` },
    { key: "total", label: "Total", render: (o) => <span className="font-medium">{formatMoney(o.total)}</span> },
    { key: "status", label: "Status", render: (o) => <Badge value={o.status} /> },
    { key: "created_by", label: "Created By" },
    { key: "created_at", label: "Date", render: (o) => formatDate(o.created_at) },
  ];

  return (
    <div>
      <PageHeader
        title={cfg.title}
        subtitle="Draft -> Submitted -> Approved / Cancelled"
        action={<Button onClick={() => navigate(`${cfg.endpoint}/new`)}>+ New {cfg.single}</Button>}
      />
      <Alert message={error} />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Select label="Status" className="w-40" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All</option>
          <option value="draft">Draft</option>
          <option value="submitted">Submitted</option>
          <option value="approved">Approved</option>
          <option value="cancelled">Cancelled</option>
        </Select>
        <Select label={cfg.partyLabel} className="w-56" value={partyId} onChange={(e) => { setPartyId(e.target.value); setPage(1); }}>
          <option value="">All</option>
          {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
        <Input label="From" type="date" className="w-40" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} />
        <Input label="To" type="date" className="w-40" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} />
        <Button variant="secondary" onClick={clearFilters}>Clear</Button>
      </div>

      <Table columns={columns} rows={rows} onRowClick={(o) => navigate(`${cfg.endpoint}/${o.id}`)} />
      <Pagination page={page} size={PAGE_SIZE} total={total} onChange={setPage} />
    </div>
  );
}
