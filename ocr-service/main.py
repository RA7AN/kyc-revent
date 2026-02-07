from fastapi import FastAPI, File, UploadFile, HTTPException
from paddleocr import PaddleOCR
import uvicorn
import tempfile
import os
from PIL import Image
import logging
import fitz  # PyMuPDF for PDF processing

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="KYC OCR Service", version="1.0.0")

# Initialize PaddleOCR for basic text extraction
ocr = PaddleOCR(lang='en')

# Disable PP-StructureV3 to avoid heavy model downloads (>2GB)
# Use PyMuPDF + basic OCR for PDFs instead
HAS_STRUCTURE = False
logger.info("💡 Using lightweight PyMuPDF + PaddleOCR for PDF processing")

@app.get("/")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "service": "KYC OCR Service"}

@app.post("/ocr/process")
async def process_document(file: UploadFile = File(...)):
    """
    Process uploaded document and extract text using OCR
    
    Returns:
    {
        "text": "extracted text",
        "confidence_avg": 0.95
    }
    """
    try:
        # Log the content type for debugging
        logger.info(f"File content type: {file.content_type}")
        logger.info(f"File name: {file.filename}")
        
        # Validate file type by extension (more reliable than content_type)
        allowed_extensions = ['.jpg', '.jpeg', '.png', '.pdf', '.txt']
        file_ext = os.path.splitext(file.filename)[1].lower()
        
        if file_ext not in allowed_extensions:
            raise HTTPException(
                status_code=400, 
                detail=f"File type not supported. Allowed: {', '.join(allowed_extensions)}"
            )
        
        # Create temporary file
        with tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(file.filename)[1]) as temp_file:
            # Save uploaded file
            content = await file.read()
            temp_file.write(content)
            temp_file_path = temp_file.name
        
        logger.info(f"Processing file: {file.filename}")
        
        # Use different processing based on file type
        is_pdf = file.filename.lower().endswith('.pdf')
        
        if is_pdf:
            # Use PyMuPDF + basic OCR for PDF processing (lightweight approach)
            logger.info(f"📄 Using PyMuPDF + OCR for PDF: {file.filename}")
            
            # Try to extract text directly from PDF first
            pdf_document = fitz.open(temp_file_path)
            direct_text = ""
            
            for page_num in range(pdf_document.page_count):
                page = pdf_document[page_num]
                page_text = page.get_text()
                if page_text.strip():
                    direct_text += page_text + " "
            
            pdf_document.close()
            
            if direct_text.strip():
                # PDF has extractable text
                logger.info(f"📝 Extracted {len(direct_text)} chars of direct text from PDF")
                extracted_text = [direct_text.strip()]
                confidence_scores = [0.95]  # High confidence for direct text extraction
            else:
                # PDF is image-based, convert to images and use OCR
                logger.info("🖼️  PDF appears to be image-based, using OCR on rendered pages")
                pdf_document = fitz.open(temp_file_path)
                all_text = []
                all_scores = []
                
                for page_num in range(min(pdf_document.page_count, 5)):  # Limit to 5 pages to avoid timeout
                    page = pdf_document[page_num]
                    # Convert page to image
                    pix = page.get_pixmap(matrix=fitz.Matrix(2, 2))  # 2x zoom for better OCR
                    img_data = pix.tobytes("png")
                    
                    # Save as temp image file for OCR
                    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as temp_img:
                        temp_img.write(img_data)
                        temp_img_path = temp_img.name
                    
                    try:
                        # Run OCR on the page image
                        page_result = ocr.predict(temp_img_path)
                        
                        if page_result and len(page_result) > 0:
                            page_data = page_result[0]
                            if isinstance(page_data, dict) and 'rec_texts' in page_data:
                                page_texts = page_data['rec_texts']
                                page_scores = page_data['rec_scores']
                                all_text.extend(page_texts)
                                all_scores.extend(page_scores)
                            elif isinstance(page_data, list):
                                for item in page_data:
                                    if len(item) == 2:
                                        bbox, (text, confidence) = item
                                        all_text.append(text)
                                        all_scores.append(confidence)
                    
                    finally:
                        # Clean up temp image
                        os.unlink(temp_img_path)
                
                pdf_document.close()
                extracted_text = all_text
                confidence_scores = all_scores
                
                logger.info(f"🔍 OCR extracted {len(extracted_text)} text segments from {page_num + 1} pages")
            
            result = extracted_text  # Set result for the rest of the processing logic
        else:
            # Use basic PaddleOCR for images
            logger.info(f"🖼️  Using basic OCR for: {file.filename}")
            result = ocr.predict(temp_file_path)
        
        # Debug: Log the result structure
        logger.info(f"OCR result type: {type(result)}")
        if result:
            logger.info(f"Result length: {len(result)}")
            if len(result) > 0:
                logger.info(f"First result type: {type(result[0])}")
                if isinstance(result[0], dict):
                    logger.info(f"Dictionary keys: {list(result[0].keys())}")
        
        # Extract text and confidence scores
        # Initialize only if not already set by PDF processing
        if not is_pdf:
            extracted_text = []
            confidence_scores = []
        
        # Handle different result formats
        if is_pdf:
            # PDF processing already handled above - extracted_text and confidence_scores are set
            logger.info(f"📊 PDF processing complete: {len(extracted_text)} text segments")
                    
        elif result and len(result) > 0:
            # Basic PaddleOCR format (working well for images)
            page_result = result[0]
            
            # Check if it's the new dictionary format (PaddleOCR 3.x)
            if isinstance(page_result, dict) or hasattr(page_result, 'keys'):
                # Extract text and scores from the dictionary format
                if hasattr(page_result, 'get'):
                    rec_texts = page_result.get('rec_texts', [])
                    rec_scores = page_result.get('rec_scores', [])
                elif 'rec_texts' in page_result and 'rec_scores' in page_result:
                    rec_texts = page_result['rec_texts']
                    rec_scores = page_result['rec_scores']
                else:
                    logger.warning(f"Dictionary format but missing rec_texts/rec_scores. Available keys: {list(page_result.keys())}")
                    rec_texts, rec_scores = [], []
                
                if rec_texts and rec_scores:
                    extracted_text = rec_texts
                    confidence_scores = rec_scores
                    
                    logger.info(f"Found {len(extracted_text)} text segments")
                    for i, (text, score) in enumerate(zip(extracted_text[:5], confidence_scores[:5])):  # Log first 5
                        logger.info(f"Text {i}: '{text}' (confidence: {score:.3f})")
                else:
                    logger.warning("No rec_texts/rec_scores found in result")
                    # Try to extract from any available text fields
                    for key, value in (page_result.items() if hasattr(page_result, 'items') else []):
                        if 'text' in key.lower() and isinstance(value, list):
                            extracted_text.extend(value if isinstance(value, list) else [str(value)])
                            logger.info(f"Extracted texts from {key}: {len(extracted_text)} items")
                            
            elif isinstance(page_result, list):
                # Handle the old list format [bbox, (text, confidence)]
                logger.info(f"Processing page with {len(page_result)} text lines")
                
                for line_idx, line_result in enumerate(page_result):
                    if isinstance(line_result, (list, tuple)) and len(line_result) == 2:
                        bbox, (text, confidence) = line_result
                        extracted_text.append(text)
                        confidence_scores.append(confidence)
                        logger.debug(f"Line {line_idx}: '{text}' (confidence: {confidence:.3f})")
                    else:
                        logger.warning(f"Unexpected line result format: {line_result}")
            else:
                logger.warning(f"Unexpected page result type: {type(page_result)}")
        else:
            logger.warning("No OCR results found")
        
        # Join all text and calculate average confidence
        full_text = " ".join(extracted_text)
        confidence_avg = sum(confidence_scores) / len(confidence_scores) if confidence_scores else 0.0
        
        # Cleanup temporary file
        os.unlink(temp_file_path)
        
        logger.info(f"OCR completed. Text length: {len(full_text)}, Avg confidence: {confidence_avg:.3f}")
        
        return {
            "text": full_text,
            "confidence_avg": round(confidence_avg, 3)
        }
        
    except Exception as e:
        # Cleanup temp file if it exists
        if 'temp_file_path' in locals():
            try:
                os.unlink(temp_file_path)
            except:
                pass
        
        logger.error(f"OCR processing error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"OCR processing failed: {str(e)}")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)