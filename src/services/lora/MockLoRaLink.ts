export type MockLoRaLinkOptions = {
  isAvailable?: boolean;
  latencyMs?: number;
};

export class MockLoRaLink {
  private readonly latencyMs: number;
  public isAvailable: boolean;

  constructor(options: MockLoRaLinkOptions = {}) {
    this.isAvailable = options.isAvailable ?? true;
    this.latencyMs = options.latencyMs ?? 0;
  }

  public async send(payload: string): Promise<{ ok: boolean; messageId: string }> {
    if (!this.isAvailable) {
      throw new Error("La liaison LoRa est momentanément indisponible.");
    }

    if (this.latencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.latencyMs));
    }

    return {
      ok: true,
      messageId: `mock-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      payload,
    } as { ok: boolean; messageId: string; payload: string };
  }
}
