// File: app/api/jobs/[id]/view/route.ts
import { recordView } from '@/lib/record-view';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return recordView('jobs', (await params).id, request);
}
