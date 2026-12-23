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
    coins
    rareCandy
    rareCandyXl
    raidPassesUpdatedAt
    remoteRaidPassesUpdatedAt
    maxParticlesUpdatedAt
    coinsUpdatedAt
    rareCandyUpdatedAt
    rareCandyXlUpdatedAt
    createdAt
    groupId
    bulk
    favorite
    main
  }
`);

/** What a page needs to sort and filter its accounts (bulk, Favorites Only, the main account),
 * including sorting the same way as the Accounts tab. */
export const SortFields = graphql(`
  fragment SortFields on GoAccount {
    name
    team
    level
    raidPasses
    remoteRaidPasses
    maxParticles
    coins
    rareCandy
    rareCandyXl
    groupId
    bulk
    favorite
    main
    generalPosition: position(tab: GENERAL)
  }
`);

export const GroupFields = graphql(`
  fragment GroupFields on AccountGroup {
    id
    name
    tags
    favorite
    color
  }
`);

export const NoteTagFields = graphql(`
  fragment NoteTagFields on NoteTag {
    id
    name
    color
    textColor
  }
`);

export const NoteFields = graphql(`
  fragment NoteFields on Note {
    id
    accountId
    tab
    text
    priority
    tags {
      ...NoteTagFields
    }
    dueAt
    ownedPokemonId
    subTab
    ownedPokemon {
      id
      pokemonId
      pokemon {
        id
        name
        form
      }
    }
    done
    pinBoardId
    pinPosition
    createdAt
  }
