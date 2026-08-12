import { Router } from "express";
import { IRoute } from "../interfaces/route.interface";
import { AttendanceController } from "../controllers/AttendanceController";
import { AuthMiddleware } from "../middlewares/auth.middleware";
import { validateBody, validateQuery } from "../middlewares/validation.middleware";
import { CheckInSchema, CheckOutSchema, AttendanceQuerySchema } from "../validators/attendance.validator";


export class AttendanceRoutes implements IRoute {
  public path = "/api/attendance";
  public router = Router();
  private attendanceController: AttendanceController;

  constructor(attendanceController = new AttendanceController()) {
    this.attendanceController = attendanceController;
    this.initializeRoutes();
  }

  private initializeRoutes() {
    this.router.get(`${this.path}`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("attendance.read"), validateQuery(AttendanceQuerySchema), this.attendanceController.getAttendance);
    this.router.post(`${this.path}/check-in`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("attendance.update"), validateBody(CheckInSchema), this.attendanceController.checkIn);
    this.router.post(`${this.path}/check-out`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("attendance.update"), validateBody(CheckOutSchema), this.attendanceController.checkOut);
  }
}


