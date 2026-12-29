import { IconAlert } from "./Icons";

/** Shown when the database has not been updated for this release. */
export default function NeedsSetup({ file = "supabase-release-2.sql" }: { file?: string }) {
  return (
    <div className="banner banner-warn" role="note">
      <IconAlert /><span>This needs a one-time database update: run <b>{file}</b> in Supabase (SQL Editor). Until then, entries here stay on this device.</span>
    </div>
  );
}
