/**
 * LumiLore Technologies // Autonomous Marketing & Acquisition Super-Agent
 * Weekly Copy-Paste Email Digest Engine (Amazon SES)
 *
 * Packages ready-to-paste GBP posts, LinkedIn posts, cold outreach, and prospect
 * diagnostic teardowns into a single Monday morning email to info@lumilore.ca.
 */

import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { CONFIG } from './config.js';

const require = createRequire(import.meta.url);
let SESClient = null;
let SendEmailCommand = null;

try {
  const sesModule = require('../../backend/src/node_modules/@aws-sdk/client-ses');
  SESClient = sesModule.SESClient;
  SendEmailCommand = sesModule.SendEmailCommand;
} catch (e1) {
  try {
    const sesModule = require('@aws-sdk/client-ses');
    SESClient = sesModule.SESClient;
    SendEmailCommand = sesModule.SendEmailCommand;
  } catch (e2) {
    // SDK not installed in environment
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class MarketingEmailDigest {
  constructor(config = CONFIG) {
    this.config = config;
    this.region = process.env.AWS_REGION || 'ca-central-1';
    this.hasCredentials = this.checkAwsCredentials();
    if (SESClient && this.hasCredentials) {
      try {
        this.sesClient = new SESClient({ region: this.region });
      } catch {
        this.sesClient = null;
      }
    } else {
      this.sesClient = null;
    }
  }

  checkAwsCredentials() {
    if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) return true;
    if (process.env.AWS_CONTAINER_CREDENTIALS_RELATIVE_URI) return true;
    if (process.env.AWS_WEB_IDENTITY_TOKEN_FILE) return true;
    if (process.env.AWS_PROFILE) return true;
    return false;
  }

  buildDigestHtml(runResults = {}) {
    const channels = runResults.channels || {};
    const gbpPublish = channels.gbp?.publishResult || null;
    const linkedinPublish = channels.linkedin?.publishResult || null;
    const gbpPost = gbpPublish?.selectedPost || channels.gbp?.posts?.[0] || null;
    const linkedinPost = linkedinPublish?.selectedPost || channels.linkedin?.posts?.[0] || null;
    const outreachChannel = channels.outreach || {};

    const tokenAlerts = [gbpPublish?.tokenAlert, linkedinPublish?.tokenAlert].filter(Boolean);
    const hasErrorAlert = tokenAlerts.some(a => a.severity === 'error');
    const tokenBannerHtml = tokenAlerts.length > 0
      ? `<div style="margin:0 0 20px 0;padding:14px 16px;border-radius:8px;border:1px solid ${hasErrorAlert ? '#FCA5A5' : '#FCD34D'};background:${hasErrorAlert ? '#FEF2F2' : '#FFFBEB'};color:${hasErrorAlert ? '#991B1B' : '#92400E'};font-size:13px;line-height:1.5;">
          <strong>${hasErrorAlert ? '🚨 Action Needed — Token Expired / Changed:' : 'ℹ️ Token Notice:'}</strong>
          <ul style="margin:6px 0 0 18px;padding:0;">
            ${tokenAlerts.map(a => `<li><strong>${escapeHtml(a.platform)}:</strong> ${escapeHtml(a.message)}</li>`).join('')}
          </ul>
        </div>`
      : '';

    const gbpStatusBadge = gbpPublish?.published
      ? `<span style="display:inline-block;background:#DCFCE7;color:#166534;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600;">Auto-Published Live (${escapeHtml(gbpPublish.externalId || 'GBP')})</span>`
      : `<span style="display:inline-block;background:#FEF3C7;color:#92400E;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600;">Fallback Copy &amp; Paste (${escapeHtml(gbpPublish?.reason || 'dry-run')})</span>`;

    const linkedinStatusBadge = linkedinPublish?.published
      ? `<span style="display:inline-block;background:#DCFCE7;color:#166534;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600;">Auto-Published Live (${escapeHtml(linkedinPublish.externalId || 'LinkedIn')})</span>`
      : `<span style="display:inline-block;background:#FEF3C7;color:#92400E;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600;">Fallback Copy &amp; Paste (${escapeHtml(linkedinPublish?.reason || 'dry-run')})</span>`;
    const outreachSeq = outreachChannel.sequences?.[0] || null;
    const emailedList = outreachChannel.emailed || [];
    const skippedList = outreachChannel.skipped || [];
    const queuedList = outreachChannel.queued || [];
    const outreachMode = outreachChannel.dryRun === false ? 'LIVE' : 'DRY-RUN';
    const auditReport = channels.audit?.report || null;
    const scoutLeads = channels.scout?.leads || [];

    const outreachStatusLines = [
      `Mode: ${outreachMode} | Daily Cap: ${outreachChannel.dailyCap ?? 5} | Sent Today: ${outreachChannel.sentTodayCount ?? emailedList.length}`,
      `Emailed: ${emailedList.length} | Skipped: ${skippedList.length} | Queued: ${queuedList.length}`,
      ...emailedList.map(x => `• [EMAILED] ${x.company} (${x.email}) — pitch: ${x.pitch}`),
      ...queuedList.map(x => `• [QUEUED] ${x.company} (${x.email}) — ${x.reason}`),
      ...skippedList.map(x => `• [SKIPPED] ${x.company} (${x.email}) — ${x.reason}`)
    ].join('\n');

    const gbpText = gbpPost
      ? `${gbpPost.title || ''}\n\n${gbpPost.summary || gbpPost.body || ''}\n\nCTA: ${gbpPost.callToAction?.url || 'https://www.lumilore.ca/contact/'}`
      : 'No GBP post generated in this run.';

    const linkedinText = linkedinPost
      ? `${linkedinPost.content || linkedinPost.body || ''}`
      : 'No LinkedIn post generated in this run.';

    const outreachSubject =
      outreachSeq?.stages?.[0]?.selectedSubject ||
      outreachSeq?.emails?.[0]?.subject ||
      outreachSeq?.subject ||
      'Quick question about missed after-hours calls';
    const outreachBody =
      outreachSeq?.stages?.[0]?.body ||
      outreachSeq?.emails?.[0]?.body ||
      outreachSeq?.body ||
      'No outreach sequence generated in this run.';
    const linkedinDm =
      outreachSeq?.linkedInDM?.text ||
      outreachSeq?.linkedinDm?.message ||
      outreachSeq?.linkedinDm ||
      '';

    const auditFindings =
      auditReport?.recommendations ||
      auditReport?.gaps ||
      auditReport?.findings ||
      [];
    const auditSummary = auditReport
      ? `Target: ${auditReport.domain || auditReport.targetDomain || auditReport.url || 'Sample Prospect'}\nLens: ${auditReport.lens || 'trades'}\nScore: ${auditReport.overallScore ?? 'N/A'}/100 (Grade: ${auditReport.grade || 'N/A'})\nEstimated Leak: ${auditReport.estimatedAnnualLeak || 'N/A'}\nTop Findings:\n${auditFindings.slice(0, 3).map(g => `• ${typeof g === 'string' ? g : (g.title || g.issue || JSON.stringify(g))}`).join('\n')}`
      : 'No prospect audit generated in this run.';

    const dateLabel = new Date().toLocaleDateString('en-CA', {
      weekday: 'long',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>LumiLore Weekly Copy-Paste Marketing Pack</title>
</head>
<body style="margin:0;padding:0;background:#F4F6F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
  <div style="max-width:680px;margin:24px auto;background:#FFFFFF;border-radius:12px;overflow:hidden;border:1px solid #E5E7EB;">
    <div style="background:#0D1520;color:#FFFFFF;padding:24px 28px;">
      <p style="margin:0 0 6px 0;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#38BDF8;font-weight:700;">LumiLore Autonomous Marketing Agent</p>
      <h1 style="margin:0;font-size:22px;line-height:1.3;">Your Weekly Copy-Paste Pack — ${escapeHtml(dateLabel)}</h1>
      <p style="margin:8px 0 0 0;font-size:14px;color:#CBD5E1;">Everything below is ready to copy, paste, and publish in under 5 minutes.</p>
    </div>

    <div style="padding:24px 28px;">
      ${tokenBannerHtml}
      <h2 style="margin:0 0 8px 0;font-size:17px;color:#0D1520;">1. Google Business Profile Post ${gbpStatusBadge}</h2>
      <p style="margin:0 0 10px 0;font-size:13px;color:#4B5563;">${gbpPublish?.published ? 'Published automatically via Google Business Profile API:' : 'Go to Google → search <strong>LumiLore Technologies</strong> → <strong>Add update</strong> → paste this:'}</p>
      <pre style="white-space:pre-wrap;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:14px;font-size:13px;line-height:1.5;color:#1E293B;font-family:inherit;">${escapeHtml(gbpText)}</pre>

      <hr style="border:none;border-top:1px solid #E5E7EB;margin:24px 0;" />

      <h2 style="margin:0 0 8px 0;font-size:17px;color:#0D1520;">2. LinkedIn Post ${linkedinStatusBadge}</h2>
      <p style="margin:0 0 10px 0;font-size:13px;color:#4B5563;">${linkedinPublish?.published ? 'Published automatically via LinkedIn Posts API:' : 'Open LinkedIn → <strong>Start a post</strong> → paste this:'}</p>
      <pre style="white-space:pre-wrap;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:14px;font-size:13px;line-height:1.5;color:#1E293B;font-family:inherit;">${escapeHtml(linkedinText)}</pre>

      <hr style="border:none;border-top:1px solid #E5E7EB;margin:24px 0;" />

      <h2 style="margin:0 0 8px 0;font-size:17px;color:#0D1520;">3. Cold Outreach Autopilot Report</h2>
      <pre style="white-space:pre-wrap;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:8px;padding:14px;font-size:13px;line-height:1.5;color:#1E3A8A;font-family:inherit;">${escapeHtml(outreachStatusLines)}</pre>
      <p style="margin:12px 0 6px 0;font-size:13px;color:#4B5563;"><strong>Latest Email Preview — Subject:</strong> ${escapeHtml(outreachSubject)}</p>
      <pre style="white-space:pre-wrap;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:14px;font-size:13px;line-height:1.5;color:#1E293B;font-family:inherit;">${escapeHtml(outreachBody)}</pre>
      ${linkedinDm ? `<p style="margin:12px 0 6px 0;font-size:13px;color:#4B5563;"><strong>Optional LinkedIn DM:</strong></p><pre style="white-space:pre-wrap;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:14px;font-size:13px;line-height:1.5;color:#1E293B;font-family:inherit;">${escapeHtml(typeof linkedinDm === 'string' ? linkedinDm : JSON.stringify(linkedinDm, null, 2))}</pre>` : ''}

      <hr style="border:none;border-top:1px solid #E5E7EB;margin:24px 0;" />

      <h2 style="margin:0 0 8px 0;font-size:17px;color:#0D1520;">4. Prospect Diagnostic Teardown (Trojan Audit)</h2>
      <pre style="white-space:pre-wrap;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:14px;font-size:13px;line-height:1.5;color:#1E293B;font-family:inherit;">${escapeHtml(auditSummary)}</pre>

      ${scoutLeads.length > 0 ? `
      <hr style="border:none;border-top:1px solid #E5E7EB;margin:24px 0;" />
      <h2 style="margin:0 0 8px 0;font-size:17px;color:#0D1520;">5. Warm Community Signals (${scoutLeads.length} spotted)</h2>
      <p style="margin:0;font-size:13px;color:#4B5563;">Top signal: ${escapeHtml(scoutLeads[0].title || scoutLeads[0].painPoint || 'View full drafts in .ai/memory/marketing_output/')}</p>
      ` : ''}
    </div>

    <div style="background:#F8FAFC;padding:16px 28px;border-top:1px solid #E5E7EB;font-size:12px;color:#64748B;">
      Generated automatically by LumiLore Marketing Super-Agent • <a href="https://www.lumilore.ca" style="color:#0284C7;">lumilore.ca</a>
    </div>
  </div>
</body>
</html>`;
  }

  async sendDigest(runResults, options = {}) {
    const recipient = options.recipient || process.env.FOUNDER_SAAD_EMAIL || 'info@lumilore.ca';
    const sender = options.sender || process.env.SES_SOURCE_EMAIL || 'info@lumilore.ca';
    const dryRun = options.dryRun ?? !this.sesClient;
    const html = this.buildDigestHtml(runResults);

    const outputDir = this.config.paths.outputDir || path.resolve(this.config.paths.memoryDir, 'marketing_output');
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    const htmlPath = path.join(outputDir, 'latest_marketing_digest.html');
    fs.writeFileSync(htmlPath, html, 'utf-8');

    if (dryRun || !this.sesClient || !SendEmailCommand) {
      return {
        success: true,
        dryRun: true,
        recipient,
        htmlPath,
        reason: dryRun ? 'Dry-run mode active' : 'AWS SES credentials not configured'
      };
    }

    const dateShort = new Date().toISOString().split('T')[0];
    const alerts = [
      runResults.channels?.gbp?.publishResult?.tokenAlert,
      runResults.channels?.linkedin?.publishResult?.tokenAlert
    ].filter(Boolean);
    const hasExpired = alerts.some(a => a.severity === 'error');
    const hasChanged = alerts.some(a => a.status === 'changed');
    const subjectPrefix = hasExpired
      ? '[ACTION NEEDED: Token Expired] '
      : hasChanged
        ? '[Token Updated] '
        : '';

    const command = new SendEmailCommand({
      Source: sender,
      Destination: { ToAddresses: [recipient] },
      ReplyToAddresses: [this.config.outreach?.replyTo || 'info@lumilore.ca'],
      Message: {
        Subject: { Data: `${subjectPrefix}[LumiLore] Weekly Marketing & Outreach Pack (${dateShort})`, Charset: 'UTF-8' },
        Body: { Html: { Data: html, Charset: 'UTF-8' } }
      }
    });

    const response = await this.sesClient.send(command);
    return {
      success: true,
      dryRun: false,
      recipient,
      messageId: response.MessageId,
      htmlPath
    };
  }
}
