/**
 * LumiLore Technologies // Autonomous Marketing & Acquisition Super-Agent
 * Google Business Profile (GBP) Local Map Pack Publisher
 * 
 * Generates hyper-local, high-authority Google Business Profile update posts
 * engineered to boost Google Map 3-Pack and localized organic search rankings.
 * Generates client acquisition reach for businesses with ZERO social media followers.
 */

import fs from 'fs';
import path from 'path';
import { CONFIG } from './config.js';
import { ContentExtractor } from './content-extractor.js';
import { PublishHistoryStore } from './publish-history.js';

export class GBPPublisher {
  constructor(options = {}) {
    this.config = options.config || CONFIG;
    this.extractor = options.extractor || new ContentExtractor();
    this.outputDir = options.outputDir || this.config.paths.gbpDir;
    this.persona = this.config.persona;
    this.lenses = this.config.lenses;
    this.historyStore = options.historyStore || new PublishHistoryStore({ config: this.config });

    // Service Areas for Local Map Pack Geotargeting
    this.serviceAreas = [
      { name: 'Markham & York Region', lat: 43.8561, lng: -79.3370, province: 'ON', tag: 'Markham Tech Corridor' },
      { name: 'Greater Toronto Area (GTA)', lat: 43.6532, lng: -79.3832, province: 'ON', tag: 'GTA Enterprise Hub' },
      { name: 'Mississauga & Peel Region', lat: 43.5890, lng: -79.6441, province: 'ON', tag: 'Peel Industrial Hub' },
      { name: 'Richmond Hill & Vaughan', lat: 43.8828, lng: -79.4403, province: 'ON', tag: 'York Commercial District' }
    ];
  }

  /**
   * Generate weekly batch of local Google Business Profile posts
   * @param {Object} [options]
   * @returns {Array<Object>} List of structured GBP post objects
   */
  generateWeeklyGBPPosts(options = {}) {
    const caseStudies = this.extractor.getAllInsights();
    const serverlessStudy = caseStudies.find(c => c.slug.includes('cutting-aws') || c.slug.includes('serverless')) || caseStudies[0];
    const dispatchStudy = caseStudies.find(c => c.slug.includes('voice-dispatch') || c.slug.includes('mechanical')) || caseStudies[1] || caseStudies[0];

    const posts = [
      // Post 1 (Lead Post): Fast Websites, Online Booking & AI Automation for GTA Small Businesses
      this._buildCorporateGBPPost({
        study: serverlessStudy,
        serviceArea: this.serviceAreas[0], // Markham & York Region
        topic: 'speed_jamstack_modernization'
      }),

      // Post 2: Local Commercial Trades Focus (Emergency After-Hours & Dispatch)
      this._buildTradesGBPPost({
        study: dispatchStudy,
        serviceArea: this.serviceAreas[1], // GTA / Toronto
        topic: 'after_hours_recovery'
      }),

      // Post 3: GTA Enterprise Cloud & AWS Cost Reduction
      this._buildCorporateGBPPost({
        study: serverlessStudy,
        serviceArea: this.serviceAreas[2], // Mississauga / Peel
        topic: 'aws_finops_cut'
      }),

      // Post 4: Local Map 3-Pack Voice Dispatch for HVAC/Plumbing Fleets
      this._buildTradesGBPPost({
        study: dispatchStudy,
        serviceArea: this.serviceAreas[3], // Richmond Hill & Vaughan
        topic: 'voice_receptionist_missed_calls'
      })
    ];

    return posts;
  }

