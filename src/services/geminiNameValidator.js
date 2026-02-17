const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

class GeminiNameValidator {
  constructor() {
    this.apiKey = process.env.GEMINI_API_KEY;
    
    if (!this.apiKey) {
      console.warn('⚠️  GEMINI_API_KEY not found in environment variables. Gemini validation will be disabled.');
      this.enabled = false;
      return;
    }
    
    if (!this.apiKey.startsWith('AIza')) {
      console.warn('⚠️  GEMINI_API_KEY format appears invalid (should start with "AIza"). Gemini validation will be disabled.');
      this.enabled = false;
      return;
    }
    
    try {
      this.genAI = new GoogleGenerativeAI(this.apiKey);
      this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-pro' });
      this.enabled = true;
      console.log('✅ Gemini 2.5 Pro model initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize Gemini model:', error.message);
      console.error('Full error:', error);
      this.enabled = false;
    }
  }

  /**
   * Check if names match between two documents using Gemini Pro
   * @param {string} matchType - 'identity' (person) or 'company' (organization)
   * @param {string} text1 - OCR text from first document
   * @param {string} text2 - OCR text from second document
   * @returns {Promise<Object>} - Match result with score and details
   */
  async validateNameMatch(matchType, text1, text2) {
    if (!this.enabled) {
      console.warn('Gemini validation disabled - falling back to false');
      return {
        match: false,
        score: 0,
        method: 'gemini_disabled',
        details: 'Gemini API key not configured'
      };
    }

    try {
      const prompt = this.buildPrompt(matchType, text1, text2);
      
      console.log(`🤖 Sending ${matchType} validation request to Gemini Pro...`);
      
      const result = await this.model.generateContent(prompt);
      
      if (!result || !result.response) {
        throw new Error('No response received from Gemini API');
      }
      
      const response = await result.response;
      const text = response.text();
      
      console.log(`📝 Gemini raw response (${matchType}):`, text.substring(0, 200));
      
      // Parse JSON response
      const parsed = this.parseGeminiResponse(text);
      
      console.log(`✨ Gemini ${matchType} validation: ${parsed.match ? '✅ MATCH' : '❌ NO MATCH'} (confidence: ${parsed.confidence})`);
      
      return {
        match: parsed.match,
        score: parsed.confidence,
        method: 'gemini_pro_2.5',
        details: parsed.explanation,
        extracted_name1: parsed.name1,
        extracted_name2: parsed.name2,
        raw_response: text
      };
      
    } catch (error) {
      console.error(`❌ Gemini validation error (${matchType}):`, error.message);
      console.error('Full error:', error);
      return {
        match: false,
        score: 0,
        method: 'gemini_error',
        details: error.message,
        error_stack: error.stack
      };
    }
  }

  /**
   * Build the prompt for Gemini based on match type
   */
  buildPrompt(matchType, text1, text2) {
    if (matchType === 'identity') {
      return `You are an expert at extracting and matching person names from documents.

TASK: Compare the person's name from two documents (Passport and Trade License) and determine if they refer to the same person.

DOCUMENT 1 (Passport OCR text):
${text1.substring(0, 1500)}

DOCUMENT 2 (Trade License OCR text):
${text2.substring(0, 1500)}

INSTRUCTIONS:
1. Extract the person's full name from each document
2. Handle variations in name order, spacing, and formatting
3. Account for OCR errors, typos, and missing middle names
4. Consider cultural naming conventions (Arabic names may have different orderings)
5. Determine if they are the same person

OUTPUT FORMAT (respond ONLY with valid JSON):
{
  "name1": "extracted name from document 1",
  "name2": "extracted name from document 2",
  "match": true or false,
  "confidence": 0.0 to 1.0,
  "explanation": "brief explanation of your decision"
}`;
    } else {
      // Company/Organization matching
      return `You are an expert at extracting and matching organization/company names from documents.

TASK: Compare the company/organization name from two documents (Trade License and Bank Statement) and determine if they refer to the same entity.

DOCUMENT 1 (Trade License OCR text):
${text1.substring(0, 1500)}

DOCUMENT 2 (Bank Statement OCR text):
${text2.substring(0, 1500)}

INSTRUCTIONS:
1. Extract the company/organization name from each document
2. Handle variations in legal suffixes (LLC, L.L.C., Limited, etc.)
3. Account for OCR errors, typos, and abbreviations
4. Ignore minor differences in punctuation and spacing
5. Consider that company names may appear in different formats (full legal name vs. trading name)
6. Determine if they are the same organization

OUTPUT FORMAT (respond ONLY with valid JSON):
{
  "name1": "extracted company name from document 1",
  "name2": "extracted company name from document 2",
  "match": true or false,
  "confidence": 0.0 to 1.0,
  "explanation": "brief explanation of your decision"
}`;
    }
  }

  /**
   * Parse Gemini's response and extract structured data
   */
  parseGeminiResponse(text) {
    try {
      // Sometimes Gemini wraps JSON in markdown code blocks
      let jsonText = text.trim();
      
      // Remove markdown code block markers if present
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/```\n?/g, '');
      }
      
      const parsed = JSON.parse(jsonText);
      
      // Validate required fields
      if (typeof parsed.match !== 'boolean') {
        throw new Error('Invalid match field');
      }
      
      return {
        name1: parsed.name1 || 'not extracted',
        name2: parsed.name2 || 'not extracted',
        match: parsed.match,
        confidence: parsed.confidence || (parsed.match ? 0.8 : 0.2),
        explanation: parsed.explanation || 'No explanation provided'
      };
      
    } catch (error) {
      console.error('Failed to parse Gemini response:', error.message);
      console.error('Raw response:', text);
      
      // Fallback: try to determine match from text
      const lowerText = text.toLowerCase();
      const seemsToMatch = lowerText.includes('match') && !lowerText.includes('not match') && !lowerText.includes("don't match");
      
      return {
        name1: 'parse_error',
        name2: 'parse_error',
        match: false,
        confidence: 0,
        explanation: `Failed to parse response: ${error.message}`
      };
    }
  }

  /**
   * Check if Gemini validation is available
   */
  isEnabled() {
    return this.enabled;
  }
}

module.exports = new GeminiNameValidator();
