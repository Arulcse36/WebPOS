// pages/BarcodeManager.jsx
import { useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";
import { useSearchParams } from "react-router-dom";
import BarcodePrintModal from "./BarcodePrintModal";

const API = `${import.meta.env.VITE_API_URL}`;

const BarcodeManager = () => {
    const [printItem, setPrintItem] = useState(null);
    const companyId = localStorage.getItem("companyId");
    const [searchParams] = useSearchParams();
    const productIdParam = searchParams.get('productId');
    
    const [barcodes, setBarcodes] = useState([]);
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [editingBarcode, setEditingBarcode] = useState(null);
    const [searchInput, setSearchInput] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [filterProduct, setFilterProduct] = useState(productIdParam || "");
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [statusFilter, setStatusFilter] = useState("all"); // all | active | inactive | expiring | expired
    const [showHelp, setShowHelp] = useState(false);
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 20,
        total: 0,
        pages: 0
    });
    
    const [formData, setFormData] = useState({
        productId: productIdParam || "",
        barcode: "",
        expiryDate: new Date().toISOString().split('T')[0],
        mrp: "",
        retailRate: "",
        wholesaleRate: "",
        isActive: true
    });
    
    const [formErrors, setFormErrors] = useState({});
    const [notification, setNotification] = useState(null);
    const [togglingStatus, setTogglingStatus] = useState(null);
    // Display value for the expiry date field, kept in dd/MM/yyyy while formData.expiryDate stays yyyy-MM-dd internally
    const [expiryDateDisplay, setExpiryDateDisplay] = useState("");

    // Dropdown states
    const [productSearch, setProductSearch] = useState("");
    const [isMainDropdownOpen, setIsMainDropdownOpen] = useState(false);
    const [isModalDropdownOpen, setIsModalDropdownOpen] = useState(false);
    const [mainHighlightedIndex, setMainHighlightedIndex] = useState(-1);
    const [modalHighlightedIndex, setModalHighlightedIndex] = useState(-1);
    const mainDropdownRef = useRef(null);
    const modalDropdownRef = useRef(null);
    const helpRef = useRef(null);
    const mainListRef = useRef(null);
    const modalListRef = useRef(null);

    // Refs for form fields - Modal
    const productInputRef = useRef(null);
    const barcodeInputRef = useRef(null);
    const expiryDateInputRef = useRef(null);
    const mrpInputRef = useRef(null);
    const retailRateInputRef = useRef(null);
    const wholesaleRateInputRef = useRef(null);
    const cancelButtonRef = useRef(null);
    const saveButtonRef = useRef(null);
    const expiryNativeInputRef = useRef(null);

    // Load data
    const loadData = useCallback(async () => {
        if (!companyId) return;
        
        setLoading(true);
        try {
            const [barcodesRes, productsRes] = await Promise.all([
                axios.get(`${API}/barcodes`, { 
                    params: { 
                        companyId,
                        page: pagination.page,
                        limit: pagination.limit,
                        search: searchTerm,
                        productId: filterProduct
                    } 
                }),
                axios.get(`${API}/products`, { params: { companyId } })
            ]);
            
            setBarcodes(barcodesRes.data.data || []);
            setPagination(prev => ({
                ...prev,
                total: barcodesRes.data.pagination?.total || 0,
                pages: barcodesRes.data.pagination?.pages || 0
            }));
            
            // Sort products alphabetically by name
            const sortedProducts = (productsRes.data || []).sort((a, b) => 
                a.name.localeCompare(b.name)
            );
            setProducts(sortedProducts);
            
            if (productIdParam) {
                const product = sortedProducts.find(p => p._id === productIdParam);
                if (product) {
                    setSelectedProduct(product);
                    setProductSearch(product.name);
                    setFormData(prev => ({
                        ...prev,
                        productId: productIdParam
                    }));
                }
            }
        } catch (error) {
            console.error('Error loading data:', error);
            showNotification('Failed to load data', 'error');
        } finally {
            setLoading(false);
        }
    }, [companyId, pagination.page, pagination.limit, searchTerm, filterProduct, productIdParam]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    // Debounce the search box (400ms) so we don't hit the API on every keystroke
    useEffect(() => {
        const timer = setTimeout(() => {
            setSearchTerm(searchInput);
            setPagination(prev => (prev.page === 1 ? prev : { ...prev, page: 1 }));
        }, 400);
        return () => clearTimeout(timer);
    }, [searchInput]);

    // Close dropdowns when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (mainDropdownRef.current && !mainDropdownRef.current.contains(event.target)) {
                setIsMainDropdownOpen(false);
                setMainHighlightedIndex(-1);
            }
            if (modalDropdownRef.current && !modalDropdownRef.current.contains(event.target)) {
                setIsModalDropdownOpen(false);
                setModalHighlightedIndex(-1);
            }
            if (helpRef.current && !helpRef.current.contains(event.target)) {
                setShowHelp(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Keyboard navigation for main dropdown
    useEffect(() => {
        if (!isMainDropdownOpen) return;
        
        const handleKeyDown = (e) => {
            const filteredProducts = getFilteredProducts(productSearch);
            
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setMainHighlightedIndex(prev => 
                    prev < filteredProducts.length - 1 ? prev + 1 : prev
                );
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setMainHighlightedIndex(prev => prev > 0 ? prev - 1 : -1);
            } else if (e.key === 'Enter' && mainHighlightedIndex >= 0) {
                e.preventDefault();
                const selected = filteredProducts[mainHighlightedIndex];
                if (selected) {
                    setFilterProduct(selected._id);
                    setSelectedProduct(selected);
                    setProductSearch(selected.name);
                    setFormData(prev => ({
                        ...prev,
                        productId: selected._id
                    }));
                    setIsMainDropdownOpen(false);
                    setMainHighlightedIndex(-1);
                    setPagination(prev => (prev.page === 1 ? prev : { ...prev, page: 1 }));
                }
            } else if (e.key === 'Escape') {
                setIsMainDropdownOpen(false);
                setMainHighlightedIndex(-1);
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isMainDropdownOpen, productSearch, mainHighlightedIndex]);

    // Keyboard navigation for modal dropdown
    useEffect(() => {
        if (!isModalDropdownOpen) return;
        
        const handleKeyDown = (e) => {
            const filteredProducts = getFilteredProducts(productSearch);
            
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setModalHighlightedIndex(prev => 
                    prev < filteredProducts.length - 1 ? prev + 1 : prev
                );
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setModalHighlightedIndex(prev => prev > 0 ? prev - 1 : -1);
            } else if (e.key === 'Enter' && modalHighlightedIndex >= 0) {
                e.preventDefault();
                const selected = filteredProducts[modalHighlightedIndex];
                if (selected) {
                    handleFormChange('productId', selected._id);
                    setProductSearch(selected.name);
                    setIsModalDropdownOpen(false);
                    setModalHighlightedIndex(-1);
                    // Move to barcode field after selection
                    setTimeout(() => barcodeInputRef.current?.focus(), 100);
                }
            } else if (e.key === 'Escape') {
                setIsModalDropdownOpen(false);
                setModalHighlightedIndex(-1);
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isModalDropdownOpen, productSearch, modalHighlightedIndex]);

    // Scroll highlighted item into view for main dropdown
    useEffect(() => {
        if (mainHighlightedIndex >= 0 && mainListRef.current) {
            const items = mainListRef.current.querySelectorAll('.dropdown-item');
            if (items[mainHighlightedIndex]) {
                items[mainHighlightedIndex].scrollIntoView({
                    block: 'nearest',
                    behavior: 'smooth'
                });
            }
        }
    }, [mainHighlightedIndex]);

    // Scroll highlighted item into view for modal dropdown
    useEffect(() => {
        if (modalHighlightedIndex >= 0 && modalListRef.current) {
            const items = modalListRef.current.querySelectorAll('.dropdown-item');
            if (items[modalHighlightedIndex]) {
                items[modalHighlightedIndex].scrollIntoView({
                    block: 'nearest',
                    behavior: 'smooth'
                });
            }
        }
    }, [modalHighlightedIndex]);

    // Keep the dd/MM/yyyy display field in sync whenever the underlying ISO expiry date changes
    useEffect(() => {
        setExpiryDateDisplay(formatToDisplayDate(formData.expiryDate));
    }, [formData.expiryDate]);

    // Keyboard shortcut: '/' to focus the product search
    useEffect(() => {
        const handleFocusShortcut = (e) => {
            // Don't trigger if we're in an input/textarea or modal is open
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || showModal) {
                return;
            }
            
            if (e.key === '/') {
                e.preventDefault();
                const productInput = mainDropdownRef.current?.querySelector('input');
                if (productInput) {
                    productInput.focus();
                    productInput.select();
                    setIsMainDropdownOpen(true);
                }
            }
        };
        
        document.addEventListener('keydown', handleFocusShortcut);
        return () => document.removeEventListener('keydown', handleFocusShortcut);
    }, [showModal]);

    // Convert yyyy-MM-dd (internal) -> dd/MM/yyyy (display)
    const formatToDisplayDate = (isoDate) => {
        if (!isoDate) return '';
        const [year, month, day] = isoDate.split('-');
        if (!year || !month || !day) return '';
        return `${day}/${month}/${year}`;
    };

    // Convert dd/MM/yyyy (display) -> yyyy-MM-dd (internal), or null if invalid
    const parseDisplayDateToISO = (displayDate) => {
        const match = displayDate.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        if (!match) return null;
        const [, day, month, year] = match;
        const d = parseInt(day, 10);
        const m = parseInt(month, 10);
        const y = parseInt(year, 10);
        if (m < 1 || m > 12) return null;
        const daysInMonth = new Date(y, m, 0).getDate();
        if (d < 1 || d > daysInMonth) return null;
        return `${year}-${month}-${day}`;
    };

    // Handles typing in the dd/MM/yyyy expiry date field, auto-inserting slashes as the user types
    const handleExpiryDateInput = (rawValue) => {
        const digits = rawValue.replace(/\D/g, '').slice(0, 8);
        let formatted = digits;
        if (digits.length > 4) {
            formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
        } else if (digits.length > 2) {
            formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}`;
        }
        setExpiryDateDisplay(formatted);

        if (formErrors.expiryDate) {
            setFormErrors(prev => ({ ...prev, expiryDate: '' }));
        }

        if (digits.length === 8) {
            const iso = parseDisplayDateToISO(formatted);
            if (iso) {
                setFormData(prev => ({ ...prev, expiryDate: iso }));
            } else {
                setFormErrors(prev => ({ ...prev, expiryDate: 'Please enter a valid date (dd/MM/yyyy)' }));
            }
        }
    };

    const showNotification = (message, type = 'success') => {
        setNotification({ message, type });
        setTimeout(() => setNotification(null), 3000);
    };

    const handleFormChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
        if (formErrors[field]) {
            setFormErrors(prev => ({ ...prev, [field]: '' }));
        }
        
        if (field === 'productId') {
            const product = products.find(p => p._id === value);
            setSelectedProduct(product || null);
            if (product) {
                setProductSearch(product.name);
                // Focus on barcode field when product is selected
                setTimeout(() => barcodeInputRef.current?.focus(), 100);
            } else {
                setProductSearch("");
            }
            setIsModalDropdownOpen(false);
            setModalHighlightedIndex(-1);
        }
    };

    const validateForm = () => {
        const errors = {};
        if (!formData.productId) errors.productId = 'Product is required';
        if (!formData.barcode) errors.barcode = 'Barcode is required';
        if (!formData.expiryDate) {
            errors.expiryDate = 'Expiry date is required';
        } else if (expiryDateDisplay !== formatToDisplayDate(formData.expiryDate)) {
            errors.expiryDate = 'Please enter a valid date (dd/MM/yyyy)';
        }
        if (!formData.mrp || parseFloat(formData.mrp) <= 0) errors.mrp = 'MRP must be greater than 0';
        if (formData.retailRate && parseFloat(formData.retailRate) < 0) errors.retailRate = 'Retail rate must be >= 0';
        if (formData.wholesaleRate && parseFloat(formData.wholesaleRate) < 0) errors.wholesaleRate = 'Wholesale rate must be >= 0';
        
        setFormErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const openAddModal = (productIdOverride) => {
        const targetProductId = productIdOverride || filterProduct;
        if (!targetProductId) {
            showNotification('❌ Please select a product from the list before adding a barcode!', 'error');
            return;
        }

        const today = new Date().toISOString().split('T')[0];
        setFormData({
            productId: targetProductId,
            barcode: "",
            expiryDate: today,
            mrp: "",
            retailRate: "",
            wholesaleRate: "",
            isActive: true
        });
        setFormErrors({});
        setEditingBarcode(null);
        
        const product = products.find(p => p._id === targetProductId);
        setSelectedProduct(product || null);
        setProductSearch(product ? product.name : "");
        
        setIsModalDropdownOpen(false);
        setModalHighlightedIndex(-1);
        setShowModal(true);
        
        // Focus on barcode input after modal opens (product is locked)
        setTimeout(() => barcodeInputRef.current?.focus(), 100);
    };

    const editBarcode = (barcode) => {
        setEditingBarcode(barcode);
        setFormData({
            productId: barcode.productId?._id || barcode.productId,
            barcode: barcode.barcode,
            expiryDate: new Date(barcode.expiryDate).toISOString().split('T')[0],
            mrp: barcode.mrp,
            retailRate: barcode.retailRate || '',
            wholesaleRate: barcode.wholesaleRate || '',
            isActive: barcode.isActive
        });
        setFormErrors({});
        if (barcode.productId) {
            setSelectedProduct(barcode.productId);
            setProductSearch(barcode.productId.name);
        }
        setIsModalDropdownOpen(false);
        setModalHighlightedIndex(-1);
        setShowModal(true);
        
        // Focus on barcode input after modal opens (product is locked)
        setTimeout(() => barcodeInputRef.current?.focus(), 100);
    };

    const saveBarcode = async () => {
        // Check if product is selected
        if (!formData.productId) {
            setFormErrors(prev => ({
                ...prev,
                productId: 'Please select a product first'
            }));
            showNotification('❌ Please select a product first!', 'error');
            return;
        }

        if (!validateForm()) {
            // Focus on the first field with error
            if (formErrors.barcode) {
                setTimeout(() => barcodeInputRef.current?.focus(), 100);
            } else if (formErrors.expiryDate) {
                setTimeout(() => expiryDateInputRef.current?.focus(), 100);
            } else if (formErrors.mrp) {
                setTimeout(() => mrpInputRef.current?.focus(), 100);
            }
            return;
        }
        
        setSaving(true);
        try {
            const payload = {
                ...formData,
                companyId,
                expiryDate: new Date(formData.expiryDate).toISOString(),
                mrp: parseFloat(formData.mrp),
                retailRate: parseFloat(formData.retailRate) || 0,
                wholesaleRate: parseFloat(formData.wholesaleRate) || 0,
                isActive: formData.isActive
            };

            if (editingBarcode) {
                await axios.put(`${API}/barcodes/${editingBarcode._id}`, payload);
                showNotification('✅ Barcode updated successfully!');
            } else {
                await axios.post(`${API}/barcodes`, payload);
                showNotification('✅ Barcode created successfully!');
            }

            setShowModal(false);
            resetForm();
            loadData();
        } catch (error) {
            console.error('Error saving barcode:', error);
            showNotification(error.response?.data?.message || 'Failed to save barcode', 'error');
        } finally {
            setSaving(false);
        }
    };

    const toggleStatus = async (barcode) => {
        if (togglingStatus) return;
        
        setTogglingStatus(barcode._id);
        try {
            const payload = {
                ...barcode,
                isActive: !barcode.isActive,
                companyId,
                expiryDate: new Date(barcode.expiryDate).toISOString(),
                mrp: parseFloat(barcode.mrp),
                retailRate: parseFloat(barcode.retailRate) || 0,
                wholesaleRate: parseFloat(barcode.wholesaleRate) || 0
            };
            
            await axios.put(`${API}/barcodes/${barcode._id}`, payload);
            showNotification(`✅ Barcode ${!barcode.isActive ? 'activated' : 'deactivated'} successfully!`);
            loadData();
        } catch (error) {
            console.error('Error toggling status:', error);
            showNotification('Failed to update status', 'error');
        } finally {
            setTogglingStatus(null);
        }
    };

    const resetForm = () => {
        const today = new Date().toISOString().split('T')[0];
        setFormData({
            productId: filterProduct || productIdParam || "",
            barcode: "",
            expiryDate: today,
            mrp: "",
            retailRate: "",
            wholesaleRate: "",
            isActive: true
        });
        setFormErrors({});
        setEditingBarcode(null);
        if (filterProduct || productIdParam) {
            const product = products.find(p => p._id === (filterProduct || productIdParam));
            setSelectedProduct(product || null);
            setProductSearch(product ? product.name : "");
        } else {
            setSelectedProduct(null);
            setProductSearch("");
        }
        setIsModalDropdownOpen(false);
        setModalHighlightedIndex(-1);
    };

    const formatDate = (date) => {
        return new Date(date).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    };

    const isExpired = (date) => {
        return new Date(date) < new Date();
    };

    // Within the next 30 days (and not already expired)
    const isExpiringSoon = (date) => {
        const diffDays = (new Date(date) - new Date()) / (1000 * 60 * 60 * 24);
        return diffDays >= 0 && diffDays <= 30;
    };

    // Client-side status filter applied to the currently loaded page of barcodes
    const getDisplayedBarcodes = () => {
        switch (statusFilter) {
            case 'active': return barcodes.filter(b => b.isActive);
            case 'inactive': return barcodes.filter(b => !b.isActive);
            case 'expiring': return barcodes.filter(b => isExpiringSoon(b.expiryDate));
            case 'expired': return barcodes.filter(b => isExpired(b.expiryDate));
            default: return barcodes;
        }
    };

    // Filter products based on search
    const getFilteredProducts = (searchQuery) => {
        if (!searchQuery || !searchQuery.trim()) return products;
        const query = searchQuery.toLowerCase().trim();
        return products.filter(p => 
            p.name.toLowerCase().includes(query) ||
            p.productCode?.toLowerCase().includes(query)
        );
    };

    // Get selected product name for display
    const getSelectedProductName = () => {
        if (formData.productId) {
            const product = products.find(p => p._id === formData.productId);
            return product ? product.name : "";
        }
        return "";
    };

    // Keyboard shortcut: Alt+A opens the Add Barcode modal
    useEffect(() => {
        const handleGlobalShortcut = (e) => {
            if (e.altKey && (e.key === 'a' || e.key === 'A') && !showModal) {
                e.preventDefault();
                openAddModal();
            }
        };
        document.addEventListener('keydown', handleGlobalShortcut);
        return () => document.removeEventListener('keydown', handleGlobalShortcut);
    }, [showModal, filterProduct, productIdParam, products]);

    // While the modal is open: lock background scroll and allow Escape to close it
    useEffect(() => {
        if (!showModal) return;
        document.body.style.overflow = 'hidden';
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                setShowModal(false);
                resetForm();
                setIsModalDropdownOpen(false);
                setModalHighlightedIndex(-1);
            }
        };
        document.addEventListener('keydown', handleEsc);
        return () => {
            document.body.style.overflow = '';
            document.removeEventListener('keydown', handleEsc);
        };
    }, [showModal]);

    if (!companyId) {
        return (
            <div className="min-h-screen flex items-center justify-center p-6">
                <div className="bg-white w-full max-w-md p-10 rounded-2xl shadow-xl text-center">
                    <div className="text-7xl mb-5">🏢</div>
                    <h2 className="text-2xl font-bold text-gray-800 mb-3">No Company Associated</h2>
                    <p className="text-gray-600 mb-6">Please login again to access barcodes.</p>
                    <button onClick={() => window.location.href = '/login'}
                        className="bg-blue-600 text-white px-8 py-3 rounded-xl font-semibold hover:bg-blue-700 transition-all">
                        Go to Login
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-4 md:p-6">
            <div className="max-w-full mx-auto">
                {/* Notification */}
                {notification && (
                    <div className={`fixed top-4 right-4 z-50 px-6 py-3 rounded-xl shadow-lg text-white text-sm font-medium transition-all ${
                        notification.type === 'error' ? 'bg-red-500' : 'bg-green-500'
                    }`}>
                        {notification.message}
                    </div>
                )}

                {/* Header */}
                <div className="mb-6">
                    <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
                        🏷️ Barcode Manager
                    </h1>
                    <p className="text-gray-500 mt-1 text-sm">
                        Manage product barcodes with expiry dates and pricing information.
                        {selectedProduct && (
                            <span className="block text-purple-600 font-medium mt-1">
                                📦 Currently viewing: {selectedProduct.name} ({selectedProduct.productCode})
                            </span>
                        )}
                    </p>
                </div>

                {/* Toolbar */}
                <div className="bg-white rounded-2xl shadow-md px-5 py-4 mb-5 flex flex-col gap-3">
                    <div className="flex flex-wrap gap-3 items-center">
                        {/* Search Barcode */}
                        <div className="relative w-64 flex-shrink-0">
                            <input
                                type="text"
                                placeholder="🔍 Search barcode..."
                                value={searchInput}
                                onChange={e => setSearchInput(e.target.value)}
                                className="w-full border border-gray-300 rounded-lg pl-4 pr-8 py-2 text-sm focus:ring-2 focus:ring-blue-400 outline-none text-gray-900"
                            />
                            {searchInput && (
                                <button
                                    type="button"
                                    onClick={() => setSearchInput("")}
                                    title="Clear search"
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                >
                                    ✕
                                </button>
                            )}
                        </div>
                        
                        {/* Searchable Product Dropdown */}
                        <div className="relative flex-1 min-w-[200px]" ref={mainDropdownRef}>
                            <div className="relative">
                                <input
                                    type="text"
                                    placeholder="🔍 Search products... (press '/')"
                                    value={productSearch}
                                    onChange={(e) => {
                                        setProductSearch(e.target.value);
                                        setIsMainDropdownOpen(true);
                                        setMainHighlightedIndex(-1);
                                        if (!e.target.value) {
                                            setFilterProduct("");
                                            setSelectedProduct(null);
                                            setFormData(prev => ({
                                                ...prev,
                                                productId: ""
                                            }));
                                            setPagination(prev => (prev.page === 1 ? prev : { ...prev, page: 1 }));
                                        }
                                    }}
                                    onFocus={() => setIsMainDropdownOpen(true)}
                                    className="w-full border border-gray-300 rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-blue-400 outline-none text-gray-900 bg-white pr-10"
                                />
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsMainDropdownOpen(!isMainDropdownOpen);
                                        if (!isMainDropdownOpen) {
                                            setMainHighlightedIndex(-1);
                                        }
                                    }}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                >
                                    {isMainDropdownOpen ? '▲' : '▼'}
                                </button>
                            </div>
          
                            
                            {isMainDropdownOpen && (
                                <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-72 overflow-y-auto">
                                    <div className="py-1" ref={mainListRef}>
                                        <div
                                            className="px-4 py-2 hover:bg-gray-50 cursor-pointer text-sm text-gray-600 border-b border-gray-100"
                                            onClick={() => {
                                                setFilterProduct("");
                                                setSelectedProduct(null);
                                                setProductSearch("");
                                                setFormData(prev => ({
                                                    ...prev,
                                                    productId: ""
                                                }));
                                                setIsMainDropdownOpen(false);
                                                setMainHighlightedIndex(-1);
                                                setPagination(prev => (prev.page === 1 ? prev : { ...prev, page: 1 }));
                                            }}
                                        >
                                            📋 All Products
                                        </div>
                                        {getFilteredProducts(productSearch).length === 0 ? (
                                            <div className="px-4 py-3 text-sm text-gray-500 text-center">
                                                No products found
                                            </div>
                                        ) : (
                                            getFilteredProducts(productSearch).map((p, index) => (
                                                <div
                                                    key={p._id}
                                                    className={`dropdown-item flex items-center justify-between gap-2 px-4 py-2 hover:bg-blue-50 cursor-pointer text-sm transition-colors ${
                                                        filterProduct === p._id ? 'bg-blue-50 text-blue-700' : 'text-gray-700'
                                                    } ${
                                                        mainHighlightedIndex === index ? 'bg-blue-100 text-blue-800' : ''
                                                    }`}
                                                    onClick={() => {
                                                        setFilterProduct(p._id);
                                                        setSelectedProduct(p);
                                                        setProductSearch(p.name);
                                                        setFormData(prev => ({
                                                            ...prev,
                                                            productId: p._id
                                                        }));
                                                        setIsMainDropdownOpen(false);
                                                        setMainHighlightedIndex(-1);
                                                        setPagination(prev => (prev.page === 1 ? prev : { ...prev, page: 1 }));
                                                    }}
                                                    onMouseEnter={() => setMainHighlightedIndex(index)}
                                                    onMouseLeave={() => setMainHighlightedIndex(-1)}
                                                >
                                                    <div>
                                                        <div className="font-medium">{p.name}</div>
                                                        <div className="text-xs text-gray-500">Code: {p.productCode}</div>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        title={`Quick add a barcode for ${p.name}`}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setFilterProduct(p._id);
                                                            setSelectedProduct(p);
                                                            setProductSearch(p.name);
                                                            setFormData(prev => ({ ...prev, productId: p._id }));
                                                            setIsMainDropdownOpen(false);
                                                            setMainHighlightedIndex(-1);
                                                            setPagination(prev => (prev.page === 1 ? prev : { ...prev, page: 1 }));
                                                            openAddModal(p._id);
                                                        }}
                                                        className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-full text-blue-600 hover:bg-blue-100 hover:text-blue-800 transition"
                                                    >
                                                        ➕
                                                    </button>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Action Buttons */}
                        <div className="flex flex-wrap gap-2 flex-shrink-0">
                            <button
                                onClick={() => openAddModal()}
                                disabled={!filterProduct}
                                title={!filterProduct ? "Select a product first" : "Add Barcode (Alt+A)"}
                                className={`text-sm px-4 py-2 rounded-lg transition font-semibold shadow flex items-center gap-1.5 whitespace-nowrap ${
                                    !filterProduct
                                        ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                        : 'bg-blue-600 text-white hover:bg-blue-700'
                                }`}
                            >
                                ➕ Add Barcode
                                <span className={`text-[10px] px-1.5 py-0.5 rounded border ${
                                    !filterProduct ? 'border-gray-400 text-gray-400' : 'border-white/40 text-white/80'
                                }`}>
                                    Alt+A
                                </span>
                            </button>
                            <button
                                onClick={loadData}
                                disabled={loading}
                                className="text-sm px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition font-medium disabled:opacity-50 whitespace-nowrap"
                            >
                                🔄 Refresh
                            </button>
                            {filterProduct && (
                                <button
                                    onClick={() => {
                                        setFilterProduct("");
                                        setSelectedProduct(null);
                                        setProductSearch("");
                                        setFormData(prev => ({
                                            ...prev,
                                            productId: ""
                                        }));
                                        setIsMainDropdownOpen(false);
                                        setMainHighlightedIndex(-1);
                                        setPagination(prev => (prev.page === 1 ? prev : { ...prev, page: 1 }));
                                    }}
                                    className="text-sm px-3 py-2 rounded-lg bg-gray-200 text-gray-600 hover:bg-gray-300 transition font-medium whitespace-nowrap"
                                >
                                    ✕ Clear Filter
                                </button>
                            )}
                            <div ref={helpRef} className="relative">
                                <button
                                    type="button"
                                    onClick={() => setShowHelp(prev => !prev)}
                                    title="Shortcuts & legend"
                                    className="text-sm w-9 h-9 flex items-center justify-center rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 transition font-medium"
                                >
                                    ❓
                                </button>
                                {showHelp && (
                                    <div className="absolute right-0 top-full mt-2 w-72 bg-white border border-gray-200 rounded-xl shadow-xl p-4 text-left z-50">
                                        <p className="text-sm font-semibold text-gray-800 mb-2">⌨️ Shortcuts</p>
                                        <ul className="text-xs text-gray-600 space-y-1 mb-3">
                                            <li><strong>Alt+A</strong> — Add barcode (needs a product selected)</li>
                                            <li><strong>/</strong> — Focus product search</li>
                                            <li><strong>Enter</strong> — Move to next field / save on last field</li>
                                            <li><strong>Esc</strong> — Close the add/edit dialog</li>
                                        </ul>
                                        <p className="text-sm font-semibold text-gray-800 mb-2">🎨 Row colors</p>
                                        <ul className="text-xs text-gray-600 space-y-1">
                                            <li><span className="inline-block w-3 h-3 rounded-sm bg-red-100 border border-red-300 mr-1.5 align-middle"></span>Expired</li>
                                            <li><span className="inline-block w-3 h-3 rounded-sm bg-amber-100 border border-amber-300 mr-1.5 align-middle"></span>Expiring within 30 days</li>
                                            <li><span className="inline-block w-3 h-3 rounded-sm bg-white border border-gray-300 mr-1.5 align-middle"></span>Good standing</li>
                                        </ul>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {!filterProduct && (
                        <p className="text-xs text-amber-600 -mt-1">
                            ℹ️ Select a product from the list above to enable adding a barcode.
                        </p>
                    )}

                    {/* Quick status filter chips */}
                    {barcodes.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                            {[
                                { key: 'all', label: '📋 All', count: barcodes.length },
                                { key: 'active', label: '🟢 Active', count: barcodes.filter(b => b.isActive).length },
                                { key: 'inactive', label: '⚪ Inactive', count: barcodes.filter(b => !b.isActive).length },
                                { key: 'expiring', label: '🟠 Expiring Soon', count: barcodes.filter(b => isExpiringSoon(b.expiryDate)).length },
                                { key: 'expired', label: '🔴 Expired', count: barcodes.filter(b => isExpired(b.expiryDate)).length },
                            ].map(chip => (
                                <button
                                    key={chip.key}
                                    type="button"
                                    onClick={() => setStatusFilter(chip.key)}
                                    className={`text-xs px-3 py-1.5 rounded-full border transition font-medium ${
                                        statusFilter === chip.key
                                            ? 'bg-blue-600 border-blue-600 text-white'
                                            : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
                                    }`}
                                >
                                    {chip.label} ({chip.count})
                                </button>
                            ))}
                            <span className="text-[11px] text-gray-400">on this page</span>
                        </div>
                    )}

                    <div className="flex justify-between items-center text-xs text-gray-500">
                        <span>Total: {pagination.total} barcodes</span>
                        <div className="flex items-center gap-2">
                            <select
                                value={pagination.limit}
                                onChange={e => setPagination(prev => ({ ...prev, limit: parseInt(e.target.value), page: 1 }))}
                                className="border border-gray-300 rounded-lg px-2 py-1 text-xs text-gray-700 bg-white focus:ring-2 focus:ring-blue-400 outline-none"
                            >
                                <option value={10}>10</option>
                                <option value={20}>20</option>
                                <option value={50}>50</option>
                                <option value={100}>100</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* Barcode Table */}
                <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
                    {loading ? (
                        <div className="text-center py-16">
                            <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-blue-200 border-t-blue-600"></div>
                            <p className="text-gray-500 mt-4 text-sm">Loading barcodes...</p>
                        </div>
                    ) : barcodes.length === 0 ? (
                        <div className="text-center py-16 text-gray-400">
                            <div className="text-5xl mb-3">📭</div>
                            <p>No barcodes found.</p>
                            <button
                                onClick={() => openAddModal()}
                                disabled={!filterProduct}
                                className={`mt-4 text-sm px-4 py-2 rounded-lg transition font-semibold ${
                                    !filterProduct
                                        ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                        : 'bg-blue-600 text-white hover:bg-blue-700'
                                }`}
                            >
                                {!filterProduct ? 'Select a product to add a barcode' : 'Add your first barcode'}
                            </button>
                        </div>
                    ) : getDisplayedBarcodes().length === 0 ? (
                        <div className="text-center py-16 text-gray-400">
                            <div className="text-5xl mb-3">🔍</div>
                            <p>No barcodes match this filter.</p>
                            <button
                                onClick={() => setStatusFilter('all')}
                                className="mt-4 text-sm px-4 py-2 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 transition font-semibold"
                            >
                                Show all barcodes on this page
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm border-collapse">
                                    <thead>
                                        <tr className="bg-gray-800 text-white text-xs uppercase tracking-wider sticky top-0">
                                            <th className="px-3 py-3 text-left">Barcode</th>
                                            <th className="px-3 py-3 text-left">Product</th>
                                            <th className="px-3 py-3 text-center">Expiry Date</th>
                                            <th className="px-3 py-3 text-right">MRP</th>
                                            <th className="px-3 py-3 text-right">Retail</th>
                                            <th className="px-3 py-3 text-right">Wholesale</th>
                                            <th className="px-3 py-3 text-center">Status</th>
                                            <th className="px-3 py-3 text-center">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {getDisplayedBarcodes().map((barcode) => {
                                            const expired = isExpired(barcode.expiryDate);
                                            const expiringSoon = !expired && isExpiringSoon(barcode.expiryDate);
                                            return (
                                                <tr key={barcode._id} className={`border-b border-gray-100 transition-colors ${
                                                    expired ? 'bg-red-50 hover:bg-red-100' : expiringSoon ? 'bg-amber-50 hover:bg-amber-100' : 'hover:bg-gray-50'
                                                }`}>
                                                    <td className="px-3 py-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                navigator.clipboard?.writeText(barcode.barcode);
                                                                showNotification('📋 Barcode copied to clipboard!');
                                                            }}
                                                            title="Click to copy"
                                                            className="font-mono text-xs font-semibold text-gray-900 hover:text-blue-600 hover:underline cursor-pointer text-left"
                                                        >
                                                            {barcode.barcode}
                                                        </button>
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <div className="font-medium text-gray-900">
                                                            {barcode.productId?.name || 'Unknown'}
                                                        </div>
                                                        <div className="text-xs text-gray-500">
                                                            {barcode.productId?.productCode || ''}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-2 text-center">
                                                        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                                                            expired ? 'bg-red-100 text-red-700' : expiringSoon ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'
                                                        }`}>
                                                            {formatDate(barcode.expiryDate)}
                                                            {expired && ' ⚠️'}
                                                            {expiringSoon && ' ⏳'}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-medium text-gray-900">
                                                        ₹{barcode.mrp.toFixed(2)}
                                                    </td>
                                                    <td className="px-3 py-2 text-right text-gray-700">
                                                        ₹{(barcode.retailRate || 0).toFixed(2)}
                                                    </td>
                                                    <td className="px-3 py-2 text-right text-gray-700">
                                                        ₹{(barcode.wholesaleRate || 0).toFixed(2)}
                                                    </td>
                                                    <td className="px-3 py-2 text-center">
                                                        <label className="relative inline-flex items-center cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                className="sr-only peer"
                                                                checked={barcode.isActive}
                                                                onChange={() => toggleStatus(barcode)}
                                                                disabled={togglingStatus === barcode._id}
                                                            />
                                                            <div className={`w-11 h-6 bg-gray-200 rounded-full peer peer-checked:bg-green-600 transition-all duration-300 
                                                                ${togglingStatus === barcode._id ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                                                                <div className={`w-5 h-5 bg-white rounded-full shadow-md transform transition-all duration-300 
                                                                    ${barcode.isActive ? 'translate-x-5' : 'translate-x-0'} 
                                                                    ${togglingStatus === barcode._id ? 'opacity-50' : ''}`}>
                                                                </div>
                                                            </div>
                                                            <span className={`ml-2 text-xs font-medium ${
                                                                barcode.isActive ? 'text-green-600' : 'text-gray-500'
                                                            }`}>
                                                                {togglingStatus === barcode._id ? '...' : (barcode.isActive ? 'Active' : 'Inactive')}
                                                            </span>
                                                        </label>
                                                    </td>
                                                   <td className="px-3 py-2 text-center">
    <button
        onClick={() => editBarcode(barcode)}
        className="text-blue-600 hover:text-blue-800 p-1 transition"
        title="Edit"
    >
        ✏️ Edit
    </button>
    <button
        onClick={() => setPrintItem(barcode)}
        className="text-purple-600 hover:text-purple-800 p-1 ml-2 transition"
        title="Print labels"
    >
        🖨️ Print
    </button>
</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Pagination */}
                            {pagination.pages > 1 && (
                                <div className="flex justify-between items-center px-4 py-3 bg-white border-t border-gray-200">
                                    <div className="text-sm text-gray-600">
                                        Page {pagination.page} of {pagination.pages}
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                                            disabled={pagination.page === 1}
                                            className="px-3 py-1.5 text-sm font-medium rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-all
                                                bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-300"
                                        >
                                            ◀ Prev
                                        </button>
                                        <button
                                            onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                                            disabled={pagination.page === pagination.pages}
                                            className="px-3 py-1.5 text-sm font-medium rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-all
                                                bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-300"
                                        >
                                            Next ▶
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>


{/* 4. Just above Add/Edit Modal */}
{printItem && (
    <BarcodePrintModal
        item={printItem}
        onClose={() => setPrintItem(null)}
        onError={(msg) => showNotification(msg, 'error')}
    />
)}

                {/* Add/Edit Modal */}
                {showModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
                            <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-indigo-700 px-6 py-4">
                                <h3 className="text-lg font-bold text-white">
                                    {editingBarcode ? '✏️ Edit Barcode' : '➕ Add New Barcode'}
                                </h3>
                                <p className="text-white/80 text-xs mt-0.5">
                                    {editingBarcode ? 'Update barcode details' : 'Create a new product barcode'}
                                </p>
                            </div>
                            <div className="p-6 space-y-4">
                                {/* Product Selection - Locked */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Product <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        ref={productInputRef}
                                        type="text"
                                        value={getSelectedProductName()}
                                        readOnly
                                        disabled
                                        placeholder="No product selected"
                                        className={`w-full border rounded-xl px-4 py-2.5 text-sm outline-none text-gray-900 bg-gray-100 cursor-not-allowed opacity-75 ${
                                            formErrors.productId ? 'border-red-400 bg-red-50' : 'border-gray-300'
                                        }`}
                                    />
                                    {formErrors.productId && (
                                        <p className="text-red-500 text-xs mt-1">{formErrors.productId}</p>
                                    )}
                                    <p className="text-xs text-gray-500 mt-1">
                                        ⚠️ Product cannot be changed here. To add a barcode for a different product, close this dialog and select it from the product list first.
                                    </p>
                                    {selectedProduct && (
                                        <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-lg flex items-center gap-2">
                                            <span className="text-blue-600">✅</span>
                                            <span className="text-sm text-gray-700">
                                                Selected: <strong>{selectedProduct.name}</strong> ({selectedProduct.productCode})
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {/* Barcode */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Barcode <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        ref={barcodeInputRef}
                                        type="text"
                                        value={formData.barcode}
                                        onChange={e => handleFormChange('barcode', e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                expiryDateInputRef.current?.focus();
                                            }
                                        }}
                                        placeholder="Enter barcode number"
                                        className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-400 outline-none text-gray-900 ${
                                            formErrors.barcode ? 'border-red-400 bg-red-50' : 'border-gray-300'
                                        }`}
                                    />
                                    {formErrors.barcode && (
                                        <p className="text-red-500 text-xs mt-1">{formErrors.barcode}</p>
                                    )}
                                    <p className="text-xs text-gray-400 mt-1">
                                        ℹ️ Duplicate barcodes are allowed. Please ensure you're using the correct barcode for each product.
                                    </p>
                                </div>

                                {/* Expiry Date */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Expiry Date (dd/MM/yyyy) <span className="text-red-500">*</span>
                                    </label>
                                    <div className="relative">
                                        <input
                                            ref={expiryDateInputRef}
                                            type="text"
                                            inputMode="numeric"
                                            value={expiryDateDisplay}
                                            onChange={e => handleExpiryDateInput(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    mrpInputRef.current?.focus();
                                                }
                                            }}
                                            placeholder="dd/MM/yyyy"
                                            maxLength={10}
                                            className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-400 outline-none text-gray-900 pr-10 ${
                                                formErrors.expiryDate ? 'border-red-400 bg-red-50' : 'border-gray-300'
                                            }`}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (expiryNativeInputRef.current?.showPicker) {
                                                    expiryNativeInputRef.current.showPicker();
                                                } else {
                                                    expiryNativeInputRef.current?.click();
                                                }
                                            }}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                            title="Pick a date"
                                        >
                                            📅
                                        </button>
                                        <input
                                            ref={expiryNativeInputRef}
                                            type="date"
                                            value={formData.expiryDate}
                                            onChange={e => {
                                                setFormData(prev => ({ ...prev, expiryDate: e.target.value }));
                                                if (formErrors.expiryDate) {
                                                    setFormErrors(prev => ({ ...prev, expiryDate: '' }));
                                                }
                                            }}
                                            tabIndex={-1}
                                            aria-hidden="true"
                                            className="absolute opacity-0 w-0 h-0 pointer-events-none"
                                        />
                                    </div>
                                    {formErrors.expiryDate && (
                                        <p className="text-red-500 text-xs mt-1">{formErrors.expiryDate}</p>
                                    )}
                                </div>

                                {/* Pricing Fields */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        MRP (₹) <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        ref={mrpInputRef}
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={formData.mrp}
                                        onChange={e => handleFormChange('mrp', e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                retailRateInputRef.current?.focus();
                                            }
                                        }}
                                        placeholder="Enter MRP"
                                        className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-400 outline-none text-gray-900 ${
                                            formErrors.mrp ? 'border-red-400 bg-red-50' : 'border-gray-300'
                                        }`}
                                    />
                                    {formErrors.mrp && (
                                        <p className="text-red-500 text-xs mt-1">{formErrors.mrp}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Retail Rate (₹)
                                    </label>
                                    <input
                                        ref={retailRateInputRef}
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={formData.retailRate}
                                        onChange={e => handleFormChange('retailRate', e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                wholesaleRateInputRef.current?.focus();
                                            }
                                        }}
                                        placeholder="Enter retail rate"
                                        className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-400 outline-none text-gray-900 ${
                                            formErrors.retailRate ? 'border-red-400 bg-red-50' : 'border-gray-300'
                                        }`}
                                    />
                                    {formErrors.retailRate && (
                                        <p className="text-red-500 text-xs mt-1">{formErrors.retailRate}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Wholesale Rate (₹)
                                    </label>
                                    <input
                                        ref={wholesaleRateInputRef}
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={formData.wholesaleRate}
                                        onChange={e => handleFormChange('wholesaleRate', e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                saveBarcode();
                                            }
                                        }}
                                        placeholder="Enter wholesale rate"
                                        className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-400 outline-none text-gray-900 ${
                                            formErrors.wholesaleRate ? 'border-red-400 bg-red-50' : 'border-gray-300'
                                        }`}
                                    />
                                    {formErrors.wholesaleRate && (
                                        <p className="text-red-500 text-xs mt-1">{formErrors.wholesaleRate}</p>
                                    )}
                                </div>
                            </div>
                            <div className="px-6 pb-5 flex gap-3 justify-end border-t border-gray-100 pt-4">
                                <button
                                    ref={cancelButtonRef}
                                    onClick={() => {
                                        setShowModal(false);
                                        resetForm();
                                        setIsModalDropdownOpen(false);
                                        setModalHighlightedIndex(-1);
                                    }}
                                    className="px-5 py-2 rounded-xl border border-gray-300 text-gray-600 hover:bg-gray-50 transition text-sm font-medium"
                                >
                                    Cancel
                                </button>
                                <button
                                    ref={saveButtonRef}
                                    onClick={saveBarcode}
                                    disabled={saving}
                                    className={`px-5 py-2 rounded-xl text-white transition text-sm font-semibold shadow ${
                                        saving ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
                                    }`}
                                >
                                    {saving ? 'Saving...' : editingBarcode ? 'Update Barcode' : 'Add Barcode'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default BarcodeManager;