import fs from 'node:fs';
import { resolveImageTransport } from '../../packages/assets/dist/image-config.js';
import { createOpenAIGenerator, createGeminiGenerator, createDashScopeMcpGenerator } from '../../packages/assets/dist/image-gen.js';
import { createProxyFetch } from '../../packages/assets/dist/http.js';
import { decodePNG, encodePNG } from '../../packages/assets/dist/png.js';

const output = '.scratch/homestead-quality-plan';
const prompt = 'A sprite sheet for a 2D tower defense game. Four sequential WALK animation poses of a round small brown boar with a pale muzzle, little tusks and pointy ears, matching the reference boar character exactly, moving toward the right in three-quarter view. Arrange the same character evenly in four equal columns on one horizontal row. Each complete animal must remain fully inside its own column, same size and aligned feet, clearly different leg positions with identical face, markings, silhouette, outlines and proportions. Bright charming cartoon style matching the reference image, no camera movement, no overlapping, no extra characters. Solid flat pure magenta #ff00ff background, no shadows on background, no text, no grid, no watermark.';
const result = resolveImageTransport({ env: process.env, cwd: process.cwd() });
if (!result.transport) throw new Error('未配置生图服务');
const t = result.transport;
const opts = { baseUrl: t.baseUrl, apiKey: t.apiKey, model: t.model, attempts: 1, ...(t.proxy ? { fetchImpl: createProxyFetch({ proxy: t.proxy }) } : {}) };
const make = t.protocol === 'openai' ? createOpenAIGenerator : t.protocol === 'gemini' ? createGeminiGenerator : t.protocol === 'dashscope-mcp' ? createDashScopeMcpGenerator : null;
if (!make) throw new Error('当前协议不支持此样张生成入口');
const generator = make(opts);
const reference = decodePNG(fs.readFileSync('prototypes/homestead/assets/boar.png'));
try {
  const generated = await generator({ prompt, size: { w: 1536, h: 1024 }, styleReference: reference });
  fs.writeFileSync(`${output}/boar-walk-source.png`, encodePNG(generated.image));
  fs.writeFileSync(`${output}/boar-walk-generation.json`, JSON.stringify({ prompt, reference: 'prototypes/homestead/assets/boar.png', call: generated.call }, null, 2));
  console.log('样张和调用记录已保存');
} catch (error) {
  console.error('生图失败：', error instanceof Error ? error.message.slice(0, 300) : '未知错误');
  process.exitCode = 1;
}
