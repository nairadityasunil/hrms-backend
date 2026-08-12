import { InventoryRepository } from "../repositories/InventoryRepository";
import { AuthContext } from "../security/AuthContext";
import { AuthorizationService } from "../security/AuthorizationService";
import { NotFoundException, BusinessException } from "../errors/exceptions";
import { ErrorCatalog } from "../errors/error.catalog";

export class InventoryService {
  private inventoryRepository: InventoryRepository;

  constructor(inventoryRepository = new InventoryRepository()) {
    this.inventoryRepository = inventoryRepository;
  }

  // Assets
  public async getAssets(auth: AuthContext, filters?: { limit?: number; offset?: number }) {
    const assignedTo = AuthorizationService.canUseOrgScope(auth, "inventory") ? undefined : auth.employeeId;
    return await this.inventoryRepository.findAllAssets({ tenantId: auth.tenantId, assignedTo, limit: filters?.limit, offset: filters?.offset });
  }

  public async createAsset(auth: AuthContext, data: any) {
    if (data.assignedTo && !(await this.inventoryRepository.employeeExistsInTenant(Number(data.assignedTo), auth.tenantId))) {
      throw new BusinessException("Assigned employee does not exist in the authenticated tenant.", "TENANT_SCOPE_VIOLATION", 403);
    }
    const payload = {
      id: `ASSET-${Math.floor(100 + Math.random() * 900)}`,
      tenantId: auth.tenantId,
      type: data.type || "CPU",
      modelName: data.modelName || "Generic Workstation",
      serialNumber: data.serialNumber || `SN-${Math.floor(100000 + Math.random() * 900000)}`,
      assignedTo: data.assignedTo ? Number(data.assignedTo) : null,
      assignedBy: data.assignedTo ? "Admin" : "—",
      assignedDate: data.assignedTo ? new Date().toISOString().slice(0, 10) : "",
      condition: data.condition || "Good Condition",
      specs: data.specs || "",
      accessories: data.accessories || "",
      location: data.location || "",
      assignmentType: data.assignmentType || "Permanent Allocation",
      hardwareNotes: data.hardwareNotes || ""
    };

    return await this.inventoryRepository.createAsset(payload);
  }

  public async assignAsset(auth: AuthContext, assetId: string, empId: number | null) {
    const asset = await this.inventoryRepository.findAssetById(assetId, auth.tenantId);
    if (!asset) {
      throw new NotFoundException(ErrorCatalog.INVENTORY_NOT_FOUND, "Asset not found");
    }
    if (empId && !(await this.inventoryRepository.employeeExistsInTenant(empId, auth.tenantId))) {
      throw new BusinessException("Target employee does not exist in the authenticated tenant.", "TENANT_SCOPE_VIOLATION", 403);
    }

    const assignedDate = empId ? new Date().toISOString().slice(0, 10) : "";
    const updated = await this.inventoryRepository.updateAssetAssignment(assetId, empId, auth.email, assignedDate, auth.tenantId);
    if (!updated) throw new NotFoundException(ErrorCatalog.INVENTORY_NOT_FOUND, "Asset not found");
    return updated;
  }

  // Tickets
  public async getTickets(auth: AuthContext, filters?: { limit?: number; offset?: number }) {
    const empId = AuthorizationService.canUseOrgScope(auth, "inventory") ? undefined : auth.employeeId;
    return await this.inventoryRepository.findAllTickets({ tenantId: auth.tenantId, empId, limit: filters?.limit, offset: filters?.offset });
  }

  public async createTicket(auth: AuthContext, data: any) {
    const payload = {
      id: `TICK-${Math.floor(100 + Math.random() * 900)}`,
      tenantId: auth.tenantId,
      assetId: data.assetId,
      empId: auth.employeeId,
      issue: data.issue,
      priority: data.priority || "Medium",
      status: "Pending",
      raisedDate: new Date().toISOString().slice(0, 10)
    };

    return await this.inventoryRepository.createTicket(payload);
  }
}
