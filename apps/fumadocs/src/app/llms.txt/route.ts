import { docsLlms } from "@/lib/source";

export const revalidate = false;

export async function GET() {
	const response = await docsLlms.serve("/llms.txt");
	if (!response) {
		throw new Error("fumadocs llms() did not generate /llms.txt");
	}
	return response;
}
