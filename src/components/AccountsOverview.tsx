import { useId, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  MoreHorizontal,
  Plus,
  Search,
} from "lucide-react";
import { AccountIcon } from "./AccountIcon";
import { workspaceAccounts } from "../workspaces";
import { type Account, type Snapshot } from "../api";
import { accountLoadLabel } from "../loadState";

type Props = {
  data?: Snapshot;
  busy: boolean;
  setAdding: (v: boolean) => void;
  showMenu: (id: string) => void;
  run: (operation: () => Promise<void>) => Promise<void>;
  openAccount: (id: string) => Promise<void>;
};
export function AccountsOverview({
  data,
  busy,
  setAdding,
  showMenu,
  run,
  openAccount,
}: Props) {
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const groupId = useId();
  const searching = !!query.trim();
  const accounts = data ? workspaceAccounts(data.settings) : [];
  const filtered = accounts.filter((a) =>
    `${a.name} ${a.serviceId} ${a.details.folder}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  filtered.sort((a, b) => a.details.folder.localeCompare(b.details.folder));
  const groups = new Map<string, Account[]>();
  for (const account of filtered) {
    const group = groups.get(account.details.folder) ?? [];
    group.push(account);
    groups.set(account.details.folder, group);
  }
  return (
    <>
      <div className="account-toolbar">
        <label className="filter">
          <Search size={15} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find an account"
            aria-label="Find an account"
          />
        </label>
        <button
          className="primary"
          onClick={() => setAdding(true)}
          disabled={!data || busy}
        >
          <Plus size={15} /> Add account
        </button>
      </div>
      <div className="account-list">
        {[...groups].map(([folder, members], groupIndex) => {
          const key = `${data?.settings.activeWorkspace ?? "all"}:${folder}`;
          const expanded = searching || !collapsed.has(key);
          const id = `${groupId}-${groupIndex}`;
          return (
            <div key={folder}>
              {folder && (
                <button
                  className="folder-label"
                  aria-expanded={expanded}
                  aria-controls={id}
                  disabled={searching}
                  title={
                    searching ? "Clear search to collapse folders" : undefined
                  }
                  onClick={() =>
                    setCollapsed((previous) => {
                      const next = new Set(previous);
                      if (next.has(key)) next.delete(key);
                      else next.add(key);
                      return next;
                    })
                  }
                >
                  {expanded ? (
                    <ChevronDown size={13} />
                  ) : (
                    <ChevronRight size={13} />
                  )}
                  {folder} <span>{members.length}</span>
                </button>
              )}
              <div id={id} hidden={!!folder && !expanded}>
                {members.map((account) => {
                  const open = data?.openAccounts.includes(account.id);
                  return (
                    <div key={account.id}>
                      <article className="account-row">
                        <span
                          className="account-icon"
                          aria-hidden="true"
                          style={
                            account.color ? { color: account.color } : undefined
                          }
                        >
                          <AccountIcon account={account} />
                        </span>
                        <div className="account-label">
                          <h2>
                            {account.details.pinned && (
                              <span title="Pinned" aria-hidden="true">
                                ◆{" "}
                              </span>
                            )}
                            {account.name}
                          </h2>
                          <small>
                            {account.serviceId === "custom"
                              ? new URL(account.url).hostname
                              : data?.services.find(
                                  (service) => service.id === account.serviceId,
                                )?.name}
                            {open && data
                              ? ` · ${accountLoadLabel(data, account.id)}`
                              : ""}
                          </small>
                        </div>
                        <button
                          className="open-account"
                          disabled={busy}
                          onClick={() =>
                            void run(() => openAccount(account.id))
                          }
                        >
                          Open account <ArrowRight size={14} />
                        </button>
                        <button
                          className="account-options"
                          aria-label={`Options for ${account.name}`}
                          title="Account options"
                          disabled={busy}
                          onClick={() => showMenu(account.id)}
                        >
                          <MoreHorizontal size={18} />
                        </button>
                      </article>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      {!accounts.length && (
        <div className="empty-state">
          <h1>Add your first account</h1>
          <p>Choose a service using the + button.</p>
        </div>
      )}
      {searching && !filtered.length && (
        <p role="status">No accounts match “{query}”.</p>
      )}
      <p className="preview-note">
        Preview: calls and downloads are not available yet.
      </p>
    </>
  );
}
