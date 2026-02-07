const config = require('../config/constants');

class DocumentExpiryService {
  constructor() {
    // Document-specific expiry patterns
    this.patterns = {
      passport: {
        // English patterns for passport expiry
        expiry_labels: [
          /date\s+of\s+expiry[:\s]+(\d{2}\/\d{2}\/\d{4})/i,
          /expiry\s+date[:\s]+(\d{2}\/\d{2}\/\d{4})/i,
          /expires[:\s]+(\d{2}\/\d{2}\/\d{4})/i,
          /valid\s+until[:\s]+(\d{2}\/\d{2}\/\d{4})/i,
          /exp[:\s]+(\d{2}\/\d{2}\/\d{4})/i,
          // Pattern for passport with expiry on separate line
          /expiry\s*\n\s*(\d{2}\/\d{2}\/\d{4})/i,
          // Pattern for UAE passport format
          /تاريخ\s+الانتهاء[:\s]*(\d{2}\/\d{2}\/\d{4})/i // Arabic "date of expiry"
        ],
        // Fallback: last date in passport (often expiry)
        fallback_pattern: /(\d{2}\/\d{2}\/\d{4})/g
      },
      
      trade_license: {
        // UAE trade license specific patterns
        expiry_labels: [
          /license\s+expires[:\s]+(\d{2}\/\d{2}\/\d{4})/i,
          /valid\s+till[:\s]+(\d{2}\/\d{2}\/\d{4})/i,
          /expiry[:\s]+(\d{2}\/\d{2}\/\d{4})/i,
          /expires\s+on[:\s]+(\d{2}\/\d{2}\/\d{4})/i,
          /تاريخ\s+انتهاء\s+الترخيص[:\s]*(\d{2}\/\d{2}\/\d{4})/i, // Arabic "license expiry date"
          /صالح\s+حتى[:\s]*(\d{2}\/\d{2}\/\d{4})/i, // Arabic "valid until"
          // Pattern for license validity period
          /validity[:\s]+.*?(\d{2}\/\d{2}\/\d{4})/i
        ],
        // Fallback: look for dates after license-related keywords
        fallback_pattern: /(?:license|permit|valid|expiry).*?(\d{2}\/\d{2}\/\d{4})/gi
      }
    };
  }

  /**
   * Check if passport is expired
   * @param {string} passportText - OCR text from passport
   * @returns {Object} - {expired: boolean, expiryDate: string|null, method: string}
   */
  checkPassportExpiry(passportText) {
    if (!passportText || typeof passportText !== 'string') {
      return { expired: false, expiryDate: null, method: 'no_text' };
    }

    console.log('\n📅 PASSPORT EXPIRY CHECK (summary):');
    console.log('Input text length:', passportText.length);

    // Try specific expiry label patterns first
    for (const pattern of this.patterns.passport.expiry_labels) {
      const match = passportText.match(pattern);
      if (match && match[1]) {
        const expiryDate = match[1];
        const isExpired = this.isDateExpired(expiryDate);
        
          console.log(`📅 Found passport expiry via label: ${expiryDate} (expired: ${isExpired})`);
      }
    }

    // Fallback: analyze all dates and pick the latest one (likely expiry)
    const dateMatches = passportText.match(this.patterns.passport.fallback_pattern);
    if (dateMatches && dateMatches.length > 0) {
      // Convert dates and find the latest one
      const dates = dateMatches
        .map(dateStr => ({
          dateStr,
          date: this.parseDate(dateStr)
        }))
        .filter(d => d.date && d.date.getFullYear() > 1900)
        .sort((a, b) => b.date - a.date); // Sort descending

      if (dates.length > 0) {
        const latestDate = dates[0];
        const isExpired = this.isDateExpired(latestDate.dateStr);
        
        console.log(`📅 Using latest passport date as expiry: ${latestDate.dateStr} (expired: ${isExpired})`);
        
        return {
          expired: isExpired,
          expiryDate: latestDate.dateStr,
          method: 'latest_date'
        };
      }
    }

    console.log('No valid expiry date found in passport');
    return { expired: false, expiryDate: null, method: 'no_date_found' };
  }

