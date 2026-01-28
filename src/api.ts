export const DEFAULT_BASE_URL = 'https://blazingly.fast';
const SUBMISSION_PATH = '/api/project';

export class AlreadyRegisteredError extends Error {
  constructor() {
    super('project already submitted');
    this.name = 'AlreadyRegisteredError';
  }
}

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message || `api request failed with status ${status}`);
    this.name = 'ApiError';
  }
}

export interface Submission {
  repoUrl: string;
  isBlazinglyFast: boolean;
  blurb: string;
  hidden: boolean;
}

export interface SubmissionResponse {
  id: string;
  project?: any;
}

export class Client {
  private baseURL: string;
  private timeout: number;

  constructor(baseURL: string = DEFAULT_BASE_URL, timeout: number = 15000) {
    this.baseURL = baseURL.replace(/\/$/, '');
    this.timeout = timeout;
  }

  async submit(payload: Submission): Promise<SubmissionResponse> {
    const body = JSON.stringify({
      repoUrl: payload.repoUrl,
      isBlazinglyFast: payload.isBlazinglyFast,
      blurb: payload.blurb,
      hidden: payload.hidden,
    });

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(this.baseURL + SUBMISSION_PATH, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'declare-cli',
        },
        body,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const data = await response.text();

      if (response.status === 409) {
        throw new AlreadyRegisteredError();
      }

      if (response.status >= 400) {
        const message = extractMessage(data);
        throw new ApiError(response.status, message);
      }

      if (data.length > 0) {
        try {
          return JSON.parse(data);
        } catch {
          return { id: '' };
        }
      }

      return { id: '' };
    } catch (err) {
      clearTimeout(timeoutId);
      if (err instanceof AlreadyRegisteredError || err instanceof ApiError) {
        throw err;
      }
      throw new Error(`api request failed: ${err}`);
    }
  }
}

function extractMessage(body: string): string {
  try {
    const payload = JSON.parse(body);
    if (payload.message) {
      return payload.message;
    }
    if (payload.error) {
      return payload.error;
    }
  } catch {
    // Not JSON, continue
  }

  const trimmed = body.trim();
  if (trimmed === '') {
    return '';
  }

  if (trimmed.length > 256) {
    return trimmed.substring(0, 256);
  }

  return trimmed;
}
