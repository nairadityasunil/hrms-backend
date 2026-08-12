import { EmployeeRepository } from "../repositories/EmployeeRepository";
import { outboxService } from "../events/outbox";
import { DomainEventFactory, DomainEventType } from "../events/domain.events";

export class EmployeeService {
  private employeeRepository: EmployeeRepository;

  constructor(employeeRepository = new EmployeeRepository()) {
    this.employeeRepository = employeeRepository;
  }

  public async getAllEmployees(filters?: { dept?: string; status?: string; location?: string; search?: string; shift?: string }) {
    return await this.employeeRepository.findAll(filters);
  }

  public async getEmployeeById(idOrEmpId: string | number) {
    const numericId = Number(idOrEmpId);
    if (!isNaN(numericId)) {
      const emp = await this.employeeRepository.findById(numericId);
      if (emp) return emp;
    }
    return await this.employeeRepository.findByEmpId(String(idOrEmpId));
  }

  public async createEmployee(data: any) {
    const payload = {
      empId: data.empId || `EMP-${Math.floor(100 + Math.random() * 900)}`,
      name: data.name || `${data.firstName || "New"} ${data.lastName || "Employee"}`,
      firstName: data.firstName || "New",
      lastName: data.lastName || "Employee",
      gender: data.gender || "Male",
      dob: data.dob || "1995-01-01",
      email: data.email || `emp.${Date.now()}@organization.com`,
      phone: data.phone || "+91 99999 00000",
      dept: data.dept || "Engineering",
      designation: data.designation || "Software Engineer",
      location: data.location || "Ahmedabad",
      manager: data.manager || "Yash Raval",
      empType: data.empType || "Full-Time",
      joiningDate: data.joiningDate || new Date().toISOString().slice(0, 10),
      probationEnd: data.probationEnd || "2026-12-31",
      status: data.status || "Draft",
      salary: data.salary || 500000,
      incrementDue: data.incrementDue || "2026-10-01",
      shift: data.shift || "9 AM",
      assignedHR: data.assignedHR || "HR Ops",
      skills: data.skills || [],
      education: data.education || [],
      experience: data.experience || [],
      documents: data.documents || [],
      bank: data.bank || { bankName: "HDFC Bank", account: "—", ifsc: "—", salaryMode: "Bank Transfer" },
      credentials: data.credentials || [],
      leaveBalance: data.leaveBalance || { CL: 7, PL: 12, SL: 5, EL: 8, UPL: 0 }
    };

    const created = await this.employeeRepository.create(payload);

    // Publish EMPLOYEE_CREATED domain event via Outbox Pattern
    const event = DomainEventFactory.create(
      DomainEventType.EMPLOYEE_CREATED,
      created.id.toString(),
      "Employee",
      {
        empId: created.empId,
        name: created.name,
        email: created.email,
        dept: created.dept
      }
    );
    await outboxService.enqueue(event);

    return created;
  }

  public async updateEmployee(idOrEmpId: string | number, data: any) {
    const emp = await this.getEmployeeById(idOrEmpId);
    if (!emp) {
      throw new Error("Employee record not found");
    }
    return await this.employeeRepository.update(emp.id, data);
  }

  public async deleteEmployee(idOrEmpId: string | number) {
    const emp = await this.getEmployeeById(idOrEmpId);
    if (!emp) {
      throw new Error("Employee record not found");
    }
    return await this.employeeRepository.delete(emp.id);
  }
}
