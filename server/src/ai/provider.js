const crypto = require('crypto');
const env = require('../config/env');

/**
 * Resolve active Gen AI provider based on environment variables.
 * Uses Gemini or OpenAI-compatible APIs when configured, otherwise
 * falls back cleanly to a deterministic local engine for zero-friction execution.
 */
const resolveProviderConfig = () => {
  const mode = (env.AI_PROVIDER || 'auto').toLowerCase();

  if ((mode === 'gemini' || mode === 'auto') && env.GEMINI_API_KEY) {
    return {
      provider: 'gemini',
      model: env.AI_MODEL || 'gemini-3-flash-preview',
      fastModel: env.AI_FAST_MODEL || 'gemini-3.1-flash-lite',
      embeddingModel: env.AI_EMBEDDING_MODEL || 'gemini-embedding-001',
      apiKey: env.GEMINI_API_KEY,
    };
  }

  if ((mode === 'openai' || mode === 'auto') && env.OPENAI_API_KEY) {
    return {
      provider: 'openai',
      model: env.AI_MODEL || 'gpt-4o-mini',
      fastModel: env.AI_FAST_MODEL || 'gpt-4o-mini',
      embeddingModel: env.AI_EMBEDDING_MODEL || 'text-embedding-3-small',
      apiKey: env.OPENAI_API_KEY,
      baseUrl: env.OPENAI_BASE_URL.replace(/\/+$/, ''),
    };
  }

  return {
    provider: 'local-fallback',
    model: 'teamflow-hybrid-local-v1',
    fastModel: 'teamflow-hybrid-local-v1',
    embeddingModel: 'local-semantic-hash-256',
  };
};

// Lightweight domain synonym normalization for local semantic embeddings
const SYNONYM_GROUPS = {
  auth: ['login', 'signin', 'oauth', 'jwt', 'token', 'password', 'session', 'sso', 'permission', 'rbac'],
  bug: ['error', 'crash', 'fail', 'broken', 'defect', 'exception', 'issue', 'fix', 'regression'],
  mobile: ['android', 'ios', 'app', 'push', 'notification', 'responsive', 'touch'],
  perf: ['slow', 'latency', 'cache', 'optimize', 'speed', 'timeout', 'memory', 'bundle'],
  ui: ['frontend', 'css', 'layout', 'modal', 'button', 'theme', 'dark', 'design', 'ux'],
  db: ['database', 'mongo', 'mongodb', 'query', 'index', 'schema', 'migration', 'sql'],
  deploy: ['ci', 'cd', 'docker', 'ssl', 'cloud', 'server', 'release', 'build', 'prod'],
};

const WORD_TO_CONCEPT = new Map();
for (const [concept, words] of Object.entries(SYNONYM_GROUPS)) {
  WORD_TO_CONCEPT.set(concept, concept);
  for (const w of words) {
    WORD_TO_CONCEPT.set(w, concept);
  }
}

const LOCAL_DIM = 256;

const hashFeatureInto = (vec, feature, weight) => {
  const digest = crypto.createHash('sha256').update(feature).digest();
  const idx = digest.readUInt16BE(0) % LOCAL_DIM;
  const sign = (digest[2] & 1) === 0 ? 1 : -1;
  vec[idx] += sign * weight;
};

/**
 * Deterministic 256-d normalized semantic hash embedding combining unigrams,
 * concept synonyms, and character trigrams (captures typos & partial keys).
 */
const embedTextLocally = (text = '') => {
  const vec = new Array(LOCAL_DIM).fill(0);
  const cleaned = String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, ' ')
    .trim();

  if (!cleaned) return vec;

  const tokens = cleaned.split(/\s+/).filter(Boolean);
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    hashFeatureInto(vec, `w:${tok}`, 1.4);

    const concept = WORD_TO_CONCEPT.get(tok);
    if (concept) {
      hashFeatureInto(vec, `c:${concept}`, 1.2);
    }

    if (i < tokens.length - 1) {
      hashFeatureInto(vec, `bi:${tok}_${tokens[i + 1]}`, 0.9);
    }

    if (tok.length >= 3) {
      for (let j = 0; j <= tok.length - 3; j++) {
        hashFeatureInto(vec, `tri:${tok.slice(j, j + 3)}`, 0.35);
      }
    }
  }

  let normSq = 0;
  for (let i = 0; i < LOCAL_DIM; i++) normSq += vec[i] * vec[i];
  const norm = Math.sqrt(normSq) || 1;
  return vec.map((v) => Number((v / norm).toFixed(6)));
};

