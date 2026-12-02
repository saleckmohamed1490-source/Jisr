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
    <div className="grid gap-4 sm:grid-cols-2">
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
        <legend className="mb-1 block text-sm font-medium text-slate-700">Languages the AI speaks</legend>
        <div className="flex gap-4 py-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="languages" value="en" defaultChecked={langs.includes("en")} /> English
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="languages" value="es" defaultChecked={langs.includes("es")} /> Spanish
          </label>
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
