import { createFileRoute } from '@tanstack/react-router';
import { serveFamily } from '@/lib/family/production.server';
export const Route=createFileRoute('/api/family-auth/$')({server:{handlers:{POST:({request})=>serveFamily(request,true)}}});
