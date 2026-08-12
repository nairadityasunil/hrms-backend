import { Response } from "express";
import { AtsService } from "../services/AtsService";
import { catchAsync } from "../utils/catchAsync";
import { ApiResponse } from "../utils/response";
import { NotFoundException, AuthenticationException } from "../errors/exceptions";
import { ErrorCatalog } from "../errors/error.catalog";
import { AuthenticatedRequest } from "../middlewares/auth.middleware";

export class AtsController {
  private atsService: AtsService;

  constructor(atsService = new AtsService()) {
    this.atsService = atsService;
  }

  // Candidates
  public getCandidates = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const { limit, offset } = req.query;
    const candidates = await this.atsService.getCandidates(req.auth, {
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined
    });
    return ApiResponse.success(res, candidates, "Candidate list fetched", "CANDIDATES_FETCHED");
  });

  public getCandidateById = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const candidate = await this.atsService.getCandidateById(req.auth, req.params.id);
    if (!candidate) {
      throw new NotFoundException(ErrorCatalog.ATS_CANDIDATE_NOT_FOUND);
    }
    return ApiResponse.success(res, candidate, "Candidate record retrieved", "CANDIDATE_FETCHED");
  });

  public createCandidate = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const candidate = await this.atsService.createCandidate(req.auth, req.body);
    return ApiResponse.created(res, candidate, "Candidate profile created", "CANDIDATE_CREATED");
  });

  public updateCandidate = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const updated = await this.atsService.updateCandidate(req.auth, req.params.id, req.body);
    return ApiResponse.success(res, updated, "Candidate profile updated", "CANDIDATE_UPDATED");
  });

  // Job Requisitions
  public getJobRequisitions = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const { limit, offset } = req.query;
    const reqs = await this.atsService.getJobRequisitions(req.auth, {
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined
    });
    return ApiResponse.success(res, reqs, "Job requisitions fetched", "JOB_REQS_FETCHED");
  });

  public createJobRequisition = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const jobReq = await this.atsService.createJobRequisition(req.auth, req.body);
    return ApiResponse.created(res, jobReq, "Job requisition created successfully", "JOB_REQ_CREATED");
  });
}
