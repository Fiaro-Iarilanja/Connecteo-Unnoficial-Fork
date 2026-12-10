import { conversations as initialConversations, coverageZones } from "../mocks/connecteo";
import { Conversation, Message } from "../types/connecteo";

export function getConversations(): Conversation[] {
  return initialConversations.map((conversation) => ({
    ...conversation,
    messages: conversation.messages.map((message) => ({ ...message })),
  }));
}

export function getCoverageZones() {
  return coverageZones;
}

export function addLocalMessage(conversation: Conversation, text: string): Conversation {
  const message: Message = {
    id: `local-${Date.now()}`,
    text,
    sender: "me",
    status: "pending",
    time: "à l'instant",
  };

  return {
    ...conversation,
    preview: text,
    time: "à l'instant",
    messages: [...conversation.messages, message],
  };
}

export function markMessageSent(conversation: Conversation, messageId: string): Conversation {
  return {
    ...conversation,
    messages: conversation.messages.map((message) =>
      message.id === messageId ? { ...message, status: "sent" } : message,
    ),
  };
}
