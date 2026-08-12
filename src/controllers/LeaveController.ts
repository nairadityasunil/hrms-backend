import { Response } from "express";
import { LeaveService } from "../services/LeaveService";
import { catchAsync } from "../utils/catchAsync";
import { ApiResponse } from "../utils/response";
import { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { AuthenticationException } from "../errors/exceptions";

export class LeaveController {
  private leaveService: LeaveService;

  constructor(leaveService = new LeaveService()) {
    this.leaveService = leaveService;
  }

  public getLeaveRequests = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const requests = await this.leaveService.getLeaveRequests(req.auth, {
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      offset: req.query.offset ? Number(req.query.offset) : undefined
    });
    return ApiResponse.success(res, requests, "Leave requests fetched", "LEAVE_REQUESTS_FETCHED");
  });

  public applyLeave = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const leave = await this.leaveService.applyLeave(req.auth, req.body);
    return ApiResponse.created(res, leave, "Leave application submitted successfully", "LEAVE_APPLIED");
  });

  public updateLeaveStatus = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const { status } = req.body;
    const updated = await this.leaveService.updateLeaveStatus(req.auth, req.params.id, status || "Approved");
    return ApiResponse.success(res, updated, `Leave request status updated to ${updated.status}`, "LEAVE_STATUS_UPDATED");
  });
}
