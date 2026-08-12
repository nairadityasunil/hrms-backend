import { DomainEvent, DomainEventType } from "./domain.events";

export interface EventSchemaDefinition {
  eventName: string;
  version: string;
  requiredFields: string[];
}

export class SchemaRegistry {
  private static instance: SchemaRegistry;
  private registry: Map<string, EventSchemaDefinition> = new Map();

  private constructor() {
    this.registerDefaults();
  }

  public static getInstance(): SchemaRegistry {
    if (!SchemaRegistry.instance) {
      SchemaRegistry.instance = new SchemaRegistry();
    }
    return SchemaRegistry.instance;
  }

  private registerDefaults(): void {
    this.register({
      eventName: DomainEventType.EMPLOYEE_CREATED,
      version: "1.0",
      requiredFields: ["empId", "name", "email", "dept"]
    });

    this.register({
      eventName: DomainEventType.USER_LOGIN_SUCCESS,
      version: "1.0",
      requiredFields: ["empId", "email"]
    });

    this.register({
      eventName: DomainEventType.LEAVE_APPLIED,
      version: "1.0",
      requiredFields: ["empId", "type", "from", "to", "days"]
    });
  }

  public register(schema: EventSchemaDefinition): void {
    const key = `${schema.eventName}:${schema.version}`;
    this.registry.set(key, schema);
  }

  /**
   * Validates a domain event payload against registered schema definitions.
   */
  public validate(event: DomainEvent): { isValid: boolean; error?: string } {
    const key = `${event.eventName}:${event.version}`;
    const schema = this.registry.get(key);

    // If no explicit schema registered, default to valid
    if (!schema) {
      return { isValid: true };
    }

    if (!event.payload || typeof event.payload !== "object") {
      return { isValid: false, error: "Event payload must be a non-null object." };
    }

    for (const field of schema.requiredFields) {
      if (event.payload[field] === undefined || event.payload[field] === null) {
        return { isValid: false, error: `Missing required field '${field}' for schema [${key}]` };
      }
    }

    return { isValid: true };
  }
}

export const schemaRegistry = SchemaRegistry.getInstance();
