import Joi from "joi";

export const CreateNotificationSchema = Joi.object({
  title: Joi.string().trim().required().messages({ "string.empty": "Notification title is required" }),
  message: Joi.string().trim().required().messages({ "string.empty": "Notification message is required" }),
  module: Joi.string().trim().optional(),
  priority: Joi.string().valid("Low", "Medium", "High", "Critical").default("Medium"),
  date: Joi.string().trim().optional()
}).unknown(false);
