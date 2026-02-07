const { Pool } = require('pg');
const path = require('path');
const fs = require('fs');

class DatabaseConfigService {
    constructor() {
        this.pool = new Pool({
            user: process.env.DB_USER || 'kyc_user',
            host: process.env.DB_HOST || 'localhost',
            database: process.env.DB_NAME || 'kyc_config_db',
            password: process.env.DB_PASSWORD,
            port: process.env.DB_PORT || 5432,
        });
        
        this.config = null; // Cache for configuration
        this.lastLoadTime = null;
        this.cacheTimeout = 5 * 60 * 1000; // 5 minutes
    }

    async getActiveConfig() {
        // Check if we need to reload config
        if (!this.config || !this.lastLoadTime || 
            (Date.now() - this.lastLoadTime) > this.cacheTimeout) {
            await this.loadConfiguration();
        }
        return this.config;
    }

    async loadConfiguration() {
        try {
            const client = await this.pool.connect();
            
            // Get active configuration ID
            const configResult = await client.query(
                'SELECT id, config_name FROM risk_config WHERE is_active = true LIMIT 1'
            );
            
            if (configResult.rows.length === 0) {
                throw new Error('No active configuration found');
            }
            
            const configId = configResult.rows[0].id;
            const configName = configResult.rows[0].config_name;
            
            // Load all configuration data
            const [
                thresholds,
                weights, 
                documents,
                patterns,
                financial,
                ocr,
                validation
            ] = await Promise.all([
                client.query('SELECT * FROM risk_thresholds WHERE config_id = $1', [configId]),
                client.query('SELECT * FROM signal_weights WHERE config_id = $1', [configId]),
                client.query('SELECT * FROM document_config WHERE config_id = $1', [configId]),
                client.query('SELECT * FROM regex_patterns WHERE config_id = $1', [configId]),
                client.query('SELECT * FROM financial_config WHERE config_id = $1', [configId]),
                client.query('SELECT * FROM ocr_config WHERE config_id = $1', [configId]),
                client.query('SELECT * FROM validation_config WHERE config_id = $1', [configId])
            ]);
            
            client.release();
            
            // Build configuration object
            this.config = {
                metadata: {
                    configId,
                    configName,
                    loadedAt: new Date().toISOString()
                },
                risk: {
                    thresholds: this.buildThresholds(thresholds.rows),
                    weights: this.buildWeights(weights.rows)
                },
                documents: this.buildDocuments(documents.rows),
                patterns: this.buildPatterns(patterns.rows),
                financial: this.buildConfig(financial.rows),
                ocr: this.buildConfig(ocr.rows),
                validation: this.buildConfig(validation.rows)
            };
            
            this.lastLoadTime = Date.now();
            
            console.log(`Configuration loaded: ${configName} (ID: ${configId})`);
            
        } catch (error) {
            console.error('Failed to load configuration from database:', error);
            throw error;
        }
    }

    buildThresholds(rows) {
        const thresholds = {};
        rows.forEach(row => {
            thresholds[row.threshold_name] = parseInt(row.threshold_value);
        });
        return thresholds;
    }

    buildWeights(rows) {
        const weights = {};
        rows.forEach(row => {
            weights[row.signal_name] = parseFloat(row.weight_value);
        });
        return weights;
    }

    buildDocuments(rows) {
        const documents = {
            required: [],
            optional: []
        };
        
        rows.forEach(row => {
            if (row.is_required) {
                documents.required.push(row.document_type);
            } else {
                documents.optional.push(row.document_type);
            }
        });
        
        return documents;
    }

    buildPatterns(rows) {
        const patterns = {};
        rows.forEach(row => {
            patterns[row.pattern_name] = row.pattern_value;
        });
        return patterns;
    }

    buildConfig(rows) {
        const config = {};
        rows.forEach(row => {
            let value = row.setting_value;
            
            // Parse based on data type
            switch (row.data_type) {
                case 'number':
                    value = parseFloat(value);
                    break;
                case 'boolean':
                    value = value.toLowerCase() === 'true';
                    break;
                case 'json_array':
                case 'json_object':
                    try {
                        value = JSON.parse(value);
                    } catch (e) {
                        console.warn(`Failed to parse JSON for ${row.setting_name}:`, value);
                    }
                    break;
                // 'string' remains as is
            }
            
            config[row.setting_name] = value;
        });
        return config;
    }

    // Method to update configuration (creates audit trail)
    async updateThreshold(thresholdName, newValue, updatedBy) {
        const client = await this.pool.connect();
        try {
            await client.query('BEGIN');
            
            // Get current config ID
            const configResult = await client.query(
                'SELECT id FROM risk_config WHERE is_active = true LIMIT 1'
            );
            const configId = configResult.rows[0].id;
            
            // Get old value for audit
            const oldResult = await client.query(
                'SELECT threshold_value FROM risk_thresholds WHERE config_id = $1 AND threshold_name = $2',
                [configId, thresholdName]
            );
            const oldValue = oldResult.rows[0]?.threshold_value;
            
            // Update threshold
            await client.query(
                'UPDATE risk_thresholds SET threshold_value = $1, updated_at = CURRENT_TIMESTAMP WHERE config_id = $2 AND threshold_name = $3',
                [newValue, configId, thresholdName]
            );
            
            // Log the change
            await client.query(
                'INSERT INTO config_change_log (config_id, table_name, field_name, old_value, new_value, changed_by, change_reason) VALUES ($1, $2, $3, $4, $5, $6, $7)',
                [configId, 'risk_thresholds', thresholdName, oldValue?.toString(), newValue.toString(), updatedBy, `Threshold update via API`]
            );
            
            await client.query('COMMIT');
            
            // Clear cache to force reload
            this.config = null;
            
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    // Method to get configuration history
    async getConfigHistory(limit = 50) {
        const result = await this.pool.query(
            'SELECT * FROM config_change_log ORDER BY changed_at DESC LIMIT $1',
            [limit]
        );
        return result.rows;
    }

    // Health check method
    async healthCheck() {
        try {
            const result = await this.pool.query('SELECT NOW()');
            return { 
                status: 'healthy', 
                timestamp: result.rows[0].now,
                configLoaded: !!this.config
            };
        } catch (error) {
            return { 
                status: 'unhealthy', 
                error: error.message 
            };
        }
    }

    // Cleanup method
    async close() {
        await this.pool.end();
    }
}

module.exports = DatabaseConfigService;