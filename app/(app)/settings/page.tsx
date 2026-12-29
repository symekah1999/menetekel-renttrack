"use client";

import { useEffect, useRef, useState } from "react";
import { PROPERTY } from "@/lib/config";
import { FIRST_YEAR, calendarYear, getActiveYear, switchYear, exportBackup, importBackup } from "@/lib/store";
import { cloudConfigured } from "@/lib/supabase";
import { getMyProfile, listProfiles, setApproved, setMemberRole, pushAllLocal, Profile } from "@/lib/cloud";
import { loadDemoData } from "@/lib/demo";
import AuthGuard from "@/components/AuthGuard";
import { IconDownload, IconUpload, IconCheck } from "@/components/Icons";
import RentEditor from "@/components/RentEditor";
import AccountCard from "@/components/AccountCard";
import Fold from "@/components/Fold";
import Intro from "@/components/Intro";
import PasskeyCard from "@/components/PasskeyCard";
import AlertsCard from "@/components/AlertsCard";
import AutoReminders from "@/components/AutoReminders";
import CloudBackups from "@/components/CloudBackups";
import RentPlanner from "@/components/RentPlanner";
import { settingsTable } from "@/lib/settingsStore";
import { ROLE_LABEL, Role, asRole, isManager, useRole } from "@/lib/roles";
import ThemeSwitch from "@/components/ThemeSwitch";
import CalmSwitch from "@/components/CalmSwitch";

/** From the first year of records to next year. */
const yearChoices = () => Array.from({ length: calendarYear() + 2 - FIRST_YEAR }, (_, i) => FIRST_YEAR + i);

