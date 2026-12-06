"use client";

// Editing account groups, on the General tab only: the Group section of each row's menu, the New Group
// dialog it opens, and Manage Groups (names, colors, tags, favorites, deleting).

import { MenuHeading, MenuItem, MenuSection } from "@headlessui/react";
import { useMutation } from "@apollo/client/react";
import { Check, Plus, Star, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  cleanTags,
  GROUP_COLOR_INFO,
  GROUP_COLORS,
  GROUP_NAME_MAX,
  GROUP_TAG_MAX,
  GROUP_TAGS_MAX,
  groupNameError,
  sortGroups,
  type GroupColor,
} from "@/lib/groups";
import { nameKey } from "@/lib/names";
import {
  CreateGroupMutation,
  DeleteGroupMutation,
  SetAccountGroupMutation,
  UpdateGroupMutation,
} from "../operations";
import { manageGroupsHelp, newGroupHelp } from "../help/accounts";
import { ConfirmDelete, Dialog } from "./Dialog";
import { EditableCell } from "./EditableCell";
import {
  FavoriteStar,
  GROUP_BORDER,
  GroupChip,
  groupBorderVar,
  type Group,
  type GroupInfo,
} from "./Groups";
import { TextField } from "./TextField";
import { Alert, button } from "./ui";

const menuItemClass = "flex w-full items-center gap-2 rounded-md px-3 py-2 data-focus:bg-highlight";

/**
 * The Group section of an account row's menu: No Group, the groups (favorites first), or New
 * Group. The account's group has a check mark.
 */
export function GroupMenuSection({
  accountId,
  accountName,
  groupId,
  groups,
  onNewGroup,
  onProblem,
}: {
  accountId: string;
  accountName: string;
  groupId: string | null;
  groups: readonly Group[];
  onNewGroup: () => void;
  onProblem: (message: string | null) => void;
}) {
  const [setGroup] = useMutation(SetAccountGroupMutation);

  function pick(next: string | null) {
    if (next === groupId) return;
    onProblem(null);
    setGroup({
      variables: { accountId, groupId: next },
      optimisticResponse: {
        setAccountGroup: { __typename: "GoAccount", id: accountId, groupId: next },
      },
    }).catch((err: Error) => onProblem(`Couldn't change ${accountName}'s group: ${err.message}`));
  }

  const option = (id: string | null, label: string, favorite = false) => {
    const current = id === groupId;
    return (
      <MenuItem key={id ?? ""}>
        <button type="button" onClick={() => pick(id)} className={menuItemClass}>
          <span className="inline-flex w-4 shrink-0 justify-center">
            {current && <Check size={14} aria-hidden />}
          </span>
          <span className="min-w-0 flex-1 truncate text-left">{label}</span>
          {favorite && <FavoriteStar size={13} />}
          {current && <span className="sr-only">(current)</span>}
        </button>
      </MenuItem>
    );
  };

  return (
    <MenuSection>
      <MenuHeading className="text-muted px-3 pt-2 pb-1 text-xs font-semibold">Group</MenuHeading>
      {option(null, "No Group")}
      {sortGroups(groups).map((g) => option(g.id, g.name, g.favorite))}
      <MenuItem>
        <button type="button" onClick={onNewGroup} className={menuItemClass}>
          <span className="inline-flex w-4 shrink-0 justify-center">
            <Plus size={14} aria-hidden />
          </span>
          New Group
        </button>
      </MenuItem>
    </MenuSection>
  );
}

