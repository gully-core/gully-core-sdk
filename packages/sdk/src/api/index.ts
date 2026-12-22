// SPDX-License-Identifier: MIT
/**
 * `@gullycore/sdk/api`: every public read of the Gully Core API, typed.
 *
 * Tokens, pools, trades, candles, launches, locks, splits, airdrops, revenue and stock prices, as the indexer has them.
 * The list of reads and their parameters is generated from the API's OpenAPI file. The answers are returned as the API
 * sent them: nothing is filled in, and a figure the API does not have stays missing.
 *
 * To build a swap use `GullyCoreRouterClient` (`@gullycore/sdk/router`): it checks the calldata before you sign.
 */
import { GULLYCORE_API_OPERATIONS, type GullyCoreApiParams } from "./operations.generated.js";

export { GULLYCORE_API_OPERATIONS, type GullyCoreApiParams } from "./operations.generated.js";

export const GULLYCORE_API_URL = "https://app.gullycore.xyz";

export type GullyCoreApiOperation = keyof GullyCoreApiParams;

/** Where an indexed answer comes from. */
export interface GullyCoreApiProvenance {
  chainId?: number | null;
  source?: string;
  fromBlock?: string | null;
  toBlock?: string | null;
  generatedAt?: string;
  notes?: string[];
  [key: string]: unknown;
}

/** Most reads answer `{ data, provenance }`; prices, stocks and feeds answer a plain object. */
export interface GullyCoreApiEnvelope<T = unknown> {
  data: T;
  page?: Record<string, unknown>;
  provenance?: GullyCoreApiProvenance;
  [key: string]: unknown;
}

export interface GullyCoreApiOptions {
  /** API origin. Default `https://app.gullycore.xyz`. */
  baseUrl?: string;
  /** Optional key, sent as `X-API-Key`. Keep it on a server, never in a page. */
  apiKey?: string;
  /** Default 15 seconds. */
  timeoutMs?: number;
  fetch?: typeof fetch;
}

export class GullyCoreApiError extends Error {
  override readonly name = "GullyCoreApiError";
  constructor(
    /** The API's own code, or `TRANSPORT`, `TIMEOUT`, `BAD_RESPONSE`, `BAD_PARAMS`. */
    readonly code: string,
    message: string,
    /** HTTP status, null when no answer came. */
    readonly status: number | null,
    /** Seconds to wait after a 429, when the API says so. */
    readonly retryAfterSec: number | null = null,
  ) {
    super(message);
  }
}

type Args<K extends GullyCoreApiOperation> = {} extends GullyCoreApiParams[K]
  ? [params?: GullyCoreApiParams[K], options?: { signal?: AbortSignal }]
  : [params: GullyCoreApiParams[K], options?: { signal?: AbortSignal }];

/** The address one read calls. Refuses a missing or unknown parameter instead of dropping it. */
export function gullyCoreApiPath<K extends GullyCoreApiOperation>(operation: K, params?: GullyCoreApiParams[K]): string {
  const op = Object.hasOwn(GULLYCORE_API_OPERATIONS, operation) ? GULLYCORE_API_OPERATIONS[operation] : undefined;
  if (!op) throw new GullyCoreApiError("BAD_PARAMS", `unknown read "${String(operation)}"`, null);
  const given = new Map(Object.entries((params ?? {}) as Record<string, unknown>).filter(([, v]) => v !== undefined));
  const path = op.path.replace(/\{([^}]+)\}/g, (_m, name: string) => {
    const v = given.get(name);
    given.delete(name);
    const text = v === null || v === undefined ? "" : String(v);
    if (text === "" || text === "." || text === "..") throw new GullyCoreApiError("BAD_PARAMS", `${String(operation)} needs ${name}`, null);
    return encodeURIComponent(text);
  });
  const query = new URLSearchParams();
  for (const { key, name } of op.query) {
    if (!given.has(key)) continue;
    query.set(name, String(given.get(key)));
    given.delete(key);
  }
  if (given.size > 0) throw new GullyCoreApiError("BAD_PARAMS", `${String(operation)} does not take ${[...given.keys()].join(", ")}`, null);
  const qs = query.toString();
  return qs ? `${path}?${qs}` : path;
}

export class GullyCoreApiClient {
  readonly baseUrl: string;
  private readonly f: typeof fetch;
  private readonly timeoutMs: number;

  constructor(private readonly options: GullyCoreApiOptions = {}) {
    const url = new URL(options.baseUrl ?? GULLYCORE_API_URL);
    if (url.protocol !== "https:" && url.hostname !== "127.0.0.1" && url.hostname !== "localhost") {
      throw new Error("GullyCoreApiClient: baseUrl must be https (http only for localhost)");
    }
    this.baseUrl = url.href.replace(/\/+$/, "");
    this.f = options.fetch ?? ((...a) => fetch(...a));
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /**
   * One read, by its operation name. `T` is the answer you expect; the API's docs show each one.
   * @example const pools = await api.get("listPools", { chainId: 8453, limit: 20 });
   */
  async get<T = GullyCoreApiEnvelope, K extends GullyCoreApiOperation = GullyCoreApiOperation>(operation: K, ...args: Args<K>): Promise<T> {
    const [params, options] = args;
    const path = gullyCoreApiPath(operation, params);
    const ctl = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      ctl.abort();
    }, this.timeoutMs);
    const stop = () => ctl.abort();
    if (options?.signal?.aborted) stop();
    options?.signal?.addEventListener("abort", stop, { once: true });
    try {
      const res = await this.f(this.baseUrl + path, {
        headers: { Accept: "application/json", ...(this.options.apiKey ? { "X-API-Key": this.options.apiKey } : {}) },
        signal: ctl.signal,
      });
      const text = await res.text();
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        json = undefined;
      }
      if (!res.ok) {
        const e = (json as { error?: { code?: unknown; message?: unknown } } | undefined)?.error;
        const wait = Number(res.headers.get("retry-after") ?? NaN);
        throw new GullyCoreApiError(String(e?.code ?? `HTTP_${res.status}`), String(e?.message ?? `the API answered ${res.status}`), res.status, Number.isFinite(wait) ? wait : null);
      }
      if (json === null || typeof json !== "object") throw new GullyCoreApiError("BAD_RESPONSE", "the API answer is not a JSON object", res.status);
      return json as T;
    } catch (err) {
      if (err instanceof GullyCoreApiError) throw err;
      if (timedOut) throw new GullyCoreApiError("TIMEOUT", `no answer within ${this.timeoutMs} ms`, null);
      if (options?.signal?.aborted) throw err;
      throw new GullyCoreApiError("TRANSPORT", `API unreachable: ${(err as Error).message}`, null);
    } finally {
      clearTimeout(timer);
      options?.signal?.removeEventListener("abort", stop);
    }
  }
}

export function createGullyCoreApi(options?: GullyCoreApiOptions): GullyCoreApiClient {
  return new GullyCoreApiClient(options);
}
