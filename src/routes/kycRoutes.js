const express = require('express');
const multer = require('multer');
const path = require('path');
const kycController = require('../controllers/kycController');
const configManager = require('../config/configManager');
const { upload: uploadMiddleware, uploadDocuments } = require('../controllers/uploadController');

const router = express.Router();

// Configure multer for file uploads with dynamic config
const upload = multer({
  dest: 'uploads/', // Temporary upload directory
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB default, will validate with DB config later
    files: 10 // Default max files, will validate with DB config later
  }
});

// Validation middleware for file uploads
async function validateFiles(req, res, next) {
  try {
    const config = await configManager.getConfig();
    const validationConfig = config.validation;
    const files = req.files || [];
    const errors = [];

    for (const file of files) {
      // Check file type using database config
      if (!validationConfig.allowed_mime_types.includes(file.mimetype)) {
        errors.push(`File type ${file.mimetype} not allowed for ${file.originalname}`);
      }
      
      // Check file size
      const maxSizeMB = validationConfig.max_file_size_mb;
      const fileSizeMB = file.size / (1024 * 1024);
      if (fileSizeMB > maxSizeMB) {
        errors.push(`File ${file.originalname} exceeds ${maxSizeMB}MB limit`);
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({ 
        success: false, 
        error: 'File validation failed',
        details: errors 
      });
    }

    next();
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: 'Configuration error',
      details: error.message 
    });
  }
}

/**
 * POST /kyc/evaluate
 * Main KYC evaluation endpoint
 */
router.post('/evaluate', upload.array('files'), validateFiles, kycController.evaluateKYC);

/**
 * POST /kyc/upload
 * Upload documents and trigger KYC evaluation
 */
router.post('/upload', uploadMiddleware.fields([
  { name: 'passport', maxCount: 1 },
  { name: 'tradeLicense', maxCount: 1 },
  { name: 'bankStatement', maxCount: 1 }
]), uploadDocuments);

/**
 * GET /kyc/health
 * Health check endpoint
 */
router.get('/health', kycController.healthCheck);

/**
 * GET /kyc/config
 * Get current configuration (for debugging)
 */
router.get('/config', kycController.getConfiguration);

/**
 * POST /kyc/config/reload
 * Reload configuration from database
 */
router.post('/config/reload', async (req, res) => {
  try {
    const newConfig = await configManager.reloadConfig();
    res.json({ 
      success: true, 
      message: 'Configuration reloaded successfully',
      timestamp: new Date().toISOString(),
      config: newConfig
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: 'Failed to reload configuration',
      details: error.message 
    });
  }
});

/**
 * Update configuration thresholds
 */
router.put('/config/thresholds/:thresholdName', async (req, res) => {
  try {
    const { thresholdName } = req.params;
    const { value, updatedBy } = req.body;
    
    if (!value || !updatedBy) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required fields: value and updatedBy' 
      });
    }
    
    await configManager.updateThreshold(thresholdName, parseFloat(value), updatedBy);
    
    res.json({ 
      success: true, 
      message: `Threshold ${thresholdName} updated successfully`,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: 'Failed to update threshold',
      details: error.message 
    });
  }
});

/**
 * Get configuration change history
 */
router.get('/config/history', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const history = await configManager.getConfigHistory(limit);
    
    res.json({ 
      success: true, 
      history: history,
      count: history.length
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get configuration history',
      details: error.message 
    });
  }
});

// Error handling middleware for multer
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: 'FILE_TOO_LARGE',
        message: 'File size exceeds maximum allowed size'
      });
    } else if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        error: 'TOO_MANY_FILES',
        message: 'Too many files uploaded'
      });
    }
  } else if (error.message.includes('File type')) {
    return res.status(400).json({
      error: 'INVALID_FILE_TYPE',
      message: error.message
    });
  }
  
  next(error);
});

module.exports = router;