import { useState } from 'react'
import './App.css'
import { API_URLS } from './config/api'

function App() {
  const [formData, setFormData] = useState({
    name: '',
    businessName: '',
    passport: null,
    tradeLicense: null,
    bankStatement: null
  })
  
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitStatus, setSubmitStatus] = useState(null)
  const [progressStep, setProgressStep] = useState('')
  const [progress, setProgress] = useState(0)
  const [currentView, setCurrentView] = useState('form') // 'form', 'orders'

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleFileChange = (e, documentType) => {
    const file = e.target.files[0]
    setFormData(prev => ({
      ...prev,
      [documentType]: file
    }))
  }

  const updateProgress = (step, progressValue) => {
    setProgressStep(step)
    setProgress(progressValue)
  }

  const getResultMessage = (decision) => {
    const normalizedDecision = decision?.toUpperCase().replace('_', '');
    
    switch (normalizedDecision) {
      case 'AUTOAPPROVE':
      case 'AUTO_APPROVE':
        return {
          type: 'success',
          message: 'Congratulations! Your KYC was completed successfully.',
          showOrderButton: true
        };
      case 'MANUALREVIEW':
      case 'MANUAL_REVIEW':
        return {
          type: 'info',
          message: 'Thank you for submitting the KYC application. We have received the necessary documents and our team will get back to you in 48 hours with the next steps. Thank you for choosing Revent!'
        };
      case 'AUTOREJECT':
      case 'AUTO_REJECT':
        return {
          type: 'warning',
          message: 'Thank you for submitting the KYC application. We have received the necessary documents but we are at capacity at this time. Please reach out to us at care@revent.com to proceed further.'
        };
      default:
        return {
          type: 'info',
          message: 'Thank you for submitting your KYC application. We are processing your documents and will get back to you soon.'
        };
    }
  }

  const handlePlaceOrder = () => {
    setCurrentView('orders')
  }

  const handleBackToForm = () => {
    setCurrentView('form')
    setSubmitStatus(null)
    setFormData({
      name: '',
      businessName: '',
      passport: null,
      tradeLicense: null,
      bankStatement: null
    })
    document.querySelectorAll('input[type="file"]').forEach(input => {
      input.value = ''
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    // Basic validation
    if (!formData.name || !formData.businessName) {
      setSubmitStatus({ type: 'error', message: 'Please fill in all required fields' })
      return
    }
    
    if (!formData.passport || !formData.tradeLicense || !formData.bankStatement) {
      setSubmitStatus({ type: 'error', message: 'Please upload all three required documents' })
      return
    }

    setIsSubmitting(true)
    setSubmitStatus(null)
    setProgress(0)

    try {
      updateProgress('Preparing documents...', 10)
      
      // Generate unique IDs
      const customerId = `CUST_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      const requestId = `REQ_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      
      const formDataToSend = new FormData()
      formDataToSend.append('name', formData.name)
      formDataToSend.append('businessName', formData.businessName)
      formDataToSend.append('customer_id', customerId)
      formDataToSend.append('request_id', requestId)
      formDataToSend.append('passport', formData.passport)
      formDataToSend.append('tradeLicense', formData.tradeLicense)
      formDataToSend.append('bankStatement', formData.bankStatement)

      updateProgress('Uploading documents...', 25)

      const response = await fetch(API_URLS.KYC_UPLOAD, {
        method: 'POST',
        body: formDataToSend
      })

      updateProgress('Processing documents with OCR...', 50)
      
      // Simulate progress steps since we don't have real-time feedback from backend
      setTimeout(() => updateProgress('Analyzing document authenticity...', 65), 1000)
      setTimeout(() => updateProgress('Calculating risk scores...', 80), 2000)
      setTimeout(() => updateProgress('Finalizing KYC evaluation...', 95), 3000)

      if (response.ok) {
        const result = await response.json()
        updateProgress('Completed!', 100)
        
        const resultMessage = getResultMessage(result.decision)
        setSubmitStatus({ 
          ...resultMessage,
          result: result,
          customerName: formData.name
        })
        
        // Don't reset form immediately for approved cases (user might want to place order)
        if (!resultMessage.showOrderButton) {
          // Reset form on success for non-approved cases
          setFormData({
            name: '',
            businessName: '',
            passport: null,
            tradeLicense: null,
            bankStatement: null
          })
          
          // Reset file inputs
          document.querySelectorAll('input[type="file"]').forEach(input => {
            input.value = ''
          })
        }
      } else {
        const error = await response.json()
        setSubmitStatus({ 
          type: 'error', 
          message: error.message || 'Upload failed. Please try again.' 
        })
      }
    } catch (error) {
      console.error('Upload error:', error)
      setSubmitStatus({ 
        type: 'error', 
        message: 'Network error. Please check if the backend is running.' 
      })
    } finally {
      setIsSubmitting(false)
      setProgress(0)
      setProgressStep('')
    }
  }

  return (
    <div className="kyc-container">
      {currentView === 'form' ? (
        <>
          <div className="kyc-header">
            <h1>KYC Document Upload</h1>
            <p>Please provide your information and upload the required documents for verification</p>
          </div>

          <form onSubmit={handleSubmit} className="kyc-form">
            <div className="form-section">
              <h2>Personal Information</h2>
              <div className="form-group">
                <label htmlFor="name">Full Name *</label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="Enter your full name"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="businessName">Business Name *</label>
                <input
                  type="text"
                  id="businessName"
                  name="businessName"
                  value={formData.businessName}
                  onChange={handleInputChange}
                  placeholder="Enter your business name"
                  required
                />
              </div>
            </div>

            <div className="form-section">
              <h2>Required Documents</h2>
              
              <div className="form-group">
                <label htmlFor="passport">Passport Copy *</label>
                <input
                  type="file"
                  id="passport"
                  accept="image/*,.pdf"
                  onChange={(e) => handleFileChange(e, 'passport')}
                  required
                />
                {formData.passport && (
                  <span className="file-selected">✓ {formData.passport.name}</span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="tradeLicense">Trade License *</label>
                <input
                  type="file"
                  id="tradeLicense"
                  accept="image/*,.pdf"
                  onChange={(e) => handleFileChange(e, 'tradeLicense')}
                  required
                />
                {formData.tradeLicense && (
                  <span className="file-selected">✓ {formData.tradeLicense.name}</span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="bankStatement">Bank Statement *</label>
                <input
                  type="file"
                  id="bankStatement"
                  accept="image/*,.pdf"
                  onChange={(e) => handleFileChange(e, 'bankStatement')}
                  required
                />
                {formData.bankStatement && (
                  <span className="file-selected">✓ {formData.bankStatement.name}</span>
                )}
              </div>
            </div>

            {isSubmitting && (
              <div className="progress-container">
                <div className="progress-header">
                  <h3>Processing KYC Application</h3>
                  <p>{progressStep}</p>
                </div>
                <div className="progress-bar">
                  <div 
                    className="progress-fill" 
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
                <div className="progress-percentage">{progress}%</div>
              </div>
            )}

            {submitStatus && !isSubmitting && (
              <div className={`status-message ${submitStatus.type}`}>
                <div className="result-icon">
                  {submitStatus.type === 'success' && '🎉'}
                  {submitStatus.type === 'info' && 'ℹ️'}
                  {submitStatus.type === 'warning' && '⚠️'}
                  {submitStatus.type === 'error' && '❌'}
                </div>
                <h3>{submitStatus.customerName && `Hello ${submitStatus.customerName}!`}</h3>
                <p>{submitStatus.message}</p>
                
                {submitStatus.showOrderButton && (
                  <div className="action-buttons">
                    <button 
                      type="button"
                      className="place-order-btn"
                      onClick={handlePlaceOrder}
                    >
                      Place Order
                    </button>
                  </div>
                )}
              </div>
            )}

            {!submitStatus && (
              <button 
                type="submit" 
                className="submit-btn"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Processing...' : 'Submit KYC Application'}
              </button>
            )}
          </form>
        </>
      ) : (
        <div className="orders-page">
          <div className="kyc-header">
            <h1>Place Your Order</h1>
            <p>Welcome! Your KYC has been approved. You can now place orders with us.</p>
          </div>
          
          <div className="orders-content">
            <div className="order-section">
              <h2>Available Services</h2>
              <div className="service-cards">
                <div className="service-card">
                  <h3>Business Banking</h3>
                  <p>Open a business account with competitive rates and comprehensive features.</p>
                  <button className="service-btn">Get Started</button>
                </div>
                
                <div className="service-card">
                  <h3>Trade Finance</h3>
                  <p>Access trade finance solutions to support your import/export operations.</p>
                  <button className="service-btn">Learn More</button>
                </div>
                
                <div className="service-card">
                  <h3>Investment Services</h3>
                  <p>Explore investment opportunities tailored for your business needs.</p>
                  <button className="service-btn">Explore</button>
                </div>
              </div>
              
              <div className="back-section">
                <button 
                  type="button"
                  className="back-btn"
                  onClick={handleBackToForm}
                >
                  ← Back to KYC Form
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
