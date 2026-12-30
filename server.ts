import 'dotenv/config';
import express, {type NextFunction, type Request, type Response} from 'express';
import {GoogleGenAI} from '@google/genai';
import {getApps, getApp, initializeApp as initAdminApp} from 'firebase-admin/app';
import {getAuth as getAdminAuth} from 'firebase-admin/auth';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Load Firebase projectId (non-secret client config) for stateless ID token verification (no IAM needed)
let firebaseProjectId: string | undefined;
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {projectId?: string};
    if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
      firebaseProjectId = parsed.projectId;
    }
  }
} catch {
  firebaseProjectId = undefined;
}

const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initAdminApp({projectId: firebaseProjectId})
  : null;

const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
const hasGeminiKey = apiKey.length > 0;

// Shared server-side Gemini clients (API key never sent to browser)
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});

const audioAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});

const mediaBetaAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {timeout: 300_000, headers: {'User-Agent': 'aistudio-build'}},
});

// Simple per-IP sliding window rate limiter
const rateBuckets = new Map<string, {count: number; resetAt: number}>();
function checkRateLimit(key: string, maxRequests = 40, windowMs = 60_000): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, {count: 1, resetAt: now + windowMs});
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

interface AuthedRequest extends Request {
  verifiedUid?: string;
}

// Verify Firebase ID token when Authorization header is provided; reject forged tokens
async function optionalVerifyToken(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || !adminApp) {
    res.status(401).json({code: 'AUTH_INVALID', message: 'Invalid authorization token.'});
    return;
  }
  try {
    const decoded = await getAdminAuth(adminApp).verifyIdToken(token);
    req.verifiedUid = decoded.uid;
    next();
  } catch {
    res.status(401).json({code: 'AUTH_INVALID', message: 'Session expired. Please sign in again.'});
  }
}

// Classify upstream Gemini errors honestly (never fake outputs)
function mapGeminiError(err: unknown, modelName: string): {status: number; code: string; message: string} {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (!hasGeminiKey) {
    return {
      status: 503,
      code: 'KEY_MISSING',
      message: 'GEMINI_API_KEY is not configured in Settings > Secrets on the server.',
    };
  }
  if (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('billing') ||
    lower.includes('paid')
  ) {
    return {
      status: 402,
      code: 'PAID_KEY_REQUIRED',
      message: `${modelName} requires a paid billing-enabled Gemini API key in Settings > Secrets (or quota was exceeded). Prompt Enhancement, Storyboards, Voice Studio, and the Video Editing Studio remain ready to use.`,
    };
  }
  if (lower.includes('permission_denied') || lower.includes('403') || lower.includes('api_key_invalid')) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message: `API access denied for ${modelName}. Please verify your key in Settings > Secrets.`,
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      code: 'MODEL_UNAVAILABLE',
      message: `${modelName} is not currently enabled on this API key or endpoint.`,
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: raw.slice(0, 260) || 'Upstream generation failed.',
  };
}

// Safe JSON extractor
function safeParseJson<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const fenced = trimmed.match(/```json\s*([\s\S]*?)\s*```/);
    if (fenced?.[1]) {
      try {
        return JSON.parse(fenced[1]) as T;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

// In-memory video job registry (keyed by random UUID, scoped to ownerId)
interface VideoJob {
  id: string;
  ownerId: string;
  toolId: string;
  prompt: string;
  status: 'queued' | 'processing' | 'completed' | 'needs_config' | 'failed';
  progress: number;
  message: string;
  errorCode?: string;
  mimeType?: string;
  aspectRatio: string;
  durationSec: number;
  quality: string;
  mediaBuffer?: Buffer;
  createdAt: number;
  updatedAt: number;
}

const videoJobs = new Map<string, VideoJob>();
// Evict old jobs (> 2 hours) to keep memory bounded
setInterval(() => {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [id, job] of videoJobs.entries()) {
    if (job.updatedAt < cutoff) videoJobs.delete(id);
  }
}, 10 * 60 * 1000).unref();

const app = express();
app.disable('x-powered-by');
app.use(express.json({limit: '25mb'}));

// Security response headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Rate limit API endpoints
app.use('/api', (req, res, next) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip, 50, 60_000)) {
    res.status(429).json({code: 'RATE_LIMITED', message: 'Too many requests. Please wait a moment and try again.'});
    return;
  }
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ok: true, timestamp: new Date().toISOString()});
});

