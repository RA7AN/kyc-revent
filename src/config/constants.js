// Configuration constants - now loaded from YAML
const configManager = require('./configManager');

// Export configuration through the config manager
module.exports = {
  // Document types
  DOCUMENT_TYPES: configManager.getDocumentConfig().types,

  // Decision types  
  DECISIONS: configManager.getDecisionTypes(),

  // Risk bands (mapped to thresholds)
  RISK_BANDS: {
    LOW: 'LOW',
    MEDIUM: 'MEDIUM', 
    HIGH: 'HIGH'
  },

  // Signal names
  SIGNALS: configManager.getSignalNames(),

  // Required documents
  REQUIRED_DOCUMENTS: configManager.getDocumentConfig().required,

  // Regex patterns
  REGEX_PATTERNS: configManager.getRegexPatterns(),

  // OCR Configuration
  OCR: configManager.getOCRConfig(),

  // Financial thresholds
  FINANCIAL: configManager.getFinancialConfig(),

  // Config manager instance for direct access
  CONFIG_MANAGER: configManager
};