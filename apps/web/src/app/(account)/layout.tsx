import Header from "@/components/header";

/** Account and starter pages keep the scaffold header until they get the
 * party.tf frame. */
export default function AccountLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<div className="grid h-svh grid-rows-[auto_1fr]">
			<Header />
			{children}
		</div>
	);
}
