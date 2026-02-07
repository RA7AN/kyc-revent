#!/bin/bash

# OCR Service Setup and Run Script

echo "Setting up OCR service..."

# Create virtual environment if it doesn't exist
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
source venv/bin/activate

# Install dependencies
echo "Installing dependencies..."
pip install -r requirements.txt

echo "Starting OCR service on port 8000..."
echo "Access at: http://localhost:8000"
echo "Health check: http://localhost:8000/"
echo "OCR endpoint: POST http://localhost:8000/ocr/process"

# Start the service
python main.py