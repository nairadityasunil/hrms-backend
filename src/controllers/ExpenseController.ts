import { Response } from "express";
import { ExpenseService } from "../services/ExpenseService";
import { catchAsync } from "../utils/catchAsync";
import { ApiResponse } from "../utils/response";
import { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { AuthenticationException } from "../errors/exceptions";

export class ExpenseController {
  private expenseService: ExpenseService;

  constructor(expenseService = new ExpenseService()) {
    this.expenseService = expenseService;
  }

  public getExpenses = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const { empId, limit, offset } = req.query;
    const expenses = await this.expenseService.getExpenses(req.auth, {
      empId: empId ? Number(empId) : undefined,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined
    });
    return ApiResponse.success(res, expenses, "Expense claims fetched", "EXPENSES_FETCHED");
  });

  public submitExpense = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const expense = await this.expenseService.submitExpense(req.auth, req.body);
    return ApiResponse.created(res, expense, "Expense claim submitted successfully", "EXPENSE_SUBMITTED");
  });

  public updateExpenseStatus = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const { status } = req.body;
    const updated = await this.expenseService.updateExpenseStatus(req.auth, req.params.id, status || "Approved");
    return ApiResponse.success(res, updated, "Expense claim status updated", "EXPENSE_STATUS_UPDATED");
  });
}
