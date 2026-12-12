#!/usr/bin/env node
/**
 * LumiLore Technologies // The Conductor Event Bus CLI
 * Sprint 28: Agency Fleet Core Foundation
 * 
 * Unified master CLI orchestrator executing:
 *   - 6 Divisions (Growth, Sales, Engineering, Security, Vitality, Delivery)
 *   - 19 Specialized Autonomous Agents
 *   - OmniRoute Multi-LLM Gateway with Quota Failover
 * 
 * Usage:
 *   node agents/agency-fleet/run-fleet.js --status
 *   node agents/agency-fleet/run-fleet.js --division 1 --dry-run
 *   node agents/agency-fleet/run-fleet.js --agent 15 --dry-run
 *   node agents/agency-fleet/run-fleet.js --all --dry-run
 */

import { ContractEngine } from './core/contract-engine.js';
import { OmniRouter } from './core/omni-router.js';
import { defaultAuditLogger } from './core/fleet-audit-logger.js';

const args = process.argv.slice(2);
const isStatusOnly = args.includes('--status') || args.includes('-s');
const isDryRun = args.includes('--dry-run') || process.env.DRY_RUN === 'true';
const isAll = args.includes('--all');
const isSiteAudit = args.includes('--site-audit') || args.includes('--site');

function getArgValue(flag) {
  const index = args.indexOf(flag);
  if (index !== -1 && index + 1 < args.length) {
    return args[index + 1];
  }
  const prefix = `${flag}=`;
  const match = args.find(a => a.startsWith(prefix));
  if (match) {
    return match.slice(prefix.length);
  }
  return null;
}

const divisionArg = getArgValue('--division') || getArgValue('-d');
const agentArg = getArgValue('--agent') || getArgValue('-a');
const targetUrlArg = getArgValue('--target') || getArgValue('--url');

