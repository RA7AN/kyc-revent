-- Insert default configuration data
-- This migrates the existing YAML config to PostgreSQL

-- Insert main configuration
INSERT INTO risk_config (config_name, config_version, is_active) VALUES 
('default_risk_config', '1.0', true);

-- Get the config ID for foreign key references
-- In a real migration script, you would get this dynamically
-- For now, assuming it will be ID 1

-- Insert risk thresholds (from YAML)
INSERT INTO risk_thresholds (config_id, threshold_name, threshold_value, description) VALUES 
(1, 'auto_approve', 90, 'Score >= 90 → AUTO_APPROVE'),
(1, 'manual_review', 80, 'Score >= 80 → MANUAL_REVIEW'),
(1, 'auto_reject', 0, 'Score < 80 → AUTO_REJECT');

-- Insert signal weights (from YAML - must sum to 1.0)
INSERT INTO signal_weights (config_id, signal_name, weight_value, description) VALUES 
(1, 'document_completeness', 0.25, '25% - Ratio of required docs uploaded'),
(1, 'identity_match', 0.25, '25% - Identity verification across docs'),
(1, 'financial_strength', 0.30, '30% - Normalized financial capacity'),
(1, 'document_quality', 0.20, '20% - Average OCR confidence scores');

-- Insert required documents
INSERT INTO document_config (config_id, document_type, is_required, description) VALUES 
(1, 'passport', true, 'Valid passport document'),
(1, 'emirates_id', false, 'UAE Emirates ID (alternative to passport)'),
(1, 'trade_license', true, 'UAE trade license document'),
(1, 'bank_statement', true, 'Bank statement for financial verification');

-- Insert regex patterns (from YAML)
INSERT INTO regex_patterns (config_id, pattern_name, pattern_value, description) VALUES 
(1, 'passport_number', '[A-Z][0-9]{7}', 'Pattern for passport number validation'),
(1, 'emirates_id', '\\d{3}-\\d{4}-\\d{7}-\\d{1}', 'Pattern for Emirates ID validation'),
(1, 'date', '\\d{2}/\\d{2}/\\d{4}', 'Pattern for DD/MM/YYYY date format'),
(1, 'bank_balance', '\\b(\\d{4,6})\\b(?=\\s|$)', 'Balance amounts: 4-6 digits at word boundaries'),
(1, 'amount', '\\d{1,3}(,\\d{3})*', 'Pattern for comma-separated amounts');

-- Insert financial configuration
INSERT INTO financial_config (config_id, setting_name, setting_value, data_type, description) VALUES 
(1, 'max_balance_reference', '100000', 'number', 'Amount considered as max (1.0) financial strength'),
(1, 'currency_symbols', '["AED", "USD", "EUR"]', 'json_array', 'Supported currency symbols');

-- Insert OCR configuration
INSERT INTO ocr_config (config_id, setting_name, setting_value, data_type, description) VALUES 
(1, 'min_confidence', '0.5', 'number', 'Minimum OCR confidence threshold'),
(1, 'timeout_ms', '30000', 'number', 'OCR processing timeout in milliseconds');

-- Insert validation rules
INSERT INTO validation_config (config_id, setting_name, setting_value, data_type, description) VALUES 
(1, 'min_documents', '1', 'number', 'Minimum number of documents required'),
(1, 'max_documents', '10', 'number', 'Maximum number of documents allowed'),
(1, 'max_file_size_mb', '30', 'number', 'Maximum file size in megabytes'),
(1, 'allowed_mime_types', '["image/jpeg", "image/png", "application/pdf", "text/plain"]', 'json_array', 'Allowed MIME types for uploads');

-- Verify the data
SELECT 'Risk Thresholds' as table_name, COUNT(*) as record_count FROM risk_thresholds WHERE config_id = 1
UNION ALL
SELECT 'Signal Weights', COUNT(*) FROM signal_weights WHERE config_id = 1  
UNION ALL
SELECT 'Document Config', COUNT(*) FROM document_config WHERE config_id = 1
UNION ALL
SELECT 'Regex Patterns', COUNT(*) FROM regex_patterns WHERE config_id = 1
UNION ALL
SELECT 'Financial Config', COUNT(*) FROM financial_config WHERE config_id = 1
UNION ALL
SELECT 'OCR Config', COUNT(*) FROM ocr_config WHERE config_id = 1
UNION ALL
SELECT 'Validation Config', COUNT(*) FROM validation_config WHERE config_id = 1;