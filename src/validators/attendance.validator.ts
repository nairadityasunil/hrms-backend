import Joi from "joi";

export const CheckInSchema = Joi.object({
  shift: Joi.string().trim().default("9 AM")
}).unknown(false);

export const CheckOutSchema = Joi.object({}).unknown(false);

export const AttendanceQuerySchema = Joi.object({
  empId: Joi.number().integer().positive().optional(),
  date: Joi.string().trim().optional(),
  limit: Joi.number().integer().min(1).max(100).optional(),
  offset: Joi.number().integer().min(0).optional()
}).unknown(false);
