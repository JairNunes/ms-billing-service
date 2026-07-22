import { DomainError, NotFoundError, ValidationError } from './domain.error';

describe('domain errors', () => {
  it('DomainError carries name and message', () => {
    const e = new DomainError('boom');
    expect(e.name).toBe('DomainError');
    expect(e.message).toBe('boom');
    expect(e).toBeInstanceOf(Error);
  });

  it('NotFoundError defaults and custom message', () => {
    expect(new NotFoundError().name).toBe('NotFoundError');
    expect(new NotFoundError('x').message).toBe('x');
    expect(new NotFoundError()).toBeInstanceOf(DomainError);
  });

  it('ValidationError defaults and custom message', () => {
    expect(new ValidationError().name).toBe('ValidationError');
    expect(new ValidationError('y').message).toBe('y');
  });
});
