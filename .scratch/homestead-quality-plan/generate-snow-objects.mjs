import fs from 'node:fs';
import { resolveImageTransport } from '../../packages/assets/dist/image-config.js';
import { createOpenAIGenerator, createGeminiGenerator, createDashScopeMcpGenerator } from '../../packages/assets/dist/image-gen.js';
import { createProxyFetch } from '../../packages/assets/dist/http.js';
import { decodePNG, encodePNG } from '../../packages/assets/dist/png.js';

const output = '.scratch/homestead-quality-plan';
const prompt = 'Create a game asset sprite sheet for a cute polished cartoon snowy tower-defense game matching the reference. Four separate isolated objects centered in four horizontal columns: a snow-covered fir tree, a shorter snow-covered fir tree, a blue-grey ice boulder, a small cluster of snowy rocks. Each complete object has a clear silhouette, consistent top-down camera, generous spacing, no cutoffs. Absolutely flat pure magenta #ff00ff background everywhere outside objects, no ground, no shadows, no text or labels, no watermark.';
const result = resolveImageTransport({ env: process.env, cwd: process.cwd() });
if (!result.transport) throw new Error('未配置生图服务');
const t = result.transport;
const opts = { baseUrl: t.baseUrl, apiKey: t.apiKey, model: t.model, attempts: 1, ...(t.proxy ? { fetchImpl: createProxyFetch({ proxy: t.proxy }) } : {}) };
const make = t.protocol === 'openai' ? createOpenAIGenerator : t.protocol === 'gemini' ? createGeminiGenerator : t.protocol === 'dashscope-mcp' ? createDashScopeMcpGenerator : null;
if (!make) throw new Error('当前协议不支持此样张生成入口');
const generator = make(opts);
const reference = decodePNG(fs.readFileSync('demo.png'));
try {
  const generated = await generator({ prompt, size: { w: 1536, h: 1024 }, styleReference: reference });
  fs.writeFileSync(`${output}/snow-objects-source.png`, encodePNG(generated.image));
  fs.writeFileSync(`${output}/snow-objects-generation.json`, JSON.stringify({ prompt, reference: 'demo.png', call: generated.call }, null, 2));
  console.log('样张和调用记录已保存');
} catch (error) {
  console.error('生图失败：', error instanceof Error ? error.message.slice(0, 300) : '未知错误');
  process.exitCode = 1;
}