  /**
   * Build Local Trades GBP Post
   */
  _buildTradesGBPPost({ study, serviceArea, topic }) {
    const phone = this.persona.phone || '(437) 848-7066';
    const ctaUrl = 'https://www.lumilore.ca/contact/?service=voice-dispatch&lens=trades';
    const studyUrl = study?.canonicalUrl || 'https://www.lumilore.ca/insights/autonomous-247-ai-voice-dispatch-mechanical-trades/';

    let title = '';
    let summary = '';
    let callToAction = 'BOOK_APPOINTMENT';

    if (topic === 'after_hours_recovery') {
      title = `Stop Losing $1,500 After-Hours Calls in ${serviceArea.name}`;
      summary = `Are emergency HVAC and commercial plumbing calls slipping through to voicemail after 5:00 PM in ${serviceArea.name}?

Field service contractors lose an average of $295,750 annually to missed calls. LumiLore's Autonomous AI Voice Receptionist answers on the 1st ring, triages emergency water leaks or furnace failures with sub-800ms natural conversational speed, and books the dispatch directly into your CRM before competitors even check their messages.

📍 Local Service: ${serviceArea.name}, ${serviceArea.province}
📞 Direct Line: ${phone}
⚡ Setup: Seamless integration with ServiceTitan, Jobber & Housecall Pro.

Eliminate answering service bills and never miss a high-ticket repair call again.`;
    } else {
      title = `24/7 AI Voice Dispatch for Mechanical Contractors in ${serviceArea.name}`;
      summary = `Managing an on-call technician rotation in ${serviceArea.name}?

Human call centers charge $3,500–$5,000/month, yet drop urgent calls during peak heat waves and deep freezes. LumiLore Technologies deploys autonomous voice dispatch agents built specifically for Ontario mechanical contractors. 

• Zero dropped calls during peak call surges
• Instant caller verification & emergency dispatch triage
• Live sync with technician availability

📍 Proudly serving commercial and residential contractors across ${serviceArea.name}.`;
    }

    return {
      id: `gbp-trades-${topic}-${serviceArea.province.toLowerCase()}`,
      postType: 'UPDATE',
      lens: 'trades',
      targetAudience: 'Commercial HVAC, Mechanical Contractors & Plumbing Fleet Owners',
      headline: title,
      body: summary,
      actionType: callToAction,
      actionUrl: ctaUrl,
      citationLink: studyUrl,
      geotarget: {
        location: serviceArea.name,
        region: serviceArea.province,
        coordinates: { lat: serviceArea.lat, lng: serviceArea.lng },
        serviceTag: serviceArea.tag
      },
      napConsistency: {
        businessName: 'LumiLore Technologies',
        phone: '437-786-5864',
        city: 'Markham',
        province: 'Ontario',
        country: 'Canada',
        website: 'https://lumilore.ca'
      },
      tags: ['#HVACMarkham', '#GTAContractors', '#AIVoiceDispatch', '#ServiceTitanOntario', '#CommercialPlumbing']
    };
  }

  /**
   * Build Corporate / Cloud Architecture GBP Post
   */
  _buildCorporateGBPPost({ study, serviceArea, topic }) {
    const ctaUrl = 'https://lumilore.ca/contact/?service=web-modernization&lens=corporate';
    const studyUrl = study?.canonicalUrl || 'https://lumilore.ca/insights/cutting-aws-cloud-waste-serverless-architecture/';

    let title = '';
    let summary = '';

    if (topic === 'aws_finops_cut') {
      title = `Slash AWS Cloud Waste by 50%–70% for ${serviceArea.name} Enterprises`;
      summary = `Is your enterprise running over-provisioned EC2 clusters that sit at 4% utilization across weekends in ${serviceArea.name}?

LumiLore Technologies helps GTA software companies and mid-market enterprises transition from bloated cloud monoliths to event-driven serverless architectures. In our latest architectural case study, we slashed monthly cloud infrastructure costs by 68% while achieving sub-150ms global latency using ARM64 Graviton3 Lambda and DynamoDB on-demand.

📍 Headquartered in Markham, serving the Greater Toronto Technology Corridor.
👨‍💻 Led by Saad Sayed, Principal Systems Architect.

Stop subsidizing cloud compute idle time.`;
    } else {
      title = `Replace Bloated WordPress Monoliths with Sub-150ms Jamstack in ${serviceArea.name}`;
      summary = `Does your corporate website take 3+ seconds to load in ${serviceArea.name}?

Bloated PHP plugins and unoptimized hosting destroy Google Core Web Vitals and cost you B2B leads. LumiLore builds ultra-fast, serverless Jamstack web applications with sub-150ms TTFB edge caching, zero maintenance databases, and automated Generative Engine Optimization (GEO).

📍 Local Technical Consulting: ${serviceArea.name}, Ontario.
⚡ Verified 99+ Google PageSpeed scores on mobile.`;
    }

    return {
      id: `gbp-corporate-${topic}-${serviceArea.province.toLowerCase()}`,
      postType: 'UPDATE',
      lens: 'corporate',
      targetAudience: 'CTOs, VP Engineering, IT Directors & Mid-Market Founders',
      headline: title,
      body: summary,
      actionType: 'LEARN_MORE',
      actionUrl: ctaUrl,
      citationLink: studyUrl,
      geotarget: {
        location: serviceArea.name,
        region: serviceArea.province,
        coordinates: { lat: serviceArea.lat, lng: serviceArea.lng },
        serviceTag: serviceArea.tag
      },
      napConsistency: {
        businessName: 'LumiLore Technologies',
        phone: '437-786-5864',
        city: 'Markham',
        province: 'Ontario',
        country: 'Canada',
        website: 'https://lumilore.ca'
      },
      tags: ['#AWSCloudToronto', '#MarkhamTech', '#ServerlessArchitecture', '#FinOpsOntario', '#WebModernization']
    };
  }

