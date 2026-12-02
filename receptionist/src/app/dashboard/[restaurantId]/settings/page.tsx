import { requireRestaurantAccess } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, Field, inputClass } from "@/components/ui";
import { RestaurantFields } from "@/components/restaurant-fields";
import { WEEKDAY_LABELS } from "@/lib/hours";
import { WEEKDAYS } from "@/lib/types";
import { changePassword, updateHours, updateSettings } from "../actions";

export const metadata = { title: "Hours & settings" };

export default async function SettingsPage({ params }: PageProps<"/dashboard/[restaurantId]/settings">) {
  const { restaurantId } = await params;
  const { restaurant } = await requireRestaurantAccess(restaurantId);
  const hours = restaurant.opening_hours ?? {};

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="font-semibold">Opening hours</h2>
        <p className="mb-4 mt-1 text-sm text-slate-500">
          Add a second time range for a lunch/dinner split. A closing time earlier than the opening time means after
          midnight (e.g. 6:00 PM – 2:00 AM).
        </p>
        <ActionForm action={updateHours} className="space-y-3">
          <input type="hidden" name="restaurant_id" value={restaurant.id} />
          {WEEKDAYS.map((day) => {
            const ranges = hours[day];
            const closed = Array.isArray(ranges) && ranges.length === 0;
            const [r1, r2] = ranges ?? [];
            return (
              <div key={day} className="grid grid-cols-2 items-center gap-2 border-b border-slate-100 pb-3 sm:grid-cols-[110px_80px_1fr_1fr]">
                <span className="text-sm font-medium">{WEEKDAY_LABELS[day]}</span>
                <label className="flex items-center gap-1.5 text-sm text-slate-600">
                  <input type="checkbox" name={`${day}_closed`} defaultChecked={closed} /> Closed
                </label>
                <div className="col-span-2 flex items-center gap-1 sm:col-span-1">
                  <input type="time" name={`${day}_open1`} defaultValue={r1?.open ?? ""} className={inputClass} aria-label={`${day} opens`} />
                  <span className="text-slate-400">–</span>
                  <input type="time" name={`${day}_close1`} defaultValue={r1?.close ?? ""} className={inputClass} aria-label={`${day} closes`} />
                </div>
                <div className="col-span-2 flex items-center gap-1 sm:col-span-1">
                  <input type="time" name={`${day}_open2`} defaultValue={r2?.open ?? ""} className={inputClass} aria-label={`${day} opens (2nd)`} />
                  <span className="text-slate-400">–</span>
                  <input type="time" name={`${day}_close2`} defaultValue={r2?.close ?? ""} className={inputClass} aria-label={`${day} closes (2nd)`} />
                </div>
              </div>
            );
          })}
          <SubmitButton>Save hours</SubmitButton>
        </ActionForm>
      </Card>

      <Card>
        <h2 className="mb-4 font-semibold">Restaurant details</h2>
        <ActionForm action={updateSettings} className="space-y-5">
          <input type="hidden" name="restaurant_id" value={restaurant.id} />
          <RestaurantFields restaurant={restaurant} />
          <SubmitButton>Save details</SubmitButton>
        </ActionForm>
      </Card>

      <Card>
        <h2 className="mb-4 font-semibold">Change your password</h2>
        <ActionForm action={changePassword} resetOnSuccess className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <input type="hidden" name="restaurant_id" value={restaurant.id} />
          <Field label="New password">
            <input name="password" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
          </Field>
          <Field label="Repeat new password">
            <input name="confirm" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
          </Field>
          <SubmitButton variant="secondary">Change password</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
