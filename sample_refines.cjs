'use strict';

// Generate offline weapon refinement endpoint samples with the pinned calculator.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {gunzipSync} = require('node:zlib');
const {rolePool} = require('./equipment');
const templates = require('./templates.json');
const gear = require('./gear.json');

const workerCount = 6;
const batchSize = 20;
const tiers = [0, 2, 6];
const engineHash = 'f52ac56a836c57641fdfd8211755d6bae4483993ee72eafd31234239ba9a7c7c';
const hash = data => createHash('sha256').update(data).digest('hex');
const output = path.join(__dirname, 'refines.json');

function makeJob(teamIndex, tier, index, weapon, refine, key) {
  const {tid, slots} = templates.teams[teamIndex];
  return {
    tid,
    idx: key,
    lead: [0, 1, 4].indexOf(slots[0][0]),
    slots: slots.map(([id, name, base, , baseRefine, , set], slot) => [
      name, id === 11 ? 1 : id >= 5 ? 6 : tier,
      index === slot ? weapon : base,
      index === slot ? refine : baseRefine,
      set
    ])
  };
}

function sampleJobs() {
  const jobs = [];
  for (const [teamIndex, {slots}] of templates.teams.entries()) {
    for (const tier of tiers) {
      for (const [slot, [id, , base]] of slots.entries()) {
        const weapons = new Set([base, ...gear.pools[rolePool(id, slot)]]);
        for (const weapon of weapons) {
          const defaultRefine = gear.items[weapon][2];
          assert([1, 5].includes(defaultRefine), 'Missing endpoint for ' + weapon);
          const refine = defaultRefine === 1 ? 5 : 1;
          const key = [teamIndex, tier, 'w', slot, weapon, -1, refine].join('/');
          jobs.push(makeJob(teamIndex, tier, slot, weapon, refine, key));
        }
      }
    }
  }
  assert.equal(new Set(jobs.map(job => job.idx)).size, jobs.length);
  return jobs;
}

function probeJobs() {
  const saved = new Map(require('./measurements.json').map(row => [row[0], row]));
  const combinations = new Map();
  for (const [teamIndex, {slots}] of templates.teams.entries()) {
    const lead = slots[0][0];
    const yaeSlot = slots.findIndex(([id]) => id === 11);
    const group = [lead, yaeSlot !== -1].join('/');
    if (combinations.has(group)) continue;

    const slot = yaeSlot !== -1 ? yaeSlot : 0;
    const weapon = gear.pools[rolePool(slots[slot][0], slot)].find(id => id !== slots[slot][2]);
    combinations.set(group, tiers.flatMap(tier => {
      const baseline = [teamIndex, tier, 'base', -1, 0, -1, 0].join('/');
      const variant = [teamIndex, tier, 'w', slot, weapon, -1, 0].join('/');
      return [
        [makeJob(teamIndex, tier, -1, 0, 0, baseline), saved.get(baseline)],
        [makeJob(teamIndex, tier, slot, weapon, gear.items[weapon][2], variant), saved.get(variant)]
      ];
    }));
  }
  return [...combinations.values()].flat();
}

function validate(records, jobs) {
  assert.equal(records.length, jobs.length, 'Unexpected sample count');
  records.forEach((record, index) => {
    const {idx, lead} = jobs[index];
    assert.equal(record.length, 4, idx);
    const [key, dps, axis, parts] = record;
    assert.equal(key, idx);
    assert(Number.isSafeInteger(dps) && dps > 0, key);
    assert(lead === 2 ? axis === 'L' || axis === 'S' : axis === '', key);
    assert(parts.length === 4 && parts.every(part => Number.isSafeInteger(part) && part >= 0), key);
    assert(parts.reduce((sum, part) => sum + part, 0) <= dps + 5, key);
  });
}

function workerSource() {
  const engine = gunzipSync(fs.readFileSync(path.join(__dirname, '.cache/engine.gz')));
  assert.equal(hash(engine), engineHash, 'Unexpected public engine build');
  const worker = fs.readFileSync(path.join(__dirname, 'worker.js'), 'utf8');
  // Keep rotations and allocations in the normal worker. Expose the contributions
  // using the same instrumentation as replay_equipment.cjs.
  const result = 'return [r.total/b.setup.duration,flow];';
  const row = "toUpperCase()[0]:''";
  assert.equal(worker.split(result).length, 2);
  assert.equal(worker.split(row).length, 2);
  return engine.toString() + ';\n' + worker
    .replace(result, 'return [r.total/b.setup.duration,flow,slots.map(([n])=>Math.round((r.byCharacter[n]||0)/b.setup.duration))];')
    .replace(row, row + ',a[2]');
}

