import { createFileRoute } from '@tanstack/react-router';
import { serveFamily } from '@/lib/family/production.server';
export const Route=createFileRoute('/api/family/$')({server:{handlers:{ GET:({request})=>serveFamily(request), POST:({request})=>serveFamily(request) }}});
