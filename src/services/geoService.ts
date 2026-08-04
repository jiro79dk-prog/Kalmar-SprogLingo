/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface GeoLocationResult {
  ip: string;
  countryCode: string;
  countryName: string;
  isDenmark: boolean;
  isSimulated?: boolean;
  error?: string;
}

const GEO_STORAGE_KEY = 'kalmar_sproglingo_geo_result';
const GEO_BYPASS_KEY = 'kalmar_sproglingo_geo_bypass';
const GEO_SIMULATED_COUNTRY_KEY = 'kalmar_sproglingo_geo_simulated';

/**
 * Henter brugerens IP og land via offentlige GeoIP tjenester
 */
export async function checkUserGeoLocation(): Promise<GeoLocationResult> {
  // Check if admin/dev has set a simulated country
  const simulated = localStorage.getItem(GEO_SIMULATED_COUNTRY_KEY);
  if (simulated) {
    const isDK = simulated.toUpperCase() === 'DK';
    return {
      ip: '127.0.0.1 (Simuleret)',
      countryCode: simulated.toUpperCase(),
      countryName: isDK ? 'Danmark' : 'Udlandet (Simuleret)',
      isDenmark: isDK,
      isSimulated: true
    };
  }

  // NOTE: There used to be a `?bypass_geo=true` / `?admin=true` URL parameter here that
  // granted a permanent bypass with no password at all. That made the Denmark-only
  // restriction trivially defeatable by anyone who guessed the parameter name, so it has
  // been removed. The only way to set GEO_BYPASS_KEY now is the password-protected
  // "Admin / Udvikler Bypass Login" modal in GeoBlockedScreen, or the admin dashboard's
  // geo-fencing controls (both still client-side checks — see the password constants in
  // GeoBlockedScreen.tsx / AdminDashboard.tsx for the real-security caveat).
  if (localStorage.getItem(GEO_BYPASS_KEY) === 'true') {
    return {
      ip: 'Admin Bypass',
      countryCode: 'DK',
      countryName: 'Danmark (Admin Bypass)',
      isDenmark: true,
      isSimulated: true
    };
  }

  // Check cache in sessionStorage to prevent repeated external API requests
  try {
    const cached = sessionStorage.getItem(GEO_STORAGE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && typeof parsed.isDenmark === 'boolean') {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Kunne ikke læse geo-cache:', e);
  }

  // Fallback chain of GeoIP APIs
  const apis = [
    async () => {
      const res = await fetch('https://get.geojs.io/v1/ip/country.json');
      if (!res.ok) throw new Error('geojs failed');
      const data = await res.json();
      return {
        ip: data.ip || 'Ukendt IP',
        countryCode: (data.country || '').toUpperCase(),
        countryName: data.name || (data.country === 'DK' ? 'Danmark' : data.country)
      };
    },
    async () => {
      const res = await fetch('https://freeipapi.com/api/json');
      if (!res.ok) throw new Error('freeipapi failed');
      const data = await res.json();
      return {
        ip: data.ipAddress || 'Ukendt IP',
        countryCode: (data.countryCode || '').toUpperCase(),
        countryName: data.countryName || 'Ukendt'
      };
    },
    async () => {
      const res = await fetch('https://ipapi.co/json/');
      if (!res.ok) throw new Error('ipapi failed');
      const data = await res.json();
      return {
        ip: data.ip || 'Ukendt IP',
        countryCode: (data.country_code || '').toUpperCase(),
        countryName: data.country_name || 'Ukendt'
      };
    }
  ];

  for (const apiCall of apis) {
    try {
      const info = await apiCall();
      const isDenmark = info.countryCode === 'DK' || info.countryName.toLowerCase().includes('denmark') || info.countryName.toLowerCase().includes('danmark');
      
      const result: GeoLocationResult = {
        ip: info.ip,
        countryCode: info.countryCode,
        countryName: isDenmark ? 'Danmark' : info.countryName,
        isDenmark
      };

      sessionStorage.setItem(GEO_STORAGE_KEY, JSON.stringify(result));
      return result;
    } catch (err) {
      console.warn('GeoIP opslag fejlede for en udbyder, prøver næste...', err);
    }
  }

  // If all APIs fail, default to allowed for user experience or fallback to DK
  const fallbackResult: GeoLocationResult = {
    ip: 'Lokalt netværk',
    countryCode: 'DK',
    countryName: 'Danmark (Standard fallback)',
    isDenmark: true,
    error: 'GeoIP lookup var utilgængeligt, tillader adgang.'
  };
  return fallbackResult;
}

export function setSimulatedCountry(countryCode: string | null) {
  if (!countryCode) {
    localStorage.removeItem(GEO_SIMULATED_COUNTRY_KEY);
  } else {
    localStorage.setItem(GEO_SIMULATED_COUNTRY_KEY, countryCode.toUpperCase());
  }
  sessionStorage.removeItem(GEO_STORAGE_KEY);
}

export function getSimulatedCountry(): string | null {
  return localStorage.getItem(GEO_SIMULATED_COUNTRY_KEY);
}

export function setGeoBypass(enabled: boolean) {
  if (enabled) {
    localStorage.setItem(GEO_BYPASS_KEY, 'true');
  } else {
    localStorage.removeItem(GEO_BYPASS_KEY);
  }
  sessionStorage.removeItem(GEO_STORAGE_KEY);
}

export function isGeoBypassed(): boolean {
  return localStorage.getItem(GEO_BYPASS_KEY) === 'true';
}
