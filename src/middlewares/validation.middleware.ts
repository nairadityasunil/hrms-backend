import { Request, Response, NextFunction } from "express";
import Joi from "joi";

export interface ValidationTargets {
  body?: Joi.ObjectSchema;
  query?: Joi.ObjectSchema;
  params?: Joi.ObjectSchema;
  headers?: Joi.ObjectSchema;
  cookies?: Joi.ObjectSchema;
}

/**
 * Unified Higher-order Joi validation middleware.
 * Validates request targets against Joi schemas with strict unknown property rejection.
 */
export function validate(targets: ValidationTargets) {
  return (req: Request, res: Response, next: NextFunction) => {
    const errorDetails: Array<{ field: string; code: string; message: string; value?: any }> = [];

    const options: Joi.ValidationOptions = {
      abortEarly: false,
      allowUnknown: false,
      stripUnknown: false
    };

    if (targets.body && req.body) {
      const { error, value } = targets.body.validate(req.body, options);
      if (error) {
        error.details.forEach(detail => {
          errorDetails.push({
            field: detail.path.join(".") || "body",
            code: detail.type,
            message: detail.message.replace(/['"]/g, ""),
            value: detail.context?.value
          });
        });
      } else {
        req.body = value;
      }
    }

    if (targets.query && req.query) {
      const { error, value } = targets.query.validate(req.query, options);
      if (error) {
        error.details.forEach(detail => {
          errorDetails.push({
            field: detail.path.join(".") || "query",
            code: detail.type,
            message: detail.message.replace(/['"]/g, ""),
            value: detail.context?.value
          });
        });
      } else {
        req.query = value;
      }
    }

    if (targets.params && req.params) {
      const { error, value } = targets.params.validate(req.params, options);
      if (error) {
        error.details.forEach(detail => {
          errorDetails.push({
            field: detail.path.join(".") || "params",
            code: detail.type,
            message: detail.message.replace(/['"]/g, ""),
            value: detail.context?.value
          });
        });
      } else {
        req.params = value;
      }
    }

    if (errorDetails.length > 0) {
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: "Input validation failed.",
        requestId: (req.headers["x-request-id"] as string) || "req_unknown",
        errors: errorDetails
      });
    }

    next();
  };
}

/**
 * Shorthand helper for Body validation.
 */
export function validateBody(schema: Joi.ObjectSchema) {
  return validate({ body: schema });
}

/**
 * Shorthand helper for Query parameters validation.
 */
export function validateQuery(schema: Joi.ObjectSchema) {
  return validate({ query: schema });
}

/**
 * Shorthand helper for Route parameters validation.
 */
export function validateParams(schema: Joi.ObjectSchema) {
  return validate({ params: schema });
}
