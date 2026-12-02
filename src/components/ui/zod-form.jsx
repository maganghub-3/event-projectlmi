"use client";

import { Form } from "@/components/ui/form";

/** Form react-hook-form + zod: `<FormProvider>` + submit handleSubmit. */
export function ZodForm({ form, onSubmit, children, className, ...props }) {
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className={className} {...props}>
        {typeof children === "function" ? children(form) : children}
      </form>
    </Form>
  );
}

export default ZodForm;
