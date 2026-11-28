import { STATUS_CODES } from 'node:http';
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import {
  ConflictError,
  DomainError,
  InvalidCredentialsError,
  NotFoundError,
} from '../domain/domain-error';

export interface ErrorResponse {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
  /** Solo en errores inesperados y con EXPOSE_ERROR_DETAILS=true (HU-02 #10, ADR-0005). */
  detail?: string;
}

/**
 * Formato único de errores (ADR-0005): traduce los errores de dominio a HTTP, respeta
 * las HttpException de Nest (validación y guards) y convierte cualquier otro error en 500.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);
  private readonly exposeDetails: boolean;

  constructor(config: ConfigService) {
    this.exposeDetails = config.get<string>('EXPOSE_ERROR_DETAILS') === 'true';
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const { statusCode, message } = toHttpError(exception);
    const body: ErrorResponse = {
      statusCode,
      error: STATUS_CODES[statusCode] ?? 'Error',
      message,
      // Sin la query: el login lleva la contraseña en la URL.
      path: request.path,
      timestamp: new Date().toISOString(),
    };
    if (statusCode >= 500) {
      const trace =
        exception instanceof Error
          ? (exception.stack ?? exception.message)
          : String(exception);
      this.logger.error(`${request.method} ${request.path}`, trace);
      if (this.exposeDetails) {
        body.detail = trace;
      }
    }
    http.getResponse<Response>().status(statusCode).json(body);
  }
}

function toHttpError(exception: unknown): {
  statusCode: number;
  message: string | string[];
} {
  if (exception instanceof DomainError) {
    return { statusCode: domainStatus(exception), message: exception.message };
  }
  if (exception instanceof HttpException) {
    const response = exception.getResponse();
    const message =
      typeof response === 'string'
        ? response
        : ((response as { message?: string | string[] }).message ??
          exception.message);
    return { statusCode: exception.getStatus(), message };
  }
  return {
    statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
    message: 'Error interno del servidor',
  };
}

function domainStatus(error: DomainError): number {
  if (error instanceof NotFoundError) {
    return HttpStatus.NOT_FOUND;
  }
  if (error instanceof ConflictError) {
    return HttpStatus.CONFLICT;
  }
  if (error instanceof InvalidCredentialsError) {
    return HttpStatus.UNAUTHORIZED;
  }
  return HttpStatus.BAD_REQUEST;
}
