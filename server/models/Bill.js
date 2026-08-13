// models/Bill.js
const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  amount: {
    type: Number,
    required: true
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'upi', 'mixed', 'credit'],
    required: true
  },
  date: {
    type: Date,
    default: Date.now
  },
  transactionId: {
    type: String,
    default: null
  },
  notes: {
    type: String,
    default: ''
  },
  recordedBy: {
    type: String,
    default: 'system'
  }
});

// ✅ Item schema with ALL fields - including uom
const itemSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  productName: {
    type: String,
    required: true
  },
  quantity: {
    type: Number,
    required: true,
    min: 0
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  total: {
    type: Number,
    required: true,
    min: 0
  },
  uom: {
    type: String,
    default: 'NOS'
  },
  barcode: {
    type: String,
    default: null
  },
  barcodeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Barcode',
    default: null
  },
  barcodeDetails: {
    type: mongoose.Schema.Types.Mixed,  // ✅ Use Mixed instead of nested schema
    default: null
  }
}, { _id: false });

const billSchema = new mongoose.Schema({
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: [true, 'Company ID is required'],
    index: true
  },
  billNumber: {
    type: String,
    required: true,
    unique: true
  },
  items: [itemSchema],
  subtotal: {
    type: Number,
    required: true,
    default: 0
  },
  discount: {
    type: Number,
    default: 0
  },
  discountAmount: {
    type: Number,
    default: 0
  },
  total: {
    type: Number,
    required: true,
    default: 0
  },
  paidAmount: {
    type: Number,
    default: 0
  },
  dueAmount: {
    type: Number,
    default: 0
  },
  cashPaid: {
    type: Number,
    default: 0
  },
  returnAmount: {
    type: Number,
    default: 0
  },
  upiPaid: {
    type: Number,
    default: 0
  },
  rateType: {
    type: String,
    enum: ['retail', 'wholesale'],
    required: true
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'upi', 'credit', 'estimate'],
    required: true
  },
  customer: {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null
    },
    name: {
      type: String,
      default: 'Walk-in Customer'
    },
    phone: {
      type: String,
      default: ''
    },
    email: {
      type: String,
      default: ''
    },
    address: {
      type: String,
      default: ''
    }
  },
  status: {
    type: String,
    enum: ['completed', 'cancelled', 'pending'],
    default: 'completed'
  },
  billDate: {
    type: Date,
    default: Date.now
  },
  notes: {
    type: String,
    default: ''
  },
  cancelledAt: {
    type: Date,
    default: null
  },
  paymentHistory: [paymentSchema],
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// ✅ FIXED: TOTAL CALCULATION - PRESERVES ALL ITEM FIELDS
billSchema.pre('save', function() {
  // ✅ PRESERVE all item fields - only recalculate total
  this.items = this.items.map(item => {
    return {
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      price: item.price,
      total: item.quantity * item.price,
      uom: item.uom || 'NOS',
      barcode: item.barcode || null,
      barcodeId: item.barcodeId || null,
      barcodeDetails: item.barcodeDetails || null
    };
  });

  // Calculate totals
  this.subtotal = this.items.reduce((sum, i) => sum + i.total, 0);
  this.discountAmount = (this.subtotal * this.discount) / 100;
  this.total = this.subtotal - this.discountAmount;
  
  // Round to 2 decimal places
  this.subtotal = Math.round((this.subtotal + Number.EPSILON) * 100) / 100;
  this.discountAmount = Math.round((this.discountAmount + Number.EPSILON) * 100) / 100;
  this.total = Math.round((this.total + Number.EPSILON) * 100) / 100;
  
  // Ensure no negative values
  this.subtotal = Math.max(0, this.subtotal);
  this.discountAmount = Math.max(0, this.discountAmount);
  this.total = Math.max(0, this.total);
});

// Indexes
billSchema.index({ companyId: 1, billNumber: 1 }, { unique: true });
billSchema.index({ companyId: 1, billDate: -1 });
billSchema.index({ companyId: 1, 'customer.name': 1 });
billSchema.index({ 'items.barcodeId': 1 });
billSchema.index({ 'items.barcode': 1 });

module.exports = mongoose.model('Bill', billSchema);