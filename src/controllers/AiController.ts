import { Response } from "express";
import { AiService } from "../services/AiService";
import { catchAsync } from "../utils/catchAsync";
import { ApiResponse } from "../utils/response";
import { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { AuthenticationException } from "../errors/exceptions";
import { SessionService } from "../services/SessionService";

export class AiController {
  private aiService: AiService;

  constructor(aiService = new AiService()) {
    this.aiService = aiService;
  }

  public scanDocument = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const { category, documentImageBase64, empName, mimeType } = req.body;
    const result = await this.aiService.scanDocument(category, documentImageBase64, empName, mimeType);
    await SessionService.logAudit(req.auth.employeeId, "AI_DOCUMENT_SCAN", "Document", category, req.ip, {
      tenantId: req.auth.tenantId,
      mimeType,
      bytesApprox: documentImageBase64 ? Math.floor(documentImageBase64.length * 0.75) : 0
    });
    return ApiResponse.success(res, result, "Document scanned successfully via Gemini AI", "AI_DOCUMENT_SCANNED");
  });
}
