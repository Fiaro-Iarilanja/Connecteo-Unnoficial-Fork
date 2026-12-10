import AsyncStorage from '@react-native-async-storage/async-storage';
import { messagingService, type SendMessageResult } from './messaging';

const QUEUE_KEY = 'offline_message_queue';

export type QueuedMessage = {
  id: string;
  conversationId: string;
  content: string;
  optimisticId: string;
  createdAt: number;
  retries: number;
};

class OfflineQueueService {
  private isProcessing = false;
  private listeners: Set<() => void> = new Set();

  async enqueue(message: Omit<QueuedMessage, 'createdAt' | 'retries'>): Promise<void> {
    const queue = await this.getQueue();
    queue.push({ ...message, createdAt: Date.now(), retries: 0 });
    await this.saveQueue(queue);
    this.notify();
  }

  async getQueue(): Promise<QueuedMessage[]> {
    try {
      const stored = await AsyncStorage.getItem(QUEUE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  }

  private async saveQueue(queue: QueuedMessage[]): Promise<void> {
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  }

  async remove(optimisticId: string): Promise<void> {
    const queue = await this.getQueue();
    const filtered = queue.filter((m) => m.optimisticId !== optimisticId);
    await this.saveQueue(filtered);
    this.notify();
  }

  async incrementRetry(optimisticId: string): Promise<void> {
    const queue = await this.getQueue();
    const idx = queue.findIndex((m) => m.optimisticId === optimisticId);
    if (idx !== -1) {
      queue[idx].retries += 1;
      await this.saveQueue(queue);
      this.notify();
    }
  }

  async clear(): Promise<void> {
    await AsyncStorage.removeItem(QUEUE_KEY);
    this.notify();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }

  async processQueue(isOnline: boolean): Promise<void> {
    if (this.isProcessing || !isOnline) return;
    this.isProcessing = true;

    const queue = await this.getQueue();
    if (queue.length === 0) {
      this.isProcessing = false;
      return;
    }

    for (const msg of queue) {
      const currentQueue = await this.getQueue();
      const stillExists = currentQueue.some((m) => m.optimisticId === msg.optimisticId);
      if (!stillExists) continue;

      try {
        await messagingService.sendMessage(msg.conversationId, msg.content, msg.optimisticId);
        await this.remove(msg.optimisticId);
      } catch (error) {
        console.error('Failed to send queued message:', error);
        await this.incrementRetry(msg.optimisticId);
        if (msg.retries >= 5) {
          console.warn('Max retries reached for message:', msg.optimisticId);
        }
      }
    }

    this.isProcessing = false;
  }
}

export const offlineQueue = new OfflineQueueService();