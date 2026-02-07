# PostgreSQL Setup Instructions for KYC Configuration Database

## 1. Install PostgreSQL

### macOS (using Homebrew):
```bash
# Install PostgreSQL
brew install postgresql

# Start PostgreSQL service
brew services start postgresql

# Or start manually
pg_ctl -D /opt/homebrew/var/postgres start
```

### Alternative: PostgreSQL.app for macOS
1. Download from https://postgresapp.com/
2. Install and open the app
3. Click "Initialize" to create a new server

## 2. Create Database and User

```bash
# Connect to PostgreSQL as superuser
psql postgres

# Create user and database
CREATE USER kyc_user WITH PASSWORD 'your_secure_password';
CREATE DATABASE kyc_config_db OWNER kyc_user;

# Grant privileges
GRANT ALL PRIVILEGES ON DATABASE kyc_config_db TO kyc_user;

# Connect to the new database
\c kyc_config_db

# Grant schema privileges (important for table creation)
GRANT ALL ON SCHEMA public TO kyc_user;

# Exit
\q
```

## 3. Create Environment Variables

Create a `.env` file in your project root:

```bash
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=kyc_config_db
DB_USER=kyc_user
DB_PASSWORD=your_secure_password

# Existing environment variables...
PYTHON_SERVICE_URL=http://localhost:8000
```

## 4. Execute Database Schema

```bash
# Connect as kyc_user
psql -h localhost -U kyc_user -d kyc_config_db

# Execute schema creation
\i database/schema.sql

# Verify tables were created
\dt

# Execute data seeding
\i database/seed_data.sql

# Verify data was inserted
SELECT table_name, record_count FROM (
    SELECT 'Risk Thresholds' as table_name, COUNT(*) as record_count FROM risk_thresholds WHERE config_id = 1
    UNION ALL
    SELECT 'Signal Weights', COUNT(*) FROM signal_weights WHERE config_id = 1  
    UNION ALL
    SELECT 'Document Config', COUNT(*) FROM document_config WHERE config_id = 1
) as verification;

# Exit
\q
```

## 5. Test Database Connection

Test your setup by running this simple script:

```bash
node -e "
const { Pool } = require('pg');
const pool = new Pool({
    user: 'kyc_user',
    host: 'localhost',
    database: 'kyc_config_db',
    password: 'your_secure_password',
    port: 5432,
});

pool.query('SELECT COUNT(*) FROM risk_config', (err, result) => {
    if (err) {
        console.error('Connection failed:', err);
    } else {
        console.log('✅ Database connection successful!');
        console.log('Risk configs found:', result.rows[0].count);
    }
    pool.end();
});
"
```

## 6. Verify Configuration Service

Test the DatabaseConfigService:

```bash
node -e "
require('dotenv').config();
const DatabaseConfigService = require('./src/services/databaseConfigService');

async function test() {
    const dbService = new DatabaseConfigService();
    
    try {
        const health = await dbService.healthCheck();
        console.log('Health check:', health);
        
        const config = await dbService.getActiveConfig();
        console.log('✅ Configuration loaded successfully!');
        console.log('Thresholds:', config.risk.thresholds);
        console.log('Weights:', config.risk.weights);
        
        await dbService.close();
    } catch (error) {
        console.error('❌ Error:', error.message);
    }
}

test();
"
```

## 7. PostgreSQL Useful Commands

```bash
# Connect to database
psql -h localhost -U kyc_user -d kyc_config_db

# List all tables
\dt

# Describe a table structure
\d risk_thresholds

# Show all configurations
SELECT * FROM risk_config;

# Show current thresholds
SELECT threshold_name, threshold_value, description FROM risk_thresholds WHERE config_id = 1;

# Show signal weights (should sum to 1.0)
SELECT signal_name, weight_value FROM signal_weights WHERE config_id = 1 ORDER BY weight_value DESC;

# Check configuration changes log
SELECT * FROM config_change_log ORDER BY changed_at DESC LIMIT 10;

# Exit PostgreSQL
\q
```

## 8. Troubleshooting

### Connection Issues:
- Check PostgreSQL is running: `brew services list | grep postgresql`
- Verify user exists: `psql postgres -c "\du"`
- Check database exists: `psql postgres -c "\l"`

### Permission Issues:
```sql
-- Connect as superuser and fix permissions
psql postgres
GRANT ALL ON SCHEMA public TO kyc_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO kyc_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO kyc_user;
```

### Reset Database:
```bash
# Drop and recreate if needed
psql postgres
DROP DATABASE kyc_config_db;
CREATE DATABASE kyc_config_db OWNER kyc_user;
```

## Next Steps

After completing this setup:

1. Update your main application to use DatabaseConfigService instead of YAML
2. Migrate existing configuration data
3. Test the new database-driven configuration
4. Update documentation

The DatabaseConfigService provides:
- ✅ Automatic configuration caching (5-minute timeout)
- ✅ Audit trail for all changes
- ✅ Health check endpoints
- ✅ Dynamic configuration updates
- ✅ Backward compatibility with existing code structure