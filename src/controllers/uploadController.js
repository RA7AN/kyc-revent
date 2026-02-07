const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { evaluateKYC } = require('./kycController');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: async function (req, file, cb) {
    try {
      const customerName = req.body.name || 'unknown';
      const sanitizedName = customerName.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, '_');
      
      // Determine document category based on field name
      let category = '';
      switch (file.fieldname) {
        case 'passport':
          category = 'passport';
          break;
        case 'tradeLicense':
          category = 'trade_license';
          break;
        case 'bankStatement':
          category = 'bank_statement';
          break;
        default:
          category = file.fieldname;
      }
      
      // Store in Requests/{customer_name}/{document_category}/
      const uploadDir = path.join(__dirname, '../../Requests', sanitizedName, category);
      
      // Create directory if it doesn't exist
      await fs.mkdir(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      console.error('Error creating upload directory:', error);
      cb(error, null);
    }
  },
  filename: function (req, file, cb) {
    const timestamp = Date.now();
    const ext = path.extname(file.originalname);
    const originalName = path.basename(file.originalname, ext);
    
    cb(null, `${originalName}_${timestamp}${ext}`);
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: function (req, file, cb) {
    // Accept images and PDFs
    if (file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only images and PDF files are allowed'), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Upload endpoint
const uploadDocuments = async (req, res) => {
  try {
    console.log('Upload request received:', {
      body: req.body,
      files: req.files ? Object.keys(req.files) : 'no files'
    });

    // Validate required fields
    const { name, businessName, customer_id, request_id } = req.body;
    
    if (!name || !businessName) {
      return res.status(400).json({
        success: false,
        message: 'Name and business name are required'
      });
    }

    if (!customer_id || !request_id) {
      return res.status(400).json({
        success: false,
        message: 'Customer ID and Request ID are required'
      });
    }

    // Validate required files
    const requiredFiles = ['passport', 'tradeLicense', 'bankStatement'];
    const missingFiles = [];
    
    for (const fileType of requiredFiles) {
      if (!req.files || !req.files[fileType]) {
        missingFiles.push(fileType);
      }
    }
    
    if (missingFiles.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Missing required files: ${missingFiles.join(', ')}`
      });
    }

    // Prepare file paths for KYC evaluation
    const customerName = name.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, '_');
    const basePath = path.join(__dirname, '../../Requests', customerName);
    
    const filePaths = [];
    const uploadedFileInfo = {};
    
    for (const [fieldName, files] of Object.entries(req.files)) {
      if (files && files.length > 0) {
        const file = files[0];
        const fullPath = path.join(file.destination, file.filename);
        filePaths.push(fullPath);
        
        // Store file info for response
        uploadedFileInfo[fieldName] = {
          filename: file.filename,
          originalName: file.originalname,
          path: fullPath,
          size: file.size
        };
      }
    }

    console.log('Files uploaded to:', uploadedFileInfo);
    console.log('KYC evaluation will process:', filePaths);

    // Prepare files array in the format expected by kycController
    const filesForKyc = [];
    for (const [fieldName, files] of Object.entries(req.files)) {
      if (files && files.length > 0) {
        filesForKyc.push(files[0]); // Add the actual multer file object
      }
    }

    // Trigger KYC evaluation with proper request format
    const kycRequest = {
      body: {
        customerName: name,
        businessName: businessName,
        customer_id: customer_id,
        request_id: request_id,
        documents: filePaths
      },
      files: filesForKyc  // This is what kycController expects
    };

    // Create a response object for KYC evaluation
    let kycResult = null;
    let kycError = null;
    
    const mockRes = {
      json: (data) => { 
        console.log('KYC evaluation result:', data);
        kycResult = data; 
      },
      status: function(code) { 
        console.log('KYC evaluation status code:', code);
        this.statusCode = code; 
        return this; 
      }
    };

    try {
      // Call KYC evaluation
      await evaluateKYC(kycRequest, mockRes);
      
      if (!kycResult) {
        throw new Error('KYC evaluation did not return results');
      }

      // Return success response with KYC results
      res.json({
        success: true,
        message: 'Documents uploaded and KYC evaluation completed',
        customer: {
          name: name,
          businessName: businessName,
          customer_id: customer_id,
          request_id: request_id
        },
        uploadedFiles: uploadedFileInfo,
        filesPath: basePath,
        score: kycResult.score || 0,
        decision: kycResult.decision || 'PENDING',
        recommendations: kycResult.recommendations || [],
        details: kycResult.details || {},
        timestamp: new Date().toISOString()
      });

    } catch (kycEvalError) {
      console.error('KYC evaluation failed:', kycEvalError);
      
      // Even if KYC fails, files were uploaded successfully
      res.json({
        success: true,
        message: 'Documents uploaded successfully, but KYC evaluation encountered an issue',
        customer: {
          name: name,
          businessName: businessName
        },
        uploadedFiles: uploadedFileInfo,
        filesPath: basePath,
        score: 0,
        decision: 'MANUAL_REVIEW',
        recommendations: ['Please review documents manually due to processing error'],
        error: kycEvalError.message,
        timestamp: new Date().toISOString()
      });
    }

  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Upload failed'
    });
  }
};

module.exports = {
  upload,
  uploadDocuments
};