const configManager = require('../config/configManager');

class ScoringService {
  constructor() {
    this.configManager = configManager;
  }

  /**
   * Calculate risk score based on signals and weights
   * @param {Object} signals - Normalized signals object
   * @returns {Object} - { risk_score, risk_band, confidence }
   */
  async calculateRiskScore(signals) {
    try {
      // Get weights from database config
      const weights = await configManager.getWeights();
      
      console.log('🔍 SCORING DEBUG:', {
        signals: signals,
        weights: weights
      });
      
      // Validate weights sum to 1.0
      await configManager.validateWeights();
      
      // Calculate weighted score
      let weightedScore = 0;
      let totalWeight = 0;
      
      Object.entries(signals).forEach(([signalName, signalValue]) => {
        const weight = weights[signalName];
        if (weight !== undefined) {
          const numericWeight = parseFloat(weight); // Ensure it's a number
          const contribution = signalValue * numericWeight;
          weightedScore += contribution;
          totalWeight += numericWeight;
          console.log(`  ${signalName}: ${signalValue} * ${numericWeight} = ${contribution}`);
        } else {
          console.log(`  ⚠️  Missing weight for signal: ${signalName}`);
        }
      });
      
      console.log(`📊 Total weighted score: ${weightedScore}, Total weight: ${totalWeight}`);
      
      // Normalize to 0-100 scale
      const normalizedScore = totalWeight > 0 ? (weightedScore / totalWeight) * 100 : 0;
      const riskScore = Math.round(normalizedScore);
      
      console.log(`🎯 Final risk score: ${riskScore} (normalized from ${normalizedScore})`);
      
      // Determine risk band based on thresholds
      const thresholds = await this.configManager.getThresholds();
      let riskBand;
      if (riskScore >= thresholds.auto_approve) {
        riskBand = 'LOW';
      } else if (riskScore >= thresholds.manual_review) {
        riskBand = 'MEDIUM'; 
      } else {
        riskBand = 'HIGH';
      }
      
      // Calculate confidence based on signal quality
      const confidence = this.calculateConfidence(signals);
      
      console.log(`Risk scoring: score=${riskScore}, band=${riskBand}, confidence=${confidence}`);
      
      return {
        risk_score: riskScore,
        risk_band: riskBand,
        confidence: Math.round(confidence * 100) / 100
      };
      
    } catch (error) {
      console.error('Risk scoring error:', error);
      throw new Error(`Risk scoring failed: ${error.message}`);
    }
  }

  /**
   * Determine risk band based on score
   */
  determineRiskBand(score) {
    if (score >= 75) return 'LOW';
    if (score >= 50) return 'MEDIUM';
    return 'HIGH';
  }

  /**
   * Calculate confidence score based on signal quality
   */
  calculateConfidence(signals) {
    // Base confidence on document quality and completeness
    const documentQuality = signals.document_quality || 0;
    const documentCompleteness = signals.document_completeness || 0;
    
    // Weight confidence calculation
    const confidence = (documentQuality * 0.6) + (documentCompleteness * 0.4);
    
    return Math.min(Math.max(confidence, 0), 1); // Ensure 0-1 range
  }
}

module.exports = new ScoringService();