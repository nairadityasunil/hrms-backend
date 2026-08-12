import { Response } from "express";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export class ApiResponse {
  /**
   * Returns a standardized Success HTTP 200 Response.
   */
  public static success(
    res: Response,
    data: any = {},
    message = "Request processed successfully",
    code = "SUCCESS",
    status = 200,
    meta: Record<string, any> = {}
  ) {
    const requestId = (res.req?.headers?.["x-request-id"] as string) || (res.req as any)?.id || "req_unknown";
    return res.status(status).json({
      success: true,
      status,
      code,
      message,
      requestId,
      timestamp: new Date().toISOString(),
      data,
      meta
    });
  }

  /**
   * Returns a standardized Created HTTP 201 Response.
   */
  public static created(
    res: Response,
    data: any = {},
    message = "Resource created successfully",
    code = "RESOURCE_CREATED"
  ) {
    return this.success(res, data, message, code, 201);
  }

  /**
   * Returns a standardized Paginated Success HTTP 200 Response.
   */
  public static paginated(
    res: Response,
    data: any[],
    paginationMeta: { page: number; limit: number; total: number },
    message = "Data list fetched successfully",
    code = "LIST_FETCHED"
  ) {
    const totalPages = Math.ceil(paginationMeta.total / paginationMeta.limit) || 1;
    const meta: PaginationMeta = {
      page: paginationMeta.page,
      limit: paginationMeta.limit,
      total: paginationMeta.total,
      totalPages,
      hasNext: paginationMeta.page < totalPages,
      hasPrevious: paginationMeta.page > 1
    };

    return this.success(res, data, message, code, 200, meta);
  }

  /**
   * Returns a standardized Error Response.
   */
  public static error(
    res: Response,
    message = "An error occurred",
    code = "INTERNAL_SERVER_ERROR",
    status = 500,
    errors: any[] = [],
    meta: Record<string, any> = {}
  ) {
    const requestId = (res.req?.headers?.["x-request-id"] as string) || (res.req as any)?.id || "req_unknown";
    return res.status(status).json({
      success: false,
      status,
      code,
      message,
      requestId,
      timestamp: new Date().toISOString(),
      errors,
      meta
    });
  }
}
