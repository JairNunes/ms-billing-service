import { winstonConfig } from './winston.config';

describe('winstonConfig', () => {
  it('exposes a level and at least one transport', () => {
    expect(winstonConfig.level).toBeDefined();
    expect(Array.isArray(winstonConfig.transports)).toBe(true);
    expect((winstonConfig.transports as unknown[]).length).toBeGreaterThan(0);
  });
});
