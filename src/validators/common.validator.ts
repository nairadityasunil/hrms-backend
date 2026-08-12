import Joi from "joi";

/**
 * Standard Numeric ID Parameter Schema (e.g. /api/employees/:id)
 */
export const NumericIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    "number.base": "ID parameter must be a valid number",
    "number.positive": "ID parameter must be a positive integer"
  })
}).unknown(false);

/**
 * Standard String ID Parameter Schema (e.g. /api/leave/requests/:id/status)
 */
export const StringIdParamSchema = Joi.object({
  id: Joi.string().trim().required().messages({
    "string.empty": "ID parameter cannot be empty"
  })
}).unknown(false);

/**
 * Standard Pagination Query Schema
 */
export const PaginationQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  search: Joi.string().trim().optional(),
  sortBy: Joi.string().trim().optional(),
  sortOrder: Joi.string().valid("asc", "desc").default("asc")
}).unknown(false);
