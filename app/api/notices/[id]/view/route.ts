// File: app/api/notices/[id]/view/route.ts
import { recordView } from '@/lib/record-view';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return recordView('notices', (await params).id, request);
}
