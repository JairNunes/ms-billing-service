import { loadAppConfig } from './app-config';

describe('loadAppConfig', () => {
  it('defaults to inmemory + fake when env is empty', () => {
    const cfg = loadAppConfig({});
    expect(cfg.port).toBe(3001);
    expect(cfg.messagingDriver).toBe('inmemory');
    expect(cfg.mpDriver).toBe('fake');
    expect(cfg.aws.region).toBe('us-east-1');
    expect(cfg.aws.endpoint).toBeUndefined();
  });

  it('reads overrides from env', () => {
    const cfg = loadAppConfig({
      PORT: '4000',
      MESSAGING_DRIVER: 'awssqs',
      MP_DRIVER: 'real',
      AWS_REGION: 'sa-east-1',
      AWS_ENDPOINT: 'http://localstack:4566',
      BILLING_EVENTS_TOPIC_ARN: 'arn:topic',
      BILLING_COMMANDS_QUEUE_URL: 'http://q',
      MP_ACCESS_TOKEN: 'tok',
      MP_NOTIFICATION_URL: 'http://hook',
    });
    expect(cfg.port).toBe(4000);
    expect(cfg.messagingDriver).toBe('awssqs');
    expect(cfg.mpDriver).toBe('real');
    expect(cfg.aws.endpoint).toBe('http://localstack:4566');
    expect(cfg.aws.topicArn).toBe('arn:topic');
    expect(cfg.mp.accessToken).toBe('tok');
    expect(cfg.mp.notificationUrl).toBe('http://hook');
  });
});
