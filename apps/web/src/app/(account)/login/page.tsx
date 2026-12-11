"use client";

import { useCallback, useState } from "react";

import EmailAuthForm from "@/components/email-auth-form";

export default function LoginPage() {
	const [showSignIn, setShowSignIn] = useState(false);
	const toggle = useCallback(() => setShowSignIn((shown) => !shown), []);

	return (
		<EmailAuthForm
			mode={showSignIn ? "sign-in" : "sign-up"}
			onSwitch={toggle}
		/>
	);
}
