import { LegalPage, businessInfo } from "@/components/site-chrome";
import { APP_NAME } from "@/lib/brand";

export const metadata = { title: "Terms of Service" };

export default function TermsPage() {
  const { legalName, contactEmail } = businessInfo();
  return (
    <LegalPage title="Terms of Service" updated="December 4, 2026">
      <p>
        These terms govern your use of {APP_NAME} (the &quot;Service&quot;), operated by {legalName} (&quot;we&quot;, &quot;us&quot;). By
        creating an account or paying for a subscription you agree to these terms.
      </p>
      <h2>1. The Service</h2>
      <p>
        {APP_NAME} is software that answers restaurant phone calls, website chats and social media messages using
        artificial intelligence. It can answer questions, record reservation and pickup-order requests, and show them
        in your dashboard. Reservations and orders are requests: your staff remain responsible for confirming them.
      </p>
      <h2>2. Your responsibilities</h2>
      <ul>
        <li>Keep your menu, prices, opening hours and FAQs accurate in the dashboard.</li>
        <li>Review conversations, reservations and orders regularly, and call customers back when flagged.</li>
        <li>Keep your login private and tell us at once if you think it has been misused.</li>
        <li>Use the Service lawfully, including laws on call recording and customer data that apply to you.</li>
      </ul>
      <h2>3. AI limitations</h2>
      <p>
        AI can make mistakes. We do not guarantee that every answer is correct or that every call or message is handled.
        The Service must not be relied on for emergencies, medical or allergy guarantees.
      </p>
      <h2>4. Subscription and payment</h2>
      <p>
        The Service is billed monthly in advance at the price shown on our pricing page. A free trial may be offered.
        Subscriptions renew automatically until cancelled. Our order process is conducted by our online reseller and
        Merchant of Record, Dodo Payments, who handles payments, invoices and sales tax.
      </p>
      <h2>5. Cancellation</h2>
      <p>
        You can cancel at any time; the Service stays active until the end of the paid month. See our Refund Policy for
        refunds.
      </p>
      <h2>6. Availability and changes</h2>
      <p>
        We aim for high availability but the Service depends on third-party providers (telephony, AI, hosting) and may
        occasionally be interrupted. We may update the Service and these terms; material changes will be announced by
        email or in the dashboard.
      </p>
      <h2>7. Liability</h2>
      <p>
        To the maximum extent permitted by law, our total liability is limited to the amount you paid us in the three
        months before the claim. We are not liable for lost profits or indirect damages.
      </p>
      <h2>8. Termination</h2>
      <p>We may suspend accounts that do not pay or that misuse the Service.</p>
      <h2>9. Contact</h2>
      <p>Questions about these terms: {contactEmail ?? "use the contact details shown in your dashboard"}.</p>
    </LegalPage>
  );
}
