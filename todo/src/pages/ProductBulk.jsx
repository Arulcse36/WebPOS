import { useState, useEffect, useRef, useCallback, useMemo, memo } from "react";
import axios from "axios";
import * as XLSX from "xlsx";

const API = `${import.meta.env.VITE_API_URL}`;

// Memoized cell components to prevent unnecessary re-renders
const CellInput = memo(({ value, onChange, type = "text", error, dirty, className = "", placeholder, onKeyDown, inputRef }) => (
    <div>
        <input
            ref={inputRef}
            type={type}
            value={value ?? ""}
            onChange={e => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            className={`border rounded-lg px-2 py-1 text-sm focus:ring-2 focus:ring-blue-400 outline-none transition text-gray-900 bg-white ${className}
                ${error ? "border-red-400 bg-red-50" : dirty ? "border-amber-400 bg-amber-50" : "border-gray-200"}`}
        />
        {error && <p className="text-red-500 text-[10px] mt-0.5 whitespace-nowrap">{error}</p>}
    </div>
));

const CellSelect = memo(({ value, onChange, options, error, dirty, className = "", selectRef, onKeyDown }) => (
    <div>
        <select
            ref={selectRef}
            value={value ?? ""}
            onChange={e => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            className={`border rounded-lg px-2 py-1 text-sm focus:ring-2 focus:ring-blue-400 outline-none transition bg-white text-gray-900 ${className}
                ${error ? "border-red-400 bg-red-50" : dirty ? "border-amber-400 bg-amber-50" : "border-gray-200"}`}
        >
            <option value="">— Select —</option>
            {options.map(o => <option key={o._id} value={o._id}>{o.name}</option>)}
        </select>
        {error && <p className="text-red-500 text-[10px] mt-0.5 whitespace-nowrap">{error}</p>}
    </div>
));

// Memoized product row component
const ProductRow = memo(({ 
    product, 
    idx, 
    isSelected, 
    dirty, 
    rowErrors, 
    getValue, 
    handleCellChange, 
    toggleSelect, 
    discardRow, 
    saveSingleRow,
    categories, 
    brands, 
    uoms, 
    saving,
    editedRows,
    savingRowId
}) => {
    const inactive = getValue(product, "isActive") === false || getValue(product, "isActive") === "false";
    const isRowSaving = savingRowId === product._id;
    
    return (
        <tr className={`border-b border-gray-100 transition-colors
            ${dirty ? "bg-amber-50" : idx % 2 === 0 ? "bg-white" : "bg-gray-50/60"}
            ${isSelected ? "ring-2 ring-inset ring-indigo-400" : ""}
            ${inactive && !dirty ? "opacity-60" : ""}
        `}>
            <td className="px-3 py-2 text-center">
                <input 
                    type="checkbox" 
                    checked={isSelected} 
                    onChange={() => toggleSelect(product._id)}
                    className="w-4 h-4 rounded text-indigo-500 cursor-pointer" 
                />
            </td>
            <td className="px-2 py-1.5">
                <CellInput
                    value={getValue(product, "productCode")}
                    onChange={v => handleCellChange(product._id, "productCode", v)}
                    error={rowErrors.productCode}
                    dirty={dirty && "productCode" in (editedRows[product._id] || {})}
                    className="font-mono w-28"
                />
            </td>
            <td className="px-2 py-1.5">
                <CellInput
                    value={getValue(product, "name")}
                    onChange={v => handleCellChange(product._id, "name", v)}
                    error={rowErrors.name}
                    dirty={dirty && "name" in (editedRows[product._id] || {})}
                    className="w-56"
                />
            </td>
            <td className="px-2 py-1.5">
                <CellInput
                    value={getValue(product, "tamilName")}
                    onChange={v => handleCellChange(product._id, "tamilName", v)}
                    error={rowErrors.tamilName}
                    dirty={dirty && "tamilName" in (editedRows[product._id] || {})}
                    className="w-56"
                />
            </td>
            <td className="px-2 py-1.5">
                <CellInput
                    value={getValue(product, "purchaseRate")}
                    onChange={v => handleCellChange(product._id, "purchaseRate", v)}
                    type="number"
                    error={rowErrors.purchaseRate}
                    dirty={dirty && "purchaseRate" in (editedRows[product._id] || {})}
                    className="w-24 text-right"
                />
            </td>
            <td className="px-2 py-1.5">
                <CellInput
                    value={getValue(product, "mrp")}
                    onChange={v => handleCellChange(product._id, "mrp", v)}
                    type="number"
                    error={rowErrors.mrp}
                    dirty={dirty && "mrp" in (editedRows[product._id] || {})}
                    className="w-24 text-right"
                />
            </td>
            <td className="px-2 py-1.5">
                <CellInput
                    value={getValue(product, "retailRate")}
                    onChange={v => handleCellChange(product._id, "retailRate", v)}
                    type="number"
                    error={rowErrors.retailRate}
                    dirty={dirty && "retailRate" in (editedRows[product._id] || {})}
                    className="w-24 text-right"
                />
            </td>
            <td className="px-2 py-1.5">
                <CellInput
                    value={getValue(product, "wholesaleRate")}
                    onChange={v => handleCellChange(product._id, "wholesaleRate", v)}
                    type="number"
                    error={rowErrors.wholesaleRate}
                    dirty={dirty && "wholesaleRate" in (editedRows[product._id] || {})}
                    className="w-24 text-right"
                />
            </td>
            <td className="px-2 py-1.5">
                <CellSelect
                    value={getValue(product, "category")}
                    onChange={v => handleCellChange(product._id, "category", v)}
                    options={categories}
                    error={rowErrors.category}
                    dirty={dirty && "category" in (editedRows[product._id] || {})}
                    className="w-36"
                />
            </td>
            <td className="px-2 py-1.5">
                <CellSelect
                    value={getValue(product, "brand")}
                    onChange={v => handleCellChange(product._id, "brand", v)}
                    options={brands}
                    error={rowErrors.brand}
                    dirty={dirty && "brand" in (editedRows[product._id] || {})}
                    className="w-36"
                />
            </td>
            <td className="px-2 py-1.5">
                <CellSelect
                    value={getValue(product, "uom")}
                    onChange={v => handleCellChange(product._id, "uom", v)}
                    options={uoms}
                    error={rowErrors.uom}
                    dirty={dirty && "uom" in (editedRows[product._id] || {})}
                    className="w-32"
                />
            </td>
            <td className="px-2 py-1.5 text-center">
                <select
                    value={String(getValue(product, "isActive"))}
                    onChange={e => handleCellChange(product._id, "isActive", e.target.value === "true")}
                    className={`border rounded-lg px-1 py-1 text-xs font-semibold focus:ring-2 focus:ring-blue-400 outline-none transition w-20
                        ${"isActive" in (editedRows[product._id] || {}) ? "border-amber-400 bg-amber-50" : "border-gray-200 bg-white"}
                        ${inactive ? "text-red-600" : "text-green-700"}`}>
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                </select>
            </td>
            <td className="px-2 py-1.5 text-center">
                <div className="flex items-center justify-center gap-1">
                    {dirty ? (
                        <>
                            <button
                                onClick={() => saveSingleRow(product)}
                                disabled={isRowSaving}
                                className="bg-blue-500 text-white px-2 py-1 rounded-lg text-xs hover:bg-blue-600 transition font-semibold whitespace-nowrap disabled:opacity-50"
                            >
                                {isRowSaving ? "..." : "💾 Save"}
                            </button>
                            <button
                                onClick={() => discardRow(product._id)}
                                disabled={isRowSaving}
                                className="bg-gray-200 text-gray-700 px-2 py-1 rounded-lg text-xs hover:bg-gray-300 transition font-semibold disabled:opacity-50"
                            >
                                ✖
                            </button>
                        </>
                    ) : (
                        <span className="text-gray-300 text-xs select-none">—</span>
                    )}
                </div>
            </td>
        </tr>
    );
});

const ProductBulk = () => {
    const companyId = localStorage.getItem("companyId");

    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [brands, setBrands] = useState([]);
    const [uoms, setUoms] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [savingRowId, setSavingRowId] = useState(null);
    const [savingNewRowId, setSavingNewRowId] = useState(null);
    const [editedRows, setEditedRows] = useState({});
    const [errors, setErrors] = useState({});
    const [search, setSearch] = useState("");
    const [filterCategory, setFilterCategory] = useState("");
    const [filterBrand, setFilterBrand] = useState("");
    const [filterUom, setFilterUom] = useState("");
    const [filterStatus, setFilterStatus] = useState("");
    const [saveResult, setSaveResult] = useState(null);
    const [selectAll, setSelectAll] = useState(false);
    const [selectedIds, setSelectedIds] = useState(new Set());
    const [newRows, setNewRows] = useState([]);
    const [newRowErrors, setNewRowErrors] = useState({});
    const [bulkField, setBulkField] = useState("");
    const [bulkValue, setBulkValue] = useState("");
    const [exporting, setExporting] = useState(false);
    
    // Import states
    const [importing, setImporting] = useState(false);
    const [importModalOpen, setImportModalOpen] = useState(false);
    const [importData, setImportData] = useState([]);
    const [importFile, setImportFile] = useState(null);
    const [importProgress, setImportProgress] = useState({ current: 0, total: 0 });
    const [importResults, setImportResults] = useState(null);
    const [importMapping, setImportMapping] = useState({
        productCode: "productCode",
        name: "name",
        tamilName: "tamilName",
        purchaseRate: "purchaseRate",
        mrp: "mrp",
        retailRate: "retailRate",
        wholesaleRate: "wholesaleRate",
        category: "category",
        brand: "brand",
        uom: "uom",
        isActive: "isActive"
    });
    const [importPreview, setImportPreview] = useState([]);
    const [nameValidationWarnings, setNameValidationWarnings] = useState([]);
    
    // Pagination states
    const [currentPage, setCurrentPage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(20);
    
    // Quick-add modal state
    const [quickAdd, setQuickAdd] = useState(null);
    const [quickAddName, setQuickAddName] = useState("");
    const [quickAddSaving, setQuickAddSaving] = useState(false);
    const [quickAddError, setQuickAddError] = useState("");

    // Refs
    const newRowCodeRefs = useRef({});
    const newRowFieldRefs = useRef({});
    const newRowSelectRefs = useRef({});
    const debounceTimerRef = useRef(null);
    const fileInputRef = useRef(null);

    // Memoized filtered products for performance
    const filteredProducts = useMemo(() => {
        return products.filter(p => {
            const matchesStatus = filterStatus === "active"
                ? p.isActive !== false
                : filterStatus === "inactive"
                    ? p.isActive === false
                    : true;
            const matchesSearch =
                !search ||
                p.name?.toLowerCase().includes(search.toLowerCase()) ||
                p.productCode?.toLowerCase().includes(search.toLowerCase()) ||
                p.tamilName?.toLowerCase().includes(search.toLowerCase());
            const matchesCategory = !filterCategory || p.category?._id === filterCategory;
            const matchesBrand = !filterBrand || p.brand?._id === filterBrand;
            const matchesUom = !filterUom || p.uom?._id === filterUom;
            return matchesStatus && matchesSearch && matchesCategory && matchesBrand && matchesUom;
        });
    }, [products, filterStatus, search, filterCategory, filterBrand, filterUom]);

    // Get UOMs that are actually used in products
    const availableUoms = useMemo(() => {
        const usedUomIds = new Set();
        products.forEach(p => {
            if (p.uom?._id) {
                usedUomIds.add(p.uom._id);
            }
        });
        return uoms.filter(uom => usedUomIds.has(uom._id));
    }, [products, uoms]);

    // Pagination calculations
    const totalPages = Math.ceil(filteredProducts.length / rowsPerPage) || 1;
    const startIndex = (currentPage - 1) * rowsPerPage;
    const endIndex = startIndex + rowsPerPage;
    const currentProducts = filteredProducts.slice(startIndex, endIndex);

    // Reset to first page when filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [search, filterCategory, filterBrand, filterUom, filterStatus]);

    const activeFilterCount = useMemo(() => {
        return [filterCategory, filterBrand, filterUom, filterStatus, search].filter(Boolean).length;
    }, [filterCategory, filterBrand, filterUom, filterStatus, search]);

    const dirtyCount = useMemo(() => {
        return Object.keys(editedRows).filter(id => Object.keys(editedRows[id]).length > 0).length;
    }, [editedRows]);

    useEffect(() => {
        if (companyId) loadData();
    }, [companyId]);

    const loadData = async () => {
        setLoading(true);
        try {
            const [p, c, b, u] = await Promise.all([
                axios.get(`${API}/products?companyId=${companyId}`),
                axios.get(`${API}/categories?companyId=${companyId}`),
                axios.get(`${API}/brands?companyId=${companyId}`),
                axios.get(`${API}/uoms?companyId=${companyId}`)
            ]);
            setProducts(p.data);
            setCategories(c.data.filter(x => x.isActive));
            setBrands(b.data.filter(x => x.isActive));
            setUoms(u.data.filter(x => x.isActive));
        } catch (err) {
            alert("Failed to load data. Please check your connection.");
        } finally {
            setLoading(false);
        }
    };

    // Debounced cell change handler
    const handleCellChange = useCallback((productId, field, value) => {
        if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
        }
        
        setEditedRows(prev => ({
            ...prev,
            [productId]: { ...(prev[productId] || {}), [field]: value }
        }));
        
        if (errors[productId]?.[field]) {
            setErrors(prev => ({
                ...prev,
                [productId]: { ...(prev[productId] || {}), [field]: "" }
            }));
        }
    }, [errors]);

    const getValue = useCallback((product, field) => {
        if (editedRows[product._id] && field in editedRows[product._id]) {
            return editedRows[product._id][field];
        }
        if (field === "category") return product.category?._id || "";
        if (field === "brand") return product.brand?._id || "";
        if (field === "uom") return product.uom?._id || "";
        return product[field] ?? "";
    }, [editedRows]);

    const validateRow = useCallback((product) => {
        const errs = {};
        const row = editedRows[product._id] || {};
        const get = (f) => (f in row ? row[f] : getValue(product, f));

        if (!get("productCode")?.toString().trim()) errs.productCode = "Required";
        if (!get("name")?.toString().trim()) errs.name = "Required";
        if (!get("tamilName")?.toString().trim()) errs.tamilName = "Required";
        if (!get("purchaseRate") || parseFloat(get("purchaseRate")) <= 0) errs.purchaseRate = "Must be > 0";
        if (!get("mrp") || parseFloat(get("mrp")) <= 0) errs.mrp = "Must be > 0";
        if (!get("retailRate") || parseFloat(get("retailRate")) <= 0) errs.retailRate = "Must be > 0";
        if (!get("wholesaleRate") || parseFloat(get("wholesaleRate")) <= 0) errs.wholesaleRate = "Must be > 0";
        if (!get("category")) errs.category = "Required";
        if (!get("brand")) errs.brand = "Required";
        if (!get("uom")) errs.uom = "Required";
        return errs;
    }, [editedRows, getValue]);

    const saveSingleRow = useCallback(async (product) => {
        const errs = validateRow(product);
        if (Object.keys(errs).length > 0) {
            setErrors(prev => ({ ...prev, [product._id]: errs }));
            return;
        }
        
        setSavingRowId(product._id);
        const merged = {
            productCode: getValue(product, "productCode"),
            name: getValue(product, "name"),
            tamilName: getValue(product, "tamilName"),
            purchaseRate: getValue(product, "purchaseRate"),
            mrp: getValue(product, "mrp"),
            retailRate: getValue(product, "retailRate"),
            wholesaleRate: getValue(product, "wholesaleRate"),
            category: getValue(product, "category"),
            brand: getValue(product, "brand"),
            uom: getValue(product, "uom"),
            isActive: getValue(product, "isActive"),
            companyId,
        };
        
        try {
            const res = await axios.put(`${API}/products/${product._id}?companyId=${companyId}`, merged);
            setProducts(prev => prev.map(p => p._id === product._id ? res.data : p));
            setEditedRows(prev => {
                const updated = { ...prev };
                delete updated[product._id];
                return updated;
            });
            setErrors(prev => {
                const updated = { ...prev };
                delete updated[product._id];
                return updated;
            });
            
            const notification = document.createElement('div');
            notification.textContent = `✅ ${product.name} saved successfully`;
            notification.className = 'fixed bottom-4 right-4 bg-green-500 text-white px-4 py-2 rounded-lg shadow-lg z-50 text-sm';
            document.body.appendChild(notification);
            setTimeout(() => notification.remove(), 2000);
        } catch (err) {
            alert(`Failed to save ${product.name}`);
        } finally {
            setSavingRowId(null);
        }
    }, [validateRow, getValue, companyId]);

    const saveAll = useCallback(async () => {
        const idsToSave = Object.keys(editedRows).filter(id => Object.keys(editedRows[id]).length > 0);
        if (idsToSave.length === 0) return;

        let hasErrors = false;
        const newErrors = {};
        for (const id of idsToSave) {
            const product = products.find(p => p._id === id);
            if (!product) continue;
            const errs = validateRow(product);
            if (Object.keys(errs).length > 0) {
                newErrors[id] = errs;
                hasErrors = true;
            }
        }
        setErrors(newErrors);
        if (hasErrors) {
            alert("Please fix validation errors before saving.");
            return;
        }

        setSaving(true);
        const results = { success: [], failed: [] };

        const savePromises = idsToSave.map(async (id) => {
            const product = products.find(p => p._id === id);
            if (!product) return { name: product?.name, success: false };

            const merged = {
                productCode: getValue(product, "productCode"),
                name: getValue(product, "name"),
                tamilName: getValue(product, "tamilName"),
                purchaseRate: getValue(product, "purchaseRate"),
                mrp: getValue(product, "mrp"),
                retailRate: getValue(product, "retailRate"),
                wholesaleRate: getValue(product, "wholesaleRate"),
                category: getValue(product, "category"),
                brand: getValue(product, "brand"),
                uom: getValue(product, "uom"),
                isActive: getValue(product, "isActive"),
                companyId,
            };

            try {
                const res = await axios.put(`${API}/products/${id}?companyId=${companyId}`, merged);
                setProducts(prev => prev.map(p => p._id === id ? res.data : p));
                return { name: product.name, success: true, id };
            } catch (err) {
                return { name: product.name, success: false, id };
            }
        });

        const results_array = await Promise.allSettled(savePromises);
        
        const successIds = [];
        results_array.forEach(result => {
            if (result.status === 'fulfilled' && result.value) {
                if (result.value.success) {
                    results.success.push(result.value.name);
                    successIds.push(result.value.id);
                } else {
                    results.failed.push(result.value.name);
                }
            }
        });

        setEditedRows(prev => {
            const updated = { ...prev };
            successIds.forEach(id => delete updated[id]);
            return updated;
        });

        setSaveResult(results);
        setSaving(false);
        setTimeout(() => setSaveResult(null), 5000);
    }, [editedRows, products, validateRow, getValue, companyId]);

    const discardRow = useCallback((productId) => {
        setEditedRows(prev => {
            const updated = { ...prev };
            delete updated[productId];
            return updated;
        });
        setErrors(prev => {
            const updated = { ...prev };
            delete updated[productId];
            return updated;
        });
    }, []);

    const discardAll = useCallback(() => {
        if (!window.confirm("Discard all unsaved changes?")) return;
        setEditedRows({});
        setErrors({});
    }, []);

    // Bulk selection handlers
    const toggleSelectAll = useCallback(() => {
        if (selectAll) {
            setSelectedIds(new Set());
            setSelectAll(false);
        } else {
            setSelectedIds(new Set(currentProducts.map(p => p._id)));
            setSelectAll(true);
        }
    }, [selectAll, currentProducts]);

    const toggleSelect = useCallback((id) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            next.has(id) ? next.delete(id) : next.add(id);
            setSelectAll(false);
            return next;
        });
    }, []);

    const applyBulkField = useCallback(() => {
        if (!bulkField || !bulkValue || selectedIds.size === 0) return;
        const updates = {};
        selectedIds.forEach(id => {
            let val = bulkValue;
            if (bulkField === "isActive") val = bulkValue === "true";
            updates[id] = { ...(editedRows[id] || {}), [bulkField]: val };
        });
        setEditedRows(prev => ({ ...prev, ...updates }));
        setBulkField("");
        setBulkValue("");
    }, [bulkField, bulkValue, selectedIds, editedRows]);

    // Pagination handlers
    const goToPage = useCallback((page) => {
        setCurrentPage(Math.max(1, Math.min(page, totalPages)));
    }, [totalPages]);

    const handleRowsPerPageChange = useCallback((e) => {
        setRowsPerPage(parseInt(e.target.value, 10));
        setCurrentPage(1);
    }, []);

    // New row handlers
    const addNewRow = useCallback(() => {
        const tempId = `new_${Date.now()}_${Math.random().toString(36).slice(2)}`;
        const emptyRow = {
            tempId,
            productCode: "",
            name: "",
            tamilName: "",
            _tamilNamePristine: "",
            purchaseRate: "",
            mrp: "",
            retailRate: "",
            wholesaleRate: "",
            category: "",
            brand: "",
            uom: "",
            isActive: true,
        };
        setNewRows(prev => [emptyRow, ...prev]);
        setTimeout(() => {
            newRowCodeRefs.current[tempId]?.focus();
        }, 50);
    }, []);

    const handleNewRowChange = useCallback((tempId, field, value) => {
        setNewRows(prev => prev.map(r => {
            if (r.tempId !== tempId) return r;
            const updated = { ...r, [field]: value };
            // Auto-fill tamilName from name only while user hasn't manually edited tamilName
            if (field === "name") {
                if (r.tamilName === r._tamilNamePristine || r.tamilName === "") {
                    updated.tamilName = value;
                    updated._tamilNamePristine = value;
                }
            }
            if (field === "tamilName") {
                updated._tamilNamePristine = undefined;
            }
            return updated;
        }));
        if (newRowErrors[tempId]?.[field]) {
            setNewRowErrors(prev => ({ ...prev, [tempId]: { ...(prev[tempId] || {}), [field]: "" } }));
        }
    }, [newRowErrors]);

    const validateNewRow = useCallback((row) => {
        const errs = {};
        if (!row.productCode?.trim()) errs.productCode = "Required";
        if (!row.name?.trim()) errs.name = "Required";
        if (!row.tamilName?.trim()) errs.tamilName = "Required";
        if (!row.purchaseRate || parseFloat(row.purchaseRate) <= 0) errs.purchaseRate = "Must be > 0";
        if (!row.mrp || parseFloat(row.mrp) <= 0) errs.mrp = "Must be > 0";
        if (!row.retailRate || parseFloat(row.retailRate) <= 0) errs.retailRate = "Must be > 0";
        if (!row.wholesaleRate || parseFloat(row.wholesaleRate) <= 0) errs.wholesaleRate = "Must be > 0";
        if (!row.category) errs.category = "Required";
        if (!row.brand) errs.brand = "Required";
        if (!row.uom) errs.uom = "Required";
        return errs;
    }, []);

    const saveNewRow = useCallback(async (tempId) => {
        const row = newRows.find(r => r.tempId === tempId);
        if (!row) return;
        const errs = validateNewRow(row);
        if (Object.keys(errs).length > 0) {
            setNewRowErrors(prev => ({ ...prev, [tempId]: errs }));
            return;
        }
        setSavingNewRowId(tempId);
        try {
            const payload = {
                productCode: row.productCode,
                name: row.name,
                tamilName: row.tamilName,
                purchaseRate: row.purchaseRate,
                mrp: row.mrp,
                retailRate: row.retailRate,
                wholesaleRate: row.wholesaleRate,
                category: row.category,
                brand: row.brand,
                uom: row.uom,
                isActive: row.isActive,
                companyId,
            };
            const res = await axios.post(`${API}/products?companyId=${companyId}`, payload);
            setProducts(prev => [res.data, ...prev]);
            
            const nextTempId = `new_${Date.now()}_${Math.random().toString(36).slice(2)}`;
            const nextEmptyRow = {
                tempId: nextTempId,
                productCode: "",
                name: row.name,
                tamilName: row.tamilName,
                _tamilNamePristine: row.tamilName,
                purchaseRate: "",
                mrp: "",
                retailRate: "",
                wholesaleRate: "",
                category: row.category,
                brand: row.brand,
                uom: row.uom,
                isActive: true,
            };
            setNewRows(prev => {
                const remaining = prev.filter(r => r.tempId !== tempId);
                return [nextEmptyRow, ...remaining];
            });
            setNewRowErrors(prev => { const u = { ...prev }; delete u[tempId]; return u; });
            delete newRowCodeRefs.current[tempId];
            setTimeout(() => { newRowCodeRefs.current[nextTempId]?.focus(); }, 50);
        } catch (err) {
            alert(err.response?.data?.message || `Failed to save new product.`);
        } finally {
            setSavingNewRowId(null);
        }
    }, [newRows, validateNewRow, companyId]);

    const discardNewRow = useCallback((tempId) => {
        setNewRows(prev => prev.filter(r => r.tempId !== tempId));
        setNewRowErrors(prev => { const u = { ...prev }; delete u[tempId]; return u; });
        delete newRowCodeRefs.current[tempId];
    }, []);

    // Quick-add handlers
    const openQuickAdd = useCallback((type, tempId, field) => {
        setQuickAdd({ type, tempId, field });
        setQuickAddName("");
        setQuickAddError("");
    }, []);

    const closeQuickAdd = useCallback(() => {
        setQuickAdd(null);
        setQuickAddName("");
        setQuickAddError("");
    }, []);

    const saveQuickAdd = useCallback(async () => {
        if (!quickAddName.trim()) { setQuickAddError("Name is required"); return; }
        setQuickAddSaving(true);
        setQuickAddError("");
        try {
            const endpoint = quickAdd.type === "brand" ? "brands" 
                           : quickAdd.type === "uom" ? "uoms" 
                           : "categories";
            const res = await axios.post(`${API}/${endpoint}?companyId=${companyId}`, {
                companyId,
                name: quickAddName.trim(),
            });
            const newItem = res.data;
            if (quickAdd.type === "brand") {
                setBrands(prev => [newItem, ...prev]);
            } else if (quickAdd.type === "uom") {
                setUoms(prev => [newItem, ...prev]);
            } else {
                setCategories(prev => [newItem, ...prev]);
            }
            const { tempId: qTempId, field: qField } = quickAdd;
            if (qTempId) {
                handleNewRowChange(qTempId, qField, newItem._id);
            }
            closeQuickAdd();
            setTimeout(() => {
                newRowSelectRefs.current[`${qTempId}_${qField}`]?.focus();
            }, 80);
        } catch (err) {
            setQuickAddError(err.response?.data?.message || `Failed to create ${quickAdd.type}`);
        } finally {
            setQuickAddSaving(false);
        }
    }, [quickAdd, quickAddName, companyId, handleNewRowChange, closeQuickAdd]);

    const clearAllFilters = useCallback(() => {
        setSearch("");
        setFilterCategory("");
        setFilterBrand("");
        setFilterUom("");
        setFilterStatus("");
    }, []);

    // Export to Excel
    const exportToExcel = useCallback(() => {
        const rowsToExport = selectedIds.size > 0
            ? filteredProducts.filter(p => selectedIds.has(p._id))
            : filteredProducts;

        if (rowsToExport.length === 0) {
            alert("No products to export.");
            return;
        }

        setExporting(true);
        try {
            const data = rowsToExport.map(p => ({
                "Code": p.productCode || "",
                "Name": p.name || "",
                "Tamil Name": p.tamilName || "",
                "Purchase Rate": p.purchaseRate ?? "",
                "MRP": p.mrp ?? "",
                "Retail Rate": p.retailRate ?? "",
                "Wholesale Rate": p.wholesaleRate ?? "",
                "Category": p.category?.name || "",
                "Brand": p.brand?.name || "",
                "UOM": p.uom?.name || "",
                "Status": p.isActive === false ? "Inactive" : "Active",
            }));

            const worksheet = XLSX.utils.json_to_sheet(data);
            worksheet["!cols"] = [
                { wch: 12 }, { wch: 35 }, { wch: 35 }, { wch: 14 },
                { wch: 10 }, { wch: 12 }, { wch: 14 }, { wch: 18 },
                { wch: 18 }, { wch: 10 }, { wch: 10 }
            ];

            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "Products");
            const timestamp = new Date().toISOString().slice(0, 10);
            XLSX.writeFile(workbook, `products_export_${timestamp}.xlsx`);
        } catch (err) {
            alert("Failed to export products to Excel.");
        } finally {
            setExporting(false);
        }
    }, [filteredProducts, selectedIds]);

    // ============ IMPORT FUNCTIONALITY WITH NAME VALIDATION ============

    const openImportModal = useCallback(() => {
        setImportModalOpen(true);
        setImportData([]);
        setImportPreview([]);
        setImportFile(null);
        setImportResults(null);
        setImportProgress({ current: 0, total: 0 });
        setNameValidationWarnings([]);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    }, []);

    const closeImportModal = useCallback(() => {
        setImportModalOpen(false);
        setImportData([]);
        setImportPreview([]);
        setImportFile(null);
        setImportResults(null);
        setImportProgress({ current: 0, total: 0 });
        setNameValidationWarnings([]);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    }, []);

    // Check for duplicate names within the import data
    const checkDuplicateNames = useCallback((rows) => {
        const nameMap = {};
        const duplicates = [];
        
        rows.forEach((row, index) => {
            const name = row.name?.trim().toLowerCase();
            if (name) {
                if (!nameMap[name]) {
                    nameMap[name] = [];
                }
                nameMap[name].push(index);
            }
        });

        Object.keys(nameMap).forEach(name => {
            if (nameMap[name].length > 1) {
                duplicates.push({
                    name: name,
                    rows: nameMap[name].map(idx => idx + 1)
                });
            }
        });

        return duplicates;
    }, []);

    // Check for existing products with same name
    const checkExistingNames = useCallback((rows) => {
        const existing = [];
        
        rows.forEach((row, index) => {
            if (row.name) {
                const nameLower = row.name.trim().toLowerCase();
                const existingProduct = products.find(p => 
                    p.name?.toLowerCase() === nameLower && 
                    p.productCode?.toLowerCase() !== row.productCode?.toLowerCase()
                );
                if (existingProduct) {
                    existing.push({
                        row: index + 1,
                        name: row.name,
                        existingProduct: existingProduct,
                        code: row.productCode || 'New'
                    });
                }
            }
        });

        return existing;
    }, [products]);

    const mapExcelRow = useCallback((row, mapping) => {
        const getValue = (field) => {
            const column = mapping[field];
            if (column && row[column] !== undefined && row[column] !== null && row[column] !== '') {
                let val = row[column];
                if (typeof val === 'string') val = val.trim();
                return val;
            }
            return '';
        };

        const parseNumber = (value) => {
            if (typeof value === 'number') return value;
            if (typeof value === 'string') {
                const cleaned = value.replace(/[₹$,£€\s,]/g, '');
                const parsed = parseFloat(cleaned);
                return isNaN(parsed) ? 0 : parsed;
            }
            return 0;
        };

        const mapped = {
            productCode: String(getValue('productCode') || ''),
            name: String(getValue('name') || ''),
            tamilName: String(getValue('tamilName') || ''),
            purchaseRate: parseNumber(getValue('purchaseRate')),
            mrp: parseNumber(getValue('mrp')),
            retailRate: parseNumber(getValue('retailRate')),
            wholesaleRate: parseNumber(getValue('wholesaleRate')),
            categoryName: String(getValue('category') || ''),
            brandName: String(getValue('brand') || ''),
            uomName: String(getValue('uom') || ''),
            isActive: getValue('isActive') !== 'Inactive' && 
                       getValue('isActive') !== 'false' && 
                       getValue('isActive') !== '0',
        };

        const category = categories.find(c => 
            c.name?.toLowerCase().trim() === mapped.categoryName?.toLowerCase().trim()
        );
        const brand = brands.find(b => 
            b.name?.toLowerCase().trim() === mapped.brandName?.toLowerCase().trim()
        );
        const uom = uoms.find(u => 
            u.name?.toLowerCase().trim() === mapped.uomName?.toLowerCase().trim()
        );

        // Check if product already exists by code
        const existingProduct = products.find(p => 
            p.productCode?.toLowerCase() === mapped.productCode?.toLowerCase()
        );

        return {
            ...mapped,
            categoryId: category?._id || '',
            brandId: brand?._id || '',
            uomId: uom?._id || '',
            _hasCategoryMatch: !!category,
            _hasBrandMatch: !!brand,
            _hasUomMatch: !!uom,
            _existingProduct: existingProduct || null,
            _action: existingProduct ? 'update' : 'add',
            _existingProductName: existingProduct?.name || '',
        };
    }, [categories, brands, uoms, products]);

    const validateImportedRow = useCallback((row) => {
        const errors = [];
        
        if (!row.productCode || row.productCode.toString().trim() === '') {
            errors.push('Product code is required');
        }
        if (!row.name || row.name.toString().trim() === '') {
            errors.push('Product name is required');
        }
        if (!row.purchaseRate || row.purchaseRate <= 0) {
            errors.push('Purchase rate must be > 0');
        }
        if (!row.mrp || row.mrp <= 0) {
            errors.push('MRP must be > 0');
        }
        if (!row.retailRate || row.retailRate <= 0) {
            errors.push('Retail rate must be > 0');
        }
        if (!row.wholesaleRate || row.wholesaleRate <= 0) {
            errors.push('Wholesale rate must be > 0');
        }
        if (!row.categoryId) {
            errors.push(`Category "${row.categoryName || ''}" not found`);
        }
        if (!row.brandId) {
            errors.push(`Brand "${row.brandName || ''}" not found`);
        }
        if (!row.uomId) {
            errors.push(`UOM "${row.uomName || ''}" not found`);
        }
        if (row.mrp > 0 && row.purchaseRate > 0 && row.mrp < row.purchaseRate) {
            errors.push('MRP cannot be less than Purchase Rate');
        }
        
        return errors;
    }, []);

    const handleFileUpload = useCallback((e) => {
        const file = e.target.files[0];
        if (!file) return;

        setImportFile(file);
        setImportResults(null);
        setImportProgress({ current: 0, total: 0 });
        setNameValidationWarnings([]);

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const data = new Uint8Array(event.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
                const jsonData = XLSX.utils.sheet_to_json(firstSheet);

                if (jsonData.length === 0) {
                    alert("The file appears to be empty. Please check and try again.");
                    return;
                }

                const headers = Object.keys(jsonData[0]);
                const autoMapping = { ...importMapping };
                
                const headerMap = {
                    'productCode': ['code', 'productcode', 'product code', 'sku', 'item code'],
                    'name': ['name', 'product name', 'productname', 'item name', 'description'],
                    'tamilName': ['tamil', 'tamilname', 'tamil name', 'tamil_name'],
                    'purchaseRate': ['purchase', 'purchaserate', 'purchase rate', 'cost', 'buying price'],
                    'mrp': ['mrp', 'mrpprice', 'max retail price'],
                    'retailRate': ['retail', 'retailrate', 'retail rate', 'selling price', 'sale price'],
                    'wholesaleRate': ['wholesale', 'wholesalerate', 'wholesale rate', 'bulk price'],
                    'category': ['category', 'cat', 'product category'],
                    'brand': ['brand', 'product brand', 'manufacturer'],
                    'uom': ['uom', 'unit', 'measurement', 'unit of measure'],
                    'isActive': ['status', 'active', 'isactive', 'is active']
                };

                Object.keys(headerMap).forEach(field => {
                    const possibleNames = headerMap[field];
                    for (const header of headers) {
                        const headerLower = header.toLowerCase().trim();
                        if (possibleNames.some(name => headerLower.includes(name) || name.includes(headerLower))) {
                            autoMapping[field] = header;
                            break;
                        }
                    }
                });

                setImportMapping(autoMapping);
                setImportData(jsonData);
                
                const preview = jsonData.map((row, idx) => {
                    const mappedRow = mapExcelRow(row, autoMapping);
                    const validationErrors = validateImportedRow(mappedRow);
                    return { 
                        ...mappedRow, 
                        _index: idx, 
                        _valid: validationErrors.length === 0,
                        _errors: validationErrors,
                        _rowNumber: idx + 1
                    };
                });
                setImportPreview(preview);
                setImportProgress({ current: 0, total: jsonData.length });

                // Check for name validation warnings
                const duplicateNames = checkDuplicateNames(preview);
                const existingNames = checkExistingNames(preview);
                
                const warnings = [];
                if (duplicateNames.length > 0) {
                    warnings.push({
                        type: 'duplicate',
                        message: `⚠️ ${duplicateNames.length} product name(s) appear multiple times in the import file`,
                        details: duplicateNames
                    });
                }
                if (existingNames.length > 0) {
                    warnings.push({
                        type: 'existing',
                        message: `⚠️ ${existingNames.length} product name(s) already exist in the system with different codes`,
                        details: existingNames
                    });
                }
                
                setNameValidationWarnings(warnings);

            } catch (error) {
                console.error("Error reading file:", error);
                alert("Error reading file. Please ensure it's a valid Excel or CSV file.");
            }
        };
        reader.readAsArrayBuffer(file);
    }, [importMapping, mapExcelRow, validateImportedRow, checkDuplicateNames, checkExistingNames]);

    const processImport = useCallback(async () => {
        if (!importData || importData.length === 0) {
            alert("No data to import. Please upload a file first.");
            return;
        }

        // Check for name validation warnings before proceeding
        const duplicateNames = checkDuplicateNames(importPreview);
        const existingNames = checkExistingNames(importPreview);
        
        if (duplicateNames.length > 0 || existingNames.length > 0) {
            let warningMessage = "⚠️ Name Validation Warnings:\n\n";
            
            if (duplicateNames.length > 0) {
                warningMessage += "🔁 Duplicate Names in Import File:\n";
                duplicateNames.forEach(d => {
                    warningMessage += `   • "${d.name}" appears in rows: ${d.rows.join(', ')}\n`;
                });
                warningMessage += "\n";
            }
            
            if (existingNames.length > 0) {
                warningMessage += "📌 Products with Same Name in System:\n";
                existingNames.forEach(e => {
                    warningMessage += `   • Row ${e.row}: "${e.name}" (Code: ${e.code}) already exists as "${e.existingProduct.name}" (Code: ${e.existingProduct.productCode})\n`;
                });
                warningMessage += "\n";
            }
            
            warningMessage += "Do you still want to continue with the import?";
            
            if (!window.confirm(warningMessage)) {
                return;
            }
        }

        setImporting(true);
        setImportProgress({ current: 0, total: importData.length });

        let successCount = 0;
        let errorCount = 0;
        const errors = [];
        let addedCount = 0;
        let updatedCount = 0;

        const batchSize = 5;
        const batches = [];
        for (let i = 0; i < importData.length; i += batchSize) {
            batches.push(importData.slice(i, i + batchSize));
        }

        for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
            const batch = batches[batchIndex];
            const batchPromises = batch.map(async (row, index) => {
                const rowNumber = batchIndex * batchSize + index + 1;
                try {
                    const mappedRow = mapExcelRow(row, importMapping);
                    const validationErrors = validateImportedRow(mappedRow);

                    if (validationErrors.length > 0) {
                        errorCount++;
                        errors.push(`Row ${rowNumber}: ${validationErrors.join('; ')}`);
                        return;
                    }

                    const existing = mappedRow._existingProduct;

                    const payload = {
                        productCode: mappedRow.productCode,
                        name: mappedRow.name,
                        tamilName: mappedRow.tamilName || mappedRow.name,
                        purchaseRate: mappedRow.purchaseRate,
                        mrp: mappedRow.mrp,
                        retailRate: mappedRow.retailRate,
                        wholesaleRate: mappedRow.wholesaleRate,
                        category: mappedRow.categoryId,
                        brand: mappedRow.brandId,
                        uom: mappedRow.uomId,
                        isActive: mappedRow.isActive !== false,
                        companyId,
                    };

                    if (existing) {
                        // Update existing
                        const response = await axios.put(`${API}/products/${existing._id}?companyId=${companyId}`, payload);
                        setProducts(prev => prev.map(p => p._id === existing._id ? response.data : p));
                        updatedCount++;
                    } else {
                        // Create new
                        const response = await axios.post(`${API}/products?companyId=${companyId}`, payload);
                        setProducts(prev => [response.data, ...prev]);
                        addedCount++;
                    }
                    
                    successCount++;
                } catch (error) {
                    errorCount++;
                    errors.push(`Row ${rowNumber}: ${error.response?.data?.message || error.message}`);
                }
            });

            await Promise.allSettled(batchPromises);
            setImportProgress({ 
                current: Math.min((batchIndex + 1) * batchSize, importData.length), 
                total: importData.length 
            });
        }

        setImportResults({ 
            success: successCount, 
            errors, 
            total: importData.length,
            added: addedCount,
            updated: updatedCount
        });
        setImporting(false);

        if (errorCount === 0) {
            alert(`✅ Import completed successfully!\n\n📦 Added: ${addedCount}\n🔄 Updated: ${updatedCount}\n📊 Total: ${successCount} products processed.`);
            setTimeout(() => closeImportModal(), 2000);
        } else {
            alert(`⚠️ Import completed with errors!\n\n✅ Success: ${successCount}\n❌ Failed: ${errorCount}\n📦 Added: ${addedCount}\n🔄 Updated: ${updatedCount}\n\nErrors:\n${errors.slice(0, 5).join('\n')}${errors.length > 5 ? `\n... and ${errors.length - 5} more` : ''}`);
        }
    }, [importData, importMapping, products, companyId, closeImportModal, mapExcelRow, validateImportedRow, importPreview, checkDuplicateNames, checkExistingNames]);

    const downloadTemplate = useCallback(() => {
        const template = [
            {
                "Code": "PRD001",
                "Name": "Sample Product",
                "Tamil Name": "மாதிரி பொருள்",
                "Purchase Rate": "100",
                "MRP": "150",
                "Retail Rate": "120",
                "Wholesale Rate": "110",
                "Category": "Electronics",
                "Brand": "Samsung",
                "UOM": "Pcs",
                "Status": "Active"
            },
            {
                "Code": "PRD002",
                "Name": "Another Product",
                "Tamil Name": "இன்னொரு பொருள்",
                "Purchase Rate": "200",
                "MRP": "300",
                "Retail Rate": "250",
                "Wholesale Rate": "230",
                "Category": "Electronics",
                "Brand": "Samsung",
                "UOM": "Pcs",
                "Status": "Active"
            }
        ];

        const worksheet = XLSX.utils.json_to_sheet(template);
        worksheet["!cols"] = [
            { wch: 12 }, { wch: 25 }, { wch: 25 }, { wch: 15 },
            { wch: 12 }, { wch: 15 }, { wch: 15 }, { wch: 20 },
            { wch: 20 }, { wch: 12 }, { wch: 12 }
        ];

        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Products");

        // Add instruction sheet
        const instructionData = [
            { "Instructions": "📋 HOW TO IMPORT PRODUCTS" },
            { "Instructions": "" },
            { "Instructions": "1️⃣ Fill in the data in the 'Products' sheet" },
            { "Instructions": "2️⃣ Do not modify the column headers" },
            { "Instructions": "3️⃣ All rates should be numbers (without currency symbols)" },
            { "Instructions": "4️⃣ Status: Active or Inactive" },
            { "Instructions": "5️⃣ Category, Brand, UOM names must match existing records" },
            { "Instructions": "6️⃣ Save as .xlsx or .xls file" },
            { "Instructions": "7️⃣ Import the file using the upload button" },
            { "Instructions": "" },
            { "Instructions": "📊 RATE VALIDATION RULES:" },
            { "Instructions": "• Purchase Rate, MRP, Retail Rate, Wholesale Rate must be > 0" },
            { "Instructions": "• MRP cannot be less than Purchase Rate" },
            { "Instructions": "" },
            { "Instructions": "🔍 NAME VALIDATION:" },
            { "Instructions": "• Duplicate names in the import file will be detected" },
            { "Instructions": "• Products with same name as existing products will be flagged" },
            { "Instructions": "• You will be prompted to confirm before importing" },
            { "Instructions": "" },
            { "Instructions": "🔄 IMPORT BEHAVIOR:" },
            { "Instructions": "• If product code exists → Product will be UPDATED" },
            { "Instructions": "• If product code is new → Product will be ADDED" }
        ];
        const instructionWS = XLSX.utils.json_to_sheet(instructionData);
        XLSX.utils.book_append_sheet(workbook, instructionWS, "Instructions");

        XLSX.writeFile(workbook, `product_import_template.xlsx`);
    }, []);

    const bulkFieldOptions = [
        { value: "category", label: "Category" },
        { value: "brand", label: "Brand" },
        { value: "uom", label: "UOM" },
        { value: "isActive", label: "Status" },
    ];

    const getBulkValueOptions = useCallback(() => {
        if (bulkField === "category") return categories.map(c => ({ value: c._id, label: c.name }));
        if (bulkField === "brand") return brands.map(b => ({ value: b._id, label: b.name }));
        if (bulkField === "uom") return uoms.map(u => ({ value: u._id, label: u.name }));
        if (bulkField === "isActive") return [{ value: "true", label: "Active" }, { value: "false", label: "Inactive" }];
        return [];
    }, [bulkField, categories, brands, uoms]);

    if (!companyId) {
        return (
            <div className="min-h-screen flex items-center justify-center p-6">
                <div className="bg-white w-full max-w-md p-10 rounded-2xl shadow-xl text-center">
                    <div className="text-7xl mb-5">🏢</div>
                    <h2 className="text-2xl font-bold text-gray-800 mb-3">No Company Associated</h2>
                    <p className="text-gray-600 mb-6">Please login again to access products.</p>
                    <button onClick={() => window.location.href = '/login'}
                        className="bg-blue-600 text-white px-8 py-3 rounded-xl font-semibold hover:bg-blue-700 transition-all">
                        Go to Login
                    </button>
                </div>
            </div>
        );
    }

    const hasAnyRows = filteredProducts.length > 0 || newRows.length > 0;

    return (
        <div className="min-h-screen w-full bg-gradient-to-br from-gray-50 to-gray-100 p-4 md:p-6">
            <div className="max-w-full mx-auto">
                {/* Header */}
                <div className="mb-6">
                    <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
                        📦 Bulk Product Editor
                    </h1>
                    <p className="text-gray-500 mt-1 text-sm">
                        Edit multiple product fields inline — changes are highlighted until you save.
                    </p>
                </div>

                {/* Toolbar */}
                <div className="bg-white rounded-2xl shadow-md px-5 py-4 mb-5 flex flex-col gap-3">
                    <div className="flex flex-wrap gap-3 items-center">
                        <input
                            type="text"
                            placeholder="🔍 Search by name, code, Tamil name..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="border border-gray-300 rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-blue-400 outline-none w-64 text-gray-900"
                        />
                        <select
                            value={filterCategory}
                            onChange={e => setFilterCategory(e.target.value)}
                            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-400 outline-none text-gray-900 bg-white"
                        >
                            <option value="">All Categories</option>
                            {categories.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
                        </select>
                        <select
                            value={filterBrand}
                            onChange={e => setFilterBrand(e.target.value)}
                            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-400 outline-none text-gray-900 bg-white"
                        >
                            <option value="">All Brands</option>
                            {brands.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}
                        </select>
                        <select
                            value={filterUom}
                            onChange={e => setFilterUom(e.target.value)}
                            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-400 outline-none text-gray-900 bg-white"
                        >
                            <option value="">All UOMs</option>
                            {availableUoms.map(u => <option key={u._id} value={u._id}>{u.name}</option>)}
                        </select>
                        <select
                            value={filterStatus}
                            onChange={e => setFilterStatus(e.target.value)}
                            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-400 outline-none text-gray-900 bg-white"
                        >
                            <option value="">All Status</option>
                            <option value="active">Active Only</option>
                            <option value="inactive">Inactive Only</option>
                        </select>
                        {activeFilterCount > 0 && (
                            <button
                                onClick={clearAllFilters}
                                className="flex items-center gap-1.5 text-xs font-semibold bg-blue-50 text-blue-600 border border-blue-200 px-3 py-2 rounded-lg hover:bg-blue-100 transition"
                            >
                                ✕ Clear filters
                                <span className="bg-blue-600 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px]">
                                    {activeFilterCount}
                                </span>
                            </button>
                        )}
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                        {dirtyCount > 0 && (
                            <span className="text-xs font-semibold bg-amber-100 text-amber-700 px-3 py-1 rounded-full border border-amber-300">
                                {dirtyCount} unsaved {dirtyCount === 1 ? "change" : "changes"}
                            </span>
                        )}
                        <button onClick={addNewRow}
                            className="text-sm px-4 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700 transition font-semibold shadow">
                            ➕ Add New Product
                        </button>
                        <button onClick={loadData} disabled={loading}
                            className="text-sm px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition font-medium disabled:opacity-50">
                            🔄 Refresh
                        </button>
                        
                        {/* Import Button */}
                        <button onClick={openImportModal} disabled={importing}
                            className="text-sm px-4 py-2 rounded-lg bg-purple-600 text-white hover:bg-purple-700 transition font-semibold shadow disabled:opacity-50">
                            📥 Import Products
                        </button>
                        
                        <button onClick={exportToExcel} disabled={exporting}
                            className="text-sm px-4 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition font-semibold shadow disabled:opacity-50">
                            {exporting ? "Exporting..." : `📊 Export to Excel${selectedIds.size > 0 ? ` (${selectedIds.size} selected)` : ""}`}
                        </button>
                        {dirtyCount > 0 && (
                            <>
                                <button onClick={discardAll} disabled={saving}
                                    className="text-sm px-4 py-2 rounded-lg border border-red-300 text-red-600 hover:bg-red-50 transition font-medium">
                                    ✖ Discard All
                                </button>
                                <button onClick={saveAll} disabled={saving}
                                    className="text-sm px-5 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition font-semibold shadow disabled:opacity-60">
                                    {saving ? "Saving..." : `💾 Save ${dirtyCount} ${dirtyCount === 1 ? "Change" : "Changes"}`}
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {/* Save Result Banner */}
                {saveResult && (
                    <div className={`mb-4 px-5 py-3 rounded-xl text-sm font-medium flex gap-4 flex-wrap ${saveResult.failed.length === 0 ? 'bg-green-50 border border-green-200 text-green-700' : 'bg-amber-50 border border-amber-200 text-amber-700'}`}>
                        {saveResult.success.length > 0 && <span>✅ Saved: {saveResult.success.join(", ")}</span>}
                        {saveResult.failed.length > 0 && <span>❌ Failed: {saveResult.failed.join(", ")}</span>}
                    </div>
                )}

                {/* Bulk Apply Bar */}
                {selectedIds.size > 0 && (
                    <div className="bg-indigo-50 border border-indigo-200 rounded-2xl px-5 py-3 mb-5 flex flex-wrap gap-3 items-center">
                        <span className="text-sm font-semibold text-indigo-700">
                            {selectedIds.size} row{selectedIds.size > 1 ? "s" : ""} selected
                        </span>
                        <select value={bulkField} onChange={e => { setBulkField(e.target.value); setBulkValue(""); }}
                            className="border border-indigo-300 rounded-lg px-3 py-1.5 text-sm text-gray-900 bg-white focus:ring-2 focus:ring-indigo-400 outline-none">
                            <option value="">Choose field...</option>
                            {bulkFieldOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                        {bulkField && (
                            <select value={bulkValue} onChange={e => setBulkValue(e.target.value)}
                                className="border border-indigo-300 rounded-lg px-3 py-1.5 text-sm text-gray-900 bg-white focus:ring-2 focus:ring-indigo-400 outline-none">
                                <option value="">Choose value...</option>
                                {getBulkValueOptions().map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                        )}
                        <button onClick={applyBulkField} disabled={!bulkField || !bulkValue}
                            className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 transition disabled:opacity-40">
                            Apply
                        </button>
                        <button onClick={() => { setSelectedIds(new Set()); setSelectAll(false); }}
                            className="px-3 py-1.5 border border-gray-300 text-gray-600 rounded-lg text-sm hover:bg-gray-50 transition">
                            Clear
                        </button>
                    </div>
                )}

                {/* Stats and Pagination Controls */}
                <div className="flex justify-between items-center mb-3 px-1">
                    <div className="text-xs text-gray-500">
                        {filteredProducts.length > 0 ? (
                            <>Showing <span className="font-semibold text-gray-700">{startIndex + 1}</span> to <span className="font-semibold text-gray-700">{Math.min(endIndex, filteredProducts.length)}</span> of <span className="font-semibold text-gray-700">{filteredProducts.length}</span> products</>
                        ) : (
                            <span>No products{newRows.length > 0 ? ` • ${newRows.length} new row${newRows.length > 1 ? "s" : ""} pending` : ""}</span>
                        )}
                    </div>
                    <div className="flex items-center gap-3">
                        <select
                            value={rowsPerPage}
                            onChange={handleRowsPerPageChange}
                            className="border border-gray-300 rounded-lg px-2 py-1 text-xs text-gray-700 bg-white focus:ring-2 focus:ring-blue-400 outline-none"
                        >
                            <option value={10}>10 per page</option>
                            <option value={20}>20 per page</option>
                            <option value={50}>50 per page</option>
                            <option value={100}>100 per page</option>
                        </select>
                    </div>
                </div>

                {/* Table */}
                <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
                    {loading ? (
                        <div className="text-center py-16">
                            <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-blue-200 border-t-blue-600"></div>
                            <p className="text-gray-500 mt-4 text-sm">Loading products...</p>
                        </div>
                    ) : !hasAnyRows ? (
                        <div className="text-center py-16 text-gray-400">
                            <div className="text-5xl mb-3">📭</div>
                            <p className="text-gray-500 mb-4">No products yet. Get started by adding your first product.</p>
                            <button onClick={addNewRow}
                                className="text-sm px-5 py-2.5 rounded-lg bg-green-600 text-white hover:bg-green-700 transition font-semibold shadow">
                                ➕ Add Your First Product
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="overflow-x-auto scrollbar-thin">
                                <table className="w-full text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-gray-800 text-white text-xs uppercase tracking-wider sticky top-0">
                                            <th className="px-3 py-3 text-center w-10">
                                                <input type="checkbox" checked={selectAll} onChange={toggleSelectAll}
                                                    className="w-4 h-4 rounded text-blue-500 cursor-pointer" />
                                            </th>
                                            <th className="px-3 py-3 text-left whitespace-nowrap">Code</th>
                                            <th className="px-3 py-3 text-left whitespace-nowrap min-w-[200px]">Product Name</th>
                                            <th className="px-3 py-3 text-left whitespace-nowrap min-w-[200px]">Tamil Name</th>
                                            <th className="px-3 py-3 text-right whitespace-nowrap">Purchase (₹)</th>
                                            <th className="px-3 py-3 text-right whitespace-nowrap">MRP (₹)</th>
                                            <th className="px-3 py-3 text-right whitespace-nowrap">Retail (₹)</th>
                                            <th className="px-3 py-3 text-right whitespace-nowrap">Wholesale (₹)</th>
                                            <th className="px-3 py-3 text-left whitespace-nowrap">Category</th>
                                            <th className="px-3 py-3 text-left whitespace-nowrap">Brand</th>
                                            <th className="px-3 py-3 text-left whitespace-nowrap">UOM</th>
                                            <th className="px-3 py-3 text-center whitespace-nowrap w-24">Status</th>
                                            <th className="px-3 py-3 text-center whitespace-nowrap">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {/* New rows */}
                                        {newRows.map((row) => {
                                            const rowErrs = newRowErrors[row.tempId] || {};
                                            const fRefs = [];
                                            newRowFieldRefs.current[row.tempId] = fRefs;
                                            const fieldRef = (idx) => el => {
                                                fRefs[idx] = el;
                                                if (idx === 0) newRowCodeRefs.current[row.tempId] = el;
                                                if (idx === 7) newRowSelectRefs.current[`${row.tempId}_category`] = el;
                                                if (idx === 8) newRowSelectRefs.current[`${row.tempId}_brand`] = el;
                                                if (idx === 9) newRowSelectRefs.current[`${row.tempId}_uom`] = el;
                                            };
                                            const handleKeyDown = (e, fieldIndex) => {
                                                if (e.key !== "Enter") return;
                                                e.preventDefault();
                                                const refs = newRowFieldRefs.current[row.tempId] || [];
                                                const nextRef = refs[fieldIndex + 1];
                                                if (nextRef) {
                                                    nextRef.focus();
                                                } else {
                                                    saveNewRow(row.tempId);
                                                }
                                            };
                                            const isSavingThisRow = savingNewRowId === row.tempId;
                                            return (
                                                <tr key={row.tempId} className="border-b border-green-200 bg-green-50">
                                                    <td className="px-3 py-2 text-center">
                                                        <span className="text-green-400 text-xs font-bold">NEW</span>
                                                    </td>
                                                    <td className="px-2 py-1.5">
                                                        <div>
                                                            <input
                                                                ref={fieldRef(0)}
                                                                value={row.productCode}
                                                                onChange={e => handleNewRowChange(row.tempId, "productCode", e.target.value)}
                                                                onKeyDown={e => handleKeyDown(e, 0)}
                                                                className={`border rounded-lg px-2 py-1 text-sm focus:ring-2 focus:ring-green-400 outline-none transition text-gray-900 bg-white font-mono w-28 ${rowErrs.productCode ? "border-red-400 bg-red-50" : "border-green-300"}`}
                                                                placeholder="Code"
                                                            />
                                                            {rowErrs.productCode && <p className="text-red-500 text-[10px] mt-0.5">{rowErrs.productCode}</p>}
                                                        </div>
                                                     </td>
                                                    <td className="px-2 py-1.5">
                                                        <CellInput value={row.name}
                                                            onChange={v => handleNewRowChange(row.tempId, "name", v)}
                                                            onKeyDown={e => handleKeyDown(e, 1)}
                                                            inputRef={fieldRef(1)}
                                                            error={rowErrs.name} dirty={false} className="w-56 border-green-300 bg-white"
                                                            placeholder="Product name" />
                                                     </td>
                                                    <td className="px-2 py-1.5">
                                                        <CellInput value={row.tamilName}
                                                            onChange={v => handleNewRowChange(row.tempId, "tamilName", v)}
                                                            onKeyDown={e => handleKeyDown(e, 2)}
                                                            inputRef={fieldRef(2)}
                                                            error={rowErrs.tamilName} dirty={false} className="w-56 border-green-300 bg-white"
                                                            placeholder="Tamil name" />
                                                     </td>
                                                    <td className="px-2 py-1.5">
                                                        <CellInput value={row.purchaseRate} type="number"
                                                            onChange={v => handleNewRowChange(row.tempId, "purchaseRate", v)}
                                                            onKeyDown={e => handleKeyDown(e, 3)}
                                                            inputRef={fieldRef(3)}
                                                            error={rowErrs.purchaseRate} dirty={false} className="w-24 text-right border-green-300 bg-white" />
                                                     </td>
                                                    <td className="px-2 py-1.5">
                                                        <CellInput value={row.mrp} type="number"
                                                            onChange={v => handleNewRowChange(row.tempId, "mrp", v)}
                                                            onKeyDown={e => handleKeyDown(e, 4)}
                                                            inputRef={fieldRef(4)}
                                                            error={rowErrs.mrp} dirty={false} className="w-24 text-right border-green-300 bg-white" />
                                                     </td>
                                                    <td className="px-2 py-1.5">
                                                        <CellInput value={row.retailRate} type="number"
                                                            onChange={v => handleNewRowChange(row.tempId, "retailRate", v)}
                                                            onKeyDown={e => handleKeyDown(e, 5)}
                                                            inputRef={fieldRef(5)}
                                                            error={rowErrs.retailRate} dirty={false} className="w-24 text-right border-green-300 bg-white" />
                                                     </td>
                                                    <td className="px-2 py-1.5">
                                                        <CellInput value={row.wholesaleRate} type="number"
                                                            onChange={v => handleNewRowChange(row.tempId, "wholesaleRate", v)}
                                                            onKeyDown={e => handleKeyDown(e, 6)}
                                                            inputRef={fieldRef(6)}
                                                            error={rowErrs.wholesaleRate} dirty={false} className="w-24 text-right border-green-300 bg-white" />
                                                     </td>
                                                    <td className="px-2 py-1.5">
                                                        <div className="flex items-start gap-1">
                                                            <CellSelect value={row.category}
                                                                onChange={v => handleNewRowChange(row.tempId, "category", v)}
                                                                onKeyDown={e => handleKeyDown(e, 7)}
                                                                options={categories} error={rowErrs.category} dirty={false} className="w-36 border-green-300"
                                                                selectRef={fieldRef(7)} />
                                                            <button tabIndex={-1}
                                                                onClick={() => openQuickAdd("category", row.tempId, "category")}
                                                                title="Add new category"
                                                                className="mt-0.5 bg-blue-100 text-blue-700 hover:bg-blue-200 border border-blue-300 rounded-lg px-1.5 py-1 text-xs font-bold transition shrink-0"
                                                            >＋</button>
                                                        </div>
                                                     </td>
                                                    <td className="px-2 py-1.5">
                                                        <div className="flex items-start gap-1">
                                                            <CellSelect value={row.brand}
                                                                onChange={v => handleNewRowChange(row.tempId, "brand", v)}
                                                                onKeyDown={e => handleKeyDown(e, 8)}
                                                                options={brands} error={rowErrs.brand} dirty={false} className="w-36 border-green-300"
                                                                selectRef={fieldRef(8)} />
                                                            <button tabIndex={-1}
                                                                onClick={() => openQuickAdd("brand", row.tempId, "brand")}
                                                                title="Add new brand"
                                                                className="mt-0.5 bg-blue-100 text-blue-700 hover:bg-blue-200 border border-blue-300 rounded-lg px-1.5 py-1 text-xs font-bold transition shrink-0"
                                                            >＋</button>
                                                        </div>
                                                     </td>
                                                    <td className="px-2 py-1.5">
                                                        <div className="flex items-start gap-1">
                                                            <CellSelect value={row.uom}
                                                                onChange={v => handleNewRowChange(row.tempId, "uom", v)}
                                                                onKeyDown={e => handleKeyDown(e, 9)}
                                                                options={uoms} error={rowErrs.uom} dirty={false} className="w-32 border-green-300"
                                                                selectRef={fieldRef(9)} />
                                                            <button tabIndex={-1}
                                                                onClick={() => openQuickAdd("uom", row.tempId, "uom")}
                                                                title="Add new UOM"
                                                                className="mt-0.5 bg-blue-100 text-blue-700 hover:bg-blue-200 border border-blue-300 rounded-lg px-1.5 py-1 text-xs font-bold transition shrink-0"
                                                            >＋</button>
                                                        </div>
                                                     </td>
                                                    <td className="px-2 py-1.5 text-center">
                                                        <select
                                                            ref={fieldRef(10)}
                                                            value={String(row.isActive)}
                                                            onChange={e => handleNewRowChange(row.tempId, "isActive", e.target.value === "true")}
                                                            onKeyDown={e => handleKeyDown(e, 10)}
                                                            className="border border-green-300 rounded-lg px-1 py-1 text-xs font-semibold focus:ring-2 focus:ring-green-400 outline-none bg-white text-green-700 w-20">
                                                            <option value="true">Active</option>
                                                            <option value="false">Inactive</option>
                                                        </select>
                                                     </td>
                                                    <td className="px-2 py-1.5 text-center">
                                                        <div className="flex items-center justify-center gap-1">
                                                            <button onClick={() => saveNewRow(row.tempId)} disabled={isSavingThisRow}
                                                                className="bg-green-600 text-white px-2 py-1 rounded-lg text-xs hover:bg-green-700 transition font-semibold whitespace-nowrap disabled:opacity-50">
                                                                {isSavingThisRow ? "..." : "💾 Save"}
                                                            </button>
                                                            <button onClick={() => discardNewRow(row.tempId)} disabled={isSavingThisRow}
                                                                className="bg-gray-200 text-gray-700 px-2 py-1 rounded-lg text-xs hover:bg-gray-300 transition font-semibold disabled:opacity-50">
                                                                ✖
                                                            </button>
                                                        </div>
                                                     </td>
                                                </tr>
                                            );
                                        })}

                                        {/* Existing product rows - current page only */}
                                        {currentProducts.map((product, idx) => (
                                            <ProductRow
                                                key={product._id}
                                                product={product}
                                                idx={idx}
                                                isSelected={selectedIds.has(product._id)}
                                                dirty={Object.keys(editedRows[product._id] || {}).length > 0}
                                                rowErrors={errors[product._id] || {}}
                                                getValue={getValue}
                                                handleCellChange={handleCellChange}
                                                toggleSelect={toggleSelect}
                                                discardRow={discardRow}
                                                saveSingleRow={saveSingleRow}
                                                categories={categories}
                                                brands={brands}
                                                uoms={uoms}
                                                saving={saving}
                                                editedRows={editedRows}
                                                savingRowId={savingRowId}
                                            />
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            
                            {/* Pagination Footer */}
                            {totalPages > 1 && (
                                <div className="flex justify-between items-center px-4 py-3 bg-white border-t border-gray-200">
                                    <div className="text-sm text-gray-600">
                                        Page <span className="font-semibold text-gray-900">{currentPage}</span> of <span className="font-semibold text-gray-900">{totalPages}</span>
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => goToPage(1)}
                                            disabled={currentPage === 1}
                                            className="px-3 py-1.5 text-sm font-medium rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-all
                                                bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-300"
                                        >
                                            ⏮ First
                                        </button>
                                        <button
                                            onClick={() => goToPage(currentPage - 1)}
                                            disabled={currentPage === 1}
                                            className="px-3 py-1.5 text-sm font-medium rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-all
                                                bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-300"
                                        >
                                            ◀ Prev
                                        </button>
                                        <div className="flex gap-1">
                                            {(() => {
                                                const maxVisible = 5;
                                                let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
                                                let endPage = Math.min(totalPages, startPage + maxVisible - 1);
                                                if (endPage - startPage + 1 < maxVisible) {
                                                    startPage = Math.max(1, endPage - maxVisible + 1);
                                                }
                                                const pages = [];
                                                for (let i = startPage; i <= endPage; i++) {
                                                    pages.push(i);
                                                }
                                                return pages.map(page => (
                                                    <button
                                                        key={page}
                                                        onClick={() => goToPage(page)}
                                                        className={`w-8 h-8 text-sm font-semibold rounded-lg transition-all ${
                                                            currentPage === page
                                                                ? 'bg-blue-600 text-white shadow-md transform scale-105'
                                                                : 'bg-gray-100 text-gray-700 hover:bg-blue-100 hover:text-blue-700 border border-gray-200'
                                                        }`}
                                                    >
                                                        {page}
                                                    </button>
                                                ));
                                            })()}
                                        </div>
                                        <button
                                            onClick={() => goToPage(currentPage + 1)}
                                            disabled={currentPage === totalPages}
                                            className="px-3 py-1.5 text-sm font-medium rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-all
                                                bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-300"
                                        >
                                            Next ▶
                                        </button>
                                        <button
                                            onClick={() => goToPage(totalPages)}
                                            disabled={currentPage === totalPages}
                                            className="px-3 py-1.5 text-sm font-medium rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-all
                                                bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-300"
                                        >
                                            Last ⏭
                                        </button>
                                    </div>
                                    <div className="text-xs text-gray-500">
                                        Showing {startIndex + 1}-{Math.min(endIndex, filteredProducts.length)} of {filteredProducts.length}
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* ============ IMPORT MODAL WITH NAME VALIDATION ============ */}
                {importModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
                            {/* Modal Header */}
                            <div className="bg-gradient-to-r from-purple-600 to-indigo-700 px-6 py-4 flex justify-between items-center shrink-0">
                                <div>
                                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                                        📥 Import Products
                                    </h3>
                                    <p className="text-white/80 text-sm mt-0.5">
                                        Upload Excel or CSV file to import products in bulk
                                    </p>
                                </div>
                                <button
                                    onClick={closeImportModal}
                                    className="text-white/70 hover:text-white transition text-3xl leading-none"
                                >
                                    ×
                                </button>
                            </div>

                            {/* Modal Body */}
                            <div className="flex-1 overflow-y-auto p-6">
                                {/* Upload Section */}
                                <div className="mb-6 bg-gradient-to-r from-gray-50 to-blue-50 rounded-xl p-5 border-2 border-blue-200">
                                    <div className="flex items-center gap-4 flex-wrap">
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept=".xlsx,.xls,.csv"
                                            onChange={handleFileUpload}
                                            className="hidden"
                                        />
                                        <button
                                            onClick={() => fileInputRef.current?.click()}
                                            className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition font-semibold shadow-lg flex items-center gap-2 text-base"
                                            disabled={importing}
                                        >
                                            📂 Choose File
                                        </button>
                                        <button
                                            onClick={downloadTemplate}
                                            className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-semibold shadow-lg flex items-center gap-2 text-base"
                                        >
                                            📄 Download Template
                                        </button>
                                        {importFile && (
                                            <span className="text-sm bg-white px-4 py-2 rounded-lg border-2 border-green-300 shadow-sm">
                                                📎 <strong className="text-gray-900">{importFile.name}</strong>
                                                <span className="text-gray-400 ml-2">
                                                    ({(importFile.size / 1024).toFixed(1)} KB)
                                                </span>
                                            </span>
                                        )}
                                    </div>
                                    <div className="mt-3 text-sm text-gray-600 bg-white/80 p-3 rounded-lg border border-gray-200">
                                        <p className="font-semibold text-gray-700">📋 Supported formats: <strong>.xlsx</strong>, <strong>.xls</strong>, <strong>.csv</strong></p>
                                        <p className="text-xs text-gray-500 mt-1">💡 First row should contain column headers • Download template for reference</p>
                                        {importFile && !importing && importData.length > 0 && (
                                            <p className="text-green-600 font-semibold mt-2">
                                                ✅ Found <strong>{importData.length}</strong> rows in the file
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Name Validation Warnings */}
                                {nameValidationWarnings.length > 0 && !importing && (
                                    <div className="mb-4 p-4 bg-yellow-50 border-2 border-yellow-400 rounded-xl shadow-sm">
                                        <h4 className="font-bold text-yellow-800 text-sm flex items-center gap-2">
                                            ⚠️ Name Validation Warnings
                                        </h4>
                                        <div className="mt-2 space-y-2">
                                            {nameValidationWarnings.map((warning, idx) => (
                                                <div key={idx} className="text-sm">
                                                    <p className="font-semibold text-yellow-700">{warning.message}</p>
                                                    {warning.type === 'duplicate' && warning.details && (
                                                        <div className="mt-1 ml-4">
                                                            {warning.details.map((d, i) => (
                                                                <p key={i} className="text-xs text-yellow-600">
                                                                    • "{d.name}" appears in rows: <strong>{d.rows.join(', ')}</strong>
                                                                </p>
                                                            ))}
                                                        </div>
                                                    )}
                                                    {warning.type === 'existing' && warning.details && (
                                                        <div className="mt-1 ml-4">
                                                            {warning.details.map((d, i) => (
                                                                <p key={i} className="text-xs text-yellow-600">
                                                                    • Row {d.row}: "{d.name}" (Code: {d.code}) → Already exists as "{d.existingProduct.name}" (Code: {d.existingProduct.productCode})
                                                                </p>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                        <p className="text-xs text-yellow-700 mt-2">
                                            💡 You will be prompted to confirm before importing. Rows with these warnings will still be processed.
                                        </p>
                                    </div>
                                )}

                                {/* Progress Bar */}
                                {importing && (
                                    <div className="mb-4 bg-blue-50 border-2 border-blue-300 rounded-xl p-4 shadow-md">
                                        <div className="flex justify-between text-sm font-semibold text-gray-700 mb-2">
                                            <span>⏳ Importing products...</span>
                                            <span className="text-blue-600">{importProgress.current} / {importProgress.total}</span>
                                        </div>
                                        <div className="w-full bg-gray-200 rounded-full h-4">
                                            <div
                                                className="bg-gradient-to-r from-purple-600 to-indigo-600 h-4 rounded-full transition-all duration-500 shadow-lg"
                                                style={{ width: `${(importProgress.current / importProgress.total) * 100}%` }}
                                            />
                                        </div>
                                        <p className="text-xs text-gray-500 mt-2">Please wait while we process your products...</p>
                                    </div>
                                )}

                                {/* Preview Section */}
                                {importPreview.length > 0 && !importing && (
                                    <div>
                                        <div className="flex justify-between items-center mb-3">
                                            <h4 className="font-bold text-gray-800 text-lg">
                                                📋 Preview
                                                <span className="text-sm font-normal text-gray-600 ml-2">
                                                    (showing all {importPreview.length} rows)
                                                </span>
                                            </h4>
                                            <span className="text-sm bg-gray-200 px-3 py-1 rounded-full text-gray-700 font-semibold">
                                                Total: {importData.length} rows
                                            </span>
                                        </div>
                                        
                                        {/* Stats with Add/Update breakdown */}
                                        <div className="flex gap-4 mb-3 text-sm flex-wrap">
                                            <span className="flex items-center gap-2 bg-green-100 px-3 py-1.5 rounded-lg border border-green-300">
                                                <span className="w-3 h-3 rounded-full bg-green-500 inline-block"></span>
                                                <span className="text-gray-700">Valid:</span>
                                                <strong className="text-green-700">{importPreview.filter(row => row._valid).length}</strong>
                                            </span>
                                            <span className="flex items-center gap-2 bg-red-100 px-3 py-1.5 rounded-lg border border-red-300">
                                                <span className="w-3 h-3 rounded-full bg-red-500 inline-block"></span>
                                                <span className="text-gray-700">Invalid:</span>
                                                <strong className="text-red-700">{importPreview.filter(row => !row._valid).length}</strong>
                                            </span>
                                            <span className="flex items-center gap-2 bg-blue-100 px-3 py-1.5 rounded-lg border border-blue-300">
                                                <span className="text-blue-600">📦</span>
                                                <span className="text-gray-700">Will Add:</span>
                                                <strong className="text-blue-700">{importPreview.filter(row => row._action === 'add' && row._valid).length}</strong>
                                            </span>
                                            <span className="flex items-center gap-2 bg-orange-100 px-3 py-1.5 rounded-lg border border-orange-300">
                                                <span className="text-orange-600">🔄</span>
                                                <span className="text-gray-700">Will Update:</span>
                                                <strong className="text-orange-700">{importPreview.filter(row => row._action === 'update' && row._valid).length}</strong>
                                            </span>
                                        </div>

                                        {/* Table with all text clearly visible */}
                                        <div className="overflow-x-auto border-2 rounded-xl shadow-md">
                                            <table className="w-full text-sm">
                                                <thead className="bg-gray-800 text-white sticky top-0">
                                                    <tr>
                                                        <th className="px-3 py-3 text-left text-white font-semibold">#</th>
                                                        <th className="px-3 py-3 text-left text-white font-semibold">Action</th>
                                                        <th className="px-3 py-3 text-left text-white font-semibold">Code</th>
                                                        <th className="px-3 py-3 text-left text-white font-semibold">Name</th>
                                                        <th className="px-3 py-3 text-left text-white font-semibold">Category</th>
                                                        <th className="px-3 py-3 text-left text-white font-semibold">Brand</th>
                                                        <th className="px-3 py-3 text-left text-white font-semibold">UOM</th>
                                                        <th className="px-3 py-3 text-right text-white font-semibold bg-blue-900/30">Purchase (₹)</th>
                                                        <th className="px-3 py-3 text-right text-white font-semibold bg-green-900/30">MRP (₹)</th>
                                                        <th className="px-3 py-3 text-right text-white font-semibold bg-yellow-900/30">Retail (₹)</th>
                                                        <th className="px-3 py-3 text-right text-white font-semibold bg-purple-900/30">Wholesale (₹)</th>
                                                        <th className="px-3 py-3 text-center text-white font-semibold">Status</th>
                                                        <th className="px-3 py-3 text-center text-white font-semibold">Valid</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {importPreview.map((row, idx) => {
                                                        const isValid = row._valid;
                                                        const isUpdate = row._action === 'update';
                                                        return (
                                                            <tr key={idx} className={`border-b ${isValid ? (isUpdate ? 'bg-orange-50 hover:bg-orange-100' : 'bg-blue-50 hover:bg-blue-100') : 'bg-red-50 hover:bg-red-100'}`}>
                                                                <td className="px-3 py-2.5 text-gray-600 font-medium">{idx + 1}</td>
                                                                <td className="px-3 py-2.5">
                                                                    {isValid ? (
                                                                        isUpdate ? (
                                                                            <span className="px-2 py-1 bg-orange-200 text-orange-800 rounded-full text-xs font-bold flex items-center gap-1 w-fit">
                                                                                🔄 Update
                                                                            </span>
                                                                        ) : (
                                                                            <span className="px-2 py-1 bg-blue-200 text-blue-800 rounded-full text-xs font-bold flex items-center gap-1 w-fit">
                                                                                📦 Add
                                                                            </span>
                                                                        )
                                                                    ) : (
                                                                        <span className="px-2 py-1 bg-red-200 text-red-800 rounded-full text-xs font-bold w-fit">
                                                                            ❌ Skip
                                                                        </span>
                                                                    )}
                                                                </td>
                                                                <td className="px-3 py-2.5 font-mono font-semibold text-gray-800">{row.productCode || '—'}</td>
                                                                <td className="px-3 py-2.5 text-gray-800">
                                                                    {row.name || '—'}
                                                                    {isUpdate && row._existingProduct && (
                                                                        <span className="text-xs text-gray-500 block mt-0.5">
                                                                            Current: {row._existingProductName}
                                                                        </span>
                                                                    )}
                                                                </td>
                                                                <td className="px-3 py-2.5">
                                                                    {row.categoryId ? (
                                                                        <span className="text-green-700 font-medium">{row.categoryName}</span>
                                                                    ) : (
                                                                        <span className="text-red-700 font-bold">❌ {row.categoryName || 'Missing'}</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-3 py-2.5">
                                                                    {row.brandId ? (
                                                                        <span className="text-green-700 font-medium">{row.brandName}</span>
                                                                    ) : (
                                                                        <span className="text-red-700 font-bold">❌ {row.brandName || 'Missing'}</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-3 py-2.5">
                                                                    {row.uomId ? (
                                                                        <span className="text-green-700 font-medium">{row.uomName}</span>
                                                                    ) : (
                                                                        <span className="text-red-700 font-bold">❌ {row.uomName || 'Missing'}</span>
                                                                    )}
                                                                </td>
                                                                {/* Rates with clear visibility */}
                                                                <td className={`px-3 py-2.5 text-right font-mono font-bold ${row.purchaseRate > 0 ? 'text-blue-700' : 'text-red-700'}`}>
                                                                    {row.purchaseRate > 0 ? `₹${row.purchaseRate}` : '❌'}
                                                                </td>
                                                                <td className={`px-3 py-2.5 text-right font-mono font-bold ${row.mrp > 0 ? 'text-green-700' : 'text-red-700'}`}>
                                                                    {row.mrp > 0 ? `₹${row.mrp}` : '❌'}
                                                                </td>
                                                                <td className={`px-3 py-2.5 text-right font-mono font-bold ${row.retailRate > 0 ? 'text-yellow-700' : 'text-red-700'}`}>
                                                                    {row.retailRate > 0 ? `₹${row.retailRate}` : '❌'}
                                                                </td>
                                                                <td className={`px-3 py-2.5 text-right font-mono font-bold ${row.wholesaleRate > 0 ? 'text-purple-700' : 'text-red-700'}`}>
                                                                    {row.wholesaleRate > 0 ? `₹${row.wholesaleRate}` : '❌'}
                                                                </td>
                                                                <td className="px-3 py-2.5 text-center">
                                                                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${row.isActive ? 'bg-green-200 text-green-800' : 'bg-red-200 text-red-800'}`}>
                                                                        {row.isActive ? 'Active' : 'Inactive'}
                                                                    </span>
                                                                </td>
                                                                <td className="px-3 py-2.5 text-center text-xl">
                                                                    {isValid ? '✅' : '❌'}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                        
                                        {/* Error summary */}
                                        {importPreview.some(row => !row._valid) && (
                                            <div className="mt-3 p-4 bg-red-100 border-2 border-red-400 rounded-lg shadow-sm">
                                                <p className="text-sm text-red-800 font-bold flex items-center gap-2">
                                                    ⚠️ <strong>{importPreview.filter(row => !row._valid).length}</strong> row(s) have validation errors. 
                                                    They will be <strong>skipped</strong> during import.
                                                </p>
                                            </div>
                                        )}
                                        
                                        {/* Name validation warning in preview */}
                                        {nameValidationWarnings.length > 0 && (
                                            <div className="mt-3 p-4 bg-yellow-100 border-2 border-yellow-400 rounded-lg shadow-sm">
                                                <p className="text-sm text-yellow-800 font-bold flex items-center gap-2">
                                                    ⚠️ Name validation warnings found. Review the warnings above before importing.
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Results */}
                                {importResults && (
                                    <div className={`mt-4 p-5 rounded-xl border-2 ${importResults.errors.length === 0 ? 'bg-green-50 border-green-400' : 'bg-amber-50 border-amber-400'}`}>
                                        <h4 className="font-bold text-gray-800 text-lg flex items-center gap-2">
                                            {importResults.errors.length === 0 ? '✅' : '⚠️'} Import Results
                                        </h4>
                                        <div className="grid grid-cols-4 gap-4 mt-3">
                                            <div className="bg-white rounded-lg p-4 text-center shadow-md border border-gray-200">
                                                <p className="text-xs text-gray-500 font-semibold">Total</p>
                                                <p className="text-2xl font-bold text-gray-800">{importResults.total}</p>
                                            </div>
                                            <div className="bg-green-50 rounded-lg p-4 text-center shadow-md border-2 border-green-300">
                                                <p className="text-xs text-gray-500 font-semibold">✅ Success</p>
                                                <p className="text-2xl font-bold text-green-600">{importResults.success}</p>
                                            </div>
                                            <div className="bg-red-50 rounded-lg p-4 text-center shadow-md border-2 border-red-300">
                                                <p className="text-xs text-gray-500 font-semibold">❌ Failed</p>
                                                <p className="text-2xl font-bold text-red-600">{importResults.errors.length}</p>
                                            </div>
                                            <div className="bg-gray-50 rounded-lg p-4 text-center shadow-md border border-gray-200">
                                                <p className="text-xs text-gray-500 font-semibold">📦 Added / 🔄 Updated</p>
                                                <p className="text-xl font-bold text-gray-800">
                                                    {importResults.added || 0} / {importResults.updated || 0}
                                                </p>
                                            </div>
                                        </div>
                                        {importResults.errors.length > 0 && (
                                            <div className="mt-4 max-h-40 overflow-y-auto bg-white rounded-lg p-4 border-2 border-red-200">
                                                <p className="text-xs font-bold text-red-600 mb-2">❌ Error Details:</p>
                                                {importResults.errors.slice(0, 10).map((err, i) => (
                                                    <p key={i} className="text-xs text-red-500 py-1 border-b border-red-50">• {err}</p>
                                                ))}
                                                {importResults.errors.length > 10 && (
                                                    <p className="text-xs text-gray-500 mt-2 font-semibold">... and {importResults.errors.length - 10} more errors</p>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Modal Footer */}
                            <div className="border-t-2 px-6 py-4 bg-gray-50 shrink-0 flex justify-between items-center">
                                <div>
                                    {importFile && !importing && importData.length > 0 && (
                                        <span className="text-sm text-gray-600 font-semibold">
                                            Ready to import <strong className="text-purple-600 text-base">{importData.length}</strong> products
                                        </span>
                                    )}
                                </div>
                                <div className="flex gap-3">
                                    <button
                                        onClick={closeImportModal}
                                        className="px-6 py-2.5 border-2 border-gray-400 rounded-lg hover:bg-gray-100 transition font-semibold text-gray-700"
                                        disabled={importing}
                                    >
                                        Close
                                    </button>
                                    <button
                                        onClick={processImport}
                                        disabled={!importData.length || importing}
                                        className="px-8 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg hover:from-purple-700 hover:to-indigo-700 transition font-bold shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-base"
                                    >
                                        {importing ? (
                                            <>
                                                <span className="animate-spin">⏳</span> Importing...
                                            </>
                                        ) : (
                                            <>📥 Import {importData.length} Products</>
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Quick-Add Modal */}
                {quickAdd && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden">
                            <div className={`px-6 py-4 ${quickAdd.type === "brand" ? "bg-gradient-to-r from-orange-500 to-pink-600" : quickAdd.type === "uom" ? "bg-gradient-to-r from-emerald-500 to-teal-600" : "bg-gradient-to-br from-blue-600 to-indigo-700"}`}>
                                <h3 className="text-lg font-bold text-white">
                                    {quickAdd.type === "brand" ? "🏷️ Add New Brand" : quickAdd.type === "uom" ? "📏 Add New UOM" : "📁 Add New Category"}
                                </h3>
                                <p className="text-white/80 text-xs mt-0.5">
                                    This will be saved immediately and available for selection.
                                </p>
                            </div>
                            <div className="p-6">
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    {quickAdd.type === "brand" ? "Brand" : quickAdd.type === "uom" ? "UOM" : "Category"} Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    autoFocus
                                    type="text"
                                    value={quickAddName}
                                    onChange={e => { setQuickAddName(e.target.value); setQuickAddError(""); }}
                                    onKeyDown={e => { if (e.key === "Enter") saveQuickAdd(); if (e.key === "Escape") closeQuickAdd(); }}
                                    placeholder={`Enter ${quickAdd.type} name...`}
                                    className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-400 outline-none text-gray-900 ${quickAddError ? "border-red-400 bg-red-50" : "border-gray-300"}`}
                                />
                                {quickAddError && (
                                    <p className="text-red-500 text-xs mt-1.5 flex items-center gap-1">⚠️ {quickAddError}</p>
                                )}
                                <p className="text-gray-400 text-xs mt-2">Press Enter to save, Escape to cancel</p>
                            </div>
                            <div className="px-6 pb-5 flex gap-3 justify-end">
                                <button onClick={closeQuickAdd}
                                    className="px-5 py-2 rounded-xl border border-gray-300 text-gray-600 hover:bg-gray-50 transition text-sm font-medium">
                                    Cancel
                                </button>
                                <button onClick={saveQuickAdd} disabled={quickAddSaving}
                                    className={`px-5 py-2 rounded-xl text-white transition text-sm font-semibold shadow disabled:opacity-50 ${quickAdd.type === "brand" ? "bg-orange-500 hover:bg-orange-600" : quickAdd.type === "uom" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700"}`}>
                                    {quickAddSaving ? "Saving..." : `Add ${quickAdd.type === "brand" ? "Brand" : quickAdd.type === "uom" ? "UOM" : "Category"}`}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Bottom save bar */}
                {dirtyCount > 0 && (
                    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-4 bg-gray-900 text-white px-6 py-3 rounded-2xl shadow-2xl border border-gray-700">
                        <span className="text-sm font-medium text-amber-300">
                            ⚠️ {dirtyCount} unsaved {dirtyCount === 1 ? "change" : "changes"}
                        </span>
                        <button onClick={discardAll}
                            className="text-sm px-4 py-1.5 rounded-lg border border-gray-500 text-gray-300 hover:bg-gray-700 transition font-medium">
                            Discard All
                        </button>
                        <button onClick={saveAll} disabled={saving}
                            className="text-sm px-5 py-1.5 rounded-lg bg-blue-500 text-white hover:bg-blue-400 transition font-semibold disabled:opacity-60">
                            {saving ? "Saving..." : `Save All (${dirtyCount})`}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ProductBulk;