/* eslint-disable */
import * as types from './graphql';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "\n  fragment AccountFields on GoAccount {\n    id\n    name\n    team\n    level\n    friendCode\n    referralCode\n    raidPasses\n    remoteRaidPasses\n    maxParticles\n    groupId\n    bulk\n  }\n": typeof types.AccountFieldsFragmentDoc,
    "\n  fragment SortFields on GoAccount {\n    name\n    team\n    level\n    raidPasses\n    remoteRaidPasses\n    maxParticles\n    groupId\n    bulk\n    generalPosition: position(tab: GENERAL)\n  }\n": typeof types.SortFieldsFragmentDoc,
    "\n  fragment GroupFields on AccountGroup {\n    id\n    name\n    tags\n    favorite\n    color\n  }\n": typeof types.GroupFieldsFragmentDoc,
    "\n  fragment NoteFields on Note {\n    id\n    accountId\n    tab\n    text\n    priority\n    category\n    ownedPokemonId\n    done\n    createdAt\n  }\n": typeof types.NoteFieldsFragmentDoc,
    "\n  query Dashboard {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...AccountFields\n        position(tab: GENERAL)\n        notes {\n          ...NoteFields\n        }\n      }\n      notes {\n        ...NoteFields\n      }\n    }\n  }\n": typeof types.DashboardDocument,
    "\n  query SideNav {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        id\n        name\n        team\n        groupId\n        bulk\n      }\n    }\n  }\n": typeof types.SideNavDocument,
    "\n  mutation CreateAccount(\n    $input: AccountInput!\n    $groupId: ID\n    $newGroupName: String\n    $note: NewAccountNoteInput\n  ) {\n    createAccount(input: $input, groupId: $groupId, newGroupName: $newGroupName, note: $note) {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...AccountFields\n        position(tab: GENERAL)\n        notes {\n          ...NoteFields\n        }\n      }\n      notes {\n        ...NoteFields\n      }\n    }\n  }\n": typeof types.CreateAccountDocument,
    "\n  mutation CreateBulkAccounts(\n    $prefix: String!\n    $last: Int!\n    $digits: Int!\n    $startAt: Int!\n    $team: Team\n    $groupId: ID\n    $newGroupName: String\n  ) {\n    createBulkAccounts(\n      prefix: $prefix\n      last: $last\n      digits: $digits\n      startAt: $startAt\n      team: $team\n      groupId: $groupId\n      newGroupName: $newGroupName\n    ) {\n      created\n      skipped\n      me {\n        id\n        groups {\n          ...GroupFields\n        }\n        accounts {\n          ...AccountFields\n          position(tab: GENERAL)\n          notes {\n            ...NoteFields\n          }\n        }\n      }\n    }\n  }\n": typeof types.CreateBulkAccountsDocument,
    "\n  mutation UpdateAccount($id: ID!, $input: AccountInput!) {\n    updateAccount(id: $id, input: $input) {\n      ...AccountFields\n    }\n  }\n": typeof types.UpdateAccountDocument,
    "\n  mutation MoveAccounts($ids: [ID!]!, $beforeId: ID, $afterId: ID, $tab: NoteTab) {\n    moveAccounts(ids: $ids, beforeId: $beforeId, afterId: $afterId, tab: $tab) {\n      id\n      accounts {\n        ...AccountFields\n        position(tab: $tab)\n      }\n    }\n  }\n": typeof types.MoveAccountsDocument,
    "\n  mutation CreateGroup($input: GroupInput!) {\n    createGroup(input: $input) {\n      id\n      groups {\n        ...GroupFields\n      }\n    }\n  }\n": typeof types.CreateGroupDocument,
    "\n  mutation UpdateGroup($id: ID!, $input: GroupInput!) {\n    updateGroup(id: $id, input: $input) {\n      ...GroupFields\n    }\n  }\n": typeof types.UpdateGroupDocument,
    "\n  mutation DeleteGroup($id: ID!) {\n    deleteGroup(id: $id) {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        id\n        groupId\n      }\n    }\n  }\n": typeof types.DeleteGroupDocument,
    "\n  mutation SetAccountGroup($accountId: ID!, $groupId: ID) {\n    setAccountGroup(accountId: $accountId, groupId: $groupId) {\n      id\n      groupId\n    }\n  }\n": typeof types.SetAccountGroupDocument,
    "\n  mutation DeleteAccount($id: ID!) {\n    deleteAccount(id: $id) {\n      id\n      accounts {\n        ...AccountFields\n        position(tab: GENERAL)\n      }\n      notes {\n        ...NoteFields\n      }\n      tradeFodder {\n        id\n      }\n    }\n  }\n": typeof types.DeleteAccountDocument,
    "\n  mutation DeleteAccounts($ids: [ID!]!) {\n    deleteAccounts(ids: $ids) {\n      id\n      accounts {\n        ...AccountFields\n        position(tab: GENERAL)\n      }\n      notes {\n        ...NoteFields\n      }\n      tradeFodder {\n        id\n      }\n    }\n  }\n": typeof types.DeleteAccountsDocument,
    "\n  fragment NoteChangeFields on NoteChangePayload {\n    account {\n      id\n      notes {\n        ...NoteFields\n      }\n    }\n    me {\n      id\n      notes {\n        ...NoteFields\n      }\n    }\n  }\n": typeof types.NoteChangeFieldsFragmentDoc,
    "\n  mutation CreateNote(\n    $accountId: ID!\n    $tab: NoteTab!\n    $text: String!\n    $priority: NotePriority\n    $category: NoteCategory\n    $ownedPokemonId: String\n  ) {\n    createNote(\n      accountId: $accountId\n      tab: $tab\n      text: $text\n      priority: $priority\n      category: $category\n      ownedPokemonId: $ownedPokemonId\n    ) {\n      ...NoteChangeFields\n    }\n  }\n": typeof types.CreateNoteDocument,
    "\n  mutation UpdateNote(\n    $id: ID!\n    $text: String\n    $priority: NotePriority\n    $category: NoteCategory\n    $done: Boolean\n  ) {\n    updateNote(id: $id, text: $text, priority: $priority, category: $category, done: $done) {\n      ...NoteChangeFields\n    }\n  }\n": typeof types.UpdateNoteDocument,
    "\n  mutation DeleteNote($id: ID!) {\n    deleteNote(id: $id) {\n      ...NoteChangeFields\n    }\n  }\n": typeof types.DeleteNoteDocument,
    "\n  fragment PokemonFields on Pokemon {\n    id\n    dex\n    species\n    name\n    form\n    types\n    legendary\n    mythical\n    ultraBeast\n    costume\n    imageUrl\n    shinyImageUrl\n    baseAttack\n    baseDefense\n    baseStamina\n    fastMoves {\n      moveId\n      name\n      elite\n    }\n    chargedMoves {\n      moveId\n      name\n      elite\n    }\n  }\n": typeof types.PokemonFieldsFragmentDoc,
    "\n  query PokemonSearch($query: String!, $type: PokemonType, $limit: Int) {\n    pokemonSearch(query: $query, type: $type, limit: $limit) {\n      ...PokemonFields\n    }\n  }\n": typeof types.PokemonSearchDocument,
    "\n  query LuckyChart {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        friendCode\n        referralCode\n        position(tab: LUCKY)\n        notes {\n          ...NoteFields\n        }\n      }\n      luckyPairs {\n        id\n        accountIds\n      }\n    }\n  }\n": typeof types.LuckyChartDocument,
    "\n  mutation SetLucky($accountId: ID!, $otherAccountId: ID!, $lucky: Boolean!) {\n    setLucky(accountId: $accountId, otherAccountId: $otherAccountId, lucky: $lucky) {\n      id\n      luckyPairs {\n        id\n        accountIds\n      }\n    }\n  }\n": typeof types.SetLuckyDocument,
    "\n  query LuckyAccount {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        friendCode\n        referralCode\n        position(tab: LUCKY)\n        notes {\n          ...NoteFields\n        }\n        wishlist {\n          columnId\n          slots\n        }\n      }\n      luckyPairs {\n        id\n        accountIds\n      }\n    }\n  }\n": typeof types.LuckyAccountDocument,
    "\n  fragment OwnedPokemonFields on OwnedPokemon {\n    pokemonId\n    id\n    shiny\n    lucky\n    shadow\n    purified\n    mega\n    dynamax\n    gigantamax\n    background\n    level\n    cp\n    ivAttack\n    ivDefense\n    ivStamina\n    fastMove\n    chargedMove\n    chargedMove2\n    locationCard\n    pokemon {\n      ...PokemonFields\n    }\n  }\n": typeof types.OwnedPokemonFieldsFragmentDoc,
    "\n  fragment BattlePartyFields on BattleParty {\n    id\n    type\n    rating\n    members {\n      ...OwnedPokemonFields\n    }\n  }\n": typeof types.BattlePartyFieldsFragmentDoc,
    "\n  query BattleParties {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        position(tab: BATTLE)\n        notes {\n          ...NoteFields\n        }\n        battleParties {\n          ...BattlePartyFields\n        }\n      }\n    }\n  }\n": typeof types.BattlePartiesDocument,
    "\n  mutation SetBattleParty(\n    $accountId: ID!\n    $type: BattlePartyType!\n    $members: [OwnedPokemonInput!]!\n    $rating: BattleRating\n  ) {\n    setBattleParty(accountId: $accountId, type: $type, members: $members, rating: $rating) {\n      id\n      battleParties {\n        ...BattlePartyFields\n      }\n    }\n  }\n": typeof types.SetBattlePartyDocument,
    "\n  fragment TradeFodderFields on TradeFodder {\n    id\n    accountId\n    quantity\n    note\n    createdAt\n    pokemon {\n      ...OwnedPokemonFields\n    }\n  }\n": typeof types.TradeFodderFieldsFragmentDoc,
    "\n  query TradeFodder {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        position(tab: TRADE)\n        notes {\n          ...NoteFields\n        }\n      }\n      tradeFodder {\n        ...TradeFodderFields\n      }\n    }\n  }\n": typeof types.TradeFodderDocument,
    "\n  mutation AddTradeFodder(\n    $accountId: ID!\n    $pokemon: OwnedPokemonInput!\n    $quantity: Int\n    $note: String\n  ) {\n    addTradeFodder(accountId: $accountId, pokemon: $pokemon, quantity: $quantity, note: $note) {\n      id\n      tradeFodder {\n        ...TradeFodderFields\n      }\n    }\n  }\n": typeof types.AddTradeFodderDocument,
    "\n  mutation UpdateTradeFodder($id: ID!, $pokemon: OwnedPokemonInput, $quantity: Int, $note: String) {\n    updateTradeFodder(id: $id, pokemon: $pokemon, quantity: $quantity, note: $note) {\n      id\n      tradeFodder {\n        ...TradeFodderFields\n      }\n    }\n  }\n": typeof types.UpdateTradeFodderDocument,
    "\n  mutation DeleteTradeFodder($id: ID!) {\n    deleteTradeFodder(id: $id) {\n      id\n      tradeFodder {\n        ...TradeFodderFields\n      }\n    }\n  }\n": typeof types.DeleteTradeFodderDocument,
    "\n  fragment UnownFields on UnownCollection {\n    id\n    normal\n    shiny\n    lucky\n    xxl\n    xxs\n  }\n": typeof types.UnownFieldsFragmentDoc,
    "\n  query Unown {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        friendCode\n        referralCode\n        position(tab: UNOWN)\n        notes {\n          ...NoteFields\n        }\n        unown {\n          ...UnownFields\n        }\n      }\n    }\n  }\n": typeof types.UnownDocument,
    "\n  mutation SetUnown($accountId: ID!, $letter: String!, $variant: UnownVariant!, $has: Boolean!) {\n    setUnown(accountId: $accountId, letter: $letter, variant: $variant, has: $has) {\n      id\n      unown {\n        ...UnownFields\n      }\n    }\n  }\n": typeof types.SetUnownDocument,
    "\n  fragment WishlistColumnFields on WishlistColumn {\n    id\n    count\n    pokemon {\n      ...OwnedPokemonFields\n    }\n  }\n": typeof types.WishlistColumnFieldsFragmentDoc,
    "\n  query Wishlist {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        position(tab: WISHLIST)\n        notes {\n          ...NoteFields\n        }\n        wishlist {\n          columnId\n          slots\n        }\n      }\n    }\n  }\n": typeof types.WishlistDocument,
    "\n  mutation SetWishlistSlot($accountId: ID!, $columnId: ID!, $index: Int!, $state: WishState!) {\n    setWishlistSlot(accountId: $accountId, columnId: $columnId, index: $index, state: $state) {\n      id\n      wishlist {\n        columnId\n        slots\n      }\n    }\n  }\n": typeof types.SetWishlistSlotDocument,
    "\n  mutation AddWishlistColumn($pokemon: OwnedPokemonInput!, $count: Int) {\n    addWishlistColumn(pokemon: $pokemon, count: $count) {\n      id\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n    }\n  }\n": typeof types.AddWishlistColumnDocument,
    "\n  mutation UpdateWishlistColumn($id: ID!, $count: Int!) {\n    updateWishlistColumn(id: $id, count: $count) {\n      id\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n      accounts {\n        id\n        wishlist {\n          columnId\n          slots\n        }\n      }\n    }\n  }\n": typeof types.UpdateWishlistColumnDocument,
    "\n  mutation MoveWishlistColumn($id: ID!, $beforeId: ID, $afterId: ID) {\n    moveWishlistColumn(id: $id, beforeId: $beforeId, afterId: $afterId) {\n      id\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n    }\n  }\n": typeof types.MoveWishlistColumnDocument,
    "\n  mutation DeleteWishlistColumn($id: ID!) {\n    deleteWishlistColumn(id: $id) {\n      id\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n      accounts {\n        id\n        wishlist {\n          columnId\n          slots\n        }\n      }\n    }\n  }\n": typeof types.DeleteWishlistColumnDocument,
    "\n  fragment MedalFields on Medal {\n    id\n    name\n    description\n    category\n    targets\n    builtIn\n    defaultTargets\n  }\n": typeof types.MedalFieldsFragmentDoc,
    "\n  query Medals {\n    me {\n      id\n      medals {\n        ...MedalFields\n      }\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        friendCode\n        referralCode\n        notes {\n          ...NoteFields\n        }\n        medalProgress {\n          id\n          medalKey\n          progress\n        }\n      }\n    }\n  }\n": typeof types.MedalsDocument,
    "\n  mutation SetMedalProgress($accountId: ID!, $medalKey: ID!, $progress: Int!) {\n    setMedalProgress(accountId: $accountId, medalKey: $medalKey, progress: $progress) {\n      id\n      medalProgress {\n        id\n        medalKey\n        progress\n      }\n    }\n  }\n": typeof types.SetMedalProgressDocument,
    "\n  mutation SaveMedal($key: ID, $input: MedalInput!) {\n    saveMedal(key: $key, input: $input) {\n      id\n      medals {\n        ...MedalFields\n      }\n    }\n  }\n": typeof types.SaveMedalDocument,
    "\n  mutation DeleteMedal($key: ID!) {\n    deleteMedal(key: $key) {\n      id\n      medals {\n        ...MedalFields\n      }\n      accounts {\n        id\n        medalProgress {\n          id\n          medalKey\n          progress\n        }\n      }\n    }\n  }\n": typeof types.DeleteMedalDocument,
};
const documents: Documents = {
    "\n  fragment AccountFields on GoAccount {\n    id\n    name\n    team\n    level\n    friendCode\n    referralCode\n    raidPasses\n    remoteRaidPasses\n    maxParticles\n    groupId\n    bulk\n  }\n": types.AccountFieldsFragmentDoc,
    "\n  fragment SortFields on GoAccount {\n    name\n    team\n    level\n    raidPasses\n    remoteRaidPasses\n    maxParticles\n    groupId\n    bulk\n    generalPosition: position(tab: GENERAL)\n  }\n": types.SortFieldsFragmentDoc,
    "\n  fragment GroupFields on AccountGroup {\n    id\n    name\n    tags\n    favorite\n    color\n  }\n": types.GroupFieldsFragmentDoc,
    "\n  fragment NoteFields on Note {\n    id\n    accountId\n    tab\n    text\n    priority\n    category\n    ownedPokemonId\n    done\n    createdAt\n  }\n": types.NoteFieldsFragmentDoc,
    "\n  query Dashboard {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...AccountFields\n        position(tab: GENERAL)\n        notes {\n          ...NoteFields\n        }\n      }\n      notes {\n        ...NoteFields\n      }\n    }\n  }\n": types.DashboardDocument,
    "\n  query SideNav {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        id\n        name\n        team\n        groupId\n        bulk\n      }\n    }\n  }\n": types.SideNavDocument,
    "\n  mutation CreateAccount(\n    $input: AccountInput!\n    $groupId: ID\n    $newGroupName: String\n    $note: NewAccountNoteInput\n  ) {\n    createAccount(input: $input, groupId: $groupId, newGroupName: $newGroupName, note: $note) {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...AccountFields\n        position(tab: GENERAL)\n        notes {\n          ...NoteFields\n        }\n      }\n      notes {\n        ...NoteFields\n      }\n    }\n  }\n": types.CreateAccountDocument,
    "\n  mutation CreateBulkAccounts(\n    $prefix: String!\n    $last: Int!\n    $digits: Int!\n    $startAt: Int!\n    $team: Team\n    $groupId: ID\n    $newGroupName: String\n  ) {\n    createBulkAccounts(\n      prefix: $prefix\n      last: $last\n      digits: $digits\n      startAt: $startAt\n      team: $team\n      groupId: $groupId\n      newGroupName: $newGroupName\n    ) {\n      created\n      skipped\n      me {\n        id\n        groups {\n          ...GroupFields\n        }\n        accounts {\n          ...AccountFields\n          position(tab: GENERAL)\n          notes {\n            ...NoteFields\n          }\n        }\n      }\n    }\n  }\n": types.CreateBulkAccountsDocument,
    "\n  mutation UpdateAccount($id: ID!, $input: AccountInput!) {\n    updateAccount(id: $id, input: $input) {\n      ...AccountFields\n    }\n  }\n": types.UpdateAccountDocument,
    "\n  mutation MoveAccounts($ids: [ID!]!, $beforeId: ID, $afterId: ID, $tab: NoteTab) {\n    moveAccounts(ids: $ids, beforeId: $beforeId, afterId: $afterId, tab: $tab) {\n      id\n      accounts {\n        ...AccountFields\n        position(tab: $tab)\n      }\n    }\n  }\n": types.MoveAccountsDocument,
    "\n  mutation CreateGroup($input: GroupInput!) {\n    createGroup(input: $input) {\n      id\n      groups {\n        ...GroupFields\n      }\n    }\n  }\n": types.CreateGroupDocument,
    "\n  mutation UpdateGroup($id: ID!, $input: GroupInput!) {\n    updateGroup(id: $id, input: $input) {\n      ...GroupFields\n    }\n  }\n": types.UpdateGroupDocument,
    "\n  mutation DeleteGroup($id: ID!) {\n    deleteGroup(id: $id) {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        id\n        groupId\n      }\n    }\n  }\n": types.DeleteGroupDocument,
    "\n  mutation SetAccountGroup($accountId: ID!, $groupId: ID) {\n    setAccountGroup(accountId: $accountId, groupId: $groupId) {\n      id\n      groupId\n    }\n  }\n": types.SetAccountGroupDocument,
    "\n  mutation DeleteAccount($id: ID!) {\n    deleteAccount(id: $id) {\n      id\n      accounts {\n        ...AccountFields\n        position(tab: GENERAL)\n      }\n      notes {\n        ...NoteFields\n      }\n      tradeFodder {\n        id\n      }\n    }\n  }\n": types.DeleteAccountDocument,
    "\n  mutation DeleteAccounts($ids: [ID!]!) {\n    deleteAccounts(ids: $ids) {\n      id\n      accounts {\n        ...AccountFields\n        position(tab: GENERAL)\n      }\n      notes {\n        ...NoteFields\n      }\n      tradeFodder {\n        id\n      }\n    }\n  }\n": types.DeleteAccountsDocument,
    "\n  fragment NoteChangeFields on NoteChangePayload {\n    account {\n      id\n      notes {\n        ...NoteFields\n      }\n    }\n    me {\n      id\n      notes {\n        ...NoteFields\n      }\n    }\n  }\n": types.NoteChangeFieldsFragmentDoc,
    "\n  mutation CreateNote(\n    $accountId: ID!\n    $tab: NoteTab!\n    $text: String!\n    $priority: NotePriority\n    $category: NoteCategory\n    $ownedPokemonId: String\n  ) {\n    createNote(\n      accountId: $accountId\n      tab: $tab\n      text: $text\n      priority: $priority\n      category: $category\n      ownedPokemonId: $ownedPokemonId\n    ) {\n      ...NoteChangeFields\n    }\n  }\n": types.CreateNoteDocument,
    "\n  mutation UpdateNote(\n    $id: ID!\n    $text: String\n    $priority: NotePriority\n    $category: NoteCategory\n    $done: Boolean\n  ) {\n    updateNote(id: $id, text: $text, priority: $priority, category: $category, done: $done) {\n      ...NoteChangeFields\n    }\n  }\n": types.UpdateNoteDocument,
    "\n  mutation DeleteNote($id: ID!) {\n    deleteNote(id: $id) {\n      ...NoteChangeFields\n    }\n  }\n": types.DeleteNoteDocument,
    "\n  fragment PokemonFields on Pokemon {\n    id\n    dex\n    species\n    name\n    form\n    types\n    legendary\n    mythical\n    ultraBeast\n    costume\n    imageUrl\n    shinyImageUrl\n    baseAttack\n    baseDefense\n    baseStamina\n    fastMoves {\n      moveId\n      name\n      elite\n    }\n    chargedMoves {\n      moveId\n      name\n      elite\n    }\n  }\n": types.PokemonFieldsFragmentDoc,
    "\n  query PokemonSearch($query: String!, $type: PokemonType, $limit: Int) {\n    pokemonSearch(query: $query, type: $type, limit: $limit) {\n      ...PokemonFields\n    }\n  }\n": types.PokemonSearchDocument,
    "\n  query LuckyChart {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        friendCode\n        referralCode\n        position(tab: LUCKY)\n        notes {\n          ...NoteFields\n        }\n      }\n      luckyPairs {\n        id\n        accountIds\n      }\n    }\n  }\n": types.LuckyChartDocument,
    "\n  mutation SetLucky($accountId: ID!, $otherAccountId: ID!, $lucky: Boolean!) {\n    setLucky(accountId: $accountId, otherAccountId: $otherAccountId, lucky: $lucky) {\n      id\n      luckyPairs {\n        id\n        accountIds\n      }\n    }\n  }\n": types.SetLuckyDocument,
    "\n  query LuckyAccount {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        friendCode\n        referralCode\n        position(tab: LUCKY)\n        notes {\n          ...NoteFields\n        }\n        wishlist {\n          columnId\n          slots\n        }\n      }\n      luckyPairs {\n        id\n        accountIds\n      }\n    }\n  }\n": types.LuckyAccountDocument,
    "\n  fragment OwnedPokemonFields on OwnedPokemon {\n    pokemonId\n    id\n    shiny\n    lucky\n    shadow\n    purified\n    mega\n    dynamax\n    gigantamax\n    background\n    level\n    cp\n    ivAttack\n    ivDefense\n    ivStamina\n    fastMove\n    chargedMove\n    chargedMove2\n    locationCard\n    pokemon {\n      ...PokemonFields\n    }\n  }\n": types.OwnedPokemonFieldsFragmentDoc,
    "\n  fragment BattlePartyFields on BattleParty {\n    id\n    type\n    rating\n    members {\n      ...OwnedPokemonFields\n    }\n  }\n": types.BattlePartyFieldsFragmentDoc,
    "\n  query BattleParties {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        position(tab: BATTLE)\n        notes {\n          ...NoteFields\n        }\n        battleParties {\n          ...BattlePartyFields\n        }\n      }\n    }\n  }\n": types.BattlePartiesDocument,
    "\n  mutation SetBattleParty(\n    $accountId: ID!\n    $type: BattlePartyType!\n    $members: [OwnedPokemonInput!]!\n    $rating: BattleRating\n  ) {\n    setBattleParty(accountId: $accountId, type: $type, members: $members, rating: $rating) {\n      id\n      battleParties {\n        ...BattlePartyFields\n      }\n    }\n  }\n": types.SetBattlePartyDocument,
    "\n  fragment TradeFodderFields on TradeFodder {\n    id\n    accountId\n    quantity\n    note\n    createdAt\n    pokemon {\n      ...OwnedPokemonFields\n    }\n  }\n": types.TradeFodderFieldsFragmentDoc,
    "\n  query TradeFodder {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        position(tab: TRADE)\n        notes {\n          ...NoteFields\n        }\n      }\n      tradeFodder {\n        ...TradeFodderFields\n      }\n    }\n  }\n": types.TradeFodderDocument,
    "\n  mutation AddTradeFodder(\n    $accountId: ID!\n    $pokemon: OwnedPokemonInput!\n    $quantity: Int\n    $note: String\n  ) {\n    addTradeFodder(accountId: $accountId, pokemon: $pokemon, quantity: $quantity, note: $note) {\n      id\n      tradeFodder {\n        ...TradeFodderFields\n      }\n    }\n  }\n": types.AddTradeFodderDocument,
    "\n  mutation UpdateTradeFodder($id: ID!, $pokemon: OwnedPokemonInput, $quantity: Int, $note: String) {\n    updateTradeFodder(id: $id, pokemon: $pokemon, quantity: $quantity, note: $note) {\n      id\n      tradeFodder {\n        ...TradeFodderFields\n      }\n    }\n  }\n": types.UpdateTradeFodderDocument,
    "\n  mutation DeleteTradeFodder($id: ID!) {\n    deleteTradeFodder(id: $id) {\n      id\n      tradeFodder {\n        ...TradeFodderFields\n      }\n    }\n  }\n": types.DeleteTradeFodderDocument,
    "\n  fragment UnownFields on UnownCollection {\n    id\n    normal\n    shiny\n    lucky\n    xxl\n    xxs\n  }\n": types.UnownFieldsFragmentDoc,
    "\n  query Unown {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        friendCode\n        referralCode\n        position(tab: UNOWN)\n        notes {\n          ...NoteFields\n        }\n        unown {\n          ...UnownFields\n        }\n      }\n    }\n  }\n": types.UnownDocument,
    "\n  mutation SetUnown($accountId: ID!, $letter: String!, $variant: UnownVariant!, $has: Boolean!) {\n    setUnown(accountId: $accountId, letter: $letter, variant: $variant, has: $has) {\n      id\n      unown {\n        ...UnownFields\n      }\n    }\n  }\n": types.SetUnownDocument,
    "\n  fragment WishlistColumnFields on WishlistColumn {\n    id\n    count\n    pokemon {\n      ...OwnedPokemonFields\n    }\n  }\n": types.WishlistColumnFieldsFragmentDoc,
    "\n  query Wishlist {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        position(tab: WISHLIST)\n        notes {\n          ...NoteFields\n        }\n        wishlist {\n          columnId\n          slots\n        }\n      }\n    }\n  }\n": types.WishlistDocument,
    "\n  mutation SetWishlistSlot($accountId: ID!, $columnId: ID!, $index: Int!, $state: WishState!) {\n    setWishlistSlot(accountId: $accountId, columnId: $columnId, index: $index, state: $state) {\n      id\n      wishlist {\n        columnId\n        slots\n      }\n    }\n  }\n": types.SetWishlistSlotDocument,
    "\n  mutation AddWishlistColumn($pokemon: OwnedPokemonInput!, $count: Int) {\n    addWishlistColumn(pokemon: $pokemon, count: $count) {\n      id\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n    }\n  }\n": types.AddWishlistColumnDocument,
    "\n  mutation UpdateWishlistColumn($id: ID!, $count: Int!) {\n    updateWishlistColumn(id: $id, count: $count) {\n      id\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n      accounts {\n        id\n        wishlist {\n          columnId\n          slots\n        }\n      }\n    }\n  }\n": types.UpdateWishlistColumnDocument,
    "\n  mutation MoveWishlistColumn($id: ID!, $beforeId: ID, $afterId: ID) {\n    moveWishlistColumn(id: $id, beforeId: $beforeId, afterId: $afterId) {\n      id\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n    }\n  }\n": types.MoveWishlistColumnDocument,
    "\n  mutation DeleteWishlistColumn($id: ID!) {\n    deleteWishlistColumn(id: $id) {\n      id\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n      accounts {\n        id\n        wishlist {\n          columnId\n          slots\n        }\n      }\n    }\n  }\n": types.DeleteWishlistColumnDocument,
    "\n  fragment MedalFields on Medal {\n    id\n    name\n    description\n    category\n    targets\n    builtIn\n    defaultTargets\n  }\n": types.MedalFieldsFragmentDoc,
    "\n  query Medals {\n    me {\n      id\n      medals {\n        ...MedalFields\n      }\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        friendCode\n        referralCode\n        notes {\n          ...NoteFields\n        }\n        medalProgress {\n          id\n          medalKey\n          progress\n        }\n      }\n    }\n  }\n": types.MedalsDocument,
    "\n  mutation SetMedalProgress($accountId: ID!, $medalKey: ID!, $progress: Int!) {\n    setMedalProgress(accountId: $accountId, medalKey: $medalKey, progress: $progress) {\n      id\n      medalProgress {\n        id\n        medalKey\n        progress\n      }\n    }\n  }\n": types.SetMedalProgressDocument,
    "\n  mutation SaveMedal($key: ID, $input: MedalInput!) {\n    saveMedal(key: $key, input: $input) {\n      id\n      medals {\n        ...MedalFields\n      }\n    }\n  }\n": types.SaveMedalDocument,
    "\n  mutation DeleteMedal($key: ID!) {\n    deleteMedal(key: $key) {\n      id\n      medals {\n        ...MedalFields\n      }\n      accounts {\n        id\n        medalProgress {\n          id\n          medalKey\n          progress\n        }\n      }\n    }\n  }\n": types.DeleteMedalDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment AccountFields on GoAccount {\n    id\n    name\n    team\n    level\n    friendCode\n    referralCode\n    raidPasses\n    remoteRaidPasses\n    maxParticles\n    groupId\n    bulk\n  }\n"): (typeof documents)["\n  fragment AccountFields on GoAccount {\n    id\n    name\n    team\n    level\n    friendCode\n    referralCode\n    raidPasses\n    remoteRaidPasses\n    maxParticles\n    groupId\n    bulk\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment SortFields on GoAccount {\n    name\n    team\n    level\n    raidPasses\n    remoteRaidPasses\n    maxParticles\n    groupId\n    bulk\n    generalPosition: position(tab: GENERAL)\n  }\n"): (typeof documents)["\n  fragment SortFields on GoAccount {\n    name\n    team\n    level\n    raidPasses\n    remoteRaidPasses\n    maxParticles\n    groupId\n    bulk\n    generalPosition: position(tab: GENERAL)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment GroupFields on AccountGroup {\n    id\n    name\n    tags\n    favorite\n    color\n  }\n"): (typeof documents)["\n  fragment GroupFields on AccountGroup {\n    id\n    name\n    tags\n    favorite\n    color\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment NoteFields on Note {\n    id\n    accountId\n    tab\n    text\n    priority\n    category\n    ownedPokemonId\n    done\n    createdAt\n  }\n"): (typeof documents)["\n  fragment NoteFields on Note {\n    id\n    accountId\n    tab\n    text\n    priority\n    category\n    ownedPokemonId\n    done\n    createdAt\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Dashboard {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...AccountFields\n        position(tab: GENERAL)\n        notes {\n          ...NoteFields\n        }\n      }\n      notes {\n        ...NoteFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query Dashboard {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...AccountFields\n        position(tab: GENERAL)\n        notes {\n          ...NoteFields\n        }\n      }\n      notes {\n        ...NoteFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query SideNav {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        id\n        name\n        team\n        groupId\n        bulk\n      }\n    }\n  }\n"): (typeof documents)["\n  query SideNav {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        id\n        name\n        team\n        groupId\n        bulk\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateAccount(\n    $input: AccountInput!\n    $groupId: ID\n    $newGroupName: String\n    $note: NewAccountNoteInput\n  ) {\n    createAccount(input: $input, groupId: $groupId, newGroupName: $newGroupName, note: $note) {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...AccountFields\n        position(tab: GENERAL)\n        notes {\n          ...NoteFields\n        }\n      }\n      notes {\n        ...NoteFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation CreateAccount(\n    $input: AccountInput!\n    $groupId: ID\n    $newGroupName: String\n    $note: NewAccountNoteInput\n  ) {\n    createAccount(input: $input, groupId: $groupId, newGroupName: $newGroupName, note: $note) {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...AccountFields\n        position(tab: GENERAL)\n        notes {\n          ...NoteFields\n        }\n      }\n      notes {\n        ...NoteFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateBulkAccounts(\n    $prefix: String!\n    $last: Int!\n    $digits: Int!\n    $startAt: Int!\n    $team: Team\n    $groupId: ID\n    $newGroupName: String\n  ) {\n    createBulkAccounts(\n      prefix: $prefix\n      last: $last\n      digits: $digits\n      startAt: $startAt\n      team: $team\n      groupId: $groupId\n      newGroupName: $newGroupName\n    ) {\n      created\n      skipped\n      me {\n        id\n        groups {\n          ...GroupFields\n        }\n        accounts {\n          ...AccountFields\n          position(tab: GENERAL)\n          notes {\n            ...NoteFields\n          }\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation CreateBulkAccounts(\n    $prefix: String!\n    $last: Int!\n    $digits: Int!\n    $startAt: Int!\n    $team: Team\n    $groupId: ID\n    $newGroupName: String\n  ) {\n    createBulkAccounts(\n      prefix: $prefix\n      last: $last\n      digits: $digits\n      startAt: $startAt\n      team: $team\n      groupId: $groupId\n      newGroupName: $newGroupName\n    ) {\n      created\n      skipped\n      me {\n        id\n        groups {\n          ...GroupFields\n        }\n        accounts {\n          ...AccountFields\n          position(tab: GENERAL)\n          notes {\n            ...NoteFields\n          }\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateAccount($id: ID!, $input: AccountInput!) {\n    updateAccount(id: $id, input: $input) {\n      ...AccountFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateAccount($id: ID!, $input: AccountInput!) {\n    updateAccount(id: $id, input: $input) {\n      ...AccountFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation MoveAccounts($ids: [ID!]!, $beforeId: ID, $afterId: ID, $tab: NoteTab) {\n    moveAccounts(ids: $ids, beforeId: $beforeId, afterId: $afterId, tab: $tab) {\n      id\n      accounts {\n        ...AccountFields\n        position(tab: $tab)\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation MoveAccounts($ids: [ID!]!, $beforeId: ID, $afterId: ID, $tab: NoteTab) {\n    moveAccounts(ids: $ids, beforeId: $beforeId, afterId: $afterId, tab: $tab) {\n      id\n      accounts {\n        ...AccountFields\n        position(tab: $tab)\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateGroup($input: GroupInput!) {\n    createGroup(input: $input) {\n      id\n      groups {\n        ...GroupFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation CreateGroup($input: GroupInput!) {\n    createGroup(input: $input) {\n      id\n      groups {\n        ...GroupFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateGroup($id: ID!, $input: GroupInput!) {\n    updateGroup(id: $id, input: $input) {\n      ...GroupFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateGroup($id: ID!, $input: GroupInput!) {\n    updateGroup(id: $id, input: $input) {\n      ...GroupFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteGroup($id: ID!) {\n    deleteGroup(id: $id) {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        id\n        groupId\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation DeleteGroup($id: ID!) {\n    deleteGroup(id: $id) {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        id\n        groupId\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetAccountGroup($accountId: ID!, $groupId: ID) {\n    setAccountGroup(accountId: $accountId, groupId: $groupId) {\n      id\n      groupId\n    }\n  }\n"): (typeof documents)["\n  mutation SetAccountGroup($accountId: ID!, $groupId: ID) {\n    setAccountGroup(accountId: $accountId, groupId: $groupId) {\n      id\n      groupId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteAccount($id: ID!) {\n    deleteAccount(id: $id) {\n      id\n      accounts {\n        ...AccountFields\n        position(tab: GENERAL)\n      }\n      notes {\n        ...NoteFields\n      }\n      tradeFodder {\n        id\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation DeleteAccount($id: ID!) {\n    deleteAccount(id: $id) {\n      id\n      accounts {\n        ...AccountFields\n        position(tab: GENERAL)\n      }\n      notes {\n        ...NoteFields\n      }\n      tradeFodder {\n        id\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteAccounts($ids: [ID!]!) {\n    deleteAccounts(ids: $ids) {\n      id\n      accounts {\n        ...AccountFields\n        position(tab: GENERAL)\n      }\n      notes {\n        ...NoteFields\n      }\n      tradeFodder {\n        id\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation DeleteAccounts($ids: [ID!]!) {\n    deleteAccounts(ids: $ids) {\n      id\n      accounts {\n        ...AccountFields\n        position(tab: GENERAL)\n      }\n      notes {\n        ...NoteFields\n      }\n      tradeFodder {\n        id\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment NoteChangeFields on NoteChangePayload {\n    account {\n      id\n      notes {\n        ...NoteFields\n      }\n    }\n    me {\n      id\n      notes {\n        ...NoteFields\n      }\n    }\n  }\n"): (typeof documents)["\n  fragment NoteChangeFields on NoteChangePayload {\n    account {\n      id\n      notes {\n        ...NoteFields\n      }\n    }\n    me {\n      id\n      notes {\n        ...NoteFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateNote(\n    $accountId: ID!\n    $tab: NoteTab!\n    $text: String!\n    $priority: NotePriority\n    $category: NoteCategory\n    $ownedPokemonId: String\n  ) {\n    createNote(\n      accountId: $accountId\n      tab: $tab\n      text: $text\n      priority: $priority\n      category: $category\n      ownedPokemonId: $ownedPokemonId\n    ) {\n      ...NoteChangeFields\n    }\n  }\n"): (typeof documents)["\n  mutation CreateNote(\n    $accountId: ID!\n    $tab: NoteTab!\n    $text: String!\n    $priority: NotePriority\n    $category: NoteCategory\n    $ownedPokemonId: String\n  ) {\n    createNote(\n      accountId: $accountId\n      tab: $tab\n      text: $text\n      priority: $priority\n      category: $category\n      ownedPokemonId: $ownedPokemonId\n    ) {\n      ...NoteChangeFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateNote(\n    $id: ID!\n    $text: String\n    $priority: NotePriority\n    $category: NoteCategory\n    $done: Boolean\n  ) {\n    updateNote(id: $id, text: $text, priority: $priority, category: $category, done: $done) {\n      ...NoteChangeFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateNote(\n    $id: ID!\n    $text: String\n    $priority: NotePriority\n    $category: NoteCategory\n    $done: Boolean\n  ) {\n    updateNote(id: $id, text: $text, priority: $priority, category: $category, done: $done) {\n      ...NoteChangeFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteNote($id: ID!) {\n    deleteNote(id: $id) {\n      ...NoteChangeFields\n    }\n  }\n"): (typeof documents)["\n  mutation DeleteNote($id: ID!) {\n    deleteNote(id: $id) {\n      ...NoteChangeFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment PokemonFields on Pokemon {\n    id\n    dex\n    species\n    name\n    form\n    types\n    legendary\n    mythical\n    ultraBeast\n    costume\n    imageUrl\n    shinyImageUrl\n    baseAttack\n    baseDefense\n    baseStamina\n    fastMoves {\n      moveId\n      name\n      elite\n    }\n    chargedMoves {\n      moveId\n      name\n      elite\n    }\n  }\n"): (typeof documents)["\n  fragment PokemonFields on Pokemon {\n    id\n    dex\n    species\n    name\n    form\n    types\n    legendary\n    mythical\n    ultraBeast\n    costume\n    imageUrl\n    shinyImageUrl\n    baseAttack\n    baseDefense\n    baseStamina\n    fastMoves {\n      moveId\n      name\n      elite\n    }\n    chargedMoves {\n      moveId\n      name\n      elite\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query PokemonSearch($query: String!, $type: PokemonType, $limit: Int) {\n    pokemonSearch(query: $query, type: $type, limit: $limit) {\n      ...PokemonFields\n    }\n  }\n"): (typeof documents)["\n  query PokemonSearch($query: String!, $type: PokemonType, $limit: Int) {\n    pokemonSearch(query: $query, type: $type, limit: $limit) {\n      ...PokemonFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query LuckyChart {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        friendCode\n        referralCode\n        position(tab: LUCKY)\n        notes {\n          ...NoteFields\n        }\n      }\n      luckyPairs {\n        id\n        accountIds\n      }\n    }\n  }\n"): (typeof documents)["\n  query LuckyChart {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        friendCode\n        referralCode\n        position(tab: LUCKY)\n        notes {\n          ...NoteFields\n        }\n      }\n      luckyPairs {\n        id\n        accountIds\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetLucky($accountId: ID!, $otherAccountId: ID!, $lucky: Boolean!) {\n    setLucky(accountId: $accountId, otherAccountId: $otherAccountId, lucky: $lucky) {\n      id\n      luckyPairs {\n        id\n        accountIds\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SetLucky($accountId: ID!, $otherAccountId: ID!, $lucky: Boolean!) {\n    setLucky(accountId: $accountId, otherAccountId: $otherAccountId, lucky: $lucky) {\n      id\n      luckyPairs {\n        id\n        accountIds\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query LuckyAccount {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        friendCode\n        referralCode\n        position(tab: LUCKY)\n        notes {\n          ...NoteFields\n        }\n        wishlist {\n          columnId\n          slots\n        }\n      }\n      luckyPairs {\n        id\n        accountIds\n      }\n    }\n  }\n"): (typeof documents)["\n  query LuckyAccount {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        friendCode\n        referralCode\n        position(tab: LUCKY)\n        notes {\n          ...NoteFields\n        }\n        wishlist {\n          columnId\n          slots\n        }\n      }\n      luckyPairs {\n        id\n        accountIds\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment OwnedPokemonFields on OwnedPokemon {\n    pokemonId\n    id\n    shiny\n    lucky\n    shadow\n    purified\n    mega\n    dynamax\n    gigantamax\n    background\n    level\n    cp\n    ivAttack\n    ivDefense\n    ivStamina\n    fastMove\n    chargedMove\n    chargedMove2\n    locationCard\n    pokemon {\n      ...PokemonFields\n    }\n  }\n"): (typeof documents)["\n  fragment OwnedPokemonFields on OwnedPokemon {\n    pokemonId\n    id\n    shiny\n    lucky\n    shadow\n    purified\n    mega\n    dynamax\n    gigantamax\n    background\n    level\n    cp\n    ivAttack\n    ivDefense\n    ivStamina\n    fastMove\n    chargedMove\n    chargedMove2\n    locationCard\n    pokemon {\n      ...PokemonFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment BattlePartyFields on BattleParty {\n    id\n    type\n    rating\n    members {\n      ...OwnedPokemonFields\n    }\n  }\n"): (typeof documents)["\n  fragment BattlePartyFields on BattleParty {\n    id\n    type\n    rating\n    members {\n      ...OwnedPokemonFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query BattleParties {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        position(tab: BATTLE)\n        notes {\n          ...NoteFields\n        }\n        battleParties {\n          ...BattlePartyFields\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query BattleParties {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        position(tab: BATTLE)\n        notes {\n          ...NoteFields\n        }\n        battleParties {\n          ...BattlePartyFields\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetBattleParty(\n    $accountId: ID!\n    $type: BattlePartyType!\n    $members: [OwnedPokemonInput!]!\n    $rating: BattleRating\n  ) {\n    setBattleParty(accountId: $accountId, type: $type, members: $members, rating: $rating) {\n      id\n      battleParties {\n        ...BattlePartyFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SetBattleParty(\n    $accountId: ID!\n    $type: BattlePartyType!\n    $members: [OwnedPokemonInput!]!\n    $rating: BattleRating\n  ) {\n    setBattleParty(accountId: $accountId, type: $type, members: $members, rating: $rating) {\n      id\n      battleParties {\n        ...BattlePartyFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment TradeFodderFields on TradeFodder {\n    id\n    accountId\n    quantity\n    note\n    createdAt\n    pokemon {\n      ...OwnedPokemonFields\n    }\n  }\n"): (typeof documents)["\n  fragment TradeFodderFields on TradeFodder {\n    id\n    accountId\n    quantity\n    note\n    createdAt\n    pokemon {\n      ...OwnedPokemonFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query TradeFodder {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        position(tab: TRADE)\n        notes {\n          ...NoteFields\n        }\n      }\n      tradeFodder {\n        ...TradeFodderFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query TradeFodder {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        position(tab: TRADE)\n        notes {\n          ...NoteFields\n        }\n      }\n      tradeFodder {\n        ...TradeFodderFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AddTradeFodder(\n    $accountId: ID!\n    $pokemon: OwnedPokemonInput!\n    $quantity: Int\n    $note: String\n  ) {\n    addTradeFodder(accountId: $accountId, pokemon: $pokemon, quantity: $quantity, note: $note) {\n      id\n      tradeFodder {\n        ...TradeFodderFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation AddTradeFodder(\n    $accountId: ID!\n    $pokemon: OwnedPokemonInput!\n    $quantity: Int\n    $note: String\n  ) {\n    addTradeFodder(accountId: $accountId, pokemon: $pokemon, quantity: $quantity, note: $note) {\n      id\n      tradeFodder {\n        ...TradeFodderFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateTradeFodder($id: ID!, $pokemon: OwnedPokemonInput, $quantity: Int, $note: String) {\n    updateTradeFodder(id: $id, pokemon: $pokemon, quantity: $quantity, note: $note) {\n      id\n      tradeFodder {\n        ...TradeFodderFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateTradeFodder($id: ID!, $pokemon: OwnedPokemonInput, $quantity: Int, $note: String) {\n    updateTradeFodder(id: $id, pokemon: $pokemon, quantity: $quantity, note: $note) {\n      id\n      tradeFodder {\n        ...TradeFodderFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteTradeFodder($id: ID!) {\n    deleteTradeFodder(id: $id) {\n      id\n      tradeFodder {\n        ...TradeFodderFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation DeleteTradeFodder($id: ID!) {\n    deleteTradeFodder(id: $id) {\n      id\n      tradeFodder {\n        ...TradeFodderFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment UnownFields on UnownCollection {\n    id\n    normal\n    shiny\n    lucky\n    xxl\n    xxs\n  }\n"): (typeof documents)["\n  fragment UnownFields on UnownCollection {\n    id\n    normal\n    shiny\n    lucky\n    xxl\n    xxs\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Unown {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        friendCode\n        referralCode\n        position(tab: UNOWN)\n        notes {\n          ...NoteFields\n        }\n        unown {\n          ...UnownFields\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query Unown {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        friendCode\n        referralCode\n        position(tab: UNOWN)\n        notes {\n          ...NoteFields\n        }\n        unown {\n          ...UnownFields\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetUnown($accountId: ID!, $letter: String!, $variant: UnownVariant!, $has: Boolean!) {\n    setUnown(accountId: $accountId, letter: $letter, variant: $variant, has: $has) {\n      id\n      unown {\n        ...UnownFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SetUnown($accountId: ID!, $letter: String!, $variant: UnownVariant!, $has: Boolean!) {\n    setUnown(accountId: $accountId, letter: $letter, variant: $variant, has: $has) {\n      id\n      unown {\n        ...UnownFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment WishlistColumnFields on WishlistColumn {\n    id\n    count\n    pokemon {\n      ...OwnedPokemonFields\n    }\n  }\n"): (typeof documents)["\n  fragment WishlistColumnFields on WishlistColumn {\n    id\n    count\n    pokemon {\n      ...OwnedPokemonFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Wishlist {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        position(tab: WISHLIST)\n        notes {\n          ...NoteFields\n        }\n        wishlist {\n          columnId\n          slots\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query Wishlist {\n    me {\n      id\n      groups {\n        ...GroupFields\n      }\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        position(tab: WISHLIST)\n        notes {\n          ...NoteFields\n        }\n        wishlist {\n          columnId\n          slots\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetWishlistSlot($accountId: ID!, $columnId: ID!, $index: Int!, $state: WishState!) {\n    setWishlistSlot(accountId: $accountId, columnId: $columnId, index: $index, state: $state) {\n      id\n      wishlist {\n        columnId\n        slots\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SetWishlistSlot($accountId: ID!, $columnId: ID!, $index: Int!, $state: WishState!) {\n    setWishlistSlot(accountId: $accountId, columnId: $columnId, index: $index, state: $state) {\n      id\n      wishlist {\n        columnId\n        slots\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AddWishlistColumn($pokemon: OwnedPokemonInput!, $count: Int) {\n    addWishlistColumn(pokemon: $pokemon, count: $count) {\n      id\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation AddWishlistColumn($pokemon: OwnedPokemonInput!, $count: Int) {\n    addWishlistColumn(pokemon: $pokemon, count: $count) {\n      id\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateWishlistColumn($id: ID!, $count: Int!) {\n    updateWishlistColumn(id: $id, count: $count) {\n      id\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n      accounts {\n        id\n        wishlist {\n          columnId\n          slots\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateWishlistColumn($id: ID!, $count: Int!) {\n    updateWishlistColumn(id: $id, count: $count) {\n      id\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n      accounts {\n        id\n        wishlist {\n          columnId\n          slots\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation MoveWishlistColumn($id: ID!, $beforeId: ID, $afterId: ID) {\n    moveWishlistColumn(id: $id, beforeId: $beforeId, afterId: $afterId) {\n      id\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation MoveWishlistColumn($id: ID!, $beforeId: ID, $afterId: ID) {\n    moveWishlistColumn(id: $id, beforeId: $beforeId, afterId: $afterId) {\n      id\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteWishlistColumn($id: ID!) {\n    deleteWishlistColumn(id: $id) {\n      id\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n      accounts {\n        id\n        wishlist {\n          columnId\n          slots\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation DeleteWishlistColumn($id: ID!) {\n    deleteWishlistColumn(id: $id) {\n      id\n      wishlistColumns {\n        ...WishlistColumnFields\n      }\n      accounts {\n        id\n        wishlist {\n          columnId\n          slots\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment MedalFields on Medal {\n    id\n    name\n    description\n    category\n    targets\n    builtIn\n    defaultTargets\n  }\n"): (typeof documents)["\n  fragment MedalFields on Medal {\n    id\n    name\n    description\n    category\n    targets\n    builtIn\n    defaultTargets\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Medals {\n    me {\n      id\n      medals {\n        ...MedalFields\n      }\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        friendCode\n        referralCode\n        notes {\n          ...NoteFields\n        }\n        medalProgress {\n          id\n          medalKey\n          progress\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query Medals {\n    me {\n      id\n      medals {\n        ...MedalFields\n      }\n      groups {\n        ...GroupFields\n      }\n      accounts {\n        ...SortFields\n        id\n        name\n        team\n        groupId\n        friendCode\n        referralCode\n        notes {\n          ...NoteFields\n        }\n        medalProgress {\n          id\n          medalKey\n          progress\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetMedalProgress($accountId: ID!, $medalKey: ID!, $progress: Int!) {\n    setMedalProgress(accountId: $accountId, medalKey: $medalKey, progress: $progress) {\n      id\n      medalProgress {\n        id\n        medalKey\n        progress\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SetMedalProgress($accountId: ID!, $medalKey: ID!, $progress: Int!) {\n    setMedalProgress(accountId: $accountId, medalKey: $medalKey, progress: $progress) {\n      id\n      medalProgress {\n        id\n        medalKey\n        progress\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SaveMedal($key: ID, $input: MedalInput!) {\n    saveMedal(key: $key, input: $input) {\n      id\n      medals {\n        ...MedalFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SaveMedal($key: ID, $input: MedalInput!) {\n    saveMedal(key: $key, input: $input) {\n      id\n      medals {\n        ...MedalFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteMedal($key: ID!) {\n    deleteMedal(key: $key) {\n      id\n      medals {\n        ...MedalFields\n      }\n      accounts {\n        id\n        medalProgress {\n          id\n          medalKey\n          progress\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation DeleteMedal($key: ID!) {\n    deleteMedal(key: $key) {\n      id\n      medals {\n        ...MedalFields\n      }\n      accounts {\n        id\n        medalProgress {\n          id\n          medalKey\n          progress\n        }\n      }\n    }\n  }\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;