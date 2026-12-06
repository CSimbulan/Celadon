"use client";

import { GROUP_NAME_MAX, groupNameError, sortGroups } from "@/lib/groups";
import { nameKey } from "@/lib/names";
import type { Group } from "./Groups";
import { TextField } from "./TextField";

/** The Group dropdown's value for "make a new group" (otherwise a group id, or "" for none). */
export const NEW_GROUP = "__new__";

export const dialogSelectClass =
  // White, list included, like the text boxes beside it (other dropdowns stay sage).
  "white-options border-border bg-field focus:border-brand-text focus:ring-brand/30 rounded-lg border px-3 py-2.5 text-base outline-none focus:ring-2 sm:text-sm";

/** A new group name's problem, if it's being made: blank, too long, or already taken. */
export function newGroupProblem(name: string, groups: readonly Group[]): string | null {
  const problem = groupNameError(name);
  if (problem) return problem;
  const key = nameKey(name);
  return groups.some((g) => nameKey(g.name) === key)
    ? "A group with that name already exists"
    : null;
}

/** The group choice as mutation variables (`groupId` or `newGroupName`). */
export function groupVariables(group: string, newGroupName: string) {
  const making = group === NEW_GROUP;
  return {
    groupId: group && !making ? group : null,
    newGroupName: making ? newGroupName.trim() : null,
  };
}

/**
 * The Group dropdown of Add Account and Create Bulk Accounts: No Group, the owner's groups or
 * New Group, which shows a New Group Name box across both columns.
 */
export function GroupChoiceFields({
  id,
  groups,
  group,
  onGroup,
  newGroupName,
  onNewGroupName,
  problem,
  help,
  focusNewName = true,
}: {
  id: string;
  groups: readonly Group[];
  group: string;
  onGroup: (group: string) => void;
  newGroupName: string;
  onNewGroupName: (name: string) => void;
  problem?: string;
  /** Under New Group Name when there's no problem. */
  help: string;
  /** Focus New Group Name when it appears (not when the dialog opens with it). */
  focusNewName?: boolean;
}) {
  return (
    <>
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-sm font-medium">
          Group
        </label>
        <select
          id={id}
          value={group}
          onChange={(e) => onGroup(e.target.value)}
          className={dialogSelectClass}
        >
          <option value="">No Group</option>
          {sortGroups(groups).map((g) => (
            <option key={g.id} value={g.id}>
              {g.favorite ? `★ ${g.name}` : g.name}
            </option>
          ))}
          <option value={NEW_GROUP}>New Group</option>
        </select>
      </div>
      {group === NEW_GROUP && (
        <div className="sm:col-span-2">
          <TextField
            label="New Group Name"
            value={newGroupName}
            onChange={(e) => onNewGroupName(e.target.value)}
            maxLength={GROUP_NAME_MAX}
            autoFocus={focusNewName}
            aria-invalid={!!problem}
            help={problem ? <span className="text-danger-text">{problem}</span> : help}
          />
        </div>
      )}
    </>
  );
}
