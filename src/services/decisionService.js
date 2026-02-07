const configManager = require('../config/configManager');

class DecisionService {
  /**
   * Make KYC decision based on risk score
   * @param {number} riskScore - Risk score (0-100)
   * @returns {Object} - { decision }
   */
  async makeDecision(riskScore) {
    try {
      // Get decision from database config
      const decision = await configManager.getDecisionForScore(riskScore);
      
      console.log(`Decision made: score=${riskScore}, decision=${decision}`);
      
      return { decision };
      
    } catch (error) {
      console.error('Decision making error:', error);
      throw new Error(`Decision making failed: ${error.message}`);
    }
  }

  /**
   * Get current thresholds for debugging
   */
  async getThresholds() {
    return await configManager.getThresholds();
  }
}

module.exports = new DecisionService();