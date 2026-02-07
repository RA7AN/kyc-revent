-- KYC Configuration Database Schema
-- This replaces the YAML configuration with database-driven config

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Risk Configuration Table
CREATE TABLE IF NOT EXISTS risk_config (
    id SERIAL PRIMARY KEY,
    config_name VARCHAR(100) UNIQUE NOT NULL,
    config_version VARCHAR(20) DEFAULT '1.0',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Risk Thresholds Table
CREATE TABLE IF NOT EXISTS risk_thresholds (
    id SERIAL PRIMARY KEY,
    config_id INTEGER REFERENCES risk_config(id) ON DELETE CASCADE,
    threshold_name VARCHAR(50) NOT NULL, -- auto_approve, manual_review, auto_reject
    threshold_value INTEGER NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(config_id, threshold_name)
);

-- Signal Weights Table
CREATE TABLE IF NOT EXISTS signal_weights (
    id SERIAL PRIMARY KEY,
    config_id INTEGER REFERENCES risk_config(id) ON DELETE CASCADE,
    signal_name VARCHAR(50) NOT NULL, -- document_completeness, identity_match, etc.
    weight_value DECIMAL(3,2) NOT NULL CHECK (weight_value >= 0 AND weight_value <= 1),
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(config_id, signal_name)
);

-- Document Configuration Table
CREATE TABLE IF NOT EXISTS document_config (
    id SERIAL PRIMARY KEY,
    config_id INTEGER REFERENCES risk_config(id) ON DELETE CASCADE,
    document_type VARCHAR(50) NOT NULL, -- passport, trade_license, bank_statement
    is_required BOOLEAN DEFAULT true,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(config_id, document_type)
);

-- Regex Patterns Table
CREATE TABLE IF NOT EXISTS regex_patterns (
    id SERIAL PRIMARY KEY,
    config_id INTEGER REFERENCES risk_config(id) ON DELETE CASCADE,
    pattern_name VARCHAR(50) NOT NULL, -- passport_number, emirates_id, date, etc.
    pattern_value TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(config_id, pattern_name)
);

-- Financial Configuration Table
CREATE TABLE IF NOT EXISTS financial_config (
    id SERIAL PRIMARY KEY,
    config_id INTEGER REFERENCES risk_config(id) ON DELETE CASCADE,
    setting_name VARCHAR(50) NOT NULL, -- max_balance_reference, etc.
    setting_value TEXT NOT NULL, -- Can store numbers or JSON arrays for currency_symbols
    data_type VARCHAR(20) DEFAULT 'number', -- number, string, json_array
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(config_id, setting_name)
);

-- OCR Configuration Table
CREATE TABLE IF NOT EXISTS ocr_config (
    id SERIAL PRIMARY KEY,
    config_id INTEGER REFERENCES risk_config(id) ON DELETE CASCADE,
    setting_name VARCHAR(50) NOT NULL, -- min_confidence, timeout_ms
    setting_value TEXT NOT NULL,
    data_type VARCHAR(20) DEFAULT 'number',
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(config_id, setting_name)
);

-- Validation Rules Table
CREATE TABLE IF NOT EXISTS validation_config (
    id SERIAL PRIMARY KEY,
    config_id INTEGER REFERENCES risk_config(id) ON DELETE CASCADE,
    setting_name VARCHAR(50) NOT NULL, -- min_documents, max_documents, etc.
    setting_value TEXT NOT NULL,
    data_type VARCHAR(20) DEFAULT 'number', -- number, json_array
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(config_id, setting_name)
);

-- Configuration Change Log for Audit Trail
CREATE TABLE IF NOT EXISTS config_change_log (
    id SERIAL PRIMARY KEY,
    config_id INTEGER REFERENCES risk_config(id),
    table_name VARCHAR(50) NOT NULL,
    record_id INTEGER NOT NULL,
    change_type VARCHAR(20) NOT NULL, -- INSERT, UPDATE, DELETE
    old_values JSONB,
    new_values JSONB,
    changed_by VARCHAR(100),
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for better performance
CREATE INDEX idx_risk_config_active ON risk_config(is_active);
CREATE INDEX idx_risk_thresholds_config ON risk_thresholds(config_id);
CREATE INDEX idx_signal_weights_config ON signal_weights(config_id);
CREATE INDEX idx_document_config_config ON document_config(config_id);
CREATE INDEX idx_regex_patterns_config ON regex_patterns(config_id);
CREATE INDEX idx_financial_config_config ON financial_config(config_id);
CREATE INDEX idx_ocr_config_config ON ocr_config(config_id);
CREATE INDEX idx_validation_config_config ON validation_config(config_id);
CREATE INDEX idx_config_log_config ON config_change_log(config_id);
CREATE INDEX idx_config_log_time ON config_change_log(changed_at);

-- Create trigger function for automatic updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_risk_config_updated_at 
    BEFORE UPDATE ON risk_config 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();