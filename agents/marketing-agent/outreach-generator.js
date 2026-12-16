/**
 * LumiLore Technologies // Cold Outreach Engine
 *
 * Writes short, human-sounding B2B emails from Saad Sayed (Markham, ON)
 * matched to each prospect's pitch angle:
 *   - geo_booking_web: Google/AI Search + Instant Online Booking + Mobile Speed
 *   - voice_dispatch:  After-Hours Call Answering & Job Booking
 *   - corporate:       Cloud Cost & Site Modernization
 *
 * Enforces deduplication, cooldowns, opt-out/bounce suppression, daily send caps,
 * Reply-To: info@lumilore.ca, and CASL/CAN-SPAM contact & opt-out footers.
 */

import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { CONFIG } from './config.js';
import { ContentExtractor } from './content-extractor.js';
import { OutreachStateStore } from './outreach-state.js';

const require = createRequire(import.meta.url);
let SESClient = null;
let SendEmailCommand = null;
let nodemailer = null;

try {
  const sesModule = require('../../backend/src/node_modules/@aws-sdk/client-ses');
  SESClient = sesModule.SESClient;
  SendEmailCommand = sesModule.SendEmailCommand;
} catch {
  try {
    const sesModule = require('@aws-sdk/client-ses');
    SESClient = sesModule.SESClient;
    SendEmailCommand = sesModule.SendEmailCommand;
  } catch {
    // SES SDK not available; live send will check Gmail or report missing SDK
  }
}

try {
  nodemailer = require('nodemailer');
} catch {
  // nodemailer not installed; will use SES if available
}

export class OutreachGenerator {
  constructor(options = {}) {
    this.config = options.config || CONFIG;
    this.extractor = options.extractor || new ContentExtractor();
    this.outputDir = options.outputDir || this.config.paths.outreachDir;
    this.persona = this.config.persona;
    this.stateStore = options.stateStore || new OutreachStateStore({ config: this.config });
    this.region = process.env.AWS_REGION || 'ca-central-1';
  }

  _getComplianceFooter() {
    const phone = this.persona.phone || '(437) 848-7066';
    const website = this.persona.canonicalDomain || 'https://www.lumilore.ca';
    const email = this.persona.contactEmail || 'info@lumilore.ca';
    return [
      '--',
      'Saad Sayed | LumiLore Technologies',
      `Markham, ON | ${phone} | ${email} | ${website}`,
      'Not interested? Just reply "stop" and I won\'t follow up again.'
    ].join('\n');
  }

  _resolvePitch(prospect = {}) {
    const raw = (prospect.pitch || prospect.industry || '').toLowerCase().trim();
    if (raw === 'voice_dispatch' || raw === 'voice' || raw === 'trades_voice') return 'voice_dispatch';
    if (raw === 'corporate') return 'corporate';
    return 'geo_booking_web';
  }

  /**
   * Generate a human-sounding 3-stage outreach sequence for a prospect.
   */
  generateSequence(prospect = {}) {
    const company = prospect.company || prospect.prospectCompany || 'your team';
    const name = prospect.contactName || prospect.decisionMakerName || 'there';
    const city = prospect.city || 'the GTA';
    const trade = prospect.trade || 'service';
    const pitch = this._resolvePitch(prospect);
    const domain = prospect.domain || '';
    const customObservation = prospect.customNotes || prospect.primaryBottleneck || '';

    if (pitch === 'voice_dispatch') {
      return this._buildVoiceDispatchSequence({ company, name, city, trade, domain, customObservation });
    }
    if (pitch === 'corporate') {
      return this._buildCorporateSequence({ company, name, city, domain, customObservation });
    }
    return this._buildGeoBookingWebSequence({ company, name, city, trade, domain, customObservation });
  }

