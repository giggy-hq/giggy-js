import { Agent } from 'undici';

/** A private pool: neither global fetch settings nor another SDK's lifetime are changed. */
export class ApiConnection {
  readonly #agent = new Agent({ keepAliveTimeout: 60_000, keepAliveMaxTimeout: 60_000, connections: 4 });
  #healthURL: string;
  readonly #fallbackHealthURL: string;
  readonly #heartbeatMs: number;
  readonly #abort = new AbortController();
  #connecting: Promise<void> | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #closed = false;
  warmFailures = 0;

  constructor(baseURL: string, heartbeatMs = 20_000) {
    this.#healthURL = new URL('/__ingress/health', baseURL).href;
    this.#fallbackHealthURL = new URL('/api/internal/health', baseURL).href;
    this.#heartbeatMs = heartbeatMs;
  }

  async request(url: string | URL, init: RequestInit = {}): Promise<Response> {
    if (this.#closed) throw new Error('Giggy client is closed.');
    const pooled: RequestInit & { dispatcher: Agent } = { redirect: 'error', ...init, dispatcher: this.#agent };
    return fetch(url, pooled);
  }

  async #ping(): Promise<void> {
    const urls = this.#healthURL === this.#fallbackHealthURL ? [this.#healthURL] : [this.#healthURL, this.#fallbackHealthURL];
    for (const [index, url] of urls.entries()) {
      const response = await this.request(url, {
        signal: AbortSignal.any([this.#abort.signal, AbortSignal.timeout(5000)]),
        redirect: 'error',
        cache: 'no-store',
      });
      await response.arrayBuffer();
      if (response.status === 404 && index + 1 < urls.length) continue;
      if (!response.ok) throw new Error(`Giggy connection check returned HTTP ${response.status}.`);
      this.#healthURL = url;
      return;
    }
  }

  async connect(): Promise<void> {
    if (this.#closed) throw new Error('Giggy client is closed.');
    if (this.#connecting) return this.#connecting;
    this.#connecting = this.#ping().then(() => { this.#schedule(); }).catch(error => {
      this.#connecting = undefined;
      throw error;
    });
    return this.#connecting;
  }

  #schedule(): void {
    if (this.#closed) return;
    this.#timer = setTimeout(async () => {
      try { await this.#ping(); } catch { this.warmFailures++; }
      this.#schedule();
    }, this.#heartbeatMs);
    this.#timer.unref();
  }

  async close(): Promise<void> {
    if (this.#closed) return;
    this.#closed = true;
    if (this.#timer) clearTimeout(this.#timer);
    this.#abort.abort();
    await this.#agent.destroy();
  }
}
