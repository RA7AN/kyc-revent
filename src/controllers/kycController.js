const path = require('path');
const fs = require('fs').promises;
const ocrService = require('../services/ocrService');
const featureService = require('../services/featureService');
const scoringService = require('../services/scoringService');
const decisionService = require('../services/decisionService');
const diagnosticService = require('../services/diagnosticService');
const outputService = require('../services/outputService');
const config = require('../config/constants');

class KYCController {
  /**
   * Main KYC evaluation endpoint
   */
  async evaluateKYC(req, res) {
    const startTime = Date.now();
    let uploadedFiles = [];
    
    try {
      const { customer_id, request_id } = req.body;
      
      // Initialize diagnostic tracking for this request
      diagnosticService.initializeRun(request_id);
      
      // Validate required fields
      if (!customer_id || !request_id) {
        return res.status(400).json({
          error: 'MISSING_REQUIRED_FIELDS',
          message: 'customer_id and request_id are required'
        });
      }

      // Validate uploaded files
      const validationConfig = await config.CONFIG_MANAGER.getValidationConfig();
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({
          error: 'NO_FILES_UPLOADED',
          message: 'At least one document file is required'
        });
      }

      if (req.files.length < validationConfig.min_documents) {
        return res.status(400).json({
          error: 'INSUFFICIENT_DOCUMENTS',
          message: `At least ${validationConfig.min_documents} document(s) required`
        });
      }

      console.log(`Processing KYC request: ${request_id} for customer: ${customer_id}`);

      // Process each uploaded file through OCR
      const ocrResults = {};
      const documentTypes = [];

      for (const file of req.files) {
        uploadedFiles.push(file.path);
        
        // Determine document type from filename or fieldname
        const documentType = this.determineDocumentType(file);
        documentTypes.push(documentType);

        console.log(`Processing ${documentType} document: ${file.originalname}`);
        
        // Process through OCR with original filename
        const ocrData = await ocrService.processDocument(file.path, file.originalname);
        ocrResults[documentType] = ocrData;
      }

      // Log OCR processing results to diagnostics
      await diagnosticService.logOcrProcessing(request_id, ocrResults);

      // Extract features from OCR results
      const features = await featureService.extractFeatures(ocrResults, documentTypes, request_id);
      
      // Convert features to signals for scoring
      const signals = await featureService.featuresToSignals(features);
      
      // Calculate risk score
      const scoringResult = await scoringService.calculateRiskScore(signals);
      
      // Make decision
      const decisionResult = await decisionService.makeDecision(scoringResult.risk_score);
      
      const response = {
        request_id,
        customer_id,
        risk_score: scoringResult.risk_score,
        risk_band: scoringResult.risk_band,
        decision: decisionResult.decision,
        signals,
        confidence: scoringResult.confidence,
        timestamp: new Date().toISOString()
      };

      // Save summary diagnostic
      await diagnosticService.createSummaryDiagnostic(request_id, {
        customer_id,
        uploaded_documents: documentTypes,
        features,
        signals,
        risk_score: scoringResult.risk_score,
        decision: decisionResult.decision,
        processing_time_ms: Date.now() - startTime
      });

      console.log('KYC evaluation result:', response);
      
      // Save the output payload to the outputs folder
      try {
        await outputService.saveOutput(response);
      } catch (error) {
        console.error(`Failed to save output for request ${request_id}:`, error);
        // Don't fail the entire request if output saving fails
      }
      
      res.json(response);
      
    } catch (error) {
      console.error('KYC evaluation error:', error);
      
      res.status(500).json({
        error: 'KYC_EVALUATION_FAILED',
        message: error.message
      });
      
    } finally {
      // Cleanup uploaded files
      await this.cleanupFiles(uploadedFiles);
    }
  }

  /**
   * Determine document type from file metadata and path
   */
  determineDocumentType(file) {
    // First try to determine from folder path (most reliable)
    const filePath = file.path || file.originalname || '';
    const pathLower = filePath.toLowerCase();
    
    if (pathLower.includes('/passport/')) {
      return config.DOCUMENT_TYPES.PASSPORT;
    } else if (pathLower.includes('/emirates_id/')) {
      return config.DOCUMENT_TYPES.EMIRATES_ID;
    } else if (pathLower.includes('/trade_license/')) {
      return config.DOCUMENT_TYPES.TRADE_LICENSE;
    } else if (pathLower.includes('/bank_statement/')) {
      return config.DOCUMENT_TYPES.BANK_STATEMENT;
    }
    
    // Fallback to filename-based detection
    const filename = file.originalname.toLowerCase();
    if (filename.includes('passport') || filename.includes('_p') || filename.includes('p_')) {
      return config.DOCUMENT_TYPES.PASSPORT;
    } else if (filename.includes('emirates') || filename.includes('id')) {
      return config.DOCUMENT_TYPES.EMIRATES_ID;
    } else if (filename.includes('trade') || filename.includes('license') || filename.includes('_tl') || filename.includes('tl_')) {
      return config.DOCUMENT_TYPES.TRADE_LICENSE;
    } else if (filename.includes('bank') || filename.includes('statement') || filename.includes('_bs') || filename.includes('bs_')) {
      return config.DOCUMENT_TYPES.BANK_STATEMENT;
    }
    
    // Default to passport if can't determine
    return config.DOCUMENT_TYPES.PASSPORT;
  }

  /**
   * Cleanup temporary uploaded files
   */
  async cleanupFiles(filePaths) {
    for (const filePath of filePaths) {
      try {
        await fs.unlink(filePath);
        console.log(`Cleaned up file: ${filePath}`);
      } catch (error) {
        console.warn(`Failed to cleanup file ${filePath}:`, error.message);
      }
    }
  }

  /**
   * Health check endpoint
   */
  async healthCheck(req, res) {
    try {
      // Check OCR service health
      const ocrHealthy = await ocrService.healthCheck();
      
      res.json({
        status: 'healthy',
        service: 'KYC Automation Service',
        ocr_service: ocrHealthy ? 'healthy' : 'unhealthy',
        configuration_source: 'Database',
        timestamp: new Date().toISOString()
      });
      
    } catch (error) {
      res.status(500).json({
        status: 'unhealthy',
        error: error.message
      });
    }
  }

  /**
   * Configuration endpoint for debugging
   */
  async getConfiguration(req, res) {
    try {
      const configManager = config.CONFIG_MANAGER;
      
      res.json({
        thresholds: await configManager.getThresholds(),
        weights: await configManager.getWeights(),
        validation: await configManager.getValidationConfig(),
        financial_config: await configManager.getFinancialConfig(),
        ocr_config: await configManager.getOCRConfig(),
        document_config: await configManager.getDocumentConfig(),
        timestamp: new Date().toISOString()
      });
      
    } catch (error) {
      res.status(500).json({
        error: 'CONFIGURATION_ERROR',
        message: error.message
      });
    }
  }

  /**
   * Reload configuration endpoint
   */
  async reloadConfiguration(req, res) {
    try {
      const configManager = config.CONFIG_MANAGER;
      const newConfig = await configManager.reloadConfig();
      
      res.json({
        message: 'Configuration reloaded successfully',
        timestamp: new Date().toISOString()
      });
      
    } catch (error) {
      res.status(500).json({
        error: 'CONFIGURATION_RELOAD_ERROR',
        message: error.message
      });
    }
  }
}

const kycController = new KYCController();

// Bind methods to maintain 'this' context
kycController.evaluateKYC = kycController.evaluateKYC.bind(kycController);
kycController.healthCheck = kycController.healthCheck.bind(kycController);

module.exports = kycController;