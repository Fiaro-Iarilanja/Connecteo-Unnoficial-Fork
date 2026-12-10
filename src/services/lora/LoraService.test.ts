import assert from "node:assert/strict";
import test from "node:test";

import { LoraService, resolveConnectionMode } from "./LoraService";

test("resolveConnectionMode uses LoRa reduced mode when internet is unavailable", () => {
  assert.equal(resolveConnectionMode({ isConnected: false, isLoraAvailable: true }), "lora");
  assert.equal(resolveConnectionMode({ isConnected: true, isLoraAvailable: true }), "online");
});

test("LoraService queues messages when the internet is down and LoRa remains available", () => {
  const service = new LoraService({
    isConnected: false,
    isLoraAvailable: true,
    linkLatencyMs: 0,
  });

  service.queueMessage("Salut depuis le mode réduit");

  assert.equal(service.pendingMessages.length, 1);
  assert.equal(service.getMode(), "lora");
  assert.equal(service.failedMessages.length, 0);
});

test("LoraService synchronizes queue when internet comes back", () => {
  const service = new LoraService({
    isConnected: false,
    isLoraAvailable: true,
    linkLatencyMs: 0,
  });

  service.queueMessage("Message à synchroniser");
  service.setInternetConnected(true);

  assert.equal(service.getMode(), "online");
  assert.equal(service.pendingMessages.length, 0);
});
