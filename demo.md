# KYC Automation System - Demo Flow

## Demo Overview
This demo showcases a complete end-to-end KYC (Know Your Customer) automation system with document processing, OCR analysis, risk assessment, and decision-making capabilities.

## System Architecture
- **Frontend**: React + Vite (localhost:5173)
- **Backend API**: Node.js + Express.js (localhost:3000)
- **Database**: PostgreSQL (database-driven configuration)
- **OCR Service**: Python + PaddleOCR (localhost:8000)

---

## Demo Flow

### 1. Frontend User Experience (React + Vite)
**Show the KYC form interface:**
- User fills in personal information (Name, Business Name)
- User uploads three required documents:
  - Passport copy
  - Trade License  
  - Bank Statement
- Progress bar shows processing steps
- User-friendly result messages based on decision

**Frontend Technical Details:**
- Built with React 18 and Vite
- API configuration in `frontend/src/config/api.js`
- Environment variables in `frontend/.env`
- Professional UI with gradient design and responsive layout

### 2. API Request Flow (Express.js Backend)
**Demonstrate the API call:**
```javascript
// Frontend makes POST request to:
POST http://localhost:3000/api/kyc/upload

// With multipart form data:
- name: "Customer Name"
- businessName: "Business Name" 
- customer_id: "CUST_1234567890_abcdef"
- request_id: "REQ_1234567890_ghijkl"
- passport: [file]
- tradeLicense: [file] 
- bankStatement: [file]
```

**Backend Route Handling:**
- Express.js framework with middleware
- Multer for file upload handling
- Files organized in `Requests/{customer_name}/{document_type}/`
- CORS enabled for frontend communication

### 3. Database Configuration (PostgreSQL)
**Show database-driven configuration:**

```sql
-- Connect to database
\c kyc_config_db

-- Show all configuration tables
\dt

-- Display risk configuration
SELECT * FROM risk_config WHERE is_active = true;

-- Show risk thresholds
SELECT * FROM risk_thresholds ORDER BY threshold_name;

-- Display signal weights
SELECT * FROM signal_weights ORDER BY signal_name;

-- Show document configuration
SELECT * FROM document_config;

-- View financial configuration
SELECT * FROM financial_config;
```

**Expected Sample Output:**
```sql
-- risk_thresholds
threshold_name       | threshold_value
auto_approve        | 75
manual_review       | 50

-- signal_weights  
signal_name           | weight_percentage
document_completeness | 25
identity_match       | 25
financial_strength   | 30
document_quality     | 20
```

### 4. OCR Service Integration (PaddleOCR)
**OCR Processing Flow:**
- Backend sends HTTP request to `http://localhost:8000/extract`
- Python OCR service uses PaddleOCR for text extraction
- Processes each document type differently

**OCR Request Format:**
```json
POST http://localhost:8000/extract
Content-Type: multipart/form-data

{
  "file": [binary_file_data],
  "document_type": "passport|trade_license|bank_statement"
}
```

**OCR Response Format:**
```json
{
  "success": true,
  "extracted_text": "PASSPORT\nUNITED ARAB EMIRATES\nName: JOHN DOE...",
  "confidence": 0.95,
  "processing_time": 2.34,
  "document_type": "passport"
}
```

### 5. Backend Processing Services
**Show the service architecture in `src/services/`:**

1. **Configuration Service** (`databaseConfigService.js`)
   - Loads configuration from PostgreSQL
   - 5-minute caching mechanism
   - Health checks and audit trails

2. **Feature Service** (`featureService.js`)
   - Document completeness analysis
   - Identity matching algorithms
   - Financial strength calculation

3. **Scoring Service** (`scoringService.js`)
   - Weighted risk score calculation
   - Uses database-configured weights
   - Combines all signal scores

4. **Decision Service** (`decisionService.js`)
   - Applies database thresholds
   - Returns: AUTO_APPROVE, MANUAL_REVIEW, or AUTO_REJECT
   - Generates recommendations

5. **Diagnostic Service** (`diagnosticService.js`)
   - Comprehensive logging and tracking
   - Performance monitoring
   - Debug information capture

### 6. Risk Scoring Logic & Algorithm
**Demonstrate the weighted scoring system:**

**Step 1: Individual Signal Calculation**
```javascript
// Document Completeness (25% weight)
document_completeness = (uploaded_docs / required_docs) * 100
// Example: 3/3 documents = 100%

// Identity Match (25% weight) 
identity_match = fuzzy_matching_score(passport_extracted_name, trade_license_extracted_name)
// Compares OCR-extracted names from passport vs trade license
// Uses Levenshtein distance and fuzzy matching algorithms
// Example: "JOHN DOE" (passport) vs "John Doe" (trade license) = 95% match

// Financial Strength (30% weight)
financial_strength = min(extracted_balance / max_reference_balance * 100, 100)
// Example: 50,000 AED / 100,000 AED = 50%

// Document Quality (20% weight)
document_quality = average(ocr_confidence_scores)
// Example: (0.95 + 0.92 + 0.88) / 3 = 91.67%
```

