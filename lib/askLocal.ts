import { MONTHS, PROPERTY } from "./config";
import type { Facts, UnitFact } from "./facts";

/**
 * Answers to the everyday questions, worked out on the phone: free, instant,
 * private and never a guess. Returns null when it doesn't understand, so the
 * AI helper (if it is switched on) can have a go.
 */
export function answerLocally(question: string, f: Facts): string | null {
  const q = question.toLowerCase().replace(/['’]/g, "").replace(/[?!.,]/g, " ").replace(/\s+/g, " ").trim();
  if (!q) return null;
  // Drafting, reasons, advice and comparisons need more than a lookup.
  if (/\b(why|draft|write|compose|explain|suggest|advice|advise|should|compare|better|worse|if|translate|swahili)\b/.test(q)) return null;
  const month = MONTHS[f.month];
  const ksh = (n: number) => `KSh ${Math.round(n).toLocaleString()}`;
  const named = MONTHS.findIndex((m) => q.includes(m.toLowerCase()));
  const other = named >= 0 && named !== f.month;
  const fl = q.match(/\bfloor (\d)\b/) ?? q.match(/\b(ground|first|second|third|fourth) floor\b/);
  const floor = !fl ? null : /\d/.test(fl[1]) ? +fl[1] : ["ground", "first", "second", "third", "fourth"].indexOf(fl[1]);
  const un = q.match(/\b(?:unit|room|house) ?(\d)(?: ?\+ ?\d)?\b/);
  const label = (u: UnitFact) => `Floor ${u.floor}, ${u.unit}${u.tenant ? ` (${u.tenant})` : ""}`;
  const list = (us: UnitFact[], line: (u: UnitFact) => string) => us.map((u) => `• ${line(u)}`).join("\n");
  const inScope = f.units.filter((u) => floor === null || u.floor === floor);
  const where = floor === null ? "" : ` on floor ${floor}`;
  const notOpen = `${month} ${f.year} has not been opened yet, so there is nothing to report for it.`;

  const oneUnit = (u: UnitFact) =>
    u.vacant ? `Floor ${u.floor}, ${u.unit} is vacant. Its rent is ${ksh(u.rent)}.${u.total > 0 ? ` ${ksh(u.total)} is still owed from before.` : ""}`
      : `${label(u)}: ${ksh(u.due)} due for ${month}, ${ksh(u.paid)} paid, ${u.balance > 0 ? `${ksh(u.balance)} to go` : u.balance < 0 ? `${ksh(-u.balance)} ahead` : "fully paid"}.${u.total > Math.max(0, u.balance) ? ` With earlier months, ${ksh(u.total)} is owed in all.` : ""}`;

  if (other) {
    const m = f.months.find((x) => x.month === named);
    if (/collect|received|total|how much|came in/.test(q) && floor === null && !un) return m ? `${MONTHS[named]} ${f.year}: ${ksh(m.collected)} collected of ${ksh(m.charged)} charged${m.charged > 0 ? ` (${Math.round((m.collected / m.charged) * 100)}%)` : ""}.` : `${MONTHS[named]} ${f.year} was not opened.`;
    return null;
  }
  if (un && floor !== null) {
    const u = f.units.find((x) => x.floor === floor && x.unit.replace(/^Unit /, "").split("+").includes(un[1]));
    return u ? (f.opened ? oneUnit(u) : notOpen) : `There is no unit ${un[1]} on floor ${floor}.`;
  }
  // By name. Whole words only, and never one so short that it could be anything.
  const people = f.units.filter((u) => !u.vacant && u.tenant.toLowerCase().replace(/['’]/g, "").split(/[^\p{L}]+/u).some((w) => w.length > 2 && q.split(" ").includes(w)));
  if (people.length > 0 && people.length <= 6) return f.opened ? people.map(oneUnit).join("\n") : notOpen;

  if (/\b(vacant|empty|unoccupied)\b/.test(q)) {
    const v = inScope.filter((u) => u.vacant);
    return v.length ? `${v.length} vacant${where}:\n${list(v, (u) => `Floor ${u.floor}, ${u.unit}, rent ${ksh(u.rent)}`)}` : `Nothing is vacant${where}.`;
  }
  if (/\brepairs?\b|\bbroken\b|\bfix(ed|ing)?\b/.test(q)) {
    return f.repairs.length ? `${f.repairs.length} open:\n${f.repairs.map((r) => `• ${r.where}: ${r.title}, ${r.status.toLowerCase()}, ${r.days} day${r.days === 1 ? "" : "s"}${r.urgent ? ", urgent" : ""}`).join("\n")}` : "There are no open repairs.";
  }
  if (/\b(spent|spend|spending|expenses?|costs?)\b/.test(q)) {
    const all = f.spent.reduce((s, x) => s + x.amount, 0), now = f.spent.find((x) => x.month === f.month)?.amount ?? 0;
    return `${ksh(now)} spent in ${month}, and ${ksh(all)} so far in ${f.year}.`;
  }
  const owing = /\b(who|which|list|show|anyone|units?|tenants?)\b.*\b(owe|owes|owing|late|behind|debt|debts|arrears|unpaid|not paid|hasnt paid|havent paid|didnt pay|did not pay|has not paid|have not paid|yet to pay|balance)\b|\b(defaulters|late payers)\b/.test(q) || /^(owing|arrears|unpaid|debts?)$/.test(q);
  if (owing) {
    if (!f.opened) return notOpen;
    const allTime = /\b(all|total|altogether|arrears|earlier|every month|in all)\b/.test(q);
    const us = inScope.filter((u) => (allTime ? u.total : u.balance) > 0).sort((a, b) => (allTime ? b.total - a.total : b.balance - a.balance));
    if (!us.length) return `Nobody${where} owes anything${allTime ? "" : ` for ${month}`}.`;
    const sum = us.reduce((s, u) => s + (allTime ? u.total : u.balance), 0);
    return `${us.length} unit${us.length === 1 ? "" : "s"}${where} ${us.length === 1 ? "has" : "have"} ${ksh(sum)} to pay${allTime ? ", earlier months included" : ` for ${month}`}${f.beforeDue && !allTime ? `. It is not late until after the ${PROPERTY.dueDay}th` : ""}:\n${list(us, (u) => `${label(u)}: ${(allTime ? u.total : u.balance).toLocaleString()}`)}`;
  }
  if (/\b(not|nt|hasnt|havent|didnt|never)\b/.test(q)) return null; // a "not" we did not understand: never answer the opposite
  if (/\bwho\b.*\b(paid|cleared|clear)\b/.test(q)) {
    if (!f.opened) return notOpen;
    const us = inScope.filter((u) => !u.vacant && u.balance <= 0);
    return us.length ? `${us.length} fully paid${where} for ${month}:\n${list(us, label)}` : `Nobody${where} has paid in full for ${month} yet.`;
  }
  if (/\b(outstanding|owed|owing|arrears)\b/.test(q)) {
    const m = inScope.reduce((s, u) => s + Math.max(0, u.balance), 0), t = inScope.reduce((s, u) => s + Math.max(0, u.total), 0);
    return `${ksh(m)} is outstanding${where} for ${month}, and ${ksh(t)} with earlier months included.`;
  }
  if (/\b(collected|collection|received|came in|how much|total|rate|progress)\b/.test(q)) {
    if (!f.opened) return notOpen;
    const due = inScope.filter((u) => !u.vacant).reduce((s, u) => s + u.due, 0), paid = inScope.reduce((s, u) => s + u.paid, 0);
    return `${ksh(paid)} collected${where} for ${month}, of ${ksh(due)} due${due > 0 ? ` (${Math.round((paid / due) * 100)}%)` : ""}.`;
  }
  return null;
}
