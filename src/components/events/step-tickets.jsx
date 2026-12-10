"use client";

import { Field } from "./form-field";
import TicketTypeList from "./ticket-type-list";
import EventAddonsEditor from "./event-addons-editor";
import { FEE_PAYERS } from "@/lib/schemas/event-wizard";

export default function StepTickets({ form, onChange, errors = {}, onClearError }) {
  return (
    <div className="space-y-6">
      <Field
        id="fee-payer"
        label="Siapa menanggung biaya layanan?"
        required
        hint="Simulasi menggunakan data tiruan."
      >
        {() => (
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Penanggung biaya layanan">
            {FEE_PAYERS.map((item) => {
              const active = (form.feePayer || "PEMBELI") === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    onChange({ feePayer: item.id });
                    onClearError?.("feePayer");
                  }}
                  className={`min-h-[44px] rounded-xl px-4 text-xs font-bold transition ${
                    active
                      ? "bg-brand-600 text-white shadow-md shadow-brand-600/20"
                      : "bg-slate-100 text-slate-600 hover:bg-brand-50 hover:text-brand-700"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        )}
      </Field>

      <TicketTypeList form={form} onChange={onChange} errors={errors} onClearError={onClearError} />

      <EventAddonsEditor form={form} onChange={onChange} errors={errors} onClearError={onClearError} />
    </div>
  );
}
