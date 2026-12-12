import { useEffect, useMemo, useState } from "react";
import { api } from "./api";
import DataTable from "./DataTable";

const emptyForm = {
  restaurant_id: "",
  user_id: "",
  rating: 5,
  visit_date: "",
  spend_per_person: "",
};

export default function ReviewsPage() {
  const [lookups, setLookups] = useState({ restaurants: [], users: [], cuisines: [] });
  const [reviews, setReviews] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");

  // Dropdown data and the review list both come from the database
  useEffect(() => {
    api("/api/lookups").then(setLookups).catch((e) => setError(e.message));
    loadReviews();
  }, []);

  function loadReviews() {
    api("/api/reviews").then(setReviews).catch((e) => setError(e.message));
  }

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      const url = editingId ? `/api/reviews/${editingId}` : "/api/reviews";
      const method = editingId ? "PUT" : "POST";
      await api(url, { method, body: JSON.stringify(form) });
      setForm(emptyForm);
      setEditingId(null);
      loadReviews();
    } catch (err) {
      setError(err.message);
    }
  }

  async function startEdit(id) {
    try {
      const review = await api(`/api/reviews/${id}`);
      setForm({ ...review, spend_per_person: review.spend_per_person ?? "" });
      setEditingId(id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Delete this review?")) return;
    try {
      await api(`/api/reviews/${id}`, { method: "DELETE" });
      loadReviews();
    } catch (err) {
      setError(err.message);
    }
  }

  function cancelEdit() {
    setForm(emptyForm);
    setEditingId(null);
  }

  // Column keys must match the JSON keys returned by /api/reviews
  const columns = useMemo(
    () => [
      { accessorKey: "review_id", header: "ID" },
      { accessorKey: "restaurant", header: "Restaurant" },
      { accessorKey: "username", header: "Reviewer" },
      { accessorKey: "rating", header: "Rating" },
      { accessorKey: "visit_date", header: "Date" },
      {
        id: "spend",
        header: "Spend",
        accessorFn: (r) => (r.spend_per_person == null ? null : Number(r.spend_per_person)),
        cell: (info) => {
          const v = info.getValue();
          return v == null ? "" : `$${v.toFixed(2)}`;
        },
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <>
            <button onClick={() => startEdit(row.original.review_id)} className="rounded-md bg-blue-400 px-3 py-1 m-1 text-white hover:bg-blue-500">Edit</button>
            <button onClick={() => handleDelete(row.original.review_id)} className="rounded-md bg-red-400 px-3 py-1 m-1 text-white hover:bg-red-500">Delete</button>
          </>
        ),
      },
    ],
    []
  );

  return (
    <div>

      <form onSubmit={handleSubmit} className="rounded-lg border border-gray-300 p-2 m-6">
        <div className="flex flex-wrap items-center gap-3">
          <select name="restaurant_id" value={form.restaurant_id} onChange={handleChange} required className="rounded-md border border-gray-300 px-3 py-2">
            <option value="">Select restaurant</option>
            {lookups.restaurants.map((r) => (
              <option key={r.restaurant_id} value={r.restaurant_id}>{r.name}</option>
            ))}
          </select>

          <select name="user_id" value={form.user_id} onChange={handleChange} required className="rounded-md border border-gray-300 px-3 py-2">
            <option value="">Select reviewer</option>
            {lookups.users.map((u) => (
              <option key={u.user_id} value={u.user_id}>{u.username}</option>
            ))}
          </select>

          <input type="number" name="rating" min="1" max="5"
                value={form.rating} onChange={handleChange} required className="rounded-md border border-gray-300 px-3 py-2" />
          <input type="date" name="visit_date"
                value={form.visit_date} onChange={handleChange} required className="rounded-md border border-gray-300 px-3 py-2" />
          <input type="number" name="spend_per_person" step="0.01" placeholder="Spend per person"
                value={form.spend_per_person} onChange={handleChange} className="rounded-md border border-gray-300 px-3 py-2" />
        
          <div className="ml-auto flex gap-2">
            <button type="submit" className="rounded-md bg-blue-400 px-3 py-1 text-white hover:bg-blue-500">{editingId ? "Save changes" : "Add review"}</button>
            {editingId && <button type="button" onClick={cancelEdit} className="rounded-md bg-gray-400 px-3 py-1 text-white hover:bg-gray-500">Cancel</button>}
          </div>
        </div>
      </form>

      <DataTable data={reviews} columns={columns} />
    </div>
  );
}