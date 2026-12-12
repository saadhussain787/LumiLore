/**
 * LumiLore Technologies // Cold Outreach State & Compliance Manager
 *
 * Manages GTA prospect deduplication (by domain and email), cooldown windows,
 * CASL/CAN-SPAM suppression (opt-outs & bounces), and daily send caps.
 */

import fs from 'fs';
import path from 'path';
import { CONFIG } from './config.js';

export function normalizeDomain(input = '') {
  return String(input)
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '');
}

export function normalizeEmail(email = '') {
  return String(email).trim().toLowerCase();
}

export function extractDomainFromEmail(email = '') {
  const parts = normalizeEmail(email).split('@');
  return parts.length === 2 ? normalizeDomain(parts[1]) : '';
}

export function isValidDeliverableEmail(email = '', blockedDomains = []) {
  const normalized = normalizeEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return false;
  const domain = extractDomainFromEmail(normalized);
  if (!domain) return false;
  return !blockedDomains.some(b => domain === b || domain.endsWith(`.${b}`));
}

export class OutreachStateStore {
  constructor(options = {}) {
    this.config = options.config || CONFIG;
    this.stateFile = options.stateFile || this.config.paths.prospectStateFile;
  }

  load() {
    if (!fs.existsSync(this.stateFile)) {
      return { version: 1, updatedAt: new Date().toISOString(), suppressed: [], prospects: [], sendHistory: [] };
    }
    const raw = fs.readFileSync(this.stateFile, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      version: parsed.version || 1,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      suppressed: Array.isArray(parsed.suppressed) ? parsed.suppressed : [],
      prospects: Array.isArray(parsed.prospects) ? parsed.prospects : [],
      sendHistory: Array.isArray(parsed.sendHistory) ? parsed.sendHistory : []
    };
  }

  save(state) {
    const dir = path.dirname(this.stateFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    state.updatedAt = new Date().toISOString();
    fs.writeFileSync(this.stateFile, JSON.stringify(state, null, 2), 'utf8');
    return this.stateFile;
  }

  getSendsTodayCount(state, now = new Date()) {
    const todayPrefix = now.toISOString().slice(0, 10);
    return (state.sendHistory || []).filter(
      item => typeof item.sentAt === 'string' && item.sentAt.startsWith(todayPrefix)
    ).length;
  }

  isSuppressed(state, email, domain) {
    const normEmail = normalizeEmail(email);
    const normDomain = normalizeDomain(domain || extractDomainFromEmail(normEmail));
    return (state.suppressed || []).some(entry => {
      if (typeof entry === 'string') {
        const val = entry.toLowerCase().trim();
        return val === normEmail || val === normDomain;
      }
      const entryEmail = normalizeEmail(entry.email || '');
      const entryDomain = normalizeDomain(entry.domain || '');
      return (normEmail && entryEmail === normEmail) || (normDomain && entryDomain === normDomain);
    });
  }

  /**
   * Evaluate whether a prospect is eligible to receive an outreach email right now.
   */
  evaluateProspect(
    state,
    prospect,
    {
      cooldownDays = this.config.outreach?.cooldownDays || 30,
      blockedDomains = this.config.outreach?.blockedDomains || [],
      now = new Date()
    } = {}
  ) {
    const email = normalizeEmail(prospect.email || '');
    const domain = normalizeDomain(prospect.domain || extractDomainFromEmail(email));

    if (!isValidDeliverableEmail(email, blockedDomains)) {
      return { eligible: false, reason: 'invalid_or_placeholder_email', email, domain };
    }

    if (this.isSuppressed(state, email, domain)) {
      return { eligible: false, reason: 'suppressed_opt_out_or_bounce', email, domain };
    }

    const status = (prospect.status || 'queued').toLowerCase();
    if (['sent', 'replied', 'unsubscribed', 'bounced', 'do_not_contact'].includes(status)) {
      return { eligible: false, reason: `status_${status}`, email, domain };
    }

    // Check sendHistory for matching email or domain (deduplication + cooldown)
    const priorSends = (state.sendHistory || []).filter(h => {
      const hEmail = normalizeEmail(h.email || '');
      const hDomain = normalizeDomain(h.domain || extractDomainFromEmail(hEmail));
      return (email && hEmail === email) || (domain && hDomain === domain);
    });

    if (priorSends.length > 0) {
      const latestMs = Math.max(...priorSends.map(h => Date.parse(h.sentAt || 0) || 0));
      const daysSince = (now.getTime() - latestMs) / (1000 * 60 * 60 * 24);
      if (daysSince < cooldownDays) {
        return {
          eligible: false,
          reason: `cooldown_active (${Math.floor(daysSince)}d/${cooldownDays}d)`,
          email,
          domain
        };
      }
      return { eligible: false, reason: 'already_contacted_domain_or_email', email, domain };
    }

    if (status !== 'queued') {
      return { eligible: false, reason: `status_${status}`, email, domain };
    }

    return { eligible: true, reason: 'eligible', email, domain };
  }

  addSuppression(state, { email = '', domain = '', reason = 'unsubscribed' } = {}) {
    const normEmail = normalizeEmail(email);
    const normDomain = normalizeDomain(domain || extractDomainFromEmail(normEmail));
    if (!normEmail && !normDomain) return false;

    if (!this.isSuppressed(state, normEmail, normDomain)) {
      state.suppressed.push({
        email: normEmail || undefined,
        domain: normDomain || undefined,
        reason,
        addedAt: new Date().toISOString()
      });
    }

    for (const p of state.prospects) {
      const pEmail = normalizeEmail(p.email || '');
      const pDomain = normalizeDomain(p.domain || '');
      if ((normEmail && pEmail === normEmail) || (normDomain && pDomain === normDomain)) {
        p.status = reason === 'bounced' ? 'bounced' : 'unsubscribed';
      }
    }
    return true;
  }

  recordSend(state, prospect, { pitch, subject, messageId, mode = 'ses-live' } = {}) {
    const sentAt = new Date().toISOString();
    const email = normalizeEmail(prospect.email);
    const domain = normalizeDomain(prospect.domain || extractDomainFromEmail(email));

    const target = state.prospects.find(
      p => normalizeEmail(p.email) === email || normalizeDomain(p.domain) === domain
    );
    if (target) {
      target.status = 'sent';
      target.sendCount = (target.sendCount || 0) + 1;
      target.lastSentAt = sentAt;
      target.lastPitch = pitch;
    }

    state.sendHistory.push({
      email,
      domain,
      company: prospect.company || '',
      pitch,
      subject,
      sentAt,
      mode,
      messageId: messageId || null
    });
  }
}

export default OutreachStateStore;
