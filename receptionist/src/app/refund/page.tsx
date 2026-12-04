import { LegalPage, businessInfo } from "@/components/site-chrome";

export const metadata = { title: "Refund Policy" };

export default function RefundPage() {
  const { contactEmail } = businessInfo();
  return (
    <LegalPage title="Refund Policy" updated="December 4, 2026">
      <p>We want you to be happy with the Service. That is why every restaurant can try it for free before paying.</p>
      <h2>Free trial</h2>
      <p>New restaurants get a free trial. You are not charged if you cancel before it ends.</p>
      <h2>First payment: 14-day money-back guarantee</h2>
      <p>
        If you are not satisfied, ask for a refund within 14 days of your first payment and we will refund it in
        full.
      </p>
      <h2>Later months</h2>
      <p>
        You can cancel any time. Cancellation stops the next renewal; the current month is not refunded, and the Service
        keeps working until it ends.
      </p>
      <h2>How to ask</h2>
      <p>
        Email {contactEmail ?? "us using the contact details in your dashboard"} with your restaurant name. Refunds are
        processed by our reseller Dodo Payments to the original payment method, usually within 5–10 business days.
      </p>
    </LegalPage>
  );
}
