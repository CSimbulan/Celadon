import { ApolloClient, ApolloLink, InMemoryCache } from "@apollo/client";
import { parse } from "graphql";
import { Observable, of } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pageQueries, type Answer } from "../page-queries";
import { NoteTagsQuery, SideNavQuery } from "../operations";
import { answerFromPage, askAfterEdits, editedDuringLoad } from "./client";

// How the browser uses the data sent along with a page, and asks for the rest.

// Not a gql`` tag: codegen checks those against the real API, which has no such edit.
const EDIT = parse("mutation Edit { edit }");
const tags = (name: string) => ({
  me: {
    __typename: "User",
    id: "u",
    noteTags: [{ __typename: "NoteTag", id: "t", name, color: "#112233" }],
  },
});

/** The API: answers questions with "from the API", and edits when `finishEdit` is called. */
function fakeApi() {
  const asked: string[] = [];
  let finishEdit = () => {};
  const link = new ApolloLink((operation) => {
    asked.push(operation.operationName!);
    if (operation.operationName !== "Edit") return of({ data: tags("from the API") });
    return new Observable((observer) => {
      finishEdit = () => {
        observer.next({ data: { edit: true } });
        observer.complete();
      };
    });
  });
  return { asked, link, finishEdit: () => finishEdit() };
}

const clientWith = (...links: ApolloLink[]) =>
  new ApolloClient({ link: ApolloLink.from(links), cache: new InMemoryCache() });

describe("answerFromPage", () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ["setTimeout"] }));
  afterEach(() => void vi.useRealTimers());

  /** /tags, whose answers are the side nav's (failed) and the tags. */
  const page = (answer: Promise<Answer>) => {
    expect(pageQueries("/tags").map((q) => q.query)).toEqual([SideNavQuery, NoteTagsQuery]);
    return answerFromPage({
      path: "/tags",
      hiddenSections: [],
      answers: [Promise.resolve(null), answer],
    });
  };
  const nameOf = async (client: ApolloClient) =>
    (await client.query({ query: NoteTagsQuery, fetchPolicy: "network-only" })).data!.me
      .noteTags[0]!.name;

  it("answers a page's question once, without asking the API", async () => {
    const api = fakeApi();
    const client = clientWith(
      page(Promise.resolve(JSON.stringify(tags("from the page")))),
      api.link,
    );
    expect(await nameOf(client)).toBe("from the page");
    expect(api.asked).toEqual([]);
    // Asked again (a refresh), it's the API's turn.
    expect(await nameOf(client)).toBe("from the API");
  });

  it("takes the kind of promise React passes to the page, whose `then` returns nothing", async () => {
    const answer = {
      then: (done: (data: Answer) => void) => void done(JSON.stringify(tags("from the page"))),
    };
    const api = fakeApi();
    const client = clientWith(page(answer as unknown as Promise<Answer>), api.link);
    expect(await nameOf(client)).toBe("from the page");
    expect(api.asked).toEqual([]);
  });

  it("asks the API when the server couldn't answer", async () => {
    const api = fakeApi();
    expect(await nameOf(clientWith(page(Promise.resolve(null)), api.link))).toBe("from the API");
  });

  it("doesn't use an answer from before an edit, or an old one", async () => {
    const api = fakeApi();
    const edited = clientWith(
      page(Promise.resolve(JSON.stringify(tags("from the page")))),
      api.link,
    );
    void edited.mutate({ mutation: EDIT });
    expect(await nameOf(edited)).toBe("from the API");
    api.finishEdit();

    const old = clientWith(page(Promise.resolve(JSON.stringify(tags("from the page")))), api.link);
    vi.advanceTimersByTime(60_000);
    expect(await nameOf(old)).toBe("from the API");
  });
});

describe("askAfterEdits", () => {
  it("holds questions back until the edits on their way are saved", async () => {
    const api = fakeApi();
    const client = clientWith(askAfterEdits(), api.link);
    const edit = client.mutate({ mutation: EDIT });
    await vi.waitFor(() => expect(api.asked).toEqual(["Edit"]));
    const question = client.query({ query: NoteTagsQuery });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(api.asked).toEqual(["Edit"]);

    api.finishEdit();
    await Promise.all([edit, question]);
    expect(api.asked).toEqual(["Edit", "NoteTags"]);
    // Nothing being saved: asked straight away.
    await client.query({ query: NoteTagsQuery, fetchPolicy: "network-only" });
    expect(api.asked).toHaveLength(3);
  });
});

describe("editedDuringLoad", () => {
  beforeEach(() => {
    const saved = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
    });
    vi.useFakeTimers({ toFake: ["Date"], now: 1_000_000 });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("is true for a page that started loading while an edit was being saved", async () => {
    expect(editedDuringLoad(1_000_000)).toBe(false);
    const api = fakeApi();
    const edit = clientWith(askAfterEdits(), api.link).mutate({ mutation: EDIT });
    await vi.waitFor(() => expect(api.asked).toEqual(["Edit"]));
    // A refresh right away: the edit isn't saved yet.
    expect(editedDuringLoad(1_000_050)).toBe(true);

    vi.setSystemTime(1_000_500);
    api.finishEdit();
    await edit;
    // It was saved while that page was loading; a page loaded after that has the new value.
    expect(editedDuringLoad(1_000_050)).toBe(true);
    expect(editedDuringLoad(1_000_501)).toBe(false);
  });

  it("gives an edit that got no answer half a minute, whatever is saved after it", async () => {
    const api = fakeApi();
    const link = askAfterEdits();
    const lost = new ApolloLink(() => new Observable((o) => o.error(new Error("offline"))));
    await expect(clientWith(link, lost).mutate({ mutation: EDIT })).rejects.toThrow("offline");
    const edit = clientWith(link, api.link).mutate({ mutation: EDIT });
    await vi.waitFor(() => expect(api.asked).toEqual(["Edit"]));
    api.finishEdit();
    await edit;
    expect(editedDuringLoad(1_029_000)).toBe(true);
    expect(editedDuringLoad(1_031_000)).toBe(false);
  });

  it("is false when the browser has no storage", () => {
    vi.stubGlobal("localStorage", undefined);
    expect(editedDuringLoad(0)).toBe(false);
  });
});
