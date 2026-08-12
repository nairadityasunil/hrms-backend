import Joi from "joi";

export const ApplyLeaveSchema = Joi.object({
  type: Joi.string().trim().required().messages({ "string.empty": "Leave type is required" }),
  from: Joi.string().trim().required().messages({ "string.empty": "From date is required" }),
  to: Joi.string().trim().required().messages({ "string.empty": "To date is required" }),
  days: Joi.number().positive().required().messages({ "number.positive": "Days must be greater than 0" }),
  reason: Joi.string().trim().optional()
}).unknown(false);

export const UpdateLeaveStatusSchema = Joi.object({
  status: Joi.string().valid("Pending", "Approved", "Rejected").required().messages({
    "any.only": "Status must be Approved, Rejected, or Pending"
  })
}).unknown(false);
