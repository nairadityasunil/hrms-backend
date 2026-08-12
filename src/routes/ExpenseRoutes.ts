import { Router } from "express";
import { IRoute } from "../interfaces/route.interface";
import { ExpenseController } from "../controllers/ExpenseController";
import { AuthMiddleware } from "../middlewares/auth.middleware";
import { validateBody, validateParams } from "../middlewares/validation.middleware";
import { SubmitExpenseSchema, UpdateExpenseStatusSchema } from "../validators/expense.validator";
import { StringIdParamSchema } from "../validators/common.validator";


export class ExpenseRoutes implements IRoute {
  public path = "/api/expenses";
  public router = Router();
  private expenseController: ExpenseController;

  constructor(expenseController = new ExpenseController()) {
    this.expenseController = expenseController;
    this.initializeRoutes();
  }

  private initializeRoutes() {
    this.router.get(`${this.path}`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("expense.read"), this.expenseController.getExpenses);
    this.router.post(`${this.path}`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("expense.create"), validateBody(SubmitExpenseSchema), this.expenseController.submitExpense);
    this.router.post(`${this.path}/apply`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("expense.create"), validateBody(SubmitExpenseSchema), this.expenseController.submitExpense);
    this.router.put(`${this.path}/:id/status`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("expense.approve"), validateParams(StringIdParamSchema), validateBody(UpdateExpenseStatusSchema), this.expenseController.updateExpenseStatus);
  }
}