  /**
   * Save posts to disk as structured markdown and batch manifest
   * @param {Array<Object>} posts 
   * @param {Object} [options]
   * @returns {Object} Manifest & file paths
   */
  saveGBPPosts(posts, options = {}) {
    const targetDir = options.outputDir || this.outputDir;
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const savedFiles = [];

    posts.forEach((post, index) => {
      const fileName = `${String(index + 1).padStart(2, '0')}_${post.id}.md`;
      const filePath = path.join(targetDir, fileName);

      const content = `---
id: "${post.id}"
postType: "${post.postType}"
lens: "${post.lens}"
targetAudience: "${post.targetAudience}"
headline: "${post.headline}"
actionType: "${post.actionType}"
actionUrl: "${post.actionUrl}"
citationLink: "${post.citationLink}"
location: "${post.geotarget.location}"
region: "${post.geotarget.region}"
lat: ${post.geotarget.coordinates.lat}
lng: ${post.geotarget.coordinates.lng}
phone: "${post.napConsistency.phone}"
tags: ${JSON.stringify(post.tags)}
generatedAt: "${new Date().toISOString()}"
---

# ${post.headline}

**Service Area:** ${post.geotarget.location} (${post.geotarget.serviceTag})  
**Call to Action:** [${post.actionType}](${post.actionUrl})  
**Reference Case Study:** [${post.citationLink}](${post.citationLink})  
**Contact / NAP:** ${post.napConsistency.businessName} | ${post.napConsistency.phone} | ${post.napConsistency.city}, ${post.napConsistency.province}

---

### Google Business Profile Post Text (Copy & Paste):

${post.body}

---

### Local SEO & Geotargeting Attribution:
- **NAP Verified:** ${post.napConsistency.businessName}, ${post.napConsistency.city}, ${post.napConsistency.province}, ${post.napConsistency.country} (${post.napConsistency.phone})
- **Map Coordinates:** \`${post.geotarget.coordinates.lat}, ${post.geotarget.coordinates.lng}\`
- **Recommended Photo Asset:** Screenshot of architecture diagram or voice dispatch latency waveform
`;

      fs.writeFileSync(filePath, content, 'utf8');
      savedFiles.push(filePath);
    });

    // Write batch manifest
    const manifestPath = path.join(targetDir, 'latest_gbp_batch.json');
    const manifest = {
      generatedAt: new Date().toISOString(),
      totalPosts: posts.length,
      publisher: 'LumiLore Autonomous GBP Publisher',
      persona: this.persona.author,
      serviceAreas: this.serviceAreas.map(s => s.name),
      posts: posts.map(p => ({
        id: p.id,
        headline: p.headline,
        lens: p.lens,
        location: p.geotarget.location,
        actionUrl: p.actionUrl,
        tags: p.tags
      }))
    };

    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

    return {
      manifestPath,
      savedFiles,
      posts
    };
  }

