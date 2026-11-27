"use client";

import ComboshopCloudflareOnboarding from "../../../components/cloudflare/ComboshopCloudflareOnboarding";

/* The Cloudflare Workers twin of /onboard (Vercel). */
export default function Page() {
	return (
		<div className="flex flex-col">
			<ComboshopCloudflareOnboarding />
		</div>
	);
}