async function main() {
  const jobs = sampleJobs();
  const sortedJobs = [...jobs].sort((a, b) => a.idx < b.idx ? -1 : Number(a.idx > b.idx));
  if (process.argv.includes('--verify')) {
    validate(JSON.parse(fs.readFileSync(output, 'utf8')), sortedJobs);
    console.log('Verified ' + jobs.length + ' unique refinement endpoints');
    return;
  }
  const source = workerSource();
  const probe = probeJobs();
  assert(probe.length > 0 && probe.every(([, sample]) => sample), 'Missing replay probes');

  const batches = [];
  for (let start = 0; start < jobs.length; start += batchSize) batches.push(jobs.slice(start, start + batchSize));
  const signature = hash(source + JSON.stringify([batches, templates.danica]));
  const checkpoints = path.join(os.tmpdir(), 'star-team-refines-' + signature.slice(0, 20));
  fs.mkdirSync(checkpoints, {recursive: true});
  const checkpoint = index => path.join(checkpoints, index + '.json');
  const saved = new Map();
  const pending = [];
  let completed = 0;
  for (const [index, batch] of batches.entries()) {
    if (!fs.existsSync(checkpoint(index))) {
      pending.push([index, batch]);
      continue;
    }
    const records = JSON.parse(fs.readFileSync(checkpoint(index), 'utf8'));
    validate(records, batch);
    saved.set(index, records);
    completed += records.length;
  }
  console.log('Sampling ' + jobs.length + ' endpoints. Resuming from ' + completed + ' values in ' + checkpoints);

  if (pending.length) {
    const {chromium} = require('playwright');
    const browser = await chromium.launch({channel: 'msedge', headless: true, chromiumSandbox: true});
    try {
      const page = await browser.newPage({offline: true});
      await page.route('**/*', route => route.abort());
      await page.exposeFunction('saveRefineBatch', (index, records) => {
        assert(!saved.has(index), 'Duplicate batch ' + index);
        validate(records, batches[index]);
        const temp = checkpoint(index) + '.' + process.pid + '.tmp';
        fs.writeFileSync(temp, JSON.stringify(records));
        fs.renameSync(temp, checkpoint(index));
        saved.set(index, records);
        completed += records.length;
        if (saved.size % 12 === 0 || completed === jobs.length) console.log(completed + '/' + jobs.length);
      });
      await page.exposeFunction('refineProbesPassed', () => console.log(probe.length + ' replay probes matched'));
      await page.evaluate(async ({source, danica, pending, probe, workerCount}) => {
        const url = URL.createObjectURL(new Blob([source], {type: 'text/javascript'}));
        const workers = Array.from({length: workerCount}, () => new Worker(url));
        let next = 0;
        function run(worker, rows) {
          return new Promise((resolve, reject) => {
            worker.onerror = event => reject(Error(event.message));
            worker.onmessage = ({data}) => {
              if (data.error) reject(Error(data.error));
              else resolve(data.records);
            };
            worker.postMessage({rows, danica});
          });
        }

        try {
          await Promise.all(workers.map(async (worker, index) => {
            const subset = probe.filter((_, i) => i % workers.length === index);
            const measured = await run(worker, subset.map(([job]) => job));
            if (JSON.stringify(measured) !== JSON.stringify(subset.map(([, row]) => row))) {
              throw Error('Replay mismatch in worker ' + index + ': ' + JSON.stringify(measured));
            }
          }));
          await window.refineProbesPassed();
          await Promise.all(workers.map(async worker => {
            while (next < pending.length) {
              const [index, jobs] = pending[next++];
              const records = await run(worker, jobs);
              await window.saveRefineBatch(index, records);
            }
          }));
        } finally {
          for (const worker of workers) worker.terminate();
          URL.revokeObjectURL(url);
        }
      }, {source, danica: templates.danica, pending, probe, workerCount});
    } finally {
      await browser.close();
    }
  }

  assert.equal(saved.size, batches.length);
  const records = [...saved.values()].flat().sort((a, b) => a[0] < b[0] ? -1 : Number(a[0] > b[0]));
  validate(records, sortedJobs);
  fs.writeFileSync(output, JSON.stringify(records) + '\n');
  console.log('Verified and wrote ' + records.length + ' unique refinement endpoints');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
