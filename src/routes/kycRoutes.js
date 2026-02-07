const express = require('express');
const multer = require('multer');
const path = require('path');
const kycController = require('../controllers/kycController');
const config = require('../config/constants');

const router = express.Router();

// Get validation config from YAML
const validationConfig = config.CONFIG_MANAGER.getValidationConfig();

// Configure multer for file uploads
const upload = multer({
  dest: 'uploads/', // Temporary upload directory
  limits: {
    fileSize: validationConfig.max_file_size_mb * 1024 * 1024, // Convert MB to bytes
    files: validationConfig.max_documents
  },
  fileFilter: (req, file, cb) => {
    // Check file type using YAML config
    const allowedTypes = validationConfig.allowed_mime_types;
    
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${file.mimetype} not allowed. Allowed types: ${allowedTypes.join(', ')}`), false);
    }
  }
});

/**
 * POST /kyc/evaluate
 * Main KYC evaluation endpoint
 */
router.post('/evaluate', upload.array('files'), kycController.evaluateKYC);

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
 * Reload configuration from YAML file
 */
router.post('/config/reload', kycController.reloadConfiguration);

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