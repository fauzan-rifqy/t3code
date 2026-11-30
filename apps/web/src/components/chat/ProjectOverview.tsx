import { sourceControlClients } from "@t3tools/client-runtime/source-control-clients";
import type { EnvironmentId, ProjectId, ScopedThreadRef } from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import { T, useGT } from "gt-react";
import { ArrowRightIcon, PanelRightIcon, ScanSearchIcon, WrenchIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import type { DraftId } from "~/composerDraftStore";
import { cn } from "~/lib/utils";
import { useRightPanelStore } from "~/rightPanelStore";
import { usePullRequestList } from "~/state/pullRequests";

import { changeRequestTermKind } from "../pullRequest/changeRequestTerm";
import {
  PULL_REQUEST_ROW_CLASS,
  PULL_REQUEST_ROW_NUMBER_CLASS,
  PullRequestRowAuthor,
  PullRequestRowGlyph,
  PullRequestRowLines,
} from "../pullRequest/PullRequestListRow";
import type {
  EnvironmentPullRequestEntry,
  MergedPullRequestList,
} from "../pullRequest/pullRequestList.logic";
import {
  pullRequestTaskThreadTitle,
  type PullRequestTaskKind,
} from "../pullRequest/pullRequestDetail.logic";
import {
  PullRequestChecksStateGlyph,
  PullRequestReviewDecisionGlyph,
} from "../pullRequest/pullRequestPresentation";
import { PullRequestGlyph } from "../pullRequest/pullRequestIcons";
import { useStartPullRequestTask } from "../pullRequest/useStartPullRequestTask";
import { Button } from "../ui/button";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "../ui/menu";
import { Skeleton } from "../ui/skeleton";
import { Spinner } from "../ui/spinner";

/** Rows shown; one more is requested so the summary knows there are others to view. */
const PROJECT_OVERVIEW_PULL_REQUEST_ROWS = 5;

function SectionRoot({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      data-slot="project-overview-section"
      className={cn(
        "pointer-events-auto w-full overflow-hidden rounded-2xl border border-border/60 bg-card text-card-foreground shadow-xs/5 dark:bg-card/60",
        className,
      )}
      {...props}
    />
  );
}

function SectionHeader({
  icon,
  title,
  count,
  action,
}: {
  icon: ReactNode;
  title: ReactNode;
  count?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="flex min-h-9 items-center gap-2 px-3 pt-1.5 pb-1 text-muted-foreground text-xs">
      <span className="inline-flex shrink-0 [&_svg]:size-3.5">{icon}</span>
      <h2 className="min-w-0 truncate font-medium text-foreground">{title}</h2>
      {count === undefined ? null : (
        <span className="shrink-0 rounded-full bg-muted px-1.5 font-mono text-2xs tabular-nums">
          {count}
        </span>
      )}
      {action ? <span className="ml-auto flex shrink-0 items-center">{action}</span> : null}
    </header>
  );
}

function SectionNote({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "flex min-h-9 items-center gap-2 px-3 pb-2 text-muted-foreground text-xs",
        className,
      )}
      {...props}
    />
  );
}

const ProjectOverviewSection = {
  Root: SectionRoot,
  Header: SectionHeader,
  Note: SectionNote,
};

/**
 * What waits in a project, above a new thread's composer. Each section hides itself when it has
 * nothing to say about this project.
 */
export function ProjectOverview({
  environmentId,
  projectId,
  workspaceRoot,
  draftId,
  threadRef,
  className,
}: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly workspaceRoot: string | null;
  readonly draftId: DraftId | null;
  readonly threadRef: ScopedThreadRef | null;
  readonly className?: string;
}) {
  const navigate = useNavigate();
  const list = usePullRequestList([
    {
      environmentId,
      input: { state: "open", projectId, limit: PROJECT_OVERVIEW_PULL_REQUEST_ROWS + 1 },
    },
  ]);
  const tasks = useStartPullRequestTask({
    environmentId,
    workspaceRoot,
    sourceDraftId: draftId,
  });
  return (
    <div data-project-overview="" className={cn("flex w-full flex-col gap-3", className)}>
      <OpenPullRequestSummary
        data={list.data}
        error={list.error}
        isPending={list.isPending}
        tasks={tasks}
        onRetry={() => list.refresh()}
        onViewAll={() =>
          void navigate({
            to: "/pull-requests",
            search: { involvement: "all", state: "open", projectId, environmentId },
          })
        }
        onOpenSettings={() => void navigate({ to: "/settings/source-control" })}
        {...(threadRef === null
          ? {}
          : {
              onOpenPullRequest: (entry: EnvironmentPullRequestEntry) =>
                useRightPanelStore.getState().openPullRequest(threadRef, {
                  environmentId: entry.environmentId,
                  projectId: entry.projectId,
                  host: entry.host,
                  repository: entry.repository,
                  number: entry.number,
                  url: entry.url,
                }),
            })}
      />
    </div>
  );
}

