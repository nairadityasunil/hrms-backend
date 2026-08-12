import { LeaveRepository } from "../repositories/LeaveRepository";
import { AuthContext } from "../security/AuthContext";
import { AuthorizationService } from "../security/AuthorizationService";
import { NotFoundException } from "../errors/exceptions";
import { ErrorCatalog } from "../errors/error.catalog";

export class LeaveService {
  private leaveRepository: LeaveRepository;

  constructor(leaveRepository = new LeaveRepository()) {
    this.leaveRepository = leaveRepository;
  }

  public async getLeaveRequests(auth: AuthContext, filters?: { limit?: number; offset?: number }) {
    const empId = AuthorizationService.canUseOrgScope(auth, "leave") ? undefined : auth.employeeId;
    return await this.leaveRepository.findAll({ tenantId: auth.tenantId, empId, limit: filters?.limit, offset: filters?.offset });
  }

  public async applyLeave(auth: AuthContext, data: any) {
    const payload = {
      id: `LV-${Math.floor(100 + Math.random() * 900)}`,
      tenantId: auth.tenantId,
      empId: auth.employeeId,
      type: data.type || "Casual Leave",
      from: data.from,
      to: data.to,
      days: Number(data.days) || 1,
      reason: data.reason || "",
      status: "Pending",
      appliedDate: new Date().toISOString().slice(0, 10)
    };

    return await this.leaveRepository.create(payload);
  }

  public async updateLeaveStatus(auth: AuthContext, id: string, status: string) {
    const leave = await this.leaveRepository.findById(id, auth.tenantId);
    if (!leave) {
      throw new NotFoundException(ErrorCatalog.LEAVE_NOT_FOUND, "Leave request not found");
    }
    AuthorizationService.authorize({
      actor: auth,
      action: "leave.approve",
      resourceType: "leave",
      resource: leave,
      allowedScopes: ["org"],
      ownerEmployeeId: leave.empId,
      tenantId: auth.tenantId,
      preventSelfApproval: true
    });
    const updated = await this.leaveRepository.updateStatus(id, status, auth.tenantId);
    if (!updated) throw new NotFoundException(ErrorCatalog.LEAVE_NOT_FOUND, "Leave request not found");
    return updated;
  }
}
