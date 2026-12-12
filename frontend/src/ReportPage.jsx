import { useEffect, useState } from "react";
import { api } from "./api";
import DataTable from "./DataTable";

const emptyFilters = {
  from: "",
  to: "",
  cuisine_id: "",
  user_id: "",
  min_avg: "",
  min_reviews: "",
  sort: "avg_rating",
};

const columns = [
  { accessorKey: "restaurant", header: "Restaurant" },
  { accessorKey: "cuisine", header: "Cuisine" },
  { accessorKey: "review_count", header: "Reviews" },
  {
    id: "avg_rating",
    header: "Avg rating",
    accessorFn: (r) => Number(r.avg_rating),
    cell: (info) => info.getValue().toFixed(2),
  },
  {
    id: "avg_spend",
    header: "Avg spend",
    accessorFn: (r) => (r.avg_spend == null ? null : Number(r.avg_spend)),
    cell: (info) => {
      const v = info.getValue();
      return v == null ? "" : `$${v.toFixed(2)}`;
    },
  },
];

const inputClass = "rounded-md border border-gray-300 px-3 py-2";

function StatCard({ label, value }) {
  return (
    <div className="rounded-lg border border-gray-300 px-4 py-3 min-w-40">
      <div className="text-sm text-gray-500">{label}</div>
      <div className="text-2xl font-semibold">{value}</div>
    </div>
  );
}

export default function ReportPage() {
  const [lookups, setLookups] = useState({ cuisines: [], users: [] });
  const [filters, setFilters] = useState(emptyFilters);
  const [report, setReport] = useState({ summary: null, restaurants: [] });
  const [error, setError] = useState("");

  // Dropdown options come from the database
  useEffect(() => {
    api("/api/lookups").then(setLookups).catch((e) => setError(e.message));
    runReport(emptyFilters);
  }, []);

  function handleChange(e) {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  }

  function runReport(f = filters) {
    setError("");
    // Only send filters the user actually filled in
    const params = new URLSearchParams();
    Object.entries(f).forEach(([key, value]) => {
      if (value !== "") params.append(key, value);
    });
    api(`/api/report?${params.toString()}`)
      .then(setReport)
      .catch((e) => setError(e.message));
  }

  function handleSubmit(e) {
    e.preventDefault();
    runReport();
  }

  function handleReset() {
    setFilters(emptyFilters);
    runReport(emptyFilters);
  }

  const s = report.summary;

  return (
    <div>
      {error && <p className="m-6 text-red-500">{error}</p>}

      <form onSubmit={handleSubmit} className="rounded-lg border border-gray-300 p-2 m-6">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-gray-600">
            From
            <input type="date" name="from" value={filters.from}
                   onChange={handleChange} className={inputClass} />
          </label>
          <label className="flex items-center gap-2 text-gray-600">
            To
            <input type="date" name="to" value={filters.to}
                   onChange={handleChange} className={inputClass} />
          </label>

          <select name="cuisine_id" value={filters.cuisine_id} onChange={handleChange} className={inputClass}>
            <option value="">All cuisines</option>
            {lookups.cuisines.map((c) => (
              <option key={c.cuisine_id} value={c.cuisine_id}>{c.name}</option>
            ))}
          </select>

          <select name="user_id" value={filters.user_id} onChange={handleChange} className={inputClass}>
            <option value="">All reviewers</option>
            {lookups.users.map((u) => (
              <option key={u.user_id} value={u.user_id}>{u.username}</option>
            ))}
          </select>

          <input type="number" name="min_avg" min="1" max="5" step="0.1"
                 placeholder="Min avg rating" value={filters.min_avg}
                 onChange={handleChange} className={`${inputClass} w-40`} />
          <input type="number" name="min_reviews" min="1"
                 placeholder="Min # reviews" value={filters.min_reviews}
                 onChange={handleChange} className={`${inputClass} w-40`} />

          <select name="sort" value={filters.sort} onChange={handleChange} className={inputClass}>
            <option value="avg_rating">Sort: avg rating</option>
            <option value="review_count">Sort: review count</option>
            <option value="avg_spend">Sort: avg spend</option>
          </select>

          <div className="ml-auto flex gap-2">
            <button type="submit" className="rounded-md bg-blue-400 px-3 py-1 text-white hover:bg-blue-500">
              Run report
            </button>
            <button type="button" onClick={handleReset} className="rounded-md bg-gray-400 px-3 py-1 text-white hover:bg-gray-500">
              Reset
            </button>
          </div>
        </div>
      </form>

      {s && (
        <div className="flex flex-wrap gap-3 m-6">
          <StatCard label="Restaurants covered" value={s.restaurants_covered} />
          <StatCard label="Total reviews" value={s.total_reviews} />
          <StatCard label="Average rating" value={s.avg_rating ?? "n/a"} />
          <StatCard label="Avg spend per person" value={s.avg_spend == null ? "n/a" : `$${s.avg_spend}`} />
          <StatCard label="Rated 4+ stars" value={s.pct_4plus == null ? "n/a" : `${s.pct_4plus}%`} />
        </div>
      )}

      <DataTable data={report.restaurants} columns={columns} />
    </div>
  );
}