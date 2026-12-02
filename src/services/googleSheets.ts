declare global {
  interface Window {
    google?: {
      script?: {
        run: {
          withSuccessHandler: <T>(cb: (res: T) => void) => {
            withFailureHandler: (errCb: (err: Error) => void) => Record<string, (...args: unknown[]) => void>;
          };
        };
      };
    };
  }
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  [key: string]: unknown;
}

export function isGasEnvironment(): boolean {
  return typeof window !== 'undefined' && Boolean(window.google?.script?.run);
}

export async function callGas<T = ApiResponse>(fnName: string, ...args: unknown[]): Promise<T> {
  if (isGasEnvironment()) {
    return new Promise((resolve, reject) => {
      window.google!.script!.run
        .withSuccessHandler<T>((res) => {
          const anyRes = res as unknown as ApiResponse;
          if (anyRes && anyRes.success === false) {
            reject(new Error(anyRes.message || `Server error in ${fnName}`));
          } else {
            resolve(res);
          }
        })
        .withFailureHandler((err) => {
          reject(new Error(err?.message || String(err)));
        })[fnName](...args);
    });
  }

  // External hosting mode (Netlify): route through same-origin Netlify Function proxy (zero CORS)
  const res = await fetch('/.netlify/functions/gas-proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: fnName, args }),
  });

  const text = await res.text();
  let json: ApiResponse;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(
      `Invalid response from backend proxy (HTTP ${res.status}). Ensure GAS_WEBAPP_URL is set in Netlify.`
    );
  }

  if (!res.ok || json.success === false) {
    throw new Error(json.message || `Request failed (HTTP ${res.status})`);
  }

  return json as unknown as T;
}
