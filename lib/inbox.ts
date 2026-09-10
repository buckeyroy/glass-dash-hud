export type InboxMessage = {
  id: string;
  from: string;
  subject: string;
  preview: string;
  time: string;
  unread: boolean;
};

export const INBOX: InboxMessage[] = [
  {
    id: "m1",
    from: "Design team",
    subject: "Q3 board review",
    preview: "Notes from this morning’s critique are in the thread.",
    time: "9:41 AM",
    unread: true,
  },
  {
    id: "m2",
    from: "Sarah Chen",
    subject: "Figma comments",
    preview: "Left three comments on the glass sidebar frame.",
    time: "10:15 AM",
    unread: true,
  },
  {
    id: "m3",
    from: "Stripe",
    subject: "Invoice #2841",
    preview: "Your latest invoice is ready to download.",
    time: "11:02 AM",
    unread: true,
  },
  {
    id: "m4",
    from: "Liam Park",
    subject: "PR ready",
    preview: "The control-panel route handlers are up for review.",
    time: "Yesterday",
    unread: false,
  },
  {
    id: "m5",
    from: "Ops room",
    subject: "Radio check",
    preview: "Morning check complete. All links green.",
    time: "Yesterday",
    unread: false,
  },
];
