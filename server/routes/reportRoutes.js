const express = require('express');
const router = express.Router();
const Bill = require('../models/Bill');
const mongoose = require('mongoose');

// In reports.js - Update the /bills route
router.get('/bills', async (req, res) => {
  try {
    const { type, from, to, customer, companyId } = req.query;

    if (!companyId) {
      return res.status(400).json({
        success: false,
        error: "Company ID required"
      });
    }

    console.log("Report request received with parameters:", req.query);

    // Build date range
    const dateRange = buildDateRange(type, from, to);
    if (!dateRange) {
      return res.status(400).json({
        success: false,
        error: "Invalid type. Use: daily, weekly, monthly, all, or custom"
      });
    }

    // Build query
    const query = {
      companyId: companyId,
      billDate: dateRange
    };

    // Add customer filter if specified
    addCustomerFilter(query, customer);

    // Fetch bills with populated product details
    const bills = await Bill.find(query)
      .populate({
        path: 'items.productId',
        model: 'Product',
        select: 'name productCode uom',
        populate: {
          path: 'uom',
          select: 'name'
        }
      })
      .sort({ billNumber: -1 });

    // Process bills and calculate summaries
    const result = processBills(bills);

    res.json({
      success: true,
      count: bills.length,
      filter: customer || 'All Customers',
      summary: result.summary,
      bills: result.formattedBills
    });

  } catch (error) {
    console.error("Report error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch report",
      message: error.message
    });
  }
});

// Helper function to build date range
function buildDateRange(type, from, to) {
  const now = new Date();
  let startDate, endDate;

  switch (type) {
    case 'daily':
      startDate = new Date(now);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(now);
      endDate.setHours(23, 59, 59, 999);
      break;

    case 'weekly':
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 7);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(now);
      endDate.setHours(23, 59, 59, 999);
      break;

    case 'monthly':
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(now);
      endDate.setHours(23, 59, 59, 999);
      break;

    case 'all':
      startDate = new Date(2000, 0, 1);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(now);
      endDate.setHours(23, 59, 59, 999);
      break;

    case 'custom':
      if (!from || !to) {
        return null;
      }
      startDate = new Date(from);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(to);
      endDate.setHours(23, 59, 59, 999);
      break;

    default:
      return null;
  }

  return { $gte: startDate, $lte: endDate };
}

// Helper function to add customer filter
function addCustomerFilter(query, customer) {
  if (!customer || customer === '' || customer === 'All Customers') {
    return;
  }

  if (customer === 'Walk-in') {
    query.$or = [
      { 'customer.name': { $exists: false } },
      { 'customer.name': null },
      { 'customer.name': '' },
      { 'customer.name': 'Walk-in' }
    ];
  } else {
    query['customer.name'] = customer;
  }
}

// Helper function to process bills and calculate summaries
function processBills(bills) {
  const summary = {
    grandTotal: 0,
    totalDiscount: 0,
    totalPaidFromBill: 0,
    totalPaidFromHistory: 0,
    totalPaid: 0,
    totalDue: 0,
    totalItems: 0
  };

  const formattedBills = bills.map(bill => {
    // Calculate payment details
    const paidFromHistory = (bill.paymentHistory || []).reduce((sum, p) => sum + p.amount, 0);
    const paidDuringBilling = bill.paidAmount || 0;
    const totalPaid = paidDuringBilling + paidFromHistory;
    const totalDue = Math.max(0, (bill.total || 0) - totalPaid);

    // Calculate item count
    const itemCount = bill.items.reduce((sum, i) => sum + i.quantity, 0);

    // Update summary
    summary.grandTotal += bill.total || 0;
    summary.totalDiscount += bill.discountAmount || 0;
    summary.totalPaidFromBill += paidDuringBilling;
    summary.totalPaidFromHistory += paidFromHistory;
    summary.totalPaid += totalPaid;
    summary.totalDue += totalDue;
    summary.totalItems += itemCount;

    // Format items with product names from populated data
    const formattedItems = bill.items.map(item => ({
      productId: item.productId?._id || item.productId,
      name: item.productId?.name || 'Unknown Product',
      productCode: item.productId?.productCode,
      uom: item.productId?.uom?.name || item.uom || null,
      quantity: item.quantity,
      price: item.price,
      total: item.total
    }));

    // Return formatted bill
    return {
      _id: bill._id,
      id: bill._id,
      billNumber: bill.billNumber,
      date: bill.billDate,
      customer: bill.customer?.name || "Walk-in",
      customerPhone: bill.customer?.phone,
      paymentMethod: bill.paymentMethod,
      rateType: bill.rateType || 'retail',
      itemCount,
      total: bill.total,
      discount: bill.discount,
      discountAmount: bill.discountAmount,
      OriginalPaid: paidDuringBilling,  // Keep as OriginalPaid for frontend compatibility
      OriginalDue: bill.dueAmount || 0,  // Keep as OriginalDue for frontend compatibility
      paidFromHistory: paidFromHistory,  // Keep as paidFromHistory for frontend compatibility
      currentDue: totalDue,              // Keep as currentDue for frontend compatibility
      items: formattedItems,
      subtotal: bill.subtotal,
      cashPaid: bill.cashPaid,
      upiPaid: bill.upiPaid,
      status: bill.status,
      paymentHistory: bill.paymentHistory
    };
  });

  return { summary, formattedBills };
}

