# KYC Automation & Risk Assessment Microservice

A comprehensive Know Your Customer (KYC) automation system with intelligent document processing, risk assessment, and decision-making capabilities.

## Features

- **Multi-Document Processing**: Supports passport, trade license, and bank statement analysis
- **Intelligent OCR**: Python FastAPI service with PaddleOCR + PyMuPDF for robust document text extraction
- **Smart Name Matching**: spaCy NER + sentence transformers for identity and company verification across documents
- **Document Expiry Validation**: Specialized patterns for UAE passport and trade license expiry detection
- **Risk Scoring Engine**: Configurable YAML-based risk assessment with weighted signals
- **Diagnostic Logging**: Comprehensive grouped diagnostic output for debugging and audit trails
- **API-First Design**: RESTful endpoints with proper error handling and validation

## Architecture

### Core Services

1. **KYC API Service** (Node.js/Express) - Port 3000
   - Main evaluation endpoint
   - Risk scoring and decision engine
   - Feature extraction orchestration

2. **OCR Service** (Python/FastAPI) - Port 8000
   - Document text extraction
   - PDF and image processing
   - Confidence scoring

### Key Components

- **Feature Extraction**: Document presence, expiry validation, financial analysis
- **Name Validation**: Hybrid approach combining regex, spaCy NER, and semantic similarity
- **Configuration Management**: YAML-based configuration with runtime reloading
- **Diagnostic System**: Grouped output files for complete request tracing

## Installation

### Prerequisites

- Node.js 16+ and npm
- Python 3.8+
- PostgreSQL (optional, for persistence)

### Setup

1. **Clone the repository**
   ```bash
   git clone git@github.com:RA7AN/kyc-revent.git
   cd kyc-revent
   ```

2. **Install Node.js dependencies**
   ```bash
   npm install
   ```

3. **Setup Python OCR service**
   ```bash
   cd ocr-service
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   pip install -r requirements.txt
   python -m spacy download en_core_web_sm
   ```

4. **Environment Configuration**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

## Usage

### Start Services

1. **Start OCR Service**
   ```bash
   cd ocr-service
   source venv/bin/activate
   python main.py
   ```

2. **Start KYC API Service**
   ```bash
   npm start
   ```

### API Endpoints

#### Health Check
```bash
GET http://localhost:3000/kyc/health
```

#### KYC Evaluation
```bash
POST http://localhost:3000/kyc/evaluate
Content-Type: multipart/form-data

# Form data:
- files: Document files (passport, trade license, bank statement)
- customer_id: Unique customer identifier
- request_id: Unique request identifier
```

### Example Request
```bash
curl -X POST http://localhost:3000/kyc/evaluate \
  -F "files=@documents/passport.jpg" \
  -F "files=@documents/trade_license.pdf" \
  -F "files=@documents/bank_statement.pdf" \
  -F "customer_id=customer-001" \
  -F "request_id=req-001-evaluation"
```

### Example Response
```json
{
  "request_id": "req-001-evaluation",
  "customer_id": "customer-001",
  "risk_score": 85,
  "risk_band": "LOW",
  "decision": "AUTO_APPROVE",
  "signals": {
    "document_completeness": 1,
    "identity_match": 1,
    "financial_strength": 0.85,
    "document_quality": 0.92
  },
  "confidence": 0.94,
  "timestamp": "2026-02-07T00:15:30.123Z"
}
```

## Configuration

### Risk Configuration (config/risk-config.yaml)

```yaml
# Risk scoring thresholds
thresholds:
  auto_approve: 90
  manual_review: 80
  auto_reject: 0

# Signal weights (must sum to 1.0)
weights:
  document_completeness: 0.25
  identity_match: 0.25
  financial_strength: 0.30
  document_quality: 0.20

# Document requirements
documents:
  required:
    - passport
    - trade_license
    - bank_statement
```

## Diagnostics

The system generates comprehensive diagnostic files in the `diagnostics/` folder for each request:

- **OCR Processing**: Text extraction details and confidence scores
- **Identity Matching**: Name validation results with similarity scores
- **Company Matching**: Business name verification across documents
- **Document Expiry**: Expiry date extraction and validation
- **Feature Extraction**: Complete feature calculation breakdown
- **Summary**: Overall request processing summary

## Testing

### Sample Documents

The repository includes sample documents in `assets/sample-documents/` for testing:

- `customer-001/` - High-risk profile
- `customer-002/` - Low-risk profile  
- `customer-003/` - Medium-risk profile
- `customer-004/` - High-risk profile
- `customer-005/` - Low-risk profile

### Test Command
```bash
curl -X POST http://localhost:3000/kyc/evaluate \
  -F "files=@assets/sample-documents/customer-003/passport/P_CR003.jpg" \
  -F "files=@assets/sample-documents/customer-003/trade_license/TL_CR003.pdf" \
  -F "files=@assets/sample-documents/customer-003/bank_statement/COMMERCIAL_BANK_OF_DUBAI(PSC)_medium.pdf" \
  -F "customer_id=customer-003" \
  -F "request_id=req-003-test"
```

## Development

### Project Structure

```
kyc-revent/
├── src/                      # Node.js API service
│   ├── controllers/          # Request handlers
│   ├── services/             # Business logic
│   ├── config/               # Configuration management
│   └── routes/               # API routes
├── ocr-service/              # Python OCR service
├── config/                   # YAML configuration files
├── assets/                   # Static assets
│   ├── sample-documents/     # Test documents
│   ├── generated_statements/ # Generated bank statements
│   └── logos/               # Company logos
├── diagnostics/              # Runtime diagnostic output
└── README.md
```

### Key Files

- `src/services/featureService.js` - Feature extraction logic
- `src/services/smartNameValidator.py` - Intelligent contextual name/company matching with spaCy NER
- `src/services/documentExpiryService.js` - Document expiry validation
- `src/services/diagnosticService.js` - Diagnostic logging system
- `config/risk-config.yaml` - Risk assessment configuration

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is proprietary software. All rights reserved.

## Support

For support and questions, please contact the development team or create an issue in the repository.