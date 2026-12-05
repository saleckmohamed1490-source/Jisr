"use client";

import { startTransition, useActionState, useState } from "react";
import { ArrowLeft, ArrowRight, CircleAlert, LoaderCircle, Sparkles } from "lucide-react";
import { BUSINESS_TYPE_KEYS, BUSINESS_TYPES, type BusinessType } from "@/lib/business-types";
import { US_TIMEZONES } from "@/components/restaurant-fields";
import { Field, buttonClass, inputClass, textareaClass } from "@/components/ui";
import { WEEKDAYS, type Weekday } from "@/lib/types";
import { WEEKDAY_LABELS } from "@/lib/hours";
import { createBusiness } from "./actions";

const STEPS = ["Business", "Details", "Hours", "Catalog", "Questions", "Almost done"] as const;

const CALLS = ["Fewer than 10", "10–30", "30–100", "More than 100", "Not sure"];
const HEARD = ["TikTok", "Instagram / Facebook", "Google", "A friend", "Other"];
const HANDLING = ["I answer myself", "My staff answers", "Voicemail", "We miss many calls", "Another answering service"];

function Chips({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={`rounded-full border px-3.5 py-1.5 text-sm transition-all duration-300 hover:scale-[1.03] ${
            value === o ? "border-indigo-400 bg-indigo-50 text-indigo-700 shadow-sm" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
          }`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export function Wizard() {
  const [state, formAction, pending] = useActionState(createBusiness, null);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");

  const [type, setType] = useState<BusinessType | "">("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [timezone, setTimezone] = useState("America/Chicago");
  const [languages, setLanguages] = useState<string[]>(["en"]);
  const [category, setCategory] = useState("");
  const [email, setEmail] = useState("");
  const [always, setAlways] = useState(false);
  const [open, setOpen] = useState("09:00");
  const [close, setClose] = useState("17:00");
  const [closedDays, setClosedDays] = useState<Weekday[]>([]);
  const [itemsText, setItemsText] = useState("");
  const [faqs, setFaqs] = useState<Record<string, string>>({});
  const [calls, setCalls] = useState("");
  const [heard, setHeard] = useState("");
  const [handling, setHandling] = useState("");
  const [priority, setPriority] = useState("");

  const cfg = type ? BUSINESS_TYPES[type] : null;
  const last = STEPS.length - 1;

  function next() {
    setError("");
    if (step === 0 && !type) return setError("Please choose what kind of business you have.");
    if (step === 1 && !name.trim()) return setError("Please enter your business name.");
    if (step === 1 && languages.length === 0) return setError("Pick at least one language.");
    if (step === 2 && !always && open === close) return setError("Opening and closing time can't be the same.");
    setStep((s) => Math.min(s + 1, last));
  }

  function submit() {
    const payload = {
      business_type: type,
      name,
      phone,
      address,
      timezone,
      languages,
      category,
      notification_email: email,
      always_open: always,
      open,
      close,
      closed_days: closedDays,
      items_text: itemsText,
      faqs,
      insights: { calls_per_day: calls, how_heard: heard, current_handling: handling, priority },
    };
    const data = new FormData();
    data.set("payload", JSON.stringify(payload));
    startTransition(() => formAction(data));
  }

  return (
    <div className="reveal">
      {/* Progress */}
      <div className="mb-6">
        <div className="flex items-center justify-between text-xs text-zinc-500">
          <span>
            Step {step + 1} of {STEPS.length}
          </span>
          <span className="font-medium text-zinc-700">{STEPS[step]}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-200">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500 [transition-timing-function:var(--ease-soft)]"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>
      </div>

      <div key={step} className="reveal rounded-2xl bg-white p-6 shadow-xl shadow-zinc-900/5 ring-1 ring-zinc-200/70 sm:p-8">
        {step === 0 ? (
          <>
            <h1 className="text-2xl font-semibold tracking-tight">What kind of business do you have?</h1>
            <p className="mt-1 text-sm text-zinc-500">We&apos;ll set up the right questions and wording for you.</p>
            <div className="stagger mt-6 grid gap-3 sm:grid-cols-2 [--stagger:50ms]">
              {BUSINESS_TYPE_KEYS.map((k) => {
                const c = BUSINESS_TYPES[k];
                const selected = type === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setType(k);
                      setError("");
                    }}
                    className={`lift-sm flex items-start gap-3 rounded-xl border p-4 text-left transition-all duration-300 ${
                      selected ? "border-indigo-400 bg-indigo-50/60 ring-2 ring-indigo-200" : "border-zinc-200 bg-white hover:border-zinc-300"
                    }`}
                  >
                    <span className="text-2xl">{c.emoji}</span>
                    <span>
                      <span className="block font-medium text-zinc-900">{c.label}</span>
                      <span className="block text-xs text-zinc-500">{c.blurb}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        ) : null}

        {step === 1 && cfg ? (
          <>
            <h1 className="text-2xl font-semibold tracking-tight">Tell us about your {cfg.noun}</h1>
            <div className="stagger mt-6 grid gap-4 sm:grid-cols-2 [--stagger:50ms]">
              <Field label="Business name" className="sm:col-span-2">
                <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="Saleck's Grill" />
              </Field>
              <Field label="Business phone">
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} placeholder="+1 713-555-0142" inputMode="tel" />
              </Field>
              <Field label={cfg.categoryLabel}>
                <input value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass} placeholder={cfg.categoryPlaceholder} />
              </Field>
              <Field label="Address (leave empty if online only)" className="sm:col-span-2">
                <input value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} placeholder="2410 Westheimer Rd, Houston, TX 77098" />
              </Field>
              <Field label="Timezone">
                <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className={inputClass}>
                  {US_TIMEZONES.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Send summaries to (email)">
                <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" className={inputClass} placeholder="Defaults to your login email" />
              </Field>
              <fieldset className="sm:col-span-2">
                <legend className="mb-1.5 block text-[13px] font-medium text-zinc-700">Languages your AI speaks</legend>
                <div className="flex gap-2">
                  {[
                    ["en", "🇺🇸 English"],
                    ["es", "🇲🇽 Spanish"],
                  ].map(([v, l]) => (
                    <label
                      key={v}
                      className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm transition-all duration-300 has-[:checked]:border-indigo-300 has-[:checked]:bg-indigo-50 has-[:checked]:text-indigo-700"
                    >
                      <input
                        type="checkbox"
                        checked={languages.includes(v)}
                        onChange={(e) => setLanguages((cur) => (e.target.checked ? [...cur, v] : cur.filter((x) => x !== v)))}
                        className="size-4 accent-indigo-600"
                      />
                      {l}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <h1 className="text-2xl font-semibold tracking-tight">When are you open?</h1>
            <p className="mt-1 text-sm text-zinc-500">The AI uses this to answer &ldquo;are you open?&rdquo; and to accept bookings only when you&apos;re open. You can set different hours per day later.</p>
            <label className="mt-6 flex cursor-pointer items-center gap-3 rounded-xl border border-zinc-200 p-4 transition-all duration-300 has-[:checked]:border-indigo-300 has-[:checked]:bg-indigo-50/60">
              <input type="checkbox" checked={always} onChange={(e) => setAlways(e.target.checked)} className="size-4 accent-indigo-600" />
              <span>
                <span className="block font-medium">We&apos;re open 24 hours</span>
                <span className="block text-xs text-zinc-500">Every day, around the clock</span>
              </span>
            </label>
            {!always ? (
              <div className="reveal mt-5 space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Opens">
                    <input type="time" value={open} onChange={(e) => setOpen(e.target.value)} className={inputClass} />
                  </Field>
                  <Field label="Closes">
                    <input type="time" value={close} onChange={(e) => setClose(e.target.value)} className={inputClass} />
                  </Field>
                </div>
                <fieldset>
                  <legend className="mb-1.5 block text-[13px] font-medium text-zinc-700">Days you are CLOSED</legend>
                  <div className="flex flex-wrap gap-2">
                    {WEEKDAYS.map((d) => {
                      const on = closedDays.includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setClosedDays((cur) => (on ? cur.filter((x) => x !== d) : [...cur, d]))}
                          className={`rounded-full border px-3 py-1.5 text-sm transition-all duration-300 hover:scale-[1.03] ${
                            on ? "border-rose-300 bg-rose-50 text-rose-700" : "border-zinc-200 bg-white text-zinc-700"
                          }`}
                        >
                          {WEEKDAY_LABELS[d].slice(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              </div>
            ) : null}
          </>
        ) : null}

        {step === 3 && cfg ? (
          <>
            <h1 className="text-2xl font-semibold tracking-tight">Your {cfg.catalog.toLowerCase()}</h1>
            <p className="mt-1 text-sm text-zinc-500">
              Type one {cfg.item} per line with its price. The AI will only quote prices you enter here. You can skip this and add them later.
            </p>
            <textarea
              value={itemsText}
              onChange={(e) => setItemsText(e.target.value)}
              className={`${textareaClass} mt-5 min-h-48 font-mono text-[13px]`}
              placeholder={`${cfg.itemExample}\n...`}
            />
            <p className="mt-2 text-xs text-zinc-500">
              Format: <code className="rounded bg-zinc-100 px-1">Name - price</code> · Example: {cfg.itemExample}
            </p>
          </>
        ) : null}

        {step === 4 && cfg ? (
          <>
            <h1 className="text-2xl font-semibold tracking-tight">Common questions</h1>
            <p className="mt-1 text-sm text-zinc-500">
              Answer the ones your customers ask. Leave blank any that don&apos;t apply. The AI will only say what you write here.
            </p>
            <div className="stagger mt-6 space-y-4 [--stagger:40ms]">
              {cfg.faqs.map((f) => (
                <Field key={f.key} label={f.question}>
                  <input
                    value={faqs[f.key] ?? ""}
                    onChange={(e) => setFaqs((cur) => ({ ...cur, [f.key]: e.target.value }))}
                    className={inputClass}
                    placeholder={f.hint}
                    maxLength={600}
                  />
                </Field>
              ))}
            </div>
          </>
        ) : null}

        {step === 5 ? (
          <>
            <h1 className="text-2xl font-semibold tracking-tight">Last step: help us help you</h1>
            <p className="mt-1 text-sm text-zinc-500">Optional, but it helps us set things up right.</p>
            <div className="stagger mt-6 space-y-6 [--stagger:60ms]">
              <div>
                <p className="mb-2 text-[13px] font-medium text-zinc-700">How many calls do you get per day?</p>
                <Chips options={CALLS} value={calls} onChange={setCalls} />
              </div>
              <div>
                <p className="mb-2 text-[13px] font-medium text-zinc-700">Who answers your phone today?</p>
                <Chips options={HANDLING} value={handling} onChange={setHandling} />
              </div>
              <div>
                <p className="mb-2 text-[13px] font-medium text-zinc-700">How did you hear about us?</p>
                <Chips options={HEARD} value={heard} onChange={setHeard} />
              </div>
              <Field label="What would help you most?">
                <textarea value={priority} onChange={(e) => setPriority(e.target.value)} className={textareaClass} maxLength={300} placeholder="e.g. Stop missing calls during the dinner rush" />
              </Field>
            </div>
          </>
        ) : null}

        {error || (state && !state.ok) ? (
          <p role="alert" className="mt-5 flex items-start gap-1.5 text-sm text-rose-600">
            <CircleAlert className="mt-0.5 size-4 shrink-0" /> <span>{error || state?.message}</span>
          </p>
        ) : null}

        <div className="mt-8 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setError("");
              setStep((s) => Math.max(0, s - 1));
            }}
            disabled={step === 0 || pending}
            className={buttonClass("ghost", step === 0 ? "invisible" : "")}
          >
            <ArrowLeft className="size-4" /> Back
          </button>
          {step < last ? (
            <button type="button" onClick={next} className={buttonClass("primary", "h-11 px-6")}>
              Continue <ArrowRight className="size-4" />
            </button>
          ) : (
            <button type="button" onClick={submit} disabled={pending} className={buttonClass("primary", "h-11 bg-gradient-to-r from-indigo-600 to-violet-600 px-6")}>
              {pending ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              Create my AI receptionist
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
