import { createCliRenderer, TextAttributes } from "@opentui/core";
import { createRoot } from "@opentui/react";

function App() {
	return (
		<box
			style={{ alignItems: "center", flexGrow: 1, justifyContent: "center" }}
		>
			<box style={{ alignItems: "flex-end", justifyContent: "center" }}>
				<ascii-font font="tiny" text="OpenTUI" />
				<text style={{ attributes: TextAttributes.DIM }}>
					What will you build?
				</text>
			</box>
		</box>
	);
}

const renderer = await createCliRenderer();
createRoot(renderer).render(<App />);