**Step 2: Weighted Score Calculation**
```javascript
// Database weights from signal_weights table
const weights = {
  document_completeness: 25,  // 25%
  identity_match: 25,         // 25% 
  financial_strength: 30,     // 30%
  document_quality: 20        // 20%
}

// Final weighted calculation
final_score = (
  (document_completeness * 0.25) +
  (identity_match * 0.25) +
  (financial_strength * 0.30) +
  (document_quality * 0.20)
)

// Example calculation:
// (100 * 0.25) + (95 * 0.25) + (50 * 0.30) + (91.67 * 0.20)
// = 25 + 23.75 + 15 + 18.33 = 82.08
```

**Step 3: Decision Matrix**
```javascript
// Database thresholds from risk_thresholds table
if (final_score >= 75) {
  decision = "AUTO_APPROVE"
  recommendations = []
} else if (final_score >= 50) {
  decision = "MANUAL_REVIEW" 
  recommendations = ["Review low financial strength", "Verify document quality"]
} else {
  decision = "AUTO_REJECT"
  recommendations = ["Insufficient documentation", "Poor document quality"]
}
```

**Risk Scoring Demo Points:**
- Show individual signal calculations in backend logs
- Demonstrate how database weights affect final scores
- Explain threshold-based decision making
- Show recommendation generation logic

### 7. Output Contract & Diagnostics
**Backend Response Format:**
```json
{
  "success": true,
  "customer": {
    "name": "John Doe",
    "businessName": "ABC Trading LLC",
    "customer_id": "CUST_1234567890_abcdef",
    "request_id": "REQ_1234567890_ghijkl"
  },
  "score": 78,
  "decision": "AUTO_APPROVE",
  "recommendations": [],
  "details": {
    "document_completeness": 85,
    "identity_match": 92,
    "financial_strength": 65,
    "document_quality": 88
  },
  "uploadedFiles": {
    "passport": {...},
    "tradeLicense": {...},
    "bankStatement": {...}
  },
  "timestamp": "2026-02-07T14:30:00.000Z"
}
```

**Diagnostic File Location:**
```
diagnostics/REQ_1234567890_ghijkl_complete_diagnostic_2026-02-07T14-30-00-000Z.json
```

**Diagnostic Content:**
- Complete request/response logs
- OCR processing details
- Service execution times
- Configuration snapshots
- Error tracking and debugging info

### 8. Frontend Response Handling
**User-Friendly Decision Messages:**

1. **AUTO_APPROVE:**
   ```
   🎉 Hello John! Congratulations! Your KYC was completed successfully.
   [Place Order] button → Redirect to banking services page
   ```

2. **MANUAL_REVIEW:**
   ```
   ℹ️ Thank you for submitting the KYC application. We have received 
   the necessary documents and our team will get back to you in 48 
   hours with the next steps. Thank you for choosing Revent!
   ```

3. **AUTO_REJECT:**
   ```
   ⚠️ Thank you for submitting the KYC application. We have received 
   the necessary documents but we are at capacity at this time. 
   Please reach out to us at care@revent.com to proceed further.
   ```

---

## Demo Script Checklist

### Pre-Demo Setup
- [ ] Start PostgreSQL database
- [ ] Start OCR service: `cd ocr-service && python main.py`
- [ ] Start backend: `npm start` (port 3000)
- [ ] Start frontend: `cd frontend && npm run dev` (port 5173)
- [ ] Prepare sample documents for upload

### Demo Sequence
1. [ ] Show frontend interface and form
2. [ ] Fill customer information
3. [ ] Upload three documents with progress bar
4. [ ] Switch to backend logs to show API request
5. [ ] Show database configuration with SQL commands
6. [ ] Demonstrate OCR service processing
7. [ ] Show backend services execution in logs
8. [ ] Display diagnostic file output
9. [ ] Return to frontend to show decision result
10. [ ] Demo approved flow with "Place Order" functionality

### Technical Highlights
- Database-driven configuration (no hardcoded values)
- Microservices architecture with clean separation
- Professional error handling and logging
- Secure file storage with organized folder structure
- Real-time progress feedback for users
- Comprehensive diagnostic and audit trails

---

## Technology Stack Summary
- **Frontend**: React 18, Vite, Modern CSS with gradients
- **Backend**: Node.js, Express.js, Multer for uploads
- **Database**: PostgreSQL with custom connection pooling
- **OCR**: Python, PaddleOCR, Flask microservice
- **Security**: Helmet, CORS, input validation
- **DevOps**: Git workflow, environment configuration