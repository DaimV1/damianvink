import {createFileRoute} from '@tanstack/react-router';
import portal from '@/lib/family/portal.html?raw';
export const Route=createFileRoute('/stamboom')({server:{handlers:{GET:()=>new Response(portal,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'}})}}});
