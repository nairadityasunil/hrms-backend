import { IJwtPayload } from "../utils/TokenService";

export interface AuthContext {
  userId: number;
  employeeId: number;
  employeeCode: string;
  email: string;
  tenantId: string;
  roles: string[];
  permissions: string[];
  sessionId: string;
}

export function buildAuthContext(user: IJwtPayload): AuthContext {
  const employeeId = Number.parseInt(user.sub, 10);
  return {
    userId: employeeId,
    employeeId,
    employeeCode: user.empId,
    email: user.email,
    tenantId: user.tenantId,
    roles: user.roles || [],
    permissions: user.permissions || [],
    sessionId: user.sessionId
  };
}
