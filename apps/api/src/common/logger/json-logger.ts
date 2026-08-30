import { LoggerService } from "@nestjs/common";

/**
 * Emits one JSON object per log line so the API can be consumed by log
 * aggregators (Datadog, CloudWatch, Grafana Loki) without regex parsing.
 */
export class JsonLogger implements LoggerService {
  constructor(private readonly context = "ExcelRx-API") {}

  private write(level: string, message: unknown, ...optionalParams: unknown[]): void {
    const entry: Record<string, unknown> = {
      level,
      context: this.context,
      timestamp: new Date().toISOString(),
      message: typeof message === "string" ? message : safeStringify(message),
    };
    if (optionalParams.length) {
      entry.meta = optionalParams.map((p) => (typeof p === "string" ? p : safeStringify(p)));
    }
    process.stdout.write(JSON.stringify(entry) + "\n");
  }

  log(message: unknown, ...optionalParams: unknown[]): void {
    this.write("info", message, ...optionalParams);
  }
  error(message: unknown, ...optionalParams: unknown[]): void {
    this.write("error", message, ...optionalParams);
  }
  warn(message: unknown, ...optionalParams: unknown[]): void {
    this.write("warn", message, ...optionalParams);
  }
  debug(message: unknown, ...optionalParams: unknown[]): void {
    this.write("debug", message, ...optionalParams);
  }
  verbose(message: unknown, ...optionalParams: unknown[]): void {
    this.write("verbose", message, ...optionalParams);
  }
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
