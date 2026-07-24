export type MessagingDriver = 'inmemory' | 'awssqs';
export type MpDriver = 'fake' | 'real';

export interface AppConfig {
  port: number;
  messagingDriver: MessagingDriver;
  mpDriver: MpDriver;
  aws: {
    region: string;
    endpoint?: string;
    topicArn: string;
    queueUrl: string;
  };
  mp: {
    accessToken: string;
    notificationUrl?: string;
  };
}

export function loadAppConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: Number(env.PORT) || 3001,
    messagingDriver: (env.MESSAGING_DRIVER as MessagingDriver) || 'inmemory',
    mpDriver: (env.MP_DRIVER as MpDriver) || 'fake',
    aws: {
      region: env.AWS_REGION || 'us-east-1',
      endpoint: env.AWS_ENDPOINT || undefined,
      topicArn: env.BILLING_EVENTS_TOPIC_ARN || '',
      queueUrl: env.BILLING_COMMANDS_QUEUE_URL || '',
    },
    mp: {
      accessToken: env.MP_ACCESS_TOKEN || '',
      notificationUrl: env.MP_NOTIFICATION_URL || undefined,
    },
  };
}
