import { Router } from "express";
import { IRoute } from "../interfaces/route.interface";
import { InventoryController } from "../controllers/InventoryController";
import { AuthMiddleware } from "../middlewares/auth.middleware";
import { validateBody, validateParams } from "../middlewares/validation.middleware";
import { CreateAssetSchema, AssignAssetSchema, CreateTicketSchema } from "../validators/inventory.validator";
import { StringIdParamSchema } from "../validators/common.validator";


export class InventoryRoutes implements IRoute {
  public path = "/api/inventory";
  public router = Router();
  private inventoryController: InventoryController;

  constructor(inventoryController = new InventoryController()) {
    this.inventoryController = inventoryController;
    this.initializeRoutes();
  }

  private initializeRoutes() {
    this.router.get(`${this.path}/assets`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("inventory.read"), this.inventoryController.getAssets);
    this.router.post(`${this.path}/assets`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("inventory.manage"), validateBody(CreateAssetSchema), this.inventoryController.createAsset);
    this.router.put(`${this.path}/assets/:id/assign`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("inventory.manage"), validateParams(StringIdParamSchema), validateBody(AssignAssetSchema), this.inventoryController.assignAsset);
    this.router.get(`${this.path}/tickets`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("inventory.read"), this.inventoryController.getTickets);
    this.router.post(`${this.path}/tickets`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("inventory.read"), validateBody(CreateTicketSchema), this.inventoryController.createTicket);
  }
}


