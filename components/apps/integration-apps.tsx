"use client";

import { useEffect } from "react";
import { useRemoteJson } from "@/hooks/use-remote-json";
import {
  AppShell,
  InboxRow,
  MockRow,
  RowList,
  StatusLine,
} from "@/components/apps/shared";
import type { EmailMessage } from "@/app/api/email/route";
import type { DropboxFile } from "@/app/api/dropbox/route";
import type { GcpProject } from "@/app/api/gcloud/route";
import type { ConnectionStatus } from "@/lib/integrations";
import { reportWidgetCount } from "@/components/widget-counts";

function ConnectionStatusLine({
  status,
  name,
}: {
  status?: ConnectionStatus;
  name: string;
}) {
  if (!status) return null;
  if (!status.configured) {
    return (
      <StatusLine>
        {name} is not connected. Add the environment variables in this
        workspace&apos;s Secrets to enable live data.
      </StatusLine>
    );
  }
  if (!status.ok) {
    return (
      <StatusLine>
        Could not reach {name}: {status.reason}
      </StatusLine>
    );
  }
  return null;
}

export function EmailInboxList({
  limit,
  refreshKey = 0,
}: {
  limit?: number;
  refreshKey?: number;
}) {
  const { data, error, loading } = useRemoteJson<{
    messages: EmailMessage[];
    status: ConnectionStatus;
  }>("/api/email", refreshKey);
  const messages = data?.messages.slice(0, limit ?? data.messages.length) ?? [];
  const unread = messages.filter((m) => m.unread).length;
  useEffect(() => {
    reportWidgetCount("email", unread);
  }, [unread]);

  return (
    <>
      {loading ? <StatusLine>Loading inbox…</StatusLine> : null}
      {error ? <StatusLine>{error}</StatusLine> : null}
      {data?.status && !loading ? (
        <ConnectionStatusLine status={data.status} name="Email" />
      ) : null}
      {messages.length ? (
        <RowList>
          {messages.map((message) => (
            <InboxRow
              key={message.id}
              from={message.from}
              subject={message.subject}
              preview={message.preview}
              time={message.time}
              unread={message.unread}
            />
          ))}
        </RowList>
      ) : null}
      {!loading && !error && messages.length === 0 ? (
        <StatusLine>No messages in the inbox.</StatusLine>
      ) : null}
    </>
  );
}

export function EmailApp() {
  const { data } = useRemoteJson<{
    messages: EmailMessage[];
    status: ConnectionStatus;
  }>("/api/email");
  const unread = data?.messages.filter((m) => m.unread).length ?? 0;
  const total = data?.messages.length ?? 0;

  return (
    <AppShell
      title="Email"
      meta={
        data?.status?.configured
          ? `${total} messages · ${unread} unread`
          : "Not connected"
      }
    >
      <div className="mb-5">
        <EmailInboxList />
      </div>
    </AppShell>
  );
}

export function DropboxList({
  limit,
  refreshKey = 0,
}: {
  limit?: number;
  refreshKey?: number;
}) {
  const { data, error, loading } = useRemoteJson<{
    files: DropboxFile[];
    status: ConnectionStatus;
  }>("/api/dropbox", refreshKey);
  const files = data?.files.slice(0, limit ?? data.files.length) ?? [];
  useEffect(() => {
    reportWidgetCount("dropbox", files.length);
  }, [files.length]);

  return (
    <>
      {loading ? <StatusLine>Loading Dropbox…</StatusLine> : null}
      {error ? <StatusLine>{error}</StatusLine> : null}
      {data?.status && !loading ? (
        <ConnectionStatusLine status={data.status} name="Dropbox" />
      ) : null}
      {files.length ? (
        <RowList>
          {files.map((file) => (
            <li
              key={file.path}
              className="glass-subtle flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5"
            >
              <div className="min-w-0">
                <p className="text-base font-medium leading-snug">{file.name}</p>
                <p className="mt-1 text-sm text-white/70">
                  {file.folder ? "Folder" : file.size}
                  {file.modified ? ` · ${file.modified}` : null}
                </p>
              </div>
            </li>
          ))}
        </RowList>
      ) : null}
      {!loading && !error && files.length === 0 ? (
        <StatusLine>No files found in the root folder.</StatusLine>
      ) : null}
    </>
  );
}

export function DropboxApp() {
  return (
    <AppShell title="Dropbox" meta="Root folder">
      <div className="mb-4">
        <DropboxList />
      </div>
    </AppShell>
  );
}

export function GoogleCloudList({
  limit,
  refreshKey = 0,
}: {
  limit?: number;
  refreshKey?: number;
}) {
  const { data, error, loading } = useRemoteJson<{
    projects: GcpProject[];
    status: ConnectionStatus;
  }>("/api/gcloud", refreshKey);
  const projects = data?.projects.slice(0, limit ?? data.projects.length) ?? [];
  useEffect(() => {
    reportWidgetCount("gcloud", projects.length);
  }, [projects.length]);

  return (
    <>
      {loading ? <StatusLine>Loading projects…</StatusLine> : null}
      {error ? <StatusLine>{error}</StatusLine> : null}
      {data?.status && !loading ? (
        <ConnectionStatusLine status={data.status} name="Google Cloud" />
      ) : null}
      {projects.length ? (
        <RowList>
          {projects.map((project) => (
            <MockRow
              key={project.id}
              title={project.name}
              meta={`${project.id} · ${project.state}${project.meta ? ` · ${project.meta}` : ""}`}
            />
          ))}
        </RowList>
      ) : null}
      {!loading && !error && projects.length === 0 ? (
        <StatusLine>No projects found for this service account.</StatusLine>
      ) : null}
    </>
  );
}

export function GoogleCloudApp() {
  return (
    <AppShell title="Google Cloud" meta="Projects">
      <div className="mb-4">
        <GoogleCloudList />
      </div>
    </AppShell>
  );
}

export function WhatsAppList({
  limit,
  refreshKey = 0,
}: {
  limit?: number;
  refreshKey?: number;
}) {
  const { data, error, loading } = useRemoteJson<{
    chats: { id: string; title: string; message: string; time: string }[];
    status: ConnectionStatus;
  }>("/api/whatsapp", refreshKey);
  const chats = data?.chats.slice(0, limit ?? data.chats.length) ?? [];
  useEffect(() => {
    reportWidgetCount("whatsapp", chats.length);
  }, [chats.length]);

  return (
    <>
      {loading ? <StatusLine>Loading chats…</StatusLine> : null}
      {error ? <StatusLine>{error}</StatusLine> : null}
      {data?.status && !loading ? (
        <ConnectionStatusLine status={data.status} name="WhatsApp" />
      ) : null}
      {chats.length ? (
        <RowList>
          {chats.map((chat) => (
            <MockRow
              key={chat.id}
              title={chat.title}
              meta={`${chat.message} · ${chat.time}`}
            />
          ))}
        </RowList>
      ) : null}
      {!loading && !error && chats.length === 0 ? (
        <StatusLine>No recent chats.</StatusLine>
      ) : null}
    </>
  );
}

export function WhatsAppApp() {
  return (
    <AppShell title="WhatsApp" meta="Not connected">
      <StatusLine>
        WhatsApp Cloud API requires a Meta business token and phone number ID.
        Add the environment variables to enable live messages.
      </StatusLine>
      <div className="mt-4">
        <WhatsAppList />
      </div>
    </AppShell>
  );
}
