import Joi from "joi";

export const CreateAssetSchema = Joi.object({
  id: Joi.string().trim().required().messages({ "string.empty": "Asset ID is required" }),
  type: Joi.string().trim().required().messages({ "string.empty": "Asset type is required" }),
  modelName: Joi.string().trim().required().messages({ "string.empty": "Model name is required" }),
  serialNumber: Joi.string().trim().required().messages({ "string.empty": "Serial number is required" }),
  assignedTo: Joi.number().integer().allow(null).optional(),
  assignedBy: Joi.string().trim().optional(),
  assignedDate: Joi.string().trim().optional(),
  condition: Joi.string().trim().default("Good Condition"),
  specs: Joi.string().trim().optional(),
  accessories: Joi.string().trim().optional(),
  location: Joi.string().trim().optional(),
  assignmentType: Joi.string().trim().optional(),
  hardwareNotes: Joi.string().trim().optional()
}).unknown(false);

export const AssignAssetSchema = Joi.object({
  empId: Joi.number().integer().allow(null).optional(),
  assignedBy: Joi.string().trim().optional()
}).unknown(false);

export const CreateTicketSchema = Joi.object({
  assetId: Joi.string().trim().required().messages({ "string.empty": "Asset ID is required" }),
  issue: Joi.string().trim().required().messages({ "string.empty": "Issue description is required" }),
  priority: Joi.string().valid("Low", "Medium", "High", "Critical").default("Medium"),
  raisedDate: Joi.string().trim().default(new Date().toISOString().slice(0, 10))
}).unknown(false);
