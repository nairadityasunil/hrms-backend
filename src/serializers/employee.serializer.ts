export class EmployeeSerializer {
  /**
   * Serializes employee entities, stripping security fields (passwordHash, refreshToken, tokenVersion).
   */
  public static serialize(employee: any): any {
    if (!employee) return null;

    const {
      passwordHash,
      tokenVersion,
      failedLoginAttempts,
      lockedUntil,
      refreshTokenHash,
      ...cleanEmployee
    } = employee;

    return cleanEmployee;
  }

  /**
   * Serializes an array of employee entities.
   */
  public static serializeMany(employees: any[]): any[] {
    if (!Array.isArray(employees)) return [];
    return employees.map(emp => this.serialize(emp));
  }
}
