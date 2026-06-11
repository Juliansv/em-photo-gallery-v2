import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { getEnv } from "@/lib/env";

export async function POST(request: NextRequest): Promise<NextResponse> {
	const secret = request.nextUrl.searchParams.get("secret");
	if (secret !== getEnv().REVALIDATE_SECRET) {
		return NextResponse.json({ message: "Invalid secret" }, { status: 401 });
	}

	revalidateTag("strapi");
	return NextResponse.json({ revalidated: true });
}
