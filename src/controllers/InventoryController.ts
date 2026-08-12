import { Response } from "express";
import { InventoryService } from "../services/InventoryService";
import { catchAsync } from "../utils/catchAsync";
import { ApiResponse } from "../utils/response";
import { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { AuthenticationException } from "../errors/exceptions";

export class InventoryController {
  private inventoryService: InventoryService;

  constructor(inventoryService = new InventoryService()) {
    this.inventoryService = inventoryService;
  }

  // Assets
  public getAssets = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const assets = await this.inventoryService.getAssets(req.auth, {
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      offset: req.query.offset ? Number(req.query.offset) : undefined
    });
    return ApiResponse.success(res, assets, "Inventory assets fetched", "ASSETS_FETCHED");
  });

  public createAsset = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const asset = await this.inventoryService.createAsset(req.auth, req.body);
    return ApiResponse.created(res, asset, "New inventory asset registered", "ASSET_CREATED");
  });

  public assignAsset = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const { empId } = req.body;
    const updated = await this.inventoryService.assignAsset(req.auth, req.params.id, empId ? Number(empId) : null);
    return ApiResponse.success(res, updated, "Asset assignment updated", "ASSET_ASSIGNED");
  });

  // Tickets
  public getTickets = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const tickets = await this.inventoryService.getTickets(req.auth, {
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      offset: req.query.offset ? Number(req.query.offset) : undefined
    });
    return ApiResponse.success(res, tickets, "Hardware tickets fetched", "TICKETS_FETCHED");
  });

  public createTicket = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const ticket = await this.inventoryService.createTicket(req.auth, req.body);
    return ApiResponse.created(res, ticket, "Hardware ticket created successfully", "TICKET_CREATED");
  });
}
