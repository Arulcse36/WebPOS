// controllers/estimateController.js
const Estimate = require('../models/Estimate');
const Bill = require('../models/Bill');
const Product = require('../models/Product');
const Customer = require('../models/Customer');
const Counter = require('../models/Counter');
const Company = require('../models/Company');

// Helper function to round numbers to 2 decimal places
const roundToTwo = (num) => {
  if (num === undefined || num === null) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
};

// 🔢 Generate next estimate number
const getNextEstimateNumber = async (companyId) => {
  const company = await Company.findById(companyId);

  if (!company) {
    throw new Error(`Company not found with ID: ${companyId}`);
  }

  if (!company.companyName) {
    throw new Error(`Company name is missing for company ID: ${companyId}`);
  }

  const year = new Date().getFullYear();
  const counterName = `estimate_${companyId}_${year}`;
  
  const counter = await Counter.findOneAndUpdate(
    {
      companyId: companyId,
      name: counterName
    },
    { $inc: { seq: 1 } },
    {
      returnDocument: "after",
      upsert: true
    }
  );

  return `${company.companyName}-EST-${year}-${String(counter.seq).padStart(4, "0")}`;
};

// ✅ CREATE ESTIMATE
exports.createEstimate = async (req, res) => {
  try {
    let {
      companyId,
      items,
      discount,
      discountAmount,
      total,
      customerId,
      customerName,
      customerPhone,
      customerEmail,
      customerAddress,
      estimateDate,
      validUntil,
      notes,
      rateType,
      status
    } = req.body;

    console.log("Create estimate payload:", req.body);

    if (!companyId) {
      return res.status(400).json({
        success: false,
        message: "Company ID required"
      });
    }

    if (!items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No items in the estimate"
      });
    }

    // Validate products
    for (const item of items) {
      const product = await Product.findOne({ _id: item.productId, companyId });
      if (!product) {
        return res.status(400).json({
          success: false,
          message: `Product not found: ${item.productId}`
        });
      }
    }

    // Prepare items with rounded values
    const estimateItems = items.map((item) => {
      const price = roundToTwo(item.price);
      const totalPrice = roundToTwo(price * item.quantity);

      return {
        productId: item.productId,
        productName: item.productName || 'Unknown Product',
        quantity: item.quantity,
        price: price,
        total: totalPrice,
        uom: item.uom || 'NOS'
      };
    });

    // Calculate totals
    const subtotal = roundToTwo(estimateItems.reduce((sum, i) => sum + i.total, 0));
    const finalDiscountAmount = discountAmount !== undefined
      ? roundToTwo(discountAmount)
      : roundToTwo((subtotal * (discount || 0)) / 100);
    const finalTotal = total !== undefined
      ? roundToTwo(total)
      : roundToTwo(subtotal - finalDiscountAmount);

    // Customer
    let customerDetails = {
      customerId: null,
      name: customerName || "Walk-in Customer",
      phone: customerPhone || "",
      email: customerEmail || "",
      address: customerAddress || ""
    };

    if (customerId) {
      const customer = await Customer.findOne({ _id: customerId, companyId });
      if (customer) {
        customerDetails = {
          customerId: customer._id,
          name: customer.name,
          phone: customer.phone,
          email: customer.email,
          address: customer.address
        };
      }
    }

    // Generate estimate number
    const estimateNumber = await getNextEstimateNumber(companyId);

    const estimate = new Estimate({
      companyId,
      estimateNumber,
      items: estimateItems,
      subtotal,
      rateType: rateType || 'retail',
      discount: roundToTwo(discount || 0),
      discountAmount: finalDiscountAmount,
      total: finalTotal,
      customer: customerDetails,
      status: status || 'draft',
      estimateDate: estimateDate ? new Date(estimateDate) : new Date(),
      validUntil: validUntil ? new Date(validUntil) : null,
      notes: notes || "",
      createdBy: req.user?.name || 'system'
    });

    await estimate.save();

    res.status(201).json({
      success: true,
      message: "Estimate created successfully",
      estimate: estimate
    });

  } catch (error) {
    console.error("Create estimate error:", error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// ✅ GET ALL ESTIMATES - FIXED to show bill number
exports.getEstimates = async (req, res) => {
  try {
    const {
      companyId,
      startDate,
      endDate,
      status,
      customerId,
      search,
      page = 1,
      limit = 20
    } = req.query;

    if (!companyId) {
      return res.status(400).json({
        success: false,
        message: "Company ID required"
      });
    }

    const filter = { companyId };

    if (startDate || endDate) {
      filter.estimateDate = {};
      if (startDate) filter.estimateDate.$gte = new Date(startDate);
      if (endDate) filter.estimateDate.$lte = new Date(endDate);
    }

    if (status) filter.status = status;
    if (customerId) filter['customer.customerId'] = customerId;
    
    if (search) {
      filter.$or = [
        { estimateNumber: { $regex: search, $options: 'i' } },
        { 'customer.name': { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get estimates with bill number populated
    const estimates = await Estimate.find(filter)
      .sort({ estimateDate: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('customer.customerId', 'name phone email')
      .populate({
        path: 'convertedToBillId',
        select: 'billNumber'  // ✅ This fetches billNumber from Bill table
      })
      .lean();

    const total = await Estimate.countDocuments(filter);

    // Format the response
    const formattedEstimates = estimates.map(e => {
      // ✅ Get bill number from populated Bill object
      let billNumber = null;
      let billId = null;
      
      if (e.convertedToBillId) {
        // If populated, get billNumber from Bill object
        if (typeof e.convertedToBillId === 'object') {
          billNumber = e.convertedToBillId.billNumber || null;
          billId = e.convertedToBillId._id || null;
        } else {
          // If just an ID string
          billId = e.convertedToBillId;
        }
      }
      
      // Fallback: if billNumber stored directly in estimate
      if (!billNumber && e.billNumber) {
        billNumber = e.billNumber;
      }

      return {
        _id: e._id,
        estimateNumber: e.estimateNumber,
        items: e.items,
        subtotal: roundToTwo(e.subtotal),
        discount: roundToTwo(e.discount),
        discountAmount: roundToTwo(e.discountAmount),
        total: roundToTwo(e.total),
        rateType: e.rateType,
        customer: e.customer,
        status: e.status,
        estimateDate: e.estimateDate,
        validUntil: e.validUntil,
        convertedToBillId: billId || e.convertedToBillId || null,
        billNumber: billNumber,  // ✅ This will be the actual bill number like "RSA-2026-0052"
        notes: e.notes,
        createdAt: e.createdAt,
        updatedAt: e.updatedAt
      };
    });

    res.json({
      success: true,
      estimates: formattedEstimates,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error("Get estimates error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch estimates"
    });
  }
};

// ✅ GET ESTIMATE REPORT - FIXED to show bill number
exports.getEstimateReport = async (req, res) => {
  try {
    const { companyId, startDate, endDate, status } = req.query;

    if (!companyId) {
      return res.status(400).json({
        success: false,
        message: "Company ID required"
      });
    }

    const filter = { companyId };

    if (startDate || endDate) {
      filter.estimateDate = {};
      if (startDate) filter.estimateDate.$gte = new Date(startDate);
      if (endDate) filter.estimateDate.$lte = new Date(endDate);
    }

    if (status) filter.status = status;

    const estimates = await Estimate.find(filter)
      .sort({ estimateDate: -1 })
      .populate('customer.customerId', 'name phone')
      .populate({
        path: 'convertedToBillId',
        select: 'billNumber'  // ✅ This fetches billNumber from Bill table
      })
      .lean();

    // Calculate summary
    const summary = estimates.reduce((acc, e) => {
      acc.totalEstimates += 1;
      acc.totalAmount += e.total;
      if (e.status === 'converted') {
        acc.convertedCount += 1;
        acc.convertedAmount += e.total;
      }
      if (e.status === 'accepted') {
        acc.acceptedCount += 1;
        acc.acceptedAmount += e.total;
      }
      return acc;
    }, {
      totalEstimates: 0,
      totalAmount: 0,
      convertedCount: 0,
      convertedAmount: 0,
      acceptedCount: 0,
      acceptedAmount: 0
    });

    summary.totalAmount = roundToTwo(summary.totalAmount);
    summary.convertedAmount = roundToTwo(summary.convertedAmount);
    summary.acceptedAmount = roundToTwo(summary.acceptedAmount);

    // Format estimates with bill numbers
    const formattedEstimates = estimates.map(e => {
      // ✅ Get bill number from populated Bill object
      let billNumber = null;
      let billId = null;
      
      if (e.convertedToBillId) {
        if (typeof e.convertedToBillId === 'object') {
          billNumber = e.convertedToBillId.billNumber || null;
          billId = e.convertedToBillId._id || null;
        } else {
          billId = e.convertedToBillId;
        }
      }
      
      if (!billNumber && e.billNumber) {
        billNumber = e.billNumber;
      }

      return {
        _id: e._id,
        estimateNumber: e.estimateNumber,
        customerName: e.customer?.name || 'Walk-in Customer',
        total: roundToTwo(e.total),
        status: e.status,
        estimateDate: e.estimateDate,
        convertedToBillId: billId || e.convertedToBillId || null,
        billNumber: billNumber,  // ✅ This will be the actual bill number like "RSA-2026-0052"
        billId: billId || e.convertedToBillId || null
      };
    });

    res.json({
      success: true,
      estimates: formattedEstimates,
      summary
    });

  } catch (error) {
    console.error("Estimate report error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to generate estimate report"
    });
  }
};

// ✅ GET ESTIMATE BY ID - FIXED to show bill number
exports.getEstimateById = async (req, res) => {
  try {
    const { id } = req.params;
    const { companyId } = req.query;

    if (!companyId) {
      return res.status(400).json({
        success: false,
        message: "Company ID required"
      });
    }

    const estimate = await Estimate.findOne({ _id: id, companyId })
      .populate('customer.customerId', 'name phone email address')
      .populate('items.productId', 'name sku stock retailRate')
      .populate({
        path: 'convertedToBillId',
        select: 'billNumber'  // ✅ This fetches billNumber from Bill table
      })
      .lean();

    if (!estimate) {
      return res.status(404).json({
        success: false,
        message: "Estimate not found"
      });
    }

    // Get bill number from populated Bill object
    let billNumber = null;
    let billId = null;
    
    if (estimate.convertedToBillId) {
      if (typeof estimate.convertedToBillId === 'object') {
        billNumber = estimate.convertedToBillId.billNumber || null;
        billId = estimate.convertedToBillId._id || null;
      } else {
        billId = estimate.convertedToBillId;
      }
    }
    
    if (!billNumber && estimate.billNumber) {
      billNumber = estimate.billNumber;
    }

    // Format the response
    const formattedEstimate = {
      _id: estimate._id,
      estimateNumber: estimate.estimateNumber,
      items: estimate.items.map(item => ({
        productId: item.productId._id || item.productId,
        productName: item.productName,
        quantity: item.quantity,
        price: roundToTwo(item.price),
        total: roundToTwo(item.total),
        uom: item.uom || 'NOS'
      })),
      subtotal: roundToTwo(estimate.subtotal),
      discount: roundToTwo(estimate.discount),
      discountAmount: roundToTwo(estimate.discountAmount),
      total: roundToTwo(estimate.total),
      rateType: estimate.rateType,
      customerId: estimate.customer.customerId?._id || null,
      customerName: estimate.customer.name,
      customerPhone: estimate.customer.phone,
      customerEmail: estimate.customer.email,
      customerAddress: estimate.customer.address,
      status: estimate.status,
      estimateDate: estimate.estimateDate,
      validUntil: estimate.validUntil,
      convertedToBillId: billId || estimate.convertedToBillId || null,
      billNumber: billNumber,  // ✅ This will be the actual bill number like "RSA-2026-0052"
      notes: estimate.notes,
      createdAt: estimate.createdAt,
      updatedAt: estimate.updatedAt
    };


    console.log("Fetched estimate:", formattedEstimate);
    res.json(formattedEstimate);

  } catch (error) {
    console.error("Get estimate error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch estimate"
    });
  }
};

// ✅ UPDATE ESTIMATE
exports.updateEstimate = async (req, res) => {
  try {
    const { id } = req.params;
    const { companyId } = req.query;
    let {
      items,
      discount,
      discountAmount,
      total,
      customerId,
      customerName,
      customerPhone,
      customerEmail,
      customerAddress,
      estimateDate,
      validUntil,
      notes,
      rateType,
      status,
      convertedToBillId,
      billNumber
    } = req.body;

    console.log("Update estimate payload:", req.body);

    if (!companyId) {
      return res.status(400).json({
        success: false,
        message: "Company ID required"
      });
    }

    const existingEstimate = await Estimate.findOne({ _id: id, companyId });
    if (!existingEstimate) {
      return res.status(404).json({
        success: false,
        message: "Estimate not found"
      });
    }

    // If updating status to 'converted', we need to allow it
    // If already converted, only allow updating certain fields
    if (existingEstimate.status === 'converted' && status !== 'converted') {
      // Allow updating bill reference even if converted
      if (convertedToBillId || billNumber) {
        // Only update bill reference fields
        const updateData = {
          convertedToBillId: convertedToBillId || existingEstimate.convertedToBillId,
          billNumber: billNumber || existingEstimate.billNumber,
          notes: notes || existingEstimate.notes,
          updatedAt: new Date()
        };
        
        const updatedEstimate = await Estimate.findOneAndUpdate(
          { _id: id, companyId },
          updateData,
          { new: true, runValidators: true }
        );

        return res.json({
          success: true,
          message: "Estimate bill reference updated successfully",
          estimate: updatedEstimate
        });
      }
      
      return res.status(400).json({
        success: false,
        message: "Cannot update a converted estimate's items or details"
      });
    }

    // Don't allow updating items if converted
    if (existingEstimate.status === 'converted') {
      return res.status(400).json({
        success: false,
        message: "Cannot update a converted estimate"
      });
    }

    if (!items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No items in the estimate"
      });
    }

    // Validate products
    for (const item of items) {
      const product = await Product.findOne({ _id: item.productId, companyId });
      if (!product) {
        return res.status(400).json({
          success: false,
          message: `Product not found: ${item.productId}`
        });
      }
    }

    // Prepare items with rounded values
    const estimateItems = items.map((item) => {
      const price = roundToTwo(item.price);
      const totalPrice = roundToTwo(price * item.quantity);

      return {
        productId: item.productId,
        productName: item.productName || 'Unknown Product',
        quantity: item.quantity,
        price: price,
        total: totalPrice,
        uom: item.uom || 'NOS'
      };
    });

    // Calculate totals
    const subtotal = roundToTwo(estimateItems.reduce((sum, i) => sum + i.total, 0));
    const finalDiscountAmount = discountAmount !== undefined
      ? roundToTwo(discountAmount)
      : roundToTwo((subtotal * (discount || 0)) / 100);
    const finalTotal = total !== undefined
      ? roundToTwo(total)
      : roundToTwo(subtotal - finalDiscountAmount);

    // Customer
    let customerDetails = {
      customerId: null,
      name: customerName || "Walk-in Customer",
      phone: customerPhone || "",
      email: customerEmail || "",
      address: customerAddress || ""
    };

    if (customerId) {
      const customer = await Customer.findOne({ _id: customerId, companyId });
      if (customer) {
        customerDetails = {
          customerId: customer._id,
          name: customer.name,
          phone: customer.phone,
          email: customer.email,
          address: customer.address
        };
      }
    }

    // Build update data
    const updateData = {
      items: estimateItems,
      subtotal,
      rateType: rateType || existingEstimate.rateType,
      discount: roundToTwo(discount || 0),
      discountAmount: finalDiscountAmount,
      total: finalTotal,
      customer: customerDetails,
      estimateDate: estimateDate ? new Date(estimateDate) : existingEstimate.estimateDate,
      validUntil: validUntil ? new Date(validUntil) : existingEstimate.validUntil,
      notes: notes || existingEstimate.notes,
      updatedAt: new Date()
    };

    // Only update status if provided and not converted
    if (status && status !== 'converted') {
      updateData.status = status;
    }

    // Allow updating bill reference separately
    if (convertedToBillId) {
      updateData.convertedToBillId = convertedToBillId;
    }
    if (billNumber) {
      updateData.billNumber = billNumber;
    }

    const updatedEstimate = await Estimate.findOneAndUpdate(
      { _id: id, companyId },
      updateData,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: "Estimate updated successfully",
      estimate: updatedEstimate
    });

  } catch (error) {
    console.error("Update estimate error:", error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// ✅ DELETE ESTIMATE
exports.deleteEstimate = async (req, res) => {
  try {
    const { id } = req.params;
    const { companyId } = req.query;

    if (!companyId) {
      return res.status(400).json({
        success: false,
        message: "Company ID required"
      });
    }

    const estimate = await Estimate.findOne({ _id: id, companyId });
    if (!estimate) {
      return res.status(404).json({
        success: false,
        message: "Estimate not found"
      });
    }

    // Don't allow deleting if converted
    if (estimate.status === 'converted') {
      return res.status(400).json({
        success: false,
        message: "Cannot delete a converted estimate"
      });
    }

    await Estimate.findOneAndDelete({ _id: id, companyId });

    res.json({
      success: true,
      message: "Estimate deleted successfully"
    });

  } catch (error) {
    console.error("Delete estimate error:", error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// ✅ CONVERT ESTIMATE TO BILL
exports.convertToBill = async (req, res) => {
  try {
    const { id } = req.params;
    const { companyId } = req.query;
    const { paymentMethod, paidAmount, dueAmount, cashPaid, upiPaid } = req.body;

    console.log("🔄 Converting estimate to bill:", id);

    if (!companyId) {
      return res.status(400).json({
        success: false,
        message: "Company ID required"
      });
    }

    const estimate = await Estimate.findOne({ _id: id, companyId });
    if (!estimate) {
      return res.status(404).json({
        success: false,
        message: "Estimate not found"
      });
    }

    if (estimate.status === 'converted') {
      return res.status(400).json({
        success: false,
        message: "Estimate already converted to bill"
      });
    }

    // Check stock before conversion
    for (const item of estimate.items) {
      const product = await Product.findOne({ _id: item.productId, companyId });
      if (!product) {
        return res.status(400).json({
          success: false,
          message: `Product not found: ${item.productId}`
        });
      }
      if (product.stock !== undefined && product.stock < item.quantity) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for ${product.name}. Available: ${product.stock}, Required: ${item.quantity}`
        });
      }
    }

    // Generate bill number
    const company = await Company.findById(companyId);
    if (!company) {
      return res.status(404).json({
        success: false,
        message: "Company not found"
      });
    }

    const counter = await Counter.findOneAndUpdate(
      {
        companyId: companyId,
        name: `bill_${companyId}`
      },
      { $inc: { seq: 1 } },
      {
        returnDocument: "after",
        upsert: true
      }
    );

    const billNumber = `${company.companyName}-${String(counter.seq).padStart(4, "0")}`;

    // Create bill items
    const billItems = estimate.items.map(item => ({
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      price: item.price,
      total: item.quantity * item.price,
      uom: item.uom || 'NOS',
      barcode: item.barcode || null,
      barcodeId: item.barcodeId || null,
      barcodeDetails: item.barcodeDetails || null
    }));

    // Create bill data
    const billData = {
      companyId: estimate.companyId,
      billNumber: billNumber,
      items: billItems,
      subtotal: estimate.subtotal || 0,
      discount: estimate.discount || 0,
      discountAmount: estimate.discountAmount || 0,
      total: estimate.total || 0,
      rateType: estimate.rateType || 'retail',
      customer: {
        customerId: estimate.customer?.customerId || null,
        name: estimate.customer?.name || "Walk-in Customer",
        phone: estimate.customer?.phone || "",
        email: estimate.customer?.email || "",
        address: estimate.customer?.address || ""
      },
      notes: `Converted from Estimate #${estimate.estimateNumber}`,
      paymentMethod: paymentMethod || 'cash',
      paidAmount: roundToTwo(paidAmount || 0),
      dueAmount: roundToTwo(dueAmount || estimate.total || 0),
      cashPaid: roundToTwo(cashPaid || 0),
      upiPaid: roundToTwo(upiPaid || 0),
      billDate: new Date(),
      status: (dueAmount || 0) === 0 ? 'completed' : 'pending'
    };

    // Create bill
    const bill = new Bill(billData);
    await bill.save();

    console.log("✅ Bill saved with bill number:", bill.billNumber);

    // Update stock
    for (const item of estimate.items) {
      await Product.findOneAndUpdate(
        { _id: item.productId, companyId },
        { $inc: { stock: -item.quantity } }
      );
    }

    // ✅ Update estimate with bill reference and bill number
    const updatedEstimate = await Estimate.findOneAndUpdate(
      { _id: id, companyId },
      {
        status: 'converted',
        convertedToBillId: bill._id,
        billNumber: bill.billNumber,  // ✅ Store bill number directly
        notes: `Converted to Bill #${bill.billNumber} on ${new Date().toLocaleString()}`,
        updatedAt: new Date()
      },
      { new: true }
    );

    // Fetch the saved bill to verify
    const savedBill = await Bill.findOne({ _id: bill._id, companyId });
    console.log("✅ Bill saved with items count:", savedBill.items.length);

    res.json({
      success: true,
      message: "Estimate converted to bill successfully",
      bill: savedBill,
      estimate: updatedEstimate
    });

  } catch (error) {
    console.error("❌ Convert estimate to bill error:", error);
    console.error("Error stack:", error.stack);
    res.status(500).json({
      success: false,
      message: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
};

// ✅ UPDATE ESTIMATE STATUS
exports.updateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { companyId } = req.query;
    const { status } = req.body;

    if (!companyId) {
      return res.status(400).json({
        success: false,
        message: "Company ID required"
      });
    }

    // Allow 'converted' status
    if (!status || !['draft', 'sent', 'accepted', 'rejected', 'expired', 'converted'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status. Allowed: draft, sent, accepted, rejected, expired, converted"
      });
    }

    const estimate = await Estimate.findOne({ _id: id, companyId });
    if (!estimate) {
      return res.status(404).json({
        success: false,
        message: "Estimate not found"
      });
    }

    // Allow converting to 'converted' even if already converted (for retrying)
    if (estimate.status === 'converted' && status !== 'converted') {
      return res.status(400).json({
        success: false,
        message: "Cannot change status of a converted estimate"
      });
    }

    estimate.status = status;
    estimate.updatedAt = new Date();
    await estimate.save();

    res.json({
      success: true,
      message: `Estimate status updated to ${status}`,
      estimate
    });

  } catch (error) {
    console.error("Update estimate status error:", error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};