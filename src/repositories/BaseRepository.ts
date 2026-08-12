import { DatabaseService } from "../db/index";

export abstract class BaseRepository {
  protected get db() {
    return DatabaseService.getInstance().getDb();
  }
}