`);

/** The Accounts tab: every account with its notes, and the notes feed. */
export const DashboardQuery = graphql(`
  query Dashboard {
    me {
      id
      groups {
        ...GroupFields
      }
      accounts {
        ...AccountFields
        position(tab: GENERAL)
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

export const HomeSettingsFields = graphql(`
  fragment HomeSettingsFields on HomeSettings {
    hiddenSections
    hiddenTabs
    hiddenTagIds
  }
`);

export const WorkingOnBoardFields = graphql(`
  fragment WorkingOnBoardFields on WorkingOnBoard {
    id
    name
    tagIds
    tabs
    accountIds
    highOnly
  }
`);

/** Home: what needs doing (every note, grouped) and a summary of the accounts. */
export const HomeQuery = graphql(`
  query Home {
    me {
      id
      homeSettings {
        ...HomeSettingsFields
      }
      workingOnBoards {
        ...WorkingOnBoardFields
      }
      groups {
        ...GroupFields
      }
      accounts {
        ...AccountFields
      }
      notes {
        ...NoteFields
      }
    }
  }
`);

export const UpdateHomeSettingsMutation = graphql(`
  mutation UpdateHomeSettings(
    $hiddenSections: [HomeSection!]!
    $hiddenTabs: [NoteTab!]!
    $hiddenTagIds: [ID!]!
  ) {
    updateHomeSettings(
      hiddenSections: $hiddenSections
      hiddenTabs: $hiddenTabs
      hiddenTagIds: $hiddenTagIds
    ) {
      id
      homeSettings {
        ...HomeSettingsFields
      }
    }
  }
`);

/** The side nav on every signed-in page: groups, and accounts in Accounts order. */
export const SideNavQuery = graphql(`
  query SideNav {
    me {
      id
      groups {
        ...GroupFields
      }
      accounts {
        id
        name
        team
        groupId
        bulk
        favorite
        main
      }
    }
  }
`);

export const CreateAccountMutation = graphql(`
  mutation CreateAccount(
    $input: AccountInput!
    $groupId: ID
    $newGroupName: String
    $notes: [NewAccountNoteInput!]
  ) {
    createAccount(input: $input, groupId: $groupId, newGroupName: $newGroupName, notes: $notes) {
      id
      groups {
        ...GroupFields
      }
      accounts {
        ...AccountFields
        position(tab: GENERAL)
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

export const CreateBulkAccountsMutation = graphql(`
  mutation CreateBulkAccounts(
    $prefix: String!
    $last: Int!
    $digits: Int!
    $startAt: Int!
    $team: Team
    $groupId: ID
    $newGroupName: String
  ) {
    createBulkAccounts(
      prefix: $prefix
      last: $last
      digits: $digits
      startAt: $startAt
      team: $team
      groupId: $groupId
      newGroupName: $newGroupName
    ) {
      created
      skipped
      me {
        id
        groups {
          ...GroupFields
        }
        accounts {
          ...AccountFields
          position(tab: GENERAL)
          notes {
            ...NoteFields
          }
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

/** Make an account the main one (or not): it may unmark another and reorder General. */
export const SetMainAccountMutation = graphql(`
  mutation SetMainAccount($id: ID!, $main: Boolean!) {
    setMainAccount(id: $id, main: $main) {
      id
      accounts {
        ...AccountFields
        position(tab: GENERAL)
      }
    }
  }
`);

export const MoveAccountsMutation = graphql(`
  mutation MoveAccounts($ids: [ID!]!, $beforeId: ID, $afterId: ID, $tab: NoteTab) {
    moveAccounts(ids: $ids, beforeId: $beforeId, afterId: $afterId, tab: $tab) {
      id
      accounts {
        ...AccountFields
        position(tab: $tab)
      }
    }
  }
`);

export const CreateGroupMutation = graphql(`
  mutation CreateGroup($input: GroupInput!) {
    createGroup(input: $input) {
      id
      groups {
        ...GroupFields
      }
    }
  }
`);

export const UpdateGroupMutation = graphql(`
  mutation UpdateGroup($id: ID!, $input: GroupInput!) {
    updateGroup(id: $id, input: $input) {
      ...GroupFields
    }
  }
`);

export const DeleteGroupMutation = graphql(`
  mutation DeleteGroup($id: ID!) {
    deleteGroup(id: $id) {
      id
      groups {
        ...GroupFields
      }
      accounts {
        id
        groupId
      }
    }
  }
`);

export const SetAccountGroupMutation = graphql(`
  mutation SetAccountGroup($accountId: ID!, $groupId: ID) {
    setAccountGroup(accountId: $accountId, groupId: $groupId) {
      id
      groupId
    }
  }
`);

export const DeleteAccountMutation = graphql(`
  mutation DeleteAccount($id: ID!) {
    deleteAccount(id: $id) {
      id
      accounts {
        ...AccountFields
        position(tab: GENERAL)
      }
      notes {
        ...NoteFields
      }
      tradeFodder {
        id
      }
      bulkTradeFodder {
        id
      }
      gyms {
        id
      }
    }
  }
`);

export const DeleteAccountsMutation = graphql(`
  mutation DeleteAccounts($ids: [ID!]!) {
    deleteAccounts(ids: $ids) {
      id
      accounts {
        ...AccountFields
        position(tab: GENERAL)
      }
      notes {
        ...NoteFields
      }
      tradeFodder {
        id
      }
      bulkTradeFodder {
        id
      }
      gyms {
        id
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
  mutation CreateNote(
    $accountId: ID!
    $tab: NoteTab!
    $text: String!
    $priority: NotePriority
    $tagIds: [ID!]
    $dueAt: String
    $ownedPokemonId: String
    $subTab: String
  ) {
    createNote(
      accountId: $accountId
      tab: $tab
      text: $text
      priority: $priority
      tagIds: $tagIds
      dueAt: $dueAt
      ownedPokemonId: $ownedPokemonId
      subTab: $subTab
    ) {
      ...NoteChangeFields
    }
  }
`);

export const UpdateNoteMutation = graphql(`
  mutation UpdateNote(
    $id: ID!
    $text: String
    $priority: NotePriority
    $tagIds: [ID!]
    $dueAt: String
    $tab: NoteTab
    $subTab: String
    $ownedPokemonId: String
    $done: Boolean
  ) {
    updateNote(
      id: $id
      text: $text
      priority: $priority
      tagIds: $tagIds
      dueAt: $dueAt
      tab: $tab
      subTab: $subTab
      ownedPokemonId: $ownedPokemonId
      done: $done
    ) {
      ...NoteChangeFields
    }
  }
`);

/** The owner's note tags, for the tag pickers, the feed's filter and the Tags page. */
export const NoteTagsQuery = graphql(`
  query NoteTags {
    me {
      id
      noteTags {
        ...NoteTagFields
      }
    }
  }
`);

export const CreateNoteTagMutation = graphql(`
  mutation CreateNoteTag($name: String!, $color: String!) {
    createNoteTag(name: $name, color: $color) {
      id
      noteTags {
        ...NoteTagFields
      }
    }
  }
`);

export const UpdateNoteTagMutation = graphql(`
  mutation UpdateNoteTag($id: ID!, $name: String, $color: String) {
    updateNoteTag(id: $id, name: $name, color: $color) {
      ...NoteTagFields
    }
  }
`);

/** Deleting a tag takes it off every note (and Home), so the notes' tags come back too. */
export const DeleteNoteTagMutation = graphql(`
  mutation DeleteNoteTag($id: ID!) {
    deleteNoteTag(id: $id) {
      id
      noteTags {
        ...NoteTagFields
      }
      homeSettings {
        ...HomeSettingsFields
      }
      notes {
        id
        tags {
          ...NoteTagFields
        }
      }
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

export const PinNoteMutation = graphql(`
  mutation PinNote($id: ID!, $boardId: ID, $beforeId: ID, $afterId: ID) {
    pinNote(id: $id, boardId: $boardId, beforeId: $beforeId, afterId: $afterId) {
      ...NoteChangeFields
    }
  }
`);

export const UnpinNoteMutation = graphql(`
  mutation UnpinNote($id: ID!) {
    unpinNote(id: $id) {
      ...NoteChangeFields
    }
  }
`);

/** What a board change returns: the boards, and where pinned notes are (a delete moves them). */
export const WorkingOnChangeFields = graphql(`
  fragment WorkingOnChangeFields on User {
    id
    workingOnBoards {
      ...WorkingOnBoardFields
    }
    notes {
      id
      pinBoardId
      pinPosition
    }
  }
`);

export const CreateWorkingOnBoardMutation = graphql(`
  mutation CreateWorkingOnBoard($input: WorkingOnBoardInput!) {
    createWorkingOnBoard(input: $input) {
      ...WorkingOnChangeFields
    }
  }
`);

export const UpdateWorkingOnBoardMutation = graphql(`
  mutation UpdateWorkingOnBoard($id: ID!, $input: WorkingOnBoardInput!) {
    updateWorkingOnBoard(id: $id, input: $input) {
      ...WorkingOnChangeFields
    }
  }
`);

export const SetWorkingOnBoardOrderMutation = graphql(`
  mutation SetWorkingOnBoardOrder($ids: [ID!]!) {
    setWorkingOnBoardOrder(ids: $ids) {
      ...WorkingOnChangeFields
    }
  }
`);

export const DeleteWorkingOnBoardMutation = graphql(`
  mutation DeleteWorkingOnBoard($id: ID!) {
    deleteWorkingOnBoard(id: $id) {
      ...WorkingOnChangeFields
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
    shinyImageUrl
    megaImageUrl
    megaShinyImageUrl
    gigantamaxImageUrl
    gigantamaxShinyImageUrl
    femaleImageUrl
    femaleShinyImageUrl
    baseAttack
    baseDefense
    baseStamina
    fastMoves {
      moveId
      name
      elite
    }
    chargedMoves {
      moveId
      name
      elite
    }
  }
`);

export const PokemonSearchQuery = graphql(`
  query PokemonSearch($query: String!, $type: PokemonType, $limit: Int) {
    pokemonSearch(query: $query, type: $type, limit: $limit) {
      ...PokemonFields
    }
  }
`);

/** A species' plain form and costumes, for the Costume box (empty when it has none). */
export const PokemonCostumesQuery = graphql(`
  query PokemonCostumes($species: String!) {
    pokemonCostumes(species: $species) {
      ...PokemonFields
    }
  }
`);

/** The Lucky Chart: every account (with notes, for the Lucky notes) and the lucky pairs. */
export const LuckyChartQuery = graphql(`
  query LuckyChart {
    me {
      id
      groups {
        ...GroupFields
      }
      accounts {
        ...SortFields
        id
        name
        team
        groupId
        friendCode
        referralCode
        position(tab: LUCKY)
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

/**
 * An account's Lucky page (/lucky/<account id>): its lucky pairs, and every account's Wishlist
 * boxes and notes, to show what it and its lucky friends still need.
 */
export const LuckyAccountQuery = graphql(`
  query LuckyAccount {
    me {
      id
      groups {
        ...GroupFields
      }
      wishlistColumns {
        ...WishlistColumnFields
      }
      accounts {
        ...SortFields
        id
        name
        team
        groupId
        friendCode
        referralCode
        position(tab: LUCKY)
        notes {
          ...NoteFields
        }
        wishlist {
          columnId
          slots
        }
      }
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
    id
    shiny
    female
    lucky
    shadow
    purified
    xxs
    xxl
    mega
    dynamax
    gigantamax
    background
    level
    cp
    ivAttack
    ivDefense
    ivStamina
    fastMove
    chargedMove
    chargedMove2
    locationCard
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
      groups {
        ...GroupFields
      }
      accounts {
        ...SortFields
        id
        name
        team
        groupId
        position(tab: BATTLE)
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
    $type: BattlePartyType!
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

export const TradeFodderFields = graphql(`
  fragment TradeFodderFields on TradeFodder {
    id
    accountId
    quantity
    note
    createdAt
    position
    pokemon {
      ...OwnedPokemonFields
    }
  }
`);

/** Trade Fodder: every account (with notes, for the Trade notes) and every entry. */
export const TradeFodderQuery = graphql(`
  query TradeFodder {
    me {
      id
      groups {
        ...GroupFields
      }
      accounts {
        ...SortFields
        id
        name
        team
        groupId
        position(tab: TRADE)
        notes {
          ...NoteFields
        }
      }
      tradeFodder {
        ...TradeFodderFields
      }
      luckyPairs {
        id
        accountIds
      }
    }
  }
`);

export const AddTradeFodderMutation = graphql(`
  mutation AddTradeFodder(
    $accountId: ID!
    $pokemon: OwnedPokemonInput!
    $quantity: Int
    $note: String
    $position: Float
  ) {
    addTradeFodder(
      accountId: $accountId
      pokemon: $pokemon
      quantity: $quantity
      note: $note
      position: $position
    ) {
      id
      tradeFodder {
        ...TradeFodderFields
      }
    }
  }
`);

export const UpdateTradeFodderMutation = graphql(`
  mutation UpdateTradeFodder($id: ID!, $pokemon: OwnedPokemonInput, $quantity: Int, $note: String) {
    updateTradeFodder(id: $id, pokemon: $pokemon, quantity: $quantity, note: $note) {
      id
      tradeFodder {
        ...TradeFodderFields
      }
    }
  }
`);

/** Puts Outbox Pokémon in the order of `ids` (dragged): each account's in the order listed. */
export const ReorderTradeFodderMutation = graphql(`
  mutation ReorderTradeFodder($ids: [ID!]!) {
    reorderTradeFodder(ids: $ids) {
      id
      tradeFodder {
        ...TradeFodderFields
      }
    }
  }
`);

export const DeleteTradeFodderMutation = graphql(`
  mutation DeleteTradeFodder($id: ID!) {
    deleteTradeFodder(id: $id) {
      id
      tradeFodder {
        ...TradeFodderFields
      }
    }
  }
`);

/**
 * The Outbox's Bulk page: the same as TradeFodderQuery with the bulk entries, under the same
 * name (`tradeFodder:`), so the page reads either one the same way.
 */
export const BulkTradeFodderQuery = graphql(`
  query BulkTradeFodder {
    me {
      id
      groups {
        ...GroupFields
      }
      accounts {
        ...SortFields
        id
        name
        team
        groupId
        position(tab: TRADE)
        notes {
          ...NoteFields
        }
      }
      tradeFodder: bulkTradeFodder {
        ...TradeFodderFields
      }
      luckyPairs {
        id
        accountIds
      }
    }
  }
`);

/** The Bulk page's mutations: the same as the Outbox's, with the bulk entries back. */
export const AddBulkTradeFodderMutation = graphql(`
  mutation AddBulkTradeFodder(
    $accountId: ID!
    $pokemon: OwnedPokemonInput!
    $quantity: Int
    $note: String
    $position: Float
  ) {
    addTradeFodder(
      accountId: $accountId
      pokemon: $pokemon
      quantity: $quantity
      note: $note
      position: $position
      bulk: true
    ) {
      id
      tradeFodder: bulkTradeFodder {
        ...TradeFodderFields
      }
    }
  }
`);

export const UpdateBulkTradeFodderMutation = graphql(`
  mutation UpdateBulkTradeFodder(
    $id: ID!
    $pokemon: OwnedPokemonInput
    $quantity: Int
    $note: String
  ) {
    updateTradeFodder(id: $id, pokemon: $pokemon, quantity: $quantity, note: $note) {
      id
      tradeFodder: bulkTradeFodder {
        ...TradeFodderFields
      }
    }
  }
`);

export const ReorderBulkTradeFodderMutation = graphql(`
  mutation ReorderBulkTradeFodder($ids: [ID!]!) {
    reorderTradeFodder(ids: $ids, bulk: true) {
      id
      tradeFodder: bulkTradeFodder {
        ...TradeFodderFields
      }
    }
  }
`);

export const DeleteBulkTradeFodderMutation = graphql(`
  mutation DeleteBulkTradeFodder($id: ID!) {
    deleteTradeFodder(id: $id) {
      id
      tradeFodder: bulkTradeFodder {
        ...TradeFodderFields
      }
    }
  }
`);

export const UnownFields = graphql(`
  fragment UnownFields on UnownCollection {
    id
    normal
    shiny
    lucky
    xxl
    xxs
  }
`);

/** Unown: every account (with notes, for the Unown notes) and its letters. */
export const UnownQuery = graphql(`
  query Unown {
    me {
      id
      groups {
        ...GroupFields
      }
      accounts {
        ...SortFields
        id
        name
        team
        groupId
        friendCode
        referralCode
        position(tab: UNOWN)
        notes {
          ...NoteFields
        }
        unown {
          ...UnownFields
        }
      }
    }
  }
`);

export const SetUnownMutation = graphql(`
  mutation SetUnown($accountId: ID!, $letter: String!, $variant: UnownVariant!, $has: Boolean!) {
    setUnown(accountId: $accountId, letter: $letter, variant: $variant, has: $has) {
      id
      unown {
        ...UnownFields
      }
    }
  }
`);

export const RaidBossFields = graphql(`
  fragment RaidBossFields on RaidBoss {
    key
    name
    kind
    dex
    imageUrl
  }
`);

/** The bosses in raids now (Rising Star Tracker), apart from the accounts: either can fail alone. */
export const RaidBossesQuery = graphql(`
  query RaidBosses {
    raidBosses {
      fetchedAt
      refreshing
      bosses {
        tier
        boss {
          ...RaidBossFields
        }
      }
    }
  }
`);

/** Rising Star Tracker: every account and which bosses it has beaten. */
export const RisingStarQuery = graphql(`
  query RisingStar {
    me {
      id
      groups {
        ...GroupFields
      }
      accounts {
        ...SortFields
        id
        name
        team
        groupId
        friendCode
        referralCode
        raidedBosses {
          key
        }
      }
    }
  }
`);

/** One account's Rising Star page: every boss it has beaten, and its medals. */
export const RisingStarAccountQuery = graphql(`
  query RisingStarAccount($id: ID!) {
    account(id: $id) {
      id
      raidedBosses {
        ...RaidBossFields
      }
      medalProgress {
        id
        medalKey
        progress
        tier
      }
    }
  }
`);

/** The page adds the boss to (or takes it off) the account's list itself: see useSetRaided. */
export const SetRaidedMutation = graphql(`
  mutation SetRaided($accountId: ID!, $key: ID!, $raided: Boolean!) {
    setRaided(accountId: $accountId, key: $key, raided: $raided) {
      account {
        id
      }
      boss {
        ...RaidBossFields
      }
    }
  }
`);

/** The same for many accounts: only the ones it changed come back, and the page updates those. */
export const SetRaidedForAccountsMutation = graphql(`
  mutation SetRaidedForAccounts($accountIds: [ID!]!, $key: ID!, $raided: Boolean!) {
    setRaidedForAccounts(accountIds: $accountIds, key: $key, raided: $raided) {
      accounts {
        id
      }
      boss {
        ...RaidBossFields
      }
    }
  }
`);

/** The kinds of raid boss a picked Pokémon can be. */
export const PokemonRaidKindsQuery = graphql(`
  query PokemonRaidKinds($id: ID!) {
    pokemon(id: $id) {
      id
      raidKinds
    }
  }
`);

export const WishlistColumnFields = graphql(`
  fragment WishlistColumnFields on WishlistColumn {
    id
    count
    label
    note
    tagIds
    pokemon {
      ...OwnedPokemonFields
    }
  }
`);

export const WishlistTagFields = graphql(`
  fragment WishlistTagFields on WishlistTag {
    id
    name
    color
    textColor
  }
`);

export const WishlistPageFields = graphql(`
  fragment WishlistPageFields on WishlistPage {
    id
    name
    order
    filter {
      kind
      value
    }
  }
`);

/** Wishlist: the columns, and every account (with notes, for the Wishlist notes) and its boxes. */
export const WishlistQuery = graphql(`
  query Wishlist {
    me {
      id
      groups {
        ...GroupFields
      }
      wishlistColumns {
        ...WishlistColumnFields
      }
      wishlistTags {
        ...WishlistTagFields
      }
      wishlistPages {
        ...WishlistPageFields
      }
      accounts {
        ...SortFields
        id
        name
        team
        groupId
        position(tab: WISHLIST)
        notes {
          ...NoteFields
        }
        wishlist {
          columnId
          slots
        }
      }
    }
  }
`);

export const SetWishlistSlotMutation = graphql(`
  mutation SetWishlistSlot($accountId: ID!, $columnId: ID!, $index: Int!, $state: WishState!) {
    setWishlistSlot(accountId: $accountId, columnId: $columnId, index: $index, state: $state) {
      id
      wishlist {
        columnId
        slots
      }
    }
  }
`);

/** Column changes return the columns and every account's boxes (a count or delete trims them). */
export const AddWishlistColumnMutation = graphql(`
  mutation AddWishlistColumn(
    $pokemon: OwnedPokemonInput!
    $count: Int
    $label: String
    $note: String
    $tagIds: [ID!]
  ) {
    addWishlistColumn(
      pokemon: $pokemon
      count: $count
      label: $label
      note: $note
      tagIds: $tagIds
    ) {
      id
      wishlistColumns {
        ...WishlistColumnFields
      }
    }
  }
`);

export const UpdateWishlistColumnMutation = graphql(`
  mutation UpdateWishlistColumn(
    $id: ID!
    $count: Int
    $pokemon: OwnedPokemonInput
    $label: String
    $note: String
    $tagIds: [ID!]
  ) {
    updateWishlistColumn(
      id: $id
      count: $count
      pokemon: $pokemon
      label: $label
      note: $note
      tagIds: $tagIds
    ) {
      id
      wishlistColumns {
        ...WishlistColumnFields
      }
      accounts {
        id
        wishlist {
          columnId
          slots
        }
      }
    }
  }
`);

/** The main order (no `pageId`) or a page's own; returns the columns and the pages. */
export const ReorderWishlistColumnsMutation = graphql(`
  mutation ReorderWishlistColumns($ids: [ID!]!, $pageId: ID) {
    reorderWishlistColumns(ids: $ids, pageId: $pageId) {
      id
      wishlistColumns {
        ...WishlistColumnFields
      }
      wishlistPages {
        ...WishlistPageFields
      }
    }
  }
`);

export const DeleteWishlistColumnMutation = graphql(`
  mutation DeleteWishlistColumn($id: ID!) {
    deleteWishlistColumn(id: $id) {
      id
      wishlistColumns {
        ...WishlistColumnFields
      }
      wishlistPages {
        ...WishlistPageFields
      }
      accounts {
        id
        wishlist {
          columnId
          slots
        }
      }
    }
  }
`);

export const CreateWishlistTagMutation = graphql(`
  mutation CreateWishlistTag($name: String!, $color: String!) {
    createWishlistTag(name: $name, color: $color) {
      id
      wishlistTags {
        ...WishlistTagFields
      }
    }
  }
`);

export const UpdateWishlistTagMutation = graphql(`
  mutation UpdateWishlistTag($id: ID!, $name: String, $color: String) {
    updateWishlistTag(id: $id, name: $name, color: $color) {
      ...WishlistTagFields
    }
  }
`);

/** Deleting a tag takes it off columns and out of page filters: returns all three. */
export const DeleteWishlistTagMutation = graphql(`
  mutation DeleteWishlistTag($id: ID!) {
    deleteWishlistTag(id: $id) {
      id
      wishlistTags {
        ...WishlistTagFields
      }
      wishlistColumns {
        ...WishlistColumnFields
      }
      wishlistPages {
        ...WishlistPageFields
      }
    }
  }
`);

export const CreateWishlistPageMutation = graphql(`
  mutation CreateWishlistPage($name: String!, $filter: [WishlistFilterChipInput!]!) {
    createWishlistPage(name: $name, filter: $filter) {
      page {
        id
      }
      me {
        id
        wishlistPages {
          ...WishlistPageFields
        }
      }
    }
  }
`);

export const UpdateWishlistPageMutation = graphql(`
  mutation UpdateWishlistPage($id: ID!, $name: String, $filter: [WishlistFilterChipInput!]) {
    updateWishlistPage(id: $id, name: $name, filter: $filter) {
      ...WishlistPageFields
    }
  }
`);

export const DeleteWishlistPageMutation = graphql(`
  mutation DeleteWishlistPage($id: ID!) {
    deleteWishlistPage(id: $id) {
      id
      wishlistPages {
        ...WishlistPageFields
      }
    }
  }
`);

export const MedalFields = graphql(`
  fragment MedalFields on Medal {
    id
    name
    description
    category
    targets
    builtIn
    defaultTargets
  }
`);

/** Medals: every medal, and every account (with notes, for the Medal notes) and its progress. */
export const MedalsQuery = graphql(`
  query Medals {
    me {
      id
      medals {
        ...MedalFields
      }
      groups {
        ...GroupFields
      }
      accounts {
        ...SortFields
        id
        name
        team
        groupId
        friendCode
        referralCode
        position(tab: MEDALS)
        medalsUpdatedAt
        notes {
          ...NoteFields
        }
        medalProgress {
          id
          medalKey
          progress
          tier
          updatedAt
        }
      }
    }
  }
`);

export const SetMedalProgressMutation = graphql(`
  mutation SetMedalProgress($accountId: ID!, $medalKey: ID!, $progress: Int, $tier: MedalTier) {
    setMedalProgress(accountId: $accountId, medalKey: $medalKey, progress: $progress, tier: $tier) {
      id
      medalsUpdatedAt
      medalProgress {
        id
        medalKey
        progress
        tier
        updatedAt
      }
    }
  }
`);

/** Raise many accounts to a tier (Legacy 50: a level) at once; `previous` is for Undo. */
export const CheckOffMedalMutation = graphql(`
  mutation CheckOffMedal($accountIds: [ID!]!, $medalKey: ID!, $tier: MedalTier, $level: Int) {
    checkOffMedal(accountIds: $accountIds, medalKey: $medalKey, tier: $tier, level: $level) {
      accounts {
        id
        medalsUpdatedAt
        medalProgress {
          id
          medalKey
          progress
          tier
          updatedAt
        }
      }
      previous {
        accountId
        progress
        tier
        updatedAt
        medalsUpdatedAt
      }
    }
  }
`);

export const RestoreMedalProgressMutation = graphql(`
  mutation RestoreMedalProgress($medalKey: ID!, $previous: [PreviousMedalInput!]!) {
    restoreMedalProgress(medalKey: $medalKey, previous: $previous) {
      id
      medalsUpdatedAt
      medalProgress {
        id
        medalKey
        progress
        tier
        updatedAt
      }
    }
  }
`);

export const SaveMedalMutation = graphql(`
  mutation SaveMedal($key: ID, $input: MedalInput!) {
    saveMedal(key: $key, input: $input) {
      id
      medals {
        ...MedalFields
      }
    }
  }
`);

export const DeleteMedalMutation = graphql(`
  mutation DeleteMedal($key: ID!) {
    deleteMedal(key: $key) {
      id
      medals {
        ...MedalFields
      }
      accounts {
        id
        medalProgress {
          id
          medalKey
          progress
          tier
        }
      }
    }
  }
`);

export const GymFields = graphql(`
  fragment GymFields on Gym {
    id
    accountId
    latitude
    longitude
    name
    addedAt
  }
`);

/** Gyms: every account (with notes, for the Gyms notes) and every gym. */
export const GymsQuery = graphql(`
  query Gyms {
    me {
      id
      groups {
        ...GroupFields
      }
      accounts {
        ...SortFields
        id
        name
        team
        groupId
        friendCode
        referralCode
        position(tab: GYMS)
        notes {
          ...NoteFields
        }
      }
      gyms {
        ...GymFields
      }
    }
  }
`);

export const AddGymMutation = graphql(`
  mutation AddGym($accountIds: [ID!]!, $input: GymInput!) {
    addGym(accountIds: $accountIds, input: $input) {
      id
      gyms {
        ...GymFields
      }
    }
  }
`);

export const UpdateGymMutation = graphql(`
  mutation UpdateGym($id: ID!, $input: GymInput!) {
    updateGym(id: $id, input: $input) {
      id
      gyms {
        ...GymFields
      }
    }
  }
`);

export const DeleteGymMutation = graphql(`
  mutation DeleteGym($id: ID!) {
    deleteGym(id: $id) {
      id
      gyms {
        ...GymFields
      }
    }
  }
`);

export const AccountExportQuery = graphql(`
  query AccountExport {
    me {
      id
      name
      email
    }
    accountExport
  }
`);

export const ImportSummaryFields = graphql(`
  fragment ImportSummaryFields on ImportSummary {
    accounts
    skipped
    newGroups
    newTags
    newWishlistColumns
    newBoards
    newMedals
    changedMedals
    warnings
  }
`);

export const ImportPreviewQuery = graphql(`
  query ImportPreview($data: String!) {
    importPreview(data: $data) {
      ...ImportSummaryFields
    }
  }
`);

// Touches nearly every list, so the dialog resets Apollo's cache afterwards (refetching the
// page) rather than asking for all of them here.
export const ImportAccountsMutation = graphql(`
  mutation ImportAccounts($data: String!) {
    importAccounts(data: $data) {
      me {
        id
      }
      summary {
        ...ImportSummaryFields
      }
    }
  }
`);
