import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth-server';
import { MENU_CATALOG, MENU_CATEGORIES } from '@/lib/menu-catalog';

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const category = searchParams.get('category');
  const search = (searchParams.get('search') || '').trim().toLowerCase();
  const veg = searchParams.get('veg'); // 'veg' | 'nonveg' | 'all'

  const dishes = MENU_CATALOG.filter((d) => {
    if (category && category !== 'all' && d.category !== category) return false;
    if (veg === 'veg' && !d.veg) return false;
    if (veg === 'nonveg' && d.veg) return false;
    if (search && !d.name.toLowerCase().includes(search) && !d.category.toLowerCase().includes(search)) {
      return false;
    }
    return true;
  });

  return NextResponse.json({
    total: MENU_CATALOG.length,
    categories: MENU_CATEGORIES,
    dishes,
  });
}
