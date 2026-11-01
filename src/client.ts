import { SpeechResource, TranscriptionsResource } from './resources/speech.js';
import { ApiConnection } from './connection.js';
import type {
  GiggyClientConfig,
  GiggyClientOptions,
} from './types.js';

const DEFAULT_BASE_URL = 'https://api.giggy.ai/v1';

export class Giggy {
  readonly speech: SpeechResource;
  readonly transcriptions: TranscriptionsResource;
  readonly #connection: ApiConnection;

  constructor(options: GiggyClientOptions) {
    if (!options?.apiKey?.trim()) {
      throw new TypeError('Giggy requires a non-empty apiKey.');
    }

    const baseURL = (options.baseURL ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.#connection = new ApiConnection(baseURL);
    const config: GiggyClientConfig = {
      apiKey: options.apiKey,
      baseURL,
      request: this.#connection.request.bind(this.#connection),
    };

    this.speech = new SpeechResource(config);
    this.transcriptions = new TranscriptionsResource(config);
  }

  /** Call during session startup to move connection setup before the first utterance. */
  async connect(): Promise<this> {
    await this.#connection.connect();
    return this;
  }

  /** Stop the heartbeat and release this client's HTTP pool. */
  async close(): Promise<void> {
    await this.#connection.close();
  }
}
