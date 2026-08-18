import { QuestionnaireService } from "./questionnaire.service";

const mockDb = {
  select: jest.fn(),
  insert: jest.fn(),
  update: jest.fn(),
  transaction: jest.fn(),
};

jest.mock("@excelrx/database", () => ({
  get db() {
    return mockDb;
  },
  consultations: {
    id: "consultation.id",
    patientId: "consultation.patientId",
    status: "consultation.status",
    updatedAt: "consultation.updatedAt",
  },
  questionnaireQuestions: {
    id: "question.id",
    flagRules: "question.flagRules",
  },
  questionnaireResponses: {
    id: "response.id",
    consultationId: "response.consultationId",
    questionId: "response.questionId",
    answerValue: "response.answerValue",
    isFlagged: "response.isFlagged",
  },
  questionnaireAnswerAudit: {
    responseId: "audit.responseId",
    newValue: "audit.newValue",
    changedBy: "audit.changedBy",
    actionType: "audit.actionType",
  },
  questionnaireTemplates: {
    id: "template.id",
    treatmentId: "template.treatmentId",
    isActive: "template.isActive",
    title: "template.title",
    version: "template.version",
  },
  treatments: {
    id: "treatment.id",
    slug: "treatment.slug",
  },
  eq: jest.fn((left: unknown, right: unknown) => ({ op: "eq", left, right })),
  and: jest.fn((...conditions: unknown[]) => ({ op: "and", conditions })),
  asc: jest.fn((value: unknown) => ({ op: "asc", value })),
}));

function createSelectChain(result: unknown[]) {
  return {
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    limit: jest.fn().mockResolvedValue(result),
    orderBy: jest.fn().mockResolvedValue(result),
  };
}

function createInsertChain(result: unknown[] = []) {
  return {
    values: jest.fn().mockReturnThis(),
    returning: jest.fn().mockResolvedValue(result),
  };
}

function createUpdateChain() {
  return {
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockResolvedValue(undefined),
  };
}

describe("QuestionnaireService.submitAnswers", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("records questionnaire responses and consultation status in one transaction", async () => {
    mockDb.select
      .mockReturnValueOnce(createSelectChain([
        { id: "consultation-1", patientId: "user-1", status: "pending" },
      ]))
      .mockReturnValueOnce(createSelectChain([{ flagRules: [] }]));

    mockDb.insert.mockReturnValue(createInsertChain([{ id: "response-1" }]));
    mockDb.update.mockReturnValue(createUpdateChain());
    mockDb.transaction.mockImplementation(async (callback) => callback(mockDb));

    const result = await new QuestionnaireService().submitAnswers(
      "consultation-1",
      "user-1",
      [{ questionId: "question-1", value: "no" }],
    );

    expect(result).toEqual({
      message: "Answers submitted. Waiting for doctor review.",
      status: "reviewing",
      flaggedAnswers: undefined,
    });
    expect(mockDb.transaction).toHaveBeenCalledTimes(1);
  });
});
