const config = require('../config/constants');
const path = require('path');
const documentExpiryService = require('./documentExpiryService');
const diagnosticService = require('./diagnosticService');
const geminiNameValidator = require('./geminiNameValidator');

class FeatureExtractionService {
  /**
   * Extract structured features from OCR text and document metadata
   * @param {Object} ocrData - OCR results by document type
   * @param {Array} uploadedDocumentTypes - List of uploaded document types
   * @param {string} requestId - Request identifier for diagnostics
   * @returns {Object} - Structured features object
   */
  async extractFeatures(ocrData, uploadedDocumentTypes, requestId = 'unknown') {
    try {
      const features = {
        // Document presence checks
        has_identity_document: this.hasIdentityDocument(uploadedDocumentTypes),
        has_company_document: this.hasCompanyDocument(uploadedDocumentTypes),
        has_bank_statement: this.hasBankStatement(uploadedDocumentTypes),
        
        // Document expiry checks (based on OCR text analysis)
        identity_expired: false, // Will be set based on date extraction
        company_expired: false,
        
        // Identity and company matching using spaCy + fuzzy matching
        identity_match: await this.checkIdentityMatch(ocrData, requestId),
        company_match: await this.checkCompanyMatch(ocrData, requestId),
        
        // Financial strength (extracted from bank statements)
        avg_bank_balance: this.extractBankBalance(ocrData),
        
        // OCR quality metrics
        ocr_confidence_avg: this.calculateAverageConfidence(ocrData),
        
        // Document completeness score
        document_completeness: await this.calculateDocumentCompleteness(uploadedDocumentTypes)
      };

      // Check for document expiry using specialized service
      const expiryStatus = documentExpiryService.getExpiryStatus(ocrData);
      features.identity_expired = expiryStatus.identity_expired;
      features.company_expired = expiryStatus.company_expired;
      
      // Log diagnostics
      await diagnosticService.logDocumentExpiry(requestId, expiryStatus);
      await diagnosticService.logFeatureExtraction(requestId, features);

      console.log(`Features extracted for ${requestId} (check diagnostics folder for details)`);
      return features;
      
    } catch (error) {
      console.error('Feature extraction error:', error);
      throw new Error(`Feature extraction failed: ${error.message}`);
    }
  }

  /**
   * Check if identity documents are present
   */
  hasIdentityDocument(documentTypes) {
    const identityDocs = ['passport', 'emirates_id'];
    return documentTypes.some(doc => identityDocs.includes(doc));
  }

  /**
   * Check if company documents are present
   */
  hasCompanyDocument(documentTypes) {
    const companyDocs = ['trade_license'];
    return documentTypes.some(doc => companyDocs.includes(doc));
  }

  /**
   * Check if bank statements are present
   */
  hasBankStatement(documentTypes) {
    return documentTypes.includes('bank_statement');
  }

  /**
   * Extract bank balance from OCR text
   */
  extractBankBalance(ocrData) {
    let maxBalance = 0;
    
    Object.entries(ocrData).forEach(([docType, data]) => {
      if (docType === 'bank_statement' && data.text) {
        const balances = this.parseTableBalances(data.text);
        const highestBalance = Math.max(...balances, 0);
        if (highestBalance > maxBalance) {
          maxBalance = highestBalance;
        }
      }
    });
    
    return maxBalance;
  }

