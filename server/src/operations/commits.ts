import { config } from '../config.js';
import { ChangeModel } from '../models/change.js';
import { ServiceModel, type ServiceRecord } from '../models/service.js';
import { fetchCommits, GitHubError } from '../sources/github.js';

/**
 * Records new commits as deploys, for every service linked to a repository or for one of them.
 * A problem with one repository is reported and does not stop the others.
 */
export async function importCommits(serviceName?: string) {
  const services = await ServiceModel.find({
    repository: { $ne: null },
    ...(serviceName && { name: serviceName }),
  })
    .sort({ name: 1 })
    .lean();

  let added = 0;
  const problems: string[] = [];
  for (const service of services) {
    try {
      added += await importFrom(service);
    } catch (error) {
      if (!(error instanceof GitHubError)) throw error;
      problems.push(error.message);
      if (error.isRateLimit) break;
    }
  }
  return { added, problems };
}

async function importFrom({ _id: service, repository }: ServiceRecord): Promise<number> {
  if (!repository) return 0;
  const commits = await fetchCommits(repository, config.GITHUB_TOKEN);
  if (commits.length === 0) return 0;

  // Overlapping imports are safe: if two add the same commit, the unique index refuses one of them,
  // and MongoDB retries that write and finds the commit already there.
  const { upsertedCount } = await ChangeModel.bulkWrite(
    commits.map(({ title, author, reference, url, committedAt }) => ({
      updateOne: {
        filter: { service, url },
        update: {
          $setOnInsert: {
            type: 'deploy' as const,
            summary: title,
            author,
            reference,
            occurredAt: committedAt,
          },
        },
        upsert: true,
      },
    })),
    { ordered: false },
  );
  return upsertedCount;
}
