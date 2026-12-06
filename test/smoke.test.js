import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

test('sendoff-mcp smoke: spawns over stdio and lists its tools', async () => {
  const proc = spawn('node', ['bin/index.js'], {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, SENDOFF_AGENT_URL: 'http://127.0.0.1:8931' },
  });
  proc.stderr.setEncoding('utf8');
  let stderrOut = '';
  proc.stderr.on('data', (c) => { stderrOut += c.toString(); });

  let stdoutBuf = '';
  proc.stdout.on('data', (c) => { stdoutBuf += c.toString(); });

  const request = (method, params, id) =>
    new Promise((resolve, reject) => {
      const msg = JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n';
      proc.stdin.write(msg);
      const timer = setTimeout(() => reject(new Error(`No response for ${id} (${method}); stderr: ${stderrOut}; stdout: ${stdoutBuf}`)), 10000);
      const iv = setInterval(() => {
        const idx = stdoutBuf.indexOf('\n');
        if (idx < 0) return;
        const line = stdoutBuf.slice(0, idx);
        stdoutBuf = stdoutBuf.slice(idx + 1);
        try {
          const parsed = JSON.parse(line);
          if (parsed.id === id) { clearInterval(iv); clearTimeout(timer); resolve(parsed); }
        } catch { /* ignore non-JSON lines */ }
      }, 50);
      proc.once('exit', () => { clearInterval(iv); clearTimeout(timer); reject(new Error(`Process exited during ${id} (${method})`)); });
    });

  try {
    const init = await request('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'smoke-test', version: '1.0.0' } }, 1);
    assert.ok(init.result);
    assert.ok(init.result.capabilities.tools);

    const listed = await request('tools/list', {}, 2);
    const tools = listed.result.tools;
    assert.ok(Array.isArray(tools));
    const names = tools.map((t) => t.name);
    assert.ok(names.includes('sendoff_launch_token'));
    assert.ok(names.includes('sendoff_buy'));
    assert.ok(names.includes('sendoff_sell'));
    assert.ok(names.includes('sendoff_token_info'));
    assert.ok(names.includes('sendoff_recent_launches'));
    assert.strictEqual(names.length, 5);
    for (const t of tools) {
      assert.ok(t.description);
      assert.ok(t.inputSchema);
    }
  } finally {
    proc.kill();
    await new Promise((r) => setTimeout(r, 300));
  }
});
