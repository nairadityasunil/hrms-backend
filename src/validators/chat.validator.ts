import Joi from "joi";

export const SendMessageSchema = Joi.object({
  channelId: Joi.string().trim().required().messages({ "string.empty": "Channel ID is required" }),
  text: Joi.string().trim().required().messages({ "string.empty": "Message text cannot be empty" }),
  fileUrl: Joi.string().trim().optional(),
  fileName: Joi.string().trim().optional(),
  fileType: Joi.string().trim().optional(),
  replyToId: Joi.string().trim().optional()
}).unknown(false);

export const CreateChannelSchema = Joi.object({
  id: Joi.string().trim().required().messages({ "string.empty": "Channel ID is required" }),
  name: Joi.string().trim().required().messages({ "string.empty": "Channel name is required" }),
  type: Joi.string().valid("direct", "group").default("group"),
  description: Joi.string().trim().optional(),
  memberIds: Joi.array().items(Joi.number().integer()).default([]),
  dept: Joi.string().trim().optional(),
  isPrivate: Joi.boolean().default(false)
}).unknown(false);
