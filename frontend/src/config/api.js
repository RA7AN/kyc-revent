// API Configuration
const API_CONFIG = {
  BASE_URL: import.meta.env.VITE_API_URL || 'http://localhost:3000',
  ENDPOINTS: {
    KYC_UPLOAD: '/api/kyc/upload',
    KYC_HEALTH: '/api/kyc/health',
    KYC_CONFIG: '/api/kyc/config'
  },
  TIMEOUT: 30000 // 30 seconds for file uploads
}

// Helper function to build full URL
export const buildApiUrl = (endpoint) => {
  return `${API_CONFIG.BASE_URL}${endpoint}`
}

// Export individual URLs for convenience
export const API_URLS = {
  KYC_UPLOAD: buildApiUrl(API_CONFIG.ENDPOINTS.KYC_UPLOAD),
  KYC_HEALTH: buildApiUrl(API_CONFIG.ENDPOINTS.KYC_HEALTH),
  KYC_CONFIG: buildApiUrl(API_CONFIG.ENDPOINTS.KYC_CONFIG)
}

export default API_CONFIG