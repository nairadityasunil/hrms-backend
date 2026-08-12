import { Request, Response, NextFunction } from "express";

/**
 * Higher-order wrapper for Express async controllers to catch unhandled promise rejections
 * and automatically forward errors to the global error middleware.
 */
export const catchAsync = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
};
