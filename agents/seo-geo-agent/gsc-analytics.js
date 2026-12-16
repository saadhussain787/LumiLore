/**
 * Google Search Console (GSC) Live Analytics Bridge
 * Queries Search Analytics API for real clicks, impressions, CTR, average position,
 * and "Striking Distance" queries (Position 11–35) for https://www.lumilore.ca/
 */

import fs from 'fs';
import { JWT } from '../../backend/src/node_modules/google-auth-library/build/src/index.js';
import { CONFIG } from './config.js';

const GSC_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const DEFAULT_SITE_URL = 'https://www.lumilore.ca/';

export class GscAnalytics {
  constructor(options = {}) {
    this.keyPath = options.keyPath || CONFIG.paths.googleKeyPath;
    this.siteUrl = options.siteUrl || DEFAULT_SITE_URL;
    this.credentials = null;
    this.jwtClient = null;
    this.loadCredentials();
  }

  loadCredentials() {
    try {
      if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
        this.credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
      } else if (fs.existsSync(this.keyPath)) {
        this.credentials = JSON.parse(fs.readFileSync(this.keyPath, 'utf8'));
      }
    } catch {
      this.credentials = null;
    }

    if (this.credentials?.client_email && this.credentials?.private_key) {
      this.jwtClient = new JWT({
        email: this.credentials.client_email,
        key: this.credentials.private_key,
        scopes: [GSC_SCOPE]
      });
    }
  }

  hasValidCredentials() {
    return Boolean(this.jwtClient && this.credentials?.client_email);
  }

  async _query(accessToken, body) {
    const endpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(this.siteUrl)}/searchAnalytics/query`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`GSC HTTP ${res.status}: ${errText.slice(0, 220)}`);
    }
    return res.json();
  }

  /**
   * Fetch live Search Console summary + top queries + striking distance opportunities
   * @param {Object} [options]
   * @param {number} [options.days=14]
   * @param {boolean} [options.dryRun=false]
   */
  async fetchPerformance({ days = 14, dryRun = false } = {}) {
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - days * 86400000);
    const fmt = d => d.toISOString().split('T')[0];

    if (dryRun || !this.hasValidCredentials()) {
      return {
        source: 'SIMULATED_GSC_FALLBACK',
        siteUrl: this.siteUrl,
        dateRange: { startDate: fmt(startDate), endDate: fmt(endDate) },
        totals: { clicks: 0, impressions: 110, ctr: 0, position: 31.8 },
        topQueries: [],
        strikingDistanceQueries: [],
        topPages: []
      };
    }

    try {
      const tokenRes = await this.jwtClient.getAccessToken();
      const accessToken = tokenRes.token;

      const [totalsData, queriesData, pagesData] = await Promise.all([
        this._query(accessToken, { startDate: fmt(startDate), endDate: fmt(endDate) }),
        this._query(accessToken, {
          startDate: fmt(startDate),
          endDate: fmt(endDate),
          dimensions: ['query'],
          rowLimit: 25
        }),
        this._query(accessToken, {
          startDate: fmt(startDate),
          endDate: fmt(endDate),
          dimensions: ['page'],
          rowLimit: 15
        })
      ]);

      const totalRow = totalsData.rows?.[0] || { clicks: 0, impressions: 0, ctr: 0, position: 0 };
      const topQueries = (queriesData.rows || []).map(r => ({
        query: r.keys[0],
        clicks: r.clicks,
        impressions: r.impressions,
        ctr: +(r.ctr * 100).toFixed(2),
        position: +r.position.toFixed(1)
      }));

      const strikingDistanceQueries = topQueries
        .filter(q => q.position >= 11 && q.position <= 40 && q.impressions >= 2)
        .sort((a, b) => b.impressions - a.impressions)
        .slice(0, 10);

      const topPages = (pagesData.rows || []).map(r => ({
        page: r.keys[0],
        clicks: r.clicks,
        impressions: r.impressions,
        ctr: +(r.ctr * 100).toFixed(2),
        position: +r.position.toFixed(1)
      }));

      return {
        source: 'LIVE_GSC',
        siteUrl: this.siteUrl,
        dateRange: { startDate: fmt(startDate), endDate: fmt(endDate) },
        totals: {
          clicks: totalRow.clicks || 0,
          impressions: totalRow.impressions || 0,
          ctr: +((totalRow.ctr || 0) * 100).toFixed(2),
          position: +(totalRow.position || 0).toFixed(1)
        },
        topQueries,
        strikingDistanceQueries,
        topPages
      };
    } catch (err) {
      return {
        source: 'GSC_ERROR_FALLBACK',
        error: err.message,
        siteUrl: this.siteUrl,
        dateRange: { startDate: fmt(startDate), endDate: fmt(endDate) },
        totals: { clicks: 0, impressions: 0, ctr: 0, position: 0 },
        topQueries: [],
        strikingDistanceQueries: [],
        topPages: []
      };
    }
  }
}

export default GscAnalytics;
