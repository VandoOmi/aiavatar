import { prisma } from "@/lib/db";

const ESI_BASE_URL = "https://esi.evetech.net";

interface EsiRequestOptions {
  token?: string;
  params?: Record<string, string>;
  useEtagCache?: boolean;
}

interface EsiResponse<T> {
  data: T;
  headers: Headers;
  pages?: number;
  cached: boolean;
}

// In-memory rate limit tracker
let errorLimitRemain = 100;
let errorLimitReset = 0;

export class EsiClient {
  private baseUrl: string;

  constructor(baseUrl = ESI_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  async get<T>(
    path: string,
    options: EsiRequestOptions = {}
  ): Promise<EsiResponse<T>> {
    // Check rate limits
    if (errorLimitRemain <= 5) {
      const waitMs = Math.max(0, errorLimitReset * 1000 - Date.now());
      if (waitMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
    }

    const url = new URL(`${this.baseUrl}${path}`);
    if (options.params) {
      for (const [key, value] of Object.entries(options.params)) {
        url.searchParams.set(key, value);
      }
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
    };

    if (options.token) {
      headers["Authorization"] = `Bearer ${options.token}`;
    }

    // ETag caching
    if (options.useEtagCache !== false) {
      const cached = await prisma.eTagCache
        .findUnique({ where: { url: url.toString() } })
        .catch(() => null);

      if (cached) {
        headers["If-None-Match"] = cached.etag;
      }
    }

    const response = await fetch(url.toString(), { headers });

    // Update rate limit info from headers
    const limitRemain = response.headers.get("x-esi-error-limit-remain");
    const limitReset = response.headers.get("x-esi-error-limit-reset");
    if (limitRemain) errorLimitRemain = parseInt(limitRemain);
    if (limitReset) errorLimitReset = Date.now() + parseInt(limitReset) * 1000;

    // 304 Not Modified — data hasn't changed
    if (response.status === 304) {
      const pages304 = response.headers.get("x-pages");
      return {
        data: [] as unknown as T,
        headers: response.headers,
        pages: pages304 ? parseInt(pages304) : undefined,
        cached: true,
      };
    }

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "Unknown error");
      throw new EsiError(
        `ESI request failed: ${response.status} ${response.statusText}`,
        response.status,
        errorBody
      );
    }

    const data = (await response.json()) as T;

    // Save ETag for future requests
    const etag = response.headers.get("etag");
    const expires = response.headers.get("expires");
    if (etag && options.useEtagCache !== false) {
      const expiresAt = expires ? new Date(expires) : new Date(Date.now() + 5 * 60 * 1000);
      await prisma.eTagCache
        .upsert({
          where: { url: url.toString() },
          update: { etag, expiresAt },
          create: { url: url.toString(), etag, expiresAt },
        })
        .catch(() => {});
    }

    const pages = response.headers.get("x-pages");

    return {
      data,
      headers: response.headers,
      pages: pages ? parseInt(pages) : undefined,
      cached: false,
    };
  }

  async getAllPages<T>(
    path: string,
    options: EsiRequestOptions = {}
  ): Promise<T[]> {
    const firstPage = await this.get<T[]>(path, {
      ...options,
      params: { ...options.params, page: "1" },
    });

    const allData = [...firstPage.data];
    const totalPages = firstPage.pages ?? 1;

    // Fetch remaining pages with controlled concurrency
    const concurrency = 10;
    for (let i = 2; i <= totalPages; i += concurrency) {
      const batch = [];
      for (let j = i; j < Math.min(i + concurrency, totalPages + 1); j++) {
        batch.push(
          this.get<T[]>(path, {
            ...options,
            params: { ...options.params, page: String(j) },
          })
        );
      }
      const results = await Promise.all(batch);
      for (const result of results) {
        allData.push(...result.data);
      }
    }

    return allData;
  }
}

export class EsiError extends Error {
  status: number;
  body: string;

  constructor(message: string, status: number, body: string) {
    super(message);
    this.name = "EsiError";
    this.status = status;
    this.body = body;
  }
}

export const esiClient = new EsiClient();
