import { logger } from "../utils/logger";

export type TaskHandler = () => Promise<void>;

export class TaskQueue {
  private static instance: TaskQueue;
  private queue: TaskHandler[] = [];
  private concurrency = 3;
  private activeWorkers = 0;

  private constructor() {}

  public static getInstance(): TaskQueue {
    if (!TaskQueue.instance) {
      TaskQueue.instance = new TaskQueue();
    }
    return TaskQueue.instance;
  }

  /**
   * Enqueues an async task to be executed off the main HTTP request thread.
   */
  public enqueue(task: TaskHandler, name = "anonymous_task"): void {
    this.queue.push(async () => {
      try {
        await task();
      } catch (error: any) {
        logger.error(`TaskQueue execution error in task [${name}]: ${error.message}`, { stack: error.stack });
      }
    });

    setImmediate(() => this.processNext());
  }

  private async processNext(): Promise<void> {
    if (this.queue.length === 0 || this.activeWorkers >= this.concurrency) {
      return;
    }

    const task = this.queue.shift();
    if (!task) return;

    this.activeWorkers++;
    try {
      await task();
    } finally {
      this.activeWorkers--;
      this.processNext();
    }
  }
}

export const taskQueue = TaskQueue.getInstance();
