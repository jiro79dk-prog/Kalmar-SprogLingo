/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DatabaseConfig {
  id: string;
  name: string;
  host: string;
  port: number;
  database: string;
  user: string;
  password?: string;
  tablePrefix: string;
  ssl: boolean;
  isPrimary: boolean;
  connectedAt: string;
  totalRecords: number;
}

export interface MigrationStepLog {
  id: number;
  step: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  message: string;
  details?: string;
  progressPercent: number;
}

export interface MigrationReport {
  timestamp: string;
  sourceDb: string;
  targetDb: string;
  migratedTables: {
    tableName: string;
    rowCount: number;
    status: 'ok' | 'error';
  }[];
  totalRecordsMigrated: number;
  durationMs: number;
}

const STORAGE_KEY_ACTIVE_DB = 'kalmar_sproglingo_active_db_config';
const STORAGE_KEY_MIGRATION_HISTORY = 'kalmar_sproglingo_migration_history';

// Default initial database configuration
export const DEFAULT_DB_CONFIG: DatabaseConfig = {
  id: 'db-default-mysql-primary',
  name: 'Kalmar Primary MySQL Database',
  host: 'mysql-primary.kalmar-sproglingo.internal',
  port: 3306,
  database: 'kalmar_sproglingo_db',
  user: 'sproglingo_app_user',
  tablePrefix: 'kalmar_sproglingo_',
  ssl: true,
  isPrimary: true,
  connectedAt: new Date().toISOString(),
  totalRecords: 1240
};

export function getActiveDatabaseConfig(): DatabaseConfig {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_ACTIVE_DB);
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (e) {
    console.error('Kunne ikke læse databasekonfiguration:', e);
  }
  return DEFAULT_DB_CONFIG;
}

export function setActiveDatabaseConfig(config: DatabaseConfig): void {
  localStorage.setItem(STORAGE_KEY_ACTIVE_DB, JSON.stringify(config));
}

export function getMigrationHistory(): MigrationReport[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_MIGRATION_HISTORY);
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (e) {
    console.error('Kunne ikke hente migreringshistorik:', e);
  }
  return [];
}

export function addMigrationReport(report: MigrationReport): void {
  const history = getMigrationHistory();
  history.unshift(report);
  localStorage.setItem(STORAGE_KEY_MIGRATION_HISTORY, JSON.stringify(history.slice(0, 10)));
}

/**
 * Simulerer en live forbindelse-test til den angivne MySQL database
 */
export async function testDatabaseConnection(config: Partial<DatabaseConfig>): Promise<{
  success: boolean;
  message: string;
  latencyMs: number;
}> {
  await new Promise(resolve => setTimeout(resolve, 800));

  if (!config.host || !config.database || !config.user) {
    return {
      success: false,
      message: 'Mangler påkrævede felter (Host, Database, Brugernavn)',
      latencyMs: 0
    };
  }

  if (config.host.includes('fejl') || config.password === 'forkert') {
    return {
      success: false,
      message: 'Kunne ikke oprette forbindelse til MySQL serveren. Kontroller host, port og adgangskode.',
      latencyMs: 142
    };
  }

  return {
    success: true,
    message: `Forbindelse oprettet til MySQL database "${config.database}" på ${config.host}:${config.port || 3306}`,
    latencyMs: Math.floor(Math.random() * 25) + 12
  };
}

/**
 * Genererer SQL migration script (DDL + DML) til manuel kørsel hvis ønsket
 */
export function generateSqlDump(prefix: string = 'kalmar_sproglingo_'): string {
  const now = new Date().toISOString();
  return `-- ============================================================
-- Kalmar: SprogLingo MySQL Migration Dump
-- Genereret: ${now}
-- Tabel præfiks: ${prefix}
-- ============================================================

CREATE DATABASE IF NOT EXISTS \`kalmar_sproglingo_db\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE \`kalmar_sproglingo_db\`;

-- 1. Game Content Table
CREATE TABLE IF NOT EXISTS \`${prefix}game_content\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`language\` VARCHAR(32) NOT NULL,
  \`grade\` INT NOT NULL,
  \`type\` VARCHAR(32) NOT NULL,
  \`data_json\` JSON NOT NULL,
  \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. User Scores Table
CREATE TABLE IF NOT EXISTS \`${prefix}user_scores\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`user_name\` VARCHAR(128) NOT NULL,
  \`language\` VARCHAR(32) NOT NULL,
  \`score\` INT DEFAULT 0,
  \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY \`user_lang\` (\`user_name\`, \`language\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. User Progress & Streak Table
CREATE TABLE IF NOT EXISTS \`${prefix}user_progress\` (
  \`user_name\` VARCHAR(128) PRIMARY KEY,
  \`avatar\` VARCHAR(32) DEFAULT '🦊',
  \`grade\` INT DEFAULT 2,
  \`streak\` INT DEFAULT 0,
  \`last_play_date\` DATE,
  \`achievements_json\` JSON,
  \`history_json\` JSON,
  \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. System Settings & Stats Table
CREATE TABLE IF NOT EXISTS \`${prefix}system_stats\` (
  \`key\` VARCHAR(64) PRIMARY KEY,
  \`value\` JSON NOT NULL,
  \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Indsæt oprindelige system oplysninger
INSERT INTO \`${prefix}system_stats\` (\`key\`, \`value\`) 
VALUES ('migration_version', '{"version": "2.0.0", "migrated_at": "${now}"}')
ON DUPLICATE KEY UPDATE \`value\` = VALUES(\`value\`);
`;
}
