import Joi from "joi";

export const CreateEmployeeSchema = Joi.object({
  empId: Joi.string().trim().required().messages({ "string.empty": "Employee ID is required" }),
  name: Joi.string().trim().required().messages({ "string.empty": "Name is required" }),
  firstName: Joi.string().trim().required().messages({ "string.empty": "First Name is required" }),
  lastName: Joi.string().trim().required().messages({ "string.empty": "Last Name is required" }),
  email: Joi.string().email().required().messages({ "string.email": "Invalid email format" }),
  dept: Joi.string().trim().required().messages({ "string.empty": "Department is required" }),
  designation: Joi.string().trim().required().messages({ "string.empty": "Designation is required" }),
  phone: Joi.string().trim().optional(),
  gender: Joi.string().trim().optional(),
  dob: Joi.string().trim().optional(),
  location: Joi.string().trim().optional(),
  manager: Joi.string().trim().optional(),
  empType: Joi.string().trim().default("Full-Time"),
  joiningDate: Joi.string().trim().optional(),
  probationEnd: Joi.string().trim().optional(),
  status: Joi.string().valid("Active", "Probation", "Confirmed", "On Notice", "Draft", "Archived").default("Active"),
  salary: Joi.number().min(0).default(0),
  shift: Joi.string().trim().default("9 AM"),
  assignedHR: Joi.string().trim().optional(),
  skills: Joi.array().items(Joi.any()).default([]),
  education: Joi.array().items(Joi.any()).default([]),
  experience: Joi.array().items(Joi.any()).default([]),
  documents: Joi.array().items(Joi.any()).default([]),
  bank: Joi.object({
    bankName: Joi.string().allow("").optional(),
    account: Joi.string().allow("").optional(),
    ifsc: Joi.string().allow("").optional(),
    salaryMode: Joi.string().allow("").optional()
  }).optional(),
  leaveBalance: Joi.object({
    CL: Joi.number().default(7),
    PL: Joi.number().default(12),
    SL: Joi.number().default(5),
    EL: Joi.number().default(8),
    UPL: Joi.number().default(0)
  }).optional()
}).unknown(false);

export const UpdateEmployeeSchema = CreateEmployeeSchema.fork(
  ["empId", "name", "firstName", "lastName", "email", "dept", "designation"],
  (schema) => schema.optional()
).unknown(false);

export const EmployeeQuerySchema = Joi.object({
  dept: Joi.string().trim().optional(),
  status: Joi.string().trim().optional(),
  location: Joi.string().trim().optional(),
  search: Joi.string().trim().optional(),
  shift: Joi.string().trim().optional()
}).unknown(false);
