import { Response } from "express";
import { AttendanceService } from "../services/AttendanceService";
import { catchAsync } from "../utils/catchAsync";
import { ApiResponse } from "../utils/response";
import { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { AuthenticationException } from "../errors/exceptions";

export class AttendanceController {
  private attendanceService: AttendanceService;

  constructor(attendanceService = new AttendanceService()) {
    this.attendanceService = attendanceService;
  }

  public getAttendance = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const { empId, date, limit, offset } = req.query;
    const records = await this.attendanceService.getAttendance(req.auth, {
      empId: empId ? Number(empId) : undefined,
      date: date as string,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined
    });
    return ApiResponse.success(res, records, "Attendance history fetched", "ATTENDANCE_FETCHED");
  });

  public checkIn = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const { shift } = req.body;
    const record = await this.attendanceService.checkIn(req.auth, shift);
    return ApiResponse.success(res, record, "Punch In registered successfully", "PUNCH_IN_SUCCESS");
  });

  public checkOut = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const record = await this.attendanceService.checkOut(req.auth);
    return ApiResponse.success(res, record, "Punch Out registered successfully", "PUNCH_OUT_SUCCESS");
  });
}
