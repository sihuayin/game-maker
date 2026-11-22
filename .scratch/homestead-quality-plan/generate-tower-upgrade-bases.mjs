import fs from 'node:fs';
import { resolveImageTransport } from '../../packages/assets/dist/image-config.js';
import { createOpenAIGenerator, createGeminiGenerator, createDashScopeMcpGenerator } from '../../packages/assets/dist/image-gen.js';
import { createProxyFetch } from '../../packages/assets/dist/http.js';
import { decodePNG, encodePNG } from '../../packages/assets/dist/png.js';

const output = '.scratch/homestead-quality-plan';
const prompt = 'Create one original game sprite sheet of THREE SEPARATE upgraded level-2 tower BASES for a cute bright cartoon tower defense game, consistent with the reference. Left: advanced leafy green wooden stump pedestal with a clearly visible golden reinforcing ring and extra foliage. Middle: advanced wooden stump pedestal with large purple berries and a golden reinforcing ring. Right: advanced icy blue crystal flower pedestal with a golden reinforcing ring and extra blue crystal leaves. Each remains low and squat, upright, same scale, with a clear flat top for a separate rotatable cannon barrel. Strictly no cannon barrel or weapon, no characters. Keep all three objects fully separated with generous space, each entirely within its own vertical third of the image. Pure flat magenta #ff00ff background; strong outlines, soft shading; no ground shadows, no text, no watermark.';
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
  fs.writeFileSync(`${output}/tower-upgrade-bases-source.png`, encodePNG(generated.image));
  fs.writeFileSync(`${output}/tower-upgrade-bases-generation.json`, JSON.stringify({ prompt, reference: 'demo.png', call: generated.call }, null, 2));
  console.log('样张和调用记录已保存');
} catch (error) {
  console.error('生图失败：', error instanceof Error ? error.message.slice(0, 300) : '未知错误');
  process.exitCode = 1;
}
