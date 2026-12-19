import { AsyncLocalStorage } from 'node:async_hooks';

type LogLevel = 'info' | 'warn' | 'error';

type LogContext = {
  correlationId: string;
};

/** Keeps the correlation id of the current request, so every log of that request carries it. */
const storage = new AsyncLocalStorage<LogContext>();

/** Runs fn with the given correlation id available to every log written inside it. */
export function runWithCorrelationId<T>(correlationId: string, fn: () => T): T {
  return storage.run({ correlationId }, fn);
}

/**
 * Writes one JSON line per log, the format CloudWatch can search and filter.
 * Never log request bodies: they can carry passwords or personal data.
 */
function write(level: LogLevel, message: string, fields: Record<string, unknown> = {}): void {
  const line = JSON.stringify({
    level,
    time: new Date().toISOString(),
    message,
    correlationId: storage.getStore()?.correlationId,
    ...fields,
  });

  if (level === 'error') {
    console.error(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (message: string, fields?: Record<string, unknown>) => write('info', message, fields),
  warn: (message: string, fields?: Record<string, unknown>) => write('warn', message, fields),
  error: (message: string, fields?: Record<string, unknown>) => write('error', message, fields),
};
