import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { Request, Response } from "express";

interface Rfc7807Body {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  errors?: { field: string; message: string }[];
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let title = "Internal Server Error";
    let detail = "An unexpected error occurred.";
    let errors: { field: string; message: string }[] | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();

      if (typeof res === "string") {
        detail = res;
      } else if (typeof res === "object" && res !== null) {
        const obj = res as Record<string, unknown>;
        detail = (obj.message as string) || detail;

        if (Array.isArray(obj.message)) {
          errors = (obj.message as string[]).map((m) => ({
            field: "body",
            message: m,
          }));
        }
        if (Array.isArray(obj.errors)) {
          errors = obj.errors as { field: string; message: string }[];
        }
      }

      title = exception.name.replace("Exception", "").trim() || title;
    } else if (exception instanceof Error) {
      detail = process.env.NODE_ENV === "production"
        ? "An unexpected error occurred."
        : exception.message;
    }

    const body: Rfc7807Body = {
      type: `https://api.excelrx.com/errors/${title.toLowerCase().replace(/\s+/g, "-")}`,
      title,
      status,
      detail,
      instance: request.url,
    };

    if (errors) {
      body.errors = errors;
    }

    response.status(status).json(body);
  }
}
