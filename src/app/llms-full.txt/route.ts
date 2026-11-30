import { llmsResponse } from "@/lib/llms";

/** Every service's full description in az, ru and en; linked from `/llms.txt` only (see `lib/llms.ts`). */
export async function GET() {
  return llmsResponse("full");
}
