import { LegalLayout, legalMetadata, type LegalSection } from "@/components/LegalLayout";

export const metadata = legalMetadata("Privacy", "How Canvasly handles account details, boards, live collaboration, and browser storage.", "/privacy");

// TODO: Have this notice reviewed before launch. Confirm operators, providers, retention periods, and contact details.
const sections: LegalSection[] = [
  { id: "what-we-collect", title: "What we collect and why", body: <>
    <p>We use your name and email address to create your account, identify you to collaborators, and manage board access. If you sign in with a password, we store a one-way password hash so we can verify it later.</p>
    <p>We save board content, including drawings, text, and uploaded images, so you can reopen boards and work with others. During a live session, peers can see your display name, cursor position, and edits.</p>
    <p>Canvasly and its hosting services may process basic technical data such as IP addresses, browser information, and request or error logs to operate the app, troubleshoot problems, and limit abuse.</p>
  </> },
  { id: "storage-and-cookies", title: "Storage and cookies", body: <>
    <p>Account records, board access, and saved boards are stored in the deployment’s PostgreSQL database. Live collaboration also sends data between connected browsers.</p>
    <p>Canvasly uses an essential session cookie to keep you signed in. Browser storage retains preferences, guest display settings, and local copies of boards for faster loading and offline access. You can clear those copies in your browser settings.</p>
  </> },
  { id: "sharing-and-guests", title: "Sharing and guest access", body: <>
    <p>Anyone with a public board link can open that board, and guests can draw without an account. The app assigns guests a display identity for the board.</p>
    <p>Invite-only board pages require account access. Live collaboration has separate access limitations, so keep sensitive information out of demo boards. Other participants can retain screenshots or exports after sharing ends.</p>
  </> },
  { id: "retention-and-deletion", title: "Retention and deletion", body: <>
    <p>We keep saved boards and account records while they are needed to provide the service. Session records expire. Retention for technical logs and backups depends on the deployment and its providers.</p>
    <p>Board owners can use the board’s options menu in the dashboard to delete a board. Copies in other browsers or exports may still exist. To delete your account, open your account menu and choose Delete account. This removes your account, sessions, memberships and boards you own from Canvasly’s database. Boards owned by other people remain available to them.</p>
  </> },
  { id: "service-providers", title: "Service providers", body: <>
    <p>The deployment uses a web host, a PostgreSQL provider, and a signaling service to connect collaborators. The recommended setup uses Render or Vercel, Neon, and Cloudflare. The operator should confirm the providers active for this deployment.</p>
    <p>Optional Google sign-in uses Google to verify your identity. Canvasly currently uses email addresses for accounts and teammate lookup. It does not send invitation or password-reset emails.</p>
  </> },
  { id: "children-and-changes", title: "Children and changes to this notice", body: <>
    <p>Canvasly is intended for general collaboration. If you believe a child’s information has been added without appropriate permission, use the private contact below when available.</p>
    <p>We will update this notice when our practices change and revise the date at the top. Review it when you return to Canvasly.</p>
  </> },
];

export default function PrivacyPage() {
  return <LegalLayout title="Privacy" summary="Canvasly saves your account details and boards so you can return to them. Your sharing settings determine which guests and collaborators may open a board." sections={sections} related={{ href: "/terms", label: "Canvasly Terms" }} />;
}