// ✅ NEW ROUTE: Get single bill by ID
router.get('/bills/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { companyId } = req.query;

    if (!companyId) {
      return res.status(400).json({
        success: false,
        error: "Company ID required"
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: "Invalid bill ID format"
      });
    }

    const bill = await Bill.findOne({
      _id: id,
      companyId: companyId
    });

    if (!bill) {
      return res.status(404).json({
        success: false,
        error: "Bill not found"
      });
    }

    // Calculate payment history totals
    const paidFromHistory = (bill.paymentHistory || []).reduce((sum, p) => sum + p.amount, 0);
    const combinedPaid = (bill.paidAmount || 0) + paidFromHistory;
    const combinedDue = Math.max(0, (bill.total || 0) - combinedPaid);
    const itemCount = bill.items.reduce((sum, i) => sum + i.quantity, 0);

    const formattedBill = {
      _id: bill._id,
      id: bill._id,
      billNumber: bill.billNumber,
      date: bill.billDate,
      customer: bill.customer?.name || "Walk-in",
      customerPhone: bill.customer?.phone,
      paymentMethod: bill.paymentMethod,
      itemCount,
      total: bill.total,
      salesType: bill.rateType,
      discount: bill.discount,
      discountAmount: bill.discountAmount,
      paidOriginal: bill.paidAmount,
      dueOriginal: bill.dueAmount,
      paidFromHistory: paidFromHistory,
      paid: combinedPaid,
      due: combinedDue,
      items: bill.items.map(item => {
        const itemObj = item.toObject ? item.toObject() : item;
        return {
          ...itemObj,
          uom: itemObj.uom || null
        };
      }),
      subtotal: bill.subtotal,
      cashPaid: bill.cashPaid,
      upiPaid: bill.upiPaid,
      returnAmount: bill.returnAmount,
      status: bill.status,
      paymentHistory: bill.paymentHistory,
      createdAt: bill.createdAt,
      updatedAt: bill.updatedAt
    };

    res.json({
      success: true,
      data: formattedBill
    });

  } catch (error) {
    console.error("Error fetching bill by ID:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch bill",
      message: error.message
    });
  }
});

