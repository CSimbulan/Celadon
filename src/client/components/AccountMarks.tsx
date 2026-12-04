import { BulkChip } from "./BulkToggle";
import { FavoriteStar } from "./Groups";

/** The small gold "Main" tag beside the main account's name. */
export function MainChip() {
  return (
    <span
      title="Main account"
      className="bg-gold text-on-gold rounded-full px-1.5 text-[0.7rem] leading-4 font-semibold"
    >
      Main
    </span>
  );
}

/** What goes beside an account's name: its favorite star, Main and Bulk tags. */
export function AccountMarks({
  account,
  size = 14,
}: {
  account: { favorite?: boolean | null; main?: boolean | null; bulk?: boolean | null };
  size?: number;
}) {
  return (
    <>
      {account.favorite && <FavoriteStar size={size} />}
      {account.main && <MainChip />}
      {account.bulk && <BulkChip />}
    </>
  );
}
