/** An error the API explained. `fields` maps a form field to what is wrong with it. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ErrorBody {
  error?: { message?: string; details?: { field: string; message: string }[] };
}

async function send(path: string, init?: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, init);
  } catch {
    throw new ApiError(0, 'The server could not be reached. Check that it is running.');
  }
  if (response.ok) return response;

  // A proxy or a crash can answer with something other than our JSON error format.
  const body = (await response.json().catch(() => ({}))) as ErrorBody;
  const fields: Record<string, string> = {};
  for (const { field, message } of body.error?.details ?? []) fields[field] ??= message;
  throw new ApiError(
    response.status,
    body.error?.message ?? 'The server could not be reached. Check that it is running.',
    fields,
  );
}

export async function getJson<T>(path: string): Promise<T> {
  return (await send(path)).json() as Promise<T>;
}

export async function getText(path: string): Promise<string> {
  return (await send(path)).text();
}

export async function sendJson<T>(
  method: 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await send(path, {
    method,
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  return (response.status === 204 ? undefined : await response.json()) as T;
}
