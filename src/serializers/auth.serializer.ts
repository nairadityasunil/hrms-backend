import { EmployeeSerializer } from "./employee.serializer";

export class AuthSerializer {
  /**
   * Serializes login authentication payload.
   */
  public static serializeLoginResult(result: any): any {
    if (!result) return null;

    return {
      employee: EmployeeSerializer.serialize(result.employee),
      tokens: {
        accessToken: result.tokens?.accessToken,
        sessionId: result.tokens?.sessionId
      }
    };
  }
}
