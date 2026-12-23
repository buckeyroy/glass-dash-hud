"use client";

import { MessageSquareText } from "lucide-react";
import { HfChatPanel } from "@/components/ai/hf-chat-panel";
import { FloatingWindow } from "@/components/floating/floating-window";
import { useHfChatWindow } from "@/hooks/use-hf-window";

export function HfChatWindow() {
  const { open, close } = useHfChatWindow();
  if (!open) return null;
  return (
    <FloatingWindow
      storageKey="hud-hf-chat-window-geo-v1"
      title="HF Chat"
      subtitle="Hugging Face Inference Providers · drag header to move"
      icon={<MessageSquareText className="h-4 w-4 shrink-0 text-purple-300" />}
      ariaLabel="Hugging Face Chat window"
      defaultWidth={480}
      defaultHeight={680}
      minWidth={340}
      minHeight={380}
      bodyClassName="min-h-0 flex-1 p-4"
      onClose={close}
    >
      <HfChatPanel fill />
    </FloatingWindow>
  );
}
