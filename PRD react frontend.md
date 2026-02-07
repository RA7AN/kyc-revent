---

`# PRD: Minimal Frontend for KYC Automation Module Demo (Revent)`

`## 1. Overview`

`### 1.1 Purpose`

`Build a minimal frontend that simulates Revent’s customer onboarding and KYC evaluation flow, integrating with the existing KYC Module API.`

`The frontend will:`

`- Accept customer name and business name`  
`- Automatically generate customer_id and request_id`  
`- Allow document upload`  
`- Trigger KYC evaluation API`  
`- Display decision outcome`  
`- Route user appropriately based on KYC decision`

`This frontend is intended for demonstration and validation purposes.`

`---`

`## 2. System Context`

`Architecture:`

User  
↓  
Frontend (this application)  
↓  
KYC Module API  
↓  
OCR → Feature Extraction → Risk Engine → Decision Engine  
↓  
JSON Response  
↓  
Frontend renders outcome and routes user

`The frontend is a stateless client.`

`---`

`## 3. User Flow`

`### 3.1 Primary Flow`

`Step 1: User opens onboarding page`

`Step 2: User enters:`

`- Full Name`  
`- Business Name`

`Step 3: System generates automatically:`

`- customer_id (derived from business name)`  
`- request_id (derived from user name + timestamp)`

`Step 4: User uploads:`

`- Passport`  
`- Trade License`  
`- Bank Statement`

`Step 5: User clicks:`

`Submit KYC Evaluation`

`Step 6: Frontend sends POST request to:`

POST /kyc/evaluate

`Step 7: API returns decision`

`Step 8: Frontend routes based on decision:`

`AUTO_APPROVE → show success and redirect to order page`    
`MANUAL_REVIEW → show manual review message`    
`AUTO_REJECT → show polite rejection message`  

`---`

`## 4. Identifier Generation Logic`

`### 4.1 customer_id Generation`

`Derived from business name.`

`Algorithm:`

`- Convert to uppercase`  
`- Remove special characters`  
`- Replace spaces with underscore`  
`- Prefix with "CUST_"`

`Example:`

Business Name: NATIONAL PEST CONTROL L.L.C

customer\_id:  
CUST\_NATIONAL\_PEST\_CONTROL\_LLC

`---`

`### 4.2 request_id Generation`

`Derived from:`

`- First 3 letters of user name`  
`- Current timestamp`

`Format:`

REQ\_\<NAME\_PREFIX\>\_\<TIMESTAMP\>

`Example:`

Name: Abdul Jawwad

request\_id:  
REQ\_ABD\_1707238492

`Timestamp format:`

`Unix timestamp or ISO numeric string.`

`---`

`## 5. Document Upload Requirements`

`Required uploads:`

`- Passport`  
`- Trade License`  
`- Bank Statement`

`Supported formats:`

`- PDF`  
`- JPG`  
`- PNG`

`Files must be included in multipart/form-data request.`

`---`

`## 6. API Integration`

`### Endpoint`

POST /kyc/evaluate

`Environment variable:`

VITE\_API\_BASE\_URL

`Example:`

http://localhost:3000/kyc/evaluate

`---`

`### Request Format`

`multipart/form-data`

`Fields:`

customer\_id  
request\_id

passport file  
trade\_license file  
bank\_statement file

`---`

`### Response Format`

`Example:`

{  
"risk\_score": 82,  
"risk\_band": "HIGH",  
"decision": "AUTO\_APPROVE",  
"confidence": 0.91  
}

`---`

`## 7. Decision Handling Logic`

`Frontend must interpret response decision field.`

`---`

`### Case 1: AUTO_APPROVE`

`Display message:`

KYC successful.

Your verification is complete and you may continue to place your order.

`Action:`

`Redirect to dummy order page:`

/order

`Delay:`

`1–2 seconds after success message display.`

`---`

`### Case 2: MANUAL_REVIEW`

`Display message:`

Your application is currently under review.

Our team will get in touch with you within 2 business days for further processing.

`Do NOT redirect.`

`---`

`### Case 3: AUTO_REJECT`

`Display message:`

We are currently at capacity and unable to onboard new customers at this time.

Please check back later.

`Do NOT redirect.`

`---`

`## 8. Pages Required`

`### Page 1: KYC Onboarding Page`

`URL:`

/

`Components:`

`- Name input`  
`- Business name input`  
`- Document upload fields`  
`- Submit button`

`---`

`### Page 2: Dummy Order Page`

`URL:`

/order

`Display:`

Welcome to Revent Ordering

This is a simulated order page.

KYC verification completed successfully.

`No further functionality required.`

`---`

`## 9. Frontend State Requirements`

`State variables:`

name  
business\_name

customer\_id  
request\_id

passport\_file  
trade\_license\_file  
bank\_statement\_file

loading\_state  
api\_response  
decision  
error\_state

`---`

`## 10. Loading Behavior`

`While API request is processing:`

`Display:`

Evaluating your documents...

`Disable submit button.`

`---`

`## 11. Error Handling`

`Display error if:`

`- API unavailable`  
`- Upload failed`  
`- Missing fields`

`Example message:`

Unable to complete KYC evaluation. Please try again.

`---`

`## 12. Technology Stack`

`Preferred:`

`- React (Vite)`  
`- Tailwind CSS`  
`- Fetch API`

`Deployment target:`

`- Vercel`

`Alternative acceptable:`

`- Plain HTML + JavaScript`

`---`

`## 13. Project Structure`

kyc-demo-frontend/

index.html

src/

main.jsx

pages/  
Onboarding.jsx  
Order.jsx

services/  
api.js

utils/  
generateCustomerId.js  
generateRequestId.js

`---`

`## 14. Acceptance Criteria`

`Frontend must:`

`- Accept name and business name`  
`- Generate identifiers automatically`  
`- Allow document upload`  
`- Successfully call KYC API`  
`- Display correct messages based on decision`  
`- Redirect correctly for AUTO_APPROVE`  
`- Remain deployable on Vercel`

`---`

`## 15. Definition of Done`

`Frontend is complete when:`

`- End-to-end KYC evaluation works`  
`- All decision outcomes handled correctly`  
`- Order page routing works`  
`- Demo-ready for submission video`

`---`

`## 16. Demo Readiness`

`Frontend must allow demonstration of:`

`- Successful onboarding (AUTO_APPROVE)`  
`- Manual review case`  
`- Rejection case`

`Simulating real customer onboarding flow.`

---

If you'd like, I can also generate a \*\*ready-to-deploy Vite \+ React frontend implementation that exactly matches this PRD and connects to your API immediately.

