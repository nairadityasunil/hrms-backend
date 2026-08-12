import { Router } from "express";
import { IRoute } from "../interfaces/route.interface";
import { AuthController } from "../controllers/AuthController";
import { AuthMiddleware } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validation.middleware";
import { rateLimiter } from "../middlewares/rateLimit.middleware";
import { LoginSchema, RefreshTokenSchema, ChangePasswordSchema } from "../validators/auth.validator";


export class AuthRoutes implements IRoute {
  public path = "/api/auth";
  public router = Router();
  private authController: AuthController;

  constructor(authController = new AuthController()) {
    this.authController = authController;
    this.initializeRoutes();
  }

  private initializeRoutes() {
    // Public authentication routes (Rate-limited against brute force)
    this.router.post(`${this.path}/login`, rateLimiter({ max: 10, windowMs: 15 * 60 * 1000 }), validateBody(LoginSchema), this.authController.login);
    this.router.post(`${this.path}/refresh`, rateLimiter({ max: 30 }), validateBody(RefreshTokenSchema), this.authController.refresh);
    this.router.post(`${this.path}/forgot-password`, rateLimiter({ max: 5 }), this.authController.forgotPassword);
    this.router.post(`${this.path}/reset-password`, rateLimiter({ max: 5 }), this.authController.resetPassword);
    this.router.post(`${this.path}/invitations/accept`, rateLimiter({ max: 5 }), this.authController.acceptInvitation);

    // Protected session, MFA & user routes
    this.router.get(`${this.path}/me`, AuthMiddleware.authenticate, this.authController.me);
    this.router.post(`${this.path}/logout`, AuthMiddleware.authenticate, this.authController.logout);
    this.router.post(`${this.path}/logout-all`, AuthMiddleware.authenticate, this.authController.logoutAll);
    this.router.post(`${this.path}/change-password`, AuthMiddleware.authenticate, validateBody(ChangePasswordSchema), this.authController.changePassword);
    this.router.get(`${this.path}/sessions`, AuthMiddleware.authenticate, this.authController.getSessions);
    
    // Invitation & MFA protected endpoints
    this.router.post(`${this.path}/invitations/create`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("employee.create"), this.authController.createInvitation);
    this.router.post(`${this.path}/mfa/setup`, AuthMiddleware.authenticate, this.authController.setupMfa);
    this.router.post(`${this.path}/mfa/verify`, AuthMiddleware.authenticate, this.authController.verifyMfa);
  }
}


