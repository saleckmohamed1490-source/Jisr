import { CircleHelp, Pencil, Plus } from "lucide-react";
import { requireRestaurantAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { must } from "@/lib/dashboard-data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, CardHeader, EmptyState, Field, PageHeader, inputClass, textareaClass } from "@/components/ui";
import type { Faq } from "@/lib/types";
import { deleteFaq, saveFaq } from "../actions";

export const metadata = { title: "FAQs" };

const IDEAS = ["Parking", "Delivery apps", "Private events", "Allergies", "Kids menu", "Happy hour", "Dress code", "Wi-Fi"];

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
    <>
      <PageHeader title="FAQs" subtitle="Answers to questions customers often ask. The AI uses them word for word." />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-3 lg:col-span-3">
          {faqs.length === 0 ? (
            <EmptyState icon={CircleHelp} title="No questions yet">
              Add the questions your staff answer every day.
            </EmptyState>
          ) : (
            faqs.map((f) => (
              <Card key={f.id}>
                <p className="flex gap-2 font-medium text-zinc-900">
                  <CircleHelp className="mt-0.5 size-4 shrink-0 text-indigo-500" />
                  {f.question}
                </p>
                <p className="mt-1.5 whitespace-pre-line pl-6 text-sm text-zinc-600">{f.answer}</p>
                <details className="mt-3 pl-6">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-zinc-500 hover:text-indigo-600">
                    <Pencil className="size-3" /> Edit
                  </summary>
                  <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50/60 p-4">
                    <ActionForm action={saveFaq} className="space-y-4">
                      <input type="hidden" name="restaurant_id" value={restaurant.id} />
                      <input type="hidden" name="id" value={f.id} />
                      <FaqFields faq={f} />
                      <SubmitButton>Save changes</SubmitButton>
                    </ActionForm>
                    <ActionForm action={deleteFaq} className="mt-3" confirmMessage="Remove this question?">
                      <input type="hidden" name="restaurant_id" value={restaurant.id} />
                      <input type="hidden" name="id" value={f.id} />
                      <SubmitButton variant="danger">Remove</SubmitButton>
                    </ActionForm>
                  </div>
                </details>
              </Card>
            ))
          )}
        </div>

        <div className="lg:col-span-2">
          <Card className="lg:sticky lg:top-10">
            <CardHeader icon={Plus} title="Add a question" />
            <ActionForm action={saveFaq} resetOnSuccess className="space-y-4">
              <input type="hidden" name="restaurant_id" value={restaurant.id} />
              <FaqFields />
              <SubmitButton>
                <Plus className="size-4" /> Add question
              </SubmitButton>
            </ActionForm>
            <div className="mt-5 border-t border-zinc-100 pt-4">
              <p className="mb-2 text-xs font-medium text-zinc-500">Ideas</p>
              <div className="flex flex-wrap gap-1.5">
                {IDEAS.map((i) => (
                  <span key={i} className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-600">
                    {i}
                  </span>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

function FaqFields({ faq }: { faq?: Faq }) {
  return (
    <>
      <Field label="Question">
        <input name="question" required defaultValue={faq?.question} className={inputClass} placeholder="Do you have parking?" />
      </Field>
      <Field label="Answer">
        <textarea name="answer" required rows={3} defaultValue={faq?.answer} className={textareaClass} placeholder="Yes, free parking behind the restaurant." />
      </Field>
    </>
  );
}
