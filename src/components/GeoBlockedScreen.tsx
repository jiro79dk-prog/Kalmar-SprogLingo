/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ShieldAlert, RefreshCw, Lock, MapPin, Globe2, CheckCircle2 } from 'lucide-react';
import { GeoLocationResult, setGeoBypass, setSimulatedCountry } from '../services/geoService';

// NOTE: This is a client-side-only check for a static app with no backend. Anyone can read
// this value out of the shipped JS bundle (or the public GitHub source, if it's ever
// hardcoded), so it stops casual access but is NOT real security. Set a real value via the
// GEO_BYPASS_PASSWORD env var (see .env.example) rather than relying on the fallback below,
// and don't use this to gate anything actually sensitive — that needs a server-side check.
const GEO_BYPASS_PASSWORD = process.env.GEO_BYPASS_PASSWORD || 'sprog2026';

interface GeoBlockedScreenProps {
  geoInfo: GeoLocationResult;
  onRetry: () => void;
  isDarkMode?: boolean;
}

export const GeoBlockedScreen: React.FC<GeoBlockedScreenProps> = ({
  geoInfo,
  onRetry,
  isDarkMode = false
}) => {
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [adminError, setAdminError] = useState('');

  const handleAdminBypassSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPassword === GEO_BYPASS_PASSWORD) {
      setGeoBypass(true);
      setSimulatedCountry('DK');
      onRetry();
    } else {
      setAdminError('Forkert adgangskode');
    }
  };

  return (
    <div className={`min-h-screen flex items-center justify-center p-4 relative overflow-hidden ${
      isDarkMode ? 'bg-slate-950 text-white' : 'bg-slate-50 text-slate-900'
    }`}>
      {/* Subtle Background Glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-red-400/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-80 h-80 bg-indigo-400/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className={`max-w-lg w-full rounded-3xl p-8 md:p-10 border shadow-2xl relative z-10 text-center ${
          isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-100'
        }`}
      >
        {/* Danish Flag Badge */}
        <div className="mx-auto w-20 h-20 bg-red-600 rounded-3xl p-1 shadow-xl shadow-red-200/50 flex items-center justify-center relative mb-6">
          <div className="w-full h-full bg-red-600 rounded-2xl relative overflow-hidden border-2 border-white/20 flex items-center justify-center">
            {/* Dannebrog white cross */}
            <div className="absolute left-[30%] top-0 bottom-0 w-2.5 bg-white" />
            <div className="absolute top-[40%] left-0 right-0 h-2.5 bg-white" />
          </div>
          <div className="absolute -bottom-2 -right-2 p-1.5 bg-slate-900 text-white rounded-xl shadow-md border border-slate-700">
            <Lock size={14} className="text-red-400" />
          </div>
        </div>

        <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 bg-red-50 text-red-600 rounded-full border border-red-100 inline-block mb-3">
          Geografisk Adgangsbegrænsning
        </span>

        <h1 className={`text-2xl md:text-3xl font-black mb-3 ${isDarkMode ? 'text-white' : 'text-indigo-950'}`}>
          Kun Adgang fra Danmark 🇩🇰
        </h1>

        <p className="text-xs md:text-sm font-medium text-slate-500 mb-6 leading-relaxed">
          Spillene på <strong>Kalmar: SprogLingo</strong> er konfigureret til udelukkende at være tilgængelige for brugere i Danmark.
        </p>

        {/* Location Detection Details Box */}
        <div className={`p-4 rounded-2xl border text-left text-xs mb-6 space-y-2 ${
          isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-100'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-slate-400 font-bold flex items-center gap-1.5">
              <Globe2 size={14} className="text-indigo-500" />
              Detekteret Land:
            </span>
            <span className="font-mono font-bold text-red-500 flex items-center gap-1">
              {geoInfo.countryName} ({geoInfo.countryCode || 'Udlandet'})
            </span>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200/50 pt-2">
            <span className="text-slate-400 font-bold flex items-center gap-1.5">
              <MapPin size={14} className="text-indigo-500" />
              IP Adresse:
            </span>
            <span className="font-mono text-slate-600 font-bold">
              {geoInfo.ip}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          <button
            onClick={onRetry}
            className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-lg shadow-indigo-100 transition-all flex items-center justify-center gap-2"
          >
            <RefreshCw size={16} />
            Genindlæs Placering (Prøv Igen)
          </button>

          <button
            onClick={() => setShowAdminModal(true)}
            className={`w-full py-3 rounded-2xl font-bold text-xs transition-all ${
              isDarkMode 
                ? 'text-slate-400 hover:text-white bg-slate-800/50 hover:bg-slate-800' 
                : 'text-slate-500 hover:text-indigo-900 bg-slate-100 hover:bg-slate-200/80'
            }`}
          >
            Admin / Udvikler Bypass Login
          </button>
        </div>

        {/* Admin Bypass Modal */}
        {showAdminModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className={`w-full max-w-sm p-6 rounded-3xl border shadow-2xl text-left ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white text-slate-900'
              }`}
            >
              <h3 className="text-base font-black mb-1">Admin Bypass Login</h3>
              <p className="text-xs text-slate-400 mb-4">Indtast admin adgangskode for at omgå geografisk spærring for denne session.</p>

              <form onSubmit={handleAdminBypassSubmit} className="space-y-4">
                <div>
                  <input
                    type="password"
                    value={adminPassword}
                    onChange={(e) => {
                      setAdminPassword(e.target.value);
                      setAdminError('');
                    }}
                    placeholder="Adgangskode (f.eks. sprog2026)"
                    className={`w-full p-3.5 rounded-2xl border text-sm font-bold outline-none ${
                      isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                    }`}
                  />
                  {adminError && <p className="text-xs text-red-500 font-bold mt-1.5 ml-1">{adminError}</p>}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAdminModal(false)}
                    className="flex-1 py-3 text-xs font-bold text-slate-400 hover:text-slate-600"
                  >
                    Annuller
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 bg-indigo-600 text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-md"
                  >
                    Lås op
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
