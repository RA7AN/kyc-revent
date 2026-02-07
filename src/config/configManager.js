const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

class ConfigManager {
  constructor() {
    this.config = null;
    this.configPath = path.join(__dirname, '../../config/risk-config.yaml');
    this.loadConfig();
  }

  loadConfig() {
    try {
      const fileContents = fs.readFileSync(this.configPath, 'utf8');
      this.config = yaml.load(fileContents);
      console.log('✅ Risk configuration loaded from YAML');
    } catch (error) {
      console.error('❌ Error loading risk configuration:', error.message);
      throw new Error(`Failed to load risk configuration: ${error.message}`);
    }
  }

  // Reload configuration (useful for runtime updates)
  reloadConfig() {
    this.loadConfig();
    return this.config;
  }

  // Getters for different configuration sections
  getThresholds() {
    return this.config.thresholds;
  }

  getWeights() {
    return this.config.weights;
  }

  getDocumentConfig() {
    return this.config.documents;
  }

  getRegexPatterns() {
    const patterns = {};
    Object.entries(this.config.regex_patterns).forEach(([key, pattern]) => {
      patterns[key] = new RegExp(pattern, 'gi');
    });
    return patterns;
  }

  getFinancialConfig() {
    return this.config.financial;
  }

  getOCRConfig() {
    return this.config.ocr;
  }

  getRiskBands() {
    return this.config.risk_bands;
  }

  getDecisionTypes() {
    return this.config.decisions;
  }

  getSignalNames() {
    return this.config.signals;
  }

  getValidationConfig() {
    return this.config.validation;
  }

  // Utility methods
  validateWeights() {
    const weights = this.getWeights();
    const sum = Object.values(weights).reduce((acc, weight) => acc + weight, 0);
    const tolerance = 0.001; // Allow small floating point differences
    
    if (Math.abs(sum - 1.0) > tolerance) {
      throw new Error(`Signal weights must sum to 1.0, currently sum to ${sum}`);
    }
    return true;
  }

  // Get risk band for a given score
  getRiskBandForScore(score) {
    const bands = this.getRiskBands();
    if (score >= bands.low) return 'LOW';
    if (score >= bands.medium) return 'MEDIUM';
    return 'HIGH';
  }

  // Get decision for a given score
  getDecisionForScore(score) {
    const thresholds = this.getThresholds();
    const decisions = this.getDecisionTypes();
    
    if (score >= thresholds.auto_approve) {
      return decisions.auto_approve;
    } else if (score >= thresholds.manual_review) {
      return decisions.manual_review;
    } else {
      return decisions.auto_reject;
    }
  }

  // Get full config (for debugging)
  getFullConfig() {
    return this.config;
  }
}

// Export singleton instance
module.exports = new ConfigManager();