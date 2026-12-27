import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { 
  TrendingUp, Wallet, Clock, Filter, X, ChevronDown, ChevronUp,
  Download, Printer, Edit, Trash2, Eye, DollarSign, Calendar,
  Users, Receipt, Search, AlertCircle, CheckCircle, PlusCircle,
  BarChart3, PieChart, Settings, RefreshCw, FileSpreadsheet,
  CreditCard, Building2, Phone, Mail, User, Tag, Percent
} from "lucide-react";

import { formatCurrency } from '../utils/formatters';
import { roundToTwoDecimals } from '../utils/mathHelpers';
import { handlePrintBill } from '../utils/printBill';

const API = import.meta.env.VITE_API_URL;

// ─── Constants ──────────────────────────────────────────────────────────────
const WALKIN_CUSTOMER_NAME = "Walk-in Customer";

// ─── Helper: Get customer name consistently ──────────────────────────────
const getCustomerName = (bill) => {
  if (!bill) return WALKIN_CUSTOMER_NAME;
  
  if (bill.customer && typeof bill.customer === 'object') {
    return bill.customer.name || WALKIN_CUSTOMER_NAME;
  }
  
  if (typeof bill.customer === 'string') {
    return bill.customer || WALKIN_CUSTOMER_NAME;
  }
  
  if (bill.customerName) {
    return bill.customerName;
  }
  
  return WALKIN_CUSTOMER_NAME;
};

const getCustomerPhone = (bill) => {
  if (!bill) return '';
  
  if (bill.customer && typeof bill.customer === 'object') {
    return bill.customer.phone || bill.customerPhone || '';
  }
  
  return bill.customerPhone || '';
};