app.get('/api/capabilities', (_req, res) => {
  res.json({
    geminiConfigured: hasGeminiKey,
    firebaseConfigured: Boolean(firebaseProjectId),
    services: {
      promptEnhance: {ready: hasGeminiKey, model: 'gemini-helium', tier: 'free'},
      storyboard: {ready: hasGeminiKey, model: 'gemini-helium', tier: 'free'},
      voiceTts: {ready: hasGeminiKey, model: 'gemini-3.8-flash-lite-tts', tier: 'free'},
      imageRender: {ready: hasGeminiKey, model: 'gemini-3.1-flash-lite-image', tier: 'paid'},
      videoRender: {ready: hasGeminiKey, model: 'gemini-omni-1.2-flash', tier: 'paid'},
      musicRender: {ready: hasGeminiKey, model: 'lyria-3-clip-preview', tier: 'paid'},
    },
    limits: {
      videoDurationNativeSec: {min: 3, max: 15, note: '30s and 60s movies are assembled in Editing Studio from multiple scenes.'},
      videoAspectRatiosNative: ['16:9', '9:16'],
      videoResolutions: ['360p', '720p', '1080p', '4k'],
    },
  });
});

// 1. Prompt Enhancement (Free-tier Gemini Helium)
const enhanceSchema = z.object({
  prompt: z.string().min(3).max(2000),
  toolId: z.string().min(1).max(48).default('text-to-video'),
  style: z.string().max(60).default('Cinematic'),
  cameraMovement: z.string().max(60).default('Slow Dolly In'),
  aspectRatio: z.enum(['16:9', '9:16', '1:1']).default('16:9'),
});

