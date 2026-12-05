export interface ContributionDay {
  date: string;
  count: number;
  level: number; // 0-4
}

interface GitHubContributionsResponse {
  contributions: ContributionDay[];
  totalContributions: number;
}

export async function fetchGitHubContributions(
  fromDate: string,
  toDate: string,
): Promise<GitHubContributionsResponse> {
  const response = await fetch("/api/github", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ fromDate, toDate }),
  });

  if (!response.ok) {
    throw new Error("Could not load GitHub contributions.");
  }

  return response.json();
}
