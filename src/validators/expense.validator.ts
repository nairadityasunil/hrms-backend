import Joi from "joi";

export const SubmitExpenseSchema = Joi.object({
  category: Joi.string().trim().required().messages({ "string.empty": "Category is required" }),
  amount: Joi.number().positive().required().messages({ "number.positive": "Expense amount must be a positive number" }),
  date: Joi.string().trim().required().messages({ "string.empty": "Date is required" }),
  description: Joi.string().trim().optional()
}).unknown(false);

export const UpdateExpenseStatusSchema = Joi.object({
  status: Joi.string().valid("Pending", "Approved", "Rejected").required().messages({
    "any.only": "Status must be Approved, Rejected, or Pending"
  })
}).unknown(false);
