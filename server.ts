import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const MAX_BASE64_BYTES = 7 * 1024 * 1024; // ~5MB raw file
const MODEL_NAME = 'gemini-helium';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function handleAiError(res: Response, err: unknown) {
  const message =
    err instanceof Error ? err.message : 'Unexpected error calling Gemini API.';
  const lower = message.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    res.status(403).json({
      error:
        'Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
      code: 'API_KEY_INVALID',
    });
    return;
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    res.status(429).json({
      error:
        'Gemini API quota or rate limit exceeded. Please wait a moment or check billing settings.',
      code: 'QUOTA_EXCEEDED',
    });
    return;
  }

  console.error('[MessLedger AI error]', message);
  res.status(502).json({
    error: 'Unable to complete the AI request right now. Please try again.',
    code: 'UPSTREAM_ERROR',
  });
}

function safeParseJson<T>(raw: string | undefined, fallbackMsg: string): T {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    throw new Error(fallbackMsg);
  }
  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

const app = express();
app.use(express.json({ limit: '10mb' }));

app.get('/api/ai/status', (_req: Request, res: Response) => {
  const configured = Boolean(getGeminiClient());
  res.json({ configured });
});

app.post('/api/ai/ocr-extract', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'No Gemini API key is configured on the server. Add GEMINI_API_KEY in Settings > Secrets to run live receipt extraction.',
      code: 'API_KEY_MISSING',
    });
    return;
  }

  try {
    const body = req.body as {
      rawText?: unknown;
      fileBase64?: unknown;
      mimeType?: unknown;
      fileName?: unknown;
    };

    const rawText = typeof body.rawText === 'string' ? body.rawText.trim() : '';
    const fileBase64 = typeof body.fileBase64 === 'string' ? body.fileBase64.trim() : '';
    const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
    const fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 120) : '';

    if (!rawText && !fileBase64) {
      res.status(400).json({
        error: 'Provide pasted slip text or upload a receipt image/PDF.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    if (rawText.length > 20000) {
      res.status(400).json({
        error: 'Pasted slip text exceeds the 20,000 character limit.',
        code: 'INPUT_TOO_LARGE',
      });
      return;
    }

    const inputBlocks: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'document'; mime_type: string; data: string }
    > = [];

    if (fileBase64) {
      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          error: 'Unsupported file type. Upload a JPG, PNG, WebP image, or PDF.',
          code: 'UNSUPPORTED_FILE',
        });
        return;
      }
      if (fileBase64.length > MAX_BASE64_BYTES) {
        res.status(400).json({
          error: 'Uploaded file is too large. Keep files under 5 MB.',
          code: 'FILE_TOO_LARGE',
        });
        return;
      }
      if (mimeType === 'application/pdf') {
        inputBlocks.push({ type: 'document', mime_type: mimeType, data: fileBase64 });
      } else {
        inputBlocks.push({ type: 'image', mime_type: mimeType, data: fileBase64 });
      }
    }

    const promptParts = [
      'Extract all grocery/provision line items from this hostel mess dispatch slip or kitchen receipt.',
      'Return numeric quantities, unit prices, and line totals in PKR (convert shorthand like "50kg" -> quantity 50, unit "kg").',
      'If total is missing, compute quantity * unitPrice. If unitPrice is missing, compute total / quantity.',
      'If vendor, slip reference, or date are not visible, provide a short sensible value or empty string.',
    ];
    if (fileName) {
      promptParts.push(`File name hint: ${fileName}`);
    }
    if (rawText) {
      promptParts.push(`Slip text:\n${rawText}`);
    }

    inputBlocks.push({ type: 'text', text: promptParts.join('\n\n') });

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: inputBlocks,
      system_instruction:
        'You are a careful accounting clerk for IMSciences Girls Hostel (Institute of Management Sciences, Peshawar) performing OCR and structured extraction of mess provision slips and kitchen receiving logs. Never invent items not present in the input.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            slipRef: { type: 'string' },
            slipDate: { type: 'string', description: 'YYYY-MM-DD if known, else empty string' },
            vendor: { type: 'string' },
            currency: { type: 'string' },
            sourceSummary: { type: 'string' },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  item: { type: 'string' },
                  quantity: { type: 'number' },
                  unit: { type: 'string' },
                  unitPrice: { type: 'number' },
                  total: { type: 'number' },
                  note: { type: 'string' },
                },
                required: ['item', 'quantity', 'unit', 'unitPrice', 'total'],
              },
            },
          },
          required: ['slipRef', 'slipDate', 'vendor', 'currency', 'sourceSummary', 'items'],
        },
      },
    });

    const parsed = safeParseJson(
      interaction.output_text,
      'Empty extraction response from Gemini.'
    );
    res.json(parsed);
  } catch (err) {
    handleAiError(res, err);
  }
});