app.post('/api/ai/enhance-prompt', optionalVerifyToken, async (req: AuthedRequest, res) => {
  const parsed = enhanceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({code: 'INVALID_INPUT', message: 'Please provide a prompt between 3 and 2000 characters.'});
    return;
  }
  if (!hasGeminiKey) {
    res.status(503).json({code: 'KEY_MISSING', message: 'GEMINI_API_KEY is not configured in Settings > Secrets.'});
    return;
  }
  const {prompt, toolId, style, cameraMovement, aspectRatio} = parsed.data;
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a veteran film cinematographer and AI video prompt director. Rewrite rough user ideas into vivid, production-ready generation prompts with concrete subject detail, lighting, atmosphere, lens/composition, and motion cues. Respect devotional subjects with grace and dignity.',
      input: `Tool: ${toolId}\nStyle: ${style}\nCamera movement: ${cameraMovement}\nAspect ratio: ${aspectRatio}\nOriginal prompt: ${prompt}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            enhancedPrompt: {type: 'string', description: 'Rich 2-4 sentence cinematic prompt ready for video or image generation.'},
            negativePrompt: {type: 'string', description: 'Concise comma-separated negative prompt avoiding artifacts.'},
            suggestedCamera: {type: 'string', description: 'Best camera movement for this shot.'},
            lightingNotes: {type: 'string', description: 'Short lighting and color palette direction.'},
          },
          required: ['enhancedPrompt', 'negativePrompt', 'suggestedCamera', 'lightingNotes'],
        },
      },
    });
    const fallback = {
      enhancedPrompt: interaction.output_text?.trim() || prompt,
      negativePrompt: 'blurry, distorted anatomy, flickering, low resolution, watermark, text overlay',
      suggestedCamera: cameraMovement,
      lightingNotes: 'Balanced volumetric studio lighting',
    };
    const result = safeParseJson(interaction.output_text, fallback);
    res.json({...result, modelUsed: 'gemini-helium'});
  } catch (err) {
    const mapped = mapGeminiError(err, 'gemini-helium');
    res.status(mapped.status).json(mapped);
  }
});

// 2. Storyboard & Multi-Scene Script Generator (Free-tier Gemini Helium)
const storyboardSchema = z.object({
  prompt: z.string().min(3).max(2000),
  toolId: z.string().min(1).max(48).default('ai-story-video'),
  durationSec: z.number().min(5).max(60).default(15),
  style: z.string().max(60).default('Cinematic'),
  language: z.enum(['en', 'hi']).default('en'),
  sceneCount: z.number().int().min(2).max(12).optional(),
});

app.post('/api/ai/storyboard', optionalVerifyToken, async (req: AuthedRequest, res) => {
  const parsed = storyboardSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({code: 'INVALID_INPUT', message: 'Invalid storyboard request parameters.'});
    return;
  }
  if (!hasGeminiKey) {
    res.status(503).json({code: 'KEY_MISSING', message: 'GEMINI_API_KEY is not configured in Settings > Secrets.'});
    return;
  }
  const {prompt, toolId, durationSec, style, language} = parsed.data;
  const computedScenes = parsed.data.sceneCount ?? Math.min(8, Math.max(2, Math.round(durationSec / 5)));

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a film director and storyboard supervisor. Break the user concept into crisp, timed video scenes with visual shot prompts, camera movement, sound/music cues, and short voice-over narration. Write narration and subtitles in the requested language (Hindi in Devanagari script when language is hi). Keep devotional themes (Mahadev, Ganesh, Maa Kali, etc.) deeply respectful and majestic.',
      input: `Mode: ${toolId}\nStyle: ${style}\nTotal duration: ${durationSec} seconds\nScenes requested: ${computedScenes}\nNarration language: ${language === 'hi' ? 'Hindi (Devanagari)' : 'English'}\nConcept: ${prompt}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: {type: 'string'},
            logline: {type: 'string'},
            musicDirection: {type: 'string'},
            scenes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  index: {type: 'integer'},
                  durationSec: {type: 'integer'},
                  shotPrompt: {type: 'string'},
                  cameraMovement: {type: 'string'},
                  narration: {type: 'string'},
                  subtitle: {type: 'string'},
                  transition: {type: 'string'},
                },
                required: ['index', 'durationSec', 'shotPrompt', 'cameraMovement', 'narration', 'subtitle', 'transition'],
              },
            },
          },
          required: ['title', 'logline', 'musicDirection', 'scenes'],
        },
      },
    });
    const parsedOutput = safeParseJson<{
      title: string;
      logline: string;
      musicDirection: string;
      scenes: Array<{
        index: number;
        durationSec: number;
        shotPrompt: string;
        cameraMovement: string;
        narration: string;
        subtitle: string;
        transition: string;
      }>;
    } | null>(interaction.output_text, null);

    if (!parsedOutput || !Array.isArray(parsedOutput.scenes)) {
      res.status(502).json({code: 'PARSE_ERROR', message: 'Could not structure the storyboard output. Please try again.'});
      return;
    }
    res.json({...parsedOutput, modelUsed: 'gemini-helium'});
  } catch (err) {
    const mapped = mapGeminiError(err, 'gemini-helium');
    res.status(mapped.status).json(mapped);
  }
});

// 3. AI Voice Generator (Gemini 3.8 TTS on v1beta — Hindi, English, Male, Female, Cartoon, Narration)
const voiceSchema = z.object({
  text: z.string().min(2).max(2500),
  language: z.enum(['en-US', 'hi-IN']).default('en-US'),
  voice: z.enum(['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir']).default('Kore'),
  style: z.string().max(200).default('Clear, natural studio narrator'),
  expressive: z.boolean().default(false),
});

