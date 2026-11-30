import type { NextApiRequest, NextApiResponse } from 'next';
import { buildPublicConfig, updateLlmSettings } from '../../server/next-runtime';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    return res.status(200).json(buildPublicConfig());
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const body = (req.body || {}) as Record<string, unknown>;
    await updateLlmSettings(
      {
        llmApiKey: typeof body.llmApiKey === 'string' ? body.llmApiKey : undefined,
        llmBaseUrl: typeof body.llmBaseUrl === 'string' ? body.llmBaseUrl : undefined,
        llmModel: typeof body.llmModel === 'string' ? body.llmModel : undefined,
      },
      req.headers.authorization || null
    );
    return res.status(200).json(buildPublicConfig());
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const lowered = message.toLowerCase();
    const status = lowered.includes('unauthorized') || message.includes('未授权')
      ? 401
      : lowered.includes('timed out') || lowered.includes('timeout') || lowered.includes('abort') || lowered.includes('超时')
        ? 504
        : lowered.includes('校验失败') ||
            lowered.includes('fetch failed') ||
            lowered.includes('econnrefused') ||
            lowered.includes('enotfound')
          ? 502
          : 400;
    return res.status(status).json({ error: message });
  }
}