/** Name a new group; when `accountId` is given, that account joins it. */
export function NewGroupDialog({
  open,
  account,
  onClose,
}: {
  open: boolean;
  account?: { id: string; name: string } | null;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [createGroup, { loading }] = useMutation(CreateGroupMutation);
  const [setGroup] = useMutation(SetAccountGroupMutation);

  function close() {
    setName("");
    setProblem(null);
    onClose();
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const error = groupNameError(name);
    if (error) return setProblem(error);
    try {
      const { data } = await createGroup({ variables: { input: { name: name.trim() } } });
      const created = data?.createGroup.groups.find((g) => nameKey(g.name) === nameKey(name));
      if (account && created) {
        await setGroup({ variables: { accountId: account.id, groupId: created.id } });
      }
      close();
    } catch (err) {
      setProblem((err as Error).message);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title="New Group"
      help={newGroupHelp}
      actions={
        <>
          <button type="button" className={button.cancel} onClick={close}>
            Cancel
          </button>
          <button type="submit" form="new-group" className={button.save} disabled={loading}>
            Create Group
          </button>
        </>
      }
    >
      <form id="new-group" onSubmit={submit} className="flex flex-col gap-3">
        <TextField
          label="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={GROUP_NAME_MAX}
          autoFocus
          help={account ? `${account.name} joins the new group.` : undefined}
        />
        {problem && <Alert tone="error">{problem}</Alert>}
      </form>
    </Dialog>
  );
}

/** Every group, edited in place (it saves as you go, so it has only an Exit button). */
export function ManageGroupsDialog({
  open,
  groups,
  accounts,
  infoOf,
  onClose,
}: {
  open: boolean;
  groups: readonly Group[];
  accounts: readonly { groupId: string | null }[];
  infoOf: (groupId: string) => GroupInfo | undefined;
  onClose: () => void;
}) {
  const [problem, setProblem] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [toDelete, setToDelete] = useState<Group | null>(null);
  const [createGroup, creating] = useMutation(CreateGroupMutation);
  const [deleteGroup, deleting] = useMutation(DeleteGroupMutation);

  function close() {
    setProblem(null);
    setNewName("");
    onClose();
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    const error = groupNameError(newName);
    if (error) return setProblem(error);
    setProblem(null);
    try {
      await createGroup({ variables: { input: { name: newName.trim() } } });
      setNewName("");
    } catch (err) {
      setProblem((err as Error).message);
    }
  }

  return (
    <>
      <Dialog
        open={open && !toDelete}
        onClose={close}
        title="Manage Groups"
        help={manageGroupsHelp}
        wide
        actions={
          <button type="button" className={button.cancel} onClick={close}>
            Exit
          </button>
        }
      >
        <div className="flex flex-col gap-4">
          <form onSubmit={create} className="flex flex-wrap items-end gap-2">
            <TextField
              label="New Group"
              className="min-w-48 flex-1"
              placeholder="Group name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              maxLength={GROUP_NAME_MAX}
            />
            <button type="submit" className={button.save} disabled={creating.loading}>
              <Plus size={16} aria-hidden />
              Create Group
            </button>
          </form>
          {problem && <Alert tone="error">{problem}</Alert>}
          {groups.length === 0 ? (
            <p className="text-muted text-sm">
              No groups yet. Create one here, or pick New Group in an account&apos;s menu.
            </p>
          ) : (
            <ul className="flex flex-col gap-3" aria-label="Groups">
              {sortGroups(groups).map((g) => (
                <GroupEditor
                  key={g.id}
                  group={g}
                  info={infoOf(g.id)}
                  members={accounts.filter((a) => a.groupId === g.id).length}
                  onProblem={setProblem}
                  onDelete={() => setToDelete(g)}
                />
              ))}
            </ul>
          )}
        </div>
      </Dialog>
      <ConfirmDelete
        open={!!toDelete}
        title={`Delete ${toDelete?.name ?? "Group"}?`}
        busy={deleting.loading}
        onCancel={() => setToDelete(null)}
        onDelete={() => {
          const group = toDelete!;
          deleteGroup({ variables: { id: group.id } })
            .catch((err: Error) => setProblem(`Couldn't delete ${group.name}: ${err.message}`))
            .finally(() => setToDelete(null));
        }}
      >
        Its accounts stay, in no group. Its tags and color are lost.
      </ConfirmDelete>
    </>
  );
}

function GroupEditor({
  group,
  info,
  members,
  onProblem,
  onDelete,
}: {
  group: Group;
  info: GroupInfo | undefined;
  members: number;
  onProblem: (message: string | null) => void;
  onDelete: () => void;
}) {
  const [update] = useMutation(UpdateGroupMutation);
  const [tagDraft, setTagDraft] = useState("");

  function save(input: {
    name?: string;
    tags?: string[];
    favorite?: boolean;
    color?: GroupColor | null;
  }) {
    onProblem(null);
    update({
      variables: { id: group.id, input },
      optimisticResponse: { updateGroup: { ...group, ...input } },
    }).catch((err: Error) => onProblem(`Couldn't save ${group.name}: ${err.message}`));
  }

  function addTag() {
    const tag = tagDraft.trim();
    if (!tag) return;
    if (tag.length > GROUP_TAG_MAX) {
      onProblem(`Keep each tag to ${GROUP_TAG_MAX} characters`);
      return;
    }
    const tags = cleanTags([...group.tags, tag]);
    if (tags.length > GROUP_TAGS_MAX) {
      onProblem(`Use at most ${GROUP_TAGS_MAX} tags`);
      return;
    }
    save({ tags });
    setTagDraft("");
  }

  return (
    <li
      aria-label={group.name}
      className={
        "flex flex-col gap-2 rounded-xl p-3 " +
        (info?.color ? `border-2 ${GROUP_BORDER}` : "border-border border")
      }
      style={groupBorderVar(info?.color)}
    >
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={group.favorite}
          aria-label={`Favorite ${group.name}`}
          title="Favorite"
          onClick={() => save({ favorite: !group.favorite })}
          className="hover:bg-highlight grid size-8 shrink-0 place-items-center rounded-md"
        >
          {group.favorite ? (
            <FavoriteStar size={18} />
          ) : (
            <Star size={18} aria-hidden className="text-muted" />
          )}
        </button>
        <div className="min-w-40 flex-1">
          <EditableCell
            label={`Name for the ${group.name} group`}
            value={group.name}
            validate={groupNameError}
            onSave={(v) => save({ name: v.trim() })}
            maxLength={GROUP_NAME_MAX}
            display={<span className="font-semibold">{group.name}</span>}
          />
        </div>
        <span className="text-muted text-xs">
          {members} {members === 1 ? "account" : "accounts"}
        </span>
        {info && <GroupChip info={info} />}
        <button
          type="button"
          aria-label={`Delete ${group.name}`}
          title="Delete Group"
          onClick={onDelete}
          className="text-muted hover:text-danger-text grid size-8 shrink-0 place-items-center rounded-md"
        >
          <Trash2 size={16} aria-hidden />
        </button>
      </div>

      <fieldset className="flex flex-wrap items-center gap-1.5">
        <legend className="sr-only">Color for {group.name}</legend>
        <span className="text-muted mr-1 text-xs font-medium" aria-hidden>
          Color
        </span>
        <button
          type="button"
          aria-pressed={!group.color}
          onClick={() => save({ color: null })}
          className={
            "rounded-full border px-2 py-0.5 text-xs font-medium " +
            (!group.color
              ? "border-blue-text/40 bg-celadon-blue text-on-blue"
              : "border-border hover:bg-highlight")
          }
          title="Team color when every account is on one team, otherwise plain"
        >
          Default
        </button>
        {GROUP_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={group.color === c}
            aria-label={GROUP_COLOR_INFO[c].label}
            title={GROUP_COLOR_INFO[c].label}
            onClick={() => save({ color: c })}
            className={
              "size-6 rounded-full ring-offset-2 ring-offset-[var(--color-surface)] " +
              (group.color === c
                ? "ring-foreground ring-2"
                : "hover:ring-foreground/40 hover:ring-2")
            }
            style={{ background: GROUP_COLOR_INFO[c].background }}
          />
        ))}
      </fieldset>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-muted mr-1 text-xs font-medium">Tags</span>
        <ul className="contents" aria-label={`${group.name} tags`}>
          {group.tags.map((t) => (
            <li
              key={t}
              className="border-border inline-flex items-center gap-0.5 rounded-full border py-0.5 pr-0.5 pl-2 text-xs"
            >
              {t}
              <button
                type="button"
                aria-label={`Remove tag ${t}`}
                onClick={() => save({ tags: group.tags.filter((x) => x !== t) })}
                className="hover:bg-highlight grid size-4 place-items-center rounded-full"
              >
                <X size={11} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        {group.tags.length < GROUP_TAGS_MAX && (
          <input
            aria-label={`Add a tag to ${group.name}`}
            placeholder="Add tag"
            value={tagDraft}
            maxLength={GROUP_TAG_MAX}
            onChange={(e) => setTagDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addTag();
              }
            }}
            onBlur={addTag}
            className="border-border bg-field w-28 rounded-full border px-2 py-0.5 text-xs outline-none focus:border-brand-text"
          />
        )}
      </div>
    </li>
  );
}
