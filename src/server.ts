import dotenv from "dotenv";
dotenv.config();

import { App } from "./app";
import { HealthRoutes } from "./routes/HealthRoutes";
import { AuthRoutes } from "./routes/AuthRoutes";
import { EmployeeRoutes } from "./routes/EmployeeRoutes";
import { AttendanceRoutes } from "./routes/AttendanceRoutes";
import { LeaveRoutes } from "./routes/LeaveRoutes";
import { InventoryRoutes } from "./routes/InventoryRoutes";
import { AtsRoutes } from "./routes/AtsRoutes";
import { ChatRoutes } from "./routes/ChatRoutes";
import { ExpenseRoutes } from "./routes/ExpenseRoutes";
import { NotificationRoutes } from "./routes/NotificationRoutes";
import { AiRoutes } from "./routes/AiRoutes";
import { SuperAdminRoutes } from "./routes/SuperAdminRoutes";
import { DepartmentRoutes } from "./routes/DepartmentRoutes";
import { RbacService } from "./services/RbacService";

// Instantiate all route objects to pass into App constructor
const routes = [
  new HealthRoutes(),
  new AuthRoutes(),
  new EmployeeRoutes(),
  new DepartmentRoutes(),
  new AttendanceRoutes(),
  new LeaveRoutes(),
  new InventoryRoutes(),
  new AtsRoutes(),
  new ChatRoutes(),
  new ExpenseRoutes(),
  new NotificationRoutes(),
  new AiRoutes(),
  new SuperAdminRoutes()
];

const port = process.env.PORT || 5000;

// Seed default RBAC system & default accounts
RbacService.seedRbac();

// Create App instance passing routes as parameter in constructor
const app = new App(routes, port);

// Start server
app.listen();

