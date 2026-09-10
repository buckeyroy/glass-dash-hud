import { NextResponse } from "next/server";
import { notConfigured, readWhatsAppConfig } from "@/lib/integrations";

const MOCK_CHATS = [
  {
    id: "ops",
    title: "Ops room",
    message: "Radio check at 07:10",
    time: "Today",
  },
  {
    id: "liam",
    title: "Liam",
    message: "Can you review the PR?",
    time: "Yesterday",
  },
  {
    id: "family",
    title: "Family",
    message: "Landed · 1h",
    time: "Yesterday",
  },
];

export async function GET() {
  const config = readWhatsAppConfig();
  if (!config) {
    return NextResponse.json({ chats: MOCK_CHATS, status: notConfigured() });
  }

  // Live WhatsApp Cloud API integration would go here.
  // It requires a phone-number ID, business access token, and webhook setup.
  return NextResponse.json({ chats: MOCK_CHATS, status: notConfigured() });
}
