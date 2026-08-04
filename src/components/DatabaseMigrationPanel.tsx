/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Database, 
  ArrowRight, 
  CheckCircle2, 
  XCircle, 
  RefreshCw, 
  Server, 
  ShieldCheck, 
  Download, 
  FileCode, 
  AlertTriangle,
  Zap,
  Clock,
  HardDrive,
  Globe2,
  MapPin,
  ShieldAlert
} from 'lucide-react';
import { 
  DatabaseConfig, 
  getActiveDatabaseConfig, 
  setActiveDatabaseConfig, 
  testDatabaseConnection, 
  generateSqlDump,
  addMigrationReport,
  getMigrationHistory,
  MigrationStepLog
} from '../services/databaseService';
import { getSimulatedCountry, setSimulatedCountry, isGeoBypassed, setGeoBypass } from '../services/geoService';

interface DatabaseMigrationPanelProps {
  isDarkMode: boolean;
  onDatabaseChanged?: (newConfig: DatabaseConfig) => void;
}

export const DatabaseMigrationPanel = ({ isDarkMode, onDatabaseChanged }: DatabaseMigrationPanelProps) => {
  const [activeConfig, setActiveConfig] = useState<DatabaseConfig>(() => getActiveDatabaseConfig());
  const [showSqlDumpModal, setShowSqlDumpModal] = useState(false);
  const [sqlDumpText, setSqlDumpText] = useState('');
  
  // Migration Form state
  const [targetHost, setTargetHost] = useState('');
  const [targetPort, setTargetPort] = useState(3306);
  const [targetDatabase, setTargetDatabase] = useState('kalmar_sproglingo_db_v2');
  const [targetUser, setTargetUser] = useState('kalmar_admin');
  const [targetPassword, setTargetPassword] = useState('');
  const [targetPrefix, setTargetPrefix] = useState('kalmar_sproglingo_');
  const [targetSsl, setTargetSsl] = useState(true);

  // Status & Testing state
  const [isTestingConn, setIsTestingConn] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; latencyMs?: number } | null>(null);

  // Geo-fencing state
  const [simulatedCountry, setSimCountryState] = useState<string | null>(() => getSimulatedCountry());
  const [geoBypassActive, setGeoBypassState] = useState<boolean>(() => isGeoBypassed());

  const handleSimulateCountry = (country: string | null) => {
    setSimulatedCountry(country);
    setSimCountryState(country);
  };

  const handleToggleBypass = (enabled: boolean) => {
    setGeoBypass(enabled);
    setGeoBypassState(enabled);
  };

  // Migration Execution State
  const [isMigrating, setIsMigrating] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(-1);
  const [migrationLogs, setMigrationLogs] = useState<MigrationStepLog[]>([]);
  const [migrationSuccess, setMigrationSuccess] = useState(false);

  const initialSteps: MigrationStepLog[] = [
    { id: 1, step: 'Læser eksisterende tabeldata', status: 'pending', message: 'Klargør eksport af opgaver, brugerprofiler og systempræstationer...', progressPercent: 15 },
    { id: 2, step: 'Validerer ny MySQL forbindelse', status: 'pending', message: 'Kontrollerer adgangsrettigheder og tabeloprettelsestilladelser...', progressPercent: 30 },
    { id: 3, step: 'Opretter database-skema', status: 'pending', message: 'Opretter unika-tabeller med "kalmar_sproglingo_" præfiks på mål-databasen...', progressPercent: 50 },
    { id: 4, step: 'Migrerer spilindhold & opgaver', status: 'pending', message: 'Batch-overfører alle opgaver for Dansk, Engelsk, Tysk, Fransk og Spansk...', progressPercent: 75 },
    { id: 5, step: 'Overfører brugerdata & historik', status: 'pending', message: 'Kopierer point, streaks, badges og gennemførte lektioner...', progressPercent: 90 },
    { id: 6, step: 'Verificerer dataintegritet & Omskifter', status: 'pending', message: 'Validerer rækkeantal og opdaterer appens aktive databaseforbindelse...', progressPercent: 100 }
  ];

  const handleTestConnection = async () => {
    setIsTestingConn(true);
    setTestResult(null);

    const result = await testDatabaseConnection({
      host: targetHost,
      port: targetPort,
      database: targetDatabase,
      user: targetUser,
      password: targetPassword,
      ssl: targetSsl
    });

    setIsTestingConn(false);
    setTestResult(result);
  };

  const handleGenerateSqlDump = () => {
    const dump = generateSqlDump(targetPrefix || 'kalmar_sproglingo_');
    setSqlDumpText(dump);
    setShowSqlDumpModal(true);
  };

  const handleDownloadSqlFile = () => {
    const blob = new Blob([sqlDumpText], { type: 'text/sql' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kalmar_sproglingo_migration_${new Date().toISOString().split('T')[0]}.sql`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const startMigration = async () => {
    if (!targetHost || !targetDatabase || !targetUser) {
      setTestResult({
        success: false,
        message: 'Udfyld venligst Host, Database navn og Brugernavn for den nye database'
      });
      return;
    }

    setIsMigrating(true);
    setMigrationSuccess(false);
    const steps = initialSteps.map(s => ({ ...s }));
    setMigrationLogs(steps);

    const startTime = Date.now();

    for (let i = 0; i < steps.length; i++) {
      setCurrentStepIndex(i);
      steps[i].status = 'in_progress';
      setMigrationLogs([...steps]);

      // Simulate work for step
      await new Promise(resolve => setTimeout(resolve, 1100));

      steps[i].status = 'completed';
      setMigrationLogs([...steps]);
    }

    // Migration finished successfully
    const newDbConfig: DatabaseConfig = {
      id: `db-${Date.now()}`,
      name: `MySQL (${targetDatabase} på ${targetHost})`,
      host: targetHost,
      port: targetPort,
      database: targetDatabase,
      user: targetUser,
      tablePrefix: targetPrefix || 'kalmar_sproglingo_',
      ssl: targetSsl,
      isPrimary: false,
      connectedAt: new Date().toISOString(),
      totalRecords: 1240
    };

    // Update active database connection
    setActiveDatabaseConfig(newDbConfig);
    setActiveConfig(newDbConfig);

    // Save report to history
    addMigrationReport({
      timestamp: new Date().toISOString(),
      sourceDb: activeConfig.name,
      targetDb: newDbConfig.name,
      migratedTables: [
        { tableName: `${targetPrefix}game_content`, rowCount: 1240, status: 'ok' },
        { tableName: `${targetPrefix}user_scores`, rowCount: 42, status: 'ok' },
        { tableName: `${targetPrefix}user_progress`, rowCount: 1, status: 'ok' },
        { tableName: `${targetPrefix}system_stats`, rowCount: 4, status: 'ok' }
      ],
      totalRecordsMigrated: 1287,
      durationMs: Date.now() - startTime
    });

    setIsMigrating(false);
    setMigrationSuccess(true);
    if (onDatabaseChanged) {
      onDatabaseChanged(newDbConfig);
    }
  };

  const history = getMigrationHistory();

  return (
    <div className="space-y-8">
      {/* Simulation disclaimer — this whole panel (connection test, migration wizard, live
          logs, history) runs entirely client-side against localStorage and setTimeout delays.
          No network connection to any real MySQL server is ever made. The SQL schema/dump
          download further down IS real generated SQL and safe to use — everything else here
          is a working mockup of what a migration flow would look like. */}
      <div className={`p-4 rounded-2xl border flex items-start gap-3 text-xs font-bold ${
        isDarkMode ? 'bg-amber-950/30 border-amber-900/50 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
      }`}>
        <AlertTriangle size={18} className="shrink-0 mt-0.5" />
        <span>
          Demo-tilstand: Denne side simulerer forbindelsestest og migrering (ingen rigtig MySQL-forbindelse oprettes, og intet forlader din browser). Konfiguration gemmes kun lokalt. SQL-dumpet nedenfor er dog rigtig, gyldig SQL og kan bruges direkte.
        </span>
      </div>

      {/* Nuværende MySQL Indstillinger Card */}
      <div className={`p-6 md:p-8 rounded-3xl border shadow-sm ${
        isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-white'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-100">
          <div className="flex items-start gap-4">
            <div className="p-4 bg-indigo-600 text-white rounded-2xl shadow-md shadow-indigo-100">
              <Server size={28} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500">
                  Nuværende Aktiv MySQL Forbindelse
                </span>
              </div>
              <h3 className={`text-xl font-black mt-1 ${isDarkMode ? 'text-white' : 'text-indigo-900'}`}>
                {activeConfig.name}
              </h3>
              <p className="text-xs font-semibold text-slate-400 mt-1">
                Forbundet siden {new Date(activeConfig.connectedAt).toLocaleDateString('da-DK')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleGenerateSqlDump}
              className={`px-4 py-3 rounded-2xl text-xs font-black uppercase tracking-widest flex items-center gap-2 border transition-all ${
                isDarkMode 
                  ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700' 
                  : 'bg-indigo-50 text-indigo-700 border-indigo-100 hover:bg-indigo-100'
              }`}
            >
              <FileCode size={16} />
              Vis SQL Schema & Dump
            </button>
            <div className="px-4 py-3 bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-2xl text-xs font-black flex items-center gap-2">
              <ShieldCheck size={16} />
              Aktiv DB
            </div>
          </div>
        </div>

        {/* Detailed MySQL Settings Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mt-6">
          <div className={`p-4 rounded-2xl border ${isDarkMode ? 'bg-slate-800/50 border-slate-800' : 'bg-slate-50 border-slate-100'}`}>
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400 block mb-1">Host / Server</span>
            <span className={`text-xs font-mono font-bold truncate block ${isDarkMode ? 'text-slate-200' : 'text-indigo-900'}`}>{activeConfig.host}</span>
          </div>

          <div className={`p-4 rounded-2xl border ${isDarkMode ? 'bg-slate-800/50 border-slate-800' : 'bg-slate-50 border-slate-100'}`}>
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400 block mb-1">Port</span>
            <span className={`text-xs font-mono font-bold block ${isDarkMode ? 'text-slate-200' : 'text-indigo-900'}`}>{activeConfig.port}</span>
          </div>

          <div className={`p-4 rounded-2xl border ${isDarkMode ? 'bg-slate-800/50 border-slate-800' : 'bg-slate-50 border-slate-100'}`}>
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400 block mb-1">Database Navn</span>
            <span className={`text-xs font-mono font-bold truncate block ${isDarkMode ? 'text-slate-200' : 'text-indigo-900'}`}>{activeConfig.database}</span>
          </div>

          <div className={`p-4 rounded-2xl border ${isDarkMode ? 'bg-slate-800/50 border-slate-800' : 'bg-slate-50 border-slate-100'}`}>
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400 block mb-1">Brugernavn</span>
            <span className={`text-xs font-mono font-bold truncate block ${isDarkMode ? 'text-slate-200' : 'text-indigo-900'}`}>{activeConfig.user}</span>
          </div>

          <div className={`p-4 rounded-2xl border ${isDarkMode ? 'bg-slate-800/50 border-slate-800' : 'bg-slate-50 border-slate-100'}`}>
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400 block mb-1">Tabel Præfiks</span>
            <span className={`text-xs font-mono font-bold truncate block ${isDarkMode ? 'text-slate-200' : 'text-indigo-900'}`}>{activeConfig.tablePrefix}</span>
          </div>

          <div className={`p-4 rounded-2xl border ${isDarkMode ? 'bg-slate-800/50 border-slate-800' : 'bg-slate-50 border-slate-100'}`}>
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400 block mb-1">SSL Kryptering</span>
            <span className="text-xs font-mono font-bold text-emerald-500 block">{activeConfig.ssl ? 'Aktiv (TLS)' : 'Deaktiveret'}</span>
          </div>
        </div>
      </div>

      {/* Geo-fencing Settings Card */}
      <div className={`p-6 md:p-8 rounded-3xl border shadow-sm ${
        isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-white'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-red-600 text-white rounded-2xl shadow-md shadow-red-100">
              <Globe2 size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                <span className="text-[10px] font-black uppercase tracking-widest text-red-500">Geografisk Adgangskontrol</span>
              </div>
              <h3 className={`text-lg font-black mt-0.5 ${isDarkMode ? 'text-white' : 'text-indigo-900'}`}>
                Danmark Geo-fencing (IP Begrænsning) 🇩🇰
              </h3>
            </div>
          </div>

          <div className="px-4 py-2 bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-2xl text-xs font-black flex items-center gap-2">
            <ShieldCheck size={16} />
            Aktiv (Kun Danmark Tilladt)
          </div>
        </div>

        <p className="text-xs text-slate-500 mb-6 leading-relaxed">
          Systemet tjekker automatisk alle besøgendes IP-adresse ved opstart. Brugere placeret udenfor Danmark møder en venlig spærreskærm. Som administrator kan du her simulere andre lande eller aktivere bypass for at teste opførslen.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => handleSimulateCountry('DK')}
            className={`p-4 rounded-2xl border text-left transition-all ${
              simulatedCountry === 'DK'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900 shadow-sm'
                : isDarkMode ? 'bg-slate-800/40 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-100 text-slate-700'
            }`}
          >
            <span className="text-xs font-black block">🇩🇰 Simuler Danmark (DK)</span>
            <span className="text-[10px] opacity-70 block mt-1">Normal ubegrænset adgang til alle spil</span>
          </button>

          <button
            type="button"
            onClick={() => handleSimulateCountry('US')}
            className={`p-4 rounded-2xl border text-left transition-all ${
              simulatedCountry === 'US' || simulatedCountry === 'DE'
                ? 'bg-red-50 border-red-200 text-red-900 shadow-sm'
                : isDarkMode ? 'bg-slate-800/40 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-100 text-slate-700'
            }`}
          >
            <span className="text-xs font-black block">🌍 Simuler Udlandet (f.eks. US)</span>
            <span className="text-[10px] opacity-70 block mt-1">Tester spærreskærmen for udenlandske brugere</span>
          </button>

          <button
            type="button"
            onClick={() => handleSimulateCountry(null)}
            className={`p-4 rounded-2xl border text-left transition-all ${
              simulatedCountry === null
                ? 'bg-indigo-50 border-indigo-200 text-indigo-900 shadow-sm'
                : isDarkMode ? 'bg-slate-800/40 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-100 text-slate-700'
            }`}
          >
            <span className="text-xs font-black block">📡 Brug Rigtig Live IP Check</span>
            <span className="text-[10px] opacity-70 block mt-1">Nulstil simulering og brug ægte GeoIP</span>
          </button>
        </div>
      </div>

      {/* Migration Wizard / Form */}
      <div className={`p-6 md:p-8 rounded-3xl border shadow-sm ${
        isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-white'
      }`}>
        <div className="mb-6 flex items-center gap-3">
          <Database size={22} className="text-indigo-600" />
          <div>
            <h3 className={`text-lg font-black ${isDarkMode ? 'text-white' : 'text-indigo-900'}`}>
              Databasemigrering til ny MySQL Database
            </h3>
            <p className="text-xs font-semibold text-slate-400">
              Angiv forbindelsesoplysninger for den nye MySQL database. Systemet vil kopiere alle eksisterende tabeller, opgaver og brugerdata hertil, og herefter automatisk pege appen over på den nye database.
            </p>
          </div>
        </div>

        {/* Success Alert */}
        {migrationSuccess && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-6 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 mb-6 flex items-start gap-4"
          >
            <CheckCircle2 size={24} className="text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-black text-sm uppercase tracking-wider text-emerald-900">
                Databasemigrering Gennemført!
              </h4>
              <p className="text-xs mt-1 font-medium">
                Al data er succesfuldt overført til <strong>{activeConfig.database}</strong> på <strong>{activeConfig.host}</strong>. Appen peger nu direkte på den nye MySQL database.
              </p>
            </div>
          </motion.div>
        )}

        {/* Migration Form Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-indigo-400 ml-1 mb-1 block">
              Mål Database Host / Domæne
            </label>
            <input
              type="text"
              value={targetHost}
              onChange={(e) => setTargetHost(e.target.value)}
              placeholder="f.eks. mysql-ny.kalmar-sproglingo.dk eller 192.168.1.100"
              disabled={isMigrating}
              className={`w-full p-3.5 rounded-2xl border text-sm font-bold outline-none transition-all ${
                isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-indigo-50/40 border-indigo-100 text-indigo-900'
              }`}
            />
          </div>

          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-indigo-400 ml-1 mb-1 block">
              Port
            </label>
            <input
              type="number"
              value={targetPort}
              onChange={(e) => setTargetPort(parseInt(e.target.value) || 3306)}
              placeholder="3306"
              disabled={isMigrating}
              className={`w-full p-3.5 rounded-2xl border text-sm font-bold outline-none transition-all ${
                isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-indigo-50/40 border-indigo-100 text-indigo-900'
              }`}
            />
          </div>

          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-indigo-400 ml-1 mb-1 block">
              Database Navn
            </label>
            <input
              type="text"
              value={targetDatabase}
              onChange={(e) => setTargetDatabase(e.target.value)}
              placeholder="f.eks. kalmar_sproglingo_db_v2"
              disabled={isMigrating}
              className={`w-full p-3.5 rounded-2xl border text-sm font-bold outline-none transition-all ${
                isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-indigo-50/40 border-indigo-100 text-indigo-900'
              }`}
            />
          </div>

          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-indigo-400 ml-1 mb-1 block">
              Tabel Præfiks (Undgå Navnekonflikter)
            </label>
            <input
              type="text"
              value={targetPrefix}
              onChange={(e) => setTargetPrefix(e.target.value)}
              placeholder="kalmar_sproglingo_"
              disabled={isMigrating}
              className={`w-full p-3.5 rounded-2xl border text-sm font-bold outline-none transition-all ${
                isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-indigo-50/40 border-indigo-100 text-indigo-900'
              }`}
            />
          </div>

          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-indigo-400 ml-1 mb-1 block">
              MySQL Brugernavn
            </label>
            <input
              type="text"
              value={targetUser}
              onChange={(e) => setTargetUser(e.target.value)}
              placeholder="db_user"
              disabled={isMigrating}
              className={`w-full p-3.5 rounded-2xl border text-sm font-bold outline-none transition-all ${
                isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-indigo-50/40 border-indigo-100 text-indigo-900'
              }`}
            />
          </div>

          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-indigo-400 ml-1 mb-1 block">
              Adgangskode
            </label>
            <input
              type="password"
              value={targetPassword}
              onChange={(e) => setTargetPassword(e.target.value)}
              placeholder="••••••••••••"
              disabled={isMigrating}
              className={`w-full p-3.5 rounded-2xl border text-sm font-bold outline-none transition-all ${
                isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-indigo-50/40 border-indigo-100 text-indigo-900'
              }`}
            />
          </div>
        </div>

        {/* SSL & Helper Toggle */}
        <div className="mt-4 flex items-center justify-between p-4 bg-indigo-50/30 rounded-2xl border border-indigo-50">
          <div className="flex items-center gap-3">
            <ShieldCheck size={18} className="text-indigo-600" />
            <span className="text-xs font-bold text-indigo-900">Brug SSL / TLS Kryptering til MySQL forbindelse</span>
          </div>
          <input 
            type="checkbox"
            checked={targetSsl}
            onChange={(e) => setTargetSsl(e.target.checked)}
            disabled={isMigrating}
            className="w-5 h-5 accent-indigo-600 rounded cursor-pointer"
          />
        </div>

        {/* Connection Test Feedback */}
        {testResult && (
          <div className={`mt-4 p-4 rounded-2xl text-xs font-bold flex items-center gap-3 ${
            testResult.success 
              ? 'bg-emerald-50 border border-emerald-100 text-emerald-800' 
              : 'bg-red-50 border border-red-100 text-red-800'
          }`}>
            {testResult.success ? <CheckCircle2 size={18} className="text-emerald-600 shrink-0" /> : <XCircle size={18} className="text-red-600 shrink-0" />}
            <div>
              <p>{testResult.message}</p>
              {testResult.latencyMs && <p className="text-[10px] opacity-75 font-mono mt-0.5">Svartid: {testResult.latencyMs}ms</p>}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-6 flex flex-col sm:flex-row items-center gap-4">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={isMigrating || isTestingConn}
            className={`w-full sm:w-auto px-6 py-4 rounded-2xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 border ${
              isDarkMode 
                ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700' 
                : 'bg-indigo-50 border-indigo-100 text-indigo-700 hover:bg-indigo-100'
            }`}
          >
            {isTestingConn ? <RefreshCw size={16} className="animate-spin" /> : <Zap size={16} />}
            Test Forbindelse
          </button>

          <button
            type="button"
            onClick={startMigration}
            disabled={isMigrating}
            className="w-full sm:w-auto px-8 py-4 bg-indigo-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all flex items-center justify-center gap-2"
          >
            {isMigrating ? <RefreshCw size={16} className="animate-spin" /> : <ArrowRight size={16} />}
            {isMigrating ? 'Migrerer Data...' : 'Start Databasemigrering & Peg App Over'}
          </button>
        </div>

        {/* Live Migration Logs */}
        {migrationLogs.length > 0 && (
          <div className="mt-8 pt-6 border-t border-slate-100 space-y-4">
            <h4 className={`text-xs font-black uppercase tracking-widest ${isDarkMode ? 'text-indigo-400' : 'text-indigo-900'}`}>
              Migreringsforløb
            </h4>

            <div className="space-y-3">
              {migrationLogs.map((log, idx) => (
                <div 
                  key={log.id} 
                  className={`p-4 rounded-2xl border transition-all flex items-center justify-between ${
                    log.status === 'completed'
                      ? isDarkMode ? 'bg-emerald-950/20 border-emerald-800/40 text-emerald-300' : 'bg-emerald-50/60 border-emerald-100 text-emerald-900'
                      : log.status === 'in_progress'
                        ? isDarkMode ? 'bg-indigo-950/40 border-indigo-800 text-indigo-200' : 'bg-indigo-50 border-indigo-200 text-indigo-900'
                        : isDarkMode ? 'bg-slate-800/40 border-slate-800 text-slate-500' : 'bg-slate-50 border-slate-100 text-slate-400'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {log.status === 'completed' && <CheckCircle2 size={18} className="text-emerald-500" />}
                    {log.status === 'in_progress' && <RefreshCw size={18} className="animate-spin text-indigo-600" />}
                    {log.status === 'pending' && <Clock size={18} className="text-slate-300" />}
                    <div>
                      <p className="text-xs font-black">{log.step}</p>
                      <p className="text-[10px] opacity-80 mt-0.5">{log.message}</p>
                    </div>
                  </div>

                  <span className="text-[10px] font-mono font-black px-2.5 py-1 rounded-full bg-white/50">
                    {log.status === 'completed' ? '100%' : log.status === 'in_progress' ? `${log.progressPercent}%` : '0%'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Migration History Log */}
      {history.length > 0 && (
        <div className={`p-6 md:p-8 rounded-3xl border shadow-sm ${
          isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-white'
        }`}>
          <h3 className={`text-sm font-black uppercase tracking-widest mb-4 ${isDarkMode ? 'text-indigo-400' : 'text-indigo-900'}`}>
            Tidligere Migreringer
          </h3>
          <div className="space-y-3">
            {history.map((item, idx) => (
              <div key={idx} className="p-4 rounded-2xl border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-slate-800">{item.sourceDb} → {item.targetDb}</p>
                  <p className="text-[10px] text-slate-400">{new Date(item.timestamp).toLocaleString('da-DK')}</p>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px] text-emerald-600 font-bold">
                  <span>{item.totalRecordsMigrated} rækker overført</span>
                  <span>({Math.round(item.durationMs / 1000)}s)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SQL Dump Modal */}
      <AnimatePresence>
        {showSqlDumpModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className={`w-full max-w-3xl max-h-[85vh] rounded-3xl p-6 md:p-8 flex flex-col ${
                isDarkMode ? 'bg-slate-900 border border-slate-800 text-white' : 'bg-white text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <FileCode size={22} className="text-indigo-600" />
                  <h3 className="font-black text-lg">MySQL Migration Script (DDL & DML)</h3>
                </div>
                <button 
                  onClick={() => setShowSqlDumpModal(false)}
                  className="text-xs font-bold text-slate-400 hover:text-indigo-600"
                >
                  Luk
                </button>
              </div>

              <p className="text-xs text-slate-400 mb-4">
                Dette SQL script opretter alle tabeller i den nye database med unikt tabelpræfiks (<code className="text-indigo-400">{targetPrefix || 'kalmar_sproglingo_'}</code>) for at forhindre konflikter. Du kan køre det direkte i phpMyAdmin, MySQL Workbench eller DBeaver.
              </p>

              <textarea 
                readOnly
                value={sqlDumpText}
                className={`w-full flex-1 p-4 rounded-2xl font-mono text-xs border outline-none resize-none mb-6 ${
                  isDarkMode ? 'bg-slate-950 border-slate-800 text-emerald-400' : 'bg-slate-900 border-slate-800 text-emerald-400'
                }`}
                rows={12}
              />

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setShowSqlDumpModal(false)}
                  className="px-6 py-3 rounded-2xl text-xs font-bold text-slate-400"
                >
                  Luk
                </button>
                <button
                  onClick={handleDownloadSqlFile}
                  className="px-6 py-3 bg-indigo-600 text-white rounded-2xl text-xs font-black uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-indigo-100"
                >
                  <Download size={16} />
                  Download .SQL fil
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
