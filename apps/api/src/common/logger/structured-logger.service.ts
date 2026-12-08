import { Injectable, LoggerService, LogLevel } from '@nestjs/common';

export interface StructuredLogEntry {
  timestamp: string;
  level: LogLevel;
  context?: string;
  message: unknown;
  trace?: string;
  meta?: Record<string, unknown>;
}

@Injectable()
export class StructuredLoggerService implements LoggerService {
  private readonly isProduction = process.env.NODE_ENV === 'production';

  log(message: unknown, context?: string) {
    this.emit('log', message, context);
  }

  error(message: unknown, trace?: string, context?: string) {
    this.emit('error', message, context, trace);
  }

  warn(message: unknown, context?: string) {
    this.emit('warn', message, context);
  }

  debug(message: unknown, context?: string) {
    if (!this.isProduction) {
      this.emit('debug', message, context);
    }
  }

  verbose(message: unknown, context?: string) {
    if (!this.isProduction) {
      this.emit('verbose', message, context);
    }
  }

  logStructured(
    level: LogLevel,
    message: string,
    meta?: Record<string, unknown>,
    context = 'App',
  ) {
    this.emit(level, message, context, undefined, meta);
  }

  private emit(
    level: LogLevel,
    message: unknown,
    context?: string,
    trace?: string,
    meta?: Record<string, unknown>,
  ) {
    const entry: StructuredLogEntry = {
      timestamp: new Date().toISOString(),
      level,
      ...(context ? { context } : {}),
      message,
      ...(meta && Object.keys(meta).length > 0 ? { meta } : {}),
      ...(trace ? { trace } : {}),
    };

    const output = this.isProduction
      ? JSON.stringify(entry)
      : `[${entry.timestamp}] [${level.toUpperCase()}]${context ? ` [${context}]` : ''} ${
          typeof message === 'string' ? message : JSON.stringify(message)
        }${meta && Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : ''}${
          trace ? `\n${trace}` : ''
        }`;

    if (level === 'error') {
      console.error(output);
    } else if (level === 'warn') {
      console.warn(output);
    } else {
      console.log(output);
    }
  }
}
