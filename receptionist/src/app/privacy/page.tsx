import { LegalPage, businessInfo } from "@/components/site-chrome";
import { APP_NAME } from "@/lib/brand";

export const metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  const { legalName, contactEmail } = businessInfo();
  return (
    <LegalPage title="Privacy Policy" updated="December 4, 2026">
      <p>
        This policy explains what information {legalName} collects when restaurants use {APP_NAME} and when their
        customers talk to it.
      </p>
      <h2>Information we collect</h2>
      <ul>
        <li>Restaurant account data: business name, address, contact email and phone, menu, hours and FAQs.</li>
        <li>
          Conversation data from restaurant customers: messages or call transcripts, and the name, phone number and
          reservation or order details they choose to give.
        </li>
        <li>Basic technical data such as IP address, used to prevent abuse.</li>
        <li>Payment data is handled by our reseller Dodo Payments; we do not store card numbers.</li>
      </ul>
      <h2>How we use it</h2>
      <ul>
        <li>To answer customers on behalf of the restaurant and show conversations, reservations and orders to it.</li>
        <li>To send notifications to the restaurant and to keep the Service secure and working.</li>
      </ul>
      <p>We do not sell personal information, and we do not use it for advertising.</p>
      <h2>Service providers</h2>
      <p>
        We use trusted providers to run the Service: hosting (Vercel), database (Supabase), AI models (via OpenRouter),
        voice and telephony providers, email delivery, and Dodo Payments for billing. They process data only to provide
        their service to us.
      </p>
      <h2>Retention and deletion</h2>
      <p>
        Data is kept while the restaurant&apos;s account is active. A restaurant can ask us to delete its data, and
        customers can ask the restaurant or us to delete their information.
      </p>
      <h2>Security</h2>
      <p>
        Data is encrypted in transit, access is limited to the restaurant&apos;s own account, and secret keys are never
        sent to the browser.
      </p>
      <h2>Contact</h2>
      <p>Privacy requests: {contactEmail ?? "use the contact details shown in your dashboard"}.</p>
    </LegalPage>
  );
}
