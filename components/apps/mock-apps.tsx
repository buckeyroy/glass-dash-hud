import { INBOX } from "@/lib/inbox";
import {
  AppShell,
  InboxRow,
  MockRow,
  RowList,
  StatusLine,
} from "@/components/apps/shared";

export function EmailInboxList({ limit }: { limit?: number }) {
  const messages = INBOX.slice(0, limit ?? INBOX.length);
  return (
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
  );
}

export function EmailApp() {
  const unread = INBOX.filter((message) => message.unread).length;
  return (
    <AppShell title="Email" meta={`${INBOX.length} messages · ${unread} unread`}>
      <StatusLine>
        Connect IMAP or Gmail later. New mail stays at the top of this list.
      </StatusLine>
      <div className="mt-5">
        <EmailInboxList />
      </div>
    </AppShell>
  );
}

export function GoogleCloudList() {
  return (
    <RowList>
      <MockRow title="apex-control" meta="Project · us-central1" />
      <MockRow title="Compute" meta="2 VMs idle" />
      <MockRow title="Cloud Storage" meta="3 buckets" />
    </RowList>
  );
}

export function DropboxList() {
  return (
    <RowList>
      <MockRow title="/Field/notes-sept.txt" meta="12 KB" />
      <MockRow title="/Photos/camp-radio.jpg" meta="2.4 MB" />
      <MockRow title="/Backups/conky-scripts.zip" meta="860 KB" />
    </RowList>
  );
}

export function WhatsAppList() {
  return (
    <RowList>
      <MockRow title="Ops room" meta="Radio check at 07:10" />
      <MockRow title="Liam" meta="Can you review the PR?" />
      <MockRow title="Family" meta="Landed · 1h" />
    </RowList>
  );
}

export function GoogleCloudApp() {
  return (
    <AppShell title="Google Cloud" meta="Not connected">
      <StatusLine>
        No Google credentials in this environment. This panel is a placeholder
        for project health once you add a service account.
      </StatusLine>
      <div className="mt-4">
        <GoogleCloudList />
      </div>
    </AppShell>
  );
}

export function DropboxApp() {
  return (
    <AppShell title="Dropbox" meta="Not connected">
      <StatusLine>
        Dropbox OAuth is not configured. These files are mock placeholders.
      </StatusLine>
      <div className="mt-4">
        <DropboxList />
      </div>
    </AppShell>
  );
}

export function WhatsAppApp() {
  return (
    <AppShell title="WhatsApp" meta="Not connected">
      <StatusLine>
        WhatsApp Cloud API needs a business token. Chats below are local mocks.
      </StatusLine>
      <div className="mt-4">
        <WhatsAppList />
      </div>
    </AppShell>
  );
}
