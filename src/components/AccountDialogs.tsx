import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowUpRight,
  Command,
  Plus,
  Search,
  Settings2,
  X,
} from "lucide-react";
import type { Account, AccountDetails, Snapshot, Workspace } from "../api";
import { AccountIcon } from "./AccountIcon";
import { accountImage } from "../workspaces";
import { zoomSteps } from "../tabs";

export function AccountForm({
  data,
  account,
  busy,
  onSave,
}: {
  data?: Snapshot;
  account?: Account;
  busy: boolean;
  onSave: (
    service: string,
    name: string,
    url: string,
    zoom: number,
    details: AccountDetails,
  ) => void;
}) {
  const [service, setService] = useState(account?.serviceId ?? "discord");
  const [details, setDetails] = useState<AccountDetails>(
    account?.details ?? {
      workspaceId: data?.settings.activeWorkspace ?? null,
      folder: "",
      pinned: false,
      image: null,
    },
  );
  const [imageError, setImageError] = useState("");
  const [converting, setConverting] = useState(false);
  return (
    <form
      className="account-form"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        onSave(
          service,
          String(form.get("name")),
          String(form.get("url") ?? ""),
          Number(form.get("zoom") ?? 1),
          details,
        );
      }}
    >
      {!account && (
        <label>
          Service
          <select value={service} onChange={(e) => setService(e.target.value)}>
            {data?.services.map((s) => (
              <option value={s.id} key={s.id}>
                {s.name}
              </option>
            ))}
            <option value="custom">Custom HTTPS website</option>
          </select>
        </label>
      )}
      <label>
        Account label
        <input
          name="name"
          defaultValue={account?.name}
          placeholder="e.g. Discord · Personal"
          required
          maxLength={80}
        />
      </label>
      {(service === "custom" ||
        data?.services.find((s) => s.id === service)?.requiresUrl) &&
        !account && (
          <label>
            Website URL
            <input
              name="url"
              type="url"
              placeholder="https://example.com"
              required
              pattern="https://.*"
              defaultValue={
                data?.services.find((s) => s.id === service)?.url ?? ""
              }
              key={service}
            />
          </label>
        )}
      <div className="preference-grid">
        <label>
          Workspace
          <select
            value={details.workspaceId ?? ""}
            onChange={(e) =>
              setDetails({ ...details, workspaceId: e.target.value || null })
            }
          >
            <option value="">Unassigned</option>
            {data?.settings.workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Folder
          <input
            value={details.folder}
            maxLength={80}
            placeholder="e.g. Friends"
            onChange={(e) => setDetails({ ...details, folder: e.target.value })}
          />
        </label>
      </div>
      <label className="check-label">
        <input
          type="checkbox"
          checked={details.pinned}
          onChange={(e) => setDetails({ ...details, pinned: e.target.checked })}
        />
        Pin this account
      </label>
      <div className="account-image-editor">
        {details.image && <img src={details.image} alt="Account preview" />}
        <label>
          Account image
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={converting}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setConverting(true);
              setImageError("");
              void accountImage(file)
                .then((image) =>
                  setDetails((current) => ({ ...current, image })),
                )
                .catch((e) => setImageError(String(e)))
                .finally(() => setConverting(false));
            }}
          />
        </label>
        {details.image && (
          <button
            type="button"
            onClick={() => setDetails({ ...details, image: null })}
          >
            Use service icon
          </button>
        )}
      </div>
      {imageError && <p role="alert">{imageError}</p>}
      {account && (
        <label>
          Zoom
          <select name="zoom" defaultValue={account.zoom}>
            {[...new Set([...zoomSteps, account.zoom])]
              .sort((a, b) => a - b)
              .map((z) => (
                <option value={z} key={z}>
                  {Math.round(z * 100)}%
                </option>
              ))}
          </select>
        </label>
      )}
      <p className="form-note">
        Each account gets a separate persistent browser profile. Only
        same-origin navigation is allowed. Sign-in redirects may be blocked.
        Media and downloads are disabled in this preview.
      </p>
      <button
        className="primary"
        disabled={busy || !data || converting}
        type="submit"
      >
        {account ? "Save account" : "Create account"}
      </button>
    </form>
  );
}

export function Modal({
  title,
  onClose,
  children,
  error,
}: {
  error?: string;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="modal-title">
        <h2 id={titleId}>{title}</h2>
        <button onClick={onClose} aria-label="Close dialog">
          <X size={19} />
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {children}
    </dialog>
  );
}

export function Palette({
  accounts,
  workspaces,
  busy,
  choose,
  appearance,
  add,
}: {
  accounts: Account[];
  workspaces: Workspace[];
  busy: boolean;
  choose: (a: Account) => void;
  appearance: () => void;
  add: () => void;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const listId = useId();
  const normalized = query.trim().toLowerCase();
  const results = [
    ...[...accounts]
      .sort((a, b) => Number(b.details.pinned) - Number(a.details.pinned))
      .map((a) => {
        const workspace = workspaces.find(
          (w) => w.id === a.details.workspaceId,
        )?.name;
        const context = [workspace, a.details.folder, a.serviceId]
          .filter(Boolean)
          .join(" · ");
        return {
          id: a.id,
          label: a.name,
          context,
          icon: <AccountIcon account={a} />,
          run: () => choose(a),
        };
      }),
    {
      id: "settings",
      label: "Appearance settings",
      context: "",
      icon: <Settings2 size={16} />,
      run: appearance,
    },
    {
      id: "add",
      label: "Add account",
      context: "",
      icon: <Plus size={16} />,
      run: add,
    },
  ].filter((item) =>
    `${item.label} ${item.context}`.toLowerCase().includes(normalized),
  );
  const index = Math.min(selected, Math.max(0, results.length - 1));
  useEffect(() => {
    document
      .getElementById(`${listId}-${index}`)
      ?.scrollIntoView?.({ block: "nearest" });
  }, [listId, index, normalized]);
  return (
    <div className="palette">
      <label>
        <Search size={18} />
        <input
          autoFocus
          data-autofocus
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-controls={listId}
          aria-activedescendant={
            results.length ? `${listId}-${index}` : undefined
          }
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelected(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || !results.length) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setSelected(
                (index + (e.key === "ArrowDown" ? 1 : results.length - 1)) %
                  results.length,
              );
            }
            if (e.key === "Enter") {
              e.preventDefault();
              if (!busy) results[index]?.run();
            }
          }}
          placeholder="Search accounts and actions…"
          aria-label="Search commands"
        />
      </label>
      <div
        className="palette-results"
        id={listId}
        role="listbox"
        aria-label="Accounts and actions"
        aria-busy={busy}
      >
        {results.map((item, n) => (
          <button
            key={item.id}
            id={`${listId}-${n}`}
            role="option"
            aria-selected={n === index}
            tabIndex={-1}
            disabled={busy}
            onClick={item.run}
            onMouseDown={(e) => e.preventDefault()}
          >
            <span className="palette-icon" aria-hidden="true">
              {item.icon}
            </span>
            <span className="palette-label">
              {item.label}
              {item.context && <small>{item.context}</small>}
            </span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </button>
        ))}
      </div>
      {!results.length && (
        <p role="status">No accounts or actions match “{query.trim()}”.</p>
      )}
      <small>
        <Command size={12} /> ↑↓ to select · Enter to open · Escape to close
      </small>
    </div>
  );
}
