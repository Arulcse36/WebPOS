require("dotenv").config();
const path = require("path");
const fs = require("fs");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

// ==================== ROUTE IMPORTS ====================
const categoryRoutes = require("./routes/categoryRoutes");
const brandRoutes = require("./routes/brandRoutes");
const uomRoutes = require("./routes/uomRoutes");
const productRoutes = require("./routes/productRoutes");
const billRoutes = require("./routes/billRoutes");
const customerRoutes = require("./routes/customerRoutes");
const companyRoutes = require("./routes/companyRoutes");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const reportRoutes = require("./routes/reportRoutes");
const expenseMasterRoutes = require("./routes/expenseMasterRoutes");
const paymentReportRoutes = require("./routes/paymentReportRoutes");
const expenseTransactionRoutes = require("./routes/expenseTransactionRoutes");
const seedRoutes = require("./routes/seedGrocessoryRoutes");
const barcodeRoutes = require('./routes/barcodes');
const estimateRoutes = require('./routes/estimateRoutes');

// ==================== MODEL IMPORTS ====================
const Invoice = require("./models/Invoice");
const Product = require("./models/Product");
const Bill = require("./models/Bill");

// ==================== INITIALIZE APP ====================
const app = express();

// React build folder (present only in the local/offline package)
const CLIENT_DIST = path.join(__dirname, "..", "client-dist");
const INDEX_FILE = path.join(CLIENT_DIST, "index.html");
const SERVE_CLIENT = fs.existsSync(INDEX_FILE);

// ==================== MIDDLEWARE ====================
app.use(cors());
app.use(express.json());

// ==================== API ROUTES ====================
const api = express.Router();

// Core routes
api.use("/admin", authRoutes);
api.use("/bills", billRoutes);
api.use("/brands", brandRoutes);
api.use("/categories", categoryRoutes);
api.use("/companies", companyRoutes);
api.use("/customers", customerRoutes);
api.use("/expense-master", expenseMasterRoutes);
api.use("/expense-transactions", expenseTransactionRoutes);
api.use("/payment-reports", paymentReportRoutes);
api.use("/products", productRoutes);
api.use("/reports", reportRoutes);
api.use("/uoms", uomRoutes);
api.use("/users", userRoutes);
api.use("/barcodes", barcodeRoutes);
api.use("/estimates", estimateRoutes);

// Seed route last
api.use("/", seedRoutes);

// ==================== HEALTH CHECK ====================
api.get("/health", (req, res) => {
  res.send("API Running 🚀");
});

app.use("/api", api);

if (SERVE_CLIENT) {
  // Local mode: React app and API on the same port
  app.use("/api", (req, res) => res.status(404).json({ message: "Not found" }));
  app.use(express.static(CLIENT_DIST));
  app.use((req, res, next) => {
    if (req.method !== "GET") return next();
    res.sendFile(INDEX_FILE);
  });
} else {
  // Online/development: the old URLs without /api keep working
  app.use("/", api);
  app.get("/", (req, res) => {
    res.send("API Running 🚀");
  });
}

// ==================== DATABASE CONNECTION ====================
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/billmate";

mongoose
  .connect(MONGO_URI, {
    serverSelectionTimeoutMS: 10000,
  })
  .then(() => {
    console.log("✅ MongoDB Connected");

    // ==================== START SERVER ====================
    const PORT = process.env.PORT || 5000;

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(
        `📦 Environment: ${process.env.NODE_ENV || "development"}`
      );
    });
  })
  .catch((err) => {
    console.error("❌ MongoDB Connection Error:");
    console.error(err.message);
  });