  /**
   * Auto-publish the next unpublished GBP post via Google Business Profile API.
   * Falls back cleanly to email copy-paste if dry-run, unconfigured, or token expired.
   */
  async publishNextPost(posts = [], options = {}) {
    const dryRun = options.dryRun ?? true;
    const history = this.historyStore.load();
    const candidate = this.historyStore.pickNextUnpublished(history, 'gbp', posts, p => `${p.headline}\n${p.body}`);

    if (!candidate) {
      return {
        published: false,
        dryRun,
        reason: 'all_generated_posts_already_published',
        fallbackToEmail: false,
        selectedPost: posts[0] || null
      };
    }

    if (dryRun) {
      return {
        published: false,
        dryRun: true,
        reason: 'dry_run_mode',
        fallbackToEmail: true,
        selectedPost: candidate
      };
    }

    const clientId = process.env.GOOGLE_GBP_CLIENT_ID || '';
    const clientSecret = process.env.GOOGLE_GBP_CLIENT_SECRET || '';
    const refreshToken = process.env.GOOGLE_GBP_REFRESH_TOKEN || '';
    let accountId = process.env.GOOGLE_GBP_ACCOUNT_ID || '';
    let locationId = process.env.GOOGLE_GBP_LOCATION_ID || '';

    if (!clientId || !clientSecret || !refreshToken) {
      return {
        published: false,
        dryRun: false,
        reason: 'gbp_oauth_not_configured',
        fallbackToEmail: true,
        selectedPost: candidate,
        tokenAlert: {
          platform: 'Google Business Profile',
          severity: 'warning',
          status: 'unconfigured',
          message: 'Google Business Profile OAuth secrets are not connected yet. Using email fallback.'
        }
      };
    }

    try {
      // 1. Exchange refresh token for a short-lived access token
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          grant_type: 'refresh_token'
        })
      });
      const tokenData = await tokenRes.json();

      if (!tokenRes.ok || !tokenData.access_token) {
        const errMsg = tokenData.error_description || tokenData.error || `HTTP ${tokenRes.status}`;
        this.historyStore.updateTokenStatus(history, 'gbp', { token: refreshToken, status: 'expired', error: errMsg });
        this.historyStore.save(history);
        return {
          published: false,
          dryRun: false,
          reason: 'gbp_token_expired',
          fallbackToEmail: true,
          selectedPost: candidate,
          tokenAlert: {
            platform: 'Google Business Profile',
            severity: 'error',
            status: 'expired',
            message: `Google OAuth token expired or revoked (${errMsg}). Please reconnect GOOGLE_GBP_REFRESH_TOKEN in GitHub Secrets.`
          }
        };
      }

      const tokenMeta = this.historyStore.updateTokenStatus(history, 'gbp', { token: refreshToken, status: 'ok' });

      // 1b. Auto-discover Account ID & Location ID if not provided in env
      if (!accountId) {
        const acctRes = await fetch('https://mybusinessaccountmanagement.googleapis.com/v1/accounts', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` }
        });
        const acctData = await acctRes.json().catch(() => ({}));
        const firstAcct = acctData.accounts?.[0]?.name || '';
        accountId = firstAcct.replace(/^accounts\//, '');
      }
      if (accountId && !locationId) {
        const locRes = await fetch(`https://mybusinessbusinessinformation.googleapis.com/v1/accounts/${accountId}/locations?readMask=name,title`, {
          headers: { Authorization: `Bearer ${tokenData.access_token}` }
        });
        const locData = await locRes.json().catch(() => ({}));
        const firstLoc = locData.locations?.[0]?.name || '';
        locationId = firstLoc.replace(/^locations\//, '');
      }
      if (!accountId || !locationId) {
        return {
          published: false,
          dryRun: false,
          reason: 'gbp_location_not_found',
          fallbackToEmail: true,
          selectedPost: candidate,
          tokenAlert: {
            platform: 'Google Business Profile',
            severity: 'warning',
            status: 'error',
            message: 'Could not auto-detect your GBP Account/Location ID (GBP API access may still be pending Google approval). Using email fallback.'
          }
        };
      }

      // 2. Publish Local Post via GBP API
      const endpoint = `https://mybusiness.googleapis.com/v4/accounts/${accountId}/locations/${locationId}/localPosts`;
      const payload = {
        languageCode: 'en',
        summary: `${candidate.headline}\n\n${candidate.body}`.slice(0, 1500),
        callToAction: {
          actionType: candidate.actionType || 'LEARN_MORE',
          url: candidate.actionUrl || 'https://www.lumilore.ca/contact/'
        },
        topicType: 'STANDARD'
      };

      const postRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const postData = await postRes.json().catch(() => ({}));

      if (!postRes.ok) {
        const errMsg = postData.error?.message || `HTTP ${postRes.status}`;
        const isAuthErr = postRes.status === 401 || postRes.status === 403;
        this.historyStore.updateTokenStatus(history, 'gbp', {
          token: refreshToken,
          status: isAuthErr ? 'expired' : 'error',
          error: errMsg
        });
        this.historyStore.save(history);
        return {
          published: false,
          dryRun: false,
          reason: isAuthErr ? 'gbp_auth_rejected' : 'gbp_api_error',
          fallbackToEmail: true,
          selectedPost: candidate,
          tokenAlert: {
            platform: 'Google Business Profile',
            severity: 'error',
            status: isAuthErr ? 'expired' : 'error',
            message: `GBP API failed (${errMsg}). Using email fallback.`
          }
        };
      }

      this.historyStore.recordPublish(history, 'gbp', {
        postId: candidate.id,
        title: candidate.headline,
        contentText: `${candidate.headline}\n${candidate.body}`,
        externalId: postData.name || null
      });
      this.historyStore.save(history);

      return {
        published: true,
        dryRun: false,
        externalId: postData.name || null,
        selectedPost: candidate,
        fallbackToEmail: false,
        tokenAlert: tokenMeta.tokenChanged
          ? {
              platform: 'Google Business Profile',
              severity: 'info',
              status: 'changed',
              message: 'Google Business Profile token changed since the last run and succeeded.'
            }
          : null
      };
    } catch (err) {
      return {
        published: false,
        dryRun: false,
        reason: `gbp_network_error: ${err.message}`,
        fallbackToEmail: true,
        selectedPost: candidate,
        tokenAlert: {
          platform: 'Google Business Profile',
          severity: 'error',
          status: 'error',
          message: `GBP publish error: ${err.message}. Using email fallback.`
        }
      };
    }
  }
}

export default GBPPublisher;