app.post('/api/ai/voice', optionalVerifyToken, async (req: AuthedRequest, res) => {
  const parsed = voiceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({code: 'INVALID_INPUT', message: 'Please enter between 2 and 2500 characters for voice generation.'});
    return;
  }
  if (!hasGeminiKey) {
    res.status(503).json({code: 'KEY_MISSING', message: 'GEMINI_API_KEY is not configured in Settings > Secrets.'});
    return;
  }
  const {text, language, voice, style, expressive} = parsed.data;
  const modelName = expressive ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';
  try {
    const interaction = await audioAi.interactions.create({
      model: modelName,
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style: `${style}. Language locale: ${language}.`,
            },
          ],
        },
      ],
      response_format: {type: 'audio'},
      generation_config: {
        speech_config: [
          {
            language,
            voice,
          },
        ],
      },
      store: false,
    });
    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({
        code: 'NO_AUDIO',
        message: `No audio returned from ${modelName} (status: ${interaction.status ?? 'unknown'}).`,
      });
      return;
    }
    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      modelUsed: modelName,
      voice,
      language,
    });
  } catch (err) {
    const mapped = mapGeminiError(err, modelName);
    res.status(mapped.status).json(mapped);
  }
});

// 4. Text-to-Image & Image-to-Image (Real SDK route; honestly reports if paid key is needed)
const imageSchema = z.object({
  prompt: z.string().min(3).max(2000),
  negativePrompt: z.string().max(500).optional(),
  aspectRatio: z.enum(['16:9', '9:16', '1:1']).default('16:9'),
  highQuality: z.boolean().default(false),
  sourceImageBase64: z.string().max(14_000_000).optional(),
  sourceImageMimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']).optional(),
});

app.post('/api/ai/image', optionalVerifyToken, async (req: AuthedRequest, res) => {
  const parsed = imageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({code: 'INVALID_INPUT', message: 'Invalid image generation parameters.'});
    return;
  }
  if (!hasGeminiKey) {
    res.status(503).json({code: 'KEY_MISSING', message: 'GEMINI_API_KEY is not configured in Settings > Secrets.'});
    return;
  }
  const {prompt, negativePrompt, aspectRatio, highQuality, sourceImageBase64, sourceImageMimeType} = parsed.data;
  const fullPrompt = negativePrompt?.trim() ? `${prompt}\nAvoid: ${negativePrompt.trim()}` : prompt;
  const modelName = highQuality ? 'gemini-nano-banana-3' : 'gemini-3.1-flash-lite-image';

  try {
    const input =
      sourceImageBase64 && sourceImageMimeType
        ? [
            {type: 'image' as const, data: sourceImageBase64, mime_type: sourceImageMimeType},
            {type: 'text' as const, text: fullPrompt},
          ]
        : fullPrompt;

    const interaction = await mediaBetaAi.interactions.create({
      model: modelName,
      input,
      response_format: highQuality
        ? {type: 'image', aspect_ratio: aspectRatio, image_size: '1K'}
        : {type: 'image', aspect_ratio: aspectRatio},
      store: false,
    });
    const img = interaction.output_image;
    if (!img?.data) {
      res.status(502).json({code: 'NO_IMAGE', message: `No image returned from ${modelName}.`});
      return;
    }
    res.json({
      imageBase64: img.data,
      mimeType: img.mime_type || 'image/png',
      modelUsed: modelName,
    });
  } catch (err) {
    const mapped = mapGeminiError(err, modelName);
    res.status(mapped.status).json(mapped);
  }
});

// 5. AI Music Generation (Lyria on v1beta; honestly reports if paid key is needed)
const musicSchema = z.object({
  prompt: z.string().min(3).max(1500),
  sourceImageBase64: z.string().max(14_000_000).optional(),
  sourceImageMimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']).optional(),
});

