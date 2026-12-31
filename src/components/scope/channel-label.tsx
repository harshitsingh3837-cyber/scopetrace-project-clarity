import { FileText, Mail, MessageSquare, StickyNote } from "lucide-react";

import type { MessageChannel } from "@/lib/domain/types";

const CHANNEL_META: Record<
  MessageChannel,
  { label: string; Icon: typeof Mail }
> = {
  email: { label: "Email", Icon: Mail },
  chat: { label: "Chat", Icon: MessageSquare },
  "call-notes": { label: "Call notes", Icon: StickyNote },
  other: { label: "Other", Icon: FileText },
};

export function getChannelLabel(channel: MessageChannel): string {
  return CHANNEL_META[channel].label;
}

export function ChannelLabel({ channel }: { channel: MessageChannel }) {
  const { label, Icon } = CHANNEL_META[channel];

  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
