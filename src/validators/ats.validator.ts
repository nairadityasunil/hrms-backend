import Joi from "joi";

export const CreateCandidateSchema = Joi.object({
  name: Joi.string().trim().required().messages({ "string.empty": "Candidate name is required" }),
  email: Joi.string().email().required().messages({ "string.email": "Invalid candidate email format" }),
  position: Joi.string().trim().required().messages({ "string.empty": "Position is required" }),
  phone: Joi.string().trim().optional(),
  experience: Joi.string().trim().optional(),
  status: Joi.string().trim().default("Sourced"),
  pipelineStage: Joi.string().trim().default("HR Screening"),
  location: Joi.string().trim().optional(),
  currentCompany: Joi.string().trim().optional(),
  noticePeriod: Joi.string().trim().optional(),
  currentCtc: Joi.string().trim().optional(),
  expectedCtc: Joi.string().trim().optional(),
  source: Joi.string().trim().optional(),
  rating: Joi.number().integer().min(1).max(5).default(3),
  skills: Joi.array().items(Joi.string()).default([]),
  jobReqId: Joi.string().trim().optional()
}).unknown(false);

export const UpdateCandidateSchema = CreateCandidateSchema.fork(
  ["name", "email", "position"],
  (schema) => schema.optional()
).unknown(false);

export const CreateJobRequisitionSchema = Joi.object({
  id: Joi.string().trim().required().messages({ "string.empty": "Requisition ID is required" }),
  title: Joi.string().trim().required().messages({ "string.empty": "Job title is required" }),
  department: Joi.string().trim().required().messages({ "string.empty": "Department is required" }),
  location: Joi.string().trim().optional(),
  hiringManager: Joi.string().trim().optional(),
  recruiter: Joi.string().trim().optional(),
  openingsCount: Joi.number().integer().positive().default(1),
  budgetRange: Joi.string().trim().optional(),
  status: Joi.string().trim().default("Active"),
  experienceRequired: Joi.string().trim().optional(),
  description: Joi.string().trim().optional(),
  requiredSkills: Joi.array().items(Joi.string()).default([])
}).unknown(false);
