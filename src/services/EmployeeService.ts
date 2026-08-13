import { EmployeeRepository } from "../repositories/EmployeeRepository";
import { DepartmentRepository } from "../repositories/DepartmentRepository";
import { EmployeeIdGenerator } from "./EmployeeIdGenerator";
import { outboxService } from "../events/outbox";
import { DomainEventFactory, DomainEventType } from "../events/domain.events";

export class EmployeeService {
  private employeeRepository: EmployeeRepository;
  private departmentRepository: DepartmentRepository;

  constructor(
    employeeRepository = new EmployeeRepository(),
    departmentRepository = new DepartmentRepository()
  ) {
    this.employeeRepository = employeeRepository;
    this.departmentRepository = departmentRepository;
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

  public async createEmployee(data: any, tenantId: string = "default_tenant") {
    let mainDept: any = null;
    let subDept: any = null;

    // 1. Resolve Department & Sub-Department
    if (data.departmentId) {
      const targetDeptId = Number(data.departmentId);
      const fetchedDept = await this.departmentRepository.findById(targetDeptId, tenantId);
      if (!fetchedDept) {
        throw new Error(`Department with ID ${targetDeptId} not found`);
      }
      if (fetchedDept.status === "Inactive") {
        throw new Error(`Department '${fetchedDept.name}' is inactive and cannot be assigned to new employees.`);
      }

      if (fetchedDept.parentDepartmentId) {
        // Provided ID was a sub-department
        subDept = fetchedDept;
        mainDept = await this.departmentRepository.findById(fetchedDept.parentDepartmentId, tenantId);
        if (!mainDept) {
          throw new Error(`Parent department for '${subDept.name}' not found`);
        }
      } else {
        mainDept = fetchedDept;
      }
    }

    if (data.subDepartmentId && !subDept) {
      const targetSubId = Number(data.subDepartmentId);
      const fetchedSub = await this.departmentRepository.findById(targetSubId, tenantId);
      if (!fetchedSub) {
        throw new Error(`Sub-department with ID ${targetSubId} not found`);
      }
      if (fetchedSub.status === "Inactive") {
        throw new Error(`Sub-department '${fetchedSub.name}' is inactive.`);
      }
      if (!fetchedSub.parentDepartmentId) {
        throw new Error(`Department '${fetchedSub.name}' is a main department, not a sub-department.`);
      }
      if (mainDept && fetchedSub.parentDepartmentId !== mainDept.id) {
        throw new Error(`Sub-department '${fetchedSub.name}' does not belong to main department '${mainDept.name}'.`);
      }
      subDept = fetchedSub;
      if (!mainDept) {
        mainDept = await this.departmentRepository.findById(fetchedSub.parentDepartmentId, tenantId);
      }
    }

    // Fallback if departmentId was not specified: search by dept string name or default to HR
    if (!mainDept) {
      const deptNameInput = (data.dept || "Human Resources").trim();
      const allMainDepts = await this.departmentRepository.findMainDepartments(tenantId);
      mainDept = allMainDepts.find(d => d.name.toLowerCase() === deptNameInput.toLowerCase() || d.shortName?.toLowerCase() === deptNameInput.toLowerCase());

      if (!mainDept) {
        // Auto-create fallback main department if none exists for the seed/test name
        const shortCode = deptNameInput.slice(0, 3).toUpperCase().replace(/[^A-Z0-9]/g, "") || "GEN";
        mainDept = await this.departmentRepository.create({
          tenantId,
          name: deptNameInput,
          shortName: shortCode,
          parentDepartmentId: null,
          status: "Active"
        });
      }
    }

    const joiningDate = data.joiningDate || new Date().toISOString().slice(0, 10);

    // 2. Generate atomic Employee ID (A + B + C)
    const generatedEmpId = await EmployeeIdGenerator.generate(mainDept, joiningDate, tenantId);

    const payload = {
      empId: generatedEmpId,
      tenantId,
      departmentId: mainDept.id,
      subDepartmentId: subDept ? subDept.id : null,
      dept: mainDept.name,
      name: data.name || `${data.firstName || "New"} ${data.lastName || "Employee"}`,
      firstName: data.firstName || "New",
      lastName: data.lastName || "Employee",
      gender: data.gender || "Male",
      dob: data.dob || "1995-01-01",
      email: data.email || `emp.${Date.now()}@organization.com`,
      phone: data.phone || "+91 99999 00000",
      designation: data.designation || "Software Engineer",
      location: data.location || "Ahmedabad",
      manager: data.manager || "Super Admin",
      empType: data.empType || "Full-Time",
      joiningDate,
      probationEnd: data.probationEnd || "2026-12-31",
      status: data.status || "Active",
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

    // Protect Employee ID immutability - do not allow updating empId
    const { empId, ...updateData } = data;

    return await this.employeeRepository.update(emp.id, updateData);
  }

  public async deleteEmployee(idOrEmpId: string | number) {
    const emp = await this.getEmployeeById(idOrEmpId);
    if (!emp) {
      throw new Error("Employee record not found");
    }
    return await this.employeeRepository.delete(emp.id);
  }
}
