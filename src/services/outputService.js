const fs = require('fs').promises;
const path = require('path');

class OutputService {
  constructor() {
    this.outputsDir = path.join(__dirname, '../../outputs');
  }

  /**
   * Initialize outputs directory if it doesn't exist
   */
  async ensureOutputsDirectory() {
    try {
      await fs.mkdir(this.outputsDir, { recursive: true });
    } catch (error) {
      console.error('Failed to create outputs directory:', error);
      throw error;
    }
  }

  /**
   * Save the final KYC evaluation output payload to a JSON file
   * @param {Object} outputPayload - The final evaluation result object
   * @returns {Promise<string>} - Path to the saved file
   */
  async saveOutput(outputPayload) {
    try {
      await this.ensureOutputsDirectory();

      // Generate filename using request_id and timestamp
      const requestId = outputPayload.request_id || 'unknown';
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `${requestId}_${timestamp}.json`;
      const filepath = path.join(this.outputsDir, filename);

      // Write the JSON file with pretty formatting
      await fs.writeFile(
        filepath,
        JSON.stringify(outputPayload, null, 2),
        'utf8'
      );

      return filepath;

    } catch (error) {
      console.error('Failed to save output:', error);
      throw error;
    }
  }

  /**
   * Get all saved outputs
   * @returns {Promise<Array>} - Array of output filenames
   */
  async getAllOutputs() {
    try {
      await this.ensureOutputsDirectory();
      const files = await fs.readdir(this.outputsDir);
      return files.filter(file => file.endsWith('.json'));
    } catch (error) {
      console.error('Failed to read outputs:', error);
      throw error;
    }
  }

  /**
   * Get a specific output by request_id
   * @param {string} requestId - The request ID to search for
   * @returns {Promise<Object|null>} - The output object or null if not found
   */
  async getOutputByRequestId(requestId) {
    try {
      await this.ensureOutputsDirectory();
      const files = await fs.readdir(this.outputsDir);
      
      const matchingFile = files.find(file => file.startsWith(requestId));
      if (!matchingFile) {
        return null;
      }

      const filepath = path.join(this.outputsDir, matchingFile);
      const content = await fs.readFile(filepath, 'utf8');
      return JSON.parse(content);

    } catch (error) {
      console.error('Failed to get output:', error);
      throw error;
    }
  }

  /**
   * Delete an output file
   * @param {string} filename - The filename to delete
   * @returns {Promise<boolean>} - True if deleted successfully
   */
  async deleteOutput(filename) {
    try {
      const filepath = path.join(this.outputsDir, filename);
      await fs.unlink(filepath);
      console.log(`Output deleted: ${filepath}`);
      return true;
    } catch (error) {
      console.error('Failed to delete output:', error);
      throw error;
    }
  }
}

module.exports = new OutputService();