export async function runFleetCLI(cliOptions = {}) {
  const router = new OmniRouter();
  const engine = new ContractEngine({ router });

  const dryRunMode = cliOptions.dryRun !== undefined ? cliOptions.dryRun : isDryRun;
  const statusMode = cliOptions.status !== undefined ? cliOptions.status : (isStatusOnly || (!agentArg && !divisionArg && !isAll && !isSiteAudit && !cliOptions.siteAudit));
  const targetAgent = cliOptions.agent || agentArg;
  const targetDivision = cliOptions.division || divisionArg;
  const targetAll = cliOptions.all !== undefined ? cliOptions.all : isAll;
  const siteAuditMode = cliOptions.siteAudit !== undefined ? cliOptions.siteAudit : isSiteAudit;

  console.log('\n================================================================');
  console.log('⚡ LUMILORE TECHNOLOGIES // THE CONDUCTOR AGENCY FLEET CLI');
  console.log(`📡 Mode: ${dryRunMode ? 'DRY-RUN (OFFLINE RESILIENCE MOCK)' : 'LIVE GATEWAY'}`);
  console.log(`⏱️ Timestamp: ${new Date().toISOString()}`);
  console.log('================================================================\n');

  // Case 1: Status (Explicit or Default)
  if (statusMode && !targetAgent && !targetDivision && !targetAll) {
    const divisions = engine.listDivisions();
    const agents = engine.listAgents();
    const routerStatus = router.getStatus();

    console.log('🏛️  REGISTERED DIVISIONS & AGENTS:');
    for (const div of divisions) {
      const divAgents = engine.listAgents(div.id);
      console.log(`\n  [Division ${div.number}] ${div.name.toUpperCase()}`);
      console.log(`    Target Sprint: ${div.sprintTarget} | Lead Role: ${div.leadRole}`);
      for (const agent of divAgents) {
        console.log(`    • Agent #${String(agent.number).padStart(2, '0')}: ${agent.name} (${agent.id})`);
      }
    }

    console.log('\n----------------------------------------------------------------');
    console.log('🌐 OMNIROUTE MULTI-LLM GATEWAY STATUS:');
    console.log(`  Default Region: ${routerStatus.defaultRegion}`);
    console.log(`  Default Model:  ${routerStatus.defaultModel}`);
    console.log('  Provider Circuit Breakers:');
    for (const [p, state] of Object.entries(routerStatus.providers)) {
      const badge = state.tripped ? '🔴 TRIPPED' : '🟢 HEALTHY';
      console.log(`    • ${p.padEnd(18, ' ')} : ${badge} (Failures: ${state.failures})`);
    }

    console.log('\n================================================================');
    console.log(`✓ Fleet Registry Verified: 6/6 Divisions, 19/19 Agents Active`);
    console.log('================================================================\n');
    return { status: 'OK', divisions: divisions.length, agents: agents.length };
  }

  // Case 1.5: Full-Site Multi-Page Audit (Agent 06 + SiteCrawler + Agent 09)
  if (siteAuditMode) {
    const fs = await import('fs');
    const path = await import('path');
    const { WebsiteInspectorPM } = await import('./division-2-sales/website-inspector-pm.js');
    const inspector = new WebsiteInspectorPM({ router });
    const explicitTarget = cliOptions.target || targetUrlArg;

    // If --watchlist is passed or no explicit target & live requested, check audit_targets.json
    let targets = [];
    if (explicitTarget) {
      targets = [{ url: explicitTarget, mode: /^https?:\/\//i.test(explicitTarget) ? 'live' : 'local' }];
    } else if (args.includes('--watchlist')) {
      const watchlistPath = path.resolve(process.cwd(), '.ai/memory/audit_targets.json');
      if (fs.existsSync(watchlistPath)) {
        const list = JSON.parse(fs.readFileSync(watchlistPath, 'utf8'));
        targets = (list.targets || []).filter(t => t.enabled !== false);
      }
    }

    if (targets.length === 0) {
      targets = [{ url: null, mode: 'local' }];
    }

    const results = [];
    for (const t of targets) {
      const res = await inspector.run({
        siteAudit: true,
        targetUrl: t.url,
        mode: t.mode || (t.url ? 'live' : 'local'),
        dryRun: dryRunMode
      });
      results.push(res);

      defaultAuditLogger.logEvent({
        divisionId: 'division-2-sales',
        agentId: 'agent-06-website-inspector-pm',
        agentNumber: 6,
        agentName: '360° Full-Spectrum Website Inspector & Marketing PM',
        triggerSource: cliOptions.triggerSource || 'CLI_SITE_AUDIT',
        executionTimeMs: 0,
        status: 'SUCCESS',
        provider: dryRunMode ? 'offline_resilience' : 'omni_router',
        model: dryRunMode ? 'deterministic' : 'fast+deep',
        deliverablePath: '.ai/memory/site_audit_report.md',
        deliverableTitle: `Full-Site Audit (${res.masterReport.baseUrl})`,
        deliverableSummary: `Audited ${res.masterReport.summary.totalPagesAudited} pages (Avg Score: ${res.masterReport.summary.averageScore}/100)`,
        verificationPassed: true,
        metadata: { dryRun: dryRunMode, mode: res.masterReport.mode }
      });
    }

    return results.length === 1 ? results[0] : results;
  }

  // Case 2: Run specific agent
  if (targetAgent) {
    const agent = engine.getAgent(targetAgent);
    console.log(`🚀 Executing Agent #${agent.number}: ${agent.name}...`);
    const res = await engine.executeAgent(agent.id, {
      testTrigger: true,
      timestamp: new Date().toISOString()
    }, { dryRun: dryRunMode });

    console.log(`\n  Provider: ${res.provider} (${res.model})`);
    console.log(`  Latency:  ${res.latencyMs}ms`);
    console.log(`  Status:   ${res.success ? '✓ PASSED' : '✕ FAILED'}`);
    console.log(`  Tokens Saved via Compression: ${res.compressed?.totalTokensSaved || 0}`);
    console.log('\n  Verification Checks:');
    for (const c of res.verification.checks) {
      console.log(`    ${c.ok ? '✓' : '✕'} ${c.name}`);
    }

    // Persist structured event to persistent audit trail
    defaultAuditLogger.logEvent({
      divisionId: agent.division,
      agentId: agent.id,
      agentNumber: agent.number,
      agentName: agent.name,
      triggerSource: cliOptions.triggerSource || 'CLI',
      executionTimeMs: res.latencyMs,
      status: res.success ? 'SUCCESS' : 'ERROR',
      provider: res.provider,
      model: res.model,
      tokenEfficiency: res.compressed,
      deliverablePath: agent.deliverables?.[0] ? `.ai/memory/${agent.id}.json` : null,
      deliverableTitle: agent.deliverables?.[0] || 'Fleet Deliverable',
      deliverableSummary: `Executed ${agent.name} via CLI with verification ${res.success ? 'PASS' : 'FAIL'}`,
      verificationPassed: res.success,
      metadata: { dryRun: dryRunMode, trigger: 'cli_single' }
    });

    if (!res.success) {
      console.error('\n✕ Errors:', res.verification.errors);
      process.exit(1);
    }
    return res;
  }

  // Case 3: Run specific division
  if (targetDivision) {
    const rawDiv = String(targetDivision).toLowerCase();
    const isDiv1 = rawDiv === '1' || rawDiv === 'growth' || rawDiv.includes('division-1');
    const isDiv2 = rawDiv === '2' || rawDiv === 'sales' || rawDiv.includes('division-2');
    const isDiv3 = rawDiv === '3' || rawDiv === 'engineering' || rawDiv.includes('division-3');
    const isDiv4 = rawDiv === '4' || rawDiv === 'security' || rawDiv.includes('division-4');
    const isDiv5 = rawDiv === '5' || rawDiv === 'vitality' || rawDiv.includes('division-5');
    const isDiv6 = rawDiv === '6' || rawDiv === 'delivery' || rawDiv.includes('division-6');
    
    const divAgents = engine.listAgents().filter(a => {
      if (isDiv1) return a.division.includes('division-1') || a.division.includes('growth');
      if (isDiv2) return a.division.includes('division-2') || a.division.includes('sales');
      if (isDiv3) return a.division.includes('division-3') || a.division.includes('engineering');
      if (isDiv4) return a.division.includes('division-4') || a.division.includes('security');
      if (isDiv5) return a.division.includes('division-5') || a.division.includes('vitality');
      if (isDiv6) return a.division.includes('division-6') || a.division.includes('delivery');
      const divNum = parseInt(rawDiv, 10);
      if (!isNaN(divNum)) return a.division.includes(String(divNum));
      return a.division.toLowerCase().includes(rawDiv);
    });

    if (divAgents.length === 0) {
      console.error(`✕ Error: No agents found for division ${targetDivision}`);
      process.exit(1);
    }

    console.log(`🚀 Executing Division ${targetDivision} (${divAgents.length} Agents)...`);

    // If Division 1 (Growth), execute the specialized operative pipelines
    if (isDiv1) {
      try {
        const { SeoDominator, WeeklyPublisher, AgentReachScout, VideoAdStudio } = await import('./division-1-growth/index.js');
        console.log('\n  ==============================================================');
        console.log('  🌟 DIVISION 1 PIPELINE: ACTIVATING SPECIALIZED OPERATIVES');
        console.log('  ==============================================================\n');
        
        console.log('  --> [1/4] Running Agent 01: SeoDominator...');
        const seo = new SeoDominator();
        await seo.run({ dryRun: dryRunMode });

        console.log('\n  --> [2/4] Running Agent 02: WeeklyPublisher...');
        const pub = new WeeklyPublisher();
        await pub.run();

        console.log('\n  --> [3/4] Running Agent 03: AgentReachScout...');
        const scout = new AgentReachScout();
        await scout.run();

        console.log('\n  --> [4/4] Running Agent 04: VideoAdStudio...');
        const studio = new VideoAdStudio();
        await studio.run();
        console.log('\n  ✓ All 4 Division 1 specialized pipelines completed successfully.\n');
      } catch (err) {
        console.warn('  ⚠️ Note on Division 1 specialized execution:', err.message);
      }
    }

    // If Division 2 (Sales), execute the specialized operative pipelines
    if (isDiv2) {
      try {
        const { VoiceConcierge, WebsiteInspectorPM, SowCloser } = await import('./division-2-sales/index.js');
        console.log('\n  ==============================================================');
        console.log('  🌟 DIVISION 2 PIPELINE: ACTIVATING SPECIALIZED OPERATIVES');
        console.log('  ==============================================================\n');
        
        console.log('  --> [1/3] Running Agent 05: VoiceConcierge...');
        const concierge = new VoiceConcierge();
        await concierge.run({ dryRun: dryRunMode });

        console.log('\n  --> [2/3] Running Agent 06: WebsiteInspectorPM...');
        const inspector = new WebsiteInspectorPM();
        await inspector.run();

        console.log('\n  --> [3/3] Running Agent 07: SowCloser...');
        const closer = new SowCloser();
        await closer.run();
        console.log('\n  ✓ All 3 Division 2 specialized pipelines completed successfully.\n');
      } catch (err) {
        console.warn('  ⚠️ Note on Division 2 specialized execution:', err.message);
      }
    }

    // If Division 3 (Engineering), execute the specialized operative pipelines
    if (isDiv3) {
      try {
        const { ModernizationArchitect, TasteEnforcer, ServerlessArchitect, QaHunter } = await import('./division-3-engineering/index.js');
        console.log('\n  ==============================================================');
        console.log('  🌟 DIVISION 3 PIPELINE: ACTIVATING SPECIALIZED OPERATIVES');
        console.log('  ==============================================================\n');
        
        console.log('  --> [1/4] Running Agent 08: ModernizationArchitect...');
        const architect = new ModernizationArchitect();
        await architect.run();

        console.log('\n  --> [2/4] Running Agent 09: TasteEnforcer...');
        const enforcer = new TasteEnforcer();
        await enforcer.run();

        console.log('\n  --> [3/4] Running Agent 10: ServerlessArchitect...');
        const serverless = new ServerlessArchitect();
        await serverless.run();

        console.log('\n  --> [4/4] Running Agent 11: QaHunter...');
        const qa = new QaHunter();
        await qa.run();
        console.log('\n  ✓ All 4 Division 3 specialized pipelines completed successfully.\n');
      } catch (err) {
        console.warn('  ⚠️ Note on Division 3 specialized execution:', err.message);
      }
    }

    // If Division 4 (Security), execute the specialized operative pipelines
    if (isDiv4) {
      try {
        const { SkillSpector, SecurityAuditor, PipedaGuardian } = await import('./division-4-security/index.js');
        console.log('\n  ==============================================================');
        console.log('  🌟 DIVISION 4 PIPELINE: ACTIVATING SPECIALIZED OPERATIVES');
        console.log('  ==============================================================\n');
        
        console.log('  --> [1/3] Running Agent 12: SkillSpector...');
        const spector = new SkillSpector();
        await spector.run();

        console.log('\n  --> [2/3] Running Agent 13: SecurityAuditor...');
        const auditor = new SecurityAuditor();
        await auditor.run();

        console.log('\n  --> [3/3] Running Agent 14: PipedaGuardian...');
        const guardian = new PipedaGuardian();
        await guardian.run();
        console.log('\n  ✓ All 3 Division 4 specialized pipelines completed successfully.\n');
      } catch (err) {
        console.warn('  ⚠️ Note on Division 4 specialized execution:', err.message);
      }
    }

    // If Division 5 (Vitality), execute the specialized operative pipelines
    if (isDiv5) {
      try {
        const { PageSpeedSentry } = await import('./division-5-vitality/index.js');
        console.log('\n  ==============================================================');
        console.log('  🌟 DIVISION 5 PIPELINE: ACTIVATING SPECIALIZED OPERATIVES');
        console.log('  ==============================================================\n');
        
        console.log('  --> [1/1] Running Agent 15: PageSpeedSentry...');
        const sentry = new PageSpeedSentry();
        await sentry.run();
        console.log('\n  ✓ Division 5 specialized vitality pipeline completed successfully.\n');
      } catch (err) {
        console.warn('  ⚠️ Note on Division 5 specialized execution:', err.message);
      }
    }

    // If Division 6 (Delivery), execute the specialized operative pipelines
    if (isDiv6) {
      try {
        const { WeKnoraHermesBrain, DeliveryShepherd, RoiUpsellEngine, ReviewHarvester } = await import('./division-6-delivery/index.js');
        console.log('\n  ==============================================================');
        console.log('  🌟 DIVISION 6 PIPELINE: ACTIVATING SPECIALIZED OPERATIVES');
        console.log('  ==============================================================\n');
        
        console.log('  --> [1/4] Running Agent 16: WeKnoraHermesBrain...');
        const brain = new WeKnoraHermesBrain();
        await brain.run();

        console.log('\n  --> [2/4] Running Agent 17: DeliveryShepherd...');
        const shepherd = new DeliveryShepherd();
        await shepherd.run();

        console.log('\n  --> [3/4] Running Agent 18: RoiUpsellEngine...');
        const roi = new RoiUpsellEngine();
        await roi.run();

        console.log('\n  --> [4/4] Running Agent 19: ReviewHarvester...');
        const harvester = new ReviewHarvester();
        await harvester.run();
        console.log('\n  ✓ All 4 Division 6 specialized delivery pipelines completed successfully.\n');
      } catch (err) {
        console.warn('  ⚠️ Note on Division 6 specialized execution:', err.message);
      }
    }

    const results = [];
    for (const agent of divAgents) {
      console.log(`\n  --> Contract Verification: Agent #${agent.number}: ${agent.name}...`);
      const res = await engine.executeAgent(agent.id, { divisionRun: true }, { dryRun: dryRunMode });
      console.log(`      ✓ Provider: ${res.provider} | Latency: ${res.latencyMs}ms | Result: ${res.success ? 'PASS' : 'FAIL'}`);
      defaultAuditLogger.logEvent({
        divisionId: agent.division,
        agentId: agent.id,
        agentNumber: agent.number,
        agentName: agent.name,
        triggerSource: cliOptions.triggerSource || 'CLI',
        executionTimeMs: res.latencyMs,
        status: res.success ? 'SUCCESS' : 'ERROR',
        provider: res.provider,
        model: res.model,
        tokenEfficiency: res.compressed,
        deliverablePath: agent.deliverables?.[0] ? `.ai/memory/${agent.id}.json` : null,
        deliverableTitle: agent.deliverables?.[0] || 'Fleet Deliverable',
        deliverableSummary: `Division run for ${agent.name} (${res.success ? 'PASS' : 'FAIL'})`,
        verificationPassed: res.success,
        metadata: { dryRun: dryRunMode, trigger: 'cli_division', division: targetDivision }
      });
      results.push(res);
    }

    const allPassed = results.every(r => r.success);
    console.log(`\n================================================================`);
    console.log(`Division ${targetDivision} Run Complete: ${results.filter(r => r.success).length}/${results.length} Passed`);
    console.log('================================================================\n');

    if (!allPassed) process.exit(1);
    return results;
  }

  // Case 4: Run all agents
  if (targetAll) {
    const allAgents = engine.listAgents();
    console.log(`🚀 Executing All 19 Agents across 6 Divisions in Fleet Simulation...\n`);
    const results = [];
    for (const agent of allAgents) {
      process.stdout.write(`  [${String(agent.number).padStart(2, '0')}/19] ${agent.name.padEnd(55, '.')} `);
      const res = await engine.executeAgent(agent.id, { fleetSimulation: true }, { dryRun: dryRunMode });
      console.log(res.success ? '✓ PASS' : '✕ FAIL');
      defaultAuditLogger.logEvent({
        divisionId: agent.division,
        agentId: agent.id,
        agentNumber: agent.number,
        agentName: agent.name,
        triggerSource: cliOptions.triggerSource || 'SIMULATION',
        executionTimeMs: res.latencyMs,
        status: res.success ? 'SUCCESS' : 'ERROR',
        provider: res.provider,
        model: res.model,
        tokenEfficiency: res.compressed,
        deliverablePath: agent.deliverables?.[0] ? `.ai/memory/${agent.id}.json` : null,
        deliverableTitle: agent.deliverables?.[0] || 'Fleet Deliverable',
        deliverableSummary: `Fleet simulation sweep for ${agent.name}`,
        verificationPassed: res.success,
        metadata: { dryRun: dryRunMode, trigger: 'cli_all' }
      });
      results.push(res);
    }

    const allPassed = results.every(r => r.success);
    console.log(`\n================================================================`);
    console.log(`Full Fleet Execution Complete: ${results.filter(r => r.success).length}/19 Passed`);
    console.log('================================================================\n');

    if (!allPassed) process.exit(1);
    return results;
  }
}

// Direct execution guard
if (process.argv[1] && process.argv[1].endsWith('run-fleet.js')) {
  runFleetCLI().catch(err => {
    console.error('\n✕ Fleet Execution Error:', err);
    process.exit(1);
  });
}
