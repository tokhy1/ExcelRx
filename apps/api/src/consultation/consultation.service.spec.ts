import { ConsultationService } from "./consultation.service";

const mockDb = {
  select: jest.fn(),
  update: jest.fn(),
  insert: jest.fn(),
  transaction: jest.fn(),
};

jest.mock("@excelrx/database", () => ({
  get db() {
    return mockDb;
  },
  consultations: {
    id: "consultation.id",
    patientId: "consultation.patientId",
    doctorId: "consultation.doctorId",
    treatmentId: "consultation.treatmentId",
    status: "consultation.status",
    clinicalNotes: "consultation.clinicalNotes",
    rejectionReason: "consultation.rejectionReason",
    reviewedAt: "consultation.reviewedAt",
    updatedAt: "consultation.updatedAt",
  },
  doctors: {
    id: "doctor.id",
    userId: "doctor.userId",
  },
  prescriptions: {
    id: "prescription.id",
    consultationId: "prescription.consultationId",
    doctorId: "prescription.doctorId",
    status: "prescription.status",
    validUntil: "prescription.validUntil",
  },
  questionnaireResponses: {
    id: "response.id",
    consultationId: "response.consultationId",
    questionId: "response.questionId",
    answerValue: "response.answerValue",
    isFlagged: "response.isFlagged",
    createdAt: "response.createdAt",
  },
  eq: jest.fn((left: unknown, right: unknown) => ({ op: "eq", left, right })),
  desc: jest.fn((value: unknown) => ({ op: "desc", value })),
}));

function createSelectChain(result: unknown[]) {
  const chain = {
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockResolvedValue(result),
  };
  return chain;
}

function createUpdateChain() {
  return {
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockResolvedValue(undefined),
  };
}

function createInsertChain(result: unknown[]) {
  return {
    values: jest.fn().mockReturnThis(),
    onConflictDoNothing: jest.fn().mockReturnThis(),
    returning: jest.fn().mockResolvedValue(result),
  };
}

describe("ConsultationService.review", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("creates an issued prescription when a doctor approves a consultation", async () => {
    const tx = {
      update: jest.fn(() => createUpdateChain()),
      insert: jest.fn(() => createInsertChain([{ id: "prescription-1" }])),
    };

    mockDb.select
      .mockReturnValueOnce(createSelectChain([{ id: "doctor-1" }]))
      .mockReturnValueOnce(createSelectChain([{ id: "consultation-1", status: "reviewing" }]));
    mockDb.transaction.mockImplementation(async (callback) => callback(tx));

    const result = await new ConsultationService().review("consultation-1", "doctor-user-1", {
      action: "approve",
      notes: "Approved",
    });

    expect(result).toEqual({
      message: "Consultation approved",
      status: "approved",
      prescriptionId: "prescription-1",
    });
    expect(tx.insert).toHaveBeenCalled();
  });

  it("does not create a prescription when a consultation is rejected", async () => {
    const tx = {
      update: jest.fn(() => createUpdateChain()),
      insert: jest.fn(() => createInsertChain([])),
    };

    mockDb.select
      .mockReturnValueOnce(createSelectChain([{ id: "doctor-1" }]))
      .mockReturnValueOnce(createSelectChain([{ id: "consultation-1", status: "pending" }]));
    mockDb.transaction.mockImplementation(async (callback) => callback(tx));

    const result = await new ConsultationService().review("consultation-1", "doctor-user-1", {
      action: "reject",
      reason: "Not suitable",
    });

    expect(result).toEqual({
      message: "Consultation rejected",
      status: "rejected",
    });
    expect(tx.insert).not.toHaveBeenCalled();
  });
});
