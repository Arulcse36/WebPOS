// models/Estimate.js - Remove serialNumber completely
const mongoose = require('mongoose');

const estimateItemSchema = new mongoose.Schema({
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
    type: mongoose.Schema.Types.Mixed,
    default: null
  }
}, { _id: false });

const estimateSchema = new mongoose.Schema({
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: [true, 'Company ID is required'],
    index: true
  },
  estimateNumber: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  // ❌ REMOVED serialNumber field entirely
  items: [estimateItemSchema],
  subtotal: {
    type: Number,
    required: true,
    default: 0
  },
  discount: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  discountAmount: {
    type: Number,
    default: 0,
    min: 0
  },
  total: {
    type: Number,
    required: true,
    default: 0
  },
  rateType: {
    type: String,
    enum: ['retail', 'wholesale'],
    default: 'retail'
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
  validUntil: {
    type: Date,
    default: null
  },
  status: {
    type: String,
    enum: ['draft', 'sent', 'accepted', 'rejected', 'expired', 'converted'],
    default: 'draft',
    index: true
  },
  convertedToBillId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Bill',
    default: null
  },
  notes: {
    type: String,
    default: ''
  },
  estimateDate: {
    type: Date,
    default: Date.now,
    index: true
  },
  createdBy: {
    type: String,
    default: 'system'
  }
}, {
  timestamps: true
});

// Pre-save middleware
estimateSchema.pre('save', function() {
  this.subtotal = this.items.reduce((sum, item) => {
    return sum + (item.quantity * item.price);
  }, 0);
  
  this.discountAmount = (this.subtotal * this.discount) / 100;
  this.total = this.subtotal - this.discountAmount;
  
  this.subtotal = Math.round((this.subtotal + Number.EPSILON) * 100) / 100;
  this.discountAmount = Math.round((this.discountAmount + Number.EPSILON) * 100) / 100;
  this.total = Math.round((this.total + Number.EPSILON) * 100) / 100;
  
  this.subtotal = Math.max(0, this.subtotal);
  this.discountAmount = Math.max(0, this.discountAmount);
  this.total = Math.max(0, this.total);
});

// Indexes
estimateSchema.index({ companyId: 1, estimateNumber: 1 });
estimateSchema.index({ companyId: 1, status: 1 });
estimateSchema.index({ companyId: 1, estimateDate: -1 });
estimateSchema.index({ companyId: 1, 'customer.name': 1 });

// Method to convert estimate to bill data
estimateSchema.methods.toBillData = function() {
  const subtotal = this.items.reduce((sum, item) => {
    return sum + (item.quantity * item.price);
  }, 0);
  
  const discountAmount = (subtotal * (this.discount || 0)) / 100;
  const total = subtotal - discountAmount;

  return {
    companyId: this.companyId,
    items: this.items.map(item => ({
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      price: item.price,
      total: item.quantity * item.price,
      uom: item.uom || 'NOS',
      barcode: item.barcode || null,
      barcodeId: item.barcodeId || null,
      barcodeDetails: item.barcodeDetails || null
    })),
    subtotal: Math.round((subtotal + Number.EPSILON) * 100) / 100,
    discount: Math.round((this.discount || 0) * 100) / 100,
    discountAmount: Math.round((discountAmount + Number.EPSILON) * 100) / 100,
    total: Math.round((total + Number.EPSILON) * 100) / 100,
    rateType: this.rateType || 'retail',
    customerId: this.customer?.customerId || null,
    customerName: this.customer?.name || "Walk-in Customer",
    customerPhone: this.customer?.phone || "",
    customerEmail: this.customer?.email || "",
    customerAddress: this.customer?.address || "",
    notes: `Converted from Estimate #${this.estimateNumber}`,
    paymentMethod: 'cash',
    paidAmount: 0,
    dueAmount: Math.round((total + Number.EPSILON) * 100) / 100,
    cashPaid: 0,
    upiPaid: 0,
    billDate: new Date(),
    status: 'pending'
  };
};

module.exports = mongoose.model('Estimate', estimateSchema);