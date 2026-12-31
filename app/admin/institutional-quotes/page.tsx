import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Admin routes are protected by the existing fail-closed proxy.
export default async function InstitutionalQuotesPage() {
  const requests = await prisma.contactInquiry.findMany({
    where: { topic: { startsWith: "institution-" }, email: { not: "qa-invoice@invalid.example" } },
    orderBy: { createdAt: "desc" }, take: 200,
  });
  return <main style={{background:"#0c0f12",color:"#e7e2d8",minHeight:"100vh",padding:32}}>
    <Link href="/admin">← Konfydence OS</Link>
    <h1>Institutional quote requests</h1>
    <p>These are enquiries, not paid orders. Confirm scope and seat count, then issue the official annual bank-transfer invoice after acceptance.</p>
    <p><Link href="/admin/lockscreens/orders">Lockscreen orders and renewals →</Link></p>
    <div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left",borderSpacing:12}}>
      <thead><tr><th>Received</th><th>Organisation</th><th>Contact</th><th>Seats</th><th>Topic / request</th><th>Notification</th></tr></thead>
      <tbody>{requests.map(r=><tr key={r.id}><td>{r.createdAt.toLocaleDateString()}</td><td>{r.organization || "—"}</td><td>{r.name}<br/>{r.email}</td><td>{r.seatCount || "—"}</td><td>{r.topic}<p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",maxWidth:420}}>{r.message}</p></td><td>{r.smtpStatus}</td></tr>)}</tbody>
    </table></div>
    {!requests.length && <p>No institutional quote requests yet.</p>}
  </main>;
}
