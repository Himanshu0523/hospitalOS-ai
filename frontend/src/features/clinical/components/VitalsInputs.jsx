import { Field, TextInput } from "../../auth/pages/_fields";

const FIELDS = [
  { key: "temperature",     label: "Temp (°C)",   step: "0.1" },
  { key: "pulse",           label: "Pulse (bpm)", type: "number" },
  { key: "systolic",        label: "Systolic",    type: "number" },
  { key: "diastolic",       label: "Diastolic",   type: "number" },
  { key: "spo2",            label: "SpO₂ (%)",    type: "number" },
  { key: "respiratoryRate", label: "Resp rate",   type: "number" },
  { key: "bloodSugar",      label: "Blood sugar", type: "number" },
  { key: "painScore",       label: "Pain (0-10)", type: "number" },
];

export default function VitalsInputs({ register, errors }) {
  return (
    <fieldset className="rounded-xl border border-slate-200 p-4">
      <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Vitals</legend>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {FIELDS.map(({ key, label, type = "number", step }) => (
          <Field key={key} label={label} htmlFor={`vitals.${key}`} error={errors?.vitals?.[key]?.message}>
            <TextInput
              id={`vitals.${key}`}
              type={type}
              step={step}
              inputMode="decimal"
              error={errors?.vitals?.[key]?.message}
              {...register(`vitals.${key}`)}
            />
          </Field>
        ))}
      </div>
    </fieldset>
  );
}