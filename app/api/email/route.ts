import { NextResponse } from "next/server";
import Imap from "imap";
import {
  connectionError,
  connected,
  notConfigured,
  readEmailConfig,
} from "@/lib/integrations";

export type EmailMessage = {
  id: string;
  from: string;
  subject: string;
  preview: string;
  time: string;
  unread: boolean;
};

function parseFromHeader(raw: string): string {
  const quoted = raw.match(/^"([^"]+)"\s*</);
  if (quoted) return quoted[1];
  const angle = raw.match(/<([^>]+)>/);
  if (angle) return angle[1];
  return raw.trim();
}

function formatTime(date: Date): string {
  const now = new Date();
  const sameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();
  if (sameDay) {
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();
  if (isYesterday) return "Yesterday";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function fetchInbox(config: ReturnType<typeof readEmailConfig>): Promise<{
  messages: EmailMessage[];
  status: ReturnType<typeof connected> | ReturnType<typeof connectionError>;
}> {
  if (!config) {
    return Promise.resolve({ messages: [], status: notConfigured() });
  }

  return new Promise((resolve) => {
    const imap = new Imap({
      host: config.host,
      port: config.port,
      tls: config.tls,
      user: config.user,
      password: config.pass,
      connTimeout: 15000,
      authTimeout: 10000,
      tlsOptions: { servername: config.host },
    });

    const messages: EmailMessage[] = [];

    function die(error: Error) {
      resolve({
        messages,
        status: connectionError(
          error.message || "Could not connect to the mail server."
        ),
      });
    }

    imap.once("ready", () => {
      imap.openBox("INBOX", true, (openErr, box) => {
        if (openErr) {
          imap.end();
          return die(openErr);
        }

        const total = box.messages.total;
        if (total === 0) {
          imap.end();
          return resolve({ messages: [], status: connected() });
        }

        const fetchRange = `${Math.max(1, total - 49)}:${total}`;
        const fetch = imap.seq.fetch(fetchRange, {
          bodies: "HEADER.FIELDS (FROM SUBJECT DATE)",
          struct: false,
        });

        fetch.on("message", (msg) => {
          let unread = false;
          let from = "Unknown";
          let subject = "(no subject)";
          let date = new Date();

          msg.on("attributes", (attrs) => {
            unread = !attrs.flags.includes("\\Seen");
          });

          msg.on("body", (stream) => {
            let buffer = "";
            stream.on("data", (chunk) => {
              buffer += chunk.toString("utf8");
            });
            stream.once("end", () => {
              const headers = Imap.parseHeader(buffer);
              if (headers.from?.[0]) {
                from = parseFromHeader(headers.from[0]);
              }
              subject = headers.subject?.[0] ?? "(no subject)";
              const dateHeader = headers.date?.[0];
              if (dateHeader) {
                const parsedDate = new Date(dateHeader);
                if (!Number.isNaN(parsedDate.getTime())) {
                  date = parsedDate;
                }
              }
            });
          });

          msg.once("end", () => {
            messages.push({
              id: `${date.getTime()}-${messages.length}`,
              from,
              subject,
              preview: "",
              time: formatTime(date),
              unread,
            });
          });
        });

        fetch.once("error", (err) => die(err));

        fetch.once("end", () => {
          imap.end();
          const sorted = messages
            .reverse()
            .slice(0, 25);
          resolve({ messages: sorted, status: connected() });
        });
      });
    });

    imap.once("error", die);
    imap.connect();
  });
}

export async function GET() {
  const config = readEmailConfig();
  const { messages, status } = await fetchInbox(config);
  return NextResponse.json({ messages, status });
}
