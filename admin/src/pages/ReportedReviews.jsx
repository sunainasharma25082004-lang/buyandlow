import React, { useEffect, useState } from 'react';
import { getReviewReports, dismissReviewReport, deleteReview } from '../api';

const REASON_LABELS = {
  spam: 'Spam',
  offensive: 'Offensive or abusive',
  harassment: 'Harassment',
  false_information: 'False information',
  other: 'Other',
};

const ReportedReviews = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);

  const fetchReports = () => {
    setLoading(true);
    getReviewReports()
      .then((res) => setReports(Array.isArray(res.data) ? res.data : []))
      .catch(() => setReports([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchReports(); }, []);

  const handleDeleteReview = async (report) => {
    const reviewId = report.review?._id;
    if (!reviewId) return;
    if (!window.confirm('Delete this review permanently? All reports on it will be removed too.')) return;
    setBusy(report._id);
    try {
      await deleteReview(reviewId);
      fetchReports();
    } catch (err) {
      alert(err?.response?.data?.message || 'Could not delete review');
    } finally {
      setBusy(null);
    }
  };

  const handleDismiss = async (report) => {
    setBusy(report._id);
    try {
      await dismissReviewReport(report._id);
      setReports((prev) => prev.filter((r) => r._id !== report._id));
    } catch (err) {
      alert(err?.response?.data?.message || 'Could not dismiss report');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reported Reviews</h1>
          <p className="page-subtitle">{reports.length} open reports from app users</p>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          {loading ? (
            <div className="loading-state">Loading reports...</div>
          ) : reports.length === 0 ? (
            <div className="empty-state">No reported reviews.</div>
          ) : (
            <div className="table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Reported</th>
                    <th>Reason</th>
                    <th>Reported by</th>
                    <th>Review author</th>
                    <th>Product</th>
                    <th>Review</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((r) => (
                    <tr key={r._id}>
                      <td>{new Date(r.createdAt).toLocaleString('en-IN')}</td>
                      <td>
                        <strong>{REASON_LABELS[r.reason] || r.reason}</strong>
                        {r.details ? <div className="text-muted">{r.details}</div> : null}
                      </td>
                      <td>
                        {r.reporter?.name || 'Deleted user'}
                        <div className="text-muted">{r.reporter?.email || ''}</div>
                      </td>
                      <td>
                        {r.review?.user?.name || r.review?.userName || '—'}
                        <div className="text-muted">{r.review?.user?.email || ''}</div>
                      </td>
                      <td>{r.review?.product?.name || '—'}</td>
                      <td style={{ maxWidth: 320 }}>
                        {r.review ? (
                          <>
                            <div>{'★'.repeat(r.review.rating || 0)}</div>
                            <div>{r.review.comment || <span className="text-muted">No text</span>}</div>
                          </>
                        ) : (
                          <span className="text-muted">Review already deleted</span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          {r.review ? (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={busy === r._id}
                              onClick={() => handleDeleteReview(r)}
                            >
                              Delete review
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            disabled={busy === r._id}
                            onClick={() => handleDismiss(r)}
                          >
                            Dismiss
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReportedReviews;
