import { useState } from "react";
import { X } from "lucide-react";
import { Field, TextInput } from "../../auth/pages/_fields";

function TagInput({ label, value = [], onChange, placeholder }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (!v) return;
    onChange([...value, v]);
    setDraft("");
  };
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-slate-700">{label}</label>
      <div className="flex flex-wrap gap-1.5 mb-1.5">
        {value.map((t, i) => (
          <span key={i} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
            {t}
            <button type="button" onClick={() => onChange(value.filter((_, idx) => idx !== i))} className="text-slate-400 hover:text-slate-700">
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          placeholder={placeholder}
          className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[var(--hos-primary)] min-h-[44px]"
        />
        <button type="button" onClick={add} className="rounded-xl border border-slate-200 px-3 text-sm font-medium hover:bg-slate-50">
          Add
        </button>
      </div>
    </div>
  );
}

export default function PatientForm({ register, errors, watch, setValue }) {
  const allergies = watch("allergies") || [];
  const alerts = watch("alerts") || [];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="First name *" htmlFor="firstName" error={errors.firstName?.message}>
          <TextInput id="firstName" error={errors.firstName?.message} {...register("firstName")} />
        </Field>
        <Field label="Last name *" htmlFor="lastName" error={errors.lastName?.message}>
          <TextInput id="lastName" error={errors.lastName?.message} {...register("lastName")} />
        </Field>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Field label="Gender *" htmlFor="gender" error={errors.gender?.message}>
          <select id="gender" {...register("gender")}
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[var(--hos-primary)] min-h-[44px]">
            <option value="">Select</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </Field>
        <Field label="Date of birth *" htmlFor="dateOfBirth" error={errors.dateOfBirth?.message}>
          <TextInput id="dateOfBirth" type="date" error={errors.dateOfBirth?.message} {...register("dateOfBirth")} />
        </Field>
        <Field label="Blood group" htmlFor="bloodGroup" error={errors.bloodGroup?.message}>
          <select id="bloodGroup" {...register("bloodGroup")}
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[var(--hos-primary)] min-h-[44px]">
            {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "unknown"].map((bg) => (
              <option key={bg} value={bg}>{bg}</option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Phone" htmlFor="phone" error={errors.phone?.message}>
          <TextInput id="phone" inputMode="tel" placeholder="9876543210" error={errors.phone?.message} {...register("phone")} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <TextInput id="email" type="email" inputMode="email" error={errors.email?.message} {...register("email")} />
        </Field>
      </div>

      <fieldset className="rounded-xl border border-slate-200 p-4">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Address</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Line 1"><TextInput {...register("address.line1")} /></Field>
          <Field label="Line 2"><TextInput {...register("address.line2")} /></Field>
          <Field label="City"><TextInput {...register("address.city")} /></Field>
          <Field label="State"><TextInput {...register("address.state")} /></Field>
          <Field label="Pincode"><TextInput {...register("address.pincode")} /></Field>
        </div>
      </fieldset>

      <fieldset className="rounded-xl border border-slate-200 p-4">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Emergency contact</legend>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Name"><TextInput {...register("emergencyContact.name")} /></Field>
          <Field label="Phone"><TextInput inputMode="tel" {...register("emergencyContact.phone")} /></Field>
          <Field label="Relationship"><TextInput placeholder="Spouse / Parent" {...register("emergencyContact.relationship")} /></Field>
        </div>
      </fieldset>

      <TagInput label="Allergies" value={allergies} onChange={(v) => setValue("allergies", v)} placeholder="e.g. penicillin — press Enter" />
      <TagInput label="Alerts" value={alerts} onChange={(v) => setValue("alerts", v)} placeholder="e.g. fall risk — press Enter" />
    </div>
  );
}