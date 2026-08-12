import Joi from "joi";

export const LoginSchema = Joi.object({
  empId: Joi.string().trim().optional(),
  email: Joi.string().trim().optional(),
  identifier: Joi.string().trim().optional(),
  password: Joi.string().required().max(128).messages({
    "string.empty": "Password is required"
  }),
  mfaCode: Joi.string().trim().optional(),
  deviceName: Joi.string().trim().optional()
}).or("empId", "email", "identifier").unknown(false);

export const RefreshTokenSchema = Joi.object({
  refreshToken: Joi.string().optional().messages({
    "string.empty": "Refresh token is required"
  }),
  sessionId: Joi.string().optional().messages({
    "string.empty": "Session ID is required"
  })
}).unknown(false);

export const ChangePasswordSchema = Joi.object({
  oldPassword: Joi.string().required().messages({
    "string.empty": "Current password is required"
  }),
  newPassword: Joi.string()
    .min(8)
    .pattern(new RegExp("(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*()_+\\-=\\[\\]{};':\"\\\\|,.<>\\/?])"))
    .required()
    .messages({
      "string.min": "New password must be at least 8 characters",
      "string.pattern.base": "Password must contain uppercase, lowercase, number, and special character"
    })
}).unknown(false);