  _buildGeoBookingWebSequence({ company, name, city, trade, customObservation }) {
    const calendarLink = `https://www.lumilore.ca/contact/?service=web-modernization&prospect=${encodeURIComponent(company)}`;
    const footer = this._getComplianceFooter();
    const observationLine = customObservation
      ? `I was looking at ${company}'s website earlier and noticed ${customObservation}.`
      : `I was looking at ${company}'s website earlier and noticed a couple of quick wins—mainly making it load faster on phones and adding a simple online booking link so ${city} customers can lock in a job without waiting for a callback.`;

    const stage1 = {
      stage: 1,
      name: 'Local Intro & Quick Wins',
      subjectLineCandidates: [
        `quick question about ${company}'s website`,
        `${company} online booking`,
        `quick note from Markham`
      ],
      selectedSubject: `quick question about ${company}'s website`,
      body: `Hi ${name},

I'm Saad, I run a small web and automation shop here in Markham. ${observationLine}

We also help local ${trade.toLowerCase()} businesses show up higher on Google and ChatGPT, and set up simple automations—like instant online calendar booking and automated weekly follow-up articles for your past leads. (You can see a live example of our speed & booking setup right on lumilore.ca, plus our 24/7 AI phone demo at lumilore.ca/products/voice-dispatch/.)

Happy to send over a quick 2-minute breakdown of what I spotted on your site—no strings attached. Want me to send it over?

Best,
Saad

${footer}`
    };

    const stage2 = {
      stage: 2,
      name: 'Follow-Up (2-Min Breakdown)',
      delayDays: 3,
      selectedSubject: `Re: quick question about ${company}'s website`,
      body: `Hi ${name},

Just bumping this up in case it got buried during the week.

No sales pitch—if you're curious, I can send over a 1-page look at how ${company} is showing up on mobile and local Google/AI search right now, plus how an instant booking calendar could sit right on your homepage.

Worth a look?

Best,
Saad

${footer}`
    };

    const stage3 = {
      stage: 3,
      name: 'Closing the Loop',
      delayDays: 4,
      selectedSubject: `closing the loop — ${company}`,
      calendarLink,
      body: `Hi ${name},

I know things get busy out in the field, so this is my last note.

If you ever want a hand speeding up your site or letting customers book online directly, my calendar is always open here:
${calendarLink}

Wishing you and the team a great week.

Saad

${footer}`
    };

    const linkedInDM = {
      platform: 'LinkedIn DM',
      characterCount: 220,
      text: `Hey ${name} — I'm Saad, based here in Markham. Took a quick look at ${company}'s site and spotted a couple of easy wins for mobile speed and online booking. Happy to share the 2-minute notes if you're open to it.`
    };

    return {
      company,
      pitch: 'geo_booking_web',
      industry: 'trades',
      targetName: name,
      stages: [stage1, stage2, stage3],
      linkedInDM,
      calendarLink
    };
  }