export interface PullRequestTaskControls {
  readonly start: (entry: EnvironmentPullRequestEntry, kind: PullRequestTaskKind) => unknown;
  readonly pending: { readonly url: string; readonly kind: PullRequestTaskKind } | null;
  readonly disabledReason: string | null;
}

/** The open pull request section, from a list answer; it reads and navigates nothing itself. */
export function OpenPullRequestSummary({
  data,
  error,
  isPending,
  tasks,
  onRetry,
  onViewAll,
  onOpenSettings,
  onOpenPullRequest,
}: {
  readonly data: MergedPullRequestList | null;
  readonly error: { readonly message: string } | null;
  readonly isPending: boolean;
  readonly tasks: PullRequestTaskControls;
  readonly onRetry: () => void;
  readonly onViewAll: () => void;
  readonly onOpenSettings: () => void;
  readonly onOpenPullRequest?: (entry: EnvironmentPullRequestEntry) => void;
}) {
  const gt = useGT();
  const providers = data?.providers ?? [];
  const term = changeRequestTermKind(sourceControlClients.get(providers[0]?.kind).changeRequest);
  const title = gt(
    "Open {term, select, mr {merge requests} cr {change requests} other {pull requests}}",
    { term },
  );
  const icon = <PullRequestGlyph.pullRequest aria-hidden />;

  if (data === null) {
    if (isPending || error === null) {
      return (
        <ProjectOverviewSection.Root aria-busy="true" aria-label={title}>
          <ProjectOverviewSection.Header icon={icon} title={title} />
          <div className="flex flex-col gap-2 px-3 pt-1 pb-3">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-4/5" />
          </div>
        </ProjectOverviewSection.Root>
      );
    }
    return (
      <ProjectOverviewSection.Root aria-label={title}>
        <ProjectOverviewSection.Header icon={icon} title={title} />
        <ProjectOverviewSection.Note>
          <span className="min-w-0 truncate">{error.message}</span>
          <span className="ml-auto shrink-0">
            <Button size="xs" variant="ghost-muted" onClick={onRetry}>
              <T>Retry</T>
            </Button>
          </span>
        </ProjectOverviewSection.Note>
      </ProjectOverviewSection.Root>
    );
  }
  // A local repository or one on a host T3 Code doesn't know has nothing to summarize.
  if (providers.length === 0 && data.errors.length === 0) return null;

  const entries = data.entries.toSorted(
    (left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt),
  );
  const shown = entries.slice(0, PROJECT_OVERVIEW_PULL_REQUEST_ROWS);
  const hasMore = entries.length > shown.length || data.truncated;
  const disconnected = providers.length > 0 && providers.every((provider) => !provider.configured);
  const failure = data.errors[0]?.message ?? null;

  return (
    <ProjectOverviewSection.Root aria-label={title}>
      <ProjectOverviewSection.Header
        icon={icon}
        title={title}
        {...(shown.length > 0 ? { count: hasMore ? `${shown.length}+` : shown.length } : {})}
        action={
          shown.length > 0 ? (
            <Button size="xs" variant="ghost-muted" onClick={onViewAll}>
              <T>View all</T>
              <ArrowRightIcon aria-hidden />
            </Button>
          ) : null
        }
      />
      {shown.length > 0 ? (
        <ul className="flex max-h-[max(6rem,calc(50dvh-12rem))] flex-col overflow-y-auto px-1 pb-1">
          {shown.map((entry) => (
            <li key={entry.url}>
              <PullRequestSummaryRow
                entry={entry}
                pendingKind={tasks.pending?.url === entry.url ? tasks.pending.kind : null}
                busy={tasks.pending !== null}
                disabledReason={tasks.disabledReason}
                onStart={(kind) => void tasks.start(entry, kind)}
                {...(onOpenPullRequest === undefined
                  ? {}
                  : { onOpen: () => onOpenPullRequest(entry) })}
              />
            </li>
          ))}
        </ul>
      ) : disconnected ? (
        <ProjectOverviewSection.Note>
          <span className="min-w-0 truncate">
            {providers[0]?.detail ??
              gt(
                "Connect {host} to see this project's open {term, select, mr {merge requests} cr {change requests} other {pull requests}}.",
                {
                  host: providers[0]?.host ?? "",
                  term,
                },
              )}
          </span>
          <span className="ml-auto shrink-0">
            <Button size="xs" variant="ghost-muted" onClick={onOpenSettings}>
              <T>Settings</T>
            </Button>
          </span>
        </ProjectOverviewSection.Note>
      ) : failure !== null ? (
        <ProjectOverviewSection.Note>
          <span className="min-w-0 truncate">{failure}</span>
          <span className="ml-auto shrink-0">
            <Button size="xs" variant="ghost-muted" onClick={onRetry}>
              <T>Retry</T>
            </Button>
          </span>
        </ProjectOverviewSection.Note>
      ) : (
        <ProjectOverviewSection.Note>
          {gt(
            "No open {term, select, mr {merge requests} cr {change requests} other {pull requests}}.",
            { term },
          )}
        </ProjectOverviewSection.Note>
      )}
    </ProjectOverviewSection.Root>
  );
}

