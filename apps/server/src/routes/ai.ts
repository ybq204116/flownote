import { Router, Request, Response } from 'express';
import OpenAI from 'openai';
import { protect } from '../middleware/auth';

const router = Router();

// 硅基流动 OpenAI 兼容客户端
const sfClient = new OpenAI({
  apiKey: process.env.SILICONFLOW_API_KEY || '',
  baseURL: 'https://api.siliconflow.cn/v1',
});

// ── 可用模型列表 ──────────────────────────────────────────────
export const CHAT_MODELS = [
  { id: 'Qwen/Qwen2.5-72B-Instruct', label: 'Qwen2.5-72B' },
  { id: 'deepseek-ai/DeepSeek-V3', label: 'DeepSeek-V3' },
  { id: 'THUDM/glm-4-9b-chat', label: 'GLM-4-9B' },
];

export const VISION_MODELS = [
  { id: 'Qwen/Qwen2.5-VL-72B-Instruct', label: 'Qwen2.5-VL-72B' },
  { id: 'Pro/Qwen/Qwen2.5-VL-7B-Instruct', label: 'Qwen2.5-VL-7B (Pro)' },
];

export const IMAGE_MODELS = [
  { id: 'black-forest-labs/FLUX.1-schnell', label: 'FLUX.1-schnell (快)' },
  { id: 'black-forest-labs/FLUX.1-dev', label: 'FLUX.1-dev (精)' },
  { id: 'stabilityai/stable-diffusion-3-5-large', label: 'SD3.5-Large' },
];

// ── GET /api/ai/models —— 返回可用模型列表 ──────────────────────
router.get('/models', protect, (_req: Request, res: Response) => {
  res.json({ chatModels: CHAT_MODELS, visionModels: VISION_MODELS, imageModels: IMAGE_MODELS });
});

// ── POST /api/ai/chat —— 流式对话 (SSE) ─────────────────────────
router.post('/chat', protect, async (req: Request, res: Response) => {
  const { messages, model = 'Qwen/Qwen2.5-72B-Instruct' } = req.body;
  if (!messages?.length) {
    res.status(400).json({ error: '缺少 messages 字段' });
    return;
  }

  // SSE 头
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  try {
    const stream = await sfClient.chat.completions.create({
      model,
      messages,
      stream: true,
      max_tokens: 2048,
    });

    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content ?? '';
      if (text) {
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      }
    }
  } catch (err: any) {
    res.write(`data: ${JSON.stringify({ error: err.message || '请求失败' })}\n\n`);
  } finally {
    res.write('data: [DONE]\n\n');
    res.end();
  }
});

// ── POST /api/ai/vision —— 视觉理解 (流式SSE) ───────────────────
router.post('/vision', protect, async (req: Request, res: Response) => {
  const { prompt, imageUrl, model = 'Qwen/Qwen2.5-VL-72B-Instruct' } = req.body;
  if (!imageUrl) {
    res.status(400).json({ error: '缺少 imageUrl' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  try {
    const stream = await sfClient.chat.completions.create({
      model,
      stream: true,
      max_tokens: 2048,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image_url', image_url: { url: imageUrl } },
            { type: 'text', text: prompt || '请描述这张图片的内容' },
          ],
        },
      ],
    } as any);

    for await (const chunk of (stream as any)) {
      const text = chunk.choices[0]?.delta?.content ?? '';
      if (text) res.write(`data: ${JSON.stringify({ text })}\n\n`);
    }
  } catch (err: any) {
    res.write(`data: ${JSON.stringify({ error: err.message || '请求失败' })}\n\n`);
  } finally {
    res.write('data: [DONE]\n\n');
    res.end();
  }
});

// ── POST /api/ai/imagine —— 文生图 ───────────────────────────────
router.post('/imagine', protect, async (req: Request, res: Response) => {
  const {
    prompt,
    model = 'black-forest-labs/FLUX.1-schnell',
    size = '1024x1024',
    steps = 20,
  } = req.body;

  if (!prompt) {
    res.status(400).json({ error: '缺少 prompt' });
    return;
  }

  try {
    const response = await (sfClient.images as any).generate({
      model,
      prompt,
      image_size: size,
      num_inference_steps: steps,
      n: 1,
    });

    const imageUrl = response.images?.[0]?.url || response.data?.[0]?.url;
    if (!imageUrl) throw new Error('未获取到图片 URL');
    res.json({ imageUrl });
  } catch (err: any) {
    res.status(500).json({ error: err.message || '图片生成失败' });
  }
});

export default router;
