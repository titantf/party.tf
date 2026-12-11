// The board moved: trading is The Outpost now.

import { redirect } from "next/navigation";

export default function Page(): never {
	redirect("/outpost");
}
