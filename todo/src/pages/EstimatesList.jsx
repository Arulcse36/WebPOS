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

// ─── Handle Print Estimate - A5 Style Format ────────────────────────────────
const handlePrintEstimate = (estimate) => {
  const printWindow = window.open('', '_blank', 'width=1000,height=700,toolbars=yes,scrollbars=yes');
  if (!printWindow) {
    alert('Please allow popups to print the estimate.');
    return;
  }

  const ACCENT = "#4f8a72";
  const ACCENT_LIGHT = "#eef4f1";
  const TEXT_DARK = "#1f2937";
  const TEXT_MUTED = "#6b7280";

  // ─── Helper: Extract customer details ───────────────────────────────────
  const getCustomerName = (estimate) => {
    // Check if customer is an object with name property
    if (estimate.customer && typeof estimate.customer === 'object') {
      return estimate.customer.name || 'Walk-in Customer';
    }
    // Fallback to direct properties
    return estimate.customerName || estimate.customer || 'Walk-in Customer';
  };

  const getCustomerPhone = (estimate) => {
    if (estimate.customer && typeof estimate.customer === 'object') {
      return estimate.customer.phone || '';
    }
    return estimate.customerPhone || '';
  };

  const getCustomerEmail = (estimate) => {
    if (estimate.customer && typeof estimate.customer === 'object') {
      return estimate.customer.email || '';
    }
    return estimate.customerEmail || '';
  };

  // ─── Helper: Get company details ────────────────────────────────────────
  const getCompanyDetails = () => {
    try {
      const companyData = localStorage.getItem('companyData');
      if (companyData) {
        const company = JSON.parse(companyData);
        return {
          name: company.companyPrintOutName || company.companyName || 'Your Company',
          address: company.headerLine1 || company.address || '',
          phone: company.phone || company.mobile || ''
        };
      }
    } catch (e) {
      console.error('Error parsing company data:', e);
    }
    return {
      name: localStorage.getItem('companyName') || 'Your Company',
      address: localStorage.getItem('companyAddress') || '',
      phone: localStorage.getItem('companyPhone') || ''
    };
  };

  // ─── Format date helper ──────────────────────────────────────────────────
  const formatEstimateDate = (date) => {
    if (!date) return 'N/A';
    const d = new Date(date);
    if (isNaN(d.getTime())) return 'N/A';
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const formatCurrencyINR = (amount) => {
    return `₹${Number(amount || 0).toFixed(2)}`;
  };

  // ─── Extract data ────────────────────────────────────────────────────────
  const customerName = getCustomerName(estimate);
  const customerPhone = getCustomerPhone(estimate);
  const customerEmail = getCustomerEmail(estimate);
  const company = getCompanyDetails();

  // Get status color
  const getStatusColor = (status) => {
    const colors = {
      draft: '#6b7280',
      sent: '#3b82f6',
      accepted: '#10b981',
      rejected: '#ef4444',
      expired: '#f59e0b',
      converted: '#8b5cf6'
    };
    return colors[status] || colors.draft;
  };

  const statusColor = getStatusColor(estimate.status);

  // Calculate if discount exists
  const hasDiscount = estimate.discount > 0 && estimate.discountAmount > 0;
  const subtotal = Number(estimate.subtotal || 0);
  const discountAmount = Number(estimate.discountAmount || 0);
  const total = Number(estimate.total || 0);

  // Build items data for pagination
  const normalizedItems = (estimate.items || []).map((item, index) => {
    const displayName = item.productName || item.name || 'Unknown Item';
    const itemTotal = item.price * item.quantity;
    return {
      sno: index + 1,
      qty: item.quantity,
      name: displayName,
      price: formatCurrencyINR(item.price),
      total: formatCurrencyINR(itemTotal)
    };
  });

  const itemsJson = JSON.stringify(
    normalizedItems.map(r => ({
      sno: r.sno,
      qty: r.qty,
      name: r.name.replace(/"/g, '&quot;'),
      price: r.price,
      total: r.total
    }))
  ).replace(/</g, "\\u003c");

  // ─── Build header HTML with correct customer data ──────────────────────
  const headerHtml = `
    <table class="header-table">
      <tr>
        <td>
          <div class="company-name">${company.name}</div>
          <div class="company-address">${company.address}</div>
          ${company.phone ? `<div class="company-address">📞 ${company.phone}</div>` : ''}
        </td>
      </tr>
    </table>
    <div class="estimate-title">ESTIMATE</div>
    <table class="meta-table">
      <tr>
        <td>
          <div class="customer-label">Bill To</div>
          <div class="customer-name">${customerName}</div>
          ${customerPhone ? `<div class="customer-detail">📞 ${customerPhone}</div>` : ''}
          ${customerEmail ? `<div class="customer-detail">✉️ ${customerEmail}</div>` : ''}
        </td>
        <td class="estimate-meta">
          <div class="estimate-meta-row">
            <span class="estimate-meta-label">Estimate #</span>
            <span class="estimate-meta-value">${estimate.estimateNumber}</span>
          </div>
          <div class="estimate-meta-row">
            <span class="estimate-meta-label">Date</span>
            <span class="estimate-meta-value">${formatEstimateDate(estimate.estimateDate)}</span>
          </div>
          ${estimate.validUntil ? `
          <div class="estimate-meta-row">
            <span class="estimate-meta-label">Valid Until</span>
            <span class="estimate-meta-value">${formatEstimateDate(estimate.validUntil)}</span>
          </div>` : ''}
          <div class="estimate-meta-row">
            <span class="estimate-meta-label">Status</span>
            <span class="estimate-meta-value">
              <span class="status-badge">${estimate.status.toUpperCase()}</span>
            </span>
          </div>
        </td>
      </tr>
    </table>
  `;

  const contNoteHtml = `<div class="cont-note">(continued)</div>`;

  // Table header
  const theadHtml = `
    <tr>
      <th class="col-sno">S.No</th>
      <th class="col-desc">Description</th>
      <th class="col-qty">QTY</th>
      <th class="col-price">Unit Price</th>
      <th class="col-amount">Amount</th>
    </tr>
  `;

  // Totals footer
  const totalsFooterHtml = `
    <div class="totals-block">
      <div class="totals-row"><span>Subtotal</span><span>${formatCurrencyINR(subtotal)}</span></div>
      ${hasDiscount ? `<div class="totals-row discount-row"><span>Discount (${estimate.discount}%)</span><span>-${formatCurrencyINR(discountAmount)}</span></div>` : ''}
      <div class="totals-row grand"><span>TOTAL</span><span>${formatCurrencyINR(total)}</span></div>
      <div class="totals-row"><span>Rate Type</span><span>${(estimate.rateType || 'retail').toUpperCase()}</span></div>
    </div>
    <div class="footer-block">
      <div class="terms-label">Terms and Conditions</div>
      <div class="terms-text">
        ${estimate.notes || 'This is a computer-generated estimate. Please verify all details.'}
      </div>
    </div>
    ${estimate.convertedToBillId ? `
    <div style="margin-top: 8px; padding: 8px; background: ${ACCENT_LIGHT}; border-radius: 4px; text-align: center; font-size: 11px; color: ${ACCENT};">
      ✅ Converted to Bill #${estimate.billNumber || estimate.convertedToBillId.slice(-6)}
    </div>` : ''}
  `;

  const headerHtmlJs = JSON.stringify(headerHtml).replace(/</g, "\\u003c");
  const contNoteHtmlJs = JSON.stringify(contNoteHtml).replace(/</g, "\\u003c");
  const theadHtmlJs = JSON.stringify(theadHtml).replace(/</g, "\\u003c");
  const totalsFooterHtmlJs = JSON.stringify(totalsFooterHtml).replace(/</g, "\\u003c");

  // ─── Build full HTML with pagination ────────────────────────────────────
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Estimate ${estimate.estimateNumber}</title>
      <meta charset="UTF-8">
      <style>
        /* ... (same styles as before, keep unchanged) ... */
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        @page {
          size: A5 landscape;
          margin: 0;
        }

        body {
          font-family: 'Segoe UI', Arial, sans-serif;
          background: #ddd;
          padding: 20px;
        }

        .print-container {
          display: block;
        }

        .a5-page {
          width: 210mm;
          min-height: 148mm;
          background: white;
          box-shadow: 0 0 12px rgba(0,0,0,0.2);
          padding: 8mm 10mm;
          margin: 0 auto 20px auto;
          position: relative;
        }

        .measure-box {
          position: absolute;
          left: -99999px;
          top: 0;
          visibility: hidden;
          width: 190mm;
        }

        .header-table {
          width: 100%;
          border-collapse: collapse;
        }

        .header-table td {
          padding: 0;
          vertical-align: top;
        }

        .company-name {
          font-size: 15px;
          font-weight: 700;
          color: ${TEXT_DARK};
          margin-bottom: 3px;
        }

        .company-address {
          font-size: 10px;
          color: ${TEXT_MUTED};
          line-height: 1.4;
        }

        .estimate-title {
          text-align: center;
          font-size: 20px;
          font-weight: 800;
          letter-spacing: 3px;
          color: ${ACCENT};
          padding: 4px 0 8px;
        }

        .meta-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 8px;
          padding-bottom: 8px;
          border-bottom: 1px solid #e5e7eb;
        }

        .meta-table td {
          padding: 0;
          vertical-align: top;
        }

        .customer-label {
          font-size: 10px;
          font-weight: 700;
          color: ${ACCENT};
          text-transform: uppercase;
          letter-spacing: 0.5px;
          margin-bottom: 2px;
        }

        .customer-name {
          font-size: 13px;
          font-weight: 700;
          color: ${TEXT_DARK};
          margin-bottom: 2px;
        }

        .customer-detail {
          font-size: 10px;
          color: ${TEXT_MUTED};
          line-height: 1.4;
        }

        .estimate-meta {
          text-align: right;
        }

        .estimate-meta-row {
          font-size: 10.5px;
          margin-bottom: 3px;
        }

        .estimate-meta-label {
          font-weight: 700;
          color: ${ACCENT};
        }

        .estimate-meta-value {
          color: ${TEXT_DARK};
          display: inline-block;
          min-width: 75px;
          text-align: right;
        }

        .status-badge {
          display: inline-block;
          padding: 2px 10px;
          border-radius: 9999px;
          font-size: 9px;
          font-weight: 700;
          color: white;
          background: ${statusColor};
          letter-spacing: 0.5px;
        }

        .cont-note {
          font-size: 9px;
          font-style: italic;
          color: ${TEXT_MUTED};
          text-align: right;
          margin-bottom: 4px;
        }

        table.items-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 10.5px;
          margin-bottom: 6px;
        }

        table.items-table thead th {
          background: ${ACCENT};
          color: white;
          font-weight: 700;
          text-align: left;
          padding: 6px 8px;
          border: none;
        }

        table.items-table thead th.col-sno {
          width: 6%;
          text-align: center;
        }
        table.items-table thead th.col-desc {
          width: 42%;
          text-align: left;
        }
        table.items-table thead th.col-qty {
          width: 8%;
          text-align: center;
        }
        table.items-table thead th.col-price {
          width: 20%;
          text-align: right;
        }
        table.items-table thead th.col-amount {
          width: 24%;
          text-align: right;
        }

        table.items-table tbody td {
          padding: 5px 8px;
          border-bottom: 1px solid #e5e7eb;
          color: ${TEXT_DARK};
        }

        table.items-table tbody td.col-sno {
          text-align: center;
        }
        table.items-table tbody td.col-desc {
          text-align: left;
          word-break: break-word;
        }
        table.items-table tbody td.col-qty {
          text-align: center;
        }
        table.items-table tbody td.col-price,
        table.items-table tbody td.col-amount {
          text-align: right;
        }

        .totals-block {
          margin-left: auto;
          width: 45%;
          font-size: 10.5px;
          margin-top: 4px;
        }

        .totals-row {
          display: flex;
          justify-content: space-between;
          padding: 4px 8px;
          color: ${TEXT_DARK};
        }

        .totals-row.discount-row {
          color: #ef4444;
        }

        .totals-row.grand {
          background: ${ACCENT_LIGHT};
          font-weight: 800;
          font-size: 12px;
          color: ${ACCENT};
          border-top: 1px solid ${ACCENT};
          margin-top: 2px;
          margin-bottom: 2px;
        }

        .footer-block {
          margin-top: 10px;
          padding-top: 8px;
          border-top: 1px solid #e5e7eb;
        }

        .terms-label {
          font-size: 10px;
          font-weight: 700;
          color: ${ACCENT};
          text-transform: uppercase;
          margin-bottom: 3px;
        }

        .terms-text {
          font-size: 9.5px;
          color: ${TEXT_MUTED};
          line-height: 1.4;
        }

        .page-number {
          position: absolute;
          bottom: 5mm;
          right: 10mm;
          font-size: 9px;
          color: ${TEXT_MUTED};
          font-weight: 400;
        }

        .btn-row {
          display: flex;
          gap: 10px;
          justify-content: center;
          margin-top: 20px;
        }

        button {
          padding: 12px 24px;
          background: #6d28d9;
          color: white;
          border: none;
          border-radius: 5px;
          cursor: pointer;
          font-size: 14px;
          font-weight: bold;
        }

        button:hover { background: #5b21b6; }
        .close-btn { background: #666; }
        .close-btn:hover { background: #555; }

        #status-msg {
          font-family: 'Segoe UI', Arial, sans-serif;
          font-size: 13px;
          color: #666;
          text-align: center;
          padding: 40px;
        }

        @media print {
          body {
            margin: 0;
            padding: 0;
            background: white;
          }
          .no-print {
            display: none !important;
          }
          .print-container {
            display: block;
          }
          .a5-page {
            box-shadow: none !important;
            margin: 0 !important;
            page-break-after: always;
          }
          .a5-page.last-page {
            page-break-after: auto;
          }
          table.items-table tr {
            page-break-inside: avoid;
            break-inside: avoid;
          }
          .totals-block,
          .footer-block {
            page-break-inside: avoid;
            break-inside: avoid;
          }
        }
      </style>
    </head>
    <body>
      <div class="print-container">
        <div id="status-msg" class="no-print">Preparing estimate…</div>
        <div id="pages-container"></div>
        <div class="btn-row no-print" id="btn-row" style="display:none;">
          <button id="manual-print-btn">🖨️ Print (A5 Landscape)</button>
          <button onclick="window.close()" class="close-btn">Close</button>
        </div>
      </div>
      <script>
        (async function () {
          const ITEMS = ${itemsJson};
          const HEADER_HTML = ${headerHtmlJs};
          const CONT_NOTE_HTML = ${contNoteHtmlJs};
          const THEAD_HTML = ${theadHtmlJs};
          const TOTALS_FOOTER_HTML = ${totalsFooterHtmlJs};

          const MM_TO_PX = 96 / 25.4;
          const PAGE_HEIGHT_MM = 148;
          const PAD_V_MM = 8;
          const SAFETY_MM = 14;
          const USABLE_HEIGHT_PX = (PAGE_HEIGHT_MM - PAD_V_MM * 2 - SAFETY_MM) * MM_TO_PX;

          function rowHtml(item) {
            return '<tr><td class="col-sno">' + item.sno + '</td><td class="col-desc">' + item.name +
                   '</td><td class="col-qty">' + item.qty + '</td><td class="col-price">' + item.price +
                   '</td><td class="col-amount">' + item.total + '</td></tr>';
          }

          function measure(html) {
            const box = document.createElement('div');
            box.className = 'measure-box';
            box.innerHTML = html;
            document.body.appendChild(box);
            const h = box.offsetHeight;
            document.body.removeChild(box);
            return h;
          }

          if (document.fonts && document.fonts.ready) {
            try { await document.fonts.ready; } catch (e) {}
          }

          const headerH = measure(HEADER_HTML);
          const contNoteH = measure(CONT_NOTE_HTML);
          const totalsFooterH = measure(TOTALS_FOOTER_HTML);

          const theadH = (() => {
            const box = document.createElement('div');
            box.className = 'measure-box';
            box.innerHTML = '<table class="items-table"><thead>' + THEAD_HTML + '</thead></table>';
            document.body.appendChild(box);
            const h = box.querySelector('thead').offsetHeight;
            document.body.removeChild(box);
            return Math.max(1, h);
          })();

          const rowHeights = ITEMS.map((item) => {
            const box = document.createElement('div');
            box.className = 'measure-box';
            box.innerHTML = '<table class="items-table"><tbody>' + rowHtml(item) + '</tbody></table>';
            document.body.appendChild(box);
            const h = box.querySelector('tr').offsetHeight;
            document.body.removeChild(box);
            return Math.max(1, h);
          });

          const pages = [];
          if (ITEMS.length === 0) {
            pages.push({ items: [], isContinuation: false });
          } else {
            let startIdx = 0;
            let pageIndex = 0;
            while (startIdx < ITEMS.length) {
              const isContinuation = pageIndex > 0;
              const headerBudget = headerH + theadH + (isContinuation ? contNoteH : 0);

              let idx = startIdx;
              let usedAsLast = headerBudget + totalsFooterH;
              while (idx < ITEMS.length && usedAsLast + rowHeights[idx] <= USABLE_HEIGHT_PX) {
                usedAsLast += rowHeights[idx];
                idx++;
              }

              if (idx >= ITEMS.length) {
                pages.push({ items: ITEMS.slice(startIdx), isContinuation });
                startIdx = ITEMS.length;
              } else {
                let idx2 = startIdx;
                let usedAsNonLast = headerBudget;
                while (idx2 < ITEMS.length && usedAsNonLast + rowHeights[idx2] <= USABLE_HEIGHT_PX) {
                  usedAsNonLast += rowHeights[idx2];
                  idx2++;
                }
                const takeUpTo = Math.max(idx2, startIdx + 1);
                pages.push({ items: ITEMS.slice(startIdx, takeUpTo), isContinuation });
                startIdx = takeUpTo;
              }
              pageIndex++;
            }
          }

          const container = document.getElementById('pages-container');
          let finalHtml = '';
          const totalPages = pages.length;
          
          pages.forEach((p, idx) => {
            const isVeryLast = idx === pages.length - 1;
            const pageNumber = idx + 1;
            
            finalHtml += '<div class="a5-page' + (isVeryLast ? ' last-page' : '') + '">';
            finalHtml += HEADER_HTML;
            if (p.isContinuation) finalHtml += CONT_NOTE_HTML;
            finalHtml += '<table class="items-table"><thead>' + THEAD_HTML + '</thead><tbody>' +
                         (p.items.length > 0
                           ? p.items.map(rowHtml).join('')
                           : '<tr><td colspan="5" style="text-align:center;padding:14px 0;color:#6b7280;">No items found</td></tr>') +
                         '</tbody></table>';
            if (isVeryLast) finalHtml += TOTALS_FOOTER_HTML;
            
            finalHtml += '<div class="page-number">Page ' + pageNumber + ' of ' + totalPages + '</div>';
            finalHtml += '</div>';
          });
          container.innerHTML = finalHtml;

          document.getElementById('status-msg').style.display = 'none';
          document.getElementById('btn-row').style.display = 'flex';

          function doPrint() {
            window.print();
            setTimeout(() => {
              if (window.opener) {
                const searchInput = window.opener.document.getElementById('item-search') ||
                                   window.opener.document.querySelector('input[placeholder*="search"]') ||
                                   window.opener.document.querySelector('input[type="text"]');
                if (searchInput) searchInput.focus();
              }
              window.close();
            }, 1000);
          }

          document.getElementById('manual-print-btn').addEventListener('click', doPrint);
          setTimeout(doPrint, 300);
        })();
      </script>
    </body>
    </html>
  `;

  printWindow.document.write(html);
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