app.post('/api/ai/explain-variance', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'No Gemini API key is configured on the server. Add GEMINI_API_KEY in Settings > Secrets to generate live variance explanations.',
      code: 'API_KEY_MISSING',
    });
    return;
  }

  try {
    const body = req.body as {
      meta?: Record<string, unknown>;
      summary?: Record<string, unknown>;
      topDefaulters?: unknown[];
      flaggedSlips?: unknown[];
    };

    if (!body || !body.summary || typeof body.summary !== 'object') {
      res.status(400).json({
        error: 'Reconciliation summary data is required.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const contextJson = JSON.stringify(
      {
        meta: body.meta ?? {},
        summary: body.summary,
        topDefaulters: Array.isArray(body.topDefaulters) ? body.topDefaulters.slice(0, 12) : [],
        flaggedSlips: Array.isArray(body.flaggedSlips) ? body.flaggedSlips.slice(0, 20) : [],
      },
      null,
      2
    );

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: `Analyze this hostel mess reconciliation snapshot and explain the financial gap clearly in plain language (all figures in PKR).

Explicitly separate:
1. Uncollected student arrears (receivables owed by students — NOT missing cash).
2. Short-weighted / missing deliveries (billed on provost dispatch slip, not received by cook).
3. Rate overcharges above approved market rates.
4. Pending unverified slips.
5. Genuine verified operational spend overrun vs expected fee pool.

Then provide practical, respectful, evidence-based follow-up questions for the Provost, the Warden, and the Cook.

Audit data:
${contextJson}`,
      system_instruction:
        'You are a neutral institutional auditor advising the IMSciences Girls Hostel (Peshawar) mess committee. Use exact PKR figures from the supplied JSON. Do not accuse anyone of fraud; frame findings strictly as verifiable discrepancies and receivables.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: { type: 'string' },
            executiveSummary: { type: 'string' },
            gapBreakdown: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  category: { type: 'string' },
                  amountPkr: { type: 'number' },
                  shareLabel: { type: 'string' },
                  explanation: { type: 'string' },
                },
                required: ['category', 'amountPkr', 'shareLabel', 'explanation'],
              },
            },
            receivablesNote: { type: 'string' },
            provostQuestions: { type: 'array', items: { type: 'string' } },
            wardenQuestions: { type: 'array', items: { type: 'string' } },
            cookQuestions: { type: 'array', items: { type: 'string' } },
            immediateActions: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'headline',
            'executiveSummary',
            'gapBreakdown',
            'receivablesNote',
            'provostQuestions',
            'wardenQuestions',
            'cookQuestions',
            'immediateActions',
          ],
        },
      },
    });

    const parsed = safeParseJson(
      interaction.output_text,
      'Empty variance explanation response from Gemini.'
    );
    res.json(parsed);
  } catch (err) {
    handleAiError(res, err);
  }
});

app.post('/api/ai/committee-brief', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'No Gemini API key is configured on the server. Add GEMINI_API_KEY in Settings > Secrets to generate live monthly committee briefs.',
      code: 'API_KEY_MISSING',
    });
    return;
  }

  try {
    const body = req.body as {
      meta?: Record<string, unknown>;
      summary?: Record<string, unknown>;
      anonymized?: boolean;
      defaulterBuckets?: unknown[];
      highRiskList?: unknown[];
      openDisputes?: unknown[];
    };

    if (!body || !body.summary || typeof body.summary !== 'object') {
      res.status(400).json({
        error: 'Reconciliation summary data is required.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const anonymized = Boolean(body.anonymized);
    const contextJson = JSON.stringify(
      {
        meta: body.meta ?? {},
        anonymized,
        summary: body.summary,
        defaulterBuckets: Array.isArray(body.defaulterBuckets)
          ? body.defaulterBuckets.slice(0, 10)
          : [],
        highRiskAccounts: Array.isArray(body.highRiskList)
          ? body.highRiskList.slice(0, 15)
          : [],
        openDisputes: Array.isArray(body.openDisputes) ? body.openDisputes.slice(0, 20) : [],
      },
      null,
      2
    );

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: `Draft a crisp, formal Monthly Mess Transparency & Audit Brief ready to share with the Hostel Provost, Warden, and Student Mess Committee.
${anonymized ? 'IMPORTANT: Privacy mode is ON. Refer to students strictly by their ID codes (e.g. MS-014) and NEVER include personal names.' : 'Include exact student IDs and names where helpful for the recovery review.'}
Use exact PKR figures from the supplied data. Keep prose concise, neutral, and suitable for printing on 1-2 pages.

Audit data:
${contextJson}`,
      system_instruction:
        'You are a secretary preparing an official monthly transparency report for IMSciences Girls Hostel, Peshawar (Provost, Warden, and Student Mess Committee). Maintain calm, objective, audit-ready language using only the figures provided.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            period: { type: 'string' },
            preparedFor: { type: 'string' },
            executiveOverview: { type: 'string' },
            feeCollectionSection: { type: 'string' },
            defaulterSummary: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  count: { type: 'number' },
                  totalOwedPkr: { type: 'number' },
                  note: { type: 'string' },
                },
                required: ['label', 'count', 'totalOwedPkr', 'note'],
              },
            },
            spendingAndAuditSection: { type: 'string' },
            openDisputes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  slipRef: { type: 'string' },
                  item: { type: 'string' },
                  issue: { type: 'string' },
                  amountAtRiskPkr: { type: 'number' },
                  recommendedAction: { type: 'string' },
                },
                required: [
                  'slipRef',
                  'item',
                  'issue',
                  'amountAtRiskPkr',
                  'recommendedAction',
                ],
              },
            },
            committeeRecommendations: { type: 'array', items: { type: 'string' } },
            closingStatement: { type: 'string' },
          },
          required: [
            'title',
            'period',
            'preparedFor',
            'executiveOverview',
            'feeCollectionSection',
            'defaulterSummary',
            'spendingAndAuditSection',
            'openDisputes',
            'committeeRecommendations',
            'closingStatement',
          ],
        },
      },
    });

    const parsed = safeParseJson(
      interaction.output_text,
      'Empty committee brief response from Gemini.'
    );
    res.json(parsed);
  } catch (err) {
    handleAiError(res, err);
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MessLedger server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
