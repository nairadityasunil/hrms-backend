import Joi from "joi";

export const ScanDocumentSchema = Joi.object({
  category: Joi.string().trim().required().messages({ "string.empty": "Document category is required" }),
  mimeType: Joi.string().valid("image/jpeg", "image/png", "application/pdf").required(),
  documentImageBase64: Joi.string().base64().min(10).max(7_000_000).required().messages({ "string.empty": "Valid Base64 document payload is required" }),
  empName: Joi.string().trim().optional()
}).unknown(false);
