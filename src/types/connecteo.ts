export type Conversation = {
  id: string;
  name: string;
  initials: string;
  preview: string;
  time: string;
  unread: number;
  archived?: boolean;
  messages: Message[];
};

export type Message = {
  id: string;
  text: string;
  sender: "me" | "contact";
  status?: "pending" | "sent";
  time: string;
};

export type CoverageZone = {
  name: string;
  percentage: number;
};
