#!/usr/bin/env node

import fs from 'node:fs';

const args = process.argv.slice(2);
if (process.env.MAKARON_FAKE_LOG) fs.appendFileSync(process.env.MAKARON_FAKE_LOG, `${JSON.stringify(args)}\n`);
if (args[0] === 'chat') {
  console.log(JSON.stringify({ runId: 'run_offline_1', projectId: 'project_offline_1' }));
} else if (args[0] === 'responses' && args[1] === 'watch') {
  console.log(JSON.stringify({ status: 'running' }));
  console.log(JSON.stringify({ status: 'completed' }));
} else if (args[0] === 'responses' && args[1] === 'get') {
  console.log(JSON.stringify({
    status: 'completed',
    projectId: 'project_offline_1',
    projectUrl: 'https://example.com/project_offline_1',
    output: [{ id: 'image_offline_1', type: 'image', status: 'completed', url: 'https://example.com/face.png' }],
  }));
} else if (args[0] === 'list') {
  console.log(JSON.stringify({ projects: [] }));
} else {
  console.error(JSON.stringify({ error: 'unsupported fake command', args }));
  process.exitCode = 2;
}
