// File: lib/record-view.ts
// চাকরি ও নোটিশের ভিউ একই নিয়মে Laravel-এ পাঠায় (POST /{jobs|notices}/{id}/views, platform=web)।
import { NextResponse } from 'next/server';

export async function recordView(resource: 'jobs' | 'notices', id: string, request: Request) {
  if (!/^\d{1,10}$/.test(id)) {
    return NextResponse.json({ counted: false }, { status: 400 });
  }

  // Same default host as lib/api.ts when API_BASE_URL is not set.
  const apiBaseUrl = (process.env.API_BASE_URL || 'https://jobs.kazitechsolutions.com/api/v1').replace(/\/+$/, '');

  let installationId: string | undefined;
  try {
    const body = await request.json();
    if (body && typeof body.installation_id === 'string') {
      installationId = body.installation_id;
    }
  } catch {
    // Ignore invalid JSON body
  }

  // একই সার্ভার-চাবি lib/api.ts-এর মতো, যাতে সব দর্শকের ভিউ এক IP-র সীমায় আটকে না যায়।
  const serverKey = process.env.API_SERVER_KEY?.trim();

  try {
    const backendRes = await fetch(`${apiBaseUrl}/${resource}/${id}/views`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(serverKey ? { 'X-Server-Key': serverKey } : {}),
      },
      body: JSON.stringify({
        platform: 'web',
        ...(installationId ? { installation_id: installationId } : {}),
      }),
    });

    if (!backendRes.ok) {
      return NextResponse.json({ counted: false }, { status: backendRes.status });
    }

    const data = await backendRes.json();
    return NextResponse.json(data);
  } catch (err) {
    console.error(`[View Counter Route Error for ${resource}/${id}]:`, err);
    return NextResponse.json({ counted: false }, { status: 500 });
  }
}
