import fs from 'node:fs';
import { resolveImageTransport } from '../../packages/assets/dist/image-config.js';
import { createOpenAIGenerator, createGeminiGenerator, createDashScopeMcpGenerator } from '../../packages/assets/dist/image-gen.js';
import { createProxyFetch } from '../../packages/assets/dist/http.js';
import { decodePNG, encodePNG } from '../../packages/assets/dist/png.js';

const output = '.scratch/homestead-quality-plan';
const prompt = 'Create one original game asset sprite sheet with three separate upright decorative tower bases for a cute cartoon tower defense game, consistent with the reference. Three evenly spaced individual objects left to right: green leafy wooden stump pedestal, purple berry leafy wooden stump pedestal, icy blue crystal flower leafy pedestal. Each is short and squat with a clean flat top mounting surface, no head, no barrel, no nozzle, no weapons, no characters. Same camera and lighting. Flat solid pure magenta #ff00ff background, wide spacing, no text, no watermark.';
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
  fs.writeFileSync(`${output}/tower-bases-source.png`, encodePNG(generated.image));
  fs.writeFileSync(`${output}/tower-bases-generation.json`, JSON.stringify({ prompt, reference: 'demo.png', call: generated.call }, null, 2));
  console.log('样张和调用记录已保存');
} catch (error) {
  console.error('生图失败：', error instanceof Error ? error.message.slice(0, 300) : '未知错误');
  process.exitCode = 1;
}