function PullRequestSummaryRow({
  entry,
  pendingKind,
  busy,
  disabledReason,
  onStart,
  onOpen,
}: {
  entry: EnvironmentPullRequestEntry;
  pendingKind: PullRequestTaskKind | null;
  busy: boolean;
  disabledReason: string | null;
  onStart: (kind: PullRequestTaskKind) => void;
  onOpen?: () => void;
}) {
  const gt = useGT();
  const term = changeRequestTermKind(sourceControlClients.get(entry.provider).changeRequest);
  const reviewTitle = pullRequestTaskThreadTitle(entry.number, "review");
  const feedbackTitle = pullRequestTaskThreadTitle(entry.number, "address-feedback");
  const actionsDisabled = busy || disabledReason !== null;
  return (
    <Menu>
      <MenuTrigger
        render={
          <button
            type="button"
            aria-busy={pendingKind !== null || undefined}
            className={cn(
              PULL_REQUEST_ROW_CLASS,
              "cursor-pointer px-2 py-1.5 transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring data-popup-open:bg-accent",
            )}
          />
        }
      >
        {pendingKind === null ? (
          <PullRequestRowGlyph
            state={entry.state}
            isDraft={entry.isDraft}
            mergeability={entry.mergeability}
            baseBranch={entry.baseBranch}
            className="mt-0.75 self-start"
          />
        ) : (
          <span className="mt-0.75 flex w-4 shrink-0 justify-center self-start">
            <Spinner size="sm" tone="muted" />
          </span>
        )}
        <PullRequestRowLines
          number={<span className={PULL_REQUEST_ROW_NUMBER_CLASS}>#{entry.number}</span>}
          title={entry.title}
          signals={
            <>
              {entry.checksState === undefined ? null : (
                <PullRequestChecksStateGlyph state={entry.checksState} />
              )}
              {entry.reviewDecision === undefined ? null : (
                <PullRequestReviewDecisionGlyph decision={entry.reviewDecision} />
              )}
            </>
          }
          meta={
            <PullRequestRowAuthor
              actor={entry.author}
              className="min-w-3.5 max-w-40"
              labelClassName="truncate"
            />
          }
          updatedAt={entry.updatedAt}
        />
      </MenuTrigger>
      <MenuPopup align="start" side="bottom" className="max-w-80">
        <MenuItem disabled={actionsDisabled} onClick={() => onStart("review")}>
          <ScanSearchIcon className="mt-1 size-3.5 shrink-0 self-start" />
          <span className="flex min-w-0 flex-col">
            <span>{pendingKind === "review" ? gt("Preparing...") : gt("Review")}</span>
            <span className="text-muted-foreground text-xs">
              {disabledReason ??
                gt(
                  "Checks out #{number} in its own worktree and reviews it in {title}, without changing code.",
                  { number: entry.number, title: reviewTitle },
                )}
            </span>
          </span>
        </MenuItem>
        <MenuItem disabled={actionsDisabled} onClick={() => onStart("address-feedback")}>
          <WrenchIcon className="mt-1 size-3.5 shrink-0 self-start" />
          <span className="flex min-w-0 flex-col">
            <span>
              {pendingKind === "address-feedback" ? gt("Preparing...") : gt("Address feedback")}
            </span>
            <span className="text-muted-foreground text-xs">
              {disabledReason ??
                gt(
                  "Checks out #{number} in its own worktree and fixes its review feedback and failing checks in {title}.",
                  { number: entry.number, title: feedbackTitle },
                )}
            </span>
          </span>
        </MenuItem>
        {onOpen === undefined ? null : (
          <>
            <MenuSeparator />
            <MenuItem onClick={onOpen}>
              <PanelRightIcon className="size-3.5" />
              {gt(
                "Open {term, select, mr {merge request} cr {change request} other {pull request}}",
                { term },
              )}
            </MenuItem>
          </>
        )}
      </MenuPopup>
    </Menu>
  );
}
