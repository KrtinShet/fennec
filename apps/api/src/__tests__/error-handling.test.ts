import { describe, it, expect } from "vitest";
import {
  AppError,
  NotFoundError,
  ValidationError,
  ForbiddenError,
  ConflictError,
} from "../lib/errors";
import { FlowPausedError } from "../services/flow-engine";

describe("Error classes extend AppError", () => {
  it("ConflictError extends AppError with status 409", () => {
    const err = new ConflictError("already locked");
    expect(err).toBeInstanceOf(AppError);
    expect(err).toBeInstanceOf(Error);
    expect(err.statusCode).toBe(409);
    expect(err.code).toBe("CONFLICT");
    expect(err.message).toBe("already locked");
  });

  it("ForbiddenError extends AppError with status 403", () => {
    const err = new ForbiddenError("not allowed");
    expect(err).toBeInstanceOf(AppError);
    expect(err).toBeInstanceOf(Error);
    expect(err.statusCode).toBe(403);
    expect(err.code).toBe("FORBIDDEN");
    expect(err.message).toBe("not allowed");
  });

  it("NotFoundError extends AppError with status 404", () => {
    const err = new NotFoundError("Thread", "abc-123");
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(404);
    expect(err.code).toBe("NOT_FOUND");
    expect(err.message).toContain("Thread");
  });

  it("ValidationError extends AppError with status 400", () => {
    const err = new ValidationError("invalid input");
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe("VALIDATION_ERROR");
  });

  it("FlowPausedError extends AppError with status 425", () => {
    const err = new FlowPausedError("run-1", "step-1", "approval-1");
    expect(err).toBeInstanceOf(AppError);
    expect(err).toBeInstanceOf(Error);
    expect(err.statusCode).toBe(425);
    expect(err.code).toBe("FLOW_PAUSED");
    expect(err.flowRunId).toBe("run-1");
    expect(err.stepId).toBe("step-1");
    expect(err.approvalId).toBe("approval-1");
  });

  it("AppError with custom status code returns correct status", () => {
    const err = new AppError(422, "unprocessable", "CUSTOM_CODE");
    expect(err.statusCode).toBe(422);
    expect(err.code).toBe("CUSTOM_CODE");
    expect(err.message).toBe("unprocessable");
  });

  it("unknown errors are not AppError instances", () => {
    const err = new Error("something broke");
    expect(err).not.toBeInstanceOf(AppError);
  });
});
