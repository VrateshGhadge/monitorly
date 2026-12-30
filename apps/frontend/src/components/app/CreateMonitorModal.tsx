import { zodResolver } from "@hookform/resolvers/zod";
import * as Switch from "@radix-ui/react-switch";
import { useEffect } from "react";
import { useToast } from "../../context/ToastContext";
import { Controller, useForm } from "react-hook-form";

import Button from "../ui/Button";
import Dropdown from "../ui/Dropdown";
import Input from "../ui/Input";
import Modal from "../ui/Modal";
import axios from "axios";

import { createMonitorInput, type CreateMonitorInput } from "@repo/validation";

const KIND_OPTIONS = [
  { value: "WEBSITE", label: "Website" },
  { value: "API", label: "API Endpoint" },
];

const METHOD_OPTIONS = [
  { value: "GET", label: "GET" },
  { value: "POST", label: "POST" },
];

type Values = CreateMonitorInput;

interface CreateMonitorModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (values: CreateMonitorInput) => Promise<void>;
  onUpdate?: (values: CreateMonitorInput) => Promise<void>;
  initialValues?: CreateMonitorInput;
}

export default function CreateMonitorModal({
  open,
  onClose,
  onCreate,
  onUpdate,
  initialValues,
}: CreateMonitorModalProps) {
  const { showToast } = useToast();
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(createMonitorInput),
    defaultValues: {
      name: "",
      url: "",
      type: "WEBSITE",
      method: "GET",
      emailAlerts: true,
    },
  });

  useEffect(() => {
    if (!open) {
      reset();
      return;
    }

    if (initialValues) {
      reset(initialValues);
    } else {
      reset();
    }
  }, [open, initialValues, reset]);

  const close = () => {
    reset();
    onClose();
  };

  const submit = async (values: Values) => {
    try {
      if (initialValues && onUpdate) {
        await onUpdate(values);
      } else {
        await onCreate(values);
      }

      close();
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const message =
          error.response?.data?.message || "Failed to update monitor.";

        showToast(message, "error");
        return;
      }

      showToast("Something went wrong. Please try again.", "error");
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={initialValues ? "Edit monitor" : "Create monitor"}
      description={
        initialValues
          ? "Update your monitor settings."
          : "Start tracking uptime and response time for a URL."
      }
    >
      <form onSubmit={handleSubmit(submit)} noValidate>
        <Input
          label="Monitor name"
          placeholder="e.g. Marketing Site"
          error={errors.name?.message}
          {...register("name")}
        />

        <Input
          label="URL"
          placeholder="https://example.com"
          error={errors.url?.message}
          {...register("url")}
        />

        <div className="grid grid-cols-2 gap-3">
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <Dropdown
                label="Monitor type"
                options={KIND_OPTIONS}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />

          <Controller
            control={control}
            name="method"
            render={({ field }) => (
              <Dropdown
                label="HTTP method"
                options={METHOD_OPTIONS}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </div>

        <Controller
          control={control}
          name="emailAlerts"
          render={({ field }) => (
            <div className="mb-4 flex items-center justify-between rounded-lg border border-border bg-[#0e1115] p-3">
              <div>
                <b className="text-sm">Email notifications</b>

                <p className="mt-1 text-xs text-muted-foreground">
                  Get an email the moment this monitor goes down.
                </p>
              </div>

              <Switch.Root
                checked={field.value}
                onCheckedChange={field.onChange}
                className="relative h-5 w-9 rounded-full bg-[#1b2028] outline-none data-[state=checked]:bg-[#173526]"
              >
                <Switch.Thumb className="block size-4 translate-x-0.5 rounded-full bg-muted-foreground transition-transform data-[state=checked]:translate-x-[18px] data-[state=checked]:bg-brand" />
              </Switch.Root>
            </div>
          )}
        />

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>

          <Button type="submit" loading={isSubmitting}>
            {initialValues ? "Update monitor" : "Save monitor"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