  _buildVoiceDispatchSequence({ company, name, city, trade, customObservation }) {
    const calendarLink = `https://www.lumilore.ca/contact/?service=voice-dispatch&prospect=${encodeURIComponent(company)}`;
    const footer = this._getComplianceFooter();
    const hookLine = customObservation
      ? `I noticed ${company} ${customObservation}.`
      : `Quick question—how are you handling calls that come in after 5 PM or when your team is already on a job?`;

    const stage1 = {
      stage: 1,
      name: 'After-Hours Call Question',
      subjectLineCandidates: [
        `quick question about ${company}'s after-hours calls`,
        `${company} — evening & weekend calls`,
        `quick note from Markham`
      ],
      selectedSubject: `quick question about ${company}'s after-hours calls`,
      body: `Hi ${name},

I'm Saad, I run a small software shop here in Markham. ${hookLine}

Most ${trade.toLowerCase()} owners I talk to in ${city} hate sending good jobs to voicemail—or paying a fortune for a call center that just takes a message anyway. We built a simple phone assistant that picks up on the first ring, sounds natural, and books the job straight onto your schedule.

Would you be open to hearing a 60-second sample call to see what it sounds like?

Best,
Saad

${footer}`
    };

    const stage2 = {
      stage: 2,
      name: 'Follow-Up (60-Sec Sample)',
      delayDays: 3,
      selectedSubject: `Re: quick question about ${company}'s after-hours calls`,
      body: `Hi ${name},

Following up briefly on my note from a few days ago.

If you're wondering whether an AI phone assistant sounds robotic to customers—that's the #1 thing owners ask us too. Happy to send over a quick recording of it handling an urgent ${trade.toLowerCase()} call so you can judge for yourself.

Want me to send that link?

Best,
Saad

${footer}`
    };

    const stage3 = {
      stage: 3,
      name: 'Closing the Loop',
      delayDays: 4,
      selectedSubject: `closing the loop — ${company}`,
      calendarLink,
      body: `Hi ${name},

I'll keep this short so I'm not clogging your inbox.

If your current setup is already catching every evening and weekend job, feel free to ignore this. If you'd ever like to test a live call or chat for 10 minutes, you can grab a spot here:
${calendarLink}

Have a great week!

Saad

${footer}`
    };

    const linkedInDM = {
      platform: 'LinkedIn DM',
      characterCount: 215,
      text: `Hey ${name} — I'm Saad in Markham. Quick question: how is ${company} handling after-hours or overflow calls right now? We built a natural-sounding phone assistant that books jobs directly. Happy to share a 60-sec sample.`
    };

    return {
      company,
      pitch: 'voice_dispatch',
      industry: 'trades',
      targetName: name,
      stages: [stage1, stage2, stage3],
      linkedInDM,
      calendarLink
    };
  }

  _buildCorporateSequence({ company, name, customObservation }) {
    const calendarLink = `https://www.lumilore.ca/contact/?service=web-modernization&prospect=${encodeURIComponent(company)}`;
    const footer = this._getComplianceFooter();
    const note = customObservation || 'your team is scaling cloud workloads';

    const stage1 = {
      stage: 1,
      name: 'Peer Cloud Note',
      subjectLineCandidates: [
        `quick question about ${company}'s AWS setup`,
        `${company} — site speed & cloud bill`
      ],
      selectedSubject: `quick question about ${company}'s AWS setup`,
      body: `Hi ${name},

I'm Saad, a cloud architect here in Markham. I noticed ${note} and thought I'd reach out.

Most teams we talk to end up paying for idle servers they don't need—we recently helped cut a client's AWS bill by more than half while speeding up page loads.

Are you looking at trimming cloud costs or speeding up your web stack this quarter? Happy to swap notes over a quick 15-minute call.

Best,
Saad

${footer}`
    };

    const stage2 = {
      stage: 2,
      name: 'Follow-Up',
      delayDays: 3,
      selectedSubject: `Re: quick question about ${company}'s AWS setup`,
      body: `Hi ${name},

Just checking in once more—if you'd ever like a second pair of eyes on your AWS bill or frontend speed, I'm happy to share a quick checklist of what we usually check first.

Best,
Saad

${footer}`
    };

    const stage3 = {
      stage: 3,
      name: 'Closing the Loop',
      delayDays: 4,
      selectedSubject: `closing the loop — ${company}`,
      calendarLink,
      body: `Hi ${name},

I'll leave it here so I don't clutter your inbox. If cloud cost or site speed comes up later this year, you can always grab 15 minutes with me here:
${calendarLink}

Best,
Saad

${footer}`
    };

    const linkedInDM = {
      platform: 'LinkedIn DM',
      characterCount: 195,
      text: `Hey ${name} — I'm Saad, a cloud architect in Markham. Curious if trimming AWS spend or speeding up your web stack is on ${company}'s radar this quarter? Happy to swap notes.`
    };

    return {
      company,
      pitch: 'corporate',
      industry: 'corporate',
      targetName: name,
      stages: [stage1, stage2, stage3],
      linkedInDM,
      calendarLink
    };
  }

