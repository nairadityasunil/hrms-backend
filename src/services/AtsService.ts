import { AtsRepository } from "../repositories/AtsRepository";
import { AuthContext } from "../security/AuthContext";
import { NotFoundException } from "../errors/exceptions";
import { ErrorCatalog } from "../errors/error.catalog";

export class AtsService {
  private atsRepository: AtsRepository;

  constructor(atsRepository = new AtsRepository()) {
    this.atsRepository = atsRepository;
  }

  // Candidates
  public async getCandidates(auth: AuthContext, filters?: { limit?: number; offset?: number }) {
    return await this.atsRepository.findAllCandidates({ tenantId: auth.tenantId, limit: filters?.limit, offset: filters?.offset });
  }

  public async getCandidateById(auth: AuthContext, id: string) {
    return await this.atsRepository.findCandidateById(id, auth.tenantId);
  }

  public async createCandidate(auth: AuthContext, data: any) {
    const payload = {
      id: `CAND-${Math.floor(100 + Math.random() * 900)}`,
      tenantId: auth.tenantId,
      name: data.name,
      email: data.email,
      phone: data.phone || "",
      position: data.position || "Software Engineer",
      experience: data.experience || "3 Years",
      status: data.status || "Sourced",
      pipelineStage: data.pipelineStage || "HR Screening",
      location: data.location || "Ahmedabad",
      currentCompany: data.currentCompany || "",
      noticePeriod: data.noticePeriod || "30 Days",
      currentCtc: data.currentCtc || "8 LPA",
      expectedCtc: data.expectedCtc || "12 LPA",
      source: data.source || "Direct Portal",
      rating: data.rating || 3,
      skills: data.skills || [],
      jobReqId: data.jobReqId || "",
      resumeSummary: data.resumeSummary || {},
      rounds: data.rounds || {},
      offerDetails: data.offerDetails || {}
    };

    return await this.atsRepository.createCandidate(payload);
  }

  public async updateCandidate(auth: AuthContext, id: string, data: any) {
    const candidate = await this.atsRepository.findCandidateById(id, auth.tenantId);
    if (!candidate) {
      throw new NotFoundException(ErrorCatalog.ATS_CANDIDATE_NOT_FOUND, "Candidate record not found");
    }
    const updated = await this.atsRepository.updateCandidate(id, data, auth.tenantId);
    if (!updated) throw new NotFoundException(ErrorCatalog.ATS_CANDIDATE_NOT_FOUND, "Candidate record not found");
    return updated;
  }

  // Job Requisitions
  public async getJobRequisitions(auth: AuthContext, filters?: { limit?: number; offset?: number }) {
    return await this.atsRepository.findAllJobReqs({ tenantId: auth.tenantId, limit: filters?.limit, offset: filters?.offset });
  }

  public async createJobRequisition(auth: AuthContext, data: any) {
    const payload = {
      id: `REQ-${Math.floor(100 + Math.random() * 900)}`,
      tenantId: auth.tenantId,
      title: data.title,
      department: data.department || "Engineering",
      location: data.location || "Ahmedabad",
      hiringManager: data.hiringManager || "Yash Raval",
      recruiter: data.recruiter || "HR Talent Acquisition",
      openingsCount: Number(data.openingsCount) || 1,
      filledCount: 0,
      budgetRange: data.budgetRange || "10 - 15 LPA",
      status: "Active",
      createdDate: new Date().toISOString().slice(0, 10),
      experienceRequired: data.experienceRequired || "3-5 Years",
      description: data.description || "",
      requiredSkills: data.requiredSkills || []
    };

    return await this.atsRepository.createJobReq(payload);
  }
}