app.post('/api/ai/music', optionalVerifyToken, async (req: AuthedRequest, res) => {
  const parsed = musicSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({code: 'INVALID_INPUT', message: 'Please describe the music track (3–1500 chars).'});
    return;
  }
  if (!hasGeminiKey) {
    res.status(503).json({code: 'KEY_MISSING', message: 'GEMINI_API_KEY is not configured in Settings > Secrets.'});
    return;
  }
  const {prompt, sourceImageBase64, sourceImageMimeType} = parsed.data;
  const modelName = 'lyria-3-clip-preview';
  try {
    const input =
      sourceImageBase64 && sourceImageMimeType
        ? [
            {type: 'text' as const, text: prompt},
            {type: 'image' as const, data: sourceImageBase64, mime_type: sourceImageMimeType},
          ]
        : prompt;

    const interaction = await mediaBetaAi.interactions.create({
      model: modelName,
      input,
      store: false,
    });
    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({code: 'NO_AUDIO', message: `No music clip returned from ${modelName}.`});
      return;
    }
    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/mpeg',
      lyrics: interaction.output_text || '',
      modelUsed: modelName,
    });
  } catch (err) {
    const mapped = mapGeminiError(err, modelName);
    res.status(mapped.status).json(mapped);
  }
});

// 6. Real Job-Tracked Video Generation (Gemini Omni Flash on v1beta)
const videoSchema = z.object({
  prompt: z.string().min(3).max(2000),
  negativePrompt: z.string().max(500).optional(),
  toolId: z.string().min(1).max(48).default('text-to-video'),
  aspectRatio: z.enum(['16:9', '9:16', '1:1']).default('16:9'),
  durationSec: z.number().int().min(3).max(60).default(5),
  quality: z.enum(['720p', '1080p', '4k']).default('720p'),
  style: z.string().max(60).optional(),
  cameraMovement: z.string().max(60).optional(),
  sourceImageBase64: z.string().max(14_000_000).optional(),
  sourceImageMimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']).optional(),
});

app.post('/api/ai/video', optionalVerifyToken, async (req: AuthedRequest, res) => {
  const parsed = videoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({code: 'INVALID_INPUT', message: 'Invalid video generation settings.'});
    return;
  }
  if (!hasGeminiKey) {
    res.status(503).json({code: 'KEY_MISSING', message: 'GEMINI_API_KEY is not configured in Settings > Secrets.'});
    return;
  }
  const data = parsed.data;
  const ownerId = req.verifiedUid || `guest-${req.ip || 'local'}`;
  const jobId = crypto.randomUUID();
  const clampedDuration = Math.min(15, Math.max(3, data.durationSec));
  const nativeAspectRatio = data.aspectRatio === '9:16' ? '9:16' : '16:9';

  const job: VideoJob = {
    id: jobId,
    ownerId,
    toolId: data.toolId,
    prompt: data.prompt,
    status: 'queued',
    progress: 12,
    message: 'Submitting job to video engine...',
    aspectRatio: nativeAspectRatio,
    durationSec: clampedDuration,
    quality: data.quality,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  videoJobs.set(jobId, job);

  // Immediately return job handle for real polling
  res.status(202).json({
    jobId,
    status: job.status,
    progress: job.progress,
    message: job.message,
    clampedDurationSec: clampedDuration,
    nativeAspectRatio,
    note:
      data.durationSec > 15
        ? `Omni Flash renders up to 15s per clip natively; this job renders a ${clampedDuration}s shot. Merge multiple scenes in Editing Studio for ${data.durationSec}s videos.`
        : undefined,
  });

  // Execute real video generation asynchronously
  void (async () => {
    try {
      job.status = 'processing';
      job.progress = 32;
      job.message = 'Rendering video frames with gemini-omni-1.2-flash...';
      job.updatedAt = Date.now();

      const composedPrompt = [
        data.prompt,
        data.style ? `Visual style: ${data.style}.` : '',
        data.cameraMovement ? `Camera movement: ${data.cameraMovement}.` : '',
        data.negativePrompt ? `Avoid: ${data.negativePrompt}.` : '',
      ]
        .filter(Boolean)
        .join(' ');

      const input =
        data.sourceImageBase64 && data.sourceImageMimeType
          ? [
              {type: 'image' as const, data: data.sourceImageBase64, mime_type: data.sourceImageMimeType},
              {type: 'text' as const, text: composedPrompt},
            ]
          : composedPrompt;

      const interaction = await mediaBetaAi.interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          input,
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: nativeAspectRatio,
            duration: `${clampedDuration}s`,
            resolution: data.quality,
          },
        },
        {timeout: 300_000}
      );

      job.progress = 85;
      job.message = 'Downloading rendered video stream...';
      job.updatedAt = Date.now();

      const videoPart = interaction.output_video;
      if (videoPart?.data) {
        job.mediaBuffer = Buffer.from(videoPart.data, 'base64');
        job.mimeType = videoPart.mime_type || 'video/mp4';
      } else if (videoPart?.uri) {
        const parsedUri = new URL(videoPart.uri);
        if (parsedUri.protocol !== 'https:' || parsedUri.hostname !== 'generativelanguage.googleapis.com') {
          throw new Error(`Unexpected video output host: ${parsedUri.origin}`);
        }
        const upstream = await fetch(parsedUri, {headers: {'x-goog-api-key': apiKey}});
        if (!upstream.ok) {
          throw new Error(`Video download failed: HTTP ${upstream.status}`);
        }
        job.mediaBuffer = Buffer.from(await upstream.arrayBuffer());
        job.mimeType = upstream.headers.get('content-type') || 'video/mp4';
      } else {
        throw new Error(`No video returned by gemini-omni-1.2-flash (status: ${interaction.status ?? 'unknown'}).`);
      }

      job.status = 'completed';
      job.progress = 100;
      job.message = 'Video ready for preview and download.';
      job.updatedAt = Date.now();
    } catch (err) {
      const mapped = mapGeminiError(err, 'gemini-omni-1.2-flash');
      job.status = mapped.code === 'PAID_KEY_REQUIRED' || mapped.code === 'KEY_MISSING' ? 'needs_config' : 'failed';
      job.progress = 0;
      job.errorCode = mapped.code;
      job.message = mapped.message;
      job.updatedAt = Date.now();
    }
  })();
});