  /**
   * Check if trade license is expired
   * @param {string} tradeLicenseText - OCR text from trade license
   * @returns {Object} - {expired: boolean, expiryDate: string|null, method: string}
   */
  checkTradeLicenseExpiry(tradeLicenseText) {
    if (!tradeLicenseText || typeof tradeLicenseText !== 'string') {
      return { expired: false, expiryDate: null, method: 'no_text' };
    }

    console.log('\n📋 TRADE LICENSE EXPIRY CHECK (summary):');
    console.log('Input text length:', tradeLicenseText.length);

    // Try specific expiry label patterns first
    for (const pattern of this.patterns.trade_license.expiry_labels) {
      const match = tradeLicenseText.match(pattern);
      if (match && match[1]) {
        const expiryDate = match[1];
        const isExpired = this.isDateExpired(expiryDate);
        
        console.log(`📋 Found trade license expiry via label: ${expiryDate} (expired: ${isExpired})`);
        
        return {
          expired: isExpired,
          expiryDate: expiryDate,
          method: 'label_pattern'
        };
      }
    }

    // Fallback: look for dates after license-related keywords
    const fallbackMatches = [...tradeLicenseText.matchAll(this.patterns.trade_license.fallback_pattern)];
    if (fallbackMatches.length > 0) {
      // Use the first match from fallback (most contextually relevant)
      const expiryDate = fallbackMatches[0][1];
      const isExpired = this.isDateExpired(expiryDate);
      
      console.log(`📋 Found trade license expiry via fallback: ${expiryDate} (expired: ${isExpired})`);
      
      return {
        expired: isExpired,
        expiryDate: expiryDate,
        method: 'fallback_pattern'
      };
    }

    console.log('No valid expiry date found in trade license');
    return { expired: false, expiryDate: null, method: 'no_date_found' };
  }

  /**
   * Parse date string (DD/MM/YYYY) to Date object
   * @param {string} dateStr - Date string in DD/MM/YYYY format
   * @returns {Date|null} - Parsed date or null if invalid
   */
  parseDate(dateStr) {
    try {
      const [day, month, year] = dateStr.split('/').map(Number);
      
      // Basic validation
      if (!day || !month || !year || 
          day < 1 || day > 31 || 
          month < 1 || month > 12 || 
          year < 1900 || year > 2100) {
        return null;
      }

      return new Date(year, month - 1, day);
    } catch (error) {
      return null;
    }
  }

  /**
   * Check if a date string represents an expired date
   * @param {string} dateStr - Date string in DD/MM/YYYY format
   * @returns {boolean} - True if date is in the past
   */
  isDateExpired(dateStr) {
    const documentDate = this.parseDate(dateStr);
    if (!documentDate) {
      return false;
    }

    const currentDate = new Date();
    // Set time to start of day for fair comparison
    currentDate.setHours(0, 0, 0, 0);
    documentDate.setHours(0, 0, 0, 0);

    return documentDate < currentDate;
  }

  /**
   * Validate expiry for multiple documents
   * @param {Object} ocrData - OCR data with document types as keys
   * @returns {Object} - Expiry status for each document type
   */
  validateDocumentExpiry(ocrData) {
    const results = {};

    // Check passport expiry
    if (ocrData.passport?.text) {
      results.passport = this.checkPassportExpiry(ocrData.passport.text);
    }

    // Check emirates ID (use passport patterns)
    if (ocrData.emirates_id?.text) {
      results.emirates_id = this.checkPassportExpiry(ocrData.emirates_id.text);
    }

    // Check trade license expiry
    if (ocrData.trade_license?.text) {
      results.trade_license = this.checkTradeLicenseExpiry(ocrData.trade_license.text);
    }

    console.log('\n📊 DOCUMENT EXPIRY SUMMARY:', {
      identity_expired: results.passport?.expired || results.emirates_id?.expired || false,
      company_expired: results.trade_license?.expired || false
    });

    return results;
  }

  /**
   * Get overall expiry status for identity and company documents
   * @param {Object} ocrData - OCR data with document types as keys
   * @returns {Object} - {identity_expired: boolean, company_expired: boolean}
   */
  getExpiryStatus(ocrData) {
    const expiryResults = this.validateDocumentExpiry(ocrData);
    
    // Identity expired if any identity document is expired
    const identityExpired = (expiryResults.passport?.expired || false) || 
                           (expiryResults.emirates_id?.expired || false);

    // Company expired if trade license is expired
    const companyExpired = expiryResults.trade_license?.expired || false;

    return {
      identity_expired: identityExpired,
      company_expired: companyExpired,
      details: expiryResults
    };
  }
}

module.exports = new DocumentExpiryService();