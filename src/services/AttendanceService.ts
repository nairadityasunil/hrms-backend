import { AttendanceRepository } from "../repositories/AttendanceRepository";
import { AuthContext } from "../security/AuthContext";
import { AuthorizationService } from "../security/AuthorizationService";
import { AuthorizationException } from "../errors/exceptions";
import { ErrorCatalog } from "../errors/error.catalog";

export class AttendanceService {
  private attendanceRepository: AttendanceRepository;

  constructor(attendanceRepository = new AttendanceRepository()) {
    this.attendanceRepository = attendanceRepository;
  }

  public async getAttendance(auth: AuthContext, filters?: { empId?: number; date?: string; limit?: number; offset?: number }) {
    const canReadOrg = AuthorizationService.canUseOrgScope(auth, "attendance");
    const requestedEmpId = canReadOrg ? filters?.empId : auth.employeeId;
    return await this.attendanceRepository.findAll({
      tenantId: auth.tenantId,
      empId: requestedEmpId,
      date: filters?.date,
      limit: filters?.limit,
      offset: filters?.offset
    });
  }

  public async checkIn(auth: AuthContext, shift: string = "9 AM") {
    if (auth.roles?.includes("SuperAdmin") || auth.roles?.includes("Super Admin") || auth.employeeCode === "2026ADM0000") {
      throw new AuthorizationException(ErrorCatalog.PERMISSION_DENIED, "Super Admin accounts are excluded from attendance tracking operations");
    }

    const empId = auth.employeeId;
    const today = new Date().toISOString().slice(0, 10);
    const timeNow = new Date().toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit" });

    const existing = await this.attendanceRepository.findTodayRecord(auth.tenantId, empId, today);
    if (existing) {
      return await this.attendanceRepository.update(existing.id, {
        checkIn: timeNow,
        status: "Present"
      });
    }

    const newRecord = {
      id: `ATT-${empId}-${today}`,
      tenantId: auth.tenantId,
      empId,
      date: today,
      checkIn: timeNow,
      checkOut: "—",
      status: "Present",
      breaks: [],
      totalHours: "—",
      totalBreakTime: "0m",
      shift
    };

    return await this.attendanceRepository.create(newRecord);
  }

  public async checkOut(auth: AuthContext) {
    if (auth.roles?.includes("SuperAdmin") || auth.roles?.includes("Super Admin") || auth.employeeCode === "2026ADM0000") {
      throw new AuthorizationException(ErrorCatalog.PERMISSION_DENIED, "Super Admin accounts are excluded from attendance tracking operations");
    }

    const empId = auth.employeeId;
    const today = new Date().toISOString().slice(0, 10);
    const timeNow = new Date().toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit" });

    const existing = await this.attendanceRepository.findTodayRecord(auth.tenantId, empId, today);
    if (!existing) {
      throw new Error("No check-in record found for today");
    }

    let totalHoursStr = "8h 00m";
    if (existing.checkIn && existing.checkIn !== "—") {
      const [inH, inM] = existing.checkIn.split(":").map(Number);
      const [outH, outM] = timeNow.split(":").map(Number);
      if (!isNaN(inH) && !isNaN(outH)) {
        let diffMinutes = (outH * 60 + outM) - (inH * 60 + inM);
        if (diffMinutes < 0) diffMinutes += 24 * 60;
        const h = Math.floor(diffMinutes / 60);
        const m = diffMinutes % 60;
        totalHoursStr = `${h}h ${m}m`;
      }
    }

    return await this.attendanceRepository.update(existing.id, {
      checkOut: timeNow,
      totalHours: totalHoursStr
    });
  }
}
