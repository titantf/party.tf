import { useCallback, useState } from "react";
import reactLogo from "@/assets/react.svg";
import wxtLogo from "/wxt.svg";

import "./app.css";

const logos = [
	{
		alt: "WXT logo",
		className: "logo",
		height: 72,
		href: "https://wxt.dev",
		src: wxtLogo,
		width: 72,
	},
	{
		alt: "React logo",
		className: "logo react",
		height: 32,
		href: "https://react.dev",
		src: reactLogo,
		width: 36,
	},
] as const;

const incrementCount = (value: number) => value + 1;

function App() {
	const [count, setCount] = useState(0);

	const handleIncrement = useCallback(() => {
		setCount(incrementCount);
	}, []);

	return (
		<>
			<div>
				{logos.map((logo) => (
					<a href={logo.href} key={logo.href} rel="noopener" target="_blank">
						{/* biome-ignore lint/performance/noImgElement: WXT extension, not Next.js, so next/image is unavailable */}
						<img
							alt={logo.alt}
							className={logo.className}
							height={logo.height}
							src={logo.src}
							width={logo.width}
						/>
					</a>
				))}
			</div>
			<h1>WXT + React</h1>
			<div className="card">
				<button onClick={handleIncrement} type="button">
					count is {count}
				</button>
				<p>
					Edit <code>entrypoints/popup/app.tsx</code> and save to test HMR
				</p>
			</div>
			<p className="read-the-docs">
				Click on the WXT and React logos to learn more
			</p>
		</>
	);
}

export default App;
