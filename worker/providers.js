// The only two outside services. Both addresses are fixed here. Tests may point them at a local stand-in.
import { canonical } from './text.js';
export class ServiceError extends Error {
  constructor(service, why, wait = 0) {
    super(`${service}: ${why}`);
    Object.assign(this, { service, why, wait });
  }
}
const base = (env, k, real) => (env.ENVIRONMENT === 'test' && env[k] ? env[k] : real);
async function call(service, url, key, body, ms) {
  if (!key) throw new ServiceError(service, 'setup');
  let res, left = null;
  try {
    res = await fetch(url, { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
  } catch (e) {
    throw new ServiceError(service, e.name === 'TimeoutError' ? 'timeout' : 'network');
  }
  if (res.ok) {
    try {
      const out = await res.json();
      left = res.headers.get('x-ratelimit-remaining-requests');
      return Object.defineProperty(out, 'left', { value: left === null ? null : +left });
    } catch {
      throw new ServiceError(service, 'malformed');
    }
  }
  const text = (await res.text().catch(() => '')).slice(0, 400);
  // Status and provider error code only. Headers, keys and inputs are never logged.
  console.warn(JSON.stringify({ service, status: res.status, code: text.match(/"code":\s*"([\w-]+)"/)?.[1] }));
  if (res.status === 429) {
    const wait = Math.ceil(+res.headers.get('retry-after') || 0);
    throw new ServiceError(service, 'limit', wait);
  }
  if (res.status === 401 || res.status === 403) throw new ServiceError(service, 'setup');
  if (res.status === 432 || res.status === 433) throw new ServiceError(service, 'budget');
  if (res.status === 400 && /json_validate_failed|failed to (generate|validate)/i.test(text)) throw new ServiceError(service, 'malformed');
  throw new ServiceError(service, res.status === 413 ? 'limit' : 'error');
}

// Sites behind a login, or that resell personal data, are never used as evidence
const SKIP = ['linkedin.com', 'facebook.com', 'instagram.com', 'x.com', 'twitter.com', 'tiktok.com', 'zoominfo.com', 'rocketreach.co', 'apollo.io', 'signalhire.com', 'contactout.com', 'lusha.com'];
export async function search(env, query, recent) {
  const r = await call('Tavily', base(env, 'TAVILY_BASE', 'https://api.tavily.com') + '/search', env.TAVILY_API_KEY, {
    query, search_depth: 'basic', auto_parameters: false, max_results: 4, include_answer: false, include_raw_content: false, exclude_domains: SKIP, ...(recent ? { time_range: 'year' } : {}), include_usage: true,
  }, 15000);
  if (!Array.isArray(r.results)) throw new ServiceError('Tavily', 'malformed');
  return r.results.slice(0, 4).map((x) => ({ url: canonical(x.url), title: String(x.title || '').slice(0, 300), content: String(x.content || '').slice(0, 1200), score: +x.score || 0, date: isNaN(Date.parse(x.published_date)) ? null : x.published_date })).filter((x) => x.url && !SKIP.some((d) => new URL(x.url).hostname.endsWith(d)));
}
export async function extract(env, urls) {
  const r = await call('Tavily', base(env, 'TAVILY_BASE', 'https://api.tavily.com') + '/extract', env.TAVILY_API_KEY, {
    urls, extract_depth: 'basic', format: 'markdown', include_images: false, timeout: 15, include_usage: true,
  }, 22000);
  if (!Array.isArray(r.results)) throw new ServiceError('Tavily', 'malformed');
  return new Map(r.results.map((x) => [canonical(x.url), String(x.raw_content || '')]));
}
export async function think(env, { light, system, input, schema, name, max, effort = 'low' }) {
  const r = await call('Groq', base(env, 'GROQ_BASE', 'https://api.groq.com/openai/v1') + '/chat/completions', env.GROQ_API_KEY, {
    model: light ? env.MODEL_LIGHT : env.MODEL_MAIN,
    messages: [{ role: 'system', content: system }, { role: 'user', content: typeof input === 'string' ? input : JSON.stringify(input) }],
    temperature: 0.2, max_completion_tokens: max, reasoning_effort: effort, include_reasoning: false,
    response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
  }, 30000);
  const c = r.choices?.[0];
  if (c?.finish_reason === 'length') throw new ServiceError('Groq', 'malformed');
  try {
    return { out: JSON.parse(c.message.content), tokens: r.usage?.total_tokens || 0, left: r.left };
  } catch {
    throw new ServiceError('Groq', 'malformed');
  }
}
