export interface IProcessedMessageRepository {
  wasProcessed(messageId: string): Promise<boolean>;
  markProcessed(messageId: string, type: string): Promise<void>;
}
