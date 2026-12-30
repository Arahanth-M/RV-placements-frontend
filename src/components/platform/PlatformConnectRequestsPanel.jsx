import { useCallback, useEffect, useState } from "react";
import { platformAdminAPI } from "../../utils/api";
import { formatReportTime } from "./PlatformReportedQuestionBanner.jsx";

const PAGE_SIZE = 20;

export default function PlatformConnectRequestsPanel() {
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState({ requests: [], total: 0, page: 1, limit: PAGE_SIZE });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: payload } = await platformAdminAPI.getConnectRequests({
        params: { page, limit: PAGE_SIZE },
      });
      setData({
        requests: Array.isArray(payload?.requests) ? payload.requests : [],
        total: Number(payload?.total) || 0,
        page: Number(payload?.page) || page,
        limit: Number(payload?.limit) || PAGE_SIZE,
      });
    } catch (err) {
      setError(err?.response?.data?.error || "Could not load connect requests.");
      setData({ requests: [], total: 0, page, limit: PAGE_SIZE });
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <p className="text-sm text-theme-secondary">
        Students who asked to connect with people at a company. Contact them and the company
        contacts outside this website, then follow up by mail.
      </p>

      {error ? (
        <div className="rounded-xl border border-red-700 bg-red-900/30 p-4 text-sm text-red-200">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          <div className="h-24 shimmer-box rounded-2xl" />
          <div className="h-24 shimmer-box rounded-2xl" />
        </div>
      ) : data.requests.length === 0 ? (
        <p className="rounded-2xl border border-theme bg-theme-card p-6 text-center text-sm text-theme-secondary">
          No connect requests yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {data.requests.map((row) => (
            <li
              key={row.id}
              className="rounded-2xl border border-theme bg-theme-card p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-theme-primary">
                    {row.username || "Student"}
                    {row.email ? (
                      <span className="font-normal text-theme-secondary"> ({row.email})</span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-sm text-theme-secondary">
                    Company: {row.companyName || "Company"}
                  </p>
                </div>
                <span className="text-xs text-theme-muted">
                  {formatReportTime(row.requestedAt)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-center gap-3 text-sm text-theme-secondary">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-theme px-3 py-1.5 hover:bg-theme-hero disabled:opacity-50"
          >
            Previous
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-theme px-3 py-1.5 hover:bg-theme-hero disabled:opacity-50"
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
