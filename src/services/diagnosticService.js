const fs = require('fs').promises;
const path = require('path');

class DiagnosticService {
  constructor() {
    this.diagnosticsDir = path.join(__dirname, '../../diagnostics');
    this.ensureDiagnosticsDir();
    // Store diagnostics in memory until the run is complete
    this.runDiagnostics = {};
  }

  /**
   * Ensure diagnostics directory exists
   */
  async ensureDiagnosticsDir() {
    try {
      await fs.access(this.diagnosticsDir);
    } catch (error) {
      await fs.mkdir(this.diagnosticsDir, { recursive: true });
    }
  }

  /**
   * Initialize diagnostics for a new request
   * @param {string} requestId - Request identifier
   */
  initializeRun(requestId) {
    this.runDiagnostics[requestId] = {
      request_id: requestId,
      timestamp_start: new Date().toISOString(),
      ocr_processing: null,
      identity_matching: null,
      company_matching: null,
      document_expiry: null,
      feature_extraction: null,
      summary: null
    };
  }

  /**
   * Store diagnostic data for the current run
   * @param {string} requestId - Request identifier
   * @param {string} type - Type of diagnostic
   * @param {Object} data - Data to store
   */
  storeDiagnostic(requestId, type, data) {
    if (!this.runDiagnostics[requestId]) {
      this.initializeRun(requestId);
    }
    
    this.runDiagnostics[requestId][type] = {
      timestamp: new Date().toISOString(),
      data: data
    };
  }

  /**
   * Finalize and save all diagnostics for a request
   * @param {string} requestId - Request identifier
   * @returns {string} - Filepath of saved diagnostic
   */
  async finalizeRun(requestId) {
    try {
      await this.ensureDiagnosticsDir();
      
      if (!this.runDiagnostics[requestId]) {
        console.log(`No diagnostics found for ${requestId}`);
        return null;
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `${requestId}_complete_diagnostic_${timestamp}.json`;
      const filepath = path.join(this.diagnosticsDir, filename);
      
      // Add completion timestamp
      this.runDiagnostics[requestId].timestamp_complete = new Date().toISOString();
      
      await fs.writeFile(filepath, JSON.stringify(this.runDiagnostics[requestId], null, 2));
      
      console.log(`Complete diagnostic saved: ${filename}`);
      
      // Clean up memory
      delete this.runDiagnostics[requestId];
      
      return filepath;
    } catch (error) {
      console.error('Failed to save complete diagnostic:', error);
      return null;
    }
  }

  /**
   * Log identity matching diagnostic
   */
  async logIdentityMatching(requestId, data) {
    this.storeDiagnostic(requestId, 'identity_matching', {
      method: data.method,
      threshold: data.threshold,
      passport_text_preview: data.passport_text?.substring(0, 200),
      trade_license_text_preview: data.trade_license_text?.substring(0, 200),
      chunks_passport: data.chunks1,
      chunks_trade_license: data.chunks2,
      best_match_score: data.score,
      matched_pair: data.matched_pair,
      top_scores: data.top_scores?.slice(0, 3),
      match_result: data.match
    });
  }

  /**
   * Log company matching diagnostic
   */
  async logCompanyMatching(requestId, data) {
    this.storeDiagnostic(requestId, 'company_matching', {
      method: data.method,
      threshold: data.threshold,
      trade_license_text_preview: data.trade_license_text?.substring(0, 200),
      bank_statement_text_preview: data.bank_statement_text?.substring(0, 200),
      chunks_trade_license: data.chunks1,
      chunks_bank_statement: data.chunks2,
      best_match_score: data.score,
      matched_pair: data.matched_pair,
      top_scores: data.top_scores?.slice(0, 3),
      match_result: data.match
    });
  }

  /**
   * Log document expiry diagnostic
   */
  async logDocumentExpiry(requestId, data) {
    this.storeDiagnostic(requestId, 'document_expiry', data);
  }

  /**
   * Log feature extraction diagnostic
   */
  async logFeatureExtraction(requestId, features) {
    this.storeDiagnostic(requestId, 'feature_extraction', features);
  }

  /**
   * Log OCR processing diagnostic
   */
  async logOcrProcessing(requestId, ocrData) {
    const sanitizedData = {};
    Object.keys(ocrData).forEach(docType => {
      sanitizedData[docType] = {
        text_length: ocrData[docType]?.text?.length || 0,
        text_preview: ocrData[docType]?.text?.substring(0, 300) || '',
        confidence: ocrData[docType]?.confidence_avg || 0,
        processing_time: ocrData[docType]?.processing_time || 0
      };
    });
    
    this.storeDiagnostic(requestId, 'ocr_processing', sanitizedData);
  }

  /**
   * Store summary data and finalize the diagnostic file
   */
  async createSummaryDiagnostic(requestId, data) {
    const summaryData = {
      customer_id: data.customer_id,
      uploaded_documents: data.uploaded_documents,
      features: data.features,
      signals: data.signals,
      risk_score: data.risk_score,
      decision: data.decision,
      processing_time_ms: data.processing_time_ms
    };
    
    this.storeDiagnostic(requestId, 'summary', summaryData);
    
    // Finalize and save the complete diagnostic file
    return await this.finalizeRun(requestId);
  }
}

module.exports = new DiagnosticService();