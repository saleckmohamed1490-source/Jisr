import { Field, inputClass } from "@/components/ui";
import { PLANS, RESTAURANT_STATUSES, type Restaurant } from "@/lib/types";

export const US_TIMEZONES = [
  ["America/New_York", "Eastern (New York, Miami)"],
  ["America/Chicago", "Central (Houston, Chicago)"],
  ["America/Denver", "Mountain (Denver)"],
  ["America/Phoenix", "Arizona (Phoenix)"],
  ["America/Los_Angeles", "Pacific (Los Angeles)"],
  ["America/Anchorage", "Alaska"],
  ["Pacific/Honolulu", "Hawaii"],
] as const;

/**
 * The restaurant detail fields. `admin` adds slug / owner / plan / status / trial
 * (things only you, the founder, should change).
 */
export function RestaurantFields({
  restaurant,
  admin = false,
}: {
  restaurant?: Partial<Restaurant>;
  admin?: boolean;
}) {
  const r = restaurant ?? {};
  const langs = r.languages ?? ["en", "es"];
  const tz = r.timezone ?? "America/Chicago";
  const tzOptions = US_TIMEZONES.some(([v]) => v === tz) ? US_TIMEZONES : [[tz, tz] as const, ...US_TIMEZONES];

  return (
    <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
      <Field label="Restaurant name">
        <input name="name" required defaultValue={r.name ?? ""} className={inputClass} placeholder="Saleck's Grill" />
      </Field>
      {admin ? (
        <Field label="Slug (used in links and the chat widget)" hint="Leave empty to generate from the name.">
          <input name="slug" defaultValue={r.slug ?? ""} className={inputClass} placeholder="salecks-grill" />
        </Field>
      ) : null}
      <Field label="Restaurant phone">
        <input name="phone" defaultValue={r.phone ?? ""} className={inputClass} placeholder="+1 713-555-0142" />
      </Field>
      <Field label="Cuisine">
        <input name="cuisine" defaultValue={r.cuisine ?? ""} className={inputClass} placeholder="American grill" />
      </Field>
      <Field label="Address" className="sm:col-span-2">
        <input name="address" defaultValue={r.address ?? ""} className={inputClass} placeholder="2410 Westheimer Rd, Houston, TX 77098" />
      </Field>
      <Field label="Timezone">
        <select name="timezone" defaultValue={tz} className={inputClass}>
          {tzOptions.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <fieldset>
        <legend className="mb-1.5 block text-[13px] font-medium text-zinc-700">Languages the AI speaks</legend>
        <div className="flex gap-2">
          {[
            ["en", "🇺🇸 English"],
            ["es", "🇲🇽 Spanish"],
          ].map(([value, label]) => (
            <label
              key={value}
              className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm shadow-xs transition has-[:checked]:border-indigo-300 has-[:checked]:bg-indigo-50 has-[:checked]:text-indigo-700"
            >
              <input type="checkbox" name="languages" value={value} defaultChecked={langs.includes(value)} className="size-4 accent-indigo-600" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Send summaries to (email)">
        <input name="notification_email" type="email" defaultValue={r.notification_email ?? ""} className={inputClass} />
      </Field>
      <Field label="Send summaries to (SMS phone)">
        <input name="notification_phone" defaultValue={r.notification_phone ?? ""} className={inputClass} placeholder="+1 713-555-0142" />
      </Field>

      {admin ? (
        <>
          <div className="border-t border-zinc-100 pt-4 sm:col-span-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Account (admin only)</p>
          </div>
          <Field label="Owner email (their login)" className="sm:col-span-2">
            <input name="owner_email" type="email" defaultValue={r.owner_email ?? ""} className={inputClass} />
          </Field>
          <Field label="Plan">
            <select name="plan" defaultValue={r.plan ?? "starter"} className={inputClass}>
              {Object.entries(PLANS).map(([value, p]) => (
                <option key={value} value={value}>
                  {p.label} (${p.price}/mo)
                </option>
              ))}
            </select>
          </Field>
          <Field label="Status">
            <select name="status" defaultValue={r.status ?? "trial"} className={inputClass}>
              {RESTAURANT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Trial ends on" hint="Only used while status is “trial”. Leave empty = 7 days from today.">
            <input
              name="trial_ends_at"
              type="date"
              defaultValue={r.trial_ends_at ? r.trial_ends_at.slice(0, 10) : ""}
              className={inputClass}
            />
          </Field>
        </>
      ) : null}
    </div>
  );
}
