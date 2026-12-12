/**
 * LumiLore Technologies // Social Publish History & Token Monitor
 *
 * Prevents duplicate GBP & LinkedIn posts (by post ID and content hash),
 * and tracks OAuth token status/changes so expired or rotated tokens
 * trigger an immediate alert in the weekly founder email.
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { CONFIG } from './config.js';

export function hashContent(text = '') {
  return crypto.createHash('sha256').update(String(text)).digest('hex').slice(0, 16);
}

export function hashToken(token = '') {
  if (!token) return null;
  return crypto.createHash('sha256').update(String(token)).digest('hex').slice(0, 12);
}

export class PublishHistoryStore {
  constructor(options = {}) {
    this.config = options.config || CONFIG;
    this.historyFile = options.historyFile || this.config.paths.publishHistoryFile;
  }

  load() {
    if (!fs.existsSync(this.historyFile)) {
      return {
        version: 1,
        updatedAt: new Date().toISOString(),
        gbp: { published: [], tokenStatus: { status: 'unconfigured', tokenHash: null, lastCheckedAt: null, lastError: null } },
        linkedin: { published: [], tokenStatus: { status: 'unconfigured', tokenHash: null, lastCheckedAt: null, lastError: null } }
      };
    }
    const parsed = JSON.parse(fs.readFileSync(this.historyFile, 'utf8'));
    return {
      version: parsed.version || 1,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      gbp: parsed.gbp || { published: [], tokenStatus: {} },
      linkedin: parsed.linkedin || { published: [], tokenStatus: {} }
    };
  }

  save(history) {
    const dir = path.dirname(this.historyFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    history.updatedAt = new Date().toISOString();
    fs.writeFileSync(this.historyFile, JSON.stringify(history, null, 2), 'utf8');
    return this.historyFile;
  }

  isAlreadyPublished(history, platform, postId, contentText) {
    const list = history[platform]?.published || [];
    const contentHash = hashContent(contentText);
    return list.some(item => item.postId === postId || (contentHash && item.contentHash === contentHash));
  }

  pickNextUnpublished(history, platform, posts = [], getContentFn = p => p.body || p.content || '') {
    for (const post of posts) {
      if (!this.isAlreadyPublished(history, platform, post.id, getContentFn(post))) {
        return post;
      }
    }
    return null;
  }

  recordPublish(history, platform, { postId, title, contentText, externalId = null } = {}) {
    if (!history[platform]) history[platform] = { published: [], tokenStatus: {} };
    history[platform].published.push({
      postId,
      title: title || postId,
      contentHash: hashContent(contentText),
      externalId,
      publishedAt: new Date().toISOString()
    });
  }

  /**
   * Update token status & detect if the token changed or expired since last check.
   */
  updateTokenStatus(history, platform, { token = '', status = 'ok', error = null } = {}) {
    if (!history[platform]) history[platform] = { published: [], tokenStatus: {} };
    const prev = history[platform].tokenStatus || {};
    const newHash = hashToken(token);
    const tokenChanged = Boolean(prev.tokenHash && newHash && prev.tokenHash !== newHash);

    history[platform].tokenStatus = {
      status,
      tokenHash: newHash || prev.tokenHash || null,
      lastCheckedAt: new Date().toISOString(),
      lastError: error || null
    };

    return {
      tokenChanged,
      previousStatus: prev.status || 'unconfigured',
      currentStatus: status
    };
  }
}

export default PublishHistoryStore;
