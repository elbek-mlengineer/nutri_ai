import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Prisma } from '@recipe-finder/database';
import { Request, Response } from 'express';
import { StructuredLoggerService } from '../logger/structured-logger.service.js';

interface ErrorEnvelope {
  statusCode: number;
  error: string;
  code?: string;
  message: string | string[];
  timestamp: string;
  path: string;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: StructuredLoggerService) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const path = request?.originalUrl || request?.url || '';
    const method = request?.method || 'UNKNOWN';
    const timestamp = new Date().toISOString();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let errorName = 'Internal Server Error';
    let code: string | undefined;
    let message: string | string[] = 'Ichki server xatoligi yuz berdi';

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const resBody = exception.getResponse();

      if (typeof resBody === 'string') {
        message = resBody;
        errorName = exception.name;
      } else if (resBody && typeof resBody === 'object') {
        const obj = resBody as Record<string, any>;
        message = obj.message ?? exception.message;
        errorName = obj.error ?? exception.name;
        code = obj.code;
      } else {
        message = exception.message;
        errorName = exception.name;
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      code = exception.code;
      const mapped = this.mapPrismaKnownError(exception);
      statusCode = mapped.statusCode;
      errorName = mapped.error;
      message = mapped.message;
    } else if (exception instanceof Prisma.PrismaClientValidationError) {
      statusCode = HttpStatus.BAD_REQUEST;
      errorName = 'Bad Request';
      code = 'PRISMA_VALIDATION_ERROR';
      message = "Ma'lumotlar bazasi so'rovi formati noto'g'ri";
    } else if (exception instanceof Prisma.PrismaClientInitializationError) {
      statusCode = HttpStatus.SERVICE_UNAVAILABLE;
      errorName = 'Service Unavailable';
      code = 'PRISMA_INIT_ERROR';
      message = "Ma'lumotlar bazasiga ulanishda xatolik yuz berdi";
    } else if (exception instanceof Error) {
      if (process.env.NODE_ENV !== 'production') {
        message = exception.message || message;
      }
    }

    const envelope: ErrorEnvelope = {
      statusCode,
      error: errorName,
      ...(code ? { code } : {}),
      message,
      timestamp,
      path,
    };

    const logMeta = {
      method,
      path,
      statusCode,
      ...(code ? { code } : {}),
      ip: request?.ip,
    };

    if (statusCode >= 500) {
      const stack = exception instanceof Error ? exception.stack : undefined;
      this.logger.error(
        typeof message === 'string' ? message : message.join('; '),
        stack,
        `HttpExceptionFilter ${JSON.stringify(logMeta)}`,
      );
    } else {
      this.logger.logStructured(
        'warn',
        typeof message === 'string' ? message : message.join('; '),
        logMeta,
        'HttpExceptionFilter',
      );
    }

    response.status(statusCode).json(envelope);
  }

  private mapPrismaKnownError(err: Prisma.PrismaClientKnownRequestError): {
    statusCode: number;
    error: string;
    message: string;
  } {
    switch (err.code) {
      case 'P2002': {
        const target = Array.isArray(err.meta?.target)
          ? err.meta.target.join(', ')
          : typeof err.meta?.target === 'string'
            ? err.meta.target
            : '';
        return {
          statusCode: HttpStatus.CONFLICT,
          error: 'Conflict',
          message: target
            ? `Ushbu qiymat allaqachon mavjud (${target})`
            : 'Ushbu yozuv allaqachon mavjud',
        };
      }
      case 'P2025':
        return {
          statusCode: HttpStatus.NOT_FOUND,
          error: 'Not Found',
          message: "So'ralgan yozuv topilmadi",
        };
      case 'P2003':
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          error: 'Bad Request',
          message: "Bog'langan yozuv topilmadi yoki o'chirib bo'lmaydi (foreign key)",
        };
      case 'P2014':
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          error: 'Bad Request',
          message: "Majburiy bog'lanish (relation) qoidasi buzildi",
        };
      case 'P2000':
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          error: 'Bad Request',
          message: "Kiritilgan qiymat ruxsat etilgan uzunlikdan oshib ketdi",
        };
      default:
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          error: 'Bad Request',
          message: `Ma'lumotlar bazasi xatoligi (${err.code})`,
        };
    }
  }
}
