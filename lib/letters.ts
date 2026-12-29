import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { MONTHS, PROPERTY } from "./config";
import { LETTERHEAD } from "./agreement";
import { header, footer, kpiBoxes, tableTheme, GREEN, RED, GREY } from "./exportPdf";
import type { MoveOut } from "./moveout";

const ksh = (n: number) => `KSh ${Math.round(n).toLocaleString()}`;

export interface RentLetter { floor: number; unit: string; tenant: string; from: number; to: number }

/** One page per tenant, ready to print and hand over. */
export function buildRentLetters(list: RentLetter[], year: number, month: number, today: string): jsPDF {
  const doc = new jsPDF();
  list.forEach((l, i) => {
    if (i) doc.addPage();
    header(doc, "Notice of rent change", `${PROPERTY.name} · ${LETTERHEAD[1]}, Nairobi`);
    doc.setTextColor(30, 35, 45); doc.setFont("helvetica", "normal"); doc.setFontSize(11);
    let y = 46;
    doc.text(today, 198, y, { align: "right" });
    doc.setFont("helvetica", "bold"); doc.text(l.tenant || "The tenant", 12, y); y += 6;
    doc.setFont("helvetica", "normal"); doc.text(`Floor ${l.floor}, ${l.unit}`, 12, y); y += 14;
    const say = (t: string) => { const lines = doc.splitTextToSize(t, 186) as string[]; doc.text(lines, 12, y); y += lines.length * 5.8 + 5; };
    say(`Dear ${l.tenant || "Tenant"},`);
    say(`This is to let you know that the monthly rent for your home, Floor ${l.floor}, ${l.unit}, will change from ${ksh(l.from)} to ${ksh(l.to)}, starting with the rent for ${MONTHS[month]} ${year}, due by the ${PROPERTY.dueDay}th of that month.`);
    say("Water and other charges are not part of this change and continue as before.");
    say("As your tenancy agreement provides, the deposit is increased when the monthly rent is reviewed upwards. We will agree with you how any difference is paid.");
    say("If you would like to talk about this, please contact the management. Thank you for being our tenant.");
    y += 8;
    doc.setDrawColor(120, 128, 140); doc.setLineWidth(0.3);
    doc.line(12, y + 12, 80, y + 12); doc.line(115, y + 12, 183, y + 12);
    doc.setFontSize(8); doc.setTextColor(...GREY);
    doc.text(`${PROPERTY.manager}, for the management`, 12, y + 17);
    doc.text("Received by the tenant (signature and date)", 115, y + 17);
  });
  footer(doc);
  return doc;
}

export function downloadRentLetters(list: RentLetter[], year: number, month: number, today: string) {
  buildRentLetters(list, year, month, today).save(`Menetekel_Rent_Notices_${MONTHS[month]}_${year}.pdf`);
}

/** The final account when a tenant leaves. */
export function buildMoveOut(m: MoveOut, sig: { tenant?: string; management?: string } = {}): jsPDF {
  const doc = new jsPDF() as jsPDF & { lastAutoTable: { finalY: number } };
  const d = m.data;
  header(doc, "Move-out statement", `${m.tenant} · Floor ${m.floor}, ${m.unit} · left on ${d.leftOn}`);
  let y = kpiBoxes(doc, 38, [
    { label: "Deposit held", value: ksh(d.deposit) },
    d.toLandlord > 0 ? { label: "Still to be paid by tenant", value: ksh(d.toLandlord), color: RED } : { label: "To refund to tenant", value: ksh(d.toTenant), color: GREEN },
  ]);
  const right = { halign: "right" as const };
  autoTable(doc, {
    ...tableTheme, startY: y,
    head: [["Item", "Amount (KSh)"]],
    body: [
      ["Deposit held", { content: d.deposit.toLocaleString(), styles: right }],
      ...(d.owed !== 0 ? [[d.owed > 0 ? "Less: rent and water owed" : "Add: rent paid ahead", { content: `${d.owed > 0 ? "-" : "+"} ${Math.abs(d.owed).toLocaleString()}`, styles: right }]] : []),
      ...d.deductions.map((x) => [`Less: ${x.what}`, { content: `- ${x.amount.toLocaleString()}`, styles: right }]),
    ],
    foot: [[d.toLandlord > 0 ? "Balance payable by the tenant" : "Refund payable to the tenant", { content: (d.toLandlord || d.toTenant).toLocaleString(), styles: right }]],
    footStyles: { fillColor: d.toLandlord > 0 ? RED : GREEN, textColor: [255, 255, 255], fontStyle: "bold" },
  });
  y = doc.lastAutoTable.finalY + 10;
  doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(30, 35, 45);
  if (d.note) { const l = doc.splitTextToSize(`Note: ${d.note}`, 186) as string[]; doc.text(l, 12, y); y += l.length * 5 + 6; }
  const l = doc.splitTextToSize("By signing, both sides agree that this is the full and final account for the tenancy and that the keys have been returned.", 186) as string[];
  doc.text(l, 12, y); y += l.length * 5 + 18;
  const line = (x: number, label: string, png?: string) => {
    if (png) { const p = doc.getImageProperties(png); const h = Math.min(15, (60 * p.height) / p.width); doc.addImage(png, "PNG", x + 2, y - h + 1, (h * p.width) / p.height, h); }
    doc.setDrawColor(120, 128, 140); doc.setLineWidth(0.3); doc.line(x, y, x + 70, y);
    doc.setFontSize(8); doc.setTextColor(...GREY); doc.text(label, x, y + 5);
  };
  line(12, `Tenant: ${m.tenant}`, sig.tenant); line(115, `For the management: ${PROPERTY.manager}`, sig.management);
  footer(doc);
  return doc;
}
export const downloadMoveOut = (m: MoveOut, sig?: { tenant?: string; management?: string }) =>
  buildMoveOut(m, sig).save(`Menetekel_Move_Out_F${m.floor}_${m.unit.replace(/\W+/g, "")}_${m.tenant.replace(/[^A-Za-z0-9]+/g, "_")}.pdf`);
