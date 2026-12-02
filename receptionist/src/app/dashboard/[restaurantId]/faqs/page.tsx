import { requireRestaurantAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { must } from "@/lib/dashboard-data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, EmptyState, Field, inputClass } from "@/components/ui";
import type { Faq } from "@/lib/types";
import { deleteFaq, saveFaq } from "../actions";

export const metadata = { title: "FAQs" };

const IDEAS = "Parking? Delivery apps? Private events? Allergies? Kids menu? Happy hour? Dress code? Wi-Fi?";

export default async function FaqsPage({ params }: PageProps<"/dashboard/[restaurantId]/faqs">) {
  const { restaurantId } = await params;
  const { restaurant } = await requireRestaurantAccess(restaurantId);
  const faqs = must<Faq[]>(
    await supabaseAdmin()
      .from("faqs")
      .select("*")
      .eq("restaurant_id", restaurant.id)
      .order("sort_order")
      .order("created_at"),
    "faqs.list_failed",
    { restaurantId },
  );

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-600">
        Answers to questions customers often ask. The AI uses these word for word. Ideas: {IDEAS}
      </p>

      <Card>
        <h2 className="mb-4 font-semibold">Add a question</h2>
        <ActionForm action={saveFaq} resetOnSuccess className="space-y-4">
          <input type="hidden" name="restaurant_id" value={restaurant.id} />
          <FaqFields />
          <SubmitButton>Add question</SubmitButton>
        </ActionForm>
      </Card>

      {faqs.length === 0 ? (
        <EmptyState>No questions yet.</EmptyState>
      ) : (
        <div className="space-y-3">
          {faqs.map((f) => (
            <Card key={f.id}>
              <p className="font-medium">{f.question}</p>
              <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{f.answer}</p>
              <details className="mt-2">
                <summary className="cursor-pointer text-sm text-slate-500 hover:text-slate-900">Edit</summary>
                <ActionForm action={saveFaq} className="mt-3 space-y-4">
                  <input type="hidden" name="restaurant_id" value={restaurant.id} />
                  <input type="hidden" name="id" value={f.id} />
                  <FaqFields faq={f} />
                  <SubmitButton>Save</SubmitButton>
                </ActionForm>
                <ActionForm action={deleteFaq} className="mt-2" confirmMessage="Remove this question?">
                  <input type="hidden" name="restaurant_id" value={restaurant.id} />
                  <input type="hidden" name="id" value={f.id} />
                  <SubmitButton variant="danger">Remove</SubmitButton>
                </ActionForm>
              </details>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function FaqFields({ faq }: { faq?: Faq }) {
  return (
    <>
      <Field label="Question">
        <input name="question" required defaultValue={faq?.question} className={inputClass} placeholder="Do you have parking?" />
      </Field>
      <Field label="Answer">
        <textarea
          name="answer"
          required
          rows={3}
          defaultValue={faq?.answer}
          className={inputClass}
          placeholder="Yes, free parking behind the restaurant."
        />
      </Field>
    </>
  );
}
