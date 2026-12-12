import { useState } from "react";
import ReviewsPage from "./ReviewsPage";
import ReportPage from "./ReportPage";

export default function App() {
  const [page, setPage] = useState("reviews");
  return (
    <div style={{ padding: 20 }}>
      <h1>Restaurant Reviewer</h1>
      <nav style={{ marginBottom: 16 }}>
        <button onClick={() => setPage("reviews")} className="rounded-md bg-blue-400 px-3 py-1 m-2 text-white hover:bg-blue-500">Reviews</button>
        <button onClick={() => setPage("report")} className="rounded-md bg-blue-400 px-3 py-1 m-2 text-white hover:bg-blue-500">Statistics</button>
      </nav>
      {page === "reviews" ? <ReviewsPage /> : <ReportPage />}
    </div>
  );
}