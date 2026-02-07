const DatabaseConfigService = require('../services/databaseConfigService');

class ConfigManager {
  constructor() {
    this.dbService = new DatabaseConfigService();
  }

  async getConfig() {
    try {
      return await this.dbService.getActiveConfig();
    } catch (error) {
      console.error('Error loading database configuration:', error.message);
      throw new Error(`Failed to load database configuration: ${error.message}`);
    }
  }

  // Reload configuration (useful for runtime updates)
  async reloadConfig() {
    // Clear the cache and reload
    this.dbService.config = null;
    return await this.getConfig();
  }

  // Getters for different configuration sections
  async getThresholds() {
    const config = await this.getConfig();
    return config.risk.thresholds;
  }

  async getWeights() {
    const config = await this.getConfig();
    return config.risk.weights;
  }

  async getDocumentConfig() {
    const config = await this.getConfig();
    return config.documents;
  }

  async getRegexPatterns() {
    const config = await this.getConfig();
    const patterns = {};
    Object.entries(config.patterns).forEach(([key, pattern]) => {
      patterns[key] = new RegExp(pattern, 'gi');
    });
    return patterns;
  }

  async getFinancialConfig() {
    const config = await this.getConfig();
    return config.financial;
  }

  async getOCRConfig() {
    const config = await this.getConfig();
    return config.ocr;
  }

  async getValidationConfig() {
    const config = await this.getConfig();
    return config.validation;
  }

  // Database-specific methods
  async updateThreshold(thresholdName, newValue, updatedBy) {
    return await this.dbService.updateThreshold(thresholdName, newValue, updatedBy);
  }

  async getConfigHistory(limit = 50) {
    return await this.dbService.getConfigHistory(limit);
  }

  async healthCheck() {
    return await this.dbService.healthCheck();
  }

  // Utility methods
  async validateWeights() {
    const weights = await this.getWeights();
    const sum = Object.values(weights).reduce((acc, weight) => acc + parseFloat(weight), 0);
    const tolerance = 0.001; // Allow small floating point differences
    
    if (Math.abs(sum - 1.0) > tolerance) {
      throw new Error(`Signal weights must sum to 1.0, currently sum to ${sum}`);
    }
    return true;
  }

  // Get decision for a given score
  async getDecisionForScore(score) {
    const thresholds = await this.getThresholds();
    
    if (score >= thresholds.auto_approve) {
      return 'AUTO_APPROVE';
    } else if (score >= thresholds.manual_review) {
      return 'MANUAL_REVIEW';
    } else {
      return 'AUTO_REJECT';
    }
  }

  // Get full config (for debugging)
  getFullConfig() {
    return this.config;
  }
}

// Export singleton instance
module.exports = new ConfigManager();