// ✅ NEW API: Get unique customers for filter
router.get('/customers', async (req, res) => {
  try {
    const { companyId } = req.query;

    if (!companyId) {
      return res.status(400).json({
        success: false,
        error: "Company ID required"
      });
    }

    // Get distinct customer names from bills
    const customerNames = await Bill.distinct('customer.name', {
      companyId: new mongoose.Types.ObjectId(companyId),
      'customer.name': { $ne: null }
    });

    // Filter out empty strings and sort
    const filteredCustomers = customerNames
      .filter(name => name && name.trim() !== '' && name !== 'Walk-in')
      .sort();

    // Add Walk-in as first option
    const customers = ['Walk-in', ...filteredCustomers];

    res.json({
      success: true,
      customers: filteredCustomers
    });

  } catch (error) {
    console.error("Error fetching customers:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ✅ NEW API: Get Collection by Date Range
router.get('/collection-by-date', async (req, res) => {
  try {
    const { companyId, from, to } = req.query;

    if (!companyId) {
      return res.status(400).json({
        success: false,
        error: "Company ID required"
      });
    }

    console.log("Collection by date request received with parameters:", req.query);

    let startDate, endDate;

    if (from && to) {
      startDate = new Date(from);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(to);
      endDate.setHours(23, 59, 59, 999);
    } else {
      const today = new Date();
      startDate = new Date(today);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(today);
      endDate.setHours(23, 59, 59, 999);
    }

    const bills = await Bill.find({
      companyId: new mongoose.Types.ObjectId(companyId),
      billDate: { $gte: startDate, $lte: endDate },
      status: { $ne: 'cancelled' }
    });

    let totalCash = 0;
    let totalUpi = 0;
    let totalCredit = 0;
    let totalMixed = 0;
    let totalCard = 0;
    let dailyBreakdown = {};

    bills.forEach(bill => {
      const dateKey = bill.billDate.toISOString().split('T')[0];

      if (!dailyBreakdown[dateKey]) {
        dailyBreakdown[dateKey] = {
          date: dateKey,
          cash: 0,
          upi: 0,
          credit: 0,
          mixed: 0,
          card: 0,
          total: 0
        };
      }

      const paidFromHistory = (bill.paymentHistory || []).reduce((sum, p) => sum + p.amount, 0);

      switch (bill.paymentMethod) {
        case 'cash':
          totalCash += (bill.paidAmount || 0) + paidFromHistory;
          dailyBreakdown[dateKey].cash += (bill.paidAmount || 0) + paidFromHistory;
          break;
        case 'upi':
          totalUpi += (bill.paidAmount || 0) + paidFromHistory;
          dailyBreakdown[dateKey].upi += (bill.paidAmount || 0) + paidFromHistory;
          break;
        case 'credit':
          totalCredit += (bill.paidAmount || 0) + paidFromHistory;
          dailyBreakdown[dateKey].credit += (bill.paidAmount || 0) + paidFromHistory;
          break;
        case 'mixed':
          totalMixed += (bill.paidAmount || 0) + paidFromHistory;
          dailyBreakdown[dateKey].mixed += (bill.paidAmount || 0) + paidFromHistory;
          totalCash += bill.cashPaid || 0;
          totalUpi += bill.upiPaid || 0;
          dailyBreakdown[dateKey].cash += bill.cashPaid || 0;
          dailyBreakdown[dateKey].upi += bill.upiPaid || 0;
          break;
        case 'card':
          totalCard += (bill.paidAmount || 0) + paidFromHistory;
          dailyBreakdown[dateKey].card += (bill.paidAmount || 0) + paidFromHistory;
          break;
        default:
          totalCash += (bill.paidAmount || 0) + paidFromHistory;
          dailyBreakdown[dateKey].cash += (bill.paidAmount || 0) + paidFromHistory;
          break;
      }

      dailyBreakdown[dateKey].total += (bill.paidAmount || 0) + paidFromHistory;
    });

    const totalCollection = totalCash + totalUpi + totalCredit + totalMixed + totalCard;

    res.json({
      success: true,
      dateRange: {
        from: startDate.toISOString().split('T')[0],
        to: endDate.toISOString().split('T')[0]
      },
      summary: {
        totalCollection,
        cash: totalCash,
        upi: totalUpi,
        credit: totalCredit,
        mixed: totalMixed,
        card: totalCard,
        billCount: bills.length
      },
      dailyBreakdown: Object.values(dailyBreakdown)
    });

  } catch (error) {
    console.error("Collection by date error:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ✅ NEW API: Get Category Breakdown Report
router.get('/category-breakdown', async (req, res) => {
  try {
    const { companyId, startDate, endDate } = req.query;

    if (!companyId) {
      return res.status(400).json({
        success: false,
        error: "Company ID required"
      });
    }

    let dateFilter = {};
    if (startDate && endDate) {
      dateFilter = {
        billDate: {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        }
      };
    }

    const bills = await Bill.aggregate([
      {
        $match: {
          companyId: new mongoose.Types.ObjectId(companyId),
          ...dateFilter
        }
      },
      { $unwind: "$items" },
      {
        $lookup: {
          from: "products",
          localField: "items.productId",
          foreignField: "_id",
          as: "product"
        }
      },
      { $unwind: "$product" },
      {
        $lookup: {
          from: "categories",
          localField: "product.category",
          foreignField: "_id",
          as: "category"
        }
      },
      { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { $ifNull: ["$category.name", "Uncategorized"] },
          revenue: { $sum: { $multiply: ["$items.quantity", "$items.price"] } },
          quantity: { $sum: "$items.quantity" },
          billCount: { $addToSet: "$_id" }
        }
      },
      {
        $project: {
          name: "$_id",
          revenue: 1,
          quantity: 1,
          billCount: { $size: "$billCount" },
          percentage: {
            $multiply: [
              { $divide: ["$revenue", { $sum: "$revenue" }] },
              100
            ]
          }
        }
      },
      { $sort: { revenue: -1 } }
    ]);

    res.json({
      success: true,
      categories: bills,
      totalCategories: bills.length
    });

  } catch (error) {
    console.error("Category breakdown error:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ✅ NEW API: Get Brand Breakdown Report
router.get('/brand-breakdown', async (req, res) => {
  try {
    const { companyId, startDate, endDate } = req.query;

    if (!companyId) {
      return res.status(400).json({
        success: false,
        error: "Company ID required"
      });
    }

    let dateFilter = {};
    if (startDate && endDate) {
      dateFilter = {
        billDate: {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        }
      };
    }

    const bills = await Bill.aggregate([
      {
        $match: {
          companyId: new mongoose.Types.ObjectId(companyId),
          ...dateFilter
        }
      },
      { $unwind: "$items" },
      {
        $lookup: {
          from: "products",
          localField: "items.productId",
          foreignField: "_id",
          as: "product"
        }
      },
      { $unwind: "$product" },
      {
        $lookup: {
          from: "brands",
          localField: "product.brand",
          foreignField: "_id",
          as: "brand"
        }
      },
      { $unwind: { path: "$brand", preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { $ifNull: ["$brand.name", "Unbranded"] },
          revenue: { $sum: { $multiply: ["$items.quantity", "$items.price"] } },
          quantity: { $sum: "$items.quantity" },
          billCount: { $addToSet: "$_id" }
        }
      },
      {
        $project: {
          name: "$_id",
          revenue: 1,
          quantity: 1,
          billCount: { $size: "$billCount" },
          percentage: {
            $multiply: [
              { $divide: ["$revenue", { $sum: "$revenue" }] },
              100
            ]
          }
        }
      },
      { $sort: { revenue: -1 } }
    ]);

    res.json({
      success: true,
      brands: bills,
      totalBrands: bills.length
    });

  } catch (error) {
    console.error("Brand breakdown error:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ✅ NEW API: Get Combined Category & Brand Dashboard Data
router.get('/dashboard-analytics', async (req, res) => {
  try {
    const { companyId, period, from, to } = req.query;

    if (!companyId) {
      return res.status(400).json({
        success: false,
        error: "Company ID required"
      });
    }

    let startDate, endDate;
    const now = new Date();

    if (period === 'daily') {
      startDate = new Date(now);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(now);
      endDate.setHours(23, 59, 59, 999);
    } else if (period === 'weekly') {
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 7);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(now);
      endDate.setHours(23, 59, 59, 999);
    } else if (period === 'monthly') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(now);
      endDate.setHours(23, 59, 59, 999);
    } else if (period === 'custom') {
      if (!from || !to) {
        return res.status(400).json({
          success: false,
          error: "From and To dates required for custom period"
        });
      }
      startDate = new Date(from);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(to);
      endDate.setHours(23, 59, 59, 999);
    } else {
      return res.status(400).json({
        success: false,
        error: "Invalid period. Use: daily, weekly, monthly, or custom"
      });
    }

    const dateFilter = {
      billDate: { $gte: startDate, $lte: endDate }
    };

    const categoryData = await Bill.aggregate([
      {
        $match: {
          companyId: new mongoose.Types.ObjectId(companyId),
          ...dateFilter
        }
      },
      { $unwind: "$items" },
      {
        $lookup: {
          from: "products",
          localField: "items.productId",
          foreignField: "_id",
          as: "product"
        }
      },
      { $unwind: "$product" },
      {
        $lookup: {
          from: "categories",
          localField: "product.category",
          foreignField: "_id",
          as: "category"
        }
      },
      { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { $ifNull: ["$category.name", "Uncategorized"] },
          revenue: { $sum: { $multiply: ["$items.quantity", "$items.price"] } },
          quantity: { $sum: "$items.quantity" }
        }
      },
      {
        $project: {
          name: "$_id",
          revenue: 1,
          quantity: 1
        }
      },
      { $sort: { revenue: -1 } },
      { $limit: 6 }
    ]);

    const brandData = await Bill.aggregate([
      {
        $match: {
          companyId: new mongoose.Types.ObjectId(companyId),
          ...dateFilter
        }
      },
      { $unwind: "$items" },
      {
        $lookup: {
          from: "products",
          localField: "items.productId",
          foreignField: "_id",
          as: "product"
        }
      },
      { $unwind: "$product" },
      {
        $lookup: {
          from: "brands",
          localField: "product.brand",
          foreignField: "_id",
          as: "brand"
        }
      },
      { $unwind: { path: "$brand", preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { $ifNull: ["$brand.name", "Unbranded"] },
          revenue: { $sum: { $multiply: ["$items.quantity", "$items.price"] } },
          quantity: { $sum: "$items.quantity" }
        }
      },
      {
        $project: {
          name: "$_id",
          revenue: 1,
          quantity: 1
        }
      },
      { $sort: { revenue: -1 } },
      { $limit: 6 }
    ]);

    const topProducts = await Bill.aggregate([
      {
        $match: {
          companyId: new mongoose.Types.ObjectId(companyId),
          ...dateFilter
        }
      },
      { $unwind: "$items" },
      {
        $lookup: {
          from: "products",
          localField: "items.productId",
          foreignField: "_id",
          as: "product"
        }
      },
      { $unwind: "$product" },
      {
        $group: {
          _id: "$items.name",
          productId: { $first: "$items.productId" },
          revenue: { $sum: { $multiply: ["$items.quantity", "$items.price"] } },
          quantity: { $sum: "$items.quantity" }
        }
      },
      {
        $project: {
          name: "$_id",
          revenue: 1,
          quantity: 1
        }
      },
      { $sort: { revenue: -1 } },
      { $limit: 10 }
    ]);

    const dailyTrends = await Bill.aggregate([
      {
        $match: {
          companyId: new mongoose.Types.ObjectId(companyId),
          ...dateFilter
        }
      },
      {
        $group: {
          _id: {
            $dateToString: { format: "%d-%b", date: "$billDate" }
          },
          total: { $sum: "$total" },
          count: { $sum: 1 }
        }
      },
      {
        $project: {
          date: "$_id",
          total: 1,
          count: 1
        }
      },
      { $sort: { date: 1 } }
    ]);

    res.json({
      success: true,
      period,
      dateRange: {
        from: startDate,
        to: endDate
      },
      categories: categoryData,
      brands: brandData,
      topProducts,
      dailyTrends
    });

    console.log("Dashboard analytics generated successfully");

  } catch (error) {
    console.error("Dashboard analytics error:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ✅ NEW API: Get Top Selling Products by Category
router.get('/top-products-by-category', async (req, res) => {
  try {
    const { companyId, category, limit = 10 } = req.query;

    if (!companyId) {
      return res.status(400).json({
        success: false,
        error: "Company ID required"
      });
    }

    const matchStage = {
      companyId: new mongoose.Types.ObjectId(companyId)
    };

    const pipeline = [
      { $match: matchStage },
      { $unwind: "$items" },
      {
        $lookup: {
          from: "products",
          localField: "items.productId",
          foreignField: "_id",
          as: "product"
        }
      },
      { $unwind: "$product" },
      {
        $lookup: {
          from: "categories",
          localField: "product.category",
          foreignField: "_id",
          as: "category"
        }
      },
      { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } }
    ];

    if (category && category !== 'All') {
      pipeline.push({
        $match: { "category.name": category }
      });
    }

    pipeline.push(
      {
        $group: {
          _id: "$items.name",
          productId: { $first: "$items.productId" },
          category: { $first: "$category.name" },
          revenue: { $sum: { $multiply: ["$items.quantity", "$items.price"] } },
          quantity: { $sum: "$items.quantity" }
        }
      },
      {
        $project: {
          name: "$_id",
          category: { $ifNull: ["$category", "Uncategorized"] },
          revenue: 1,
          quantity: 1
        }
      },
      { $sort: { revenue: -1 } },
      { $limit: parseInt(limit) }
    );

    const topProducts = await Bill.aggregate(pipeline);

    res.json({
      success: true,
      category: category || 'All',
      products: topProducts,
      totalProducts: topProducts.length
    });

  } catch (error) {
    console.error("Top products by category error:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ✅ Get customer report summary (for dashboard)
router.get('/customer-summary', async (req, res) => {
  try {
    const { customer, companyId } = req.query;

    if (!companyId) {
      return res.status(400).json({
        success: false,
        error: "Company ID required"
      });
    }

    let query = { companyId: companyId };

    if (customer && customer !== '' && customer !== 'All Customers') {
      if (customer === 'Walk-in') {
        query.$or = [
          { 'customer.name': { $exists: false } },
          { 'customer.name': null },
          { 'customer.name': '' },
          { 'customer.name': 'Walk-in' }
        ];
      } else {
        query['customer.name'] = customer;
      }
    }

    const bills = await Bill.find(query);

    let totalSpent = 0;
    let totalPaid = 0;
    let totalDue = 0;
    let billCount = bills.length;

    bills.forEach(bill => {
      const paidFromHistory = (bill.paymentHistory || []).reduce((sum, p) => sum + p.amount, 0);
      const combinedPaid = (bill.paidAmount || 0) + paidFromHistory;

      totalSpent += bill.total || 0;
      totalPaid += combinedPaid;
      totalDue += Math.max(0, (bill.total || 0) - combinedPaid);
    });

    res.json({
      success: true,
      customer: customer || 'All Customers',
      billCount,
      totalSpent,
      totalPaid,
      totalDue
    });
  } catch (error) {
    console.error("Customer summary error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;