  /**
   * Intelligently parse bank statement table to extract balance amounts
   */
  parseTableBalances(text) {
    const lines = text.split('\n').map(line => line.trim()).filter(line => line);
    const balances = [];
    
    // Find where the data starts (after "Balance" header)
    let dataStartIndex = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].toLowerCase() === 'balance') {
        dataStartIndex = i + 1;
        break;
      }
    }
    
    if (dataStartIndex === -1) return balances;
    
    // Parse sequential transaction data
    // Format: Date -> Description -> Debit -> Credit -> Balance (repeat)
    for (let i = dataStartIndex; i < lines.length; i += 5) {
      if (i + 4 < lines.length) {
        const dateLine = lines[i];
        const balanceLine = lines[i + 4];
        
        // Validate this looks like a transaction
        if (this.isValidTransactionDate(dateLine)) {
          const balance = parseInt(balanceLine.replace(/[^\d]/g, ''));
          if (!isNaN(balance) && balance >= 1000 && balance <= 1000000) {
            balances.push(balance);
          }
        }
      }
    }
    
    return balances;
  }

  /**
   * Check if line contains a valid transaction date
   */
  isValidTransactionDate(line) {
    return /^\d{4}-\d{2}-\d{2}$/.test(line.trim()) || // 2025-01-24
           /^\d{2}\/\d{2}\/\d{4}$/.test(line.trim()) || // 01/24/2025
           /^\d{2}-\d{2}-\d{4}$/.test(line.trim());     // 24-01-2025
  }

  /**
   * Calculate average OCR confidence across all documents
   */
  calculateAverageConfidence(ocrData) {
    const confidences = Object.values(ocrData).map(data => data.confidence_avg || 0);
    if (confidences.length === 0) return 0;
    
    return confidences.reduce((sum, conf) => sum + conf, 0) / confidences.length;
  }

  /**
   * Calculate document completeness score
   */
  async calculateDocumentCompleteness(uploadedDocumentTypes) {
    const requiredDocs = await config.getRequiredDocuments();
    const uploadedRequiredDocs = uploadedDocumentTypes.filter(doc => 
      requiredDocs.includes(doc)
    );
    
    return uploadedRequiredDocs.length / requiredDocs.length;
  }

  /**
   * Check if documents are expired based on OCR text
   */
  /**
   * Check identity match between passport and trade license using Gemini Pro
   */
  async checkIdentityMatch(ocrData, requestId = 'unknown') {
    try {
      const passportText = ocrData.passport?.text || '';
      const tradeLicenseText = ocrData.trade_license?.text || '';
      
      if (!passportText || !tradeLicenseText) {
        console.log(`Missing text for identity matching (${requestId})`);
        return false;
      }

      // Use Gemini Pro for intelligent name matching
      const result = await geminiNameValidator.validateNameMatch('identity', passportText, tradeLicenseText);
      
      // Log diagnostic data
      await diagnosticService.logIdentityMatching(requestId, {
        match_type: 'identity',
        method: result.method,
        passport_text: passportText,
        trade_license_text: tradeLicenseText,
        extracted_name1: result.extracted_name1,
        extracted_name2: result.extracted_name2,
        score: result.score,
        match: result.match,
        details: result.details
      });
      
      return result.match;
    } catch (error) {
      console.error(`Identity matching error (${requestId}):`, error.message);
      return false;
    }
  }

  /**
   * Check company match between trade license and bank statement using Gemini Pro
   */
  async checkCompanyMatch(ocrData, requestId = 'unknown') {
    try {
      const tradeLicenseText = ocrData.trade_license?.text || '';
      const bankStatementText = ocrData.bank_statement?.text || '';
      
      if (!tradeLicenseText || !bankStatementText) {
        console.log(`Missing text for company matching (${requestId})`);
        return false;
      }

      // Use Gemini Pro for intelligent company name matching
      const result = await geminiNameValidator.validateNameMatch('company', tradeLicenseText, bankStatementText);
      
      // Log diagnostic data
      await diagnosticService.logCompanyMatching(requestId, {
        match_type: 'company',
        method: result.method,
        trade_license_text: tradeLicenseText,
        bank_statement_text: bankStatementText,
        extracted_name1: result.extracted_name1,
        extracted_name2: result.extracted_name2,
        score: result.score,
        match: result.match,
        details: result.details
      });
      
      return result.match;
    } catch (error) {
      console.error(`Company matching error (${requestId}):`, error.message);
      return false;
    }
  }

  /**
   * Convert features to signals format for risk scoring
   */
  async featuresToSignals(features) {
    const financialConfig = await config.getFinancialConfig();
    return {
      document_completeness: features.document_completeness,
      identity_match: features.identity_match ? 1 : 0,
      financial_strength: Math.min(features.avg_bank_balance / financialConfig.max_balance_reference, 1.0),
      document_quality: features.ocr_confidence_avg
    };
  }
}

module.exports = new FeatureExtractionService();