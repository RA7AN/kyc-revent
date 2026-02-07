// Configuration constants - now loaded from database
const configManager = require('./configManager');

// Static constants that don't require database access
const STATIC_CONSTANTS = {
  // Decision types (from database config - these are fixed)
  DECISIONS: {
    AUTO_APPROVE: 'AUTO_APPROVE',
    MANUAL_REVIEW: 'MANUAL_REVIEW', 
    AUTO_REJECT: 'AUTO_REJECT'
  },

  // Risk bands 
  RISK_BANDS: {
    LOW: 'LOW',
    MEDIUM: 'MEDIUM', 
    HIGH: 'HIGH'
  },

  // Signal names (fixed for this system)
  SIGNALS: {
    DOCUMENT_COMPLETENESS: 'document_completeness',
    IDENTITY_MATCH: 'identity_match',
    FINANCIAL_STRENGTH: 'financial_strength',
    DOCUMENT_QUALITY: 'document_quality'
  },

  // Document types (fixed)
  DOCUMENT_TYPES: {
    PASSPORT: 'passport',
    EMIRATES_ID: 'emirates_id',
    TRADE_LICENSE: 'trade_license',
    BANK_STATEMENT: 'bank_statement'
  }
};

// Async functions to get dynamic configuration from database
const CONFIG_FUNCTIONS = {
  async getRequiredDocuments() {
    const config = await configManager.getDocumentConfig();
    return config.required;
  },

  async getRegexPatterns() {
    return await configManager.getRegexPatterns();
  },

  async getOCRConfig() {
    return await configManager.getOCRConfig();
  },

  async getFinancialConfig() {
    return await configManager.getFinancialConfig();
  },

  async getValidationConfig() {
    return await configManager.getValidationConfig();
  },

  async getThresholds() {
    return await configManager.getThresholds();
  },

  async getWeights() {
    return await configManager.getWeights();
  }
};

// Export both static constants and async functions
module.exports = {
  ...STATIC_CONSTANTS,
  ...CONFIG_FUNCTIONS,
  
  // Config manager instance for direct access
  CONFIG_MANAGER: configManager
};