app.get('/api/jobs/:jobId', optionalVerifyToken, (req: AuthedRequest, res) => {
  const job = videoJobs.get(req.params.jobId);
  if (!job) {
    res.status(404).json({code: 'JOB_NOT_FOUND', message: 'Generation job not found or expired.'});
    return;
  }
  const callerId = req.verifiedUid || `guest-${req.ip || 'local'}`;
  if (job.ownerId !== callerId) {
    res.status(403).json({code: 'FORBIDDEN', message: 'You do not have access to this generation job.'});
    return;
  }
  res.json({
    id: job.id,
    status: job.status,
    progress: job.progress,
    message: job.message,
    errorCode: job.errorCode,
    aspectRatio: job.aspectRatio,
    durationSec: job.durationSec,
    quality: job.quality,
    mediaUrl: job.status === 'completed' ? `/api/jobs/${job.id}/media` : undefined,
  });
});

app.get('/api/jobs/:jobId/media', optionalVerifyToken, (req: AuthedRequest, res) => {
  const job = videoJobs.get(req.params.jobId);
  if (!job || !job.mediaBuffer) {
    res.status(404).json({code: 'MEDIA_NOT_FOUND', message: 'Rendered media not found or expired.'});
    return;
  }
  const callerId = req.verifiedUid || `guest-${req.ip || 'local'}`;
  if (job.ownerId !== callerId) {
    res.status(403).json({code: 'FORBIDDEN', message: 'You do not have access to this media file.'});
    return;
  }
  res.setHeader('Content-Type', job.mimeType || 'video/mp4');
  res.setHeader('Content-Disposition', `inline; filename="ai-video-${job.id.slice(0, 8)}.mp4"`);
  res.send(job.mediaBuffer);
});

// Mount Vite in development, static dist/ in production
async function startServer() {
  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI VIDEO STUDIO server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
