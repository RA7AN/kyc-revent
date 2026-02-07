const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');

class OCRService {
  constructor() {
    this.ocrServiceUrl = process.env.OCR_SERVICE_URL || 'http://localhost:8000';
    this.timeout = parseInt(process.env.OCR_TIMEOUT) || 60000; // Increased to 60 seconds for PDFs
  }

  /**
   * Process document through OCR service
   * @param {string} filePath - Path to the document file
   * @param {string} originalName - Original filename with extension
   * @returns {Object} - { text: string, confidence_avg: number }
   */
  async processDocument(filePath, originalName = null) {
    try {
      const formData = new FormData();
      
      // Use original filename if provided, otherwise extract from path
      const filename = originalName || filePath.split('/').pop();
      formData.append('file', fs.createReadStream(filePath), { filename });

      const response = await axios.post(`${this.ocrServiceUrl}/ocr/process`, formData, {
        headers: {
          ...formData.getHeaders(),
        },
        timeout: this.timeout,
      });

      const { text, confidence_avg } = response.data;
      
      console.log(`OCR processed document: ${filePath}, confidence: ${confidence_avg}`);
      
      return {
        text: text || '',
        confidence_avg: confidence_avg || 0
      };
      
    } catch (error) {
      console.error('OCR processing error:', error.message);
      throw new Error(`OCR processing failed: ${error.message}`);
    }
  }

  /**
   * Check if OCR service is available
   */
  async healthCheck() {
    try {
      const response = await axios.get(`${this.ocrServiceUrl}/`, {
        timeout: 5000
      });
      return response.status === 200;
    } catch (error) {
      console.error('OCR service health check failed:', error.message);
      return false;
    }
  }
}

module.exports = new OCRService();