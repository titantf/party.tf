import { Input } from "@party.tf/ui/components/input";
import { Label } from "@party.tf/ui/components/label";
import { type ChangeEvent, useCallback } from "react";

interface TextFieldApi {
	handleBlur: () => void;
	handleChange: (value: string) => void;
	name: string;
	state: {
		meta: { errors: readonly ({ message: string } | undefined)[] };
		value: string;
	};
}

interface FormTextFieldProps {
	field: TextFieldApi;
	label: string;
	type?: "email" | "password";
}

export default function FormTextField({
	field,
	label,
	type,
}: FormTextFieldProps) {
	const handleChange = useCallback(
		(e: ChangeEvent<HTMLInputElement>) => field.handleChange(e.target.value),
		[field]
	);

	return (
		<div className="space-y-2">
			<Label htmlFor={field.name}>{label}</Label>
			<Input
				id={field.name}
				name={field.name}
				onBlur={field.handleBlur}
				onChange={handleChange}
				type={type}
				value={field.state.value}
			/>
			{field.state.meta.errors.map((error) => (
				<p className="text-red-500" key={error?.message}>
					{error?.message}
				</p>
			))}
		</div>
	);
}
