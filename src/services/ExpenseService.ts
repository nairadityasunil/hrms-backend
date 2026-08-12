import { ExpenseRepository } from "../repositories/ExpenseRepository";
import { AuthContext } from "../security/AuthContext";
import { AuthorizationService } from "../security/AuthorizationService";
import { NotFoundException } from "../errors/exceptions";
import { ErrorCatalog } from "../errors/error.catalog";

export class ExpenseService {
  private expenseRepository: ExpenseRepository;

  constructor(expenseRepository = new ExpenseRepository()) {
    this.expenseRepository = expenseRepository;
  }

  public async getExpenses(auth: AuthContext, filters?: { empId?: number; limit?: number; offset?: number }) {
    const empId = AuthorizationService.canUseOrgScope(auth, "expense") ? filters?.empId : auth.employeeId;
    return await this.expenseRepository.findAll({ tenantId: auth.tenantId, empId, limit: filters?.limit, offset: filters?.offset });
  }

  public async submitExpense(auth: AuthContext, data: any) {
    const payload = {
      id: `EXP-${Math.floor(100 + Math.random() * 900)}`,
      tenantId: auth.tenantId,
      empId: auth.employeeId,
      category: data.category || "General Expense",
      amount: Number(data.amount),
      date: data.date || new Date().toISOString().slice(0, 10),
      description: data.description || "",
      status: "Pending"
    };

    return await this.expenseRepository.create(payload);
  }

  public async updateExpenseStatus(auth: AuthContext, id: string, status: string) {
    const expense = await this.expenseRepository.findById(id, auth.tenantId);
    if (!expense) throw new NotFoundException(ErrorCatalog.EXPENSE_NOT_FOUND, "Expense claim not found");
    AuthorizationService.authorize({
      actor: auth,
      action: "expense.approve",
      resourceType: "expense",
      resource: expense,
      allowedScopes: ["org"],
      ownerEmployeeId: expense.empId,
      tenantId: auth.tenantId,
      preventSelfApproval: true
    });
    const updated = await this.expenseRepository.updateStatus(id, status, auth.tenantId);
    if (!updated) throw new NotFoundException(ErrorCatalog.EXPENSE_NOT_FOUND, "Expense claim not found");
    return updated;
  }
}
