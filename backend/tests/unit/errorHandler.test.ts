import { Request, Response, NextFunction } from 'express';
import { errorHandler } from '../../src/middleware/errorHandler';
import { AppError, ConflictError, NotFoundError, ValidationError } from '../../src/utils/errors';

function createMockResponse(): {
  res: Response;
  statusMock: jest.Mock;
  jsonMock: jest.Mock;
} {
  const jsonMock = jest.fn();
  const statusMock = jest.fn().mockReturnValue({ json: jsonMock });
  const res = { status: statusMock } as unknown as Response;
  return { res, statusMock, jsonMock };
}

describe('errorHandler middleware', () => {
  const req = {} as Request;
  const next = jest.fn() as NextFunction;

  it('maps AppError subclasses to their HTTP status and standard error payload', () => {
    const { res, statusMock, jsonMock } = createMockResponse();
    const err = new NotFoundError('Event not found');

    errorHandler(err, req, res, next);

    expect(statusMock).toHaveBeenCalledWith(404);
    expect(jsonMock).toHaveBeenCalledWith({
      error: {
        code: 'NOT_FOUND',
        message: 'Event not found',
      },
    });
  });

  it('includes details when provided on ValidationError', () => {
    const { res, statusMock, jsonMock } = createMockResponse();
    const err = new ValidationError('Invalid input', 'VALIDATION_ERROR', [
      { field: 'email', message: 'Invalid email' },
    ]);

    errorHandler(err, req, res, next);

    expect(statusMock).toHaveBeenCalledWith(400);
    expect(jsonMock).toHaveBeenCalledWith({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input',
        details: [{ field: 'email', message: 'Invalid email' }],
      },
    });
  });

  it('maps custom AppError codes such as ConflictError', () => {
    const { res, statusMock, jsonMock } = createMockResponse();
    const err = new ConflictError('Duplicate code', 'EVENT_CODE_EXISTS');

    errorHandler(err, req, res, next);

    expect(statusMock).toHaveBeenCalledWith(409);
    expect(jsonMock).toHaveBeenCalledWith({
      error: {
        code: 'EVENT_CODE_EXISTS',
        message: 'Duplicate code',
      },
    });
  });

  it('maps unexpected errors to 500 without leaking internal messages', () => {
    const { res, statusMock, jsonMock } = createMockResponse();
    const err = new Error('password hash secret db crash');

    errorHandler(err, req, res, next);

    expect(statusMock).toHaveBeenCalledWith(500);
    expect(jsonMock).toHaveBeenCalledWith({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
    });
  });

  it('supports base AppError instances directly', () => {
    const { res, statusMock, jsonMock } = createMockResponse();
    const err = new AppError(418, 'TEAPOT', 'Short and stout');

    errorHandler(err, req, res, next);

    expect(statusMock).toHaveBeenCalledWith(418);
    expect(jsonMock).toHaveBeenCalledWith({
      error: {
        code: 'TEAPOT',
        message: 'Short and stout',
      },
    });
  });
});
