import { Button } from "@party.tf/ui/components/button";
import { useForm } from "@tanstack/react-form";
import { useRouter } from "next/navigation";
import { type FormEvent, useCallback } from "react";
import { toast } from "sonner";
import z from "zod";

import { authClient } from "@/lib/auth-client";

import { selectSubmitState } from "./form-submit-state";
import FormTextField from "./form-text-field";
import Loader from "./loader";

export type AuthMode = "sign-in" | "sign-up";

const email = z.email("Invalid email address");
const password = z.string().min(8, "Password must be at least 8 characters");

/** What changes between signing in and signing up; the form is the same. */
const MODES = {
	"sign-in": {
		action: "Sign In",
		done: "Sign in successful",
		schema: z.object({ email, name: z.string(), password }),
		switchTo: "Need an account? Sign Up",
		title: "Welcome Back",
	},
	"sign-up": {
		action: "Sign Up",
		done: "Sign up successful",
		schema: z.object({
			email,
			name: z.string().min(2, "Name must be at least 2 characters"),
			password,
		}),
		switchTo: "Already have an account? Sign In",
		title: "Create Account",
	},
} as const;

interface Values {
	email: string;
	name: string;
	password: string;
}

function submit(mode: AuthMode, value: Values, callbacks: object) {
	if (mode === "sign-up") {
		return authClient.signUp.email(value, callbacks);
	}
	return authClient.signIn.email(
		{ email: value.email, password: value.password },
		callbacks
	);
}

/** Email and password sign-in or sign-up, with a link to the other one. */
export default function EmailAuthForm({
	mode,
	onSwitch,
}: {
	mode: AuthMode;
	onSwitch: () => void;
}) {
	const router = useRouter();
	const { isPending } = authClient.useSession();
	const copy = MODES[mode];

	const form = useForm({
		defaultValues: { email: "", name: "", password: "" } as Values,
		onSubmit: async ({ value }) => {
			await submit(mode, value, {
				onError: (error: {
					error: { message?: string; statusText: string };
				}) => {
					toast.error(error.error.message || error.error.statusText);
				},
				onSuccess: () => {
					router.push("/dashboard");
					toast.success(copy.done);
				},
			});
		},
		validators: { onSubmit: copy.schema },
	});

	const handleSubmit = useCallback(
		(e: FormEvent<HTMLFormElement>) => {
			e.preventDefault();
			e.stopPropagation();
			form.handleSubmit();
		},
		[form]
	);

	if (isPending) {
		return <Loader />;
	}

	return (
		<div className="mx-auto mt-10 w-full max-w-md p-6">
			<h1 className="mb-6 text-center font-bold text-3xl">{copy.title}</h1>

			<form className="space-y-4" onSubmit={handleSubmit}>
				{mode === "sign-up" && (
					<form.Field name="name">
						{(field) => <FormTextField field={field} label="Name" />}
					</form.Field>
				)}
				<form.Field name="email">
					{(field) => (
						<FormTextField field={field} label="Email" type="email" />
					)}
				</form.Field>
				<form.Field name="password">
					{(field) => (
						<FormTextField field={field} label="Password" type="password" />
					)}
				</form.Field>

				<form.Subscribe selector={selectSubmitState}>
					{({ canSubmit, isSubmitting }) => (
						<Button
							className="w-full"
							disabled={!canSubmit || isSubmitting}
							type="submit"
						>
							{isSubmitting ? "Submitting..." : copy.action}
						</Button>
					)}
				</form.Subscribe>
			</form>

			<div className="mt-4 text-center">
				<Button
					className="text-indigo-600 hover:text-indigo-800"
					onClick={onSwitch}
					variant="link"
				>
					{copy.switchTo}
				</Button>
			</div>
		</div>
	);
}
