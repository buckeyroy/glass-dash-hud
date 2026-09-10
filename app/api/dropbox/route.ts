import { NextResponse } from "next/server";
import {
  connectionError,
  connected,
  notConfigured,
  readDropboxConfig,
} from "@/lib/integrations";

export type DropboxFile = {
  name: string;
  path: string;
  size: string;
  modified: string;
  folder: boolean;
};

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log10(bytes) / 3);
  const value = bytes / Math.pow(1000, i);
  return `${value.toFixed(value < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export async function GET() {
  const config = readDropboxConfig();
  if (!config) {
    return NextResponse.json({ files: [], status: notConfigured() });
  }

  try {
    const res = await fetch(
      "https://api.dropboxapi.com/2/files/list_folder",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          path: "",
          limit: 50,
          include_non_downloadable_files: false,
        }),
      }
    );

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return NextResponse.json(
        {
          files: [],
          status: connectionError(
            body.error_summary ?? "Dropbox API returned an error."
          ),
        },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      entries: Array<
        | { [".tag"]: "file"; name: string; path_display: string; size: number; client_modified: string }
        | { [".tag"]: "folder"; name: string; path_display: string }
      >;
    };

    const files: DropboxFile[] = data.entries.map((entry) => {
      if (entry[".tag"] === "folder") {
        return {
          name: entry.name,
          path: entry.path_display,
          size: "—",
          modified: "",
          folder: true,
        };
      }
      return {
        name: entry.name,
        path: entry.path_display,
        size: formatBytes(entry.size),
        modified: formatTime(entry.client_modified),
        folder: false,
      };
    });

    return NextResponse.json({ files, status: connected() });
  } catch (error) {
    return NextResponse.json(
      {
        files: [],
        status: connectionError(
          error instanceof Error ? error.message : "Dropbox is unreachable."
        ),
      },
      { status: 502 }
    );
  }
}
