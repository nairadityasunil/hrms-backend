import { AttendanceRepository } from "../repositories/AttendanceRepository";
import { AuthContext } from "../security/AuthContext";
import { AuthorizationService } from "../security/AuthorizationService";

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
    const empId = auth.employeeId;
    const today = new Date().toISOString().slice(0, 10);
    const timeNow = new Date().toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit" });

    const existing = await this.attendanceRepository.findTodayRecord(auth.tenantId, empId, today);
    if (!existing) {
      throw new Error("No check-in record found for today");
    }

    return await this.attendanceRepository.update(existing.id, {
      checkOut: timeNow,
      totalHours: "8h 15m"
    });
  }
}
