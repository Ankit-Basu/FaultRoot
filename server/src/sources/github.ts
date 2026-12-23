import { z } from 'zod';

/** Enough to cover the time between two imports many times over. */
const COMMITS_PER_REQUEST = 30;
const TIMEOUT_MS = 10_000;

const commitList = z.array(
  z.object({
    sha: z.string(),
    html_url: z.url({ protocol: /^https$/, hostname: /^github\.com$/ }),
    commit: z.object({
      message: z.string(),
      author: z.object({ name: z.string() }),
      committer: z.object({ date: z.coerce.date() }),
    }),
  }),
);

/** A problem on GitHub's side of an import, in words that can be shown to a person. */
export class GitHubError extends Error {
  constructor(
    message: string,
    readonly isRateLimit = false,
  ) {
    super(message);
    this.name = 'GitHubError';
  }
}

/** The latest commits on a repository's default branch, newest first. */
export async function fetchCommits(repository: string, token: string | undefined) {
  const response = await fetch(
    `https://api.github.com/repos/${repository}/commits?per_page=${COMMITS_PER_REQUEST}`,
    {
      headers: {
        Accept: 'application/vnd.github+json',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  ).catch(() => {
    throw new GitHubError('GitHub could not be reached.');
  });

  const isOutOfRequests = response.headers.get('x-ratelimit-remaining') === '0';
  if (response.status === 429 || (response.status === 403 && isOutOfRequests)) {
    throw new GitHubError(
      'GitHub is refusing more requests for now. It allows 60 an hour without a token.',
      true,
    );
  }
  if (response.status === 404) {
    throw new GitHubError(`GitHub has no public repository called ${repository}.`);
  }
  if (!response.ok) {
    throw new GitHubError(`GitHub answered with error ${response.status} for ${repository}.`);
  }

  const commits = commitList.safeParse(await response.json().catch(() => null));
  if (!commits.success) {
    throw new GitHubError(`GitHub's answer for ${repository} could not be read.`);
  }
  return commits.data.map(({ sha, html_url, commit }) => ({
    title: commit.message.split('\n')[0]!.trim().slice(0, 200) || 'No commit message',
    author: commit.author.name.slice(0, 80) || 'Unknown',
    reference: sha.slice(0, 7),
    url: html_url,
    committedAt: commit.committer.date,
  }));
}
