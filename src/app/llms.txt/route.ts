import { llmsResponse } from "@/lib/llms";

/** The short index; the full service descriptions are in `/llms-full.txt` (see `lib/llms.ts`). */
export async function GET() {
  return llmsResponse("index");
}
