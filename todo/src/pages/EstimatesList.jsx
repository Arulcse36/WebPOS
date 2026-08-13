// pages/EstimatesList.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { formatCurrency } from '../utils/formatters';
import { handlePrintBill } from '../utils/printBill';

const API = `${import.meta.env.VITE_API_URL}`;

// Local formatDate function
const formatDate = (date) => {
  if (!date) return 'N/A';
  const d = new Date(date);
  if (isNaN(d.getTime())) return 'N/A';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
};

const EstimatesList = () => {
  const navigate = useNavigate();
  const [estimates, setEstimates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState({
    status: '',
    search: '',
    startDate: '',
    endDate: ''
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 0
  });
  const [summary, setSummary] = useState({
    totalEstimates: 0,
    totalAmount: 0,
    convertedCount: 0,
    convertedAmount: 0,
    acceptedCount: 0,
    acceptedAmount: 0
  });

  const companyId = localStorage.getItem('companyId');

  // ─── Fetch Estimates ──────────────────────────────────────────────────────
  const fetchEstimates = useCallback(async () => {
    if (!companyId) return;
    
    setLoading(true);
    try {
      const params = {
        companyId,
        page: pagination.page,
        limit: pagination.limit
      };
      
      if (filter.status) params.status = filter.status;
      if (filter.startDate) params.startDate = filter.startDate;
      if (filter.endDate) params.endDate = filter.endDate;
      if (filter.search) params.search = filter.search;
      
      const res = await axios.get(`${API}/estimates`, { params });
      
      if (res.data.success) {
        setEstimates(res.data.estimates);
        setPagination(prev => ({
          ...prev,
          total: res.data.pagination.total,
          pages: res.data.pagination.pages
        }));
      }
    } catch (error) {
      console.error("Fetch estimates error:", error);
      alert("Failed to fetch estimates: " + (error.response?.data?.message || error.message));
    } finally {
      setLoading(false);
    }
  }, [companyId, pagination.page, pagination.limit, filter.status, filter.search, filter.startDate, filter.endDate]);

  // ─── Fetch Report ─────────────────────────────────────────────────────────
  const fetchReport = useCallback(async () => {
    if (!companyId) return;
    
    try {
      const params = { companyId };
      if (filter.startDate) params.startDate = filter.startDate;
      if (filter.endDate) params.endDate = filter.endDate;
      if (filter.status) params.status = filter.status;
      
      const res = await axios.get(`${API}/estimates/report`, { params });
      
      if (res.data.success) {
        setSummary(res.data.summary);
      }
    } catch (error) {
      console.error("Fetch report error:", error);
    }
  }, [companyId, filter.startDate, filter.endDate, filter.status]);

  // ─── Initial Load ─────────────────────────────────────────────────────────
  useEffect(() => {
    fetchEstimates();
    fetchReport();
  }, [fetchEstimates, fetchReport]);

  // ─── Handle Status Change ────────────────────────────────────────────────
  const handleStatusChange = async (id, newStatus) => {
    if (!window.confirm(`Change status to ${newStatus.toUpperCase()}?`)) return;
    
    try {
      await axios.patch(`${API}/estimates/${id}/status`, 
        { status: newStatus },
        { params: { companyId } }
      );
      fetchEstimates();
      fetchReport();
    } catch (error) {
      console.error("Update status error:", error);
      alert("Failed to update status: " + (error.response?.data?.message || error.message));
    }
  };

  // ─── Handle Convert to Bill ──────────────────────────────────────────────
  const handleConvertToBill = (estimateId) => {
    navigate(`/RetailPos?estimateId=${estimateId}`);
  };

  // ─── Handle View Bill - Using handlePrintBill ──────────────────────────
  const handleViewBill = (billId) => {
    if (!billId) {
      alert('No bill ID found for this estimate.');
      return;
    }
    
    console.log('Viewing/Printing bill with ID:', billId);
    
    // Use the same print bill function from Reports
    handlePrintBill(billId);
  };

  // ─── Handle Delete ────────────────────────────────────────────────────────
  const handleDelete = async (id) => {
    if (!window.confirm('Delete this estimate? This action cannot be undone.')) return;
    
    try {
      await axios.delete(`${API}/estimates/${id}`, { params: { companyId } });
      fetchEstimates();
      fetchReport();
    } catch (error) {
      console.error("Delete error:", error);
      alert("Failed to delete estimate: " + (error.response?.data?.message || error.message));
    }
  };

  // ─── Handle Print Estimate ────────────────────────────────────────────────
  const handlePrintEstimate = (estimate) => {
    const printWindow = window.open('', '_blank', 'width=800,height=600');
    if (!printWindow) {
      alert('Please allow popups to print the estimate.');
      return;
    }

    const itemsHtml = estimate.items.map((item, idx) => `
      <tr>
        <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: center;">${idx + 1}</td>
        <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${item.productName}</td>
        <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: center;">${item.quantity} ${item.uom || 'NOS'}</td>
        <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: right;">₹${Number(item.price).toFixed(2)}</td>
        <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: right;">₹${Number(item.total).toFixed(2)}</td>
      </tr>
    `).join('');

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Estimate #${estimate.estimateNumber}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 40px; color: #1f2937; }
            .header { text-align: center; border-bottom: 2px solid #6366f1; padding-bottom: 20px; margin-bottom: 20px; }
            .header h1 { font-size: 24px; margin: 0; color: #4f46e5; }
            .header p { margin: 5px 0; color: #6b7280; }
            .info { display: flex; justify-content: space-between; margin-bottom: 20px; }
            .info-item { margin-bottom: 5px; }
            .info-item strong { color: #4b5563; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th { background-color: #f3f4f6; padding: 10px; text-align: left; font-size: 12px; text-transform: uppercase; color: #6b7280; }
            td { padding: 10px; border-bottom: 1px solid #e5e7eb; }
            .totals { margin-top: 20px; text-align: right; }
            .totals p { margin: 5px 0; }
            .grand-total { font-size: 18px; font-weight: bold; color: #4f46e5; }
            .footer { margin-top: 40px; text-align: center; color: #9ca3af; font-size: 12px; border-top: 1px solid #e5e7eb; padding-top: 20px; }
            .status-badge {
              display: inline-block;
              padding: 4px 12px;
              border-radius: 9999px;
              font-size: 12px;
              font-weight: 600;
              background: #e5e7eb;
              color: #374151;
            }
            .status-badge.converted { background: #e9d5ff; color: #6b21a8; }
            .status-badge.accepted { background: #d1fae5; color: #065f46; }
            .status-badge.sent { background: #bfdbfe; color: #1e40af; }
            .status-badge.rejected { background: #fecaca; color: #991b1b; }
            .status-badge.expired { background: #fde68a; color: #92400e; }
            @media print {
              body { padding: 20px; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>📋 Estimate #${estimate.estimateNumber}</h1>
            ${estimate.billNumber ? `<p><strong>Converted to Bill:</strong> #${estimate.billNumber}</p>` : ''}
            <p>Date: ${formatDate(estimate.estimateDate)}</p>
            <p>Status: <span class="status-badge ${estimate.status}">${estimate.status.toUpperCase()}</span></p>
          </div>

          <div class="info">
            <div>
              <div class="info-item"><strong>Customer:</strong> ${estimate.customerName || 'Walk-in Customer'}</div>
              ${estimate.customerPhone ? `<div class="info-item"><strong>Phone:</strong> ${estimate.customerPhone}</div>` : ''}
              ${estimate.customerEmail ? `<div class="info-item"><strong>Email:</strong> ${estimate.customerEmail}</div>` : ''}
            </div>
            <div>
              <div class="info-item"><strong>Rate Type:</strong> ${(estimate.rateType || 'retail').toUpperCase()}</div>
              ${estimate.validUntil ? `<div class="info-item"><strong>Valid Until:</strong> ${formatDate(estimate.validUntil)}</div>` : ''}
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="text-align: center;">#</th>
                <th style="text-align: left;">Product</th>
                <th style="text-align: center;">Qty</th>
                <th style="text-align: right;">Price</th>
                <th style="text-align: right;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHtml}
            </tbody>
          </table>

          <div class="totals">
            <p>Subtotal: ₹${Number(estimate.subtotal || 0).toFixed(2)}</p>
            ${estimate.discount > 0 ? `<p>Discount (${estimate.discount}%): -₹${Number(estimate.discountAmount || 0).toFixed(2)}</p>` : ''}
            <p class="grand-total">Total: ₹${Number(estimate.total || 0).toFixed(2)}</p>
          </div>

          ${estimate.notes ? `<div style="margin-top: 20px; padding: 15px; background: #f9fafb; border-radius: 8px;"><strong>Notes:</strong> ${estimate.notes}</div>` : ''}

          <div class="footer">
            <p>This is a computer-generated estimate. Please verify all details.</p>
            <p>Generated on: ${new Date().toLocaleString('en-IN')}</p>
          </div>

          <div class="no-print" style="text-align: center; margin-top: 20px;">
            <button onclick="window.print()" style="padding: 10px 20px; background: #4f46e5; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 14px;">
              🖨️ Print Estimate
            </button>
            <button onclick="window.close()" style="padding: 10px 20px; background: #6b7280; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 14px; margin-left: 10px;">
              ✕ Close
            </button>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // ─── Get Status Badge Class ──────────────────────────────────────────────
  const getStatusBadge = (status) => {
    const badges = {
      draft: 'bg-gray-200 text-gray-800',
      sent: 'bg-blue-200 text-blue-800',
      accepted: 'bg-green-200 text-green-800',
      rejected: 'bg-red-200 text-red-800',
      expired: 'bg-yellow-200 text-yellow-800',
      converted: 'bg-purple-200 text-purple-800'
    };
    return badges[status] || badges.draft;
  };

  // ─── Handle Export to CSV ─────────────────────────────────────────────────
  const handleExportCSV = () => {
    if (estimates.length === 0) {
      alert('No estimates to export.');
      return;
    }

    const headers = ['Estimate #', 'Customer', 'Total', 'Status', 'Date', 'Bill #'];
    const rows = estimates.map(e => [
      e.estimateNumber,
      e.customer?.name || 'Walk-in Customer',
      Number(e.total).toFixed(2),
      e.status.toUpperCase(),
      formatDate(e.estimateDate),
      e.billNumber || '-'
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `estimates_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 p-4 md:p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">📋 Estimates</h1>
            <p className="text-sm text-gray-500 mt-1">Manage all your estimates and convert them to bills</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleExportCSV}
              className="bg-gray-200 text-gray-700 px-4 py-2 rounded-xl hover:bg-gray-300 transition-colors flex items-center gap-2"
            >
              📊 Export CSV
            </button>
            <button
              onClick={() => navigate('/RetailPos?mode=estimate')}
              className="bg-emerald-600 text-white px-4 py-2 rounded-xl hover:bg-emerald-700 transition-colors flex items-center gap-2"
            >
              <span>+ New Estimate</span>
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
            <div className="text-sm text-gray-600">Total Estimates</div>
            <div className="text-2xl font-bold text-gray-900">{summary.totalEstimates}</div>
          </div>
          <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
            <div className="text-sm text-gray-600">Total Amount</div>
            <div className="text-2xl font-bold text-emerald-700">{formatCurrency(summary.totalAmount)}</div>
          </div>
          <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
            <div className="text-sm text-gray-600">Converted to Bills</div>
            <div className="text-2xl font-bold text-purple-700">{summary.convertedCount}</div>
          </div>
          <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
            <div className="text-sm text-gray-600">Accepted Estimates</div>
            <div className="text-2xl font-bold text-blue-700">{summary.acceptedCount}</div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 mb-6">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="flex-1 min-w-[150px]">
              <label className="block text-xs font-medium text-gray-700 mb-1">Search</label>
              <input
                type="text"
                placeholder="Search by number or customer..."
                className="w-full p-2 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                value={filter.search}
                onChange={(e) => setFilter(prev => ({ ...prev, search: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setPagination(prev => ({ ...prev, page: 1 }));
                    fetchEstimates();
                    fetchReport();
                  }
                }}
              />
            </div>
            <div className="w-[150px]">
              <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
              <select
                className="w-full p-2 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                value={filter.status}
                onChange={(e) => setFilter(prev => ({ ...prev, status: e.target.value }))}
              >
                <option value="">All</option>
                <option value="draft">Draft</option>
                <option value="sent">Sent</option>
                <option value="accepted">Accepted</option>
                <option value="rejected">Rejected</option>
                <option value="expired">Expired</option>
                <option value="converted">Converted</option>
              </select>
            </div>
            <div className="w-[180px]">
              <label className="block text-xs font-medium text-gray-700 mb-1">From Date</label>
              <input
                type="date"
                className="w-full p-2 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                value={filter.startDate}
                onChange={(e) => setFilter(prev => ({ ...prev, startDate: e.target.value }))}
              />
            </div>
            <div className="w-[180px]">
              <label className="block text-xs font-medium text-gray-700 mb-1">To Date</label>
              <input
                type="date"
                className="w-full p-2 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                value={filter.endDate}
                onChange={(e) => setFilter(prev => ({ ...prev, endDate: e.target.value }))}
              />
            </div>
            <button
              onClick={() => {
                setPagination(prev => ({ ...prev, page: 1 }));
                fetchEstimates();
                fetchReport();
              }}
              className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors h-[40px]"
            >
              Apply Filters
            </button>
            <button
              onClick={() => {
                setFilter({ status: '', search: '', startDate: '', endDate: '' });
                setPagination(prev => ({ ...prev, page: 1 }));
                fetchEstimates();
                fetchReport();
              }}
              className="bg-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-300 transition-colors h-[40px]"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-700 uppercase tracking-wider">#</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-700 uppercase tracking-wider">Estimate Number</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-700 uppercase tracking-wider">Customer</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-700 uppercase tracking-wider">Amount</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-gray-700 uppercase tracking-wider">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-700 uppercase tracking-wider">Date</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-gray-700 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="7" className="text-center py-8 text-gray-500">
                      <div className="flex items-center justify-center gap-2">
                        <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                        Loading estimates...
                      </div>
                    </td>
                  </tr>
                ) : estimates.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="text-center py-12">
                      <div className="text-6xl mb-4">📋</div>
                      <p className="text-gray-500 font-medium">No estimates found</p>
                      <p className="text-gray-400 text-sm mt-1">Create your first estimate from the Retail POS</p>
                      <button
                        onClick={() => navigate('/RetailPos?mode=estimate')}
                        className="mt-4 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors"
                      >
                        + New Estimate
                      </button>
                    </td>
                  </tr>
                ) : (
                  estimates.map((estimate, idx) => (
                    <tr key={estimate._id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {(pagination.page - 1) * pagination.limit + idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-gray-900 text-sm">
                          {estimate.estimateNumber}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-800">
                        {estimate.customer?.name || 'Walk-in Customer'}
                        {estimate.customer?.phone && (
                          <span className="text-xs text-gray-500 ml-2">📞 {estimate.customer.phone}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-gray-900">
                        {formatCurrency(estimate.total)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadge(estimate.status)}`}>
                          {estimate.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {formatDate(estimate.estimateDate)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1 flex-wrap">
                          {/* Status Update Dropdown - Hidden for converted */}
                          {estimate.status !== 'converted' && (
                            <select
                              value={estimate.status}
                              onChange={(e) => handleStatusChange(estimate._id, e.target.value)}
                              className="text-xs border border-gray-300 rounded-lg px-2 py-1 bg-white text-gray-700 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                            >
                              <option value="draft">Draft</option>
                              <option value="sent">Sent</option>
                              <option value="accepted">Accepted</option>
                              <option value="rejected">Rejected</option>
                              <option value="expired">Expired</option>
                            </select>
                          )}
                          
                          {/* Convert Button - Only show if not converted */}
                          {estimate.status !== 'converted' ? (
                            <button
                              onClick={() => handleConvertToBill(estimate._id)}
                              className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-lg hover:bg-purple-200 transition-colors whitespace-nowrap"
                              title="Convert to Bill"
                            >
                              → Bill
                            </button>
                          ) : (
                            // ✅ Show Bill Number if converted
                            <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-lg whitespace-nowrap font-medium">
                              ✅ Bill #{estimate.billNumber || estimate.convertedToBillId?.slice(-6) || 'N/A'}
                            </span>
                          )}
                          
                          {/* 🖨️ Bill Button - Only if converted - Uses handlePrintBill */}
                          {estimate.status === 'converted' && estimate.convertedToBillId && (
                            <button
                              onClick={() => handleViewBill(estimate.convertedToBillId)}
                              className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-lg hover:bg-blue-200 transition-colors whitespace-nowrap"
                              title="Print Bill"
                            >
                              🖨️ Bill
                            </button>
                          )}
                          
                          {/* 🖨️ Estimate Print Button */}
                          <button
                            onClick={() => handlePrintEstimate(estimate)}
                            className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-lg hover:bg-green-200 transition-colors whitespace-nowrap"
                            title="Print Estimate"
                          >
                            🖨️ Estimate
                          </button>
                          
                          {/* Delete Button - Only if not converted */}
                          {estimate.status !== 'converted' && (
                            <button
                              onClick={() => handleDelete(estimate._id)}
                              className="text-xs text-red-500 hover:text-red-700 px-2 py-1"
                              title="Delete Estimate"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="px-4 py-3 border-t border-gray-200 flex flex-col sm:flex-row justify-between items-center gap-4">
              <div className="text-sm text-gray-700">
                Showing {(pagination.page - 1) * pagination.limit + 1} to{' '}
                {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setPagination(prev => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
                  disabled={pagination.page === 1}
                  className="px-3 py-1 border border-gray-300 rounded-lg text-sm text-gray-700 bg-white disabled:opacity-50 hover:bg-gray-50 transition-colors"
                >
                  Previous
                </button>
                <span className="px-3 py-1 text-sm text-gray-700">
                  Page {pagination.page} of {pagination.pages}
                </span>
                <button
                  onClick={() => setPagination(prev => ({ ...prev, page: Math.min(prev.pages, prev.page + 1) }))}
                  disabled={pagination.page === pagination.pages}
                  className="px-3 py-1 border border-gray-300 rounded-lg text-sm text-gray-700 bg-white disabled:opacity-50 hover:bg-gray-50 transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EstimatesList;