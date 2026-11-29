import { LegalLayout, legalMetadata, type LegalSection } from "@/components/LegalLayout";

export const metadata = legalMetadata("Terms", "The terms for using Canvasly, creating and sharing boards, and working with other people.", "/terms");

// TODO: Have these terms reviewed before launch. Confirm the operator, applicable law, and consumer protections.
const sections: LegalSection[] = [
  { id: "acceptable-use", title: "Acceptable use", body: <p>Use Canvasly for lawful collaboration. Respect other people’s work, privacy, and access. Do not harass others, distribute malware, interfere with the service, or try to enter boards without permission.</p> },
  { id: "your-content", title: "Your content and ownership", body: <p>You keep ownership of the content you create or upload. Share only material you have permission to use. You allow Canvasly to store, display, and transmit it as needed to provide the board and its sharing features.</p> },
  { id: "sharing", title: "Sharing and public links", body: <p>Check who can access a board before sharing it. Anyone with a public link can open it, and recipients can forward the link or keep a copy. Use invite-only access where appropriate and avoid sensitive content on demo boards.</p> },
  { id: "availability", title: "Availability and warranties", body: <p>Canvasly is provided as is, without a promise that it will always be available or work without errors. Maintenance, network outages, and changes can interrupt access. Export a copy of important work.</p> },
  { id: "liability", title: "Limits of liability", body: <p>Where the law allows, the project operator is not responsible for indirect losses arising from service interruptions, lost content, or other people’s use of shared boards. Any rights you have under applicable law continue to apply.</p> },
  { id: "termination-and-changes", title: "Ending access and changes to these terms", body: <><p>You can sign out and stop using Canvasly whenever you like. The operator may restrict access to address abuse, security risks, or legal requirements.</p><p>If these terms change, we will update this page and the date above.</p></> },
];

export default function TermsPage() {
  return <LegalLayout title="Terms" summary="Respect other people’s work, share carefully, and export anything important. You keep ownership of what you create." sections={sections} related={{ href: "/privacy", label: "Canvasly Privacy" }} />;
}