const cosineSimilarity = (a = [], b = []) => {
  if (!a.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
};

const embeddingCache = new Map();
const MAX_EMBED_CACHE = 500;

const fetchWithTimeout = async (url, options = {}, timeoutMs = 12000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const generateEmbedding = async (text) => {
  const cfg = resolveProviderConfig();
  const normalizedText = String(text || '').slice(0, 8000);
  const cacheKey = `${cfg.provider}:${cfg.embeddingModel}:${crypto.createHash('sha256').update(normalizedText).digest('hex')}`;

  if (embeddingCache.has(cacheKey)) {
    return { ...embeddingCache.get(cacheKey), cacheHit: true };
  }

  let output = null;

  if (cfg.provider === 'gemini') {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${cfg.embeddingModel}:embedContent?key=${cfg.apiKey}`;
      const res = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: `models/${cfg.embeddingModel}`,
            content: { parts: [{ text: normalizedText }] },
          }),
        },
        8000
      );
      if (res.ok) {
        const json = await res.json();
        const values = json?.embedding?.values;
        if (Array.isArray(values) && values.length > 0) {
          output = { vector: values, provider: `gemini:${cfg.embeddingModel}` };
        }
      }
    } catch {
      // Fallback cleanly to local semantic embedding
    }
  }

  if (!output && cfg.provider === 'openai') {
    try {
      const res = await fetchWithTimeout(
        `${cfg.baseUrl}/embeddings`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.apiKey}`,
          },
          body: JSON.stringify({
            model: cfg.embeddingModel,
            input: normalizedText,
          }),
        },
        8000
      );
      if (res.ok) {
        const json = await res.json();
        const values = json?.data?.[0]?.embedding;
        if (Array.isArray(values) && values.length > 0) {
          output = { vector: values, provider: `openai:${cfg.embeddingModel}` };
        }
      }
    } catch {
      // Fallback cleanly to local semantic embedding
    }
  }

  if (!output) {
    output = {
      vector: embedTextLocally(normalizedText),
      provider: 'local-semantic-hash-256',
    };
  }

  if (embeddingCache.size >= MAX_EMBED_CACHE) {
    const firstKey = embeddingCache.keys().next().value;
    embeddingCache.delete(firstKey);
  }
  embeddingCache.set(cacheKey, output);
  return { ...output, cacheHit: false };
};

const estimateTokens = (text = '') => Math.max(1, Math.ceil(String(text).length / 4));

/**
 * Call configured LLM (Gemini or OpenAI-compatible) for text or JSON generation.
 * Supports tier-based model routing ('fast' vs 'reasoning').
 */
const generateCompletion = async ({
  systemPrompt,
  userPrompt,
  jsonMode = false,
  temperature = 0.2,
  tier = 'reasoning',
}) => {
  const cfg = resolveProviderConfig();
  const selectedModel = tier === 'fast' ? cfg.fastModel || cfg.model : cfg.model;
  const start = Date.now();

  if (cfg.provider === 'gemini') {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${cfg.apiKey}`;
      const payload = {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature,
          ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
        },
      };
      const res = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        15000
      );
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const usage = data?.usageMetadata || {};
        return {
          text,
          provider: 'gemini',
          model: selectedModel,
          promptTokens: usage.promptTokenCount || estimateTokens(systemPrompt + userPrompt),
          completionTokens: usage.candidatesTokenCount || estimateTokens(text),
          latencyMs: Date.now() - start,
          usedFallback: false,
        };
      }
    } catch {
      // Fall through to local fallback
    }
  }

  if (cfg.provider === 'openai') {
    try {
      const res = await fetchWithTimeout(
        `${cfg.baseUrl}/chat/completions`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.apiKey}`,
          },
          body: JSON.stringify({
            model: selectedModel,
            temperature,
            ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
          }),
        },
        15000
      );
      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content || '';
        const usage = data?.usage || {};
        return {
          text,
          provider: 'openai',
          model: selectedModel,
          promptTokens: usage.prompt_tokens || estimateTokens(systemPrompt + userPrompt),
          completionTokens: usage.completion_tokens || estimateTokens(text),
          latencyMs: Date.now() - start,
          usedFallback: false,
        };
      }
    } catch {
      // Fall through to local fallback
    }
  }

  return {
    text: null,
    provider: 'local-fallback',
    model: 'teamflow-hybrid-local-v1',
    promptTokens: estimateTokens(systemPrompt + userPrompt),
    completionTokens: 0,
    latencyMs: Date.now() - start,
    usedFallback: true,
  };
};

module.exports = {
  resolveProviderConfig,
  generateEmbedding,
  embedTextLocally,
  cosineSimilarity,
  generateCompletion,
  estimateTokens,
};