  /**
   * Process prospect_state.json: evaluate deduplication, suppression, cooldowns,
   * daily send cap, and either preview (dryRun) or send via AWS SES (live).
   */
  async runOutreachBatch(options = {}) {
    const dryRun = options.dryRun ?? true;
    const dailyCap = options.dailyCap ?? this.config.outreach.dailySendCap;
    const cooldownDays = options.cooldownDays ?? this.config.outreach.cooldownDays;
    const blockedDomains = this.config.outreach.blockedDomains || [];

    const state = this.stateStore.load();
    const sentTodayBefore = this.stateStore.getSendsTodayCount(state);
    let remainingCap = Math.max(0, dailyCap - sentTodayBefore);

    const emailed = [];
    const skipped = [];
    const queued = [];
    const generatedSequences = [];

    let smtpTransporter = null;
    let transportType = 'ses-live';

    const smtpPass = process.env.SMTP_PASS || '';
    const smtpUser = process.env.SMTP_USER || this.config.outreach.sourceEmail;
    const smtpHost = process.env.SMTP_HOST || 'mail.spacemail.com';
    const smtpPort = Number(process.env.SMTP_PORT || 465);

    const gmailUser = process.env.GMAIL_USER || this.config.outreach.sourceEmail;
    const gmailAppPass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');

    if (!dryRun && nodemailer && smtpPass && smtpUser) {
      smtpTransporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass }
      });
      transportType = 'spacemail-smtp';
    } else if (!dryRun && nodemailer && gmailUser && gmailAppPass) {
      smtpTransporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: gmailUser, pass: gmailAppPass }
      });
      transportType = 'gmail-smtp';
    }

    let sesClient = null;
    if (!dryRun && !smtpTransporter && SESClient && SendEmailCommand && process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
      sesClient = new SESClient({ region: this.region });
    }

    for (const prospect of state.prospects) {
      const check = this.stateStore.evaluateProspect(state, prospect, {
        cooldownDays,
        blockedDomains
      });

      if (!check.eligible) {
        skipped.push({
          company: prospect.company || check.domain,
          email: check.email,
          domain: check.domain,
          pitch: this._resolvePitch(prospect),
          reason: check.reason
        });
        continue;
      }

      if (remainingCap <= 0) {
        queued.push({
          company: prospect.company || check.domain,
          email: check.email,
          domain: check.domain,
          pitch: this._resolvePitch(prospect),
          reason: `daily_cap_reached (${dailyCap}/day)`
        });
        continue;
      }

      const seq = this.generateSequence(prospect);
      generatedSequences.push(seq);
      const emailStage = seq.stages[0];

      if (dryRun) {
        queued.push({
          company: seq.company,
          email: check.email,
          domain: check.domain,
          pitch: seq.pitch,
          subject: emailStage.selectedSubject,
          reason: 'dry_run_ready_to_send'
        });
        remainingCap--;
      } else if (!smtpTransporter && !sesClient) {
        queued.push({
          company: seq.company,
          email: check.email,
          domain: check.domain,
          pitch: seq.pitch,
          subject: emailStage.selectedSubject,
          reason: 'email_credentials_or_sdk_missing'
        });
      } else {
        try {
          let messageId = null;
          let transportMode = transportType;

          if (smtpTransporter) {
            const fromEmail = transportType === 'spacemail-smtp' ? smtpUser : gmailUser;
            const info = await smtpTransporter.sendMail({
              from: `${this.config.outreach.sourceName} <${fromEmail}>`,
              to: check.email,
              replyTo: this.config.outreach.replyTo,
              subject: emailStage.selectedSubject,
              text: emailStage.body
            });
            messageId = info.messageId;
          } else {
            const source = `${this.config.outreach.sourceName} <${this.config.outreach.sourceEmail}>`;
            const command = new SendEmailCommand({
              Source: source,
              Destination: { ToAddresses: [check.email] },
              ReplyToAddresses: [this.config.outreach.replyTo],
              Message: {
                Subject: { Data: emailStage.selectedSubject, Charset: 'UTF-8' },
                Body: { Text: { Data: emailStage.body, Charset: 'UTF-8' } }
              }
            });
            const res = await sesClient.send(command);
            messageId = res.MessageId;
          }

          this.stateStore.recordSend(state, prospect, {
            pitch: seq.pitch,
            subject: emailStage.selectedSubject,
            messageId,
            mode: transportMode
          });
          this.stateStore.save(state);
          emailed.push({
            company: seq.company,
            email: check.email,
            domain: check.domain,
            pitch: seq.pitch,
            subject: emailStage.selectedSubject,
            messageId,
            transport: transportMode
          });
          remainingCap--;
        } catch (err) {
          skipped.push({
            company: seq.company,
            email: check.email,
            domain: check.domain,
            pitch: seq.pitch,
            reason: `send_error: ${err.message}`
          });
        }
      }
    }

    // If no queued prospects exist yet, generate a clean preview sample for the digest
    if (generatedSequences.length === 0) {
      generatedSequences.push(
        this.generateSequence({
          company: 'GTA Plumbing & Heating (Sample Preview)',
          contactName: 'Mark',
          city: 'Markham',
          trade: 'Plumbing',
          pitch: 'geo_booking_web'
        })
      );
    }

    const saved = this.saveSequences(generatedSequences, { outputDir: this.outputDir });

    return {
      dryRun,
      dailyCap,
      cooldownDays,
      sentTodayCount: sentTodayBefore + emailed.length,
      emailed,
      skipped,
      queued,
      stateFile: this.stateStore.stateFile,
      sequences: generatedSequences,
      manifestPath: saved.manifestPath,
      savedFiles: saved.savedFiles
    };
  }

  /**
   * Generate sample outreach previews across pitches
   */
  generateSampleBatch() {
    return [
      this.generateSequence({
        company: 'GTA Plumbing & Heating',
        contactName: 'Mark',
        city: 'Markham',
        trade: 'Plumbing',
        pitch: 'geo_booking_web'
      }),
      this.generateSequence({
        company: 'Northside Mechanical',
        contactName: 'Dave',
        city: 'Vaughan',
        trade: 'HVAC',
        pitch: 'voice_dispatch'
      })
    ];
  }

  /**
   * Save generated sequences to disk
   */
  saveSequences(sequences, options = {}) {
    const targetDir = options.outputDir || this.outputDir;
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const savedFiles = [];

    sequences.forEach((seq, index) => {
      const sanitizedCompany = seq.company.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      const fileName = `${String(index + 1).padStart(2, '0')}_outreach_${seq.pitch}_${sanitizedCompany}.md`;
      const filePath = path.join(targetDir, fileName);

      let content = `---
company: "${seq.company}"
pitch: "${seq.pitch}"
targetName: "${seq.targetName}"
calendarLink: "${seq.calendarLink}"
generatedAt: "${new Date().toISOString()}"
---

# Cold Outreach Sequence // ${seq.company} (${seq.pitch})

**Target:** ${seq.targetName}  
**Booking Link:** [${seq.calendarLink}](${seq.calendarLink})

---

## LinkedIn DM (Optional)
> ${seq.linkedInDM.text}

---

`;

      seq.stages.forEach(st => {
        content += `## Stage ${st.stage}: ${st.name} ${st.delayDays ? `(After ${st.delayDays} days)` : '(Initial Email)'}

**Subject:** \`${st.selectedSubject}\`

\`\`\`text
${st.body}
\`\`\`

---

`;
      });

      fs.writeFileSync(filePath, content, 'utf8');
      savedFiles.push(filePath);
    });

    const manifestPath = path.join(targetDir, 'latest_outreach_batch.json');
    const manifest = {
      generatedAt: new Date().toISOString(),
      totalSequences: sequences.length,
      author: this.persona.author,
      sequences: sequences.map(s => ({
        company: s.company,
        pitch: s.pitch,
        targetName: s.targetName,
        stagesCount: s.stages.length,
        calendarLink: s.calendarLink
      }))
    };

    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

    return {
      manifestPath,
      savedFiles,
      sequences
    };
  }
}

export default OutreachGenerator;
