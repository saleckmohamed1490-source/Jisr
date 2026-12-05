import { Clock, KeyRound, MessageSquareText, Store } from "lucide-react";
import { env } from "@/lib/env";
import { requireRestaurantAccess } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, CardHeader, Field, PageHeader, inputClass } from "@/components/ui";
import { RestaurantFields } from "@/components/restaurant-fields";
import { WEEKDAY_LABELS } from "@/lib/hours";
import { CHAT_PLANS, WEEKDAYS } from "@/lib/types";
import { changePassword, updateHours, updateSettings } from "../actions";

export const metadata = { title: "Hours & settings" };

const timeInput = inputClass.replace("w-full", "w-full min-w-0");

export default async function SettingsPage({ params }: PageProps<"/dashboard/[restaurantId]/settings">) {
  const { restaurantId } = await params;
  const { restaurant } = await requireRestaurantAccess(restaurantId);
  const hours = restaurant.opening_hours ?? {};

  return (
    <>
      <PageHeader title="Hours & settings" subtitle="What the AI tells customers about when and where you're open." />

      <div className="space-y-6">
        <Card>
          <CardHeader
            icon={Clock}
            title="Opening hours"
            description="Add a second range for a lunch/dinner split. A closing time earlier than the opening time means after midnight."
          />
          <ActionForm action={updateHours}>
            <input type="hidden" name="restaurant_id" value={restaurant.id} />
            <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200/80">
              <div className="hidden grid-cols-[130px_100px_1fr_1fr] gap-4 bg-zinc-50/70 px-4 py-2 text-xs font-medium text-zinc-500 sm:grid">
                <span>Day</span>
                <span />
                <span>Hours</span>
                <span>Second range (optional)</span>
              </div>
              {WEEKDAYS.map((day) => {
                const ranges = hours[day];
                const closed = Array.isArray(ranges) && ranges.length === 0;
                const [r1, r2] = ranges ?? [];
                return (
                  <div key={day} className="grid grid-cols-2 items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[130px_100px_1fr_1fr]">
                    <span className="text-sm font-medium text-zinc-900">{WEEKDAY_LABELS[day]}</span>
                    <label className="flex items-center justify-end gap-2 text-sm text-zinc-600 sm:justify-start">
                      <input type="checkbox" name={`${day}_closed`} defaultChecked={closed} className="size-4 accent-indigo-600" /> Closed
                    </label>
                    <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                      <input type="time" name={`${day}_open1`} defaultValue={r1?.open ?? ""} className={timeInput} aria-label={`${day} opens`} />
                      <span className="text-zinc-400">–</span>
                      <input type="time" name={`${day}_close1`} defaultValue={r1?.close ?? ""} className={timeInput} aria-label={`${day} closes`} />
                    </div>
                    <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                      <input type="time" name={`${day}_open2`} defaultValue={r2?.open ?? ""} className={timeInput} aria-label={`${day} opens (2nd)`} />
                      <span className="text-zinc-400">–</span>
                      <input type="time" name={`${day}_close2`} defaultValue={r2?.close ?? ""} className={timeInput} aria-label={`${day} closes (2nd)`} />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-5">
              <SubmitButton>Save hours</SubmitButton>
            </div>
          </ActionForm>
        </Card>

        <Card>
          <CardHeader icon={Store} title="Restaurant details" description="Used by the AI and for your notifications." />
          <ActionForm action={updateSettings} className="space-y-6">
            <input type="hidden" name="restaurant_id" value={restaurant.id} />
            <RestaurantFields restaurant={restaurant} />
            <SubmitButton>Save details</SubmitButton>
          </ActionForm>
        </Card>

        {CHAT_PLANS.includes(restaurant.plan) ? (
          <Card>
            <CardHeader
              icon={MessageSquareText}
              title="Website chat"
              description="Paste this one line into your website, just before </body>. A chat bubble appears in the corner."
            />
            <pre className="overflow-x-auto rounded-xl bg-zinc-900 p-4 text-xs leading-relaxed text-zinc-100 select-all">
              {`<script src="${env.appUrl()}/widget.js" data-restaurant="${restaurant.slug}" async></script>`}
            </pre>
            <p className="mt-3 text-sm text-zinc-500">
              Or share the chat page directly:{" "}
              <a className="text-indigo-600 hover:underline" href={`/chat/${restaurant.slug}`} target="_blank" rel="noreferrer">
                {env.appUrl()}/chat/{restaurant.slug}
              </a>
            </p>
          </Card>
        ) : null}

        <Card>
          <CardHeader icon={KeyRound} title="Change your password" />
          <ActionForm action={changePassword} resetOnSuccess className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <input type="hidden" name="restaurant_id" value={restaurant.id} />
            <Field label="New password">
              <input name="password" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
            </Field>
            <Field label="Repeat new password">
              <input name="confirm" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
            </Field>
            <SubmitButton variant="secondary" className="h-10">
              Change password
            </SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
