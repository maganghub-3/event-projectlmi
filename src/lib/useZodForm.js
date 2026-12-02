"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

/**
 * react-hook-form + zod standar LMI Event.
 *
 *   const form = useZodForm(schema, defaultValues);
 *   <ZodForm form={form} onSubmit={form.handleSubmit(save)}>...</ZodForm>
 *
 * `schema` = skema zod; dropdown memakai src/lib/schemas/dropdown.js + <RHFormSelect>.
 */
export function useZodForm(schema, defaultValues = {}, options = {}) {
  return useForm({
    resolver: zodResolver(schema),
    defaultValues,
    mode: "onChange",
    ...options,
  });
}
