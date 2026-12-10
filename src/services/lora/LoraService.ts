export type NetworkMode = "online" | "lora";

export type ResolveConnectionModeParams = {
  isConnected: boolean;
  isLoraAvailable?: boolean;
};

export type QueuedMessage = {
  id: string;
  content: string;
  createdAt: number;
  status: "pending" | "sending" | "sent" | "synced" | "failed";
};

export type LoraServiceOptions = {
  isConnected?: boolean;
  isLoraAvailable?: boolean;
  linkLatencyMs?: number;
};

export function resolveConnectionMode({
  isConnected,
  isLoraAvailable = true,
}: ResolveConnectionModeParams): NetworkMode {
  if (!isConnected && isLoraAvailable) {
    return "lora";
  }

  return "online";
}

export class LoraService {
  private internetConnected: boolean;
  private loraAvailable: boolean;
  private pendingQueue: QueuedMessage[] = [];
  private failedQueue: QueuedMessage[] = [];
  private readonly linkLatencyMs: number;

  constructor(options: LoraServiceOptions = {}) {
    this.internetConnected = options.isConnected ?? true;
    this.loraAvailable = options.isLoraAvailable ?? true;
    this.linkLatencyMs = options.linkLatencyMs ?? 0;
  }

  public getMode(): NetworkMode {
    return resolveConnectionMode({
      isConnected: this.internetConnected,
      isLoraAvailable: this.loraAvailable,
    });
  }

  public setInternetConnected(value: boolean): void {
    this.internetConnected = value;
    if (this.getMode() === "online") {
      this.flushQueue();
    }
  }

  public setLoraAvailable(value: boolean): void {
    this.loraAvailable = value;
  }

  public queueMessage(content: string): QueuedMessage {
    const trimmed = content.trim();
    if (!trimmed) {
      throw new Error("Le message est vide.");
    }

    const message: QueuedMessage = {
      id: `lora-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      content: trimmed,
      createdAt: Date.now(),
      status: "pending",
    };

    this.pendingQueue.push(message);
    return message;
  }

  public flushQueue(): QueuedMessage[] {
    if (!this.internetConnected || !this.loraAvailable) {
      return this.pendingQueue;
    }

    const synced = this.pendingQueue.map((message) => ({
      ...message,
      status: "synced" as const,
    }));

    this.pendingQueue = [];
    return synced;
  }

  public get pendingMessages(): QueuedMessage[] {
    return [...this.pendingQueue];
  }

  public get failedMessages(): QueuedMessage[] {
    return [...this.failedQueue];
  }

  public getStatusSummary() {
    return {
      mode: this.getMode(),
      pending: this.pendingQueue.length,
      failed: this.failedQueue.length,
    };
  }
}
