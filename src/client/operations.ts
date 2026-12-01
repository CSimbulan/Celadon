import { graphql } from "@/gql";

// Every GraphQL operation the browser sends. Run `npm run codegen` after changing any of them.

export const AccountFields = graphql(`
  fragment AccountFields on GoAccount {
    id
    name
    team
    level
    friendCode
    referralCode
    raidPasses
    remoteRaidPasses
    maxParticles
    position
  }
`);

export const NoteFields = graphql(`
  fragment NoteFields on Note {
    id
    accountId
    tab
    text
    priority
    done
    createdAt
  }
`);

/** The General tab: every account with its notes, and the notes feed. */
export const DashboardQuery = graphql(`
  query Dashboard {
    me {
      id
      accounts {
        ...AccountFields
        notes {
          ...NoteFields
        }
      }
      notes {
        ...NoteFields
      }
    }
  }
`);

export const CreateAccountMutation = graphql(`
  mutation CreateAccount($input: AccountInput!) {
    createAccount(input: $input) {
      id
      accounts {
        ...AccountFields
        notes {
          ...NoteFields
        }
      }
    }
  }
`);

export const UpdateAccountMutation = graphql(`
  mutation UpdateAccount($id: ID!, $input: AccountInput!) {
    updateAccount(id: $id, input: $input) {
      ...AccountFields
    }
  }
`);

export const MoveAccountMutation = graphql(`
  mutation MoveAccount($id: ID!, $beforeId: ID, $afterId: ID) {
    moveAccount(id: $id, beforeId: $beforeId, afterId: $afterId) {
      id
      accounts {
        ...AccountFields
      }
    }
  }
`);

export const DeleteAccountMutation = graphql(`
  mutation DeleteAccount($id: ID!) {
    deleteAccount(id: $id) {
      id
      accounts {
        ...AccountFields
      }
      notes {
        ...NoteFields
      }
    }
  }
`);

/** What a note change brings back: the account's notes and the whole feed. */
export const NoteChangeFields = graphql(`
  fragment NoteChangeFields on NoteChangePayload {
    account {
      id
      notes {
        ...NoteFields
      }
    }
    me {
      id
      notes {
        ...NoteFields
      }
    }
  }
`);

export const CreateNoteMutation = graphql(`
  mutation CreateNote($accountId: ID!, $tab: NoteTab!, $text: String!, $priority: NotePriority) {
    createNote(accountId: $accountId, tab: $tab, text: $text, priority: $priority) {
      ...NoteChangeFields
    }
  }
`);

export const UpdateNoteMutation = graphql(`
  mutation UpdateNote($id: ID!, $text: String, $priority: NotePriority, $done: Boolean) {
    updateNote(id: $id, text: $text, priority: $priority, done: $done) {
      ...NoteChangeFields
    }
  }
`);

export const DeleteNoteMutation = graphql(`
  mutation DeleteNote($id: ID!) {
    deleteNote(id: $id) {
      ...NoteChangeFields
    }
  }
`);

export const PokemonFields = graphql(`
  fragment PokemonFields on Pokemon {
    id
    dex
    species
    name
    form
    types
    legendary
    mythical
    ultraBeast
    costume
    imageUrl
  }
`);

export const PokemonSearchQuery = graphql(`
  query PokemonSearch($query: String!, $type: PokemonType, $limit: Int) {
    pokemonSearch(query: $query, type: $type, limit: $limit) {
      ...PokemonFields
    }
  }
`);

/** The Lucky Chart: every account (with notes, for the Lucky notes) and the lucky pairs. */
export const LuckyChartQuery = graphql(`
  query LuckyChart {
    me {
      id
      accounts {
        id
        name
        team
        notes {
          ...NoteFields
        }
      }
      luckyPairs {
        id
        accountIds
      }
    }
  }
`);

export const SetLuckyMutation = graphql(`
  mutation SetLucky($accountId: ID!, $otherAccountId: ID!, $lucky: Boolean!) {
    setLucky(accountId: $accountId, otherAccountId: $otherAccountId, lucky: $lucky) {
      id
      luckyPairs {
        id
        accountIds
      }
    }
  }
`);

export const OwnedPokemonFields = graphql(`
  fragment OwnedPokemonFields on OwnedPokemon {
    pokemonId
    shadow
    purified
    mega
    dynamax
    gigantamax
    pokemon {
      ...PokemonFields
    }
  }
`);

export const BattlePartyFields = graphql(`
  fragment BattlePartyFields on BattleParty {
    id
    type
    rating
    members {
      ...OwnedPokemonFields
    }
  }
`);

/** Battle Parties: every account (with notes, for the Battle notes) and its parties. */
export const BattlePartiesQuery = graphql(`
  query BattleParties {
    me {
      id
      accounts {
        id
        name
        team
        notes {
          ...NoteFields
        }
        battleParties {
          ...BattlePartyFields
        }
      }
    }
  }
`);

export const SetBattlePartyMutation = graphql(`
  mutation SetBattleParty(
    $accountId: ID!
    $type: PokemonType!
    $members: [OwnedPokemonInput!]!
    $rating: BattleRating
  ) {
    setBattleParty(accountId: $accountId, type: $type, members: $members, rating: $rating) {
      id
      battleParties {
        ...BattlePartyFields
      }
    }
  }
`);
