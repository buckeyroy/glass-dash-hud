import { NextResponse } from "next/server";
import { GoogleAuth } from "google-auth-library";
import {
  connectionError,
  connected,
  notConfigured,
  readGoogleCloudConfig,
} from "@/lib/integrations";

export type GcpProject = {
  id: string;
  name: string;
  state: string;
  meta: string;
};

export async function GET() {
  const config = readGoogleCloudConfig();
  if (!config) {
    return NextResponse.json({ projects: [], status: notConfigured() });
  }

  try {
    const credentials = JSON.parse(config.serviceAccountJson);
    const auth = new GoogleAuth({
      credentials,
      scopes: ["https://www.googleapis.com/auth/cloudplatformprojects.readonly"],
    });
    const client = await auth.getClient();
    const accessToken = await client.getAccessToken();

    if (!accessToken.token) {
      return NextResponse.json(
        {
          projects: [],
          status: connectionError("Could not obtain a Google access token."),
        },
        { status: 502 }
      );
    }

    const res = await fetch(
      "https://cloudresourcemanager.googleapis.com/v1/projects",
      {
        headers: { Authorization: `Bearer ${accessToken.token}` },
      }
    );

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return NextResponse.json(
        {
          projects: [],
          status: connectionError(
            body.error?.message ?? "Google Cloud API returned an error."
          ),
        },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      projects?: Array<{
        projectId: string;
        name: string;
        lifecycleState: string;
        createTime?: string;
      }>;
    };

    const projects: GcpProject[] = (data.projects ?? [])
      .map((project) => ({
        id: project.projectId,
        name: project.name,
        state: project.lifecycleState,
        meta: project.createTime
          ? new Date(project.createTime).toLocaleDateString("en-US", {
              month: "short",
              year: "numeric",
            })
          : "",
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return NextResponse.json({ projects, status: connected() });
  } catch (error) {
    return NextResponse.json(
      {
        projects: [],
        status: connectionError(
          error instanceof Error
            ? error.message
            : "Google Cloud is unreachable."
        ),
      },
      { status: 502 }
    );
  }
}
