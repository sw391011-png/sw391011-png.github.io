/* AI 단체톡 — API 어댑터 (브라우저 직접 호출, BYOK)
   Gemini는 전용 REST, OpenAI·OpenRouter·Groq는 OpenAI 호환 엔드포인트를 공유한다. */

import { PROVIDERS } from './data.js?v=110';

const ENDPOINTS = {
  openai: 'https://api.openai.com/v1/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  groq: 'https://api.groq.com/openai/v1/chat/completions'
};

export function providerReady(provider, keys) {
  if (!provider || provider === 'demo') return false;
  return !!(keys && String(keys[provider] || '').trim());
}

export function resolveProvider(room, member, keys, fallbackProvider) {
  const p = (member && member.provider) || fallbackProvider || 'demo';
  if (p !== 'demo' && providerReady(p, keys)) return p;
  return 'demo';
}

class ApiError extends Error {
  constructor(message, status, hint) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.hint = hint;
  }
}

function errorHint(status, provider) {
  if (status === 401 || status === 403) return `${PROVIDERS[provider]?.label || provider} API 키가 거부되었습니다. 설정에서 키를 확인해 주세요.`;
  if (status === 429) return '요청 한도(레이트 리밋)에 걸렸습니다. 잠시 뒤 다시 시도하거나 다른 멤버의 모델을 바꿔 보세요.';
  if (status === 402) return '크레딧이 부족합니다. 제공자 콘솔에서 결제/크레딧을 확인해 주세요.';
  if (status >= 500) return '제공자 서버 오류입니다. 잠시 뒤 다시 시도해 주세요.';
  return '요청이 실패했습니다. 키·모델명·네트워크를 확인해 주세요.';
}

async function readError(res, provider) {
  let detail = '';
  try {
    const j = await res.json();
    detail = j?.error?.message || j?.message || JSON.stringify(j).slice(0, 200);
  } catch { detail = await res.text().catch(() => ''); }
  throw new ApiError(detail || `HTTP ${res.status}`, res.status, errorHint(res.status, provider));
}

/* SSE 스트림에서 텍스트 조각을 뽑아 yield */
async function* readSSE(res, extract) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (!data || data === '[DONE]') continue;
      let json;
      try { json = JSON.parse(data); } catch { continue; }
      const piece = extract(json);
      if (piece) yield piece;
    }
  }
}

export async function* streamChat({ provider, apiKey, model, system, messages, signal, maxTokens = 400 }) {
  if (provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
    const contents = messages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }));
    const res = await fetch(url, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { temperature: 0.9, maxOutputTokens: maxTokens, topP: 0.95 }
      })
    });
    if (!res.ok) await readError(res, provider);
    yield* readSSE(res, j => {
      const parts = j?.candidates?.[0]?.content?.parts;
      return Array.isArray(parts) ? parts.map(p => p.text || '').join('') : '';
    });
    return;
  }

  const endpoint = ENDPOINTS[provider];
  if (!endpoint) throw new ApiError(`지원하지 않는 제공자: ${provider}`, 0, '설정에서 제공자를 다시 선택해 주세요.');

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`
  };
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = location.origin;
    headers['X-Title'] = 'AI 단체톡';
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    signal,
    headers,
    body: JSON.stringify({
      model,
      stream: true,
      temperature: 0.9,
      max_tokens: maxTokens,
      messages: [{ role: 'system', content: system }, ...messages]
    })
  });
  if (!res.ok) await readError(res, provider);
  yield* readSSE(res, j => j?.choices?.[0]?.delta?.content || '');
}

/* 연결 테스트: 짧은 요청 1회 */
export async function testProvider(provider, apiKey, model) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    let out = '';
    for await (const piece of streamChat({
      provider, apiKey, model, system: '짧게 답한다.', messages: [{ role: 'user', content: '연결 테스트: "OK"라고만 답해.' }],
      signal: ctrl.signal, maxTokens: 20
    })) {
      out += piece;
      if (out.length > 10) break;
    }
    return { ok: true, sample: out.trim().slice(0, 40) };
  } finally {
    clearTimeout(timer);
  }
}

/* 완성형(비스트리밍) 응답 — 사회자 JSON용: 스트림을 모아서 반환 */
export async function completeChat({ provider, apiKey, model, system, messages, signal, maxTokens = 900 }) {
  let out = '';
  for await (const piece of streamChat({ provider, apiKey, model, system, messages, signal, maxTokens })) {
    out += piece;
  }
  return out;
}

export { ApiError };
