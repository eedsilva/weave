import type { Message } from "./types.js";

/**
 * In-memory message bus. Delivers by routing target: to one agent, broadcast to all, or reply-to sender of msgId.
 */
export class MessageBus {
  private readonly inboxes = new Map<string, Message[]>();
  private readonly messagesById = new Map<string, Message>();
  private readonly knownAgentIds: Set<string>;

  constructor(knownAgentIds: string[]) {
    this.knownAgentIds = new Set(knownAgentIds);
  }

  /**
   * Post a message. Id and createdAt are set if missing. Delivers to inbox(es) per target.
   */
  post(msg: Omit<Message, "id" | "createdAt"> & { id?: string }): Message {
    const id = msg.id ?? generateMessageId();
    const createdAt = new Date();
    const message: Message = {
      ...msg,
      id,
      createdAt,
    };
    this.messagesById.set(id, message);
    this.dispatch(message);
    return message;
  }

  /**
   * Get all messages in an agent's inbox (newest last). Does not remove them.
   */
  getInbox(agentId: string): Message[] {
    return this.inboxes.get(agentId) ?? [];
  }

  /**
   * Remove and return all messages from an agent's inbox (e.g. after processing).
   */
  drainInbox(agentId: string): Message[] {
    const box = this.inboxes.get(agentId);
    if (!box) return [];
    const out = [...box];
    box.length = 0;
    return out;
  }

  /**
   * Look up a message by id (e.g. for reply-to resolution).
   */
  getMessage(msgId: string): Message | undefined {
    return this.messagesById.get(msgId);
  }

  private dispatch(msg: Message): void {
    const { to } = msg;
    switch (to.type) {
      case "to":
        this.pushToInbox(to.agentId, msg);
        break;
      case "broadcast":
        for (const agentId of this.knownAgentIds) {
          if (agentId !== msg.fromAgentId) this.pushToInbox(agentId, msg);
        }
        break;
      case "reply-to": {
        const original = this.messagesById.get(to.msgId);
        if (original) this.pushToInbox(original.fromAgentId, msg);
        break;
      }
    }
  }

  private pushToInbox(agentId: string, msg: Message): void {
    let box = this.inboxes.get(agentId);
    if (!box) {
      box = [];
      this.inboxes.set(agentId, box);
    }
    box.push(msg);
  }
}

function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}
