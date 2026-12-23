import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { sendJson } from '@/api/client';
import { plural } from '@/lib/format';

/** Asks the server for new commits, for one service or for all of them, and says what came of it. */
export function useFetchCommits() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (service?: string) =>
      sendJson<{ added: number; problems: string[] }>('POST', '/changes/import', { service }),
    onSuccess: ({ added, problems }) => {
      if (added > 0) toast.success(`${plural(added, 'new commit')} added`);
      else if (problems.length === 0) toast.success('No new commits');
      for (const problem of problems) toast.error(problem);
      return queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(error.message),
  });
}
