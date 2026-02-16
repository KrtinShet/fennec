import { Hono } from "hono";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import { eq, and } from "drizzle-orm";
import { account } from "@fennec/db";
import type { AuthEnv } from "../middleware/auth";

const router = new Hono<AuthEnv>();

interface GitHubRepo {
  full_name: string;
  name: string;
  description: string | null;
  language: string | null;
  private: boolean;
  default_branch: string;
  html_url: string;
  updated_at: string;
  owner: { login: string; avatar_url: string };
}

router.get("/github/repos", async (c) => {
  try {
    const db = getDb();
    const userId = c.get("userId");

    // Get user's GitHub access token from Better Auth account table
    const [row] = await db
      .select({
        accessToken: account.accessToken,
        accessTokenExpiresAt: account.accessTokenExpiresAt,
      })
      .from(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, "github")))
      .limit(1);

    const accessToken = row?.accessToken;

    if (!accessToken) {
      return c.json({ data: null, error: "github_not_connected" }, 200);
    }

    // Check if token is expired
    if (row.accessTokenExpiresAt && row.accessTokenExpiresAt < new Date()) {
      return c.json({ data: null, error: "token_expired" }, 200);
    }

    // Fetch all repos from GitHub API (paginated)
    const headers = {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    };
    const allRepos: GitHubRepo[] = [];
    let nextUrl: string | null =
      "https://api.github.com/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator,organization_member";

    while (nextUrl) {
      const res: Response = await fetch(nextUrl, { headers });

      if (!res.ok) {
        if (res.status === 401) {
          return c.json({ data: null, error: "token_expired" }, 200);
        }
        throw new Error(`GitHub API error: ${res.status}`);
      }

      const page: GitHubRepo[] = await res.json();
      allRepos.push(...page);

      // Parse Link header for next page
      const link = res.headers.get("link") ?? "";
      const match = link
        .split(",")
        .find((s: string) => s.includes('rel="next"'));
      nextUrl = match?.match(/<([^>]+)>/)?.[1] ?? null;
    }

    const repos = allRepos;

    const data = repos.map((r) => ({
      fullName: r.full_name,
      name: r.name,
      description: r.description,
      language: r.language,
      isPrivate: r.private,
      defaultBranch: r.default_branch,
      htmlUrl: r.html_url,
      updatedAt: r.updated_at,
      owner: r.owner.login,
      ownerAvatar: r.owner.avatar_url,
    }));

    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { router as githubReposRouter };
