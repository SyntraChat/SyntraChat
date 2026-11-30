// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { Modal, Palette } from "./AccountDialogs";
import type { Account } from "../api";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const personal: Account = {
  id: "personal",
  name: "Discord Personal",
  serviceId: "discord",
  url: "https://discord.com/app",
  zoom: 1,
  color: null,
  details: { workspaceId: null, folder: "Friends", pinned: false, image: null },
};
const work: Account = {
  ...personal,
  id: "work-account",
  name: "Discord Work",
  details: {
    ...personal.details,
    workspaceId: "work",
    folder: "Team",
    pinned: true,
  },
};
function setup(busy = false) {
  const props = {
    accounts: [personal, work],
    workspaces: [{ id: "work", name: "Office" }],
    busy,
    choose: vi.fn(),
    appearance: vi.fn(),
    add: vi.fn(),
  };
  render(<Palette {...props} />);
  return {
    ...props,
    user: userEvent.setup(),
    input: screen.getByRole("combobox"),
  };
}

it("focuses search after the native dialog chooses its initial focus", () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
    this.querySelector("button")?.focus();
  };
  HTMLDialogElement.prototype.close = () => {};
  render(
    <Modal title="Quick switch" onClose={vi.fn()}>
      <Palette
        accounts={[personal]}
        workspaces={[]}
        busy={false}
        choose={vi.fn()}
        appearance={vi.fn()}
        add={vi.fn()}
      />
    </Modal>,
  );
  expect(document.activeElement).toBe(screen.getByRole("combobox"));
});

it("starts with pinned accounts, wraps arrow selection and opens the chosen result", async () => {
  const { user, input, choose, add } = setup();
  expect(screen.getAllByRole("option")[0]?.getAttribute("aria-selected")).toBe(
    "true",
  );
  expect(screen.getAllByRole("option")[0]?.textContent).toContain(
    "Discord Work",
  );
  await user.type(input, "{ArrowUp}{Enter}");
  expect(add).toHaveBeenCalledOnce();
  await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
  expect(choose).toHaveBeenCalledWith(personal);
  expect(input.getAttribute("aria-activedescendant")).toBe(
    screen.getByRole("option", { name: /Discord Personal/ }).id,
  );
});

it("searches workspace and folder context, resets selection, and reports no matches", async () => {
  const { user, input, choose } = setup();
  await user.type(input, "{ArrowDown}  office  ");
  expect(screen.getAllByRole("option")).toHaveLength(1);
  await user.keyboard("{Enter}");
  expect(choose).toHaveBeenCalledWith(work);
  await user.clear(input);
  await user.type(input, "friends");
  expect(screen.getByRole("option").textContent).toContain("Discord Personal");
  await user.clear(input);
  await user.type(input, "unmatched");
  expect(screen.queryByRole("option")).toBeNull();
  expect(screen.getByRole("status").textContent).toContain(
    "No accounts or actions match",
  );
  await user.keyboard("{Enter}");
  expect(choose).toHaveBeenCalledOnce();
});

it("blocks account and command execution while an operation is pending", async () => {
  const { user, input, choose, appearance, add } = setup(true);
  await user.type(input, "{Enter}{ArrowUp}{Enter}");
  for (const action of [choose, appearance, add])
    expect(action).not.toHaveBeenCalled();
  expect(
    screen
      .getAllByRole("option")
      .every((option) => option.hasAttribute("disabled")),
  ).toBe(true);
});

it("does not open a result when Enter confirms composed text", () => {
  const { input, choose, appearance, add } = setup();
  fireEvent.keyDown(input, { key: "Enter", isComposing: true });
  for (const action of [choose, appearance, add])
    expect(action).not.toHaveBeenCalled();
});

it("exposes an accessible keyboard combobox and result list", async () => {
  setup();
  const result = await axe.run(document.body, {
    rules: { "color-contrast": { enabled: false }, region: { enabled: false } },
  });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});
