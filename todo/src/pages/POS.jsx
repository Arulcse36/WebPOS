import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";

import useDebounce from '../hooks/useDebounce';
import { formatDateTime, formatForInput, formatCurrency, formatQuantityDisplay } from '../utils/formatters';
import { roundToTwoDecimals } from '../utils/mathHelpers';
import { getSafeString } from '../utils/productHelpers';
import { handlePrintBill } from '../utils/printBill';

const API = `${import.meta.env.VITE_API_URL}`;

// Helper function to get display name (English name only)
const getDisplayName = (product) => {
  return product.name || "";
};

// Helper to normalize stock field across different API shapes
const getProductStock = (product) => {
  if (!product) return Infinity;
  const s = product.stock ?? product.stockQty ?? product.quantity;
  if (s === undefined || s === null) return Infinity;
  return s;
};

// --- Sub-Components ---
const ProductCard = React.memo(({ product, onAdd, onUpdateQty, cartQuantity }) => {
  const [showQtyModal, setShowQtyModal] = useState(false);
  const qty = cartQuantity || 0;

  // ✅ Normalize stock safely
  const stock = getProductStock(product);
  const hasStockLimit = stock !== Infinity;

  const isOutOfStock = hasStockLimit && stock <= 0;
  const isLowStock = hasStockLimit && stock > 0 && stock <= 5;

  const categoryName = getSafeString(product.category);
  const brandName = getSafeString(product.brand);
  const price = roundToTwoDecimals(product.retailRate);
  const displayName = getDisplayName(product);

  const quantityOptions = [0.05, 0.10, 0.15, 0.20, 0.25, 0.50, 0.75];

  const handleQuantitySelect = (selectedQty) => {
    if (selectedQty <= stock) {
      onUpdateQty(product._id, selectedQty, stock);
    } else {
      alert(`Cannot add more than ${stock} units of this product`);
    }
    setShowQtyModal(false);
  };

  const handleIncrement = () => {
    const newQty = Math.round((qty + 1) * 1000) / 1000;
    if (newQty <= stock) {
      onUpdateQty(product._id, newQty, stock);
    } else {
      alert(`Cannot exceed stock limit of ${stock}`);
    }
  };

  const handleDecrement = () => {
    const newQty = Math.round((qty - 1) * 1000) / 1000;
    if (newQty < 0.05) {
      onUpdateQty(product._id, 0, stock);
    } else if (newQty >= 0) {
      onUpdateQty(product._id, newQty, stock);
    }
  };

  return (
    <>
      <div className={`group relative p-3 rounded-xl transition-all duration-200 border-2 ${
        isOutOfStock 
          ? 'bg-gray-100 opacity-70 border-transparent' 
          : qty > 0
            ? 'bg-blue-50 border-blue-400 shadow-md shadow-blue-100'
            : 'bg-white shadow-sm hover:shadow-lg border-gray-100 hover:border-blue-300'
      }`}>
        {/* ✅ Stock Badge — only renders if stock is a real number */}
        {!isOutOfStock && hasStockLimit && (
          <div className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold ${
            isLowStock ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
          }`}>
            {isLowStock ? `⚠️ ${stock}` : `${stock}`}
          </div>
        )}
        
        <div className="mb-2 pr-10">
          <div className="font-bold text-gray-900 text-sm leading-tight min-h-10 line-clamp-2">
            {displayName}
          </div>
          <div className="text-lg font-black text-blue-700 mt-1">{formatCurrency(price)}</div>
          <div className="flex flex-wrap gap-1 mt-1.5">
            {categoryName && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 text-[10px] font-medium">
                📁 {categoryName}
              </span>
            )}
            {brandName && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-medium">
                🏷️ {brandName}
              </span>
            )}
          </div>
        </div>

        {isOutOfStock ? (
          <button disabled className="w-full bg-gray-300 text-gray-500 py-2.5 rounded-lg font-bold cursor-not-allowed uppercase text-xs tracking-wide">
            Out of Stock
          </button>
        ) : (
          <div className="flex items-center justify-between gap-1.5 mt-2">
            {qty > 0 ? (
              <>
                <button
                  onClick={handleDecrement}
                  className="bg-red-500 hover:bg-red-600 active:scale-95 text-white font-black rounded-lg text-lg shadow-sm transition-all flex-shrink-0 w-9 h-9 flex items-center justify-center"
                >
                  −
                </button>

                <button
                  onClick={() => setShowQtyModal(true)}
                  className="flex-1 text-center bg-white border-2 border-blue-200 hover:border-blue-400 rounded-lg py-1.5 transition-all min-w-[60px]"
                >
                  <span className="text-lg font-black text-blue-700">{formatQuantityDisplay(qty)}</span>
                </button>

                <button
                  onClick={handleIncrement}
                  className="bg-green-500 hover:bg-green-600 active:scale-95 text-white font-black rounded-lg text-lg shadow-sm transition-all flex-shrink-0 w-9 h-9 flex items-center justify-center disabled:bg-gray-300 disabled:cursor-not-allowed"
                  disabled={hasStockLimit && qty >= stock}
                >
                  +
                </button>
              </>
            ) : (
              <button
                onClick={() => onAdd(product)}
                className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white py-2.5 rounded-lg font-bold shadow-md transition-all active:scale-[0.98] text-xs uppercase tracking-wide"
              >
                + Add to Cart
              </button>
            )}
          </div>
        )}
      </div>

      {/* Quantity Selection Modal */}
      {showQtyModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4" onClick={() => setShowQtyModal(false)}>
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[85vh] flex flex-col shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b bg-gradient-to-r from-blue-50 to-white rounded-t-2xl">
              <div className="flex justify-between items-start">
                <div className="flex-1 pr-3">
                  <h3 className="font-bold text-lg text-gray-900">Select Quantity</h3>
                  <p className="text-sm text-gray-600 mt-0.5 line-clamp-2">{displayName}</p>
                </div>
                <button
                  onClick={() => setShowQtyModal(false)}
                  className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 w-8 h-8 rounded-full flex items-center justify-center text-xl leading-none transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-4 mb-5 text-center shadow-lg">
                <div className="text-xs text-blue-100 font-bold mb-1 tracking-wider">CURRENT QUANTITY</div>
                <div className="text-4xl font-black text-white">{formatQuantityDisplay(qty)}</div>
                <div className="text-xs text-blue-100 mt-1">
                  Available: {hasStockLimit ? stock : 'Unlimited'}
                </div>
              </div>

              <div className="mb-5">
                <div className="text-xs font-bold text-gray-500 mb-2 uppercase tracking-wider">Quick Select</div>
                <div className="grid grid-cols-4 gap-2">
                  {quantityOptions.map((option) => (
                    <button
                      key={option}
                      onClick={() => handleQuantitySelect(option)}
                      disabled={option > stock}
                      className={`
                        py-2.5 px-1 rounded-lg font-bold text-sm transition-all
                        ${option > stock
                          ? 'bg-gray-100 text-gray-300 cursor-not-allowed'
                          : 'bg-gray-100 hover:bg-blue-500 hover:text-white text-gray-700'
                        }
                        ${Math.abs(option - qty) < 0.001 ? 'ring-2 ring-blue-500 bg-blue-500 text-white' : ''}
                      `}
                    >
                      {option.toFixed(2)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-4">
                <div className="text-xs font-bold text-gray-500 mb-2 uppercase tracking-wider">Custom Quantity</div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    id="customQty"
                    step="0.001"
                    min="0"
                    max={hasStockLimit ? stock : undefined}
                    placeholder="Enter quantity"
                    className="flex-1 min-w-0 p-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-base font-medium"
                  />
                  <button
                    onClick={() => {
                      const customQty = parseFloat(document.getElementById('customQty').value);
                      if (!isNaN(customQty) && customQty > 0) {
                        if (customQty <= stock) {
                          onUpdateQty(product._id, customQty, stock);
                          setShowQtyModal(false);
                        } else {
                          alert(`Cannot add more than ${stock} units`);
                        }
                      } else if (customQty === 0) {
                        onUpdateQty(product._id, 0, stock);
                        setShowQtyModal(false);
                      } else {
                        alert('Please enter a valid quantity');
                      }
                    }}
                    className="flex-shrink-0 px-5 py-3 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors active:scale-95"
                  >
                    Apply
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 border-t flex gap-2">
              <button
                onClick={() => {
                  onUpdateQty(product._id, 0, stock);
                  setShowQtyModal(false);
                }}
                className="flex-1 bg-red-50 text-red-600 py-2.5 rounded-xl font-bold text-sm hover:bg-red-100 transition-colors"
              >
                Remove Item
              </button>
              <button
                onClick={() => setShowQtyModal(false)}
                className="flex-1 bg-gray-100 text-gray-700 py-2.5 rounded-xl font-bold text-sm hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
});

// --- Cart Item Quantity Edit Modal ---
const CartQtyEditModal = React.memo(({ item, stock, onUpdate, onClose }) => {
  const [qtyValue, setQtyValue] = useState(item?.qty?.toString() || "1");
  const inputRef = useRef(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, []);

  const handleApply = () => {
    const newQty = parseFloat(qtyValue);
    if (isNaN(newQty) || newQty < 0) {
      alert("Please enter a valid quantity");
      return;
    }
    if (stock !== undefined && stock !== null && stock !== Infinity && newQty > stock) {
      alert(`Cannot add more than ${stock} units`);
      return;
    }
    onUpdate(item.product, newQty, stock);
    onClose();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleApply();
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  const quickOptions = [0.05, 0.10, 0.25, 0.50, 1, 2, 5, 10];
  const hasStockLimit = stock !== undefined && stock !== null && stock !== Infinity;

  return (
    <div 
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110] flex items-center justify-center p-4" 
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-2xl max-w-sm w-full shadow-2xl overflow-hidden" 
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 bg-gradient-to-r from-blue-600 to-blue-700">
          <div className="flex justify-between items-start">
            <div className="flex-1 pr-3">
              <h3 className="font-bold text-white">Edit Quantity</h3>
              <p className="text-sm text-blue-100 mt-0.5 line-clamp-2">{item?.name || "Item"}</p>
            </div>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white hover:bg-white/20 w-8 h-8 rounded-full flex items-center justify-center text-xl leading-none transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="p-4">
          <div className="bg-gray-50 rounded-xl p-3 mb-4">
            <div className="flex justify-between text-xs text-gray-500 mb-1">
              <span>Price per unit</span>
              <span>Available Stock</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-lg font-bold text-blue-700">{formatCurrency(item?.price || 0)}</span>
              <span className={`text-sm font-bold ${hasStockLimit && stock <= 5 ? 'text-red-600' : 'text-gray-700'}`}>
                {hasStockLimit ? stock : '∞'}
              </span>
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-wider">
              Quantity
            </label>
            {/* ✅ FIXED: Buttons now have flex-shrink-0 + min sizes so they never shrink */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const newVal = Math.max(0, (parseFloat(qtyValue) || 0) - 1);
                  setQtyValue(newVal.toString());
                }}
                className="flex-shrink-0 bg-red-500 hover:bg-red-600 text-white font-black rounded-xl w-12 h-12 min-w-[3rem] min-h-[3rem] text-2xl shadow-md transition-all active:scale-95 flex items-center justify-center leading-none"
                aria-label="Decrease quantity"
              >
                −
              </button>
              <input
                ref={inputRef}
                type="number"
                value={qtyValue}
                onChange={(e) => setQtyValue(e.target.value)}
                onKeyDown={handleKeyDown}
                step="0.001"
                min="0"
                max={hasStockLimit ? stock : undefined}
                className="flex-1 min-w-0 h-12 text-center text-2xl font-black text-gray-900 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const newVal = (parseFloat(qtyValue) || 0) + 1;
                  if (hasStockLimit && newVal > stock) {
                    alert(`Cannot exceed stock of ${stock}`);
                    return;
                  }
                  setQtyValue(newVal.toString());
                }}
                className="flex-shrink-0 bg-green-500 hover:bg-green-600 text-white font-black rounded-xl w-12 h-12 min-w-[3rem] min-h-[3rem] text-2xl shadow-md transition-all active:scale-95 flex items-center justify-center leading-none"
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
          </div>

          <div className="mb-4">
            <div className="text-xs font-bold text-gray-500 mb-2 uppercase tracking-wider">Quick Select</div>
            <div className="grid grid-cols-4 gap-1.5">
              {quickOptions.map((option) => (
                <button
                  key={option}
                  onClick={() => setQtyValue(option.toString())}
                  disabled={hasStockLimit && option > stock}
                  className={`py-2 rounded-lg text-xs font-bold transition-all ${
                    hasStockLimit && option > stock
                      ? 'bg-gray-100 text-gray-300 cursor-not-allowed'
                      : parseFloat(qtyValue) === option
                        ? 'bg-blue-500 text-white shadow-md'
                        : 'bg-gray-100 hover:bg-blue-100 text-gray-700'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-blue-50 rounded-xl p-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-blue-700 font-medium">New Total</span>
              <span className="text-xl font-black text-blue-700">
                {formatCurrency(roundToTwoDecimals((parseFloat(qtyValue) || 0) * (item?.price || 0)))}
              </span>
            </div>
          </div>
        </div>

        <div className="p-4 border-t flex gap-2 bg-gray-50">
          <button
            onClick={() => {
              onUpdate(item.product, 0, stock);
              onClose();
            }}
            className="flex-1 bg-red-50 text-red-600 py-2.5 rounded-xl font-bold text-sm hover:bg-red-100 transition-colors"
          >
            Remove
          </button>
          <button
            onClick={handleApply}
            className="flex-1 bg-blue-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors active:scale-95"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
});

// --- Main POS Component ---

const POS = () => {
  const { id: billId } = useParams();
  const navigate = useNavigate();
  const [isEditMode, setIsEditMode] = useState(false);
  const [billNumber, setBillNumber] = useState("");

  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedBrand, setSelectedBrand] = useState("");
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("cash");

  const companyId = localStorage.getItem("companyId");

  // Price editing states
  const [showEditPriceModal, setShowEditPriceModal] = useState(false);
  const [selectedEditItem, setSelectedEditItem] = useState(null);
  const [editPriceValue, setEditPriceValue] = useState("");

  // Cart quantity editing states
  const [showCartQtyModal, setShowCartQtyModal] = useState(false);
  const [selectedCartQtyItem, setSelectedCartQtyItem] = useState(null);

  // Bill date state
  const [billDate, setBillDate] = useState('');
  const [isEditingDate, setIsEditingDate] = useState(false);
  const dateInputRef = useRef(null);
  const [currentDateTime, setCurrentDateTime] = useState('');

  // Customer related states
  const [customers, setCustomers] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [newCustomer, setNewCustomer] = useState({
    name: "",
    phone: "",
    email: "",
    address: ""
  });

  // Credit payment related states
  const [cashAmount, setCashAmount] = useState("");
  const [upiAmount, setUpiAmount] = useState("");
  const [showCreditModal, setShowCreditModal] = useState(false);
  const [dueAmount, setDueAmount] = useState(0);
  const [creditType, setCreditType] = useState("full");

  // Mobile UI State
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  const productsContainerRef = useRef(null);
  const mainContainerRef = useRef(null);

  const debouncedSearch = useDebounce(search, 300);
  const debouncedCustomerSearch = useDebounce(customerSearch, 300);

  const isRegisteredCustomer = useMemo(() => {
    return selectedCustomer !== null && selectedCustomer._id;
  }, [selectedCustomer]);

  // ========== SCROLL TO TOP FIX ==========
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (mainContainerRef.current) mainContainerRef.current.scrollTop = 0;
    if (productsContainerRef.current) productsContainerRef.current.scrollTop = 0;
    
    const timer = setTimeout(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      if (productsContainerRef.current) productsContainerRef.current.scrollTop = 0;
    }, 100);
    
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (billId) {
      setTimeout(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        if (productsContainerRef.current) productsContainerRef.current.scrollTop = 0;
      }, 100);
    }
  }, [billId]);

  // Initialize date/time
  useEffect(() => {
    const now = new Date();
    setBillDate(formatForInput(now));
    setCurrentDateTime(formatDateTime(now));
  }, []);

  useEffect(() => {
    if (billDate) setCurrentDateTime(formatDateTime(billDate));
  }, [billDate]);

  // ========== FETCH PRODUCT DETAILS ==========
  const fetchProductDetails = useCallback(async (productId) => {
    if (!productId) return null;
    try {
      const response = await axios.get(`${API}/products/${productId}`, {
        params: { companyId: companyId }
      });
      return response.data;
    } catch (error) {
      console.error(`Error fetching product ${productId}:`, error);
      return null;
    }
  }, [companyId]);

  // Load bill data if in edit mode
  useEffect(() => {
    const loadBillForEdit = async () => {
      if (billId) {
        setIsEditMode(true);
        try {
          const response = await axios.get(`${API}/bills/${billId}`, {
            params: { companyId: companyId }
          });
          const bill = response.data;

          setBillNumber(bill.billNumber || bill.id || "N/A");
          setDiscount(bill.discount || 0);
          setPaymentMethod(bill.paymentMethod || "cash");

          if (bill.billDate) {
            const billDateObj = new Date(bill.billDate);
            setBillDate(formatForInput(billDateObj));
            setCurrentDateTime(formatDateTime(billDateObj));
          } else {
            const now = new Date();
            setBillDate(formatForInput(now));
            setCurrentDateTime(formatDateTime(now));
          }

          if (bill.customerId) {
            setSelectedCustomer({
              _id: bill.customerId,
              name: bill.customerName || "Customer",
              phone: bill.customerPhone,
              email: bill.customerEmail,
              address: bill.customerAddress
            });
          }

          const cartItemsWithFreshNames = [];
          
          for (const item of (bill.items || [])) {
            try {
              const freshProduct = await fetchProductDetails(item.productId);
              
              if (freshProduct) {
                cartItemsWithFreshNames.push({
                  product: item.productId,
                  name: freshProduct.name || "Product",
                  tamilName: freshProduct.tamilName || "",
                  price: roundToTwoDecimals(item.price),
                  qty: item.quantity,
                  total: roundToTwoDecimals(item.quantity * item.price),
                  stock: getProductStock(freshProduct)
                });
              } else {
                cartItemsWithFreshNames.push({
                  product: item.productId,
                  name: item.productName || item.name || "Product",
                  tamilName: item.tamilName || "",
                  price: roundToTwoDecimals(item.price),
                  qty: item.quantity,
                  total: roundToTwoDecimals(item.quantity * item.price)
                });
              }
            } catch (error) {
              cartItemsWithFreshNames.push({
                product: item.productId,
                name: item.productName || item.name || "Product",
                tamilName: item.tamilName || "",
                price: roundToTwoDecimals(item.price),
                qty: item.quantity,
                total: roundToTwoDecimals(item.quantity * item.price)
              });
            }
          }
          
          setCart(cartItemsWithFreshNames);
          
        } catch (error) {
          console.error("Error loading bill:", error);
          alert("Failed to load bill for editing");
          navigate('/reports');
        }
      }
    };

    if (companyId) loadBillForEdit();
  }, [billId, navigate, companyId, fetchProductDetails]);

  // Reset date when cart opens for new bill
  useEffect(() => {
    if (isCartOpen && !isEditMode && !billId) {
      const now = new Date();
      setBillDate(formatForInput(now));
      setCurrentDateTime(formatDateTime(now));
    }
  }, [isCartOpen, isEditMode, billId]);

  const handleDateChange = (e) => {
    const newDate = e.target.value;
    setBillDate(newDate);
    if (newDate) setCurrentDateTime(formatDateTime(newDate));
  };

  const handleEditDateClick = () => {
    setIsEditingDate(true);
    setTimeout(() => {
      if (dateInputRef.current) {
        if (dateInputRef.current.showPicker) {
          dateInputRef.current.showPicker();
        } else {
          dateInputRef.current.focus();
        }
      }
    }, 100);
  };

  const closeCart = useCallback(() => setIsCartOpen(false), []);
  const openCart = useCallback(() => setIsCartOpen(true), []);

  // Price editing handlers
  const handleEditPrice = useCallback((item) => {
    setSelectedEditItem(item);
    setEditPriceValue(item.price.toString());
    setShowEditPriceModal(true);
  }, []);

  const handleUpdatePrice = useCallback(() => {
    if (!selectedEditItem) return;

    const newPrice = roundToTwoDecimals(parseFloat(editPriceValue));
    if (isNaN(newPrice) || newPrice <= 0) {
      alert("Please enter a valid price");
      return;
    }

    setCart(prevCart => prevCart.map(item => {
      if (item.product === selectedEditItem.product) {
        const newTotal = roundToTwoDecimals(item.qty * newPrice);
        return { ...item, price: newPrice, total: newTotal };
      }
      return item;
    }));

    setShowEditPriceModal(false);
    setSelectedEditItem(null);
    setEditPriceValue("");
  }, [selectedEditItem, editPriceValue]);

  // Cart quantity editing handlers
  const handleEditCartQty = useCallback((item) => {
    const product = products.find(p => p._id === item.product);
    setSelectedCartQtyItem({ ...item, stock: getProductStock(product) });
    setShowCartQtyModal(true);
  }, [products]);

  // ========== CATEGORY/BRAND FILTERING ==========
  
  const activeProducts = useMemo(() => {
    return products.filter(product => product.isActive === true);
  }, [products]);

  const categories = useMemo(() => {
    const cats = new Set();
    activeProducts.forEach(product => {
      const category = getSafeString(product.category);
      if (category) cats.add(category);
    });
    return Array.from(cats).sort();
  }, [activeProducts]);

  const availableBrands = useMemo(() => {
    const brnds = new Set();
    const relevantProducts = selectedCategory
      ? activeProducts.filter(p => getSafeString(p.category) === selectedCategory)
      : activeProducts;
    
    relevantProducts.forEach(product => {
      const brand = getSafeString(product.brand);
      if (brand) brnds.add(brand);
    });
    
    return Array.from(brnds).sort();
  }, [activeProducts, selectedCategory]);

  useEffect(() => {
    if (selectedBrand && !availableBrands.includes(selectedBrand)) {
      setSelectedBrand("");
    }
  }, [availableBrands, selectedBrand]);

  const categoryCounts = useMemo(() => {
    const counts = {};
    activeProducts.forEach(product => {
      const category = getSafeString(product.category);
      if (category) counts[category] = (counts[category] || 0) + 1;
    });
    return counts;
  }, [activeProducts]);

  const fetchCustomers = useCallback(async () => {
    if (!companyId) return;
    setCustomerLoading(true);
    try {
      const res = await axios.get(`${API}/customers?companyId=${companyId}`, { timeout: 8000 });
      setCustomers(res.data);
    } catch (error) {
      console.error("Fetch customers error:", error);
    } finally {
      setCustomerLoading(false);
    }
  }, [companyId]);

  const filteredCustomers = useMemo(() => {
    if (!debouncedCustomerSearch) return customers;
    return customers.filter(customer =>
      customer.name.toLowerCase().includes(debouncedCustomerSearch.toLowerCase()) ||
      (customer.phone && customer.phone.includes(debouncedCustomerSearch)) ||
      (customer.email && customer.email.toLowerCase().includes(debouncedCustomerSearch.toLowerCase()))
    );
  }, [customers, debouncedCustomerSearch]);

  const fetchProducts = useCallback(async () => {
    if (!companyId) return;
    setLoading(true);
    try {
      const res = await axios.get(`${API}/products?companyId=${companyId}`, { timeout: 8000 });
      const activeProducts = res.data.filter(product => product.isActive === true);
      setProducts(activeProducts);
    } catch (error) {
      console.error("Fetch error:", error);
      alert("Failed to fetch products. Please check your connection.");
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    if (!companyId) {
      alert("No company associated. Please login again.");
      navigate('/login');
      return;
    }
    fetchProducts();
    fetchCustomers();
  }, [companyId, fetchProducts, fetchCustomers, navigate]);

  useEffect(() => {
    if (!isEditMode && !billId) {
      const saved = localStorage.getItem('pos_cart');
      if (saved) setCart(JSON.parse(saved));
      const savedCustomer = localStorage.getItem('pos_selected_customer');
      if (savedCustomer) setSelectedCustomer(JSON.parse(savedCustomer));
      const savedBillDate = localStorage.getItem('pos_bill_date');
      if (savedBillDate) {
        setBillDate(savedBillDate);
        setCurrentDateTime(formatDateTime(savedBillDate));
      }
    }
  }, [isEditMode, billId]);

  useEffect(() => {
    if (!isEditMode && !billId) {
      localStorage.setItem('pos_cart', JSON.stringify(cart));
      localStorage.setItem('pos_bill_date', billDate);
      if (selectedCustomer) {
        localStorage.setItem('pos_selected_customer', JSON.stringify(selectedCustomer));
      } else {
        localStorage.removeItem('pos_selected_customer');
      }
    }
  }, [cart, selectedCustomer, billDate, isEditMode, billId]);

  const handleSearchKeyPress = useCallback(async (e) => {
    if (e.key === 'Enter' && search.trim()) {
      const searchTerm = search.trim();
      let product = null;

      product = products.find(p =>
        (p.productCode && p.productCode.toString() === searchTerm) ||
        (p.sku && p.sku.toString() === searchTerm) ||
        (p.code && p.code.toString() === searchTerm) ||
        (p.barcode && p.barcode.toString() === searchTerm)
      );

      if (!product && searchTerm.match(/^[0-9a-fA-F]{24}$/)) {
        product = products.find(p => p._id === searchTerm);
      }

      if (!product) {
        product = products.find(p => p.name.toLowerCase() === searchTerm.toLowerCase());
      }

      if (!product) {
        const matchingProducts = products.filter(p =>
          p.name.toLowerCase().includes(searchTerm.toLowerCase())
        );
        if (matchingProducts.length === 1) {
          product = matchingProducts[0];
        } else if (matchingProducts.length > 1) {
          const productList = matchingProducts.map((p, idx) => `${idx + 1}. ${p.name}`).join('\n');
          const selected = prompt(`Multiple products found:\n${productList}\n\nEnter the number of the product you want:`);
          const selectedIndex = parseInt(selected) - 1;
          if (!isNaN(selectedIndex) && matchingProducts[selectedIndex]) {
            product = matchingProducts[selectedIndex];
          } else {
            alert('Invalid selection');
            return;
          }
        }
      }

      if (product) {
        const productStock = getProductStock(product);
        if (productStock !== Infinity && productStock <= 0) {
          alert(`${product.name} is out of stock!`);
          return;
        }

        const freshProduct = await fetchProductDetails(product._id);
        const productName = freshProduct?.name || product.name || "Product";
        const productTamilName = freshProduct?.tamilName || product.tamilName || "";
        const price = roundToTwoDecimals(product.retailRate);
        
        setCart(prev => {
          const existing = prev.find(i => i.product === product._id);
          if (existing) {
            if (productStock !== Infinity && existing.qty >= productStock) {
              alert(`Cannot add more ${productName}. Only ${productStock} in stock.`);
              return prev;
            }
            const newQty = existing.qty + 1;
            const newTotal = roundToTwoDecimals(newQty * price);
            return prev.map(i => i.product === product._id ? { ...i, qty: newQty, total: newTotal } : i);
          }
          return [...prev, {
            product: product._id,
            name: productName,
            tamilName: productTamilName,
            price: price,
            qty: 1,
            total: price,
            stock: productStock
          }];
        });

        setSearch("");
      } else {
        alert(`Product "${searchTerm}" not found.`);
      }
    }
  }, [search, products, fetchProductDetails]);

  const filteredProducts = useMemo(() =>
    activeProducts.filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(debouncedSearch.toLowerCase());
      const productCategory = getSafeString(p.category);
      const productBrand = getSafeString(p.brand);
      const matchesCategory = !selectedCategory || productCategory === selectedCategory;
      const matchesBrand = !selectedBrand || productBrand === selectedBrand;
      return matchesSearch && matchesCategory && matchesBrand;
    }),
    [activeProducts, debouncedSearch, selectedCategory, selectedBrand]
  );

  const totalItemCount = useMemo(() => {
    const sum = cart.reduce((sum, i) => {
      const qty = typeof i.qty === 'number' ? i.qty : parseFloat(i.qty) || 0;
      return sum + qty;
    }, 0);
    return parseFloat(sum.toFixed(3));
  }, [cart]);

  const subtotal = useMemo(() => {
    const sum = cart.reduce((sum, i) => sum + i.total, 0);
    return roundToTwoDecimals(sum);
  }, [cart]);

  const discountAmount = useMemo(() => {
    const amount = subtotal * (discount / 100);
    return roundToTwoDecimals(amount);
  }, [subtotal, discount]);

  const total = useMemo(() => {
    const finalTotal = subtotal - discountAmount;
    return roundToTwoDecimals(finalTotal);
  }, [subtotal, discountAmount]);

  const removeItem = useCallback((id) => setCart(prev => prev.filter(i => i.product !== id)), []);

  const updateQty = useCallback((id, newQty, stock) => {
    const roundedQty = Math.round(newQty * 1000) / 1000;

    if (roundedQty <= 0) {
      return removeItem(id);
    }

    if (stock !== undefined && stock !== null && stock !== Infinity && roundedQty > stock) {
      alert(`Cannot add more than ${stock} units of this product`);
      return;
    }

    setCart(prev => prev.map(item => {
      if (item.product === id) {
        const newTotal = roundToTwoDecimals(roundedQty * item.price);
        return { ...item, qty: roundedQty, total: newTotal };
      }
      return item;
    }));
  }, [removeItem]);

  const handleAddToCart = useCallback(async (product) => {
    if (product.isActive !== true) {
      alert(`${product.name} is not available for sale.`);
      return;
    }
    
    const productStock = getProductStock(product);
    if (productStock !== Infinity && productStock <= 0) {
      alert(`${product.name} is out of stock!`);
      return;
    }

    const freshProduct = await fetchProductDetails(product._id);
    const productName = freshProduct?.name || product.name || "Product";
    const productTamilName = freshProduct?.tamilName || product.tamilName || "";
    const price = roundToTwoDecimals(product.retailRate);
    const incrementValue = 1;

    setCart(prev => {
      const existing = prev.find(i => i.product === product._id);
      if (existing) {
        if (productStock !== Infinity && existing.qty >= productStock) {
          alert(`Cannot add more ${productName}. Only ${productStock} in stock.`);
          return prev;
        }
        const newQty = roundToTwoDecimals(existing.qty + incrementValue);
        if (productStock !== Infinity && newQty > productStock) {
          alert(`Cannot exceed stock limit of ${productStock}`);
          return prev;
        }
        const newTotal = roundToTwoDecimals(newQty * price);
        return prev.map(i => i.product === product._id ? { ...i, qty: newQty, total: newTotal } : i);
      }
      return [...prev, {
        product: product._id,
        name: productName,
        tamilName: productTamilName,
        price: price,
        qty: incrementValue,
        total: roundToTwoDecimals(price * incrementValue),
        stock: productStock
      }];
    });
  }, [fetchProductDetails]);

  const incrementDiscount = useCallback(() => {
    setDiscount(prev => Math.min(100, prev + 5));
  }, []);

  const decrementDiscount = useCallback(() => {
    setDiscount(prev => Math.max(0, prev - 1));
  }, []);

  const handleDiscountChange = useCallback((e) => {
    const value = e.target.value;
    if (value === '') {
      setDiscount(0);
    } else {
      const numValue = parseFloat(value);
      if (!isNaN(numValue)) setDiscount(Math.min(100, Math.max(0, numValue)));
    }
  }, []);

  const handleSelectCustomer = useCallback((customer) => {
    setSelectedCustomer(customer);
    setShowCustomerModal(false);
    setCustomerSearch("");
    setPaymentMethod("cash");
  }, []);

  const handleRemoveCustomer = useCallback(() => {
    setSelectedCustomer(null);
    setPaymentMethod("cash");
  }, []);

  const handleCreateCustomer = useCallback(async () => {
    if (!companyId) {
      alert("No company associated. Please login again.");
      return false;
    }

    const customerName = newCustomer.name?.trim();
    if (!customerName) {
      alert("❌ Customer Name is required!");
      return false;
    }
    if (customerName.length < 2) {
      alert("❌ Name is too short!");
      return false;
    }

    const nameRegex = /^[a-zA-Z\s\.\-]+$/;
    if (!nameRegex.test(customerName)) {
      alert("❌ Invalid Name format!");
      return false;
    }

    const customerPhone = newCustomer.phone?.trim();
    if (!customerPhone) {
      alert("❌ Phone Number is required!");
      return false;
    }

    const phoneRegex = /^(\+91|0)?[6-9]\d{9}$/;
    if (!phoneRegex.test(customerPhone)) {
      alert("❌ Invalid Phone Number!");
      return false;
    }

    let normalizedPhone = customerPhone;
    if (normalizedPhone.startsWith('+91')) normalizedPhone = normalizedPhone.substring(3);
    else if (normalizedPhone.startsWith('0')) normalizedPhone = normalizedPhone.substring(1);

    const customerEmail = newCustomer.email?.trim();
    if (customerEmail) {
      const emailRegex = /^[^\s@]+@([^\s@]+\.)+[^\s@]+$/;
      if (!emailRegex.test(customerEmail)) {
        alert("❌ Invalid Email Address!");
        return false;
      }
    }

    const customerAddress = newCustomer.address?.trim();

    try {
      const existingCustomers = customers.filter(c => 
        c.phone && c.phone.replace(/[^0-9]/g, '') === normalizedPhone
      );
      
      if (existingCustomers.length > 0) {
        const existingCustomer = existingCustomers[0];
        const confirmReplace = window.confirm(
          `⚠️ Customer with phone number ${customerPhone} already exists!\n\n` +
          `Name: ${existingCustomer.name}\n` +
          `\nDo you want to use this existing customer instead?`
        );
        
        if (confirmReplace) {
          setSelectedCustomer(existingCustomer);
          setNewCustomer({ name: "", phone: "", email: "", address: "" });
          setShowCustomerModal(false);
          alert("✅ Existing customer selected!");
          return true;
        }
        return false;
      }
    } catch (error) {
      console.error("Error checking existing customers:", error);
    }

    try {
      setCustomerLoading(true);
      
      const res = await axios.post(`${API}/customers`, {
        companyId: companyId,
        name: customerName,
        phone: normalizedPhone,
        email: customerEmail || "",
        address: customerAddress || ""
      });
      
      if (res.data._id || res.data.success) {
        const createdCustomer = res.data;
        setCustomers(prev => [...prev, createdCustomer]);
        setSelectedCustomer(createdCustomer);
        setNewCustomer({ name: "", phone: "", email: "", address: "" });
        setShowCustomerModal(false);
        alert(`✅ Customer created successfully!`);
        setPaymentMethod("cash");
        return true;
      }
    } catch (error) {
      console.error("Create customer error:", error);
      if (error.response?.data?.error) {
        alert(`❌ ${error.response.data.error}`);
      } else {
        alert("❌ Failed to create customer!");
      }
      return false;
    } finally {
      setCustomerLoading(false);
    }
  }, [companyId, newCustomer, customers]);

  const processCheckout = useCallback(async (paymentData = null) => {
    if (cart.length === 0) {
      alert("Cart is empty!");
      return false;
    }

    setCheckoutLoading(true);
    try {
      const finalPaymentMethod = paymentData ? paymentData.paymentMethod : paymentMethod;
      const finalPaidAmount = paymentData ? roundToTwoDecimals(paymentData.paidAmount) : total;
      const finalDueAmount = paymentData ? roundToTwoDecimals(paymentData.dueAmount) : 0;
      const finalCashPaid = paymentData ? roundToTwoDecimals(paymentData.cashPaid || 0) : (finalPaymentMethod === 'cash' ? total : 0);
      const finalUpiPaid = paymentData ? roundToTwoDecimals(paymentData.upiPaid || 0) : (finalPaymentMethod === 'upi' ? total : 0);

      const payload = {
        companyId: companyId,
        items: cart.map(i => ({
          productId: i.product,
          productName: i.name,
          tamilName: i.tamilName || "",
          quantity: i.qty,
          price: roundToTwoDecimals(i.price)
        })),
        discount: roundToTwoDecimals(discount),
        discountAmount: roundToTwoDecimals(discountAmount),
        paymentMethod: finalPaymentMethod,
        paidAmount: finalPaidAmount,
        dueAmount: finalDueAmount,
        cashPaid: finalCashPaid,
        returnAmount: 0,
        upiPaid: finalUpiPaid,
        FinalBillValue: total,
        customerId: selectedCustomer?._id || null,
        customerName: selectedCustomer?.name || "Walk-in Customer",
        customerPhone: selectedCustomer?.phone || "",
        customerEmail: selectedCustomer?.email || "",
        customerAddress: selectedCustomer?.address || "",
        timestamp: new Date().toISOString(),
        billDate: new Date(billDate).toISOString()
      };

      let res;
      if (isEditMode && billId) {
        res = await axios.put(`${API}/bills/${billId}`, payload, {
          params: { companyId: companyId }
        });
      } else {
        res = await axios.post(`${API}/bills`, payload);
      }

      if (res.data.success) {
        const savedBill = res.data.bill || res.data.data || {};
        const savedBillId = savedBill._id || savedBill.id;
        
        if (savedBillId) handlePrintBill(savedBillId);

        let message = isEditMode ? `Bill Updated Successfully!\n` : `Transaction Successful!\n`;
        message += `Total: ${formatCurrency(total)}\n`;
        message += `Customer: ${selectedCustomer?.name || "Walk-in Customer"}`;
        alert(message);

        if (!isEditMode) {
          setCart([]);
          setDiscount(0);
          setSelectedCustomer(null);
          const now = new Date();
          setBillDate(formatForInput(now));
          setCurrentDateTime(formatDateTime(now));
        }
        closeCart();
        fetchProducts();

        if (isEditMode) navigate('/reports');
        return true;
      }
    } catch (err) {
      alert(isEditMode ? "Update failed. Please try again." : "Checkout failed. Please try again.");
      console.error("Checkout error:", err);
      return false;
    } finally {
      setCheckoutLoading(false);
    }
  }, [cart, discountAmount, paymentMethod, total, selectedCustomer, fetchProducts, closeCart, billDate, isEditMode, billId, navigate, companyId, discount]);

  const handleFullCredit = useCallback(() => {
    setCreditType("full");
    setCashAmount("");
    setUpiAmount("");
    setDueAmount(total);
    setShowCreditModal(true);
  }, [total]);

  const handleSplitCredit = useCallback(() => {
    setCreditType("split");
    setCashAmount("");
    setUpiAmount("");
    setDueAmount(total);
    setShowCreditModal(true);
  }, [total]);

  const handleCashAmountChange = useCallback((e) => {
    const value = e.target.value;
    const cashVal = value === '' ? 0 : parseFloat(value);
    const upiVal = upiAmount === '' ? 0 : parseFloat(upiAmount);
    const totalPaid = roundToTwoDecimals((cashVal || 0) + (upiVal || 0));

    if (totalPaid > total) {
      alert(`Total paid cannot exceed ${formatCurrency(total)}`);
      return;
    }

    setCashAmount(value);
    setDueAmount(roundToTwoDecimals(total - totalPaid));
  }, [upiAmount, total]);

  const handleUpiAmountChange = useCallback((e) => {
    const value = e.target.value;
    const upiVal = value === '' ? 0 : parseFloat(value);
    const cashVal = cashAmount === '' ? 0 : parseFloat(cashAmount);
    const totalPaid = roundToTwoDecimals((cashVal || 0) + (upiVal || 0));

    if (totalPaid > total) {
      alert(`Total paid cannot exceed ${formatCurrency(total)}`);
      return;
    }

    setUpiAmount(value);
    setDueAmount(roundToTwoDecimals(total - totalPaid));
  }, [cashAmount, total]);

  const handleCreditPayment = useCallback(() => {
    if (!isRegisteredCustomer) {
      alert("Credit option is only available for registered customers.");
      return;
    }
    if (total <= 0) {
      alert("Bill amount is zero!");
      return;
    }
    const creditOption = window.confirm("Choose Credit Option:\n\nOK: Full Credit (No payment now)\nCancel: Split Payment (Partial payment)");
    if (creditOption) handleFullCredit();
    else handleSplitCredit();
  }, [total, isRegisteredCustomer, handleFullCredit, handleSplitCredit]);

  const handleCreditConfirm = useCallback(async () => {
    if (creditType === "full") {
      await processCheckout({
        paymentMethod: 'credit',
        paidAmount: 0,
        dueAmount: total,
        cashPaid: 0,
        upiPaid: 0
      });
      setShowCreditModal(false);
      setCashAmount("");
      setUpiAmount("");
    } else {
      const cashPaid = cashAmount === '' ? 0 : roundToTwoDecimals(parseFloat(cashAmount));
      const upiPaid = upiAmount === '' ? 0 : roundToTwoDecimals(parseFloat(upiAmount));
      const totalPaid = roundToTwoDecimals(cashPaid + upiPaid);

      if (totalPaid > total) {
        alert("Total paid amount cannot exceed total amount!");
        return;
      }
      if (totalPaid === 0) {
        alert("Please enter at least one payment amount!");
        return;
      }

      const newDueAmount = roundToTwoDecimals(total - totalPaid);
      setDueAmount(newDueAmount);

      await processCheckout({
        paymentMethod: 'credit',
        paidAmount: totalPaid,
        dueAmount: newDueAmount,
        cashPaid: cashPaid,
        upiPaid: upiPaid
      });

      setShowCreditModal(false);
      setCashAmount("");
      setUpiAmount("");
    }
  }, [creditType, cashAmount, upiAmount, total, processCheckout]);

  const getAvailablePaymentMethods = useMemo(() => {
    const allMethods = [
      { id: 'cash', label: '💵 CASH', color: 'bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800' },
      { id: 'upi', label: '📱 UPI', color: 'bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800' }
    ];
    if (isRegisteredCustomer) {
      allMethods.push({ id: 'credit', label: '📝 CREDIT', color: 'bg-gradient-to-r from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800' });
    }
    return allMethods;
  }, [isRegisteredCustomer]);

  const checkout = useCallback(async () => {
    if (paymentMethod === 'credit') {
      if (!isRegisteredCustomer) {
        alert("Credit option is only available for registered customers.");
        setPaymentMethod("cash");
        return;
      }
      handleCreditPayment();
    } else {
      await processCheckout();
    }
  }, [paymentMethod, handleCreditPayment, processCheckout, isRegisteredCustomer]);

  const clearFilters = () => {
    setSelectedCategory("");
    setSelectedBrand("");
    setSearch("");
  };

  if (!companyId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="bg-white p-8 rounded-xl shadow-lg text-center max-w-md">
          <div className="text-6xl mb-4">🏢</div>
          <h2 className="text-xl font-bold text-gray-800 mb-2">No Company Associated</h2>
          <p className="text-gray-600 mb-4">Please login again to access the POS system.</p>
          <button
            onClick={() => navigate('/login')}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-blue-700"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div 
      ref={mainContainerRef}
      className="relative flex flex-col h-screen bg-gray-50 text-black overflow-hidden"
    >
      {/* Cart Quantity Edit Modal */}
      {showCartQtyModal && selectedCartQtyItem && (
        <CartQtyEditModal
          item={selectedCartQtyItem}
          stock={selectedCartQtyItem.stock}
          onUpdate={updateQty}
          onClose={() => {
            setShowCartQtyModal(false);
            setSelectedCartQtyItem(null);
          }}
        />
      )}

      {/* Customer Selection Modal */}
      {showCustomerModal && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[80vh] flex flex-col shadow-2xl">
            <div className="p-4 border-b flex justify-between items-center bg-gradient-to-r from-blue-50 to-white rounded-t-2xl">
              <h3 className="font-bold text-lg">Select Customer</h3>
              <button
                onClick={() => setShowCustomerModal(false)}
                className="text-gray-400 hover:text-gray-600 w-8 h-8 rounded-full flex items-center justify-center text-xl hover:bg-gray-100 transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="p-4 border-b">
              <input
                type="text"
                placeholder="Search by name, phone or email..."
                className="w-full p-2.5 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
              />
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {customerLoading ? (
                <div className="text-center py-4 text-gray-500">Loading customers...</div>
              ) : filteredCustomers.length > 0 ? (
                <div className="space-y-2">
                  {filteredCustomers.map(customer => (
                    <button
                      key={customer._id}
                      onClick={() => handleSelectCustomer(customer)}
                      className="w-full text-left p-3 border-2 border-gray-100 rounded-xl hover:border-blue-400 hover:bg-blue-50 transition-all"
                    >
                      <div className="font-bold text-sm">{customer.name}</div>
                      {customer.phone && <div className="text-xs text-gray-600 mt-0.5">📞 {customer.phone}</div>}
                      {customer.email && <div className="text-xs text-gray-600">✉️ {customer.email}</div>}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-gray-500 mb-4">No customers found</p>
                  <div className="border-t pt-4">
                    <h4 className="font-bold text-sm mb-3">Add New Customer</h4>
                    <input
                      type="text"
                      placeholder="Name *"
                      className="w-full p-2.5 border-2 border-gray-200 rounded-xl mb-2 focus:border-blue-500 outline-none"
                      value={newCustomer.name}
                      onChange={(e) => setNewCustomer(prev => ({ ...prev, name: e.target.value }))}
                    />
                    <input
                      type="tel"
                      placeholder="Phone *"
                      className="w-full p-2.5 border-2 border-gray-200 rounded-xl mb-2 focus:border-blue-500 outline-none"
                      value={newCustomer.phone}
                      onChange={(e) => setNewCustomer(prev => ({ ...prev, phone: e.target.value }))}
                    />
                    <input
                      type="email"
                      placeholder="Email"
                      className="w-full p-2.5 border-2 border-gray-200 rounded-xl mb-2 focus:border-blue-500 outline-none"
                      value={newCustomer.email}
                      onChange={(e) => setNewCustomer(prev => ({ ...prev, email: e.target.value }))}
                    />
                    <textarea
                      placeholder="Address"
                      className="w-full p-2.5 border-2 border-gray-200 rounded-xl mb-2 focus:border-blue-500 outline-none"
                      rows="2"
                      value={newCustomer.address}
                      onChange={(e) => setNewCustomer(prev => ({ ...prev, address: e.target.value }))}
                    />
                    <button
                      onClick={handleCreateCustomer}
                      className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-2.5 rounded-xl font-bold text-sm hover:from-blue-700 hover:to-blue-800 transition-all active:scale-[0.98]"
                    >
                      Create Customer
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Credit Payment Modal */}
      {showCreditModal && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl">
            <div className="p-4 border-b flex justify-between items-center">
              <h3 className="font-bold text-lg">
                {creditType === "full" ? "Full Credit Payment" : "Split Credit Payment"}
              </h3>
              <button
                onClick={() => setShowCreditModal(false)}
                className="text-gray-400 hover:text-gray-600 w-8 h-8 rounded-full flex items-center justify-center text-xl hover:bg-gray-100 transition-colors"
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-4 rounded-xl text-white">
                <div className="text-sm text-blue-100">Total Amount</div>
                <div className="text-2xl font-black">{formatCurrency(total)}</div>
              </div>

              {creditType === "split" ? (
                <>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Cash Amount 💵</label>
                    <input
                      type="number"
                      placeholder="Enter cash amount"
                      className="w-full p-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 outline-none"
                      value={cashAmount}
                      onChange={handleCashAmountChange}
                      step="0.01"
                      min="0"
                      max={total}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">UPI Amount 📱</label>
                    <input
                      type="number"
                      placeholder="Enter UPI amount"
                      className="w-full p-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 outline-none"
                      value={upiAmount}
                      onChange={handleUpiAmountChange}
                      step="0.01"
                      min="0"
                      max={total}
                    />
                  </div>
                  <div className="bg-green-50 p-3 rounded-xl border border-green-200">
                    <div className="text-sm text-gray-600">Total Paid</div>
                    <div className="text-xl font-bold text-green-600">
                      {formatCurrency((parseFloat(cashAmount) || 0) + (parseFloat(upiAmount) || 0))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="bg-orange-50 p-4 rounded-xl border border-orange-200">
                  <div className="text-sm text-gray-600">Credit Amount</div>
                  <div className="text-2xl font-black text-orange-600">{formatCurrency(total)}</div>
                  <div className="text-xs text-gray-500 mt-2">Full credit - No payment required now</div>
                </div>
              )}

              <div className="bg-orange-50 p-3 rounded-xl border border-orange-200">
                <div className="text-sm text-gray-600">Due Amount</div>
                <div className="text-2xl font-bold text-orange-600">
                  {formatCurrency(creditType === "full" ? total : dueAmount)}
                </div>
              </div>

              <button
                onClick={handleCreditConfirm}
                disabled={creditType === "split" && ((parseFloat(cashAmount) || 0) + (parseFloat(upiAmount) || 0)) === 0}
                className="w-full bg-gradient-to-r from-orange-600 to-orange-700 text-white py-3 rounded-xl font-bold text-sm hover:from-orange-700 hover:to-orange-800 transition-all disabled:from-gray-300 disabled:to-gray-400 disabled:cursor-not-allowed active:scale-[0.98]"
              >
                {creditType === "full" ? "Confirm Full Credit" : "Confirm Split Payment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Price Edit Modal */}
      {showEditPriceModal && selectedEditItem && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
          onClick={() => setShowEditPriceModal(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b bg-gradient-to-r from-blue-50 to-white rounded-t-2xl">
              <h3 className="text-lg font-bold text-gray-900">Edit Item Price</h3>
              <p className="text-sm text-gray-600 mt-1">{selectedEditItem?.name}</p>
            </div>

            <div className="p-4 space-y-4">
              <div className="bg-gray-50 p-3 rounded-xl">
                <div className="text-xs text-gray-500 mb-1">Current Price</div>
                <div className="text-xl font-bold text-gray-700">{formatCurrency(selectedEditItem.price)}</div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">New Price (₹)</label>
                <input
                  type="number"
                  value={editPriceValue}
                  onChange={(e) => setEditPriceValue(e.target.value)}
                  className="w-full p-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none text-gray-900 bg-white text-lg font-bold"
                  placeholder="Enter new price"
                  min="0"
                  step="0.01"
                  autoFocus
                />
              </div>

              {editPriceValue && parseFloat(editPriceValue) > 0 && (
                <div className="bg-blue-50 p-3 rounded-xl border border-blue-200">
                  <div className="text-xs text-blue-600 mb-1">New Total</div>
                  <div className="text-xl font-bold text-blue-700">
                    {formatCurrency(roundToTwoDecimals(selectedEditItem.qty * parseFloat(editPriceValue)))}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {formatQuantityDisplay(selectedEditItem.qty)} × {formatCurrency(roundToTwoDecimals(parseFloat(editPriceValue)))}
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t flex gap-3 bg-gray-50 rounded-b-2xl">
              <button
                onClick={() => setShowEditPriceModal(false)}
                className="flex-1 px-4 py-2.5 text-gray-700 bg-white border-2 border-gray-200 rounded-xl hover:bg-gray-50 transition font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdatePrice}
                className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition font-bold active:scale-[0.98]"
              >
                Update Price
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Header */}
      <div className="md:hidden flex justify-between items-center p-3 bg-white border-b shadow-sm z-20">
        <h1 className="font-bold text-base">POS SYSTEM {isEditMode && '(EDIT MODE)'}</h1>
        <button
          onClick={openCart}
          className="relative px-3 py-1.5 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg text-sm font-bold shadow-md active:scale-95"
        >
          🛒 ({formatQuantityDisplay(totalItemCount)})
        </button>
      </div>

      {/* Desktop Header */}
      <div className="hidden md:flex justify-between items-center p-4 bg-white border-b shadow-sm z-20">
        <h1 className="font-bold text-lg">POS SYSTEM {isEditMode && '(EDIT MODE)'}</h1>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsSidebarOpen(prev => !prev)}
            className="px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium transition-colors"
          >
            {isSidebarOpen ? '◀ Hide Categories' : '▶ Show Categories'}
          </button>
          <button
            onClick={openCart}
            className="relative px-4 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg text-sm font-bold shadow-md hover:from-blue-700 hover:to-blue-800 transition-all active:scale-95"
          >
            🛒 VIEW CART ({formatQuantityDisplay(totalItemCount)})
          </button>
        </div>
      </div>

      {/* Main Content Area with Sidebar */}
      <div className="flex-1 flex overflow-hidden">
        {/* Category Sidebar - Desktop */}
        {categories.length > 0 && (
          <div className={`
            hidden md:block bg-white border-r border-gray-200 transition-all duration-300 overflow-y-auto
            ${isSidebarOpen ? 'w-64' : 'w-0'}
          `}>
            {isSidebarOpen && (
              <div className="p-4">
                <h3 className="font-bold text-xs text-gray-400 uppercase tracking-wider mb-3">Categories</h3>
                
                <button
                  onClick={() => setSelectedCategory("")}
                  className={`
                    w-full text-left p-2.5 rounded-lg mb-1 transition-all
                    ${!selectedCategory
                      ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md'
                      : 'hover:bg-gray-100 text-gray-700'
                    }
                  `}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-medium text-sm">All Categories</span>
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${!selectedCategory ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-600'}`}>
                      {activeProducts.length}
                    </span>
                  </div>
                </button>

                <div className="space-y-0.5 mt-2">
                  {categories.map(category => (
                    <button
                      key={`sidebar-category-${category}`}
                      onClick={() => setSelectedCategory(category)}
                      className={`
                        w-full text-left p-2.5 rounded-lg transition-all
                        ${selectedCategory === category
                          ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md'
                          : 'hover:bg-gray-100 text-gray-700'
                        }
                      `}
                    >
                      <div className="flex justify-between items-center">
                        <span className="text-sm truncate flex-1">{category}</span>
                        <span className={`text-xs px-1.5 py-0.5 rounded-full ml-2 ${
                          selectedCategory === category ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-600'
                        }`}>
                          {categoryCounts[category] || 0}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Brand Filter - Shows only brands for selected category */}
                {availableBrands.length > 0 && (
                  <div className="mt-6 pt-4 border-t">
                    <h3 className="font-bold text-xs text-gray-400 uppercase tracking-wider mb-3">
                      Brands {selectedCategory && `in ${selectedCategory}`}
                    </h3>
                    <div className="space-y-0.5">
                      <button
                        onClick={() => setSelectedBrand("")}
                        className={`
                          w-full text-left p-2 rounded-lg transition-all text-sm
                          ${!selectedBrand
                            ? 'bg-amber-100 text-amber-800 font-semibold'
                            : 'hover:bg-gray-100 text-gray-700'
                          }
                        `}
                      >
                        All Brands
                      </button>
                      {availableBrands.map(brand => (
                        <button
                          key={`sidebar-brand-${brand}`}
                          onClick={() => setSelectedBrand(brand)}
                          className={`
                            w-full text-left p-2 rounded-lg transition-all text-sm
                            ${selectedBrand === brand
                              ? 'bg-amber-100 text-amber-800 font-semibold'
                              : 'hover:bg-gray-100 text-gray-700'
                            }
                          `}
                        >
                          🏷️ {brand}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Clear Filters Button */}
                {(selectedCategory || selectedBrand || search) && (
                  <button
                    onClick={clearFilters}
                    className="w-full mt-4 px-3 py-2 bg-gradient-to-r from-red-50 to-red-100 hover:from-red-100 hover:to-red-200 text-red-600 rounded-lg text-xs font-bold transition-all border border-red-200"
                  >
                    Clear All Filters ✕
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Products Area */}
        <div 
          ref={productsContainerRef}
          className="flex-1 overflow-y-auto p-3 md:p-5"
        >
          {isEditMode && (
            <div className="mb-4 p-3 bg-gradient-to-r from-yellow-50 to-amber-50 border border-yellow-300 rounded-xl text-sm text-yellow-800 shadow-sm">
              ✏️ Editing bill <strong>#{billNumber}</strong> - Modify items, discount, or customer details
            </div>
          )}

          {/* Mobile Filters Toggle */}
          <div className="md:hidden mb-3">
            <button
              onClick={() => setIsMobileFiltersOpen(prev => !prev)}
              className="w-full flex items-center justify-between px-3 py-2.5 bg-white border-2 border-gray-200 rounded-xl text-sm font-bold text-gray-700 hover:border-blue-300 transition-colors"
            >
              <span className="flex items-center gap-2">
                🔍 Filters
                {(selectedCategory || selectedBrand) && (
                  <span className="bg-blue-600 text-white text-xs px-2 py-0.5 rounded-full">
                    {(selectedCategory ? 1 : 0) + (selectedBrand ? 1 : 0)}
                  </span>
                )}
              </span>
              <span className={`transition-transform ${isMobileFiltersOpen ? 'rotate-180' : ''}`}>▼</span>
            </button>

            {isMobileFiltersOpen && (
              <div className="mt-2 p-3 bg-white border-2 border-gray-200 rounded-xl space-y-3">
                {categories.length > 0 && (
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Category</label>
                    <select
                      className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg text-sm font-medium bg-white focus:border-blue-500 outline-none"
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                    >
                      <option value="">All Categories</option>
                      {categories.map(cat => (
                        <option key={`mobile-category-${cat}`} value={cat}>
                          {cat} ({categoryCounts[cat] || 0})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {availableBrands.length > 0 && (
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">
                      Brand {selectedCategory && `(in ${selectedCategory})`}
                    </label>
                    <select
                      className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg text-sm font-medium bg-white focus:border-blue-500 outline-none"
                      value={selectedBrand}
                      onChange={(e) => setSelectedBrand(e.target.value)}
                    >
                      <option value="">All Brands</option>
                      {availableBrands.map(brand => (
                        <option key={`mobile-brand-${brand}`} value={brand}>{brand}</option>
                      ))}
                    </select>
                  </div>
                )}

                {(selectedCategory || selectedBrand || search) && (
                  <button
                    onClick={clearFilters}
                    className="w-full px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-sm font-bold transition-colors border border-red-200"
                  >
                    Clear All Filters ✕
                  </button>
                )}
              </div>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 animate-pulse">
              {[1, 2, 3, 4, 5, 6, 7, 8].map(i => <div key={`skeleton-${i}`} className="h-40 bg-gray-200 rounded-xl"></div>)}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-3">
                <div className="text-xs text-gray-500">
                  Showing <strong className="text-gray-700">{filteredProducts.length}</strong> of {activeProducts.length} products
                  {selectedCategory && <span className="ml-1">• 📁 {selectedCategory}</span>}
                  {selectedBrand && <span className="ml-1">• 🏷️ {selectedBrand}</span>}
                </div>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {filteredProducts.map(p => (
                  <ProductCard
                    key={p._id}
                    product={p}
                    onAdd={handleAddToCart}
                    onUpdateQty={updateQty}
                    cartQuantity={cart.find(i => i.product === p._id)?.qty}
                  />
                ))}
              </div>
              {filteredProducts.length === 0 && (
                <div className="text-center py-12">
                  <div className="text-5xl mb-3">🔍</div>
                  <p className="text-gray-500 font-medium">No products found</p>
                  <p className="text-gray-400 text-sm mt-1">Try adjusting your filters or search terms</p>
                  {(selectedCategory || selectedBrand || search) && (
                    <button
                      onClick={clearFilters}
                      className="mt-4 px-4 py-2 bg-blue-50 text-blue-600 rounded-lg text-sm font-bold hover:bg-blue-100 transition-colors"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Cart Overlay */}
      {isCartOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 transition-opacity backdrop-blur-sm"
          onClick={closeCart}
        />
      )}

      {/* Cart Drawer */}
      <div className={`
        fixed top-0 right-0 bottom-0 z-50 w-[92%] max-w-[400px] bg-white shadow-2xl transition-transform duration-300 transform overflow-hidden
        ${isCartOpen ? "translate-x-0" : "translate-x-full"}
      `}>
        <div className="flex flex-col h-full w-full relative">
          {/* Cart Header */}
          <div className="bg-gradient-to-r from-gray-50 to-white border-b sticky top-0 z-10">
            <div className="flex justify-between items-center p-4 gap-3">
              <div className="flex-1 min-w-0">
                <h2 className="text-sm md:text-base font-bold text-black uppercase tracking-wider">
                  {isEditMode ? '✏️ Edit Bill' : '🧾 Bill Summary'}
                </h2>
                <div className="flex items-center gap-2 mt-1">
                  {isEditingDate ? (
                    <input
                      ref={dateInputRef}
                      type="datetime-local"
                      value={billDate}
                      onChange={handleDateChange}
                      onBlur={() => setIsEditingDate(false)}
                      className="text-xs text-gray-600 font-mono border-2 border-blue-300 rounded-lg px-2 py-1 focus:border-blue-500 outline-none"
                      autoFocus
                    />
                  ) : (
                    <div
                      className="text-xs text-gray-600 font-mono cursor-pointer hover:text-blue-600 hover:underline flex items-center gap-1 bg-gray-100 px-2 py-1 rounded-lg"
                      onClick={handleEditDateClick}
                    >
                      📅 {currentDateTime || formatDateTime(new Date())}
                      <span className="text-blue-500 text-xs">✎</span>
                    </div>
                  )}
                </div>
              </div>
              <button
                onClick={closeCart}
                className="bg-red-500 hover:bg-red-600 text-white rounded-lg font-bold transition-colors shadow-md active:scale-95 whitespace-nowrap flex-shrink-0 px-4 py-2 text-sm"
                aria-label="Close cart"
              >
                ✕ CLOSE
              </button>
            </div>
          </div>

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-gray-50">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center opacity-40">
                <span className="text-5xl mb-3">🛍️</span>
                <p className="font-bold text-sm text-black uppercase">No items in cart</p>
                <p className="text-xs text-gray-500 mt-1">Add products to get started</p>
              </div>
            ) : (
              cart.map(item => (
                <div key={`cart-${item.product}`} className="bg-white rounded-xl p-3 border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="text-sm font-bold text-black leading-tight flex-1 pr-2 line-clamp-2">
                      {item.name || "Unknown Item"}
                    </h3>
                    <button
                      onClick={() => removeItem(item.product)}
                      className="text-red-400 hover:text-red-600 hover:bg-red-50 w-7 h-7 rounded-full flex items-center justify-center transition-colors flex-shrink-0"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="flex justify-between items-center mt-2">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleEditCartQty(item)}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-2.5 py-1 rounded-lg text-xs transition-colors flex items-center gap-1 active:scale-95"
                        title="Click to edit quantity"
                      >
                        x{formatQuantityDisplay(item.qty)}
                        <span className="text-blue-200 text-[10px]">✎</span>
                      </button>
                      <button
                        onClick={() => handleEditPrice(item)}
                        className="text-gray-500 text-xs hover:text-blue-600 hover:bg-blue-50 px-2 py-1 rounded-lg transition-colors flex items-center gap-1"
                        title="Click to edit price"
                      >
                        @ {formatCurrency(item.price)}
                        <span className="text-blue-500 text-[10px]">✎</span>
                      </button>
                    </div>
                    <div className="text-base font-black text-black">
                      {formatCurrency(item.total)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Billing Footer */}
          <div className="p-4 bg-white border-t sticky bottom-0 z-10 shadow-lg">
            {/* Customer Selection */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-black uppercase tracking-wider">Customer</span>
                {!selectedCustomer && (
                  <button
                    onClick={() => setShowCustomerModal(true)}
                    className="text-xs bg-blue-600 text-white px-3 py-1.5 rounded-lg font-bold hover:bg-blue-700 transition-colors active:scale-95"
                  >
                    + Add Customer
                  </button>
                )}
              </div>

              {selectedCustomer ? (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                  <div className="flex justify-between items-start">
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-sm text-blue-900 truncate">{selectedCustomer.name}</div>
                      {selectedCustomer.phone && (
                        <div className="text-xs text-blue-700 mt-0.5">📞 {selectedCustomer.phone}</div>
                      )}
                      {selectedCustomer.email && (
                        <div className="text-xs text-blue-700 truncate">✉️ {selectedCustomer.email}</div>
                      )}
                      {selectedCustomer._id && (
                        <div className="text-xs text-green-600 mt-1 font-medium">✓ Registered</div>
                      )}
                    </div>
                    <button
                      onClick={handleRemoveCustomer}
                      className="text-red-500 text-xs font-bold hover:text-red-700 hover:bg-red-50 px-2 py-1 rounded transition-colors flex-shrink-0 ml-2"
                    >
                      Change
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-center">
                  <span className="text-xs text-gray-600 font-medium">Walk-in Customer</span>
                  <div className="text-xs text-orange-500 mt-1 font-medium">⚠️ Credit not available</div>
                </div>
              )}
            </div>

            <div className="space-y-3 mt-4">
              <div className="flex justify-between text-gray-600 text-sm">
                <span className="font-medium">Subtotal</span>
                <span className="font-bold">{formatCurrency(subtotal)}</span>
              </div>

              {/* Discount */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">Discount %</span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={decrementDiscount}
                    disabled={discount <= 0}
                    className="bg-red-500 hover:bg-red-600 disabled:bg-gray-200 disabled:text-gray-400 text-white font-bold w-7 h-7 rounded-lg text-sm transition-colors active:scale-95"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    className="w-16 p-1.5 border-2 border-gray-200 rounded-lg text-center text-sm font-bold text-black outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    value={discount}
                    onChange={handleDiscountChange}
                    step="1"
                    min="0"
                    max="100"
                  />
                  <button
                    onClick={incrementDiscount}
                    disabled={discount >= 100}
                    className="bg-green-500 hover:bg-green-600 disabled:bg-gray-200 disabled:text-gray-400 text-white font-bold w-7 h-7 rounded-lg text-sm transition-colors active:scale-95"
                  >
                    +
                  </button>
                </div>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-green-600 text-xs font-medium">
                  <span>Discount Applied</span>
                  <span>-{formatCurrency(discountAmount)}</span>
                </div>
              )}

              {/* Payment Methods */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-gray-600 uppercase tracking-wider block">Payment Method</span>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {getAvailablePaymentMethods.map(method => (
                    <button
                      key={`payment-${method.id}`}
                      onClick={() => setPaymentMethod(method.id)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold text-white transition-all active:scale-95 ${paymentMethod === method.id
                        ? `${method.color} ring-2 ring-offset-1 ring-blue-400 shadow-md`
                        : 'bg-gray-300 hover:bg-gray-400'
                        }`}
                    >
                      {method.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t-2 border-gray-100">
              {/* Total Items */}
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Total Items</span>
                <span className="text-sm font-bold text-black bg-gray-100 px-2 py-0.5 rounded-lg">
                  {formatQuantityDisplay(totalItemCount)}
                </span>
              </div>

              {/* Net Amount */}
              <div className="flex justify-between items-center mb-4 bg-gradient-to-r from-blue-50 to-blue-100 p-3 rounded-xl">
                <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">Net Amount</span>
                <span className="text-2xl font-black text-blue-700">{formatCurrency(total)}</span>
              </div>

              {/* Checkout Button */}
              <button
                disabled={checkoutLoading || cart.length === 0 || (paymentMethod === 'credit' && !isRegisteredCustomer)}
                onClick={checkout}
                className={`w-full text-white py-3 rounded-xl font-bold text-sm shadow-md active:scale-[0.98] disabled:bg-gray-300 disabled:cursor-not-allowed transition-all ${
                  paymentMethod === 'credit' && isRegisteredCustomer 
                    ? 'bg-gradient-to-r from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800' 
                    : 'bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800'
                }`}
              >
                {checkoutLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    PROCESSING...
                  </span>
                ) :
                  paymentMethod === 'credit' && !isRegisteredCustomer ? "⚠️ ADD CUSTOMER FOR CREDIT" :
                    paymentMethod === 'credit' ? "PROCESS CREDIT PAYMENT" :
                      isEditMode ? "UPDATE BILL" : "FINISH ORDER"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default POS;