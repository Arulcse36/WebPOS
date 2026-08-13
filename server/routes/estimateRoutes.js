// routes/estimateRoutes.js
const express = require('express');
const router = express.Router();
const estimateController = require('../controllers/estimateController');

// Specific routes first
router.post('/', estimateController.createEstimate);
router.get('/', estimateController.getEstimates);
router.get('/report', estimateController.getEstimateReport);

// ✅ PATCH for partial updates (bill reference)
router.patch('/:id', estimateController.updateEstimate);

// Status update
router.patch('/:id/status', estimateController.updateStatus);

// Convert to bill
router.post('/:id/convert', estimateController.convertToBill);

// Parameter routes (keep at the end)
router.get('/:id', estimateController.getEstimateById);
router.put('/:id', estimateController.updateEstimate);
router.delete('/:id', estimateController.deleteEstimate);

module.exports = router;