function SettingsPageInner() {
  const [year, setYear] = useState(() => calendarYear());
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [me, setMe] = useState<Profile | null>(null);
  const [team, setTeam] = useState<Profile[]>([]);
  const local = !cloudConfigured();

  useEffect(() => {
    setYear(getActiveYear());
    if (cloudConfigured()) {
      getMyProfile().then((p) => {
        setMe(p);
        if (p?.role === "owner") listProfiles().then(setTeam);
      });
    }
  }, []);

  const role = useRole();
  // The caretaker role is only offered once the database knows how to enforce it.
  const [ready2, setReady2] = useState(false);
  useEffect(() => { settingsTable.sync().then(() => setReady2(cloudConfigured() && !settingsTable.missing())).catch(() => { /* offline */ }); }, []);
  async function changeRole(p: Profile, r: Role) {
    if (await setMemberRole(p.id, r)) { setTeam((t) => t.map((x) => (x.id === p.id ? { ...x, role: r } : x))); setMsg(`${p.email} is now a ${ROLE_LABEL[r].toLowerCase()}. It takes effect the next time they open a page.`); }
    else setMsg("Could not change that. Check your connection and try again.");
  }

  async function toggleApproval(p: Profile) {
    const ok = await setApproved(p.id, !p.approved);
    if (ok) setTeam((t) => t.map((x) => (x.id === p.id ? { ...x, approved: !p.approved } : x)));
    else setMsg("Could not update that member. Check your connection and try again.");
  }

  async function migrateToCloud() {
    setMsg("Uploading this device's records…");
    const n = await pushAllLocal();
    setMsg(n > 0
      ? `Uploaded ${n} month record${n === 1 ? "" : "s"}. Where the cloud already had edits to the same units, the most recent edit was kept.`
      : "No local records found to upload.");
  }

  function changeYear(y: number) {
    switchYear(y);
    setYear(y);
    setMsg(y === calendarYear()
      ? `Back to ${y}. The app moves to each new year by itself.`
      : `Now showing ${y}. Payments you record go into ${y} until you switch back.`);
  }

  function doExport() {
    const json = exportBackup();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `menetekel-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg("Backup downloaded. Keep a copy somewhere safe, such as Google Drive.");
  }

  function doImport(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      if (!confirm("Importing replaces any month or ledger that is also in the backup. Continue?")) return;
      const res = importBackup(String(reader.result ?? ""));
      setMsg(res.ok ? `Restored ${res.keys} record${res.keys === 1 ? "" : "s"}. Reload any open pages.` : `Import failed: ${res.error}`);
      if (fileRef.current) fileRef.current.value = "";
    };
    reader.readAsText(file);
  }

  function doDemo() {
    if (!confirm("Fill this browser with fictional sample tenants and payments for the year? It replaces any records already saved here.")) return;
    const y = getActiveYear();
    const month = new Date().getFullYear() === y ? new Date().getMonth() : 9;
    const n = loadDemoData(y, month);
    setMsg(`Loaded sample data: ${month + 1} months and ${n} payments, all fictional.`);
  }

  return (
    <main className="shell page" style={{ maxWidth: 780 }}>
      <h1 className="h1 mb-8">Settings</h1>
      <div className="mb-16">
        <Intro>
        Accounts, backups and rents. Change any unit&apos;s rent below, from the month you choose.
      </Intro>
      </div>

      {msg && (
        <div className="banner banner-ok" role="status">
          <IconCheck /><span>{msg}</span>
          <button className="x" aria-label="Dismiss" onClick={() => setMsg(null)}>✕</button>
        </div>
      )}

      <AccountCard />
      <PasskeyCard onMsg={setMsg} />
      <AlertsCard />

      {cloudConfigured() && me?.role === "owner" && (
        <Fold id="team" title="Team" hint="Who can see and edit the records">
          <p className="muted mb-16">
            Everyone who has made an account. Managers can see and change everything. A caretaker can record payments,
            water and repairs, and sees no expenses or reports. Anyone not approved sees nothing.
          </p>
          {team.length === 0 ? (
            <p className="faint">Loading members…</p>
          ) : (
            <div className="stack gap-8">
              {team.map((p) => (
                <div key={p.id} className="member">
                  <div className="grow">
                    <div className="strong" style={{ overflowWrap: "anywhere" }}>
                      {p.email} {p.role === "owner" && <span className="pill pill-brand" style={{ marginLeft: 6 }}>Owner</span>}
                    </div>
                    <div className={`small ${p.approved ? "ok" : "owe"}`}>
                      {p.approved ? `Approved, ${ROLE_LABEL[asRole(p.role)].toLowerCase()} access` : "Waiting for approval, no access"}
                    </div>
                  </div>
                  {p.role !== "owner" && ready2 && (
                    <select className="select" style={{ width: 130 }} aria-label={`Role of ${p.email}`} value={asRole(p.role)} onChange={(e) => changeRole(p, e.target.value as Role)}>
                      <option value="member">Manager</option><option value="caretaker">Caretaker</option>
                    </select>
                  )}
                  {p.role !== "owner" && (
                    <button className={`btn btn-sm ${p.approved ? "btn-line" : "btn-primary"}`} onClick={() => toggleApproval(p)}>
                      {p.approved ? "Revoke" : "Approve"}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          <hr className="divider" />
          <button className="btn btn-line btn-sm" onClick={migrateToCloud}><IconUpload /> Upload this device&apos;s records</button>
          <p className="faint small mt-8">
            One-time move of everything saved in this browser to the cloud, so every approved account shares it.
            If someone already edited the same unit, the most recent edit wins.
          </p>
        </Fold>
      )}

      {isManager(role) && <Fold id="year" title="Active year" hint="Which year Collect and Reports show">
        <p className="muted mb-16">
          The app moves to each new year by itself on 1 January. Tenants and rents carry across, and unpaid
          balances are brought forward on the Cumulative page. Pick an earlier year here to look back or to record a late payment.
        </p>
        <div className="seg" role="group" aria-label="Year">
          {yearChoices().map((y) => (
            <button key={y} aria-pressed={y === year} onClick={() => changeYear(y)}>{y}</button>
          ))}
        </div>
      </Fold>}

      <Fold id="appearance" title="Appearance" hint="Theme and Calm mode">
        <p className="muted mb-16">Applies to this device only.</p>
        <ThemeSwitch />
        <hr className="divider" />
        <CalmSwitch />
      </Fold>

      {isManager(role) && <Fold id="backup" title="Backup and restore" hint="Download or restore all records">
        <p className="muted mb-16">
          {local
            ? "Records live in this browser only. Export a backup regularly; it also moves your data between phone and laptop."
            : "Records are saved to the cloud and cached on this device. A downloaded backup is still worth keeping, and includes the payments ledger."}
        </p>
        <div className="row gap-8 wrap">
          <button className="btn btn-primary" onClick={doExport}><IconDownload /> Export backup</button>
          <button className="btn btn-line" onClick={() => fileRef.current?.click()}><IconUpload /> Import backup</button>
          <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: "none" }} aria-label="Choose a backup file"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) doImport(f); }} />
        </div>
        {cloudConfigured() && me?.role === "owner" && <CloudBackups />}
      </Fold>}

      {local && (
        <Fold id="demo" title="Try it with sample data" hint="Fictional tenants for exploring">
          <p className="muted mb-16">
            Fills this browser with fictional tenants and payments so you can explore every screen.
            Only available while accounts aren&apos;t configured, so it can never touch real records.
          </p>
          <button className="btn btn-soft" onClick={doDemo}>Load sample data</button>
        </Fold>
      )}

      <Fold id="details" title="Property" hint="Name, manager, payment mode">
        {[
          ["Name", PROPERTY.name],
          ["Location", PROPERTY.location],
          ["Manager", PROPERTY.manager],
          ["Payment mode", PROPERTY.paymentMode],
          ["Rent due", `The ${PROPERTY.dueDay}th of every month`],
        ].map(([k, v]) => (
          <div className="set-row" key={k}><span className="muted">{k}</span><span className="strong">{v}</span></div>
        ))}
      </Fold>

      {isManager(role) && <><RentEditor key={year} year={year} onDone={setMsg} /><RentPlanner onDone={setMsg} />{cloudConfigured() && me && <AutoReminders owner={me.role === "owner"} />}</>}
    </main>
  );
}

export default function SettingsPage() {
  return (
    <AuthGuard>
      <SettingsPageInner />
    </AuthGuard>
  );
}
