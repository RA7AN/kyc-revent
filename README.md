# KYC Automation Microservice

A stateless microservice for automated KYC (Know Your Customer) document processing and risk assessment using OCR technology and configurable YAML-based scoring.

## Architecture

- **Main Service**: Node.js Express API for KYC evaluation
- **OCR Service**: Python FastAPI service using PaddleOCR for document text extraction  
- **Configuration**: YAML-based configuration for all risk parameters and thresholds

## Quick Start

### 1. Start OCR Service

```bash
cd ocr-service
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
python main.py
```

The OCR service will start on `http://localhost:8000`

### 2. Start Main KYC Service

```bash
# In project root
npm install
npm start
```

The main service will start on `http://localhost:3000`

## API Endpoints

### Health Check
```http
GET /health
```

### Configuration
```http
GET /config
```

### KYC Evaluation
```http
POST /kyc/evaluate
Content-Type: multipart/form-data

{
  "document": [file],
  "document_type": "passport|drivers_license|national_id",
  "financial_score": 85
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "decision": "AUTO_APPROVE|MANUAL_REVIEW|REJECT",
    "risk_score": 88,
    "risk_band": "low",
    "signals": {
      "document_completeness": 0.9,
      "identity_match": 0.85,
      "financial_strength": 0.85,
      "document_quality": 0.8
    },
    "extracted_text": "...",
    "timestamp": "2024-02-06T18:43:00.000Z"
  }
}
```

## Configuration

All risk parameters are configured in [config/risk-config.yaml](config/risk-config.yaml):

- **Thresholds**: Auto-approval (>90), Manual review (≥80)
- **Weights**: Document completeness (25%), Identity match (25%), Financial strength (30%), Document quality (20%)
- **Validation Rules**: Regex patterns for document validation
- **Risk Bands**: Score ranges for low/medium/high risk classification

## Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
NODE_ENV=development
PORT=3000
OCR_SERVICE_URL=http://localhost:8000
MAX_FILE_SIZE=10485760
ALLOWED_FILE_TYPES=image/jpeg,image/png,application/pdf
CONFIG_PATH=config/risk-config.yaml
```

## Testing

Test the pipeline with a document:

```bash
curl -X POST http://localhost:3000/kyc/evaluate \
  -F "document=@/path/to/test-document.jpg" \
  -F "document_type=passport" \
  -F "financial_score=85"
```

## Project Structure

```
├── src/
│   ├── app.js                 # Express server
│   ├── config/
│   │   └── configManager.js   # YAML configuration loader
│   ├── controllers/
│   │   └── kycController.js   # KYC endpoints
│   ├── routes/
│   │   └── kyc.js            # Route definitions
│   └── services/
│       ├── featureService.js  # Feature extraction
│       ├── scoringService.js  # Risk scoring engine
│       └── decisionService.js # Decision logic
├── ocr-service/
│   ├── main.py               # FastAPI OCR service
│   └── requirements.txt      # Python dependencies
├── config/
│   └── risk-config.yaml      # Risk configuration
└── package.json
```

## Dependencies

- Node.js ≥18.0.0
- Python ≥3.8 (for OCR service)
- PaddleOCR models (auto-downloaded on first run)