const Reports = () => {
  const navigate = useNavigate();
  const [type, setType] = useState("daily");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [bills, setBills] = useState([]);
  const [summary, setSummary] = useState({
    grandTotal: 0,
    totalPaid: 0,
    totalDue: 0
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  const companyId = localStorage.getItem("companyId");
  const userRole = localStorage.getItem("userType");
  const isSuperAdmin = localStorage.getItem("isSuperAdmin") === "true";
  const canDelete = isSuperAdmin || userRole === 'admin';
  
  const [customerFilter, setCustomerFilter] = useState("");
  const [customers, setCustomers] = useState([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [dueStatusFilter, setDueStatusFilter] = useState("all");
  
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedBill, setSelectedBill] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [transactionId, setTransactionId] = useState("");
  const [processingPayment, setProcessingPayment] = useState(false);
  
  const [showPaymentHistoryModal, setShowPaymentHistoryModal] = useState(false);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [selectedBillForHistory, setSelectedBillForHistory] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [deletingPayment, setDeletingPayment] = useState(false);
  
  const [filtersExpanded, setFiltersExpanded] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [showCustomDate, setShowCustomDate] = useState(false);

  // ─── Date Range Options ──────────────────────────────────────────────────
  const dateRangeOptions = [
    { value: "daily", label: "📅 Today" },
    { value: "weekly", label: "📆 Last 7 Days" },
    { value: "monthly", label: "📊 This Month" },
    { value: "all", label: "🗓️ All Time" },
    { value: "custom", label: "⚙️ Custom" }
  ];

  useEffect(() => {
    if (type === "custom") {
      const today = new Date().toISOString().split("T")[0];
      const lastWeek = new Date();
      lastWeek.setDate(lastWeek.getDate() - 7);
      setFrom(lastWeek.toISOString().split("T")[0]);
      setTo(today);
      setShowCustomDate(true);
    } else {
      setShowCustomDate(false);
    }
  }, [type]);

  const fetchCustomers = async () => {
    if (!companyId) return;
    setLoadingCustomers(true);
    try {
      const response = await axios.get(`${API}/reports/customers?companyId=${companyId}`, { timeout: 10000 });
      if (response.data.success) {
        setCustomers(response.data.customers);
      }
    } catch (err) {
      console.error("Error fetching customers:", err);
    } finally {
      setLoadingCustomers(false);
    }
  };

  useEffect(() => {
    if (companyId) fetchCustomers();
  }, [companyId]);

  const fetchReport = async () => {
    if (!companyId) {
      setError("No company associated. Please login again.");
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      let url = `${API}/reports/bills?type=${type}&companyId=${companyId}`;

      if (type === "all") {
        const startDate = new Date("2000-01-01");
        const endDate = new Date();
        url += `&from=${startDate.toISOString().split('T')[0]}&to=${endDate.toISOString().split('T')[0]}`;
      } else if (type === "custom") {
        if (!from || !to) {
          alert("Please select date range");
          setLoading(false);
          return;
        }
        url += `&from=${from}&to=${to}`;
      }

      if (customerFilter) url += `&customer=${encodeURIComponent(customerFilter)}`;

      const res = await axios.get(url, { timeout: 10000 });
      
      let filteredBills = (res.data.bills || []).map(bill => {
        const originalPaidAmt = roundToTwoDecimals(bill.OriginalPaid || 0);
        const historyPaidAmt = roundToTwoDecimals(bill.paidFromHistory || 0);
        const combinedPaid = roundToTwoDecimals(originalPaidAmt + historyPaidAmt);
        const combinedDue = roundToTwoDecimals(
          Math.max(0, bill.currentDue !== undefined && bill.currentDue !== null
            ? bill.currentDue
            : (bill.total || 0) - combinedPaid
          )
        );

        return {
          ...bill,
          _id: bill._id || bill.id,
          billNumber: bill.billNumber,
          date: bill.date,
          customer: getCustomerName(bill),
          customerPhone: getCustomerPhone(bill),
          paymentMethod: bill.paymentMethod,
          rateType: bill.rateType || 'retail',
          total: roundToTwoDecimals(bill.total || 0),
          paid: combinedPaid,
          due: combinedDue,
          originalPaid: originalPaidAmt,
          historyPaid: historyPaidAmt,
          subtotal: roundToTwoDecimals(bill.subtotal || 0),
          discountAmount: roundToTwoDecimals(bill.discountAmount || 0),
          paymentHistory: bill.paymentHistory || [],
          items: bill.items || [],
          status: bill.status || (combinedDue <= 0.01 ? 'completed' : (combinedPaid > 0 ? 'partially_paid' : 'pending'))
        };
      });
      
      if (dueStatusFilter === "due") {
        filteredBills = filteredBills.filter(bill => bill.due > 0.01);
      } else if (dueStatusFilter === "no_due") {
        filteredBills = filteredBills.filter(bill => bill.due <= 0.01);
      }

      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        filteredBills = filteredBills.filter(bill => 
          bill.billNumber?.toLowerCase().includes(term) ||
          bill.customer?.toLowerCase().includes(term) ||
          bill.customerPhone?.includes(term)
        );
      }
      
      const filteredSummary = {
        grandTotal: roundToTwoDecimals(filteredBills.reduce((sum, bill) => sum + bill.total, 0)),
        totalPaid: roundToTwoDecimals(filteredBills.reduce((sum, bill) => sum + bill.paid, 0)),
        totalDue: roundToTwoDecimals(filteredBills.reduce((sum, bill) => sum + bill.due, 0))
      };
      
      setBills(filteredBills);
      setSummary(filteredSummary);
    } catch (err) {
      console.error("Fetch error:", err);
      let errorMessage = "Failed to load report. ";
      if (err.code === 'ECONNABORTED') {
        errorMessage += "Request timeout. Please check your connection.";
      } else if (err.message === 'Network Error') {
        errorMessage += "Network error. Make sure your mobile is connected to the same network as the server.";
      } else if (err.response) {
        errorMessage += `Server error: ${err.response.status}`;
      } else {
        errorMessage += err.message;
      }
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (companyId) fetchReport();
  }, [type, from, to, customerFilter, dueStatusFilter, searchTerm, companyId]);

  useEffect(() => {
    if (!companyId) {
      const timer = setTimeout(() => navigate('/login'), 3000);
      return () => clearTimeout(timer);
    }
  }, [companyId, navigate]);

  const formatDate = (date) => {
    if (!date) return "N/A";
    try {
      return new Date(date).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric"
      });
    } catch (e) {
      return "Invalid Date";
    }
  };

  const handleEditBill = (bill) => {
    const billId = bill._id || bill.id || bill.billId;
    if (!billId) {
      alert("Cannot edit this bill: No ID found.");
      return;
    }
    navigate(`/pos/edit/${billId}`);
  };

  const handleEditBillRetail = (bill) => {
    const billId = bill._id || bill.id || bill.billId;
    if (!billId) {
      alert("Cannot edit this bill: No ID found.");
      return;
    }
    navigate(`/RetailPos/edit/${billId}`);
  };

  const handleDeleteBill = async (bill) => {
    if (!canDelete) {
      alert("You don't have permission to delete bills");
      return;
    }
    const billId = bill._id || bill.id || bill.billId;
    if (!billId) {
      alert("Invalid bill ID");
      return;
    }
    if (window.confirm(`Are you sure you want to delete bill #${bill.billNumber}?`)) {
      try {
        const response = await axios.delete(`${API}/bills/${billId}?companyId=${companyId}`, { timeout: 10000 });
        if (response.data.success) {
          alert("Bill deleted successfully!");
          fetchReport();
        } else {
          alert("Failed to delete bill");
        }
      } catch (err) {
        alert("Failed to delete bill. Error: " + (err.response?.data?.message || err.message));
      }
    }
  };

  const handlePrintBillWeb = (bill) => {
    const billId = bill._id || bill.id || bill.billId;
    if (!billId) {
      alert("Cannot print this bill: No ID found.");
      return;
    }
    handlePrintBill(billId);
  };

  const getBillId = (bill) => {
    return bill._id || bill.id || bill.billId;
  };

  const fetchPaymentHistory = async (bill) => {
    const billId = getBillId(bill);
    if (!billId) {
      alert("Invalid bill ID");
      return;
    }
    
    setLoadingHistory(true);
    setPaymentHistory([]);
    setSelectedBillForHistory(null);
    
    try {
      const response = await axios.get(`${API}/bills/${billId}/payment-history?companyId=${companyId}`, {
        timeout: 10000
      });
      
      if (response.data.success) {
        const billData = response.data.bill || {};
        const historyData = response.data.paymentHistory || [];
        
        const formattedHistory = historyData.map((payment, index) => ({
          ...payment,
          amount: roundToTwoDecimals(payment.amount || 0),
          index: index,
          date: payment.date || payment.createdAt || new Date().toISOString(),
          paymentMethod: payment.paymentMethod || 'cash',
          transactionId: payment.transactionId || '',
          notes: payment.notes || '',
          recordedBy: payment.recordedBy || 'system'
        }));
        
        const originalPaid = roundToTwoDecimals(billData.originalPaidAmount || bill.originalPaid || 0);
        const historyPaid = formattedHistory.reduce((sum, p) => sum + p.amount, 0);
        const totalPaid = roundToTwoDecimals(originalPaid + historyPaid);
        const billTotal = roundToTwoDecimals(billData.total || bill.total || 0);
        const remainingDue = roundToTwoDecimals(Math.max(0, billTotal - totalPaid));
        
        const billForHistory = {
          ...bill,
          _id: billData._id || bill._id || billId,
          billNumber: billData.billNumber || bill.billNumber,
          total: billTotal,
          originalPaid: originalPaid,
          historyPaid: historyPaid,
          totalPaid: totalPaid,
          remainingDue: remainingDue,
          status: billData.status || bill.status || (remainingDue === 0 ? 'completed' : (totalPaid > 0 ? 'partially_paid' : 'pending')),
          customer: getCustomerName(bill),
          customerPhone: getCustomerPhone(bill)
        };
        
        setPaymentHistory(formattedHistory);
        setSelectedBillForHistory(billForHistory);
        setShowPaymentHistoryModal(true);
      } else {
        alert("Failed to fetch payment history: " + (response.data.message || "Unknown error"));
      }
    } catch (err) {
      console.error("Error fetching payment history:", err);
      alert("Failed to fetch payment history. Error: " + (err.response?.data?.message || err.message));
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleDeletePayment = async (paymentIndex) => {
    if (!canDelete) {
      alert("You don't have permission to delete payment records");
      return;
    }
    
    if (!selectedBillForHistory) {
      alert("No bill selected");
      return;
    }
    
    const payment = paymentHistory[paymentIndex];
    if (!payment) {
      alert("Payment not found");
      return;
    }
    
    if (!window.confirm(`Are you sure you want to delete this payment of ${formatCurrency(payment.amount)}?`)) {
      return;
    }
    
    setDeletingPayment(true);
    try {
      const billId = getBillId(selectedBillForHistory);
      const response = await axios.delete(
        `${API}/bills/${billId}/payment/${paymentIndex}?companyId=${companyId}`,
        { timeout: 10000 }
      );
      
      if (response.data.success) {
        alert("Payment record deleted successfully!");
        await fetchPaymentHistory(selectedBillForHistory);
        fetchReport();
      } else {
        alert("Failed to delete payment record: " + (response.data.message || "Unknown error"));
      }
    } catch (err) {
      console.error("Error deleting payment:", err);
      alert("Error deleting payment record: " + (err.response?.data?.message || err.message));
    } finally {
      setDeletingPayment(false);
    }
  };

  const handlePrintPaymentHistory = () => {
    if (!selectedBillForHistory) {
      alert("No payment history to print");
      return;
    }

    const ESC = '\x1B';
    const GS  = '\x1D';

    const INIT        = ESC + '@';
    const BOLD_ON     = ESC + 'E' + '\x01';
    const BOLD_OFF    = ESC + 'E' + '\x00';
    const ALIGN_LEFT  = ESC + 'a' + '\x00';
    const ALIGN_CTR   = ESC + 'a' + '\x01';
    const FONT_NORMAL = GS  + '!' + '\x00';
    const FONT_DBLH   = GS  + '!' + '\x10';
    const PAPER_CUT   = GS  + 'V' + '\x41' + '\x00';

    const LINE_WIDTH = 48;
    const SEP        = '-'.repeat(LINE_WIDTH);

    const left = (text) => {
      const s = String(text);
      return s.substring(0, LINE_WIDTH) + '\n';
    };

    const twoCol = (l, r, width = LINE_WIDTH) => {
      const ls = String(l);
      const rs = String(r);
      const spaces = Math.max(1, width - ls.length - rs.length);
      return ls + ' '.repeat(spaces) + rs + '\n';
    };

    const fmtAmt = (amt) => {
      const n = Number(amt);
      return isNaN(n) ? '0.00' : n.toFixed(2);
    };

    const fmtDate = (d) =>
      new Date(d).toLocaleDateString('en-GB', {
        day: '2-digit', month: 'short', year: 'numeric'
      });

    const fmtTime = (d) =>
      new Date(d).toLocaleTimeString('en-IN', {
        hour: '2-digit', minute: '2-digit', hour12: true
      });

    let p = '';
    p += INIT;
    p += FONT_NORMAL;

    p += ALIGN_CTR;
    p += FONT_DBLH;
    p += 'YOUR SHOP NAME\n';
    p += FONT_NORMAL;
    p += '123 Main Street, City - 600001\n';
    p += 'Ph: +91 98765 43210\n';
    p += 'GST: 33ABCDE1234F1Z5\n';
    p += SEP + '\n';
    p += BOLD_ON + 'PAYMENT HISTORY\n' + BOLD_OFF;
    p += SEP + '\n';

    p += ALIGN_LEFT;
    p += BOLD_ON + 'BILL INFORMATION\n' + BOLD_OFF;
    p += SEP + '\n';
    p += twoCol('Bill No:', selectedBillForHistory.billNumber);
    p += twoCol('Date:', fmtDate(new Date()));
    p += twoCol('Time:', fmtTime(new Date()));
    p += twoCol(
      'Customer:',
      String(selectedBillForHistory.customer || WALKIN_CUSTOMER_NAME).substring(0, 24)
    );
    if (selectedBillForHistory.customerPhone) {
      p += twoCol('Phone:', selectedBillForHistory.customerPhone);
    }
    p += SEP + '\n';

    p += ALIGN_LEFT;
    p += BOLD_ON + 'PAYMENT SUMMARY\n' + BOLD_OFF;
    p += SEP + '\n';
    p += twoCol('Bill Total:',       'Rs.' + fmtAmt(selectedBillForHistory.total));
    p += twoCol('Original Paid:',    'Rs.' + fmtAmt(selectedBillForHistory.originalPaid || 0));
    p += twoCol('Additional Paid:',  'Rs.' + fmtAmt(selectedBillForHistory.historyPaid || 0));
    p += twoCol('Total Paid:',       'Rs.' + fmtAmt(selectedBillForHistory.totalPaid || 0));
    p += twoCol('Remaining Due:',    'Rs.' + fmtAmt(selectedBillForHistory.remainingDue || 0));
    p += SEP + '\n';

    p += ALIGN_LEFT;
    if (paymentHistory.length > 0) {
      p += BOLD_ON + 'ADDITIONAL PAYMENT RECORDS\n' + BOLD_OFF;
      p += SEP + '\n';

      paymentHistory.forEach((payment, index) => {
        p += BOLD_ON + `#${index + 1}  ${payment.paymentMethod.toUpperCase()}\n` + BOLD_OFF;
        p += twoCol('Date:',   fmtDate(payment.date));
        p += twoCol('Time:',   fmtTime(payment.date));
        p += twoCol('Amount:', 'Rs.' + fmtAmt(payment.amount));

        if (payment.transactionId) {
          const txn = String(payment.transactionId);
          if (txn.length <= LINE_WIDTH - 8) {
            p += twoCol('TXN ID:', txn);
          } else {
            p += left('TXN ID:');
            p += left('  ' + txn.substring(0, LINE_WIDTH - 2));
          }
        }

        if (payment.notes) {
          p += left('Note: ' + String(payment.notes).substring(0, LINE_WIDTH - 6));
        }

        if (payment.recordedBy && payment.recordedBy !== 'system') {
          p += twoCol('By:', payment.recordedBy);
        }

        p += SEP + '\n';
      });

    } else {
      p += SEP + '\n';
      p += ALIGN_CTR;
      p += 'No Additional Payments\n';
      p += 'Only original payment at\n';
      p += 'bill creation recorded\n';
      p += ALIGN_LEFT;
      p += SEP + '\n';
    }

    p += ALIGN_CTR;
    p += '* Official Payment Record *\n';
    p += 'Thank You for Your Payment\n';
    p += 'Please Visit Again\n';
    p += SEP + '\n';
    p += 'Powered by POS System\n';
    p += SEP + '\n';

    p += ALIGN_LEFT;
    p += PAPER_CUT;

    try {
      const intentUrl = `intent:${encodeURIComponent(p)}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
      window.location.href = intentUrl;
    } catch (error) {
      console.error('Print error:', error);
      alert('Failed to print. Please make sure RawBT app is installed.');
    }
  };

  const handlePayDue = (bill) => {
    if (bill.due <= 0.01) {
      alert("This bill has no due amount");
      return;
    }
    setSelectedBill(bill);
    setPaymentAmount(bill.due.toString());
    setPaymentMethod("cash");
    setTransactionId("");
    setShowPaymentModal(true);
  };

  const processPayment = async () => {
    if (!selectedBill) return;
    const amount = parseFloat(paymentAmount);
    if (isNaN(amount) || amount <= 0) {
      alert("Please enter a valid payment amount");
      return;
    }
    if (amount > selectedBill.due) {
      alert(`Payment amount cannot exceed due amount of ${formatCurrency(selectedBill.due)}`);
      return;
    }
    
    setProcessingPayment(true);
    try {
      const billId = selectedBill._id || selectedBill.id;
      const paymentData = {
        amount: roundToTwoDecimals(amount),
        paymentMethod: paymentMethod
      };
      
      if (paymentMethod === "upi" && transactionId) {
        paymentData.transactionId = transactionId;
      }
      
      const response = await axios.post(`${API}/bills/${billId}/payment?companyId=${companyId}`, paymentData, { timeout: 10000 });
      
      if (response.data.success) {
        alert(`Payment of ${formatCurrency(amount)} recorded successfully!`);
        setShowPaymentModal(false);
        setSelectedBill(null);
        setPaymentAmount("");
        setTransactionId("");
        await fetchReport();
        if (showPaymentHistoryModal && selectedBillForHistory) {
          await fetchPaymentHistory(selectedBillForHistory);
        }
      } else {
        alert("Failed to record payment");
      }
    } catch (err) {
      let errorMessage = "Failed to record payment. ";
      if (err.response?.data?.message) {
        errorMessage += err.response.data.message;
      } else if (err.message === 'Network Error') {
        errorMessage += "Network error. Please check your connection.";
      } else {
        errorMessage += err.message;
      }
      alert(errorMessage);
    } finally {
      setProcessingPayment(false);
    }
  };

  const closePaymentModal = () => {
    if (!processingPayment) {
      setShowPaymentModal(false);
      setSelectedBill(null);
      setPaymentAmount("");
      setTransactionId("");
    }
  };

  const clearAllFilters = () => {
    setCustomerFilter("");
    setDueStatusFilter("all");
    setType("daily");
    setFrom("");
    setTo("");
    setSearchTerm("");
    setShowCustomDate(false);
  };

  const handleRetry = () => fetchReport();

  const getActiveFiltersCount = () => {
    let count = 0;
    if (customerFilter) count++;
    if (dueStatusFilter !== "all") count++;
    if (type === "custom" && (from || to)) count++;
    if (searchTerm) count++;
    if (type !== "daily") count++;
    return count;
  };

  const getStatusBadge = (bill) => {
    if (bill.due <= 0.01) {
      return { label: 'Paid', class: 'bg-emerald-100 text-emerald-700', icon: <CheckCircle className="w-3 h-3" /> };
    } else if (bill.paid > 0) {
      return { label: 'Partial', class: 'bg-amber-100 text-amber-700', icon: <Clock className="w-3 h-3" /> };
    } else {
      return { label: 'Pending', class: 'bg-red-100 text-red-700', icon: <AlertCircle className="w-3 h-3" /> };
    }
  };

  const getCustomerDisplayName = (customer) => {
    if (!customer) return WALKIN_CUSTOMER_NAME;
    if (customer === WALKIN_CUSTOMER_NAME) return '🚶 Walk-in Customer';
    return `👤 ${customer}`;
  };

  if (!companyId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 text-center max-w-md border border-gray-100">
          <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-blue-500/25">
            <Building2 className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">No Company Associated</h2>
          <p className="text-gray-500 mb-6">Please login again to access reports.</p>
          <div className="flex justify-center">
            <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
          </div>
          <p className="text-sm text-gray-400 mt-4">Redirecting to login...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div>
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg shadow-blue-500/25">
                <BarChart3 className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Sales Report</h1>
                <p className="text-sm text-gray-500">View and manage all your sales transactions</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchReport}
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all flex items-center gap-2 shadow-sm hover:shadow-md disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {bills.length > 0 && (
              <button
                onClick={() => {
                  const csv = [
                    ['Bill No', 'Date', 'Customer', 'Status', 'Rate Type', 'Total', 'Paid', 'Due', 'Payment Method'],
                    ...bills.map(bill => [
                      bill.billNumber,
                      formatDate(bill.date),
                      bill.customer || WALKIN_CUSTOMER_NAME,
                      bill.status || (bill.due <= 0.01 ? 'Completed' : 'Pending'),
                      bill.rateType === 'wholesale' ? 'Wholesale' : 'Retail',
                      bill.total.toFixed(2),
                      bill.paid.toFixed(2),
                      bill.due.toFixed(2),
                      bill.paymentMethod || 'N/A'
                    ])
                  ].map(row => row.join(',')).join('\n');
                  const blob = new Blob([csv], { type: 'text/csv' });
                  const url = window.URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `sales_report_${new Date().toISOString().split('T')[0]}.csv`;
                  a.click();
                  window.URL.revokeObjectURL(url);
                }}
                className="px-4 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-all flex items-center gap-2 shadow-sm hover:shadow-md"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Export CSV
              </button>
            )}
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 rounded-lg">
                <AlertCircle className="w-5 h-5 text-red-600" />
              </div>
              <span className="text-sm text-red-700">{error}</span>
            </div>
            <button onClick={handleRetry} className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs hover:bg-red-700 transition">
              Retry
            </button>
          </div>
        )}

        {/* Filters Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100/50 mb-6 overflow-hidden hover:shadow-md transition-shadow">
          <div 
            className="px-5 py-3.5 bg-gradient-to-r from-blue-50/50 to-indigo-50/50 flex justify-between items-center cursor-pointer"
            onClick={() => setFiltersExpanded(!filtersExpanded)}
          >
            <div className="flex items-center gap-3">
              <Filter className="w-5 h-5 text-gray-600" />
              <span className="font-semibold text-gray-800">Filters</span>
              {getActiveFiltersCount() > 0 && (
                <span className="bg-blue-500 text-white text-xs px-2.5 py-0.5 rounded-full font-medium">
                  {getActiveFiltersCount()} active
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {getActiveFiltersCount() > 0 && (
                <button
                  onClick={(e) => { e.stopPropagation(); clearAllFilters(); }}
                  className="text-xs text-red-600 hover:text-red-700 px-2 py-1 rounded hover:bg-red-50 transition"
                >
                  Clear All
                </button>
              )}
              <div className="text-gray-400">
                {filtersExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
              </div>
            </div>
          </div>

          {filtersExpanded && (
            <div className="p-5 space-y-4">
              {/* Search */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide flex items-center gap-2">
                  <Search className="w-3.5 h-3.5" />
                  Search
                </label>
                <input
                  type="text"
                  placeholder="Search by bill number or customer..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition"
                />
              </div>

              {/* Customer Filter */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide flex items-center gap-2">
                  <Users className="w-3.5 h-3.5" />
                  Customer
                </label>
                <div className="flex gap-2">
                  <select
                    value={customerFilter}
                    onChange={(e) => setCustomerFilter(e.target.value)}
                    className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm bg-white text-gray-800 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition"
                    disabled={loading || loadingCustomers}
                  >
                    <option value="">👥 All Customers</option>
                    {customers.map((customer, index) => (
                      <option key={index} value={customer}>
                        {customer === WALKIN_CUSTOMER_NAME ? "🚶 Walk-in Customer" : `👤 ${customer}`}
                      </option>
                    ))}
                  </select>
                  {customerFilter && (
                    <button
                      onClick={() => setCustomerFilter("")}
                      className="px-3 py-2.5 bg-gray-100 text-gray-600 rounded-xl hover:bg-gray-200 transition"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Date Range - NOW BELOW Customer Filter */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5" />
                  Date Range
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {dateRangeOptions.map((option) => (
                    <button
                      key={option.value}
                      onClick={() => setType(option.value)}
                      className={`px-2 py-2 rounded-lg text-xs font-medium transition ${
                        type === option.value
                          ? option.value === 'custom'
                            ? 'bg-amber-500 text-white shadow-md'
                            : 'bg-blue-600 text-white shadow-md'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Date Picker - Shows when Custom is selected */}
              {showCustomDate && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-amber-600" />
                    <span className="text-sm font-medium text-amber-700">Custom Date Range</span>
                  </div>
                  <div className="flex flex-wrap gap-3 items-center">
                    <div className="flex-1 min-w-[120px]">
                      <label className="block text-xs text-gray-600 mb-1">From</label>
                      <input
                        type="date"
                        value={from}
                        onChange={(e) => setFrom(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white text-gray-800 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition"
                      />
                    </div>
                    <div className="flex-1 min-w-[120px]">
                      <label className="block text-xs text-gray-600 mb-1">To</label>
                      <input
                        type="date"
                        value={to}
                        onChange={(e) => setTo(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white text-gray-800 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition"
                      />
                    </div>
                    <button
                      onClick={fetchReport}
                      disabled={loading}
                      className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm hover:bg-amber-700 transition shadow-sm disabled:opacity-50 self-end"
                    >
                      Apply
                    </button>
                  </div>
                </div>
              )}

              {/* Payment Status Filter - As Button Group */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide flex items-center gap-2">
                  <DollarSign className="w-3.5 h-3.5" />
                  Payment Status
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => setDueStatusFilter("all")}
                    className={`px-4 py-2.5 rounded-xl text-sm font-medium transition ${
                      dueStatusFilter === "all"
                        ? "bg-gray-800 text-white shadow-md"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    📋 All
                  </button>
                  <button
                    onClick={() => setDueStatusFilter("due")}
                    className={`px-4 py-2.5 rounded-xl text-sm font-medium transition ${
                      dueStatusFilter === "due"
                        ? "bg-red-500 text-white shadow-md"
                        : "bg-red-50 text-red-700 hover:bg-red-100"
                    }`}
                  >
                    ⚠️ Due
                  </button>
                  <button
                    onClick={() => setDueStatusFilter("no_due")}
                    className={`px-4 py-2.5 rounded-xl text-sm font-medium transition ${
                      dueStatusFilter === "no_due"
                        ? "bg-emerald-500 text-white shadow-md"
                        : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    }`}
                  >
                    ✅ Paid
                  </button>
                </div>
              </div>

              {/* Active Filters Tags */}
              {(customerFilter || dueStatusFilter !== "all" || type !== "daily" || searchTerm) && (
                <div className="pt-3 border-t border-gray-100">
                  <div className="flex flex-wrap gap-2">
                    {type === "all" && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-100 text-purple-700 rounded-full text-xs font-medium">
                        🗓️ All Records
                      </span>
                    )}
                    {type === "weekly" && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-100 text-blue-700 rounded-full text-xs font-medium">
                        📆 Last 7 Days
                      </span>
                    )}
                    {type === "monthly" && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-100 text-indigo-700 rounded-full text-xs font-medium">
                        📊 This Month
                      </span>
                    )}
                    {type === "custom" && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-100 text-amber-700 rounded-full text-xs font-medium">
                        ⚙️ Custom
                        {from && to && ` (${formatDate(from)} - ${formatDate(to)})`}
                        <button onClick={() => { setType("daily"); setShowCustomDate(false); }} className="hover:text-amber-900">×</button>
                      </span>
                    )}
                    {searchTerm && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-100 text-blue-700 rounded-full text-xs font-medium">
                        🔍 "{searchTerm}"
                        <button onClick={() => setSearchTerm("")} className="hover:text-blue-900">×</button>
                      </span>
                    )}
                    {customerFilter && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-100 text-indigo-700 rounded-full text-xs font-medium">
                        {customerFilter === WALKIN_CUSTOMER_NAME ? "🚶 Walk-in Customer" : `👤 ${customerFilter}`}
                        <button onClick={() => setCustomerFilter("")} className="hover:text-indigo-900">×</button>
                      </span>
                    )}
                    {dueStatusFilter === "due" && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-100 text-red-700 rounded-full text-xs font-medium">
                        ⚠️ Due Only
                        <button onClick={() => setDueStatusFilter("all")} className="hover:text-red-900">×</button>
                      </span>
                    )}
                    {dueStatusFilter === "no_due" && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-100 text-emerald-700 rounded-full text-xs font-medium">
                        ✅ Paid Only
                        <button onClick={() => setDueStatusFilter("all")} className="hover:text-emerald-900">×</button>
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {loading && (
          <div className="text-center py-16">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-blue-200 border-t-blue-600"></div>
            <p className="mt-4 text-gray-500 text-sm font-medium">Loading report...</p>
          </div>
        )}

        {!loading && !error && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-5 text-white shadow-lg hover:shadow-xl transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-blue-100 text-xs font-medium uppercase tracking-wider">Total Sales</p>
                    <p className="text-2xl font-bold mt-1 tracking-tight">{formatCurrency(summary.grandTotal)}</p>
                    <p className="text-blue-200 text-xs mt-1">{bills.length} transactions</p>
                  </div>
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                    <TrendingUp className="w-6 h-6 text-white" />
                  </div>
                </div>
              </div>
              
              <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-2xl p-5 text-white shadow-lg hover:shadow-xl transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-emerald-100 text-xs font-medium uppercase tracking-wider">Total Received</p>
                    <p className="text-2xl font-bold mt-1 tracking-tight">{formatCurrency(summary.totalPaid)}</p>
                    <p className="text-emerald-200 text-xs mt-1">Collection rate: {summary.grandTotal > 0 ? ((summary.totalPaid / summary.grandTotal) * 100).toFixed(1) : 0}%</p>
                  </div>
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                    <Wallet className="w-6 h-6 text-white" />
                  </div>
                </div>
              </div>
              
              <div className="bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl p-5 text-white shadow-lg hover:shadow-xl transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-amber-100 text-xs font-medium uppercase tracking-wider">Pending Amount</p>
                    <p className="text-2xl font-bold mt-1 tracking-tight">{formatCurrency(summary.totalDue)}</p>
                    <p className="text-amber-200 text-xs mt-1">
                      {bills.filter(b => b.due > 0.01).length} bills with dues
                    </p>
                  </div>
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                    <Clock className="w-6 h-6 text-white" />
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100/50 p-4 mb-6 flex flex-wrap justify-between items-center gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gray-100 rounded-xl">
                  <Receipt className="w-5 h-5 text-gray-600" />
                </div>
                <div>
                  <span className="text-sm text-gray-500">Total Bills:</span>
                  <span className="font-bold text-gray-900 text-lg ml-2">{bills.length}</span>
                </div>
              </div>
              <div className="flex items-center gap-3 text-sm text-gray-400">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 bg-emerald-500 rounded-full"></span>
                  Paid: {bills.filter(b => b.due <= 0.01).length}
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 bg-amber-500 rounded-full"></span>
                  Partial: {bills.filter(b => b.due > 0.01 && b.paid > 0).length}
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 bg-red-500 rounded-full"></span>
                  Pending: {bills.filter(b => b.due > 0.01 && b.paid === 0).length}
                </span>
              </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100/50 overflow-hidden hover:shadow-md transition-shadow">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gradient-to-r from-gray-50 to-gray-100 border-b border-gray-200">
                    <tr>
                      <th className="px-4 py-3.5 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Bill No</th>
                      <th className="px-4 py-3.5 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Date</th>
                      <th className="px-4 py-3.5 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Customer</th>
                      <th className="px-4 py-3.5 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                      <th className="px-4 py-3.5 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">Rate Type</th>
                      <th className="px-4 py-3.5 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Amount</th>
                      <th className="px-4 py-3.5 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Paid</th>
                      <th className="px-4 py-3.5 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Due</th>
                      <th className="px-4 py-3.5 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {bills.length > 0 ? (
                      bills.map((bill, index) => {
                        const status = getStatusBadge(bill);
                        return (
                          <tr key={bill._id || bill.id || index} className="hover:bg-gray-50/70 transition-colors">
                            <td className="px-4 py-3.5">
                              <span className="font-semibold text-gray-900">#{bill.billNumber}</span>
                            </td>
                            <td className="px-4 py-3.5 text-gray-600 text-sm">
                              {formatDate(bill.date)}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-2">
                                <User className="w-3.5 h-3.5 text-gray-400" />
                                <span className="text-gray-700 text-sm font-medium">{bill.customer}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${status.class}`}>
                                {status.icon}
                                {status.label}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                                bill.rateType === 'wholesale' 
                                  ? 'bg-purple-100 text-purple-700' 
                                  : 'bg-indigo-100 text-indigo-700'
                              }`}>
                                {bill.rateType === 'wholesale' ? '💰 Wholesale' : '🏷️ Retail'}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right font-semibold text-blue-600">
                              {formatCurrency(bill.total)}
                            </td>
                            <td className="px-4 py-3.5 text-right font-semibold text-emerald-600">
                              {formatCurrency(bill.paid)}
                            </td>
                            <td className={`px-4 py-3.5 text-right font-semibold ${bill.due > 0.01 ? 'text-red-600' : 'text-gray-400'}`}>
                              {formatCurrency(bill.due)}
                            </td>
<td className="px-4 py-3.5">
  <div className="flex flex-wrap gap-1.5 justify-center">
    {/* Edit in POS */}
    <button
      onClick={() => handleEditBill(bill)}
      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors text-xs font-semibold"
      title="Edit this bill in the POS screen"
    >
      <Edit className="w-3.5 h-3.5" />
      POS
    </button>

    {/* Edit in Retail POS */}
    <button
      onClick={() => handleEditBillRetail(bill)}
      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-indigo-100 text-indigo-700 rounded-lg hover:bg-indigo-200 transition-colors text-xs font-semibold"
      title="Edit this bill in the Retail POS screen"
    >
      <Tag className="w-3.5 h-3.5" />
      Retail
    </button>

    {/* Payment History */}
    <button
      onClick={() => fetchPaymentHistory(bill)}
      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 transition-colors text-xs font-semibold"
      title="View payment history"
    >
      <DollarSign className="w-3.5 h-3.5" />
      History
    </button>

    {/* Pay Due — only if there is a due */}
    {bill.due > 0.01 && (
      <button
        onClick={() => handlePayDue(bill)}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-100 text-amber-800 rounded-lg hover:bg-amber-200 transition-colors text-xs font-semibold"
        title="Record a payment against this bill"
      >
        <PlusCircle className="w-3.5 h-3.5" />
        Pay
      </button>
    )}

    {/* Print */}
    <button
      onClick={() => handlePrintBillWeb(bill)}
      className="p-1.5 bg-emerald-100 text-emerald-600 rounded-lg hover:bg-emerald-200 transition-colors"
      title="Print this bill"
    >
      <Printer className="w-3.5 h-3.5" />
    </button>

    {/* Delete — admin only */}
    {canDelete && (
      <button
        onClick={() => handleDeleteBill(bill)}
        className="p-1.5 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors"
        title="Delete this bill permanently"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
</td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan="9" className="text-center py-16">
                          <div className="flex flex-col items-center">
                            <div className="w-20 h-20 bg-gray-100 rounded-2xl flex items-center justify-center mb-4">
                              <Receipt className="w-10 h-10 text-gray-300" />
                            </div>
                            <p className="text-gray-500 font-medium">No data found</p>
                            <p className="text-sm text-gray-400 mt-1">Try adjusting your filters</p>
                            <button
                              onClick={clearAllFilters}
                              className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm hover:bg-blue-700 transition shadow-sm"
                            >
                              Clear Filters
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {bills.length > 0 && (
                <div className="px-4 py-3 bg-gray-50/50 border-t border-gray-100 flex justify-between items-center">
                  <span className="text-xs text-gray-400">
                    Showing {bills.length} record{bills.length !== 1 ? 's' : ''}
                  </span>
                  <span className="text-xs text-gray-400">
                    Last updated: {new Date().toLocaleTimeString()}
                  </span>
                </div>
              )}
            </div>
          </>
        )}

        {/* Payment Modal */}
        {showPaymentModal && selectedBill && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={closePaymentModal}>
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="sticky top-0 bg-gradient-to-r from-amber-500 to-orange-500 p-5 rounded-t-2xl text-white">
                <h3 className="text-lg font-bold">Pay Due Amount</h3>
                <p className="text-amber-100 text-sm mt-1">
                  Bill #{selectedBill.billNumber} - {selectedBill.customer || WALKIN_CUSTOMER_NAME}
                </p>
              </div>
              
              <div className="p-5 space-y-5">
                <div className="bg-gray-50 p-4 rounded-xl space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Bill Total:</span>
                    <span className="font-semibold text-gray-900">{formatCurrency(selectedBill.total)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Already Paid:</span>
                    <span className="text-emerald-600 font-semibold">{formatCurrency(selectedBill.paid)}</span>
                  </div>
                  <div className="flex justify-between text-sm pt-2 border-t border-gray-200">
                    <span className="font-bold text-gray-900">Remaining Due:</span>
                    <span className="text-red-600 font-bold text-lg">{formatCurrency(selectedBill.due)}</span>
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Payment Amount (₹)
                  </label>
                  <input
                    type="number"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none text-gray-900 bg-white text-lg font-semibold"
                    placeholder="Enter amount"
                    min="1"
                    max={selectedBill.due}
                    step="0.01"
                    disabled={processingPayment}
                    autoFocus
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Payment Method</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => { setPaymentMethod("cash"); setTransactionId(""); }}
                      className={`p-3 border-2 rounded-xl font-medium transition ${
                        paymentMethod === "cash"
                          ? "border-amber-500 bg-amber-50 text-amber-700 shadow-sm"
                          : "border-gray-200 bg-white text-gray-700 hover:border-amber-300"
                      }`}
                    >
                      💵 Cash
                    </button>
                    <button
                      onClick={() => setPaymentMethod("upi")}
                      className={`p-3 border-2 rounded-xl font-medium transition ${
                        paymentMethod === "upi"
                          ? "border-amber-500 bg-amber-50 text-amber-700 shadow-sm"
                          : "border-gray-200 bg-white text-gray-700 hover:border-amber-300"
                      }`}
                    >
                      📱 UPI
                    </button>
                  </div>
                </div>

                {paymentMethod === "upi" && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Transaction ID (Optional)
                    </label>
                    <input
                      type="text"
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none text-gray-900 bg-white"
                      placeholder="Enter UPI transaction ID"
                    />
                  </div>
                )}
              </div>
              
              <div className="sticky bottom-0 bg-white p-4 border-t rounded-b-2xl flex gap-3">
                <button
                  onClick={closePaymentModal}
                  className="flex-1 px-4 py-2.5 text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition font-medium"
                  disabled={processingPayment}
                >
                  Cancel
                </button>
                <button
                  onClick={processPayment}
                  className="flex-1 px-4 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl hover:shadow-lg transition font-medium disabled:opacity-50"
                  disabled={processingPayment}
                >
                  {processingPayment ? "Processing..." : `Pay ${formatCurrency(parseFloat(paymentAmount) || 0)}`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Payment History Modal */}
        {showPaymentHistoryModal && selectedBillForHistory && (
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" 
            onClick={() => setShowPaymentHistoryModal(false)}
          >
            <div 
              className="bg-white rounded-2xl shadow-2xl max-w-md w-full max-h-[85vh] flex flex-col" 
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 bg-gradient-to-r from-purple-500 to-indigo-600 p-5 rounded-t-2xl text-white">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-lg font-bold">Payment History</h3>
                    <p className="text-purple-100 text-sm mt-1">
                      Bill #{selectedBillForHistory.billNumber} - {selectedBillForHistory.customer || WALKIN_CUSTOMER_NAME}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {paymentHistory.length > 0 && (
                      <button
                        onClick={handlePrintPaymentHistory}
                        className="px-3 py-1.5 bg-white/20 backdrop-blur-sm rounded-lg text-sm font-medium hover:bg-white/30 transition"
                      >
                        🖨️ Print
                      </button>
                    )}
                    <button
                      onClick={() => setShowPaymentHistoryModal(false)}
                      className="px-3 py-1.5 bg-white/20 backdrop-blur-sm rounded-lg text-sm font-medium hover:bg-white/30 transition"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              </div>
              
              <div className="p-4 bg-gray-50 border-b">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white p-3 rounded-xl shadow-sm">
                    <p className="text-xs text-gray-500">Total Bill</p>
                    <p className="text-sm font-bold text-gray-900">{formatCurrency(selectedBillForHistory.total)}</p>
                  </div>
                  <div className="bg-white p-3 rounded-xl shadow-sm">
                    <p className="text-xs text-gray-500">Total Paid</p>
                    <p className="text-sm font-bold text-emerald-600">{formatCurrency(selectedBillForHistory.totalPaid || 0)}</p>
                  </div>
                  <div className="bg-white p-3 rounded-xl shadow-sm">
                    <p className="text-xs text-gray-500">Original Payment</p>
                    <p className="text-sm font-bold text-blue-600">{formatCurrency(selectedBillForHistory.originalPaid || 0)}</p>
                  </div>
                  <div className="bg-white p-3 rounded-xl shadow-sm">
                    <p className="text-xs text-gray-500">Remaining Due</p>
                    <p className={`text-sm font-bold ${selectedBillForHistory.remainingDue > 0.01 ? 'text-red-600' : 'text-emerald-600'}`}>
                      {formatCurrency(selectedBillForHistory.remainingDue || 0)}
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4">
                {loadingHistory ? (
                  <div className="text-center py-8">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
                    <p className="mt-2 text-sm text-gray-500">Loading payment history...</p>
                  </div>
                ) : paymentHistory.length > 0 ? (
                  <div className="space-y-3">
                    {paymentHistory.map((payment, index) => (
                      <div key={index} className="border border-gray-100 rounded-xl p-4 bg-white hover:shadow-md transition">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-gray-900">#{index + 1}</span>
                              <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                                payment.paymentMethod === 'cash' ? 'bg-emerald-100 text-emerald-700' :
                                payment.paymentMethod === 'upi' ? 'bg-blue-100 text-blue-700' :
                                'bg-gray-100 text-gray-700'
                              }`}>
                                {payment.paymentMethod.toUpperCase()}
                              </span>
                              {payment.recordedBy && payment.recordedBy !== 'system' && (
                                <span className="text-xs text-gray-400">
                                  👤 {payment.recordedBy}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-gray-500 mt-1">
                              {new Date(payment.date).toLocaleString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </div>
                            {payment.transactionId && (
                              <div className="text-xs text-gray-500 mt-1">
                                TXN: <span className="font-mono">{payment.transactionId}</span>
                              </div>
                            )}
                            {payment.notes && (
                              <div className="text-xs text-gray-500 mt-1 italic">
                                📝 {payment.notes}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-2 ml-4">
                            <span className="text-lg font-bold text-emerald-600">
                              {formatCurrency(payment.amount)}
                            </span>
                            {canDelete && (
                              <button
                                onClick={() => handleDeletePayment(index)}
                                disabled={deletingPayment}
                                className="text-red-400 hover:text-red-600 text-sm disabled:opacity-50 transition"
                                title="Delete Payment"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <DollarSign className="w-8 h-8 text-gray-300" />
                    </div>
                    <p className="text-gray-600 font-medium">No additional payments</p>
                    <p className="text-xs text-gray-400 mt-1">Only the original payment at bill creation</p>
                  </div>
                )}
              </div>
              
              <div className="sticky bottom-0 bg-white p-4 border-t rounded-b-2xl flex gap-2">
                <button
                  onClick={() => setShowPaymentHistoryModal(false)}
                  className="flex-1 px-4 py-2.5 bg-gray-600 text-white rounded-xl hover:bg-gray-700 transition font-medium"
                >
                  Close
                </button>
                {selectedBillForHistory?.remainingDue > 0.01 && (
                  <button
                    onClick={() => {
                      setShowPaymentHistoryModal(false);
                      const bill = bills.find(b => (b._id || b.id) === (selectedBillForHistory._id || selectedBillForHistory.id));
                      if (bill) handlePayDue(bill);
                    }}
                    className="px-4 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl hover:shadow-lg transition font-medium"
                  >
                    Pay Due
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Reports;