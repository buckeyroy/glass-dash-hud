import { AppShell, MockRow, RowList, StatusLine } from "@/components/apps/shared";

export function EmailApp() {
  return (
    <AppShell title="Email" meta="Mock inbox">
      <StatusLine>Connect IMAP or Gmail later. Showing a local inbox.</StatusLine>
      <div className="mt-4">
        <RowList>
          <MockRow title="Design team — Q3 board review" meta="9:41 AM" />
          <MockRow title="Sarah Chen — Figma comments" meta="10:15 AM" />
          <MockRow title="Stripe — Invoice #2841" meta="11:02 AM" />
        </RowList>
      </div>
    </AppShell>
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
        <RowList>
          <MockRow title="apex-control" meta="Project · us-central1" />
          <MockRow title="Compute" meta="2 VMs idle" />
          <MockRow title="Cloud Storage" meta="3 buckets" />
        </RowList>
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
        <RowList>
          <MockRow title="/Field/notes-sept.txt" meta="12 KB" />
          <MockRow title="/Photos/camp-radio.jpg" meta="2.4 MB" />
          <MockRow title="/Backups/conky-scripts.zip" meta="860 KB" />
        </RowList>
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
        <RowList>
          <MockRow title="Ops room" meta="Radio check at 07:10" />
          <MockRow title="Liam" meta="Can you review the PR?" />
          <MockRow title="Family" meta="Landed · 1h" />
        </RowList>
      </div>
    </AppShell>
  );
}
